<div align="center">

[![RiderSync – live group ride coordination](https://raw.githubusercontent.com/Mohit-Jain-God/Mohit-Jain-God/main/assets/ridersync.svg)](#system-architecture)

# RiderSync

### Real-time group navigation, location sharing and ride safety

A React Native and Spring Boot engineering project built around a simple question: **How can a group of riders stay connected when their routes, speeds and network conditions change?**

![React Native](https://img.shields.io/badge/React_Native-0B1220?style=for-the-badge&logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo_SDK_54-161B22?style=for-the-badge&logo=expo)
![Java](https://img.shields.io/badge/Java_21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Mapbox](https://img.shields.io/badge/Mapbox-101827?style=for-the-badge&logo=mapbox)

[Architecture deep dive](docs/ARCHITECTURE.md) · [System diagram](#system-architecture) · [Key features](#key-features) · [Getting started](#getting-started) · [Security](SECURITY_SETUP.md) · [About the developer](https://github.com/Mohit-Jain-God)

</div>

## The problem

On a group ride, riders can lose track of one another, take different routes, or lose connectivity. RiderSync brings navigation and group coordination together, with live positions, a shared route and safety-related alerts.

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
| SOS and road hazards | Location-based group alerts and map annotations |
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

RiderSync is an evolving engineering prototype, not a certified emergency service or production-ready navigation platform. Performance, background delivery and safety behavior require real-device validation. Production OTP delivery and verification remain unimplemented.

This repository began as a clean source snapshot. Keep private credentials out of tracked files, revoke previously exposed keys, review dependency advisories and use secure transport. Do not deploy development authentication publicly.

[Security configuration and release checklist](SECURITY_SETUP.md) · [Engineering case study](https://github.com/Mohit-Jain-God/Mohit-Jain-God/blob/main/projects/ridersync.md)

---

<div align="center">

Built by **Mohit Jain** · MCA @ VESIT

[GitHub profile](https://github.com/Mohit-Jain-God) · [LinkedIn](https://linkedin.com/in/mohit-jain-5b7194281)

</div>
