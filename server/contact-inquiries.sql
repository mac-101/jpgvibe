CREATE TABLE IF NOT EXISTS contact_inquiries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  service TEXT NOT NULL CHECK (
    service IN ('general', 'artist', 'brand-partnership', 'press')
  ),
  interest TEXT CHECK (
    interest IS NULL OR interest IN (
      'fine-art-curation',
      'commercial-photography',
      'artist-branding',
      'creator-network',
      'creative-direction'
    )
  ),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 2000),
  notification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (notification_status IN ('pending', 'sent', 'failed')),
  notification_sent_at TIMESTAMPTZ,
  notification_error TEXT,
  confirmation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (confirmation_status IN ('pending', 'sent', 'failed')),
  confirmation_sent_at TIMESTAMPTZ,
  confirmation_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS contact_inquiries_created_at_idx
  ON contact_inquiries (created_at DESC);
