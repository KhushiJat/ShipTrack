# ShipTrack | Shipment Tracking & Logistics Platform

**ShipTrack** is a full-stack, microservices-based shipment management and tracking platform built with React and Spring Boot. It demonstrates backend engineering concepts including REST API development, microservice architecture, JWT authentication, role-based authorization, asynchronous event-driven communication with Apache Kafka, PostgreSQL persistence, Redis/Valkey caching, and cloud deployment.

**Project focus:** Backend engineering, distributed application design, microservice communication, and end-to-end shipment lifecycle management.

## Live Demo

| Component | Deployment |
|---|---|
| Frontend | [ShipTrack Frontend](https://shiptrack-frontend-7vt8.onrender.com) |
| API Gateway | [API Gateway](https://shiptrack-api-gateway-qqty.onrender.com) |
| Eureka Server | [Eureka Server](https://shiptrack-eureka-server.onrender.com) |
| User Service | [User Service](https://shiptrack-user-service-jhw3.onrender.com) |
| Shipment Service | [Shipment Service](https://shiptrack-shipment-service-7jlv.onrender.com) |
| Warehouse Service | [Warehouse Service](https://shiptrack-warehouse-service.onrender.com) |
| Tracking Service | [Tracking Service](https://shiptrack-tracking-service-7hjc.onrender.com) |
| Notification Service | [Notification Service](https://shiptrack-notification-service-s3tb.onrender.com) |

> Note: Render free services may take time to start after inactivity. External services such as Aiven Valkey must also be running for dependent features to work.

---

## Table of Contents

- Overview
- Screenshots
- Business Workflow
- System Architecture
- Microservices and Responsibilities
- Key Engineering Decisions
- Roles and Access Control
- Technology Stack
- Cloud Deployment
- Run Locally
- API Overview
- Testing and Verification
- Notification Service
- Project Structure
- Engineering Scope and Future Improvements
- Author

---

## Overview

ShipTrack manages a parcel's journey from booking to final delivery.

A customer creates a shipment and receives a unique tracking number. Operational users coordinate pickup, collection, warehouse dispatch, transit, and delivery. Customers can view their own shipments, while authorized staff can access operational information. A public tracking feature allows anyone to check shipment progress using a tracking number without signing in.

The application uses independently deployable Spring Boot microservices behind a Spring Cloud API Gateway.

The services communicate through:

- **REST APIs** for synchronous operations.
- **Apache Kafka** for asynchronous shipment and warehouse events.
- **PostgreSQL** for service-specific data persistence.
- **Redis/Valkey** for caching tracking-related queries.
- **Kafka consumers** for notification-related event processing.

The application is deployed using Render, Neon PostgreSQL, and Aiven managed infrastructure.

### What this project demonstrates

- Designing and implementing Java Spring Boot microservices.
- Developing REST APIs for user, shipment, warehouse, and tracking operations.
- Implementing centralized API routing through Spring Cloud Gateway.
- Building JWT-based authentication with an HttpOnly cookie.
- Implementing role-based workflows for Customer, Warehouse, Courier, and Admin users.
- Publishing and consuming Kafka events for asynchronous communication.
- Maintaining separate PostgreSQL databases for individual services.
- Using Redis/Valkey caching for tracking queries.
- Implementing Kafka-based notification event consumption.
- Configuring external infrastructure with secure connection settings.
- Containerizing backend services with Docker.
- Deploying services from GitHub to Render.
- Testing API functionality and role permissions using Postman.

---

## Screenshots

The following screenshots demonstrate the actual application interface and backend event processing.

All images are stored in `docs/screenshots/`.

### 1. Authentication — Login and Registration

Users authenticate to access the platform. Customers can register through the application.

**Login Page**

![ShipTrack Login](docs/screenshots/login.png)

**Registration Page**

![ShipTrack Registration](docs/screenshots/registration.png)

### 2. Customer Workspace — My Shipments

Customers can view shipments associated with their accounts.

**Customer Dashboard**

![Customer Dashboard](docs/screenshots/customer-dashboard.png)

**My Shipments**

![My Shipments](docs/screenshots/my-shipments.png)

### 3. Shipment Booking

Creating a shipment generates a tracking number and initializes its status.

![Shipment Booking](docs/screenshots/shipment-booking.png)

### 4. Shipment Details and Status History

Displays the tracking number, sender, recipient, delivery address, current status, and shipment history.

![Shipment Details](docs/screenshots/shipment-details.png)

### 5. Public Tracking

Allows shipment progress to be checked using a tracking number without signing in.

![Public Tracking](docs/screenshots/public-tracking.png)

### 6. Warehouse Inventory

Displays warehouse-related parcel information.

![Warehouse Inventory](docs/screenshots/warehouse-inventory.png)

### 7. Warehouse Dispatch

Allows authorized warehouse users to dispatch eligible collected parcels.

![Warehouse Dispatch](docs/screenshots/warehouse-dispatch.png)

### 8. Courier Operations

Courier users update permitted pickup and delivery stages.

![Courier Operations](docs/screenshots/courier-operations.png)

### 9. Admin Workspace

Provides administrative access to permitted shipment operations.

![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### 10. Tracking Records

Displays tracking records maintained by the Tracking Service.

![Tracking Records](docs/screenshots/tracking-records.png)

### 11. Notification Service — Kafka Event Logs

The Notification Service consumes shipment and warehouse events from Kafka and prints simulated notification messages in the Render application logs.

![Notification Service Kafka Logs](docs/screenshots/notification-service-logs.png)

> Screenshot guidance: Use real screenshots from the deployed application and Render logs. Hide passwords, authentication tokens, private addresses, email addresses, and other sensitive information before committing images.

---

## Business Workflow

The primary shipment lifecycle is:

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
       v
  WAREHOUSE DISPATCH
       |
       | Publish Kafka event
       v
   IN_TRANSIT
       |
       | Courier / Admin
       v
 OUT_FOR_DELIVERY
       |
       | Courier / Admin
       v
   DELIVERED
```

### Workflow rules

1. A newly created shipment starts with `CREATED`.
2. Courier or Admin users update permitted pickup and delivery stages.
3. A shipment must reach `COLLECTED` before Warehouse or Admin can dispatch it.
4. The Warehouse Service validates the dispatch operation and publishes a Kafka event.
5. The Shipment Service consumes the dispatch event and updates the shipment to `IN_TRANSIT`.
6. `IN_TRANSIT` is event-driven rather than a manually accepted status update.
7. The Tracking Service consumes shipment events and maintains tracking records.
8. The Notification Service consumes shipment and warehouse events from Kafka.
9. Notification events are currently processed through application logs. Actual SMS/email delivery is not yet implemented.

This design separates synchronous business operations from asynchronous event processing.

---

## System Architecture

```mermaid
flowchart TB
    FE["React Frontend"]
    NGINX["Nginx Reverse Proxy"]
    GW["Spring Cloud API Gateway"]
    EU["Netflix Eureka Server"]

    US["User Service"]
    SS["Shipment Service"]
    WS["Warehouse Service"]
    TS["Tracking Service"]
    NS["Notification Service"]

    UDB[("Neon app_users")]
    SDB[("Neon shipment_db")]
    WDB[("Neon warehouse_db")]
    TDB[("Neon tracking_db")]

    KF[["Aiven Apache Kafka"]]
    RD[("Aiven Valkey / Redis")]

    FE --> NGINX
    NGINX -->|"HTTPS /api"| GW

    GW -->|"Public HTTPS route"| US
    GW -->|"Public HTTPS route"| SS
    GW -->|"Public HTTPS route"| WS
    GW -->|"Public HTTPS route"| TS

    EU -.->|"Service registration"| US
    EU -.->|"Service registration"| SS
    EU -.->|"Service registration"| WS
    EU -.->|"Service registration"| TS
    EU -.->|"Service registration"| NS
    EU -.->|"Service registration"| GW

    US --> UDB
    SS --> SDB
    WS --> WDB
    TS --> TDB

    WS -->|"warehouse-events"| KF
    KF -->|"Dispatch event"| SS

    SS -->|"Shipment events"| KF
    KF --> TS
    KF --> NS

    TS --> RD

    subgraph Cloud["Cloud Deployment"]
        FE
        NGINX
        GW
        EU
        US
        SS
        WS
        TS
        NS
    end
```

### Microservice database ownership

Each data-owning service manages its own PostgreSQL database.

| Service | Database | Hosting |
|---|---|---|
| User Service | `app_users` | Neon PostgreSQL |
| Shipment Service | `shipment_db` | Neon PostgreSQL |
| Warehouse Service | `warehouse_db` | Neon PostgreSQL |
| Tracking Service | `tracking_db` | Neon PostgreSQL |

These are separate logical databases, even though they are hosted by the same managed database provider.

### Service discovery and API routing

Netflix Eureka is used for service registration and discovery.

During cloud deployment, the API Gateway uses configured public HTTPS URLs for backend service routes. This avoids relying on private service-to-service networking between the Render Free services.

The local development configuration retains load-balanced service routing through Eureka.

---

## Microservices and Responsibilities

| Component | Responsibility |
|---|---|
| API Gateway | Frontend entry point, API routing, JWT validation, and role-based authorization |
| Eureka Server | Service registration and discovery |
| User Service | User registration, user information, and credential operations |
| Shipment Service | Shipment creation, shipment lookup, status transitions, and shipment tracking response |
| Warehouse Service | Warehouse inventory and dispatch validation |
| Tracking Service | Consumes shipment events and maintains tracking records |
| Notification Service | Consumes `shipment-events` and `warehouse-events` from Kafka and logs simulated notification alerts |
| PostgreSQL | Persistent service-specific application data |
| Redis / Valkey | Tracking query caching |
| Apache Kafka | Asynchronous communication between services |

---

## Key Engineering Decisions

### 1. API Gateway

The frontend sends API requests through the Spring Cloud API Gateway.

The gateway handles routing, JWT validation, and role-based endpoint access. Authentication uses an HttpOnly cookie so the frontend does not need to store the JWT in browser local storage.

### 2. Separate databases per service

Each data-owning microservice uses its own PostgreSQL database.

This keeps service data ownership separate and reduces direct database coupling between services.

### 3. Synchronous REST and asynchronous Kafka

REST is used for operations that require an immediate response, such as creating a shipment or retrieving shipment details.

Kafka is used to distribute shipment and warehouse events without requiring every downstream service to be called synchronously.

### 4. Event-driven warehouse dispatch

Warehouse dispatch is a business transition, not just an ordinary status update.

The Warehouse Service validates dispatch eligibility and publishes an event. The Shipment Service consumes the event and changes the shipment state to `IN_TRANSIT`.

### 5. Tracking cache

The Tracking Service uses Spring caching with Redis/Valkey for tracking-related reads.

Cache invalidation is associated with shipment event processing to help prevent stale tracking information.

### 6. Kafka-based notification processing

The Notification Service contains Kafka consumers that subscribe to two topics:

- `shipment-events`
- `warehouse-events`

When a shipment event is received, the service prints a notification alert containing the received event information.

When a warehouse event is received, it prints a dispatch alert.

This demonstrates asynchronous notification event processing without coupling the notification consumer directly to shipment or warehouse REST requests.

**Current limitation:** The service currently simulates SMS/email delivery through application logs. Actual delivery through an external email or SMS provider is planned as a future enhancement.

### 7. Cloud deployment and configuration

Application configuration is separated between local and Render deployment profiles.

Environment variables are used for database credentials, Kafka connection settings, Redis/Valkey connection details, JWT secrets, and service discovery configuration.

Sensitive credentials are not committed to GitHub.

---

## Roles and Access Control

ShipTrack supports four application roles.

| Capability | Customer | Warehouse | Courier | Admin |
|---|---|---|---|---|
| Register as customer | ✓ | — | — | — |
| Create shipment | ✓ | — | — | ✓ |
| View own shipments | Own only | — | — | — |
| View permitted shipment information | Own only | ✓ | ✓ | ✓ |
| View all shipments | — | ✓ | ✓ | ✓ |
| View tracking records | — | ✓ | ✓ | ✓ |
| View warehouse inventory | — | ✓ | ✓ | ✓ |
| Update pickup/delivery status | — | — | ✓ | ✓ |
| Dispatch collected parcel | — | ✓ | — | ✓ |
| Public tracking without login | ✓ | ✓ | ✓ | ✓ |

The frontend provides role-appropriate screens and actions. Backend authorization is handled through the gateway's security configuration.

---

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite 6, JavaScript, CSS |
| Backend | Java, Spring Boot |
| API routing | Spring Cloud Gateway |
| Service discovery | Netflix Eureka |
| Security | Spring Security, JWT, HttpOnly cookie |
| Persistence | Spring Data JPA, Hibernate |
| Database | Neon PostgreSQL |
| Messaging | Apache Kafka |
| Message security | SASL/SCRAM, SSL/TLS |
| Caching | Redis / Aiven Valkey |
| Notification processing | Spring Kafka consumers |
| Containerization | Docker, Docker Compose |
| Backend build | Maven |
| Frontend build | npm |
| Cloud application hosting | Render |
| Version control | Git, GitHub |
| API testing | Postman |

---

## Cloud Deployment

ShipTrack is deployed using a combination of application hosting and managed infrastructure.

### Deployment architecture

| Platform | Purpose |
|---|---|
| GitHub | Source code repository |
| Render | Frontend and Spring Boot microservice hosting |
| Neon | Managed PostgreSQL databases |
| Aiven Kafka | Event-driven communication |
| Aiven Valkey | Redis-compatible caching |

### 1. GitHub repository

The project source code is maintained in GitHub:

[https://github.com/KhushiJat/ShipTrack](https://github.com/KhushiJat/ShipTrack)

Changes are committed and pushed to the `main` branch.

Render uses the GitHub repository and service build configuration to deploy application changes.

### 2. Render deployment

The frontend and backend services are deployed separately on Render.

The backend services use their respective Dockerfiles for containerized builds.

The API Gateway connects to backend services using their configured public Render HTTPS URLs in the Render profile.

### 3. Neon PostgreSQL

Four separate databases are used:

- `app_users`
- `shipment_db`
- `tracking_db`
- `warehouse_db`

Database connection details are provided through Render environment variables.

### 4. Aiven Kafka

Aiven Kafka provides asynchronous event communication.

The application uses secure Kafka connection settings, including SASL/SCRAM authentication and SSL/TLS.

Shipment and warehouse events are used to coordinate service operations.

The Notification Service consumes events from both `shipment-events` and `warehouse-events`.

### 5. Aiven Valkey

Aiven Valkey provides Redis-compatible caching.

The connection uses the configured public hostname, port, password, and TLS settings.

**Operational note:** The Valkey service must be running for features that depend on Redis caching. During deployment testing, a powered-off Valkey instance caused a tracking request to return HTTP 500 with an `Unable to connect to Redis` error. Powering the service back on restored tracking functionality.

### 6. Notification Service deployment

The Notification Service is independently deployed on Render.

It connects to Aiven Kafka using environment-based configuration and consumes the shipment and warehouse event topics.

Its Render logs demonstrate successful Kafka consumer subscriptions, partition assignments, and received event messages.

The service currently logs simulated notification alerts; actual email and SMS delivery is not configured.

### 7. Environment variables

The deployment uses environment variables rather than hardcoded production credentials.

Examples of configuration variable names include:

```text
SPRING_PROFILES_ACTIVE
SPRING_DATASOURCE_URL
SPRING_DATASOURCE_USERNAME
SPRING_DATASOURCE_PASSWORD

EUREKA_CLIENT_SERVICEURL_DEFAULTZONE
JWT_SECRET
USER_SERVICE_URL

KAFKA_BOOTSTRAP_SERVERS
REDIS_HOST
REDIS_PORT
REDIS_PASSWORD
```

Actual values must be configured privately in the relevant hosting dashboards. Never commit passwords, tokens, private keys, or production connection strings to the repository.

---

## Run Locally

### Prerequisites

- Git
- Docker Desktop or Docker Engine with Docker Compose
- Node.js and npm
- Java 17
- Maven (or the included Maven Wrapper)

### 1. Clone the repository

```bash
git clone https://github.com/KhushiJat/ShipTrack.git
cd ShipTrack
```

### 2. Start backend infrastructure and services

Navigate to the backend directory containing `docker-compose.yml`:

```bash
cd backend
```

Review the Docker Compose file and service configuration. Configure local database, Kafka, Redis, and JWT values as required.

Start the backend:

```bash
docker compose up --build -d
```

Check running containers:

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

The local Compose configuration provides the infrastructure and services defined in the repository's Docker Compose file.

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite development URL:

```text
http://localhost:5173
```

The Vite development proxy forwards `/api/` requests to the local API Gateway.

### 4. Build the frontend

```bash
npm run build
```

Run the production preview:

```bash
npm run preview
```

The frontend also contains a Dockerfile and Nginx configuration for containerized deployment.

---

## API Overview

The frontend sends API requests through the API Gateway.

### Local API Gateway

```text
http://localhost:8080
```

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/login` | Authenticate and set JWT cookie |
| POST | `/auth/register` | Register a customer |
| GET | `/auth/me` | Retrieve current signed-in user |
| POST | `/auth/logout` | Clear authentication cookie |

### Shipment Service

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/shipment-service/api/v1/shipments` | Create a shipment |
| GET | `/shipment-service/api/v1/shipments/mine?page=0&size=20` | View current customer's shipments |
| GET | `/shipment-service/api/v1/shipments?page=0&size=20` | View staff shipment list |
| GET | `/shipment-service/api/v1/shipments/{trackingNumber}` | Retrieve shipment details |
| PUT | `/shipment-service/api/v1/shipments/{trackingNumber}/status?status=COLLECTED` | Update an allowed shipment status |
| GET | `/shipment-service/api/v1/public/track/{trackingNumber}` | Public tracking |

### Warehouse Service

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/warehouse-service/warehouse/inventory` | View warehouse inventory |
| POST | `/warehouse-service/warehouse/dispatch/{trackingNumber}` | Dispatch a collected shipment |

### Tracking Service

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tracking-service/tracking/all` | Retrieve tracking records |

The Notification Service currently works as an event consumer and does not expose a customer-facing email/SMS sending endpoint.

Protected endpoints require valid authentication and the appropriate role. Public tracking is designed to work without signing in.

---

## Testing and Verification

The application was tested using Postman, the deployed frontend, and Render application logs.

### 1. Authentication testing

- Registered a customer account.
- Tested customer login.
- Verified the authenticated user through the `/auth/me` endpoint.
- Tested the authenticated frontend session.

### 2. Shipment testing

- Created a shipment.
- Verified the generated tracking number.
- Retrieved the customer's shipments.
- Retrieved shipment details using the tracking number.

### 3. Warehouse testing

- Verified warehouse inventory access.
- Tested the dispatch workflow for eligible collected shipments.

### 4. Tracking testing

- Retrieved tracking information using a tracking number.
- Verified tracking details and status history through the frontend.
- Tested public tracking functionality.

### 5. Infrastructure and integration testing

- Verified service registration in Eureka.
- Verified backend service health endpoints.
- Verified Kafka consumer connectivity and event subscriptions.
- Verified the Redis/Valkey connection.
- Tested the frontend through the deployed API Gateway.

### 6. Notification Service testing

The Notification Service was tested using actual shipment and warehouse events generated during the application workflow.

Verified behavior includes:

- Successful subscription to the `shipment-events` topic.
- Successful subscription to the `warehouse-events` topic.
- Kafka consumer group partition assignments.
- Receipt of shipment creation and shipment status update events.
- Receipt of warehouse dispatch events.
- Notification alert messages printed in Render application logs.

**Shipment event log example:**

```text
==========================================
[NOTIFICATION SERVICE] Alert Triggered!
Received Shipment Event: ...
Sending SMS / Email notification to customer...
==========================================
```

**Warehouse event log example:**

```text
==========================================
[NOTIFICATION SERVICE] Dispatch Alert!
Received Warehouse Event: ...
Sending dispatch update to customer...
==========================================
```

These log messages demonstrate successful event consumption and simulated notification processing.

**Important:** The service does not currently send actual emails or SMS messages. The sending messages shown above are log output, not proof of external message delivery.

### Example successful HTTP responses

| Status | Meaning |
|---|---|
| 200 OK | Successful retrieval or operation |
| 201 Created | Resource successfully created |

Other expected responses depend on the endpoint and business rules, including `400`, `401`, `403`, `404`, and `409`.

### Postman workflow

A typical end-to-end verification sequence:

1. Register a customer.
2. Log in and retain the authentication cookie.
3. Create a shipment.
4. Retrieve the customer's shipments.
5. Retrieve shipment details using its tracking number.
6. Update the shipment to `COLLECTED` as an authorized Courier or Admin.
7. Dispatch the shipment as Warehouse or Admin.
8. Verify the Kafka-driven transition to `IN_TRANSIT`.
9. Complete the remaining delivery stages.
10. Verify tracking information and public tracking.
11. Check Notification Service logs for the corresponding shipment and warehouse events.

---

## Project Structure

```text
ShipTrack/
│
├── README.md
│
├── docs/
│   └── screenshots/
│       ├── login.png
│       ├── registration.png
│       ├── customer-dashboard.png
│       ├── my-shipments.png
│       ├── shipment-booking.png
│       ├── shipment-details.png
│       ├── public-tracking.png
│       ├── warehouse-inventory.png
│       ├── warehouse-dispatch.png
│       ├── courier-operations.png
│       ├── admin-dashboard.png
│       ├── tracking-records.png
│       └── notification-service-logs.png
│
├── backend/
│   ├── api-gateway/
│   ├── eureka-server/
│   ├── user-service/
│   ├── shipment-service/
│   ├── warehouse-service/
│   ├── tracking-service/
│   ├── notification-service/
│   └── docker-compose.yml
│
└── frontend/
    ├── src/
    ├── package.json
    ├── vite.config.js
    ├── Dockerfile
    └── nginx.conf
```

---

## Engineering Scope and Future Improvements

ShipTrack currently demonstrates:

- Independently deployable backend microservices.
- REST API development and integration.
- JWT authentication and role-based authorization.
- Event-driven communication with Kafka.
- Service-specific PostgreSQL databases.
- Redis-compatible caching.
- Eureka service registration.
- Kafka-based notification event consumption.
- Docker-based containerization.
- Cloud deployment with Render, Neon, and Aiven.
- End-to-end API testing using Postman.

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

These are future improvement areas, not features claimed as already implemented.

---

## Author

**Khushi Jat**

- GitHub: [https://github.com/KhushiJat](https://github.com/KhushiJat)
- Project: [ShipTrack — Shipment Tracking & Logistics Platform](https://github.com/KhushiJat/ShipTrack)

Thank you for taking the time to explore ShipTrack!