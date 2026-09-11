#!/usr/bin/env bash
#
# Installe PinAI sur une Debian, de zéro à un service qui tourne.
#
#   git clone … /opt/pinai && cd /opt/pinai
#   ./scripts/install-debian.sh          # avec votre compte
#   sudo ./scripts/install-debian.sh     # ou en root
#
# Les deux fonctionnent. Ce qui change, c'est le compte sous lequel
# l'application tournera :
#
#   lancé sans root              → votre compte
#   lancé avec sudo              → le compte qui a appelé sudo
#   lancé depuis un shell root   → root
#
# COMPTE=… impose le compte quoi qu'il arrive. Faire tourner Next en root
# fonctionne ; le script le signale sans vous en empêcher.
#
# Il est réentrant : relancé, il ne recrée pas ce qui existe déjà et ne touche
# ni à votre .env ni à votre base sans le demander. Chaque étape annonce ce
# qu'elle fait.
#
# Le reverse proxy et les certificats sont gérés par NPMplus, sur une autre
# machine : le script n'installe donc ni nginx ni certbot. L'application écoute
# sur toutes les interfaces pour que le proxy puisse la joindre, et le pare-feu
# referme l'accès sur la seule adresse du proxy — donnez-la dans PROXY_IP.
#
# Réglages, tous facultatifs :
#   DOMAINE=tokrouter.mattok.ch   nom public, celui que sert NPMplus
#   PROXY_IP=192.168.1.x          seule adresse autorisée sur le port
#   PORT=3001  HOTE=0.0.0.0  COMPTE=pinai
#   AVEC_NGINX=1   installe et configure nginx + certbot sur cette machine,
#                  pour une installation sans NPMplus
#   SAUVEGARDE_DESTINATION=pinai@nas:/sauvegardes/
#                  où envoyer la copie quotidienne de la base, hors machine
#   ALERTE_WEBHOOK_URL=https://…  où pousser erreurs et sauvegardes manquées

set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DOMAINE="${DOMAINE:-tokrouter.mattok.ch}"
ADMIN="${ADMIN:-contact@pinstudio.ch}"
PORT="${PORT:-3001}"
HOTE="${HOTE:-0.0.0.0}"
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

# `set -e` sort sans un mot : on ne sait alors ni ou ni pourquoi, et on croit
# que les etapes suivantes ont tourne.
echec() {
  local code=$1 ligne=$2 commande=$3
  printf '\033[31m\nEchec a la ligne %s (code %s) : %s\033[0m\n' "$ligne" "$code" "$commande" >&2
}
trap 'echec "$?" "$LINENO" "$BASH_COMMAND"' ERR


# ─── Qui fait quoi ──────────────────────────────────────────────────────────

# Deux façons d'obtenir un privilège selon d'où l'on part. Tout le script passe
# par ces fonctions plutôt que d'écrire « sudo » en dur : un lancement en root
# échouerait partout où sudo n'est pas installé.
en_root() {
  if [[ $EUID -eq 0 ]]; then "$@"; else sudo "$@"; fi
}

sous() { # compte, commande…
  local qui="$1"
  shift
  if [[ "$qui" == "$(id -un)" ]]; then
    "$@"
    return
  fi
  # HOME suit le compte : sans cela, npm écrit son cache dans le foyer de root
  # sous l'identité d'un autre, et échoue sur un refus de permission.
  local foyer
  foyer="$(getent passwd "$qui" | cut -d: -f6)"
  if [[ $EUID -eq 0 ]]; then
    runuser -u "$qui" -- env HOME="$foyer" PATH="$PATH" "$@"
  else
    sudo -u "$qui" env HOME="$foyer" PATH="$PATH" "$@"
  fi
}

if [[ $EUID -eq 0 ]]; then
  COMPTE="${COMPTE:-${SUDO_USER:-root}}"
else
  COMPTE="${COMPTE:-$(id -un)}"
fi
getent passwd "$COMPTE" >/dev/null || fatal "le compte « $COMPTE » n'existe pas."
FOYER="$(getent passwd "$COMPTE" | cut -d: -f6)"

# ─── Vérifications ──────────────────────────────────────────────────────────

[[ -f /etc/debian_version ]] || souci "ce script vise Debian ; sur une autre distribution, les paquets diffèrent."
[[ -f "$RACINE/package.json" ]] || fatal "$RACINE ne ressemble pas à la racine du dépôt."
if [[ $EUID -ne 0 ]]; then
  command -v sudo >/dev/null || fatal "sudo est absent et vous n'êtes pas root."
fi

titre "Port"
# Deux autres applications tournent souvent sur ce genre de machine. Mieux vaut
# s'en apercevoir maintenant qu'après le build, quand PM2 tourne en boucle.
if command -v ss >/dev/null && ss -ltn "sport = :$PORT" 2>/dev/null | grep -q LISTEN; then
  fatal "le port $PORT est déjà pris. Choisissez-en un autre : PORT=3002 $0"
fi
info "$PORT est libre, l'application y écoutera sur $HOTE"

titre "Compte d'exécution"
info "l'application tournera sous « $COMPTE » (foyer : $FOYER)"
if [[ "$COMPTE" == "root" ]]; then
  souci "Next tournera donc en root : une faille de l'application donnerait la"
  souci "machine entière. Pour l'éviter, après « adduser --system --group pinai » :"
  souci "  COMPTE=pinai ./scripts/install-debian.sh"
fi
if [[ $EUID -ne 0 ]]; then
  sudo -v || fatal "sudo refusé."
fi

# ─── Paquets ────────────────────────────────────────────────────────────────

titre "Paquets système"
en_root apt-get update -qq
PAQUETS=(postgresql curl ca-certificates gnupg git)
if [[ -n "${AVEC_NGINX:-}" ]]; then
  PAQUETS+=(nginx certbot python3-certbot-nginx)
fi
en_root apt-get install -y -qq "${PAQUETS[@]}"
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
  en_root bash "$DEPOT"
  rm -f "$DEPOT"
  en_root apt-get install -y -qq nodejs
  info "installé : $(node -v)"
fi

command -v pm2 >/dev/null || {
  en_root npm install -g pm2 >/dev/null
  info "pm2 installé"
}

# ─── Base de données ────────────────────────────────────────────────────────

titre "Postgres"
en_root systemctl enable --now postgresql >/dev/null

existe() { sous postgres psql -tAc "$1" | grep -q 1; }

# Le port n'est pas toujours 5432. Debian numerote les clusters : sur une
# machine qui en heberge deja un, le suivant part sur 5433, et `psql` s'y rend
# sans rien dire pendant que l'application, elle, frappe a 5432 et se fait
# refuser pour « mot de passe invalide ».
PG_PORT="$(sous postgres psql -tAc "SHOW port" 2>/dev/null | tr -d '[:space:]')"
PG_PORT="${PG_PORT:-5432}"
if [[ "$PG_PORT" != "5432" ]]; then
  souci "le cluster Postgres ecoute sur $PG_PORT, pas sur 5432 : DATABASE_URL le suivra."
fi
if command -v pg_lsclusters >/dev/null && [[ "$(pg_lsclusters --no-header 2>/dev/null | wc -l)" -gt 1 ]]; then
  souci "plusieurs clusters Postgres sur cette machine. Celui utilise ici est celui du port $PG_PORT :"
  pg_lsclusters 2>/dev/null | sed 's/^/     /'
fi

if existe "SELECT 1 FROM pg_roles WHERE rolname='$ROLE'"; then
  info "le rôle « $ROLE » existe déjà, mot de passe inchangé"
  MDP=""
else
  # Hexadécimal : rien à échapper dans une URL de connexion.
  MDP="$(openssl rand -hex 24)"
  sous postgres psql -qc "CREATE ROLE $ROLE LOGIN PASSWORD '$MDP'" >/dev/null
  info "rôle « $ROLE » créé"
fi

if existe "SELECT 1 FROM pg_database WHERE datname='$BASE'"; then
  info "la base « $BASE » existe déjà"
else
  sous postgres createdb --owner="$ROLE" "$BASE"
  info "base « $BASE » créée"
fi

# Postgres n'écoute que la boucle locale par défaut sous Debian. On le vérifie
# plutôt que de le supposer : une base ouverte sur l'extérieur avec un mot de
# passe généré ici serait une mauvaise surprise.
if sous postgres psql -tAc "SHOW listen_addresses" | grep -qv '^localhost$'; then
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

# Un .env recopié depuis .env.example garde ses valeurs d'exemple. Les repérer
# ici évite d'attendre npm ci et le build pour découvrir que rien ne se
# connecte. Les guillemets et un commentaire de fin de ligne sont retirés.
valeur_env() {
  local ligne
  ligne="$(grep -E "^[[:space:]]*$1=" "$ENV" 2>/dev/null | tail -1)" || true
  [[ -n "$ligne" ]] || return 0
  ligne="${ligne#*=}"
  if [[ "$ligne" =~ ^[[:space:]]*\"([^\"]*)\" ]]; then
    printf '%s' "${BASH_REMATCH[1]}"
  else
    ligne="${ligne%%[[:space:]]#*}"
    printf '%s' "$(printf '%s' "$ligne" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')"
  fi
}

if [[ -f "$ENV" ]]; then
  info "$ENV existe déjà : il est laissé tel quel."
  if [[ -n "$MDP" ]]; then
    souci "le mot de passe Postgres qui vient d'être créé est : $MDP"
    souci "reportez-le dans DATABASE_URL si ce n'est pas déjà fait."
  fi

  URL_BASE="$(valeur_env DATABASE_URL)"
  if [[ -z "$URL_BASE" || "$URL_BASE" == *":motdepasse@"* ]]; then
    fatal "DATABASE_URL est vide, ou porte encore la valeur d'exemple de .env.example. Corrigez-la dans $ENV puis relancez."
  fi

  if [[ -z "$(valeur_env AUTH_SECRET)" ]]; then
    NOUVEAU_SECRET="$(openssl rand -base64 32)"
    if grep -qE "^[[:space:]]*AUTH_SECRET=" "$ENV"; then
      sed -i "s|^[[:space:]]*AUTH_SECRET=.*|AUTH_SECRET=\"$NOUVEAU_SECRET\"|" "$ENV"
    else
      printf '
AUTH_SECRET="%s"
' "$NOUVEAU_SECRET" >>"$ENV"
    fi
    info "AUTH_SECRET etait vide : un secret a ete genere"
  fi

  if [[ "$(valeur_env AUTH_TRUST_HOST)" != "true" ]]; then
    printf '
# Derriere un proxy, Auth.js refuse la requete sans cette variable.
AUTH_TRUST_HOST="true"
' >>"$ENV"
    info "AUTH_TRUST_HOST ajoute"
  fi
else
  [[ -n "$MDP" ]] || fatal "le rôle Postgres existait déjà mais il n'y a pas de .env : son mot de passe est inconnu. Redéfinissez-le sous l'identité postgres avec « psql -c \"ALTER ROLE $ROLE PASSWORD '…'\" » puis écrivez le .env à la main."

  info "Ces valeurs peuvent rester vides : l'application démarre sans, avec les"
  info "fonctions correspondantes désactivées. Elles s'ajoutent plus tard."
  CLE_OR="$(demander OPENROUTER_API_KEY 'Clé OpenRouter' secret)"
  SMTP_U="$(demander SMTP_USER 'Identifiant SMTP2GO')"
  SMTP_P="$(demander SMTP_PASSWORD 'Mot de passe SMTP2GO' secret)"
  STRIPE_K="$(demander STRIPE_SECRET_KEY 'Clé secrète Stripe' secret)"
  STRIPE_W="$(demander STRIPE_WEBHOOK_SECRET 'Secret du webhook Stripe' secret)"
  PINCODE_GH="$(demander PINCODE_RELEASE_GITHUB_TOKEN 'Jeton GitHub lecture seule pour les versions PinCode' secret)"

  umask 077
  cat >"$ENV" <<EOF
# Écrit par scripts/install-debian.sh le $(date +%F).
# Ce fichier contient des secrets : il n'est lisible que par $(id -un).

DATABASE_URL="postgresql://$ROLE:$MDP@127.0.0.1:$PG_PORT/$BASE?sslmode=disable"

AUTH_SECRET="$(openssl rand -base64 32)"
AUTH_URL="https://$DOMAINE"
# Derrière un proxy, l'en-tête Host reçu est celui du proxy : sans cette
# variable, Auth.js refuse la requête et la connexion échoue.
AUTH_TRUST_HOST="true"
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
PINCODE_OAUTH_CLIENT_ID="pincode-cli"
PINCODE_RELEASE_REPOSITORY="LeVraiMattokDev/PinCode"
PINCODE_RELEASE_GITHUB_TOKEN="$PINCODE_GH"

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

# Adresse à laquelle pousser les erreurs du serveur et les sauvegardes
# manquées. Slack, Discord et ntfy comprennent tous ce qu'on y envoie.
ALERTE_WEBHOOK_URL="${ALERTE_WEBHOOK_URL:-}"
EOF
  umask 022
  chmod 600 "$ENV"
  chown "$COMPTE" "$ENV" 2>/dev/null || en_root chown "$COMPTE" "$ENV"
  info "$ENV écrit (600, propriété de $COMPTE)"
fi

# ─── La connexion marche-t-elle vraiment ? ─────────────────────────────────

# Creer le role et ecrire la chaine ne prouve rien : encore faut-il que le
# serveur accepte cette identite sur ce port. Le verifier ici coute une
# seconde ; le decouvrir apres `npm ci` coute plusieurs minutes et un message
# de Prisma qui ne dit ni le port ni la methode d'authentification.
titre "Connexion a la base"
URL_BASE="$(valeur_env DATABASE_URL)"
if sous "$COMPTE" psql "$URL_BASE" -tAc "select 1" >/dev/null 2>&1; then
  info "ok (port $PG_PORT)"
else
  souci "identifiants refuses par le serveur. Trois causes possibles :"
  souci "  1. plusieurs clusters : verifiez avec « pg_lsclusters » que le port"
  souci "     de DATABASE_URL est celui ou le role a ete cree."
  souci "  2. pg_hba.conf exige une methode que le mot de passe ne satisfait"
  souci "     pas (md5 contre scram-sha-256) : voyez « SHOW password_encryption »."
  souci "  3. le mot de passe de $ENV ne correspond plus au role."
  souci "Pour voir l'erreur exacte du serveur :"
  souci "  psql \"$URL_BASE\" -c \"select 1\""
  fatal "impossible de se connecter a la base."
fi

# ─── Application ────────────────────────────────────────────────────────────

# Le compte d'exécution doit pouvoir écrire node_modules, .next et logs. Si le
# dépôt a été cloné en root pour un autre compte, il faut le lui donner.
if [[ "$(stat -c %U "$RACINE")" != "$COMPTE" ]]; then
  titre "Propriété du dépôt"
  en_root chown -R "$COMPTE" "$RACINE"
  info "$RACINE appartient désormais à « $COMPTE »"
fi

titre "Dépendances et build"
cd "$RACINE"
sous "$COMPTE" npm ci
# Le client Prisma est engendre depuis le schema et n'est pas versionne : sans
# cette etape, un clone neuf n'a pas de src/generated/prisma, et le seed comme
# le build echouent sur un module introuvable. `npm ci` s'en charge via
# postinstall ; on le refait ici pour que l'etape soit visible et pour survivre
# a un --ignore-scripts.
sous "$COMPTE" npm run db:generate
sous "$COMPTE" npm run db:deploy
sous "$COMPTE" npm run db:seed
sous "$COMPTE" npm run build
sous "$COMPTE" mkdir -p logs
info "build terminé"

titre "Service"
export PORT HOTE
if sous "$COMPTE" pm2 describe pinai >/dev/null 2>&1; then
  sous "$COMPTE" pm2 reload ecosystem.config.cjs --update-env
  info "service rechargé"
else
  sous "$COMPTE" pm2 start ecosystem.config.cjs
  info "service démarré"
fi
sous "$COMPTE" pm2 save >/dev/null
en_root env PATH="$PATH" pm2 startup systemd -u "$COMPTE" --hp "$FOYER" >/dev/null
info "relance au démarrage de la machine : activée"

# ─── Reverse proxy ──────────────────────────────────────────────────────────

if [[ -n "${AVEC_NGINX:-}" ]]; then
  titre "nginx"
  SITE=/etc/nginx/sites-available/pinai
  en_root tee "$SITE" >/dev/null <<EOF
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
  en_root ln -sf "$SITE" /etc/nginx/sites-enabled/pinai
  if [[ -e /etc/nginx/sites-enabled/default ]]; then
    en_root rm -f /etc/nginx/sites-enabled/default
    info "site nginx par défaut désactivé (le fichier reste dans sites-available)"
  fi
  en_root nginx -t >/dev/null && en_root systemctl reload nginx
  info "site servi sur http://$DOMAINE"

  if [[ -z "${SANS_TLS:-}" ]]; then
    titre "Certificat TLS"
    if getent hosts "$DOMAINE" >/dev/null; then
      en_root certbot --nginx -d "$DOMAINE" --agree-tos -m "$ADMIN" --redirect -n \
        && info "https://$DOMAINE actif, renouvellement automatique" \
        || souci "certbot a échoué. Relancez-le une fois le port 80 joignable depuis l'extérieur."
    else
      souci "$DOMAINE ne résout pas encore. Faites pointer le DNS, puis : certbot --nginx -d $DOMAINE"
    fi
  fi
fi

# ─── Pare-feu ───────────────────────────────────────────────────────────────

# L'application écoute sur toutes les interfaces pour que le proxy, qui est sur
# une autre machine, puisse la joindre. Elle est donc visible de tout le réseau
# local — y compris sans TLS et sans les protections que le proxy ajoute. La
# règle referme l'accès sur la seule adresse du proxy.
titre "Pare-feu"
if [[ "$HOTE" == "127.0.0.1" ]]; then
  info "l'application n'écoute que sur la boucle locale, rien à filtrer"
elif [[ -z "${PROXY_IP:-}" ]]; then
  souci "le port $PORT est ouvert à tout le réseau local."
  souci "Donnez l'adresse de NPMplus pour le refermer :"
  souci "  PROXY_IP=192.168.1.x $0"
  souci "ou à la main :  ufw allow from <ip> to any port $PORT proto tcp"
elif ! command -v ufw >/dev/null; then
  souci "ufw n'est pas installé : le port $PORT reste ouvert au réseau local."
  souci "Installez-le (apt install ufw) ou filtrez avec votre propre outil."
else
  en_root ufw allow from "$PROXY_IP" to any port "$PORT" proto tcp >/dev/null
  info "port $PORT autorisé depuis $PROXY_IP uniquement"
  if ! en_root ufw status | grep -q "^Status: active"; then
    souci "ufw est inactif : la règle ne s'appliquera qu'après « ufw enable »."
  fi
fi

# ─── Sauvegardes ────────────────────────────────────────────────────────────

titre "Sauvegarde quotidienne"
en_root install -d -m 700 /var/backups/pinai
en_root install -m 755 "$RACINE/scripts/sauvegarde.sh" /usr/local/bin/pinai-sauvegarde

# Le réglage vit à part du script : une mise à jour du dépôt réécrit
# /usr/local/bin, jamais /etc/default.
if [[ ! -f /etc/default/pinai-sauvegarde ]]; then
  en_root tee /etc/default/pinai-sauvegarde >/dev/null <<EOF
# Réglages de pinai-sauvegarde. Voir scripts/sauvegarde.sh.
BASE=$BASE
DOSSIER=/var/backups/pinai
JOURS=14
# Où envoyer la copie, hors de cette machine. Tout ce que comprend rsync :
# « pinai@nas:/sauvegardes/ », ou un disque monté ailleurs.
DESTINATION=${SAUVEGARDE_DESTINATION:-}
# Pour être prévenu quand une sauvegarde échoue.
ALERTE_WEBHOOK_URL=${ALERTE_WEBHOOK_URL:-}
EOF
  en_root chmod 600 /etc/default/pinai-sauvegarde
fi

en_root tee /etc/cron.d/pinai-sauvegarde >/dev/null <<'EOF'
# Copie de la base à 3 h 20 : vidage, purge, et envoi hors machine.
20 3 * * * root /usr/local/bin/pinai-sauvegarde
EOF
info "/usr/local/bin/pinai-sauvegarde, tous les jours à 3 h 20"

if [[ -n "${SAUVEGARDE_DESTINATION:-}" ]]; then
  info "copie envoyée vers $SAUVEGARDE_DESTINATION"
  info "vérifiez que la clé ssh de root y accède sans phrase de passe"
else
  souci "ces copies restent sur le disque qu'elles protègent : elles ne protègent donc de rien."
  souci "Donnez une destination — une autre machine, un disque externe :"
  souci "  SAUVEGARDE_DESTINATION=pinai@nas:/sauvegardes/ $0"
  souci "ou renseignez DESTINATION dans /etc/default/pinai-sauvegarde."
fi
info "restauration à tester une fois : ./scripts/restaure.sh <archive> pinai_essai"

# ─── Fin ────────────────────────────────────────────────────────────────────

titre "Terminé"
cat <<EOF

   L'application écoute sur http://$HOTE:$PORT sous « $COMPTE ».

   Dans NPMplus, ajoutez un hôte mandataire :

     Domain Names          $DOMAINE
     Forward Hostname/IP   $(hostname -I 2>/dev/null | awk '{print $1}')
     Forward Port          $PORT
     Websockets Support    activé
     Block Common Exploits activé
     SSL                   demandez le certificat, puis Force SSL

   Trois réglages comptent pour cette application. Dans l'onglet Advanced :

     proxy_buffering off;          # sinon la réponse du chat arrive d'un bloc
     proxy_read_timeout 300s;      # une longue réponse dépasse la minute
     client_max_body_size 20m;     # une image jointe part en base64

   Il reste à faire, une fois votre compte créé sur le site :

     npm run admin:grant -- votre@adresse.ch      # ouvre /admin

   Et à brancher sur une surveillance extérieure à la maison — depuis
   l'intérieur, une coupure de ligne passe pour un serveur en bonne santé :

     https://$DOMAINE/api/sante      200 tant que la base répond

   Utile au quotidien, sous « $COMPTE » :

     pm2 logs pinai            les journaux
     pm2 reload pinai          après un « git pull && npm ci && npm run build »
     pm2 monit                 mémoire et processeur

EOF
if ! grep -qE '^OPENROUTER_API_KEY="..+"' "$ENV"; then
  souci "OPENROUTER_API_KEY est vide dans .env : le chat renverra une erreur tant que la clé n'y figure pas."
fi
if ! grep -qE '^PINCODE_RELEASE_GITHUB_TOKEN="..+"' "$ENV"; then
  souci "PINCODE_RELEASE_GITHUB_TOKEN est vide dans .env : ajoutez un jeton Contents: Read avant de rendre le dépôt PinCode privé."
fi
