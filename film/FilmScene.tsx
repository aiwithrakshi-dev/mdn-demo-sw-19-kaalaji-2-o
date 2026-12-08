/*!
 * Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { gsap } from 'gsap';
import { APP_NAME, CREDIT } from '../shared/credits';
import { FILM_TOKENS } from './tokens';
import script from './script.json';
import timeline from './timeline.json';
import wordTimestamps from './.generated/word-timestamps.json';
import './film.css';

type Beat = { sentence: string; event: string; at?: number };
type FilmChapter = {
  id: string;
  number: string;
  kind: 'intro' | 'chapter' | 'outro';
  audio: string;
  plannedDuration: number;
  eyebrow?: string;
  headline?: string;
  subline?: string;
  chips?: string[];
  bullets?: string[];
  highlight?: { title: string; subline: string };
  route?: string;
  clip?: string;
  narration: string;
  beats: Beat[];
};
type Segment = { id: string; start: number; end: number; duration: number };
type SpokenAnchor = { sentence: string; status: 'matched' | 'unmatched'; start?: number; end?: number; timelineStart?: number; timelineEnd?: number };
type WordChapter = { id: string; anchors: SpokenAnchor[] };

const chapters = script.chapters as FilmChapter[];
const segments = timeline.chapters as Segment[];
const spokenChapters = (wordTimestamps as { chapters: WordChapter[] }).chapters;

function Logo({ dark = false, large = false }: { dark?: boolean; large?: boolean }) {
  return (
    <div className={`film-logo ${large ? 'film-logo--large' : ''} ${dark ? 'film-logo--dark' : ''}`}>
      <span className="house-mark" aria-hidden="true"><img src="assets/logo.svg" alt="" /></span>
      <span className="film-logo__name">{APP_NAME}</span>
    </div>
  );
}

function Badge({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`film-badge ${dark ? 'film-badge--dark' : ''}`}>
      <strong>{CREDIT.watermark}</strong>
      <span>{CREDIT.watermarkSub}</span>
    </div>
  );
}

function BrowserFrame({ chapter }: { chapter: FilmChapter }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const route = chapter.route ?? '/';
  const clip = chapter.clip;
  return (
    <div className="browser-frame" data-clip-id={chapter.id} data-route={route}>
      <div className="browser-toolbar">
        <span className="window-dot window-dot--red" />
        <span className="window-dot window-dot--yellow" />
        <span className="window-dot window-dot--green" />
        <span className="browser-url">kaalaji.app{route}</span>
      </div>
      <div className="browser-content">
        {clip ? (
          <video ref={videoRef} className="app-clip" src={clip} muted playsInline preload="auto" />
        ) : (
          <div className="clip-missing">Actual route recording pending: {chapter.route ?? '/'}</div>
        )}
      </div>
    </div>
  );
}

function IntroScene({ chapter }: { chapter: FilmChapter }) {
  return (
    <section className="film-scene film-scene--intro" data-scene={chapter.id}>
      <div className="soft-circle soft-circle--sage" /><div className="soft-circle soft-circle--sand" />
      <Logo />
      <div className="intro-copy">
        <span className="eyebrow">{chapter.eyebrow}</span>
        <h1 className="intro-headline">{chapter.headline}</h1>
        <p className="intro-subline">{chapter.subline}</p>
        <div className="intro-chips">{chapter.chips?.map((chip) => <span key={chip}>{chip}</span>)}</div>
      </div>
      <BrowserFrame chapter={chapter} />
      <div className="intro-callout"><strong>Amma is well today</strong><span>Checked in at 9:42 am IST</span></div>
      <span className="chapter-counter">{chapter.number}</span>
      <Badge />
    </section>
  );
}

function ChapterScene({ chapter }: { chapter: FilmChapter }) {
  return (
    <section className="film-scene film-scene--chapter" data-scene={chapter.id}>
      <Logo />
      <span className="chapter-counter">{chapter.number}</span>
      <div className="chapter-copy">
        <span className="eyebrow">{chapter.eyebrow}</span>
        <h2 className="chapter-headline">{chapter.headline}</h2>
        <div className="chapter-bullets">{chapter.bullets?.map((bullet) => <div className="chapter-bullet" key={bullet}><span>✓</span><p>{bullet}</p></div>)}</div>
        {chapter.highlight && <div className="highlight-card"><span className="highlight-bar" /><div><strong>{chapter.highlight.title}</strong><span>{chapter.highlight.subline}</span></div></div>}
      </div>
      <BrowserFrame chapter={chapter} />
      <Badge />
    </section>
  );
}

function OutroScene({ chapter }: { chapter: FilmChapter }) {
  return (
    <section className="film-scene film-scene--outro" data-scene={chapter.id}>
      <div className="outro-circle outro-circle--top" /><div className="outro-circle outro-circle--bottom" />
      <div className="outro-content">
        <Logo dark large />
        <h2>Far away.<br />Never out of touch.</h2>
        <p className="outro-locations">Hassan · Mysuru · Bengaluru · Dubai · the US | Kannada, Hindi and English</p>
        <div className="contact-pill">{CREDIT.contact.label}: {CREDIT.contact.whatsapp} · Start Free Today</div>
        <p className="outro-credit">{CREDIT.line}</p>
      </div>
      <Badge dark />
    </section>
  );
}

function FilmApp() {
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<HTMLElement[]>([]);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const duration = Number((timeline as { duration?: number }).duration ?? 120);
  const segmentById = useMemo(() => new Map(segments.map((segment) => [segment.id, segment])), []);
  const spokenById = useMemo(() => new Map(spokenChapters.map((chapter) => [chapter.id, chapter])), []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scenes = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));
    sceneRefs.current = scenes;
    const master = gsap.timeline({ paused: true, defaults: { ease: FILM_TOKENS.motion.easeIn } });
    scenes.forEach((scene) => {
      const id = scene.dataset.scene ?? '';
      const segment = segmentById.get(id);
      const chapter = chapters.find((item) => item.id === id);
      if (!segment || !chapter) return;
      const start = segment.start;
      const clip = scene.querySelector<HTMLVideoElement>('.app-clip');
      const headline = scene.querySelector<HTMLElement>('.intro-headline, .chapter-headline');
      const bullets = Array.from(scene.querySelectorAll<HTMLElement>('.chapter-bullet'));
      const highlight = scene.querySelector<HTMLElement>('.highlight-card');
      const callout = scene.querySelector<HTMLElement>('.intro-callout');
      const spoken = spokenById.get(id);
      const beatTime = (beatIndex: number) => {
        const anchor = spoken?.anchors[beatIndex];
        if (!anchor || anchor.status !== 'matched' || typeof anchor.timelineStart !== 'number') {
          throw new Error(`[film] Missing spoken anchor ${id} beat ${beatIndex}; rerun transcribe_words.py before rendering.`);
        }
        return start + anchor.timelineStart;
      };
      master.set(scene, { autoAlpha: 0 }, start);
      master.set(scene, { autoAlpha: 1 }, start);
      const nextSegment = segments[segments.findIndex(item => item.id === id) + 1];
      if (nextSegment) master.set(scene, { autoAlpha: 0 }, nextSegment.start);
      if (headline) master.fromTo(headline, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4 }, beatTime(0));
      if (chapter.kind === 'intro') {
        if (callout) master.fromTo(callout, { scale: 0.96, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.3 }, beatTime(2));
      } else {
        bullets.forEach((bullet, index) => master.fromTo(bullet, { x: -12, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.3 }, beatTime(index)));
        if (highlight) master.fromTo(highlight, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35 }, beatTime(chapter.beats.length - 1));
      }
      if (clip) master.set(clip, { currentTime: 0 }, start);
    });
    timelineRef.current = master;

    const seek = async (time: number) => {
      const safe = Math.max(0, Math.min(Number(time) || 0, duration));
      master.time(safe, false);
      const pending: Promise<void>[] = [];
      const active = segments.find((segment) => safe >= segment.start && safe < segment.end);
      scenes.forEach((scene) => {
        const clip = scene.querySelector<HTMLVideoElement>('.app-clip');
        if (!clip) return;
        const sceneId = scene.dataset.scene ?? '';
        const sceneSegment = segmentById.get(sceneId);
        if (sceneSegment && active?.id === sceneId) {
          const clipTime = Math.max(0, Math.min(safe - sceneSegment.start, Math.max(0, clip.duration || 9999)));
          clip.pause();
          if (Math.abs(clip.currentTime - clipTime) > 0.02) {
            pending.push(new Promise<void>((resolve) => {
              const done = () => { clip.removeEventListener('seeked', done); resolve(); };
              clip.addEventListener('seeked', done, { once: true });
              clip.currentTime = clipTime;
              window.setTimeout(resolve, 80);
            }));
          }
        }
      });
      await Promise.all(pending);
      return true;
    };
    const frameKey = (time: number) => {
      const safe = Math.max(0, Math.min(Number(time) || 0, duration));
      const active = segments.find((segment) => safe >= segment.start && safe < segment.end);
      if (!active) return `empty:${Math.floor(safe * 30)}`;
      const chapter = chapters.find((item) => item.id === active.id);
      const video = root.querySelector<HTMLVideoElement>(`[data-scene="${active.id}"] .app-clip`);
      const clipFrame = video ? Math.floor(Math.max(0, safe - active.start) * 30) : 0;
      const motionBucket = Math.floor((safe - active.start) * 30);
      return `${active.id}:${chapter?.kind ?? 'chapter'}:${video ? clipFrame : motionBucket}`;
    };
    (window as unknown as { __FILM__?: unknown }).__FILM__ = { seek, frameKey, duration, fps: FILM_TOKENS.fps };
    (window as unknown as { __FILM_READY__?: boolean }).__FILM_READY__ = true;
    return () => {
      master.kill();
      delete (window as unknown as { __FILM__?: unknown }).__FILM__;
    };
  }, [duration, segmentById, spokenById]);

  return <main className="film-stage" ref={rootRef}>
    {chapters.map((chapter) => chapter.kind === 'intro' ? <IntroScene key={chapter.id} chapter={chapter} /> : chapter.kind === 'outro' ? <OutroScene key={chapter.id} chapter={chapter} /> : <ChapterScene key={chapter.id} chapter={chapter} />)}
  </main>;
}

const root = document.getElementById('film-root');
if (root) createRoot(root).render(<FilmApp />);
