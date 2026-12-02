#!/usr/bin/env bash
# Müteahhit: Global Empire — Ubuntu/Debian VPS kurulum ve güncelleme betiği.
# Tekrar tekrar çalıştırılabilir: veritabanını SİLMEZ, yalnız kodu günceller ve yeni migrasyonları uygular.
# Kullanım (root):  curl -fsSL https://raw.githubusercontent.com/olcaydunder/muteahhit_global_empire/main/infra/install.sh | bash
set -euo pipefail

REPO="${REPO:-https://github.com/olcaydunder/muteahhit_global_empire.git}"
BRANCH="${BRANCH:-main}"
APP_DIR=/opt/muteahhit
ENV_FILE=/etc/muteahhit.env
PORT="${PORT:-8090}"
BACKUP_DIR=/var/backups/muteahhit

log() { echo -e "\n\033[1;33m==> $*\033[0m"; }
[ "$(id -u)" = 0 ] || { echo "Root olarak çalıştır (sudo -i)"; exit 1; }
export DEBIAN_FRONTEND=noninteractive

log "Sistem paketleri"
apt-get update -y
apt-get install -y ca-certificates curl git gnupg postgresql postgresql-contrib

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  log "Node.js 22 kuruluyor"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

log "PostgreSQL"
systemctl enable --now postgresql
if [ ! -f "$ENV_FILE" ]; then
  DBPASS="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 28)"
  cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=$PORT
HOST=0.0.0.0
DATABASE_URL=postgresql://muteahhit:$DBPASS@127.0.0.1:5432/muteahhit
TIME_FACTOR=1
# HTTPS arkasında değilken çerez 'Secure' olmamalı; alan adı + SSL kurulunca 1 yap
SECURE_COOKIES=0
# Oyunun herkese açık adresi (sosyal giriş dönüş adresi için)
PUBLIC_URL=http://$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}'):$PORT
# Google / Facebook ile giriş: anahtarlar girilince giriş ekranında düğmeler kendiliğinden görünür
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
EOF
  chmod 600 "$ENV_FILE"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "DO \$\$BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='muteahhit') THEN CREATE ROLE muteahhit LOGIN PASSWORD '$DBPASS'; ELSE ALTER ROLE muteahhit PASSWORD '$DBPASS'; END IF; END\$\$;"
fi
# Oyun sırrı (gizli anahtarlı rastgelelik): yoksa bir kez üretilir, sonra hiç değişmez
grep -q '^GAME_SECRET=' "$ENV_FILE" || echo "GAME_SECRET=$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 64)" >> "$ENV_FILE"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='muteahhit'" | grep -q 1 || sudo -u postgres createdb -O muteahhit muteahhit
sudo -u postgres psql -d muteahhit -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;" >/dev/null

log "Kod"
# Klasör muteahhit kullanıcısına ait; root'un git işlemleri "dubious ownership" ile reddedilmesin
git config --global --get-all safe.directory | grep -qx "$APP_DIR" || git config --global --add safe.directory "$APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --depth 1 origin "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
else
  git clone --depth 1 -b "$BRANCH" "$REPO" "$APP_DIR"
fi
id muteahhit >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin muteahhit

log "Bağımlılıklar ve derleme"
cd "$APP_DIR"
npm ci --no-audit --no-fund
npm run build
chown -R muteahhit:muteahhit "$APP_DIR"

log "Yedek (güncelleme öncesi)"
mkdir -p "$BACKUP_DIR"
sudo -u postgres pg_dump -Fc muteahhit > "$BACKUP_DIR/once-$(date +%Y%m%d-%H%M%S).dump" || true

log "Servis"
cat > /etc/systemd/system/muteahhit.service <<EOF
[Unit]
Description=Muteahhit Global Empire oyun sunucusu
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=muteahhit
WorkingDirectory=$APP_DIR/apps/api
EnvironmentFile=$ENV_FILE
ExecStart=$APP_DIR/node_modules/.bin/tsx src/main.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

# Günlük yedek: son 14 gün saklanır (oyuncu verisi kaybolmasın)
cat > /etc/cron.daily/muteahhit-yedek <<EOF
#!/bin/sh
mkdir -p $BACKUP_DIR
sudo -u postgres pg_dump -Fc muteahhit > $BACKUP_DIR/gunluk-\$(date +%Y%m%d).dump
find $BACKUP_DIR -name 'gunluk-*.dump' -mtime +14 -delete
EOF
chmod +x /etc/cron.daily/muteahhit-yedek

# GitHub'dan otomatik güncelleme: 5 dakikada bir yeni sürüm kontrolü
cat > /etc/systemd/system/muteahhit-guncelle.service <<EOF
[Unit]
Description=Muteahhit otomatik guncelleme
[Service]
Type=oneshot
ExecStart=/bin/bash $APP_DIR/infra/auto-update.sh
EOF
cat > /etc/systemd/system/muteahhit-guncelle.timer <<EOF
[Unit]
Description=Muteahhit otomatik guncelleme (5 dk)
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable muteahhit >/dev/null
systemctl enable --now muteahhit-guncelle.timer >/dev/null
systemctl restart muteahhit

if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow "$PORT"/tcp >/dev/null; fi

log "Sağlık kontrolü"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
    IP="$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
    echo -e "\n\033[1;32mMÜTEAHHİT KURULDU ✓  Adres: http://$IP:$PORT\033[0m"
    curl -fsS "http://127.0.0.1:$PORT/api/health"; echo
    if [ "${BUILD_APK:-1}" = "1" ]; then
      echo "Android APK arka planda derleniyor; günlük: /var/log/muteahhit-apk.log"
      nohup bash "$APP_DIR/infra/build-apk.sh" "http://$IP:$PORT" < /dev/null > /var/log/muteahhit-apk.log 2>&1 &
    fi
    exit 0
  fi
  sleep 2
done
echo "Sunucu açılmadı. Günlük:"; journalctl -u muteahhit -n 60 --no-pager; exit 1
