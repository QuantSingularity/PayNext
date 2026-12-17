# Feature Matrix

Status of each feature in this repository. **Implemented** = present in the
code and covered by tests where noted; **Partial** = exists but not connected
end to end; **Planned** = not implemented.

| Area          | Feature                                                                   | Status                       | Where                                      |
| ------------- | ------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------ |
| Accounts      | Registration with password policy, BCrypt hashing                         | Implemented                  | user-service, common-module                |
| Accounts      | Login, JWT (1 h default), roles                                           | Implemented                  | user-service, api-gateway                  |
| Accounts      | Profile read / update                                                     | Implemented                  | user-service                               |
| Accounts      | Change password                                                           | Implemented                  | `POST /api/users/change-password`          |
| Accounts      | Deactivate account                                                        | Implemented                  | `DELETE /api/users/{id}`                   |
| Accounts      | Password reset by e-mail                                                  | Planned                      | -                                          |
| Accounts      | OTP / two-factor authentication                                           | Partial                      | OTP service class exists; no endpoint      |
| Accounts      | Token refresh / revocation                                                | Planned                      | -                                          |
| Payments      | Create payment (fraud-screened)                                           | Implemented                  | payment-service                            |
| Payments      | Review workflow (approve / decline held payments)                         | Implemented                  | payment-service                            |
| Payments      | Payment history, balance (sum of accepted payments)                       | Implemented                  | payment-service                            |
| Payments      | Payment methods (last four digits only)                                   | Implemented                  | payment-service                            |
| Payments      | Payment requests (create, list)                                           | Implemented                  | payment-service                            |
| Payments      | Ledger, settlement, refunds, recurring / split payments                   | Planned                      | -                                          |
| Payments      | Bank / card network integration                                           | Planned                      | -                                          |
| Fraud         | ML ensemble + six rule components                                         | Implemented                  | fraud-detection-service                    |
| Fraud         | Fail-closed on outage, fixed review amount                                | Implemented                  | payment-service                            |
| Fraud         | Client IP, device and country forwarded                                   | Implemented                  | payment-service                            |
| Other ML      | Anomaly, categorization, churn, credit scoring, recommendation, analytics | Implemented (synthetic data) | ml-services                                |
| Notifications | E-mail on payment events                                                  | Implemented                  | notification-service                       |
| Notifications | SMS / push, in-app notification list                                      | Planned                      | -                                          |
| Web app       | Login, register, profile, settings, change password                       | Implemented                  | web-frontend                               |
| Web app       | Dashboard, history (CSV export), send money, request money                | Implemented                  | web-frontend                               |
| Web app       | Forgot password                                                           | Partial                      | page explains it is unavailable            |
| Mobile        | Home, send, request, history, profile                                     | Implemented                  | mobile-frontend (real API by default)      |
| Mobile        | Token in platform keychain                                                | Implemented                  | native builds; web build uses AsyncStorage |
| Platform      | Eureka discovery, gateway, circuit breaker, Feign fallbacks               | Implemented                  | backend                                    |
| Platform      | Docker Compose (dev), Helm, Terraform, Ansible, CI                        | Implemented                  | code/, infrastructure/, .github/           |
| Platform      | Distributed rate limiting                                                 | Planned                      | limits are per instance                    |
| Compliance    | PCI DSS / GDPR certification, KYC documents                               | Planned                      | design takes them into account only        |
