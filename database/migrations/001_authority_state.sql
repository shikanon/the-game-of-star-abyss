-- Star Abyss authority state and generated-asset catalog.
-- The server creates these idempotently at boot for the MVP; production deploys
-- should run this migration under a dedicated migration role before rollout.
CREATE TABLE IF NOT EXISTS star_abyss_authority_state (
  state_key TEXT PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS star_abyss_asset_catalog (
  asset_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  content_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  tags JSONB NOT NULL,
  blueprint_id TEXT,
  parent_asset_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS star_abyss_asset_catalog_created_at_idx
  ON star_abyss_asset_catalog (created_at DESC);
