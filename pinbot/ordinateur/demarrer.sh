#!/usr/bin/env bash
# Démarrage de l'ordinateur de PinBot (PID 1 du conteneur).
#
# Écran virtuel 1280×800, gestionnaire de fenêtres, et deux serveurs VNC sur
# la boucle locale : l'un en lecture seule (ce que l'utilisateur regarde),
# l'autre qui accepte clavier et souris (la prise en main). websockify les
# expose sur 6080 ; la passerelle d'écran de PinAI choisit lequel, selon le
# jeton qu'elle a vérifié. Adapté du start.sh de Rakazo (Apache-2.0).
set -uo pipefail

export DISPLAY=:1
mkdir -p "$HOME/Documents" /tmp/pinbot /tmp/fluxbox/.fluxbox
cd "$HOME"

ARRET=0
arreter() {
  ARRET=1
  # Chromium enregistre sa session en partant : on le laisse fermer proprement.
  pkill -TERM -f chromium 2>/dev/null || true
  sleep 1
  kill -TERM -- -1 2>/dev/null || true
  exit 0
}
# PID 1 ignore SIGTERM sans gestionnaire : `docker stop` attendrait dix
# secondes à chaque mise en veille.
trap arreter TERM INT

rm -f /tmp/.X1-lock /tmp/.X11-unix/X1
Xvfb :1 -screen 0 1280x800x24 -ac +extension RANDR -noreset >/tmp/pinbot/xvfb.log 2>&1 &
XVFB=$!
for _ in $(seq 1 100); do
  xdpyinfo -display :1 >/dev/null 2>&1 && break
  sleep 0.1
done

eval "$(dbus-launch --sh-syntax)" || true
xsetroot -solid "#131312" || true
cp /etc/pinbot/fluxbox-init /tmp/fluxbox/.fluxbox/init
HOME=/tmp/fluxbox fluxbox -rc /tmp/fluxbox/.fluxbox/init >/tmp/pinbot/fluxbox.log 2>&1 &

x11vnc -display :1 -forever -shared -viewonly -nopw -listen 127.0.0.1 -rfbport 5900 -xkb -ncache 0 -quiet >/tmp/pinbot/vnc-vue.log 2>&1 &
x11vnc -display :1 -forever -shared -nopw -listen 127.0.0.1 -rfbport 5901 -xkb -ncache 0 -quiet >/tmp/pinbot/vnc-controle.log 2>&1 &

# Les deux cibles, nommées : la passerelle impose l'une ou l'autre.
printf 'vue: 127.0.0.1:5900\ncontrole: 127.0.0.1:5901\n' > /tmp/pinbot/cibles
websockify --heartbeat=30 --web=/usr/share/novnc --token-plugin=TokenFile \
  --token-source=/tmp/pinbot/cibles 0.0.0.0:6080 >/tmp/pinbot/websockify.log 2>&1 &

# Le navigateur s'ouvre d'emblée : c'est ce que le bot et l'utilisateur
# cherchent en premier sur l'écran.
pinbot-navigateur about:blank >/tmp/pinbot/navigateur.log 2>&1 &

wait "$XVFB"
[ "$ARRET" -eq 1 ] && exit 0
echo "Xvfb s'est arrêté" >&2
exit 1
