// Stands in for Google in the browser tests. The "account" is chosen by the test through /as.
import { createServer } from "node:http";
import { createHash } from "node:crypto";

const flows = new Map();
let person = { sub: "g-1", email: "google@example.test", email_verified: true, name: "Google Person" };
const read = (req) =>
  new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => resolve(body));
  });

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/as") {
    person = { ...JSON.parse(await read(req)) };
    return res.end("ok");
  }
  if (url.pathname === "/auth") {
    const back = new URL(url.searchParams.get("redirect_uri"));
    back.searchParams.set("state", url.searchParams.get("state"));
    if (person.cancel) back.searchParams.set("error", "access_denied");
    else {
      const code = `code-${flows.size}`;
      flows.set(code, Object.fromEntries(url.searchParams));
      back.searchParams.set("code", code);
    }
    return res.writeHead(302, { Location: back.toString() }).end();
  }
  if (url.pathname === "/token") {
    const form = new URLSearchParams(await read(req));
    const flow = flows.get(form.get("code"));
    const proof = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    const valid =
      flow &&
      form.get("client_secret") === "stand-in-secret" &&
      proof === flow.code_challenge &&
      form.get("redirect_uri") === flow.redirect_uri;
    flows.delete(form.get("code"));
    res.setHeader("Content-Type", "application/json");
    if (!valid) return res.writeHead(400).end(JSON.stringify({ error: "invalid_grant" }));
    const claims = {
      iss: "https://accounts.google.com",
      aud: flow.client_id,
      exp: Math.floor(Date.now() / 1000) + 3600,
      nonce: flow.nonce,
      ...person,
    };
    const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    return res.end(JSON.stringify({ id_token: `${part({ alg: "none" })}.${part(claims)}.x` }));
  }
  res.end("stand-in for Google");
}).listen(Number(process.argv[2]));
