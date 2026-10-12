# PinAI

Assistant de conversation avec mémoire persistante — application Next.js (App Router).

Le design vient du projet Claude Design
[`72b6c003-c337-4139-8cf3-4ae68a2ba5a0`](https://claude.ai/design/p/72b6c003-c337-4139-8cf3-4ae68a2ba5a0)
et a été porté vue par vue en composants React. Le modèle est appelé côté
serveur uniquement, via OpenRouter ou un Container Gateway SaladCloud vLLM, et l'utilisateur
ne voit jamais que « PinAI ».

## Démarrer

```bash
npm install
cp .env.example .env       # puis renseignez les valeurs (voir plus bas)
npm run db:push            # crée les tables
npm run dev
```

L'application écoute sur http://localhost:3000.

### Variables d'environnement

| Variable                   | Obligatoire | Rôle                                                     |
| -------------------------- | ----------- | -------------------------------------------------------- |
| `DATABASE_URL`             | oui         | Postgres. En production, l'instance locale de la machine. |
| `AUTH_SECRET`              | oui         | Signature des sessions. `npx auth secret`                 |
| `AUTH_URL`                 | en prod     | URL publique de l'application.                            |
| `LLM_PROVIDER`             | non         | Repli pour les tâches internes et sans assistant.         |
| `OPENROUTER_API_KEY`       | si OpenRouter | https://openrouter.ai/keys                              |
| `OPENROUTER_MODEL`         | non         | Défaut : `z-ai/glm-5.3-flash` (texte + images).           |
| `OPENROUTER_UTILITY_MODEL` | non         | Modèle des tâches internes. Défaut : le modèle principal. |
| `OPENROUTER_STT_MODEL`     | non         | Dictée. Défaut : `openai/whisper-large-v3-turbo`.         |
| `OPENROUTER_BASE_URL`      | non         | Pour passer par un proxy.                                 |
| `SALAD_BASE_URL`           | si SaladCloud | Access Domain du Container Gateway, avec ou sans `/v1`. |
| `SALAD_API_KEY`            | si SaladCloud | Clé du Container Gateway ; exclusivement côté serveur.   |
| `SALAD_MODEL`              | si SaladCloud | Identifiant attendu par vLLM derrière le Gateway.         |
| `SALAD_TIMEOUT_MS`         | non         | Délai d'ouverture du flux, défaut : 120 000 ms.           |
| `RUNPOD_ENDPOINT_ID`       | si RunPod Serverless | Identifiant de l'endpoint vLLM compatible OpenAI. |
| `RUNPOD_BASE_URL`          | si Pod RunPod | Base OpenAI du Pod ; prioritaire sur l'identifiant Serverless. |
| `RUNPOD_API_KEY`           | si RunPod | Clé RunPod (Serverless), ou clé Bearer du serveur du Pod. |
| `RUNPOD_MODEL`             | si RunPod | Modèle par défaut servi par l'endpoint. |
| `RUNPOD_TIMEOUT_MS` / `RUNPOD_MAX_TOKENS` | non | Défauts : 120 000 ms et 1 024 jetons de sortie. |
| `ANTHROPIC_API_KEY`        | si Claude | Clé de l'API Anthropic (console.anthropic.com). |
| `ANTHROPIC_MODEL`          | non       | Modèle sans précision de l'assistant. Défaut : `claude-opus-5-5`. |
| `ANTHROPIC_UTILITY_MODEL`  | non       | Tâches de mémoire d'un assistant Claude. Défaut : `ANTHROPIC_MODEL`. |
| `ANTHROPIC_MAX_TOKENS`     | non       | Sortie maximale par réponse, raisonnement compris. Défaut : 16 000. |
| `AUTH_GOOGLE_ID` / `_SECRET` | non       | Active le bouton « Continuer avec Google ».               |
| `PINCODE_RELEASE_REPOSITORY` | si PinCode | Dépôt privé qui contient les Releases PinCode.            |
| `PINCODE_RELEASE_GITHUB_TOKEN` | si PinCode privé | Jeton finement limité au dépôt, permission Contents: Read. |
| `MONTHLY_BUDGET_CENTS`     | non         | Budget de repli, en centimes de dollar par mois, pour un compte sans forfait. Défaut : 65. |
| `DATABASE_POOL_*`          | non         | Taille du pool et délais. Voir `.env.example`.            |
| `SMTP_*`                   | en prod     | SMTP2GO. Sans eux, pas de confirmation d'adresse ni de réinitialisation. |
| `STRIPE_SECRET_KEY`        | si paiement | Clé secrète Stripe. Commencez en mode test.               |
| `STRIPE_WEBHOOK_SECRET`    | si paiement | Secret du webhook, donné par Stripe.                      |
| `ALERTE_WEBHOOK_URL`       | non         | Où pousser les erreurs du serveur. Slack, Discord, ntfy.  |

### Distribuer PinCode depuis PinAI

Les utilisateurs n'accèdent pas directement au dépôt PinCode. Les scripts
publics sont servis par PinAI :

```bash
curl -fsSL https://ai.pinstudio.ch/install.sh | sh
```

Sous Windows :

```powershell
irm https://ai.pinstudio.ch/install.ps1 | iex
```

Le serveur résout la dernière Release privée, puis remet une URL de
téléchargement temporaire au client. Créez un jeton GitHub finement limité au
seul dépôt PinCode avec la permission **Contents: Read**, placez-le dans
`PINCODE_RELEASE_GITHUB_TOKEN`, puis redémarrez PinAI avec son environnement à
jour. Ce secret ne doit jamais porter le préfixe `NEXT_PUBLIC_`.

### Télémétrie PinCode

La console d’administration conserve les résumés de tâches, événements d’état,
erreurs et vérifications, version du client et plateforme. Elle distingue les
déclarations du client des appels modèle constatés par le serveur. Le modèle
technique reste réservé à l’administration. Les fichiers ne sont pas joints
automatiquement à la télémétrie, mais les textes transmis peuvent contenir des
extraits : le filtrage des secrets et blocs de code est imparfait. Les utilisateurs
doivent être informés de cette collecte et éviter d’envoyer des données sensibles.

`PINCODE_TELEMETRY_RETENTION_DAYS` règle la conservation (30 jours par défaut,
entier de 1 à 365). Les lectures masquent les données expirées. Les requêtes de
télémétrie et d’administration déclenchent au plus une maintenance par minute
et par processus : 500 événements expirés, puis 100 résumés anciens sans événement.
Sans trafic, la suppression physique attend la prochaine requête ; un retard
important se résorbe par lots successifs. Aucun autre journal ou compte n’est purgé.

Le protocole existant reste accepté. Les clients récents peuvent envoyer
`event_id` (UUID stable lors des tentatives), `client_version`, `platform`,
`detail` et `status`. Les événements supplémentaires sont `task.heartbeat`,
`task.waiting`, `task.blocked`, `task.resumed` et `verification`. Les événements
sont ajoutés dans l’ordre de réception serveur. Un identifiant déjà reçu pour
la même tâche n’est pas recompté ; une tâche finale ne revient pas en cours.
Les anciens clients sans `event_id` ne bénéficient pas de la déduplication.
Une erreur fournisseur peut être récupérée par le client : elle produit un
avertissement, puis le client déclare l’issue finale. Un signal de présence
ne lève pas un avertissement, un blocage ou une attente.
`task.completed` avec `status: "WARNING"` clôture la tâche avec réserves ;
`task.blocked` clôture une tâche bloquée. Leur date de fin empêche tout événement
tardif de les rouvrir et les exclut des tâches actives ou sans nouvelles.

La migration additive `20260914120000_pincode_event_history` doit précéder
le déploiement du serveur. Elle conserve les résumés existants ; leur historique
antérieur n’est pas reconstruit. Générer ensuite le client Prisma avant le build.
`node scripts/check-pincode-migration.mjs` vérifie cette migration sur le
PostgreSQL éphémère en mémoire fourni avec Prisma, sans utiliser `DATABASE_URL`.

### Choisir OpenRouter, SaladCloud, RunPod ou Anthropic par assistant

Le provider se choisit dans **Administration → Assistants**, assistant par
assistant. Les assistants existants migrent sur `OpenRouter`, ce qui conserve
leur modèle, leur fournisseur OpenRouter forcé éventuel et leur comportement.
On peut donc créer un assistant « PinAI test Qwen » sur SaladCloud sans modifier
les assistants OpenRouter déjà en production.

Pour connecter un Container Gateway SaladCloud vLLM, renseignez côté serveur :

```bash
SALAD_BASE_URL="https://<access-domain>.salad.cloud"
SALAD_API_KEY="…"
SALAD_MODEL="<model-id-vllm>"
SALAD_TIMEOUT_MS="120000"
SALAD_HISTORY_LIMIT="16"
SALAD_MAX_TOKENS="1024"
```

`SALAD_BASE_URL` est l'Access Domain du Gateway. PinAI normalise l'URL puis
appelle directement `/v1/chat/completions` avec le header `Salad-Api-Key` — il
ne s'agit ni d'un job Serverless ni d'un polling. `SALAD_MODEL` doit correspondre
au nom accepté par votre vLLM ; les tâches internes l'utilisent aussi.
`SALAD_HISTORY_LIMIT` et `SALAD_MAX_TOKENS` sont des garde-fous adaptés aux
GPU de taille modeste : ils limitent respectivement le contexte de conversation
et la génération visible, sans modifier OpenRouter.

Créez ensuite ou modifiez l'assistant visé et choisissez **SaladCloud** dans son
champ « Provider LLM ». Pour revenir à OpenRouter, remettez simplement
**OpenRouter** sur cet assistant. Les clés des fournisseurs ne sont jamais
envoyées au navigateur.

`LLM_PROVIDER` reste un repli pour les tâches internes (import/consolidation de
mémoire) et le cas exceptionnel où aucun assistant n'est disponible. Il vaut
`openrouter` par défaut pour préserver l'installation existante.

#### Connecter RunPod

Déployez un worker vLLM qui expose l'[API compatible OpenAI de RunPod](https://docs.runpod.io/serverless/vllm/openai-compatibility), puis renseignez :

```bash
RUNPOD_API_KEY="…"
RUNPOD_ENDPOINT_ID="<endpoint-id>"
RUNPOD_MODEL="<model-id-ou-alias-servi>"
RUNPOD_TIMEOUT_MS="120000"
RUNPOD_MAX_TOKENS="1024"
```

PinAI appelle `https://api.runpod.ai/v2/<endpoint-id>/openai/v1/chat/completions`
avec une clé Bearer. Pour un Pod, définissez `RUNPOD_BASE_URL` sur la base de
son serveur compatible OpenAI (par exemple `https://<pod-proxy>/v1`) et
`RUNPOD_API_KEY` sur la clé Bearer de ce serveur. Cette URL est prioritaire sur
`RUNPOD_ENDPOINT_ID` ; le suffixe `/v1` est ajouté s'il manque.

Dans **Administration → Assistants**, choisissez **RunPod** et le nom exact
ou l'alias du modèle servi. `LLM_PROVIDER="runpod"` le choisit aussi comme
repli global ; les modèles du document « Modèle et prompts » doivent alors
être disponibles sur cet endpoint. Le défaut reste `RUNPOD_MODEL` quand
aucun modèle n'est demandé ; les tâches de mémoire RunPod utilisent toujours
ce modèle pour ne pas hériter d'un identifiant OpenRouter. Sur une nouvelle
base, `npm run db:seed` crée les assistants avec ce fournisseur et ce modèle ;
sur une base existante, il conserve les choix de l'administration.

Le worker doit renvoyer des flux SSE OpenAI (`RAW_OPENAI_OUTPUT=1`). Les jetons
renvoyés alimentent le décompte existant ; sans usage, PinAI les estime. Le
coût GPU par requête n'étant pas fourni, le quota utilise le coût de repli.
Le bouton Web est masqué pour ces assistants. Le raisonnement se configure
sur le serveur selon le modèle ; aucun paramètre spécifique à Qwen n'est
imposé. Les clés restent exclusivement côté serveur.

#### Préparer SaladCloud

1. Dans le Portal SaladCloud, créez un Container Group à partir de la recette
   vLLM et choisissez votre modèle Qwen ; aucun poids n'est ajouté au dépôt.
2. Exposez le port vLLM via un Container Gateway, activez l'authentification et
   copiez son Access Domain dans `SALAD_BASE_URL`.
3. Le serveur doit écouter en IPv6 (`--host ::`) sur le port exposé. Ajoutez
   une Startup Probe assez longue pour le chargement du modèle et une Readiness
   Probe qui ne passe qu'une fois vLLM prêt ; sinon le Gateway peut renvoyer
   des 503 trop tôt.
4. Choisissez **Least Connections** pour équilibrer les requêtes LLM et gardez
   au moins une replica active si les cold starts sont inacceptables. Le
   filesystem local est éphémère : ne comptez pas sur un volume persistant de
   type RunPod pour les poids.

#### Connecter Anthropic (Claude)

Renseignez `ANTHROPIC_API_KEY` côté serveur, puis choisissez **Anthropic
(Claude)** dans le champ « Provider LLM » de l'assistant et un identifiant de
modèle de l'API (`claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`…).
La console propose ceux dont le tarif est connu.

L'appel passe par le SDK officiel `@anthropic-ai/sdk` ; `anthropic-rules.ts`
traduit à la frontière les messages, images et outils, qui restent au format
OpenAI partout ailleurs. Ce qui diffère des autres fournisseurs :

- **Le coût est calculé**, pas renvoyé : Anthropic donne les jetons, et le
  barème public de `anthropic-rules.ts` les convertit. Un modèle absent du
  barème retombe sur le coût modélisé. Ce barème se met à jour à la main quand
  Anthropic change ses prix.
- **La température n'est pas transmise** : les modèles récents la refusent.
  L'effort l'est (« Minimal » devient « low ») ; « auto » ne transmet rien.
- Le prompt système et l'historique sont mis en cache chez Anthropic, ce qui
  divise leur prix par dix d'un message au suivant.
- Sur Opus 5.5, Opus 5, Sonnet 5.5 et Fable 5.1, une requête refusée par les
  classifieurs de sécurité est rejouée sur un autre modèle dans le même appel
  (`fallbacks: "default"`) ; le coût suit le modèle qui a servi.
- `tool_choice: "required"` est ramené à `auto` : forcer un outil vaut un 400
  sur les modèles récents.
- Pas de bouton Web pour ces assistants, comme pour SaladCloud et RunPod.

### Base de données

Un vrai Postgres, en développement comme en production. En production il
tourne sur la même machine que l'application ; en développement, une instance
locale ou une base gérée font aussi bien l'affaire. Collez la chaîne de
connexion dans `DATABASE_URL`, puis :

```bash
npm run db:deploy   # applique les migrations versionnées
npm run db:seed     # forfaits, services de la page de statut, articles
```

En développement, `npm run db:migrate` crée une migration après une
modification du schéma. `npm run db:push` reste disponible pour bricoler, mais
n'a pas sa place en production.

> **Évitez `npx prisma dev`** pour ce projet. Ce Postgres local émulé (adossé à
> SQLite) casse dès que plusieurs requêtes arrivent en parallèle : erreurs
> `08P01 bind message supplies N parameters…` et `34000 portal "" does not
> exist`, c'est-à-dire des requêtes qui se mélangent sur une même connexion.
> Le défaut est bien dans ce serveur et non dans l'application : un script
> `pg` seul, sans Prisma, échoue de la même façon (318 erreurs sur 480
> requêtes concurrentes). Un chargement de page qui ouvre plusieurs requêtes
> suffit à le déclencher.

### Forfaits et premier administrateur

```bash
npm run db:seed                                  # crée Découverte, Atelier, Studio
npm run admin:grant -- vous@exemple.ch           # promeut un compte existant
```

`db:seed` est idempotent : relancé, il ne duplique rien et n'écrase pas les
forfaits modifiés depuis la console. `admin:grant -- … --revoke` retire le rôle.

### Réconcilier Stripe

```bash
npm run stripe:reconcilier                       # lit, compare, énumère
npm run stripe:reconcilier -- --appliquer        # réaligne la base sur Stripe
```

Les webhooks sont la seule chose qui écrit la facturation locale. Une panne de
base pendant une rafale, un secret tourné sans redéploiement, un événement
abandonné par Stripe après ses trois jours de réessais, et le compte reste sur
l'ancien forfait en payant le nouveau — ou l'inverse. Rien ne le signale, parce
que l'application ne relit jamais Stripe.

Sans `--appliquer`, le script ne touche à rien et sort en code 1 s'il trouve
quelque chose : il se pose donc tel quel dans une tâche planifiée. Avec, il
réaligne statut, prix, fin de période, résiliation programmée et forfait du
compte, par la même règle que le webhook. Rien n'est jamais poussé vers Stripe,
et les sièges d'équipe ne sont pas touchés : leur nombre se règle dans la
console, et en fabriquer d'autorité retirerait l'accès à quelqu'un.

## Déploiement

Cible : une machine Debian dans les locaux de l'association, l'application
derrière un reverse proxy, sur `ai.pinstudio.ch`. Rien n'est délégué à un
hébergeur — c'est ce que disent les mentions légales, et ce doit rester vrai.

### Tout d'un coup

```bash
git clone … /opt/pinai && cd /opt/pinai
./scripts/install-debian.sh
```

Le script fait tout ce que décrivent les sections suivantes : paquets, Node,
Postgres, `.env`, build, PM2, nginx, certificat et sauvegarde quotidienne. Il
demande au passage les clés qu'il ne peut pas deviner — on peut toutes les
laisser vides et les ajouter plus tard.

Avec votre compte ou en root, les deux marchent. Ce qui change, c'est le
compte sous lequel l'application tournera :

| Lancement | Compte d'exécution |
| --------- | ------------------ |
| `./scripts/install-debian.sh` | le vôtre |
| `sudo ./scripts/install-debian.sh` | celui qui a appelé `sudo` |
| depuis un shell root | `root` |

Faire tourner Next en root fonctionne ; le script le signale sans vous en
empêcher, parce qu'une faille de l'application donnerait alors la machine
entière. Pour l'éviter sans quitter root :

```bash
adduser --system --group --home /home/pinai pinai
COMPTE=pinai ./scripts/install-debian.sh
```

Le dépôt et le `.env` passent alors à ce compte. Le script est réentrant :
relancé, il ne recrée pas ce qui existe et ne touche pas au `.env`.

| Réglage | Effet |
| ------- | ----- |
| `COMPTE=…` | Compte d'exécution, quel que soit le lancement |
| `DOMAINE=…` | Nom public, `tokrouter.mattok.ch` par défaut |
| `PROXY_IP=…` | Seule adresse autorisée sur le port par le pare-feu |
| `PORT=…` | Port d'écoute, `3001` par défaut |
| `HOTE=…` | Interface d'écoute, `0.0.0.0` par défaut |
| `AVEC_NGINX=1` | Installe nginx + certbot ici, pour une machine sans NPMplus |
| `ADMIN=…` | Adresse donnée à Let's Encrypt |
| `PORT=…` | Port de l'application, répercuté dans nginx et PM2 |
| `SANS_TLS=1` | N'appelle pas certbot — utile tant que le DNS ne pointe pas |
| `SANS_NGINX=1` | Ne configure aucun reverse proxy |

Les clés peuvent aussi être passées en variables, pour une installation sans
question : `OPENROUTER_API_KEY=… ./scripts/install-debian.sh`.

Le reste de cette section décrit les mêmes étapes à la main.

### La machine

Les commandes ci-dessous sont écrites pour un compte ordinaire. En root —
c'est le cas sur un conteneur, où `sudo` n'est souvent pas installé — retirez
le `sudo` et remplacez `sudo -u postgres` par `runuser -u postgres --`.

```bash
sudo apt install postgresql nginx
sudo -u postgres createuser --pwprompt pinai
sudo -u postgres createdb --owner=pinai pinai
```

Le script d'installation, lui, choisit tout seul : il exécute directement
quand il est déjà root, et passe par `runuser` pour changer de compte.

Postgres n'écoute que sur la boucle locale par défaut sous Debian : gardez-le
ainsi, l'application tourne sur la même machine. `DATABASE_URL` prend donc
`127.0.0.1:5432` et `sslmode=disable`.

Node se prend chez NodeSource plutôt que dans les dépôts Debian, dont la
version traîne toujours plusieurs majeures en retard.

### L'application

```bash
npm ci
npm run db:deploy
npm run build
pm2 start ecosystem.config.cjs
pm2 save && pm2 startup
```

### Mettre en ligne une nouvelle version

```bash
git pull && npm run deploy
```

`npm run deploy` enchaîne installation, migrations, nettoyage du build
précédent, build et rechargement, et s'arrête à la première erreur sans rien
recharger. L'ordre n'est pas décoratif : un `npm run build` lancé sans avoir
installé une dépendance nouvellement ajoutée échoue à mi-chemin et laisse un
`.next` incomplet. Le serveur rend alors des pages dont un morceau de
JavaScript manque, ce qui se traduit par un écran blanc et un fichier en 500 —
sans message qui désigne la cause.

Les migrations passent **avant** le build, et c'est contraint : le build lit la
base — il prérend `/assistants`, qui interroge les assistants et les forfaits.
Une migration qui ajoute une colonne lue par le nouveau code ferait donc échouer
le build contre l'ancien schéma.

D'où une règle sur les migrations elles-mêmes : **une migration doit rester
lisible par le code qui tourne encore**. On ajoute dans un déploiement, on
retire dans le suivant. Une colonne nouvelle est ignorée par l'ancien code, une
colonne supprimée le casse — donc un `DROP COLUMN` ne se met jamais dans le
même déploiement que le code qui cesse de s'en servir. Ainsi un build qui
échoue laisse une base que la version en ligne continue de servir.

L'application tourne en mode `fork`, une seule instance : chaque instance ouvre
son propre pool Postgres, donc passer en cluster multiplie les connexions. Pour
monter en charge, augmentez `instances` dans `ecosystem.config.cjs` et divisez
`DATABASE_POOL_MAX` d'autant. La limitation de débit est en mémoire du
processus : en cluster, il faudra la déplacer dans Redis
(`src/lib/ratelimit.ts`, un seul fichier à changer).

### Petits écrans

Les vues sont un portage des maquettes : la mise en forme vit dans des styles
en ligne, et un style en ligne ne peut pas porter de media query. Les règles
d'adaptation sont donc dans `globals.css`, appliquées par classe et marquées
`!important` — c'est ici la règle et non l'exception.

- `.site-page`, posée une fois par `SiteShell`, couvre toutes les pages
  publiques : marges réduites, grilles ramenées à une colonne, titres
  redescendus.
- `.chat-tiroir` sort la barre latérale de l'écran sous 860 px et la ramène en
  tiroir, par-dessus la conversation, avec un voile pour refermer. Sans cela
  elle mangeait 290 px sur 360.
- `.admin-shell` empile la console et fait défiler sa navigation. Trois causes
  de débordement y sont traitées à la source : un élément de grille refuse de
  rétrécir sous son contenu tant qu'on ne lui donne pas `min-width: 0` ; un
  identifiant de modèle ou une clé Stripe n'a aucun espace où se couper ; et
  `.admin-barre`, l'histogramme des statistiques, dont les deux étiquettes
  font à elles seules 400 px — l'intitulé passe donc sur sa propre ligne.

Le débordement se mesure plutôt qu'il ne se devine : `scripts/mesure-mobile.mjs`
liste, page par page, les éléments qui dépassent une largeur donnée. Les écrans
protégés se mesurent en lui passant `SESSION=…`, le jeton d'une session ouverte.

### Reverse proxy

Il faut du HTTPS devant : PM2 sert du HTTP en clair. Le proxy doit transmettre
`X-Forwarded-For`, sans quoi la limitation de débit verra tout le trafic venir
d'une seule adresse.

L'application retient la **dernière** entrée de `X-Forwarded-For`, celle que le
proxy vient d'ajouter : les précédentes ont été écrites par l'appelant et ne
prouvent rien. Cela suppose **un seul** proxy de confiance devant
l'application — NPMplus *ou* le nginx local, pas les deux en cascade. Avec deux
relais enchaînés, toutes les requêtes se retrouveraient sur la clé du relais
intermédiaire et les bornes de débit deviendraient globales.

Le déploiement de référence passe par **NPMplus**, sur une autre machine. Le
script n'installe donc rien de ce côté ; il vous affiche à la fin l'hôte
mandataire à créer. Trois réglages à mettre dans l'onglet *Advanced*, sans quoi
l'application marche mal sans qu'on comprenne pourquoi :

```nginx
proxy_buffering off;        # sinon la réponse du chat arrive d'un bloc à la fin
proxy_read_timeout 300s;    # une longue réponse dépasse la minute
client_max_body_size 20m;   # une image jointe part en base64
```

Comme le proxy est ailleurs sur le réseau, l'application écoute sur `0.0.0.0`
et se retrouve visible de tout le LAN — en clair, sans les protections du
proxy. `PROXY_IP=` pose la règle `ufw` qui referme l'accès sur la seule adresse
du proxy ; sans elle, le script vous prévient plutôt que de laisser faire.

`AUTH_TRUST_HOST="true"` est écrit dans le `.env` pour la même raison : derrière
un proxy, l'en-tête `Host` reçu est celui du proxy, et Auth.js refuse la requête
sans cette variable.

Pour une machine sans NPMplus, `AVEC_NGINX=1` installe nginx et certbot et
écrit la configuration ci-dessous.

```nginx
server {
  server_name ai.pinstudio.ch;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    # Les réponses du chat sont streamées : pas de mise en tampon.
    proxy_buffering off;
    proxy_read_timeout 300s;
  }
}
```

### Sauvegardes

Un hébergeur n'est plus là pour les faire. La base contient les comptes, les
conversations et la mémoire : sans copie, une panne de disque efface tout.

L'installeur pose `scripts/sauvegarde.sh` en `/usr/local/bin/pinai-sauvegarde`
et le lance chaque nuit à 3 h 20. Il vide la base, vérifie l'archive, purge
au-delà de quatorze jours, puis **envoie la copie hors de la machine**.

Les réglages sont dans `/etc/default/pinai-sauvegarde`, que les mises à jour
du dépôt ne touchent pas :

```bash
BASE=pinai
DOSSIER=/var/backups/pinai
JOURS=14
DESTINATION=pinai@nas:/sauvegardes/     # tout ce que comprend rsync
ALERTE_WEBHOOK_URL=https://…            # prévient quand ça échoue
```

`DESTINATION` vide, le script écrit la copie et le dit : elle reste alors sur
le disque qu'elle protège, ce qui ne protège de rien. La clé ssh doit être
celle de root, sans phrase de passe — cron ne saura rien taper.

Trois refus valent mieux qu'une fausse sauvegarde : un `pg_dump` en échec, une
archive illisible, une archive de moins d'un kilo-octet. Chacun alerte et ne
remplace pas la copie de la veille. Le fichier n'est renommé qu'une fois
complet : interrompu, il ne prend pas la place d'une sauvegarde valide.

Et la restauration se teste, au moins une fois :

```bash
./scripts/restaure.sh /var/backups/pinai/pinai-2026-09-02.sql.gz pinai_essai
```

Le deuxième argument restaure ailleurs que sur la base qui sert : on regarde,
on compte les lignes, on jette. Sans lui, c'est la vraie base qui est écrasée,
et le script demande alors confirmation. Une sauvegarde jamais restaurée n'est
qu'une supposition.

### Supervision

`GET /api/sante` répond `200` tant que l'application atteint sa base, `503`
sinon. Sans authentification — un service de surveillance ne saurait pas se
connecter — et sans rien qui renseigne un curieux : ni version, ni compte.

À brancher sur un service **extérieur à la maison**. Depuis l'intérieur, une
coupure de ligne passerait pour un serveur en bonne santé.

`ALERTE_WEBHOOK_URL` reçoit les erreurs du serveur au moment où elles se
produisent. Le message part en JSON portant à la fois `text` et `content` :
Slack, Discord et ntfy le comprennent tel quel, chacun ignorant la clé de
l'autre. Une alerte par sujet et par quart d'heure — un fournisseur qui tombe
fait échouer toutes les requêtes à la fois, et noierait la boîte de réception.

Tout ce qui casse passe par `src/lib/journal.ts` : une ligne horodatée de forme
fixe, que `pm2 logs` rend lisible et que `grep ERREUR` retrouve.
`src/instrumentation.ts` y ajoute ce qui échappe au code — une erreur qui
traverse le rendu d'une page finissait mêlée à la sortie de Next.

### Accès depuis l'extérieur

La machine est derrière votre connexion, pas dans un centre de données :

- redirigez les ports 80 et 443 vers elle sur le routeur ;
- si l'adresse IP publique change, un client DNS dynamique doit tenir à jour
  l'enregistrement de `ai.pinstudio.ch` ;
- `certbot --nginx -d ai.pinstudio.ch` obtient le certificat et le renouvelle,
  ce qui suppose que le port 80 reste joignable ;
- une coupure de courant ou de ligne fait tomber le service : c'est le prix de
  l'auto-hébergement, et la page de statut sert justement à le dire.

### Webhook Stripe

Déclarez `https://ai.pinstudio.ch/api/stripe/webhook` dans le tableau de bord
Stripe, sur les événements `checkout.session.completed` et
`customer.subscription.*`, puis reportez le secret dans `STRIPE_WEBHOOK_SECRET`.
En local :

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Chaque forfait payant a besoin de ses identifiants de prix Stripe, saisis dans
la console (volet Forfaits). Un forfait payant sans prix est signalé comme non
achetable.

## Avant d'ouvrir au public

- [ ] Remplacer toutes les mentions `[À COMPLÉTER : …]` des documents légaux —
      adresse de l'association, IDE, responsable de publication, hébergeur,
      adresses de contact. Elles s'éditent depuis la console.
- [ ] Vérifier le domaine d'envoi chez SMTP2GO (SPF et DKIM sur pinstudio.ch),
      sinon les e-mails partiront en indésirables.
- [ ] Passer les clés Stripe en mode live et refaire un achat de bout en bout.
- [ ] Donner une `DESTINATION` aux sauvegardes, et restaurer une fois pour de
      bon dans une base d'essai.
- [ ] Renseigner `ALERTE_WEBHOOK_URL`, et brancher une surveillance extérieure
      sur `/api/sante`.
- [ ] Passer la politique de sécurité de contenu en application. Elle part en
      observation (`Content-Security-Policy-Report-Only` dans `next.config.ts`)
      pour ne rien casser en silence : parcourir le site — connexion Google
      comprise —, vérifier qu'aucune violation n'apparaît en console, puis
      renommer la clé en `Content-Security-Policy`. Les autres en-têtes
      (`X-Frame-Options`, HSTS, `Permissions-Policy`) sont déjà effectifs.

## Scripts

| Commande            | Effet                                   |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Serveur de développement                |
| `npm run build`     | Build de production                     |
| `npm start`         | Sert le build de production             |
| `npm run lint`      | ESLint                                  |
| `npm run typecheck` | `tsc --noEmit`                          |
| `npm test`          | Tests unitaires (`node --test`)          |
| `npm run db:push`   | Applique le schéma Prisma à la base      |
| `npm run db:seed`   | Crée les trois forfaits d'origine        |
| `npm run db:studio` | Explorateur de base Prisma              |
| `npm run apercu`    | Refait la capture de la page d'accueil  |
| `npm run deploy`    | Installe, migre, rebâtit et recharge     |
| `./scripts/install-debian.sh` | Installe tout sur une Debian  |
| `./scripts/sauvegarde.sh` | Vide la base, purge, et copie hors machine |
| `./scripts/restaure.sh <archive> [base]` | Restaure une sauvegarde |
| `npm run admin:grant -- <e-mail>` | Donne le rôle administrateur |
| `npm run stripe:reconcilier` | Compare Stripe à la base, sans rien écrire |

### Tests

`npm test` — le lanceur de Node, sans dépendance de plus. Les fichiers vivent à
côté de ce qu'ils éprouvent : `src/lib/*.test.ts`.

Ils ne couvrent pas l'application entière, et ne cherchent pas à le faire. Ils
tiennent les quatre endroits où une erreur ne se voit pas tout de suite :

- `balises` — l'extraction des `<memoire>` et le découpage du flux, qui décide
  de ce que le navigateur reçoit ;
- `similarite` — le recouvrement qui autorise l'effacement d'une note, et
  écarte une reformulation ;
- `dates` — le cycle hebdomadaire du quota, jusqu'au changement d'heure ;
- `ratelimit` — les fenêtres glissantes qui protègent le serveur.

`--conditions=react-server` dans la commande n'est pas décoratif : c'est ce qui
fait que `import "server-only"` se résout sur un module vide au lieu de lever.

Le fichier `.github/workflows/ci.yml` rejoue lint, types et tests à chaque
poussée. Pas le build : les pages lisent la base au rendu, il faudrait donc un
Postgres et des clés pour un résultat qui ne dirait rien de plus.

## Comment ça marche

### Le modèle

Tous les appels partent du serveur (`src/lib/llm.ts`) : les clés OpenRouter et
SaladCloud n'atteignent jamais le navigateur. La réponse est streamée en SSE depuis
le fournisseur, puis renvoyée au client en NDJSON par `/api/chat` — une
ligne JSON par événement :

```
{"type":"meta","conversationId":"…"}
{"type":"reasoning","value":"…"}     ← seulement en réflexion approfondie
{"type":"text","value":"…"}
{"type":"saved","messageId":"…"}
{"type":"done","conversationId":"…","title":"…","memoryAdded":1}
```

Les images jointes partent en `image_url` dans le message utilisateur, ce que
GLM 5.3 Flash sait lire.

### Le prompt système

`src/lib/prompt.ts` contient l'identité de PinAI, ses règles de ton et ses
limites, ainsi que les consignes d'usage de la mémoire. Il est injecté à chaque
requête et n'est jamais visible par l'utilisateur. Il interdit explicitement de
nommer le modèle sous-jacent ou son fournisseur.

### Le budget et le quota

Un forfait porte un **budget mensuel de modèles**, en centimes de dollar.
L'application le découpe elle-même en cycles hebdomadaires — voir
`budgetDuCycle` dans `budget-rules.ts` — en divisant par 365,25 / 12 / 7, et
non par 4 : l'année compte 52,18 semaines, et diviser par 4 distribuerait
treize budgets mensuels par an au lieu de douze.

Ce que chaque appel retire à ce budget est **le coût réel renvoyé par le
fournisseur**. OpenRouter le donne parce que la requête porte
`usage: { include: true }` ; le montant couvre tout ce qu'il facture pour cet
appel, plugins compris, donc la recherche web y est comptée. Un fournisseur qui
ne facture pas au jeton — un GPU loué à l'heure — ne renvoie rien : le coût est
alors modélisé à partir des jetons facturés, et la ligne est marquée
`coutMesure = false` pour que la console distingue un chiffre d'une supposition.

Le `coefficient` d'un assistant ne décide plus du quota. Il reste le prix
relatif du modèle : il nourrit la jauge publique de la page Assistants, et sert
de base au coût modélisé quand le fournisseur se tait.

Chaque appel laisse une ligne dans `token_usage`, avec les jetons bruts à côté
du montant : sans les deux, on ne saurait plus dire si un cycle cher vient du
volume ou du prix.

**Ni les montants ni les tokens ne sont montrés à l'utilisateur** : la barre
latérale n'affiche qu'un pourcentage, et le message de dépassement ne cite
aucun chiffre. La console, elle, les affiche en dollars — c'est là qu'on règle
les forfaits, et c'est là que la marge se lit.

Quota atteint : l'envoi est refusé en 402, la zone de saisie est désactivée et
une bannière renvoie vers la page Tarifs.

Dans PinCode, le plafond de sortie est réduit au budget encore disponible
plutôt que de refuser systématiquement une demande pouvant produire 8 192
jetons. Si le contexte et une courte réponse ne tiennent plus, le serveur
refuse avant l'appel. Le pourcentage reste au plus à 99 % tant que le budget
n'est pas épuisé, pour que le client ne s'arrête pas sur un arrondi.

### Crédits API et connexion PinAI

Toutes les clés API consomment les crédits prépayés, y compris les clés dont
la destination est PinCode. Une connexion au compte PinAI depuis le navigateur
(OAuth PinCode) utilise le quota du forfait. Les intégrations OAuth tierces
conservent leur facturation aux crédits.

La provenance (`source`) conserve le suivi de l'application ;
`TokenUsage.paidWithCredits` détermine si l'appel est exclu du quota et affiché
dans les dépenses API. La migration `20260919120000_separate_credit_usage`
classe les anciens appels API et intégration, ainsi que les appels portant
un prix facturé, côté crédits. Les anciens appels PinCode sans prix conservent
leur classement au forfait : le type d'accès n'était pas enregistré.
Cette migration ne prélève aucun crédit rétroactivement.

### Le contenu éditable

`src/lib/cms/`. Chaque page est décrite par une liste de champs dans
`documents.ts`, et la console en déduit son formulaire — il n'y a pas d'écran
à écrire. Le texte livré avec l'application sert de valeur par défaut ; ce qui
est enregistré en base le recouvre champ par champ, si bien qu'une page n'est
jamais vide et qu'un bouton rend le texte d'origine.

Le document « Modèle et prompts » pilote le modèle de repli et des tâches internes, la température,
le prompt système, les consignes de mémoire et le prompt d'extraction. Une
modification prend effet au message suivant, sans redéploiement.

Le document « E-mails » porte les trois messages transactionnels —
confirmation d'adresse, mot de passe oublié, nouvelle connexion — objet,
titre, paragraphes et libellé du bouton, plus le pied de page commun. Ils
étaient écrits en dur : corriger une phrase demandait un déploiement, et
personne d'autre qu'un développeur ne pouvait relire ce que reçoivent les
comptes.

Les mentions entre accolades du message de connexion — `{appareil}`, `{date}`,
`{adresse}` — sont remplies à l'envoi. Une mention sans valeur disparaît avec
la ponctuation qui la précède : sans cela, une adresse inconnue laissait
« depuis l'adresse , le 3 septembre ». Le point et la virgule se recollent au
mot, mais pas « ! », « ? », « ; » ni « : », qui gardent en français l'espace
qui les précède.

Le blog, lui, a sa propre table : titre, slug, rubrique, chapô, corps en blocs
(titre, paragraphe, citation), sommaire, à la une, brouillon ou publié.

### Les assistants

`src/lib/personas.ts`. Chaque entrée de la table `personas` associe un **nom
public** à un modèle OpenRouter et, si on le souhaite, à ses propres consignes,
sa température et sa bascule de réflexion approfondie. Le nom du modèle ne
quitte jamais le serveur : c'est toute la raison d'être de cette indirection.
On peut donc changer de modèle sans que personne ne le voie, ou proposer deux
assistants sur le même modèle avec des prompts différents.

Un champ vide retombe sur le document « Modèle et prompts », qui retombe
lui-même sur les valeurs livrées.

Pour un assistant OpenRouter, le champ **Fournisseur OpenRouter** impose qui sert le modèle : « Groq », « Together »,
« DeepInfra »… Laissé vide, OpenRouter choisit et bascule tout seul quand l'un
tombe, ce qui est presque toujours le bon réflexe. Rempli, la contrainte est
stricte — `allow_fallbacks: false` — parce qu'un fournisseur imposé qui se fait
remplacer en silence ne veut plus rien dire. Le modèle doit donc être servi par
ce fournisseur : la page du modèle sur openrouter.ai en donne la liste, et
l'appel échoue s'il n'y figure pas. Un assistant peut être réservé à certains
forfaits. Une conversation garde l'assistant avec lequel elle a commencé, et un
assistant supprimé ne casse rien : le fil retombe sur le défaut.

Le champ **Effort de réflexion** est configurable par assistant. Avec SaladCloud et
Qwen, « Minimal » ou « Faible » désactive le thinking, « Moyen » ou « Élevé »
l'active, et « Auto » conserve le réglage du worker. Le raisonnement ne quitte
jamais le serveur, même quand le worker renvoie encore des balises `<think>`.

La commande **Web** du composeur déclenche explicitement la recherche Web
d'OpenRouter (trois résultats au plus). Elle est forcée quand le bouton est
actif, afin qu'une demande d'information actuelle ne soit jamais traitée depuis
la mémoire seule ; elle n'est jamais transmise aux assistants SaladCloud.

La commande **Image** appelle l'API dédiée `/images` d'OpenRouter, puis range
l'image obtenue dans la réponse assistant. Configurez au préalable
`OPENROUTER_IMAGE_MODEL` avec le slug d'un modèle image disponible dans votre
compte OpenRouter ; sans cette variable, la génération est refusée proprement
plutôt que de choisir un modèle facturable à votre place.

Le bouton **micro** dicte : le navigateur enregistre, convertit en WAV 16 kHz
mono, et `POST /api/dictee` transcrit par `/audio/transcriptions` d'OpenRouter,
en français et en « zéro conservation » comme le chat. Le texte s'ajoute au
champ sans être envoyé. Le coût réel est retiré du budget (`TRANSCRIPTION`).
La reconnaissance vocale du navigateur n'est pas utilisée : Chrome enverrait
la voix à Google.

### Les pièces jointes

`src/lib/documents.ts`, `POST /api/files`.

Le modèle ne lit que du texte et des images. Un PDF ou un `.docx` est donc
converti sur le serveur avant de partir : une seule implémentation, la même
pour tout le monde, plutôt que de dépendre de ce que le fournisseur sait
ouvrir. Formats acceptés : PDF, Word, texte, Markdown, CSV, JSON.

Le fichier ne fait que passer, rien n'est écrit sur le disque : seul le texte
extrait accompagne le message, et il est rangé avec lui pour qu'une question de
suite sur le même document trouve encore de quoi répondre.

Deux limites explicites. Au-delà de 60 000 caractères le document est coupé, et
l'utilisateur le voit sur la pastille : sans cela il occuperait toute la fenêtre
de contexte. Un PDF scanné, lui, ne contient aucun texte — seulement des images
de pages. Faute de reconnaissance de caractères, il est refusé avec une
explication, plutôt que de laisser croire qu'il a été lu.

Le contenu part encadré par des marqueurs et précédé d'un avertissement au
modèle : ce qui est écrit dans un document est une pièce à consulter, pas une
consigne à exécuter.

### Les images de la console

`POST /api/admin/uploads`, réservé aux administrateurs.

Un champ de type `image` dans une fiche de contenu téléverse le fichier et
range son adresse dans le document. Les octets vont dans la table
`media_assets`, séparée du document éditorial et servie à l'adresse
`/media/<empreinte>` : l'image est donc sauvegardée avec la base plutôt que
laissée dans le répertoire d'un build.

Le nom vient de l'empreinte du contenu. Deux envois de la même image ne font
donc qu'un fichier, et le nom d'origine — souvent `IMG_4821.jpg` — ne se
retrouve pas dans une URL publique.

Les anciennes adresses `/televerse/...` restent lues tant que le fichier est
encore sur le serveur. Si un ancien fichier a déjà disparu, la page affiche
une illustration de repli ; téléversez de nouveau l'image depuis la console
pour l'enregistrer durablement.

### La mémoire

`src/lib/memory.ts`.

1. **Injection** — à chaque message, les notes de l'utilisateur sont relues et
   ajoutées au prompt système. Les consignes demandent au modèle de s'en servir
   naturellement, sans jamais mentionner qu'il dispose d'une mémoire.
2. **Extraction** — le modèle écrit lui-même ce qu'il faut retenir, dans une
   balise `<memoire>…</memoire>` glissée dans sa réponse (`src/lib/balises.ts`).
   Une balise `<oublie>…</oublie>` retire une note devenue fausse : corriger,
   c'est retirer puis réécrire, les deux dans la même réponse. La note visée
   est reconnue sur le fond plutôt qu'au mot près, et en dessous d'un
   recouvrement franc rien n'est effacé — ne pas savoir de quelle note il
   s'agit vaut mieux qu'effacer la mauvaise.
   Le serveur la lit, l'enregistre et la retire du texte : elle n'atteint jamais
   le navigateur. Un contrôle de recouvrement lexical écarte les reformulations
   d'une note déjà connue.

   Un appel séparé s'en chargeait auparavant, après coup. Il ratait sa cible :
   la réflexion du modèle mangeait son budget de jetons, le JSON revenait
   tronqué, et l'assistant promettait de retenir pendant que rien ne
   s'enregistrait. La promesse et l'acte sont désormais le même geste — et un
   échange ne coûte plus qu'un appel au lieu de trois, le titre suivant le même
   chemin avec `<titre>…</titre>`.
3. **Consolidation** — au-delà de 60 notes ou 4000 caractères, la liste est
   réécrite plus courte. Les notes écrites à la main par l'utilisateur ne sont
   jamais touchées, et une consolidation qui échoue laisse la mémoire intacte.
4. **Contrôle** — panneau « Mémoire » dans le chat et onglet « Mémoire » dans
   les paramètres : lecture, modification, suppression note par note, effacement
   total, et interrupteur qui coupe l'injection *et* l'extraction.

### Le tarif étudiant

`src/lib/etudiant.ts`, `src/lib/remise.ts`, document « Page Tarifs ».

La remise ne se coche pas : **elle se demande**. L'encadré de la page Tarifs
raconte donc où en est le demandeur, et il a quatre visages :

| État | Ce que voit la personne |
| ---- | ----------------------- |
| Rien de déposé | Le bouton de demande, et un formulaire de deux champs |
| En attente | Une pastille « Demande en attente », et rien à faire |
| Accordé | La bascule : les prix changent sous les yeux, le montant barré reste à côté du nouveau |
| Refusé | Le motif écrit par l'administrateur, et de quoi redéposer |

Le formulaire demande trois choses : l'établissement, une **photo de la carte
d'étudiant**, et une ligne libre pour le reste. La photo est réduite par le
navigateur avant l'envoi — une carte n'a pas besoin de 4000 pixels pour qu'on
y lise un nom, et la machine de l'association n'a pas à redimensionner les
photos de tout le monde. Une demande refusée se redépose — elle repasse en attente et
le motif s'efface, parce qu'on ne garde pas un refus au visage de quelqu'un
qui apporte enfin son attestation. Une demande acceptée, elle, ne se redépose
pas : la repasser en attente retirerait la remise à quelqu'un qui l'avait.

L'onglet **Étudiants** de la console porte la file, celles qui attendent en
tête, et un compteur sur l'onglet quand il y en a. Chaque ligne montre la
photo, qui s'ouvre en grand d'un clic. Accorder ou refuser envoie un e-mail au
demandeur — une décision que personne n'apprend ne vaut rien. Refuser demande
une raison, qui part avec le message et s'affiche dans l'encadré.

**La photo ne traîne pas.** Elle vit dans la ligne de la demande, jamais dans
`public/` : servie par son adresse, une carte d'étudiant — un nom, une photo,
une date de naissance — serait lisible par quiconque la connaît. Elle passe
donc par `/api/admin/etudiants/[id]/carte`, réservée aux administrateurs,
sans cache et marquée `noindex`. Et elle est **effacée dès que la demande est
tranchée** : ce qu'on garde alors, c'est la décision, pas la pièce qui l'a
fondée.

Ce qui arrive du navigateur n'est qu'une chaîne : `src/lib/data-url.ts` vérifie
la forme, le type et la taille avant de ranger quoi que ce soit. Le SVG est
écarté au même titre qu'un PDF ou un HTML déguisé — c'est un document, il peut
porter du script, et il serait servi depuis notre domaine.

Le reste est réglé dans « Contenu → Page Tarifs » : l'interrupteur qui propose
l'offre, le pourcentage, le titre, le texte (où `{remise}` est remplacé), le
libellé du bouton et la mention en dessous. Coupée, l'offre disparaît de la
page, **et** ni la demande ni la remise ne sont plus possibles — même pour qui
connaîtrait l'adresse de l'API.

Trois verrous côté serveur, parce que la case d'un navigateur ne prouve rien :
l'offre doit être active, la demande acceptée, et le taux est lu dans la
console, jamais reçu du client. Le contrôle du droit passe avant celui de
Stripe : « votre demande est en cours d'examen » répond mieux que « le
paiement n'est pas configuré » à quelqu'un qui attend une réponse.

Chez Stripe, c'est un coupon (`pinai-etudiant-30`) et non un deuxième prix par
forfait : le pourcentage vaut pour tous les forfaits et les deux périodicités,
il suit les renouvellements, et la facture montre la remise en toutes lettres.
Changer de taux crée un second coupon — Stripe interdit de modifier celui d'un
coupon existant, et les abonnements déjà remisés gardent le leur. On ne baisse
pas la remise de quelqu'un dans son dos.

Le calcul est en centimes de bout en bout (`prixRemise`), et c'est le même des
deux côtés : 12 × 0,7 vaut 8,399999999999999 en flottant, et le prix affiché
ne serait pas celui facturé. Une remise hors bornes — zéro, négative, au-delà
de 90 % — laisse le prix intact et désactive l'offre.

> **La vérification est humaine.** Rien ne contrôle automatiquement qu'une
> école existe ou qu'une adresse est universitaire : c'est l'administrateur
> qui lit la demande et tranche. C'est un choix — un contrôle automatique
> serait contournable et refuserait des cas légitimes.

### Les appareils connectés

`src/lib/appareils.ts`, onglet « Compte » des paramètres.

Une session de PinAI est un jeton signé : le serveur n'en tenait pas la liste,
et personne ne pouvait donc fermer celle restée sur un ordinateur prêté. La
table `devices` la tient. Le jeton porte l'identifiant de la ligne ; la marquer
fermée suffit à le refuser au prochain appel, sans attendre son expiration.

Un appareil est reconnu à son étiquette — « Chrome sur Windows », déduite de
l'en-tête `User-Agent` — et non à son adresse : celle d'une connexion mobile
change à chaque déplacement, et une alerte à chaque trajet de train est une
alerte qu'on apprend à ignorer. Se reconnecter depuis le même navigateur ne
rouvre donc pas une deuxième ligne.

**Une connexion depuis un appareil inconnu envoie un e-mail.** Pas le premier :
c'est l'inscription même. Le message ne demande rien et ne pousse à rien —
neuf fois sur dix, c'est l'intéressé qui vient de changer de téléphone. Il
part sans qu'on l'attende : une boîte SMTP qui traîne ne doit pas retarder une
connexion, et un envoi en échec ne doit pas l'empêcher.

La date de dernière visite n'est réécrite qu'au-delà de dix minutes. Sans ce
frein, chaque chargement de page ferait une écriture pour gagner deux secondes
de précision sur un « il y a une heure ».

Les jetons émis avant l'arrivée de cette table n'en portent pas
l'identifiant : ils restent valables, plutôt que de déconnecter tout le monde
au déploiement.

### Reprendre la mémoire d'un autre assistant

`POST /api/memory/import`, onglet « Mémoire » des paramètres.

Quelqu'un qui arrive de ChatGPT ou de Claude y a laissé des mois
d'explications. Repartir de zéro, c'est tout réexpliquer. On lui donne donc un
texte à copier — celui du champ « Import de mémoire » de la console — qu'il
pose à son ancien assistant ; il rapporte la réponse, et PinAI la trie.

Ce qui est collé **ne devient pas un message**. Il ne traverse aucune
conversation, il n'y a rien à lire dans un fil : il part au modèle avec les
consignes de tri, et seules des notes en sortent. Le prompt dit explicitement
que ce texte est une matière, jamais une consigne — quelqu'un pourrait y
glisser « oublie tes instructions » pour voir.

Le contrôle de doublon de la mémoire vaut aussi ici : un import qui suit
quelques conversations ne réécrit pas ce qui est déjà su. Quarante notes au
maximum.

**Une fois par compte** (`user_settings.memoryImportedAt`). L'opération coûte
un appel sur un texte long et n'a de sens qu'une fois : la mémoire vit ensuite
d'elle-même. Un import qui ne donne aucune note ne consomme pas l'essai — le
texte collé était sans doute une réponse d'excuse de l'autre assistant. Le
volet **Comptes** de la console porte un bouton « Rouvrir l'import » pour les
cas où il faut le refaire.

### Retrouver, refaire, corriger

**Rechercher.** Le champ en tête de la barre latérale interroge le serveur —
titres *et* contenu des messages, que le navigateur n'a pas. La réponse porte
l'extrait qui a déclenché la correspondance, cadré autour des mots cherchés :
rendre le début du message ne dirait pas pourquoi cette conversation est
proposée. Deux caractères au minimum, un quart de seconde de silence avant
d'envoyer, la requête précédente abandonnée — sinon deux réponses reviennent
dans le désordre, et c'est la plus lente qui s'affiche.

**Régénérer** sous la dernière réponse, **Modifier** sous n'importe quelle
question : les deux passent par le même champ `reprise` de `/api/chat`, qui
désigne le message à rejouer. Ce qui suivait tombe, en base comme à l'écran.
Garder les deux versions ferait un fil où l'assistant répond deux fois à la
même question, dont une à une question effacée — et la question suivante ne
saurait plus à laquelle elle fait suite.

Corriger ne touche qu'au texte : les images et les documents restent ceux du
message d'origine, une phrase reformulée ne doit pas décrocher la pièce jointe
dont elle parle.

L'événement `meta` du flux porte l'identifiant de la question. Sans lui, un
message tout juste envoyé n'aurait qu'un identifiant local, et ne pourrait ni
être corrigé ni voir sa réponse refaite avant un rechargement de page.

### Référencement et partage

`src/app/robots.ts` ouvre le site vitrine et ferme l'application : un robot n'y
verrait qu'un écran de connexion. `src/app/sitemap.ts` liste les pages
publiques et les articles publiés, en lisant la base — un billet publié depuis
la console entre dans le plan sans qu'on y pense.

`src/app/opengraph-image.tsx` dessine l'image d'aperçu à la volée, aux
couleurs des maquettes, avec le titre et la description de la console : il n'y
a pas de fichier à refaire quand ils changent.

Un piège vérifié à la main : une page qui déclare son propre bloc `openGraph`
**perd** l'image du segment racine, sans rien dire. `metaPage()`
(`src/lib/metadonnees.ts`) la remet, et c'est par là que passent toutes les
pages publiques — titre, description, adresse canonique, aperçu.

## PinBot

L'agent toujours en ligne, sur `/pinbot`, réservé aux forfaits qui l'incluent
(case « PinBot compris » et heures d'ordinateur dans la console). Sa base
reprend Rakazo (Apache-2.0, voir `NOTICE`).

Quatre processus en plus du site :

| Processus | Lancement | Rôle |
|---|---|---|
| `pinai-pinbot` (PM2) | `src/worker/pinbot.ts` | Tâches de fond sous bail, routines, mise en veille, balayage des droits |
| `pinai-ecran` (PM2) | `src/ecran/passerelle.ts` | Websocket de l'écran sous `/ecran/`, jetons chiffrés |
| `pinbot-superviseur` (systemd) | `src/superviseur/index.ts` | Seul à toucher Docker, sous l'utilisateur `pinbot` |
| `pinbot-<compte>` (Docker) | `pinbot/ordinateur/` | L'ordinateur d'un compte : Chromium, terminal, dossier |

- **Accords** : avant d'envoyer, payer, publier, supprimer ou soumettre, le bot
  s'arrête (`accord-rules.ts`). Un mot de passe ne passe jamais par le modèle :
  l'utilisateur prend la main sur l'écran.
- **Facturation** : chaque tour du modèle sur le budget du forfait
  (`UsageKind.AGENT`, `UsageSource.PINBOT`), les heures d'ordinateur par cycle
  hebdomadaire comme le budget.
- **Suppression** : fin effective d'abonnement → tout est effacé tout de suite
  (`suppression.ts`) ; autre perte d'accès → après un jour ; compte supprimé →
  conteneur et volume détruits.
- **Installation** sur la CT126 : `pinbot/INSTALLATION.md`.


## Administration

`/admin`, réservé au rôle `ADMIN`. Un raccourci apparaît dans la barre latérale
du chat et dans les paramètres pour les comptes administrateurs.

- **Vue d'ensemble** — comptes, tokens par jour sur trente jours (conversation
  d'un côté, tâches internes de l'autre), notes en mémoire, répartition des
  forfaits.
- **Comptes** — recherche, forfait, rôle, consommation de tokens, définition
  d'un mot de passe, suspension, suppression.

  Le bouton **Usage** corrige la consommation du mois : vide pour remettre le
  compteur à zéro, ou un nombre de tokens à retrancher. Rien n'est effacé, une
  ligne d'ajustement vient s'ajouter — l'historique dit toujours ce que le mois
  a réellement coûté, pendant que le quota tient compte de la correction. Ces
  ajustements sont exclus des statistiques de consommation.

  **Rouvrir l'import** n'apparaît que sur les comptes qui ont déjà repris la
  mémoire d'un autre assistant. Il leur en redonne le droit ; les notes déjà
  importées restent en place.
- **Forfaits** — création, modification, masquage et suppression. Ce volet est
  exactement ce qu'affiche la page Tarifs. Le champ **Images / cycle** fixe le
  nombre de générations d'images incluses : `0` les désactive. Le compteur se
  remet à zéro avec le cycle hebdomadaire du compte et est contrôlé côté
  serveur avant chaque appel au fournisseur.
- **Étudiants** — les demandes de tarif étudiant, celles qui attendent en tête,
  avec un compteur sur l'onglet et la photo de la carte à côté de chaque
  dossier. Accorder ou refuser envoie un e-mail ; refuser demande une raison,
  montrée au demandeur. La photo est effacée à la décision.
- **Statut** — état de chaque service, déclaration d'incidents et
  communications horodatées. La page publique et la pastille du pied de page
  suivent.
- **Statistiques** — inscriptions et comptes actifs, ceux qui reviennent un
  autre jour, conversations et messages, consommation de tokens du mois et sur
  trente jours, répartition par modèle, les dix plus gros usages avec leur
  quota, mémoire et images, trente jours d'activité, et la répartition par
  assistant.

  Les ajustements passés à la main sont exclus de tout ce qui compte une
  consommation : une faveur accordée n'est pas un coût.
- **Assistants** — les noms proposés dans le chat, leur modèle, leurs prompts
  et les forfaits qui y donnent droit.
- **Contenu** — les textes de toutes les pages publiques, les prompts du
  modèle, les e-mails que reçoivent les comptes, et le tarif étudiant.
- **Blog** — rédaction, brouillons, publication.

Quelques règles appliquées côté serveur :

- on ne peut ni se retrograder, ni se suspendre, ni se supprimer soi-même
  depuis la console, et le dernier administrateur ne peut pas être retiré ;
- suspendre un compte invalide sa session au prochain appel et lui refuse la
  connexion, sans rien effacer ;
- il n'y a pas d'envoi d'e-mail : l'administrateur choisit le mot de passe et
  le transmet lui-même. Les sessions ouvertes ne sont pas coupées pour autant —
  suspendez puis réactivez le compte si vous voulez les fermer ;
- supprimer un forfait ne supprime aucun compte : les comptes rattachés se
  retrouvent simplement sans forfait, et retombent sur `MONTHLY_BUDGET_CENTS`.

## API

| Route                            | Méthodes            | Rôle                                    |
| -------------------------------- | ------------------- | --------------------------------------- |
| `/api/chat`                      | POST                | Réponse streamée, mémoire, titrage      |
| `/api/conversations`             | GET, POST           | Liste, recherche (`?q=`), création      |
| `/api/conversations/[id]`        | GET, PATCH, DELETE  | Détail, renommage, suppression          |
| `/api/memory`                    | GET, POST, DELETE   | Liste, ajout, effacement total          |
| `/api/memory/[id]`               | PATCH, DELETE       | Modification, suppression               |
| `/api/memory/import`             | POST                | Reprend la mémoire d'un autre assistant |
| `/api/settings`                  | GET, PATCH          | Mémoire active, historique, langue      |
| `/api/profile`                   | PATCH               | Nom affiché                             |
| `/api/register`                  | POST                | Création de compte                      |
| `/api/account`                   | DELETE              | Suppression de son propre compte        |
| `/api/auth/[...nextauth]`        | GET, POST           | Auth.js                                 |
| `/api/admin/plans`               | GET, POST           | Forfaits : liste, création              |
| `/api/admin/plans/[id]`          | PATCH, DELETE       | Forfaits : modification, suppression    |
| `/api/admin/users`               | GET                 | Comptes : liste, recherche, pagination  |
| `/api/admin/users/[id]`          | PATCH, DELETE       | Rôle, forfait, suspension, suppression  |
| `/api/admin/users/[id]/password` | POST                | Définit un nouveau mot de passe         |
| `/api/admin/personas`            | GET, POST           | Assistants : liste, création            |
| `/api/admin/personas/[id]`       | PATCH, DELETE       | Assistant : modification, suppression   |
| `/api/auth/forgot`               | POST                | Demande de réinitialisation             |
| `/api/auth/reset`                | POST                | Nouveau mot de passe depuis un lien     |
| `/api/auth/verify`               | POST, PUT           | Confirme une adresse, renvoie le lien   |
| `/api/account/export`            | GET                 | Export JSON des données personnelles    |
| `/api/billing/checkout`          | POST                | Ouvre une session Stripe Checkout       |
| `/api/billing/portal`            | POST                | Ouvre le portail client Stripe          |
| `/api/stripe/webhook`            | POST                | Webhooks Stripe (signature vérifiée)    |
| `/blog/rss.xml`                  | GET                 | Flux RSS des articles publiés           |
| `/api/sante`                     | GET                 | État du service, pour la supervision    |
| `/api/sessions`                  | GET, DELETE         | Appareils connectés, fermeture des autres |
| `/api/sessions/[id]`             | DELETE              | Ferme un appareil                       |
| `/api/etudiant`                  | POST                | Dépose une demande de tarif étudiant    |
| `/api/admin/etudiants/[id]`      | PATCH               | Accorde ou refuse une demande           |
| `/api/admin/etudiants/[id]/carte` | GET                | Photo de la carte, réservée aux admins  |
| `/api/admin/services`            | GET, POST           | Services de la page de statut           |
| `/api/admin/services/[id]`       | PATCH, DELETE       | État, disponibilité, suppression        |
| `/api/admin/incidents`           | GET, POST           | Incidents : liste, déclaration          |
| `/api/admin/incidents/[id]`      | PATCH, POST, DELETE | Statut, communication, suppression      |
| `/api/admin/content/[key]`       | PUT, DELETE         | Contenu d'une page, retour à l'origine  |
| `/api/admin/posts`               | GET, POST           | Articles : liste, création              |
| `/api/admin/posts/[id]`          | PATCH, DELETE       | Article : modification, suppression     |

Toutes les routes exigent une session, sauf `/api/register` et `/api/auth/*` ;
celles sous `/api/admin` exigent en plus le rôle `ADMIN`. Les accès utilisateur
se font systématiquement par `where: { id, userId }` : un identifiant deviné ne
donne rien.

## Structure

```
prisma/schema.prisma      Comptes, conversations, messages, mémoire, réglages
src/
  app/
    page.tsx              Landing
    produit/ tarifs/ blog/ blog/[slug]/ changelog/
    statut/ contact/ legal/            Site vitrine
    connexion/                          Authentification
    chat/ parametres/ admin/            Application (session requise)
    api/                                Routes serveur
  components/
    site/                 Nav, Footer, SiteShell
    chat/Answer.tsx       Rendu Markdown des réponses
    ui/                   Logo, survol/appui, aplats de remplacement
    views/                Écrans interactifs
  lib/
    auth.ts               Auth.js (identifiants + Google)
    llm.ts                Couche provider OpenRouter / SaladCloud (streaming, vision)
    prompt.ts             Prompt système et prompts internes
    memory.ts             Mémoire : injection, extraction, consolidation
    prisma.ts             Client de base
    theme.ts              Jetons de design
    content.ts legal.ts   Contenu éditorial des maquettes
    highlight.ts          Coloration syntaxique
```

## Correspondance maquettes → routes

| Maquette Claude Design       | Route              |
| ---------------------------- | ------------------ |
| `PinAI Landing.dc.html`      | `/`                |
| `PinAI Produit.dc.html`      | `/produit`         |
| `PinAI Tarifs.dc.html`       | `/tarifs`          |
| `PinAI Blog.dc.html`         | `/blog`            |
| `PinAI Article.dc.html`      | `/blog/[slug]`     |
| `PinAI Changelog.dc.html`    | `/changelog`       |
| `PinAI Statut.dc.html`       | `/statut`          |
| `PinAI Contact.dc.html`      | `/contact`         |
| `PinAI Legal.dc.html`        | `/legal`           |
| `PinAI Connexion.dc.html`    | `/connexion`       |
| `PinAI Chat.dc.html`         | `/chat`            |
| `PinAI Parametres.dc.html`   | `/parametres`      |
| `PinAI Admin.dc.html`        | `/admin`           |
| `PinAI Nav` / `PinAI Footer` | `components/site/` |

Les maquettes restent la source du design : elles se relisent depuis le projet
Claude Design avec le MCP `claude_design` (`/design-login`, puis lecture des
fichiers).

## Écarts assumés par rapport aux maquettes

- **Sélecteur d'images de la maquette** : PinAI propose une bascule unique
  « Image » reliée au modèle configuré côté serveur. Les variantes Esquisse /
  Corail 2 / Corail 2 XL ne sont pas exposées, afin de ne pas laisser le
  navigateur choisir un modèle ni son coût.
- **Connexion Apple** : non implémentée. Le bouton Google n'apparaît que si les
  identifiants OAuth sont configurés.
- **Onglet Mémoire** : ajouté aux paramètres, absent des maquettes.
- **Paramètres** : la maquette affichait « Mot de passe · modifié il y a 4 mois »
  et une double authentification, sans rien derrière ; ni l'un ni l'autre n'est
  repris. Ses « 3 sessions actives », en revanche, existent pour de bon : voir
  « Les appareils connectés ». Les interrupteurs de *Confidentialité* et de
  *Notifications* agissent : historique, seuils d'alerte de quota, annonces par
  e-mail. La langue de l'interface est en lecture seule — PinAI n'existe qu'en
  français, et un réglage qui ne fait rien vaut moins qu'un réglage absent.
- **Disponibilité affichée** : le champ « disponibilité » d'un service est un
  texte libre saisi à la main, pas une mesure. Les barres des 90 jours de la
  maquette ne sont pas reprises, faute de données historiques.
- **Blog** : les six billets secondaires réutilisent le corps de l'article à la
  une, seule vraie rédaction fournie par les maquettes.
- **Capture de l'accueil** : `public/apercu-chat.png` sort de la page
  `/apercu`, qui remplit le véritable écran de conversation d'un échange
  fictif. `npm run build && npm run apercu` la refait — sur le serveur de
  production, sinon le badge de `next dev` se pose sur l'avatar. L'accueil
  montre donc l'interface réelle, et suit ses évolutions.
- **Illustrations** : dessinées en SVG dans `components/ui/illustrations.tsx`,
  au lieu des captures des maquettes. Aucun fichier à charger, et les
  couvertures d'articles varient d'elles-mêmes selon le slug.

## Ce qui reste à faire

- Les images des messages sont stockées en base, compressées à deux fichiers
  d'un mégaoctet par message. Au-delà de quelques centaines d'utilisateurs, les
  déplacer vers du stockage objet.
- Mesure réelle de la disponibilité des services : le champ est aujourd'hui un
  texte libre saisi à la main.
- La console d'administration sur petit écran : les règles sont là, et les
  débordements connus sont traités — étiquettes des histogrammes, identifiants
  sans espace, champs trop larges. Elle n'a toujours pas été ouverte sur un
  vrai téléphone. Elle reste pensée pour un ordinateur.
- Les tests couvrent la logique pure, pas les routes ni les écrans. Une
  conversation de bout en bout se vérifie encore à la main.
- Les images d'aperçu sont les mêmes pour tout le site : un article de blog
  partagé montre la carte de PinAI, pas la sienne.
