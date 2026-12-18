# PayNext Mobile App

Expo (React Native) app for PayNext, using file-based routing with Expo Router. It talks to the PayNext API gateway for sign-in, profile, payments, payment requests and payment methods.

| Section                                       | What you will find              |
| --------------------------------------------- | ------------------------------- |
| [Tech stack](#tech-stack)                     | Libraries used                  |
| [Getting started](#getting-started)           | Install and run                 |
| [Configuration](#configuration)               | Environment variables           |
| [Screens](#screens)                           | What the app does               |
| [Backend integration](#backend-integration)   | Endpoints the app calls         |
| [Settings](#settings)                         | Payment alerts and app lock     |
| [Project structure](#project-structure)       | Source layout                   |
| [Testing and building](#testing-and-building) | Commands                        |
| [Backend limits](#backend-limits)             | What the backend does not offer |

## Tech stack

| Layer               | Technology                                                  |
| ------------------- | ----------------------------------------------------------- |
| Framework           | Expo SDK 51, React Native 0.74                              |
| Navigation          | Expo Router 3                                               |
| Token storage       | `expo-secure-store` on iOS and Android, AsyncStorage on web |
| Forms               | React Hook Form and Zod                                     |
| QR scanning         | `expo-camera`                                               |
| QR generation       | `react-native-qrcode-svg`                                   |
| App lock            | `expo-local-authentication`                                 |
| Payment alerts      | `expo-notifications` (local notifications)                  |
| Icons and gradients | `@expo/vector-icons`, `expo-linear-gradient`                |

## Getting started

| Requirement                  | Notes                              |
| ---------------------------- | ---------------------------------- |
| Node.js 20                   | Version used in CI                 |
| Simulator, emulator or phone | Expo Go works on a physical device |
| PayNext backend              | Not needed when using sample data  |

```bash
npm ci --legacy-peer-deps
cp .env.example .env.local
npx expo start
```

| Key | Opens                 |
| --- | --------------------- |
| `i` | iOS simulator (macOS) |
| `a` | Android emulator      |
| `w` | Web browser           |

Scan the QR code with Expo Go to use a physical device.

## Configuration

| Variable                      | Default                     | Purpose                            |
| ----------------------------- | --------------------------- | ---------------------------------- |
| `EXPO_PUBLIC_API_GATEWAY_URL` | `http://localhost:8002/api` | Gateway base URL, including `/api` |
| `EXPO_PUBLIC_USE_MOCK_DATA`   | `false`                     | `true` uses built-in sample data   |

| Running on           | Gateway URL to use                  |
| -------------------- | ----------------------------------- |
| iOS simulator or web | `http://localhost:8002/api`         |
| Android emulator     | `http://10.0.2.2:8002/api`          |
| Physical phone       | `http://<computer-LAN-IP>:8002/api` |

The developer Compose file binds the gateway to `127.0.0.1`. A physical phone can reach it only after you change that port binding.

## Screens

| Screen           | File                              | What it does                                                               |
| ---------------- | --------------------------------- | -------------------------------------------------------------------------- |
| Sign in          | `app/auth/login.tsx`              | Username and password                                                      |
| Register         | `app/auth/register.tsx`           | Username, e-mail, password (backend rules) and full name                   |
| Home             | `app/tabs/index.tsx`              | Total sent, this month, payments under review, recent payments, QR scanner |
| Send             | `app/tabs/send.tsx`               | Pay a recipient; fraud result is shown (processed, held or declined)       |
| Request          | `app/tabs/request.tsx`            | Create a request and share it as a QR code or link                         |
| History          | `app/tabs/transactions.tsx`       | Search, filter by status, export as CSV                                    |
| Profile          | `app/tabs/profile.tsx`            | Edit profile and address, settings, statistics, sign out                   |
| Payment details  | `app/account/payment.tsx`         | One payment, its status and "Pay again"                                    |
| My requests      | `app/account/requests.tsx`        | Requests you created, with re-share                                        |
| Payment methods  | `app/account/payment-methods.tsx` | List and add (label, provider, last four digits)                           |
| Security         | `app/account/security.tsx`        | Change password, deactivate account                                        |
| Privacy and data | `app/privacy.tsx`                 | What the app stores and sends                                              |

## Backend integration

All calls go through the gateway. Sign-in uses the **username**; the e-mail address is only contact information.

| Feature                  | Request                                                     |
| ------------------------ | ----------------------------------------------------------- |
| Register                 | `POST /users/register` with `username`, `email`, `password` |
| Sign in                  | `POST /users/login`                                         |
| Restore session          | `GET /users/profile`                                        |
| Update profile           | `PUT /users/profile`                                        |
| Change password          | `POST /users/change-password`                               |
| Deactivate account       | `DELETE /users/{id}`                                        |
| Total sent               | `GET /payments/balance`                                     |
| Payment list and details | `GET /payments`, `GET /payments/{id}`                       |
| Send payment             | `POST /payments`                                            |
| Payment requests         | `GET`, `POST /payments/requests`                            |
| Payment methods          | `GET`, `POST /payments/methods`                             |

| Behaviour  | Detail                                                                   |
| ---------- | ------------------------------------------------------------------------ |
| Session    | A rejected token (401) signs the user out                                |
| Device ID  | Sent as `X-Device-Id` for fraud screening                                |
| Errors     | The server's message is shown; timeouts and network errors are explained |
| Validation | Password, e-mail, username and phone rules mirror the backend            |

QR codes use `paynext://pay?to=<username>&amount=<n>&memo=<text>&ref=<request id>`. Scanning one opens Send with the fields filled in. Plain usernames and the older link format are also accepted.

## Settings

| Setting        | How it works                                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payment alerts | While the app is open, it checks payments every minute and on return from the background, and shows a local notification when a status changes (for example held, then approved or declined) |
| App lock       | Face ID or fingerprint is required when the app opens and after 30 seconds in the background; turning it on or off needs a successful check                                                  |

Both are unavailable on the web. Alerts are not push notifications, so nothing arrives while the app is closed.

## Project structure

| Path                                           | Contents                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `app/`                                         | Screens and layouts (`tabs/`, `auth/`, `account/`, `privacy.tsx`) |
| `components/`                                  | QR scanner, app lock, error boundary, shared UI                   |
| `contexts/`                                    | Authentication and preferences                                    |
| `hooks/`                                       | Theme colours and payment alerts                                  |
| `lib/api-client.ts`                            | Real and sample-data API clients                                  |
| `lib/validation.ts`                            | Backend-matching input rules                                      |
| `lib/payment-link.ts`, `lib/payment-status.ts` | QR links, summaries, change detection, CSV                        |
| `lib/device-features.ts`, `lib/preferences.ts` | Notifications, biometrics, device storage                         |
| `lib/secure-token.ts`                          | Token and device ID storage                                       |
| `__tests__/`                                   | Unit tests                                                        |

## Testing and building

| Command                            | Purpose                                            |
| ---------------------------------- | -------------------------------------------------- |
| `npm test`                         | Tests in watch mode                                |
| `npm run test:ci`                  | Tests once, with coverage                          |
| `npm run lint`                     | Lint the sources                                   |
| `npm run build:web`                | Export the web build                               |
| `npx eas-cli build --platform all` | Native builds; needs an Expo account and EAS setup |

## Backend limits

These come from what the PayNext backend offers, not from the app.

| Area             | Limit                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Money received   | The backend records only outgoing payments, so there is no received direction                   |
| Balance          | "Total sent" is the sum of accepted payments, not a wallet balance                              |
| Payment requests | They are records only; nothing marks one as paid, so a scanned request just fills in Send       |
| Password reset   | There is no reset endpoint; the sign-in screen explains this                                    |
| Profile e-mail   | Changing it updates the profile contact address; notification e-mails go to the sign-up address |
| Payment methods  | The backend can list and add them, not edit or remove them                                      |
| Alerts           | Local only; the backend has no push service                                                     |
