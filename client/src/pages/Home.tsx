/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowDown,
  Check,
  CheckCheck,
  CircleCheck,
  Clock3,
  Globe2,
  HeartHandshake,
  Headphones,
  Languages,
  LockKeyhole,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Pause,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  Smile,
  Sun,
  X,
  Pill,
  CalendarDays,
  Bell,
  FileText,
  Users,
  Volume2,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  Logo,
  Credit,
  WhatsAppButton,
  SafetyNotice,
  WindowMark,
} from "@/components/Brand";
import { CREDIT } from "@shared/credits";
import { motion } from "@/motion/tokens";
import { media } from "@/lib/media";
gsap.registerPlugin(useGSAP, SplitText, ScrollTrigger);
const TwoHomes = lazy(() => import("@/components/TwoHomes"));
const homes =
  "/manus-storage/public/two-homes-poster_ec2e5c27.webp";
export function SiteHeader() {
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(
    document.documentElement.classList.contains("dark")
  );
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap header-inner">
          <Logo />
          <nav
            className={`nav-links ${menu ? "open" : ""}`}
            aria-label="Main navigation"
          >
            <a href="/#how-it-works" onClick={() => setMenu(false)}>
              How it works
            </a>
            <a href="/#care" onClick={() => setMenu(false)}>
              Our care
            </a>
            <Link to="/safety">Safety &amp; privacy</Link>
            <Link className="nav-sign-in" to="/login" onClick={() => setMenu(false)}>
              Sign in
            </Link>
          </nav>
          <div className="header-actions">
            <Link to="/login">Sign in</Link>
            <Link to="/login" className="button primary">
              Try Kaalaji <ArrowRight size={16} />
            </Link>
            <button
              className="nav-toggle"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button
              className="theme-toggle"
              aria-label={
                dark ? "Switch to light theme" : "Switch to dark theme"
              }
              onClick={() => {
                document.documentElement.classList.toggle("dark");
                setDark(!dark);
                localStorage.setItem("kaalaji-theme", !dark ? "dark" : "light");
              }}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
        <div className="public-contact-row">
          <div className="wrap public-contact-inner">
            <span>Questions about care? Let's talk.</span>
            <a
              className="floating-whatsapp"
              href={CREDIT.contact.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with mydesignnexus on WhatsApp"
            >
              <MessageCircle size={26} />
            </a>
          </div>
        </div>
      </header>
    </>
  );
}
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-top">
          <Logo small />
          <nav className="footer-links" aria-label="Footer">
            <Link to="/how-calls-work">How calls work</Link>
            <Link to="/guides">Guides</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/safety">Safety</Link>
          </nav>
        </div>
        <Credit />
      </div>
    </footer>
  );
}
function SampleCall({ standalone = false }: { standalone?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="sample-player">
      <div className="sample-player-top">
        <span className="call-icon">
          <Phone size={22} />
        </span>
        <div>
          <h3>A little conversation. A lot of care.</h3>
          <p>English sample · fictional family · 0:16</p>
        </div>
      </div>
      <audio
        ref={audio}
        preload="none"
        src={media.sampleCall}
        onEnded={() => setPlaying(false)}
        onError={() => setError(true)}
      />
      <div className="sample-wave">
        <button
          aria-label={playing ? "Pause sample call" : "Play sample call"}
          onClick={() => {
            if (playing) {
              audio.current?.pause();
              setPlaying(false);
            } else {
              audio.current
                ?.play()
                .then(() => {
                  setPlaying(true);
                  setError(false);
                })
                .catch(() => setError(true));
            }
          }}
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <div className="wave-bars" aria-hidden="true">
          {Array.from({ length: 48 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <Volume2 size={18} />
      </div>
      {error && (
        <p role="status">
          Audio could not load. You can read the transcript below or try the
          phone simulator.
        </p>
      )}
      <div className="transcript-inline">
        <blockquote>
          <strong>Kaalaji</strong>
          <span>“Good morning, Amma. How are you feeling today?”</span>
        </blockquote>
        <blockquote>
          <strong>Amma</strong>
          <span>
            “I'm feeling good. I've had breakfast and taken my morning tablet.”
          </span>
        </blockquote>
        <blockquote>
          <strong>Kaalaji</strong>
          <span>
            “That's good to hear. Anything you'd like me to tell Priya?”
          </span>
        </blockquote>
        <blockquote>
          <strong>Amma</strong>
          <span>
            “Tell her the jasmine is blooming. Ask her to come home this
            weekend.”
          </span>
        </blockquote>
      </div>
      {standalone && (
        <Link to="/phone/lakshmi" className="text-link">
          Try the phone simulator <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
export { SampleCall };
export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [sample, setSample] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [started, setStarted] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const preview = useQuery({
    queryKey: ["public-preview"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public-preview");
      if (!r.ok) throw new Error("Preview not available");
      return r.json();
    },
    retry: false,
  });
  const p = preview.data;
  const [show3D, setShow3D] = useState(false);
  useEffect(() => {
    const n = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !n.connection?.saveData &&
      (n.deviceMemory === undefined || n.deviceMemory > 4)
    )
      setShow3D(true);
  }, []);
  const well = p?.checkin?.mood === "good";
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = SplitText.create(".hero-copy h1", {
          type: "lines",
          mask: "lines",
        });
        gsap.from(split.lines, {
          y: 12,
          opacity: 0,
          duration: motion.hero,
          ease: motion.enter,
          stagger: motion.stagger,
        });
        gsap.from(".hero-visual", {
          y: 12,
          opacity: 0,
          duration: motion.hero,
          ease: motion.enter,
        });
        return () => split.revert();
      });
      return () => mm.revert();
    },
    { scope: root }
  );
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: motion.hero, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const frame = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(frame);
    return () => {
      gsap.ticker.remove(frame);
      lenis.destroy();
    };
  }, []);
  useEffect(() => {
    if (started && video.current)
      video.current.play().catch(() => setVideoError(true));
  }, [started]);
  const playFilm = (time = 0) => {
    setStarted(true);
    setVideoError(false);
    if (video.current) {
      video.current.currentTime = time;
      video.current.play().catch(() => setVideoError(true));
    }
  };
  const goFilm = () => {
    document.getElementById("film")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    document.getElementById("film-play")?.focus({ preventScroll: true });
  };
  const chapters = [
    ["Daily calls", 12],
    ["Understood", 25],
    ["Medicines", 38],
    ["Alerts", 51],
    ["Help at home", 64],
    ["Family app", 77],
    ["Weekly report", 90],
  ] as const;
  return (
    <div ref={root}>
      <SiteHeader />
      <main id="main">
        <section className="hero">
          <div className="wrap">
            <div className="hero-grid">
              <div className="hero-copy">
                <div className="eyebrow">
                  <HeartHandshake size={16} />
                  Care, across the distance
                </div>
                <h1>
                  Know they're okay,
                  <br />
                  <span>every day.</span>
                </h1>
                <p>
                  A friendly daily call for your parents. Medicine reminders,
                  timely updates, and a real person watching over — wherever you
                  are.
                </p>
                <div className="hero-actions">
                  <button
                    className="button primary"
                    onClick={() => setSample(true)}
                  >
                    <Headphones size={18} />
                    Listen to a sample call
                  </button>
                  <button className="button" onClick={goFilm}>
                    <Play size={16} />
                    Watch the product film
                  </button>
                </div>
                <div className="hero-assurances">
                  <span>
                    <CircleCheck size={16} />
                    No app needed for parents
                  </span>
                  <span>
                    <ShieldCheck size={16} />
                    Their choices come first
                  </span>
                </div>
              </div>
              <div className="hero-visual">
                <div className="home-labels">
                  <span>
                    <MapPin size={14} />A home in Hassan
                  </span>
                  <span>
                    <MapPin size={14} />A life in Dubai
                  </span>
                </div>
                {show3D ? (
                  <Suspense fallback={<div className="homes-loading" />}>
                    <TwoHomes />
                  </Suspense>
                ) : (
                  <>
                    {" "}
                    <img
                      className="homes-art"
                      src={homes}
                      width="640"
                      height="480"
                      fetchPriority="high"
                      alt="A warm verandah home and a distant city apartment connected by a gentle thread of light"
                    />
                  </>
                )}
                <div className="preview-care">
                  <span className="preview-icon">
                    <WindowMark />
                  </span>
                  <div>
                    <h3>
                      {p
                        ? well
                          ? "Amma is well today"
                          : "A little update from Amma"
                        : "A little less distance. A little more care."}
                    </h3>
                    <p>
                      {p
                        ? "Daily check-in complete · Hassan, IST"
                        : "A friendly call. A reassuring update."}
                    </p>
                    <p>
                      {p
                        ? `${p.taken} of ${p.total} doses taken · Fictional demo family`
                        : "Kannada, Hindi and English"}
                    </p>
                  </div>
                  <CircleCheck className="preview-check" size={22} />
                </div>
              </div>
            </div>
            <div className="hero-bottom">
              <span>
                <Globe2 size={16} />
                For parents at home. For families everywhere.
              </span>
              <div className="languages">
                <Languages size={16} />
                ಕನ್ನಡ
                <i />
                हिन्दी
                <i />
                English
              </div>
              <a className="text-link" href="#film">
                A closer look <ArrowDown size={16} />
              </a>
            </div>
          </div>
        </section>
        <section className="film-section" id="film">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <div className="eyebrow">A day with Kaalaji</div>
                <h2>See Kaalaji in 2 minutes</h2>
                <p>Small daily moments. Thoughtfully connected.</p>
              </div>
              <span className="duration-tag">
                <Clock3 size={15} />
                About 2 minutes
              </span>
            </div>
            <div className="film-poster">
              {started ? (
                <video
                  ref={video}
                  controls
                  playsInline
                  preload="none"
                  poster={media.poster}
                  onError={() => setVideoError(true)}
                >
                  <source src={media.filmWebm} type="video/webm" />
                  <source src={media.film} type="video/mp4" />
                  <track
                    kind="captions"
                    src={media.captions}
                    srcLang="en"
                    label="English"
                    default
                  />
                  <track
                    kind="chapters"
                    src={media.chapters}
                    srcLang="en"
                    label="Chapters"
                  />
                </video>
              ) : (
                <>
                  <div className="film-preview-layout">
                    <div className="film-preview-copy">
                      <Logo small />
                      <h3>
                        Far away.
                        <br />
                        Never out of touch.
                      </h3>
                      <p>
                        A daily call. A family update.
                        <br />A real person who cares.
                      </p>
                    </div>
                    <div className="film-browser">
                      <div className="browser-bar">
                        <i />
                        <i />
                        <i />
                        <span>kaalaji.app/app</span>
                      </div>
                      <div className="film-browser-title">
                        <h3>Good morning.</h3>
                        <Sun size={20} />
                      </div>
                      <div className="film-today">
                        <WindowMark />
                        <h3>
                          {p && well
                            ? "Amma is well today"
                            : "Your parent’s day, gently connected."}
                        </h3>
                        <p>Daily call · In their own language</p>
                        <div className="film-card-grid">
                          <span>
                            <Smile size={16} />
                            Mood shared
                          </span>
                          <span>
                            <Pill size={16} />
                            Medicines noted
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    className="film-play"
                    id="film-play"
                    aria-label="Play Kaalaji product film"
                    onClick={() => playFilm()}
                  >
                    <Play size={28} fill="currentColor" />
                  </button>
                  <div className="film-watermark">
                    {CREDIT.watermark}
                    <small>{CREDIT.watermarkSub}</small>
                  </div>
                </>
              )}
            </div>
            {videoError && (
              <p role="alert">
                The film could not load.{" "}
                <button className="text-link" onClick={() => playFilm()}>
                  Try again
                </button>{" "}
                or{" "}
                <Link className="text-link" to="/guides">
                  read the feature guide.
                </Link>
              </p>
            )}
            <div className="chapter-chips" aria-label="Film chapters">
              {chapters.map(([label, time]) => (
                <button
                  key={label}
                  onClick={() => {
                    playFilm(time);
                    document
                      .getElementById("film")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="film-meta">
              <span>
                <Volume2 size={15} />
                Voiceover generated with AI
              </span>
              <button className="text-link" onClick={() => setTranscript(true)}>
                Read the transcript <ArrowRight size={16} />
              </button>
              <a
                className="text-link"
                href={CREDIT.contact.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                Questions? Chat on WhatsApp <MessageCircle size={16} />
              </a>
            </div>
          </div>
        </section>
        <section className="distance-section">
          <div className="wrap">
            <div className="distance-intro">
              <h2>
                Distance shouldn't leave
                <br />
                you guessing.
              </h2>
              <p>
                You care deeply. But between work, time zones and everyday life,
                a few things can slip through.
              </p>
            </div>
            <div className="friction-row">
              <div className="friction-item">
                <Phone size={24} />
                <h3>The hurried evening call</h3>
                <p>
                  “Did you eat? Did you take your tablets?” A whole day squeezed
                  into a few minutes.
                </p>
              </div>
              <div className="friction-item">
                <Pill size={24} />
                <h3>The medicine nobody noticed</h3>
                <p>
                  A missed dose, then another. Small changes are easy to miss
                  from far away.
                </p>
              </div>
              <div className="friction-item">
                <Bell size={24} />
                <h3>The worry you hear about late</h3>
                <p>
                  A missed call shouldn't become a long evening of wondering if
                  everything is okay.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section className="care-story" id="how-it-works">
          <div className="wrap story-grid">
            <div className="story-intro">
              <div className="eyebrow">A steady rhythm of care</div>
              <h2 className="big-heading">
                An ordinary day.
                <br />A reassuring difference.
              </h2>
              <p>
                From their morning at home to your evening abroad, Kaalaji keeps
                the important little things connected.
              </p>
              <Link className="text-link" to="/phone/lakshmi">
                Try a daily check-in <ArrowRight size={16} />
              </Link>
            </div>
            <div className="story-list">
              {[
                {
                  icon: Phone,
                  title: "A good morning, in their language",
                  text: "A short, friendly call in Kannada, Hindi or English. On the phone they already know.",
                },
                {
                  icon: Smile,
                  title: "Their day, in your time zone",
                  text: "Mood in their own words, meals, sleep and a message for you. IST and your local time, side by side.",
                },
                {
                  icon: Pill,
                  title: "A gentle medicine reminder",
                  text: "The medicines their doctor prescribed. Taken, missed or unsure — simply noted, never changed.",
                },
                {
                  icon: Bell,
                  title: "A concern that reaches a person",
                  text: "Family and coordinator are notified. Urgent alerts escalate until someone acknowledges.",
                },
                {
                  icon: CalendarDays,
                  title: "A little help, close to home",
                  text: "Verified local nurses, labs and drivers. A need becomes a visit, with a coordinator helping along the way.",
                },
                {
                  icon: FileText,
                  title: "A calm Sunday summary",
                  text: "A weekly report of calls, medicines and care. Only the details your parent chose to share.",
                },
              ].map(({ icon: Icon, title, text }) => (
                <div className="story-step" key={title}>
                  <span>
                    <Icon size={22} />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="sample-section" id="sample-call">
          <div className="wrap sample-grid">
            <div>
              <div className="eyebrow">
                <Headphones size={16} />
                Listen, don't just imagine
              </div>
              <h2 className="big-heading">
                A familiar voice.
                <br />
                Not another app.
              </h2>
              <p>
                “How are you feeling today?” Sometimes, care begins with that
                simple question. Calls are short, unhurried and in your parent's
                preferred language.
              </p>
              <Link to="/how-calls-work" className="text-link">
                What a call asks — and what it doesn't <ArrowRight size={16} />
              </Link>
            </div>
            <SampleCall />
          </div>
        </section>
        <section className="privacy-section" id="privacy">
          <div className="wrap privacy-grid">
            <div className="privacy-card">
              <header>
                <LockKeyhole size={24} />
                <div>
                  <h3>Their day. Their choice.</h3>
                  <p>Sharing preferences · illustrative example</p>
                </div>
              </header>
              <div className="privacy-line">
                How I'm feeling
                <span>
                  <Check size={16} />
                  Shared with family
                </span>
              </div>
              <div className="privacy-line">
                Medicine updates
                <span>
                  <Check size={16} />
                  Shared with family
                </span>
              </div>
              <div className="privacy-line">
                Personal health notes
                <span>
                  <LockKeyhole size={16} />
                  Kept private
                </span>
              </div>
              <div className="privacy-line">
                Tomorrow's call
                <span>
                  <Pause size={16} />
                  Can be paused
                </span>
              </div>
              <p>Consent is asked for, recorded and respected. Always.</p>
            </div>
            <div>
              <div className="eyebrow">Your parent decides</div>
              <h2 className="big-heading">
                Care with them.
                <br />
                Never around them.
              </h2>
              <p>
                What the family sees is their choice. They can keep a detail
                private, change their mind, or say “don't call tomorrow, I'm
                travelling.”
              </p>
              <p>
                We listen. We respect it. That's what care should feel like.
              </p>
              <Link className="text-link" to="/privacy">
                Our promise on privacy <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
        <section className="people-section" id="care">
          <div className="wrap">
            <div className="eyebrow">Technology connects. People care.</div>
            <h2 className="big-heading" style={{ marginTop: "var(--s4)" }}>
              A real person in your corner.
            </h2>
            <div className="people-grid">
              <div className="people-card">
                <HeartHandshake size={32} />
                <h3>Your family care coordinator</h3>
                <p>
                  A person who knows your family, follows up on missed calls,
                  helps with requests and watches the things that need
                  attention.
                </p>
                <Link className="text-link" to="/login">
                  Explore the coordinator demo <ArrowRight size={16} />
                </Link>
              </div>
              <div className="people-card">
                <ShieldCheck size={32} />
                <h3>Trusted help, close to home</h3>
                <p>
                  Nurses, home lab collection, drivers and physiotherapy from
                  verified local providers. Clear prices. Pay the provider
                  directly.
                </p>
                <Link className="text-link" to="/login">
                  Explore local care <ArrowRight size={16} />
                </Link>
              </div>
            </div>
            <div className="safety-band">
              <SafetyNotice />
            </div>
          </div>
        </section>
        <section className="faq-section">
          <div className="wrap faq-grid">
            <div>
              <div className="eyebrow">A few things you may wonder</div>
              <h2 className="big-heading">
                Good questions.
                <br />
                Clear answers.
              </h2>
              <a
                href={CREDIT.contact.link}
                className="text-link"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ask us something else <ArrowRight size={16} />
              </a>
            </div>
            <div className="faq-list">
              {[
                {
                  q: "Does my parent need a smartphone?",
                  a: "No. Your parent only needs a phone they can answer. In this demo, the phone simulator lets you experience the call. Real telephony remains off until the owner configures a provider.",
                },
                {
                  q: "What if my parent doesn’t answer?",
                  a: "The care flow retries, then raises a missed-check-in concern for the family and coordinator. A pause your parent has requested must always be respected.",
                },
                {
                  q: "Can I use Kaalaji while living abroad?",
                  a: "Yes. Family updates show IST beside your preferred time zone. A calm weekly report brings the important details together.",
                },
                {
                  q: "Is Kaalaji a medical or emergency service?",
                  a: "No. We never diagnose, give medical advice or change medicines. For an emergency, call 112 immediately. A care coordinator is not an emergency responder.",
                },
                {
                  q: "What does the demo cost?",
                  a: "The seeded demo plan has no billing, payments or checkout. Local vendor prices are shown transparently; pay the provider directly.",
                },
                {
                  q: "Who controls what the family can see?",
                  a: "Your parent does. Consent and sharing preferences come first, including mood, medicines, messages and recordings. A coordinator can record choices on their behalf with evidence.",
                },
              ].map(({ q, a }) => (
                <details key={q}>
                  <summary>
                    {q}
                    <Plus size={20} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="contact-section" id="contact">
          <div className="wrap contact-inner">
            <div>
              <h2 className="big-heading">
                You can be far away.
                <br />
                Your care doesn't have to be.
              </h2>
              <p>Let's talk about what your family needs.</p>
            </div>
            <div className="contact-actions">
              <WhatsAppButton />
              <a href="tel:+918861241984">
                {CREDIT.contact.label}: {CREDIT.contact.whatsapp}
              </a>
              <Link
                to="/login"
                className="text-link"
                style={{ color: "var(--on-primary)" }}
              >
                Or try a fictional demo family <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <Dialog.Root open={sample} onOpenChange={setSample}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <Dialog.Title>Listen to a sample call</Dialog.Title>
            <Dialog.Description>
              A fictional English conversation. No real phone call is made.
            </Dialog.Description>
            <SampleCall standalone />
            <Dialog.Close
              className="dialog-close"
              aria-label="Close sample call"
            >
              <X size={20} />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={transcript} onOpenChange={setTranscript}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <Dialog.Title>The Kaalaji product film</Dialog.Title>
            <Dialog.Description>
              English narration transcript
            </Dialog.Description>
            {media.transcript.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
            <Dialog.Close
              className="dialog-close"
              aria-label="Close transcript"
            >
              <X size={20} />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
