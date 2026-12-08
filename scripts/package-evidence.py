#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Package existing fictional audit evidence, never invent checks or include secrets."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=ROOT.parent/'kaalaji-delivery'/'kaalaji-audit-evidence.zip')
args = parser.parse_args()
args.output.parent.mkdir(parents=True, exist_ok=True)
files = {ROOT/'CREDITS.txt', ROOT/'docs/sample-weekly-report.pdf', ROOT/'film/audio/sample-call.wav'}
for folder in ['docs/screenshots','docs/contact-rechecks','docs/delivery-screenshots','docs/main-screenshots']:
    files.update(p for p in (ROOT/folder).rglob('*') if p.is_file() and p.suffix.lower() in ['.png','.webp','.json'])
files.update(p for p in (ROOT/'docs').iterdir() if p.is_file() and p.suffix in ['.md','.json','.log'])
files = sorted(p for p in files if p.is_file())
manifest = {
    'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'credit': (ROOT/'CREDITS.txt').read_text().strip(),
    'scope': 'Existing fictional demo audit evidence and samples. Not production acceptance, a finished product film, or a real-person care record. Full matrix captures precede later targeted/contact changes; dates and scopes in the individual reports remain authoritative.',
    'files': [{'path':str(p.relative_to(ROOT)), 'bytes':p.stat().st_size, 'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in files],
}
with zipfile.ZipFile(args.output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
    for p in files:
        archive.write(p,str(p.relative_to(ROOT)))
    archive.writestr('EVIDENCE_MANIFEST.json',json.dumps(manifest,indent=2)+'\n')
with zipfile.ZipFile(args.output) as archive:
    bad = archive.testzip()
    if bad: raise RuntimeError('Archive validation failed for '+bad)
print(json.dumps({'file':str(args.output),'entries':len(files)+1,'bytes':args.output.stat().st_size,'sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'crcValidation':'passed'},indent=2))
