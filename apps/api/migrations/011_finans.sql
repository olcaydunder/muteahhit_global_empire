-- Faz 1 finans: kredi puanı, bankalar ve vadeli taksitli krediler, altın, şirket anlık görüntüleri (grafik), haftalık sıralama ödülleri, "sen yokken" özeti
ALTER TABLE companies ADD COLUMN credit_score int NOT NULL DEFAULT 1350 CHECK (credit_score BETWEEN 0 AND 1900);
ALTER TABLE accounts ADD COLUMN last_seen_at timestamptz;

ALTER TABLE loans
  ADD COLUMN bank_id text,
  ADD COLUMN term_days int,
  ADD COLUMN start_day int,
  ADD COLUMN due_day int,
  ADD COLUMN daily_principal bigint,
  ADD COLUMN fee bigint NOT NULL DEFAULT 0,
  ADD COLUMN missed int NOT NULL DEFAULT 0,
  ADD COLUMN overdue bigint NOT NULL DEFAULT 0 CHECK (overdue >= 0),
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','default')),
  ADD COLUMN paid_through_day int;
UPDATE loans SET bank_id = 'anadolu-yildizi' WHERE bank_id IS NULL;

CREATE TABLE credit_events (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  at timestamptz NOT NULL,
  delta int NOT NULL,
  reason text NOT NULL,
  count int NOT NULL DEFAULT 1,
  score_after int NOT NULL
);
CREATE INDEX credit_events_company ON credit_events(company_id, at DESC);

CREATE TABLE gold_holdings (
  company_id uuid PRIMARY KEY REFERENCES companies(id),
  grams numeric NOT NULL DEFAULT 0 CHECK (grams >= 0),
  cost bigint NOT NULL DEFAULT 0 CHECK (cost >= 0)
);
CREATE TABLE gold_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  side text NOT NULL CHECK (side IN ('buy','sell')),
  grams numeric NOT NULL CHECK (grams > 0),
  price bigint NOT NULL,
  total bigint NOT NULL,
  at timestamptz NOT NULL
);
CREATE INDEX gold_trades_company ON gold_trades(company_id, at DESC);

-- Oyun günü başına (gerçek saat) şirket görüntüsü: panel grafikleri ve sıralama geçmişi
CREATE TABLE company_snapshots (
  company_id uuid NOT NULL REFERENCES companies(id),
  game_day int NOT NULL,
  at timestamptz NOT NULL,
  cash bigint NOT NULL,
  net_worth bigint NOT NULL,
  revenue bigint NOT NULL,
  expense bigint NOT NULL,
  rank int,
  credit_score int,
  PRIMARY KEY (company_id, game_day)
);

CREATE TABLE ranking_awards (
  season int NOT NULL,
  category text NOT NULL,
  rank int NOT NULL,
  company_id uuid NOT NULL REFERENCES companies(id),
  value bigint NOT NULL,
  prize bigint NOT NULL,
  PRIMARY KEY (season, category, rank)
);
CREATE TABLE ranking_weeks_closed (season int PRIMARY KEY, closed_at timestamptz NOT NULL DEFAULT now());
