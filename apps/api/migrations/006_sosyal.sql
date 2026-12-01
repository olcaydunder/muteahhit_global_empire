-- A7: arkadaşlık, mesajlaşma, dünya sohbeti, engelleme, görevler, günlük ödül, başarımlar, lig sezonları
CREATE TABLE friendships (
  requester_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX friendships_pair ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE messages (
  id bigserial PRIMARY KEY,
  channel text NOT NULL, -- 'dunya' veya 'dm:<küçük id>:<büyük id>'
  sender_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  hidden boolean NOT NULL DEFAULT false
);
CREATE INDEX messages_channel ON messages(channel, id DESC);
CREATE INDEX messages_unread ON messages(recipient_id) WHERE read_at IS NULL;

CREATE TABLE message_reports (
  message_id bigint NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, reporter_id)
);

CREATE TABLE daily_logins (
  company_id uuid NOT NULL REFERENCES companies(id),
  day text NOT NULL,
  streak int NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, day)
);

CREATE TABLE mission_claims (
  company_id uuid NOT NULL REFERENCES companies(id),
  day text NOT NULL,
  mission_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, day, mission_id)
);

CREATE TABLE achievements (
  company_id uuid NOT NULL REFERENCES companies(id),
  achievement_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, achievement_id)
);

CREATE TABLE season_entries (
  season int NOT NULL,
  company_id uuid NOT NULL REFERENCES companies(id),
  division text NOT NULL,
  start_net_worth bigint NOT NULL,
  end_net_worth bigint,
  rank int,
  prize bigint,
  PRIMARY KEY (season, company_id)
);
CREATE TABLE seasons_closed (season int PRIMARY KEY, closed_at timestamptz NOT NULL DEFAULT now());

-- Görev sayımı için olayın sunucu (oyun) zamanı
ALTER TABLE journal_entries ADD COLUMN occurred_at timestamptz;
CREATE INDEX journal_entries_source_time ON journal_entries(company_id, source, occurred_at);
