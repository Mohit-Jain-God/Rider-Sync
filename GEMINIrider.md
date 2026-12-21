# RIDESYNC — COMPLETE PROJECT CONTEXT FOR GEMINI CLI
> Last updated: 2026-04-27 | Graph: 381 nodes · 378 edges · 86 communities
> READ THIS ENTIRE FILE BEFORE TOUCHING ANY CODE.

---

## 0. HOW TO USE THIS FILE

You are a Principal Engineer working on RideSync. Every decision you make must:
1. Respect the Blast Radius Rules in Section 4
2. Follow the exact package structure in Section 3
3. Match the tech stack in Section 1 — NO substitutions
4. Write code consistent with the patterns in Section 6
5. Log every architectural decision as an ADR in Section 9

If a user asks you to do something that violates a Blast Radius Rule, STOP and say which rule it violates before writing any code.

---

## 1. WHAT RIDESYNC IS

RideSync is a **production-grade group motorcycle ride coordination platform**. Think Rever + Strava + WhatsApp for motorcycle pack riders. Core value:

- Real-time live map showing all riders in the pack moving at 60fps
- Turn-by-turn voice navigation for the ride leader
- Safety alerts: speed violations, SOS, pack separation
- In-ride communication: group chat, hazard pings, rally points
- Post-ride: route archive, feed stories, ride history

**Project is a custom dev build (NOT Expo Go).** APK is built via `npx expo run:android`.

---

## 2. TECH STACK — STRICT, NO SUBSTITUTIONS

### Frontend
| Concern | Technology | Version |
|---|---|---|
| Framework | React Native (Expo Custom Dev Build) | expo ~54.0.0 |
| Maps | @rnmapbox/maps | ^10.3.0 |
| Location | expo-location | ^55.1.8 |
| Navigation | @react-navigation/native-stack | ^6.11.0 |
| WebSocket | @stomp/stompjs + sockjs-client | 7.3.0 + 1.6.1 |
| HTTP | axios | ^1.15.0 |
| Geo math | @turf/turf | ^7.3.5 |
| Auth storage | expo-secure-store | ^55.0.13 |
| Voice | expo-speech | ~14.0.8 |
| Background GPS | expo-task-manager + expo-location | ~14.0.9 |
| Sensors | expo-sensors | ^55.0.13 |
| Animations | React Native core Animated API (NOT reanimated) | built-in |
| Icons | lucide-react-native | ^0.511.0 |

### Backend
| Concern | Technology |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 3.x |
| Auth | Spring Security + JWT |
| Primary DB | PostgreSQL (JSONB for GeoJSON and waypoints) |
| Cache / Pub-Sub | Redis |
| Async Events | Spring ApplicationEventPublisher |
| Real-time | Spring WebSockets (STOMP protocol) |
| Architecture | Domain-Driven Design (DDD) + Event-Driven Architecture (EDA) |
| Build | Gradle |

### Android Build Config
- `minSdkVersion`: from rootProject.ext
- `targetSdkVersion`: from rootProject.ext
- `newArchEnabled`: **false** (New Architecture disabled — causes Mapbox crashes)
- `applicationId`: com.anonymous.RideSync
- `hermesEnabled`: true (Hermes JS engine)
- Mapbox Maven repo: api.mapbox.com/downloads/v2/releases/maven
- Mapbox plugin configured in app.json plugins array

---

## 3. COMPLETE PACKAGE STRUCTURE

### Backend Package Tree
```
com.ridesync/
├── RideSyncApplication.java          (@SpringBootApplication @EnableAsync @EnableScheduling)
│
├── common/
│   ├── exception/
│   │   └── GlobalExceptionHandler.java    (@RestControllerAdvice)
│   ├── response/
│   │   └── ApiResponse.java               (ok(), error() static factories)
│   └── util/
│       ├── GeographyUtils.java            (haversineMetres, bearingDegrees, isPlausibleSpeed)
│       └── RideCodeGenerator.java         (generate() → 6-char invite codes)
│
├── config/
│   ├── AsyncConfig.java                   (safetyThreadPool, locationWriteExecutor)
│   ├── RedisConfig.java                   (redisTemplate bean)
│   ├── SecurityConfig.java                (filterChain, CORS, stateless JWT)
│   └── WebSocketConfig.java               (STOMP broker, /ws endpoint, SockJS)
│
├── security/
│   ├── JwtAuthFilter.java                 (OncePerRequestFilter)
│   └── RequestLoggerFilter.java
│
└── domain/
    ├── auth/
    │   └── AuthController.java            (/api/v1/auth — health, send-otp, verify-otp, refresh)
    │
    ├── user/
    │   ├── entity/User.java
    │   ├── repository/UserRepository.java  (findByPhone, findByUsername, existsByPhone)
    │   ├── service/UserService.java        (interface)
    │   ├── service/UserServiceImpl.java    (createUser, findById, findByPhone, updateProfile)
    │   ├── dto/request/UpdateProfileRequest.java
    │   ├── dto/response/UserProfileResponse.java  (.from(User) static factory)
    │   └── UserController.java            (/api/v1/users — me, updateProfile, getUser)
    │
    ├── ride/
    │   ├── entity/Ride.java
    │   ├── entity/RideMember.java
    │   ├── entity/RideHistory.java
    │   ├── repository/RideRepository.java         (findByInviteCode, findByStatusIn)
    │   ├── repository/RideMemberRepository.java   (findByRideIdAndIsActiveTrue, existsByRideIdAndUserId, etc.)
    │   ├── repository/RideHistoryRepository.java
    │   ├── service/RideService.java               (interface)
    │   ├── service/RideServiceImpl.java           (createRide, joinRide, updateRoute, startRide, endRide, etc.)
    │   ├── service/RideArchiveService.java        (interface)
    │   ├── service/impl/RideArchiveServiceImpl.java  (archiveRide — broadcasts, saves, cleans Redis)
    │   ├── dto/WaypointDto.java
    │   ├── dto/RideStatsDto.java
    │   ├── dto/request/CreateRideRequest.java
    │   ├── dto/request/JoinRideRequest.java
    │   ├── dto/request/UpdateRouteRequest.java
    │   ├── dto/response/RideResponse.java         (.from(Ride) static factory)
    │   ├── dto/response/RideMemberResponse.java   (.from(RideMember) static factory)
    │   ├── dto/response/RideRouteUpdate.java
    │   └── RideController.java                    (/api/v1/rides — CRUD + updateRoute)
    │
    ├── lifecycle/
    │   ├── RideLifecycleController.java   (/api/v1/rides/{id}/finish)
    │   └── cron/RideSweeperCron.java      (@Scheduled — sweeps abandoned rides)
    │
    ├── location/
    │   ├── entity/LocationEvent.java
    │   ├── repository/LocationRepository.java   (JpaRepository only — NO query methods yet)
    │   ├── service/LocationService.java         (interface: processLocation, saveToRedis, persistToDatabase, shouldPersist, publishEvent)
    │   ├── service/LocationServiceImpl.java     (@Async locationWriteExecutor — enrichment, Redis, DB, event)
    │   ├── event/LocationUpdateEvent.java       (carries RiderPositionMessage + rideId + rideMaxSpeedKmh)
    │   ├── dto/RiderPositionMessage.java        (full telemetry DTO — see Section 5)
    │   └── LocationController.java              (STOMP /app/ride/{id}/position + HTTP /api/rides/{id}/location)
    │
    ├── safety/
    │   ├── entity/SafetyEvent.java
    │   ├── repository/SafetyRepository.java     (findByRideIdOrderByCreatedAtDesc, findByRideIdAndResolvedAtIsNull)
    │   ├── service/SafetyService.java           (interface)
    │   ├── service/SafetyServiceImpl.java       (saveSafetyEvent, getRideSafetyEvents, resolveEvent)
    │   ├── engine/SafetyEngine.java             (@EventListener @Async safetyThreadPool — checkSpeedViolation)
    │   └── dto/SafetyEventMessage.java
    │
    ├── chat/
    │   ├── entity/ChatMessage.java
    │   ├── repository/ChatRepository.java       (findByRideIdOrderBySentAtDesc)
    │   ├── service/ChatService.java             (interface)
    │   ├── service/ChatServiceImpl.java         (saveMessage, getRideMessages)
    │   ├── dto/ChatMessageDto.java              (.from(ChatMessage) static factory)
    │   └── ChatController.java                  (STOMP /app/ride/{id}/chat)
    │
    └── feed/
        ├── entity/RideStory.java
        ├── repository/RideStoryRepository.java  (findAllByOrderByCreatedAtDesc)
        ├── service/RideStoryService.java        (interface)
        ├── service/impl/RideStoryServiceImpl.java  (getFeed, publishRide)
        ├── dto/RideStoryDto.java
        └── controller/RideStoryController.java  (/api/v1/feed)
```

### Frontend Source Tree
```
src/
├── api/
│   ├── rest/
│   │   └── client.ts              (Axios instance, token interceptor, multi-URL retry, 401 refresh)
│   └── websocket/
│       ├── StompClient.ts         (Singleton, pendingSubscriptions map, send queue, auto-reconnect)
│       └── useRideSocket.ts       (Hook: subscribe all ride topics, publishPosition/Chat/SOS/Hazard)
│
├── context/
│   ├── AppContext.tsx             (currentUser, currentRide — app-level state only)
│   ├── AuthContext.tsx            (login, register, logout, token management)
│   └── RideContext.tsx            (startCoords, endCoords, routeGeoJSON, currentRide)
│
├── navigation/
│   └── AppNavigator.tsx           (NativeStackNavigator — all 11 screens)
│
├── features/
│   ├── auth/screens/
│   │   ├── LoginScreen.tsx
│   │   └── RegisterScreen.tsx
│   │
│   ├── ride/
│   │   ├── screens/
│   │   │   ├── CreateRideScreen.tsx   (map tap → coords, Directions API, POST /rides)
│   │   │   ├── JoinRideScreen.tsx
│   │   │   └── RideSummaryScreen.tsx
│   │   ├── components/
│   │   │   └── PackLeaderboardSheet.tsx
│   │   └── hooks/
│   │       └── useRideSocket.ts       (feature-scoped duplicate — OLD PATH, prefer src/api/websocket/)
│   │
│   ├── map/
│   │   ├── screens/
│   │   │   └── MapScreen.tsx          (1500+ lines — the core screen)
│   │   ├── components/
│   │   │   ├── NavigationHUD.tsx      (instruction banner, speed, ETA, controls)
│   │   │   ├── NavigationDirectionBanner.tsx
│   │   │   ├── RidersLayer.tsx        (ShapeSource + SymbolLayer for all riders)
│   │   │   ├── SelfEmojiMarker.tsx
│   │   │   ├── PackLeaderboardSheet.tsx
│   │   │   └── GroupMatrixSheet.tsx
│   │   └── hooks/
│   │       ├── useLocation.ts         (expo-location watchPositionAsync)
│   │       ├── useNavigation.ts       (step tracking, voice, off-route)
│   │       ├── useNavigationCamera.ts (Camera modes: navigation/overview/free)
│   │       ├── useRiderInterpolation.ts (60fps Turf.along animation loop)
│   │       └── useRoute.ts            (Mapbox Directions API fetch)
│   │
│   └── feed/
│       ├── screens/
│       │   ├── CommunityFeedScreen.tsx
│       │   └── RideDetailScreen.tsx
│       └── (no hooks yet)
│
├── screens/                           (flat — not yet migrated to features/)
│   ├── HomeScreen.tsx
│   ├── ProfileScreen.tsx
│   ├── FeedScreen.tsx
│   └── HelpScreen.tsx
│
├── components/
│   └── BottomTabBar.tsx
│
└── utils/
    ├── botSimulator.ts        (startBots, startUserMovement — dev testing)
    ├── geoUtils.ts            (calculateDistanceString)
    ├── MapboxConfig.ts        (token constants)
    ├── mockData.ts
    └── networkConfig.ts       (getApiBaseUrl, getSockJsUrl, multi-IP candidates)
```

---

## 4. BLAST RADIUS RULES — INVIOLABLE

These rules exist because violating them creates hidden coupling that causes production crashes.

### Rule 1 — Inject interfaces, never implementations
```java
// CORRECT
@Autowired private RideService rideService;

// VIOLATION — never do this
@Autowired private RideServiceImpl rideServiceImpl;
```

### Rule 2 — Controllers never touch Repositories
```java
// CORRECT: Controller → Service → Repository
rideService.getActiveMembers(rideId);

// VIOLATION
rideMemberRepository.findByRideIdAndIsActiveTrue(rideId); // inside a Controller
```

### Rule 3 — Entities never leave domain package
```java
// CORRECT — service returns DTO
public RideResponse createRide(...) {
    Ride saved = rideRepository.save(ride);
    return RideResponse.from(saved);  // maps HERE
}

// VIOLATION — entity reaches HTTP layer
public Ride createRide(...) { return rideRepository.save(ride); }
```

### Rule 4 — Cross-domain = events only
```java
// CORRECT — Location publishes event, Safety listens independently
eventPublisher.publishEvent(new LocationUpdateEvent(this, msg, rideId, speedLimit));

// VIOLATION — direct cross-domain call
safetyService.check(locationData);  // inside LocationServiceImpl
```

### Rule 5 — LocationController pipeline order is non-negotiable
```java
// ORDER: validate → FAN-OUT → async background
// 1. Filter bad GPS (accuracy > 100m → drop)
// 2. messagingTemplate.convertAndSend() — THIS IS SYNCHRONOUS, FIRST
// 3. locationService.processLocation() — ASYNC, NEVER BLOCKS STOMP THREAD
```

### Rule 6 — MapboxGL.setTelemetryEnabled must be inside useEffect
```js
// VIOLATION — at module level causes crash on Android APK
MapboxGL.setTelemetryEnabled(false);

// CORRECT — inside component useEffect
useEffect(() => { MapboxGL.setTelemetryEnabled(false); }, []);
```

### Rule 7 — useRideSocket guard against empty rideId
```js
useEffect(() => {
  if (!rideId) return;  // MUST be first line — empty rideId = malformed topics = crash
  // ...subscriptions
}, [rideId]);
```

---

## 5. REAL-TIME TELEMETRY PIPELINE — THE CORE SYSTEM

This is the most important data flow in the entire application.

### Complete Flow (end-to-end)
```
expo-location.watchPositionAsync (1s interval, BestForNavigation accuracy)
    ↓ { latitude, longitude, speed (m/s), heading (degrees), accuracy (m) }
useLocation hook
    ↓ filters accuracy > 50m, converts speed m/s → km/h
    ↓ publishPosition({ userId, userName, lat, lon, speedKmh, bearingDegrees, accuracyMetres, ts })
stompClient.send("/app/ride/{rideId}/position", payload)
    ↓ SockJS → Spring WebSocket
LocationController.handlePosition()
    ↓ overrides userId from Principal (security)
    ↓ stamps server Instant timestamp
    ↓ drops if accuracyMetres > 100
    ↓ messagingTemplate.convertAndSend("/topic/ride/{rideId}/locations", msg)  ← FAN-OUT FIRST
    ↓ locationService.processLocation(msg)  ← ASYNC
LocationServiceImpl.processLocation() [@Async locationWriteExecutor]
    ↓ enrichFromPreviousState() — haversine speed fallback, bearing fallback
    ↓ saveToRedis() — key: "location:{rideId}:{userId}", TTL 60s
    ↓ shouldPersistForRide() — Redis INCR counter, every Nth write persists
    ↓ persistToDatabase() — saves LocationEvent entity
    ↓ publishEvent() — loads Ride.speedLimit, fires LocationUpdateEvent
SafetyEngine.onLocationUpdate() [@EventListener @Async safetyThreadPool]
    ↓ checkSpeedViolation() — Redis 30s dedup lock "safety:{rideId}:{userId}:speed"
    ↓ if violation: broadcast to /topic/ride/{rideId}/safety
    ↓ safetyService.saveSafetyEvent() [async]
```

### Frontend Receipt
```
useRideSocket subscription: /topic/ride/{rideId}/locations
    ↓ onRiderPosition(msg) callback
useRiderInterpolation.onRiderUpdate(msg)
    ↓ stores { fromCoord, toCoord, fromBearing, toBearing, startTime }
requestAnimationFrame loop (60fps)
    ↓ t = elapsed / INTERP_DURATION_MS (0→1)
    ↓ eased = ease-in-out(t)
    ↓ turf.along(segment, segLen * eased) → interpolated position
    ↓ bearing = fromBearing + delta * t (handles 350°→10° wrap)
    ↓ setFeatureCollection({ features: [...all riders] })
RidersLayer (ShapeSource + SymbolLayer)
    ↓ iconImage: data-driven (moto-rider / moto-leader / moto-sos)
    ↓ iconRotate: ['get', 'bearing']
    ↓ textField: userName + speedKmh
    ↓ GPU-rendered at native speed — handles 100+ riders
```

### RiderPositionMessage DTO — EXACT FIELD NAMES (must match Java ↔ TypeScript)
```
rideId         : string/String
userId         : string/String  — set by server from Principal, never trust client
userName       : string/String  — drives SymbolLayer text label
userAvatarUrl  : string/String  — nullable
latitude       : double/number
longitude      : double/number
altitudeM      : double/number
speedKmh       : double/number  — client sends m/s * 3.6, server enriches if 0
bearingDegrees : double/number  — 0-360, drives iconRotate
accuracyMetres : float/number   — drop if > 100m backend, > 50m frontend
isLeader       : boolean        — leader gets crown icon
isSOS          : boolean        — SOS gets red pulsing icon
ts             : long/number    — client epoch ms (for latency measurement)
timestamp      : Instant/string — server-stamped
```

### Redis Key Schema — DO NOT CHANGE WITHOUT UPDATING ALL CONSUMERS
```
location:{rideId}:{userId}         → JSON RiderPositionMessage, TTL 60s
persist:count:{rideId}:{userId}    → INCR counter for DB throttle, TTL 24h
ride:members:{rideId}              → ZSet userId → epoch ms score
safety:{rideId}:{userId}:speed     → "1", TTL 30s (dedup lock)
ride:{rideId}:info                 → Hash (leaderId, etc.) — used by RideArchiveServiceImpl
ride:{rideId}:presence             → deleted on archive
ride:{rideId}:hazards              → deleted on archive
ride:{rideId}:route                → deleted on archive
```

**KNOWN GAP**: RideArchiveServiceImpl deletes `ride:{rideId}:*` but does NOT delete `location:{rideId}:*` or `persist:count:{rideId}:*`. These leak after ride ends. Fix needed.

---

## 6. WEBSOCKET ARCHITECTURE

### STOMP Broker Config
```
Simple in-memory broker (NOT Redis relay — swap for multi-instance scale)
/topic  → server broadcasts (locations, chat, safety, hazards, route updates)
/queue  → user-specific messages
/app    → client sends to server (Spring @MessageMapping)
/user   → user destination prefix
Endpoint: /ws (SockJS)
Message size limit: 64KB
Send buffer: 512KB
Send timeout: 20s
```

### All Active STOMP Topics
```
CLIENT SENDS:
/app/ride/{rideId}/position    → LocationController.handlePosition()
/app/ride/{rideId}/chat        → ChatController.handleChatMessage()
/app/ride/{rideId}/sos         → (planned — no controller yet)
/app/ride/{rideId}/hazards     → (planned — no controller yet)

SERVER BROADCASTS:
/topic/ride/{rideId}/locations → RiderPositionMessage (all rider positions)
/topic/ride/{rideId}/chat      → ChatMessageDto
/topic/ride/{rideId}/safety    → SafetyEventMessage
/topic/ride/{rideId}/route     → RideRouteUpdate (waypoint changes)
/topic/ride/{rideId}/hazards   → Hazard alerts
/topic/ride/{rideId}/events    → RIDE_ENDED broadcast
```

### StompClientService (Singleton) — Key Design
```
State machine: disconnected | connecting | connected
pendingSubscriptions Map  — survives reconnects, replayed on every onConnect
activeSubscriptions Map   — live STOMP handles, cleared on disconnect
sendQueue Array           — messages queued while disconnected, flushed on connect
reconnectDelay: 2000ms
heartbeat: 10s in/out
Auth: Bearer token from SecureStore in connectHeaders
```

**Critical pattern — subscribe BEFORE connect:**
```js
stompClient.subscribe(topic, callback);  // registers in pendingSubscriptions
stompClient.connect(...);                // activates subscriptions
// NOT: stompClient.connect(() => { stompClient.subscribe(...) })
// The old pattern causes "connected but deaf" on remount
```

---

## 7. MAPSCREEN — THE CORE SCREEN

### Camera Modes
```
'navigation' — followUserLocation=true, FollowWithCourse, pitch=45, zoom=17,
               paddingBottom=400 (rider at 70% down screen, Google Maps style)
'overview'   — fitBounds all riders + route, pitch=0
'free'       — user has panned manually, no follow
```

### All State in MapScreen
```
cameraMode: 'navigation' | 'overview' | 'free'
isNavigating: boolean
riders: Map<userId, RiderPositionMessage>
featureCollection: GeoJSON.FeatureCollection  — updated 60fps by useRiderInterpolation
hazards: HazardAlert[]
waypoints: WaypointDto[]
rallyPoint: RallyPointDto | null
route: RouteData | null
mySpeedKmh: number
currentStep: NavStep | null
```

### Hooks Used by MapScreen
```
useRideSocket(rideId, callbacks)     — STOMP subscriptions
useLocation(rideId, userId, name)    — GPS collection → publishPosition
useRiderInterpolation()              — 60fps animation engine
useNavigationCamera()                — cameraRef, enterNav, enterOverview, flyToSOS
useRoute()                           — fetchRoute from Mapbox Directions API
useNavigation(route)                 — step tracking, voice, off-route detection
```

### Known Issues in MapScreen (do NOT introduce more)
```
1. MapboxGL.setTelemetryEnabled(false) was at module level — must be in useEffect
2. fetchRoute called with null coords if RideContext not populated — add guards
3. handleOverview fitBounds crashes if allCoords contains nulls — filter first
4. logo-neon.png was missing from assets — now copied from icon.png
```

---

## 8. NAVIGATION ROUTES (AppNavigator)

```
Login        → LoginScreen
Register     → RegisterScreen
Home         → HomeScreen
CreateRide   → CreateRideScreen (params: { tab?: 'discover' })
JoinRide     → JoinRideScreen
Map          → MapScreen (params: { injectedRoute?: any })
RideSummary  → RideSummaryScreen (params: { stats: any })
Feed         → CommunityFeedScreen
RideDetail   → RideDetailScreen (params: { ride: any })
Profile      → ProfileScreen
Help         → HelpScreen
```

### Navigation Flow: CreateRide → Map
```
CreateRideScreen
  → user taps map to set startCoords, endCoords
  → fills name, speedLimit
  → submits → POST /api/v1/rides
  → on success: setCurrentRide(response.data) in AppContext/RideContext
  → navigation.navigate('Map')
MapScreen
  → reads currentRide from AppContext (NOT RideContext.currentRide)
  → reads startCoords, endCoords from RideContext
  → calls fetchRoute(startCoords, endCoords)
  → calls useRideSocket(currentRide.id)
```

**KNOWN CRASH**: If `currentRide` is null when MapScreen mounts, `rideId = ''` → malformed STOMP topics → crash. Always guard `if (!rideId) return` at top of useRideSocket useEffect.

---

## 9. API ENDPOINTS (REST)

### Auth — /api/v1/auth
```
GET  /health                          → "Auth service is up"
POST /send-otp  { phone }             → sends OTP via SMS (dev: logs to console)
POST /verify-otp { phone, otp, name } → verifies OTP, creates user if new, returns JWT pair
POST /refresh { refreshToken }        → returns new accessToken
```

### Users — /api/v1/users
```
GET  /me                              → UserProfileResponse (current user)
PUT  /me { name, username, avatarUrl }→ update profile
GET  /{id}                            → public profile
```

### Rides — /api/v1/rides
```
POST /          { name, speedLimit, leaderId, startCoords, endCoords, waypoints }
POST /join      { inviteCode }
GET  /{id}
GET  /{id}/members
POST /{id}/start
POST /{id}/end
PUT  /{id}/route  { newRouteGeoJson, waypoints }
POST /{id}/finish  (lifecycle controller)
```

### Location — background HTTP fallback
```
POST /api/rides/{rideId}/location    → RiderPositionMessage (background task when STOMP unavailable)
```

### Feed
```
GET /api/v1/feed                     → List<RideStoryDto>
```

### ID Types — CRITICAL
```
rideId : UUID (String in Java, string in TypeScript)
userId : UUID (String in Java, string in TypeScript)
All IDs are UUID strings, NOT Long integers.
```

---

## 10. ENVIRONMENT AND BUILD CONFIG

### .env variables
```
MAPBOX_PUBLIC_TOKEN=<CONFIGURE_LOCALLY>   (runtime map rendering)
MAPBOX_SECRET_TOKEN=<CONFIGURE_LOCALLY>   (build-time SDK download)
EXPO_PUBLIC_MAPBOX_TOKEN=${MAPBOX_PUBLIC_TOKEN}
EXPO_PUBLIC_API_BASE_URL=http://192.168.0.105:8082/api/v1
EXPO_PUBLIC_WS_URL=http://192.168.0.105:8082/ws
```

### networkConfig.ts
Multi-IP URL resolution: tries multiple local IPs (192.168.x.x, 10.0.x.x, localhost).
`getApiBaseUrlCandidates()` returns array of URLs tried in order.
`getSockJsUrl()` returns the WebSocket URL for STOMP.
`requestAcrossApiCandidates()` in AuthContext retries failed requests across all candidates.

### babel.config.js — REQUIRED
```js
module.exports = function(api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
```

### app.json key settings
```json
{
  "expo": {
    "newArchEnabled": false,
    "plugins": [
      ["@rnmapbox/maps", {
        "RNMapboxMapsImpl": "mapbox",
        "RNMAPBOX_MAPS_DOWNLOAD_TOKEN": "sk.eyJ1..."
      }]
    ],
    "android": {
      "usesCleartextTraffic": true,
      "package": "com.anonymous.RideSync"
    }
  }
}
```

---

## 11. DATABASE SCHEMA (Tables)

```
users              — id(UUID), phone, name, username, avatarUrl, isActive, createdAt
rides              — id(UUID), name, inviteCode, leaderId(UUID), speedLimit, status,
                     startCoordinates(JSONB), endCoordinates(JSONB), waypoints(JSONB),
                     routeGeometry(JSONB), startedAt, endedAt
ride_members       — id, rideId(UUID), userId(UUID), role, isActive, joinedAt, leftAt
location_events    — id, rideId(UUID), userId(UUID), lat, lng, speedKmh, heading,
                     accuracyM, altitudeM, recordedAt
safety_events      — id, rideId(UUID), userId(UUID), type, speedKmh, maxSpeedKmh,
                     details, createdAt, resolvedAt, resolvedBy
chat_messages      — id, rideId(UUID), userId(UUID), userName, content, type, sentAt
ride_history       — id(String/rideId), leaderId, totalDistance, duration,
                     geoJsonRoute, timestamp, autoClosed
bikes              — id, userId(UUID) [TABLE EXISTS IN DB, NO JAVA CODE YET]
emergency_contacts — id, userId(UUID) [TABLE EXISTS IN DB, NO JAVA CODE YET]
feed_posts         — id, userId(UUID) [TABLE EXISTS IN DB, NO JAVA CODE YET]
feed_likes         — id, userId(UUID), postId [TABLE EXISTS IN DB, NO JAVA CODE YET]
flyway_schema_history — managed by Flyway, never touch manually
```

---

## 12. KNOWN BUGS AND GAPS

### Critical (crash-causing)
```
BUG-001: MapboxGL.setTelemetryEnabled(false) at module level in MapScreen
         → FIX: move inside useEffect
BUG-002: fetchRoute called with null coords if RideContext.startCoords is null
         → FIX: guard Array.isArray + isFinite checks before calling fetchRoute
BUG-003: allCoords in handleOverview can contain nulls → fitBounds crash
         → FIX: filter validCoords before Math.min/max
BUG-004: assets/logo-neon.png was missing from build
         → FIX: copied from assets/icon.png
BUG-005: babel.config.js was missing
         → FIX: created with babel-preset-expo
BUG-006: newArchEnabled: true incompatible with @rnmapbox/maps@10.x
         → FIX: set to false
```

### Non-critical (data quality / scale)
```
GAP-001: LocationRepository has zero query methods — route replay impossible
         → needs: findByRideIdAndUserIdOrderByRecordedAtAsc, findLatestPositionPerRider
GAP-002: RideArchiveServiceImpl does not delete location:{rideId}:* Redis keys
         → fix: add pattern-delete in archiveRide()
GAP-003: SafetyEngine still calls UserServiceImpl.findById directly (cross-domain violation)
         → fix: pass userName in LocationUpdateEvent payload
GAP-004: bikes, emergency_contacts, feed_posts, feed_likes tables have no Java code
         → 4 full domains to implement
GAP-005: useRideSocket.ts exists in TWO paths (src/api/websocket/ AND src/features/ride/hooks/)
         → the features/ version is the old one, delete it
GAP-006: RuntimeException used throughout backend instead of typed exceptions
         → replace with RideSyncException subclasses
GAP-007: shouldPersist(String userId) has hardcoded "unknown" rideId
         → dead code, remove it
```

---

## 13. ARCHITECTURE DECISION RECORDS

| ADR | Decision | Status |
|---|---|---|
| ADR-001 | Domain-Driven folder structure per domain | Accepted |
| ADR-002 | Speed violation uses Redis 30s dedup lock | Accepted |
| ADR-003 | LocationUpdateEvent bridges Location→Safety (no direct call) | Accepted |
| ADR-004 | All API responses wrapped in ApiResponse<T> | Accepted |
| ADR-005 | Frontend feature-sliced structure under src/features/ | Accepted |
| ADR-006 | Interface-only injection for all services | Accepted |
| ADR-007 | WebSocket lifecycle scoped to ride feature, not AppContext | Accepted |
| ADR-008 | Waypoints stored as JSONB in rides table | Accepted |
| ADR-009 | Hazards transient — Redis only, 30min TTL, not persisted | Proposed |
| ADR-010 | Rally arrivals tracked in Redis Set | Proposed |
| ADR-011 | ETA Matrix API called server-side only | Proposed |
| ADR-012 | Route optimization reuses update-route STOMP channel | Proposed |

---

## 14. GRAPH COMMUNITY SUMMARY (what the dependency graph tells you)

```
Community 0  cohesion 0.09 — Auth+Ride+User controllers + UserServiceImpl (still mixed)
Community 1  cohesion 0.12 — LocationServiceImpl + GlobalExceptionHandler + CreateRideScreen
Community 2  cohesion 0.13 — RideServiceImpl + RideMemberRepository + UserProfileResponse
Community 4             — SafetyEngine + SafetyRepository + SafetyServiceImpl (clean)
Community 5             — useRideSocket + AppContext + AuthContext + RideContext (frontend)
Community 6             — RideService interface (isolated — correct)
Community 7             — ChatController + ChatRepository + ChatServiceImpl (clean)
Community 8             — RideLifecycleController + RideSweeperCron + RideArchiveServiceImpl
Community 9             — StompClientService (isolated — singleton)
Community 13            — NavigationHUD (isolated — component)
Community 14            — BottomTabBar + useNavigation + useRoute
```

God nodes (most connected — be careful when modifying):
```
1. RideServiceImpl     — 10 edges (highest — most blast radius)
2. RideService         — 9 edges
3. StompClientService  — 8 edges
4. RideController      — 7 edges
5. GeographyUtils      — 6 edges
6. RideMemberRepository— 6 edges
7. UserServiceImpl     — 6 edges
```

---

## 15. INSTRUCTIONS FOR AI AGENTS USING THIS FILE

### Before writing ANY code:
1. Identify which domain the change is in
2. Check Blast Radius Rules — does this violate any?
3. Check Known Bugs section — is this already listed?
4. Check God Nodes — are you touching a high-edge-count class?

### When adding a new feature:
1. Create it in the correct domain folder (entity/ repo/ service/ dto/ controller)
2. Service returns DTOs, never entities
3. Controller injects interface, never impl
4. Cross-domain communication via ApplicationEventPublisher only
5. New STOMP topics follow pattern: /topic/ride/{rideId}/{feature}
6. Add ADR entry for any structural decision

### When fixing a bug:
1. Fix the root cause, not the symptom
2. Do not use try-catch to hide crashes — fix the null/type issue
3. Add null guards at the boundary, not deep in the chain

### TypeScript rules:
1. All coords are [longitude, latitude] order (GeoJSON standard) — NOT [lat, lon]
2. All IDs are string UUIDs — never number
3. RiderPositionMessage field names must match Java exactly (camelCase)
4. Never use `as [number, number]` without first checking Array.isArray + isFinite

### Java rules:
1. All IDs are UUID type — never Long
2. Always use @Transactional(readOnly = true) for read operations
3. @Async methods must be in separate bean (not same class as caller)
4. Never throw RuntimeException — use typed exceptions extending RideSyncException

---

## 16. CURRENT BUILD STATUS

```
Backend:  Spring Boot — running on port 8082
Frontend: React Native Expo custom dev build
APK:      Building — known crash fixes applied (BUG-001 through BUG-006)
Database: PostgreSQL — 11 tables (4 have no Java code yet)
Redis:    Running — telemetry cache live
```

### To build the APK:
```powershell
cd C:\Users\realm\RideSync
npx expo run:android
```

### To run backend:
```
cd backend
./gradlew bootRun
```

### To get crash logs from Android device:
```powershell
adb logcat -s ReactNativeJS:V ReactNative:V 2>&1
```
