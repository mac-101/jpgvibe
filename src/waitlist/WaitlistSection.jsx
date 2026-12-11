import { ROUTES } from "../routes";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FaArrowRight, FaCheck, FaXmark } from "react-icons/fa6";
import {
  BOOKING_FOR,
  CITIES,
  COUNTRY_GROUPS,
  DISCIPLINE_GROUPS,
  PITCH,
  PRIVACY_PATH,
  submitWaitlist,
} from "./data";
import { Field, SelectBox, TextInput, optionStyle } from "./fields";

const ease = [0.22, 1, 0.36, 1];

const TABS = [
  { id: "artist", label: "Artist waitlist", short: "Artist" },
  { id: "client", label: "Client waitlist", short: "Client" },
];

const MAX_DISCIPLINES = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IG_RE = /^[A-Za-z0-9._]{1,30}$/;
const X_RE = /^[A-Za-z0-9_]{1,15}$/;
const FIELD_ORDER = ["name", "email", "country", "city", "bookingFor", "disciplines", "portfolioLinks", "instagram", "x", "consent"];

const fieldId = (kind, key) => {
  if (key === "disciplines") return `${kind}-disciplines-select`;
  if (key === "portfolioLinks") return `${kind}-portfolio-link-0`;
  return `${kind}-${key}`;
};

function isValidWorkLink(value) {
  const link = value.trim();
  if (!link || link.length > 2048) return false;

  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`,
    );
    return (
      ["http:", "https:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// Accepts "@name", "name" or a profile link, and returns just the handle
const cleanHandle = (value = "") =>
  value
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|x\.com|twitter\.com)\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");

const makeForm = (kind) => ({
  values: {
    name: "",
    email: "",
    country: "",
    city: "",
    disciplines: [],
    consent: false,
    website: "", // honeypot
    ...(kind === "artist"
      ? { portfolioLinks: [""], instagram: "", x: "" }
      : { bookingFor: "" }),
  },
  errors: {},
  status: "idle", // idle | sending | sent | error
});

function validate(kind, v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Please enter your full name.";
  if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!v.country) e.country = "Select your country.";
  if (v.city.trim().length < 2) e.city = "Enter your city.";
  if (!v.disciplines.length)
    e.disciplines = kind === "artist" ? "Choose what you do." : "Choose who you would like to book.";

  if (kind === "artist") {
    if (
      (v.portfolioLinks ?? []).some(
        (link) => link.trim() && !isValidWorkLink(link),
      )
    ) {
      e.portfolioLinks = "Enter a valid website address, such as your-work.com.";
    }

    const ig = cleanHandle(v.instagram);
    const x = cleanHandle(v.x);
    if (ig && !IG_RE.test(ig)) e.instagram = "Use letters, numbers, dots and underscores only.";
    if (x && !X_RE.test(x)) e.x = "Up to 15 letters, numbers or underscores.";
  } else if (!v.bookingFor) {
    e.bookingFor = "Tell us who you're booking for.";
  }

  if (!v.consent) e.consent = "Please agree to continue.";
  return e;
}

function buildPayload(kind, v) {
  const chosen = v.disciplines.filter(Boolean);
  const base = {
    type: kind,
    name: v.name.trim(),
    email: v.email.trim(),
    country: v.country,
    city: v.city.trim(),
    consent: true,
    consentedAt: new Date().toISOString(),
  };
  return kind === "artist"
    ? {
        ...base,
        disciplines: chosen,
        portfolioLinks: (v.portfolioLinks ?? [])
          .map((link) => link.trim())
          .filter(Boolean),
        instagram: cleanHandle(v.instagram) || null,
        x: cleanHandle(v.x) || null,
      }
    : { ...base, bookingFor: v.bookingFor, whoToBook: chosen };
}

/* ---------- Tabs ---------- */
function Tabs({ active, onChange }) {
  const refs = useRef({});

  const onKeyDown = (e) => {
    const i = TABS.findIndex((t) => t.id === active);
    let next = null;
    if (e.key === "ArrowRight") next = TABS[(i + 1) % TABS.length];
    if (e.key === "ArrowLeft") next = TABS[(i - 1 + TABS.length) % TABS.length];
    if (e.key === "Home") next = TABS[0];
    if (e.key === "End") next = TABS[TABS.length - 1];
    if (next) {
      e.preventDefault();
      onChange(next.id);
      refs.current[next.id]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Choose your waitlist"
      onKeyDown={onKeyDown}
      className="flex w-full gap-1 rounded-full border p-1.5 sm:inline-flex sm:w-auto"
      style={{ borderColor: "var(--jpg-border)", backgroundColor: "rgba(255,255,255,0.03)" }}
    >
      {TABS.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => (refs.current[tab.id] = el)}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={selected ? `panel-${tab.id}` : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className="font-label relative flex-1 whitespace-nowrap rounded-full px-4 py-3 transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--jpg-cream)] sm:flex-none sm:px-6"
            style={{ color: selected ? "var(--jpg-black)" : "var(--jpg-cream)" }}
          >
            {selected && (
              <motion.span
                layoutId="waitlist-tab"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[image:var(--jpg-gradient)]"
              />
            )}
            <span className="relative z-10">
              <span className="sm:hidden">{tab.short}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Left column ---------- */
function Pitch({ kind }) {
  const pitch = PITCH[kind];
  return (
    <div className="lg:sticky lg:top-32">
      <h1 className="font-heading leading-[1.05]">
        <span className="text-4xl text-[var(--jpg-red)] leading-[1.1] font-semibold sm:text-5xl md:text-6xl">VibeGig</span>
        <span className="mt-5 block font-body text-2xl text-[var(--jpg-cream)] sm:text-3xl">{pitch.tagline}</span>
      </h1>

      <ul className="mt-9 space-y-5">
        {pitch.points.map((point) => (
          <li key={point.lead} className="flex gap-4">
            <span
              aria-hidden="true"
              className="mt-[13px] h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: "var(--jpg-red)" }}
            />
            <p className="text-lg leading-8">
              <strong className="font-semibold" style={{ color: "var(--jpg-cream)" }}>
                {point.lead}
              </strong>{" "}
              <span style={{ color: "var(--jpg-cream)", opacity: 0.8 }}>{point.rest}</span>
            </p>
          </li>
        ))}
      </ul>

      <p
        className="mt-9 max-w-md border-t pt-6 text-lg leading-8"
        style={{ borderColor: "var(--jpg-border)", color: "var(--jpg-cream)", opacity: 0.85 }}
      >
        {pitch.closing}
      </p>
    </div>
  );
}

/* ---------- Multi-select dropdown with removable selected pills ---------- */
function DisciplinePicker({ idPrefix, label, values, onChange, error }) {
  const id = `${idPrefix}-disciplines-select`;
  const add = (value) => {
    if (value && !values.includes(value) && values.length < MAX_DISCIPLINES) {
      onChange([...values, value]);
    }
  };
  const remove = (value) => onChange(values.filter((item) => item !== value));

  return (
    <Field id={id} label={label} error={error}>
      <div className="relative z-10 flex min-h-[54px] w-full flex-wrap items-center gap-2 rounded-[11px] bg-[#000000] p-3">
        {values.map((value) => (
          <span
            key={value}
            className="font-label inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs"
            style={{ background: "var(--jpg-gradient)", color: "var(--jpg-black)" }}
          >
            {value}
            <button
              type="button"
              onClick={() => remove(value)}
              aria-label={`Remove ${value}`}
              className="flex h-5 w-5 items-center justify-center rounded-full transition-colors hover:bg-black/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--jpg-black)]"
            >
              <FaXmark aria-hidden="true" />
            </button>
          </span>
        ))}
        {values.length < MAX_DISCIPLINES ? (
          <select
            id={id}
            value=""
            onChange={(event) => add(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className="min-w-[145px] flex-1 cursor-pointer bg-transparent px-2 py-2 font-body text-base text-[var(--jpg-cream)] focus:outline-none [color-scheme:dark]"
          >
            <option value="" disabled style={optionStyle}>
              {values.length ? "Choose another..." : "Choose what you do..."}
            </option>
            {DISCIPLINE_GROUPS.map((group) => (
              <optgroup key={group.group} label={group.group} style={optionStyle}>
                {group.options.map((option) => (
                  <option
                    key={option}
                    value={option}
                    disabled={values.includes(option)}
                    style={optionStyle}
                  >
                    {option}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        ) : (
          <span className="px-2 py-2 text-sm" style={{ color: "var(--jpg-muted)" }}>
            Remove a selection to add another
          </span>
        )}
      </div>
    </Field>
  );
}

function PortfolioLinks({ kind, value, onChange, error }) {
  const id = `${kind}-portfolio-link-0`;
  return (
    <Field
      id={id}
      label="Portfolio or work link (optional)"
      error={error}
    >
      <TextInput
        id={id}
        type="text"
        inputMode="url"
        autoComplete="url"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="your-work.com"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
      />
    </Field>
  );
}

/* ---------- The form card (artist or client) ---------- */
function WaitlistForm({ kind, state, update }) {
  const { values, errors, status } = state;
  const pitch = PITCH[kind];
  const isArtist = kind === "artist";
  const successRef = useRef(null);
  const cityListId = `${kind}-cities`;

  useEffect(() => {
    if (status === "sent") successRef.current?.focus();
  }, [status]);

  const setValue = (name, value) =>
    update((s) => ({
      ...s,
      values: { ...s.values, [name]: value },
      errors: { ...s.errors, [name]: undefined },
    }));

  const onText = (e) => setValue(e.target.name, e.target.value);

  // Changing country clears a city that was only a suggestion for the old country
  const onCountry = (e) =>
    update((s) => {
      const oldCities = CITIES[s.values.country] ?? [];
      return {
        ...s,
        values: {
          ...s.values,
          country: e.target.value,
          city: oldCities.includes(s.values.city) ? "" : s.values.city,
        },
        errors: { ...s.errors, country: undefined },
      };
    });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;

    const found = validate(kind, values);
    update((s) => ({ ...s, errors: found }));
    const first = FIELD_ORDER.find((key) => found[key]);
    if (first) {
      document.getElementById(fieldId(kind, first))?.focus();
      return;
    }

    // Bots fill the hidden field. Act as if it worked, send nothing.
    if (values.website) {
      update((s) => ({ ...s, status: "sent" }));
      return;
    }

    update((s) => ({ ...s, status: "sending" }));
    try {
      await submitWaitlist(buildPayload(kind, values));
      update((s) => ({ ...s, status: "sent" }));
    } catch {
      update((s) => ({ ...s, status: "error" }));
    }
  };

  const firstName = values.name.trim().split(" ")[0];

  return (
    <div
      className="rounded-3xl border bg-[var(--jpg-surface)] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.5)] sm:p-8"
      style={{ borderColor: "var(--jpg-border)" }}
    >
      {status === "sent" ? (
        <div role="status" className="py-6">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[image:var(--jpg-gradient)] text-xl text-[var(--jpg-black)]"
          >
            <FaCheck />
          </span>
          <h2 ref={successRef} tabIndex={-1} className="mt-6 text-3xl outline-none sm:text-4xl">
            You're on the list.
          </h2>
          <p className="mt-4 max-w-md text-lg leading-8" style={{ opacity: 0.8 }}>
            {firstName ? `Thank you, ${firstName}. ` : "Thank you. "}
            {pitch.success}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
  <Link
    to={ROUTES.live}
    className="font-button inline-flex items-center gap-3 rounded-full bg-[image:var(--jpg-gradient)] px-6 py-3.5 text-[var(--jpg-black)] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)]"
  >
    Explore the community <FaArrowRight aria-hidden="true" />
  </Link>
  <Link
    to={ROUTES.home}
    className="font-button inline-flex items-center gap-3 rounded-full border border-[var(--jpg-border)] px-6 py-3.5 transition-colors hover:border-[var(--jpg-cream)]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)]"
  >
    Back to home
  </Link>
</div>

<p className="mt-6 text-sm text-[var(--jpg-muted)]">
  Need anything else?{" "}
  <Link
    to={ROUTES.contact}
    className="underline decoration-[var(--jpg-orange)] underline-offset-4 transition-colors hover:text-[var(--jpg-cream)]"
  >
    Contact us
  </Link>
  .{" "}
  <button
    type="button"
    onClick={() => update(() => makeForm(kind))}
    className="underline decoration-[var(--jpg-orange)] underline-offset-4 transition-colors hover:text-[var(--jpg-cream)]"
  >
    Sign up another person
  </button>
</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <h2 className="text-2xl sm:text-3xl">{pitch.formTitle}</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${kind}-name`} label="Full name" error={errors.name}>
              <TextInput
                id={`${kind}-name`}
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={values.name}
                onChange={onText}
                error={errors.name}
              />
            </Field>

            <Field id={`${kind}-email`} label="Email address" error={errors.email}>
              <TextInput
                id={`${kind}-email`}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={values.email}
                onChange={onText}
                error={errors.email}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${kind}-country`} label="Country" error={errors.country}>
              <SelectBox
                id={`${kind}-country`}
                value={values.country}
                onChange={onCountry}
                error={errors.country}
              >
                <option value="" disabled style={optionStyle}>
                  Select country
                </option>
                {COUNTRY_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group} style={optionStyle}>
                    {g.options.map((country) => (
                      <option key={country} value={country} style={optionStyle}>
                        {country}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectBox>
            </Field>

            {/* Pick a suggestion or type any city */}
            <Field id={`${kind}-city`} label="City" error={errors.city}>
              <TextInput
                id={`${kind}-city`}
                name="city"
                type="text"
                list={cityListId}
                autoComplete="off"
                placeholder="Type or choose your city"
                value={values.city}
                onChange={onText}
                error={errors.city}
              />
              <datalist id={cityListId}>
                {(CITIES[values.country] ?? []).map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </Field>
          </div>

          {!isArtist && (
            <Field id={`${kind}-bookingFor`} label="I'm booking for" error={errors.bookingFor}>
              <SelectBox
                id={`${kind}-bookingFor`}
                value={values.bookingFor}
                onChange={(e) => setValue("bookingFor", e.target.value)}
                error={errors.bookingFor}
              >
                <option value="" disabled style={optionStyle}>
                  Choose one
                </option>
                {BOOKING_FOR.map((option) => (
                  <option key={option} value={option} style={optionStyle}>
                    {option}
                  </option>
                ))}
              </SelectBox>
            </Field>
          )}

          <DisciplinePicker
            idPrefix={kind}
            label={isArtist ? "What do you do" : "Who would you like to book"}
            values={values.disciplines}
            onChange={(next) => setValue("disciplines", next)}
            error={errors.disciplines}
          />

          {isArtist && (
            <PortfolioLinks
              kind={kind}
              value={values.portfolioLinks[0] ?? ""}
              onChange={(next) => setValue("portfolioLinks", [next])}
              error={errors.portfolioLinks}
            />
          )}

          {isArtist && (
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { key: "instagram", label: "Instagram" },
                { key: "x", label: "X / Twitter" },
              ].map(({ key, label }) => (
                <Field key={key} id={`${kind}-${key}`} label={label} error={errors[key]}>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 z-20 -translate-y-1/2 text-lg"
                    style={{ color: "var(--jpg-cream)", opacity: 0.5 }}
                  >
                    @
                  </span>
                  <TextInput
                    id={`${kind}-${key}`}
                    name={key}
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="yourhandle"
                    className="pl-9"
                    value={values[key]}
                    onChange={onText}
                    error={errors[key]}
                  />
                </Field>
              ))}
            </div>
          )}

          {/* Consent */}
          <div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id={`${kind}-consent`}
                type="checkbox"
                checked={values.consent}
                onChange={(e) => setValue("consent", e.target.checked)}
                aria-invalid={Boolean(errors.consent)}
                aria-describedby={errors.consent ? `${kind}-consent-error` : undefined}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] text-[var(--jpg-black)] peer-checked:border-[var(--jpg-red)] peer-checked:bg-[var(--jpg-red)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--jpg-cream)] [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
                style={{ borderColor: errors.consent ? "var(--jpg-red)" : "var(--jpg-cream)" }}
              >
                <FaCheck />
              </span>
              <span className="text-base leading-6" style={{ opacity: 0.85 }}>
                I agree to the{" "}
                <Link
                  to={PRIVACY_PATH}
                  onClick={(e) => e.stopPropagation()}
                  className="font-body normal-case tracking-normal underline decoration-[var(--jpg-red)] underline-offset-4 hover:text-[var(--jpg-red)]"
                  style={{ fontSize: "inherit", color: "var(--jpg-cream)" }}
                >
                  privacy policy
                </Link>{" "}
                and to be contacted about early access.
              </span>
            </label>
            {errors.consent && (
              <p id={`${kind}-consent-error`} className="mt-2 text-sm" style={{ color: "var(--jpg-red)" }}>
                {errors.consent}
              </p>
            )}
          </div>

          {/* Honeypot */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor={`${kind}-website`}>Website</label>
            <input
              id={`${kind}-website`}
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={onText}
            />
          </div>

          {status === "error" && (
            <p
              role="alert"
              className="rounded-2xl border p-4 text-base"
              style={{ borderColor: "var(--jpg-red)", color: "var(--jpg-cream)" }}
            >
              Something went wrong. Please try again in a moment.
            </p>
          )}

          <button
            type="submit"
            disabled={status === "sending"}
            className="font-button inline-flex w-full items-center justify-center gap-3 rounded-full bg-[image:var(--jpg-gradient)] px-8 py-[18px] text-[var(--jpg-black)] transition-transform duration-300 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)] disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 sm:w-auto"
          >
            {status === "sending" ? "Joining..." : pitch.submit}
            {status !== "sending" && <FaArrowRight aria-hidden="true" />}
          </button>
          <p className="text-sm leading-6" style={{ color: "var(--jpg-muted)" }}>
  Your details are only used to contact you about VibeGig.
</p>
        </form>
      )}
    </div>
  );
}

/* ---------- The section ---------- */
export default function WaitlistSection() {
  const reduced = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "client" ? "client" : "artist"; // artist is the default

  // Each tab keeps its own answers, so switching back doesn't lose anything
  const [forms, setForms] = useState(() => ({
    artist: makeForm("artist"),
    client: makeForm("client"),
  }));
  const updateFor = (kind) => (fn) =>
    setForms((f) => ({ ...f, [kind]: fn(f[kind]) }));

  const setTab = (id) => setParams(id === "artist" ? {} : { tab: id }, { replace: true });

  return (
    <section
      id="waitlist"
      className="relative overflow-hidden pb-28 pt-32 sm:pb-36 sm:pt-40"
      style={{ backgroundColor: "var(--jpg-black)", color: "var(--jpg-cream)" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 50% 35% at 10% 12%, rgba(249,29,29,0.11), transparent 70%), radial-gradient(ellipse 45% 35% at 92% 85%, rgba(255,106,0,0.07), transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-6 sm:px-10 lg:px-16">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease }}
        >
          <Tabs active={tab} onChange={setTab} />
        </motion.div>

        {/* The copy and the form both swap when the tab changes */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: reduced ? 0 : 0.45, ease }}
            className="mt-12 grid items-start gap-14 lg:mt-16 lg:grid-cols-[5fr_7fr] lg:gap-20"
          >
            <Pitch kind={tab} />
            <WaitlistForm kind={tab} state={forms[tab]} update={updateFor(tab)} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
    }
