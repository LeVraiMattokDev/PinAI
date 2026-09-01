# PinAI

Assistant IA pour vos tableaux et vos pins — application Next.js (App Router).

Le design vient du projet Claude Design
[`72b6c003-c337-4139-8cf3-4ae68a2ba5a0`](https://claude.ai/design/p/72b6c003-c337-4139-8cf3-4ae68a2ba5a0)
et a été porté vue par vue en composants React. Le modèle est appelé via
OpenRouter, côté serveur uniquement, et l'utilisateur ne voit jamais que
« PinAI ».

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
| `DATABASE_URL`             | oui         | Postgres. Neon, Supabase, ou une base locale.             |
| `AUTH_SECRET`              | oui         | Signature des sessions. `npx auth secret`                 |
| `AUTH_URL`                 | en prod     | URL publique de l'application.                            |
| `OPENROUTER_API_KEY`       | oui         | https://openrouter.ai/keys                                |
| `OPENROUTER_MODEL`         | non         | Défaut : `z-ai/glm-5.3-flash` (texte + images).           |
| `OPENROUTER_UTILITY_MODEL` | non         | Modèle des tâches internes. Défaut : le modèle principal. |
| `OPENROUTER_BASE_URL`      | non         | Pour passer par un proxy.                                 |
| `AUTH_GOOGLE_ID` / `_SECRET` | non       | Active le bouton « Continuer avec Google ».               |
| `MONTHLY_MESSAGE_QUOTA`    | non         | Jauge de la barre latérale. Défaut : 1500.                |
| `DATABASE_POOL_*`          | non         | Taille du pool et délais. Voir `.env.example`.            |

### Base de données

Un vrai Postgres, en développement comme en production : Neon, Supabase, ou un
serveur local. Collez la chaîne de connexion dans `DATABASE_URL`, puis :

```bash
npm run db:push
```

En production, `npm run db:push` également — ou `npx prisma migrate deploy` si
vous passez aux migrations versionnées.

> **Évitez `npx prisma dev`** pour ce projet. Ce Postgres local émulé (adossé à
> SQLite) casse dès que plusieurs requêtes arrivent en parallèle : erreurs
> `08P01 bind message supplies N parameters…` et `34000 portal "" does not
> exist`, c'est-à-dire des requêtes qui se mélangent sur une même connexion.
> Le défaut est bien dans ce serveur et non dans l'application : un script
> `pg` seul, sans Prisma, échoue de la même façon (318 erreurs sur 480
> requêtes concurrentes). Un chargement de page qui ouvre plusieurs requêtes
> suffit à le déclencher.

### Compte administrateur

Le rôle se change en base :

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'vous@exemple.ch';
```

## Scripts

| Commande            | Effet                                   |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Serveur de développement                |
| `npm run build`     | Build de production                     |
| `npm start`         | Sert le build de production             |
| `npm run lint`      | ESLint                                  |
| `npm run typecheck` | `tsc --noEmit`                          |
| `npm run db:push`   | Applique le schéma Prisma à la base      |
| `npm run db:studio` | Explorateur de base Prisma              |

## Comment ça marche

### Le modèle

Tous les appels partent du serveur (`src/lib/openrouter.ts`) : la clé
OpenRouter n'atteint jamais le navigateur. La réponse est streamée en SSE
depuis OpenRouter, puis renvoyée au client en NDJSON par `/api/chat` — une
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

### La mémoire

`src/lib/memory.ts`.

1. **Injection** — à chaque message, les notes de l'utilisateur sont relues et
   ajoutées au prompt système. Les consignes demandent au modèle de s'en servir
   naturellement, sans jamais mentionner qu'il dispose d'une mémoire.
2. **Extraction** — après chaque échange, un appel dédié cherche les
   informations *durables* (préférences, contexte, contraintes) et ignore le
   ponctuel et le sensible. Un contrôle de recouvrement lexical écarte les
   reformulations d'une note déjà connue.
3. **Consolidation** — au-delà de 60 notes ou 4000 caractères, la liste est
   réécrite plus courte. Les notes écrites à la main par l'utilisateur ne sont
   jamais touchées, et une consolidation qui échoue laisse la mémoire intacte.
4. **Contrôle** — panneau « Mémoire » dans le chat et onglet « Mémoire » dans
   les paramètres : lecture, modification, suppression note par note, effacement
   total, et interrupteur qui coupe l'injection *et* l'extraction.

## API

| Route                       | Méthodes            | Rôle                                    |
| --------------------------- | ------------------- | --------------------------------------- |
| `/api/chat`                 | POST                | Réponse streamée, mémoire, titrage      |
| `/api/conversations`        | GET, POST           | Liste, création                         |
| `/api/conversations/[id]`   | GET, PATCH, DELETE  | Détail, renommage, suppression          |
| `/api/memory`               | GET, POST, DELETE   | Liste, ajout, effacement total          |
| `/api/memory/[id]`          | PATCH, DELETE       | Modification, suppression               |
| `/api/settings`             | GET, PATCH          | Mémoire active, historique, langue      |
| `/api/profile`              | PATCH               | Nom affiché                             |
| `/api/register`             | POST                | Création de compte                      |
| `/api/account`              | DELETE              | Suppression du compte                   |
| `/api/auth/[...nextauth]`   | GET, POST           | Auth.js                                 |

Toutes les routes exigent une session, sauf `/api/register` et `/api/auth/*`.
Les accès se font systématiquement par `where: { id, userId }` : un identifiant
deviné ne donne rien.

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
    openrouter.ts         Client OpenRouter (streaming, vision)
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

- **Génération d'images** : la bascule « Générer une image » et le sélecteur de
  modèles (Esquisse / Corail 2 / Corail 2 XL) ne sont pas repris. Seule la
  vision est implémentée.
- **Connexion Apple** : non implémentée. Le bouton Google n'apparaît que si les
  identifiants OAuth sont configurés.
- **Onglet Mémoire** : ajouté aux paramètres, absent des maquettes.
- **Paramètres** : la maquette affichait « Mot de passe · modifié il y a 4 mois »,
  « 3 sessions actives » et une double authentification, sans rien derrière ;
  remplacés par une déconnexion réelle. Les onglets *Confidentialité* et
  *Notifications* restent des interrupteurs de maquette, sans effet.
- **Abonnement** : aucun système de facturation. L'onglet et la page Tarifs sont
  des maquettes. La jauge de la barre latérale, elle, compte les vrais messages
  du mois.
- **Admin** : chiffres de la maquette, protégés par le rôle `ADMIN`.
- **Blog** : les six billets secondaires réutilisent le corps de l'article à la
  une, seule vraie rédaction fournie par les maquettes.
- **Captures d'écran** : remplacées par des aplats rayés
  (`components/ui/Placeholder.tsx`).

## Ce qui reste à faire

- Migrations Prisma versionnées plutôt que `db:push`.
- Réinitialisation du mot de passe par e-mail.
- Facturation et quotas réellement appliqués.
- Écrans d'administration autres que la vue d'ensemble.
- Honorer `historyEnabled` (aujourd'hui enregistré mais sans effet).
