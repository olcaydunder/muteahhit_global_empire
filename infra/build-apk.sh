#!/usr/bin/env bash
# Android APK'sını doğrudan VPS üzerinde derler (GitHub Actions gerekmez).
# Java 21 + Android komut satırı araçlarını /opt/android-sdk altına kurar, Capacitor kabuğunu derler
# ve sonucu /opt/muteahhit-apk/Muteahhit.apk olarak bırakır. Oyun sunucusu bunu /indir/Muteahhit.apk adresinden verir.
# Kullanım (root): bash /opt/muteahhit/infra/build-apk.sh http://SUNUCU_IP:8090
set -euo pipefail
GAME_URL="${1:-${PUBLIC_URL:-}}"
[ -n "$GAME_URL" ] || { echo "Oyun adresi gerekli: build-apk.sh http://IP:8090"; exit 1; }
# Derleme uzun sürer; güncelleme servisi bittiğinde systemd, o servisin başlattığı arka plan süreçlerini sonlandırır.
# Bu yüzden derleme kendi geçici systemd biriminde yeniden başlatılır (güncelleme servisinden bağımsız çalışır).
if [ -z "${MGE_APK_DETACHED:-}" ] && [ "$(id -u)" = "0" ] && command -v systemd-run >/dev/null 2>&1; then
  if systemd-run --quiet --collect --unit=muteahhit-apk-derleme --setenv=MGE_APK_DETACHED=1 --setenv=HOME=/root /bin/bash "$(readlink -f "$0")" "$GAME_URL"; then
    echo "APK derlemesi arka planda başlatıldı (systemd birimi: muteahhit-apk-derleme)"
  else
    echo "APK derlemesi başlatılamadı (zaten sürüyor olabilir)"
  fi
  exit 0
fi
APP_DIR=/opt/muteahhit
SDK=/opt/android-sdk
OUT=/opt/muteahhit-apk
WORK=/opt/muteahhit-apk/build
export DEBIAN_FRONTEND=noninteractive
# Derleme çıktısı oyun sunucusunun okuyabildiği yere de yazılır (durum /api/app-info üzerinden izlenir)
mkdir -p "$OUT"
LOG="$OUT/derleme.log"
: > "$LOG"; chmod 644 "$LOG"
exec > >(tee -a "$LOG") 2>&1
echo "$(date -Is) derleme başladı: $GAME_URL"
trap 'echo "$(date -Is) DERLEME HATASI (satır $LINENO, kod $?)"' ERR

echo "==> Java 21 ve araçlar"
apt-get install -y openjdk-21-jdk-headless unzip imagemagick >/dev/null
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(which javac)")")")"

if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "==> Android komut satırı araçları"
  mkdir -p "$SDK/cmdline-tools"
  curl -fsSL -o /tmp/cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  rm -rf "$SDK/cmdline-tools/latest" /tmp/cmdline-tools
  unzip -q /tmp/cmdtools.zip -d /tmp
  mv /tmp/cmdline-tools "$SDK/cmdline-tools/latest"
fi
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK" PATH="$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$PATH"
yes | sdkmanager --licenses >/dev/null || true
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0" >/dev/null

# Bir uygulama türünü derler. Kullanım: build_variant <klasör> <uygulama kimliği> <ad> <açılış adresi> <çıktı dosyası> <yön: landscape|free> <simge renk kaydırma>
build_variant() {
  local W="$1" APPID="$2" NAME="$3" URL="$4" OUTFILE="$5" ORIENT="$6" HUE="$7"
  echo "==> Capacitor kabuğu: $NAME"
  rm -rf "$W" && mkdir -p "$W" "$OUT"
  cp -r "$APP_DIR/mobile/." "$W/"
  cd "$W"
  sed -i "s#__GAME_URL__#${URL}#" capacitor.config.json
  sed -i "s#\"appId\": \"[^\"]*\"#\"appId\": \"${APPID}\"#; s#\"appName\": \"[^\"]*\"#\"appName\": \"${NAME}\"#" capacitor.config.json
  npm install --no-audit --no-fund >/dev/null
  npx cap add android >/dev/null
  npx cap sync android >/dev/null

  echo "==> Ekran yönü, simge, ağ ayarı"
  local M=android/app/src/main/AndroidManifest.xml
  if [ "$ORIENT" = "landscape" ]; then sed -i 's#<activity#<activity android:screenOrientation="sensorLandscape"#' $M; fi
  sed -i 's#<application#<application android:usesCleartextTraffic="true"#' $M
  rm -rf android/app/src/main/res/mipmap-anydpi-v26
  for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
    n=${d%%:*}; s=${d##*:}
    mkdir -p android/app/src/main/res/mipmap-$n
    convert "$APP_DIR/apps/web/public/icon-512.png" -modulate 100,100,"$HUE" -resize ${s}x${s} android/app/src/main/res/mipmap-$n/ic_launcher.png
    cp android/app/src/main/res/mipmap-$n/ic_launcher.png android/app/src/main/res/mipmap-$n/ic_launcher_round.png
    cp android/app/src/main/res/mipmap-$n/ic_launcher.png android/app/src/main/res/mipmap-$n/ic_launcher_foreground.png
  done

  echo "==> APK derleniyor: $NAME (ilk seferde 5-10 dakika sürebilir)"
  cd android
  chmod +x gradlew
  ./gradlew assembleDebug --no-daemon -q < /dev/null
  cp app/build/outputs/apk/debug/app-debug.apk "$OUT/$OUTFILE.yeni"
  chmod 644 "$OUT/$OUTFILE.yeni"
  mv -f "$OUT/$OUTFILE.yeni" "$OUT/$OUTFILE"
  echo "APK HAZIR ✓  İndirme: ${GAME_URL%/}/indir/$OUTFILE"
}

build_variant "$WORK" com.muteahhit.globalempire "Müteahhit" "$GAME_URL" Muteahhit.apk landscape 100
# Yönetici uygulaması: aynı sunucunun /yonetim adresini açar (dikey/yatay serbest, ayrı simge rengi). Oyun APK'sı hazır olduktan sonra derlenir;
# hata verirse oyun uygulaması etkilenmez.
build_variant "$OUT/build-yonetim" com.muteahhit.yonetim "Müteahhit Yönetim" "${GAME_URL%/}/yonetim" MuteahhitYonetim.apk free 35 || echo "Yönetici uygulaması derlenemedi (oyun uygulaması hazır)"
echo "$(date -Is) derleme bitti"
