#!/usr/bin/env python3
"""
Build the native static lecture site from /home/zhu/讲义 into site/.
- Categorizes all 8 disciplines -> courses -> tracks (正文 / 上册 / 下册 / 习题课 / Lab) -> chapters.
- Copies Markdown files (excluding PDFs, raw materials, manifests/scratch) and rewrites image links.
- Deduplicates and optimizes referenced images to WebP in parallel across CPU cores.
- Emits data/catalog.json for the native SPA frontend.
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import unquote

from PIL import Image, ImageOps

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_ORIG_ROOT = Path("/home/zhu/讲义")
DEFAULT_TIKZ_ROOT = Path("/home/zhu/讲义_tikz")
DEFAULT_INBOX_ROOT = ROOT_DIR / "lectures-inbox"
OUT_ROOT = ROOT_DIR / "site"
ASSETS_DIR = OUT_ROOT / "assets"
DATA_DIR = OUT_ROOT / "data"
AUDIO_OUT_DIR = OUT_ROOT / "audio"
PDF_OUT_DIR = OUT_ROOT / "pdfs"
IMG_CACHE_PATH = ROOT_DIR / ".cache" / "img_hash_cache.json"
DEFAULT_PUBLIC_URL = "https://zhujunfeng.top/lectures/"

EXCLUDED_DIRS = {
    "素材", "素材切片", "raw", "build", "__pycache__", ".git", "node_modules",
    "third_party", "labs", "lab", "starter", "solution", "worktrees",
    ".obsidian", ".venv", "venv", "subtitles",
    "tikz", "_tikz_pipeline", "images_orig", "caltech_notes",
}
EXCLUDED_MD_NAMES = {
    "manifest.md", "figure_manifest.md", "README.md",
    "00-下载清单与缺失原著目录对照.md", "00-素材清洗进度与索引.md",
}

SUBJECT_META = [
    {
        "dir": "CS_EECS",
        "id": "cs-eecs",
        "label": "CS & EECS",
        "short": "CS/EECS",
        "icon": "cpu",
        "description": "从编程抽象、计算机系统底层架构、理论数理基础，到软件系统、人工智能与电子硬件。",
    },
    {
        "dir": "数学",
        "id": "math",
        "label": "数学",
        "short": "数学",
        "icon": "sigma",
        "description": "数学分析、高等代数、常微分方程、概率论、复分析、实分析、微分几何、微分流形、黎曼几何、拓扑、近世代数、图论与组合数学。",
    },
    {
        "dir": "物理",
        "id": "physics",
        "label": "物理",
        "short": "物理",
        "icon": "atom",
        "description": "力学、振动与波、热学、电磁学、光学、数理方法、群论与四大力学（理论力学、电动力学、统计物理、量子力学）。",
    },
    {
        "dir": "化学",
        "id": "chemistry",
        "label": "化学",
        "short": "化学",
        "icon": "flask",
        "description": "物理化学、分子光谱、波谱分析、化工原理、有机合成注疏、仪器分析与现代分析方法。",
    },
    {
        "dir": "生物",
        "id": "biology",
        "label": "生命科学",
        "short": "生物",
        "icon": "dna",
        "description": "生物化学、细胞生物学、分子生物学与遗传学核心讲义。",
    },
    {
        "dir": "经济学",
        "id": "economics",
        "label": "经济学",
        "short": "经济学",
        "icon": "chart",
        "description": "中级微观经济学、中级宏观经济学与现代计量经济学因果推断。",
    },
    {
        "dir": "人文社科",
        "id": "humanities",
        "label": "人文社科",
        "short": "人文社科",
        "icon": "globe",
        "description": "18 卷深度自学阅读向精读专著体系：方法论与现代社会科学（01–06）、世界文明与制度史（07–12）、哲学、六大艺术与跨学科汇流（13–18）。",
    },
    {
        "dir": "高考作文通识大讲义",
        "id": "essay",
        "label": "写作与思辨",
        "short": "写作",
        "icon": "feather",
        "description": "立骨、铸魂、填肉赋灵、成文决胜四卷及古诗文母题映射附录。",
    },
    {
        "dir": "英语",
        "id": "english",
        "label": "英语",
        "short": "英语",
        "icon": "headphones",
        "description": "跟随《子午线三部曲》，从校园学术交流到海外生活与职场，再进入调查、听证与公共表达。每讲配有双语精读、跟读、广播剧和口语练习。",
    },
]

# Keep existing chapter links and saved playback valid when a season is renamed.
ENGLISH_COURSE_ROUTES = {
    "academic-english-36": "english-01-a98e41",
    "meridian-year-abroad-24": "english-02-e8c99c",
    "meridian-deep-water-24": "english-03-9feff8",
    "meridian-field-notes-16": "english-04-fn16",
    "meridian-after-hours-8": "english-05-ah08",
}

# Natural sort key supporting Chinese numerals and numbers like 4C.10, 第01章, 1.2-II
CN_NUM = {"零": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}
ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5}

def natural_key(s: str):
    parts = re.split(r"(\d+)", s)
    out = []
    for p in parts:
        if p.isdigit():
            out.append((0, int(p), ""))
        else:
            # Handle 第一卷 / 第二卷 / 附录一
            m = re.search(r"(?:第|附录)([一二三四五六七八九十])", p)
            if m and m.group(1) in CN_NUM:
                out.append((1, CN_NUM[m.group(1)], p))
            else:
                out.append((2, 0, p))
    return out

def slug_hash(text: str, length: int = 8) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:length]

def strip_md_emphasis_outside_math(title: str) -> str:
    parts = re.split(r"(\$[^$\n]+\$|\\\(.+?\\\))", title)
    out = []
    for i, part in enumerate(parts):
        if i % 2 == 1:
            out.append(part)
        else:
            out.append(re.sub(r"[`*_]", "", part))
    return "".join(out).strip()

def _clean_md_cell(val: Any) -> str:
    return re.sub(r"\s+", " ", str(val or "").replace("|", "\\|")).strip()


def distill_english_after_class_notes(raw_md: str, ch_meta: dict, md_path: Path) -> str:
    """Distill full 8-lesson English lecture.md into crisp After-Class Notes (课后笔记)."""
    m_h1 = re.search(r"^#\s+(.+)$", raw_md, re.M)
    h1_title = m_h1.group(1).strip() if m_h1 else md_path.stem

    parts: list[str] = [f"# {h1_title}\n"]

    # Compact 3-line After-Class Notes Banner
    scen_zh = ch_meta.get("scenarioZh") or ch_meta.get("scenarioEn") or ""
    skill_zh = ch_meta.get("speakingSkillZh") or ch_meta.get("speakingSkillEn") or ""
    cefr = ch_meta.get("cefr") or ""
    m_event = re.search(r"^- \*\*本集核心事件\*\*[：:]\s*(.+)$", raw_md, re.M)

    lead_lines = ["> **📌 课后速查笔记（After-Class Notes）**"]
    if cefr or scen_zh:
        meta_bits = []
        if cefr:
            meta_bits.append(f"**CEFR {cefr}**")
        if scen_zh:
            meta_bits.append(f"**场景**：{scen_zh}")
        lead_lines.append("> - " + " ｜ ".join(meta_bits))
    if skill_zh:
        lead_lines.append(f"> - **核心能力**：{skill_zh}")
    if m_event:
        ev_txt = re.sub(r"\s+", " ", m_event.group(1)).strip()
        if len(ev_txt) > 180:
            ev_txt = ev_txt[:177].rstrip("，。；;,. ") + "…"
        lead_lines.append(f"> - **剧情线**：{ev_txt}")
    lead_lines.append(
        "> - **精讲联动**：上方 **`01B 词源精讲`**（按词根家族串讲本讲高阶词）与 **`03B 全讲精讲`**（精读、韵律、剧集拉片、句型与盲盒）已全量覆盖；"
        "本页浓缩为课后笔记（[📚 前往 12 大主题词库按词根复习 ↗](#english/lexicon)）。"
    )
    parts.append("\n".join(lead_lines))

    # Section 1: Preserve Part 6A Speaking Mind-Map verbatim (SVG or ASCII)
    m_p6 = re.search(r"^##\s+Part\s*6[^\n]*\n(.*?)(?=\n##\s+Part\s*7|\Z)", raw_md, re.M | re.S)
    if m_p6:
        p6_body = m_p6.group(1)
        m_mm = re.search(r"^###\s+[^\n]+\n(.*?)(?=\n###\s+|\Z)", p6_body, re.M | re.S)
        mm_content = (m_mm.group(1) if m_mm else p6_body).strip()
        mm_content = re.sub(r"\n---\s*$", "", mm_content).strip()
        if mm_content:
            parts.append("## 🧭 口语逻辑思维导图\n\n" + mm_content)

    # Section 2: 24-30 Word Vocabulary & Etymology Table (or Part 2 fallback)
    etym_path = md_path.parent / "vocab_etymology.json"
    etym_rows = []
    if etym_path.is_file():
        try:
            raw_et = json.loads(etym_path.read_text(encoding="utf-8"))
            if isinstance(raw_et, list) and raw_et:
                etym_rows = raw_et
        except Exception:
            etym_rows = []

    if etym_rows:
        tier_cn = {"core": "核心", "inline": "随文", "advanced": "进阶"}
        tbl = [
            f"## 📘 全景词汇与词源笔记（{len(etym_rows)} 词）\n",
            "> 已同步接入上方 **01B 词源精讲** 音频时间戳与 **12 大主题词库**；悬停或点击高亮词即可查看词根词缀并跳听晓彤精讲。\n",
            "| # | 词汇 & 音标 | 词根词缀与同根家族 | 语用释义与搭配 | 场景例句 |",
            "| :-: | :--- | :--- | :--- | :--- |",
        ]
        for idx, item in enumerate(etym_rows, 1):
            w = _clean_md_cell(item.get("word"))
            pos = _clean_md_cell(item.get("pos"))
            ipa = _clean_md_cell(item.get("ipa")).strip("/")
            tier = tier_cn.get(str(item.get("tier") or "inline"), "核心")
            proot = _clean_md_cell(item.get("primary_root"))
            brk = _clean_md_cell(item.get("root_breakdown"))
            et_zh = _clean_md_cell(item.get("etymology_zh"))
            cogs = ", ".join(_clean_md_cell(c) for c in (item.get("cognates") or []) if _clean_md_cell(c))
            zh = _clean_md_cell(item.get("meaning_zh"))
            col = _clean_md_cell(item.get("collocations"))
            ex = _clean_md_cell(item.get("example_en"))

            c1 = f"**{w}**" + (f" (*{pos}*)" if pos else "") + f" `{tier}`" + (f"<br>`/{ipa}/`" if ipa else "")
            c2_bits = []
            root_tag = f"**[词根 {proot}]** " if proot and proot not in ("native-en", "proper-noun", "onomatopoeia") else ""
            if brk or root_tag:
                c2_bits.append(f"{root_tag}`{brk}`" if brk else root_tag.strip())
            if et_zh:
                c2_bits.append(et_zh)
            if cogs:
                c2_bits.append(f"*同根*：{cogs}")
            c2 = "<br>".join(c2_bits) or "—"
            c3 = zh + (f"<br>*搭配*：{col}" if col else "")
            tbl.append(f"| {idx} | {c1} | {c2} | {c3} | {ex} |")
        parts.append("\n".join(tbl))
    else:
        m_p2 = re.search(r"^##\s+Part\s*2[^\n]*\n(.*?)(?=\n---\s*\n##\s+Part\s*3|\n##\s+Part\s*3|\Z)", raw_md, re.M | re.S)
        if m_p2:
            p2_body = re.sub(r"\n---\s*$", "", m_p2.group(1)).strip()
            parts.append("## 📘 核心词汇速查\n\n" + p2_body)

    # Section 3: Pragmatic / Subtext Decodings + Pocket Drills Table
    sec3_chunks: list[str] = []
    m_prag = re.search(
        r"^###\s+(?:潜台词|黑话|语用)[^\n]*\n(.*?)(?=\n---\s*\n|\n##\s+Part\s*5|\Z)",
        raw_md,
        re.M | re.S,
    )
    if m_prag:
        sec3_chunks.append("### 潜台词与语用解码\n\n" + m_prag.group(1).strip())
    else:
        m_pros = re.search(
            r"^###\s+语音与韵律精讲[^\n]*\n(.*?)(?=\n####\s|\n---\s*\n|\n##\s+Part\s*4|\Z)",
            raw_md,
            re.M | re.S,
        )
        if m_pros:
            sec3_chunks.append("### 语音与韵律要点\n\n" + m_pros.group(1).strip())

    m_p5 = re.search(r"^##\s+Part\s*5[^\n]*\n(.*?)(?=\n---\s*\n##\s+Part\s*6|\n##\s+Part\s*6|\Z)", raw_md, re.M | re.S)
    if m_p5:
        tbl_lines = [ln for ln in m_p5.group(1).splitlines() if ln.strip().startswith("|")]
        if len(tbl_lines) >= 3:
            sec3_chunks.append("### 高频口袋句型（`D01`–`D12`）\n\n" + "\n".join(tbl_lines))

    if sec3_chunks:
        parts.append("## 💡 语用解码与高频口袋句型\n\n" + "\n\n".join(sec3_chunks))

    # Section 4: Folded Listening Cloze Self-Check
    m_cloze = re.search(
        r"^###\s+(?:A\.\s+)?Listening\s+Cloze[^\n]*\n(.*?)(?=\n###\s+(?:B\.|Full Transcript)|\Z)",
        raw_md,
        re.M | re.S,
    )
    m_key = re.search(
        r"^####\s+Cloze\s+Answer\s+Key[^\n]*\n(.*?)(?=\n###\s|\n---\s*\n|\n##\s|\Z)",
        raw_md,
        re.M | re.S,
    )
    if m_cloze:
        cloze_inner = m_cloze.group(1).strip()
        if m_key:
            cloze_inner += "\n\n#### 参考答案（Cloze Answer Key）\n\n" + m_key.group(1).strip()
        parts.append(
            "## 🎧 课后盲听自测（折叠）\n\n"
            "<details class=\"afterclass-fold\">\n"
            "<summary>🎧 展开本讲盲听填空自测与参考答案</summary>\n\n"
            + cloze_inner
            + "\n\n</details>"
        )

    return "\n\n---\n\n".join(parts).strip() + "\n"


def extract_md_meta(path: Path):
    text = path.read_text(encoding="utf-8", errors="ignore")
    title = None
    for line in text.splitlines()[:30]:
        s = line.strip()
        if s.startswith("# "):
            title = strip_md_emphasis_outside_math(s[2:].strip())
            break
    if not title:
        title = path.stem
    # reading minutes estimate: ~450 Chinese chars or ~220 English words per minute
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    words = len(re.findall(r"[A-Za-z0-9_]+", text))
    minutes = max(1, round(cjk / 450 + words / 220))
    return text, title, minutes

def parse_chapter_num(stem: str):
    m = re.match(r"^(\d+(?:\.\d+)*(?:-[IVX]+)?)[-_.\s]+(.+)$", stem)
    if m:
        return m.group(1), m.group(2)
    m2 = re.match(r"^第(\d+)章[-_.\s]*(.*)$", stem)
    if m2:
        return m2.group(1).zfill(2), m2.group(2) or stem
    m3 = re.match(r"^(附录[一二三四五六七八九十\d]+)[-_.\s]*(.*)$", stem)
    if m3:
        return m3.group(1), m3.group(2) or stem
    return "", stem

def classify_aux_doc(md_path: Path | None, is_overview: bool = False) -> tuple[bool, str]:
    """Identify auxiliary/meta files (preface, design doc, glossary, overview) and their short display label."""
    if is_overview:
        return True, "总纲"
    if md_path is None:
        return False, ""
    stem = md_path.stem
    if stem == "00-前言":
        return True, "前言"
    if stem == "00-教材设计":
        return True, "设计"
    if stem == "术语表":
        return True, "术语"
    if stem.startswith(("00-总纲", "00-课程体系")):
        return True, "总纲"
    if stem.startswith("99-全书总索引"):
        return True, "总索引"
    if re.match(r"^00[-_.\s]", stem):
        return True, "00"
    return False, ""

def list_mds_in_dir(d: Path):
    if not d.is_dir():
        return []
    mds = [
        p for p in d.iterdir()
        if p.is_file() and p.suffix.lower() == ".md" and p.name not in EXCLUDED_MD_NAMES
    ]
    mds.sort(key=lambda p: natural_key(p.name))
    return mds

def link_or_copy(src: Path, dst: Path) -> None:
    """Hardlink on same filesystem (saves /home disk space), fallback to copy2."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() or dst.is_symlink():
        try:
            if dst.stat().st_ino == src.stat().st_ino and dst.stat().st_dev == src.stat().st_dev:
                return
        except OSError:
            pass
        dst.unlink()
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


STEREO_AUDIO_STEMS = {
    "scene_dialogue",
    "reading_a",
    "reading_b",
    "episode_intro",
    "episode_outro",
}


def encode_mp3_to_webm(src_mp3: Path, dst_webm: Path) -> Path:
    """Transcode a chapter MP3 master to seekable WebM Opus if missing or stale."""
    dst_webm.parent.mkdir(parents=True, exist_ok=True)
    src_st = src_mp3.stat()
    if (
        dst_webm.is_file()
        and dst_webm.stat().st_size > 1000
        and dst_webm.stat().st_mtime_ns == src_st.st_mtime_ns
    ):
        return dst_webm

    tmp = dst_webm.with_suffix(".tmp.webm")
    if src_mp3.stem in STEREO_AUDIO_STEMS:
        cmd = [
            "ffmpeg", "-y", "-v", "error", "-i", str(src_mp3),
            "-c:a", "libopus", "-b:a", "32k", "-vbr", "on",
            "-compression_level", "10", "-application", "audio",
            "-f", "webm", "-cues_to_front", "1", str(tmp),
        ]
    else:
        cmd = [
            "ffmpeg", "-y", "-v", "error", "-i", str(src_mp3),
            "-c:a", "libopus", "-b:a", "24k", "-vbr", "on",
            "-compression_level", "10", "-application", "voip", "-ac", "1",
            "-f", "webm", "-cues_to_front", "1", str(tmp),
        ]
    try:
        subprocess.run(cmd, check=True)
        if not tmp.is_file() or tmp.stat().st_size <= 1000:
            raise RuntimeError(f"Encoded WebM too small or missing: {tmp}")
        os.replace(tmp, dst_webm)
        os.utime(dst_webm, ns=(src_st.st_atime_ns, src_st.st_mtime_ns))
    finally:
        if tmp.exists():
            tmp.unlink()
    return dst_webm


def _rewrite_manifest_mp3_to_webm(obj: Any) -> Any:
    """Recursively rewrite string values under 'file' keys from .mp3 to .webm."""
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k == "file" and isinstance(v, str) and v.lower().endswith(".mp3"):
                out[k] = v[:-4] + ".webm"
            else:
                out[k] = _rewrite_manifest_mp3_to_webm(v)
        return out
    if isinstance(obj, list):
        return [_rewrite_manifest_mp3_to_webm(item) for item in obj]
    return obj


def sync_english_audio_dir(src_audio_dir: Path, chapter_id: str, audio_slug: str = "english-36"):
    """Transcode audio/chXX/*.mp3 + qa_box/*.mp3 to WebM Opus and rewrite audio_manifest.json in site/audio/."""
    manifest_src = src_audio_dir / "audio_manifest.json"
    if not manifest_src.is_file():
        return None
    dst_dir = AUDIO_OUT_DIR / audio_slug / chapter_id
    dst_dir.mkdir(parents=True, exist_ok=True)

    # Remove any stale .mp3 files in site destination
    for old_mp3 in dst_dir.rglob("*.mp3"):
        if old_mp3.is_file() or old_mp3.is_symlink():
            old_mp3.unlink()

    mp3_sources: list[tuple[Path, Path]] = []
    for fp in src_audio_dir.rglob("*"):
        if not fp.is_file():
            continue
        if fp.suffix.lower() == ".mp3":
            rel = fp.relative_to(src_audio_dir).with_suffix(".webm")
            mp3_sources.append((fp, dst_dir / rel))

    if mp3_sources:
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as pool:
            futs = [pool.submit(encode_mp3_to_webm, s, d) for s, d in mp3_sources]
            for fut in concurrent.futures.as_completed(futs):
                fut.result()

    try:
        adata = json.loads(manifest_src.read_text(encoding="utf-8"))
    except Exception:
        return None

    webm_files = [p for p in dst_dir.rglob("*.webm") if p.is_file()]
    total_dur = float(adata.get("total_duration_s") or 0)
    total_bytes = sum(p.stat().st_size for p in webm_files)

    adata = _rewrite_manifest_mp3_to_webm(adata)
    adata["total_size_bytes"] = total_bytes
    manifest_dst = dst_dir / "audio_manifest.json"
    manifest_dst.write_text(json.dumps(adata, ensure_ascii=False, indent=2), encoding="utf-8")

    return {
        "audioManifest": f"audio/{audio_slug}/{chapter_id}/audio_manifest.json",
        "audioReady": len(webm_files) > 0,
        "audioDurationS": round(total_dur, 1),
        "audioTrackCount": len(webm_files),
        "audioSizeBytes": total_bytes,
    }


def sync_english_pdf(src_pdf: Path, rel_under_english: str):
    if not src_pdf.is_file():
        return None, 0
    rel_url = f"pdfs/english-36/{rel_under_english}"
    dst = OUT_ROOT / rel_url
    link_or_copy(src_pdf, dst)
    return rel_url, src_pdf.stat().st_size


def validate_source_mounts(src_root: Path, allow_partial: bool = False) -> list[str]:
    """Verify all expected subject directories exist and are readable (catches unmounted GVFS SFTP)."""
    issues: list[str] = []
    for smeta in SUBJECT_META:
        dname = smeta["dir"]
        target = (src_root / "人文社科_体系版") if dname == "人文社科" else (src_root / dname)
        if dname == "人文社科" and not target.exists() and src_root != DEFAULT_ORIG_ROOT:
            fb = DEFAULT_ORIG_ROOT / "人文社科_体系版"
            if fb.exists():
                target = fb
        elif dname == "英语" and not target.exists() and src_root != DEFAULT_ORIG_ROOT:
            fb = DEFAULT_ORIG_ROOT / "英语"
            if fb.exists():
                target = fb
        if target.is_symlink() and not target.exists():
            issues.append(f"{dname} (broken symlink -> {os.readlink(target)})")
        elif not target.is_dir():
            issues.append(f"{dname} (missing directory: {target})")
        else:
            try:
                has_entries = any(target.iterdir())
                if not has_entries:
                    issues.append(f"{dname} (empty directory: {target})")
            except OSError as e:
                issues.append(f"{dname} (unreadable: {e})")
    if issues and not allow_partial:
        print("ERROR: Source mount / subject validation failed! Refusing to build partial site:", file=sys.stderr)
        for iss in issues:
            print(f"  - {iss}", file=sys.stderr)
        print("Hint: Remount source SFTP/GVFS first, or pass --allow-partial for local-only testing.", file=sys.stderr)
        sys.exit(2)
    return issues


def merge_inbox_courses(smeta: dict, courses: list[dict], inbox_root: Path | None, sdir: Path):
    """Merge GitHub-submitted courses/chapters from lectures-inbox/<subject_dir|id>/."""
    if not inbox_root or not inbox_root.is_dir():
        return
    inbox_sdir = None
    for cand_name in (smeta["dir"], smeta["id"]):
        cand = inbox_root / cand_name
        if cand.is_dir():
            inbox_sdir = cand
            break
    if not inbox_sdir:
        return

    by_name = {c["name"]: c for c in courses}
    for cdir in sorted([d for d in inbox_sdir.iterdir() if d.is_dir() and d.name not in EXCLUDED_DIRS], key=lambda p: natural_key(p.name)):
        direct = list_mds_in_dir(cdir)
        tracks_to_add = []
        if direct:
            tracks_to_add.append({"name": "正文", "files": direct, "base_dirs": [cdir, cdir / "images", inbox_sdir, sdir]})
        for sub in sorted([v for v in cdir.iterdir() if v.is_dir() and v.name not in EXCLUDED_DIRS and v.name != "images"], key=lambda p: natural_key(p.name)):
            smds = list_mds_in_dir(sub)
            if smds:
                tracks_to_add.append({"name": sub.name, "files": smds, "base_dirs": [sub, sub / "images", cdir, cdir / "images", inbox_sdir, sdir]})
        if not tracks_to_add:
            continue
        if cdir.name in by_name:
            existing_course = by_name[cdir.name]
            existing_tracks = {t["name"]: t for t in existing_course["tracks"]}
            for tr in tracks_to_add:
                if tr["name"] in existing_tracks:
                    ex_tr = existing_tracks[tr["name"]]
                    ex_names = {p.name for p in ex_tr["files"] if isinstance(p, Path)}
                    for f in tr["files"]:
                        if f.name not in ex_names:
                            ex_tr["files"].append(f)
                    ex_tr["base_dirs"] = list(dict.fromkeys([*tr["base_dirs"], *ex_tr["base_dirs"]]))
                else:
                    existing_course["tracks"].append(tr)
        else:
            courses.append({
                "name": cdir.name,
                "code": "",
                "stage": "GitHub 新增讲义",
                "tracks": tracks_to_add,
            })


def collect_courses(src_root: Path, inbox_root: Path | None = None):
    """Return structured list of subjects -> courses -> tracks -> chapters (source Paths or rich dicts)."""
    subjects_out = []

    for smeta in SUBJECT_META:
        sdir = src_root / smeta["dir"]
        has_inbox = bool(inbox_root and any((inbox_root / c).is_dir() for c in (smeta["dir"], smeta["id"])))
        if smeta["dir"] == "英语":
            # Discover all Meridian / English courses with manifest.json under <src_root>/英语 (with fallback to DEFAULT_ORIG_ROOT)
            eng_course_dirs_by_name = {}
            for base_eng in (src_root / "英语", DEFAULT_ORIG_ROOT / "英语"):
                if base_eng.is_dir():
                    for cand in sorted(base_eng.iterdir(), key=lambda p: natural_key(p.name)):
                        if cand.is_dir() and (cand / "manifest.json").is_file() and cand.name not in eng_course_dirs_by_name:
                            eng_course_dirs_by_name[cand.name] = cand
            for legacy in (src_root / "学术英语听说36讲", DEFAULT_ORIG_ROOT / "学术英语听说36讲"):
                if legacy.is_dir() and (legacy / "manifest.json").is_file() and legacy.name not in eng_course_dirs_by_name:
                    eng_course_dirs_by_name[legacy.name] = legacy
            if not sdir.is_dir() and not eng_course_dirs_by_name and not has_inbox:
                continue
        elif not sdir.is_dir() and not has_inbox:
            continue
        courses = []

        if smeta["dir"] == "CS_EECS" and sdir.is_dir():
            # Optional top-level overview doc
            overview = sdir / "00-课程体系与教材规划总览.md"
            if overview.is_file():
                courses.append({
                    "name": "CS & EECS 课程体系总览",
                    "stage": "总纲",
                    "tracks": [{"name": "总览", "files": [overview], "base_dirs": [sdir]}],
                })
            stages = sorted(
                [d for d in sdir.iterdir() if d.is_dir() and d.name.startswith("阶段")],
                key=lambda p: natural_key(p.name),
            )
            for stage_dir in stages:
                stage_label = stage_dir.name
                # Group sibling X and X-Lab together
                subdirs = sorted(
                    [d for d in stage_dir.iterdir() if d.is_dir() and d.name not in EXCLUDED_DIRS],
                    key=lambda p: natural_key(p.name),
                )
                grouped = {}
                order = []
                for sd in subdirs:
                    base_name = re.sub(r"-Lab$", "", sd.name)
                    if base_name not in grouped:
                        grouped[base_name] = []
                        order.append(base_name)
                    grouped[base_name].append(sd)

                for base_name in order:
                    dirs = grouped[base_name]
                    tracks = []
                    for d in dirs:
                        direct = list_mds_in_dir(d)
                        if direct:
                            tname = "Lab" if d.name.endswith("-Lab") else "正文"
                            tracks.append({"name": tname, "files": direct, "base_dirs": [d, stage_dir, sdir]})
                        else:
                            # sub-volumes (上/下/上-Lab/下-Lab)
                            subvols = sorted(
                                [v for v in d.iterdir() if v.is_dir() and v.name not in EXCLUDED_DIRS and v.name != "images"],
                                key=lambda p: (
                                    1 if "下" in p.name else 0,
                                    1 if p.name.endswith("-Lab") else 0,
                                    natural_key(p.name),
                                ),
                            )
                            for v in subvols:
                                vmds = list_mds_in_dir(v)
                                if vmds:
                                    # Short track name
                                    tname = v.name
                                    clean_base = re.sub(r"^\d+[A-Z]?\.\d+-", "", base_name)
                                    if tname.startswith(clean_base):
                                        tname = tname[len(clean_base):].lstrip("-— ")
                                        if not tname:
                                            tname = "正文"
                                    tname = tname.replace("（", "").replace("）", "")
                                    tracks.append({"name": tname, "files": vmds, "base_dirs": [v, d, stage_dir, sdir]})
                    if tracks:
                        display_name = re.sub(r"^\d+[A-Z]?\.\d+-", "", base_name)
                        code_m = re.match(r"^(\d+[A-Z]?\.\d+)-", base_name)
                        code = code_m.group(1) if code_m else ""
                        courses.append({
                            "name": display_name,
                            "code": code,
                            "stage": stage_label,
                            "tracks": tracks,
                        })

        elif smeta["dir"] in ("数学", "物理", "化学", "生物", "经济学") and sdir.is_dir():
            subdirs = sorted(
                [d for d in sdir.iterdir() if d.is_dir() and d.name not in EXCLUDED_DIRS and d.name != "images"],
                key=lambda p: natural_key(p.name),
            )
            grouped = {}
            order = []
            for sd in subdirs:
                base_name = re.sub(r"-习题课$", "", sd.name)
                if base_name not in grouped:
                    grouped[base_name] = []
                    order.append(base_name)
                grouped[base_name].append(sd)

            for base_name in order:
                dirs = grouped[base_name]
                tracks = []
                for d in dirs:
                    direct = list_mds_in_dir(d)
                    if direct:
                        tname = "习题课" if d.name.endswith("-习题课") else "正文"
                        tracks.append({"name": tname, "files": direct, "base_dirs": [d, sdir]})
                    # Check child subdirs (like 习题课, 上册, 下册, 上册-习题课, etc.)
                    child_dirs = sorted(
                        [v for v in d.iterdir() if v.is_dir() and v.name not in EXCLUDED_DIRS and v.name != "images"],
                        key=lambda p: (
                            1 if "下" in p.name else 0,
                            1 if "习题课" in p.name else 0,
                            natural_key(p.name),
                        ),
                    )
                    for v in child_dirs:
                        vmds = list_mds_in_dir(v)
                        parent_tname = v.name
                        if parent_tname.startswith(base_name):
                            parent_tname = parent_tname[len(base_name):].lstrip("-— ")
                        parent_tname = parent_tname.replace("（", "").replace("）", "") or "正文"
                        if vmds:
                            tracks.append({"name": parent_tname, "files": vmds, "base_dirs": [v, d, sdir]})
                        grandchild_dirs = sorted(
                            [gv for gv in v.iterdir() if gv.is_dir() and gv.name not in EXCLUDED_DIRS and gv.name != "images"],
                            key=lambda p: (
                                1 if "习题课" in p.name else 0,
                                natural_key(p.name),
                            ),
                        )
                        for gv in grandchild_dirs:
                            gvmds = list_mds_in_dir(gv)
                            if gvmds:
                                gtname = gv.name
                                if gtname.startswith(base_name):
                                    gtname = gtname[len(base_name):].lstrip("-— ")
                                gtname = gtname.replace("（", "").replace("）", "") or "正文"
                                if parent_tname and parent_tname != "正文" and not gtname.startswith(parent_tname):
                                    gtname = f"{parent_tname}-{gtname}"
                                tracks.append({"name": gtname, "files": gvmds, "base_dirs": [gv, v, d, sdir]})
                if tracks:
                    courses.append({
                        "name": base_name,
                        "code": "",
                        "stage": smeta["label"],
                        "tracks": tracks,
                    })

        elif smeta["dir"] == "人文社科" and sdir.is_dir():
            hum_dir = src_root / "人文社科_体系版"
            if not hum_dir.is_dir():
                hum_dir = DEFAULT_ORIG_ROOT / "人文社科_体系版"
            if not hum_dir.is_dir():
                continue

            overview_files = [
                p for p in [
                    hum_dir / "00-课程体系与教材规划总览.md",
                    hum_dir / "00-全局写作与体例规范.md",
                ] if p.is_file()
            ]
            if overview_files:
                courses.append({
                    "name": "人文社科体系版 · 总纲与体例规范",
                    "code": "00",
                    "stage": "总纲",
                    "tracks": [{"name": "总纲与规范", "files": overview_files, "base_dirs": [hum_dir]}],
                })

            book_dirs = sorted(
                [d for d in hum_dir.iterdir() if d.is_dir() and re.match(r"^\d{2}-", d.name)],
                key=lambda p: natural_key(p.name),
            )
            for bdir in book_dirs:
                m = re.match(r"^(\d{2})-(.+)$", bdir.name)
                if not m:
                    continue
                bnum = int(m.group(1))
                bname = m.group(2)
                if 1 <= bnum <= 6:
                    stage_name = "方法论与现代社会科学"
                elif 7 <= bnum <= 12:
                    stage_name = "世界文明与制度史"
                else:
                    stage_name = "哲学、六大艺术与跨学科汇流"

                files = []
                if (bdir / "00-前言.md").is_file():
                    files.append(bdir / "00-前言.md")
                chap_mds = sorted(
                    [f for f in bdir.iterdir() if f.is_file() and re.match(r"^\d{2}-.+\.md$", f.name) and not f.name.startswith(("00-", "99-"))],
                    key=lambda p: natural_key(p.name),
                )
                files.extend(chap_mds)
                if (bdir / "99-研学实验与延伸书单.md").is_file():
                    files.append(bdir / "99-研学实验与延伸书单.md")
                if (bdir / "术语表.md").is_file():
                    files.append(bdir / "术语表.md")

                if files:
                    courses.append({
                        "name": bname,
                        "code": m.group(1),
                        "stage": stage_name,
                        "tracks": [{"name": "正文", "files": files, "base_dirs": [bdir, bdir / "images", hum_dir]}],
                    })

        elif smeta["dir"] == "高考作文通识大讲义" and sdir.is_dir():
            overview = sdir / "00-总纲与使用说明.md"
            vols = sorted(
                [d for d in sdir.iterdir() if d.is_dir() and d.name not in EXCLUDED_DIRS],
                key=lambda p: (1 if p.name == "附录" else 0, natural_key(p.name)),
            )
            tracks = []
            if overview.is_file():
                tracks.append({"name": "总纲", "files": [overview], "base_dirs": [sdir]})
            for v in vols:
                mds = list_mds_in_dir(v)
                if mds:
                    tracks.append({"name": v.name, "files": mds, "base_dirs": [v, sdir]})
            if tracks:
                courses.append({
                    "name": "哲思、文脉与成文：高考作文通识大讲义",
                    "code": "",
                    "stage": "全四卷与附录",
                    "tracks": tracks,
                })

        elif smeta["dir"] == "英语":
            course_order = {
                "学术英语听说36讲": 0,
                "情景英语第二季-跨海之年24讲": 1,
                "情景英语第三季-暗流深水24讲": 2,
                "情景英语番外篇-离岸地图16讲": 3,
                "情景英语番外篇-打烊之后8讲": 4,
            }
            for cdir in sorted(eng_course_dirs_by_name.values(), key=lambda p: (course_order.get(p.name, 99), natural_key(p.name))):
                manifest_path = cdir / "manifest.json"
                manifest = {}
                if manifest_path.is_file():
                    try:
                        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                    except Exception as e:
                        print(f"[WARN] Failed to parse {manifest_path}: {e}", file=sys.stderr)

                cid_slug = manifest.get("course_id") or "academic-english-36"
                audio_slug = "english-36" if cid_slug == "academic-english-36" else cid_slug
                overview_rel = manifest.get("overview_md") or "00-总纲与使用说明.md"
                overview = cdir / overview_rel
                # Omit English PDFs from website output per user instruction
                book_pdf_url, book_pdf_bytes = (None, 0)

                tracks = []
                if overview.is_file():
                    tracks.append({
                        "name": "总纲",
                        "files": [{
                            "path": overview,
                            "num": "总纲",
                            "isOverview": True,
                        }],
                        "base_dirs": [cdir],
                        "stageMeta": {"isOverview": True},
                    })

                chapters_by_id = {
                    ch.get("chapter_id"): ch
                    for ch in manifest.get("chapters", [])
                    if ch.get("chapter_id")
                }
                stages_list = manifest.get("stages", [])
                ready_count = 0
                audio_ready_count = 0
                pdf_ready_count = 0

                for st in stages_list:
                    st_num = st.get("stage")
                    st_code = st.get("code") or f"stage{int(st_num):02d}"
                    st_pdf_url, st_pdf_bytes = (None, 0)

                    track_items = []
                    for ch_id in st.get("chapters", []):
                        ch = chapters_by_id.get(ch_id)
                        if not ch:
                            continue
                        ch_num = int(ch.get("number") or 0)
                        md_path = cdir / (ch.get("lecture_md") or f"chapters/{ch_id}/lecture.md")
                        has_md = md_path.is_file()
                        if has_md:
                            ready_count += 1

                        ch_pdf_url, ch_pdf_bytes = (None, 0)

                        src_audio_dir = cdir / (ch.get("audio_dir") or f"audio/{ch_id}")
                        audio_info = sync_english_audio_dir(src_audio_dir, ch_id, audio_slug=audio_slug) or {}
                        if audio_info.get("audioReady"):
                            audio_ready_count += 1

                        ch_meta = {
                            "chapterId": ch_id,
                            "number": ch_num,
                            "stage": ch.get("stage", st_num),
                            "cefr": ch.get("cefr", st.get("cefr", "")),
                            "lexile": ch.get("lexile", st.get("lexile", "")),
                            "themeZh": ch.get("theme_zh", ""),
                            "themeEn": ch.get("theme_en", ""),
                            "scenarioZh": ch.get("scenario_zh", ""),
                            "scenarioEn": ch.get("scenario_en", ""),
                            "speakingSkillZh": ch.get("speaking_skill_zh", ""),
                            "speakingSkillEn": ch.get("speaking_skill_en", ""),
                            "readingWordsMin": ch.get("reading_words_min"),
                            "readingWordsMax": ch.get("reading_words_max"),
                            "vocabCount": ch.get("vocab_count"),
                            "dialogueSpeakers": ch.get("dialogue_speakers"),
                            "dialogueDurationMin": ch.get("dialogue_duration_min", ""),
                            "dialogueSpeed": ch.get("dialogue_speed"),
                            "liveTaskMin": ch.get("live_task_min", ""),
                            "lessons": ch.get("lessons") or [],
                        }
                        track_items.append({
                            "path": md_path if has_md else None,
                            "num": f"{ch_num:02d}",
                            "fallbackTitle": f"第 {ch_num:02d} 讲：{ch.get('theme_zh', ch_id)}",
                            "status": "ready" if has_md else "upcoming",
                            "chapterMeta": ch_meta,
                            "pdf": ch_pdf_url,
                            "pdfSizeBytes": ch_pdf_bytes,
                            "base_dirs": [md_path.parent, cdir],
                            **audio_info,
                        })

                    if track_items:
                        tracks.append({
                            "name": f"Stage {st_num} · {st.get('title_zh', '')}",
                            "files": track_items,
                            "base_dirs": [cdir],
                            "stageMeta": {
                                "stage": st_num,
                                "code": st_code,
                                "titleZh": st.get("title_zh", ""),
                                "titleEn": st.get("title_en", ""),
                                "cefr": st.get("cefr", ""),
                                "lexile": st.get("lexile", ""),
                                "chapterRange": st.get("chapter_range", ""),
                                "stagePdf": st_pdf_url,
                                "stagePdfSizeBytes": st_pdf_bytes,
                            },
                        })

                if tracks:
                    courses.append({
                        "name": manifest.get("title_zh") or cdir.name,
                        "routeId": ENGLISH_COURSE_ROUTES.get(cid_slug),
                        "code": manifest.get("cefr_range") or "B1 → B2+",
                        "stage": f"{manifest.get('total_stages', 6)} 阶段 · {manifest.get('total_chapters', 36)} 讲 · {manifest.get('total_lessons', 288)} 课时",
                        "courseType": "english-36",
                        "courseMeta": {
                            "courseId": manifest.get("course_id", "academic-english-36"),
                            "titleEn": manifest.get("title_en", "Academic English Listening & Speaking: 36 Thematic Modules"),
                            "subtitleZh": manifest.get("subtitle_zh", ""),
                            "subtitleEn": manifest.get("subtitle_en", ""),
                            "cefrRange": manifest.get("cefr_range", "B1 → B2+"),
                            "lexileRange": manifest.get("lexile_range", "850L → 1250L"),
                            "totalStages": manifest.get("total_stages", 6),
                            "totalChapters": manifest.get("total_chapters", 36),
                            "lessonsPerChapter": manifest.get("lessons_per_chapter", 8),
                            "totalLessons": manifest.get("total_lessons", 288),
                            "bookPdf": book_pdf_url,
                            "bookPdfSizeBytes": book_pdf_bytes,
                            "lessonBlueprint": manifest.get("lesson_blueprint", []),
                            "speakerCast": manifest.get("speaker_cast", []),
                            "readyCount": ready_count,
                            "audioReadyCount": audio_ready_count,
                            "pdfReadyCount": pdf_ready_count,
                        },
                        "tracks": tracks,
                    })

        merge_inbox_courses(smeta, courses, inbox_root, sdir)
        if not courses:
            continue
        subjects_out.append({
            "id": smeta["id"],
            "label": smeta["label"],
            "short": smeta["short"],
            "icon": smeta["icon"],
            "description": smeta["description"],
            "courses": courses,
        })

    return subjects_out


IMG_MD_RE = re.compile(r"(?<!\\)(!\[[^\n]*?\]\()([^)\s]+(?:\s+[^)]*)?)(\))")
IMG_HTML_RE = re.compile(r"(<img\b[^>]*?\bsrc=[\"'])([^\"']+)([\"'])", re.IGNORECASE)
LINK_MD_RE = re.compile(r"(?<!!)\[([^\]]+)\]\(([^)\s]+(?:\s+[^)]*)?)\)")
FILE_URI_MD_RE = re.compile(r"\[([^\]]+)\]\(file:///home/zhu/[^)\s]+(?:\s+[^)]*)?\)")
RAW_LOCAL_PATH_RE = re.compile(r"/home/zhu/(?:讲义_tikz|讲义)/")
RAW_HOME_DIR_RE = re.compile(r"/home/zhu/(?:Downloads|PDF书库|Books|Documents|Projects|knowledge)/")
FENCE_RE = re.compile(r"(?m)^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1\2[ \t]*(?:\n|$)")
INLINE_CODE_RE = re.compile(r"(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)")


def protect_code_spans(text: str):
    saved: list[str] = []

    def stash(m):
        idx = len(saved)
        saved.append(m.group(0))
        return f"ZXBUILDCODE{idx}XZ"

    s = FENCE_RE.sub(stash, text)
    s = INLINE_CODE_RE.sub(stash, s)
    return s, saved


def restore_code_spans(text: str, saved: list[str]) -> str:
    return re.sub(r"ZXBUILDCODE(\d+)XZ", lambda m: saved[int(m.group(1))], text)


def sanitize_local_paths(text: str) -> str:
    fenced: list[str] = []

    def _stash_fence(m):
        idx = len(fenced)
        fenced.append(m.group(0))
        return f"ZXSANFENCE{idx}XZ"

    s = FENCE_RE.sub(_stash_fence, text)
    s = FILE_URI_MD_RE.sub(r"\1", s)
    s = RAW_LOCAL_PATH_RE.sub("讲义/", s)
    s = RAW_HOME_DIR_RE.sub("~/", s)
    return re.sub(r"ZXSANFENCE(\d+)XZ", lambda m: fenced[int(m.group(1))], s)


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


def minify_svg_text(raw_text: str) -> tuple[str, tuple[int, int]]:
    dims = parse_svg_dims(raw_text)
    s = re.sub(r"<!--[\s\S]*?-->", "", raw_text)
    s = re.sub(r">\s+<", "><", s)
    # Round long floats (>2 decimals) inside path d="..." attributes to shrink huge glyph paths safely
    def round_d(m):
        d_val = re.sub(r"(-?\d+\.\d{2})\d+", r"\1", m.group(2))
        d_val = re.sub(r"\s+", " ", d_val).strip()
        return f'{m.group(1)}"{d_val}"'

    cand = re.sub(r'(\bd\s*=\s*)["\']([^"\']+)["\']', round_d, s)
    try:
        ET.fromstring(cand.encode("utf-8"))
        return cand, dims
    except ET.ParseError:
        try:
            ET.fromstring(s.encode("utf-8"))
            return s, dims
        except ET.ParseError:
            return raw_text, dims


def resolve_image(raw_ref: str, base_dirs: list[Path]):
    ref = unquote(raw_ref.strip())
    if not ref or ref.startswith(("http://", "https://", "data:", "#", "/")):
        return None
    clean = ref.split("?", 1)[0].split("#", 1)[0]
    for bd in base_dirs:
        cand = (bd / clean).resolve()
        if cand.is_file():
            return cand
    return None


def optimize_image_task(args):
    src_path_str, dst_path_str, ext, cached_w, cached_h = args
    dst = Path(dst_path_str)
    orig_size = Path(src_path_str).stat().st_size
    if dst.exists() and cached_w > 0 and cached_h > 0:
        return (src_path_str, dst_path_str, dst.stat().st_size, orig_size, True, cached_w, cached_h)
    dst.parent.mkdir(parents=True, exist_ok=True)
    try:
        if ext == ".svg":
            raw_svg = Path(src_path_str).read_text(encoding="utf-8", errors="ignore")
            mini_svg, (w, h) = minify_svg_text(raw_svg)
            dst.write_text(mini_svg, encoding="utf-8")
            return (src_path_str, dst_path_str, dst.stat().st_size, orig_size, True, w, h)
        if ext == ".gif":
            shutil.copy2(src_path_str, dst_path_str)
            with Image.open(dst_path_str) as im:
                w, h = im.size
            return (src_path_str, dst_path_str, dst.stat().st_size, orig_size, True, w, h)
        if dst.exists():
            with Image.open(dst_path_str) as im:
                w, h = im.size
            return (src_path_str, dst_path_str, dst.stat().st_size, orig_size, True, w, h)
        with Image.open(src_path_str) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode in ("CMYK", "YCbCr"):
                im = im.convert("RGB")
            elif im.mode == "P":
                im = im.convert("RGBA" if "transparency" in im.info else "RGB")
            elif im.mode not in ("RGB", "RGBA", "L", "LA"):
                im = im.convert("RGBA")
            max_w = 1800
            if im.width > max_w:
                new_h = max(1, round(im.height * (max_w / im.width)))
                im = im.resize((max_w, new_h), Image.Resampling.LANCZOS)
            w, h = im.size
            im.save(dst_path_str, format="WEBP", quality=84, method=4)
        return (src_path_str, dst_path_str, dst.stat().st_size, orig_size, True, w, h)
    except Exception as e:
        return (src_path_str, dst_path_str, 0, orig_size, f"ERR: {e}", 0, 0)


def write_if_changed(path: Path, text: str) -> bool:
    data = text.encode("utf-8")
    if path.is_file() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def load_img_cache() -> dict:
    if IMG_CACHE_PATH.is_file():
        try:
            return json.loads(IMG_CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_img_cache(cache: dict) -> None:
    IMG_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = IMG_CACHE_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, IMG_CACHE_PATH)


def build_edition_plan(edition: str, src_root: Path, inbox_root: Path | None, id_mode: str, img_cache: dict, img_tasks: dict):
    content_prefix = "content" if edition == "orig" else f"content-{edition}"
    catalog_name = "catalog.json" if edition == "orig" else f"catalog-{edition}.json"

    print(f"[{edition}] Scanning {src_root} ...")
    subjects = collect_courses(src_root, inbox_root=inbox_root)

    img_map = {}
    unique_assets = set()

    def register_image(src_file: Path) -> str:
        key = str(src_file)
        if key in img_map:
            return img_map[key]
        st = src_file.stat()
        ext = src_file.suffix.lower()
        out_ext = ext if ext in (".svg", ".gif") else ".webp"
        cached = img_cache.get(key)
        if cached and cached.get("mtime_ns") == st.st_mtime_ns and cached.get("size") == st.st_size and cached.get("out_ext") == out_ext:
            h = cached["sha256_16"]
            cw, ch = int(cached.get("w", 0)), int(cached.get("h", 0))
        else:
            h = hashlib.sha256(src_file.read_bytes()).hexdigest()[:16]
            cw, ch = 0, 0
            img_cache[key] = {"mtime_ns": st.st_mtime_ns, "size": st.st_size, "sha256_16": h, "w": 0, "h": 0, "out_ext": out_ext}
        rel_url = f"assets/{h[:2]}/{h}{out_ext}"
        dst_file = OUT_ROOT / rel_url
        img_map[key] = rel_url
        if str(dst_file) not in img_tasks:
            img_tasks[str(dst_file)] = (key, str(dst_file), ext, cw, ch)
        return rel_url

    by_course_name: dict[tuple[str, str], str] = {}
    by_course_stem: dict[tuple[str, str], str] = {}
    by_subj_name: dict[tuple[str, str], str] = {}
    by_subj_stem: dict[tuple[str, str], str] = {}
    alias_lookup_docs: dict[tuple[str, str, str, str], str] = {}
    alias_lookup_courses: dict[tuple[str, str], str] = {}

    docs_plan = []
    catalog_subjects = []
    total_courses = 0
    total_docs = 0
    total_files = 0

    for subj in subjects:
        subj_courses = []
        subj_assets = set()
        for c_idx, course in enumerate(subj["courses"]):
            if course.get("routeId"):
                course_id = course["routeId"]
            elif id_mode == "stable":
                course_id = f"{subj['id']}-{slug_hash(course['stage'] + '/' + course['name'], 8)}"
            else:
                course_id = f"{subj['id']}-{c_idx+1:02d}-{slug_hash(course['stage'] + '/' + course['name'], 6)}"
            alias_lookup_courses[(subj["id"], course["name"])] = course_id
            total_courses += 1
            tracks_out = []
            course_doc_count = 0
            course_assets = set()

            for t_idx, track in enumerate(course["tracks"]):
                track_id = f"t{t_idx}"
                docs_out = []
                track_doc_count = 0
                track_assets = set()
                chapter_seq = 0
                seen_doc_ids = set()
                for f_idx, item in enumerate(track["files"]):
                    is_rich = isinstance(item, dict)
                    md_path = item.get("path") if is_rich else item
                    ch_meta_id = item.get("chapterMeta", {}).get("chapterId") if is_rich else None
                    if id_mode == "stable":
                        if ch_meta_id:
                            doc_id = f"{course_id}-{ch_meta_id}"
                        elif is_rich and item.get("isOverview"):
                            doc_id = f"{course_id}-overview"
                        else:
                            doc_key = f"{track['name']}/{md_path.stem if md_path else f_idx}"
                            doc_id = f"{course_id}-{slug_hash(doc_key, 8)}"
                        if doc_id in seen_doc_ids:
                            doc_id = f"{doc_id}-{f_idx+1}"
                        seen_doc_ids.add(doc_id)
                        file_stem = doc_id.split("-")[-1] if not ch_meta_id else ch_meta_id
                        if len(file_stem) < 3:
                            file_stem = f"{f_idx+1:03d}"
                    else:
                        doc_id = f"{course_id}-{t_idx}-{f_idx+1:03d}"
                        file_stem = f"{f_idx+1:03d}"

                    if md_path is not None:
                        raw_text, title, minutes = extract_md_meta(md_path)
                        if course.get("courseType") == "english-36" and not (is_rich and item.get("isOverview")):
                            raw_text = distill_english_after_class_notes(
                                raw_text,
                                (item.get("chapterMeta") if is_rich else None) or {},
                                md_path,
                            )
                            minutes = max(3, round(len(raw_text) / 1400))
                        num_label, fallback_title = parse_chapter_num(md_path.stem)
                        if not title or title == md_path.stem:
                            title = (item.get("fallbackTitle") if is_rich else None) or fallback_title
                        rel_md = f"{content_prefix}/{subj['id']}/{course_id}/{track_id}/{file_stem}.md"
                        orig_name = md_path.name
                        by_course_name.setdefault((course_id, orig_name), doc_id)
                        by_course_stem.setdefault((course_id, md_path.stem), doc_id)
                        by_subj_name.setdefault((subj["id"], orig_name), doc_id)
                        by_subj_stem.setdefault((subj["id"], md_path.stem), doc_id)
                        alias_lookup_docs[(subj["id"], course["name"], track["name"], ch_meta_id or orig_name)] = doc_id
                        if not ch_meta_id:
                            alias_lookup_docs[(subj["id"], course["name"], track["name"], orig_name)] = doc_id
                        docs_plan.append({
                            "subj_id": subj["id"],
                            "course_id": course_id,
                            "md_path": md_path,
                            "raw_text": raw_text,
                            "base_dirs": (item.get("base_dirs") if is_rich else None) or track["base_dirs"],
                            "rel_md": rel_md,
                            "track_assets": track_assets,
                            "course_assets": course_assets,
                            "subj_assets": subj_assets,
                        })
                    else:
                        num_label = item.get("num", str(f_idx + 1).zfill(2))
                        title = item.get("fallbackTitle", f"Chapter {num_label}")
                        rel_md = ""
                        orig_name = ""
                        minutes = 25

                    is_aux, aux_num = classify_aux_doc(md_path, is_overview=bool(is_rich and item.get("isOverview")))
                    if is_aux:
                        display_num = aux_num
                    else:
                        chapter_seq += 1
                        display_num = (item.get("num") if is_rich and item.get("num") else None) or num_label or str(chapter_seq).zfill(2)
                        track_doc_count += 1
                        course_doc_count += 1
                        total_docs += 1
                    total_files += 1

                    doc_entry = {
                        "id": doc_id,
                        "num": display_num,
                        "title": title,
                        "file": rel_md,
                        "origName": orig_name,
                        "minutes": minutes,
                    }
                    if is_aux:
                        doc_entry["isAux"] = True
                    if is_rich:
                        for extra_k in (
                            "status", "isOverview", "chapterMeta", "pdf", "pdfSizeBytes",
                            "audioManifest", "audioReady", "audioDurationS", "audioTrackCount", "audioSizeBytes",
                        ):
                            if item.get(extra_k) is not None:
                                doc_entry[extra_k] = item[extra_k]
                    docs_out.append(doc_entry)

                if docs_out:
                    track_obj = {
                        "id": track_id,
                        "name": track["name"],
                        "docCount": track_doc_count,
                        "imageCount": 0,  # populated after pass 2
                        "_assets": track_assets,
                        "docs": docs_out,
                    }
                    if track.get("stageMeta"):
                        track_obj["stageMeta"] = track["stageMeta"]
                    tracks_out.append(track_obj)

            if tracks_out:
                course_obj = {
                    "id": course_id,
                    "subjectId": subj["id"],
                    "name": course["name"],
                    "code": course.get("code", ""),
                    "stage": course["stage"],
                    "docCount": course_doc_count,
                    "imageCount": 0,
                    "_assets": course_assets,
                    "tracks": tracks_out,
                }
                if course.get("courseType"):
                    course_obj["courseType"] = course["courseType"]
                if course.get("courseMeta"):
                    course_obj["courseMeta"] = course["courseMeta"]
                subj_courses.append(course_obj)

        catalog_subjects.append({
            "id": subj["id"],
            "label": subj["label"],
            "short": subj["short"],
            "icon": subj["icon"],
            "description": subj["description"],
            "courseCount": len(subj_courses),
            "docCount": sum(c["docCount"] for c in subj_courses),
            "imageCount": 0,
            "_assets": subj_assets,
            "courses": subj_courses,
        })

    # Pre-register all images in prose (skipping code blocks) so optimization runs before emitting final .md
    broken_refs = []
    for dp in docs_plan:
        masked, saved = protect_code_spans(dp["raw_text"])
        base_dirs = dp["base_dirs"]
        md_path = dp["md_path"]

        def repl_md(m):
            prefix, inner, suffix = m.group(1), m.group(2), m.group(3)
            m_split = re.match(r'^(\S+)(\s+.*)?$', inner.strip())
            if not m_split:
                return m.group(0)
            raw_url, rest = m_split.group(1), m_split.group(2) or ""
            if raw_url.startswith("<") and inner.strip().endswith(">"):
                raw_url = inner.strip()[1:-1]
                rest = ""
            resolved = resolve_image(raw_url, base_dirs)
            if resolved is None:
                if not raw_url.startswith(("http://", "https://", "data:", "#")):
                    broken_refs.append((str(md_path), raw_url))
                return m.group(0)
            asset_url = register_image(resolved)
            dp["track_assets"].add(asset_url)
            dp["course_assets"].add(asset_url)
            dp["subj_assets"].add(asset_url)
            unique_assets.add(asset_url)
            return f"{prefix}{asset_url}{rest}{suffix}"

        def repl_html(m):
            prefix, raw_url, suffix = m.group(1), m.group(2), m.group(3)
            resolved = resolve_image(raw_url, base_dirs)
            if resolved is None:
                if not raw_url.startswith(("http://", "https://", "data:", "#")):
                    broken_refs.append((str(md_path), raw_url))
                return m.group(0)
            asset_url = register_image(resolved)
            dp["track_assets"].add(asset_url)
            dp["course_assets"].add(asset_url)
            dp["subj_assets"].add(asset_url)
            unique_assets.add(asset_url)
            return f"{prefix}{asset_url}{suffix}"

        masked = IMG_MD_RE.sub(repl_md, masked)
        masked = IMG_HTML_RE.sub(repl_html, masked)
        dp["masked_img_done"] = masked
        dp["saved_code"] = saved

    return {
        "edition": edition,
        "content_prefix": content_prefix,
        "catalog_name": catalog_name,
        "catalog_subjects": catalog_subjects,
        "docs_plan": docs_plan,
        "unique_assets": unique_assets,
        "img_map": img_map,
        "broken_refs": broken_refs,
        "total_courses": total_courses,
        "total_docs": total_docs,
        "total_files": total_files,
        "by_course_name": by_course_name,
        "by_course_stem": by_course_stem,
        "by_subj_name": by_subj_name,
        "by_subj_stem": by_subj_stem,
        "alias_lookup_docs": alias_lookup_docs,
        "alias_lookup_courses": alias_lookup_courses,
    }


def finalize_edition_write(plan: dict, asset_dims: dict[str, tuple[int, int]]):
    edition = plan["edition"]
    content_prefix = plan["content_prefix"]
    catalog_name = plan["catalog_name"]
    content_dir = OUT_ROOT / content_prefix
    content_dir.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    emitted_mds: set[Path] = set()
    written_cnt = 0
    total_md_bytes = 0
    rewritten_links_cnt = 0

    by_course_name = plan["by_course_name"]
    by_course_stem = plan["by_course_stem"]
    by_subj_name = plan["by_subj_name"]
    by_subj_stem = plan["by_subj_stem"]

    for dp in plan["docs_plan"]:
        masked = dp["masked_img_done"]
        course_id = dp["course_id"]
        subj_id = dp["subj_id"]

        # Append #dims=WxH to assets/... references
        def add_dims_md(m):
            prefix, inner, suffix = m.group(1), m.group(2), m.group(3)
            m_split = re.match(r'^(\S+)(\s+.*)?$', inner.strip())
            if not m_split:
                return m.group(0)
            url, rest = m_split.group(1), m_split.group(2) or ""
            if url.startswith("assets/") and "#dims=" not in url:
                dims = asset_dims.get(url)
                if dims and dims[0] > 0 and dims[1] > 0:
                    url = f"{url}#dims={dims[0]}x{dims[1]}"
            return f"{prefix}{url}{rest}{suffix}"

        masked = IMG_MD_RE.sub(add_dims_md, masked)

        # Rewrite relative .md cross-links outside code blocks
        def repl_md_link(m):
            nonlocal rewritten_links_cnt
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
                by_course_name.get((course_id, fname))
                or by_course_stem.get((course_id, stem))
                or by_subj_name.get((subj_id, fname))
                or by_subj_stem.get((subj_id, stem))
            )
            if not target_id:
                return m.group(0)
            rewritten_links_cnt += 1
            return f"[{label}](#read/{target_id}{rest})"

        masked = LINK_MD_RE.sub(repl_md_link, masked)
        final_text = sanitize_local_paths(restore_code_spans(masked, dp["saved_code"]))

        out_md = OUT_ROOT / dp["rel_md"]
        emitted_mds.add(out_md)
        if write_if_changed(out_md, final_text):
            written_cnt += 1
        total_md_bytes += out_md.stat().st_size

    # Delete stale .md files in content_dir and prune empty dirs
    removed_cnt = 0
    for existing_md in content_dir.rglob("*.md"):
        if existing_md not in emitted_mds:
            existing_md.unlink()
            removed_cnt += 1
    for d in sorted([p for p in content_dir.rglob("*") if p.is_dir()], reverse=True):
        try:
            d.rmdir()
        except OSError:
            pass

    # Finalize imageCount fields (remove internal _assets sets)
    catalog_subjects = plan["catalog_subjects"]
    for s in catalog_subjects:
        s["imageCount"] = len(s.pop("_assets"))
        for c in s["courses"]:
            c["imageCount"] = len(c.pop("_assets"))
            for t in c["tracks"]:
                t["imageCount"] = len(t.pop("_assets"))

    print(
        f"[{edition}] Processed {plan['total_docs']} chapters ({plan['total_files']} total markdown files, {total_md_bytes/1024/1024:.2f} MB) "
        f"across {plan['total_courses']} courses | written={written_cnt} removed={removed_cnt} links_fixed={rewritten_links_cnt} "
        f"| unique images={len(plan['unique_assets'])} | broken_refs={len(plan['broken_refs'])}"
    )
    if plan["broken_refs"]:
        print(f"[{edition}] Sample broken refs:", plan["broken_refs"][:10])

    # Build legacy ID alias map if previous catalog exists
    catalog_path = DATA_DIR / catalog_name
    if edition == "orig" and catalog_path.is_file():
        try:
            prev_cat = json.loads(catalog_path.read_text(encoding="utf-8"))
            aliases_docs = {}
            aliases_courses = {}
            for ps in prev_cat.get("subjects", []):
                sid = ps.get("id", "")
                for pc in ps.get("courses", []):
                    cname = pc.get("name", "")
                    new_cid = plan["alias_lookup_courses"].get((sid, cname))
                    if new_cid and pc.get("id") and pc["id"] != new_cid:
                        aliases_courses[pc["id"]] = new_cid
                    for pt in pc.get("tracks", []):
                        tname = pt.get("name", "")
                        for pd in pt.get("docs", []):
                            oname = pd.get("origName", "")
                            ch_key = (pd.get("chapterMeta") or {}).get("chapterId") or oname
                            new_did = (
                                plan["alias_lookup_docs"].get((sid, cname, tname, ch_key))
                                or plan["alias_lookup_docs"].get((sid, cname, tname, oname))
                            )
                            if new_did and pd.get("id") and pd["id"] != new_did:
                                aliases_docs[pd["id"]] = new_did
            if aliases_docs or aliases_courses:
                alias_path = DATA_DIR / "id-aliases.json"
                write_if_changed(alias_path, json.dumps({"docs": aliases_docs, "courses": aliases_courses}, ensure_ascii=False, separators=(",", ":")))
        except Exception:
            pass

    now_cst = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M")
    catalog = {
        "edition": edition,
        "generatedAt": now_cst,
        "stats": {
            "subjects": len(catalog_subjects),
            "courses": plan["total_courses"],
            "docs": plan["total_docs"],
            "images": len(plan["unique_assets"]),
        },
        "subjects": catalog_subjects,
    }
    write_if_changed(catalog_path, json.dumps(catalog, ensure_ascii=False, separators=(",", ":")))
    print(f"[{edition}] Wrote {catalog_path} ({catalog_path.stat().st_size/1024:.1f} KB)")

    # Emit split catalog index + per-subject chunks and prune stale chunks
    chunk_dir = DATA_DIR / "catalog" / edition
    chunk_dir.mkdir(parents=True, exist_ok=True)
    expected_chunks = {f"{s['id']}.json" for s in catalog_subjects}
    for old_chunk in chunk_dir.glob("*.json"):
        if old_chunk.name not in expected_chunks:
            old_chunk.unlink()

    index_subjects = []
    for s in catalog_subjects:
        chunk_rel = f"data/catalog/{edition}/{s['id']}.json"
        write_if_changed(DATA_DIR.parent / chunk_rel, json.dumps(s, ensure_ascii=False, separators=(",", ":")))
        light_courses = []
        for c in s["courses"]:
            light_tracks = []
            for t in c["tracks"]:
                lt = {
                    "id": t["id"],
                    "name": t["name"],
                    "docCount": t.get("docCount", len(t.get("docs", []))),
                    "docs": [],
                }
                if t.get("stageMeta"):
                    lt["stageMeta"] = t["stageMeta"]
                light_tracks.append(lt)
            lc = {
                "id": c["id"],
                "subjectId": c["subjectId"],
                "name": c["name"],
                "code": c.get("code", ""),
                "stage": c["stage"],
                "docCount": c["docCount"],
                "imageCount": c["imageCount"],
                "tracks": light_tracks,
            }
            if c.get("courseType"):
                lc["courseType"] = c["courseType"]
            if c.get("courseMeta"):
                lc["courseMeta"] = c["courseMeta"]
            light_courses.append(lc)
        index_subjects.append({
            "id": s["id"],
            "label": s["label"],
            "short": s["short"],
            "icon": s["icon"],
            "description": s["description"],
            "courseCount": s["courseCount"],
            "docCount": s["docCount"],
            "imageCount": s["imageCount"],
            "chunk": chunk_rel,
            "courses": light_courses,
        })
    index_name = "catalog-index.json" if edition == "orig" else f"catalog-{edition}-index.json"
    index_payload = {
        "edition": edition,
        "generatedAt": now_cst,
        "stats": catalog["stats"],
        "subjects": index_subjects,
    }
    index_path = DATA_DIR / index_name
    write_if_changed(index_path, json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")))
    print(f"[{edition}] Wrote {index_path} ({index_path.stat().st_size/1024:.1f} KB) + {len(catalog_subjects)} subject chunks")
    return catalog


def emit_seo_files(catalog: dict, public_url: str):
    base = public_url.rstrip("/") + "/"
    robots_txt = f"User-agent: *\nAllow: /\nSitemap: {base}sitemap.xml\n"
    write_if_changed(OUT_ROOT / "robots.txt", robots_txt)

    urls = [base]
    for s in catalog.get("subjects", []):
        urls.append(f"{base}#subject/{s['id']}")
        for c in s.get("courses", []):
            urls.append(f"{base}#course/{c['id']}")
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    urlset = "\n".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>" for u in urls)
    sitemap = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urlset}\n</urlset>\n'
    write_if_changed(OUT_ROOT / "sitemap.xml", sitemap)


def main():
    global OUT_ROOT, ASSETS_DIR, DATA_DIR, AUDIO_OUT_DIR, PDF_OUT_DIR
    ap = argparse.ArgumentParser(description="Build junfeng-lectures static site (orig / tikz / both).")
    ap.add_argument("--edition", choices=["orig", "tikz", "both"], default="orig")
    ap.add_argument("--src-orig", type=Path, default=DEFAULT_ORIG_ROOT)
    ap.add_argument("--src-tikz", type=Path, default=DEFAULT_TIKZ_ROOT)
    ap.add_argument("--inbox", type=Path, default=DEFAULT_INBOX_ROOT)
    ap.add_argument("--out", type=Path, default=OUT_ROOT)
    ap.add_argument("--id-mode", choices=["stable", "legacy"], default="stable")
    ap.add_argument("--allow-partial", action="store_true", help="Allow building when some SFTP/subject dirs are offline (for testing)")
    ap.add_argument("--allow-broken-images", action="store_true", help="Do not fail build if an image fails to optimize")
    ap.add_argument("--public-url", type=str, default=DEFAULT_PUBLIC_URL)
    args = ap.parse_args()

    OUT_ROOT = args.out.resolve()
    ASSETS_DIR = OUT_ROOT / "assets"
    DATA_DIR = OUT_ROOT / "data"
    AUDIO_OUT_DIR = OUT_ROOT / "audio"
    PDF_OUT_DIR = OUT_ROOT / "pdfs"

    editions = []
    if args.edition in ("orig", "both"):
        validate_source_mounts(args.src_orig, allow_partial=args.allow_partial)
        editions.append(("orig", args.src_orig))
    if args.edition in ("tikz", "both"):
        if not args.src_tikz.is_dir():
            print(f"ERROR: TikZ edition source directory not found: {args.src_tikz}", file=sys.stderr)
            sys.exit(1)
        validate_source_mounts(args.src_tikz, allow_partial=args.allow_partial)
        editions.append(("tikz", args.src_tikz))

    img_cache = load_img_cache()
    img_tasks = {}  # shared deduplicated assets across editions
    plans = []
    for ed, root in editions:
        plans.append(build_edition_plan(ed, root, args.inbox, args.id_mode, img_cache, img_tasks))

    # Doc-count drop guard against existing catalog.json
    if not args.allow_partial and (DATA_DIR / "catalog.json").is_file():
        try:
            prev_docs = int(json.loads((DATA_DIR / "catalog.json").read_text(encoding="utf-8")).get("stats", {}).get("docs", 0))
            for pl in plans:
                if prev_docs > 50 and pl["total_docs"] < prev_docs * 0.9:
                    print(
                        f"ERROR: [{pl['edition']}] doc count dropped sharply ({prev_docs} -> {pl['total_docs']}). "
                        f"Refusing to overwrite {OUT_ROOT}! Pass --allow-partial to override.",
                        file=sys.stderr,
                    )
                    sys.exit(2)
        except SystemExit:
            raise
        except Exception:
            pass

    # Parallel image optimization before emitting final .md (so #dims=WxH is embedded accurately)
    tasks = list(img_tasks.values())
    orig_total = 0
    opt_total = 0
    errors = 0
    asset_dims: dict[str, tuple[int, int]] = {}
    workers = min(32, os.cpu_count() or 8)
    with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
        for res in ex.map(optimize_image_task, tasks, chunksize=16):
            src_p, dst_p, new_sz, old_sz, ok, w, h = res
            orig_total += old_sz
            opt_total += new_sz
            if ok is True:
                rel_asset = Path(dst_p).relative_to(OUT_ROOT).as_posix()
                asset_dims[rel_asset] = (w, h)
                if src_p in img_cache:
                    img_cache[src_p]["w"] = w
                    img_cache[src_p]["h"] = h
            else:
                errors += 1
                if errors <= 10:
                    print("Image error:", src_p, ok, file=sys.stderr)

    save_img_cache(img_cache)
    print(
        f"Shared assets optimized: {len(tasks)} files | "
        f"{orig_total/1024/1024:.2f} MB -> {opt_total/1024/1024:.2f} MB "
        f"({(opt_total/orig_total*100) if orig_total else 0:.1f}%) | errors={errors}"
    )
    if errors > 0 and not args.allow_broken_images:
        print("ERROR: Image optimization failed; aborting build before writing Markdown/catalogs.", file=sys.stderr)
        sys.exit(3)

    emitted_catalogs = []
    for pl in plans:
        emitted_catalogs.append(finalize_edition_write(pl, asset_dims))

    if emitted_catalogs:
        emit_seo_files(emitted_catalogs[0], args.public_url)

    # Prune orphaned 2-hex assets ONLY on full validated dual-edition build
    if args.edition == "both" and not args.allow_partial and errors == 0 and ASSETS_DIR.is_dir():
        referenced = set()
        for pl in plans:
            referenced |= pl["unique_assets"]
        pruned = 0
        for sub in ASSETS_DIR.iterdir():
            if sub.is_dir() and len(sub.name) == 2:
                for fp in sub.iterdir():
                    if fp.is_file():
                        rel = fp.relative_to(OUT_ROOT).as_posix()
                        if rel not in referenced:
                            fp.unlink()
                            pruned += 1
        if pruned:
            print(f"Pruned {pruned} orphaned hashed assets in {ASSETS_DIR}")


if __name__ == "__main__":
    main()
