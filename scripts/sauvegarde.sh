#!/usr/bin/env bash
#
# Sauvegarde de la base PinAI : copie locale, purge, et envoi hors machine.
#
#   /usr/local/bin/pinai-sauvegarde
#
# Une copie posée sur le disque qu'elle protège ne protège de rien. Ce script
# existe pour la deuxième moitié du travail : l'envoi ailleurs, et le cri
# quand il n'a pas eu lieu. Une sauvegarde qui échoue en silence est pire
# qu'une sauvegarde absente, parce qu'on croit l'avoir.
#
# Réglages, dans /etc/default/pinai-sauvegarde :
#
#   BASE=pinai                              nom de la base
#   DOSSIER=/var/backups/pinai              où sont écrites les copies
#   JOURS=14                                historique conservé sur place
#   DESTINATION=pinai@nas:/sauvegardes/     machine distante (rsync par ssh)
#   ALERTE_WEBHOOK_URL=https://…            la même adresse que celle de l'app
#
# DESTINATION accepte tout ce que comprend rsync : un chemin distant, ou un
# point de montage local qui vit sur un autre disque (/mnt/disque-externe).
# La clé ssh doit être celle du compte qui lance le script, sans phrase de
# passe et déjà connue de la machine distante — cron ne saura rien taper.

set -uo pipefail

if [ -r /etc/default/pinai-sauvegarde ]; then
  . /etc/default/pinai-sauvegarde
fi

BASE="${BASE:-pinai}"
DOSSIER="${DOSSIER:-/var/backups/pinai}"
JOURS="${JOURS:-14}"
DESTINATION="${DESTINATION:-}"
ALERTE_WEBHOOK_URL="${ALERTE_WEBHOOK_URL:-}"

FICHIER="$DOSSIER/$BASE-$(date +%F).sql.gz"

# Prévient là où quelqu'un regarde. Sans webhook, la ligne reste dans la
# sortie de cron, qui part par courrier local à root.
alerte() {
  printf 'pinai-sauvegarde : %s\n' "$1" >&2
  if [ -z "$ALERTE_WEBHOOK_URL" ]; then
    return 0
  fi
  local texte="PinAI - SAUVEGARDE - $1"
  # « text » pour Slack, « content » pour Discord : chacun ignore la clé de
  # l'autre, une seule requête sert donc les deux.
  curl -sS -m 10 -X POST -H 'Content-Type: application/json' \
    -d "{\"text\":\"$texte\",\"content\":\"$texte\"}" \
    "$ALERTE_WEBHOOK_URL" >/dev/null 2>&1 || true
}

# pg_dump tourne sous le compte postgres. En root on y passe, sous postgres on
# y est déjà, ailleurs on tente sa chance avec les droits qu'on a.
vidage() {
  if [ "$(id -un)" = "postgres" ]; then
    pg_dump "$BASE"
  elif [ "$(id -u)" -eq 0 ]; then
    runuser -u postgres -- pg_dump "$BASE"
  else
    pg_dump "$BASE"
  fi
}

if ! mkdir -p "$DOSSIER"; then
  alerte "dossier $DOSSIER impossible à créer"
  exit 1
fi

# On écrit à côté, puis on renomme : interrompu en cours de route, un fichier
# à demi écrit porterait le nom d'une sauvegarde valide.
PARTIEL="$FICHIER.partiel"
if ! vidage | gzip > "$PARTIEL"; then
  rm -f "$PARTIEL"
  alerte "pg_dump a échoué sur la base $BASE"
  exit 1
fi

if ! gzip -t "$PARTIEL" 2>/dev/null; then
  rm -f "$PARTIEL"
  alerte "l'archive écrite est illisible"
  exit 1
fi

# Une base vidée par erreur produit un dump minuscule mais valide. Le seuil ne
# vaut pas contrôle du contenu ; il attrape le cas grossier.
TAILLE=$(stat -c %s "$PARTIEL" 2>/dev/null || echo 0)
if [ "$TAILLE" -lt 1024 ]; then
  rm -f "$PARTIEL"
  alerte "l'archive fait $TAILLE octets : la base est-elle vide ?"
  exit 1
fi

mv -f "$PARTIEL" "$FICHIER"
chmod 600 "$FICHIER"

find "$DOSSIER" -name "$BASE-*.sql.gz" -mtime "+$JOURS" -delete 2>/dev/null

# ─── Hors de la machine ─────────────────────────────────────────────────────

if [ -z "$DESTINATION" ]; then
  printf "pinai-sauvegarde : %s écrit, mais sans DESTINATION cette copie reste sur le disque qu'elle protège.\n" \
    "$FICHIER" >&2
  exit 0
fi

if ! command -v rsync >/dev/null; then
  alerte "rsync est absent : la copie hors machine n'a pas eu lieu"
  exit 1
fi

if ! rsync -a --timeout=120 "$FICHIER" "$DESTINATION"; then
  alerte "copie vers $DESTINATION impossible, la sauvegarde reste sur la machine"
  exit 1
fi

printf 'pinai-sauvegarde : %s copié vers %s\n' "$FICHIER" "$DESTINATION"
