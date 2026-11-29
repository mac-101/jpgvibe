import { authorized, setupBrevo, syncPending } from "../server/brevo-admin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const secret =
    req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : null;

  if (!authorized(secret, process.env)) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const action =
    req.method === "POST"
      ? req.body?.action ?? "sync"
      : req.query.action ?? "setup";

  if (action === "setup") {
    const result = await setupBrevo(process.env);
    return res.status(result.status).json(result.body);
  }

  if (action === "sync") {
    const limit = Number(req.query.limit ?? req.body?.limit) || 20;
    const result = await syncPending(process.env, limit);
    return res.status(result.status).json(result.body);
  }

  return res.status(400).json({ error: "Unknown action." });
}
