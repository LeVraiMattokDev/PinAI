import Link from "next/link";
import type { ReactNode } from "react";
import { PinCodeInstaller } from "@/components/pincode/PinCodeInstaller";
import { HLink } from "@/components/ui/interactive";
import { textesServeur } from "@/lib/langue";
import { T_PINCODE } from "@/lib/textes/pincode";
import { c, f, line } from "@/lib/theme";

/** Les commandes ne se traduisent pas, leur description si. */
const COMMANDS = [
  ["/model", "model"],
  ["/effort", "effort"],
  ["/new", "new"],
  ["/help", "help"],
  ["Ctrl+C", "stop"],
  ["pincode uninstall", "uninstall"],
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

export async function PinCodeView() {
  const t = await textesServeur(T_PINCODE);
  return (
    <main>
      <section className="pincode-hero">
        <div className="pincode-hero-copy">
          <span className="pincode-eyebrow">{t.surtitre}</span>
          <h1>{t.titre}</h1>
          <p>{t.intro}</p>
          <div className="pincode-hero-actions">
            <HLink
              href="#installer"
              style={{
                padding: "12px 19px",
                background: c.accentDeep,
                color: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 11,
                boxShadow: c.ombre,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              {t.installer}
            </HLink>
            <Link href="#utilisation" className="pincode-text-link">
              {t.voirUtilisation}
            </Link>
          </div>
          <div className="pincode-platforms" aria-label={t.plateformes}>
            <span>Windows x64</span>
            <span>macOS Apple Silicon</span>
            <span>macOS Intel</span>
            <span>Linux x64</span>
          </div>
        </div>

        <div className="pincode-terminal" aria-label={t.exemple}>
          <div className="pincode-terminal-top">
            <span><i /><i /><i /></span>
            <span>{t.exempleProjet}</span>
          </div>
          <div className="pincode-terminal-body">
            <p><b>{t.exempleVous}</b> {t.exempleDemande}</p>
            <p><b>PinCode ›</b> {t.exempleExamen}</p>
            <p className="pincode-terminal-action">{t.exempleAction1}</p>
            <p className="pincode-terminal-action">{t.exempleAction2}</p>
            <p><b>PinCode ›</b> {t.exempleFin}</p>
            <span className="pincode-cursor" aria-hidden />
          </div>
        </div>
      </section>

      <section id="installer" className="pincode-install-section">
        <div className="pincode-section-heading">
          <span>{t.installSurtitre}</span>
          <h2>{t.installTitre}</h2>
          <p>{t.installIntro}</p>
        </div>
        <PinCodeInstaller />
      </section>

      <section id="utilisation" className="pincode-steps-section">
        <div className="pincode-section-heading">
          <span>{t.etapesSurtitre}</span>
          <h2>{t.etapesTitre}</h2>
        </div>
        <div className="pincode-steps-grid">
          {t.etapes.map((step, i) => (
            <article key={step.titre}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <h3>{step.titre}</h3>
              <p>{step.texte}</p>
            </article>
          ))}
        </div>
        <div className="pincode-start-card">
          <div>
            <span>{t.dansLeTerminal}</span>
            <code>cd {t.dossierExemple}<br />pincode</code>
          </div>
          <p>{t.ensuite}</p>
        </div>
      </section>

      <section className="pincode-commands-section">
        <div className="pincode-section-heading">
          <span>{t.commandesSurtitre}</span>
          <h2>{t.commandesTitre}</h2>
          <p>{t.commandesAvant}<InlineCode>/</InlineCode>{t.commandesApres}</p>
        </div>
        <div className="pincode-commands-grid">
          {COMMANDS.map(([command, cle]) => (
            <article key={command}>
              <code>{command}</code>
              <p>{t.commandes[cle]}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="pincode-trust-section">
        <div>
          <span>{t.compteSurtitre}</span>
          <h2>{t.compteTitre}</h2>
          <p>{t.compteTexte}</p>
        </div>
        <div className="pincode-trust-list">
          {t.garanties.map((g) => (
            <p key={g.titre}><b>{g.titre}</b><br />{g.texte}</p>
          ))}
        </div>
      </section>

      <section className="pincode-help-section">
        <div>
          <span>{t.aideSurtitre}</span>
          <h2>{t.aideTitre}</h2>
        </div>
        <div className="pincode-help-grid">
          {t.aide.map((a) => (
            <article key={a.titre}>
              <h3>{a.titre}</h3>
              <p>{a.avant}<InlineCode>{a.code}</InlineCode>{a.apres}</p>
            </article>
          ))}
        </div>
        <p className="pincode-help-footer">
          {t.toujoursBloque}<a href="https://discord.gg/kYfsfvm5tn" target="_blank" rel="noreferrer">{t.discord}</a>
        </p>
      </section>
    </main>
  );
}
