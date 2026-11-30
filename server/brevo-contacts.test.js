import assert from "node:assert/strict";
import { test } from "node:test";
import { sendWaitlistConfirmation } from "./brevo-contacts.js";

test("sends a role-specific confirmation from the verified sender", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(null, { status: 201 });
  };

  const result = await sendWaitlistConfirmation(
    {
      type: "artist",
      name: "<Jamie>",
      email: "jamie@example.com",
    },
    { BREVO_CONTACTS_API_KEY: "test-key" },
  );

  assert.deepEqual(result, { ok: true });
  assert.equal(request.url, "https://api.brevo.com/v3/smtp/email");
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.sender, {
    name: "TheVibe",
    email: "hello@thevibe.red",
  });
  assert.deepEqual(body.to, [{ email: "jamie@example.com", name: "<Jamie>" }]);
  assert.match(body.subject, /artist waitlist/);
  assert.match(body.htmlContent, /&lt;Jamie&gt;/);
  assert.match(body.textContent, /opens for bookings/);
  assert.match(body.htmlContent, /https:\/\/www\.thevibe\.red\/logo\.jpg/);
  assert.match(body.htmlContent, /border-radius:50%/);
  assert.match(body.htmlContent, /EARLY ACCESS/);
});

test("reports Brevo rejection without throwing", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ message: "Sender not verified" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });

  const result = await sendWaitlistConfirmation(
    { type: "client", name: "Jamie Lee", email: "jamie@example.com" },
    { BREVO_CONTACTS_API_KEY: "test-key" },
  );

  assert.deepEqual(result, {
    ok: false,
    error: "brevo_email_400: Sender not verified",
  });
});
