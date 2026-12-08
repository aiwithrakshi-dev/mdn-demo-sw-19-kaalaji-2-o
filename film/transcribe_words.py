#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Transcribe the nine parent-provided narration WAVs with scribe_v2.

This script deliberately does not modify audio or render picture. It persists the
raw word-level response and exact spoken-anchor matches used by FilmScene.tsx.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

import requests

FILM = Path(__file__).resolve().parent
AUDIO = FILM / "audio"
SCRIPT = FILM / "script.json"
OUT = FILM / ".generated" / "transcripts"
MODEL = "scribe_v2"
AUDIO_SPEED = 1.08


def tokenise(value: str) -> list[str]:
    value = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", value)
    value = value.replace("’", "'").replace("—", " ").replace("–", " ")
    value = re.sub(r"\bthey're\b", "they are", value, flags=re.I)
    raw = re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", value.lower())
    digits = {
        "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four",
        "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
    }
    result: list[str] = []
    for token in raw:
        if token == "plus":
            continue
        if token in {"kalaji", "kalaaji", "kaalaji"}:
            result.append("kaalaji")
        elif token == "mydesignnexus":
            result.extend(("my", "design", "nexus"))
        elif token.isdigit():
            result.extend(digits[digit] for digit in token)
        else:
            result.append(token)
    return result


def spoken_word_rows(words: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for index, item in enumerate(words):
        raw = str(item.get("word", ""))
        tokens = tokenise(raw)
        if not tokens:
            continue
        rows.append({
            "index": index,
            "word": raw,
            "start": float(item["start"]),
            "end": float(item["end"]),
            "tokens": tokens,
        })
    return rows


def find_anchor(sentence: str, rows: list[dict[str, Any]]) -> dict[str, Any]:
    wanted = tokenise(sentence)
    flattened: list[str] = []
    row_indexes: list[int] = []
    for row_index, row in enumerate(rows):
        for token in row["tokens"]:
            flattened.append(token)
            row_indexes.append(row_index)
    for start in range(0, len(flattened) - len(wanted) + 1):
        if flattened[start:start + len(wanted)] == wanted:
            first = rows[row_indexes[start]]
            last = rows[row_indexes[start + len(wanted) - 1]]
            return {
                "sentence": sentence,
                "start": first["start"],
                "end": last["end"],
                "timelineStart": first["start"] / AUDIO_SPEED,
                "timelineEnd": last["end"] / AUDIO_SPEED,
                "audioSpeed": AUDIO_SPEED,
                "matchedWords": [
                    {"word": row["word"], "start": row["start"], "end": row["end"]}
                    for row in rows[row_indexes[start]:row_indexes[start + len(wanted) - 1] + 1]
                ],
                "status": "matched",
            }
    return {"sentence": sentence, "status": "unmatched", "reason": "spoken anchor not found in scribe_v2 words"}


def main() -> int:
    base_url = os.environ.get("MANUS_API_URL")
    api_key = os.environ.get("MANUS_API_KEY")
    if not base_url or not api_key:
        print("MANUS_API_URL and MANUS_API_KEY are required", file=sys.stderr)
        return 2
    endpoint = base_url.rstrip("/") + "/v1/audio/transcriptions"
    script = json.loads(SCRIPT.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    aggregate: dict[str, Any] = {"model": MODEL, "chapters": [], "warnings": []}
    session = requests.Session()
    session.headers.update({"Authorization": f"Bearer {api_key}"})

    for chapter in script["chapters"]:
        source = FILM / chapter["audio"]
        if not source.exists():
            aggregate["warnings"].append(f"{chapter['id']}: missing {chapter['audio']}")
            continue
        with source.open("rb") as handle:
            response = session.post(
                endpoint,
                files={"file": (source.name, handle, "audio/wav")},
                data={"model": MODEL, "language": "en"},
                timeout=180,
            )
        if response.status_code >= 400:
            raise RuntimeError(f"{chapter['id']} transcription failed ({response.status_code}): {response.text[:1000]}")
        payload = response.json()
        words = payload.get("words") or []
        if not words:
            raise RuntimeError(f"{chapter['id']} returned no word timestamps")
        rows = spoken_word_rows(words)
        anchors = [find_anchor(beat["sentence"], rows) for beat in chapter["beats"]]
        item = {
            "id": chapter["id"],
            "audio": chapter["audio"],
            "model": MODEL,
            "duration": payload.get("duration"),
            "language": payload.get("language"),
            "text": payload.get("text", ""),
            "words": words,
            "anchors": anchors,
            "warnings": [anchor["sentence"] for anchor in anchors if anchor["status"] != "matched"],
            "retrievedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        (OUT / f"{chapter['id']}.json").write_text(json.dumps(item, indent=2) + "\n")
        aggregate["chapters"].append(item)
        aggregate["warnings"].extend(f"{chapter['id']}: {warning}" for warning in item["warnings"])
        print(f"[scribe_v2] {chapter['id']}: {len(words)} words; {len(item['warnings'])} unmatched anchors")

    aggregate["status"] = "ready" if len(aggregate["chapters"]) == len(script["chapters"]) and not aggregate["warnings"] else "pending-review"
    (FILM / ".generated" / "word-timestamps.json").write_text(json.dumps(aggregate, indent=2) + "\n")
    print(f"[scribe_v2] aggregate={aggregate['status']} chapters={len(aggregate['chapters'])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
