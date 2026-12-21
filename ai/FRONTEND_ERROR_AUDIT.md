# RideSync — Frontend Error Audit & Analysis
> Generated: 2026-05-04 | Status: Critical Fixes Applied + Hardening Required

## 1. Critical Code Errors (Crashes/Logic Breaks)

### ❌ `ReferenceError` in `MapScreen.tsx` (Critical)
- **Location:** `MapScreen.tsx` inside `onRiderPosition` callback.
- **Issue:** The code references `app.user?.id`, but the variable `app` is not defined in scope. 
- **Impact:** The app will crash as soon as a STOMP message for a rider position is received.
- **Fix Required:** Change `app.user?.id` to `user?.id` (which is correctly destructured from `useApp()`).

### ❌ Mapbox "Black Map" Rendering Issue (Potential)
- **Status:** Partially Fixed.
- **Previous Root Causes:**
    1. `projection="globe"`: Incompatible with many Android OpenGL drivers (fixed by removal).
    2. Late Token Initialization: `setAccessToken` called too late in the lifecycle (fixed by moving to `App.tsx`).
- **Remaining Risk:** If the `.env` variable `EXPO_PUBLIC_MAPBOX_TOKEN` is missing, it falls back to a hardcoded token. If that token is revoked or hit its limit, the map stays black.

---

## 2. Architectural & Integration Risks

### ⚠️ Mapbox SDK Environment Configuration
- **Issue:** `app.json` contains a hardcoded `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` (Secret Token).
- **Risk:** This token is exposed in the repository. While necessary for the build process, it should ideally be managed via environment variables in CI/CD.
- **Build Constraint:** The project uses `@rnmapbox/maps` version `10.3.0`. This **cannot** run in standard Expo Go. It requires a custom development build (`npx expo run:android`).

### ⚠️ Network Configuration Fragility
- **Location:** `networkConfig.ts`
- **Issue:** Heavily dependent on `Constants.expoConfig?.hostUri`.
- **Risk:** In certain corporate WiFi or VPN environments, `hostUri` might return an internal IP that isn't reachable by the mobile device, causing "Socket Connection Failed" errors even if the backend is running.
- **Local IP Lock:** `.env` currently points to `192.168.0.105`. If the developer's machine IP changes, the app will fail silently.

### ⚠️ U-Turn Interpolation Delay
- **Location:** `useRiderInterpolation.ts`
- **Issue:** 3-second interpolation window (`INTERP_DURATION_MS`).
- **Risk:** If a rider makes a sharp 180-degree turn, the icon will continue moving "forward" for up to 3 seconds before "snapping" back to the new position. This creates a "ghosting" effect in high-speed scenarios.

---

## 3. UI/UX & Performance Observations

### 🔍 GPU Pressure on RidersLayer
- **Issue:** Rebuilding the `FeatureCollection` every single frame (60fps) inside `useRiderInterpolation`.
- **Optimization:** While necessary for smooth movement, with a large group (e.g., 50+ riders), the `setFeatureCollection` state update might cause frame drops on lower-end Android devices.

### 🔍 Style Switching Latency
- **Issue:** Changing map styles (e.g., Satellite to Dark) triggers a full re-fetch of Mapbox tile metadata.
- **UX:** There is a 1-2 second "blank" period during the transition.

---

## 4. Remediation Checklist

- [ ] **Fix ReferenceError:** Replace `app.user` with `user` in `MapScreen.tsx`.
- [ ] **Verify Build:** Confirm user is running a "Development Build" and not "Expo Go".
- [ ] **Validate Token:** Check Metro logs for `[Mapbox] Setting access token` to confirm token validity.
- [ ] **Network Fallback:** Add a UI banner if `getApiBaseUrl()` returns a 404/Timeout to help users debug their local IP settings.
- [ ] **Interpolation Tuning:** Reduce `INTERP_DURATION_MS` to 1500ms for tighter tracking at the cost of slight jitter.
