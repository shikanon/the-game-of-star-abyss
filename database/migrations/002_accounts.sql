-- Player accounts are separate from civilization profiles. Passwords are
-- server-side scrypt hashes; browser sessions use HttpOnly signed cookies.
CREATE TABLE IF NOT EXISTS star_abyss_users (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL,
  bgm_volume REAL NOT NULL DEFAULT 0.6 CHECK (bgm_volume >= 0 AND bgm_volume <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS star_abyss_users_email_idx ON star_abyss_users (email);
