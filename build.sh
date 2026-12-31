#!/usr/bin/env bash
# Fabrique l'appli sans outil tiers : aapt2, javac, d8. Le resultat n'est pas signe.
set -euo pipefail
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | sort -V | tail -1); J=$(ls -d "$ANDROID_HOME"/platforms/android-3[5-9] | sort -V | head -1)/android.jar
rm -rf out; mkdir -p out/gen out/cls out/dex
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link -I "$J" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 35 -A assets --java out/gen -o out/base.apk out/res.zip
javac -nowarn -source 11 -target 11 -classpath "$J" -d out/cls $(find src out/gen -name '*.java')
"$BT/d8" --release --lib "$J" --min-api 26 --output out/dex $(find out/cls -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 out/base.apk out/bulle-non-signee.apk
cp "$BT/lib/apksigner.jar" out/; ls -l out
