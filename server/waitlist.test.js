import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePortfolioLinks, waitlistNotification } from "./waitlist.js";

test("validates and normalizes optional portfolio/work links", () => {
  assert.deepEqual(parsePortfolioLinks(undefined), { valid: true, value: [] });
  assert.deepEqual(
    parsePortfolioLinks(["portfolio.example/work"]),
    {
      valid: true,
      value: ["https://portfolio.example/work"],
    },
  );
  assert.equal(
    parsePortfolioLinks(["portfolio.example/work", "social.example/me"]).valid,
    false,
  );
  assert.equal(parsePortfolioLinks(["javascript:alert(1)"]).valid, false);
});

test("notifies hello with new artist signup details and visitor reply-to", () => {
  const email = waitlistNotification({
    type: "artist",
    name: "<Jamie Example>",
    email: "jamie@example.com",
    country: "Nigeria",
    city: "Lagos",
    disciplines: ["Photography"],
    portfolio_links: ["https://jamie.example/work"],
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
  assert.match(email.htmlContent, /https:\/\/jamie\.example\/work/);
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
