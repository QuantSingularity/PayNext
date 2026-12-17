# PayNext API Reference

This document describes the HTTP API **as implemented**. All client calls go
through the API gateway (`http://localhost:8002` in the developer stack). The
gateway adds the `/api` prefix; the internal service paths are shown in the
service READMEs and Swagger UIs.

Interactive documentation: user service `http://localhost:8003/swagger-ui.html`,
payment service `http://localhost:8004/swagger-ui.html`.

## Authentication

Obtain a token with `POST /api/users/login` and send it on every other request:

```
Authorization: Bearer <token>
```

- Tokens are HS256 JWTs signed with `JWT_SECRET`.
- Lifetime: **one hour** by default (`JWT_EXPIRATION_MS`).
- There is no refresh token and no server-side revocation; log in again after
  expiry. A deactivated account can no longer log in.
- Roles: `ROLE_USER` (every new account) and `ROLE_ADMIN` (set in the database).

Optional request headers that improve fraud screening:

| Header                              | Meaning                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `X-Device-Id`                       | Random per-device identifier (sent automatically by the web and mobile apps) |
| `X-Client-Country`, `X-Client-City` | Location, normally set by a trusted CDN or proxy                             |

The client IP address is taken from the last `X-Forwarded-For` entry (appended
by the gateway).

## Users (`/api/users`)

| Method and path                                    | Access         | Description                                                                                                    |
| -------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| `POST /api/users/register`                         | public         | Create an account. Password policy: 8-20 characters, upper and lower case, digit, one of `@#$%^&+=`, no spaces |
| `POST /api/users/login`                            | public         | Returns `{ "token": "...", ... }`. Limited to 5 requests per 15 minutes per client address (HTTP 429)          |
| `GET /api/users/me`                                | user           | Identity of the caller                                                                                         |
| `GET /api/users/profile`, `PUT /api/users/profile` | user           | Read / update own profile                                                                                      |
| `GET /api/users/{id}`                              | owner or admin | Read a user record                                                                                             |
| `POST /api/users/change-password`                  | user           | Body `{ "currentPassword", "newPassword" }`                                                                    |
| `DELETE /api/users/{id}`                           | owner or admin | Deactivates the account (it can no longer log in)                                                              |

## Payments (`/api/payments`)

| Method and path                                      | Access        | Description                                                    |
| ---------------------------------------------------- | ------------- | -------------------------------------------------------------- |
| `POST /api/payments`                                 | user          | Create a payment; screened for fraud before it is stored       |
| `GET /api/payments`                                  | user / admin  | Own payments                                                   |
| `GET /api/payments/{id}`                             | owner / admin | One payment (404 for someone else's)                           |
| `GET /api/payments/balance`                          | user          | `{ "balance": <sum of accepted payments>, "currency": "USD" }` |
| `GET`, `POST /api/payments/methods`                  | user          | Stored payment methods (type, provider, last four digits only) |
| `GET`, `POST /api/payments/requests`                 | user          | Payment requests (`payer`, `amount`, `description`)            |
| `POST /api/payments/{id}/review?approve=true\|false` | admin         | Release or decline a payment that is `UNDER_REVIEW`            |

Create a payment:

```json
{
  "amount": 120.5,
  "recipient": "cafe@example.com",
  "description": "Lunch",
  "type": "transfer"
}
```

The server sets the id, user, date, category and status; fraud fields are never
returned. Payment statuses: `PENDING` (accepted), `UNDER_REVIEW` (held),
`DECLINED`. Amounts of 10,000 or more (`FRAUD_REVIEW_AMOUNT`) are always held.
If the fraud service is unreachable the payment is held unless
`FRAUD_FAIL_OPEN=true`.

The balance is the total of the user's accepted payments, not a ledger balance.

## Notifications (`/api/notifications`)

| Method and path                | Access | Description    |
| ------------------------------ | ------ | -------------- |
| `POST /api/notifications/send` | admin  | Send an e-mail |

Notifications to users are sent by the payment service inside the private
network; there are no endpoints to list or read notifications.

## ML services (`/api/ml/...`)

Administrators can call `/api/ml/{service}/...` for the anomaly, churn,
recommendation, credit-scoring and analytics services. Any signed-in user may
call `/api/ml/categorization/**` and `/api/ml/{service}/health`. The fraud
`analyze` and `score` operations are not routed through the gateway; only the
payment service calls them.

## Errors and limits

Errors are JSON, usually `{ "error": "message" }`.

| Status | Meaning                                                              |
| ------ | -------------------------------------------------------------------- |
| 400    | Invalid input (for example a non-positive amount or a weak password) |
| 401    | Missing, invalid or expired token                                    |
| 403    | Authenticated but not allowed                                        |
| 404    | Unknown resource, or a resource that belongs to someone else         |
| 429    | Rate limit exceeded                                                  |

Rate limits (per client address, in memory of each user-service instance):
login 5 per 15 minutes, OTP 3 per 5 minutes, registration 2 per hour, other
requests 100 per minute.

## Not implemented

The following appear in older planning documents but do **not** exist: refunds,
recurring or split payments, payment links, a transaction service, a compliance
(KYC) API, notification listing, password reset by e-mail, and OTP/2FA
endpoints (the OTP service class exists but has no HTTP endpoint).
