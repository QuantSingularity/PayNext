# PayNext - Backend Monorepo

```
code/
├── backend/           Java microservices (Spring Boot)
│   ├── api-gateway/         Port 8002 - reactive gateway + JWT validation
│   ├── common-module/       Shared JWT utilities + PasswordValidator
│   ├── eureka-server/       Port 8001 - service registry
│   ├── notification-service/ Port 8005 - email notifications (Thymeleaf)
│   ├── payment-service/     Port 8004 - payment processing
│   ├── user-service/        Port 8003 - auth, OTP, audit logging
│   └── pom.xml              Parent Maven POM
│
├── ml-services/       Python ML services (FastAPI)
│   ├── anomaly-detection-service/   Port 9002 - IsolationForest anomaly detection
│   ├── categorization-service/      Port 9005 - TF-IDF + SVC transaction categorization
│   ├── churn-prediction-service/    Port 9003 - LightGBM churn prediction
│   ├── credit-scoring-service/      Port 9006 - RandomForest credit risk scoring
│   ├── data-analytics-service/      Port 9007 - KMeans segmentation + trend analysis
│   ├── fraud-detection-service/     Port 9001 - RF + IsolationForest + AutoEncoder fraud
│   ├── ml-common/                   Shared synthetic data generators
│   └── recommendation-service/      Port 9004 - KMeans + TF-IDF recommendations
│
├── docker-compose.yml  Full stack (infrastructure + all services)
└── run-all.sh          Train models → build Java → docker-compose up
```

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Java 17+ and Maven (for local builds only; Docker builds are self-contained)
- Python 3.11+ (for local ML training only)

### 1. Train ML models (first run only)

```bash
cd ml-services
python train_all.py
```

### 2. Start everything

```bash
# From code/
docker-compose up --build -d
```

Or use the helper script:

```bash
./run-all.sh
```

### 3. Service ports

| Service                   | Port |
| ------------------------- | ---- |
| Eureka Server             | 8001 |
| API Gateway               | 8002 |
| User Service              | 8003 |
| Payment Service           | 8004 |
| Notification Service      | 8005 |
| Fraud Detection Service   | 9001 |
| Anomaly Detection Service | 9002 |
| Churn Prediction Service  | 9003 |
| Recommendation Service    | 9004 |
| Categorization Service    | 9005 |
| Credit Scoring Service    | 9006 |
| Data Analytics Service    | 9007 |

## Environment Variables

Copy `.env.example` to `.env` and configure:

```
JWT_SECRET=<minimum 32-char secret>
DB_PASSWORD=<mysql password>
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your@email.com
MAIL_PASSWORD=your-app-password
TWILIO_ACCOUNT_SID=<optional>
TWILIO_AUTH_TOKEN=<optional>
FRAUD_THRESHOLD_HIGH=0.6
FRAUD_THRESHOLD_CRITICAL=0.8
```

## Building Java services locally

```bash
cd backend
mvn clean package -DskipTests
```

## Running individual ML services locally

```bash
cd ml-services/<service-name>
pip install -r requirements.txt
# Train model first if .joblib files are absent
python <model_script>.py
# Start API
uvicorn <api_script>:app --host 0.0.0.0 --port <port>
```

## ML integration

### Payments

`payment-service` calls two ML services for every `POST /payments`:

| Fraud result              | Payment status |
| ------------------------- | -------------- |
| `APPROVED`                | `PENDING`      |
| `UNDER_REVIEW`            | `UNDER_REVIEW` |
| `DECLINED`                | `DECLINED`     |
| Fraud service unreachable | `UNDER_REVIEW` |

Payments of 10,000 or more are held even if the model approves them, because the
model is trained on synthetic data. Declined and held payments are left out of the balance. The categorization result
is returned as `category`, and is `null` if that service is unavailable.

An administrator releases or declines a held payment with
`POST /api/payments/{id}/review?approve=true|false`.

| Variable                 | Default | Effect                                        |
| ------------------------ | ------- | --------------------------------------------- |
| `FRAUD_CHECK_ENABLED`    | `true`  | Set `false` where the fraud service is absent |
| `FRAUD_FAIL_OPEN`        | `false` | Set `true` to accept payments during outages  |
| `CATEGORIZATION_ENABLED` | `true`  | Set `false` to skip categorization            |
| `FRAUD_REVIEW_AMOUNT`    | `10000` | Hold payments of this size or more; `0` off   |

### Gateway routes

`/api/ml/{service}/{path}` forwards to `/{path}` on the service. For example,
`/api/ml/anomaly/predict_anomaly/`. Fraud paths map to `/api/fraud-detection/{path}`.

| Route                                                                | Access             |
| -------------------------------------------------------------------- | ------------------ |
| `/api/ml/categorization/**`, `/api/ml/*/health`                      | Any signed-in user |
| `/api/ml/fraud/{stats,high-risk,user,review,retrain}`                | `ROLE_ADMIN`       |
| `/api/ml/{anomaly,churn,recommendation,credit-scoring,analytics}/**` | `ROLE_ADMIN`       |
| `/api/notifications/**`                                              | `ROLE_ADMIN`       |
| Fraud `analyze` and `score`                                          | Not exposed        |

Registration always creates `ROLE_USER`. To create an administrator, update the
database and sign in again:

```sql
UPDATE user_db.users SET role = 'ROLE_ADMIN' WHERE username = 'your-user';
```

To find administrator accounts that nobody granted, run `./scripts/audit_admins.sh`
from the repository root
(see [docs/CLI.md](../docs/CLI.md)).

## API contract check

`tests/integration-smoke-test.py` checks that each path the web and mobile clients
call maps through the gateway to a backend endpoint. It compares lists kept in the
script, so it needs no running services, and the lists need updating when routes
change.

```bash
python3 tests/integration-smoke-test.py
```
