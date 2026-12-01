-- Arazi sistemi: il → ilçe → mahalle/köy parselleri, gerçekçi parsel şekli, arazi niteliği, tarım, başvurular, hazine kiralama.
-- Mevcut parseller ve sahiplikler korunur; yalnız sütun eklenir.
ALTER TABLE parcels
  ADD COLUMN mahalle_id text,
  ADD COLUMN geom jsonb,
  ADD COLUMN owner_type text NOT NULL DEFAULT 'ozel' CHECK (owner_type IN ('ozel','hazine')),
  ADD COLUMN orchard text,
  ADD COLUMN tree_count int NOT NULL DEFAULT 0 CHECK (tree_count >= 0),
  ADD COLUMN trees_planted_at timestamptz,
  ADD COLUMN last_harvest_at timestamptz,
  ADD COLUMN soil_class int NOT NULL DEFAULT 3 CHECK (soil_class BETWEEN 1 AND 6),
  ADD COLUMN irrigated boolean NOT NULL DEFAULT false,
  ADD COLUMN value_factor numeric NOT NULL DEFAULT 1,
  ADD COLUMN dop_pct numeric;
ALTER TABLE parcels DROP CONSTRAINT IF EXISTS parcels_status_check;
ALTER TABLE parcels ADD CONSTRAINT parcels_status_check CHECK (status IN ('listed','owned','in_project','restricted','state'));
CREATE INDEX parcels_mahalle_idx ON parcels(mahalle_id) WHERE mahalle_id IS NOT NULL;
CREATE INDEX parcels_district_idx ON parcels(district_id);

-- Bir mahalle/köyün parselleri ilk açılışta (tembel) üretilir; bu tablo üretildiğini işaretler.
CREATE TABLE generated_mahalle (
  id text PRIMARY KEY,
  district_id text NOT NULL REFERENCES districts(id),
  parcel_count int NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE land_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  kind text NOT NULL CHECK (kind IN ('imar','soku','kiralama')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  stage int NOT NULL DEFAULT 0,
  next_at timestamptz NOT NULL,
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  fee bigint NOT NULL DEFAULT 0 CHECK (fee >= 0),
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX land_applications_company ON land_applications(company_id, created_at DESC);
CREATE INDEX land_applications_due ON land_applications(next_at) WHERE status = 'pending';
CREATE UNIQUE INDEX land_applications_one_pending ON land_applications(parcel_id, kind, company_id) WHERE status = 'pending';

CREATE TABLE land_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  rent_per_season bigint NOT NULL CHECK (rent_per_season > 0),
  started_at timestamptz NOT NULL,
  next_rent_at timestamptz NOT NULL,
  seasons_paid int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  end_reason text,
  ended_at timestamptz
);
CREATE UNIQUE INDEX land_leases_one_active ON land_leases(parcel_id) WHERE status = 'active';
CREATE INDEX land_leases_due ON land_leases(next_rent_at) WHERE status = 'active';

CREATE TABLE plantings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  crop text NOT NULL,
  planted_at timestamptz NOT NULL,
  ready_at timestamptz NOT NULL,
  cost bigint NOT NULL CHECK (cost >= 0),
  expected_qty numeric NOT NULL CHECK (expected_qty >= 0),
  status text NOT NULL DEFAULT 'growing' CHECK (status IN ('growing','ready','harvested','abandoned')),
  harvested_at timestamptz,
  qty numeric
);
CREATE UNIQUE INDEX plantings_one_active ON plantings(parcel_id) WHERE status IN ('growing','ready');
CREATE INDEX plantings_due ON plantings(ready_at) WHERE status = 'growing';

-- Hasat kayıtları (görev defteri ve istatistik için; para hareketi defterde)
CREATE TABLE land_harvests (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  sku text NOT NULL,
  qty numeric NOT NULL CHECK (qty >= 0),
  kind text NOT NULL CHECK (kind IN ('tarla','bahce')),
  at timestamptz NOT NULL
);
CREATE INDEX land_harvests_company ON land_harvests(company_id, sku);
