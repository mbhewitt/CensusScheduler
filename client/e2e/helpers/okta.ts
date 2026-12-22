// Stand-in Okta, so specs can drive the real callback. The authorization code
// is the claims (base64 JSON): the spec picks who signs in, the server here
// holds no state. playwright.config.ts points OKTA_ISSUER at it.

import { createServer, type Server } from "http";

import type { APIRequestContext } from "@playwright/test";

// next to the app's port, so parallel checkouts on one machine don't collide
export const OKTA_MOCK_PORT = Number(process.env.PORT || 3000) + 1000;

interface Claims {
  sub: string;
  email: string;
  [claim: string]: string;
}

export function startOktaMock(): Promise<Server> {
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      if (req.url?.endsWith("/v1/token")) {
        const code = new URLSearchParams(body).get("code");
        return res.end(JSON.stringify({ access_token: code }));
      }
      const token = (req.headers.authorization ?? "").replace("Bearer ", "");
      res.end(Buffer.from(token, "base64url").toString("utf8"));
    });
  });
  return new Promise((resolve) => {
    server.listen(OKTA_MOCK_PORT, "127.0.0.1", () => resolve(server));
  });
}

// GET the callback the way Okta would send the browser back.
export function oktaCallback(request: APIRequestContext, claims: Claims) {
  const code = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const oauth = encodeURIComponent(
    JSON.stringify({ state: "e2e", codeVerifier: "e2e" })
  );
  return request.get(`/api/auth/okta/callback?code=${code}&state=e2e`, {
    headers: { cookie: `oauth_state=${oauth}` },
    maxRedirects: 0,
  });
}
