"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { COOKIE_LANGUE, LANGUE_DEFAUT, localeIntl, type Langue } from "@/lib/langue-rules";
import type { Zone } from "@/lib/textes";

const Contexte = createContext<Langue>(LANGUE_DEFAUT);

/** Posé une fois par la mise en page racine, qui a lu cookie et navigateur. */
export function LangueProvider({ langue, children }: { langue: Langue; children: ReactNode }) {
  return <Contexte.Provider value={langue}>{children}</Contexte.Provider>;
}

export function useLangue(): Langue {
  return useContext(Contexte);
}

export function useTextes<T>(zone: Zone<T>): T {
  return zone[useContext(Contexte)];
}

/** Pour `toLocaleDateString` et `Intl.NumberFormat`. */
export function useLocale(): string {
  return localeIntl(useContext(Contexte));
}

/**
 * Change de langue sans changer d'adresse : le choix va dans un cookie lu par
 * le serveur, puis la page se refait dans la nouvelle langue.
 */
export function useChangerLangue() {
  const router = useRouter();
  return (langue: Langue) => {
    document.cookie = `${COOKIE_LANGUE}=${langue}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    // Un compte garde aussi son choix : ses e-mails partent dans sa langue.
    void fetch("/api/account/langue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ langue }) }).catch(() => undefined);
    router.refresh();
  };
}
