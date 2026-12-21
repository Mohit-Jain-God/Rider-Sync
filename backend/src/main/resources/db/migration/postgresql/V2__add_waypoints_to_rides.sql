-- Add waypoints column to rides table
-- Stores ordered waypoint list as JSONB — no separate table needed for MVP
ALTER TABLE rides ADD COLUMN IF NOT EXISTS
    waypoints JSONB NOT NULL DEFAULT '[]';

-- Index for rides that have active waypoints
CREATE INDEX IF NOT EXISTS idx_rides_has_waypoints
    ON rides USING GIN (waypoints);
