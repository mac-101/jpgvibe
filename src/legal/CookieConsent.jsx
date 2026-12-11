import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ROUTES } from "../routes";

const CONSENT_BANNER_DELAY_MS = 15000;

export default function CookieConsent({
  choice,
  globalPrivacyControl,
  onChoose,
}) {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(() => choice !== null);

  useEffect(() => {
    if (choice !== null || ready) return undefined;

    const timer = window.setTimeout(
      () => setReady(true),
      CONSENT_BANNER_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [choice, ready]);

  if (choice !== null || !ready) return null;

  return (
    <motion.aside
      initial={reduced ? false : { y: "100%" }}
      animate={{ y: 0 }}
      transition={{ duration: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      role="region"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
      className="fixed inset-x-0 bottom-0 z-[60] overflow-y-auto border-t border-[var(--jpg-border)] bg-[var(--jpg-surface)] shadow-[0_-20px_70px_rgba(0,0,0,0.5)] md:h-[20vh]"
      style={{ color: "var(--jpg-cream)" }}
    >
      <div className="mx-auto flex min-h-full max-w-7xl flex-col justify-center gap-5 px-5 py-6 sm:px-8 md:flex-row md:items-center md:justify-between md:gap-10 md:px-10 md:py-5">
        <div className="max-w-3xl">
          <h2 id="cookie-consent-title" className="text-xl font-semibold">
            Your privacy choices
          </h2>
          <p
            id="cookie-consent-description"
            className="mt-2 text-sm leading-6 text-[var(--jpg-muted)]"
          >
            {globalPrivacyControl
              ? "Your Global Privacy Control signal is active, so analytics will stay off."
              : "We use optional Vercel Analytics to understand site visits. It does not use third-party cookies. Choose whether to allow it. We do not use advertising cookies."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Link
            to={ROUTES.cookies}
            className="rounded-full px-3 py-3 text-sm underline underline-offset-4 transition-colors hover:text-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)]"
          >
            Cookie policy
          </Link>
          {globalPrivacyControl ? (
            <button
              type="button"
              onClick={() => onChoose("rejected")}
              className="rounded-full border border-[var(--jpg-border)] px-5 py-3 text-sm transition-colors hover:border-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)]"
            >
              Keep analytics off
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onChoose("rejected")}
                className="rounded-full border border-[var(--jpg-border)] px-5 py-3 text-sm transition-colors hover:border-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)]"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={() => onChoose("accepted")}
                className="rounded-full bg-[image:var(--jpg-gradient)] px-5 py-3 text-sm font-semibold text-[var(--jpg-black)] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)]"
              >
                Accept analytics
              </button>
            </>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
