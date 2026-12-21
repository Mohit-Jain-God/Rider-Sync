# Phase 4: The "Ride Stories" Feed

**Role & Context:**
You are a Principal Full-Stack Architect. We are building Phase 4 of "RideSync." We need to implement the "Ride Stories Feed" — a full vertical slice from the PostgreSQL database, through a Spring Boot REST API, to a React Native mobile client.

**Tech Stack:**
- Backend: Java 17, Spring Boot 3, Spring Data JPA, PostgreSQL (with JSONB).
- Frontend: React Native (Expo), TypeScript, `@rnmapbox/maps`.

**Completion Status:** Done.

## Backend
- `RideStory.java` Entity with `@Column(columnDefinition = "jsonb")` for `routeGeoJson`, placed in `domain/feed/entity/`.
- `RideStoryRepository.java` extending `JpaRepository<RideStory, String>` supporting pagination (`findAllByOrderByCreatedAtDesc`).
- `RideStoryDto.java` DTO for strict boundary enforcement.
- `RideStoryService.java` interface + `RideStoryServiceImpl.java` with `getFeed(Pageable)` and `publishRide()` methods.
- `RideStoryController.java` with `GET /api/v1/stories/feed?page=&size=` endpoint.

## Frontend
- `CommunityFeedScreen.tsx` — Infinite-scroll `FlatList` using standard `<Image>` (NOT Mapbox) to prevent GPU OOM crashes. Handles refresh and pagination.
- `RideDetailScreen.tsx` — Interactive Mapbox map for the selected ride, stats grid, and sticky "🛣️ Re-Ride This Route" CTA that injects the route into MapScreen.
- `AppNavigator.tsx` updated: FeedScreen replaced with `CommunityFeedScreen`, added `RideDetail` route, and updated `Map` type to accept `injectedRoute`.
