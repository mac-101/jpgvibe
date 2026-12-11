import { neon } from "@neondatabase/serverless";
import { timingSafeEqual } from "node:crypto";
import {
  BREVO_API,
  brevoSettings,
  clean,
  markResult,
  syncContact,
} from "./brevo-contacts.js";

// Brevo already has FIRSTNAME, LASTNAME and WHATSAPP built in
const ATTRIBUTES = {
  SIGNUP_TYPE: "text",
  COUNTRY: "text",
  CITY: "text",
  DISCIPLINE: "text",
  SOCIAL_LINK: "text",
  OTHER_SOCIAL: "text",
  CONSENT: "boolean",
  SIGNUP_DATE: "date",
  PORTFOLIO: "text",
  JOURNEY_LEVEL: "text",
  WHATSAPP_OPTIN: "boolean",
  BOOKING_FOR: "text",
  LOOKING_FOR: "text",
};

export function authorized(provided, env) {
  const secret = clean(env.SYNC_SECRET);
  if (secret.length < 16 || typeof provided !== "string" || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function brevoMessage(response) {
  try {
    const json = await response.json();
    return json?.message ?? json?.code ?? "";
  } catch {
    return "";
  }
}

// Checks the list IDs and creates any missing contact attributes
export async function setupBrevo(env) {
  const { apiKey, listIds } = brevoSettings(env);
  if (!apiKey) {
    return { status: 500, body: { error: "BREVO_CONTACTS_API_KEY is missing." } };
  }
  const headers = {
    "api-key": apiKey,
    accept: "application/json",
    "content-type": "application/json",
  };

  const listsRes = await fetch(`${BREVO_API}/contacts/lists?limit=50`, { headers });
  if (!listsRes.ok) {
    return {
      status: 502,
      body: { error: `Brevo lists ${listsRes.status}`, detail: await brevoMessage(listsRes) },
    };
  }
  const lists = (await listsRes.json()).lists ?? [];
  const nameOf = (id) => lists.find((l) => l.id === id)?.name ?? "NOT FOUND";

  const attrRes = await fetch(`${BREVO_API}/contacts/attributes`, { headers });
  if (!attrRes.ok) {
    return {
      status: 502,
      body: { error: `Brevo attributes ${attrRes.status}`, detail: await brevoMessage(attrRes) },
    };
  }
  const existing = new Set(((await attrRes.json()).attributes ?? []).map((a) => a.name));

  const created = [];
  const failed = [];
  for (const [name, type] of Object.entries(ATTRIBUTES)) {
    if (existing.has(name)) continue;
    const res = await fetch(`${BREVO_API}/contacts/attributes/normal/${name}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ type }),
    });
    if (res.ok) created.push(name);
    else failed.push(`${name}: ${res.status} ${await brevoMessage(res)}`);
  }

  return {
    status: 200,
    body: {
      check_these_names: {
        creatives: { id: listIds.artist, name: nameOf(listIds.artist) },
        clients: { id: listIds.client, name: nameOf(listIds.client) },
      },
      all_lists: lists.map((l) => ({ id: l.id, name: l.name })),
      attributes_created: created,
      attributes_failed: failed,
    },
  };
}

// Retries failed syncs and backfills sign-ups that were never sent to Brevo
export async function syncPending(env, limit = 20) {
  if (!clean(env.DATABASE_URL)) {
    return { status: 500, body: { error: "DATABASE_URL is missing." } };
  }
  const sql = neon(clean(env.DATABASE_URL));
  const batch = Math.min(Math.max(limit, 1), 50);

  const rows = await sql`
    SELECT id, type, name, email, country, city, disciplines, booking_for,
           instagram, x_handle, portfolio_links, created_at
    FROM waitlist_signups
    WHERE brevo_status <> 'synced'
    ORDER BY brevo_attempts, id
    LIMIT ${batch}`;

  let synced = 0;
  let failed = 0;
  let lastError = null;

  for (const row of rows) {
    const result = await syncContact(row, env);
    await markResult(sql, row.id, result);
    if (result.ok) synced += 1;
    else {
      failed += 1;
      lastError = result.error;
    }
  }

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM waitlist_signups WHERE brevo_status <> 'synced'`;

  return {
    status: 200,
    body: { processed: rows.length, synced, failed, remaining: count, lastError },
  };
}