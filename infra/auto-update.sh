#!/usr/bin/env bash
# GitHub'da yeni sürüm varsa sunucuyu kendiliğinden günceller (systemd zamanlayıcısı 5 dakikada bir çalıştırır).
# Veri silinmez: güncellemeden önce yedek alınır, yalnız kod yenilenir ve yeni veritabanı göçleri uygulanır.
set -euo pipefail
APP_DIR=/opt/muteahhit
cd "$APP_DIR"
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="$APP_DIR"
git fetch -q --depth 1 origin main
LOCAL=$(git rev-parse HEAD); REMOTE=$(git rev-parse origin/main)
[ "$LOCAL" = "$REMOTE" ] && exit 0
echo "$(date -Is) güncelleme: $LOCAL -> $REMOTE"
mkdir -p /var/backups/muteahhit
sudo -u postgres pg_dump -Fc muteahhit > "/var/backups/muteahhit/guncelleme-$(date +%Y%m%d-%H%M%S).dump" || true
git reset -q --hard origin/main
npm ci --no-audit --no-fund >/dev/null
npm run build >/dev/null
chown -R muteahhit:muteahhit "$APP_DIR"
systemctl restart muteahhit
# Android kabuğu değiştiyse APK'yı yeniden derle
if git diff --name-only "$LOCAL" "$REMOTE" | grep -qE '^(mobile/|apps/web/public/icon-512.png)'; then
  URL=$(grep '^PUBLIC_URL=' /etc/muteahhit.env | cut -d= -f2-)
  nohup bash "$APP_DIR/infra/build-apk.sh" "$URL" < /dev/null > /var/log/muteahhit-apk.log 2>&1 &
fi
find /var/backups/muteahhit -name 'guncelleme-*.dump' -mtime +7 -delete
echo "$(date -Is) güncelleme tamam"
