import { renderBrandedEmail } from "./email-template.js";

export const BREVO_API = "https://api.brevo.com/v3";

// Phone-pasted settings often carry stray spaces or quotes. Strip them.
export const clean = (value) =>
  String(value ?? "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();

export function brevoSettings(env) {
  return {
    apiKey: clean(env.BREVO_CONTACTS_API_KEY),
    listIds: {
      artist: Number(clean(env.BREVO_LIST_CREATIVES)),
      client: Number(clean(env.BREVO_LIST_CLIENTS)),
    },
  };
}

function splitName(full) {
  const parts = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

const instagramUrl = (handle) => (handle ? `https://instagram.com/${handle}` : null);
const xUrl = (handle) => (handle ? `https://x.com/${handle}` : null);

export function buildContact(row, listId) {
  const { first, last } = splitName(row.name);
  const disciplines = (row.disciplines ?? []).join(", ");

  const attributes = {
    FIRSTNAME: first,
    SIGNUP_TYPE: row.type === "artist" ? "Creative" : "Client",
    COUNTRY: row.country,
    CITY: row.city,
    CONSENT: true,
    SIGNUP_DATE: new Date(row.created_at).toISOString().slice(0, 10),
  };
  if (last) attributes.LASTNAME = last;

  if (row.type === "artist") {
    attributes.DISCIPLINE = disciplines;
    if (row.portfolio_links?.length) {
      attributes.PORTFOLIO = row.portfolio_links.join("\n");
    }
    const social = instagramUrl(row.instagram) ?? xUrl(row.x_handle);
    if (social) attributes.SOCIAL_LINK = social;
    if (row.instagram && row.x_handle) attributes.OTHER_SOCIAL = xUrl(row.x_handle);
  } else {
    if (row.booking_for) attributes.BOOKING_FOR = row.booking_for;
    if (disciplines) attributes.LOOKING_FOR = disciplines;
  }

  return { email: row.email, updateEnabled: true, listIds: [listId], attributes };
}

export async function sendBrevoTransactionalEmail(email, env) {
  const apiKey = clean(env.BREVO_CONTACTS_API_KEY);
  if (!apiKey) {
    return { ok: false, error: "brevo_email_missing_api_key" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${BREVO_API}/smtp/email`, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(email),
      signal: controller.signal,
    });

    if (response.ok) return { ok: true };

    let detail = "";
    try {
      const json = await response.json();
      detail = json?.message ?? json?.code ?? "";
    } catch {
      // ignore
    }
    return {
      ok: false,
      error: `brevo_email_${response.status}: ${detail}`.slice(0, 300),
    };
  } catch (err) {
    const reason =
      err.name === "AbortError" ? "timeout" : err.cause?.code ?? err.message;
    return { ok: false, error: `brevo_email_network: ${reason}`.slice(0, 300) };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendWaitlistConfirmation(row, env) {
  const firstName = splitName(row.name).first || "there";
  const signupType = row.type === "artist" ? "artist" : "client";
  const greetingName = escapeHtml(firstName);
  const message =
    row.type === "artist"
      ? "We'll email you when VibeGig opens for bookings."
      : "We'll email you when VibeGig opens so you can start booking.";
  const subject = `You're on TheVibe's ${signupType} waitlist`;
  const textContent = `Hi ${firstName},\n\nThanks for joining TheVibe's ${signupType} waitlist. We've received your signup. ${message}\n\nTheVibe`;
  const htmlContent = renderBrandedEmail({
    preheader: `You're confirmed on TheVibe's ${signupType} waitlist.`,
    eyebrow: "EARLY ACCESS",
    title: `You're on the ${signupType} waitlist.`,
    content: `<p style="margin:0 0 16px;">Hi ${greetingName},</p><p style="margin:0 0 16px;">Thanks for joining TheVibe's ${signupType} waitlist. Your place is saved.</p><p style="margin:0;">${escapeHtml(message)}</p>`,
  });

  return sendBrevoTransactionalEmail({
    sender: { name: "TheVibe", email: "hello@thevibe.red" },
    to: [{ email: row.email, name: row.name }],
    subject,
    textContent,
    htmlContent,
  }, env);
}

// Creates the contact, or updates it if the email already exists. Never throws.
export async function syncContact(row, env) {
  const { apiKey, listIds } = brevoSettings(env);
  const listId = listIds[row.type];

  if (!apiKey) {
    return { ok: false, error: "brevo_missing_api_key" };
  }
  if (!Number.isInteger(listId) || listId < 1) {
    return {
      ok: false,
      error: `brevo_missing_list_id_${row.type}`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${BREVO_API}/contacts`, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(buildContact(row, listId)),
      signal: controller.signal,
    });

    if (response.ok) return { ok: true }; // 201 created, 204 updated

    let detail = "";
    try {
      const json = await response.json();
      detail = json?.message ?? json?.code ?? "";
    } catch {
      // ignore
    }
    return { ok: false, error: `brevo_${response.status}: ${detail}`.slice(0, 300) };
  } catch (err) {
    const reason =
      err.name === "AbortError" ? "timeout" : err.cause?.code ?? err.message;
    return { ok: false, error: `brevo_network: ${reason}`.slice(0, 300) };
  } finally {
    clearTimeout(timer);
  }
}

export async function markResult(sql, id, result) {
  if (result.ok) {
    await sql`
      UPDATE waitlist_signups
      SET brevo_status = 'synced', brevo_synced_at = NOW(),
          brevo_error = NULL, brevo_attempts = brevo_attempts + 1
      WHERE id = ${id}`;
  } else {
    await sql`
      UPDATE waitlist_signups
      SET brevo_status = 'failed', brevo_error = ${result.error},
          brevo_attempts = brevo_attempts + 1
      WHERE id = ${id}`;
  }
}