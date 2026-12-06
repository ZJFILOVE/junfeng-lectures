#!/usr/bin/env python3
"""
Sync the TikZ edition PDFs to Feiniu (飞牛 NAS) at /mnt/feiniu/讲义/TikZ版/
while keeping the original PDFs under /mnt/feiniu/讲义/ 100% untouched!

- Mirrors the exact directory and filename layout of /mnt/feiniu/讲义/ (excluding TikZ版/).
- For each PDF in /mnt/feiniu/讲义/, prefers the newly rebuilt TikZ PDF under
  /home/zhu/讲义_tikz/ (matching subject + filename); falls back to the untouched
  original PDF so /mnt/feiniu/讲义/TikZ版/ is a complete standalone library.
- Uses size-checked incremental copy with retries (WebDAV-friendly, no rsync required).
"""
import argparse
import shutil
import sys
import time
from pathlib import Path

FEINIU_ORIG = Path("/mnt/feiniu/讲义")
FEINIU_TIKZ = Path("/mnt/feiniu/讲义/TikZ版")
LOCAL_TIKZ = Path("/home/zhu/讲义_tikz")
LOCAL_ORIG = Path("/home/zhu/讲义")


def index_tikz_pdfs() -> dict[tuple[str, str], Path]:
    """Index rebuilt TikZ PDFs by (subject, filename)."""
    idx: dict[tuple[str, str], Path] = {}
    if not LOCAL_TIKZ.is_dir():
        return idx
    for subj_dir in LOCAL_TIKZ.iterdir():
        if not subj_dir.is_dir() or subj_dir.name.startswith("_"):
            continue
        subj = subj_dir.name
        for pdf in subj_dir.rglob("*.pdf"):
            if pdf.is_symlink():
                continue  # Only index freshly compiled real PDFs, not symlinks to originals
            if "/build/ch" in str(pdf) or "/build/volumes/" in str(pdf) or "/素材/" in str(pdf):
                continue
            idx[(subj, pdf.name)] = pdf
    return idx


def copy_with_retry(src: Path, dst: Path, retries: int = 3) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(1, retries + 1):
        try:
            shutil.copy2(src, dst)
            if dst.stat().st_size == src.stat().st_size:
                return
            raise IOError(f"Size mismatch after copy: {dst.stat().st_size} != {src.stat().st_size}")
        except Exception as e:
            if attempt == retries:
                raise
            time.sleep(1.5 * attempt)


def main():
    ap = argparse.ArgumentParser(description="Sync TikZ edition PDFs to /mnt/feiniu/讲义/TikZ版/.")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only-updated", action="store_true", help="Only sync PDFs that were rebuilt in TikZ edition")
    ap.add_argument("--filter", type=str, default="", help="Only sync PDFs whose relative path contains this substring")
    args = ap.parse_args()

    if not FEINIU_ORIG.is_dir():
        print(f"ERROR: Feiniu mount not accessible: {FEINIU_ORIG}", file=sys.stderr)
        sys.exit(1)

    tikz_idx = index_tikz_pdfs()
    print(f"Indexed {len(tikz_idx)} rebuilt TikZ PDFs under {LOCAL_TIKZ}")

    orig_pdfs = []
    for entry in sorted(FEINIU_ORIG.iterdir()):
        if entry == FEINIU_TIKZ or entry.name == FEINIU_TIKZ.name:
            continue
        if entry.is_dir():
            orig_pdfs.extend(sorted(entry.rglob("*.pdf")))
        elif entry.is_file() and entry.suffix.lower() == ".pdf":
            orig_pdfs.append(entry)
    orig_pdfs.sort()
    print(f"Found {len(orig_pdfs)} PDFs in original Feiniu layout {FEINIU_ORIG}")

    plan = []
    for orig_feiniu_pdf in orig_pdfs:
        rel = orig_feiniu_pdf.relative_to(FEINIU_ORIG)
        if args.filter and args.filter not in str(rel):
            continue
        subj = rel.parts[0]
        dst = FEINIU_TIKZ / rel
        if (subj, orig_feiniu_pdf.name) in tikz_idx:
            src = tikz_idx[(subj, orig_feiniu_pdf.name)]
            kind = "TIKZ"
        else:
            if args.only_updated:
                continue
            src = orig_feiniu_pdf
            kind = "ORIG"
        plan.append((kind, src, dst))

    tikz_cnt = sum(1 for k, _, _ in plan if k == "TIKZ")
    orig_cnt = sum(1 for k, _, _ in plan if k == "ORIG")
    print(f"Sync plan: {len(plan)} PDFs total ({tikz_cnt} TikZ-rebuilt, {orig_cnt} unchanged originals) -> {FEINIU_TIKZ}")

    if args.dry_run:
        for kind, src, dst in plan[:25]:
            print(f"  [DRY-RUN {kind}] {src} -> {dst}")
        if len(plan) > 25:
            print(f"  ... ({len(plan) - 25} more)")
        return

    copied = 0
    skipped = 0
    errors = 0
    for kind, src, dst in plan:
        try:
            if dst.is_file() and dst.stat().st_size == src.stat().st_size and int(dst.stat().st_mtime) >= int(src.stat().st_mtime):
                skipped += 1
                continue
            copy_with_retry(src, dst)
            copied += 1
            print(f"  [{kind}] synced {dst.relative_to(FEINIU_TIKZ)} ({src.stat().st_size/1024/1024:.1f} MB)", flush=True)
        except Exception as e:
            errors += 1
            print(f"  [ERR] {dst}: {e}", file=sys.stderr)

    print(f"Feiniu TikZ sync done: copied={copied}, skipped={skipped}, errors={errors}")
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
