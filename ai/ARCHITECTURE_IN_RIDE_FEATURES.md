# RideSync — In-Ride Dynamic Features
> Architecture Reference | 5 Features | Frontend + Backend

## Architecture Fit — Where Each Feature Lives
| Feature | Type | Where It Lives |
|---|---|---|
| 🛑 **Pit Stop Waypoint** | Persistent state change | RideService + DB + STOMP broadcast |
| ⚠️ **Hazard Ping** | Transient event | SafetyEngine @EventListener + Redis TTL 30min |
| 📍 **Rally Point** | Geofence + state | New RallyService + LocationUpdateEvent listener |
| ⏱️ **ETA Matrix** | On-demand computation | Mapbox Matrix API call from FeedService/RideService |
| 🛣️ **Route Optimizer** | On-demand computation | Mapbox Optimization API + RideService update |

*Note: All 5 features use the existing STOMP infrastructure. No new broker, no new connection. Each feature gets its own `/topic/` channel and `@MessageMapping` endpoint.*

---

## 🛑 FEATURE 1 — PIT STOP WAYPOINTS
Leader adds hotel / fuel / food stops mid-ride | Route recalculates for everyone instantly

1. Leader taps 'Add Stop' on MapScreen HUD, picks a location.
2. Frontend calls Mapbox Directions API, gets new routeGeoJson.
3. Frontend sends `/app/ride/{rideId}/update-route` via STOMP.
4. `RideController` calls `RideService.updateRouteWithWaypoint()`, saves to DB.
5. Broadcasts `/topic/ride/{rideId}/route-update` with updated `RideRouteUpdate` DTO.
6. Every rider's `useRideSocket` receives it and redraws route.

---

## ⚠️ FEATURE 2 — HAZARD PINGS
Leader spots danger | One tap | Icon appears on everyone's map in <200ms

1. Leader taps Hazard button on HUD (POTHOLE, GRAVEL, SPEED TRAP).
2. Frontend sends `/app/ride/{rideId}/hazard` via STOMP.
3. `HazardController` receives and fires Spring `HazardReportedEvent` (no DB write).
4. `HazardEngine` caches in Redis (30m TTL) and broadcasts `/topic/ride/{rideId}/hazards`.
5. Every rider's map updates with hazard icon and Toast notification.

---

## 📍 FEATURE 3 — RALLY POINTS
Leader sets a regroup zone | Turf.js detects arrivals | Leader sees who is in

1. Leader long-presses map to set Rally Point.
2. Frontend broadcasts `/app/ride/{rideId}/rally-point`.
3. Rider apps draw a 200m pulsing geofence circle.
4. Turf.js checks on every GPS update if rider is inside the zone.
5. If inside, rider sends `/app/ride/{rideId}/rally-arrived`.
6. Leader sees a checklist update.

---

## ⏱️ FEATURE 4 — ETA MATRIX DASHBOARD
One Mapbox API call | Every rider's arrival time | Live leader dashboard

1. Leader taps 'ETA Board' or computed automatically at intervals.
2. Backend loads all rider positions from Redis.
3. Backend calls Mapbox Matrix API with all coordinates to the destination.
4. Returns exact travel time for every rider.
5. Broadcasts `/topic/ride/{rideId}/eta-dashboard` to all riders.

---

## 🛣️ FEATURE 5 — MID-RIDE ROUTE OPTIMIZER
Multiple checkpoints | Mapbox reorders them | Best route broadcast to pack

1. Leader taps 'Optimize Route' (available when 2+ waypoints exist).
2. Backend receives `/app/ride/{rideId}/optimize-route`.
3. Backend calls Mapbox Optimization API.
4. Optimization API returns reordered stops.
5. Backend calls `RideService.updateRoute()` internally.
6. Broadcasts via the existing `/topic/ride/{rideId}/route-update` channel.

---

## COMPLETE STOMP ARCHITECTURE (After 5 Features)

| Direction + Endpoint | Feature | Payload |
|---|---|---|
| CLIENT → `/app/ride/{id}/position` | Existing | `RiderPositionMessage` |
| CLIENT → `/app/ride/{id}/chat` | Existing | `ChatMessageDto` |
| CLIENT → `/app/ride/{id}/update-route` | Feature 1 | `UpdateRouteRequest` |
| CLIENT → `/app/ride/{id}/hazard` | Feature 2 | `HazardPingRequest` |
| CLIENT → `/app/ride/{id}/rally-point` | Feature 3 | `RallyPointDto` |
| CLIENT → `/app/ride/{id}/rally-arrived` | Feature 3 | (empty) |
| CLIENT → `/app/ride/{id}/compute-eta` | Feature 4 | `EtaRequest` |
| CLIENT → `/app/ride/{id}/optimize-route` | Feature 5 | `OptimizeRouteRequest` |
| SERVER → `/topic/ride/{id}/locations` | Existing | `RiderPositionMessage` |
| SERVER → `/topic/ride/{id}/chat` | Existing | `ChatMessageDto` |
| SERVER → `/topic/ride/{id}/safety` | Existing | `SafetyEventMessage` |
| SERVER → `/topic/ride/{id}/route-update` | Feature 1+5 | `RideRouteUpdate` |
| SERVER → `/topic/ride/{id}/hazards` | Feature 2 | `HazardAlert` |
| SERVER → `/topic/ride/{id}/rally-point` | Feature 3 | `RallyPointDto` |
| SERVER → `/topic/ride/{id}/rally-arrivals` | Feature 3 | `RallyArrivalDto` |
| SERVER → `/topic/ride/{id}/eta-dashboard` | Feature 4 | `EtaDashboard` |

---

## BUILD ORDER

1. **1st: Pit Stop Waypoints (F1)** - Establishes route-update channel.
2. **2nd: Hazard Pings (F2)** - Establishes HazardEngine pattern.
3. **3rd: Rally Points (F3)** - Builds on Redis pattern, adds Turf.js geofencing.
4. **4th: ETA Matrix (F4)** - Matrix API integration.
5. **5th: Route Optimizer (F5)** - Reuses F1 and F4 architecture.
