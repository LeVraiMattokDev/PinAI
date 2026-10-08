"use client";

import { useState } from "react";
import Link from "next/link";
import { useTextes } from "@/components/ui/Langue";
import { T_LEGAL } from "@/lib/textes/legal";
import { c, f, line } from "@/lib/theme";


export type LegalContent = {
  docs: {
    key: string;
    label: string;
    title: string;
    updated: string;
    sections: { h: string; paras: string[]; list: string[] }[];
  }[];
};

export function LegalView({
  docs,
  initialDoc = "privacy",
}: {
  docs: LegalContent["docs"];
  initialDoc?: string;
}) {
  const t = useTextes(T_LEGAL);
  const [doc, setDoc] = useState(
    docs.some((x) => x.key === initialDoc) ? initialDoc : (docs[0]?.key ?? "")
  );
  const d = docs.find((x) => x.key === doc) ?? docs[0];

  if (!d) {
    return (
      <section style={{ maxWidth: 1060, margin: "0 auto", padding: "56px 40px" }}>
        <p style={{ margin: 0, color: c.faint }}>{t.aucunDocument}</p>
      </section>
    );
  }

  return (
    <>
      <section
        style={{
          maxWidth: 1060,
          margin: "0 auto",
          padding: "56px 40px 28px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 14, color: c.faint }}>
          {t.surtitre}
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.affiche,
            fontWeight: 500,
            fontSize: 51,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          {d.title}
        </h1>
        <span style={{ fontSize: 16, color: c.faint }}>
          {t.miseAJour(d.updated)}
        </span>
        <div
          style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 6 }}
        >
          {docs.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => setDoc(x.key)}
              style={{
                padding: "8px 16px",
                fontSize: 16,
                fontWeight: x.key === doc ? 600 : 400,
                border: `1px solid ${c.edge}`,
                borderRadius: 10,
                cursor: "pointer",
                background: x.key === doc ? c.blush : c.card,
                color: c.ink,
              }}
            >
              {x.label}
            </button>
          ))}
        </div>
      </section>

      <section
        style={{
          maxWidth: 1060,
          margin: "0 auto",
          padding: "16px 40px 80px",
          display: "grid",
          gridTemplateColumns: "1fr 210px",
          gap: 52,
          alignItems: "start",
        }}
      >
        <div
          style={{
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: 34,
          }}
        >
          {d.sections.map((s) => (
            <div
              key={s.h}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: f.titre,
                  fontWeight: 500,
                  fontSize: 27,
                  letterSpacing: "-0.01em",
                }}
              >
                {s.h}
              </h2>
              {s.paras.map((p) => (
                <p
                  key={p.slice(0, 40)}
                  style={{
                    margin: 0,
                    fontSize: 16.5,
                    lineHeight: 1.7,
                    maxWidth: "70ch",
                    textWrap: "pretty",
                  }}
                >
                  {p}
                </p>
              ))}
              {s.list && s.list.length > 0 ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: "16px 18px",
                    background: c.card,
                    border: `1px solid ${line(0.35)}`,
                    borderRadius: 12,
                    maxWidth: "70ch",
                  }}
                >
                  {s.list.map((it) => (
                    <div key={it} style={{ display: "flex", gap: 10, fontSize: 17 }}>
                      <span style={{ color: c.accentDeep }}>–</span>
                      <span style={{ textWrap: "pretty" }}>{it}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          <div
            style={{
              padding: "20px 22px",
              background: c.blush,
              border: `1px solid ${c.edge}`,
              borderRadius: 14,
              maxWidth: "70ch",
            }}
          >
            <p style={{ margin: 0, fontSize: 17, textWrap: "pretty" }}>
              {t.questionAvant}
              <Link
                href="/contact"
                style={{ color: c.ink, fontWeight: 600 }}
              >
                contact@pinstudio.ch
              </Link>
              {t.questionApres}
            </p>
          </div>
        </div>

        <aside
          className="r-colle"
          style={{
            position: "sticky",
            top: 100,
            display: "flex",
            flexDirection: "column",
            gap: 9,
          }}
        >
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: c.faint,
            }}
          >
            {t.surCettePage}
          </span>
          {d.sections.map((s) => (
            <a
              key={s.h}
              href="#"
              style={{
                fontSize: 15,
                color: c.muted,
                padding: "5px 0",
                borderTop: `1px solid ${line(0.18)}`,
              }}
            >
              {s.h}
            </a>
          ))}
        </aside>
      </section>
    </>
  );
}
