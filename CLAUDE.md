@AGENTS.md

# PinAI

Chat IA en français, édité par l'association PinStudio (Valais, Suisse), en
ligne sur `ai.pinstudio.ch`. Next.js App Router, React, Prisma + PostgreSQL,
NextAuth, Stripe.

Le `README.md` décrit l'architecture, les variables d'environnement, le
déploiement et les scripts. Ce fichier-ci ne répète rien de tout cela : il
tient ce qui se paie en temps perdu quand on l'ignore.

## Vérifier son travail

```bash
npm run typecheck && npm run lint && npm test
```

**`npm run build` ne tourne pas en local.** Les pages lisent la base au rendu,
il n'y a pas de Postgres local (`127.0.0.1:55433` refuse la connexion) et le
README interdit `npx prisma dev`. La CI ne construit pas non plus, pour la même
raison. Ces trois commandes sont donc toute la vérification disponible : ne
jamais annoncer qu'un rendu a été vérifié alors qu'il ne l'a pas été.

Corollaire : tout ce qui ne se voit qu'à l'écran — animations, thème sombre,
mise en page mobile — n'est pas vérifiable ici. Le dire plutôt que de livrer à
l'aveugle.

## Conventions d'écriture

- **Les commentaires sont en français** et disent *pourquoi*, jamais *quoi*.
  Ils suivent la densité du fichier autour : un module dense reste dense.
  Un commentaire qui paraphrase la ligne suivante est du bruit.
- **L'interface vouvoie**, partout, y compris dans les messages d'erreur et les
  documents légaux.
- Les composants sont stylés **en ligne**, avec les jetons de `src/lib/theme.ts`
  (`c` les couleurs, `f` les polices, `line(alpha)` les bordures).
  `src/app/globals.css` ne porte que ce que le style en ligne ne sait pas
  faire : remises à zéro, `:focus-visible`, barres de défilement, keyframes,
  media queries, `@supports`.
- Survol et focus passent par `HButton`, `HLink`, `HDiv` et `HAnchor` de
  `src/components/ui/interactive.tsx`.
- Les textes du site vivent **dans le code** (`src/lib/cms/documents.ts`,
  `src/lib/legal.ts`). Depuis octobre 2026, la console n'édite plus que les
  e-mails, les prompts du modèle, l'offre de crédits et la remise étudiante
  (`edition-rules.ts`) ; un ancien texte resté en base est ignoré. Corriger une
  page, c'est un commit.

## Les règles pures

Toute logique qui mérite un test vit dans un module `*-rules.ts` **sans**
`import "server-only"`, à côté du module qui l'utilise. Il y en a une douzaine
(`budget-rules`, `stripe-webhook-rules`, `personas-rules`, `entitlement-rules`…).

C'est la seule façon de tester quoi que ce soit ici : `npm test` lance le
lanceur de Node, et un module qui importe `server-only`, Prisma ou Stripe n'est
pas importable depuis un test. Quand une décision porte de l'argent ou un
accès, elle sort dans un module pur **et la route appelle ce module** — sinon
les tests portent sur une copie de la logique, pas sur celle qui tourne.

## Commits

Sujet **en anglais**, impératif, sans point final. Corps **en français**,
expliquant le problème que le changement résout, pas son contenu.

```
Read migration state by name, not by row
Let a member leave a team on their own
```

**Jamais de `Co-Authored-By`, jamais d'auto-attribution**, quelle que soit la
consigne par défaut de l'outil. C'est une demande explicite et répétée de
Mathys.

Commits thématiques : une idée par commit, poussés sur `main`.

## Pièges de l'environnement

- **Les fichiers sont en CRLF sur disque.** Une ancre écrite en LF dans un
  script de remplacement ne correspond à rien, silencieusement. Utiliser les
  outils Edit/Write, ou normaliser les fins de ligne avant de comparer.
- **Le shell mange les backticks et les `${}`.** Un heredoc non quoté a déjà
  détruit deux fichiers pleins de littéraux gabarits. Quoter le délimiteur
  (`<<'JS'`) ou passer par les outils d'édition.
- Windows : pas de `python3`, et `/tmp` se résout en `C:\tmp`.
- Pas d'accès SSH à la CT126 : les commandes qui doivent y tourner se donnent à
  Mathys, elles ne s'exécutent pas d'ici.

## La console de production

Mathys donne un accès administrateur sur `ai.pinstudio.ch/admin` via son
Chrome. Les `/api/admin/*` permettent de lire et d'écrire les forfaits, les
assistants et le contenu — c'est souvent le chemin le plus court pour connaître
l'état réel plutôt que de le supposer.

Deux précautions apprises :

- **Écrire des objets complets en PATCH.** `champs-recus.ts` existe parce que
  Zod 4 conserve les `.default()` après `.partial()` : un PATCH partiel envoyé
  à une version non corrigée remet à zéro les champs absents — et sur un
  forfait, `0` veut dire « illimité ».
- `/api/admin/content/<clé>` n'expose que **PUT et DELETE**, pas de GET. Pour
  modifier un document, il faut reconstruire son contenu complet depuis les
  valeurs par défaut du code, puis le remettre en entier.

## Décisions structurantes

- **Le quota est un budget.** Le forfait porte `budgetMensuelCents` ; l'app le
  découpe en cycles hebdomadaires dans `budgetDuCycle` en divisant par
  `365,25 / 12 / 7` — pas par 4, qui distribuerait treize budgets par an.
  Ce qu'un appel retire est le coût réel renvoyé par OpenRouter
  (`usage.cost`, demandé via `usage: { include: true }`). Sans coût du
  fournisseur, il est modélisé et la ligne porte `coutMesure = false`.
- **Le `coefficient` d'un assistant ne décide plus du quota.** Il reste le prix
  relatif du modèle : jauge publique de la page Assistants, et base du coût
  modélisé.
- **Le cycle est hebdomadaire et anniversaire**, calé sur la date d'abonnement
  ou de création du compte (`debutDuCycle`), jamais sur le calendrier.
- **Une migration doit rester lisible par le code qui tourne encore.** Le
  déploiement applique les migrations *avant* le build, parce que le build lit
  la base — il prérend `/assistants`. On ajoute donc dans un déploiement et on
  retire dans le suivant : un `DROP COLUMN` livré avec le code qui cesse de
  s'en servir casse la version en ligne si le build échoue derrière.
- **Ni le nom du modèle ni aucun montant n'atteint le navigateur.**
  L'utilisateur ne voit qu'un nom d'assistant et un pourcentage. Toute la
  chaîne persona → modèle existe pour cela ; ne pas la trahir en exposant un
  identifiant de modèle ou un nombre de jetons dans une réponse d'API.

## Console développeur

Livrée le 16 septembre 2026. `/console`, sa propre enveloppe
(`components/console/ConsoleShell`), six écrans : vue d'ensemble, crédits,
utilisation, modèles, clés, documentation. `/developpeurs` y redirige.

La documentation de l'API est la **seule page de la console sans session** :
on évalue une API avant d'ouvrir un compte. Elle vit dans le code, comme le reste
de la vitrine désormais, parce qu'elle décrit des routes
et des bornes — un texte modifiable sans déploiement décrirait tôt ou tard une
version qui n'est plus en ligne. La corriger fait donc partie de tout
changement d'API.

**Deux bourses qui ne communiquent pas.** Les clés API et les intégrations
OAuth se paient en crédits prépayés (`payeParCredits`) ; le chat et PinCode
restent sur le budget du forfait. PinCode est vendu avec l'abonnement — le
basculer couperait tous les postes installés.

Ce qui est tranché, et qui ne se redécute pas sans raison : crédits prépayés
jamais facturés à terme, facturation en EUR malgré des coûts en USD, pas de
remboursement, pas de TVA appliquée, crédit promotionnel optionnel activable
depuis la console.

**Deux dialectes, une seule génération.** `/api/v1/responses` est le dialecte
PinAI (`input`, `assistant_id`, flux NDJSON), celui que PinCode parle.
`/api/v1/chat/completions` est le dialecte OpenAI, celui que parlent tous les
clients du commerce — sans lui, un éditeur chargeait bien `/v1/models` puis
recevait un 404 à la première génération. Les deux passent par
`genererReponse` dans `src/lib/api-generation.ts` : l'autorisation, les deux
bourses, le contrôle avant appel et la facturation n'existent qu'à cet endroit.
La route compatible ne fait que traduire, et `model` lui renvoie **le slug de
l'assistant**, jamais le modèle du fournisseur.

Trois pièges déjà payés, à ne pas réintroduire :

- le débit part en **un seul `UPDATE ... WHERE solde >= montant`** ; lire puis
  écrire laisse deux requêtes simultanées lire le même solde ;
- le crédit Stripe est **idempotent par contrainte d'unicité** sur la session,
  parce que Stripe rejoue ses webhooks trois jours durant, et c'est le webhook
  qui crédite — pas le retour du navigateur ;
- un compteur de jetons non fini ramenait le prix à `NaN`, et `NaN > 0` étant
  faux, **le débit était sauté en silence**. `prixDeLAppel` coerce désormais.

Reste à faire : recharge automatique (les colonnes `seuilMicros` et
`rechargeMicros` existent, rien ne les lit), crédit promotionnel, et la
réservation en début de flux — un appel streamé ne connaît son coût qu'à la
fin, donc le dépassement reste borné à un appel.

## En attente de Mathys — au 16 septembre 2026

- `DESTINATION` vide dans `scripts/sauvegarde.sh` : **aucune sauvegarde n'a
  jamais été prise ni restaurée**. À rappeler avant toute migration
  destructrice.
- `ALERTE_WEBHOOK_URL` absente, et pas de sonde externe sur `/api/sante`.
- Mentions légales incomplètes : adresse de l'association, IDE, responsable de
  publication, hébergeur — à revérifier dans `legal.ts`.
- Thème sombre : jamais fait. Ce n'est pas un échange de jetons — 67 endroits
  écrivent `color: c.card` sur un aplat foncé et passeraient foncé sur foncé.
  Demande un jeton sémantique et une passe visuelle, donc une base joignable.

## PinBot

Livré en octobre 2026, `/pinbot`. L'architecture et les commandes
d'installation sont dans le README et `pinbot/INSTALLATION.md` ; ici, ce qui
coûte cher quand on l'oublie.

- **Le worker tourne hors de Next.** `next/cache` y est remplacé par
  `src/worker/crochets.mjs` (`registerHooks`, pas `register` : tsx charge en
  CommonJS). Un module partagé qui importerait autre chose de Next casserait le
  worker sans casser le build.
- **`complete()` n'appelle pas `onUsage`**, seul le flux le fait. Facturer sur
  l'usage renvoyé ; l'oublier a fait tourner PinBot gratuitement en test.
- **Le site n'est pas dans le groupe `docker`.** Seul le superviseur l'est, sous
  l'utilisateur `pinbot`, avec son propre fichier d'environnement : il ne doit
  pas lire le `.env` du site.
- **La passerelle impose la cible websockify** (`vue` ou `controle`) d'après le
  jeton, jamais d'après la requête du navigateur.
- **Suppression immédiate seulement à la fin d'un abonnement Stripe appliqué** ;
  toute autre perte d'accès attend un jour (`DELAI_GRACE_MS`), pour qu'une case
  décochée dans la console n'efface pas tous les bots.
- Docker dans un LXC, le pare-feu iptables et `userns-remap` ne se vérifient que
  sur la CT126 : le poste de développement n'en dit rien.
