# PayNext Scripts

Helper scripts for building, running, testing and maintaining PayNext.

| Section                                                     | What you will find                     |
| ----------------------------------------------------------- | -------------------------------------- |
| [Overview](#overview)                                       | Every script and what it does          |
| [Requirements](#requirements)                               | Tools and shell version                |
| [Running services](#running-services)                       | Start, stop and build                  |
| [Testing](#testing)                                         | Test runners                           |
| [Databases and accounts](#databases-and-accounts)           | Database tasks and administrator audit |
| [Build and deployment](#build-and-deployment)               | Images, Compose and Kubernetes         |
| [Code quality](#code-quality)                               | Checks and fixes                       |
| [Behaviour all scripts share](#behaviour-all-scripts-share) | Paths, exit codes, helpers             |

## Overview

Every script works from any directory and accepts `--help`.

| Script                        | Purpose                                                           |
| ----------------------------- | ----------------------------------------------------------------- |
| `paynext.sh`                  | Build, start, stop and list the Java services on the host         |
| `start-service.sh`            | Run one Java service in the foreground                            |
| `manage-services.sh`          | Clean, build or run one service or all                            |
| `run_all_tests.sh`            | Test every Java, ML and frontend component                        |
| `run_tests.sh`                | Test chosen components and test types                             |
| `db_manager.sh`               | Create, migrate, seed, back up, restore and reset MySQL databases |
| `audit_admins.sh`             | List and demote elevated accounts                                 |
| `init-db.sql`                 | Creates the MySQL databases; mounted by `code/docker-compose.yml` |
| `maven-build-and-compose.sh`  | Maven build, then start the Compose stack                         |
| `docker-build-and-compose.sh` | Build images and manage the Compose stack                         |
| `docker-auto-build-push.sh`   | Build images and push them to a registry                          |
| `kubernetes-auto-deploy.sh`   | Build in Minikube and install the Helm chart                      |
| `dev_environment_setup.sh`    | Prepare a development machine                                     |
| `lint-all.sh`                 | Check or fix code style                                           |
| `lib/common.sh`               | Shared helpers (sourced, not run)                                 |

## Requirements

| Tool                      | Needed by                                                                  |
| ------------------------- | -------------------------------------------------------------------------- |
| bash 4 or newer           | All scripts (macOS: `brew install bash`)                                   |
| Java 17 and Maven         | `paynext.sh`, `start-service.sh`, Java tests, `maven-build-and-compose.sh` |
| Docker and Docker Compose | Compose, image and Kubernetes scripts; Compose v2 and v1 both work         |
| Node.js 20 and npm        | Web and mobile commands                                                    |
| Python 3                  | ML tests                                                                   |
| `mysql` client            | `db_manager.sh`, unless you use `--docker`                                 |
| Minikube, `kubectl`, Helm | `kubernetes-auto-deploy.sh`                                                |

## Running services

### paynext.sh

Start MySQL, Redis and Kafka first (for example `scripts/dev_environment_setup.sh --with-infra`).

| Command                        | Effect                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| `paynext.sh build [service]`   | Maven build of one service (with `common-module`) or all; tests are skipped unless `RUN_TESTS=1` |
| `paynext.sh start [service]`   | Start from the built JAR and wait until the port opens                                           |
| `paynext.sh stop [service]`    | Stop gracefully, then force after 30 seconds                                                     |
| `paynext.sh restart [service]` | Stop, then start                                                                                 |
| `paynext.sh list`              | PID, port and status of each service                                                             |

| Service                | Port |
| ---------------------- | ---- |
| `eureka-server`        | 8001 |
| `api-gateway`          | 8002 |
| `user-service`         | 8003 |
| `payment-service`      | 8004 |
| `notification-service` | 8005 |

Logs go to `code/backend/logs/` and PIDs to `code/backend/pids/`. `START_TIMEOUT` (default 150 seconds) sets how long to wait for a port.

`start-service.sh <service> [--port N]` runs one service in the foreground until Ctrl+C.

### manage-services.sh

```bash
scripts/manage-services.sh <clean|build|run> <service|all>
```

| Command | Java services | ML services   | web and mobile                         |
| ------- | ------------- | ------------- | -------------------------------------- |
| `clean` | `mvn clean`   | Not supported | Remove `node_modules`, `build`, `dist` |
| `build` | Maven build   | Docker image  | `npm ci`, then build                   |
| `run`   | Compose `up`  | Compose `up`  | Development server                     |

## Testing

| Feature        | `run_all_tests.sh`                    | `run_tests.sh`                         |
| -------------- | ------------------------------------- | -------------------------------------- |
| Scope          | Every component, or the ones you name | Component and type you choose          |
| Java           | `mvn verify` per service              | `*Test` (unit) and `*IT` (integration) |
| ML services    | pytest in a cached virtualenv         | pytest in a cached virtualenv          |
| Web and mobile | `test:ci` or `npm test`               | `test` and `test:ci` scripts           |
| Output         | `test-logs/`, `test-reports/`         | `test-reports/`, optional `index.html` |
| Exit status    | Non-zero on any failure               | Non-zero on any failure                |

| `run_tests.sh` option | Values                                                                     |
| --------------------- | -------------------------------------------------------------------------- |
| `--type`              | `unit`, `integration`, `e2e`, `all` (default)                              |
| `--component`         | `backend`, `ml`, `web-frontend`, `mobile-frontend`, `e2e`, `all` (default) |
| `--service`           | One Java service, with `--component backend`                               |
| `--report`            | Write `test-reports/index.html`                                            |

| Task             | Command                                                                       |
| ---------------- | ----------------------------------------------------------------------------- |
| Everything       | `scripts/run_all_tests.sh`                                                    |
| Some components  | `scripts/run_all_tests.sh user-service mobile-frontend`                       |
| One Java service | `scripts/run_tests.sh --component backend --service user-service --type unit` |
| Mobile app       | `scripts/run_tests.sh --component mobile-frontend`                            |

A step that has nothing to run (for example web end-to-end tests, which do not exist) is shown as SKIPPED and does not fail the run.

## Databases and accounts

### db_manager.sh

Defaults match `code/docker-compose.yml`. Passwords travel in `MYSQL_PWD`, never on a command line, and `.env` files are read as plain `KEY=VALUE` lines, never executed.

| Command          | Effect                                                                         |
| ---------------- | ------------------------------------------------------------------------------ |
| `init`           | Create `user_db`, `payment_db`, `fraud_db`, `notification_db` and grant access |
| `migrate <dir>`  | Apply every `.sql` file in the folder, in name order                           |
| `seed <file>`    | Load an SQL file                                                               |
| `backup [dir]`   | Compressed dump of each database (default `./backups/mysql`)                   |
| `restore <file>` | Restore a `.sql` or `.sql.gz` dump                                             |
| `reset`          | Drop and recreate, after you type `yes` (or pass `--yes`)                      |
| `shell`          | Open an interactive session                                                    |

| Option               | Meaning                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| `--database NAME`    | Use one database; required for `migrate`, `seed`, `restore` and `shell` |
| `--docker CONTAINER` | Run the client inside a container, for example `paynext-mysql`          |
| `--yes`              | Skip the `reset` prompt                                                 |

| Setting                    | Default                                           |
| -------------------------- | ------------------------------------------------- |
| `DB_PASSWORD`              | `changeme` (used for root and the `paynext` user) |
| `MYSQL_HOST`, `MYSQL_PORT` | `127.0.0.1`, `3306`                               |
| `MYSQL_USER`               | `paynext`                                         |
| `MYSQL_ROOT_PASSWORD`      | Same as `DB_PASSWORD`                             |
| `DB_NAMES`                 | The four databases above                          |
| `ENV_FILE`                 | `code/.env`                                       |

The services create their own tables when they start, so `migrate` and `seed` need files you provide. The old `mysql-*` command names still work; the MongoDB commands were removed because PayNext does not use MongoDB.

### audit_admins.sh

Lists every account above customer level. It changes nothing unless you pass a demote option.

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
MYSQL_PWD="$DB_PASSWORD" scripts/audit_admins.sh --engine mysql --docker paynext-mysql
```

After demoting anyone, change `JWT_SECRET` and restart the gateway, user service and payment service.

## Build and deployment

| Script                        | Usage                                       | What it does                                                                  |
| ----------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| `maven-build-and-compose.sh`  | `[--with-frontend]`                         | Maven package, then `compose up --build -d --wait`                            |
| `docker-build-and-compose.sh` | `build`, `start`, `all`, `stop`, `status`   | Compose images and containers (`COMPOSE_FILE` overrides the file)             |
| `docker-auto-build-push.sh`   | `<version-tag> [service...]`                | Build and push images                                                         |
| `kubernetes-auto-deploy.sh`   | `<service\|all>`                            | Build in Minikube, install or upgrade the Helm chart, restart the deployments |
| `dev_environment_setup.sh`    | `[--with-infra] [--skip-install] [--build]` | Check tools, create `code/.env` with random secrets, install npm packages     |

Image names match the Helm chart: `<namespace>/backend-<service>`, `<namespace>/ml-<service>` and `<namespace>/frontend-fintech-payment`.

| Setting                                         | Used by                     | Meaning                                                                               |
| ----------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| `DOCKER_USERNAME`, `DOCKER_PASSWORD`            | `docker-auto-build-push.sh` | Registry login (required)                                                             |
| `IMAGE_NAMESPACE`                               | Image scripts               | Registry namespace (default `elte-thesis`; the push script defaults to your username) |
| `DOCKER_REGISTRY`                               | `docker-auto-build-push.sh` | Registry host; empty for Docker Hub                                                   |
| `PUSH_LATEST=1`                                 | `docker-auto-build-push.sh` | Also push `:latest`                                                                   |
| `MINIKUBE_PROFILE`, `NAMESPACE`, `RELEASE_NAME` | `kubernetes-auto-deploy.sh` | Defaults `paynext`, `paynext`, `paynext`                                              |

For the chart itself, see the [Helm chart guide](../infrastructure/kubernetes/README.md). To run the stack locally, see the [backend guide](../code/README.md).

## Code quality

`lint-all.sh` only checks unless you pass `--fix`. It never reformats the structure of YAML files or removes comments.

| Check           | `--only` name | Check mode                     | `--fix`                          |
| --------------- | ------------- | ------------------------------ | -------------------------------- |
| Java formatting | `java`        | `spotless:check`               | `spotless:apply`                 |
| YAML            | `yaml`        | yamllint                       | Converts CRLF line endings to LF |
| JavaScript      | `js`          | ESLint in web and mobile       | `eslint --fix`                   |
| Shell           | `shell`       | shellcheck                     | None                             |
| Prettier        | `prettier`    | `prettier --check`, as CI does | `prettier --write`               |

Tools that are not installed are reported and skipped.

## Behaviour all scripts share

| Topic          | Behaviour                                                                   |
| -------------- | --------------------------------------------------------------------------- |
| Paths          | Resolved from the script location, so the current directory does not matter |
| Exit status    | Non-zero when a command or a test step fails                                |
| Commands       | Run directly, never through `eval`, so arguments are not re-parsed          |
| Docker Compose | `docker compose` (v2) is used when present, otherwise `docker-compose`      |
| Colours        | Off when output is not a terminal or `NO_COLOR` is set                      |
| Image builds   | Use the parent folder as context, as the Dockerfiles require                |
