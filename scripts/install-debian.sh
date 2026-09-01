#!/usr/bin/env bash
#
# Installe PinAI sur une Debian, de zéro à un service qui tourne.
#
#   git clone … /opt/pinai && cd /opt/pinai
#   ./scripts/install-debian.sh
#
# À lancer avec votre compte habituel, PAS en root : l'application tournera
# sous ce compte, et le script appelle `sudo` uniquement pour ce qui l'exige
# (paquets, Postgres, nginx, cron). Un `sudo ./install-debian.sh` ferait
# tourner Next en root et déposerait un .env lisible par root seul : le script
# refuse donc de démarrer dans ce cas.
#
# Il est réentrant : relancé, il ne recrée pas ce qui existe déjà et ne touche
# ni à votre .env ni à votre base sans le demander. Chaque étape annonce ce
# qu'elle fait.
#
# Réglages, tous facultatifs :
#   DOMAINE=ai.pinstudio.ch  ADMIN=contact@pinstudio.ch  PORT=3000
#   SANS_TLS=1     n'appelle pas certbot (utile si le DNS ne pointe pas encore)
#   SANS_NGINX=1   ne configure pas de reverse proxy

set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DOMAINE="${DOMAINE:-ai.pinstudio.ch}"
ADMIN="${ADMIN:-contact@pinstudio.ch}"
PORT="${PORT:-3000}"
BASE="${BASE:-pinai}"
ROLE="${ROLE:-pinai}"
NODE_MAJEUR=22

titre() { printf '\n\033[1m── %s\033[0m\n' "$*"; }
info() { printf '   %s\n' "$*"; }
souci() { printf '\033[33m   ! %s\033[0m\n' "$*"; }
fatal() {
  printf '\033[31m\nArrêt : %s\033[0m\n' "$*" >&2
  exit 1
}

# ─── Vérifications ──────────────────────────────────────────────────────────

[[ $EUID -ne 0 ]] || fatal "ne lancez pas ce script en root. Utilisez votre compte : il appellera sudo lui-même."
[[ -f /etc/debian_version ]] || souci "ce script vise Debian ; sur une autre distribution, les paquets diffèrent."
[[ -f "$RACINE/package.json" ]] || fatal "$RACINE ne ressemble pas à la racine du dépôt."
command -v sudo >/dev/null || fatal "sudo est absent. Installez-le, ou lancez les commandes à la main."

titre "Droits"
sudo -v || fatal "sudo refusé."
info "ok"

# ─── Paquets ────────────────────────────────────────────────────────────────

titre "Paquets système"
sudo apt-get update -qq
if [[ -n "${SANS_NGINX:-}" ]]; then
  PAQUETS=(postgresql curl ca-certificates gnupg git)
else
  PAQUETS=(postgresql nginx certbot python3-certbot-nginx curl ca-certificates gnupg git)
fi
sudo apt-get install -y -qq "${PAQUETS[@]}"
info "installés : ${PAQUETS[*]}"

# Node vient de NodeSource : celui des dépôts Debian traîne plusieurs majeures
# en retard, et Next 16 ne démarre pas dessus. Le script d'installation est
# téléchargé dans un fichier puis lu, plutôt que tubé directement dans bash.
titre "Node.js $NODE_MAJEUR"
if command -v node >/dev/null && [[ "$(node -v | cut -c2- | cut -d. -f1)" -ge $NODE_MAJEUR ]]; then
  info "déjà présent : $(node -v)"
else
  DEPOT="$(mktemp)"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJEUR}.x" -o "$DEPOT"
  sudo -E bash "$DEPOT"
  rm -f "$DEPOT"
  sudo apt-get install -y -qq nodejs
  info "installé : $(node -v)"
fi

command -v pm2 >/dev/null || {
  sudo npm install -g pm2 >/dev/null
  info "pm2 installé"
}

# ─── Base de données ────────────────────────────────────────────────────────

titre "Postgres"
sudo systemctl enable --now postgresql >/dev/null

existe() { sudo -u postgres psql -tAc "$1" | grep -q 1; }

if existe "SELECT 1 FROM pg_roles WHERE rolname='$ROLE'"; then
  info "le rôle « $ROLE » existe déjà, mot de passe inchangé"
  MDP=""
else
  # Hexadécimal : rien à échapper dans une URL de connexion.
  MDP="$(openssl rand -hex 24)"
  sudo -u postgres psql -qc "CREATE ROLE $ROLE LOGIN PASSWORD '$MDP'" >/dev/null
  info "rôle « $ROLE » créé"
fi

if existe "SELECT 1 FROM pg_database WHERE datname='$BASE'"; then
  info "la base « $BASE » existe déjà"
else
  sudo -u postgres createdb --owner="$ROLE" "$BASE"
  info "base « $BASE » créée"
fi

# Postgres n'écoute que la boucle locale par défaut sous Debian. On le vérifie
# plutôt que de le supposer : une base ouverte sur l'extérieur avec un mot de
# passe généré ici serait une mauvaise surprise.
if sudo -u postgres psql -tAc "SHOW listen_addresses" | grep -qv '^localhost$'; then
  souci "Postgres n'écoute pas que sur localhost. Vérifiez listen_addresses dans postgresql.conf."
fi

# ─── .env ───────────────────────────────────────────────────────────────────

titre "Configuration (.env)"
ENV="$RACINE/.env"

demander() { # nom, description, secret ?
  local valeur=""
  if [[ -n "${!1:-}" ]]; then
    printf '%s' "${!1}"
    return
  fi
  # Les questions passent par le terminal et non par l'entrée standard, qui
  # est prise par la substitution de commande. Sans terminal — installation
  # pilotée par un outil — la valeur reste vide et s'ajoutera dans .env plus
  # tard. Un « -r /dev/tty » ne suffit pas : le fichier peut exister sans être
  # ouvrable. On tente donc l'ouverture.
  if ! { exec 3<>/dev/tty; } 2>/dev/null; then
    printf ''
    return
  fi
  if [[ "${3:-}" == "secret" ]]; then
    read -r -s -u 3 -p "   $2 (Entrée pour laisser vide) : " valeur || valeur=""
    echo >&2
  else
    read -r -u 3 -p "   $2 (Entrée pour laisser vide) : " valeur || valeur=""
  fi
  exec 3>&-
  printf '%s' "$valeur"
}

if [[ -f "$ENV" ]]; then
  info "$ENV existe déjà : il est laissé tel quel."
  souci "vérifiez que DATABASE_URL, AUTH_SECRET et AUTH_URL y sont corrects."
  if [[ -n "$MDP" ]]; then
    souci "le mot de passe Postgres qui vient d'être créé est : $MDP"
  fi
else
  [[ -n "$MDP" ]] || fatal "le rôle Postgres existait déjà mais il n'y a pas de .env : son mot de passe est inconnu. Redéfinissez-le avec « sudo -u postgres psql -c \"ALTER ROLE $ROLE PASSWORD '…'\" » puis écrivez le .env à la main."

  info "Ces valeurs peuvent rester vides : l'application démarre sans, avec les"
  info "fonctions correspondantes désactivées. Elles s'ajoutent plus tard."
  CLE_OR="$(demander OPENROUTER_API_KEY 'Clé OpenRouter' secret)"
  SMTP_U="$(demander SMTP_USER 'Identifiant SMTP2GO')"
  SMTP_P="$(demander SMTP_PASSWORD 'Mot de passe SMTP2GO' secret)"
  STRIPE_K="$(demander STRIPE_SECRET_KEY 'Clé secrète Stripe' secret)"
  STRIPE_W="$(demander STRIPE_WEBHOOK_SECRET 'Secret du webhook Stripe' secret)"

  umask 077
  cat >"$ENV" <<EOF
# Écrit par scripts/install-debian.sh le $(date +%F).
# Ce fichier contient des secrets : il n'est lisible que par $(id -un).

DATABASE_URL="postgresql://$ROLE:$MDP@127.0.0.1:5432/$BASE?sslmode=disable"

AUTH_SECRET="$(openssl rand -base64 32)"
AUTH_URL="https://$DOMAINE"
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""

OPENROUTER_API_KEY="$CLE_OR"
OPENROUTER_MODEL="z-ai/glm-5.3-flash"
OPENROUTER_UTILITY_MODEL=""
OPENROUTER_BASE_URL="https://openrouter.ai/api/v1"

NEXT_PUBLIC_APP_URL="https://$DOMAINE"
MONTHLY_TOKEN_QUOTA="2000000"

DATABASE_POOL_MAX="10"
DATABASE_POOL_IDLE_MS="10000"
DATABASE_POOL_CONNECT_MS="10000"

SMTP_HOST="mail.smtp2go.com"
SMTP_PORT="2525"
SMTP_USER="$SMTP_U"
SMTP_PASSWORD="$SMTP_P"
SMTP_FROM="PinAI <noreply@pinstudio.ch>"

STRIPE_SECRET_KEY="$STRIPE_K"
STRIPE_WEBHOOK_SECRET="$STRIPE_W"
EOF
  umask 022
  chmod 600 "$ENV"
  info "$ENV écrit (600)"
fi

# ─── Application ────────────────────────────────────────────────────────────

titre "Dépendances et build"
cd "$RACINE"
npm ci
npm run db:deploy
npm run db:seed
npm run build
mkdir -p logs
info "build terminé"

titre "Service"
export PORT
if pm2 describe pinai >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --update-env
  info "service rechargé"
else
  pm2 start ecosystem.config.cjs
  info "service démarré"
fi
pm2 save >/dev/null
sudo env PATH="$PATH" pm2 startup systemd -u "$(id -un)" --hp "$HOME" >/dev/null
info "relance au démarrage de la machine : activée"

# ─── Reverse proxy ──────────────────────────────────────────────────────────

if [[ -z "${SANS_NGINX:-}" ]]; then
  titre "nginx"
  SITE=/etc/nginx/sites-available/pinai
  sudo tee "$SITE" >/dev/null <<EOF
server {
  listen 80;
  server_name $DOMAINE;

  # Une réponse du chat arrive par morceaux : la mise en tampon la retiendrait
  # jusqu'au dernier octet, et l'utilisateur verrait un écran figé.
  location / {
    proxy_pass http://127.0.0.1:$PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_buffering off;
    proxy_read_timeout 300s;
  }

  # Une image jointe part en base64 dans le corps de la requête.
  client_max_body_size 20m;
}
EOF
  sudo ln -sf "$SITE" /etc/nginx/sites-enabled/pinai
  if [[ -e /etc/nginx/sites-enabled/default ]]; then
    sudo rm -f /etc/nginx/sites-enabled/default
    info "site nginx par défaut désactivé (le fichier reste dans sites-available)"
  fi
  sudo nginx -t >/dev/null && sudo systemctl reload nginx
  info "site servi sur http://$DOMAINE"

  if [[ -z "${SANS_TLS:-}" ]]; then
    titre "Certificat TLS"
    if getent hosts "$DOMAINE" >/dev/null; then
      sudo certbot --nginx -d "$DOMAINE" --agree-tos -m "$ADMIN" --redirect -n \
        && info "https://$DOMAINE actif, renouvellement automatique" \
        || souci "certbot a échoué. Relancez-le une fois le port 80 joignable depuis l'extérieur."
    else
      souci "$DOMAINE ne résout pas encore. Faites pointer le DNS, puis : sudo certbot --nginx -d $DOMAINE"
    fi
  fi
fi

# ─── Sauvegardes ────────────────────────────────────────────────────────────

titre "Sauvegarde quotidienne"
sudo install -d -m 700 -o postgres -g postgres /var/backups/pinai
sudo tee /etc/cron.d/pinai-sauvegarde >/dev/null <<EOF
# Copie de la base à 3 h 20, quatorze jours d'historique.
20 3 * * * postgres pg_dump $BASE | gzip > /var/backups/pinai/$BASE-\$(date +\%F).sql.gz
40 3 * * * root find /var/backups/pinai -name '*.sql.gz' -mtime +14 -delete
EOF
info "vers /var/backups/pinai, 14 jours conservés"
souci "ces copies sont sur le disque qu'elles protègent. Ajoutez un envoi vers une autre machine."

# ─── Fin ────────────────────────────────────────────────────────────────────

titre "Terminé"
cat <<EOF

   L'application tourne sur http://127.0.0.1:$PORT, servie sur $DOMAINE.

   Il reste à faire, une fois votre compte créé sur le site :

     npm run admin:grant -- votre@adresse.ch      # ouvre /admin

   Utile au quotidien :

     pm2 logs pinai            les journaux
     pm2 reload pinai          après un « git pull && npm ci && npm run build »
     pm2 monit                 mémoire et processeur

EOF
if ! grep -qE '^OPENROUTER_API_KEY="..+"' "$ENV"; then
  souci "OPENROUTER_API_KEY est vide dans .env : le chat renverra une erreur tant que la clé n'y figure pas."
fi
