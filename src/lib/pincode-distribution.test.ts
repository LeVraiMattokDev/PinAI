import assert from "node:assert/strict";
import { test } from "node:test";
import { isPinCodeReleaseAsset, pinCodeDownloadResponse } from "@/lib/pincode-distribution";

test("la distribution accepte les deux architectures macOS", () => {
  assert.equal(isPinCodeReleaseAsset("pincode-macos-arm64.tar.gz"), true);
  assert.equal(isPinCodeReleaseAsset("pincode-macos-x64.tar.gz"), true);
});

test("la distribution refuse tout nom de fichier arbitraire", async () => {
  let fetched = false;
  const response = await pinCodeDownloadResponse("../../secret", {
    fetcher: (async () => { fetched = true; return new Response(); }) as typeof fetch,
  });
  assert.equal(response.status, 404);
  assert.equal(fetched, false);
});

test("la distribution garde le jeton GitHub côté serveur", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input.toString();
    calls.push({ url, init });
    if (url.endsWith("/releases/latest")) {
      return Response.json({
        assets: [{
          id: 42,
          name: "pincode-windows-x64.zip",
          url: "https://api.github.com/repos/PinStudio/PinCode/releases/assets/42",
          size: 123,
          content_type: "application/zip",
        }],
      });
    }
    return new Response(null, {
      status: 302,
      headers: { Location: "https://release-assets.githubusercontent.com/signed-download" },
    });
  }) as typeof fetch;

  const response = await pinCodeDownloadResponse("pincode-windows-x64.zip", {
    fetcher,
    repository: "PinStudio/PinCode",
    token: "secret-test-token",
  });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "https://release-assets.githubusercontent.com/signed-download");
  assert.equal(await response.text(), "");
  assert.equal(JSON.stringify([...response.headers]), JSON.stringify([...response.headers]).replaceAll("secret-test-token", ""));
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(new Headers(call.init?.headers).get("authorization"), "Bearer secret-test-token");
  }
});

test("la distribution peut relayer directement une archive", async () => {
  const fetcher = (async (input: string | URL | Request) => {
    if (input.toString().endsWith("/releases/latest")) {
      return Response.json({
        assets: [{
          id: 7,
          name: "SHA256SUMS",
          url: "https://api.github.com/repos/PinStudio/PinCode/releases/assets/7",
          size: 8,
          content_type: "text/plain",
        }],
      });
    }
    return new Response("checksum", { headers: { "Content-Length": "8" } });
  }) as typeof fetch;

  const response = await pinCodeDownloadResponse("SHA256SUMS", {
    fetcher,
    repository: "PinStudio/PinCode",
    token: "secret-test-token",
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="SHA256SUMS"');
  assert.equal(await response.text(), "checksum");
});
