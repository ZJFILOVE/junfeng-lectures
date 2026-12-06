# `lectures-inbox/` — Add New Lectures via GitHub

Put new Markdown lecture notes and sibling images in this directory to publish them incrementally via `scripts/build_site.py`.

## Directory Layout

```text
lectures-inbox/
  <subject>/
    <course-name>/
      <chapter>.md
      <figure>.png / .webp / .svg
```

- Supported top-level `<subject>` folder names (or IDs) from `SUBJECT_META` in `scripts/build_site.py`:
  - `CS_EECS` (or `cs-eecs`)
  - `数学` (or `math`)
  - `物理` (or `physics`)
  - `化学` (or `chemistry`)
  - `生物` (or `biology`)
  - `经济学` (or `economics`)
  - `人文社科` (or `humanities`)
  - `高考作文通识大讲义` (or `essay`)
  - `英语` (or `english`)
- You can push `.md` files and images directly to `lectures-inbox/` on GitHub, pull locally, and build incrementally:

```bash
git pull --ff-only
uv run --with pillow python3 scripts/build_site.py --edition both --allow-partial
./scripts/deploy_vps.sh --skip-build --allow-partial
```

Note: Using `build_site.py` without `--allow-partial` enforces that all primary source mounts exist, preventing accidental catalog wipes when network mounts are offline. `lectures-inbox/` courses merge cleanly alongside mounted courses.
