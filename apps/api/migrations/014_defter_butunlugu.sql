-- V2 Faz 1 (P0): defter bütünlüğü veritabanı düzeyinde, paylaşımlı hız sınırı, adil otomatik satış sırası.
-- Yalnız ekleme: mevcut veri silinmez/değiştirilmez. Kısıtlar önce NOT VALID eklenir, sonra doğrulanır.

-- 1) Hesap planı tablosu: yalnız tanımlı hesap kodlarına satır yazılabilir (sunucu açılışta domain hesap planıyla eşitler)
CREATE TABLE account_codes (
  code text PRIMARY KEY CHECK (code ~ '^[0-9]{3}$'),
  name text NOT NULL,
  grp text NOT NULL CHECK (grp IN ('varlik','borc','ozkaynak','gelir','gider'))
);
INSERT INTO account_codes(code, name, grp)
SELECT DISTINCT account_code, 'eski kayıt', CASE WHEN account_code < '300' THEN 'varlik' WHEN account_code < '500' THEN 'borc' WHEN account_code < '600' THEN 'ozkaynak' WHEN account_code < '620' THEN 'gelir' ELSE 'gider' END
FROM journal_lines ON CONFLICT DO NOTHING;
ALTER TABLE journal_lines ADD CONSTRAINT journal_lines_account_fk FOREIGN KEY (account_code) REFERENCES account_codes(code) NOT VALID;
ALTER TABLE journal_lines VALIDATE CONSTRAINT journal_lines_account_fk;

-- 2) Fiş satırının şirketi fişin şirketiyle aynı olmalı (bileşik yabancı anahtar)
CREATE INDEX journal_lines_entry_idx ON journal_lines(entry_id);
ALTER TABLE journal_entries ADD CONSTRAINT journal_entries_id_company_uq UNIQUE (id, company_id);
ALTER TABLE journal_lines ADD CONSTRAINT journal_lines_entry_company_fk FOREIGN KEY (entry_id, company_id) REFERENCES journal_entries(id, company_id) NOT VALID;
ALTER TABLE journal_lines VALIDATE CONSTRAINT journal_lines_entry_company_fk;

-- 3) Her fiş işlem sonunda (COMMIT anında) dengeli ve en az iki satırlı olmalı. Uygulama da denetler; bu ikinci savunma hattıdır.
CREATE FUNCTION journal_entry_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE eid uuid; d bigint; c bigint; n int;
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN eid := NEW.id; ELSE eid := NEW.entry_id; END IF;
  SELECT COALESCE(SUM(debit),0), COALESCE(SUM(credit),0), count(*) INTO d, c, n FROM journal_lines WHERE entry_id = eid;
  IF n < 2 THEN RAISE EXCEPTION 'Defter fişi % en az iki satır içermeli (% satır)', eid, n USING ERRCODE = '23514'; END IF;
  IF d <> c THEN RAISE EXCEPTION 'Defter fişi % dengesiz: borç % ≠ alacak %', eid, d, c USING ERRCODE = '23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_lines_balanced AFTER INSERT ON journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION journal_entry_balanced();
CREATE CONSTRAINT TRIGGER journal_entries_balanced AFTER INSERT ON journal_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION journal_entry_balanced();

-- 4) Paylaşımlı hız sınırı (çok süreç / yeniden başlatma sonrası da geçerli)
CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  n int NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX rate_limits_reset ON rate_limits(reset_at);

-- 5) Otomatik satışta adil sıra: en uzun süredir işlenmeyen proje önce
ALTER TABLE projects ADD COLUMN auto_checked_at timestamptz;
CREATE INDEX projects_auto_sales_idx ON projects(auto_checked_at NULLS FIRST, id) WHERE auto_sales AND status IN ('ready','completed');
