import "server-only";
import { texteEnv } from "@/lib/env";
import { journal } from "@/lib/journal";

export const PINCODE_RELEASE_ASSETS = [
  "pincode-linux-x64.tar.gz",
  "pincode-macos-arm64.tar.gz",
  "pincode-macos-x64.tar.gz",
  "pincode-windows-x64.zip",
  "SHA256SUMS",
] as const;

export type PinCodeReleaseAsset = (typeof PINCODE_RELEASE_ASSETS)[number];

type GitHubAsset = {
  id: number;
  name: string;
  url: string;
  size?: number;
  content_type?: string;
};

type DistributionOptions = {
  fetcher?: typeof fetch;
  repository?: string;
  token?: string;
};

const apiVersion = "2026-03-10";
const repositoryPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function text(message: string, status: number) {
  return new Response(`${message}\n`, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function githubHeaders(token: string | undefined, accept: string) {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "PinAI-PinCode-Distribution",
    "X-GitHub-Api-Version": apiVersion,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function isPinCodeReleaseAsset(value: string): value is PinCodeReleaseAsset {
  return PINCODE_RELEASE_ASSETS.includes(value as PinCodeReleaseAsset);
}

/**
 * Sert une Release privée sans jamais exposer le jeton utilisé par PinAI.
 * GitHub répond normalement avec une URL signée temporaire : on la transmet
 * au client afin que les archives volumineuses ne traversent pas le serveur.
 */
export async function pinCodeDownloadResponse(assetName: string, options: DistributionOptions = {}) {
  if (!isPinCodeReleaseAsset(assetName)) return text("Fichier PinCode introuvable.", 404);

  const fetcher = options.fetcher ?? fetch;
  const repository = options.repository ?? texteEnv("PINCODE_RELEASE_REPOSITORY") ?? "LeVraiMattokDev/PinCode";
  const token = options.token ?? texteEnv("PINCODE_RELEASE_GITHUB_TOKEN");

  if (!repositoryPattern.test(repository)) {
    journal.erreur("Configuration de la distribution PinCode", new Error("PINCODE_RELEASE_REPOSITORY est invalide."));
    return text("PinCode est momentanément indisponible.", 503);
  }

  try {
    const releaseResponse = await fetcher(`https://api.github.com/repos/${repository}/releases/latest`, {
      headers: githubHeaders(token, "application/vnd.github+json"),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!releaseResponse.ok) throw new Error(`Lecture de la Release PinCode impossible (${releaseResponse.status}).`);

    const release = await releaseResponse.json() as { assets?: GitHubAsset[] };
    const asset = release.assets?.find((candidate) => candidate.name === assetName);
    if (!asset || !Number.isSafeInteger(asset.id) || !asset.url.startsWith("https://api.github.com/")) {
      throw new Error(`La Release PinCode ne contient pas ${assetName}.`);
    }

    const upstream = await fetcher(asset.url, {
      headers: githubHeaders(token, "application/octet-stream"),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });

    const location = upstream.headers.get("location");
    if (upstream.status >= 300 && upstream.status < 400 && location) {
      const destination = new URL(location);
      if (destination.protocol !== "https:") throw new Error("GitHub a renvoyé une adresse de téléchargement non sécurisée.");
      return new Response(null, {
        status: 302,
        headers: {
          Location: destination.toString(),
          "Cache-Control": "public, max-age=30",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (!upstream.ok || !upstream.body) throw new Error(`Téléchargement de ${assetName} impossible (${upstream.status}).`);
    const headers = new Headers({
      "Content-Type": asset.content_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${assetName}"`,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    });
    const length = upstream.headers.get("content-length") ?? (asset.size ? String(asset.size) : null);
    if (length) headers.set("Content-Length", length);
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (cause) {
    journal.erreur("Distribution PinCode", cause);
    return text("PinCode est momentanément indisponible. Réessayez dans quelques instants.", 503);
  }
}
