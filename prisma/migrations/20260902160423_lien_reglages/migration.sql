-- Les reglages n'etaient rattaches a aucun compte : supprimer un compte
-- laissait donc sa ligne derriere lui. On efface ces orphelins avant de poser
-- la contrainte, sinon elle est refusee.
DELETE FROM "user_settings" s
 WHERE NOT EXISTS (SELECT 1 FROM "users" u WHERE u.id = s."userId");

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
