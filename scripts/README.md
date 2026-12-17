# PayNext Scripts

Helper scripts for building, running, testing and maintaining PayNext.

| Section                                           | What you will find                           |
| ------------------------------------------------- | -------------------------------------------- |
| [Overview](#overview)                             | Every script, where to run it and its status |
| [Running services](#running-services)             | Start, stop and build                        |
| [Testing](#testing)                               | Test runners                                 |
| [Databases and accounts](#databases-and-accounts) | Database tasks and administrator audit       |
| [Build and deployment](#build-and-deployment)     | Images, Compose and Kubernetes               |
| [Code quality](#code-quality)                     | Formatting and linting                       |
| [Known issues](#known-issues)                     | What does not work yet                       |

## Overview

Many scripts resolve paths against the current directory, so **where you run them
matters**. "Root" means the repository root.

| Script                        | Purpose                                   | Run from                          | Status                      |
| ----------------------------- | ----------------------------------------- | --------------------------------- | --------------------------- |
| `paynext.sh`                  | Build, start, stop and list Java services | Anywhere                          | Works                       |
| `manage-services.sh`          | Clean, build or run one or all services   | `code/`                           | Backend only                |
| `start-service.sh`            | Run one service from its JAR              | `code/`                           | Not working                 |
| `run_all_tests.sh`            | Test all Java and JavaScript projects     | Anywhere                          | Works                       |
| `run_tests.sh`                | Test selected components                  | `code/` or root                   | Use with care               |
| `db_manager.sh`               | MySQL and MongoDB tasks                   | Root                              | Partly outdated             |
| `audit_admins.sh`             | List and demote elevated accounts         | Root                              | Works                       |
| `init-db.sql`                 | Creates the MySQL databases               | Used by `code/docker-compose.yml` | Works                       |
| `maven-build-and-compose.sh`  | Maven build, then Compose                 | `code/`                           | Works, skips the web build  |
| `docker-build-and-compose.sh` | Build images and manage Compose           | `code/`                           | `start` and `stop` only     |
| `docker-auto-build-push.sh`   | Build and push images                     | `code/`                           | Not working                 |
| `kubernetes-auto-deploy.sh`   | Deploy one service to Minikube            | `code/`                           | Not working                 |
| `dev_environment_setup.sh`    | Full environment setup                    | None                              | Outdated                    |
| `lint-all.sh`                 | Format and lint                           | `code/`                           | Rewrites files, see warning |

"Status" comes from reading the scripts against the current repository layout.

## Running services

### paynext.sh

Needs Maven and netcat (`nc`). Start MySQL, Redis and Kafka, and export the
variables from `code/.env.example`, before starting services.

| Command                                | Effect                                             |
| -------------------------------------- | -------------------------------------------------- |
| `./scripts/paynext.sh build [service]` | `mvn clean install` for one or all services        |
| `./scripts/paynext.sh start [service]` | Start in the background with `mvn spring-boot:run` |
| `./scripts/paynext.sh stop [service]`  | Stop one or all services                           |
| `./scripts/paynext.sh list`            | Show process IDs and status                        |

| Service                | Port |
| ---------------------- | ---- |
| `eureka-server`        | 8001 |
| `api-gateway`          | 8002 |
| `user-service`         | 8003 |
| `payment-service`      | 8004 |
| `notification-service` | 8005 |

Logs are written to `code/backend/logs/` and process IDs to `code/backend/pids/`.
On a clean machine, first build everything once so `common-module` is installed:

```bash
(cd code/backend && mvn clean install -DskipTests)
```

### manage-services.sh

Takes exactly two arguments and needs Docker and `docker-compose`.

```bash
# From code/
../scripts/manage-services.sh <clean|build|run> <service-name|all>
```

| Command | Backend services                | ML services                                    |
| ------- | ------------------------------- | ---------------------------------------------- |
| `clean` | `mvn clean`                     | Not supported                                  |
| `build` | `mvn clean install -DskipTests` | Looks for `ml_services/`, which does not exist |
| `run`   | `docker-compose up -d --build`  | `docker-compose up -d --build`                 |

The frontend entries expect `web-frontend/` inside the current directory.

## Testing

| Feature                     | `run_all_tests.sh`                | `run_tests.sh`                                   |
| --------------------------- | --------------------------------- | ------------------------------------------------ |
| Scope                       | All Java services, web and mobile | Chosen component or service                      |
| Options                     | `-d <project directory>`          | `--type`, `--component`, `--service`, `--report` |
| Output                      | `test-logs/`, `test-reports/`     | `test-reports/`                                  |
| Exit status on test failure | Reports the failure               | Still prints success                             |

| `run_tests.sh` option | Values                                                               |
| --------------------- | -------------------------------------------------------------------- |
| `--type`              | `unit`, `integration`, `e2e`, `all` (default)                        |
| `--component`         | `backend`, `web-frontend`, `mobile-frontend`, `e2e`, `all` (default) |
| `--service`           | One backend service, with `--component backend`                      |
| `--report`            | Generate an HTML report                                              |

| Task         | Command                                                  |
| ------------ | -------------------------------------------------------- |
| Everything   | `./scripts/run_all_tests.sh`                             |
| Backend only | `cd code && ../scripts/run_tests.sh --component backend` |
| Web only     | `./scripts/run_tests.sh --component web-frontend`        |

Read the output of `run_tests.sh` rather than relying on its final message.

## Databases and accounts

### audit_admins.sh

Lists every account above customer level. It changes nothing unless you pass a
demote option.

| Option                     | Meaning                            |
| -------------------------- | ---------------------------------- |
| `--engine postgres\|mysql` | Database type (default `postgres`) |
| `--database NAME`          | User database                      |
| `--docker CONTAINER`       | Run the client inside a container  |
| `--keep NAME,NAME`         | Accounts that stay administrators  |
| `--demote-others`          | Demote all others (needs `--keep`) |
| `--demote-all`             | Demote every elevated account      |

| Exit status | Meaning                    |
| ----------- | -------------------------- |
| 0           | Nothing unexpected         |
| 2           | Unexpected accounts remain |
| 1           | Error                      |

```bash
MYSQL_PWD="$DB_PASSWORD" ./scripts/audit_admins.sh --engine mysql --docker paynext-mysql
```

After demoting anyone, change `JWT_SECRET` and restart the gateway, user service
and payment service.

### db_manager.sh

| MySQL command          | MongoDB command          | Effect                                |
| ---------------------- | ------------------------ | ------------------------------------- |
| `mysql-init`           | `mongodb-init`           | Create the database and user          |
| `mysql-migrate [dir]`  | none                     | Run SQL migrations                    |
| `mysql-seed [file]`    | `mongodb-seed [file]`    | Load test data                        |
| `mysql-backup [dir]`   | `mongodb-backup [dir]`   | Save a compressed backup              |
| `mysql-restore <file>` | `mongodb-restore <file>` | Restore a backup                      |
| `mysql-reset`          | `mongodb-reset`          | Drop and recreate, after confirmation |

The combined commands are `init-all`, `seed-all`, `backup-all` and `reset-all`.

| Point to note        | Detail                                                                                |
| -------------------- | ------------------------------------------------------------------------------------- |
| Settings             | Read from `.env` in the current directory; otherwise every value is `paynext`         |
| Connection           | Uses `-h localhost`, which MySQL clients treat as a local socket, not the Docker port |
| Migrations and seeds | The default `backend/db/` paths do not exist; pass your own                           |
| MongoDB              | PayNext does not currently use it                                                     |

## Build and deployment

| Script                        | Usage            | What it does                                                                |
| ----------------------------- | ---------------- | --------------------------------------------------------------------------- |
| `maven-build-and-compose.sh`  | no arguments     | `mvn clean package -DskipTests`, then `docker-compose up --build -d --wait` |
| `docker-build-and-compose.sh` | `start`, `stop`  | Starts or stops the Compose stack                                           |
| `docker-build-and-compose.sh` | `build`, `all`   | Fails at the image step, see [Known issues](#known-issues)                  |
| `docker-auto-build-push.sh`   | `<version-tag>`  | Needs `DOCKER_USERNAME` and `DOCKER_PASSWORD`                               |
| `kubernetes-auto-deploy.sh`   | `<service-name>` | Builds an image in Minikube and applies manifests                           |

For Kubernetes, use the [Helm chart](../infrastructure/kubernetes/README.md). To
run the stack locally, see the [backend guide](../code/README.md).

## Code quality

`lint-all.sh` needs Maven, `yamllint`, `yq` and `dos2unix`.

**Warning:** it reformats YAML files with `yq`, which can remove comments and
change the layout. Commit your work before running it.

| Step       | Action                                                      |
| ---------- | ----------------------------------------------------------- |
| Java       | `mvn spotless:apply` for each POM under `backend/`          |
| YAML       | Fix line endings, reformat with `yq`, check with `yamllint` |
| JavaScript | `eslint --fix` in `web-frontend/`, if present               |
| Cleanup    | Delete `.bak` and `.tmp` files                              |
