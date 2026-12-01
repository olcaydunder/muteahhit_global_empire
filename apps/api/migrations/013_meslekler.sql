-- Faz 3: meslek diplomaları, sınav denemeleri, sokak hayvanları
CREATE TABLE diplomas (
  company_id uuid NOT NULL REFERENCES companies(id),
  profession text NOT NULL,
  score int NOT NULL,
  passed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, profession)
);
CREATE TABLE exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  profession text NOT NULL,
  questions jsonb NOT NULL, -- [{q: bank index, order: [option index…], answer: doğru seçeneğin yeni sırası}]
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  score int,
  passed boolean
);
CREATE INDEX exam_attempts_co ON exam_attempts(company_id, profession, started_at DESC);
CREATE UNIQUE INDEX exam_attempts_open ON exam_attempts(company_id) WHERE submitted_at IS NULL;

CREATE TABLE stray_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  city_id text NOT NULL,
  name text NOT NULL,
  built_day int NOT NULL,
  last_day int NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stray_stations_co ON stray_stations(company_id) WHERE active;
CREATE TABLE stray_care (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL CHECK (kind IN ('feed','treat','station','station-day')),
  city_id text,
  animals int NOT NULL DEFAULT 0,
  kg int NOT NULL DEFAULT 0,
  cost bigint NOT NULL DEFAULT 0,
  points int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stray_care_co ON stray_care(company_id, created_at DESC);
ALTER TABLE companies ADD COLUMN goodwill int NOT NULL DEFAULT 0;
