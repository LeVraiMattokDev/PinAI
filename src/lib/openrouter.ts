/**
 * Compatibilité d'import pour les intégrations serveur existantes.
 *
 * Le nouveau point d'entrée est `@/lib/llm` : il sélectionne OpenRouter (par
 * défaut) ou SaladCloud sans exposer de secret au navigateur.
 */
export * from "@/lib/llm";
