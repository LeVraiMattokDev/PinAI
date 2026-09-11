import { pinCodeDownloadResponse } from "@/lib/pincode-distribution";

type Context = { params: Promise<{ asset: string }> };

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: Context) {
  const { asset } = await context.params;
  return pinCodeDownloadResponse(asset);
}
