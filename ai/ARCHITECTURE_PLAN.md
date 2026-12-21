# RideSync — Architecture Refactoring Plan
> Authored by: Senior Architect Session · 2026-04-22  
> Context: RideSync is an **extended Rever-app concept** — a group motorcycle ride coordination platform
> with real-time tracking, safety alerts, and chat built on Spring Boot + React Native (Expo).

---

## The Core Problem: What "Not Industry Level" Actually Means

Your codebase has the *right folders* but the *wrong boundaries*. The graph proves it:
- Community 0 cohesion: **0.1** — DTOs and Controllers thrown together with no internal wiring
- Community 1 cohesion: **0.13** — Service, Impl, and Repository barely connected
- `RideService` interface lives in a **different community** from `RideServiceImpl`
- 15 nodes are **graph-isolated** — they exist but nothing visibly uses them

The symptom: any developer touching `RideServiceImpl` risks breaking `LocationServiceImpl`,
`SafetyServiceImpl`, and `RideController` because the blast radius is undefined.

---

## Do We Refactor? YES. Here's Why.

This is not cleanup work. This is a **prerequisite** before adding any new features:
- Real-time group ride tracking (WebSocket fan-out)
- Rever-style route recording and replay
- SOS / safety escalation chains
- Multi-tenant ride sessions

Every one of these will amplify the current coupling problems if not fixed now.

---

## Part 1: Backend — Spring Boot Package Restructure

### Current Structure (Problem)
```
com.ridesync/
├── api/
│   ├── rest/          ← Controllers only, DTOs missing
│   └── websocket/     ← LocationController here, safety elsewhere
├── config/            ← GlobalExceptionHandler is IN here (wrong)
├── domain/
│   ├── chat/          ← Entity + Repo + Service + Impl all flat
│   ├── location/      ← Same flat dump
│   ├── ride/          ← Entity + Repo + Service + Impl all flat
│   ├── safety/        ← Same flat dump
│   └── user/          ← Same flat dump
├── dto/               ← Only 3 DTOs, request objects MISSING
├── events/            ← LocationUpdateEvent isolated (Community 23)
├── gateway/           ← Unknown contents
└── shared/            ← ApiResponse, GeographyUtils, JwtTokenProvider, RideCodeGenerator
                          (4 completely unrelated things in one folder)
```

### Target Structure (Industry Standard — Domain-Driven Design)

```
com.ridesync/
│
├── RideSyncApplication.java
│
├── common/                          ← Was: shared/ + part of config/
│   ├── response/
│   │   └── ApiResponse.java
│   ├── exception/
│   │   ├── GlobalExceptionHandler.java   ← Moved from config/
│   │   ├── RideSyncException.java        ← NEW: base exception
│   │   ├── RideNotFoundException.java    ← NEW
│   │   └── UnauthorizedException.java    ← NEW
│   └── util/
│       ├── GeographyUtils.java
│       └── RideCodeGenerator.java
│
├── config/                          ← ONLY infrastructure config
│   ├── AsyncConfig.java
│   ├── RedisConfig.java
│   ├── SecurityConfig.java
│   └── WebSocketConfig.java
│
├── security/                        ← NEW: security is its own domain
│   ├── JwtTokenProvider.java        ← Moved from shared/
│   ├── JwtAuthFilter.java
│   └── RequestLoggerFilter.java
│
├── domain/
│   │
│   ├── user/
│   │   ├── entity/
│   │   │   └── User.java
│   │   ├── repository/
│   │   │   └── UserRepository.java
│   │   ├── service/
│   │   │   ├── UserService.java         ← Interface
│   │   │   └── UserServiceImpl.java
│   │   ├── dto/
│   │   │   ├── request/
│   │   │   │   ├── OtpRequest.java
│   │   │   │   ├── OtpVerifyRequest.java
│   │   │   │   └── RefreshRequest.java
│   │   │   └── response/
│   │   │       └── UserProfileResponse.java   ← NEW
│   │   └── UserController.java
│   │
│   ├── auth/                            ← NEW: auth is its own domain
│   │   ├── dto/
│   │   │   └── request/
│   │   │       └── LoginRequest.java
│   │   └── AuthController.java
│   │
│   ├── ride/
│   │   ├── entity/
│   │   │   ├── Ride.java
│   │   │   └── RideMember.java
│   │   ├── repository/
│   │   │   ├── RideRepository.java
│   │   │   └── RideMemberRepository.java
│   │   ├── service/
│   │   │   ├── RideService.java         ← Interface
│   │   │   └── RideServiceImpl.java
│   │   ├── dto/
│   │   │   ├── request/
│   │   │   │   ├── CreateRideRequest.java
│   │   │   │   └── JoinRideRequest.java
│   │   │   └── response/
│   │   │       ├── RideResponse.java         ← NEW
│   │   │       └── RideMemberResponse.java   ← NEW
│   │   └── RideController.java
│   │
│   ├── location/
│   │   ├── entity/
│   │   │   └── LocationEvent.java
│   │   ├── repository/
│   │   │   └── LocationRepository.java
│   │   ├── service/
│   │   │   ├── LocationService.java
│   │   │   └── LocationServiceImpl.java
│   │   ├── event/
│   │   │   └── LocationUpdateEvent.java   ← Moved from events/
│   │   ├── dto/
│   │   │   └── RiderPositionMessage.java
│   │   └── LocationController.java
│   │
│   ├── safety/
│   │   ├── entity/
│   │   │   └── SafetyEvent.java
│   │   ├── repository/
│   │   │   └── SafetyRepository.java
│   │   ├── service/
│   │   │   ├── SafetyService.java
│   │   │   └── SafetyServiceImpl.java
│   │   ├── engine/
│   │   │   └── SafetyEngine.java
│   │   └── dto/
│   │       └── SafetyEventMessage.java
│   │
│   └── chat/
│       ├── entity/
│       │   └── ChatMessage.java
│       ├── repository/
│       │   └── ChatRepository.java
│       ├── service/
│       │   ├── ChatService.java
│       │   └── ChatServiceImpl.java
│       ├── dto/
│       │   └── ChatMessageDto.java
│       └── ChatController.java
```

---

## Part 2: The 5 Loose Coupling Rules to Enforce

### Rule 1: Always inject the Interface, never the Impl
```java
// WRONG
@Autowired
private RideServiceImpl rideServiceImpl;

// CORRECT
@Autowired
private RideService rideService;
```
This single change fixes the Community 1 / Community 6 graph split.

### Rule 2: Controllers never touch Repositories
```java
// WRONG — controller knows about persistence
@Autowired
private RideMemberRepository rideMemberRepository; // inside RideController

// CORRECT — controller only knows the service
@Autowired
private RideService rideService;
```

### Rule 3: DTOs never cross domain boundaries
```java
// WRONG — service returns JPA entity
public Ride createRide(CreateRideRequest req) { ... }

// CORRECT — service returns a response DTO
public RideResponse createRide(CreateRideRequest req) { ... }
```
Entities stay inside their domain package. Period.

### Rule 4: Events for cross-domain communication
```java
// WRONG — LocationServiceImpl calls SafetyServiceImpl directly
safetyService.checkProximity(event); // tight cross-domain call

// CORRECT — publish event, safety domain listens independently
applicationEventPublisher.publishEvent(new LocationUpdateEvent(this, event));
// SafetyServiceImpl @EventListener picks it up
```
`LocationUpdateEvent` already exists — it just needs proper wiring.

### Rule 5: One @Service = One Responsibility
`RideServiceImpl` currently handles ride creation, joining, status, members, and code generation.
Split into:
- `RideLifecycleService` — create, start, end
- `RideMemberService` — join, leave, list members  
- `RideCodeService` — generate and validate codes

---

## Part 3: Frontend — Feature-Sliced Design

### Current Structure (Problem)
```
src/
├── api/            ← REST + WebSocket hook mixed
├── components/     ← All components flat (no feature grouping)
├── context/        ← AppContext knows too much
├── screens/        ← All screens flat
```

### Target Structure
```
src/
├── features/
│   ├── auth/
│   │   ├── screens/         LoginScreen, RegisterScreen
│   │   ├── hooks/           useAuth.ts
│   │   └── api/             authApi.ts
│   ├── ride/
│   │   ├── screens/         CreateRideScreen, JoinRideScreen
│   │   ├── hooks/           useRide.ts, useRideSocket.ts
│   │   ├── api/             rideApi.ts
│   │   └── components/      RideCard, RideMemberList
│   ├── map/
│   │   ├── screens/         MapScreen
│   │   ├── hooks/           useLocation.ts
│   │   └── components/      RouteLine, RiderMarker
│   ├── safety/
│   │   ├── screens/         SOSScreen
│   │   └── hooks/           useSafety.ts
│   ├── chat/
│   │   ├── screens/         ChatScreen
│   │   └── hooks/           useChat.ts
│   └── feed/
│       └── screens/         FeedScreen, HomeScreen
│
└── shared/
    ├── components/          BottomTabBar, common UI
    ├── api/
    │   └── client.ts        ← Axios instance
    ├── context/
    │   └── AppContext.tsx   ← Slimmed to app-level state only
    ├── navigation/
    │   └── AppNavigator.tsx
    ├── types/
    └── utils/
```

---

## Part 4: The `ai/` Folder Convention

Every architectural decision gets logged here in the project repo.

```
ai/
├── ARCHITECTURE_PLAN.md          ← This document (copy here)
├── CONVERSATION_LOG.md           ← Running log of decisions
├── sessions/
│   ├── 2026-04-22_initial_audit.md
│   └── YYYY-MM-DD_<topic>.md
└── decisions/
    ├── ADR-001_domain_structure.md
    ├── ADR-002_event_driven_safety.md
    └── ADR-003_dto_boundaries.md
```

**ADR Template:**
```markdown
# ADR-00X: [Title]
Date: YYYY-MM-DD
Status: Proposed | Accepted | Deprecated
Context: What problem are we solving?
Decision: What did we decide?
Consequences: What becomes easier / harder?
Graph Impact: Which communities does this fix?
```

---

## Part 5: Execution Order (Phased, Zero Breakage)

### Phase 1 — Structural Refactor (No logic changes)
- [ ] Move `GlobalExceptionHandler` → `common/exception/`
- [ ] Create `security/` package, move JWT + filter classes
- [ ] Move `RideCodeGenerator`, `GeographyUtils` → `common/util/`
- [ ] Create `entity/`, `repository/`, `service/`, `dto/` subdirs inside each domain
- [ ] Move all files to correct subdirectories
- [ ] Move `LocationUpdateEvent` → `domain/location/event/`
- [ ] Move DTOs to their owning domain's `dto/` package

### Phase 2 — Decouple Interfaces from Impls
- [ ] Audit all `@Autowired` — replace `*Impl` injections with interface types
- [ ] Add typed exceptions to `common/exception/`
- [ ] Ensure `RideController` touches only `RideService` interface

### Phase 3 — DTO Boundary Enforcement
- [ ] Create `request/` + `response/` DTOs per domain
- [ ] Services return response DTOs, never JPA entities
- [ ] Wire all isolated request DTOs to their controllers

### Phase 4 — Event-Driven Safety
- [ ] `LocationServiceImpl` publishes `LocationUpdateEvent`
- [ ] `SafetyServiceImpl` listens via `@EventListener`
- [ ] Remove direct cross-domain service calls

### Phase 5 — Frontend Feature Slice
- [ ] Create `src/features/` structure
- [ ] Move screens into feature folders
- [ ] Slim `AppContext` — remove WebSocket hook from it

---

## Priority Matrix

| Change | Effort | Risk | Value | Do First? |
|--------|--------|------|-------|-----------|
| Move files into correct subdirs | Low | None | High | YES |
| Fix interface injection | Low | Low | High | YES |
| Create response DTOs | Medium | Low | High | YES |
| Wire LocationUpdateEvent | Low | Medium | High | YES |
| Split RideServiceImpl | High | Medium | Medium | Later |
| Frontend feature-slice | High | Low | Medium | Later |

---

## What This Unlocks (Rever Extension Features)

Once phases 1–4 are done:
1. **Route recording** — `LocationServiceImpl` publishes events without coupling to safety
2. **Group ride fan-out** — `RideController` delegates cleanly through service layer
3. **SOS escalation chain** — `SafetyEngine` subscribes to events, no spaghetti
4. **Dev onboarding** — folder = feature, no archaeology required

Graph communities will collapse: **50 → ~15 meaningful clusters**
Community 0 cohesion: **0.1 → 0.6+**
Community 1 cohesion: **0.13 → 0.6+**
