import { submitContact } from "../server/contact.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const result = await submitContact({
      body: req.body,
      databaseUrl: process.env.DATABASE_URL,
      env: process.env,
    });
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error(
      "Contact API failed.",
      error?.code ?? error?.message ?? "unknown",
    );
    return res.status(500).json({ error: "Unable to send your message." });
  }
}
