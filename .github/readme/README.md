# CI/CD Pipeline

PayNext uses a single GitHub Actions workflow, [`cicd.yml`](../workflows/cicd.yml), to validate every change. It contains eight jobs: one code quality gate followed by seven jobs that run in parallel and cover the Java backend, ML services, web app, mobile app, documentation, infrastructure, and shell scripts. See the [root README](../../README.md) for the project overview.

## Triggers

| Trigger             | Scope                          | Purpose                                         |
| :------------------ | :----------------------------- | :---------------------------------------------- |
| `push`              | `main` and `develop`           | Validate every commit that lands on a main line |
| `pull_request`      | Targeting `main` and `develop` | Check changes before they are merged            |
| `workflow_dispatch` | Any branch, run manually       | On-demand execution                             |

## Pipeline Overview

```mermaid
flowchart LR
    cq["1. Code Quality Checks"] --> be["2. Backend Test & Build"]
    cq --> ml["3. ML Services Test & Validation"]
    cq --> web["4. Web-Frontend Test & Build"]
    cq --> mob["5. Mobile-Frontend Test & Build"]
    cq --> docs["6. Docs Validation"]
    cq --> infra["7. Infrastructure Validation"]
    cq --> scripts["8. Scripts Validation"]
```

| #   | Job ID                        | Display name                  | Depends on     | Timeout    | Runtime                              |
| :-- | :---------------------------- | :---------------------------- | :------------- | :--------- | :----------------------------------- |
| 1   | `code_quality`                | Code Quality Checks           | None           | Default    | Java 17, Node 20                     |
| 2   | `backend_test_build`          | Backend Test & Build          | `code_quality` | Default    | Java 17, Maven                       |
| 3   | `ml_services_test`            | ML Services Test & Validation | `code_quality` | 45 minutes | Python 3.11                          |
| 4   | `web-frontend_test_and_build` | Web-Frontend Test & Build     | `code_quality` | Default    | Node 20                              |
| 5   | `mobile_frontend`             | Mobile-Frontend Test & Build  | `code_quality` | Default    | Node 20                              |
| 6   | `docs_validation`             | Docs Validation               | `code_quality` | 10 minutes | Node 20, Python 3.11                 |
| 7   | `infrastructure_validation`   | Infrastructure Validation     | `code_quality` | 30 minutes | Python 3.11, Terraform, Helm, Docker |
| 8   | `scripts_validation`          | Scripts Validation            | `code_quality` | 10 minutes | Python 3.11                          |

If Code Quality Checks fails, none of the other seven jobs start.

## Job 1: Code Quality Checks

| Stage                 | Control area      | Detail                                                                                                                                   |
| :-------------------- | :---------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| Source integrity      | Checkout          | Standard repository checkout                                                                                                             |
| Java runtime          | Standardization   | Temurin Java 17 with Google Java Format 1.17.0                                                                                           |
| Java style            | Formatter dry run | Runs `--dry-run` on every `.java` file. It lists files that need formatting and fails on files it cannot parse, not on style differences |
| Node runtime          | Standardization   | Node.js 20 with `prettier` and `prettier-plugin-solidity` installed globally                                                             |
| Repository formatting | Prettier          | Checks `js`, `jsx`, `ts`, `tsx`, `json`, `html`, `css`, `md`, `sol`, `yml`, and `yaml` files                                             |

## Job 2: Backend Test & Build

| Stage       | Control area  | Detail                                                              |
| :---------- | :------------ | :------------------------------------------------------------------ |
| Environment | Dependencies  | Temurin Java 17 with Maven caching                                  |
| Build       | Maven install | `mvn clean install -DskipTests -B -ntp` in `code/backend`           |
| Reporting   | JAR artifact  | Uploads `paynext-backend-jars` (`**/target/*.jar`), kept for 7 days |
| Tests       | Backend suite | `mvn test -Dspring.profiles.active=test -B -ntp`                    |
| Reporting   | JUnit report  | Publishes **Backend Test Results** from Surefire XML on every run   |

## Job 3: ML Services Test & Validation

Every directory in `code/ml-services` with a `requirements.txt` is treated as a service, except `ml-common`.

| Stage             | Control area        | Detail                                                                                                   |
| :---------------- | :------------------ | :------------------------------------------------------------------------------------------------------- |
| Environment       | Runtime flags       | Python 3.11 with pip caching, `TF_CPP_MIN_LOG_LEVEL=2`, and an empty `CUDA_VISIBLE_DEVICES`              |
| Coverage gate     | Test presence       | Fails if any service has no `tests/test_*.py`                                                            |
| Isolation         | Virtual environment | Creates one virtual environment per service and installs its requirements with `pytest` and `pytest-cov` |
| Static validation | Byte-compile        | Compiles the service and `ml-common`                                                                     |
| Static validation | Data generator      | Generates 200 synthetic rows with `ml-common` and checks for the `is_fraud` column                       |
| Static validation | API import          | Imports each `*_api.py` module and checks that it exposes `app`                                          |
| Tests             | Service suite       | `pytest tests/` with terminal and XML coverage reports                                                   |
| Result            | Summary             | Runs all services before failing, then lists which passed and which failed                               |
| Reporting         | Coverage            | Uploads `ml-services-coverage` on every run, kept for 30 days                                            |

## Job 4: Web-Frontend Test & Build

| Stage        | Control area   | Detail                                                                                      |
| :----------- | :------------- | :------------------------------------------------------------------------------------------ |
| Environment  | Node runtime   | Node.js 20 with npm caching keyed on `web-frontend/package-lock.json`                       |
| Dependencies | Locked install | `npm ci --legacy-peer-deps`                                                                 |
| Tests        | Jest           | `CI=true npm test`, including coverage thresholds from `package.json`                       |
| Build        | Production     | `CI=false npm run build` (Create React App, output in `build/`)                             |
| Reporting    | Artifact       | Uploads `frontend-dist` from `web-frontend/dist/`, which does not match the `build/` output |

## Job 5: Mobile-Frontend Test & Build

| Stage        | Control area   | Detail                                                                   |
| :----------- | :------------- | :----------------------------------------------------------------------- |
| Environment  | Node runtime   | Node.js 20 with npm caching keyed on `mobile-frontend/package-lock.json` |
| Dependencies | Locked install | `npm ci --legacy-peer-deps`                                              |
| Tests        | Jest           | `npm run test:ci` (coverage, passes when there are no tests)             |
| Build        | Web export     | `CI=false npm run build:web` (`expo export --platform web`)              |
| Reporting    | Artifact       | Uploads `mobile-web-dist` from `mobile-frontend/dist/`, kept for 7 days  |

## Job 6: Docs Validation

| Stage             | Control area             | Detail                                                                                                       |
| :---------------- | :----------------------- | :----------------------------------------------------------------------------------------------------------- |
| Markdown linting  | markdownlint-cli2 0.24.0 | Lints `docs/**/*.md` and the root `README.md`                                                                |
| Link integrity    | lychee 0.24.2 (offline)  | Checks internal links and anchors in `docs/`, the root and infrastructure READMEs, and this file             |
| Code samples      | Syntax validation        | Parses fenced `python`, `bash`, `sh`, `shell`, and `json` blocks in `docs/` and the root `README.md`         |
| Script docs       | Consistency              | Every `scripts/*.sh` must be documented in `docs/CLI.md`, and every script documented there must exist       |
| Docs index        | Consistency              | Every page in `docs/` and `docs/examples/` must be linked from `docs/README.md`                              |
| Repository weight | Size warning             | Warns about files in `docs/` larger than 5 MB                                                                |
| External links    | Advisory                 | Checks external links with 2 retries and a 20 second timeout, accepting `2xx` and `429`; never fails the job |

## Job 7: Infrastructure Validation

Kubernetes schemas 1.28.0, kubeconform 0.8.0, Helm v3.16.4, hadolint 2.15.1, Terraform 1.6.6, and TFLint v0.65.0 are pinned. Python tooling comes from `infrastructure/requirements-ci.txt`.

| Stage      | Control area           | Detail                                                                                                                                             |
| :--------- | :--------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| Terraform  | Format and validation  | `terraform fmt -check`, `init -backend=false`, and `validate` in `infrastructure/terraform`                                                        |
| Terraform  | Toggle wiring          | Fails if an `enable_*` variable in `variables.tf` is never used in `main.tf`                                                                       |
| Terraform  | Linting                | `tflint --recursive` fails on errors and prints warnings                                                                                           |
| Kubernetes | Helm chart             | `helm lint`, then renders the release and validates it with `kubeconform -strict`                                                                  |
| Kubernetes | Release consistency    | Checks namespaces, enabled services, Service selectors, ServiceAccounts, and Prometheus scrape targets                                             |
| Ansible    | Playbooks              | Syntax check and host matching for every playbook in `dev`, `staging`, and `prod`, plus `ansible-lint` with the `min` profile                      |
| Ansible    | Roles and templates    | Verifies template and include references, then renders role templates                                                                              |
| YAML       | yamllint               | Lints Helm values, Ansible, Compose, and Prometheus files                                                                                          |
| Docker     | Compose validation     | Validates the base, override, and production configurations and checks for host port conflicts                                                     |
| Docker     | Dockerfiles            | `hadolint --failure-threshold error` on every tracked Dockerfile                                                                                   |
| Docker     | Frontend image         | Builds `Dockerfile.frontend` without pushing                                                                                                       |
| Secrets    | Hard-coded secret scan | Scans Terraform, Kubernetes, Ansible, and Docker files for password, secret, API key, and private key patterns, ignoring examples and placeholders |

## Job 8: Scripts Validation

| Stage        | Control area      | Detail                                                                                                                                     |
| :----------- | :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| Static check | ShellCheck        | `shellcheck --severity=warning` on every tracked `*.sh` file (`shellcheck-py==0.11.0.1`)                                                   |
| Static check | Stricter findings | Advisory `shellcheck --severity=info`                                                                                                      |
| Syntax       | `bash -n`         | Parses every tracked shell script and requires a `bash` or `sh` shebang                                                                    |
| Repository   | Executable bit    | Every tracked `*.sh` file must be mode `100755` in Git                                                                                     |
| Runtime      | `--help` smoke    | Runs `code/run-all.sh`, `infrastructure/scripts/deploy.sh`, `scripts/db_manager.sh`, and `scripts/run_tests.sh`, expecting a usage message |
| Safety       | Clean tree        | Fails if any `--help` run modifies the working tree                                                                                        |

## Artifacts

| Artifact               | Produced by                   | Contents                          | Retention |
| :--------------------- | :---------------------------- | :-------------------------------- | :-------- |
| `paynext-backend-jars` | Backend Test & Build          | `**/target/*.jar`                 | 7 days    |
| `ml-services-coverage` | ML Services Test & Validation | `code/ml-services/*/coverage.xml` | 30 days   |
| `frontend-dist`        | Web-Frontend Test & Build     | `web-frontend/dist/`              | 7 days    |
| `mobile-web-dist`      | Mobile-Frontend Test & Build  | `mobile-frontend/dist/`           | 7 days    |

## Advisory Steps

These steps report problems without failing the pipeline (`continue-on-error: true`):

| Job                | Step                               |
| :----------------- | :--------------------------------- |
| Docs Validation    | External link check                |
| Scripts Validation | ShellCheck stricter style findings |

## Reproducing the Checks Locally

```bash
# Job 1: formatting (from the repository root)
npm install -g prettier prettier-plugin-solidity
prettier --plugin="$(npm root -g)/prettier-plugin-solidity/dist/index.js" \
  --check "**/*.{js,jsx,ts,tsx,json,html,css,md,sol,yml,yaml}"

# Job 2: backend
(cd code/backend && mvn clean install -DskipTests && mvn test -Dspring.profiles.active=test)

# Job 3: one ML service (repeat for each, in its own virtual environment)
(cd code/ml-services/fraud-detection-service && pip install -r requirements.txt pytest pytest-cov && pytest tests/ --cov=.)

# Jobs 4 and 5: frontends
(cd web-frontend && npm ci --legacy-peer-deps && CI=true npm test && CI=false npm run build)
(cd mobile-frontend && npm ci --legacy-peer-deps && npm run test:ci && npm run build:web)

# Job 8: shell scripts
git ls-files -z '*.sh' | xargs -0 shellcheck --severity=warning
```
