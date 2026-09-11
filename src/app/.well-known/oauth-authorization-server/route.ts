import { appUrl } from "@/lib/app-url";

export function GET() {
  const issuer = appUrl().replace(/\/$/, "");
  return Response.json({
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/api/oauth/token`,
    revocation_endpoint: `${issuer}/api/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["ai.generate", "profile.read", "team.read", "team_knowledge.read"],
  }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
