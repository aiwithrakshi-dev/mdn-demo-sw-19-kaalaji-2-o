/*!
 * Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  AcceptanceGateError,
  assertFilmAcceptanceGate,
  validateAcceptanceManifest,
} from './acceptance-gate.mjs';

const passManifest = (evidenceRefs = ['reports/section-15.md', 'reports/section-16.md']) => ({
  manifestVersion: 1,
  status: 'passed',
  sections: {
    '15': { status: 'passed', evidenceRefs: [evidenceRefs[0]], openBlockers: [] },
    '16': { status: 'passed', evidenceRefs: [evidenceRefs[1]], openBlockers: [] },
  },
  openBlockers: [],
});

const evidenceFor = (manifest) => Object.fromEntries(
  Object.values(manifest.sections).flatMap((section) => section.evidenceRefs).map((ref) => [ref, {
    insideProject: true,
    exists: true,
    nonEmpty: true,
  }]),
);

function makeTempProject() {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kaalaji-acceptance-gate-'));
  fs.mkdirSync(path.join(projectRoot, 'docs'), { recursive: true });
  return projectRoot;
}

test('blocked manifest reports incomplete status and blockers', () => {
  const manifest = {
    ...passManifest(),
    status: 'incomplete',
    sections: {
      ...passManifest().sections,
      '15': { status: 'incomplete', evidenceRefs: ['reports/section-15.md'], openBlockers: ['manual review pending'] },
    },
    openBlockers: ['parent audit incomplete'],
  };
  const result = validateAcceptanceManifest(manifest, { projectRoot: '/tmp/project', evidenceByRef: evidenceFor(manifest) });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /manifest status must be "passed"/);
  assert.match(result.errors.join('\n'), /section 15 status must be "passed"/);
  assert.match(result.errors.join('\n'), /open blockers/);
});

test('missing manifest is rejected before any render work', () => {
  const projectRoot = makeTempProject();
  assert.throws(
    () => assertFilmAcceptanceGate({ projectRoot }),
    (error) => error instanceof AcceptanceGateError && /missing manifest/.test(error.message),
  );
});

test('malformed JSON and missing sections are rejected', () => {
  const projectRoot = makeTempProject();
  const manifestPath = path.join(projectRoot, 'docs', 'AUDIT_GATE_STATUS.json');
  fs.writeFileSync(manifestPath, '{"status":');
  assert.throws(
    () => assertFilmAcceptanceGate({ projectRoot }),
    (error) => error instanceof AcceptanceGateError && /malformed JSON/.test(error.message),
  );

  const malformed = { manifestVersion: 1, status: 'passed', openBlockers: [] };
  const result = validateAcceptanceManifest(malformed, { projectRoot, evidenceByRef: {} });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /sections is missing or malformed/);
});

test('unsafe evidence filename is rejected even when a synthetic file claims to pass', () => {
  const manifest = passManifest(['../outside.md', 'reports/section-16.md']);
  const result = validateAcceptanceManifest(manifest, {
    projectRoot: '/tmp/project',
    evidenceByRef: evidenceFor(manifest),
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /unsafe or outside the project/);
});

test('synthetic pass succeeds only with safe, existing, non-empty evidence', () => {
  const projectRoot = makeTempProject();
  for (const relative of ['reports/section-15.md', 'reports/section-16.md']) {
    const filename = path.join(projectRoot, relative);
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, 'synthetic evidence\n');
  }
  const manifest = passManifest();
  fs.writeFileSync(path.join(projectRoot, 'docs', 'AUDIT_GATE_STATUS.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const pureResult = validateAcceptanceManifest(manifest, { projectRoot, evidenceByRef: evidenceFor(manifest) });
  assert.deepEqual(pureResult.ok, true);
  assert.doesNotThrow(() => assertFilmAcceptanceGate({ projectRoot }));
});
