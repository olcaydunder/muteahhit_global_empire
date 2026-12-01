-- A5: tesisler, envanter, dünya pazarı satış hacmi, Ar-Ge
CREATE TABLE facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  sector_id text NOT NULL,
  name text NOT NULL,
  site text NOT NULL CHECK (site IN ('osb','kirsal','ticari')),
  parcel_id text REFERENCES parcels(id),
  level int NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'building' CHECK (status IN ('building','active','paused','closed')),
  book_value bigint NOT NULL CHECK (book_value >= 0),
  ready_at timestamptz NOT NULL,
  last_cycle_at timestamptz NOT NULL,
  opened_day int NOT NULL,
  produced numeric NOT NULL DEFAULT 0,
  starved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  version int NOT NULL DEFAULT 0
);
CREATE INDEX facilities_company ON facilities(company_id) WHERE status <> 'closed';
CREATE UNIQUE INDEX facilities_parcel_uq ON facilities(parcel_id) WHERE status <> 'closed' AND parcel_id IS NOT NULL;

CREATE TABLE inventory (
  company_id uuid NOT NULL REFERENCES companies(id),
  sku text NOT NULL,
  qty numeric NOT NULL DEFAULT 0 CHECK (qty >= 0),
  value bigint NOT NULL DEFAULT 0 CHECK (value >= 0),
  PRIMARY KEY (company_id, sku)
);

CREATE TABLE world_sales (
  world_id text NOT NULL REFERENCES worlds(id),
  sku text NOT NULL,
  game_day int NOT NULL,
  qty numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (world_id, sku, game_day)
);

CREATE TABLE research (
  company_id uuid NOT NULL REFERENCES companies(id),
  category text NOT NULL,
  level int NOT NULL CHECK (level BETWEEN 0 AND 5),
  PRIMARY KEY (company_id, category)
);
