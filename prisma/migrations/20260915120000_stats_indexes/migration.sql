-- Les agrégats de la console admin filtrent sur la seule date, et sur `kind`.
-- Les index existants commencent tous par une autre colonne : aucun ne pouvait
-- les servir, d'où des parcours complets de `token_usage` et `messages`.
CREATE INDEX "token_usage_kind_createdAt_idx" ON "token_usage"("kind", "createdAt");

CREATE INDEX "messages_createdAt_idx" ON "messages"("createdAt");
