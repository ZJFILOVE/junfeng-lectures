#!/usr/bin/env python3
"""
Rebuild lecture-note PDFs for the non-destructive TikZ edition (/home/zhu/讲义_tikz).
- Reads /home/zhu/讲义/_tikz_pipeline/manifests/*.json to identify courses with >=1 verified TikZ figure.
- Recompiles ONLY affected courses inside /home/zhu/讲义_tikz/ (never touches /home/zhu/讲义/).
- Uses export_latex.py + pandocre + xelatex for STEM/Econ courses, and adapted build_pdf.py for 人文社科.
- Verifies every compiled PDF via pdfinfo and writes a JSON report.
"""
import argparse
import concurrent.futures
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ORIG_ROOT = Path("/home/zhu/讲义")
TIKZ_ROOT = Path("/home/zhu/讲义_tikz")
MANIFEST_DIR = ORIG_ROOT / "_tikz_pipeline" / "manifests"
EXPORT_LATEX = Path("/home/zhu/Projects/textbook-writer-skills/skills/textbook/references/export_latex.py")
PANDOCRE = Path("/home/zhu/Projects/pandoc-preprocessor/target/release/pandocre")


def find_verified_courses(subjects_filter: set[str] | None = None) -> dict[Path, list[dict]]:
    """Return mapping: orig_course_dir -> list of verified manifest entries."""
    courses: dict[Path, list[dict]] = {}
    if not MANIFEST_DIR.is_dir():
        return courses

    for mf in sorted(MANIFEST_DIR.glob("*.json")):
        if mf.name == "summary.json" or mf.name.startswith(("_new_status_", "_mermaid_s")):
            continue
        mf_subj = mf.stem
        data = json.loads(mf.read_text(encoding="utf-8"))
        entries = data if isinstance(data, list) else data.get("entries", [])
        for e in entries:
            if not isinstance(e, dict) or e.get("status") != "verified":
                continue
            subj = e.get("subject", mf_subj)
            if subjects_filter and subj not in subjects_filter:
                continue
            if "md_file" not in e:
                continue
            md_path = Path(e["md_file"])
            # For 人文社科, course root is /home/zhu/讲义/人文社科
            if subj == "人文社科":
                course_dir = ORIG_ROOT / "人文社科"
            else:
                course_dir = md_path.parent
            courses.setdefault(course_dir, []).append(e)
    return courses


def discover_book_pdf_name(orig_course_dir: Path) -> str:
    """Find the existing top-level book PDF stem under orig_course_dir/build/."""
    build_dir = orig_course_dir / "build"
    if build_dir.is_dir():
        pdfs = [p for p in build_dir.glob("*.pdf") if p.is_file()]
        if len(pdfs) == 1:
            return pdfs[0].stem
        if pdfs:
            # Prefer largest PDF (the full compiled book)
            pdfs.sort(key=lambda p: p.stat().st_size, reverse=True)
            return pdfs[0].stem
    return orig_course_dir.name


def pdf_page_count(pdf_path: Path) -> int:
    res = subprocess.run(
        ["pdfinfo", str(pdf_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if res.returncode != 0:
        return -1
    for line in res.stdout.splitlines():
        if line.startswith("Pages:"):
            return int(line.split(":", 1)[1].strip())
    return 0


def compile_stem_course(task: tuple[Path, Path, str, int]) -> dict:
    orig_dir, tikz_dir, book_stem, fig_count = task
    t0 = time.time()
    build_dir = tikz_dir / "build"
    # Ensure build_dir is a real directory, not a symlink to original build/
    if build_dir.is_symlink():
        build_dir.unlink()
    build_dir.mkdir(parents=True, exist_ok=True)

    out_tex = build_dir / f"{book_stem}.tex"
    out_pdf = build_dir / f"{book_stem}.pdf"
    plan_file = tikz_dir / "chapter_plan.json"

    cmd = [
        sys.executable,
        str(EXPORT_LATEX),
        str(tikz_dir),
        "-o",
        str(out_tex),
        "--title",
        book_stem,
        "--pandocre",
        str(PANDOCRE),
        "--compile-pdf",
    ]
    if plan_file.is_file():
        cmd.extend(["--plan", str(plan_file)])

    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    elapsed = round(time.time() - t0, 2)
    pages = pdf_page_count(out_pdf) if out_pdf.is_file() else -1
    ok = (res.returncode == 0 and out_pdf.is_file() and pages > 0)
    return {
        "course": str(orig_dir.relative_to(ORIG_ROOT)),
        "tikz_dir": str(tikz_dir),
        "pdf": str(out_pdf),
        "verified_figs": fig_count,
        "ok": ok,
        "pages": pages,
        "elapsed_s": elapsed,
        "returncode": res.returncode,
        "stderr_tail": res.stderr[-800:] if not ok else "",
    }


def compile_humanities(tikz_hum_dir: Path, fig_count: int) -> dict:
    """Compile 人文社科 TikZ edition by importing build_pdf.py with BASE_DIR redirected."""
    t0 = time.time()
    script_code = f"""
import sys
sys.path.insert(0, '/home/zhu/讲义/人文社科')
import build_pdf
build_pdf.BASE_DIR = {str(tikz_hum_dir)!r}
build_pdf.BUILD_DIR = {str(tikz_hum_dir / 'build')!r}
build_pdf.VOL_BUILD_DIR = {str(tikz_hum_dir / 'build' / 'volumes')!r}
build_pdf.STAGE_BUILD_DIR = {str(tikz_hum_dir / 'build' / 'stages')!r}
build_pdf.OUTPUT_PDF = {str(tikz_hum_dir / '人类文明通识大讲义-350部典籍与研学实验.pdf')!r}
build_pdf.LATEX_HEADER = build_pdf.LATEX_HEADER.replace('/home/zhu/讲义/人文社科/', {str(tikz_hum_dir) + '/'!r})
sys.argv = ['build_pdf.py']
build_pdf.main()
"""
    build_dir = tikz_hum_dir / "build"
    if build_dir.is_symlink():
        build_dir.unlink()
    res = subprocess.run([sys.executable, "-c", script_code], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    elapsed = round(time.time() - t0, 2)
    master_pdf = tikz_hum_dir / "人类文明通识大讲义-350部典籍与研学实验.pdf"
    pages = pdf_page_count(master_pdf) if master_pdf.is_file() else -1
    ok = (res.returncode == 0 and master_pdf.is_file() and pages > 0)
    return {
        "course": "人文社科",
        "tikz_dir": str(tikz_hum_dir),
        "pdf": str(master_pdf),
        "verified_figs": fig_count,
        "ok": ok,
        "pages": pages,
        "elapsed_s": elapsed,
        "returncode": res.returncode,
        "stderr_tail": res.stderr[-800:] if not ok else "",
    }


def main():
    ap = argparse.ArgumentParser(description="Rebuild PDFs for TikZ edition courses with verified figures.")
    ap.add_argument("--subjects", nargs="*", help="Filter subjects (e.g. 经济学 数学)")
    ap.add_argument("--workers", type=int, default=min(6, os.cpu_count() or 4))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report", type=Path, default=TIKZ_ROOT / "_pdf_build_report.json")
    args = ap.parse_args()

    subj_filter = set(args.subjects) if args.subjects else None
    courses = find_verified_courses(subj_filter)
    print(f"Found {len(courses)} courses with verified TikZ figures.")

    stem_tasks = []
    hum_task = None
    for orig_dir, entries in sorted(courses.items()):
        rel = orig_dir.relative_to(ORIG_ROOT)
        tikz_dir = TIKZ_ROOT / rel
        if rel == Path("人文社科"):
            hum_task = (tikz_dir, len(entries))
        else:
            stem = discover_book_pdf_name(orig_dir)
            stem_tasks.append((orig_dir, tikz_dir, stem, len(entries)))

    if args.dry_run:
        for orig_dir, tikz_dir, stem, cnt in stem_tasks:
            print(f"  [DRY-RUN] {orig_dir.relative_to(ORIG_ROOT)} -> {tikz_dir}/build/{stem}.pdf ({cnt} verified figs)")
        if hum_task:
            print(f"  [DRY-RUN] 人文社科 -> {hum_task[0]} ({hum_task[1]} verified figs)")
        return

    if not TIKZ_ROOT.is_dir():
        print(f"ERROR: {TIKZ_ROOT} does not exist. Run build_tikz_edition.py first.", file=sys.stderr)
        sys.exit(1)

    results = []
    if stem_tasks:
        with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as ex:
            for r in ex.map(compile_stem_course, stem_tasks):
                results.append(r)
                status = f"OK ({r['pages']}p, {r['elapsed_s']}s)" if r["ok"] else f"FAIL (rc={r['returncode']})"
                print(f"  [{status}] {r['course']} -> {Path(r['pdf']).name}", flush=True)

    if hum_task:
        r = compile_humanities(*hum_task)
        results.append(r)
        status = f"OK ({r['pages']}p, {r['elapsed_s']}s)" if r["ok"] else f"FAIL (rc={r['returncode']})"
        print(f"  [{status}] 人文社科", flush=True)

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    summary = {"total": len(results), "passed": passed, "failed": failed, "results": results}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done: {passed}/{len(results)} PDFs built cleanly. Report: {args.report}")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
