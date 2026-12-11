import { neon } from "@neondatabase/serverless";
// Single source of truth for the lists the form shows (the server never trusts the browser)
import {
  BOOKING_FOR,
  COUNTRY_GROUPS,
  DISCIPLINE_GROUPS,
} from "../src/waitlist/data.js";
import {
  escapeHtml,
  markResult,
  sendBrevoTransactionalEmail,
  sendWaitlistConfirmation,
  syncContact,
} from "./brevo-contacts.js";
import { renderBrandedEmail } from "./email-template.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IG_RE = /^[A-Za-z0-9._]{1,30}$/;
const X_RE = /^[A-Za-z0-9_]{1,15}$/;
const MAX_DISCIPLINES = 5;
const MAX_PORTFOLIO_LINKS = 1;

const COUNTRIES = new Set(COUNTRY_GROUPS.flatMap((g) => g.options));
const DISCIPLINES = new Set(DISCIPLINE_GROUPS.flatMap((g) => g.options));
const BOOKING = new Set(BOOKING_FOR);

const fail = (error) => ({ status: 400, body: { error } });

function waitlistNotification(row) {
  const signupType = row.type === "artist" ? "Artist" : "Client";
  const safe = (value) => escapeHtml(value ?? "Not provided");
  const disciplines = row.disciplines?.join(", ") || "Not provided";
  const portfolioLinks = row.portfolio_links ?? [];
  const details = [
    `New ${signupType.toLowerCase()} waitlist signup`,
    "",
    `Name: ${row.name}`,
    `Email: ${row.email}`,
    `Country: ${row.country}`,
    `City: ${row.city}`,
    `Interests: ${disciplines}`,
    ...(row.type === "artist"
      ? [
          `Portfolio/work links: ${portfolioLinks.join(", ") || "Not provided"}`,
          `Instagram: ${row.instagram || "Not provided"}`,
          `X: ${row.x_handle || "Not provided"}`,
        ]
      : [`Booking for: ${row.booking_for || "Not provided"}`]),
  ].join("\n");

  return {
    sender: { name: "TheVibe", email: "hello@thevibe.red" },
    to: [{ email: "hello@thevibe.red", name: "TheVibe" }],
    replyTo: { email: row.email, name: row.name },
    subject: `New ${signupType.toLowerCase()} waitlist signup`,
    textContent: details,
    htmlContent: renderBrandedEmail({
      preheader: `A new ${signupType.toLowerCase()} joined TheVibe's waitlist.`,
      eyebrow: "NEW WAITLIST SIGNUP",
      title: `New ${signupType.toLowerCase()} signup`,
      content: `<p style="margin:0 0 12px;"><strong>Name:</strong> ${safe(row.name)}</p><p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${safe(row.email)}" style="color:#171510;">${safe(row.email)}</a></p><p style="margin:0 0 12px;"><strong>Country:</strong> ${safe(row.country)}</p><p style="margin:0 0 12px;"><strong>City:</strong> ${safe(row.city)}</p><p style="margin:0 0 12px;"><strong>Interests:</strong> ${safe(disciplines)}</p>${row.type === "artist"
        ? `<p style="margin:0 0 12px;"><strong>Portfolio/work links:</strong><br>${portfolioLinks.length ? portfolioLinks.map((link) => `<a href="${safe(link)}" style="color:#171510;">${safe(link)}</a>`).join("<br>") : "Not provided"}</p><p style="margin:0 0 12px;"><strong>Instagram:</strong> ${safe(row.instagram)}</p><p style="margin:0 0 12px;"><strong>X:</strong> ${safe(row.x_handle)}</p>`
        : `<p style="margin:0 0 12px;"><strong>Booking for:</strong> ${safe(row.booking_for)}</p>`}<p style="margin:18px 0 0;font-size:13px;color:#777165;">Reply directly to this email to contact ${safe(row.name)}.</p>`,
    }),
  };
}

function parseBody(body) {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body && typeof body === "object" && !Array.isArray(body) ? body : null;
}

// Empty is fine. Otherwise accepts a handle with or without a leading @.
function parseHandle(value, pattern) {
  if (value == null || value === "") return { valid: true, value: null };
  if (typeof value !== "string") return { valid: false, value: null };
  const handle = value.trim().replace(/^@/, "");
  if (!handle) return { valid: true, value: null };
  return pattern.test(handle)
    ? { valid: true, value: handle }
    : { valid: false, value: null };
}

function parseDisciplines(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_DISCIPLINES) {
    return null;
  }
  const unique = [...new Set(value)];
  return unique.length === value.length && unique.every((v) => DISCIPLINES.has(v))
    ? unique
    : null;
}

function parsePortfolioLinks(value) {
  if (value == null) return { valid: true, value: [] };
  if (!Array.isArray(value) || value.length > MAX_PORTFOLIO_LINKS) {
    return { valid: false, value: [] };
  }

  const links = [];
  for (const item of value) {
    if (typeof item !== "string") return { valid: false, value: [] };
    const raw = item.trim();
    if (!raw) continue;
    if (raw.length > 2048) return { valid: false, value: [] };

    try {
      const url = new URL(
        /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`,
      );
      if (
        !["http:", "https:"].includes(url.protocol) ||
        !url.hostname.includes(".") ||
        url.username ||
        url.password
      ) {
        return { valid: false, value: [] };
      }
      links.push(url.href);
    } catch {
      return { valid: false, value: [] };
    }
  }

  return { valid: true, value: [...new Set(links)] };
}

export { waitlistNotification };
export { parsePortfolioLinks };

export async function submitWaitlist({ body, databaseUrl, env = {} }) {
  const data = parseBody(body);
  if (!data) return fail("Invalid request.");

  // Honeypot: bots fill it, people never see it. Pretend it worked.
  if (typeof data.website === "string" && data.website.trim()) {
    return { status: 200, body: { ok: true } };
  }

  const type = data.type;
  if (type !== "artist" && type !== "client") return fail("Invalid waitlist type.");

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const country = typeof data.country === "string" ? data.country : "";
  const city =
    typeof data.city === "string" ? data.city.replace(/\s+/g, " ").trim() : "";

  if (name.length < 2 || name.length > 120) {
    return fail("Enter a name between 2 and 120 characters.");
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return fail("Enter a valid email address.");
  }
  if (!COUNTRIES.has(country)) return fail("Choose a valid country.");
  if (city.length < 2 || city.length > 100 || /[\u0000-\u001f\u007f]/.test(city)) {
    return fail("Enter a valid city.");
  }

  // Artists send `disciplines`. Clients send `whoToBook`.
  const disciplines = parseDisciplines(
    type === "artist" ? data.disciplines : data.whoToBook
  );
  if (!disciplines) {
    return fail(
      type === "artist" ? "Choose what you do." : "Choose who you would like to book."
    );
  }

  let bookingFor = null;
  let portfolioLinks = [];
  let instagram = null;
  let xHandle = null;

  if (type === "client") {
    if (!BOOKING.has(data.bookingFor)) return fail("Tell us who you're booking for.");
    bookingFor = data.bookingFor;
  } else {
    const parsedLinks = parsePortfolioLinks(data.portfolioLinks);
    if (!parsedLinks.valid) return fail("Enter valid portfolio links.");
    portfolioLinks = parsedLinks.value;

    const ig = parseHandle(data.instagram, IG_RE);
    const x = parseHandle(data.x, X_RE);
    if (!ig.valid) return fail("Enter a valid Instagram handle.");
    if (!x.valid) return fail("Enter a valid X handle.");
    instagram = ig.value;
    xHandle = x.value;
  }

  if (data.consent !== true) return fail("Please agree to the privacy policy.");

  const dbUrl = databaseUrl || env.DATABASE_URL;
  if (!dbUrl) {
    console.error("Waitlist database is not configured.");
    return {
      status: 500,
      body: { error: "Waitlist signup is temporarily unavailable." },
    };
  }

  // 1. Our database is the main record. If this fails, the sign-up fails.
  let sql;
  let row = null;
  let isNewSignup = false;
  try {
    sql = neon(dbUrl);
    const rows = await sql`
      INSERT INTO waitlist_signups
        (type, name, email, country, city, disciplines, booking_for, instagram, x_handle, portfolio_links)
      VALUES
        (${type}, ${name}, ${email}, ${country}, ${city}, ${disciplines}::text[],
         ${bookingFor}, ${instagram}, ${xHandle}, ${portfolioLinks}::text[])
      ON CONFLICT (type, email) DO NOTHING
      RETURNING id, type, name, email, country, city, disciplines, booking_for,
                instagram, x_handle, portfolio_links, created_at`;
    row = rows[0] ?? null;
    isNewSignup = Boolean(row);

    if (!row && type === "artist" && portfolioLinks.length) {
      const updatedRows = await sql`
        UPDATE waitlist_signups
        SET portfolio_links = ${portfolioLinks}::text[]
        WHERE type = 'artist' AND email = ${email}
        RETURNING id, type, name, email, country, city, disciplines, booking_for,
                  instagram, x_handle, portfolio_links, created_at`;
      row = updatedRows[0] ?? null;
    }
  } catch (error) {
    console.error("Waitlist submission failed.", error?.code ?? "database_error");
    return {
      status: 500,
      body: { error: "Unable to save your signup right now. Please try again." },
    };
  }

  // 2. Brevo is a copy. It can never block the sign-up.
  if (row) {
    try {
      let result;
      if (isNewSignup) {
        const [syncResult, confirmation, notification] = await Promise.all([
          syncContact(row, env),
          sendWaitlistConfirmation(row, env),
          sendBrevoTransactionalEmail(waitlistNotification(row), env),
        ]);
        result = syncResult;
        if (!confirmation.ok) {
          console.error("Waitlist confirmation email failed:", confirmation.error);
        }
        if (!notification.ok) {
          console.error("Waitlist notification email failed:", notification.error);
        }
      } else {
        result = await syncContact(row, env);
      }

      if (!result.ok) console.error("Brevo sync failed:", result.error);
      await markResult(sql, row.id, result);
    } catch (error) {
      console.error(
        "Brevo signup processing error:",
        error?.code ?? error?.message ?? "unknown",
      );
    }
  }

  return { status: 200, body: { ok: true } };
}