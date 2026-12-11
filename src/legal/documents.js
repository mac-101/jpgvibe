import { ROUTES } from "../routes";
import { FACTS } from "./facts";
import privacy from "./content/privacy.md?raw";
import cookies from "./content/cookies.md?raw";
import terms from "./content/terms.md?raw";
import copyright from "./content/copyright.md?raw";
import accessibility from "./content/accessibility.md?raw";

export const LEGAL_DOCS = {
  privacy: { path: ROUTES.privacy, label: "Privacy Policy", raw: privacy },
  cookies: { path: ROUTES.cookies, label: "Cookie Policy", raw: cookies },
  terms: { path: ROUTES.terms, label: "Terms of Use", raw: terms },
  copyright: { path: ROUTES.copyright, label: "Featured Work & Copyright", raw: copyright },
  accessibility: { path: ROUTES.accessibility, label: "Accessibility", raw: accessibility },
};

export const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// A leftover [square bracket] note or {{FACT}} means the text is still a draft.
// Real Markdown links, like [text](/path), don't count.
const PLACEHOLDER_RE = /\[[^\]\n]+\](?!\()|\{\{\w+\}\}/;

export function parseDoc(raw) {
  const text = raw.replace(/\{\{(\w+)\}\}/g, (match, key) => FACTS[key] ?? match);
  const draft = PLACEHOLDER_RE.test(text);

  const lines = text.split(/\r?\n/);
  let title = "";
  if (lines[0]?.startsWith("# ")) title = lines.shift().slice(2).trim();

  let updated = "";
  const at = lines.findIndex((line) => /^last updated:/i.test(line.trim()));
  if (at !== -1 && at < 6) {
    updated = lines.splice(at, 1)[0].replace(/^last updated:\s*/i, "").trim();
  }

  const body = lines.join("\n").trim();
  const headings = body
    .split("\n")
    .filter((line) => line.startsWith("## "))
    .map((line) => {
      const headingText = line.slice(3).trim();
      return { id: slugify(headingText), text: headingText };
    });

  return { title, updated, body, headings, draft };
}