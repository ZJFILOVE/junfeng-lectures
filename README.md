# Junfeng Lectures (`zhujunfeng.top/lectures/`)

Native web lecture reader and course catalog with KaTeX math rendering, TikZ SVG/WebP figures, synchronized Meridian Audio Studio, split-view reader, reading progress tracking, and incremental static builds.

## Repository Structure

```text
junfeng-lectures/
├── site/                    # Frontend static app (HTML/CSS/ES modules)
│   ├── index.html           # Shell HTML (lazy-loads Audio Studio & Meridian Extras)
│   ├── app.js               # Core catalog, router, Markdown/KaTeX renderer, split mode
│   ├── modules/             # ES modules (cast-data, vocab-engine, reading-progress, lightbox-panzoom, mindmap-enhancer)
│   ├── audio-studio.js      # Lazy-loaded audio player & synced lyric transcripts
│   ├── meridian-extras.js   # Lazy-loaded Cast Universe SVG graph & thematic lexicon
│   ├── fx-suite.js          # Backdrop rotator, Pomodoro dock, scroll reveal, reader controls
│   └── style.css            # Base styles, light/dark themes, reader & mindmap styles
├── lectures-inbox/          # Git-tracked dropzone for adding new lectures via GitHub
├── scripts/
│   ├── build_site.py        # Incremental catalog builder, image/SVG optimizer, link/title fixer
│   ├── build_thematic_lexicon.py # Sharded vocabulary builder
│   ├── stamp_assets.py      # Deterministic SHA-256 ?v= cache-busting stamper
│   ├── deploy_vps.sh        # Atomic symlink-release deployment script
│   ├── vps_proxy.py         # HTTP CONNECT stdio proxy helper
│   └── upload_r2.py         # Optional Cloudflare R2 media uploader
└── .env.deploy.example      # Deployment configuration template (copy to .env.deploy)
```

> **Note:** Large generated media and course payloads (`site/content/`, `site/content-tikz/`, `site/assets/`, `site/audio/`, `site/pdfs/`, `site/data/`, `*.gz`) are excluded from Git via `.gitignore`.

## Adding Lectures via GitHub

1. Add Markdown files and images under `lectures-inbox/<subject>/<course>/<chapter>.md`.
2. Commit and push to GitHub (or pull down to the build machine).
3. Rebuild incrementally and deploy:

```bash
cp .env.deploy.example .env.deploy   # fill in VPS_HOST, VPS_SSH_KEY, etc.
uv run --with pillow python3 scripts/build_site.py --edition both
./scripts/deploy_vps.sh --skip-build
```

### Build Flags (`scripts/build_site.py`)

- `--edition {orig,tikz,both}`: Build standard edition, TikZ edition, or both.
- `--inbox <dir>`: Override extra lecture source directory (default: `lectures-inbox/`).
- `--id-mode {stable,legacy}`: Deterministic course/chapter slugs (writes `site/data/id-aliases.json` for backward compatibility).
- `--allow-partial`: Allow building when optional external mounts are offline (by default, `build_site.py` aborts with exit code 2 if mounts are missing or total docs drop > 10%).
- `--out <dir>`: Build into an alternate staging directory instead of `site/`.
