#!/usr/bin/env bash
#
# Restaure une sauvegarde PinAI dans une base.
#
#   ./scripts/restaure.sh /var/backups/pinai/pinai-2026-09-02.sql.gz
#   ./scripts/restaure.sh <archive> pinai_essai      # ailleurs que sur la vraie
#
# Une sauvegarde jamais restaurée n'est qu'une supposition. Le deuxième
# argument existe pour lever le doute sans risque : on restaure dans une base
# d'essai, on regarde, on la jette. À faire au moins une fois, puis après
# chaque changement de machine.
#
# Sans deuxième argument, la base visée est « pinai » — c'est-à-dire celle qui
# sert. Le script demande alors confirmation, parce qu'il l'écrase.

set -euo pipefail

ARCHIVE="${1:-}"
CIBLE="${2:-pinai}"

if [ -z "$ARCHIVE" ]; then
  printf 'Usage : %s <archive.sql.gz> [base]\n' "$0" >&2
  exit 1
fi

if [ ! -r "$ARCHIVE" ]; then
  printf 'Archive introuvable ou illisible : %s\n' "$ARCHIVE" >&2
  exit 1
fi

if ! gzip -t "$ARCHIVE" 2>/dev/null; then
  printf "Archive corrompue : %s\n" "$ARCHIVE" >&2
  exit 1
fi

# Comme dans le script d'installation : root passe par runuser, postgres est
# déjà au bon endroit.
psql_postgres() {
  if [ "$(id -un)" = "postgres" ]; then
    psql "$@"
  elif [ "$(id -u)" -eq 0 ]; then
    runuser -u postgres -- psql "$@"
  else
    sudo -u postgres psql "$@"
  fi
}

EXISTE=$(psql_postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$CIBLE'" postgres || echo "")

if [ "$EXISTE" = "1" ]; then
  printf "\nLa base « %s » existe et va être écrasée.\n" "$CIBLE"
  printf "Tapez le nom de la base pour confirmer : "
  read -r REPONSE
  if [ "$REPONSE" != "$CIBLE" ]; then
    printf 'Annulé.\n' >&2
    exit 1
  fi
  psql_postgres -c "DROP DATABASE \"$CIBLE\"" postgres
fi

psql_postgres -c "CREATE DATABASE \"$CIBLE\" OWNER pinai" postgres

# ON_ERROR_STOP : sans lui, psql avale les erreurs une à une et rend la main
# avec une base à moitié remplie, l'air satisfait.
gunzip -c "$ARCHIVE" | psql_postgres -v ON_ERROR_STOP=1 -q "$CIBLE"

printf "\nRestauré dans « %s ».\n" "$CIBLE"
printf "Vérifiez avant de conclure :\n"
printf "  psql %s -c 'SELECT count(*) FROM users'\n" "$CIBLE"
printf "  psql %s -c 'SELECT count(*) FROM messages'\n" "$CIBLE"
if [ "$CIBLE" != "pinai" ]; then
  printf "\nBase d'essai : jetez-la quand vous avez regardé.\n"
  printf "  dropdb %s\n" "$CIBLE"
fi
