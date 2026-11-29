import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEmails, normalizeInquiry } from "./contact.js";

test("validates and normalizes contact form submissions", () => {
  const result = normalizeInquiry({
    name: "  Alex Example  ",
    email: "  Alex@example.com ",
    service: "general",
    message: "I would like to know more.",
  });

  assert.deepEqual(result, {
    value: {
      name: "Alex Example",
      email: "alex@example.com",
      service: "general",
      interest: null,
      message: "I would like to know more.",
    },
  });
  assert.equal(
    normalizeInquiry({
      name: "Alex",
      email: "alex@example.com",
      service: "unknown",
      message: "A long enough message.",
    }).error,
    "Choose a valid inquiry type.",
  );
});

test("builds team notification with visitor reply-to and visitor confirmation", () => {
  const { notification, confirmation } = makeEmails({
    name: "<Alex>",
    email: "alex@example.com",
    service: "press",
    interest: null,
    message: "First line\nSecond line",
  });

  assert.equal(notification.to[0].email, "hello@thevibe.red");
  assert.deepEqual(notification.replyTo, {
    email: "alex@example.com",
    name: "<Alex>",
  });
  assert.match(notification.htmlContent, /&lt;Alex&gt;/);
  assert.match(notification.textContent, /First line\nSecond line/);
  assert.equal(confirmation.to[0].email, "alex@example.com");
  assert.equal(confirmation.replyTo.email, "hello@thevibe.red");
});
