-- Generated character assets are private to the account that commissioned
-- them. Object bytes live in TOS; this table preserves the canonical prompt,
-- provenance, lifecycle and the asset manifest needed to load them again.
CREATE TABLE IF NOT EXISTS star_abyss_character_generations (
  generation_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES star_abyss_users(user_id) ON DELETE CASCADE,
  campaign_id TEXT,
  blueprint_id TEXT NOT NULL,
  blueprint_checksum TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('generating', 'ready', 'failed')),
  asset JSONB,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS star_abyss_character_generations_lookup_idx
  ON star_abyss_character_generations (user_id, blueprint_id, prompt_version, updated_at DESC);
