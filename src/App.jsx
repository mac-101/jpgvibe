import { useLayoutEffect, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import ServicesPage from './pages/Service'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import InstagramProvider from "./instagram/InstagramProvider";
import InstagramPage from "./instagram/InstagramPage";
import AboutPage from "./pages/About";
import Photobook from "./pages/Photobook";
import ContactPage from './pages/Contact'
import NotFound from './pages/NotFound'
import WaitlistPage from './pages/Waitlist'
import RouteSeo from './RouteSeo'
import { ROUTES } from './routes'
import LegalPage from "./legal/LegalPage";
import CookieConsent from "./legal/CookieConsent";

const ANALYTICS_CHOICE_COOKIE = "thevibe-analytics-choice";
const ANALYTICS_CHOICE_MAX_AGE = 60 * 60 * 24 * 365;

function readAnalyticsChoiceCookie() {
  const prefix = `${ANALYTICS_CHOICE_COOKIE}=`;
  const entry = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));
  const choice = entry?.slice(prefix.length);
  return choice === "accepted" || choice === "rejected" ? choice : null;
}

function cookieSecurityAttribute() {
  return window.location.protocol === "https:" ? "; Secure" : "";
}

function getAnalyticsChoice() {
  if (navigator.globalPrivacyControl === true) return "rejected";

  try {
    return readAnalyticsChoiceCookie();
  } catch (error) {
    console.warn("Unable to read the analytics preference.", error);
    return null;
  }
}

function saveAnalyticsChoice(choice) {
  document.cookie = `${ANALYTICS_CHOICE_COOKIE}=${choice}; Max-Age=${ANALYTICS_CHOICE_MAX_AGE}; Path=/; SameSite=Lax${cookieSecurityAttribute()}`;
  if (readAnalyticsChoiceCookie() !== choice) {
    console.warn("The browser did not save the analytics preference cookie.");
  }
}

function clearAnalyticsChoice() {
  document.cookie = `${ANALYTICS_CHOICE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${cookieSecurityAttribute()}`;
  if (readAnalyticsChoiceCookie() !== null) {
    console.warn("The browser did not clear the analytics preference cookie.");
  }
}

function FeedRoute({ children }) {
  return <InstagramProvider>{children}</InstagramProvider>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.privacy} element={<LegalPage key="privacy" doc="privacy" />} />
      <Route path={ROUTES.cookies} element={<LegalPage key="cookies" doc="cookies" />} />
      <Route path={ROUTES.terms} element={<LegalPage key="terms" doc="terms" />} />
      <Route path={ROUTES.copyright} element={<LegalPage key="copyright" doc="copyright" />} />
      <Route path={ROUTES.accessibility} element={<LegalPage key="accessibility" doc="accessibility" />} />
      <Route path={ROUTES.home} element={<FeedRoute><Home /></FeedRoute>} />
      <Route path={ROUTES.services} element={<FeedRoute><ServicesPage /></FeedRoute>} />
      <Route path={ROUTES.live} element={<FeedRoute><InstagramPage /></FeedRoute>} />
      <Route path={ROUTES.photobook} element={<Photobook />} />
      <Route path={ROUTES.about} element={<FeedRoute><AboutPage /></FeedRoute>} />
      <Route path={ROUTES.contact} element={<ContactPage />} />
      <Route path={ROUTES.waitlist} element={<WaitlistPage />} />
      <Route path="/art-feed" element={<Navigate to={ROUTES.live} replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useLayoutEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

function App() {
  const [analyticsChoice, setAnalyticsChoice] = useState(getAnalyticsChoice);
  const [hasLoadedAnalytics, setHasLoadedAnalytics] = useState(
    () => analyticsChoice === "accepted"
  );
  const [globalPrivacyControl] = useState(
    () => navigator.globalPrivacyControl === true
  );
  const analyticsChoiceRef = useRef(analyticsChoice);

  const chooseAnalytics = (choice) => {
    const nextChoice = globalPrivacyControl ? "rejected" : choice;
    analyticsChoiceRef.current = nextChoice;
    setAnalyticsChoice(nextChoice);
    if (nextChoice === "accepted") setHasLoadedAnalytics(true);
    try {
      saveAnalyticsChoice(nextChoice);
    } catch (error) {
      console.warn("Unable to save the analytics preference.", error);
    }
  };

  const openCookieSettings = () => {
    analyticsChoiceRef.current = null;
    setAnalyticsChoice(null);
    try {
      clearAnalyticsChoice();
    } catch (error) {
      console.warn("Unable to clear the analytics preference.", error);
    }
  };

  const filterAnalyticsEvent = (event) =>
    globalPrivacyControl || analyticsChoiceRef.current !== "accepted"
      ? null
      : event;

  return (
    <Router>
      <div className="relative">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-[var(--jpg-cream)] focus:px-4 focus:py-3 focus:text-[var(--jpg-black)]"
        >
          Skip to content
        </a>
        <RouteSeo />
        <ScrollToTop />
        {hasLoadedAnalytics && <Analytics beforeSend={filterAnalyticsEvent} />}

        <Navbar />
        <main id="main">
          <AppRoutes />
        </main>
        <Footer onOpenCookieSettings={openCookieSettings} />
        <CookieConsent
          choice={analyticsChoice}
          globalPrivacyControl={globalPrivacyControl}
          onChoose={chooseAnalytics}
        />
      </div>
    </Router>
  )
}

export default App
