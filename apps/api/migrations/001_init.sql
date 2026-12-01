-- MÜTEAHHİT: GLOBAL EMPIRE — ilk şema (A0/A1/A2-A3 dikey dilim)
-- Para alanları BIGINT minor birim (kuruş/cent). Kayan nokta para yok.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  username text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX accounts_email_uq ON accounts (lower(email)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX accounts_username_uq ON accounts (lower(username)) WHERE deleted_at IS NULL;

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  user_agent text
);
CREATE INDEX sessions_account_idx ON sessions(account_id);

CREATE TABLE worlds (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'kalici',
  balance_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE countries (
  code text PRIMARY KEY,
  name text NOT NULL,
  currency text NOT NULL,
  tax_rate numeric NOT NULL,
  loan_rate_annual numeric NOT NULL
);

CREATE TABLE cities (
  id text PRIMARY KEY,
  country_code text NOT NULL REFERENCES countries(code),
  name text NOT NULL,
  currency text NOT NULL
);

CREATE TABLE districts (
  id text PRIMARY KEY,
  city_id text NOT NULL REFERENCES cities(id),
  name text NOT NULL,
  type text NOT NULL,
  sale_m2 bigint NOT NULL CHECK (sale_m2 > 0),
  land_m2 bigint NOT NULL CHECK (land_m2 > 0),
  build_m2 bigint NOT NULL CHECK (build_m2 > 0),
  kaks numeric NOT NULL, taks numeric NOT NULL, max_floors int NOT NULL,
  ground_risk int NOT NULL, demand numeric NOT NULL, zoning text NOT NULL,
  blurb text NOT NULL
);

CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id text NOT NULL REFERENCES worlds(id),
  account_id uuid NOT NULL REFERENCES accounts(id),
  name text NOT NULL,
  short_name text NOT NULL,
  color text NOT NULL,
  scenario text NOT NULL,
  home_country text NOT NULL REFERENCES countries(code),
  overhead_day_minor bigint NOT NULL,
  credit_mult numeric NOT NULL,
  last_accrual_day int NOT NULL,
  reputation int NOT NULL DEFAULT 50 CHECK (reputation BETWEEN 0 AND 100),
  delivered_projects int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  version int NOT NULL DEFAULT 1,
  UNIQUE (world_id, account_id)
);
CREATE UNIQUE INDEX companies_name_uq ON companies (world_id, lower(name));

CREATE TABLE parcels (
  id text PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  city_id text NOT NULL REFERENCES cities(id),
  district_id text NOT NULL REFERENCES districts(id),
  no text NOT NULL,
  x int NOT NULL, y int NOT NULL, w int NOT NULL, d int NOT NULL,
  area_m2 numeric NOT NULL CHECK (area_m2 > 0),
  frontage_m numeric NOT NULL, depth_m numeric NOT NULL,
  corner boolean NOT NULL, slope int NOT NULL, view_factor numeric NOT NULL,
  zoning text NOT NULL, kaks numeric NOT NULL, taks numeric NOT NULL, max_floors int NOT NULL, ground_risk int NOT NULL,
  asking_price bigint NOT NULL CHECK (asking_price > 0),
  reserve_price bigint NOT NULL CHECK (reserve_price > 0),
  transit text NOT NULL,
  owner_company_id uuid REFERENCES companies(id),
  status text NOT NULL DEFAULT 'listed' CHECK (status IN ('listed','owned','in_project','restricted')),
  project_id uuid,
  acquired_price bigint,
  version int NOT NULL DEFAULT 1
);
CREATE INDEX parcels_city_idx ON parcels(world_id, city_id);
CREATE INDEX parcels_owner_idx ON parcels(owner_company_id);

CREATE TABLE parcel_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id text NOT NULL REFERENCES parcels(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  outcome text NOT NULL CHECK (outcome IN ('accepted','countered','rejected')),
  counter_amount bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parcel_id, company_id, amount)
);

-- Çift taraflı defter (append-only)
CREATE TABLE journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  game_day int NOT NULL,
  source text NOT NULL,
  source_id text NOT NULL,
  project_id uuid,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, source, source_id)
);
CREATE TABLE journal_lines (
  id bigserial PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES journal_entries(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  account_code text NOT NULL,
  debit bigint NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit bigint NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK (debit = 0 OR credit = 0),
  CHECK (debit > 0 OR credit > 0)
);
CREATE INDEX journal_lines_company_acct ON journal_lines(company_id, account_code);
CREATE INDEX journal_entries_company_idx ON journal_entries(company_id, created_at DESC);

-- Defter kayıtları silinemez/değiştirilemez; düzeltme ters kayıtla yapılır
CREATE FUNCTION journal_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Defter kayıtları değiştirilemez (ters kayıt kullanın)'; END $$;
CREATE TRIGGER journal_lines_no_update BEFORE UPDATE OR DELETE ON journal_lines FOR EACH ROW EXECUTE FUNCTION journal_immutable();
CREATE TRIGGER journal_entries_no_update BEFORE UPDATE OR DELETE ON journal_entries FOR EACH ROW EXECUTE FUNCTION journal_immutable();

CREATE TABLE idempotency_keys (
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL,
  key text NOT NULL,
  request_hash text NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, kind, key)
);

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  name text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','permit_pending','permitted','construction','ready','completed','cancelled')),
  design jsonb NOT NULL,
  design_valid boolean NOT NULL DEFAULT false,
  design_version int NOT NULL DEFAULT 1,
  permit_fee bigint,
  permit_submitted_at timestamptz,
  permit_ready_at timestamptz,
  started_at timestamptz,
  settled_at timestamptz,
  completed_at timestamptz,
  quality int,
  budget bigint,
  blocked_reason text,
  sales_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  version int NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX projects_active_parcel_uq ON projects(parcel_id) WHERE status <> 'cancelled';
CREATE INDEX projects_company_idx ON projects(company_id);

CREATE TABLE wbs_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  code text NOT NULL,
  name text NOT NULL,
  seq int NOT NULL,
  stage text NOT NULL,
  floor int,
  predecessors text[] NOT NULL,
  total_work numeric NOT NULL CHECK (total_work > 0),
  done_work numeric NOT NULL DEFAULT 0 CHECK (done_work >= 0),
  rate numeric NOT NULL CHECK (rate > 0),
  cost bigint NOT NULL CHECK (cost >= 0),
  status text NOT NULL CHECK (status IN ('blocked','active','done')),
  started_at timestamptz,
  finished_at timestamptz,
  CHECK (done_work <= total_work + 0.0001),
  UNIQUE (project_id, code)
);

CREATE TABLE units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  code text NOT NULL,
  floor int NOT NULL, door int NOT NULL,
  layout text NOT NULL,
  net_m2 numeric NOT NULL CHECK (net_m2 > 0),
  orientation text NOT NULL,
  status text NOT NULL CHECK (status IN ('unlisted','listed','reserved','sold','rented')),
  market_value bigint,
  list_price bigint CHECK (list_price IS NULL OR list_price > 0),
  cost_basis bigint,
  sold_price bigint,
  sold_at timestamptz,
  buyer_name text,
  buyer_lead_id uuid,
  version int NOT NULL DEFAULT 1,
  UNIQUE (project_id, code)
);

CREATE TABLE sales_queues (
  project_id uuid PRIMARY KEY REFERENCES projects(id),
  enabled boolean NOT NULL DEFAULT false,
  next_arrival_at timestamptz,
  pending_count int NOT NULL DEFAULT 0 CHECK (pending_count BETWEEN 0 AND 5),
  seq int NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1
);
CREATE INDEX sales_queues_due ON sales_queues(next_arrival_at) WHERE enabled;

CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  seq int NOT NULL,
  scheduled_at timestamptz NOT NULL,
  profile_id text NOT NULL, profile_name text NOT NULL, name text NOT NULL,
  pref_layout text NOT NULL, unit_id uuid,
  hidden_budget bigint NOT NULL, visible_low bigint NOT NULL, visible_high bigint NOT NULL,
  initial_offer bigint NOT NULL, customer_offer bigint NOT NULL,
  patience int NOT NULL, urgency numeric NOT NULL, fit numeric NOT NULL, down_pct int NOT NULL, credit boolean NOT NULL,
  status text NOT NULL CHECK (status IN ('WAITING','IN_NEGOTIATION','CONTRACTED','REJECTED','EXPIRED','LOST')),
  expires_at timestamptz NOT NULL,
  claimed_by uuid REFERENCES accounts(id),
  opened_at timestamptz,
  rounds int NOT NULL DEFAULT 0,
  closed_at timestamptz,
  close_reason text,
  version int NOT NULL DEFAULT 1,
  UNIQUE (project_id, seq)
);
CREATE INDEX leads_project_status ON leads(project_id, status);
CREATE INDEX leads_waiting_exp ON leads(expires_at) WHERE status = 'WAITING';

CREATE TABLE lead_offers (
  lead_id uuid NOT NULL REFERENCES leads(id),
  round int NOT NULL,
  price bigint NOT NULL,
  unit_id uuid NOT NULL,
  outcome text NOT NULL,
  counter bigint,
  probability numeric NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lead_id, round)
);

CREATE TABLE loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  principal bigint NOT NULL CHECK (principal > 0),
  outstanding bigint NOT NULL CHECK (outstanding >= 0),
  annual_rate numeric NOT NULL,
  drawn_at timestamptz NOT NULL DEFAULT now(),
  last_accrued_day int NOT NULL
);

CREATE TABLE payables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  project_id uuid REFERENCES projects(id),
  task_id uuid,
  amount bigint NOT NULL CHECK (amount > 0),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

CREATE TABLE notifications (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  severity text NOT NULL CHECK (severity IN ('bilgi','firsat','dikkat','kritik')),
  message text NOT NULL,
  ref text,
  dedupe_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE (company_id, dedupe_key)
);
CREATE INDEX notifications_company_idx ON notifications(company_id, created_at DESC);
