import { genererReponse } from "@/lib/api-generation";

/** Le dialecte PinAI : `input`, `assistant_id`, flux NDJSON. C'est celui que
 * PinCode parle. La logique est partagée avec `/v1/chat/completions`. */
export async function POST(request: Request) {
  return genererReponse(request);
}
