# ShipTrack frontend

React 19 + Vite UI for the ShipTrack microservices backend. Every call goes through the Spring Cloud API
gateway (port 8080), which signs users in with an HttpOnly `jwt` cookie and enforces who may do what.

## Run it

Start the backend first (`docker compose up --build` in the ShipTrack folder), then:

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for roles, rows and dates (plain Node, no extra packages)
```

If the gateway is not on `localhost:8080`: `GATEWAY_URL=http://host:8080 npm run dev`.

## Demo accounts

| Username | Password | Role |
|---|---|---|
| `khushi` | `password123` | Administrator |
| `warehouse` | `warehouse123` | Warehouse staff |
| `courier` | `courier123` | Courier |
| `priya` | `customer123` | Customer |

New customers can also create their own account on the sign-in page (always a customer).

## What each role sees and can do

| | Customer | Warehouse | Courier | Admin |
|---|---|---|---|---|
| Menu | My shipments | Overview, Shipments, Warehouse, Tracking | Overview, Shipments, Tracking | everything |
| Book a shipment | yes | no | no | yes |
| Open one shipment | own only | any | any | any |
| List all shipments, warehouse inventory, tracking list | no | yes | yes | yes |
| Update status (pickup, collected, out for delivery, delivered) | no | no | yes | yes |
| Dispatch from the warehouse | no | yes | no | yes |
| Public tracking page (no sign-in) | yes | yes | yes | yes |

The gateway (`JwtAuthenticationFilter`) is the real gatekeeper. The UI reads the same rules from
`src/domain.js` (`PERMS`) only to hide what a role could not use anyway. Change a rule in both places.

## Pages and the backend calls behind them

| Page | Who | Backend calls |
|---|---|---|
| Sign in / create account | everyone | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout` |
| Public tracking `#/track` | everyone, signed in or not | `GET /shipment-service/api/v1/public/track/{n}` |
| My shipments (customer) | customer | `GET .../shipments/mine`, `POST .../shipments` |
| Shipments (staff) | admin, warehouse, courier | `GET .../shipments?page=&size=` (admin can also `POST`) |
| Shipment detail | all (customers: own only) | `GET .../shipments/{n}`, public history, `PUT .../{n}/status?status=`, `POST /warehouse-service/warehouse/dispatch/{n}` |
| Overview, with a "needs action" queue per role | staff | `GET /tracking-service/tracking/all`, `GET /warehouse-service/warehouse/inventory` |
| Warehouse | admin, warehouse | inventory list, dispatch |
| Tracking | staff | tracking list |

## Why a proxy?

The gateway has no CORS configuration and uses an HttpOnly cookie, so the browser must see the UI and
the gateway as one origin:

- **Dev:** Vite proxies `/api/*` to the gateway (`vite.config.js`).
- **Docker:** nginx does the same (`nginx.conf`). Add the UI to your compose file:

```yaml
  frontend:
    build: ./shiptrack-frontend
    container_name: frontend
    ports:
      - "3000:80"
    depends_on:
      - api-gateway
```

## Backend changes this UI relies on

- `GET /api/v1/shipments` (paged, staff only) and `GET /api/v1/shipments/mine` (paged, own shipments)
- `Shipment.createdBy`, set from the `X-User-Name` header that the gateway adds
- `warehouse_inventory.shipmentStatus`, so the warehouse knows which parcels are collected
- `GET /auth/me`, `POST /auth/register`, `POST /auth/logout` on the gateway

## Project layout

```
src/
  domain.js        pure logic: statuses, roles and permissions, row parsing, dates (unit tested)
  domain.test.js   node:test unit tests
  lib.js           React hooks (useAsync, useHashRoute) + re-exports domain.js
  api.js           every backend call, error handling, 401/403 handling
  App.jsx          session check, role-aware routes
  components/      Shell (role-based menu), ui (badges, pager, history, toasts)
  pages/           Login, PublicTrack, Overview, Shipments, ShipmentDetail, Warehouse, Tracking
```
