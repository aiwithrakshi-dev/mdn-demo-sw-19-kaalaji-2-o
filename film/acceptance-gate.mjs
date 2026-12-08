/*!
 * Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import fs from 'node:fs';
import path from 'node:path';

export const REQUIRED_SECTIONS = ['15', '16'];
export const ACCEPTANCE_MANIFEST_RELATIVE_PATH = path.join('docs', 'AUDIT_GATE_STATUS.json');

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export class AcceptanceGateError extends Error {
  constructor(message, details = []) {
    super(`Film render blocked by acceptance gate: ${message}`);
    this.name = 'AcceptanceGateError';
    this.code = 'FILM_ACCEPTANCE_GATE_BLOCKED';
    this.details = details;
  }
}

/**
 * Resolve a manifest evidence filename without allowing absolute paths or traversal.
 * This helper is intentionally free of filesystem access so it can be unit tested.
 */
export function resolveProjectFilename(filename, projectRoot = process.cwd()) {
  if (typeof filename !== 'string' || filename.length === 0 || filename.trim() !== filename) return null;
  if (filename.includes('\0') || filename.includes('\\') || path.isAbsolute(filename)) return null;
  const root = path.resolve(projectRoot);
  const resolved = path.resolve(root, filename);
  if (resolved === root || !resolved.startsWith(`${root}${path.sep}`)) return null;
  return resolved;
}

/**
 * Pure acceptance-manifest validation. `evidenceByRef` is supplied by the caller so
 * this function performs no I/O and cannot mutate the real audit status.
 */
export function validateAcceptanceManifest(manifest, { projectRoot = process.cwd(), evidenceByRef = {} } = {}) {
  const errors = [];
  const evidenceRefs = [];

  if (!isRecord(manifest)) {
    return { ok: false, errors: ['manifest must be a JSON object'] };
  }
  if (manifest.manifestVersion !== 1) errors.push('manifestVersion must be 1');
  if (manifest.status !== 'passed') errors.push(`manifest status must be "passed" (got ${JSON.stringify(manifest.status)})`);
  if (!isRecord(manifest.sections)) {
    errors.push('sections is missing or malformed');
  }
  if (!Array.isArray(manifest.openBlockers)) {
    errors.push('openBlockers must be an array');
  } else if (manifest.openBlockers.length > 0) {
    errors.push(`manifest has open blockers: ${manifest.openBlockers.join('; ')}`);
  }

  for (const sectionId of REQUIRED_SECTIONS) {
    const section = manifest.sections?.[sectionId];
    if (!isRecord(section)) {
      errors.push(`section ${sectionId} is missing or malformed`);
      continue;
    }
    if (section.status !== 'passed') errors.push(`section ${sectionId} status must be "passed" (got ${JSON.stringify(section.status)})`);
    if (!Array.isArray(section.openBlockers)) {
      errors.push(`section ${sectionId} openBlockers must be an array`);
    } else if (section.openBlockers.length > 0) {
      errors.push(`section ${sectionId} has open blockers: ${section.openBlockers.join('; ')}`);
    }
    if (!Array.isArray(section.evidenceRefs) || section.evidenceRefs.length === 0) {
      errors.push(`section ${sectionId} evidenceRefs must be a non-empty array`);
      continue;
    }
    for (const ref of section.evidenceRefs) {
      evidenceRefs.push(ref);
      if (!resolveProjectFilename(ref, projectRoot)) {
        errors.push(`section ${sectionId} evidence filename is unsafe or outside the project: ${JSON.stringify(ref)}`);
        continue;
      }
      const evidence = evidenceByRef?.[ref];
      if (!evidence || evidence.insideProject !== true || evidence.exists !== true || evidence.nonEmpty !== true) {
        errors.push(`section ${sectionId} evidence report is missing, empty, or outside the project: ${ref}`);
      }
    }
  }

  return errors.length === 0 ? { ok: true, evidenceRefs } : { ok: false, errors, evidenceRefs };
}

function inspectEvidence(projectRoot, refs) {
  const root = path.resolve(projectRoot);
  let realRoot;
  try {
    realRoot = fs.realpathSync(root);
  } catch {
    realRoot = root;
  }
  const evidenceByRef = {};
  for (const ref of refs) {
    const resolved = resolveProjectFilename(ref, root);
    if (!resolved) {
      evidenceByRef[ref] = { insideProject: false, exists: false, nonEmpty: false };
      continue;
    }
    try {
      const realPath = fs.realpathSync(resolved);
      const insideProject = realPath === realRoot || realPath.startsWith(`${realRoot}${path.sep}`);
      const stats = insideProject ? fs.statSync(realPath) : null;
      evidenceByRef[ref] = { insideProject, exists: Boolean(stats?.isFile()), nonEmpty: Boolean(stats?.isFile() && stats.size > 0) };
    } catch {
      evidenceByRef[ref] = { insideProject: true, exists: false, nonEmpty: false };
    }
  }
  return evidenceByRef;
}

function readManifest(manifestPath) {
  let raw;
  try {
    raw = fs.readFileSync(manifestPath, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') throw new AcceptanceGateError(`missing manifest at ${manifestPath}`);
    throw new AcceptanceGateError(`cannot read manifest at ${manifestPath}: ${error.message}`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new AcceptanceGateError(`malformed JSON in manifest at ${manifestPath}: ${error.message}`);
  }
}

/**
 * Enforce the real on-disk gate immediately before a render command starts.
 */
export function assertFilmAcceptanceGate({ projectRoot, manifestPath } = {}) {
  const root = path.resolve(projectRoot ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'));
  const statusPath = manifestPath ? path.resolve(manifestPath) : path.join(root, ACCEPTANCE_MANIFEST_RELATIVE_PATH);
  const manifest = readManifest(statusPath);
  const refs = REQUIRED_SECTIONS.flatMap((sectionId) => manifest?.sections?.[sectionId]?.evidenceRefs ?? []);
  const result = validateAcceptanceManifest(manifest, { projectRoot: root, evidenceByRef: inspectEvidence(root, refs) });
  if (!result.ok) throw new AcceptanceGateError(result.errors.join('; '), result.errors);
  return result;
}
