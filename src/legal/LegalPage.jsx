import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion, useReducedMotion } from "framer-motion";
import { FaArrowUp } from "react-icons/fa6";
import { LEGAL_DOCS, parseDoc, slugify } from "./documents";

const ease = [0.22, 1, 0.36, 1];

const textOf = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return textOf(node.props?.children);
};

const linkClass =
  "link-plain underline decoration-[var(--jpg-red)] decoration-1 underline-offset-4 transition-colors duration-300 hover:text-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)]";

// How each Markdown element looks
const components = {
  h2({ children }) {
    const text = textOf(children);
    const match = text.match(/^(\d+)\.\s+(.*)$/);
    return (
      <h2
        id={slugify(text)}
        className="mt-14 scroll-mt-32 border-t border-[var(--jpg-border)] pt-8 text-3xl leading-tight first:mt-0 first:border-t-0 first:pt-0 sm:text-4xl"
      >
        {match ? (
          <>
            <span className="mr-3 text-[var(--jpg-red)]">{match[1]}.</span>
            {match[2]}
          </>
        ) : (
          children
        )}
      </h2>
    );
  },
  h3: ({ children }) => (
    <h3 className="mb-2 mt-10 text-2xl text-[var(--jpg-cream)]">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="my-5 text-lg leading-8 text-[var(--jpg-cream)]/85">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-5 list-disc space-y-3 pl-6 marker:text-[var(--jpg-red)]">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-5 list-decimal space-y-3 pl-6 marker:text-[var(--jpg-red)]">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="pl-1 text-lg leading-8 text-[var(--jpg-cream)]/85">{children}</li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[var(--jpg-cream)]">{children}</strong>
  ),
  a({ href = "", children }) {
    if (href.startsWith("/")) {
      return (
        <Link to={href} className={linkClass}>
          {children}
        </Link>
      );
    }
    const external = /^https?:/.test(href);
    return (
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className={linkClass}
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="my-8 overflow-x-auto rounded-2xl border border-[var(--jpg-border)]">
      <table className="w-full min-w-[34rem] border-collapse text-left text-base">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-white/[0.03]">{children}</thead>,
  th: ({ children }) => (
    <th className="px-5 py-4 align-top font-label text-[var(--jpg-cream)]/60">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-t border-[var(--jpg-border)] px-5 py-4 align-top leading-7 text-[var(--jpg-cream)]/85">
      {children}
    </td>
  ),
};

function Toc({ headings, activeId }) {
  return (
    <ol className="space-y-1">
      {headings.map((h) => {
        const active = activeId === h.id;
        return (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              aria-current={active ? "location" : undefined}
              className={`link-plain block border-l-2 py-1.5 pl-4 text-base leading-6 transition-colors duration-300 hover:text-[var(--jpg-cream)] ${
                active
                  ? "border-[var(--jpg-red)] text-[var(--jpg-cream)]"
                  : "border-[var(--jpg-border)] text-[var(--jpg-cream)]/55"
              }`}
            >
              {h.text}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

export default function LegalPage({ doc }) {
  const reduced = useReducedMotion();
  const entry = LEGAL_DOCS[doc];
  const parsed = useMemo(() => parseDoc(entry.raw), [entry]);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    document.title = `${parsed.title} | thevibe.`;
  }, [parsed.title]);

  // While placeholders remain, keep the page out of search engines
  useEffect(() => {
    if (!parsed.draft) return;
    let meta;
    const frame = requestAnimationFrame(() => {
      meta = document.createElement("meta");
      meta.name = "robots";
      meta.content = "noindex";
      document.head.appendChild(meta);
    });
    return () => {
      cancelAnimationFrame(frame);
      meta?.remove();
    };
  }, [parsed.draft, doc]);

  // Highlight the section being read in the contents list
  useEffect(() => {
    setActiveId(parsed.headings[0]?.id ?? null);
    const els = parsed.headings
      .map((h) => document.getElementById(h.id))
      .filter(Boolean);
    if (!els.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -75% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [parsed]);

  const others = Object.entries(LEGAL_DOCS).filter(([key]) => key !== doc);

  return (
    <section
      className="legal-print relative overflow-hidden pb-24 pt-32 sm:pb-32 sm:pt-40"
      style={{ backgroundColor: "var(--jpg-black)", color: "var(--jpg-cream)" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 print:hidden"
        style={{
          background:
            "radial-gradient(ellipse 50% 30% at 10% 8%, rgba(249,29,29,0.08), transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-6 sm:px-10 lg:px-16">
        <motion.header
          initial={reduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease }}
          className="mb-12 max-w-3xl sm:mb-16"
        >
          <p className="mb-5 font-label text-[var(--jpg-red)]">Legal</p>
          <h1 className="text-5xl leading-[1.05] sm:text-6xl md:text-7xl">{parsed.title}</h1>
          <p className="mt-6 flex flex-wrap items-center gap-3 text-base text-[var(--jpg-cream)]/65">
            <span>Last updated: {parsed.updated || "to be confirmed"}</span>
            {/* {parsed.draft && (
              <span className="font-label rounded-full border border-[var(--jpg-red)] px-3 py-1.5 text-[var(--jpg-red)]">
                Draft for review
              </span>
            )} */}
          </p>
        </motion.header>

        {/* {parsed.draft && (
          <p
            role="note"
            className="mb-12 max-w-3xl rounded-2xl border border-[var(--jpg-red)]/60 p-5 text-base leading-7 text-[var(--jpg-cream)]/85"
          >
            This page is a draft. Anything in [square brackets] still has to be
            filled in before it is published.
          </p>
        )} */}

        <div className="grid gap-10 lg:grid-cols-[250px_1fr] lg:gap-16">
          <aside className="print:hidden">
            {/* Phones: collapsible */}
            <details className="rounded-2xl border border-[var(--jpg-border)] p-5 lg:hidden">
              <summary className="font-label cursor-pointer">On this page</summary>
              <div className="mt-4">
                <Toc headings={parsed.headings} activeId={activeId} />
              </div>
            </details>

            {/* Desktop: sticky */}
            <nav aria-label="On this page" className="sticky top-32 hidden lg:block">
              <p className="mb-4 font-label text-[var(--jpg-cream)]/60">On this page</p>
              <Toc headings={parsed.headings} activeId={activeId} />
            </nav>
          </aside>

          <article className="min-w-0 max-w-3xl">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
              {parsed.body}
            </ReactMarkdown>

            <div className="mt-16 border-t border-[var(--jpg-border)] pt-8 print:hidden">
              <p className="mb-4 font-label text-[var(--jpg-cream)]/60">Other policies</p>
              <ul className="flex flex-wrap gap-3">
                {others.map(([key, d]) => (
                  <li key={key}>
                    <Link
                      to={d.path}
                      className="inline-flex rounded-full border border-[var(--jpg-border)] px-5 py-3 transition-colors duration-300 hover:border-[var(--jpg-red)] hover:text-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)]"
                    >
                      {d.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() =>
                  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
                }
                className="font-label mt-8 inline-flex items-center gap-3 text-[var(--jpg-cream)]/70 transition-colors duration-300 hover:text-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)]"
              >
                <FaArrowUp aria-hidden="true" /> Back to top
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}