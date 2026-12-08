#!/usr/bin/env node
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const apply = process.argv.includes('--apply');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(dir, entry.name);
  if (entry.name.startsWith('.') || ['node_modules', 'dist', 'assets', 'screenshots', 'delivery-screenshots', 'meta'].includes(entry.name)) return [];
  return entry.isDirectory() ? walk(file) : [file];
});
const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile).config;
const compiler = ts.convertCompilerOptionsFromJson(config.compilerOptions, root).options;
const seen = new Set();
function reachable(file) {
  if (seen.has(file) || !fs.existsSync(file)) return;
  seen.add(file);
  const text = fs.readFileSync(file, 'utf8');
  for (const ref of ts.preProcessFile(text, true, true).importedFiles) {
    const resolved = ts.resolveModuleName(ref.fileName, file, compiler, ts.sys).resolvedModule?.resolvedFileName;
    if (resolved?.startsWith(path.join(root, 'client', 'src'))) reachable(resolved);
  }
}
reachable(path.join(root, 'client/src/main.tsx'));
const unused = walk(path.join(root, 'client/src')).filter(file => /\.(ts|tsx)$/.test(file) && !file.endsWith('.d.ts') && !seen.has(file));
console.log(`${unused.length} unreferenced client starter modules`);
for (const file of unused) {
  console.log(`${apply ? 'REMOVE' : 'UNUSED'} ${path.relative(root, file)}`);
  if (apply) fs.unlinkSync(file);
}
const roots = ['client', 'server', 'shared', 'scripts', 'drizzle', 'film', 'docs', 'examples'];
const files = [...roots.flatMap(dir => walk(path.join(root, dir))), ...fs.readdirSync(root).filter(name => /\.(ts|js|mjs|css|html|md|yaml|yml)$/.test(name)).map(name => path.join(root, name))];
const phrase = 'Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/';
let added = 0;
for (const file of files) {
  if (!/\.(ts|tsx|js|mjs|css|html|md|sql|py|sh|yaml|yml)$/.test(file)) continue;
  let text = fs.readFileSync(file, 'utf8');
  if (text.split('\n').slice(0, 6).join('\n').includes('mydesignnexus')) continue;
  const ext = path.extname(file);
  const comment = ['.md', '.html'].includes(ext) ? `<!-- ${phrase} -->` : ext === '.sql' ? `-- ${phrase}` : ['.py', '.sh', '.yaml', '.yml'].includes(ext) ? `# ${phrase}` : `/*! ${phrase} */`;
  const lines = text.split('\n');
  if (lines[0].startsWith('#!')) lines.splice(1, 0, comment);
  else lines.unshift(comment);
  if (apply) fs.writeFileSync(file, lines.join('\n').replace(/\n?$/, '\n'));
  added++;
}
console.log(`${apply ? 'Added' : 'Missing'} ${added} attribution headers. Generated binaries, lockfiles, snapshots and dependencies are excluded.`);
