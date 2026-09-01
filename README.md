# PinAI

Assistant IA pour vos tableaux et vos pins — application Next.js (App Router).

Le design vient du projet Claude Design
[`72b6c003-c337-4139-8cf3-4ae68a2ba5a0`](https://claude.ai/design/p/72b6c003-c337-4139-8cf3-4ae68a2ba5a0)
et a été porté vue par vue en composants React.

## Démarrer

```bash
npm install
npm run dev
```

L'application écoute sur http://localhost:3000.

## Scripts

| Commande            | Effet                                   |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Serveur de développement                |
| `npm run build`     | Build de production                     |
| `npm start`         | Sert le build de production             |
| `npm run lint`      | ESLint                                  |
| `npm run typecheck` | `tsc --noEmit`                          |

## Structure

```
src/
  app/                    Routes App Router
    page.tsx              Landing
    produit/ tarifs/ blog/ blog/[slug]/ changelog/
    statut/ contact/ legal/            Site vitrine
    connexion/                          Authentification
    chat/ parametres/ admin/            Application
  components/
    site/                 Nav, Footer, SiteShell
    ui/                   Logo, styles survol/appui, aplats de remplacement
    views/                Écrans interactifs (client components)
  lib/
    theme.ts              Jetons de design (couleurs, polices)
    content.ts            Billets de blog
    legal.ts              Documents légaux
    highlight.ts          Coloration syntaxique des blocs de code
```

## Correspondance maquettes → routes

| Maquette Claude Design    | Route            |
| ------------------------- | ---------------- |
| `PinAI Landing.dc.html`   | `/`              |
| `PinAI Produit.dc.html`   | `/produit`       |
| `PinAI Tarifs.dc.html`    | `/tarifs`        |
| `PinAI Blog.dc.html`      | `/blog`          |
| `PinAI Article.dc.html`   | `/blog/[slug]`   |
| `PinAI Changelog.dc.html` | `/changelog`     |
| `PinAI Statut.dc.html`    | `/statut`        |
| `PinAI Contact.dc.html`   | `/contact`       |
| `PinAI Legal.dc.html`     | `/legal`         |
| `PinAI Connexion.dc.html` | `/connexion`     |
| `PinAI Chat.dc.html`      | `/chat`          |
| `PinAI Parametres.dc.html`| `/parametres`    |
| `PinAI Admin.dc.html`     | `/admin`         |
| `PinAI Nav` / `PinAI Footer` | `components/site/` |

Les maquettes restent la source du design : elles se relisent depuis le projet
Claude Design avec le MCP `claude_design` (`/design-login` puis lecture des
fichiers).

## Écarts assumés par rapport aux maquettes

- **Génération d'images** : la bascule « Générer une image » et le sélecteur de
  modèles (Esquisse / Corail 2 / Corail 2 XL) ne sont pas repris. Seule la
  vision (envoi d'images au modèle) est prévue.
- **Captures d'écran** : remplacées par des aplats rayés (`components/ui/Placeholder.tsx`).
- **Contenu du blog** : les six billets secondaires réutilisent le corps de
  l'article à la une, seule vraie rédaction fournie par les maquettes.
- **Paramètres** : la maquette contenait une section « Tableaux » sans onglet
  correspondant, elle n'est pas reprise.

## État

Le site et l'application sont intégralement portés et navigables. Les données
affichées sont encore celles des maquettes ; le branchement sur la base, sur
l'authentification et sur le modèle est en cours.
