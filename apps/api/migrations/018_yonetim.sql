-- Yönetici paneli: hesap engelleme, yönetici kilidi (oturum bazlı) ve değiştirilemez işlem kaydı. Yalnız ekleme.
ALTER TABLE accounts ADD COLUMN banned_at timestamptz;
ALTER TABLE accounts ADD COLUMN ban_reason text;
ALTER TABLE sessions ADD COLUMN admin_until timestamptz;   -- parola yeniden girilince yönetici işlemleri bu ana kadar açık

CREATE TABLE admin_actions (
  id bigserial PRIMARY KEY,
  admin_account_id uuid NOT NULL REFERENCES accounts(id),
  action text NOT NULL,
  target text,
  detail jsonb NOT NULL DEFAULT '{}',
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_actions_at ON admin_actions(id DESC);
-- işlem kaydı yalnız eklenir: değiştirme ve silme veritabanında engellenir
CREATE FUNCTION admin_actions_readonly() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'admin_actions yalnız eklenir (değiştirilemez)'; END $$;
CREATE TRIGGER admin_actions_no_update BEFORE UPDATE OR DELETE ON admin_actions FOR EACH ROW EXECUTE FUNCTION admin_actions_readonly();

-- Yönetici hesapları: tek kullanımlık etkinleştirme koduyla tanımlanır (kod yalnız sahibindedir; depoda yalnız özeti durur)
CREATE TABLE admin_accounts (
  account_id uuid PRIMARY KEY REFERENCES accounts(id),
  added_at timestamptz NOT NULL DEFAULT now(),
  how text NOT NULL
);
