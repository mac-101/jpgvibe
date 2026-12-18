import { Link } from "react-router-dom";
import { LEGAL_DOCS } from "./documents";

export default function LegalLinks({ className = "" }) {
  return (
    <nav aria-label="Legal navigation">
      <ul className={`grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 ${className}`}>
        {Object.entries(LEGAL_DOCS).map(([key, d]) => (
          <li key={key}>
            <Link
              to={d.path}
              className="transition-colors duration-300 hover:text-[var(--jpg-red)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--jpg-cream)]"
            >
              {d.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}