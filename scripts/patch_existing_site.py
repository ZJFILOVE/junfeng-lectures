#!/usr/bin/env python3
"""
Safely patch the already-built site/ directory in-place while offline SFTP mounts
prevent running a full build_site.py rebuild:
1. Fix corrupted H1 math titles in catalog*.json and data/catalog/{orig,tikz}/*.json.
2. Rewrite broken relative .md cross-links in content/**/*.md & content-tikz/**/*.md to #read/<doc_id> (outside code blocks).
3. Scrub local /home/zhu/ & file:///home/zhu/ path leakage (outside code blocks).
4. Embed #dims=WxH onto assets/... image links for zero-CLS rendering.
5. Safely minify 86 SVG mind maps (with XML ElementTree validation).
6. Clean confirmed dead files (webb-deep-field.jpg, sky.js, vendor/common.js, 4 unused fonts, 51 orphan assets, duplicate scenes.json).
7. Generate site/robots.txt and site/sitemap.xml.

All file writes are incremental (only write when bytes actually change).
"""
from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import unquote

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = ROOT_DIR / "site"
DATA_DIR = SITE_DIR / "data"
PUBLIC_URL = "https://zhujunfeng.top/lectures/"

FENCE_RE = re.compile(r"(?m)^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1\2[ \t]*(?:\n|$)")
INLINE_CODE_RE = re.compile(r"(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)")
IMG_MD_RE = re.compile(r"(?<!\\)(!\[[^\n]*?\]\()([^)\s]+(?:\s+[^)]*)?)(\))")
LINK_MD_RE = re.compile(r"(?<!!)\[([^\]]+)\]\(([^)\s]+(?:\s+[^)]*)?)\)")
FILE_URI_MD_RE = re.compile(r"\[([^\]]+)\]\(file:///home/zhu/[^)\s]+(?:\s+[^)]*)?\)")
RAW_LOCAL_PATH_RE = re.compile(r"/home/zhu/(?:讲义_tikz|讲义)/")
RAW_HOME_DIR_RE = re.compile(r"/home/zhu/(?:Downloads|PDF书库|Books|Documents|Projects|knowledge)/")


def write_if_changed(path: Path, data: bytes) -> bool:
    if path.is_file() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def strip_md_emphasis_outside_math(title: str) -> str:
    parts = re.split(r"(\$[^$\n]+\$|\\\(.+?\\\))", title)
    out = []
    for i, part in enumerate(parts):
        if i % 2 == 1:
            out.append(part)
        else:
            out.append(re.sub(r"[`*_]", "", part))
    return "".join(out).strip()


def extract_h1_from_md(md_path: Path) -> str | None:
    if not md_path.is_file():
        return None
    text = md_path.read_text(encoding="utf-8", errors="ignore")
    for line in text.splitlines()[:30]:
        s = line.strip()
        if s.startswith("# "):
            return strip_md_emphasis_outside_math(s[2:].strip())
    return None


def protect_code_spans(text: str):
    saved: list[str] = []

    def stash(m):
        idx = len(saved)
        saved.append(m.group(0))
        return f"ZXPATCHCODE{idx}XZ"

    s = FENCE_RE.sub(stash, text)
    s = INLINE_CODE_RE.sub(stash, s)
    return s, saved


def restore_code_spans(text: str, saved: list[str]) -> str:
    return re.sub(r"ZXPATCHCODE(\d+)XZ", lambda m: saved[int(m.group(1))], text)


def parse_svg_dims(svg_text: str) -> tuple[int, int]:
    vb = re.search(r'viewBox\s*=\s*["\']\s*[-+]?[\d.]+\s+[-+]?[\d.]+\s+([\d.]+)\s+([\d.]+)', svg_text)
    if vb:
        try:
            return max(1, round(float(vb.group(1)))), max(1, round(float(vb.group(2))))
        except ValueError:
            pass
    wm = re.search(r'\bwidth\s*=\s*["\']([\d.]+)', svg_text)
    hm = re.search(r'\bheight\s*=\s*["\']([\d.]+)', svg_text)
    if wm and hm:
        try:
            return max(1, round(float(wm.group(1)))), max(1, round(float(hm.group(2))))
        except ValueError:
            pass
    return 0, 0


def minify_svgs() -> tuple[int, int, int]:
    svg_files = sorted((SITE_DIR / "assets").rglob("*.svg"))
    minified = 0
    saved_bytes = 0
    for fp in svg_files:
        raw = fp.read_text(encoding="utf-8", errors="ignore")
        old_len = len(raw.encode("utf-8"))
        s = re.sub(r"<!--[\s\S]*?-->", "", raw)
        s = re.sub(r">\s+<", "><", s)

        def round_d(m):
            d_val = re.sub(r"(-?\d+\.\d{2})\d+", r"\1", m.group(2))
            d_val = re.sub(r"\s+", " ", d_val).strip()
            return f'{m.group(1)}"{d_val}"'

        cand = re.sub(r'(\bd\s*=\s*)["\']([^"\']+)["\']', round_d, s)
        chosen = None
        for attempt in (cand, s):
            try:
                ET.fromstring(attempt.encode("utf-8"))
                chosen = attempt
                break
            except ET.ParseError:
                continue
        if chosen is not None:
            new_bytes = chosen.encode("utf-8")
            if len(new_bytes) < old_len:
                if write_if_changed(fp, new_bytes):
                    minified += 1
                    saved_bytes += old_len - len(new_bytes)
    return len(svg_files), minified, saved_bytes


def get_asset_dims(rel_url: str, cache: dict[str, tuple[int, int]]) -> tuple[int, int]:
    if rel_url in cache:
        return cache[rel_url]
    fp = SITE_DIR / rel_url
    dims = (0, 0)
    if fp.is_file():
        ext = fp.suffix.lower()
        try:
            if ext == ".svg":
                dims = parse_svg_dims(fp.read_text(encoding="utf-8", errors="ignore"))
            elif ext in (".webp", ".png", ".jpg", ".jpeg", ".gif"):
                with Image.open(fp) as im:
                    dims = im.size
        except Exception:
            dims = (0, 0)
    cache[rel_url] = dims
    return dims


def fix_catalog_titles_and_build_lookups(ed_name: str, cat_path: Path, idx_path: Path, chunk_dir: Path):
    cat = json.loads(cat_path.read_text(encoding="utf-8"))
    fixed_titles = 0
    by_course_name: dict[tuple[str, str], str] = {}
    by_course_stem: dict[tuple[str, str], str] = {}
    by_subj_name: dict[tuple[str, str], str] = {}
    by_subj_stem: dict[tuple[str, str], str] = {}
    doc_context: dict[str, tuple[str, str]] = {}
    title_by_id: dict[str, str] = {}

    for s in cat.get("subjects", []):
        sid = s["id"]
        for c in s.get("courses", []):
            cid = c["id"]
            for t in c.get("tracks", []):
                for d in t.get("docs", []):
                    did = d["id"]
                    frel = d.get("file") or ""
                    oname = d.get("origName") or ""
                    if frel:
                        doc_context[frel] = (sid, cid)
                        new_title = extract_h1_from_md(SITE_DIR / frel)
                        if new_title and new_title != d.get("title"):
                            # Only update if underscore/math was mangled or emphasis stripped
                            if ("$" in new_title and new_title != d.get("title")) or ("_" in new_title and "_" not in (d.get("title") or "")):
                                d["title"] = new_title
                                title_by_id[did] = new_title
                                fixed_titles += 1
                    if oname:
                        stem = Path(oname).stem
                        by_course_name.setdefault((cid, oname), did)
                        by_course_stem.setdefault((cid, stem), did)
                        by_subj_name.setdefault((sid, oname), did)
                        by_subj_stem.setdefault((sid, stem), did)

    if fixed_titles:
        write_if_changed(cat_path, json.dumps(cat, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        for s in cat.get("subjects", []):
            ch_file = chunk_dir / f"{s['id']}.json"
            if ch_file.is_file():
                write_if_changed(ch_file, json.dumps(s, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        if idx_path.is_file():
            idx_data = json.loads(idx_path.read_text(encoding="utf-8"))
            for s in idx_data.get("subjects", []):
                for c in s.get("courses", []):
                    for t in c.get("tracks", []):
                        for d in t.get("docs", []):
                            if d.get("id") in title_by_id:
                                d["title"] = title_by_id[d["id"]]
            write_if_changed(idx_path, json.dumps(idx_data, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))

    return cat, fixed_titles, by_course_name, by_course_stem, by_subj_name, by_subj_stem, doc_context


def patch_markdown_dir(content_rel: str, lookups: tuple, dims_cache: dict):
    by_course_name, by_course_stem, by_subj_name, by_subj_stem, doc_context = lookups
    base_dir = SITE_DIR / content_rel
    files_changed = 0
    links_fixed = 0
    leaks_scrubbed = 0
    dims_added = 0

    for md_path in sorted(base_dir.rglob("*.md")):
        frel = md_path.relative_to(SITE_DIR).as_posix()
        sid, cid = doc_context.get(frel, ("", ""))
        raw = md_path.read_text(encoding="utf-8", errors="ignore")
        masked, saved = protect_code_spans(raw)

        def repl_link(m):
            nonlocal links_fixed
            label, inner = m.group(1), m.group(2)
            m_split = re.match(r'^(\S+)(\s+.*)?$', inner.strip())
            if not m_split:
                return m.group(0)
            raw_url, rest = m_split.group(1), m_split.group(2) or ""
            if raw_url.startswith(("http://", "https://", "data:", "#", "/")):
                return m.group(0)
            base_part = raw_url.split("#", 1)[0].split("?", 1)[0]
            if not base_part.lower().endswith(".md"):
                return m.group(0)
            fname = unquote(Path(base_part).name)
            stem = Path(fname).stem
            target_id = (
                by_course_name.get((cid, fname))
                or by_course_stem.get((cid, stem))
                or by_subj_name.get((sid, fname))
                or by_subj_stem.get((sid, stem))
            )
            if not target_id:
                return m.group(0)
            links_fixed += 1
            return f"[{label}](#read/{target_id}{rest})"

        masked2 = LINK_MD_RE.sub(repl_link, masked)

        def repl_img_dims(m):
            nonlocal dims_added
            prefix, inner, suffix = m.group(1), m.group(2), m.group(3)
            m_split = re.match(r'^(\S+)(\s+.*)?$', inner.strip())
            if not m_split:
                return m.group(0)
            url, rest = m_split.group(1), m_split.group(2) or ""
            if url.startswith("assets/") and "#dims=" not in url:
                w, h = get_asset_dims(url, dims_cache)
                if w > 0 and h > 0:
                    dims_added += 1
                    url = f"{url}#dims={w}x{h}"
            return f"{prefix}{url}{rest}{suffix}"

        masked2 = IMG_MD_RE.sub(repl_img_dims, masked2)
        restored = restore_code_spans(masked2, saved)
        # Scrub local path leakage inside inline backticks too (protecting only fenced code blocks)
        fenced: list[str] = []
        s_clean = FENCE_RE.sub(lambda m: f"ZXPATCHFENCE{(fenced.append(m.group(0)) or len(fenced) - 1)}XZ", restored)
        s_clean, n1 = FILE_URI_MD_RE.subn(r"\1", s_clean)
        s_clean, n2 = RAW_LOCAL_PATH_RE.subn("讲义/", s_clean)
        s_clean, n3 = RAW_HOME_DIR_RE.subn("~/", s_clean)
        leaks_scrubbed += n1 + n2 + n3
        final_text = re.sub(r"ZXPATCHFENCE(\d+)XZ", lambda m: fenced[int(m.group(1))], s_clean)
        if final_text != raw:
            if write_if_changed(md_path, final_text.encode("utf-8")):
                files_changed += 1

    return files_changed, links_fixed, leaks_scrubbed, dims_added


def clean_dead_files() -> tuple[int, int]:
    dead_files = [
        SITE_DIR / "webb-deep-field.jpg",
        SITE_DIR / "sky.js",
        SITE_DIR / "sky.js.gz",
        SITE_DIR / "vendor" / "common.js",
        SITE_DIR / "vendor" / "common.js.gz",
        SITE_DIR / "fonts" / "inter-latin-wght-normal.woff2",
        SITE_DIR / "fonts" / "big-shoulders-display-latin-500-normal.woff2",
        SITE_DIR / "fonts" / "big-shoulders-display-latin-700-normal.woff2",
        SITE_DIR / "fonts" / "big-shoulders-display-latin-800-normal.woff2",
    ]
    if (DATA_DIR / "scenes.json").is_file() and (DATA_DIR / "scenes" / "s1.json").is_file():
        dead_files.append(SITE_DIR / "assets" / "english-36" / "scenes" / "scenes.json")

    removed = 0
    freed = 0
    for fp in dead_files:
        if fp.is_file():
            freed += fp.stat().st_size
            fp.unlink()
            removed += 1

    # Prune unreferenced 2-hex assets
    refs = set()
    asset_pat = re.compile(r"assets/[0-9a-f]{2}/[0-9a-f]{16}\.[a-z]+")
    for folder in (SITE_DIR / "content", SITE_DIR / "content-tikz"):
        if folder.is_dir():
            for md in folder.rglob("*.md"):
                for m in asset_pat.findall(md.read_text(encoding="utf-8", errors="ignore")):
                    refs.add(m)
    assets_dir = SITE_DIR / "assets"
    if assets_dir.is_dir():
        for sub in assets_dir.iterdir():
            if sub.is_dir() and len(sub.name) == 2:
                for fp in sub.iterdir():
                    if fp.is_file():
                        rel = fp.relative_to(SITE_DIR).as_posix()
                        if rel not in refs:
                            freed += fp.stat().st_size
                            fp.unlink()
                            removed += 1
                try:
                    sub.rmdir()
                except OSError:
                    pass
    return removed, freed


def emit_seo(cat: dict):
    base = PUBLIC_URL.rstrip("/") + "/"
    write_if_changed(SITE_DIR / "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {base}sitemap.xml\n".encode("utf-8"))
    urls = [base]
    for s in cat.get("subjects", []):
        urls.append(f"{base}#subject/{s['id']}")
        for c in s.get("courses", []):
            urls.append(f"{base}#course/{c['id']}")
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    urlset = "\n".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>" for u in urls)
    sitemap = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urlset}\n</urlset>\n'
    write_if_changed(SITE_DIR / "sitemap.xml", sitemap.encode("utf-8"))


def main():
    svg_total, svg_min, svg_saved = minify_svgs()
    print(f"[patch] SVGs: total={svg_total}, minified={svg_min}, saved={svg_saved/1024:.1f} KB")

    dims_cache: dict[str, tuple[int, int]] = {}
    editions = [
        ("orig", "content", DATA_DIR / "catalog.json", DATA_DIR / "catalog-index.json", DATA_DIR / "catalog" / "orig"),
        ("tikz", "content-tikz", DATA_DIR / "catalog-tikz.json", DATA_DIR / "catalog-tikz-index.json", DATA_DIR / "catalog" / "tikz"),
    ]
    orig_cat = None
    for ed, content_rel, cat_p, idx_p, ch_dir in editions:
        if not cat_p.is_file():
            continue
        cat, fixed_t, *lookups = fix_catalog_titles_and_build_lookups(ed, cat_p, idx_p, ch_dir)
        if ed == "orig":
            orig_cat = cat
        fc, lf, ls, da = patch_markdown_dir(content_rel, tuple(lookups), dims_cache)
        print(f"[patch:{ed}] fixed_titles={fixed_t} | md_updated={fc} | md_links_fixed={lf} | leaks_scrubbed={ls} | dims_added={da}")

    rem_cnt, rem_bytes = clean_dead_files()
    print(f"[patch] Cleaned {rem_cnt} dead/orphan file(s), freed {rem_bytes/1024:.1f} KB")

    if orig_cat:
        emit_seo(orig_cat)
        print("[patch] Wrote site/robots.txt and site/sitemap.xml")


if __name__ == "__main__":
    main()
