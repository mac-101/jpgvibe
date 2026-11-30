import assert from "node:assert/strict";
import { test } from "node:test";
import { waitlistNotification } from "./waitlist.js";

test("notifies hello with new artist signup details and visitor reply-to", () => {
  const email = waitlistNotification({
    type: "artist",
    name: "<Jamie Example>",
    email: "jamie@example.com",
    country: "Nigeria",
    city: "Lagos",
    disciplines: ["Photography"],
    instagram: "jamie.photo",
    x_handle: null,
  });

  assert.equal(email.to[0].email, "hello@thevibe.red");
  assert.deepEqual(email.replyTo, {
    email: "jamie@example.com",
    name: "<Jamie Example>",
  });
  assert.match(email.subject, /artist waitlist signup/i);
  assert.match(email.htmlContent, /&lt;Jamie Example&gt;/);
  assert.match(email.htmlContent, /logo\.jpg/);
  assert.match(email.htmlContent, /border-radius:50%/);
  assert.match(email.textContent, /Photography/);
});

test("includes client booking details in waitlist notification", () => {
  const email = waitlistNotification({
    type: "client",
    name: "Jamie Example",
    email: "jamie@example.com",
    country: "Nigeria",
    city: "Lagos",
    disciplines: ["Photography"],
    booking_for: "A brand",
  });

  assert.match(email.htmlContent, /Booking for/);
  assert.match(email.htmlContent, /A brand/);
});
