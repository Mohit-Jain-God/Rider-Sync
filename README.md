# RideSync

**Security hardening:** Before running the application, read [SECURITY_SETUP.md](SECURITY_SETUP.md). No live credentials are included in the current main revision. Previous commits and other branches may still contain old credentials. Production OTP verification remains unimplemented; never deploy development authentication publicly.

RideSync is an industry-grade, real-time group ride coordination and navigation platform designed for motorcycle and automotive enthusiasts. It combines distributed personal turn-by-turn navigation with centralized real-time telemetry, allowing groups of riders to track each other at 60fps while following a unified route.

Built with an architecture modeled after industry leaders like Strava and Waze, RideSync is highly resilient to network drops, background OS constraints, and erratic GPS signals.

---

## 🌟 Core Features

### 1. Distributed Personal Navigation
*   **Waze-Style 3D Cockpit:** Features a custom Google Maps-style navigation puck (white base, rotating blue triangle) that perfectly tracks your heading, combined with an orbiting orange arrow that continuously points toward your destination.
*   **Route Snapping:** Followers automatically download the leader's exact geometric path and use Waypoint Forcing to snap their personal Mapbox turn-by-turn navigation engine to the leader's scenic route.
*   **Independent Turn-by-Turn:** Voice prompts and maneuver instructions are calculated locally on each device, preventing network latency or desynchronization from causing missed turns.

### 2. Real-Time Telemetry Matrix (60 FPS)
*   **High-Frequency Tracking:** GPS updates are broadcast to the pack every few seconds via STOMP WebSockets.
*   **Smooth Interpolation:** Other riders' avatars are rendered on the GPU and smoothly interpolated between data points, preventing "stuttering" even on spotty networks.
*   **The "Lobby" Overview:** A smart camera mode that calculates a bounding box to show you, the leader, and the route the moment you join.

### 3. Bulletproof Background Tracking
*   **Headless Task Engine:** Uses Expo's `TaskManager` to run a headless JavaScript thread when the screen is off or the app is minimized, preventing Android Doze from killing the tracker.
*   **Hybrid Transmission:** Automatically switches from WebSockets to authenticated HTTP POST requests when backgrounded to conserve battery and bypass OS socket restrictions.
*   **Offline Queueing (The "Tunnel" Fix):** If cellular service drops, background points are queued locally in `AsyncStorage` and batch-flushed to the server immediately upon reconnection.
*   **Client-Side Filtering:** Automatically drops bouncy GPS signals with an accuracy radius > 30m to prevent riders from "teleporting" into buildings when stopped at traffic lights.

### 4. Safety & Communication
*   **Instant SOS:** A one-touch SOS button that instantly broadcasts exact coordinates to all riders, rendering a high-priority alert.
*   **Hazard Markers:** Riders can drop native Mapbox `PointAnnotation` markers for road hazards, instantly syncing to all other screens via WebSockets.

---

## 🏗️ Technical Architecture

### Frontend (React Native & Expo)
*   **Framework:** React Native with Expo Custom Dev Client (EAS)
*   **Mapping Engine:** `@rnmapbox/maps` (Native Mapbox SDK wrapper)
*   **Geo-Spatial Math:** `@turf/turf` (for real-time bearing and distance calculations)
*   **Networking:** Axios (REST) + `sockjs-client` & `@stomp/stompjs` (WebSockets)
*   **State Management:** React Context API

### Backend (Spring Boot)
*   **Framework:** Java 21 & Spring Boot 3.x
*   **Real-Time Broker:** Spring WebSocket STOMP Broker
*   **In-Memory Cache:** Redis (Used as a high-speed ingestion layer to prevent database thrashing from 60fps telemetry floods).
*   **Database:** PostgreSQL (with JSONB support for route geometries)
*   **Security:** JWT-based authentication via Spring Security (securing both REST and STOMP channels).

---

## 🛠️ Prerequisites & Installation

### What You Need to Download
To run this project locally, you must install the following specific versions:

1.  **Node.js:** v18.x or v20.x (LTS recommended)
2.  **Java Development Kit (JDK):** Version 21
3.  **Redis:** Running locally on port `6379`
4.  **PostgreSQL:** Running locally on port `5432`
5.  **Expo CLI:** Install globally via `npm install -g expo-cli`
6.  **Android Studio:** Required for the Android SDK and emulators (or a physical Android device for real-world testing).

### 1. Environment Configuration

Create a `.env` file in the root of the project. You must supply your own Mapbox tokens and configure the backend URLs based on your network.

```env
# Mapbox Tokens (Required for Maps to render)
MAPBOX_PUBLIC_TOKEN=<CONFIGURE_LOCALLY>
MAPBOX_SECRET_TOKEN=<CONFIGURE_LOCALLY>
EXPO_PUBLIC_MAPBOX_TOKEN=${MAPBOX_PUBLIC_TOKEN}

# Backend Network Configuration
# For local dev on emulator: http://10.0.2.2:8082/api/v1
# For local dev on physical device: http://YOUR_WIFI_IP:8082/api/v1
# For production/ngrok: https://your-ngrok-url.ngrok-free.app/api/v1
EXPO_PUBLIC_API_BASE_URL=http://192.168.0.107:8082/api/v1

# WebSocket Configuration
# Local dev: ws://YOUR_WIFI_IP:8082/ws
# Production/ngrok: wss://your-ngrok-url.ngrok-free.app/ws
EXPO_PUBLIC_WS_URL=ws://192.168.0.107:8082/ws
```

### 2. Starting the Backend (Spring Boot)

Navigate to the `backend` directory and start the server. It will automatically connect to Redis and PostgreSQL.

```bash
cd backend
# On Windows
gradlew bootRun
# On Mac/Linux
./gradlew bootRun
```
*The backend will run on port `8082`.*

### 3. Starting the Frontend (React Native)

Open a new terminal, install dependencies, and start the Expo bundler.

```bash
# Install dependencies
npm install

# Start the Expo development server
npx expo start --clear
```

### 4. Running on a Device
Because this app relies heavily on native Mapbox libraries and background execution tasks, **it cannot run in the standard "Expo Go" app.** You must compile a Custom Dev Client.

To run it on a connected Android device or emulator:
```bash
npx expo run:android
```

---

## 🚀 Building for Production (Real-World Testing)

To test the background headless tasks and AppOps location permissions accurately, you must build a standalone Release APK and test it on the road using a tunneling service like Ngrok.

**1. Start Ngrok:**
```bash
ngrok http 8082
```

**2. Update `.env`:**
Change `EXPO_PUBLIC_API_BASE_URL` to `https://<ngrok-id>.ngrok-free.app/api/v1`
Change `EXPO_PUBLIC_WS_URL` to `wss://<ngrok-id>.ngrok-free.app/ws`

**3. Compile the Release APK:**
```bash
npx expo run:android --variant release
```
*This command injects the required `ACCESS_BACKGROUND_LOCATION` manifest permissions configured in `app.json`.*

**4. The Field Test:**
Install the APK on multiple phones. Verify that the Google Maps puck rotates correctly, verify that SOS alerts broadcast instantly, and verify that the background tracker successfully flushes its offline queue after driving through a cellular dead zone.