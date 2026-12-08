/*!
 * Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { assertFilmAcceptanceGate } from './acceptance-gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILM = path.join(ROOT, 'film');
const AUDIO = path.join(FILM, 'audio');
const GENERATED = path.join(FILM, '.generated');
const CLIPS = path.join(FILM, 'clips');
const FPS = 30;
const AUDIO_SPEED = 1.08;
const GAP_SECONDS = 0.5;
const CREDIT_LINE = 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/';
const CONTACT = '+91 8861 241984';
const args = new Set(process.argv.slice(2));
const baseUrlArg = process.argv.find((item) => item.startsWith('--base-url='))?.slice('--base-url='.length) ?? 'http://127.0.0.1:3000';

const script = JSON.parse(fs.readFileSync(path.join(FILM, 'script.json'), 'utf8'));
const chapters = script.chapters;
const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true });
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const run = (command, commandArgs, options = {}) => {
  const result = spawnSync(command, commandArgs, { cwd: ROOT, stdio: 'inherit', ...options });
  if (result.status !== 0) throw new Error(`${command} ${commandArgs.join(' ')} failed with ${result.status ?? 'signal'}`);
};
const capture = (command, commandArgs) => {
  const result = spawnSync(command, commandArgs, { cwd: ROOT, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${command} ${commandArgs.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim();
};
const probeDuration = (file) => Number(capture('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]));

async function bundleFilm() {
  ensureDir(GENERATED);
  await build({
    absWorkingDir: ROOT,
    entryPoints: [path.join(FILM, 'FilmScene.tsx')],
    outfile: path.join(GENERATED, 'film.bundle.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    jsx: 'automatic',
    legalComments: 'eof',
    assetNames: 'assets/[name]-[hash]',
    loader: { '.json': 'json', '.ts': 'ts', '.tsx': 'tsx', '.ttf': 'file' },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  });
}

function buildTimeline() {
  const measured = chapters.map((chapter) => {
    const file = path.join(FILM, chapter.audio);
    return { chapter, file, rawDuration: fs.existsSync(file) ? probeDuration(file) : null };
  });
  const complete = measured.every((item) => item.rawDuration !== null);
  if (!complete) {
    const missing = measured.filter((item) => item.rawDuration === null).map((item) => item.chapter.audio);
    const pending = { status: 'pending-audio', fps: FPS, duration: 0, gapSeconds: GAP_SECONDS, audioSpeed: AUDIO_SPEED, audioMeasured: false, chapters: [], warnings: [`Missing audio: ${missing.join(', ')}`] };
    writeJson(path.join(FILM, 'timeline.json'), pending);
    return pending;
  }
  let cursor = 0;
  const segments = measured.map(({ chapter, rawDuration }) => {
    const duration = rawDuration / AUDIO_SPEED;
    const segment = { id: chapter.id, audio: chapter.audio, start: Number(cursor.toFixed(3)), end: Number((cursor + duration).toFixed(3)), duration: Number(duration.toFixed(3)), rawDuration: Number(rawDuration.toFixed(3)), speed: AUDIO_SPEED, measured: true };
    cursor += duration;
    if (chapter.id !== chapters.at(-1).id) cursor += GAP_SECONDS;
    return segment;
  });
  const warnings = segments.filter((segment) => segment.duration < 11 || segment.duration > 15).map((segment) => `${segment.id} is ${segment.duration}s after atempo=${AUDIO_SPEED}; requested chapter range is 11–15s.`);
  if (cursor < 100 || cursor > 130) warnings.push(`Total duration ${Number(cursor.toFixed(3))}s is outside the requested 100–130s range.`);
  const timeline = { status: cursor >= 100 && cursor <= 130 && warnings.length === 0 ? 'ready' : 'duration-out-of-range', fps: FPS, duration: Number(cursor.toFixed(3)), gapSeconds: GAP_SECONDS, audioSpeed: AUDIO_SPEED, audioMeasured: true, chapters: segments, warnings };
  writeJson(path.join(FILM, 'timeline.json'), timeline);
  return timeline;
}

async function prepare() {
  ensureDir(GENERATED);
  const timeline = buildTimeline();
  await bundleFilm();
  writeJson(path.join(GENERATED, 'prepare-manifest.json'), {
    generatedAt: new Date().toISOString(),
    timelineStatus: timeline.status,
    duration: timeline.duration,
    fps: FPS,
    audioSpeed: AUDIO_SPEED,
    gapSeconds: GAP_SECONDS,
    note: 'Picture rendering intentionally remains a separate --render action after parent audit approval.',
  });
  console.log(`[film] prepare complete: ${timeline.status}; duration=${timeline.duration || 'pending'}s; bundle=${path.relative(ROOT, path.join(GENERATED, 'film.bundle.js'))}`);
  return timeline;
}

function requireReadyTimeline(timeline) {
  if (timeline.status !== 'ready') throw new Error(`Timeline is ${timeline.status}; rerun --prepare after all nine WAVs exist.`);
  if (timeline.chapters.length !== 9) throw new Error('Expected nine measured timeline chapters.');
  const missing = chapters.filter((chapter) => !fs.existsSync(path.join(FILM, chapter.audio))).map((chapter) => chapter.audio);
  if (missing.length) throw new Error(`Missing audio: ${missing.join(', ')}`);
}

function buildVoiceTrack(timeline) {
  const processedDir = path.join(GENERATED, 'voice');
  ensureDir(processedDir);
  const argsForConcat = [];
  const concatInputs = [];
  timeline.chapters.forEach((segment, index) => {
    const source = path.join(FILM, segment.audio);
    const processed = path.join(processedDir, `${String(index + 1).padStart(2, '0')}.wav`);
    run('ffmpeg', ['-y', '-i', source, '-filter:a', `atempo=${AUDIO_SPEED},aresample=48000`, '-ar', '48000', '-ac', '2', processed]);
    concatInputs.push(processed);
    argsForConcat.push('-i', processed);
    if (index < timeline.chapters.length - 1) {
      argsForConcat.push('-f', 'lavfi', '-t', String(GAP_SECONDS), '-i', 'anullsrc=r=48000:cl=stereo');
      concatInputs.push(null);
    }
  });
  const filterInputs = concatInputs.map((_, index) => `[${index}:a]`).join('');
  const voiceTrack = path.join(GENERATED, 'voice-track.wav');
  run('ffmpeg', ['-y', ...argsForConcat, '-filter_complex', `${filterInputs}concat=n=${concatInputs.length}:v=0:a=1,aresample=48000[out]`, '-map', '[out]', '-c:a', 'pcm_s16le', voiceTrack]);
  return voiceTrack;
}

function encodeMaster(timeline, voiceTrack, musicTrack) {
  const silent = path.join(GENERATED, 'silent-1080p.mp4');
  const master = path.join(FILM, 'kaalaji-product-film-1080p.mp4');
  const fadeStart = Math.max(0, timeline.duration - 1.5);
  const filter = `[1:a]aresample=48000,asplit[voice][side];[2:a]volume=0.16,aresample=48000[music];[music][side]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350:makeup=1[ducked];[voice][ducked]amix=inputs=2:duration=longest:dropout_transition=0,loudnorm=I=-16.5:TP=-1.5:LRA=11:print_format=summary,afade=t=out:st=${fadeStart}:d=1.5[a]`;
  const metadata = ['-metadata', 'title=Kaalaji product film', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_LINE}`];
  run('ffmpeg', ['-y', '-i', silent, '-i', voiceTrack, '-i', musicTrack, '-filter_complex', filter, '-map', '0:v:0', '-map', '[a]', '-t', String(timeline.duration), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', ...metadata, master]);
  const mp4_720 = path.join(FILM, 'kaalaji-product-film-720p.mp4');
  run('ffmpeg', ['-y', '-i', master, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', ...metadata, mp4_720]);
  const webm = path.join(FILM, 'kaalaji-product-film-1080p.webm');
  run('ffmpeg', ['-y', '-i', master, '-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', ...metadata, webm]);
  run('ffmpeg', ['-y', '-ss', '4', '-i', master, '-frames:v', '1', '-c:v', 'libwebp', '-q:v', '78', path.join(FILM, 'poster.webp')]);
  return master;
}

function writeTimedText(timeline) {
  const vttTime = (seconds) => {
    const ms = Math.round(seconds * 1000);
    const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000); const s = Math.floor((ms % 60000) / 1000); const milli = ms % 1000;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
  };
  const timelineById = new Map(timeline.chapters.map((segment) => [segment.id, segment]));
  const captionRows = ['WEBVTT', ''];
  const transcript = ['# Kaalaji product-film transcript', '', `Credit: ${CREDIT_LINE}`, ''];
  chapters.forEach((chapter, index) => {
    const segment = timelineById.get(chapter.id);
    if (!segment) return;
    const next = timeline.chapters[index + 1];
    captionRows.push(`${index + 1}`, `${vttTime(segment.start)} --> ${vttTime(segment.end)}`, chapter.narration, '');
    transcript.push(`## ${chapter.number} · ${chapter.id}`, '', `**${vttTime(segment.start)}–${vttTime(segment.end)}**`, '', chapter.narration, '');
    if (next) transcript.push(`Gap: ${Number((next.start - segment.end).toFixed(3))} seconds`, '');
  });
  fs.writeFileSync(path.join(FILM, 'captions.en.vtt'), `${captionRows.join('\n')}\n`);
  fs.writeFileSync(path.join(FILM, 'chapters.vtt'), `WEBVTT\n\n${timeline.chapters.map((segment, index) => `${index + 1}\n${vttTime(segment.start)} --> ${vttTime(segment.end)}\n${chapters[index].number} · ${chapters[index].eyebrow ?? 'Kaalaji'}\n`).join('\n')}`);
  fs.writeFileSync(path.join(FILM, 'transcript.md'), `${transcript.join('\n')}\n`);
}

function makeGuideClips(master, timeline) {
  ensureDir(CLIPS);
  const guideSources = path.join(GENERATED, 'guide-sources');
  ensureDir(guideSources);
  const outro = timeline.chapters.find((segment) => segment.id === '09-outro');
  if (!outro) throw new Error('Missing measured 09-outro segment for guide clip append.');
  const outroDuration = Math.min(3, outro.duration);
  const extract = (start, duration, output) => run('ffmpeg', ['-y', '-ss', String(start), '-i', master, '-t', String(duration), '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', output]);
  for (const chapter of chapters.filter((item) => item.kind === 'chapter')) {
    const segment = timeline.chapters.find((item) => item.id === chapter.id);
    if (!segment) throw new Error(`Missing measured master range for ${chapter.id}`);
    const output = path.join(CLIPS, `${chapter.id}.mp4`);
    const chapterSource = path.join(guideSources, `${chapter.id}.mp4`);
    const outroSource = path.join(guideSources, `${chapter.id}.outro.mp4`);
    const concatList = path.join(guideSources, `${chapter.id}.concat.txt`);
    extract(segment.start, segment.duration, chapterSource);
    extract(outro.start, outroDuration, outroSource);
    fs.writeFileSync(concatList, `file '${chapterSource}'\nfile '${outroSource}'\n`);
    run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', '-movflags', '+faststart', '-metadata', 'title=Kaalaji chapter guide clip', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_LINE}`, output]);
  }
}

async function render(timeline) {
  requireReadyTimeline(timeline);
  if (!fs.existsSync(path.join(ROOT, 'docs', 'FEATURE_MATRIX.md'))) console.warn('[film] docs/FEATURE_MATRIX.md is absent; full coverage gate remains blocked as documented.');
  for (const chapter of chapters.filter((item) => item.kind === 'chapter')) {
    const clip = path.join(CLIPS, `${chapter.id}.recorded.mp4`);
    if (fs.existsSync(clip)) fs.rmSync(clip);
  }
  run('python3', [path.join(FILM, 'record_clips.py'), '--base-url', baseUrlArg, '--timeline', path.join(FILM, 'timeline.json')]);
  const server = spawn('python3', ['-m', 'http.server', '4173', '--directory', FILM], { cwd: ROOT, stdio: 'inherit' });
  try {
    await new Promise((resolve) => setTimeout(resolve, 600));
    run('python3', [path.join(FILM, 'render_frames.py'), '--url', 'http://127.0.0.1:4173/index.html', '--timeline', path.join(FILM, 'timeline.json'), '--out', path.join(GENERATED, 'silent-1080p.mp4')]);
  } finally { server.kill('SIGTERM'); }
  run('python3', [path.join(FILM, 'synthesize_pad.py'), '--duration', String(timeline.duration), '--out', path.join(GENERATED, 'music-bed.wav')]);
  const voiceTrack = buildVoiceTrack(timeline);
  const master = encodeMaster(timeline, voiceTrack, path.join(GENERATED, 'music-bed.wav'));
  makeGuideClips(master, timeline);
  writeTimedText(timeline);
  console.log(`[film] render complete: ${master}`);
}

if (!args.has('--prepare') && !args.has('--render')) {
	console.error('Usage: node film/render-film.mjs --prepare | --render [--base-url=http://127.0.0.1:3000]');
	process.exit(2);
}
try {
	if (args.has('--render')) assertFilmAcceptanceGate({ projectRoot: ROOT });
	const timeline = await prepare();
	if (args.has('--render')) await render(timeline);
} catch (error) {
  console.error(`[film] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
