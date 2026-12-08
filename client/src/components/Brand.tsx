/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { Link } from "react-router-dom";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { APP_NAME, CREDIT } from "@shared/credits";
export function WindowMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`window-mark ${className}`}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 20L22 7L38 20V36C38 38 36 39 34 39H10C8 39 6 38 6 36V20Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M3 22L22 6L41 22"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="16"
        y="21"
        width="12"
        height="13"
        rx="1.5"
        fill="var(--window)"
      />
      <path d="M22 21V34M16 27H28" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link
      to="/"
      className={`brand ${small ? "brand-small" : ""}`}
      title={`${APP_NAME} home`}
    >
      <span className="brand-mark">
        <WindowMark />
      </span>
      <span>
        {APP_NAME}
        <span className="brand-kannada">ಕಾಳಜಿ</span>
      </span>
    </Link>
  );
}
export function Credit({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`credit ${compact ? "credit-compact" : ""}`}>
      <span>
        Design &amp; developed by{" "}
        <a href={CREDIT.url} target="_blank" rel="noopener noreferrer">
          {CREDIT.name}
        </a>
        {!compact && (
          <>
            {" "}
            —{" "}
            <a href={CREDIT.url} target="_blank" rel="noopener noreferrer">
              {CREDIT.url}
            </a>
          </>
        )}
      </span>
      <a
        href={CREDIT.contact.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${CREDIT.contact.label}: ${CREDIT.contact.whatsapp}. Chat with mydesignnexus on WhatsApp`}
      >
        {CREDIT.contact.label}: {CREDIT.contact.whatsapp}
      </a>
    </div>
  );
}
export function WhatsAppButton() {
  return (
    <a
      className="button primary"
      href={CREDIT.contact.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp with mydesignnexus"
    >
      <MessageCircle size={20} />
      Chat on WhatsApp
    </a>
  );
}
export function SafetyNotice() {
  return (
    <div className="safety-notice">
      <ShieldCheck size={20} />
      <span>
        Kaalaji is not a medical or emergency service. In an emergency,{" "}
        <a href="tel:112">call 112</a>.
      </span>
    </div>
  );
}
