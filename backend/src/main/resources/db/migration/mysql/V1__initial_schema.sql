-- ============================================================
-- RideSync Database Schema — V1
-- MySQL 8.0+
-- ============================================================

CREATE TABLE users (
    id            CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    phone         VARCHAR(15) NOT NULL,
    name          VARCHAR(100) NOT NULL,
    username      VARCHAR(50) NULL,
    avatar_url    TEXT NULL,
    fcm_token     TEXT NULL,
    is_active     TINYINT(1) NOT NULL DEFAULT 1,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_users_phone UNIQUE (phone),
    CONSTRAINT uk_users_username UNIQUE (username)
);

CREATE TABLE bikes (
    id            CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    user_id       CHAR(36) NULL,
    make          VARCHAR(50) NULL,
    model         VARCHAR(50) NULL,
    year          SMALLINT NULL,
    reg_number    VARCHAR(20) NULL,
    color         VARCHAR(30) NULL,
    is_primary    TINYINT(1) NOT NULL DEFAULT 0,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_bikes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE rides (
    id              CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    name            VARCHAR(100) NOT NULL,
    invite_code     VARCHAR(8) NOT NULL,
    leader_id       CHAR(36) NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'waiting',
    speed_limit     SMALLINT NOT NULL DEFAULT 80,
    start_lat       DOUBLE NULL,
    start_lng       DOUBLE NULL,
    end_lat         DOUBLE NULL,
    end_lng         DOUBLE NULL,
    waypoints       JSON NULL,
    route_geometry  JSON NULL,
    distance_km     DECIMAL(8,2) NULL,
    estimated_mins  INT NULL,
    started_at      DATETIME(6) NULL,
    ended_at        DATETIME(6) NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_rides_invite UNIQUE (invite_code),
    CONSTRAINT fk_rides_leader FOREIGN KEY (leader_id) REFERENCES users(id)
);

CREATE TABLE ride_members (
    id              CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    ride_id         CHAR(36) NOT NULL,
    user_id         CHAR(36) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'rider',
    joined_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    left_at         DATETIME(6) NULL,
    is_active       TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT uk_ride_members_ride_user UNIQUE (ride_id, user_id),
    CONSTRAINT fk_ride_members_ride FOREIGN KEY (ride_id) REFERENCES rides(id) ON DELETE CASCADE,
    CONSTRAINT fk_ride_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE location_events (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ride_id         CHAR(36) NULL,
    user_id         CHAR(36) NULL,
    lat             DOUBLE NOT NULL,
    lng             DOUBLE NOT NULL,
    speed_kmh       DECIMAL(5,1) NULL,
    heading         DECIMAL(5,1) NULL,
    accuracy_m      DECIMAL(6,1) NULL,
    altitude_m      DECIMAL(7,1) NULL,
    recorded_at     DATETIME(6) NOT NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_location_ride FOREIGN KEY (ride_id) REFERENCES rides(id),
    CONSTRAINT fk_location_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE chat_messages (
    id              CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    ride_id         CHAR(36) NOT NULL,
    sender_id       CHAR(36) NULL,
    content         TEXT NOT NULL,
    type            VARCHAR(20) NOT NULL DEFAULT 'text',
    metadata        JSON NULL,
    sent_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_chat_ride FOREIGN KEY (ride_id) REFERENCES rides(id),
    CONSTRAINT fk_chat_sender FOREIGN KEY (sender_id) REFERENCES users(id)
);

CREATE TABLE safety_events (
    id              CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    ride_id         CHAR(36) NULL,
    user_id         CHAR(36) NULL,
    type            VARCHAR(30) NOT NULL,
    severity        VARCHAR(10) NOT NULL DEFAULT 'medium',
    lat             DOUBLE NULL,
    lng             DOUBLE NULL,
    speed_kmh       DECIMAL(5,1) NULL,
    metadata        JSON NULL,
    acknowledged_by JSON NULL,
    resolved_at     DATETIME(6) NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_safety_ride FOREIGN KEY (ride_id) REFERENCES rides(id),
    CONSTRAINT fk_safety_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE feed_posts (
    id               CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    user_id          CHAR(36) NULL,
    ride_id          CHAR(36) NULL,
    caption          TEXT NULL,
    image_urls       JSON NULL,
    distance_km      DECIMAL(8,2) NULL,
    duration_mins    INT NULL,
    max_speed_kmh    DECIMAL(5,1) NULL,
    avg_speed_kmh    DECIMAL(5,1) NULL,
    elevation_gain_m DECIMAL(7,1) NULL,
    route_snapshot   JSON NULL,
    is_public        TINYINT(1) NOT NULL DEFAULT 1,
    like_count       INT NOT NULL DEFAULT 0,
    created_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_feed_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_feed_ride FOREIGN KEY (ride_id) REFERENCES rides(id)
);

CREATE TABLE feed_likes (
    user_id         CHAR(36) NOT NULL,
    post_id         CHAR(36) NOT NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (user_id, post_id),
    CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_likes_post FOREIGN KEY (post_id) REFERENCES feed_posts(id)
);

CREATE TABLE emergency_contacts (
    id              CHAR(36) NOT NULL PRIMARY KEY DEFAULT (UUID()),
    user_id         CHAR(36) NOT NULL,
    name            VARCHAR(100) NOT NULL,
    phone           VARCHAR(15) NOT NULL,
    relation        VARCHAR(50) NULL,
    notify_on_sos   TINYINT(1) NOT NULL DEFAULT 1,
    notify_on_crash TINYINT(1) NOT NULL DEFAULT 1,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_emergency_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_location_events_ride_user ON location_events(ride_id, user_id);
CREATE INDEX idx_location_events_recorded_at ON location_events(recorded_at DESC);
CREATE INDEX idx_rides_invite_code ON rides(invite_code);
CREATE INDEX idx_rides_status ON rides(status);
CREATE INDEX idx_ride_members_ride ON ride_members(ride_id);
CREATE INDEX idx_ride_members_user ON ride_members(user_id);
CREATE INDEX idx_feed_posts_user ON feed_posts(user_id, created_at);
CREATE INDEX idx_feed_posts_public ON feed_posts(is_public, created_at);
CREATE INDEX idx_safety_events_ride ON safety_events(ride_id, created_at);
CREATE INDEX idx_safety_events_unresolved ON safety_events(ride_id, resolved_at);
CREATE INDEX idx_chat_messages_ride ON chat_messages(ride_id, sent_at);
