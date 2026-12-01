#!/usr/bin/env bash
# Android APK'sını doğrudan VPS üzerinde derler (GitHub Actions gerekmez).
# Java 21 + Android komut satırı araçlarını /opt/android-sdk altına kurar, Capacitor kabuğunu derler
# ve sonucu /opt/muteahhit-apk/Muteahhit.apk olarak bırakır. Oyun sunucusu bunu /indir/Muteahhit.apk adresinden verir.
# Kullanım (root): bash /opt/muteahhit/infra/build-apk.sh http://SUNUCU_IP:8090
set -euo pipefail
GAME_URL="${1:-${PUBLIC_URL:-}}"
[ -n "$GAME_URL" ] || { echo "Oyun adresi gerekli: build-apk.sh http://IP:8090"; exit 1; }
APP_DIR=/opt/muteahhit
SDK=/opt/android-sdk
OUT=/opt/muteahhit-apk
WORK=/opt/muteahhit-apk/build
export DEBIAN_FRONTEND=noninteractive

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

echo "==> Capacitor kabuğu"
rm -rf "$WORK" && mkdir -p "$WORK" "$OUT"
cp -r "$APP_DIR/mobile/." "$WORK/"
cd "$WORK"
sed -i "s#__GAME_URL__#${GAME_URL}#" capacitor.config.json
npm install --no-audit --no-fund >/dev/null
npx cap add android >/dev/null
npx cap sync android >/dev/null

echo "==> Yatay ekran, simge, ağ ayarı"
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<activity#<activity android:screenOrientation="sensorLandscape"#' $M
sed -i 's#<application#<application android:usesCleartextTraffic="true"#' $M
rm -rf android/app/src/main/res/mipmap-anydpi-v26
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  n=${d%%:*}; s=${d##*:}
  mkdir -p android/app/src/main/res/mipmap-$n
  convert "$APP_DIR/apps/web/public/icon-512.png" -resize ${s}x${s} android/app/src/main/res/mipmap-$n/ic_launcher.png
  cp android/app/src/main/res/mipmap-$n/ic_launcher.png android/app/src/main/res/mipmap-$n/ic_launcher_round.png
  cp android/app/src/main/res/mipmap-$n/ic_launcher.png android/app/src/main/res/mipmap-$n/ic_launcher_foreground.png
done

echo "==> APK derleniyor (ilk seferde 5-10 dakika sürebilir)"
cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon -q < /dev/null
cp app/build/outputs/apk/debug/app-debug.apk "$OUT/Muteahhit.apk"
chmod 644 "$OUT/Muteahhit.apk"
echo "APK HAZIR ✓  İndirme: ${GAME_URL%/}/indir/Muteahhit.apk"
