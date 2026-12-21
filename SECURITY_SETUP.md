# Local configuration and security

## Required before running

1. Copy `.env.example` to `.env` in the root, and enter a new restricted Mapbox **public** token and a trusted API URL. Never place a private or download token in an EXPO_PUBLIC_ variable.
2. Configure the backend process environment: `JWT_SECRET` (a cryptographically random value of at least 32 bytes), `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `SPRING_PROFILES_ACTIVE` (mysql or postgres), and `REDIS_URL`. Use separate secrets for each environment, not values from Git history.
3. If the native Mapbox SDK build requires download credentials, configure the local build tooling or CI secret environment as described in https://rnmapbox.github.io/docs/install. Do not store the token in Expo application config.
4. Release builds require HTTPS and secure WebSocket URLs. For isolated local Android development only, set `ALLOW_INSECURE_DEV_HTTP=true` in the Expo build environment, rebuild the native app, and use your own trusted local backend. Never release this flag-enabled build.
5. Browser CORS / SockJS cross-origin support requires an explicit comma-separated `APP_ALLOWED_ORIGINS` of trusted origins. Native clients should be tested with the chosen backend transport.
6. A real server-side OTP delivery/verification provider is not implemented. The default server rejects OTP login until configured. For isolated development only, explicitly enable `APP_DEV_OTP_ENABLED=true` and supply a six-digit `APP_DEV_OTP` privately. This shared test code does NOT verify phone ownership. Do not expose this mode to external users.

## Before a production deployment

- Rotate/revoke previously committed Mapbox secret and other affected credentials, including the backend JWT signing secret and database credentials where they were used. Replace restricted client keys with fresh credentials and apply provider restrictions.
- This repository was initialized from a clean source snapshot; older private repositories and their historical pull request refs must remain private. Publishing this repository does not remove or revoke credentials from those histories.
- Run dependency vulnerability scanning against the exact lockfile and Maven dependency tree; apply and test compatible security updates.
- Run Maven tests and test the Android development build with two real devices; confirm STOMP authentication, membership denial, authorized location updates, logout, SOS and navigation.
- Replace development OTP with real single-use OTP, expiration, rate limits, replay protection and account recovery. Test refresh rotation/revocation, socket expiry and membership revocation, transport TLS, location retention and access policies, abuse throttling and GDPR/privacy controls.
- Do not expose a production backend or use the application as a safety-critical service until these checks are complete. Public source availability is not a production security certification.

No credentials are included in this document.
