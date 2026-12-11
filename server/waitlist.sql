CREATE TABLE IF NOT EXISTS waitlist_signups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('artist', 'client')),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (char_length(email) <= 254),
  country TEXT NOT NULL,
  city TEXT NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100),
  disciplines TEXT[] NOT NULL CHECK (cardinality(disciplines) BETWEEN 1 AND 5),
  booking_for TEXT,
  instagram TEXT,
  x_handle TEXT,
  portfolio_links TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
    CHECK (cardinality(portfolio_links) <= 1),
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (type, email),
  CHECK ((type = 'client') = (booking_for IS NOT NULL))
);

COMMENT ON COLUMN waitlist_signups.disciplines IS
  'artist: what they do. client: who they want to book.';

ALTER TABLE waitlist_signups
  ADD COLUMN IF NOT EXISTS portfolio_links TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS brevo_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS brevo_synced_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS brevo_error TEXT,
  ADD COLUMN IF NOT EXISTS brevo_attempts INTEGER NOT NULL DEFAULT 0;
