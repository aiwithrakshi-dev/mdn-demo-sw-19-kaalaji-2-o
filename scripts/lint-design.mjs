#!/usr/bin/env node
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
const findings = [];
for (const file of files(path.join(root, 'client/src')).filter(file => /\.(tsx?|css)$/.test(file))) {
  if (file.endsWith('/styles/tokens.css')) continue;
  const source = fs.readFileSync(file, 'utf8');
  const rules = [
    ['color-literal', /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\([^)]*\)/g],
    ['font-size-literal', /font-size\s*:\s*\d+(?:\.\d+)?px/g],
    ['arbitrary-tailwind', /\b(?:bg|text|p|px|py|m|mx|my|gap|w|h|min-w|max-w|top|left|translate-x|translate-y|rounded)-\[[^\]]+\]/g],
    ['forbidden-surface', /(?:linear|radial|conic)-gradient\(|backdrop-filter\s*:/g],
  ];
  for (const [rule, expression] of rules) for (const match of source.matchAll(expression)) findings.push({ file: path.relative(root, file), line: source.slice(0, match.index).split('\n').length, rule, value: match[0] });
  if (/gsap\.(?:to|from|fromTo|timeline|set)\(/.test(source) && !/from\s+["'][^"']*motion\/tokens["']/.test(source)) findings.push({ file: path.relative(root, file), rule: 'motion-token-import', value: 'GSAP source does not import the shared motion token module' });
}
const result = { generatedAt: new Date().toISOString(), scope: 'Static color/font/arbitrary-value/surface and motion-token-import rules; not computed spacing, visual regression or WCAG certification', passed: findings.length === 0, findings };
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/DESIGN_LINT_RESULTS.json'), JSON.stringify(result, null, 2) + '\n');
for (const item of findings) console.error(`${item.file}:${item.line ?? 1} ${item.rule}: ${item.value}`);
console.log(`Design static lint: ${findings.length} finding(s)`);
process.exitCode = findings.length ? 1 : 0;
