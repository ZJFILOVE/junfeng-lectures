#!/usr/bin/env python3
"""
Stamp deterministic content-hash ?v=<8hex> cache-busting query tokens across
site/index.html, site/app.js, site/audio-studio.js, site/meridian-extras.js,
and site/modules/*.js whenever frontend assets change.
Only writes files whose contents actually change (incremental).
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = ROOT_DIR / "site"

HASH_INPUTS = [
    "style.css",
    "fx-suite.css",
    "audio-studio.css",
    "board-mode.css",
    "tail-memory.js",
    "app.js",
    "audio-studio.js",
    "meridian-extras.js",
    "fx-suite.js",
    "theme.js",
    "config.js",
    "data/lexicon/index.json",
]


def normalize_for_hash(text: str) -> bytes:
    s = re.sub(r'(\.(?:js|css))\?v=[a-zA-Z0-9_-]+', r'\1?v=__STAMP__', text)
    s = re.sub(
        r"((?:ASSET_VER|VOCAB_ASSET_VER|SCENE_ASSET_VER)\s*=\s*['\"])[a-zA-Z0-9_-]+(['\"])",
        r"\g<1>__STAMP__\g<2>",
        s,
    )
    return s.encode("utf-8")


def compute_bundle_token() -> str:
    h = hashlib.sha256()
    files = [SITE_DIR / rel for rel in HASH_INPUTS]
    mod_dir = SITE_DIR / "modules"
    if mod_dir.is_dir():
        files.extend(sorted(mod_dir.glob("*.js")))
    for fp in files:
        if fp.is_file():
            h.update(fp.relative_to(SITE_DIR).as_posix().encode("utf-8"))
            h.update(b"\0")
            raw = fp.read_bytes()
            try:
                norm = normalize_for_hash(raw.decode("utf-8"))
            except UnicodeDecodeError:
                norm = raw
            h.update(norm)
            h.update(b"\0")
    return h.hexdigest()[:8]


def write_if_changed(path: Path, text: str) -> bool:
    data = text.encode("utf-8")
    if path.is_file() and path.read_bytes() == data:
        return False
    path.write_bytes(data)
    return True


def main():
    token = compute_bundle_token()
    updated = []

    # 1. site/index.html & site/board-export.html: stamp all local ./foo.ext?v=... references
    for html_rel in ("site/index.html", "site/board-export.html"):
        html_path = ROOT_DIR / html_rel
        if html_path.is_file():
            s = html_path.read_text(encoding="utf-8")
            s2 = re.sub(
                r'(\./[a-zA-Z0-9_./-]+\.(?:js|css))\?v=[a-zA-Z0-9_-]+',
                rf"\1?v={token}",
                s,
            )
            if write_if_changed(html_path, s2):
                updated.append(html_rel)

    # 2. site/app.js: stamp ./audio-studio.js, ./audio-studio.css, ./meridian-extras.js, ./modules/*.js
    app_path = SITE_DIR / "app.js"
    if app_path.is_file():
        s = app_path.read_text(encoding="utf-8")
        s2 = re.sub(
            r'(\./(?:modules/)?[a-zA-Z0-9_.-]+\.(?:js|css))\?v=[a-zA-Z0-9_-]+',
            rf"\1?v={token}",
            s,
        )
        s2 = re.sub(
            r"(const ASSET_VER\s*=\s*['\"])[a-zA-Z0-9_-]+(['\"])",
            rf"\g<1>{token}\g<2>",
            s2,
        )
        if write_if_changed(app_path, s2):
            updated.append("site/app.js")

    # 3. site/audio-studio.js, site/meridian-extras.js, site/modules/*.js
    js_targets = [
        SITE_DIR / "audio-studio.js",
        SITE_DIR / "meridian-extras.js",
    ]
    if (SITE_DIR / "modules").is_dir():
        js_targets.extend(sorted((SITE_DIR / "modules").glob("*.js")))

    for jp in js_targets:
        if not jp.is_file():
            continue
        s = jp.read_text(encoding="utf-8")
        s2 = re.sub(
            r"((?:ASSET_VER|VOCAB_ASSET_VER|SCENE_ASSET_VER)\s*=\s*['\"])[a-zA-Z0-9_-]+(['\"])",
            rf"\g<1>{token}\g<2>",
            s,
        )
        s2 = re.sub(
            r'(\./(?:modules/)?[a-zA-Z0-9_.-]+\.(?:js|css))\?v=[a-zA-Z0-9_-]+',
            rf"\1?v={token}",
            s2,
        )
        s2 = re.sub(
            r'(\.\./[a-zA-Z0-9_.-]+\.(?:js|css))\?v=[a-zA-Z0-9_-]+',
            rf"\1?v={token}",
            s2,
        )
        if write_if_changed(jp, s2):
            updated.append(jp.relative_to(ROOT_DIR).as_posix())

    print(f"[stamp_assets] token={token} | updated {len(updated)} file(s): {updated}")


if __name__ == "__main__":
    main()
