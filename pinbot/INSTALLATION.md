# Installer l'ordinateur de PinBot sur la CT126

Sans ces étapes, PinBot fonctionne déjà, mais sans ordinateur : tâches de fond,
routines, mémoire et recherche web. Elles ajoutent le navigateur, le terminal,
les fichiers et l'écran en direct.

Toutes les commandes se lancent **sur la CT126**, sauf l'étape 1 (sur l'hôte
Proxmox). Le site est dans `~/PinAI` : les commandes qui doivent tourner en
root emploient `$SITE`, à définir d'abord **depuis votre compte** :

```bash
echo "export SITE=$HOME/PinAI NODE=$(command -v node)"   # copier la ligne affichée dans le shell root
```

> Rappel de la décision : Docker tourne dans la même CT que le site et la base.
> Le conteneur est la seule barrière entre un bot détourné par une page web et
> la machine. Les étapes 3 à 6 ne sont donc pas optionnelles.

## 1. Autoriser Docker dans la CT (hôte Proxmox)

```bash
pct set 126 --features nesting=1,keyctl=1
pct reboot 126
```

Pour 10 ordinateurs allumés à la fois, prévoir environ 16 Go de RAM libres en
plus du site (1,5 Go par ordinateur). Vérifier dans la CT : `free -h`.

## 2. Installer Docker

```bash
curl -fsSL https://get.docker.com | sh
```

## 3. Isoler les conteneurs de la CT elle-même

D'abord, savoir si la CT est privilégiée :

```bash
cat /proc/self/uid_map
```

- `0 0 4294967295` : CT **privilégiée**. Le root d'un conteneur serait proche
  du root de l'hôte Proxmox : activez `userns-remap` ci-dessous.
- `0 100000 65536` (ou semblable) : CT **non privilégiée**. Elle isole déjà par
  un espace de noms utilisateur, et `userns-remap` échouerait faute
  d'identifiants disponibles : sautez le bloc suivant, gardez seulement
  `"live-restore": true` et `"log-driver": "local"`.

```bash
cat > /etc/docker/daemon.json <<'EOF'
{
  "userns-remap": "default",
  "iptables": true,
  "live-restore": true,
  "log-driver": "local"
}
EOF
systemctl restart docker
docker info | grep -i "userns"
```

## 4. Couper le réseau local aux ordinateurs

```bash
cd $SITE
bash pinbot/reseau/restreindre-reseau.sh --afficher   # relire les règles
bash pinbot/reseau/restreindre-reseau.sh              # appliquer et rendre permanent
```

Les conteneurs gardent Internet public, mais ne joignent plus Postgres, le
site, Proxmox, le routeur ni aucune adresse privée.

## 5. Construire l'image de l'ordinateur

```bash
docker build -t pinai/pinbot-ordinateur:2 $SITE/pinbot/ordinateur
```

## 6. Le superviseur, sous son propre utilisateur

Le site **ne doit pas** être dans le groupe `docker` : seul le superviseur l'est.

```bash
useradd --system --create-home --shell /usr/sbin/nologin pinbot
usermod -aG docker pinbot
mkdir -p /etc/pinbot
JETON=$(openssl rand -hex 32)
echo "PINBOT_SUPERVISEUR_JETON=$JETON" > /etc/pinbot/superviseur.env
chown root:pinbot /etc/pinbot/superviseur.env && chmod 640 /etc/pinbot/superviseur.env
# Facultatif, dans ce même fichier : les limites de chaque ordinateur.
# Par défaut 2 cœurs (ramenés à ceux de la machine), 1536 Mo, /dev/shm de 512 Mo.
#   PINBOT_CPUS=2
#   PINBOT_MEMOIRE_MO=1536
#   PINBOT_PARTAGE_MO=512
# Un ordinateur éteint dont l'image ou les limites ont changé est recréé à
# son prochain allumage ; son dossier est conservé.
# Le .env du site ne doit pas être lisible par pinbot :
chmod 600 $SITE/.env
# pinbot doit pouvoir traverser votre dossier personnel pour lire le site :
setfacl -m u:pinbot:x "$(dirname "$SITE")"
# Le chemin du site et de Node dans l'unité (Node installé par nvm ? `which node`) :
sed -e "s#/home/UTILISATEUR/PinAI#$SITE#g" -e "s#/usr/bin/node#$NODE#" \
  $SITE/pinbot/superviseur/pinbot-superviseur.service > /etc/systemd/system/pinbot-superviseur.service
systemctl daemon-reload && systemctl enable --now pinbot-superviseur
curl -s http://127.0.0.1:7091/sante
echo "Jeton à reporter dans $SITE/.env : $JETON"
```

## 7. Le `.env` du site

```bash
PINBOT_SUPERVISEUR_URL="http://127.0.0.1:7091"
PINBOT_SUPERVISEUR_JETON="<le jeton de l'étape 6>"
PINBOT_ECRAN_SECRET="<openssl rand -hex 32>"
PINBOT_ECRAN_URL="/ecran"
PINBOT_ECRAN_ORIGINE="https://ai.pinstudio.ch"
```

Puis `npm run deploy` : le déploiement démarre le worker (`pinai-pinbot`) et la
passerelle d'écran (`pinai-ecran`, port 3002) à côté du site.

## 8. NPMplus

Sur l'hôte `ai.pinstudio.ch`, ajouter un emplacement personnalisé :

- chemin `/ecran/` → `http://<IP de la CT126>:3002` ;
- **Websockets Support** activé.

## 9. Ouvrir l'accès

Console admin → Forfaits : cocher « PinBot compris » et régler les heures
d'ordinateur sur les forfaits voulus. Console admin → Assistants : cocher
« Lit les images » sur ceux dont le modèle accepte des images.

## Vérifier

- Admin → PinBot : le superviseur est configuré, 0 / 10 ordinateurs.
- Sur /pinbot, onglet Ordinateur : « Allumer », puis l'écran apparaît.
- Dans le terminal de l'ordinateur, demander au bot :
  `curl -m 5 http://192.168.1.1` doit échouer, `curl -m 5 https://example.org` réussir.
