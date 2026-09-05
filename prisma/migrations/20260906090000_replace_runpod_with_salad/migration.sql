-- RunPod est remplacé par SaladCloud pour les assistants qui y étaient affectés.
UPDATE "personas" SET "llmProvider" = 'salad' WHERE "llmProvider" = 'runpod';
