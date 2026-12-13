# PayNext

[![CI/CD Status](https://img.shields.io/github/actions/workflow/status/quantsingularity/PayNext/cicd.yml?branch=main&label=CI%2FCD&logo=github)](https://github.com/quantsingularity/PayNext/actions/workflows/cicd.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Java 17](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![Node 20](https://img.shields.io/badge/Node-20-339933?logo=nodedotjs&logoColor=white)

PayNext is a digital payment platform built as Java microservices (a Eureka registry, a Spring Cloud Gateway, and user, payment, and notification services on Spring Boot 3.2), paired with a React web dashboard and an Expo mobile app. Seven Python/FastAPI machine learning services cover fraud detection, credit scoring, and analytics. The payment service calls fraud detection and categorization on every payment, and the gateway exposes the other functions under `/api/ml`.

<div align="center">
  <img src="docs/images/homepage.bmp" alt="PayNext HomePage" width="100%">
</div>

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Feature Status](#feature-status)
- [Technology Stack](#technology-stack)
- [Installation and Setup](#installation-and-setup)
- [Running the Stack](#running-the-stack)
- [API Surface](#api-surface)
- [Testing](#testing)
- [CI/CD Pipeline](#cicd-pipeline)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Overview

| Topic              | Summary                                                                                            |
| :----------------- | :------------------------------------------------------------------------------------------------- |
| Deployment model   | Five Java services and seven ML services, each in its own container.                               |
| Public API         | The gateway exposes `/api/users`, `/api/payments`, `/api/notifications` (admin), and `/api/ml`.    |
| ML tier            | FastAPI services. Payments are screened for fraud and categorized as they are made.                |
| Service-to-service | The payment service calls the user and notification services through Feign clients with fallbacks. |
| Local stack        | `code/docker-compose.yml` runs MySQL, Redis, Zookeeper, Kafka, and every Java and ML service.      |

## Architecture

```mermaid
flowchart TD
    web["web-frontend (React)"] --> gw
    mobile["mobile-frontend (Expo)"] --> gw
    gw["api-gateway (Spring Cloud Gateway)"]
    gw --> user["user-service"]
    gw --> pay["payment-service"]
    gw --> notif["notification-service"]
    pay --> user
    pay --> notif
    gw -. discovery .-> eureka["eureka-server"]
    user --> stores[("MySQL, Redis")]
    pay --> stores
    pay --> ml["ML services (FastAPI)"]
    gw --> ml
    ml -->|"fraud detection"| infra[("MySQL, Redis, Kafka")]
```

| Service                    | Local port | Responsibilities                                           |
| :------------------------- | :--------- | :--------------------------------------------------------- |
| Eureka server              | 8001       | Service registry                                           |
| API gateway                | 8002       | Routing under `/api` and JWT checks                        |
| User service               | 8003       | Registration, login, profile                               |
| Payment service            | 8004       | Payments, payment methods, balance, payment requests       |
| Notification service       | 8005       | Sending notifications                                      |
| Fraud detection            | 9001       | Transaction analysis, risk scoring, review, and retraining |
| Anomaly detection          | 9002       | Anomaly prediction                                         |
| Churn prediction           | 9003       | Churn prediction                                           |
| Recommendation             | 9004       | Recommendations                                            |
| Transaction categorization | 9005       | Transaction categorization                                 |
| Credit scoring             | 9006       | Credit risk prediction                                     |
| Data analytics             | 9007       | User segmentation, transaction trends, geospatial patterns |
| Web dashboard              | 3000       | React UI (`npm start`)                                     |

A new payment is `PENDING`, `UNDER_REVIEW` (suspicious, at least 10,000, or the fraud
service is unreachable), or `DECLINED`. See [code/README.md](code/README.md) for the settings.

See [docs/architecture.md](docs/architecture.md) for detail.

## Project Structure

| Path               | Purpose                                                                              |
| :----------------- | :----------------------------------------------------------------------------------- |
| `code/backend`     | Java services and the shared `common-module` (Maven multi-module)                    |
| `code/ml-services` | Seven FastAPI services, plus `ml-common` for shared data generation                  |
| `web-frontend`     | React (Create React App) dashboard                                                   |
| `mobile-frontend`  | Expo Router app                                                                      |
| `infrastructure`   | Docker Compose, a Helm chart, Terraform (AWS), Ansible, and monitoring configuration |
| `scripts`          | Setup, build, run, test, and deployment scripts                                      |
| `docs`             | Project documentation                                                                |
| `.github`          | CI/CD workflow and its documentation                                                 |

## Feature Status

| Component                | Status and details                                                                                                                        |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Gateway and registry** | Eureka server, plus gateway routes that strip the `/api` prefix and load balance to the three business services.                          |
| **User service**         | Registration, login, JWT issuance, and profile management, with rate limiting and audit logging.                                          |
| **Payment service**      | Initiating and listing payments, payment methods, balance, and payment requests. There is no separate transaction service.                |
| **Notification service** | Sends notifications through `/notifications/send`, with an email notification service.                                                    |
| **Auth**                 | JWT signed with `JWT_SECRET`. A development-only placeholder is used when it is not set, so set it outside local development.             |
| **Resilience**           | Resilience4j circuit breaker configuration and Feign fallbacks in the payment service.                                                    |
| **Fraud detection**      | Random Forest, Isolation Forest, and a Keras autoencoder, with persistence, user profiles, caching, and Kafka publishing.                 |
| **Other ML services**    | Credit scoring, anomaly detection, churn prediction, categorization, recommendations, and analytics, each with its own FastAPI app.       |
| **Web dashboard**        | React (JavaScript) with Material-UI and Framer Motion, covering authentication, dashboard, payment, history, profile, and settings pages. |
| **Mobile app**           | Expo Router (TypeScript) with QR code scanning through `expo-camera` and React Context for auth state.                                    |

## Technology Stack

| Area               | Technology                                                               |
| :----------------- | :----------------------------------------------------------------------- |
| Backend services   | Java 17, Spring Boot 3.2.0, Spring Cloud 2023.0.0, Maven                 |
| Discovery, routing | Netflix Eureka, Spring Cloud Gateway                                     |
| Resilience         | Resilience4j                                                             |
| Auth               | JJWT (JSON Web Tokens)                                                   |
| Data layer         | MySQL and Redis (local stack), PostgreSQL (infrastructure Compose files) |
| Messaging          | Kafka (used by the fraud detection service)                              |
| ML services        | Python 3.11, FastAPI, scikit-learn, TensorFlow/Keras, LightGBM           |
| API docs           | springdoc-openapi on the user and payment services                       |
| Web frontend       | React 18, Create React App, Material-UI, Framer Motion, axios            |
| Mobile frontend    | React Native, Expo Router, TypeScript                                    |
| Infrastructure     | Docker, Docker Compose, Kubernetes (Helm), Terraform, Ansible            |
| Monitoring         | Prometheus, Grafana                                                      |
| CI/CD              | GitHub Actions                                                           |
| Testing            | JUnit and Spring Boot Test, pytest, Jest                                 |

## Installation and Setup

Prerequisites: Java 17, Maven, Node.js 20+, Python 3.11, and Docker.

```bash
git clone https://github.com/quantsingularity/PayNext.git
cd PayNext

# Java backend
(cd code/backend && mvn clean install)

# ML services (use one virtual environment per service to avoid version conflicts)
cd code/ml-services/fraud-detection-service
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
deactivate
cd ../../..

# Web frontend
(cd web-frontend && npm install --legacy-peer-deps)

# Mobile frontend
(cd mobile-frontend && npm install --legacy-peer-deps)
```

Environment-specific instructions are in [docs/INSTALLATION.md](docs/INSTALLATION.md).

## Running the Stack

```bash
# Full local stack with Docker Compose (from code/)
cd code
docker compose up -d

# Alternative: train any missing ML models on the host, then build and start (from code/)
./run-all.sh

# Alternative: run the Java services with Maven (from code/, after mvn clean install)
docker compose up -d mysql redis
../scripts/paynext.sh start        # or: ../scripts/paynext.sh start payment-service
../scripts/paynext.sh list         # PIDs and status
```

```bash
# Web dashboard (from web-frontend)
npm start

# Mobile app (from mobile-frontend)
npm start                          # press w for web, a for Android, i for iOS
```

| Access point                | URL                                     |
| :-------------------------- | :-------------------------------------- |
| Web dashboard               | `http://localhost:3000`                 |
| API gateway                 | `http://localhost:8002`                 |
| Swagger UI, user service    | `http://localhost:8003/swagger-ui.html` |
| Swagger UI, payment service | `http://localhost:8004/swagger-ui.html` |

See [docs/USAGE.md](docs/USAGE.md) and [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## API Surface

Gateway base URL: `http://localhost:8002/api`. Login and registration are public; other `/api` routes require a JWT. Administrators can release a held payment with `POST /api/payments/{id}/review?approve=true`. Full request and response shapes are in [docs/API.md](docs/API.md).

| Service      | Endpoints                                                                         |
| :----------- | :-------------------------------------------------------------------------------- |
| User         | `/api/users/{register,login,me,profile}`, `/api/users/{id}`                       |
| Payment      | `/api/payments`, `/api/payments/{balance,methods,requests}`, `/api/payments/{id}` |
| Notification | `/api/notifications/send` (admin)                                                 |

Through the gateway, `/api/ml/{service}/...` reaches each ML service. Categorization and health checks need a signed-in user, everything else needs `ROLE_ADMIN`, and fraud `analyze` and `score` are not exposed. The paths below are the services' own.

| Service (port)         | Endpoints                                                                                                                                      |
| :--------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| Fraud detection (9001) | `/api/fraud-detection/{analyze,score,stats,high-risk,retrain}`, `/user/{user_id}/profile` and `/review/{transaction_id}` under the same prefix |
| Anomaly (9002)         | `/predict_anomaly/`                                                                                                                            |
| Churn (9003)           | `/predict_churn/`                                                                                                                              |
| Recommendation (9004)  | `/get_recommendations/`                                                                                                                        |
| Categorization (9005)  | `/categorize_transaction/`                                                                                                                     |
| Credit scoring (9006)  | `/predict_credit_risk/`                                                                                                                        |
| Data analytics (9007)  | `/analyze/user_segmentation/`, `/analyze/transaction_trends/`, `/analyze/geospatial_patterns/`                                                 |

## Testing

| Suite       | Directory                 | Run locally        |
| :---------- | :------------------------ | :----------------- |
| Java        | `code/backend`            | `mvn test`         |
| ML services | `code/ml-services/<name>` | `pytest tests/`    |
| Web         | `web-frontend`            | `CI=true npm test` |
| Mobile      | `mobile-frontend`         | `npm run test:ci`  |

Run each command from the directory shown, or run the Java and frontend suites together with `./scripts/run_all_tests.sh`. All four suites run in CI. See [CI/CD Pipeline](#cicd-pipeline).

## CI/CD Pipeline

GitHub Actions (`.github/workflows/cicd.yml`) runs on pushes and pull requests to `main` and `develop`, and on manual dispatch. Every job after the first depends on **Code Quality Checks**, so the other seven run in parallel once it passes.

| #   | Job                           | Depends on          | What it does                                                                                                                         |
| :-- | :---------------------------- | :------------------ | :----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Code Quality Checks           | None                | Google Java Format check and a repository-wide Prettier check                                                                        |
| 2   | Backend Test & Build          | Code Quality Checks | Maven install, JAR artifact upload, `mvn test`, and a JUnit report                                                                   |
| 3   | ML Services Test & Validation | Code Quality Checks | Per-service virtual environment, byte-compile, data generator and FastAPI import checks, and pytest with coverage                    |
| 4   | Web-Frontend Test & Build     | Code Quality Checks | `npm ci`, Jest tests, production build, and artifact upload                                                                          |
| 5   | Mobile-Frontend Test & Build  | Code Quality Checks | `npm ci`, Jest tests (`test:ci`), Expo web export, and artifact upload                                                               |
| 6   | Docs Validation               | Code Quality Checks | markdownlint, offline link and anchor checks, code block syntax checks, docs consistency checks, and an advisory external link check |
| 7   | Infrastructure Validation     | Code Quality Checks | Terraform, Helm and kubeconform, Ansible, yamllint, Docker Compose, hadolint, frontend image build, and a hard-coded secret scan     |
| 8   | Scripts Validation            | Code Quality Checks | ShellCheck, syntax and shebang checks, executable-bit checks, and `--help` smoke tests                                               |

The step-by-step breakdown of each job is in [.github/readme/README.md](.github/readme/README.md).

## Documentation

| Document                                           | Contents                               |
| :------------------------------------------------- | :------------------------------------- |
| [docs/README.md](docs/README.md)                   | Documentation index                    |
| [docs/architecture.md](docs/architecture.md)       | System architecture                    |
| [docs/API.md](docs/API.md)                         | REST API reference                     |
| [docs/INSTALLATION.md](docs/INSTALLATION.md)       | Setup for all components               |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md)     | Environment variables and config       |
| [docs/USAGE.md](docs/USAGE.md)                     | Running and using the platform         |
| [docs/CLI.md](docs/CLI.md)                         | Helper scripts reference               |
| [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md)   | Feature status, implemented vs planned |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common issues and fixes                |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)       | Contribution guide                     |
| [docs/examples/](docs/examples/)                   | Worked examples                        |

## Contributing

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
