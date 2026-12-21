# RideSync Production Hardening & Field Test Prep Summary
**Date:** May 2, 2026
**Status:** Field Test Ready 🏍️

## 1. Objective
Prepare the RideSync infrastructure for a live field test with 6 riders on mobile networks (4G/5G), ensuring stability, real-time sync, and background tracking resilience.

## 2. Sync Architecture (Graphified) 📊
```mermaid
graph TD
    subgraph "Mobile App (Rider)"
        GPS[GPS/Location Engine] --> Hook[useLocation Hook]
        Hook --> S_Queue[Socket Send Queue]
    end

    subgraph "Public Internet"
        S_Queue -->|WSS / STOMP| NGROK[Ngrok Tunnel]
    end

    subgraph "Backend Infrastructure"
        NGROK -->|HTTP/WS| SB[Spring Boot Server]
        SB -->|Pub/Sub| BR[Broker / STOMP]
        SB <-->|Cache State| RD[(Redis Persistence)]
    end

    subgraph "Sync Distribution"
        BR -->|Broadcast| R_Queue[Socket Receive Queue]
        R_Queue -->|Update| Map[MapScreen / RidersLayer]
    end

    style GPS fill:#f96,stroke:#333,stroke-width:2px
    style RD fill:#e11,color:#fff
    style SB fill:#6db33f,color:#fff
    style NGROK fill:#005eff,color:#fff
```

## 3. Key Accomplishments

### 🌐 Infrastructure & Connectivity
- **Public Backend Access:** Successfully established an `ngrok` tunnel to port `8082`, allowing physical devices anywhere to reach the backend.
- **WebSocket Hardening:** Implemented a robust `StompClient.ts` with `SubscriptionQueue` and `SendQueue`. The app now automatically recovers and re-subscribes after network tunnels or dead zones.
- **Socket Health UI:** Added a `useSocketHealth` hook and dynamic status banners in the `MapScreen` to give riders immediate feedback on connectivity quality.

### 🛡️ Native Stability & Crash Prevention (The "Anti-Crash" Suite)
- **Background Permissions:** Manually patched `AndroidManifest.xml` and `app.json` with `ACCESS_BACKGROUND_LOCATION` and `FOREGROUND_SERVICE_LOCATION` to support Android 14+ tracking.
- **Mapbox Native Fix:** Injected the secret `MAPBOX_DOWNLOADS_TOKEN` into `gradle.properties` to prevent native engine panics.
- **Gesture Initialization:** Added `react-native-gesture-handler` to the app root to prevent crashes upon map interaction.
- **Permission Guard:** Implemented a UI guard in `MapScreen.tsx` that waits for GPS authorization before initializing the map engine.
- **JS Bug Fix:** Resolved a critical `ReferenceError` (`app.user` vs `user`) identified via `adb logcat` that was causing the app to close on map load.

### 🧠 Backend Optimization
- **Redis Persistence:** Migrated location tracking counters from in-memory maps to **Redis** (24h TTL), ensuring state isolation between different rides and fixing memory leaks.
- **GPS Filter Alignment:** Synced the frontend and backend GPS accuracy thresholds to 100m to prevent valid data from being ignored in high-interference environments.

## 3. How to Deploy for Field Test
1. **Start Backend:** `mvn clean spring-boot:run`
2. **Start Tunnel:** `ngrok http 8082`
3. **Verify .env:** Ensure `EXPO_PUBLIC_API_BASE_URL` matches the ngrok URL.
4. **Build APK:** `cd android; .\gradlew assembleRelease`
5. **Install:** Send `app-release.apk` to riders.
6. **Battery Optimization:** **CRITICAL** - Ensure all riders set RideSync to "Unrestricted" in Android Battery settings.

## 4. What was Achieved
- [x] Multi-rider real-time location synchronization.
- [x] Automatic reconnection and data replay.
- [x] Background tracking service that survives screen-off.
- [x] Public URL access for mobile data testing.
- [x] Native permission hardening for Android 13/14.

## 5. Remaining Roadmap (Post-Field Test)
- [ ] **Kalman Filtering:** Implement coordinate smoothing to prevent "teleporting" icons due to GPS jitter.
- [ ] **SQLite Local Buffer:** Add local storage to "catch up" missed points when a rider is in a complete network dead zone.
- [ ] **Stale Rider Logic:** Implement opacity fade-out for riders who haven't sent a heartbeat in >30 seconds.
- [ ] **Telemetry Analysis:** Review backend logs to optimize data packet size.

---
**Prepared by Antigravity AI**
