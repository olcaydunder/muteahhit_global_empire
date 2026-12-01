-- A4: ekip, satış yetkisi, oyuncular arası arsa pazarı, kiralama
CREATE TABLE employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  role text NOT NULL CHECK (role IN ('satis','mimar','santiye')),
  candidate_key text NOT NULL,
  name text NOT NULL,
  skill int NOT NULL CHECK (skill BETWEEN 1 AND 100),
  trait text NOT NULL,
  salary_day bigint NOT NULL CHECK (salary_day > 0),
  hired_day int NOT NULL,
  paid_through_day int NOT NULL,
  fired_at timestamptz,
  fired_day int,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, candidate_key)
);
CREATE INDEX employees_active ON employees(company_id) WHERE fired_at IS NULL;

ALTER TABLE projects ADD COLUMN site_skill int NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN auto_sales boolean NOT NULL DEFAULT false;
ALTER TABLE projects ADD COLUMN auto_min_pct numeric NOT NULL DEFAULT 0.95 CHECK (auto_min_pct BETWEEN 0.5 AND 1.5);
ALTER TABLE leads ADD COLUMN handled_by text NOT NULL DEFAULT 'oyuncu' CHECK (handled_by IN ('oyuncu','danisman'));

ALTER TABLE units ADD COLUMN rent_day bigint CHECK (rent_day IS NULL OR rent_day > 0);
ALTER TABLE units ADD COLUMN rented_at timestamptz;
ALTER TABLE units ADD COLUMN tenant_name text;

CREATE TABLE market_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id text NOT NULL REFERENCES parcels(id),
  seller_company_id uuid NOT NULL REFERENCES companies(id),
  price bigint NOT NULL CHECK (price > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','cancelled')),
  buyer_company_id uuid REFERENCES companies(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE UNIQUE INDEX market_listings_active_parcel ON market_listings(parcel_id) WHERE status = 'active';
