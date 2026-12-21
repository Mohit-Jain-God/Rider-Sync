# RideSync Real-Time Architecture Audit

Date: 2026-04-26

Scope: frontend ride/map flow, websocket lifecycle, live location visibility, turn-by-turn navigation, backend realtime pipeline, and long-run stability.

## Executive Summary

RideSync is already much closer to a real group-riding product than a demo. The current architecture can support multiple riders sharing live positions on a map, turn-by-turn guidance, chat, and SOS alerts. The strongest parts are:

- Mapbox is used for route rendering and live map presentation.
- Rider markers are rendered as Mapbox layers, which is the right choice for performance.
- Location updates are broadcast immediately, then persisted asynchronously.
- Safety alerts are decoupled from the hot path.

The important caveat is that the system is not yet hardened for long rides, backgrounding, or higher rider counts. The biggest risks are not "does the map draw?" but "does the live session survive real life?"

Short verdict:

- Multiple riders visible on the map: yes, in foreground and with active GPS updates.
- Turn-by-turn navigation: yes, but it is heuristic, not Google Maps grade.
- Long-lived websocket sessions: mostly yes in ideal conditions, but fragile around remounts, reconnects, and app backgrounding.
- Production stability for real rides: not yet. It needs cleanup and a few structural fixes first.

## What the system is trying to do

The project is a ride coordination app where:

- One rider can create a ride and define route intent.
- Other riders can join the ride using an invite code.
- Everyone can see each other on the map.
- The leader can navigate the group using turn-by-turn guidance.
- Riders can chat and trigger SOS alerts in real time.

That is a reasonable architecture for a community riding app. The current codebase already implements most of the pieces. The real question is whether those pieces stay reliable after a long session, a network hiccup, or a screen transition.

## Current frontend flow

The live map screen is the center of the experience. The main data flow is:

1. `useLocation` watches GPS and emits rider position payloads.
2. `useRideSocket` publishes those positions through STOMP.
3. The backend broadcasts the positions back to `/topic/ride/{rideId}/locations`.
4. `useRiderInterpolation` smooths the positions into Mapbox-friendly features.
5. `RidersLayer` draws the other riders as Mapbox layers.
6. `SelfEmojiMarker` draws the current rider as a compact marker.
7. `useNavigation` consumes route geometry and step instructions.
8. `NavigationDirectionBanner` shows the current maneuver at the top.
9. `NavigationHUD` handles speed, distance, time, chat, and SOS actions.

This is a good shape. The map is not being rebuilt as a giant React list of markers. The heavy visual work is being delegated to Mapbox layers, which is exactly what you want for smooth motion.

## Current backend flow

The backend realtime path is also sensible:

- `LocationController` receives a STOMP message for rider position.
- It overwrites the user identity from the authenticated principal.
- It broadcasts the location immediately to the topic.
- It then processes the location asynchronously.
- `LocationServiceImpl` enriches the location, stores it in Redis, persists some points to the database, and emits a domain event.
- `SafetyEngine` listens to that event and broadcasts safety alerts.
- `ChatController` follows a similar pattern for group chat.

That hot-path-first design is the right idea. It keeps the map responsive even when persistence is slower.

## What already looks good

### 1. Rider visibility on the map

The frontend now renders rider positions as compact badges, not as giant bike images. That matters a lot. Visually noisy markers are one of the fastest ways to make a map unusable.

The current path is:

- `useRiderInterpolation` keeps rider positions updated at frame rate.
- `RidersLayer` uses Mapbox layers for the group markers.
- `SelfEmojiMarker` shows the current rider as a small emoji marker.

This should scale much better than placing large custom image markers on every rider.

### 2. Realtime broadcast before persistence

The backend broadcasts location and chat before doing database work. That is good for perceived speed and keeps the UI responsive even when persistence is under load.

### 3. Safety is separated from normal navigation

Safety checks are not baked into the map render loop. They live in their own async pipeline. That keeps the map usable even while the safety engine works.

### 4. Mapbox direction banner is on the right track

The turn-by-turn banner is now a dedicated top element. That is the right UX choice. Directions belong near the top, similar to Google Maps, while the bottom dock should stay focused on ride telemetry and action buttons.

## The main risks

### P0: Socket lifecycle bug on remount

`src/api/websocket/StompClient.ts` has a subtle but important issue:

- `connect()` returns early if `this.client?.active` is already true.
- When that happens, the `onConnect` callback is not called again.
- The subscription setup happens inside that callback.

That means a screen can remount, the socket can still be active, and yet the topics may no longer be subscribed. In practice, that can look like:

- rider icons stop updating,
- chat goes quiet,
- safety alerts do not arrive,
- the socket appears "connected" but the screen is blind.

This is one of the first things I would fix. It is a real session-killer.

### P0: Background tracking is not handled

`useLocation` currently requests foreground permission and uses `watchPositionAsync` in the foreground. That is fine for a screen-on demo, but it is not enough for a real ride app if the screen goes off, the user switches apps, or the OS suspends the process.

This means:

- live markers may freeze,
- other riders may disappear after stale cleanup,
- navigation may stop advancing,
- the websocket may still be alive while location stops, which is confusing.

For real rides, we need an explicit decision:

- either support background location properly,
- or clearly constrain the app to foreground navigation only.

Right now it behaves like the second option without really saying so.

### P0: Simple broker is single-instance only

`WebSocketConfig` uses Spring's simple in-memory broker.

That is fine for one backend instance. It is not enough for a horizontally scaled production setup or a backend restart scenario if you expect sessions to survive cleanly.

If the app ever needs:

- multiple backend instances,
- blue/green deploys,
- failover,
- or sustained high traffic,

then the broker layer needs a more durable strategy, such as a relay-backed setup or a Redis-backed messaging path.

### P1: Duplicate websocket APIs

There are two different ride socket hooks in the codebase:

- `src/api/websocket/useRideSocket.ts`
- `src/features/ride/hooks/useRideSocket.ts`

They do not behave the same way.

One uses a SockJS factory and a shared singleton client. The other uses `brokerURL` directly and returns a ref-backed client. That duplication is risky because future changes may land in one path and not the other.

For a realtime app, websocket logic should have one source of truth.

### P1: Rider presence and ride membership are not the same thing

The backend knows who is a ride member from the database. The frontend knows who is visible from live location messages. Those are different truths.

That split is workable, but it needs an explicit presence model if we want the UI to answer questions like:

- who is currently online,
- who has gone quiet,
- who is still on the ride but not publishing position,
- who is in SOS state,
- who left and rejoined.

Without that, the app can show stale or ambiguous state in longer sessions.

### P1: Downsample counters can leak over time

`LocationServiceImpl` keeps a `persistCounters` map keyed by user id.

That works for downsampling database writes, but it is never cleaned up. Over long runtimes and many rides, that can become a memory leak and can also blur counts across rides for the same user.

It should be keyed more carefully, probably by ride id plus user id, and it should be evicted.

### P1: Route and GPS heuristics are not robust enough for dense city riding

`useNavigation` is a good MVP, but the current step advancement and off-route detection are still heuristic.

Risks:

- a noisy GPS fix can advance steps too early,
- a rerouted road can look like an off-route event too long,
- a rider on a flyover, tunnel, or parallel road can be misclassified,
- a left turn can be announced too late if the geometry is not clean.

This is normal for a first-pass navigation engine. It is not Google Maps-level routing confidence yet.

### P2: Schema drift risk

The backend has a vendor-specific schema path and uses JSON/UUID columns. That is workable, but it raises the maintenance bar. The entity annotations, migrations, and actual database schema need to stay aligned very tightly.

The codebase has already seen schema mismatch symptoms in the past. That is exactly the sort of thing that quietly breaks long-running deployments later.

## Will multiple riders actually work?

Yes, with conditions.

The current design should work for a modest group of riders if:

- everyone stays in the foreground,
- location permissions remain active,
- the network is stable,
- the backend is running as a single healthy instance,
- and the ride is not too large.

The things that make it fail are not the core idea. They are operational realities:

- app remounts,
- GPS stalls,
- background suspension,
- stale subscriptions,
- and broker limitations.

So the honest answer is:

- For small community rides: yes, probably.
- For a production-grade riding community with long sessions: not yet without fixes.

## Will each rider icon stay visible in real time?

Mostly yes, but only while the rider keeps publishing position updates.

The frontend is currently well-positioned for this:

- `useLocation` streams updates,
- the backend broadcasts them immediately,
- `useRiderInterpolation` smooths the motion,
- and `RidersLayer` draws the result efficiently.

What can still break visibility:

- GPS permission revocation,
- OS background suspension,
- websocket disconnects,
- stale cleanup removing a rider while the app is paused,
- a subscription bug after screen remount,
- or backend broker interruption.

So the icon pipeline is good, but not yet resilient enough for "always visible" guarantees.

## Turn-by-turn navigation assessment

The navigation layer is directionally correct, but not yet premium-grade.

What is good:

- navigation lives in a dedicated top banner,
- maneuvers are mapped to meaningful icons,
- the route is separate from the bottom ride controls,
- off-route detection exists,
- voice guidance is present.

What is still limited:

- the maneuver logic is step-based and geometry-based rather than truly road-aware,
- step advancement is a simple threshold,
- the system does not yet appear to have lane-level confidence,
- reroutes are not deeply handled,
- and the app depends on the quality of Mapbox Directions output.

This means turn-by-turn will be useful, but it should not be treated as authoritative in hard navigation conditions without more work.

## Will the websocket run for a long time?

It can, but only if the lifecycle is handled carefully.

The STOMP client already has:

- reconnect delay,
- heartbeats,
- SockJS fallback,
- and a singleton client.

That is a decent base.

The problems are:

- remounts can lose subscriptions,
- the frontend has more than one websocket implementation,
- the app does not yet have a formal connection health UI,
- the mobile OS can pause the app,
- and the backend broker is still in-memory.

So the answer is:

- Yes, it can survive a long ride in the happy path.
- No, it is not yet robust enough to trust blindly in messy real-world conditions.

## Recommended fix order

### P0 fixes

1. Consolidate websocket handling into one client and one hook.
2. Fix the singleton connect/subscription lifecycle so remounts re-subscribe correctly.
3. Decide whether this app is foreground-only or background-capable, then implement that choice explicitly.
4. Add a visible connection state to the map screen so riders know when live tracking has degraded.

### P1 fixes

1. Add a presence model with last-seen timestamps and stale rider handling on the backend.
2. Evict or key `persistCounters` by ride id plus user id.
3. Add cleanup for Redis keys and membership state when rides end.
4. Add soak tests for long rides and reconnect scenarios.
5. Separate navigation state from ride telemetry more cleanly in the frontend.

### P2 fixes

1. Replace the simple broker with a scalable relay strategy if multi-instance deployment is planned.
2. Improve maneuver classification and reroute handling.
3. Add offline or degraded-mode behavior for GPS loss.
4. Add stronger validation around ride route payloads and waypoints.

## Tests I would add next

- 2 hour ride soak test with 3 to 5 riders.
- Websocket disconnect/reconnect test while the map screen is remounted.
- Background/foreground test on both Android and iOS.
- GPS noise test in tunnels, city blocks, and weak-signal areas.
- Rider join/leave race test.
- Route update test while navigation is already active.
- Backend restart test while riders are connected.

## Bottom line

The product direction is strong. The architecture is close. The map and realtime features are not smoke-and-mirrors anymore.

But if we want this to behave like a real riding community app, we need to harden the session lifecycle, background tracking, presence handling, and websocket routing before we trust it on long rides.

My honest engineering read is:

- good MVP for live group riding today,
- promising for a real community app,
- not yet safe to call production-hardened for long, messy, real-world rides.

If we fix the P0 items first, the rest of the system becomes much easier to trust.
