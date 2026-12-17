# PayNext Helm Chart

Deploys the PayNext services to a Kubernetes cluster.

| Section                                 | What you will find            |
| --------------------------------------- | ----------------------------- |
| [Prerequisites](#prerequisites)         | Tools and versions            |
| [Install](#install)                     | Secret, install and access    |
| [Services](#services)                   | Ports, replicas and limits    |
| [Configuration](#configuration)         | `values.yaml` keys            |
| [Templates](#templates)                 | What the chart creates        |
| [Operational notes](#operational-notes) | Database, network and backups |

## Prerequisites

| Requirement      | Notes                                                     |
| ---------------- | --------------------------------------------------------- |
| Kubernetes       | CI validates against 1.28                                 |
| Helm 3           | CI uses 3.16                                              |
| `kubectl`        | Configured for your cluster                               |
| Container images | `elte-thesis/*` images built and available to the cluster |

## Install

Run these from `infrastructure/`. Use the `paynext` namespace; the chart expects it.

Create the Secret first and keep a safe copy of its values:

```bash
kubectl create namespace paynext
kubectl create secret generic paynext-secrets --namespace paynext \
  --from-literal=jwt_secret=$(openssl rand -hex 32) \
  --from-literal=db_username=paynext \
  --from-literal=db_password=$(openssl rand -hex 24)
```

| Secret key      | Required                          |
| --------------- | --------------------------------- |
| `jwt_secret`    | Yes                               |
| `db_username`   | Yes                               |
| `db_password`   | Yes                               |
| `mail_username` | No, only for notification e-mails |
| `mail_password` | No, only for notification e-mails |

Then install:

```bash
helm install paynext ./kubernetes --namespace paynext
```

| Task              | Command                                                     |
| ----------------- | ----------------------------------------------------------- |
| Upgrade           | `helm upgrade paynext ./kubernetes --namespace paynext`     |
| Preview manifests | `helm template paynext ./kubernetes --namespace paynext`    |
| Lint              | `helm lint ./kubernetes`                                    |
| Smoke test        | `helm test paynext --namespace paynext`                     |
| Reach the gateway | `kubectl port-forward -n paynext svc/api-gateway 8002:8002` |
| Remove            | `helm uninstall paynext --namespace paynext`                |

## Services

| Service                     | Port | Replicas | CPU limit | Memory limit |
| --------------------------- | ---- | -------- | --------- | ------------ |
| `eureka-server`             | 8001 | 2        | 500m      | 512Mi        |
| `api-gateway`               | 8002 | 2        | 500m      | 512Mi        |
| `user-service`              | 8000 | 2        | 500m      | 512Mi        |
| `payment-service`           | 8003 | 2        | 500m      | 512Mi        |
| `notification-service`      | 8004 | 2        | 500m      | 512Mi        |
| `fintech-payment-frontend`  | 80   | 2        | 250m      | 256Mi        |
| `fraud-detection-service`   | 9001 | 1        | 1000m     | 1536Mi       |
| `anomaly-detection-service` | 9002 | 1        | 500m      | 512Mi        |
| `churn-prediction-service`  | 9003 | 1        | 500m      | 512Mi        |
| `recommendation-service`    | 9004 | 1        | 500m      | 512Mi        |
| `categorization-service`    | 9005 | 1        | 500m      | 512Mi        |
| `credit-scoring-service`    | 9006 | 1        | 500m      | 512Mi        |
| `data-analytics-service`    | 9007 | 1        | 500m      | 512Mi        |

These ports differ from the developer Compose stack in `code/`.

## Configuration

Everything is set in `values.yaml`.

| Key                                | Purpose                                  |
| ---------------------------------- | ---------------------------------------- |
| `services.<name>.enabled`          | Deploy the service or not                |
| `services.<name>.replicaCount`     | Number of pods                           |
| `services.<name>.image.repository` | Image name                               |
| `services.<name>.image.tag`        | Image tag                                |
| `services.<name>.service`          | Service type and ports                   |
| `services.<name>.env`              | Environment variables                    |
| `services.<name>.resources`        | Requests and limits                      |
| `services.<name>.livenessProbe`    | Liveness probe                           |
| `services.<name>.readinessProbe`   | Readiness probe                          |
| `secrets.existingSecret`           | Name of the Secret (`paynext-secrets`)   |
| `database.*`                       | PostgreSQL host, port and bundled server |
| `mail.host`, `mail.port`           | SMTP server                              |

## Templates

| Path                                        | Creates                                         |
| ------------------------------------------- | ----------------------------------------------- |
| `templates/services.yaml`                   | A Deployment and Service for each enabled entry |
| `templates/_deployment.tpl`, `_service.tpl` | The shared definitions behind them              |
| `templates/database/`                       | Bundled PostgreSQL                              |
| `templates/network/`                        | Network policies                                |
| `templates/rbac/`                           | Admin and viewer roles                          |
| `templates/monitoring/`                     | Prometheus                                      |
| `templates/backup/`                         | Backup CronJob and volume                       |
| `templates/tests/`                          | Helm test pod                                   |
| `templates/_secrets.example.yaml`           | Reference for the Secret's keys                 |

## Operational notes

### Database

The bundled PostgreSQL is a single pod with a persistent volume: no replica and
no database backup. For production, use a managed server:

```bash
helm upgrade paynext ./kubernetes --namespace paynext \
  --set database.bundled.enabled=false --set database.host=db.example.com
```

| Database to create on that server | Used by         |
| --------------------------------- | --------------- |
| `user_service_db`                 | User service    |
| `payment_service_db`              | Payment service |
| `fraud_db`                        | Fraud detection |

### Network and backups

| Topic           | Detail                                                                     |
| --------------- | -------------------------------------------------------------------------- |
| Network access  | Denied by default; allowed paths are in `templates/network/`               |
| Backup contents | Kubernetes object manifests only, not database data                        |
| Backup secrecy  | Secrets are saved base64-encoded, not encrypted; protect the backup volume |
| Backup schedule | Daily at 01:00, set directly in the CronJob template                       |
