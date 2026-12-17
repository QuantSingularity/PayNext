# Architecture

## Overview

```
 Web app (React)      Mobile app (Expo)
        \                  /
         v                v
      API gateway :8002  (JWT validation, role rules, CORS, routing)
        |        \__________ Eureka registry :8001
        v
  user-service   payment-service ----> notification-service
     :8003          :8004   \
                             \--> ML services :9001-9007 (fraud, anomaly, categorization,
                                  churn, recommendation, credit scoring, analytics)
  MySQL (schema per service) - Redis - Kafka
```

Clients talk only to the gateway. It validates the token, applies access rules
and forwards to services found through Eureka. The payment service calls the
user, notification and ML services with OpenFeign, protected by timeouts, a
Resilience4j circuit breaker and fallbacks.

## Services

| Service                 | Responsibility                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| eureka-server           | Service registry                                                                                                                  |
| api-gateway             | Entry point, JWT validation, role rules, CORS, routing                                                                            |
| user-service            | Registration, login (BCrypt, JWT), profiles, change password, deactivation, audit log, rate limiting, OTP logic (no endpoint yet) |
| payment-service         | Payments, methods, requests, risk assessment, review workflow                                                                     |
| notification-service    | E-mail via SMTP                                                                                                                   |
| common-module           | JWT utility and password validator shared by the Java services                                                                    |
| fraud-detection-service | Risk scoring: random forest, isolation forest, autoencoder and six rule components                                                |
| other ML services       | Anomaly detection, categorization, churn, credit scoring, recommendations, analytics (synthetic training data)                    |

There is no transaction service, no compliance service and no RabbitMQ; Kafka is
used optionally by the fraud service to publish analysis events.

## Payment flow

1. Client calls `POST /api/payments` with a token.
2. The gateway validates the token and forwards the request (adding the client
   address to `X-Forwarded-For`).
3. The payment service rejects non-positive amounts, sets id, user, date and
   status itself, categorises the payment and builds history features.
4. It calls the fraud service with amount, merchant, category, history features,
   client IP, device id and country when known.
5. Result mapping: `APPROVED` -> `PENDING`; `DECLINED` -> `DECLINED`; anything
   else, or an unreachable fraud service -> `UNDER_REVIEW`
   (`FRAUD_FAIL_OPEN=true` changes the last case). Amounts of 10,000 or more are
   always held.
6. The payment is saved, the user is notified by e-mail (best effort), and the
   record is returned with fraud details removed.

## Fraud scoring

`risk = 0.35 * ML + 0.15 * velocity + 0.15 * behaviour + 0.10 * geography +
0.10 * device + 0.10 * amount + 0.05 * time of day`, where
`ML = 0.5 * random forest + 0.25 * sigmoid(isolation forest) + 0.25 *
sigmoid(autoencoder error)`. Thresholds: below 0.6 approved, 0.6 to 0.8 under
review, 0.8 and above declined. The geography and device components need the
client context headers; without them they stay near zero.

## Security

BCrypt password hashing and policy; HS256 JWT (1 h default) validated at the
gateway and in services; role rules; ownership checks (other users' payments
answer 404); input validation; per-address rate limiting; request audit log;
fraud fields hidden from clients; only the last four card digits stored; ports of
the developer stack bound to localhost; network policies in the Helm chart.

Known limits: tokens cannot be revoked before expiry, the web app keeps the
token in `localStorage`, rate-limit buckets are per instance, and the
notification and fraud services rely on network isolation instead of
authenticating callers.

## Data

Each service owns its schema; there are no cross-service foreign keys. Developer
stack: MySQL (`user_db`, `payment_db`, `fraud_db`, `notification_db`).
Infrastructure stack: PostgreSQL. Default Spring profile: in-memory H2.

## Deployment

Docker Compose (`code/docker-compose.yml`) for development; a second Compose
variant and a Helm chart under `infrastructure/` (two replicas for Java
services, one for each ML service); Terraform and Ansible for cloud hosts; a
GitHub Actions pipeline (`.github/workflows/cicd.yml`).
