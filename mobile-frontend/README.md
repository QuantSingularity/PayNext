# PayNext Mobile App

Expo (React Native) app for PayNext, using file-based routing with Expo Router.

| Section                                       | What you will find    |
| --------------------------------------------- | --------------------- |
| [Tech stack](#tech-stack)                     | Libraries used        |
| [Getting started](#getting-started)           | Install and run       |
| [Configuration](#configuration)               | Environment variables |
| [Screens](#screens)                           | What the app does     |
| [Project structure](#project-structure)       | Source layout         |
| [Testing and building](#testing-and-building) | Commands              |
| [Known limitations](#known-limitations)       | Gaps to be aware of   |

## Tech stack

| Layer               | Technology                                                  |
| ------------------- | ----------------------------------------------------------- |
| Framework           | Expo SDK 51, React Native 0.74                              |
| Navigation          | Expo Router 3                                               |
| Token storage       | `expo-secure-store` on iOS and Android, AsyncStorage on web |
| Forms               | React Hook Form and Zod                                     |
| QR scanning         | `expo-camera`                                               |
| QR generation       | `react-native-qrcode-svg`                                   |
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

| Variable                      | Default                     | Purpose                          |
| ----------------------------- | --------------------------- | -------------------------------- |
| `EXPO_PUBLIC_API_GATEWAY_URL` | `http://localhost:8002/api` | Gateway base URL                 |
| `EXPO_PUBLIC_USE_MOCK_DATA`   | `false`                     | `true` uses built-in sample data |

The other entries in `.env.example` are not read by the code.

| Running on           | Gateway URL to use                  |
| -------------------- | ----------------------------------- |
| iOS simulator or web | `http://localhost:8002/api`         |
| Android emulator     | `http://10.0.2.2:8002/api`          |
| Physical phone       | `http://<computer-LAN-IP>:8002/api` |

The developer Compose file binds the gateway to `127.0.0.1`. A physical phone can
reach it only after you change that port binding.

## Screens

| Screen   | File                        | Highlights                                          |
| -------- | --------------------------- | --------------------------------------------------- |
| Sign in  | `app/auth/login.tsx`        | Validation and show or hide password                |
| Register | `app/auth/register.tsx`     | Sign-up form with automatic sign-in                 |
| Home     | `app/tabs/index.tsx`        | Balance, quick actions, recent activity, QR scanner |
| Send     | `app/tabs/send.tsx`         | Recipient, amount shortcuts and memo                |
| Request  | `app/tabs/request.tsx`      | QR code and share link                              |
| History  | `app/tabs/transactions.tsx` | Search, filters and summary cards                   |
| Profile  | `app/tabs/profile.tsx`      | Edit profile, settings and sign out                 |

| Across the app | Detail                                    |
| -------------- | ----------------------------------------- |
| Theme          | Light and dark, following the system      |
| Refresh        | Pull to refresh on Home and History       |
| Keyboard       | Forms move out of the way of the keyboard |
| Safety nets    | Route guard and error boundary            |

## Project structure

| Path                           | Contents                         |
| ------------------------------ | -------------------------------- |
| `app/`                         | Screens and layouts              |
| `components/`                  | QR scanner and error boundary    |
| `contexts/AuthContext.tsx`     | Authentication state             |
| `hooks/`                       | Toast and colour scheme hooks    |
| `lib/api-client.ts`            | Real and sample-data API clients |
| `lib/secure-token.ts`          | Token and device ID storage      |
| `lib/theme.ts`, `lib/utils.ts` | Design tokens and helpers        |
| `__tests__/`                   | Unit tests                       |
| `app.json`                     | Expo configuration               |

## Testing and building

| Command                            | Purpose                                            |
| ---------------------------------- | -------------------------------------------------- |
| `npm test`                         | Tests in watch mode                                |
| `npm run test:ci`                  | Tests once, with coverage                          |
| `npm run lint`                     | Lint the sources                                   |
| `npm run build:web`                | Export the web build                               |
| `npx eas-cli build --platform all` | Native builds; needs an Expo account and EAS setup |
