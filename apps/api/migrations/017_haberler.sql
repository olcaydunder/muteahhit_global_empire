-- Ülke haberleri ve afetler: bölgesel piyasa etkileri. Yalnız ekleme.
CREATE TABLE news_events (
  id bigserial PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  slot bigint NOT NULL,                 -- üretim dilimi (aynı dilimde tek haber; başlangıç haberleri negatif)
  def_id text NOT NULL,
  cat text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('district','city','country')),
  scope_id text NOT NULL,               -- ilçe/semt kimliği, şehir kimliği ya da ülke kodu
  city_id text,
  country_code text NOT NULL,
  place text NOT NULL,
  title text NOT NULL,
  land numeric NOT NULL DEFAULT 0,      -- etkiler yüzde olarak (ör. 12.5 = %12,5 artış)
  sale numeric NOT NULL DEFAULT 0,
  demand numeric NOT NULL DEFAULT 0,
  build numeric NOT NULL DEFAULT 0,
  rate numeric NOT NULL DEFAULT 0,      -- yıllık kredi faizine eklenen puan
  damage numeric NOT NULL DEFAULT 0,    -- hasar yüzdesi
  damaged_assets int NOT NULL DEFAULT 0,
  damage_total bigint NOT NULL DEFAULT 0,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  UNIQUE (world_id, slot)
);
CREATE INDEX news_events_active ON news_events(world_id, ends_at);
