#!/usr/bin/env node
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const args = new Set(process.argv.slice(2));
const sourceOnly = args.has('--source-only');
const bundlesOnly = args.has('--bundles-only');
const issues = [];
const line = 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/';
const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  if (entry.name.startsWith('.') || ['node_modules', 'dist', 'assets', 'meta', 'screenshots', 'delivery-screenshots'].includes(entry.name)) return [];
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : [file];
}) : [];
const readJson = file => { try { return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); } catch { return null; } };
if (!bundlesOnly) {
  const files = [...['client', 'server', 'shared', 'scripts', 'drizzle', 'film', 'docs', 'examples'].flatMap(dir => walk(path.join(root, dir))), ...fs.readdirSync(root).filter(name => /\.(ts|js|mjs|css|html|md|yaml|yml)$/.test(name)).map(name => path.join(root, name))];
  for (const file of files.filter(file => /\.(ts|tsx|js|mjs|css|html|md|sql|py|sh|yaml|yml)$/.test(file))) {
    const beginning = fs.readFileSync(file, 'utf8').split('\n').slice(0, 6).join('\n');
    if (!beginning.includes(line)) issues.push(`Source header: ${path.relative(root, file)}`);
  }
  for (const file of walk(root).filter(file => file.endsWith('/package.json'))) {
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (pkg.author !== 'mydesignnexus (https://www.mydesignnexus.in/)') issues.push(`Package author: ${path.relative(root, file)}`);
  }
  const index = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');
  if (!/name=["']author["'][^>]*content=["']mydesignnexus/.test(index) || !index.includes('/humans.txt')) issues.push('HTML author metadata');
  for (const file of ['NOTICE', 'CREDITS.txt', 'client/public/humans.txt']) if (!fs.existsSync(path.join(root, file)) || !fs.readFileSync(path.join(root, file), 'utf8').includes('mydesignnexus')) issues.push(`Attribution file: ${file}`);
}
if (!sourceOnly) {
  const dir = path.join(root, 'dist/public/assets');
  const bundles = fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => /\.(js|css)$/.test(name)) : [];
  if (!bundles.length) issues.push('No built JavaScript/CSS chunks');
  for (const name of bundles) if (!fs.readFileSync(path.join(dir, name), 'utf8').includes(line)) issues.push(`Bundle banner: ${name}`);
}
if (!sourceOnly && !bundlesOnly) {
  const captures = readJson('docs/UI_AUDIT_RESULTS.json');
  if (!Array.isArray(captures) || !captures.length) issues.push('Route credit/contact evidence missing');
  else {
    for (const row of captures) if (!row.credit || !row.contact) issues.push(`Route credit/contact: ${row.route} ${row.theme} ${row.viewport}`);
    const widths = new Set(captures.map(row => Number(row.viewport.split('x')[0])));
    if ([360,390,768,1024,1280,1440,1920].some(width => !widths.has(width))) issues.push('Seven-width route evidence incomplete');
  }
  const badge = readJson('film/.generated/badge-audit.json');
  if (!badge || !badge.sampleCount || badge.failed !== 0 || badge.complete !== true) issues.push('Final film every-second badge/OCR evidence not complete');
  if (!fs.existsSync(path.join(root, 'film/kaalaji-product-film-1080p.mp4'))) issues.push('Final credited product film not present');
}
const result = { generatedAt: new Date().toISOString(), mode: sourceOnly ? 'source-only' : bundlesOnly ? 'bundles-only' : 'release-evidence', passed: issues.length === 0, issues, limitation: 'Route evidence checks recorded presence, not every contrast/focus/overlap condition. Film evidence must be produced by a real rendered-frame audit; no evidence is synthesized here.' };
fs.writeFileSync(path.join(root, `docs/CREDITS_${result.mode.toUpperCase().replaceAll('-', '_')}_RESULTS.json`), JSON.stringify(result, null, 2) + '\n');
for (const issue of issues) console.error(issue);
console.log(`Credit ${result.mode}: ${issues.length} issue(s)`);
process.exitCode = issues.length ? 1 : 0;
