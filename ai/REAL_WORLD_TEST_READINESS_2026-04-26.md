# RideSync Real-World Test Readiness Report

Date: 2026-04-26

This report answers four practical questions:

1. Can we test RideSync with 3 real phones?
2. Can we test it on a laptop?
3. What is still missing at the fundamental level?
4. How long will it take to get to a safe real-people test?

## Plain answer first

Yes, we can test RideSync with 3 phones in a controlled ride right now.

But that test should be treated as a pilot, not as proof that the app is production-ready.

The app is already good enough to validate the core loop:

- create a ride,
- join with invite code,
- stream location,
- show riders on the map,
- show turn-by-turn guidance,
- send chat,
- send SOS.

What is not yet fully hardened is the part that makes a ride app trustworthy in the real world:

- background tracking,
- websocket recovery,
- rider presence correctness,
- long-session stability,
- and graceful behavior when the phone or network misbehaves.

## What already works well enough to test

From the current codebase, these are the parts that are already suitable for a live pilot:

- ride creation and joining,
- authenticated backend APIs,
- STOMP-based realtime location broadcast,
- live rider rendering on the map,
- route generation and step-based navigation,
- chat and SOS flows,
- right-side map controls,
- and a top turn-by-turn banner.

So the core experience exists. The remaining question is whether the system stays honest and stable once humans and phones start behaving unpredictably.

## What three-phone testing should prove

A proper 3-phone ride test should answer these questions:

- Can one leader create a ride and two riders join successfully?
- Do all three devices see the same ride state?
- Does each rider show up on the map in near real time?
- Do locations keep updating after movement starts?
- Do chat and SOS reach everyone?
- Does the route banner stay readable while moving?
- Does the app survive a short network drop?
- Does the app survive one device being backgrounded briefly?
- Does the app recover after returning to the screen?

If those pass, the app is good enough for a controlled private ride.

## How to test with 3 real phones

Use this setup:

- 1 laptop running the backend, Redis, database, and Metro/Expo.
- 3 Android phones on the same Wi-Fi or stable mobile data.
- 3 separate accounts or 3 separate authenticated sessions.
- One phone acts as the ride leader.
- The other two act as joining riders.

### Step 1: Preflight

Before moving anywhere:

- confirm backend health endpoint is reachable,
- confirm the login flow works on all 3 phones,
- confirm the invite code can be generated,
- confirm each phone can open the map screen,
- confirm Mapbox tiles render,
- confirm GPS permission is granted,
- confirm websocket logs show a successful connection.

### Step 2: Create and join

On the leader phone:

- create a ride,
- note the invite code,
- confirm the ride route or map state appears.

On rider phones:

- join with the invite code,
- confirm they land on the map screen,
- confirm the leader and the other rider become visible.

Pass criteria:

- all 3 devices are in the same ride,
- all 3 see the same ride state,
- each rider is visible on the map within a short delay after location updates begin.

### Step 3: Movement test

Walk or ride slowly first.

Then move the three devices together for 5 to 10 minutes.

Check:

- do the markers move smoothly,
- does the leader marker stay visible,
- do the other riders update at a believable rate,
- does the route banner change when turning,
- does the speed readout behave sensibly,
- does the map camera stay stable.

Pass criteria:

- movement remains smooth,
- markers do not jump wildly,
- route guidance remains readable,
- and no device silently stops updating.

### Step 4: Real-world stress test

Now try the failure cases that usually break ride apps:

- turn off mobile data on one rider for 30 to 60 seconds,
- background one phone briefly,
- switch apps on one phone and come back,
- send chat while moving,
- trigger SOS from one rider,
- put one phone in low-power mode,
- pause movement and resume.

Pass criteria:

- the app reconnects or at least makes the failure visible,
- the rider is not permanently lost after a short disconnect,
- the other riders still work,
- and the UI does not lie about being healthy when it is not.

## Can we test this on a laptop?

Yes, but only partially.

### What laptop testing can prove

On a laptop, you can validate:

- backend startup,
- API health,
- login flow,
- ride creation and join,
- websocket broadcasts,
- route loading,
- navigation banner behavior,
- and most UI state transitions.

### Best laptop setup

Use an Android emulator or multiple emulators.

Recommended flow:

- run the backend on the laptop,
- run Metro/Expo on the laptop,
- open one or more Android emulators,
- sign in with different sessions,
- spoof GPS coordinates through the emulator controls,
- create a ride on one instance,
- join from the others,
- watch the live location updates.

### What laptop testing cannot prove well

Laptop testing will not fully prove:

- battery drain,
- GPS accuracy in motion,
- device thermal throttling,
- signal drop behavior on real cellular networks,
- phone background suspension,
- or the feel of the app while actually riding.

So laptop testing is good for logic and message flow, but not enough for final confidence.

## What is still missing at the fundamental level

This is the part that matters most.

### 1. Reliable websocket resubscription

The socket client can stay active while the screen remounts, but the subscriptions can still be lost.

That means the app can look connected while no longer receiving ride updates.

This is a fundamental reliability issue, not a cosmetic one.

### 2. Real background location behavior

The app currently behaves like a foreground tracker.

If the screen sleeps or the app goes to the background, live tracking may stop.

If we want to support actual riders, we need a clear decision:

- either official foreground-only behavior,
- or proper background tracking with the correct platform handling.

### 3. Presence state

The app should know the difference between:

- ride member,
- connected subscriber,
- recently seen rider,
- stale rider,
- disconnected rider,
- and rider in SOS state.

Without that, the UI can mislead the user during real-world interruptions.

### 4. Broker scaling strategy

The current backend websocket broker is in-memory and single-instance oriented.

That is okay for a pilot.

It is not enough if we want:

- multiple backend instances,
- graceful restart behavior,
- or stronger uptime guarantees.

### 5. Cleanup and long-session hygiene

There are counters, caches, and state maps that need explicit eviction or scoping.

That is the kind of thing that usually does not break in minute 5, but does matter in hour 2.

### 6. Navigation confidence

The turn-by-turn system is useful, but it is still heuristic.

It needs more validation around:

- lane changes,
- complex intersections,
- reroutes,
- GPS noise,
- and step advancement thresholds.

## Why these things matter

These are not academic concerns.

They are exactly the issues that make a rider say:

- "my icon froze",
- "the app still says connected but nobody can see me",
- "directions came too late",
- "I backgrounded the app and it stopped tracking",
- or "the map looks alive but the ride is stale."

That is why the app is not yet at the level where I would call it fully ready for random real people on a long ride.

## Estimated time to finish the missing fundamentals

This depends on how far you want to go.

### To make it ready for a controlled 3-phone pilot

Rough estimate: 2 to 5 focused working days.

That assumes we:

- fix websocket remount/subscription behavior,
- make connection health visible,
- tighten rider presence handling,
- clean up obvious long-session state issues,
- and do one real device validation pass.

### To make it feel solid for a small beta

Rough estimate: 1 to 2 weeks.

That assumes we also:

- improve disconnect recovery,
- test background/foreground transitions,
- clean up map overlays and state ownership,
- and validate a few real routes on physical phones.

### To make it production-hardened for wider public use

Rough estimate: 3 to 6 weeks or more.

That depends heavily on:

- whether background tracking is required,
- whether multi-instance backend support is required,
- and how much navigation polish we want before release.

## Readiness verdict

### Ready for a controlled pilot?

Yes, with caution.

I would allow a private 3-phone test if everyone knows it is a pilot and not production-safe yet.

### Ready for open testing by real people?

Not yet.

We still need to close the fundamental risks first, especially websocket recovery, background tracking, and presence correctness.

### Ready for production?

No.

The app has the right shape, but it is still missing the resilience layer that real riders need.

## The shortest honest answer

The app can be tested with 3 phones now.

Laptop testing is useful, but only for part of the story.

The core feature set is there, but the fundamentals that make it trustworthy on a real ride still need work.

If we fix the P0 items first, we can move from "good demo" to "safe pilot" pretty quickly.
