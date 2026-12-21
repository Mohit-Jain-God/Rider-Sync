-- ============================================================
-- RideSync Database Schema — V1
-- PostgreSQL 15+
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone         VARCHAR(15) UNIQUE NOT NULL,
    name          VARCHAR(100) NOT NULL,
    username      VARCHAR(50) UNIQUE,
    avatar_url    TEXT,
    fcm_token     TEXT,
    is_active     BOOLEAN DEFAULT true,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE bikes (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
    make          VARCHAR(50),
    model         VARCHAR(50),
    year          SMALLINT,
    reg_number    VARCHAR(20),
    color         VARCHAR(30),
    is_primary    BOOLEAN DEFAULT false,
    created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE rides (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL,
    invite_code     VARCHAR(8) UNIQUE NOT NULL,
    leader_id       UUID REFERENCES users(id),
    status          VARCHAR(20) DEFAULT 'waiting',
    speed_limit     SMALLINT DEFAULT 80,
    start_lat       DOUBLE PRECISION,
    start_lng       DOUBLE PRECISION,
    end_lat         DOUBLE PRECISION,
    end_lng         DOUBLE PRECISION,
    waypoints       JSONB,
    route_geometry  JSONB,
    distance_km     NUMERIC(8,2),
    estimated_mins  INTEGER,
    started_at      TIMESTAMPTZ,
    ended_at        TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ride_members (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id         UUID REFERENCES rides(id) ON DELETE CASCADE,
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
    role            VARCHAR(20) DEFAULT 'rider',
    joined_at       TIMESTAMPTZ DEFAULT NOW(),
    left_at         TIMESTAMPTZ,
    is_active       BOOLEAN DEFAULT true,
    UNIQUE(ride_id, user_id)
);

CREATE TABLE location_events (
    id              BIGSERIAL PRIMARY KEY,
    ride_id         UUID REFERENCES rides(id),
    user_id         UUID REFERENCES users(id),
    lat             DOUBLE PRECISION NOT NULL,
    lng             DOUBLE PRECISION NOT NULL,
    speed_kmh       NUMERIC(5,1),
    heading         NUMERIC(5,1),
    accuracy_m      NUMERIC(6,1),
    altitude_m      NUMERIC(7,1),
    recorded_at     TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE chat_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id         UUID REFERENCES rides(id),
    sender_id       UUID REFERENCES users(id),
    content         TEXT NOT NULL,
    type            VARCHAR(20) DEFAULT 'text',
    metadata        JSONB,
    sent_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE safety_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id         UUID REFERENCES rides(id),
    user_id         UUID REFERENCES users(id),
    type            VARCHAR(30) NOT NULL,
    severity        VARCHAR(10) DEFAULT 'medium',
    lat             DOUBLE PRECISION,
    lng             DOUBLE PRECISION,
    speed_kmh       NUMERIC(5,1),
    metadata        JSONB,
    acknowledged_by JSONB,
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE feed_posts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID REFERENCES users(id),
    ride_id          UUID REFERENCES rides(id),
    caption          TEXT,
    image_urls       JSONB,
    distance_km      NUMERIC(8,2),
    duration_mins    INTEGER,
    max_speed_kmh    NUMERIC(5,1),
    avg_speed_kmh    NUMERIC(5,1),
    elevation_gain_m NUMERIC(7,1),
    route_snapshot   JSONB,
    is_public        BOOLEAN DEFAULT true,
    like_count       INTEGER DEFAULT 0,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE feed_likes (
    user_id         UUID REFERENCES users(id),
    post_id         UUID REFERENCES feed_posts(id),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(user_id, post_id)
);

CREATE TABLE emergency_contacts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    phone           VARCHAR(15) NOT NULL,
    relation        VARCHAR(50),
    notify_on_sos   BOOLEAN DEFAULT true,
    notify_on_crash BOOLEAN DEFAULT true,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_location_events_ride_user ON location_events(ride_id, user_id);
CREATE INDEX idx_location_events_recorded_at ON location_events(recorded_at DESC);
CREATE INDEX idx_rides_invite_code ON rides(invite_code);
CREATE INDEX idx_rides_status ON rides(status);
CREATE INDEX idx_ride_members_ride ON ride_members(ride_id);
CREATE INDEX idx_ride_members_user ON ride_members(user_id);
CREATE INDEX idx_feed_posts_user ON feed_posts(user_id, created_at DESC);
CREATE INDEX idx_feed_posts_public ON feed_posts(created_at DESC) WHERE is_public = true;
CREATE INDEX idx_safety_events_ride ON safety_events(ride_id, created_at DESC);
CREATE INDEX idx_safety_events_unresolved ON safety_events(ride_id) WHERE resolved_at IS NULL;
CREATE INDEX idx_chat_messages_ride ON chat_messages(ride_id, sent_at DESC);
