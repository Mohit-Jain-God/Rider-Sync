# RideSync Negative Risk Audit

Date: 2026-04-26

This document is intentionally blunt. It focuses on what can break, what is too fragile for production, and where the design still behaves like a strong MVP rather than a hardened riding platform.

## Short verdict

RideSync can work for a small live ride in good conditions. It is not yet production-hardened for long-running community rides, background navigation, flaky mobile networks, or backend scale.

The biggest risks are:

- websocket lifecycle bugs that can leave the UI connected but unsubscribed,
- foreground-only GPS tracking,
- an in-memory single-instance broker,
- weak rider presence modeling,
- navigation heuristics that are useful but not Google Maps grade,
- and long-run memory or state buildup in backend counters and client caches.

If we shipped this as-is and asked people to trust it on a long ride, the app would probably work for a while and then fail in one of those edge cases.

## What the app needs to do in the real world

The real-world expectation is simple:

- one rider creates a ride,
- several riders join,
- everyone sees everyone else move on the map,
- turn-by-turn navigation stays readable,
- chat and SOS remain available,
- and the app survives poor signal, app switching, and long sessions.

That is a high bar. The current codebase is close, but not there yet.

## P0 problems

### 1. WebSocket lifecycle can silently break

There are two websocket implementations in the codebase:

- `src/api/websocket/useRideSocket.ts`
- `src/features/ride/hooks/useRideSocket.ts`

They do not behave the same way, and that alone is a maintenance risk.

The active Map screen uses the singleton SockJS client path. That client has an important flaw:

- `connect()` returns early when the client is already active,
- but the subscription setup happens inside the `onConnect` callback,
- so a remounted screen can end up connected but unsubscribed.

That is a dangerous failure mode because it looks healthy from the outside while live rider updates and chat stop arriving.

In a riding app, that is a session-killer.

### 2. GPS tracking is foreground-only

`useLocation` uses `expo-location` foreground tracking only.

That means:

- if the screen is backgrounded,
- if the app is minimized,
- if the OS suspends the process,
- or if permissions change,

the live position stream can stop or become stale.

For a real riding app, that is not a minor edge case. It is one of the main use cases. If riders expect the app to keep tracking while the display sleeps, this implementation will disappoint them.

### 3. Backend broker is single-instance only

`WebSocketConfig` uses Spring's simple in-memory broker.

That is fine for a single backend instance. It is not production-safe if:

- you run multiple backend instances,
- you want failover,
- you restart the service,
- or you expect sessions to survive infrastructure changes.

This means the current realtime architecture is not horizontally scalable yet. It is a good MVP path, not a durable multi-node messaging path.

## Major product risks

### 4. Presence is not the same as membership

The code knows who belongs to the ride in the database.
The frontend knows who is visible from live location messages.

Those are different concepts, and the app currently treats them too loosely.

What is missing is a proper presence model:

- last seen time,
- online/offline state,
- stale timeout rules,
- join vs actively tracking vs disconnected,
- recovery after reconnect.

Without that, the UI can show someone as "there" when they are not actually sending updates anymore, or hide someone too early when their connection briefly stutters.

### 5. No strong answer for long rides

The code is fine for a short demo ride, but a long community ride can expose weak points:

- stale riders accumulate,
- the socket reconnects but subscriptions do not reattach,
- GPS pauses,
- battery optimization kicks in,
- or the map remains open for hours and state starts drifting.

The current design does not yet show a hardened long-session strategy.

## Backend negative audit

### 6. Location processing can leak state over time

`LocationServiceImpl` keeps `persistCounters` in a `ConcurrentHashMap<String, AtomicInteger>`.

That is acceptable for a small test session, but it is not clean long-run design:

- it is keyed only by user id,
- it is never evicted,
- it can grow with ride churn,
- and it can blur counting across rides for the same rider.

This is the kind of thing that does not crash immediately but slowly increases risk in a production environment.

### 7. Ride membership and live presence are stored in different places

The backend stores ride membership in the database and active rider timestamps in Redis.

That split is normal, but it creates operational complexity:

- a rider can be a valid ride member but not currently visible,
- a rider can be visible but no longer actually active,
- Redis can say one thing while the DB says another,
- and the UI has to reconcile those differences without a formal state model.

This can cause confusing states during reconnects, weak signal, or app restarts.

### 8. Async pipelines can hide failures

Location processing is broadcast first and persisted asynchronously.
That keeps the UI fast, but it also means:

- a rider can appear on the map even if persistence fails later,
- location errors may only show up in logs,
- the app can look healthy while backend state is already inconsistent.

That is a tradeoff, but it should be acknowledged. The failure surface is not zero.

### 9. Broker transport limits are fixed and modest

The websocket transport uses hard-coded message and buffer limits.

That is okay for now, but in a real ride community you may eventually send:

- route updates,
- chat bursts,
- SOS payloads,
- rider lists,
- and location updates in parallel.

If those messages grow or are serialized poorly, the transport limits become part of the problem.

## Frontend negative audit

### 10. Map screen has too much responsibility

The map screen is doing a lot at once:

- navigation state,
- rider interpolation,
- self marker rendering,
- socket orchestration,
- chat,
- SOS,
- alerts,
- controls,
- top banners,
- and bottom dock behavior.

That makes it powerful, but also fragile. Large screens with many overlays become hard to reason about, hard to test, and easy to break when one feature changes.

This is a design smell. It is working, but it is not elegant or resilient yet.

### 11. Live UI depends on several moving parts staying in sync

The current map experience depends on:

- location permission,
- GPS accuracy,
- websocket connectivity,
- route data availability,
- rider interpolation,
- camera mode,
- and navigation step progression.

If any one of those drifts, the user experience can become confusing fast.

Examples:

- the rider marker moves but the route banner does not,
- the route banner updates but the map camera stays old,
- the chat button works while live riders freeze,
- or the map shows a self marker but no one else because the socket unsubscribed.

### 12. Foreground-only UX is not clearly communicated

The UI behaves like a ride navigator, but the implementation is still closer to a foreground session tool.

That mismatch matters.

If the user thinks the app will keep tracking in the background, but it does not, that is a product failure even if the code is technically correct.

## Mapbox negative audit

### 13. Navigation is useful but not truly Google Maps level

The turn-by-turn system is built on Mapbox Directions and local heuristics.

That is the right starting point, but it is not the same as a fully mature navigation engine.

Weak points:

- step advancement is threshold-based,
- off-route detection is distance-based,
- route geometry quality affects guidance quality,
- and the app does not appear to have lane-level or road-context intelligence.

That means the directions can be helpful, but not always authoritative in complex road situations.

### 14. One bad marker can ruin the whole map

The app has already had issues with rider imagery covering too much of the map.

That is a symptom of a broader Mapbox design risk:

- custom markers can easily become too large,
- icons can hide the route line,
- overlays can pile up,
- and a visually "cool" marker can make the map unusable.

On a map screen, clarity matters more than decoration.

### 15. Camera and overlay stacking are easy to get wrong

The app uses top banners, right-side controls, bottom dock controls, chat overlays, and map content all at once.

That kind of UI is easy to make busy:

- buttons can overlap each other,
- banners can hide the route,
- controls can interfere with touch handling,
- and the screen can look more complex than it needs to be.

This is not a failure of Mapbox itself. It is a layout and interaction management risk.

## Realtime location pipeline

Here is the actual live location path:

1. `expo-location` collects GPS samples in `useLocation`.
2. `useLocation` filters by accuracy and converts speed to km/h.
3. `publishPosition()` sends a STOMP message to `/app/ride/{rideId}/position`.
4. `LocationController` receives it and overwrites the rider identity from auth.
5. The controller immediately broadcasts to `/topic/ride/{rideId}/locations`.
6. `LocationServiceImpl` enriches and stores the position asynchronously.
7. `useRideSocket` receives the broadcast.
8. `useRiderInterpolation` smooths the movement for rendering.
9. `RidersLayer` draws the group markers on the map.

That is a good realtime pipeline in principle.

The catch is that every step in that chain must keep working. If the app is backgrounded, if the socket unsubscribes, if GPS pauses, or if the backend broker resets, the chain breaks and the map becomes stale.

## Will all riders stay connected?

Not reliably enough yet for production.

Under ideal conditions, yes:

- riders join the same ride,
- their sockets stay alive,
- GPS keeps updating,
- and the backend keeps broadcasting.

But the current system does not yet have a strong enough recovery model for the things that happen on real phones:

- app switching,
- low battery,
- weak signal,
- reconnects,
- screen remounts,
- backend restarts,
- and mobile OS background suspension.

So the honest answer is:

- for a small live demo, yes,
- for a real community ride, not robust enough yet.

## Long-run break risks

These are the most likely things to hurt the app over time:

- stale websocket subscriptions,
- memory growth in per-user backend counters,
- riders disappearing after temporary network loss,
- inaccurate turn guidance in dense roads,
- GPS noise causing jumpy motion,
- UI clutter from too many overlays,
- and backend broker limitations under higher load.

None of these are fatal individually. Together, they mean the app still needs hardening before it can be trusted as a serious riding platform.

## Production readiness verdict

If production means:

- a few friends riding together in the foreground,
- a stable backend,
- and normal mobile conditions,

then the app can probably work.

If production means:

- a community platform with long rides,
- dozens of riders,
- background tracking,
- high uptime,
- and graceful failure recovery,

then no, it is not ready yet.

## What should be fixed first

### P0

1. Remove the duplicate websocket path and keep one source of truth.
2. Fix the singleton reconnect and resubscribe behavior.
3. Decide whether background location is supported, then implement it properly.
4. Add live connection health and stale rider status to the UI.

### P1

1. Add presence tracking with last seen timestamps.
2. Evict or scope backend counters per ride.
3. Add cleanup when rides end or riders leave.
4. Add reconnection and remount tests.
5. Simplify the map screen responsibility split.

### P2

1. Replace the simple broker if multi-instance scaling matters.
2. Improve route step confidence and reroute handling.
3. Add battery, signal, and background behavior testing.
4. Tighten schema/version discipline across migrations and entities.

## Final opinion

This codebase has the right ambition and many of the right building blocks.

What it still lacks is the boring engineering that makes a realtime app dependable:

- lifecycle management,
- reconnection safety,
- background continuity,
- scale-aware messaging,
- and clear presence semantics.

That is why I would not call it production-hardened yet. It is a strong MVP with a real chance to become a serious riding platform, but only after the P0 issues are closed.
