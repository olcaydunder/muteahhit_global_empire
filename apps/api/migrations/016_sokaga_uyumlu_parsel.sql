-- Sokağa uyumlu parseller: gerçek harita verisine (yol, su, bina) göre üretim. Yalnız ekleme.
ALTER TABLE parcels ADD COLUMN built_pct numeric NOT NULL DEFAULT 0;       -- parselin bina kaplı oranı (0–1), harita verisinden
ALTER TABLE districts ADD COLUMN street_version int NOT NULL DEFAULT 0;    -- hazır bölge parselleri hangi sürümle sokağa oturtuldu
ALTER TABLE districts ADD COLUMN street_tried_at timestamptz;              -- son deneme (harita verisi alınamadıysa sırayı sona atar)
