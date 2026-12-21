# Phase 2: Background OS Tracking

**Role & Context:**
You are an Expert React Native UI/UX Designer / Full-Stack Engineer.

**Task:**
Configure Expo Task Manager and Android Foreground Services so that when the user locks their screen, the GPS keeps recording.

**The Problem You Will Face:** 
The OS WebSocket Kill. Apple and Google will kill your STOMP WebSocket 3 minutes after the screen turns off. Period.

**The Solution:** 
We implement a hybrid model. Screen ON = WebSockets (fast). Screen OFF = The OS wakes the app up every 10 seconds to send an HTTP POST request with the coordinates. The Spring Boot backend receives the POST and broadcasts it to the WebSocket topic for everyone else.

**Completion Status:** Done. 
- Installed `expo-task-manager`.
- Created `@PostMapping("/api/rides/{rideId}/location")` in `LocationController.java`.
- Implemented `src/tasks/backgroundLocationTask.ts` using `AsyncStorage` to persist ride states while app is suspended.
- Global Task Manager Registration in `index.js`.
- Integrated `Location.startLocationUpdatesAsync` inside `src/features/map/hooks/useLocation.ts` with foreground service notifications.
