#!/usr/bin/env bash
# Essai sur un telephone virtuel, avec une signature jetable.
set -uxo pipefail
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | sort -V | tail -1); mkdir -p out/vues
keytool -genkeypair -keystore out/e.jks -storepass essai123 -alias e -keyalg RSA -validity 9 -dname CN=essai
cp out/bulle-non-signee.apk out/e0.apk; mkdir -p out/m/assets; python3 -c "h=open('assets/bulle.html').read();f=open('essai-faux.html').read();open('out/m/assets/bulle.html','w').write(h.replace('<script>',f+'<script>',1))"; (cd out/m && zip -q ../e0.apk assets/bulle.html); "$BT/zipalign" -f -p 4 out/e0.apk out/e1.apk
"$BT/apksigner" sign --ks out/e.jks --ks-pass pass:essai123 --out out/essai.apk out/e1.apk
A=fr.boussole.bulle; adb install -r out/essai.apk; adb logcat -c
v(){ adb exec-out screencap -p > "out/vues/$1.png"; }
adb shell am start -n $A/.MainActivity; sleep 5; v 1
adb shell am start -a android.intent.action.VIEW -d boussole://lier --es u https://exemple.invalid/ --es t essai $A; sleep 3; v 2
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb pull /sdcard/u.xml out/vues/u.xml
B=$(python3 -c "import re;s=open('out/vues/u.xml').read();m=re.search(r'text=\"Relier\"[^>]*android:id/button1[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s,re.I) or re.search(r'android:id/button1[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);a=list(map(int,m.groups()));print((a[0]+a[2])//2,(a[1]+a[3])//2)")
adb shell input tap $B; sleep 1
adb shell appops set $A SYSTEM_ALERT_WINDOW allow; adb shell pm grant $A android.permission.POST_NOTIFICATIONS
adb shell am start -n $A/.MainActivity; sleep 2; v 3
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb pull /sdcard/u.xml out/vues/u2.xml
B=$(python3 -c "import re;s=open('out/vues/u2.xml').read();m=re.search(r'text=\"Afficher la bulle\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);a=list(map(int,m.groups()));print((a[0]+a[2])//2,(a[1]+a[3])//2)")
adb shell input tap $B; sleep 8; adb shell input keyevent HOME; sleep 5; v 4
S=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${S%x*}; H=${S#*x}; D=$(adb shell wm density | grep -o '[0-9]*' | tail -1)
ETH=192; N2=443; FX=319
dpx(){ echo $(($1*D/160)); }
# la bulle est collee a droite : son logo est a 31 points du bord. On la pose en haut a gauche
adb shell input swipe $((W-$(dpx 31))) $((3*(H-$(dpx 84))/10+$(dpx 30))) $((W/4)) $((H/6)) 700; sleep 2; v 5
adb shell input tap $((W/4)) $((H/6)); sleep 4; v 6
adb shell am start -a android.intent.action.DIAL; sleep 4; v 7
OX=$(dpx 8); OY=$((H/6+$(dpx 86)))
touche(){ adb shell input tap $((OX+$(dpx $1))) $((OY+$(dpx $2))); }
tenir(){ adb shell input swipe $((OX+$(dpx $1))) $((OY+$(dpx $2))) $((OX+$(dpx $1))) $((OY+$(dpx $2))) 700; }
# trop court : rien ne part ; puis ZEC, puis ETH du bot, puis un seul des deux trades BTC
touche 234 159; sleep 1; v 8; sleep 3
tenir 234 159; sleep 1; v 9; sleep 7
tenir 234 $ETH; sleep 9
touche 66 106; sleep 2; v 17; tenir 134 $N2; sleep 2; v 18; sleep 6; touche 66 106; sleep 1
touche 123 25; sleep 1; v 19; sleep 3; touche 123 25; sleep 4
touche 162 25; sleep 2; v 20
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 4; v 10; adb shell settings put system user_rotation 0; sleep 3; v 14
touche $FX 35; sleep 2; v 15; adb shell input tap $((W/4)) $((H/6)); sleep 2; v 16; touche $FX 35; sleep 1
sleep 20; v 11
adb shell input swipe $((W/4)) $((H/6)) $((W/2)) $((H-$(dpx 96))) 1500 & sleep 1; v 12; wait; sleep 2; v 13
adb shell dumpsys activity services $A | grep -c BubbleService > out/vues/service.txt; adb logcat -d | grep -E "AndroidRuntime|FATAL|ESSAI|$A" | tail -120 > out/vues/journal.txt; true
