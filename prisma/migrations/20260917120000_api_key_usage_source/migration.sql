-- Une clé API dit désormais d'où viennent ses appels, comme le fait déjà une
-- application OAuth. Sans ça, une clé collée dans PinCode était vue comme une
-- intégration : elle se payait aux crédits au lieu du forfait, et le suivi de
-- tâche qu'envoie PinCode lui était refusé.
ALTER TABLE "api_keys" ADD COLUMN "usageSource" "UsageSource" NOT NULL DEFAULT 'API';
