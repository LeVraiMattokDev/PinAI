-- La dictée a sa propre ligne de consommation, pour qu'on voie ce qu'elle coûte.
ALTER TYPE "UsageKind" ADD VALUE IF NOT EXISTS 'TRANSCRIPTION';
