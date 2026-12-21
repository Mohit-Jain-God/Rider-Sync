# Phase 1: RideSummaryScreen Prompt

**Role & Context:**
You are an Expert React Native UI/UX Designer. We have just finished a ride session in our motorcycle app (RideSync). The user clicked "Finish" and was navigated to the new `RideSummaryScreen.tsx`. 

**Task:**
Create the complete `RideSummaryScreen.tsx` component. It should feel like a premium fitness/racing app post-workout summary (e.g., Strava).

**Requirements:**
1. **Data Ingestion:** The screen receives data via `route.params.stats`. Destructure `distanceKm`, `duration`, and `routeSnapshot` (a simplified GeoJSON) from it.
2. **Top Section (The Map):** Render a non-interactive `<Mapbox.MapView>` at the top (Height: 250px) displaying the `routeSnapshot` via a `ShapeSource` and `LineLayer`. Use `pitchEnabled={false}`, `scrollEnabled={false}`, `zoomEnabled={false}`. Add padding to fit the route.
3. **Middle Section (The Stats):** Display large, bold typography for the final stats: Total Distance, Elapsed Time, and Average Speed.
4. **Bottom Section (Publishing):** 
   - A `TextInput` for "Story Title" (e.g., "Morning Twisties").
   - A `TextInput` for a brief description or safety notes.
   - A massive, primary brand-orange (`#F97316`) button labeled "Publish Ride Story".
5. **Theme:** The entire screen must use a sleek dark mode (`#121212` background, white text, dark grey cards).

**Behavior:**
When the user clicks "Publish Ride Story", just log the data to the console and navigate to the `FeedScreen` (assume `navigation.navigate('Feed')` works). 

**Completion Status:** Done. Component built in `src/features/ride/screens/RideSummaryScreen.tsx` and linked in `AppNavigator.tsx`.
