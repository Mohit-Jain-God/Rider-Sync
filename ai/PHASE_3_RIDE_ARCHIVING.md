# Phase 3: Ride Cleanup & Archiving

**Role & Context:**
You are an Expert Java Spring Boot Architect. We are implementing "Phase 3: Ride Cleanup & Archiving" for our real-time motorcycle navigation app (RideSync). We need to safely move rides from our Redis "Hot" layer to our PostgreSQL "Cold" layer when they finish, and clean up dead sessions.

**Task:**
Generate the Spring Boot services, controllers, and cron jobs required to properly close and archive a ride session.

**Completion Status:** Done.
- Implemented `RideStatsDto` and `RideHistory` JPA entity.
- Implemented `RideArchiveService` and its `RideArchiveServiceImpl` which maps data, saves to postgres, and broadcasts a STOMP event `RIDE_ENDED`.
- Implemented `RideLifecycleController` with the `POST /api/v1/rides/{rideId}/finish` endpoint.
- Implemented `RideSweeperCron` scheduled job that runs every 15 minutes checking the Redis `lastHeartbeat` and closing orphaned rides.
