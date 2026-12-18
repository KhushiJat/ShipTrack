# ShipTrack — Shipment Tracking & Logistics Platform

[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk)](#technology-stack)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2-6DB33F?logo=springboot&logoColor=white)](#technology-stack)
[![Kafka](https://img.shields.io/badge/Apache%20Kafka-event--driven-231F20?logo=apachekafka)](#system-architecture)
[![Redis](https://img.shields.io/badge/Redis%20%2F%20Valkey-caching-DC382D?logo=redis&logoColor=white)](#performance)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](#technology-stack)
[![Docker](https://img.shields.io/badge/Docker-multi--stage-2496ED?logo=docker&logoColor=white)](#cloud-deployment)
[![Deployed on Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?logo=render&logoColor=black)](#live-demo)

ShipTrack is a full-stack, **event-driven microservices** platform for booking parcels and following them from *created* to *delivered*.
Five Spring Boot services sit behind a Spring Cloud API Gateway, communicate through **Apache Kafka**, cache hot reads in
**Redis/Valkey**, and enforce **role-based access control** (customer, warehouse, courier, admin). The whole system is containerised
and **deployed to the cloud** (Render, Neon PostgreSQL, Aiven Kafka and Valkey).

**Live demo:** [shiptrack-frontend-7vt8.onrender.com](https://shiptrack-frontend-7vt8.onrender.com)
*(Render's free tier sleeps when idle, so the first load can take about a minute.)*

---

## Contents

[Live demo](#live-demo) · [What this project demonstrates](#what-this-project-demonstrates) · [Screenshots](#screenshots) ·
[Business workflow](#business-workflow) · [System architecture](#system-architecture) · [Roles and access control](#roles-and-access-control) ·
[Security](#security) · [Key engineering decisions](#key-engineering-decisions) · [Performance](#performance) · [API overview](#api-overview) ·
[Technology stack](#technology-stack) · [Cloud deployment](#cloud-deployment) · [Run locally](#run-locally) · [Testing](#testing-and-verification) ·
[Challenges and lessons](#challenges-and-lessons) · [Known limitations](#known-limitations) · [Roadmap](#roadmap) · [Author](#author)

---

## Live demo

**Try it in two minutes**

1. Open the [live frontend](https://shiptrack-frontend-7vt8.onrender.com) and choose **Create an account** (new accounts are always customers).
2. Book a shipment, then open it to see its status history.
3. To see the other roles, sign in with a demo staff account (below) and move the parcel along: courier → warehouse dispatch → delivered.
4. Open **Track a parcel without signing in** and paste the tracking number to see the public view.

<!-- AUTHOR: fill these in with DEMO-ONLY passwords (the same values you set as ADMIN_PASSWORD, WAREHOUSE_PASSWORD,
     COURIER_PASSWORD and CUSTOMER_PASSWORD on Render). Never reuse a real password here. -->

| Role | Username | Password | Can do |
|---|---|---|---|
| Admin | `khushi` | `REPLACE_WITH_DEMO_PASSWORD` | Everything |
| Warehouse | `warehouse` | `REPLACE_WITH_DEMO_PASSWORD` | See all parcels, dispatch collected parcels |
| Courier | `courier` | `REPLACE_WITH_DEMO_PASSWORD` | See all parcels, update pickup and delivery status |
| Customer | `priya` | `REPLACE_WITH_DEMO_PASSWORD` | Book and view own shipments |

| Component | Deployment |
|---|---|
| Frontend | [ShipTrack Frontend](https://shiptrack-frontend-7vt8.onrender.com) |
| API Gateway | [shiptrack-api-gateway](https://shiptrack-api-gateway-qqty.onrender.com) |
| Services | user, shipment, warehouse, tracking and notification, each deployed as its own Render service |

> Staff accounts cannot be self-registered; they are seeded from environment variables at startup.
> Individual services return `403` if called directly without the gateway's internal secret (see [Security](#security)).

---

## What this project demonstrates

| Skill | Where to look |
|---|---|
| Backend microservices and REST APIs | `backend/user-service`, `shipment-service`, `warehouse-service`, `tracking-service` |
| Distributed systems and messaging | Kafka topics `shipment-events` and `warehouse-events`; consumers in the warehouse, tracking, shipment and notification services |
| Performance and scalability | Redis/Valkey caching with event-driven eviction, paged endpoints capped at 100 rows, stateless services, [measured results](#performance) |
| Authentication and permissions | `api-gateway/.../JwtAuthenticationFilter.java` (one rule table), `JwtUtil`, `AuthController` |
| Workflow logic | `ShipmentService.updateShipmentStatus` (state machine) and the warehouse dispatch guard |
| Service-to-service security | `InternalSecretFilter` in every backend service |
| Cloud deployment | Render, Neon, Aiven; `application-render.yml` profiles; multi-stage Dockerfiles |
| Full-stack delivery | `frontend/` (React 19 + Vite) with a role-aware menu, per-role actions and a public tracking page |

---

## Screenshots

All images are in `docs/screenshots/`.

<table>
  <tr>
    <td width="50%"><b>Sign in</b><br/><img src="docs/screenshots/login.png" alt="Login page"/></td>
    <td width="50%"><b>Create account</b> (customers only)<br/><img src="docs/screenshots/registration.png" alt="Registration page"/></td>
  </tr>
  <tr>
    <td><b>Customer dashboard</b><br/><img src="docs/screenshots/customer-dashboard.png" alt="Customer dashboard"/></td>
    <td><b>My shipments</b>: a customer sees only their own<br/><img src="docs/screenshots/my-shipments.png" alt="My shipments"/></td>
  </tr>
  <tr>
    <td><b>Book a shipment</b>: generates a tracking number<br/><img src="docs/screenshots/shipment-booking.png" alt="Shipment booking"/></td>
    <td><b>Shipment details</b> with journey and status history<br/><img src="docs/screenshots/shipment-details.png" alt="Shipment details"/></td>
  </tr>
  <tr>
    <td><b>Public tracking</b>: no sign-in, no personal data<br/><img src="docs/screenshots/public-tracking.png" alt="Public tracking"/></td>
    <td><b>Tracking records</b> held by the tracking service<br/><img src="docs/screenshots/tracking-records.png" alt="Tracking records"/></td>
  </tr>
  <tr>
    <td><b>Warehouse inventory</b><br/><img src="docs/screenshots/warehouse-inventory.png" alt="Warehouse inventory"/></td>
    <td><b>Warehouse dispatch</b>: only for collected parcels<br/><img src="docs/screenshots/warehouse-dispatch.png" alt="Warehouse dispatch"/></td>
  </tr>
  <tr>
    <td><b>Courier operations</b>: pickup and delivery stages<br/><img src="docs/screenshots/courier-operations.png" alt="Courier operations"/></td>
    <td><b>Admin workspace</b><br/><img src="docs/screenshots/admin-dashboard.png" alt="Admin dashboard"/></td>
  </tr>
</table>

**Event processing in the cloud.** The notification service consumes Kafka events and prints notification messages in the Render logs.

<img src="docs/screenshots/notification-service-logs.png" alt="Notification service Kafka logs" width="80%"/>

---

## Business workflow

```text
CREATED ──▶ PICKUP_SCHEDULED ──▶ COLLECTED ──▶ IN_TRANSIT ──▶ OUT_FOR_DELIVERY ──▶ DELIVERED
 customer      courier / admin     courier /      set by the        courier / admin
 or admin                           admin         warehouse
                                                  dispatch event
```

1. A new shipment starts as `CREATED` and receives a unique tracking number.
2. A parcel can only move to the **next** step. Invalid moves return `400`, unknown parcels `404`, and each change is stored with a timestamp.
3. Warehouse staff (or an admin) can dispatch a parcel **only after it is `COLLECTED`**; otherwise the warehouse service answers `409`.
4. A dispatch publishes a Kafka event. The shipment service consumes it and moves the shipment to `IN_TRANSIT`. A courier cannot set `IN_TRANSIT` directly.
5. The tracking service updates its records from shipment events and clears its cached list.
6. The notification service consumes both topics and logs a notification (see [Known limitations](#known-limitations)).

---

## System architecture

### Cloud deployment

```mermaid
flowchart TB
  FE["React frontend<br/>(Nginx, Render)"] -->|"HTTPS /api"| GW["API Gateway<br/>JWT cookie · role rules · /auth"]
  EU[("Eureka Server")]

  GW -->|"X-Internal-Secret<br/>+ X-User-Name / X-User-Role"| US["User Service"]
  GW -->|"same"| SS["Shipment Service"]
  GW -->|"same"| WS["Warehouse Service"]
  GW -->|"same"| TS["Tracking Service"]

  US --- UDB[("Neon: app_users")]
  SS --- SDB[("Neon: shipment_db")]
  WS --- WDB[("Neon: warehouse_db")]
  TS --- TDB[("Neon: tracking_db")]

  SS --- RD[("Aiven Valkey / Redis")]
  TS --- RD

  SS -. "register" .-> EU
  WS -. "register" .-> EU
  TS -. "register" .-> EU
  US -. "register" .-> EU
  NS["Notification Service"] -. "register" .-> EU
  GW -. "register" .-> EU
```

### Event flow (Kafka)

```mermaid
flowchart LR
  SS["Shipment Service"] -->|"shipment-events"| K{{"Aiven Apache Kafka"}}
  WS["Warehouse Service"] -->|"warehouse-events"| K
  K -->|"shipment-events"| WS
  K -->|"shipment-events"| TS["Tracking Service"]
  K -->|"warehouse-events"| SS
  K -->|"both topics"| NS["Notification Service"]
```

### One status change, end to end

```mermaid
sequenceDiagram
  participant C as Courier
  participant GW as API Gateway
  participant SS as Shipment Service
  participant K as Kafka
  participant WS as Warehouse Service
  participant TS as Tracking Service

  C->>GW: PUT /shipments/{id}/status?status=COLLECTED
  GW->>GW: verify JWT, role must be COURIER or ADMIN
  GW->>SS: forward with internal secret and user headers
  SS->>SS: allow only the next step, save, add history row
  SS->>K: shipment-events (COLLECTED)
  K-->>WS: remember shipmentStatus = COLLECTED
  K-->>TS: update record, evict cached list
  Note over WS: Warehouse staff dispatch (allowed only when COLLECTED)
  WS->>K: warehouse-events (DISPATCHED)
  K-->>SS: advance shipment to IN_TRANSIT
  SS->>K: shipment-events (IN_TRANSIT)
  K-->>TS: update record, evict cached list
```

### Services and data ownership

| Service | Local port | Responsibility | Data |
|---|---|---|---|
| `api-gateway` | 8080 | Entry point: routing, JWT validation, role rules, login/register/logout/me | none |
| `eureka-server` | 8761 | Service registration and discovery | none |
| `shipment-service` | 8081 | Booking, lifecycle state machine, status history, list and public tracking APIs | Neon `shipment_db`, Valkey |
| `warehouse-service` | 8082 | Inventory and dispatch validation | Neon `warehouse_db` |
| `tracking-service` | 8083 | Tracking records following shipment events | Neon `tracking_db`, Valkey |
| `notification-service` | 8084 | Consumes both Kafka topics and logs notification alerts | none |
| `user-service` | 8085 | Users, BCrypt credential check, seeded staff accounts | Neon `app_users` |

Each data-owning service has its own PostgreSQL database. They are separate logical databases on one managed provider.

**Routing.** Locally the gateway routes with `lb://` names resolved by Eureka. On Render's free tier private networking is not available, so
the `render` profile routes to each service's HTTPS URL, and every call carries the internal secret.

---

## Roles and access control

The rules live in **one table** in the gateway (`JwtAuthenticationFilter`), so they are easy to review.

| Capability | Customer | Warehouse | Courier | Admin |
|---|:---:|:---:|:---:|:---:|
| Register an account | ✅ (customer only) | — | — | — |
| Book a shipment | ✅ | ❌ | ❌ | ✅ |
| Open one shipment | own only | any | any | any |
| List all shipments, tracking records, warehouse inventory | ❌ | ✅ | ✅ | ✅ |
| Update status (pickup, collected, out for delivery, delivered) | ❌ | ❌ | ✅ | ✅ |
| Dispatch a collected parcel | ❌ | ✅ | ❌ | ✅ |
| Call the user service directly | ❌ | ❌ | ❌ | ✅ |
| Public tracking without signing in | ✅ | ✅ | ✅ | ✅ |

A customer who requests someone else's shipment gets **404**, not 403, so tracking numbers cannot be probed. The frontend hides pages and
buttons a role cannot use, but the gateway is the real gatekeeper.

---

## Security

- **Passwords** are stored as BCrypt hashes.
- **Sessions** use a JWT in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, so browser scripts cannot read it. Tokens expire after 10 hours.
- **Role rules** are enforced centrally in the gateway; the user's name and role are passed to services in headers that the gateway sets itself, and any such headers sent by a client are removed.
- **Object-level authorization:** the shipment service records who booked each shipment and compares it on every single-shipment read for customers.
- **Service-to-service protection:** every backend service has an `InternalSecretFilter` that returns `403` ("Requests must come through the API Gateway") unless the request carries the gateway's `X-Internal-Secret`. The comparison is constant-time, and a missing secret rejects everything. Only the public tracking route and health checks are exempt.
- **Secrets stay out of Git.** The JWT secret, internal secret, database credentials, Kafka and Valkey credentials, and the staff account passwords all come from environment variables. Staff accounts are skipped at startup if their password variable is missing or shorter than 8 characters.
- **Public tracking** exposes only status and timestamps, never names or addresses.
- **Kafka** connections use TLS: the provider's CA certificate is imported into the image of each Kafka-using service (shipment, warehouse, tracking, notification).

---

## Key engineering decisions

| Decision | Why |
|---|---|
| **Kafka between services instead of direct REST calls** | The shipment service never needs to know who is listening. Warehouse, tracking and notification can fail, restart or be added without changing it. Events are keyed by tracking number so one parcel's events stay in order. |
| **Database per service** | Services own their data and stay independently deployable; cross-service data arrives through events. |
| **Warehouse dispatch is an event, not a status update** | The warehouse validates eligibility, then publishes; the shipment service applies `IN_TRANSIT`. A courier cannot skip the warehouse. |
| **Cache invalidation from Kafka consumers** | Cached lists are cleared when an event changes data, so users never see stale statuses. |
| **Access rules at the gateway, plus an internal secret** | One place to audit permissions, and direct calls to a service URL are refused. |
| **HttpOnly cookie behind a same-origin proxy** | No token in local storage, and no CORS exceptions: Nginx forwards `/api` to the gateway. |
| **Environment-based Spring profiles** | The same code runs locally (`lb://` through Eureka) and on Render (public HTTPS routes) without editing files. |

---

## Performance

Single-shipment reads are cached in Redis/Valkey (`@Cacheable`), updates refresh the cache (`@CachePut`), and the tracking list cache is cleared by
Kafka consumers (`@CacheEvict`). List endpoints are paged and capped at 100 rows per request.

**Measured locally** (Docker, Postman, same `GET` through the gateway, 10 requests per run after a warm-up request):

| Combined result, 20 requests | With cache | Without cache | Change |
|---|---|---|---|
| Average response time | ~62 ms | ~80 ms | **~20% faster** |

Local timings are noisy: one run improved by about 40% and another showed no gain, because the gateway and JWT check dominate a single-row lookup.
I report the combined figure rather than the best run. These numbers come from the local setup, not from Render.

---

## API overview

All calls go through the gateway (`http://localhost:8080` locally). Paths include the service prefix.

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public | Sign in, sets the `jwt` cookie |
| POST | `/auth/register` | public | Create a customer account |
| GET | `/auth/me` | signed in | Current username and role |
| POST | `/auth/logout` | signed in | Clear the cookie |
| POST | `/shipment-service/api/v1/shipments` | customer, admin | Book a shipment (`201`) |
| GET | `/shipment-service/api/v1/shipments?page=0&size=20` | staff | All shipments, newest first |
| GET | `/shipment-service/api/v1/shipments/mine?page=0&size=20` | signed in | Shipments you booked |
| GET | `/shipment-service/api/v1/shipments/{trackingNumber}` | signed in | Details (customers: own only) |
| PUT | `/shipment-service/api/v1/shipments/{trackingNumber}/status?status=COLLECTED` | courier, admin | Move to the next step |
| GET | `/shipment-service/api/v1/public/track/{trackingNumber}` | public | Status history, no personal data |
| GET | `/warehouse-service/warehouse/inventory` | staff | Warehouse inventory |
| POST | `/warehouse-service/warehouse/dispatch/{trackingNumber}` | warehouse, admin | Dispatch a collected parcel |
| GET | `/tracking-service/tracking/all` | staff | Tracking records (cached) |

Status codes: `400` invalid transition or input · `401` not signed in · `403` role not allowed or missing internal secret · `404` unknown or not yours · `409` dispatch before collection.

---

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite, JavaScript, CSS, Nginx |
| Backend | Java 17, Spring Boot 3.2, Spring MVC, Spring Security, Spring Data JPA / Hibernate |
| Gateway and discovery | Spring Cloud Gateway, Netflix Eureka |
| Messaging | Apache Kafka (Aiven), Spring Kafka, TLS |
| Caching | Redis locally, Aiven Valkey in the cloud, Spring Cache |
| Database | PostgreSQL (Neon in the cloud) |
| Security | JWT (jjwt), BCrypt, HttpOnly cookies, internal-secret filter |
| Build and containers | Maven, Docker (multi-stage builds), Docker Compose |
| Hosting | Render (apps), Neon (PostgreSQL), Aiven (Kafka, Valkey), GitHub |
| Testing | Postman (role-based suite), Node test runner for frontend logic |

---

## Cloud deployment

| Platform | Purpose |
|---|---|
| GitHub | Source code |
| Render | Frontend and five backend services plus gateway and Eureka, each built from its own multi-stage Dockerfile |
| Neon | Four PostgreSQL databases: `app_users`, `shipment_db`, `warehouse_db`, `tracking_db` |
| Aiven Kafka | Event streaming (`shipment-events`, `warehouse-events`) |
| Aiven Valkey | Redis-compatible cache |

Each service runs with `SPRING_PROFILES_ACTIVE=render` and reads its configuration from environment variables (names only):

```text
SPRING_PROFILES_ACTIVE      SPRING_DATASOURCE_URL / _USERNAME / _PASSWORD
EUREKA_CLIENT_SERVICEURL_DEFAULTZONE
JWT_SECRET                  INTERNAL_SECRET             USER_SERVICE_URL (gateway)
KAFKA_BOOTSTRAP_SERVERS     (plus the Kafka SASL/TLS properties)
REDIS_HOST  REDIS_PORT  REDIS_PASSWORD
ADMIN_PASSWORD  WAREHOUSE_PASSWORD  COURIER_PASSWORD  CUSTOMER_PASSWORD   (user-service seeding)
```

Never commit real values. Set them in the Render dashboard.

**Operational note:** the Valkey instance must be running. During testing a powered-off instance made tracking requests return HTTP 500 ("Unable to connect to Redis"); turning it on restored them.

---

## Run locally

**Prerequisites:** Git, Docker Desktop (with Compose), Node.js 20+, JDK 17 and Maven only if you want to build outside Docker.

```bash
git clone https://github.com/KhushiJat/ShipTrack.git
cd ShipTrack/backend

cp .env.example .env        # then set real values: DB_PASSWORD, JWT_SECRET (32+ chars),
                            # INTERNAL_SECRET, and the four seeded account passwords (8+ chars)
docker compose up --build -d
docker compose ps           # wait until every service is up (about a minute)
```

Eureka is at <http://localhost:8761>. Every service must receive the same `INTERNAL_SECRET` as the gateway, or it will answer `403`.

Start the frontend in another terminal. The Vite dev server proxies `/api` to the gateway on port 8080:

```bash
cd ../frontend
npm install
npm run dev                 # http://localhost:5173
npm test                    # unit tests for roles, rows and dates
npm run build               # production build
```

---

## Testing and verification

- **Postman role suite** (`postman/ShipTrack.postman_collection.json`): 37 requests with assertions covering each row of the access table, customer-cannot-see-others, the dispatch guard (`409`) and the "courier cannot set IN_TRANSIT" rule. Import it, set `baseUrl`, and run the folder **3. ROLE TEST** in the Collection Runner with a 2000 ms delay.
- **Frontend unit tests:** `npm test` checks the role permissions, menu filtering, date handling and row parsing.
- **Manual verification** in the cloud: registration and login, shipment booking and the full lifecycle, public tracking, Eureka registration, Kafka consumer subscriptions and Redis connectivity.
- **Notification logs:** the service logs received events, for example:

```text
[NOTIFICATION SERVICE] Alert Triggered!
Received Shipment Event: ...
```

Backend automated tests are currently only Spring context-load tests; unit and integration tests are on the [roadmap](#roadmap).

---

## Challenges and lessons

1. **Stale data after updates.** Cached lists showed old statuses after a parcel changed. I now evict the cache from the Kafka consumers whenever an event changes a record, instead of waiting for expiry.
2. **Raw event JSON in a database column.** An early consumer saved the whole Kafka message as the tracking number and created a new row per event. It now parses the message and updates the existing row.
3. **A role check that silently did nothing.** After adding role rules, a customer could still change a status, because the gateway had already stripped the service prefix before my rule ran. I made the filter run first, made the patterns tolerant of the prefix, and added Postman role tests so this fails loudly.
4. **Public service URLs bypass the gateway.** On Render's free tier every service is reachable directly, which would skip the role rules. I added a shared internal secret that every service verifies.
5. **Two topics, no ordering between them.** A warehouse listener could overwrite a newer tracking status, so the tracking status now follows shipment events only.
6. **Noisy benchmarks.** The first cache test looked impressive and the second showed nothing. I repeated the runs and report the combined number and its limits.

---

## Known limitations

- **Notifications are simulated.** The service logs "sending SMS / email" messages; no real email or SMS provider is connected yet.
- **Free-tier hosting:** services sleep when idle, so the first request after a pause is slow.
- **The public tracking route and health checks are open on each service URL by design** (read-only, no personal data); everything else requires the gateway's secret.
- **Eureka is publicly reachable** in the cloud setup and is not password protected.
- **Backend automated tests** are limited to context-load tests; behaviour is verified through the Postman suite.
- **Kafka reliability features** such as a transactional outbox, retries and a dead-letter topic are not implemented.

---

Potential improvements for further production readiness:

- Implement actual email notifications using an email provider such as Brevo.
- Implement SMS notifications using an SMS gateway.
- Add notification delivery tracking and retry handling.
- Add automated integration tests across service boundaries.
- Add distributed tracing and centralized structured logging.
- Introduce CI/CD pipelines for repeatable deployments.
- Improve Kafka retry, dead-letter queue, and idempotency handling.
- Add API rate limiting and stronger service-to-service security.
- Add load testing and cache-performance measurements.
- Improve monitoring and alerting for external infrastructure.
- Evaluate Kubernetes orchestration for larger-scale deployments.

## Project structure

```text
ShipTrack/
├── README.md
├── docs/screenshots/          images used in this README
├── postman/                   Postman collection with the role test suite
├── backend/
│   ├── api-gateway/           routing, JWT filter and role rules, /auth endpoints
│   ├── eureka-server/
│   ├── user-service/
│   ├── shipment-service/
│   ├── warehouse-service/
│   ├── tracking-service/
│   ├── notification-service/
│   ├── docker-compose.yml
│   └── .env.example
└── frontend/                  React + Vite, Nginx config, Dockerfile
```

---

## Author

**Khushi Jat** · B.Tech Information Technology, SATI Vidisha (CGPA 8.67)
[GitHub](https://github.com/KhushiJat) · [LinkedIn](https://linkedin.com/in/khushijat) · khushijat0710@gmail.com