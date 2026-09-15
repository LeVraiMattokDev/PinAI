import Link from "next/link";
import type { ReactNode } from "react";
import { PinCodeInstaller } from "@/components/pincode/PinCodeInstaller";
import { HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

const COMMANDS = [
  ["/model", "Choisir un modèle disponible avec votre forfait."],
  ["/effort", "Privilégier une réponse rapide ou une réflexion approfondie."],
  ["/new", "Commencer une nouvelle session dans le projet."],
  ["/help", "Afficher toutes les commandes disponibles."],
  ["Ctrl+C", "Arrêter proprement la génération en cours."],
  ["pincode uninstall", "Désinstaller PinCode de la machine."],
] as const;

const STEPS = [
  {
    number: "01",
    title: "Installez PinCode",
    body: "Copiez la commande adaptée à votre ordinateur. Node.js n’est pas nécessaire : tout ce qu’il faut est inclus.",
  },
  {
    number: "02",
    title: "Connectez votre compte",
    body: "Lancez « pincode login ». Votre navigateur s’ouvre sur PinAI pour autoriser la connexion, sans copier de clé.",
  },
  {
    number: "03",
    title: "Ouvrez votre projet",
    body: "Placez-vous dans le dossier à modifier, lancez « pincode », puis décrivez simplement ce que vous voulez construire ou corriger.",
  },
] as const;

function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code
      style={{
        padding: "2px 7px",
        border: `1px solid ${line(0.3)}`,
        borderRadius: 6,
        background: c.sand,
        fontFamily: f.mono,
        fontSize: "0.88em",
      }}
    >
      {children}
    </code>
  );
}

export function PinCodeView() {
  return (
    <main>
      <section className="pincode-hero">
        <div className="pincode-hero-copy">
          <span className="pincode-eyebrow">PINCODE · AGENT DE PROGRAMMATION</span>
          <h1>Votre projet avance directement dans le terminal.</h1>
          <p>
            Décrivez ce que vous voulez créer, modifier ou corriger. PinCode explore le projet,
            agit sur les fichiers avec votre accord et vous montre sa progression en temps réel.
          </p>
          <div className="pincode-hero-actions">
            <HLink
              href="#installer"
              style={{
                padding: "12px 19px",
                background: c.accentDeep,
                color: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 11,
                boxShadow: `4px 4px 0 ${c.ink}`,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              Installer PinCode
            </HLink>
            <Link href="#utilisation" className="pincode-text-link">
              Voir comment l’utiliser →
            </Link>
          </div>
          <div className="pincode-platforms" aria-label="Plateformes prises en charge">
            <span>Windows x64</span>
            <span>macOS Apple Silicon</span>
            <span>macOS Intel</span>
            <span>Linux x64</span>
          </div>
        </div>

        <div className="pincode-terminal" aria-label="Exemple d’utilisation de PinCode">
          <div className="pincode-terminal-top">
            <span><i /><i /><i /></span>
            <span>PinCode · mon-projet</span>
          </div>
          <div className="pincode-terminal-body">
            <p><b>Vous ›</b> Ajoute une page de contact responsive.</p>
            <p><b>PinCode ›</b> J’examine la structure du projet…</p>
            <p className="pincode-terminal-action">✓ Lecture des composants existants</p>
            <p className="pincode-terminal-action">✓ Création de la page et validation</p>
            <p><b>PinCode ›</b> La page est prête. Elle reprend le style du site et s’adapte aux mobiles.</p>
            <span className="pincode-cursor" aria-hidden />
          </div>
        </div>
      </section>

      <section id="installer" className="pincode-install-section">
        <div className="pincode-section-heading">
          <span>INSTALLATION</span>
          <h2>Une commande, puis c’est prêt.</h2>
          <p>Choisissez votre système et collez la commande dans son terminal.</p>
        </div>
        <PinCodeInstaller />
      </section>

      <section id="utilisation" className="pincode-steps-section">
        <div className="pincode-section-heading">
          <span>PREMIERS PAS</span>
          <h2>De l’installation à votre première modification.</h2>
        </div>
        <div className="pincode-steps-grid">
          {STEPS.map((step) => (
            <article key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
        <div className="pincode-start-card">
          <div>
            <span>Dans le terminal</span>
            <code>cd mon-projet<br />pincode</code>
          </div>
          <p>
            Vous pouvez ensuite écrire naturellement : « trouve pourquoi les tests échouent »,
            « ajoute un formulaire » ou « explique-moi cette partie du projet ».
          </p>
        </div>
      </section>

      <section className="pincode-commands-section">
        <div className="pincode-section-heading">
          <span>COMMANDES</span>
          <h2>Les raccourcis utiles.</h2>
          <p>Tapez <InlineCode>/</InlineCode> dans PinCode pour afficher l’autocomplétion.</p>
        </div>
        <div className="pincode-commands-grid">
          {COMMANDS.map(([command, description]) => (
            <article key={command}>
              <code>{command}</code>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="pincode-trust-section">
        <div>
          <span>VOTRE COMPTE PINAI</span>
          <h2>Pas de nouvelle clé à gérer.</h2>
          <p>
            PinCode se connecte à PinAI avec une autorisation sécurisée dans le navigateur.
            Il utilise les modèles accessibles avec votre forfait et la même utilisation que le reste de PinAI.
          </p>
        </div>
        <div className="pincode-trust-list">
          <p><b>Vos fichiers restent locaux.</b><br />PinCode travaille dans le dossier depuis lequel vous le lancez.</p>
          <p><b>Les actions restent visibles.</b><br />Vous suivez ce que l’agent lit, modifie et vérifie.</p>
          <p><b>Vous gardez le contrôle.</b><br />Les écritures et commandes sensibles demandent votre confirmation.</p>
        </div>
      </section>

      <section className="pincode-help-section">
        <div>
          <span>BESOIN D’AIDE ?</span>
          <h2>Les solutions aux blocages courants.</h2>
        </div>
        <div className="pincode-help-grid">
          <article>
            <h3>La commande n’est pas reconnue</h3>
            <p>Fermez puis rouvrez le terminal après l’installation. Sur macOS ou Linux, vous pouvez aussi lancer <InlineCode>~/.local/bin/pincode</InlineCode>.</p>
          </article>
          <article>
            <h3>La connexion n’aboutit pas</h3>
            <p>Relancez <InlineCode>pincode login</InlineCode>, gardez le terminal ouvert et terminez l’autorisation dans le navigateur.</p>
          </article>
          <article>
            <h3>Le mauvais modèle est sélectionné</h3>
            <p>Utilisez <InlineCode>/model</InlineCode>. PinCode charge uniquement les modèles réellement disponibles avec votre compte.</p>
          </article>
        </div>
        <p className="pincode-help-footer">
          Toujours bloqué ? <a href="https://discord.gg/kYfsfvm5tn" target="_blank" rel="noreferrer">Demandez de l’aide sur Discord ↗</a>
        </p>
      </section>
    </main>
  );
}
