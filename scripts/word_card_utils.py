#!/usr/bin/env python3
"""
Shared utilities for 6-dimensional deep word cards and 3-voice dual-host word podcasts.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

FISH_VOICE_FEMALE_PRIMARY = "eac3a059a2bc40eba494248ec3cca1f7"   # 11.4类似真人口播的日历女生 (spk 0)
FISH_VOICE_FEMALE_BACKUP = "bf6c479f5a384b8d857310030035824b"    # 活力女声
FISH_VOICE_FEMALE_XIAOTONG = "8b1b2413e55e495f82471aa2248561c3"  # 晓彤 Xiaotong

FISH_VOICE_MALE_PRIMARY = "54bb123f256947d08eb184541793926d"     # 青年男声 (spk 1)
FISH_VOICE_MALE_BACKUP = "fdc29e5149ea49c7b21c2556c5f05ce2"      # 建国 Jianguo

FISH_VOICE_NATIVE_EN = "97658b3f0c3b48c99384bcd50851db3d"        # Maya_Intl (spk 2, crisp British English)
FISH_VOICE_NATIVE_EN_ALT = "fa4c9eb3dccc4806b382b40d61c6b10a"    # Alex_Intl

ALLOWED_EMOTION_TAGS = (
    "warmly",
    "excited",
    "chuckle",
    "curious",
    "surprised",
    "emphatically",
    "sigh",
    "pause",
    "laughs",
    "cheerful",
)

META_ROOTS = {
    "native-en",
    "loanword-french",
    "loanword-arabic",
    "loanword-greek",
    "loanword-latin",
    "loanword-italian",
    "loanword-spanish",
    "loanword-other",
    "compound",
    "proper-noun",
    "onomatopoeia",
}

EMOTION_TAG_RE = re.compile(r"\[[^\[\]]+\]")
SPEAKER_TAG_RE = re.compile(r"<\|speaker:\d+\|>")

# Spoken dialogue hygiene regexes
BARE_HYPHEN_AFFIX_RE = re.compile(r"(?<![A-Za-z0-9])-[a-zA-Z]{1,8}\b|(?<![A-Za-z0-9])[a-zA-Z]{1,8}-(?![A-Za-z0-9])")
BARE_ROOT_MENTION_RE = re.compile(r"(?:词根|前缀|后缀)\s*[a-zA-Z]{1,10}(?![a-zA-Z-])")
PSEUDO_PHONETIC_RE = re.compile(r"\b[A-Z]{2,}-[a-z]{1,6}\b|\b(?:t-sh|uh|ch|sh)\b")
IPA_SLASH_RE = re.compile(r"/[a-zA-Zɑæəɛɪɔʊʌʃʒθðŋˈˌ:]{2,}/")


def word_key(w: str) -> str:
    return str(w or "").strip().lower()


def word_bucket(w: str) -> str:
    alnum = re.sub(r"[^a-z0-9]", "", word_key(w))
    if not alnum:
        return "__"
    return alnum[:2] if len(alnum) >= 2 else alnum.ljust(2, "_")


def word_slug(w: str) -> str:
    s = re.sub(r"\s+", "_", word_key(w))
    s = re.sub(r"[^a-z0-9_-]+", "", s).strip("_-")
    return s or "word"


def word_audio_rel_path(w: str) -> str:
    return f"audio/words/{word_bucket(w)}/{word_slug(w)}.webm"


def _headword_forbidden_forms(headword: str) -> set[str]:
    wk = word_key(headword)
    forms = {wk, re.sub(r"[^a-z0-9]+", "", wk)}
    if " " not in wk and "-" not in wk and len(wk) >= 3:
        forms.update({
            wk + "s",
            wk + "es",
            wk + "ed",
            wk + "d",
            wk + "ing",
            wk + "er",
            wk + "est",
        })
        if wk.endswith("e") and len(wk) >= 4:
            stem = wk[:-1]
            forms.update({stem + "ed", stem + "ing", stem + "es", stem + "er", stem + "est"})
        if wk.endswith("y") and len(wk) >= 4:
            stem = wk[:-1]
            forms.update({stem + "ies", stem + "ied", stem + "ier", stem + "iest"})
        if len(wk) >= 3 and wk[-1] in "bdfglmnprst":
            forms.update({wk + wk[-1] + "ed", wk + wk[-1] + "ing"})
    return forms


def sanitize_cognates(headword: str, cognates: Any) -> List[str]:
    if not isinstance(cognates, list):
        return []
    forbidden = _headword_forbidden_forms(headword)
    cleaned: List[str] = []
    seen: set[str] = set()
    for raw in cognates:
        c = str(raw or "").strip()
        if not c:
            continue
        c_low = c.lower()
        c_alnum = re.sub(r"[^a-z0-9]+", "", c_low)
        if c_low in forbidden or c_alnum in forbidden:
            continue
        if c_low in seen:
            continue
        seen.add(c_low)
        cleaned.append(c)
        if len(cleaned) >= 5:
            break
    return cleaned


def _plain_text(text: str) -> str:
    return EMOTION_TAG_RE.sub("", SPEAKER_TAG_RE.sub("", str(text or ""))).strip()


def _dialogue_plain_len(dialogue: List[Dict[str, Any]]) -> int:
    return sum(len(_plain_text(t.get("text") or "")) for t in dialogue)


def clean_dialogue_text(text: str) -> str:
    txt = str(text or "").strip()
    txt = SPEAKER_TAG_RE.sub("", txt)
    txt = txt.replace("**", "").replace("__", "").replace("`", "")
    txt = re.sub(r"(?m)^\s*[-*•]\s+", "", txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


_IRREGULAR_FORMS = {
    "kneel": ("knelt",),
    "sling": ("slung",),
    "swear": ("swore", "sworn"),
    "wring": ("wrung",),
    "rend": ("rent",),
}


def _example_matches_headword(en: str, headword: str) -> bool:
    en_low = en.lower()
    wk = word_key(headword)
    if wk in en_low:
        return True
    for ir in _IRREGULAR_FORMS.get(wk, ()):
        if ir in en_low:
            return True
    parts = [p for p in re.split(r"[\s-]+", wk) if len(p) >= 2]
    if not parts:
        return True
    if len(parts) == 1:
        p = parts[0]
        stem = p[:-1] if len(p) >= 4 and p[-1] in ("e", "y") else (p[:-2] if len(p) >= 5 and p.endswith("es") else p)
        return len(stem) >= 3 and stem[: min(4, len(stem))] in en_low
    content_parts = [p for p in parts if p not in {"a", "an", "the", "of", "to", "in", "on", "at", "for", "with", "by"}]
    if not content_parts:
        content_parts = parts
    hits = sum(1 for p in content_parts if (p[: min(4, len(p))] if len(p) >= 4 else p) in en_low)
    return hits >= max(1, len(content_parts) - 1)


def validate_word_record(rec: Any, expected_w: Optional[str] = None) -> Tuple[bool, List[str], Optional[Dict[str, Any]]]:
    """
    Validate and normalize a 6D word card + 3-voice podcast dialogue record.
    Returns (ok, errors, normalized_record).
    """
    errors: List[str] = []
    if not isinstance(rec, dict):
        return False, ["record is not a dict"], None

    w = str(rec.get("w") or expected_w or "").strip()
    if not w:
        errors.append("missing w")
        return False, errors, None
    wk = word_key(w)
    if expected_w is not None and wk != word_key(expected_w):
        errors.append(f"w mismatch: got {w!r}, expected {expected_w!r}")

    # 1. pron
    pron = rec.get("pron")
    if not isinstance(pron, dict):
        errors.append("pron missing or not dict")
        pron_norm = {}
    else:
        stress = str(pron.get("stress") or "").strip()
        tip = str(pron.get("tip") or "").strip()
        if len(stress) < 3:
            errors.append("pron.stress too short")
        if len(tip) < 10:
            errors.append("pron.tip too short")
        pron_norm = {"stress": stress, "tip": tip}

    # 2. etym
    etym = rec.get("etym")
    if not isinstance(etym, dict):
        errors.append("etym missing or not dict")
        etym_norm = {}
    else:
        brk = str(etym.get("brk") or "").strip()
        story = str(etym.get("story") or etym.get("note") or "").strip()
        root = str(etym.get("root") or "").strip().lower()
        rmean = str(etym.get("rmean") or "").strip()
        raw_cog = etym.get("cog")
        cog = sanitize_cognates(w, raw_cog)
        if len(brk) < 3:
            errors.append("etym.brk too short")
        if len(story) < 35:
            errors.append("etym.story too short")
        if not root:
            errors.append("etym.root empty")
        elif root not in META_ROOTS and len(wk) >= 4 and root == wk:
            errors.append(f"etym.root equals headword {root!r} (must use real root or meta-root)")
        if len(rmean) < 2:
            errors.append("etym.rmean empty")
        if root not in META_ROOTS and len(cog) < 2:
            errors.append(f"etym.cog has <2 valid non-self cognates for classical root {root!r}: {cog}")
        etym_norm = {
            "brk": brk,
            "story": story,
            "root": root,
            "rmean": rmean,
            "cog": cog,
        }

    # 3. senses
    senses = rec.get("senses")
    senses_norm: List[Dict[str, str]] = []
    if not isinstance(senses, list) or not (3 <= len(senses) <= 4):
        errors.append(f"senses must have 3-4 items, got {len(senses) if isinstance(senses, list) else type(senses).__name__}")
    else:
        for i, s in enumerate(senses):
            if not isinstance(s, dict):
                errors.append(f"senses[{i}] not dict")
                continue
            stage = str(s.get("stage") or "").strip()
            zh = str(s.get("zh") or "").strip()
            en_cue = str(s.get("en_cue") or "").strip()
            if not stage or not zh or not en_cue:
                errors.append(f"senses[{i}] missing stage/zh/en_cue")
            senses_norm.append({"stage": stage, "zh": zh, "en_cue": en_cue})

    # 4. synonyms
    synonyms = rec.get("synonyms")
    synonyms_norm: List[Dict[str, str]] = []
    if not isinstance(synonyms, list) or not (2 <= len(synonyms) <= 4):
        errors.append(f"synonyms must have 2-4 items, got {len(synonyms) if isinstance(synonyms, list) else type(synonyms).__name__}")
    else:
        for i, syn in enumerate(synonyms):
            if not isinstance(syn, dict):
                errors.append(f"synonyms[{i}] not dict")
                continue
            sw = str(syn.get("w") or "").strip()
            diff = str(syn.get("diff") or "").strip()
            col = str(syn.get("col") or "").strip()
            if not sw or not diff or not col:
                errors.append(f"synonyms[{i}] missing w/diff/col")
            elif word_key(sw) == wk:
                errors.append(f"synonyms[{i}] equals headword")
            synonyms_norm.append({"w": sw, "diff": diff, "col": col})

    # 5. pitfall
    pitfall = str(rec.get("pitfall") or "").strip()
    if len(pitfall) < 20:
        errors.append("pitfall too short")

    # 6. examples
    examples = rec.get("examples")
    examples_norm: List[Dict[str, str]] = []
    if not isinstance(examples, list) or len(examples) != 2:
        errors.append(f"examples must have 2 items, got {len(examples) if isinstance(examples, list) else type(examples).__name__}")
    else:
        for i, ex in enumerate(examples):
            if not isinstance(ex, dict):
                errors.append(f"examples[{i}] not dict")
                continue
            en = str(ex.get("en") or "").strip()
            zh = str(ex.get("zh") or "").strip()
            scene = str(ex.get("scene") or "").strip()
            if len(en) < 12 or len(zh) < 4 or not scene:
                errors.append(f"examples[{i}] invalid en/zh/scene")
            elif not _example_matches_headword(en, w):
                errors.append(f"examples[{i}] does not seem to use target word {w!r}")
            examples_norm.append({"en": en, "zh": zh, "scene": scene})

    # 7. dialogue (3-voice: 0=Female ZH, 1=Male ZH, 2=Native EN)
    dialogue = rec.get("dialogue")
    dialogue_norm: List[Dict[str, Any]] = []
    if not isinstance(dialogue, list) or not (6 <= len(dialogue) <= 8):
        errors.append(f"dialogue must have 6-8 turns, got {len(dialogue) if isinstance(dialogue, list) else type(dialogue).__name__}")
    else:
        tag_count = 0
        for i, turn in enumerate(dialogue):
            if not isinstance(turn, dict):
                errors.append(f"dialogue[{i}] not dict")
                continue
            spk = turn.get("spk")
            if spk not in (0, 1, 2):
                errors.append(f"dialogue[{i}].spk must be 0, 1, or 2")
            txt = clean_dialogue_text(turn.get("text") or "")
            if not txt:
                errors.append(f"dialogue[{i}] empty text")
            plain = _plain_text(txt)
            if spk in (0, 1) and len(plain) > 85:
                errors.append(f"dialogue[{i}] too long ({len(plain)} > 85 plain chars)")
            if IPA_SLASH_RE.search(plain):
                errors.append(f"dialogue[{i}] contains IPA slash notation")
            if BARE_HYPHEN_AFFIX_RE.search(plain):
                errors.append(f"dialogue[{i}] contains bare hyphenated root/affix fragment")
            if BARE_ROOT_MENTION_RE.search(plain):
                errors.append(f"dialogue[{i}] speaks bare Latin/Greek root fragment after 词根/前缀/后缀")
            if PSEUDO_PHONETIC_RE.search(plain):
                errors.append(f"dialogue[{i}] contains pseudo-phonetic spelling hack")
            if spk == 2 and re.search(r"[\u4e00-\u9fff]", plain):
                errors.append(f"dialogue[{i}] spk 2 (Native EN) must be pure English")
            tag_count += len(EMOTION_TAG_RE.findall(txt))
            dialogue_norm.append({"spk": spk, "text": txt})

        spks = {t.get("spk") for t in dialogue_norm}
        if not ({0, 1, 2}.issubset(spks)):
            errors.append(f"dialogue must include spk 0, 1, and 2 (got {sorted(spks)})")
        if tag_count < 3:
            errors.append(f"dialogue has too few Fish emotion tags ({tag_count})")
        plain_len = _dialogue_plain_len(dialogue_norm)
        if plain_len < 190 or plain_len > 360:
            errors.append(f"dialogue plain length {plain_len} outside [190, 360]")

    if errors:
        return False, errors, None

    norm = {
        "w": w,
        "w_key": wk,
        "pron": pron_norm,
        "etym": etym_norm,
        "senses": senses_norm,
        "synonyms": synonyms_norm,
        "pitfall": pitfall,
        "examples": examples_norm,
        "dialogue": dialogue_norm,
    }
    return True, [], norm
