# ShipTrack | Shipment Tracking & Logistics Platform

**A full-stack, microservices-based shipment management system** built with React and Spring Boot. The project demonstrates REST API development, service decomposition, role-based authorization, event-driven communication with Apache Kafka, persistence, caching, and containerized local deployment.

> **Project focus:** backend engineering and distributed application design. The frontend provides role-specific workflows so the backend capabilities can be explored end to end.

---

## Table of Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Business Workflow](#business-workflow)
- [System Architecture](#system-architecture)
- [Key Engineering Decisions](#key-engineering-decisions)
- [Roles and Access Control](#roles-and-access-control)
- [Technology Stack](#technology-stack)
- [Run Locally](#run-locally)
- [API Overview](#api-overview)
- [Testing](#testing)
- [Project Structure](#project-structure)
- [Engineering Scope and Next Steps](#engineering-scope-and-next-steps)
- [Author](#author)

## Overview

ShipTrack models a parcel's journey from booking to final delivery.

A customer creates a shipment and receives a tracking number. Operational users then coordinate pickup, collection, warehouse dispatch, transit, and delivery. A customer can view only their own shipments, while authorized staff can access operational views. A public tracking page lets anyone check shipment progress using a tracking number without signing in.

The application is implemented as a set of Spring Boot services behind a Spring Cloud Gateway. Services communicate through REST APIs for synchronous operations and Apache Kafka events for asynchronous shipment updates.

### What this project demonstrates

- Designing and implementing backend microservices with Java and Spring Boot.
- Building REST endpoints for shipment, warehouse, user, and tracking operations.
- Centralizing API routing and authorization at an API Gateway.
- Implementing JWT-based authentication with an HttpOnly cookie.
- Enforcing role-based access for Customer, Warehouse, Courier, and Admin users.
- Publishing and consuming Kafka events to coordinate service state.
- Persisting data in separate PostgreSQL databases per service (`app_users`, `shipment_db`, `tracking_db`, and `warehouse_db`) and using Redis-backed caching for tracking queries.
- Running the backend infrastructure locally with Docker Compose.
- Connecting a React frontend to backend APIs through a development proxy.

## Screenshots

The screenshots below are intended to show the actual application flow. Add your captured images to `docs/screenshots/` with the filenames shown here. Until you add the files, GitHub will show these as missing-image placeholders.

### 1. Authentication — Login and registration

![ShipTrack login and registration](docs/screenshots/01-login.png)

*Users sign in to access role-specific functionality. Customers can register through the application.*

### 2. Customer workspace — My shipments

![Customer shipments dashboard](docs/screenshots/02-customer-shipments.png)

*Customers see the shipments associated with their account rather than the staff-wide shipment list.*

### 3. Shipment booking

![Create shipment](docs/screenshots/03-create-shipment.png)

*Customers and Admins can create a shipment. The backend creates a tracking number and initializes the shipment status.*

### 4. Shipment details and status history

![Shipment detail](docs/screenshots/04-shipment-details.png)

*Shipment detail view with the tracking number, current state, and shipment progress.*

### 5. Public parcel tracking

![Public tracking page](docs/screenshots/05-public-tracking.png)

*Shipment progress can be checked by tracking number without an authenticated session.*

### 6. Warehouse inventory

![Warehouse inventory](docs/screenshots/06-warehouse-inventory.png)

*Warehouse operations view for parcels handled by the warehouse.*

### 7. Warehouse dispatch

![Warehouse dispatch](docs/screenshots/07-warehouse-dispatch.png)

*An eligible collected parcel can be dispatched from the warehouse.*

### 8. Courier operations

![Courier shipment status](docs/screenshots/08-courier-status.png)

*Courier users update the delivery stages that are assigned to their role.*

### 9. Admin workspace

![Admin dashboard](docs/screenshots/09-admin-dashboard.png)

*Admin view of the operational workflow and permitted shipment actions.*

### 10. Tracking records

![Tracking records](docs/screenshots/10-tracking-records.png)

*Staff can inspect tracking records maintained by the Tracking Service.*

**Screenshot tip:** Capture the real running UI at a readable browser size. Use sample data, and hide personal information, passwords, tokens, and browser developer tools before committing screenshots.

## Business Workflow

The main shipment lifecycle is:

```text
CUSTOMER / ADMIN
      |
      | Create shipment
      v
   CREATED
      |
      | Courier / Admin
      v
PICKUP_SCHEDULED
      |
      | Courier / Admin
      v
  COLLECTED
      |
      | Warehouse / Admin dispatch
      |       |
      |       +---- publish Kafka event
      |                    |
      |                    v
      |             Shipment Service
      |             consumes event
      v                    |
  IN_TRANSIT <--------------+
      |
      | Courier / Admin
      v
OUT_FOR_DELIVERY
      |
      | Courier / Admin
      v
  DELIVERED
```

### Workflow rules implemented

1. A newly created shipment starts with `CREATED`.
2. A Courier or Admin updates the pickup and delivery stages through the shipment status API.
3. A parcel must be `COLLECTED` before Warehouse or Admin can dispatch it.
4. The Warehouse Service records the dispatch and publishes a message to Kafka.
5. The Shipment Service consumes the dispatch event and changes the shipment to `IN_TRANSIT`.
6. `IN_TRANSIT` is intentionally not accepted as a manual status update; it is driven by the warehouse dispatch event.
7. The Tracking Service consumes shipment events and stores tracking records for operational visibility.

This workflow makes the warehouse-to-shipment interaction asynchronous: the dispatch operation publishes an event instead of directly invoking the Shipment Service to change its state.

## System Architecture

```mermaid
flowchart TB
    FE["React 19 + Vite Frontend"]
    GW["Spring Cloud API Gateway"]
    EU["Eureka Discovery Server"]

    US["User Service"]
    SS["Shipment Service"]
    WS["Warehouse Service"]
    TS["Tracking Service"]
    NS["Notification Service"]

    PG[("PostgreSQL")]
    RD[("Redis Cache")]
    KF[["Apache Kafka"]]

    FE -->|"HTTP / API requests"| GW
    GW --> US
    GW --> SS
    GW --> WS
    GW --> TS

    EU -. "service discovery" .- GW
    EU -. "registration" .- US
    EU -. "registration" .- SS
    EU -. "registration" .- WS
    EU -. "registration" .- TS
    EU -. "registration" .- NS

    US <--> UDB[(app_users)]
    SS <--> SDB[(shipment_db)]
    WS <--> WDB[(warehouse_db)]
    TS <--> TDB[(tracking_db)]

    WS -->|"warehouse-events"| KF
    KF -->|"dispatch event"| SS
    SS -->|"shipment events"| KF
    KF --> TS
    KF --> NS

    TS --> RD
```

### Database ownership

The application uses one PostgreSQL server/container, with a separate logical database for each data-owning service:

| Service | PostgreSQL database |
|---|---|
| User Service | `app_users` |
| Shipment Service | `shipment_db` |
| Tracking Service | `tracking_db` |
| Warehouse Service | `warehouse_db` |

The `postgres` database visible in the PostgreSQL administration view is the default maintenance database; it is not listed as one of ShipTrack's service-owned application databases.

This separation supports service-level data ownership: each microservice connects to and manages its own database instead of sharing one application schema with the other services. The databases may still reside on the same PostgreSQL server/container; separate databases do not mean separate PostgreSQL server instances.

### Service responsibilities

| Component | Responsibility |
|---|---|
| **API Gateway** | Entry point for frontend API calls, routing, JWT validation, and role-based authorization |
| **Eureka Server** | Service registration and discovery |
| **User Service** | User registration and user/credential operations |
| **Shipment Service** | Shipment creation, shipment lookup, status transitions, and public tracking response |
| **Warehouse Service** | Warehouse inventory and dispatch validation |
| **Tracking Service** | Consumes shipment events and provides tracking records |
| **Notification Service** | Notification-related event consumer/service |
| **PostgreSQL** | One PostgreSQL server/container hosting separate service databases: `app_users`, `shipment_db`, `tracking_db`, and `warehouse_db` |
| **Redis** | Cache used by the Tracking Service for tracking-list queries |
| **Apache Kafka** | Asynchronous event communication between services |

## Key Engineering Decisions

### 1. API Gateway as the security boundary

The frontend calls the API Gateway rather than addressing each microservice directly. The gateway validates the JWT cookie, applies endpoint/method role rules, and forwards trusted identity headers to downstream services. The services use that identity for user-specific operations, such as limiting a customer to shipments they created.

### 2. Synchronous REST and asynchronous events

REST is used when a caller needs an immediate response, such as creating a shipment, viewing details, or dispatching a parcel. Kafka is used to propagate shipment/dispatch events to other services without coupling the dispatch request to every downstream operation.

### 3. Role-based authorization

Authorization is enforced at the gateway, not just by hiding buttons in the frontend. The frontend mirrors permissions to provide a role-appropriate user experience; the gateway remains the backend enforcement point.

### 4. Dispatch as a business transition

Warehouse dispatch is allowed only when the parcel has reached `COLLECTED`. The Warehouse Service prevents repeated dispatch and publishes an event keyed by tracking number. The Shipment Service uses that event to transition the parcel to `IN_TRANSIT`.

### 5. Tracking cache

The Tracking Service uses Spring caching (`@Cacheable`) with Redis for tracking-list reads. Its event consumer evicts the tracking cache when a shipment event changes tracking data, helping prevent stale cached results.

## Roles and Access Control

| Capability | Customer | Warehouse | Courier | Admin |
|---|:---:|:---:|:---:|:---:|
| Register as a customer | ✓ | — | — | — |
| Create a shipment | ✓ | — | — | ✓ |
| View own shipments | ✓ | — | — | — |
| View any shipment | Own only | ✓ | ✓ | ✓ |
| View all shipments | — | ✓ | ✓ | ✓ |
| View tracking records | — | ✓ | ✓ | ✓ |
| View warehouse inventory | — | ✓ | ✓ | ✓ |
| Update pickup/delivery status | — | — | ✓ | ✓ |
| Dispatch a collected parcel | — | ✓ | — | ✓ |
| Public tracking without login | ✓ | ✓ | ✓ | ✓ |

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite 6, JavaScript, CSS |
| Backend | Java, Spring Boot |
| API and service routing | Spring Cloud Gateway |
| Service discovery | Netflix Eureka |
| Data access | Spring Data JPA, Hibernate |
| Authentication | JWT, HttpOnly cookie, Spring Security password encoding |
| Messaging | Apache Kafka, Zookeeper |
| Database | PostgreSQL (separate database per service) |
| Caching | Redis, Spring Cache |
| Containers | Docker, Docker Compose |
| Build | Maven (backend), npm (frontend) |
| Version control | Git |

## Run Locally

### Prerequisites

- Git
- Docker Desktop or Docker Engine with Docker Compose
- Node.js and npm
- Java and Maven if you want to run backend services outside Docker

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd <YOUR_REPOSITORY_FOLDER>
```

### 2. Start backend infrastructure and services

Open a terminal in the backend directory containing `docker-compose.yml`:

```bash
cd ShipTrack
```

Review the Compose file and service configuration before starting. Replace development credentials with your own local environment values. Do not commit passwords, JWT secrets, or `.env` files.

Start the backend:

```bash
docker compose up --build -d
```

Check service status:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f
```

Stop the containers:

```bash
docker compose down
```

The supplied Compose configuration includes PostgreSQL, Zookeeper, Kafka, Redis, Eureka, API Gateway, and the application microservices.

### 3. Start the frontend

Open another terminal:

```bash
cd shiptrack-frontend
npm install
npm run dev
```

Open the Vite development URL:

```text
http://localhost:5173
```

The Vite configuration proxies `/api/*` requests to the API Gateway at `http://localhost:8080`, removing the `/api` prefix. This keeps the frontend and gateway on one browser origin for the HttpOnly authentication cookie.

To use a different gateway address:

**macOS / Linux**
```bash
GATEWAY_URL=http://localhost:8080 npm run dev
```

**Windows PowerShell**
```powershell
$env:GATEWAY_URL="http://localhost:8080"
npm run dev
```

### 4. Build the frontend

```bash
npm run build
```

Run the production preview:

```bash
npm run preview
```

The frontend also contains a Dockerfile and Nginx configuration. The supplied backend Compose file does not include the frontend container by default; the Vite commands above run the frontend separately during local development.

## Demo Accounts

The backend includes development seed accounts for the four roles. Check `DataSeeder` in the backend source for the current local usernames and passwords.

These accounts are for local demonstration only. Change or disable seeded credentials before deployment. Customer registration creates a Customer account; staff roles are provisioned by the backend seed/configuration.

## API Overview

All frontend API calls are sent through the API Gateway:

```text
http://localhost:8080
```

The frontend uses the Vite `/api` proxy during development.

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/auth/login` | Authenticate and set the JWT cookie |
| `POST` | `/auth/register` | Register a customer account |
| `GET` | `/auth/me` | Get the current signed-in user |
| `POST` | `/auth/logout` | Clear the authentication cookie |

### Shipment Service

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/shipment-service/api/v1/shipments` | Create a shipment |
| `GET` | `/shipment-service/api/v1/shipments/mine?page=0&size=20` | List the current customer's shipments |
| `GET` | `/shipment-service/api/v1/shipments?page=0&size=20` | List all shipments for staff |
| `GET` | `/shipment-service/api/v1/shipments/{trackingNumber}` | Get shipment details |
| `PUT` | `/shipment-service/api/v1/shipments/{trackingNumber}/status?status=COLLECTED` | Update an allowed shipment status |
| `GET` | `/shipment-service/api/v1/public/track/{trackingNumber}` | Public tracking without login |

### Warehouse and Tracking Services

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/warehouse-service/warehouse/inventory` | View warehouse inventory |
| `POST` | `/warehouse-service/warehouse/dispatch/{trackingNumber}` | Dispatch a collected parcel |
| `GET` | `/tracking-service/tracking/all` | View tracking records |

Protected endpoints require a valid JWT cookie and an authorized role. Public tracking is available without login.

## Testing

### Frontend unit tests

The frontend uses Node's built-in test runner for its domain and permission logic:

```bash
cd shiptrack-frontend
npm test
```

### Frontend production build

```bash
npm run build
```

### Backend tests

Run Maven tests from an individual service directory, for example:

```bash
cd ShipTrack/shipment-service
mvn test
```

Repeat for the other backend services.

### API and role testing

Use Postman to verify both successful and forbidden requests:

1. Login and retain the `jwt` cookie.
2. Create a shipment as Customer or Admin.
3. Verify that the Customer can view their own shipment but not another customer's shipment.
4. Verify that staff roles can access staff shipment and tracking operations.
5. Move the shipment to `COLLECTED`.
6. Dispatch it as Warehouse or Admin.
7. Verify that the dispatch event changes the shipment to `IN_TRANSIT`.
8. Complete the remaining delivery statuses as Courier or Admin.
9. Verify that public tracking works without an authenticated session.

Typical responses include `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, and `409 Conflict`, depending on the endpoint and business rule.

## Project Structure

```text
ShipTrack/
├── README.md
├── docs/
│   └── screenshots/
├── ShipTrack/                       # Backend
│   ├── api-gateway/
│   ├── eureka-server/
│   ├── user-service/
│   ├── shipment-service/
│   ├── warehouse-service/
│   ├── tracking-service/
│   ├── notification-service/
│   └── docker-compose.yml
└── shiptrack-frontend/
    ├── src/
    │   ├── api.js
    │   ├── App.jsx
    │   ├── domain.js
    │   ├── domain.test.js
    │   ├── components/
    │   └── pages/
    ├── package.json
    ├── vite.config.js
    ├── Dockerfile
    └── nginx.conf
```

## Engineering Scope and Next Steps

This project currently demonstrates microservices, REST APIs, Kafka-based asynchronous communication, JWT authentication, role-based authorization, Redis caching, PostgreSQL persistence with service-specific databases, and Docker Compose-based local orchestration.

Potential next steps to strengthen production readiness:

- Add automated integration tests across service boundaries and Kafka event flows.
- Add observability with structured logs, metrics, health dashboards, and distributed tracing.
- Add CI/CD automation for repeatable builds and deployments.
- Add deployment manifests and orchestration with Kubernetes.
- Review retry, dead-letter handling, idempotency, and event schema/versioning for production messaging.
- Add load tests and measure API latency and cache effectiveness.
- Externalize all secrets and harden production cookie, HTTPS, CORS, and CSRF configuration.

These are improvement areas, not features claimed as already implemented.

## Author

**Your Name**

- GitHub: [YOUR_GITHUB_USERNAME](https://github.com/YOUR_GITHUB_USERNAME)
- Project: ShipTrack — Shipment Tracking & Logistics Platform

---

Thank you for taking the time to review this project.
