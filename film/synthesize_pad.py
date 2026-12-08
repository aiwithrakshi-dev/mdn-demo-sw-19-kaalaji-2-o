#!/usr/bin/env python3
#! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
# mydesignnexus
"""Synthesize a restrained, royalty-free ambient pad owned by the project."""
from __future__ import annotations
import argparse
import math
import wave
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--duration", type=float, required=True)
    parser.add_argument("--out", required=True)
    ns = parser.parse_args()
    rate = 48000
    frames = int(ns.duration * rate)
    path = Path(ns.out)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        block = bytearray()
        for i in range(frames):
            t = i / rate
            fade_in = min(1.0, t / 2.0)
            fade_out = min(1.0, max(0.0, (ns.duration - t) / 2.0))
            env = fade_in * fade_out
            lfo = 0.72 + 0.28 * math.sin(2 * math.pi * 0.035 * t)
            base = 0.11 * math.sin(2 * math.pi * 146.83 * t)
            fifth = 0.065 * math.sin(2 * math.pi * 220.0 * t + 0.4)
            air = 0.018 * math.sin(2 * math.pi * 293.66 * t + 1.2)
            sample = int(max(-1, min(1, env * lfo * (base + fifth + air))) * 32767)
            block += int(sample).to_bytes(2, "little", signed=True)
            block += int(sample * 0.92).to_bytes(2, "little", signed=True)
            if len(block) >= 65536:
                wav.writeframes(block)
                block.clear()
        if block:
            wav.writeframes(block)
    print(f"[film] synthesized owned soft pad: {path} ({ns.duration:.3f}s)")

if __name__ == "__main__":
    main()
