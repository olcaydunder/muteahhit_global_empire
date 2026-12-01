-- A6: şubeler (ülke bazlı itibar ve başlangıç limitleri), tesis ülkesi, kamu ihaleleri
CREATE TABLE branches (
  company_id uuid NOT NULL REFERENCES companies(id),
  country_code text NOT NULL REFERENCES countries(code),
  reputation int NOT NULL DEFAULT 50 CHECK (reputation BETWEEN 0 AND 100),
  delivered int NOT NULL DEFAULT 0,
  opened_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, country_code)
);
INSERT INTO branches(company_id, country_code, reputation, delivered)
  SELECT id, home_country, reputation, delivered_projects FROM companies ON CONFLICT DO NOTHING;

ALTER TABLE facilities ADD COLUMN country_code text NOT NULL DEFAULT 'TR';

CREATE TABLE tenders (
  id text PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  country_code text NOT NULL,
  seq int NOT NULL,
  type_id text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  estimate bigint NOT NULL CHECK (estimate > 0),
  real_cost bigint NOT NULL CHECK (real_cost > 0),
  duration_ms bigint NOT NULL CHECK (duration_ms > 0),
  min_reputation int NOT NULL,
  min_delivered int NOT NULL,
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','awarded','cancelled','completed')),
  winner_company_id uuid REFERENCES companies(id),
  winning_bid bigint,
  contract_cost bigint,
  started_at timestamptz,
  progress numeric NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 1),
  revenue_paid bigint NOT NULL DEFAULT 0,
  cost_paid bigint NOT NULL DEFAULT 0,
  bid_count int NOT NULL DEFAULT 0,
  completed_at timestamptz,
  UNIQUE (world_id, country_code, seq)
);
CREATE INDEX tenders_open ON tenders(country_code) WHERE status = 'open';
CREATE INDEX tenders_awarded ON tenders(winner_company_id) WHERE status = 'awarded';

CREATE TABLE tender_bids (
  tender_id text NOT NULL REFERENCES tenders(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  bond bigint NOT NULL CHECK (bond >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','won','lost','invalid','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tender_id, company_id)
);
