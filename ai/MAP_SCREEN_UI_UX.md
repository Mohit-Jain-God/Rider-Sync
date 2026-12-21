# RideSync Map Screen: UI/UX & Design Architecture

This document serves as the master reference for the visual design, user experience, and UI architecture of the `MapScreen` in RideSync. It covers every element visible to the rider during an active group ride.

## 1. Core Map Engine (Mapbox GL)

The foundation of the screen is the Mapbox Native SDK, customized for a premium motorcycle navigation experience.

### Map Styling
*   **Style URL:** `mapbox://styles/mapbox/dark-v11`
*   **Aesthetics:** High-contrast dark mode to reduce glare during night rides and make neon route lines and rider icons pop.
*   **Camera Behavior:** 
    *   **Follow Mode (Default):** Pitch set to `60°`, zoom level `16`, locked to the user's GPS bearing. It mimics a 3D racing game perspective.
    *   **Overview Mode:** Pitch `0°`, camera animated to fit the bounding box of the entire route or all active riders.
    *   **SOS Context:** Automatically snaps to overhead view centered on the distressed rider when a hazard is triggered.

### Route Rendering (`ShapeSource` & `LineLayer`)
*   **Active Route Line:** 
    *   **Color:** RideSync Orange (`#FF5722`).
    *   **Width:** `6px` with a `2px` white outline for maximum visibility against dark roads.
    *   **Style:** Solid line for the immediate path, dashed line for off-route recalculation previews.
*   **Past Route:** Faded grey (`#555555`) to indicate roads already covered.

---

## 2. Dynamic Map Elements

### Group Rider Icons (`SymbolLayer`)
Rendered via high-performance GPU layers to handle up to 1000 riders at 60fps.

*   **Self (You):** `moto_self.png` (Blue hue, pulsing accuracy ring).
*   **Leader:** `moto_crown.png` (Gold hue, slightly larger scale, crown badge).
*   **Active Riders:** `moto_rider.png` (White/Silver hue).
*   **Stale/Disconnected Riders:** `moto_grey.png` (Greyed out, opacity 50% after 15 seconds of no GPS ping).
*   **SOS Rider:** `moto_sos.png` (Red hue, accompanied by a pulsing red map circle radius).
*   **Animation:** Icons smoothly interpolate between coordinates every 16ms (60fps) using Turf.js, avoiding the "teleporting" visual glitch. Icons rotate to match the `bearingDegrees`.

### Waypoints & Pit Stops
*   **Visual:** Mapbox PointAnnotations using custom SVG pins.
*   **Types:** 
    *   ⛽ Fuel (Orange pump icon)
    *   🍔 Food (Green fork/knife icon)
    *   🏨 Hotel (Blue bed icon)
    *   📸 Scenic/Rally (Purple camera/star icon)
*   **Interaction:** Tapping a waypoint opens a bottom sheet showing distance to stop and estimated arrival time for the group.

---

## 3. Navigation HUD (Heads-Up Display)

Positioned dynamically over the map, designed to be read at a glance while riding at high speeds.

### Top Action Bar (Absolute Top)
*   **Left:** "Exit Ride" button (Red translucent pill).
*   **Center:** Group Status pill (e.g., "12 Riders Online" — Green/Red dot indicator).
*   **Right:** Toggle Camera button (3D Follow vs. 2D Overview).

### Turn-by-Turn Banner (Top Center, below Action Bar)
*   **Backdrop:** Frosted glass effect (blur) with a dark grey background (`rgba(20,20,20,0.85)`).
*   **Icon:** Large white arrow indicating the maneuver type (Left, Right, U-Turn, Keep Straight).
*   **Distance:** Massive typography (e.g., **"300 m"**) in bright white.
*   **Instruction:** Secondary text (e.g., "Turn left onto Expressway 4").

### Telemetry Dashboard (Bottom Left/Right Overlays)
*   **Speedometer:** Large numerical readout. Colors change based on group speed limit (White = Safe, Red = Speeding).
*   **ETA & Distance:** Overall remaining trip distance (km) and Estimated Time of Arrival.
*   **Off-Route Warning:** Flashes yellow/red if the rider deviates from the polyline by > 50 meters.

---

## 4. Leader & Safety Controls

### Leader Action Menu (Floating Action Button - Bottom Right)
Visible *only* to the ride leader.
*   **Icon:** `+` or Route icon.
*   **Expands to:**
    *   Add Pit Stop (Drops a pin on the route ahead).
    *   Trigger Rally Point (Creates a geofence requiring riders to gather).
    *   Recalculate / Optimize Route.

### Hazard Ping (Long-press Map / Double Tap Screen)
*   **Interaction:** Any rider can double-tap the screen to drop a Hazard Ping.
*   **Visual:** A yellow triangle ⚠️ drops at the GPS coordinate. 
*   **Ripple Effect:** A yellow sonar ripple animates outward on the map to catch the eye.

### SOS Emergency Overlay
*   **Trigger:** Hardware button press, crash detection, or holding the SOS button on screen.
*   **Visual Takeover:** 
    *   Screen borders pulse stark red (`#FF0000`).
    *   Alarm siren plays.
    *   Turn-by-turn banner is replaced by "SOS TRIGGERED: [Rider Name] at 2.4km behind".

---

## 5. Group Matrix / Bottom Sheet

A swipeable bottom sheet containing the "ETA Matrix" and group leaderboard.

*   **Collapsed State (Peek):** Shows the rider immediately ahead of you and behind you, along with the gap distance (e.g., "John is 200m ahead", "Mike is 1.2km behind").
*   **Expanded State (Full):**
    *   List of all riders sorted by distance from the leader.
    *   Signal strength/latency indicator for each rider (Green/Yellow/Red bars).
    *   Current speed of each rider.

---

## UX Immutable Laws for MapScreen
1. **Zero Distraction:** Buttons must be large enough to hit with a motorcycle glove (minimum `48x48` tap target).
2. **Glanceability:** Text sizes for Speed, Distance to turn, and Next Maneuver must be massive. Contrast must be ultra-high.
3. **Never Block the Path:** HUD elements must float near the edges of the screen, never obstructing the line of sight of the route ahead in the 3D camera view.
4. **Offline Resilience:** If network drops, the map must gracefully show cached tiles and disable group icons, but the route line and self-navigation must NEVER disappear.
