-- ============================================================
-- Migration 18: creators / user_preferences / user_follows_creator
-- IA整備 Step 3 — USER & CREATOR DOMAIN
-- ============================================================

-- ----------------------------------------------------------
-- creators
-- creator_name text から正規化。platform_channel_id で upsert。
-- ----------------------------------------------------------
CREATE TYPE creator_platform AS ENUM ('youtube', 'instagram', 'tiktok');

CREATE TABLE creators (
  id                    uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                  text NOT NULL,
  platform              creator_platform NOT NULL,
  platform_channel_id   text NOT NULL,
  profile_image_url     text,
  genre_tags            text[] NOT NULL DEFAULT '{}',
  created_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (platform, platform_channel_id)
);

CREATE INDEX creators_platform_channel_idx ON creators(platform, platform_channel_id);

-- ----------------------------------------------------------
-- user_preferences
-- AI パーソナライズの入力値。users と 1:1。
-- ----------------------------------------------------------
CREATE TABLE user_preferences (
  id                      uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                 uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  dietary_restrictions    text[] NOT NULL DEFAULT '{}',
  dislikes                text[] NOT NULL DEFAULT '{}',
  skill_level             int CHECK (skill_level BETWEEN 1 AND 5),
  max_cook_time_minutes   int CHECK (max_cook_time_minutes > 0),
  discovery_appetite      int CHECK (discovery_appetite BETWEEN 1 AND 5)
);

CREATE INDEX user_preferences_user_id_idx ON user_preferences(user_id);

-- ----------------------------------------------------------
-- user_follows_creator
-- ユーザーとクリエイターの多対多フォロー。
-- ----------------------------------------------------------
CREATE TABLE user_follows_creator (
  user_id                 uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creator_id              uuid NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  notification_enabled    boolean NOT NULL DEFAULT true,
  followed_at             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, creator_id)
);

CREATE INDEX user_follows_creator_user_idx    ON user_follows_creator(user_id);
CREATE INDEX user_follows_creator_creator_idx ON user_follows_creator(creator_id);
