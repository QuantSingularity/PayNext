# PayNext Documentation

PayNext is a proof-of-concept payment platform: Spring Boot microservices behind
an API gateway, Python machine-learning services for fraud screening and
analytics, a React web app and an Expo mobile app. It is a bachelor's thesis
project (ELTE Faculty of Informatics) and does not move real money.

## Quick start

```bash
git clone https://github.com/abrar2030/ELTE-Thesis.git
cd ELTE-Thesis/code
cp .env.example .env        # set JWT_SECRET before exposing anything
docker compose up -d        # backend; gateway on http://localhost:8002
cd ../web-frontend && npm install --legacy-peer-deps && npm start
```

## Documents

| Document                                                                     | Content                                  |
| ---------------------------------------------------------------------------- | ---------------------------------------- |
| [INSTALLATION.md](INSTALLATION.md)                                           | Prerequisites and setup                  |
| [USAGE.md](USAGE.md)                                                         | Using the platform                       |
| [API.md](API.md)                                                             | HTTP API as implemented                  |
| [architecture.md](architecture.md)                                           | Design and data flow                     |
| [FEATURE_MATRIX.md](FEATURE_MATRIX.md)                                       | What is implemented, partial or planned  |
| [CONFIGURATION.md](CONFIGURATION.md)                                         | Settings and environment variables       |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md)                                     | Common problems                          |
| [CLI.md](CLI.md)                                                             | Management scripts and tools             |
| [CONTRIBUTING.md](CONTRIBUTING.md)                                           | How to contribute                        |
| [examples/01-user-registration.md](examples/01-user-registration.md)         | Example: registration and authentication |
| [examples/02-payment-processing.md](examples/02-payment-processing.md)       | Example: processing payments             |
| [examples/03-fraud-detection.md](examples/03-fraud-detection.md)             | Example: fraud detection                 |
| [examples/04-ml-services.md](examples/04-ml-services.md)                     | Example: ML services                     |
| [examples/05-kubernetes-deployment.md](examples/05-kubernetes-deployment.md) | Example: Kubernetes deployment           |

Some guides (USAGE, CLI, CONFIGURATION, TROUBLESHOOTING, `examples/`) were
written before the implementation settled and may mention features that are only
planned; [FEATURE_MATRIX.md](FEATURE_MATRIX.md) is the authority.

## Ports

| Stack                                 | user-service | payment-service | notification-service |
| ------------------------------------- | ------------ | --------------- | -------------------- |
| Developer (`code/docker-compose.yml`) | 8003         | 8004            | 8005                 |
| Infrastructure / Helm                 | 8000         | 8003            | 8004                 |

The gateway (8002) and Eureka (8001) use the same ports in both stacks. Do not
mix the two stacks.

## Technology

Java 17, Spring Boot 3.2, Spring Cloud (Gateway, Eureka, OpenFeign),
Resilience4j, Python 3.11 / FastAPI / scikit-learn / TensorFlow, MySQL (developer
stack) or PostgreSQL (infrastructure stack), Redis, Kafka, React 18, Expo,
Docker, Kubernetes/Helm, Terraform, Ansible, GitHub Actions.

Repository: https://github.com/abrar2030/ELTE-Thesis
