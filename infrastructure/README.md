# PayNext Infrastructure

Docker Compose, Helm, Terraform and Ansible definitions for PayNext. This is
thesis project code: CI validates it, but that is not a tested production deployment
or a compliance certification.

| Section                             | What you will find            |
| ----------------------------------- | ----------------------------- |
| [Layout](#layout)                   | Folders and files             |
| [Tools](#tools)                     | Versions                      |
| [Docker Compose](#docker-compose)   | Running the stack on one host |
| [Kubernetes](#kubernetes)           | Helm deployment               |
| [Terraform](#terraform)             | AWS resources                 |
| [Ansible](#ansible)                 | Server configuration          |
| [Validation](#validation)           | The checks CI runs            |
| [Security](#security)               | Handling secrets and data     |
| [Troubleshooting](#troubleshooting) | Common problems               |

## Layout

| Path                  | Contents                                                         |
| --------------------- | ---------------------------------------------------------------- |
| `docker/`             | Compose files, Dockerfiles, database setup and Prometheus config |
| `kubernetes/`         | Helm chart ([guide](kubernetes/README.md))                       |
| `terraform/`          | Root module, `modules/`, and service definitions in `services/`  |
| `ansible/`            | Playbooks, roles and `dev`, `staging`, `prod` inventories        |
| `scripts/deploy.sh`   | Terraform deployment wrapper                                     |
| `scripts/validate.sh` | Terraform and security checks                                    |
| `requirements-ci.txt` | Pinned Python tooling for CI                                     |

## Tools

| Tool           | Version                             | Used for                    |
| -------------- | ----------------------------------- | --------------------------- |
| Docker Compose | 2.24.4 or newer                     | Local and single-host stack |
| Terraform      | 1.5 or newer, below 2.0 (CI: 1.6.6) | AWS resources               |
| Helm           | 3 (CI: 3.16.4)                      | Kubernetes releases         |
| `kubectl`      | 1.27 or newer                       | Cluster access              |
| AWS CLI        | 2                                   | Credentials and kubeconfig  |
| ansible-core   | 2.19 (see `requirements-ci.txt`)    | Configuration management    |

## Docker Compose

```bash
cd docker
cp .env.example .env        # replace every change_me value
docker compose up -d --build
```

| Mode            | Command                                                                         | Effect                                           |
| --------------- | ------------------------------------------------------------------------------- | ------------------------------------------------ |
| Development     | `docker compose up -d --build`                                                  | Applies the override file, including debug ports |
| Production-like | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` | Replicas, resource limits, fewer published ports |

| Component            | Host port                                   |
| -------------------- | ------------------------------------------- |
| Web frontend         | 3000                                        |
| Eureka               | 8001                                        |
| API gateway          | 8002 (8002 to 8004 in production-like mode) |
| User service         | 8000                                        |
| Payment service      | 8003                                        |
| Notification service | 8004                                        |
| PostgreSQL           | 5432                                        |
| Redis                | 6379                                        |
| Prometheus           | 9090                                        |
| Grafana              | 3001                                        |

The table shows the base and development files. Production-like mode publishes
fewer of these.

## Kubernetes

See the [Helm chart guide](kubernetes/README.md) for the Secret, installation and
settings. `terraform/deploy-services.sh` is a wrapper that installs or upgrades
the same chart.

| Variable for `deploy-services.sh` | Default   |
| --------------------------------- | --------- |
| `NAMESPACE`                       | `paynext` |
| `RELEASE_NAME`                    | `paynext` |
| `ENVIRONMENT`                     | `dev`     |
| `HELM_TIMEOUT`                    | `10m`     |

## Terraform

### Modules

| Module       | Main resources                                     |
| ------------ | -------------------------------------------------- |
| `security`   | KMS, Secrets Manager, WAF, Security Hub            |
| `vpc`        | VPC, subnets, NAT, flow logs, endpoints            |
| `monitoring` | CloudTrail, GuardDuty, AWS Config, CloudWatch, SNS |
| `storage`    | S3 with replication, EFS                           |
| `kubernetes` | EKS cluster, node groups, add-ons                  |
| `database`   | Aurora cluster, RDS Proxy, AWS Backup              |
| `services/*` | Kubernetes workloads for the five Java services    |

### Main variables

| Variable                   | Default                  |
| -------------------------- | ------------------------ |
| `environment`              | `dev`                    |
| `aws_region`               | `us-west-2`              |
| `dr_region`                | `us-east-1`              |
| `cluster_name`             | `paynext-cluster`        |
| `vpc_cidr`                 | `10.0.0.0/16`            |
| `enable_multi_az`          | `true`                   |
| `backup_retention_days`    | `35`                     |
| `log_retention_days`       | `365`                    |
| `security_contact_email`   | `security@paynext.com`   |
| `compliance_contact_email` | `compliance@paynext.com` |

Only variables declared in `variables.tf` take effect. The example file has
further keys (such as `region`, `db_instance_class` and `node_groups`) that the
root module does not declare.

### Usage

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars   # edit before use
terraform init
terraform apply -target=module.kubernetes      # first run: create the cluster
terraform plan -out=plan.out
terraform apply plan.out
```

The Kubernetes and Helm providers need an existing EKS cluster, hence the targeted
first apply. CI runs `validate` only; `plan` and `apply` are not tested there.
Remote state (S3) is commented out in `providers.tf`.

### Deployment script

| Option                  | Meaning                    |
| ----------------------- | -------------------------- |
| `-e`, `--environment`   | `dev`, `staging` or `prod` |
| `-r`, `--region`        | AWS region                 |
| `-p`, `--plan-only`     | Plan without applying      |
| `-v`, `--validate-only` | Validate only              |
| `-a`, `--auto-approve`  | Apply without prompting    |
| `-d`, `--destroy`       | Destroy the infrastructure |
| `-h`, `--help`          | Show help                  |

## Ansible

| Playbook                                           | Purpose                                    |
| -------------------------------------------------- | ------------------------------------------ |
| `site.yml`                                         | Runs `configure`, `deploy-ml` and `deploy` |
| `configure.yml`                                    | Base host configuration                    |
| `deploy.yml`                                       | Application deployment                     |
| `deploy-ml.yml`                                    | ML services                                |
| `deploy-user.yml`                                  | User service                               |
| `deploy-payment.yml`, `deploy-payment-service.yml` | Payment service                            |
| `deploy-notification.yml`                          | Notification service                       |
| `kubernetes.yml`                                   | Kubernetes master setup                    |
| `rollback.yml`                                     | Roll back the application                  |

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml
export DB_PASSWORD="..." JWT_SECRET="..."
ansible-playbook -i inventory/dev/dev_inventory.yaml playbooks/site.yml --check
ansible-playbook -i inventory/dev/dev_inventory.yaml playbooks/site.yml
```

The inventory addresses and SSH key paths are placeholders; set your own.

## Validation

| Area               | Command (from `infrastructure/`)                                                        |
| ------------------ | --------------------------------------------------------------------------------------- |
| Terraform format   | `terraform -chdir=terraform fmt -check -recursive`                                      |
| Terraform validate | `terraform -chdir=terraform init -backend=false && terraform -chdir=terraform validate` |
| Terraform lint     | `cd terraform && tflint --recursive`                                                    |
| Helm               | `helm lint kubernetes`                                                                  |
| Ansible            | `cd ansible && ansible-lint --offline --profile min .`                                  |
| Compose            | `docker compose -f docker/docker-compose.yml config --quiet`                            |

CI also validates the rendered manifests with kubeconform, lints Dockerfiles with
Hadolint and scans for hard-coded secrets.

## Security

| Topic           | Practice                                                    |
| --------------- | ----------------------------------------------------------- |
| Secrets         | Never commit `.env`, `terraform.tfvars` or Secret manifests |
| Ansible secrets | Encrypt with Ansible Vault                                  |
| AWS access      | Least-privilege IAM roles and MFA                           |
| Encryption      | KMS at rest and TLS in transit are configured in Terraform  |
| Retention       | Data retention defaults to 2555 days (7 years)              |

## Troubleshooting

| Problem                                | What to try                                                           |
| -------------------------------------- | --------------------------------------------------------------------- |
| `terraform init` fails                 | Delete `.terraform/` and initialise again                             |
| `plan` cannot find the EKS cluster     | Run the targeted apply for `module.kubernetes` first                  |
| AWS credentials not found              | `aws sts get-caller-identity`, then `aws configure`                   |
| Cluster not reachable                  | `aws eks update-kubeconfig --region us-west-2 --name paynext-cluster` |
| Compose says `DB_PASSWORD is required` | Create `docker/.env` from the example                                 |

## License

MIT. See [LICENSE](../LICENSE).
