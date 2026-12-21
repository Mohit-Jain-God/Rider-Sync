# RiderSync — Engineering architecture

> A technical walkthrough of the current source snapshot, cross-checked against the historical architecture and audit notes in `ai/`. This is a design and implementation overview, not a certification of performance or production readiness.

## 1. Architectural model

RiderSync combines a **domain-organized Spring Boot modular monolith** with a **feature-organized React Native client**. The leader shares a route and ride state; each phone computes its own turn-by-turn instructions. The server distributes live group telemetry and safety events independently of personal navigation.

```mermaid
flowchart LR
    subgraph Device["Rider device"]
        GPS["Expo Location"] --> F["Foreground STOMP"]
        GPS --> BG["Background task / HTTP"]
        BG <--> Q["Bounded offline queue"]
        NAV["Local navigation + Mapbox Directions"]
        MAP["Mapbox rider layer + interpolation"]
    end
    F --> IN["Authenticated telemetry ingress"]
    BG --> IN
    IN --> WS["Ride-scoped STOMP broadcast"]
    WS --> MAP
    IN --> ASYNC["Async location enrichment"]
    ASYNC --> REDIS[("Redis live state / counters")]
    ASYNC --> DB[("Downsampled location history")]
    ASYNC --> EVENT["Spring location event"]
    EVENT --> SAFE["Async speed-rule evaluation"]
    SAFE --> WS
    SAFE --> DB
    LEADER["Leader route + ride state"] --> NAV
    GPS --> NAV
```

The currently configured STOMP broker is Spring's in-process simple broker; Redis is a live-state/cache layer, not a substitute for a multi-instance message broker.

## 2. Data plane — low-latency location telemetry

| Stage | Implementation |
| --- | --- |
| Capture | Foreground GPS watcher targets 2-second updates; background task requests 3-second / 10-metre updates (actual OS delivery varies). |
| Quality gate | Client-side accuracy filters, speed conversion and heading smoothing; server verifies coordinates, finite numeric values and acceptable GPS accuracy. |
| Authorization | Server checks active ride membership and stamps the authenticated user identity rather than trusting client-supplied rider IDs. |
| Fan-out first | Accepted coordinates are published to the ride's location topic before asynchronous Redis and location-history persistence. |
| Enrichment | The asynchronous location pipeline derives fallback speed/bearing from prior cached coordinates using geospatial math. |
| Live state | Redis holds per-ride/per-rider last-known position (60-second default TTL) and a timestamp-scored active-rider set. |
| Historical writes | Redis counters are scoped by ride and rider and expire after 24 hours; the default is to persist every fifth event. |
| Safety | The location pipeline emits a Spring application event; a separate asynchronous consumer evaluates speed and publishes/persists alerts. |

Sources: [LocationController](../backend/src/main/java/com/ridesync/domain/location/LocationController.java), [LocationServiceImpl](../backend/src/main/java/com/ridesync/domain/location/service/LocationServiceImpl.java), [SafetyEngine](../backend/src/main/java/com/ridesync/domain/safety/engine/SafetyEngine.java), [GPS hook](../src/features/map/hooks/useLocation.ts).

### Illustrative capacity calculation (not a benchmark)

With 50 riders each producing one foreground update every two seconds, nominal ingress is 25 events/s. Every-fifth-event persistence would target roughly 5 location-history inserts/s rather than 25 (ignoring fallback, duplicate events and other writes). Broadcasting each event to all 50 subscribers yields about 1,250 messages/s. Real throughput, latency and battery consumption must be measured.

## 3. Control plane — leader/follower navigation

```mermaid
sequenceDiagram
    participant L as Leader
    participant API as Ride service
    participant F as Follower
    participant M as Mapbox Directions
    L->>API: Create ride with planned geometry
    F->>API: Join using invite code
    L->>API: Start or update ride
    API-->>F: Shared ride / route updates
    F->>M: Current GPS + sampled route waypoints + destination
    M-->>F: Personal route and maneuver instructions
    Note over F: Local step tracking, voice and off-route detection
```

- Leader-authorized route changes are persisted and distributed to riders.
- A follower samples up to 20 intermediate coordinates from the shared route and uses its own GPS position as origin (falling back to the ride start). Waypoint constraints aim to keep riders aligned; they do not guarantee identical roads.
- The navigation hook tracks maneuvers locally, speaks instructions with Expo Speech, calculates remaining-step ETA, and uses Turf.js nearest-point geometry and a debounce for off-route detection.
- Map UI separates the rider view, overview, leader controls, group matrix, navigation HUD and hazard/SOS interactions. A local reroute path exists; preserving shared-waypoint constraints on every reroute is a validation item.
- Route and membership data live in the relational backend; map navigation does not require the leader's phone to continuously calculate every follower's next instruction.

Sources: [RideServiceImpl](../backend/src/main/java/com/ridesync/domain/ride/service/RideServiceImpl.java), [MapScreen](../src/features/map/screens/MapScreen.tsx), [navigation hook](../src/features/map/hooks/useNavigation.ts), [route hook](../src/features/map/hooks/useRoute.ts).

## 4. Resilience and mobile constraints

| Scenario | Current design | Verification needed |
| --- | --- | --- |
| Network disconnect | STOMP reconnect, heartbeat configuration, replay registered subscriptions, bounded send queue | Ordered, deduplicated replay and prolonged reconnect testing |
| Screen-off tracking | Expo background task with authenticated HTTP fallback | OS-specific background behavior, power impact and permissions |
| No cellular connection | Store up to the latest 100 failed background samples locally per user/ride; flush via batch endpoint | Event-time integrity, idempotency, queue concurrency and overflow |
| Noisy or stale position | GPS quality gates, exponential heading smoothing, Haversine fallback and stale-marker expiry | Dense-city GPS, tunnel transitions and device variability |
| Smooth rendering | Per-rider interpolation ref map, wraparound-safe bearings, U-turn snap, frame-driven GeoJSON with native SymbolLayer | Actual FPS, memory and CPU measurements on lower-end devices |

Sources: [STOMP client](../src/api/websocket/StompClient.ts), [ride socket hook](../src/api/websocket/useRideSocket.ts), [background task](../src/tasks/backgroundLocationTask.ts), [interpolation hook](../src/features/map/hooks/useRiderInterpolation.ts).

## 5. Domain architecture and lifecycle

| Domain | Responsibility |
| --- | --- |
| Auth / user | Authentication and profile flows; production OTP provider is not implemented |
| Ride | Create/join, invite codes, membership, leader-only route/start/end operations |
| Location | Foreground and background GPS ingestion, live cache and sampled persistence |
| Safety | Event-driven speed violation evaluation; ride-scoped SOS and hazard interactions |
| Chat | Group messaging |
| Lifecycle / history | Ride completion and archival components, scheduled abandoned-ride sweep |
| Feed | Pageable ride-story data and mobile community feed components |

The archive service has a Redis-to-database design and cleanup path, but heartbeat/state-key consistency, reliable finalization and real static-map integration require verification. Static-map generation in the feed currently uses a simulated URL. A planned feature should not be confused with a completed production feature.

## 6. Engineering trade-offs and next validation

- **Fast vs. durable delivery:** live fan-out precedes persistence. This reduces the intended latency path, but requires clear failure/retry behavior and event-sequence guarantees.
- **Event-time ordering:** the current HTTP batch handler stamps a fresh server timestamp on queued samples. Preserve original capture time, reject stale location overwrites, and deduplicate replay before claiming accurate offline recovery.
- **Database load:** downsampled history reduces location-write amplification, but the safety event path still reads the ride from the DB. Profile membership lookups and ride configuration queries before claiming large-scale performance.
- **Scaling:** the simple STOMP broker is currently single-instance. A broker relay/shared event architecture, cross-instance authorization and load tests are needed for horizontal scaling.
- **Safety:** speed checking is asynchronous and uses a Redis 30-second per-rider anti-spam lock. Alerts are coordination aids, not guaranteed emergency dispatch. Invalid/unavailable GPS, expired sessions and delivery acknowledgement need end-to-end tests.
- **Privacy/security:** rotate old credentials, finish real OTP, audit dependencies, enforce location access/retention policies, and test membership denial and session revocation.
- **Maintainability:** feature modules and domain boundaries are visible; the large map screen is a refactoring candidate. Replace loose `any` contracts and add automated tests/CI.

## 7. Historical engineering documents

The `ai/` directory records prior plans, implementation notes, risk reviews and AI-assisted engineering sessions:

- [Architecture refactoring plan](../ai/ARCHITECTURE_PLAN.md)
- [Architecture progress and ADRs](../ai/ARCHITECTURE_PROGRESS.md)
- [Realtime architecture audit](../ai/REALTIME_ARCHITECTURE_AUDIT_2026-04-26.md)
- [Risk audit](../ai/NEGATIVE_RISK_AUDIT_2026-04-26.md)
- [Real-world test readiness](../ai/REAL_WORLD_TEST_READINESS_2026-04-26.md)
- [Navigation audit](../ai/REALTIME_NAVIGATION_AUDIT_2026-05-04.md)
- [In-ride feature plans](../ai/ARCHITECTURE_IN_RIDE_FEATURES.md)
- [Map-screen UI/UX design](../ai/MAP_SCREEN_UI_UX.md)

These documents are historical and sometimes contain optimistic readiness labels or proposed work. This overview describes implementation checked in the current source; it does not treat those labels as validated results.

[Project overview](../README.md) · [Local setup](../SETUP.md) · [Security](../SECURITY_SETUP.md)
