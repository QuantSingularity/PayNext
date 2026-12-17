# PayNext Web App

React single-page application for PayNext, built with Material UI.

| Section                                           | What you will find            |
| ------------------------------------------------- | ----------------------------- |
| [Tech stack](#tech-stack)                         | Libraries used                |
| [Getting started](#getting-started)               | Install and run               |
| [Scripts](#scripts)                               | npm commands                  |
| [Pages](#pages)                                   | Routes in the app             |
| [Talking to the backend](#talking-to-the-backend) | Proxy, endpoints and sessions |
| [Project structure](#project-structure)           | Source layout                 |
| [Troubleshooting](#troubleshooting)               | Common problems               |

## Tech stack

| Area      | Choice                                         |
| --------- | ---------------------------------------------- |
| Framework | React 18 (Create React App, `react-scripts` 5) |
| UI        | Material UI 5 and Emotion                      |
| Routing   | React Router 6                                 |
| HTTP      | Axios                                          |
| Animation | Framer Motion                                  |
| Tests     | Jest and React Testing Library                 |

## Getting started

| Requirement     | Version                                |
| --------------- | -------------------------------------- |
| Node.js         | 20 (used in CI)                        |
| PayNext backend | API gateway on `http://localhost:8002` |

```bash
npm ci --legacy-peer-deps
npm start                  # http://localhost:3000
```

## Scripts

| Command               | Purpose                                         |
| --------------------- | ----------------------------------------------- |
| `npm start`           | Development server                              |
| `npm run build`       | Production build in `build/`                    |
| `npm test`            | Run tests once, with coverage                   |
| `npm run test:watch`  | Run tests in watch mode                         |
| `npm run lint`        | Lint the sources                                |
| `npm run lint:fix`    | Lint and apply fixes                            |
| `./start-frontend.sh` | Install, build and start the development server |

## Pages

| Route              | Page                                               | Sign-in required |
| ------------------ | -------------------------------------------------- | ---------------- |
| `/`                | Home                                               | No               |
| `/about`           | About                                              | No               |
| `/pricing`         | Pricing                                            | No               |
| `/help`            | Help centre                                        | No               |
| `/login`           | Sign in                                            | No               |
| `/register`        | Create account                                     | No               |
| `/forgot-password` | Password reset form (not connected to the backend) | No               |
| `/dashboard`       | Balance and recent payments                        | Yes              |
| `/send-money`      | Send a payment                                     | Yes              |
| `/request-money`   | Request a payment                                  | Yes              |
| `/transactions`    | Transaction history                                | Yes              |
| `/profile`         | Profile                                            | Yes              |
| `/settings`        | Settings and password change                       | Yes              |

## Talking to the backend

Requests go to the relative path `/api`, which is forwarded to the gateway.

| Environment  | Forwarded by        | Target                    |
| ------------ | ------------------- | ------------------------- |
| Development  | `src/setupProxy.js` | `http://localhost:8002`   |
| Docker image | `nginx.conf`        | `http://api-gateway:8002` |

The `REACT_APP_*` entries in `.env.example` are not read by the code. To point at
another gateway, edit the file in the table above.

| Action                          | Request                              |
| ------------------------------- | ------------------------------------ |
| Register                        | `POST /api/users/register`           |
| Sign in (username and password) | `POST /api/users/login`              |
| Update profile                  | `PUT /api/users/profile`             |
| Change password                 | `POST /api/users/change-password`    |
| Balance                         | `GET /api/payments/balance`          |
| Payment history                 | `GET /api/payments`                  |
| Send money                      | `POST /api/payments`                 |
| List and create money requests  | `GET`, `POST /api/payments/requests` |

| Session behaviour        | Detail                                              |
| ------------------------ | --------------------------------------------------- |
| Token storage            | JWT in `localStorage`, sent as a `Bearer` header    |
| Expired or invalid token | A `401` clears the session and opens `/login`       |
| Device identifier        | Random ID sent as `X-Device-Id` for fraud screening |

## Project structure

| Path                                     | Contents                                                 |
| ---------------------------------------- | -------------------------------------------------------- |
| `public/`                                | Static files and web manifest                            |
| `src/App.jsx`                            | Routes                                                   |
| `src/pages/`                             | One component per page                                   |
| `src/components/`                        | Navbar, footer, route guard, error boundary, transitions |
| `src/services/`                          | Axios client, service wrappers and payment mapper        |
| `src/theme/`                             | Material UI theme                                        |
| `src/__tests__/` and nested `__tests__/` | Tests                                                    |
| `Dockerfile`, `nginx.conf`               | Production image                                         |

## Troubleshooting

| Problem                        | What to check                                 |
| ------------------------------ | --------------------------------------------- |
| Requests fail in development   | The gateway is running on port 8002           |
| Dependency conflict on install | Use `--legacy-peer-deps`                      |
| Sent back to the sign-in page  | The token has expired; sign in again          |
| Container cannot reach the API | It shares a Docker network with `api-gateway` |

## License

MIT. See [LICENSE](../LICENSE).
