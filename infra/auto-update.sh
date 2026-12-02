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
# Oyun sırrı yoksa bir kez üret (sunucu kalıcı dosya yedeğine de sahiptir)
grep -q '^GAME_SECRET=' /etc/muteahhit.env || echo "GAME_SECRET=$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 64)" >> /etc/muteahhit.env
systemctl restart muteahhit
# Android kabuğu değiştiyse APK'ları yeniden derle (derleme kendi systemd biriminde sürer; bu betik beklemez).
# Adres: ortam dosyasındaki PUBLIC_URL, yoksa mobile/oyun-adresi.txt. Bu adım hata verse de güncelleme tamamlanmış sayılır.
CHANGED=$(git diff --name-only "$LOCAL" "$REMOTE" 2>/dev/null | grep -cE '^(mobile/|infra/build-apk.sh|apps/web/public/icon-512.png)' || true)
URL=$(grep '^PUBLIC_URL=' /etc/muteahhit.env 2>/dev/null | cut -d= -f2- || true)
[ -n "$URL" ] || URL=$(head -n1 "$APP_DIR/mobile/oyun-adresi.txt" 2>/dev/null | tr -d '[:space:]' || true)
mkdir -p /opt/muteahhit-apk
echo "$(date -Is) apk denetimi: degisen=${CHANGED:-0} adres=${URL:-yok}" >> /opt/muteahhit-apk/tetik.log || true
if [ "${CHANGED:-0}" != "0" ] && [ -n "$URL" ]; then
  bash "$APP_DIR/infra/build-apk.sh" "$URL" >> /opt/muteahhit-apk/tetik.log 2>&1 || echo "$(date -Is) apk derlemesi başlatılamadı" >> /opt/muteahhit-apk/tetik.log
fi
find /var/backups/muteahhit -name 'guncelleme-*.dump' -mtime +7 -delete
echo "$(date -Is) güncelleme tamam"
