<div align="center">

[![RiderSync – live group ride coordination](https://raw.githubusercontent.com/Mohit-Jain-God/Mohit-Jain-God/main/assets/ridersync.svg)](#system-architecture)

# RiderSync

### Real-time group navigation, location sharing and ride safety

**A mobile MVP that helps motorcycle groups ride together, stay on the same route and coordinate when someone needs assistance.**

Built with React Native and Spring Boot to explore real-time group coordination under changing network and location conditions.

![Status: MVP](https://img.shields.io/badge/Status-MVP-F59E0B?style=flat-square)

![React Native](https://img.shields.io/badge/React_Native-0B1220?style=for-the-badge&logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo_SDK_54-161B22?style=for-the-badge&logo=expo)
![Java](https://img.shields.io/badge/Java_21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Mapbox](https://img.shields.io/badge/Mapbox-101827?style=for-the-badge&logo=mapbox)

[The problem](#the-problem) · [How it works](#how-ridersync-works) · [Architecture deep dive](docs/ARCHITECTURE.md) · [Key features](#key-features) · [Getting started](#getting-started) · [Security](SECURITY_SETUP.md) · [About the developer](https://github.com/Mohit-Jain-God)

</div>

## The problem

Imagine a group of motorcyclists traveling through a busy city or on a long highway ride. The leader takes responsibility for keeping the group together, but traffic, different riding speeds, missed turns and weak mobile networks can split the riders apart.

A conventional navigation app helps one person reach a destination. A group ride needs something additional: **shared situational awareness**. Who is ahead? Who has fallen behind? Has someone exceeded the agreed group speed? Where is a rider who needs assistance?

| Problem during a group ride | How RiderSync addresses it |
| --- | --- |
| The leader loses sight of riders behind or ahead | A shared map and group dashboard display live rider positions and reported speeds. |
| Riders take different roads or miss a turn | The leader defines a shared route. Each follower obtains personal turn-by-turn navigation using constraints from that route. |
| A rider exceeds the agreed group speed | The backend evaluates incoming speed updates and broadcasts a violation alert to the group, including the leader. |
| A rider needs assistance after an incident | The rider manually taps SOS; the backend sends their reported GPS location and identity to connected group members. |
| A dangerous road condition is spotted | Riders can share a location-based hazard annotation with the group. |
| The phone screen locks or cellular service becomes unavailable | Background location tasks, HTTP fallback and a bounded offline queue are designed to recover telemetry when connectivity returns. |
| Ride coordination requires switching between maps and messages | Ride-scoped chat, map-based annotations, group information and navigation are brought into one experience. |

## How RiderSync works

1. **Create a ride.** The leader sets the destination, route, optional waypoints and agreed group speed threshold.
2. **Join the group.** Riders enter an invite code and become members of the ride.
3. **Start and navigate.** The leader starts the ride; members receive shared ride and route information. Each phone computes personal navigation from its own location.
4. **Monitor the group.** The application sends location, speed and heading updates; the group map visualizes riders, and the leader can use the rider dashboard to monitor the pack.
5. **Respond to problems.** Speed-rule violations, SOS and road hazards are sent over ride-scoped channels. A leader can coordinate with the group based on received information.
6. **Finish the ride.** Ride-summary, history and community-feed components explore the post-ride experience.

```mermaid
flowchart TD
    A["Leader creates ride: route + agreed speed"] --> B["Riders join with invite code"]
    B --> C["Shared map + personal navigation"]
    C --> D["Live position, speed and heading"]
    D --> E["Leader / group monitors riders"]
    D --> F{"Safety event?"}
    F -->|Speed threshold violation| G["Group alert, including leader"]
    F -->|Manual SOS| H["Rider identity + GPS broadcast"]
    C -->|Road hazard reported| I["Shared hazard marker"]
    E --> J["Ride completion / summary"]
```

### Scenario A — A rider exceeds the agreed speed

The leader sets the group's speed limit when creating the ride. Speed telemetry is evaluated asynchronously by the backend. The current MVP applies a 20% tolerance to the configured threshold and suppresses repeated speed alerts from the same rider for 30 seconds using Redis. A detected violation is broadcast to the group's safety topic, making it available to the leader and other connected members.

This is a group coordination alert, not a verified road-speed-limit enforcement system.

### Scenario B — A rider needs help

If a rider is involved in an incident or needs assistance, they can manually tap SOS. RiderSync sends an authenticated SOS event containing the reported coordinates and rider identity to connected subscribers in that ride.

The intended experience is that group members can identify where assistance is needed. This depends on a usable location fix, connectivity, membership and successful delivery. The MVP does not automatically detect crashes, contact emergency services or guarantee alert delivery.

### Scenario C — Riders lose connectivity

RiderSync uses a STOMP client with reconnect and resubscription logic. Background location tasks can send authenticated HTTP updates; failed background GPS samples are queued locally and uploaded in a batch after a successful connection. Real-world OS behavior, replay ordering and reliability still need field validation.

> **Project status:** RiderSync is a functional development MVP and engineering prototype, not a commercially launched or safety-certified product. Actual performance, multi-device behavior and user adoption have not been independently established.

## Why the engineering is interesting

| Design | Implementation |
| --- | --- |
| **Fan-out-first telemetry** | Authenticated GPS events are broadcast to the ride before async location-history persistence. |
| **Independent rider navigation** | Each phone requests a personal route from its GPS position using sampled waypoints from the leader's shared route; maneuvers and voice guidance run locally. |
| **Hot state / historical state** | Redis caches latest positions; ride-scoped Redis counters select every fifth event for database history by default. |
| **Resilient delivery paths** | STOMP subscription replay, bounded send queue, background HTTP telemetry and per-ride offline batch upload. |
| **Event-driven safety** | Async location events trigger speed checks with Redis anti-spam locking; group SOS and hazards use ride-scoped messages. |

**[Read the full architecture, sequence diagrams, trade-offs and code references →](docs/ARCHITECTURE.md)**

## Key features

| Capability | How it works |
| --- | --- |
| Live rider positions | STOMP WebSocket location broadcasts and map marker interpolation |
| Shared route coordination | Mapbox navigation, route geometry and waypoint-aware routing |
| Background tracking | Expo location tasks and authenticated HTTP fallback |
| Temporary network loss | Local telemetry queue with retry on reconnection |
| Speed monitoring | Ride-configured threshold, event-driven speed evaluation and Redis alert suppression |
| SOS and road hazards | Manual SOS location broadcast and group-visible hazard annotations |
| Group coordination | Rider matrix, leader/follower controls, group chat and shared route updates |
| GPS quality filtering | Accuracy checks and geospatial calculations using Turf.js |
| Backend telemetry | Redis live state, sampled history and asynchronous location/safety processing |
| Ride lifecycle and feed | Invite-code joining, leader-controlled ride state, archive and community-feed components |

## System architecture

```mermaid
flowchart LR
  A["Rider A: React Native"] <-->|REST / STOMP| C["Spring Boot API"]
  B["Rider B: React Native"] <-->|REST / STOMP| C
  C --> D[("Redis")]
  C --> E[("PostgreSQL / MySQL")]
  A --> F["Mapbox + Turf.js"]
  B --> F
  C --> G["Location and safety events"]
  G --> C
```

### Engineering decisions

- **Real-time vs. persistence:** WebSocket messages distribute location events while Redis supports fast transient telemetry; the relational database handles persistent application state.
- **Mobile constraints:** Background location tasks, HTTP fallback, local queueing and GPS filtering address intermittent connectivity and noisy samples.
- **Map rendering:** Interpolating received coordinates gives smoother visual movement without requiring every animation frame to be a server update.
- **Security:** JWT-based backend authentication, environment-based configuration and restricted map credentials. The development OTP mechanism is not production authentication.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Mobile | React Native, Expo, TypeScript, React Navigation |
| Maps & geospatial | Mapbox native SDK, Turf.js, Expo Location |
| Backend | Java 21, Spring Boot, Spring Security, Spring Data JPA |
| Real-time | STOMP, WebSockets, SockJS, REST |
| Data | Redis, PostgreSQL or MySQL, Flyway |
| Build | npm, Maven, Android native development build |

## Project layout

```text
Rider-Sync/
├── src/             # Mobile features, networking, navigation and utilities
├── backend/         # Spring Boot API, WebSockets and persistence
├── assets/          # Application assets
├── app.config.js    # Expo build configuration
├── .env.example     # Safe environment template
├── SETUP.md         # Local development guide
└── SECURITY_SETUP.md
```

## Getting started

This repository is a development snapshot. Install Node.js compatible with Expo SDK 54, Java 21, Maven, Android Studio, Redis and PostgreSQL or MySQL. You will also need your own properly restricted Mapbox credentials.

1. Clone this repository.
2. Copy `.env.example` to a local `.env` and configure the environment according to [SECURITY_SETUP.md](SECURITY_SETUP.md).
3. Start Redis and the chosen database. Configure the backend environment before launching it.

```bash
cd backend
mvn spring-boot:run
```

In another terminal at the project root:

```bash
npm ci
npx expo run:android
```

Native Mapbox libraries require a development build, rather than standard Expo Go. Refer to [SETUP.md](SETUP.md) for the local configuration steps.

## Security and project status

RiderSync is an evolving MVP, not a commercially launched product, certified emergency service or production-ready navigation platform. Performance, background delivery and safety behavior require real-device validation. Production OTP delivery and verification remain unimplemented.

This repository began as a clean source snapshot. Keep private credentials out of tracked files, revoke previously exposed keys, review dependency advisories and use secure transport. Do not deploy development authentication publicly.

[Security configuration and release checklist](SECURITY_SETUP.md) · [Engineering case study](https://github.com/Mohit-Jain-God/Mohit-Jain-God/blob/main/projects/ridersync.md)

---

<div align="center">

Built by **Mohit Jain** · MCA @ VESIT

[GitHub profile](https://github.com/Mohit-Jain-God) · [LinkedIn](https://linkedin.com/in/mohit-jain-5b7194281)

</div>
