/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useLocation, Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, FileText, Headphones } from "lucide-react";
import { SiteHeader, SiteFooter, SampleCall } from "./Home";
import { SafetyNotice, WhatsAppButton } from "@/components/Brand";
import { media } from "@/lib/media";
export default function PublicPage() {
  const { pathname } = useLocation();
  const page = pathname.slice(1);
  const known = [
    "safety",
    "privacy",
    "terms",
    "how-calls-work",
    "guides",
  ].includes(page);
  return (
    <>
      <SiteHeader />
      <main id="main" className="public-content">
        {page === "safety" ? (
          <>
            <div className="eyebrow">
              <ShieldCheck size={18} />A clear promise
            </div>
            <h1>
              Care coordination.
              <br />
              Not emergency care.
            </h1>
            <SafetyNotice />
            <h2>Get help immediately</h2>
            <p>
              If someone is in immediate danger, call{" "}
              <a href="tel:112" className="text-link">
                112
              </a>{" "}
              or contact a nearby person. Do not wait for a Kaalaji alert or
              coordinator response.
            </p>
            <p>
              For mental-health support in India, Tele MANAS is available at{" "}
              <a href="tel:14416" className="text-link">
                14416
              </a>
              . Numbers verified against the Government of India ERSS and
              Ministry of Health and Family Welfare on 4 December 2026.
            </p>
            <h2>What we never do</h2>
            <p>
              Kaalaji never diagnoses, interprets symptoms, gives medical advice
              or changes a medicine. A concerning reply stops the daily script
              and alerts family and coordinator. A doctor decides all medical
              care.
            </p>
            <h2>What demo mode means</h2>
            <p>
              Phone calls, SMS, WhatsApp and email delivery are simulated. No
              real emergency response or real phone call is triggered. The
              simulator and operational screens clearly show this.
            </p>
            <a
              className="text-link"
              href="https://112.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Official 112 information <ArrowRight size={16} />
            </a>
          </>
        ) : page === "how-calls-work" ? (
          <>
            <div className="eyebrow">
              <Headphones size={18} />A conversation, not a consultation
            </div>
            <h1>
              A small daily call.
              <br />
              In their own language.
            </h1>
            <p>
              The call asks how your parent is feeling, whether they slept and
              ate, and whether they took each medicine as prescribed. It asks
              about problems, requests and a message for the family.
            </p>
            <SampleCall standalone />
            <h2>Consent comes first</h2>
            <p>
              Your parent is asked clearly whether they agree to calls and
              recordings. They choose which details their family sees. Calls
              pause when requested, and sharing can be changed through the
              coordinator.
            </p>
            <h2>What is recorded</h2>
            <p>
              With consent, the transcript and recording support the family’s
              care. Recording access follows sharing choices and is logged. The
              default retention policy is 30 days; production retention
              operations must be verified before live use.
            </p>
            <SafetyNotice />
          </>
        ) : page === "privacy" ? (
          <>
            <div className="eyebrow">Your parent decides</div>
            <h1>Care with consent.</h1>
            <p>
              Your parent’s choices are the starting point. Consent is recorded
              with its evidence, and family views are limited to the information
              they chose to share.
            </p>
            <h2>Purpose-limited information</h2>
            <p>
              Information is used to coordinate daily check-ins, medicine
              reminders, care visits and family updates. We do not use it to
              diagnose or make treatment decisions. Health notes and contacts
              require special care and access controls.
            </p>
            <h2>Sharing and pausing</h2>
            <p>
              Your parent can share mood but not health notes, choose whether
              recordings are visible, or pause a call while travelling. A
              coordinator records changes on their behalf with a reason. Family
              members cannot override a parent’s choice.
            </p>
            <h2>Demo data and deletion</h2>
            <p>
              All seeded families and providers are fictional. Do not enter real
              sensitive health information into this demonstration. To request
              help, access or deletion, contact the site operator through the
              contact below.
            </p>
            <WhatsAppButton />
          </>
        ) : page === "terms" ? (
          <>
            <div className="eyebrow">Clear expectations</div>
            <h1>Terms of the demonstration.</h1>
            <p>
              Kaalaji demonstrates elder-care coordination using fictional
              families and providers. It is not a medical, emergency or
              diagnostic service. No plan is billed and no payment is collected.
            </p>
            <h2>Provider visits</h2>
            <p>
              Displayed vendor prices are illustrative demo prices. Pay the
              provider directly. This demo does not promise the availability,
              clinical quality or suitability of any real provider.
            </p>
            <h2>Responsible testing</h2>
            <p>
              Use fictional information only. Simulator actions are recorded in
              the demo database and can be reset. Real calls, messages and
              emergency response are not made.
            </p>
            <SafetyNotice />
          </>
        ) : page === "guides" ? (
          <>
            <div className="eyebrow">
              <FileText size={18} />
              Get to know Kaalaji
            </div>
            <h1>Little guides to everyday care.</h1>
            <p>
              Explore the call, family updates and care workflows. Every
              demonstration uses fictional families and clearly simulated
              delivery.
            </p>
            {media.transcript.slice(1, 8).map((text, i) => (
              <section key={i}>
                <h2>
                  {
                    [
                      "Daily check-in",
                      "Mood, medicines and needs",
                      "Medicine reminders",
                      "Alerts that reach someone",
                      "Help at home",
                      "The family app",
                      "Weekly reports",
                    ][i]
                  }
                </h2>
                <p>{text}</p>
                <Link
                  className="text-link"
                  to={i === 0 ? "/phone/lakshmi" : "/login"}
                >
                  Explore this feature <ArrowRight size={16} />
                </Link>
              </section>
            ))}
            <a href="/#film" className="button primary">
              Watch the product film
            </a>
          </>
        ) : (
          <>
            <div className="eyebrow">A little detour</div>
            <h1>That page isn't here.</h1>
            <p>
              The link may have changed. You can return home or open your
              family’s care app.
            </p>
            <Link to="/" className="button primary">
              Return to Kaalaji <ArrowRight size={16} />
            </Link>
            <Link className="text-link" to="/login">
              Open the family app
            </Link>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
