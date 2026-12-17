# PayNext Backend

Java microservices, Python machine-learning services and the developer Docker Compose stack.

| Section                                   | What you will find                    |
| ----------------------------------------- | ------------------------------------- |
| [Layout](#layout)                         | Folders in this directory             |
| [Quick start](#quick-start)               | Running the whole stack               |
| [Services and ports](#services-and-ports) | What runs where                       |
| [Configuration](#configuration)           | Environment variables                 |
| [Local development](#local-development)   | Running parts without Compose         |
| [ML integration](#ml-integration)         | Payments screening and gateway routes |
| [API contract check](#api-contract-check) | Client and backend path check         |

## Layout

| Path                            | Contents                                                         |
| ------------------------------- | ---------------------------------------------------------------- |
| `backend/api-gateway/`          | Reactive gateway with JWT validation                             |
| `backend/common-module/`        | Shared JWT utilities and password validator                      |
| `backend/eureka-server/`        | Service registry                                                 |
| `backend/notification-service/` | E-mail notifications (Thymeleaf templates)                       |
| `backend/payment-service/`      | Payments, balances, payment methods and requests                 |
| `backend/user-service/`         | Authentication, profiles and audit logging                       |
| `backend/pom.xml`               | Parent Maven POM                                                 |
| `ml-services/`                  | Seven FastAPI services and shared data generators (`ml-common/`) |
| `tests/`                        | API contract smoke test                                          |
| `docker-compose.yml`            | Developer stack                                                  |
| `run-all.sh`                    | Train missing models, build Java, start Compose                  |

## Quick start

| Requirement               | Needed for                         |
| ------------------------- | ---------------------------------- |
| Docker and Docker Compose | Running the stack                  |
| Java 17 and Maven         | `run-all.sh` and local Java builds |
| Python 3.11               | `run-all.sh` and local ML work     |

```bash
# From code/
cp .env.example .env        # set JWT_SECRET and DB_PASSWORD
docker compose up --build -d
```

The Docker images build the Java services and train the models themselves, so no
local Java or Python is needed for this path.

`./run-all.sh` does the same after training and building on the host. It calls
`docker-compose`.

| Option         | Effect                                                       |
| -------------- | ------------------------------------------------------------ |
| none           | Train only the models that are missing, then build and start |
| `--force-ml`   | Retrain all models                                           |
| `--skip-ml`    | Skip model training                                          |
| `-h`, `--help` | Show usage                                                   |

## Services and ports

All ports are bound to `127.0.0.1`.

| Component            | Port | Role                           |
| -------------------- | ---- | ------------------------------ |
| Eureka Server        | 8001 | Service discovery              |
| API Gateway          | 8002 | Single entry point for clients |
| User Service         | 8003 | Accounts and sign-in           |
| Payment Service      | 8004 | Payments                       |
| Notification Service | 8005 | E-mail                         |
| MySQL                | 3306 | Database                       |
| Redis                | 6379 | Cache                          |
| Kafka                | 9092 | Messaging                      |

| ML service        | Port | Method                                       | Endpoint                        |
| ----------------- | ---- | -------------------------------------------- | ------------------------------- |
| Fraud detection   | 9001 | Random forest, isolation forest, autoencoder | `/api/fraud-detection/*`        |
| Anomaly detection | 9002 | Isolation forest                             | `POST /predict_anomaly/`        |
| Churn prediction  | 9003 | LightGBM                                     | `POST /predict_churn/`          |
| Recommendation    | 9004 | KMeans and TF-IDF                            | `POST /get_recommendations/`    |
| Categorization    | 9005 | TF-IDF and SVC                               | `POST /categorize_transaction/` |
| Credit scoring    | 9006 | Random forest                                | `POST /predict_credit_risk/`    |
| Data analytics    | 9007 | KMeans segmentation and trends               | `/analyze/*`                    |

Every ML service also answers `GET /health`.

## Configuration

Copy `.env.example` to `.env`. Replace every default before exposing the stack.

| Variable                                                         | Default                    | Purpose                                     |
| ---------------------------------------------------------------- | -------------------------- | ------------------------------------------- |
| `JWT_SECRET`                                                     | development value          | Signs tokens; at least 32 random characters |
| `JWT_EXPIRATION_MS`                                              | `3600000`                  | Token lifetime                              |
| `DB_PASSWORD`                                                    | `changeme`                 | MySQL password                              |
| `CORS_ALLOWED_ORIGINS`                                           | local web and Expo origins | Comma-separated browser origins             |
| `SPRING_PROFILES_ACTIVE`                                         | `dev`                      | Spring profile                              |
| `MAIL_HOST`, `MAIL_PORT`                                         | `smtp.gmail.com`, `587`    | SMTP server                                 |
| `MAIL_USERNAME`, `MAIL_PASSWORD`                                 | placeholder                | SMTP account                                |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | placeholder                | Optional SMS credentials                    |
| `HIGH_RISK_COUNTRIES`                                            | `KP,IR,MM`                 | Country codes treated as high risk          |
| `FRAUD_THRESHOLD_HIGH`                                           | `0.6`                      | High-risk score                             |
| `FRAUD_THRESHOLD_CRITICAL`                                       | `0.8`                      | Critical-risk score                         |

## Local development

| Task                    | Command                                                |
| ----------------------- | ------------------------------------------------------ |
| Build all Java services | `cd backend && mvn clean package -DskipTests`          |
| Run Java tests          | `cd backend && mvn test -Dspring.profiles.active=test` |
| Train missing models    | `cd ml-services && python train_all.py`                |
| Retrain all models      | `cd ml-services && python train_all.py --force`        |

To run one ML service on the host:

```bash
cd ml-services/<service-name>
pip install -r requirements.txt
python <model_script>.py    # not needed for data analytics
uvicorn <api_module>:app --host 0.0.0.0 --port <port>
```

For fraud detection, first run `python data_generator.py` in `ml-common/`.

## ML integration

### Payments

`payment-service` calls the fraud and categorization services for every
`POST /payments`.

| Fraud result              | Payment status |
| ------------------------- | -------------- |
| `APPROVED`                | `PENDING`      |
| `UNDER_REVIEW`            | `UNDER_REVIEW` |
| `DECLINED`                | `DECLINED`     |
| Fraud service unreachable | `UNDER_REVIEW` |

Payments of 10,000 or more are held even if the model approves them, because the
model is trained on synthetic data. Declined and held payments are left out of
the balance. The categorization result is returned as `category`, and is `null`
if that service is unavailable. An administrator releases or declines a held
payment with `POST /api/payments/{id}/review?approve=true|false`.

| Variable                 | Default | Effect                                               |
| ------------------------ | ------- | ---------------------------------------------------- |
| `FRAUD_CHECK_ENABLED`    | `true`  | Set `false` where the fraud service is absent        |
| `FRAUD_FAIL_OPEN`        | `false` | Set `true` to accept payments during outages         |
| `CATEGORIZATION_ENABLED` | `true`  | Set `false` to skip categorization                   |
| `FRAUD_REVIEW_AMOUNT`    | `10000` | Hold payments of this size or more; `0` turns it off |

### Gateway routes

`/api/ml/{service}/{path}` forwards to `/{path}` on the service, for example
`/api/ml/anomaly/predict_anomaly/`. Fraud paths map to `/api/fraud-detection/{path}`.

| Route                                                                | Access             |
| -------------------------------------------------------------------- | ------------------ |
| `/api/ml/categorization/**`, `/api/ml/*/health`                      | Any signed-in user |
| `/api/ml/fraud/{stats,high-risk,user,review,retrain}`                | `ROLE_ADMIN`       |
| `/api/ml/{anomaly,churn,recommendation,credit-scoring,analytics}/**` | `ROLE_ADMIN`       |
| `/api/notifications/**`                                              | `ROLE_ADMIN`       |
| Fraud `analyze` and `score`                                          | Not exposed        |

### Administrators

Registration always creates `ROLE_USER`. To create an administrator, update the
database and sign in again:

```sql
UPDATE user_db.users SET role = 'ROLE_ADMIN' WHERE username = 'your-user';
```

To find administrator accounts that nobody granted, run `./scripts/audit_admins.sh`
from the repository root (see [docs/CLI.md](../docs/CLI.md)).

## API contract check

The smoke test checks that each path the web and mobile clients call maps through
the gateway to a backend endpoint. It compares lists kept in the script, so it
needs no running services, and the lists need updating when routes change.

```bash
python3 tests/integration-smoke-test.py
```
