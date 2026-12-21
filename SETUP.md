# RiderSync — local development

Start with [SECURITY_SETUP.md](SECURITY_SETUP.md). Never paste live credentials into tracked source files, app.json or this document.

## Prerequisites

- Node.js and npm compatible with Expo SDK 54
- Java 21 and Maven
- Android Studio with Android SDK and a connected device or emulator
- Redis and either PostgreSQL or MySQL
- Your own restricted Mapbox public token and, when required for SDK download, locally configured build credentials

## 1. Configure local environment

Copy the existing example to a local ignored file:

```cmd
copy .env.example .env
```

On macOS or Linux: `cp .env.example .env`.

Set the public Mapbox token and trusted API/WebSocket URLs locally. Never put a secret download token in an EXPO_PUBLIC_ variable. Use native build tooling or a CI secret environment for download credentials.

Configure the backend process variables listed in [SECURITY_SETUP.md](SECURITY_SETUP.md), including a fresh JWT secret, database connection, Redis URL and database profile. Start Redis and your database first.

## 2. Start the backend

From the repository root:

```bash
cd backend
mvn spring-boot:run
```

## 3. Start the mobile app

In a separate terminal from the project root:

```bash
npm ci
npx expo run:android
```

For subsequent JavaScript development, use `npx expo start` with the installed native development build. Standard Expo Go is not sufficient for the native Mapbox integration.

Local cleartext HTTP and development OTP are explicit isolated-development opt-ins only; see the security guide. Never expose these modes publicly. Real-device background location and group navigation must be tested before any release.

## 4. Validate changes

```bash
npm audit --omit=dev
npx expo install --check
```

Run `mvn test` from the backend directory. Test the Android build and the authentication, WebSocket, location permissions, reconnection and SOS flows on real devices. Dependency updates may require additional compatibility work.

[Return to the project overview](README.md)
