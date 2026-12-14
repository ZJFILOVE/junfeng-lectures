#!/usr/bin/env python3
"""
Builds sharded 6D deep word cards (`site/data/word_cards/<bucket>.json`),
compacted `/home/zhu/讲义/英语/word_deep_cards.json`, and upgrades
`/home/zhu/讲义/英语/lexicon_etymology_cache.json` with zero self-referencing cognates.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from synth_word_podcasts import is_valid_webm
from word_card_utils import (
    META_ROOTS,
    sanitize_cognates,
    validate_word_record,
    word_audio_rel_path,
    word_bucket,
    word_key,
)

PROJECT_ROOT = SCRIPT_DIR.parent
SITE_DIR = PROJECT_ROOT / "site"
LEXICON_JSON = SITE_DIR / "data" / "vocab_lexicon.json"
CACHE_JSONL = Path("/home/zhu/讲义/英语/word_deep_cards_cache.jsonl")
COMPACT_CARDS_JSON = Path("/home/zhu/讲义/英语/word_deep_cards.json")
GLOBAL_ETYM_CACHE_PATH = Path("/home/zhu/讲义/英语/lexicon_etymology_cache.json")
WORD_CARDS_OUT_DIR = SITE_DIR / "data" / "word_cards"


def morphological_consistency_audit(cards: Dict[str, Dict[str, Any]]) -> int:
    """
    Detect close derivational pairs sharing >=7 char prefix (e.g., adulterate / adulteration)
    where one has a specific classical root and the sibling was tagged differently, and unify
    cleanly when clearly the same morphological family.
    """
    single_words = sorted(k for k in cards if " " not in k and "-" not in k and len(k) >= 7)
    by_prefix: Dict[str, List[str]] = defaultdict(list)
    for k in single_words:
        by_prefix[k[:7]].append(k)

    unified = 0
    for pref, group in by_prefix.items():
        if len(group) < 2:
            continue
        classical_roots = [
            cards[k]["etym"]["root"]
            for k in group
            if cards[k]["etym"]["root"] not in META_ROOTS
        ]
        if not classical_roots:
            continue
        # Pick most common classical root if majority agrees
        root_counts: Dict[str, int] = defaultdict(int)
        for r in classical_roots:
            root_counts[r] += 1
        top_root, top_cnt = max(root_counts.items(), key=lambda kv: kv[1])
        if len(root_counts) == 1 or top_cnt >= 2:
            # Verify they actually overlap in cognates or stem
            for k in group:
                et = cards[k]["etym"]
                if et["root"] in META_ROOTS:
                    # Only unify if sibling shares a cognate or root string matches prefix
                    if any(top_root in c.lower() for c in et.get("cog", [])) or top_root in k:
                        et["root"] = top_root
                        unified += 1
    return unified


def main() -> int:
    parser = argparse.ArgumentParser(description="Export sharded 6D word cards & upgraded etymology cache")
    parser.add_argument("--allow-partial", action="store_true", help="Allow building even if <8725 words exist")
    args = parser.parse_args()

    lex = json.loads(LEXICON_JSON.read_text(encoding="utf-8"))
    lex_entries = lex["entries"]
    lex_by_key = {word_key(e["w"]): e for e in lex_entries}
    print(f"[build_word_cards] Target lexicon words: {len(lex_by_key)}")

    if not CACHE_JSONL.is_file():
        raise RuntimeError(f"Missing cache file: {CACHE_JSONL}")

    cards: Dict[str, Dict[str, Any]] = {}
    invalid_lines = 0
    with CACHE_JSONL.open("r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if not s:
                continue
            try:
                rec = json.loads(s)
            except Exception:
                invalid_lines += 1
                continue
            if not isinstance(rec, dict) or not rec.get("w"):
                invalid_lines += 1
                continue
            ok, errs, norm = validate_word_record(rec)
            if ok and norm is not None:
                cards[norm["w_key"]] = norm
            else:
                invalid_lines += 1

    print(f"[build_word_cards] Loaded valid cards: {len(cards)} (skipped/older invalid lines: {invalid_lines})")

    missing_cards = [k for k in lex_by_key if k not in cards]
    if missing_cards:
        print(f"[build_word_cards] Missing cards ({len(missing_cards)}): {missing_cards[:15]}", file=sys.stderr)
        if not args.allow_partial:
            return 1

    unified_cnt = morphological_consistency_audit(cards)
    print(f"[build_word_cards] Morphological root consistency unified: {unified_cnt}")

    # Probe all audio files in parallel
    present_keys = [k for k in lex_by_key if k in cards]
    audio_meta: Dict[str, Dict[str, Any]] = {}
    bad_audio: List[Tuple[str, Any]] = []

    def probe_one(k: str) -> Tuple[str, bool, Any]:
        w = lex_by_key[k]["w"]
        p = SITE_DIR / word_audio_rel_path(w)
        ok, info = is_valid_webm(p)
        return k, ok, info

    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        for k, ok, info in pool.map(probe_one, present_keys):
            if ok and info is not None:
                audio_meta[k] = info
            else:
                bad_audio.append((k, info))

    if bad_audio:
        print(f"[build_word_cards] Invalid/missing audio ({len(bad_audio)}): {bad_audio[:15]}", file=sys.stderr)
        if not args.allow_partial:
            return 1

    # Write compacted full cache
    compact_out: Dict[str, Any] = {}
    etym_cache_out: Dict[str, Any] = {}
    if GLOBAL_ETYM_CACHE_PATH.is_file():
        try:
            etym_cache_out = json.loads(GLOBAL_ETYM_CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            etym_cache_out = {}

    buckets: Dict[str, Dict[str, Any]] = defaultdict(dict)
    self_ref_count = 0

    for k in sorted(present_keys):
        lex_e = lex_by_key[k]
        c = cards[k]
        et = c["etym"]
        cog = sanitize_cognates(lex_e["w"], et.get("cog", []))
        if any(word_key(x) == k for x in cog):
            self_ref_count += 1

        rel_audio = word_audio_rel_path(lex_e["w"])
        dur = round(float(audio_meta[k]["duration"]), 2) if k in audio_meta else 0.0

        compact_rec = {
            **c,
            "etym": {**et, "cog": cog},
            "audio": rel_audio,
            "dur": dur,
        }
        compact_out[k] = compact_rec

        # Upgrade global etymology cache
        etym_cache_out[k] = {
            "word": lex_e["w"],
            "root_breakdown": et["brk"],
            "primary_root": et["root"],
            "root_meaning": et["rmean"],
            "etymology_zh": et["story"],
            "cognates": cog,
        }

        # Public shard payload (omit TTS dialogue tags to keep shards compact)
        bkt = word_bucket(lex_e["w"])
        buckets[bkt][k] = {
            "w": lex_e["w"],
            "ipa": lex_e.get("ipa", ""),
            "pos": lex_e.get("pos", ""),
            "zh": lex_e.get("zh", ""),
            "cefr": lex_e.get("cefr", ""),
            "tier": lex_e.get("tier", ""),
            "pron": c["pron"],
            "etym": {
                "brk": et["brk"],
                "story": et["story"],
                "root": et["root"],
                "rmean": et["rmean"],
                "cog": cog,
            },
            "senses": c["senses"],
            "synonyms": c["synonyms"],
            "pitfall": c["pitfall"],
            "examples": c["examples"],
            "audio": rel_audio,
            "dur": dur,
        }

    assert self_ref_count == 0, f"Found {self_ref_count} self-referencing cognates!"

    COMPACT_CARDS_JSON.write_text(
        json.dumps(compact_out, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    GLOBAL_ETYM_CACHE_PATH.write_text(
        json.dumps(etym_cache_out, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    WORD_CARDS_OUT_DIR.mkdir(parents=True, exist_ok=True)
    expected_files = {f"{b}.json" for b in buckets}
    for old_fp in WORD_CARDS_OUT_DIR.glob("*.json"):
        if old_fp.name not in expected_files:
            old_fp.unlink()

    total_shard_bytes = 0
    for bkt, bkt_map in sorted(buckets.items()):
        out_fp = WORD_CARDS_OUT_DIR / f"{bkt}.json"
        txt = json.dumps(bkt_map, ensure_ascii=False, separators=(",", ":"))
        out_fp.write_text(txt, encoding="utf-8")
        total_shard_bytes += out_fp.stat().st_size

    durations = [audio_meta[k]["duration"] for k in present_keys if k in audio_meta]
    if durations:
        durations_sorted = sorted(durations)
        med = durations_sorted[len(durations_sorted) // 2]
        avg = sum(durations_sorted) / len(durations_sorted)
        print(
            f"[build_word_cards] Audio stats: count={len(durations_sorted)} "
            f"min={durations_sorted[0]:.1f}s med={med:.1f}s avg={avg:.1f}s max={durations_sorted[-1]:.1f}s"
        )
    print(
        f"[build_word_cards] Wrote {len(buckets)} shards ({total_shard_bytes / (1024 * 1024):.2f} MB) to {WORD_CARDS_OUT_DIR}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
