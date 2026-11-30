import { neon } from "@neondatabase/serverless";
import {
  INQUIRY_TYPES,
  SERVICE_INQUIRY_TYPES,
} from "../src/contact/data.js";
import {
  escapeHtml,
  sendBrevoTransactionalEmail,
} from "./brevo-contacts.js";
import { renderBrandedEmail } from "./email-template.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INQUIRY_TYPE_KEYS = new Set(Object.keys(INQUIRY_TYPES));
const SERVICE_INTEREST_KEYS = new Set(Object.keys(SERVICE_INQUIRY_TYPES));
const SENDER = { name: "TheVibe", email: "hello@thevibe.red" };
const INQUIRY_RECIPIENTS = {
  general: "hello@thevibe.red",
  artist: "creatives@thevibe.red",
  "brand-partnership": "partners@thevibe.red",
  press: "partners@thevibe.red",
};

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

export function normalizeInquiry(body) {
  const data = parseBody(body);
  if (!data) return { error: "Invalid request." };

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const service = typeof data.service === "string" ? data.service : "";
  const interest =
    typeof data.interest === "string" && data.interest
      ? data.interest
      : null;
  const message = typeof data.message === "string" ? data.message.trim() : "";

  if (name.length < 2 || name.length > 120 || /[\r\n]/.test(name)) {
    return { error: "Enter a valid name." };
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (!INQUIRY_TYPE_KEYS.has(service)) {
    return { error: "Choose a valid inquiry type." };
  }
  if (interest && !SERVICE_INTEREST_KEYS.has(interest)) {
    return { error: "Choose a valid service." };
  }
  if (message.length < 10 || message.length > 2000) {
    return { error: "Message must be between 10 and 2000 characters." };
  }

  return { value: { name, email, service, interest, message } };
}

export function makeEmails(inquiry) {
  const typeLabel = INQUIRY_TYPES[inquiry.service].title;
  const interestLabel = inquiry.interest
    ? inquiry.interest.replace(/-/g, " ")
    : "Not specified";
  const safeName = escapeHtml(inquiry.name);
  const safeEmail = escapeHtml(inquiry.email);
  const safeType = escapeHtml(typeLabel);
  const safeInterest = escapeHtml(interestLabel);
  const safeMessage = escapeHtml(inquiry.message);
  const textDetails = [
    "New contact form inquiry",
    "",
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Inquiry type: ${typeLabel}`,
    `Service interest: ${interestLabel}`,
    "",
    "Message:",
    inquiry.message,
  ].join("\n");

  return {
    notification: {
      sender: SENDER,
      to: [{ email: INQUIRY_RECIPIENTS[inquiry.service] }],
      replyTo: { email: inquiry.email, name: inquiry.name },
      subject: `New ${typeLabel} inquiry`,
      textContent: textDetails,
      htmlContent: renderBrandedEmail({
        preheader: `New ${typeLabel.toLowerCase()} inquiry from ${inquiry.name}.`,
        eyebrow: "NEW CONTACT INQUIRY",
        title: `New ${typeLabel.toLowerCase()} inquiry`,
        content: `<p style="margin:0 0 12px;"><strong>Name:</strong> ${safeName}</p><p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:#171510;">${safeEmail}</a></p><p style="margin:0 0 12px;"><strong>Inquiry type:</strong> ${safeType}</p><p style="margin:0 0 12px;"><strong>Service interest:</strong> ${safeInterest}</p><p style="margin:20px 0 8px;"><strong>Message</strong></p><div style="padding:16px;background-color:#f8f6f1;border-left:3px solid #f91d1d;border-radius:8px;white-space:pre-wrap;">${safeMessage}</div><p style="margin:18px 0 0;font-size:13px;color:#777165;">Reply directly to this email to respond to ${safeName}.</p>`,
      }),
    },
    confirmation: {
      sender: SENDER,
      to: [{ email: inquiry.email, name: inquiry.name }],
      replyTo: SENDER,
      subject: "We received your message",
      textContent: `Hi ${inquiry.name},\n\nThanks for contacting TheVibe about ${typeLabel.toLowerCase()}. We received your message and will get back to you as soon as we can.\n\nTheVibe`,
      htmlContent: renderBrandedEmail({
        preheader: "Your message has reached TheVibe. We'll be in touch soon.",
        eyebrow: "MESSAGE RECEIVED",
        title: "Thanks for getting in touch.",
        content: `<p style="margin:0 0 16px;">Hi ${safeName},</p><p style="margin:0 0 16px;">Thanks for reaching out about ${safeType.toLowerCase()}. Your message is safely with our team.</p><p style="margin:0;">We'll review it and get back to you as soon as we can.</p>`,
      }),
    },
  };
}

export async function submitContact({ body, databaseUrl, env = {} }) {
  const data = parseBody(body);
  if (!data) return { status: 400, body: { error: "Invalid request." } };

  if (typeof data.website === "string" && data.website.trim()) {
    return { status: 200, body: { ok: true } };
  }

  const normalized = normalizeInquiry(data);
  if (normalized.error) {
    return { status: 400, body: { error: normalized.error } };
  }

  const dbUrl = databaseUrl || env.DATABASE_URL;
  if (!dbUrl) {
    console.error("Contact form database is not configured.");
    return {
      status: 500,
      body: { error: "Unable to send your message right now." },
    };
  }

  const sql = neon(dbUrl);
  let inquiryId;
  try {
    const [row] = await sql`
      INSERT INTO contact_inquiries (name, email, service, interest, message)
      VALUES (
        ${normalized.value.name},
        ${normalized.value.email},
        ${normalized.value.service},
        ${normalized.value.interest},
        ${normalized.value.message}
      )
      RETURNING id`;
    inquiryId = row.id;
  } catch (error) {
    console.error("Contact inquiry save failed.", error?.code ?? "database_error");
    return {
      status: 500,
      body: { error: "Unable to save your message. Please try again." },
    };
  }

  const emails = makeEmails(normalized.value);
  try {
    const [notification, confirmation] = await Promise.all([
      sendBrevoTransactionalEmail(emails.notification, env),
      sendBrevoTransactionalEmail(emails.confirmation, env),
    ]);

    if (!notification.ok) {
      console.error("Contact notification email failed:", notification.error);
    }
    if (!confirmation.ok) {
      console.error("Contact confirmation email failed:", confirmation.error);
    }

    try {
      await sql`
        UPDATE contact_inquiries
        SET notification_status = ${notification.ok ? "sent" : "failed"},
            notification_sent_at = CASE WHEN ${notification.ok} THEN NOW() ELSE NULL END,
            notification_error = ${notification.ok ? null : notification.error},
            confirmation_status = ${confirmation.ok ? "sent" : "failed"},
            confirmation_sent_at = CASE WHEN ${confirmation.ok} THEN NOW() ELSE NULL END,
            confirmation_error = ${confirmation.ok ? null : confirmation.error}
        WHERE id = ${inquiryId}`;
    } catch (error) {
      console.error(
        "Contact email status save failed.",
        error?.code ?? error?.message ?? "unknown",
      );
    }
  } catch (error) {
    console.error(
      "Contact email delivery processing failed.",
      error?.code ?? error?.message ?? "unknown",
    );
  }

  return { status: 200, body: { ok: true } };
}
