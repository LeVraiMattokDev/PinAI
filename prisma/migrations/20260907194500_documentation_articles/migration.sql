-- Les articles existants restent des billets de blog. La même table porte
-- désormais aussi les guides : même éditeur, mêmes brouillons, URL distincte.
ALTER TABLE "blog_posts"
ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'blog';

ALTER TABLE "blog_posts"
ADD COLUMN "coverImage" TEXT,
ADD COLUMN "coverSize" TEXT;

CREATE INDEX "blog_posts_kind_isPublic_publishedAt_idx"
ON "blog_posts"("kind", "isPublic", "publishedAt" DESC);

-- Trois premiers guides pour que le centre d'aide ne soit pas vide dès la
-- livraison. Ils restent des lignes normales, modifiables depuis la console.
INSERT INTO "blog_posts" (
  "id", "slug", "kind", "tag", "title", "excerpt", "author", "lead",
  "body", "toc", "readingTime", "publishedAt", "featured", "isPublic", "createdAt", "updatedAt"
) VALUES
(
  'documentation-demarrer', 'bien-demarrer', 'documentation', 'Premiers pas',
  'Bien démarrer avec PinAI',
  'Créer une conversation, poser une question et garder votre fil de travail lisible.',
  'PinAI',
  'Commencez simplement : écrivez comme vous le feriez à une personne. PinAI vous répond au fur et à mesure, afin que vous puissiez préciser votre demande ou arrêter la génération.',
  '[{"kind":"h","text":"Ouvrir une conversation"},{"kind":"p","text":"Depuis l''application, choisissez « Nouvelle conversation ». Donnez un titre si vous le souhaitez, puis écrivez votre première question dans la zone de saisie."},{"kind":"h","text":"Ajouter du contexte"},{"kind":"p","text":"Vous pouvez joindre une image ou un document quand il explique mieux votre situation. Le fil conserve le contexte des messages précédents."}]'::jsonb,
  ARRAY['Ouvrir une conversation', 'Ajouter du contexte'], '2 min de lecture', NOW(), FALSE, TRUE, NOW(), NOW()
),
(
  'documentation-memoire', 'gerer-la-memoire', 'documentation', 'Mémoire',
  'Gérer la mémoire persistante',
  'Comprendre ce que PinAI retient, le modifier ou désactiver la mémoire.',
  'PinAI',
  'La mémoire sert à éviter de répéter ce qui ne change pas : vos préférences, vos outils ou votre manière de travailler. Vous gardez toujours le dernier mot.',
  '[{"kind":"h","text":"Voir ce qui est retenu"},{"kind":"p","text":"Le panneau Mémoire de l''application liste chaque note enregistrée. Vous pouvez les relire sans devoir parcourir vos conversations."},{"kind":"h","text":"Corriger ou retirer une note"},{"kind":"p","text":"Chaque élément se modifie ou se supprime individuellement. Vous pouvez aussi désactiver entièrement la mémoire dans les paramètres : aucune nouvelle note ne sera alors ajoutée."}]'::jsonb,
  ARRAY['Voir ce qui est retenu', 'Corriger ou retirer une note'], '3 min de lecture', NOW(), FALSE, TRUE, NOW(), NOW()
),
(
  'documentation-assistants', 'choisir-un-assistant', 'documentation', 'Assistants',
  'Choisir un assistant et son effort de réponse',
  'Adapter le style de réponse et privilégier la vitesse ou davantage de réflexion.',
  'PinAI',
  'Le sélecteur sous la zone de saisie permet de choisir l''assistant qui correspond à votre besoin. Le réglage d''effort se fait message par message, sans changer votre historique.',
  '[{"kind":"h","text":"Choisir un assistant"},{"kind":"p","text":"Au début d''une conversation, ouvrez le sélecteur d''assistant. Chaque assistant possède une manière de répondre adaptée à certains usages."},{"kind":"h","text":"Régler l''effort"},{"kind":"p","text":"Choisissez Par défaut, Rapide, Équilibrée ou Approfondie avant l''envoi. Un effort plus élevé peut produire une réponse plus détaillée, tandis que Rapide privilégie le temps de réponse."}]'::jsonb,
  ARRAY['Choisir un assistant', 'Régler l''effort'], '2 min de lecture', NOW(), FALSE, TRUE, NOW(), NOW()
)
ON CONFLICT ("slug") DO NOTHING;
