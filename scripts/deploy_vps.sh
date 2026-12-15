#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PROXY_PY="$ROOT_DIR/scripts/vps_proxy.py"

if [ -f "$ROOT_DIR/.env.deploy" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env.deploy"
  set +a
fi

SKIP_BUILD=0
ALLOW_PARTIAL=0
EDITION="${EDITION:-}"

for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    --allow-partial) ALLOW_PARTIAL=1 ;;
    --edition=*) EDITION="${arg#*=}" ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--skip-build] [--allow-partial] [--edition=orig|tikz|both]" >&2
      exit 2
      ;;
  esac
done

if [ -z "$EDITION" ]; then
  EDITION="orig"
  if [ -d "${TIKZ_SOURCE_DIR:-$HOME/讲义_tikz}" ]; then
    EDITION="both"
  fi
fi

VPS_HOST="${VPS_HOST:-}"
VPS_USER="${VPS_USER:-root}"
VPS_SSH_KEY="${VPS_SSH_KEY:-}"
VPS_KNOWN_HOSTS="${VPS_KNOWN_HOSTS:-$HOME/.ssh/known_hosts}"
VPS_REMOTE_BASE="${VPS_REMOTE_BASE:-/srv/junfeng-lectures}"
SITE_URL="${SITE_URL:-https://zhujunfeng.top/lectures/}"

if [ -z "$VPS_HOST" ]; then
  echo "Error: VPS_HOST is not set. Copy .env.deploy.example to .env.deploy and fill it in." >&2
  exit 2
fi

if [ "$SKIP_BUILD" -eq 0 ]; then
  echo "==> 1. Building catalog ($EDITION), rewriting Markdown, optimizing images, and syncing media..."
  BUILD_ARGS=(--edition "$EDITION")
  if [ "$ALLOW_PARTIAL" -eq 1 ]; then
    BUILD_ARGS+=(--allow-partial)
  fi
  if python3 -c "import PIL" 2>/dev/null; then
    python3 "$ROOT_DIR/scripts/build_site.py" "${BUILD_ARGS[@]}"
  else
    uv run --with pillow python3 "$ROOT_DIR/scripts/build_site.py" "${BUILD_ARGS[@]}"
  fi
  echo "==> 1.1. Building English per-chapter vocabulary highlights..."
  python3 "$ROOT_DIR/scripts/build_vocab_highlights.py"
  echo "==> 1.2. Building 12-theme interactive vocabulary lexicon..."
  python3 "$ROOT_DIR/scripts/build_thematic_lexicon.py"
else
  echo "==> 1. Skipping build_site.py (--skip-build)"
fi

echo "==> 1a. Stamping static asset cache-busters (?v=<hash>)..."
python3 "$ROOT_DIR/scripts/stamp_assets.py"

echo "==> 1b. Pre-compressing static text assets (.gz level 9 for nginx gzip_static)..."
python3 - "$ROOT_DIR/site" <<'PY'
import gzip, os, pathlib, sys
site = pathlib.Path(sys.argv[1])

patterns = (
    "*.js", "*.css", "*.html", "manifest.json", "sitemap.xml",
    "modules/*.js", "vendor/*.js", "vendor/*.css",
    "data/*.json", "data/vocab/*.json", "data/catalog/*/*.json",
    "data/lexicon/*.json", "data/scenes/*.json", "data/word_cards/*.json",
    "content/**/*.md", "content-tikz/**/*.md",
    "boards/**/*.json",
    "assets/**/*.svg", "audio/**/audio_manifest.json",
)

targets = []
for pat in patterns:
    targets.extend(site.glob(pat))

for gz in site.rglob("*.gz"):
    src = pathlib.Path(str(gz)[:-3])
    if not src.exists():
        gz.unlink()

created = 0
for src in targets:
    if not src.is_file() or src.stat().st_size < 1024:
        continue
    gz = pathlib.Path(str(src) + ".gz")
    src_st = src.stat()
    if gz.exists() and gz.stat().st_mtime_ns == src_st.st_mtime_ns:
        continue
    raw = src.read_bytes()
    with gzip.open(gz, "wb", compresslevel=9) as f:
        f.write(raw)
    os.utime(gz, ns=(src_st.st_atime_ns, src_st.st_mtime_ns))
    created += 1

print(f"Pre-compressed {created} file(s)")
PY

SSH_OPTS=(-o BatchMode=yes -o StrictHostKeyChecking=accept-new -o "UserKnownHostsFile=$VPS_KNOWN_HOSTS")
if [ -n "$VPS_SSH_KEY" ]; then
  SSH_OPTS+=(-i "$VPS_SSH_KEY")
fi
if [ -n "${VPS_PROXY_PORT:-}" ]; then
  SSH_OPTS+=(-o "ProxyCommand=python3 $PROXY_PY %h %p")
fi

RSYNC_RSH="ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o 'UserKnownHostsFile=$VPS_KNOWN_HOSTS'"
if [ -n "$VPS_SSH_KEY" ]; then
  RSYNC_RSH+=" -i '$VPS_SSH_KEY'"
fi
if [ -n "${VPS_PROXY_PORT:-}" ]; then
  RSYNC_RSH+=" -o 'ProxyCommand=python3 $PROXY_PY %h %p'"
fi

REL_NAME="$(date -u +%Y%m%dT%H%M%SZ)"
PREV_REL="$(ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}" "readlink -f '$VPS_REMOTE_BASE/current' 2>/dev/null || true")"

echo "==> 2. Uploading atomic release '$REL_NAME' to ${VPS_HOST}:$VPS_REMOTE_BASE/releases/$REL_NAME/..."
ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}" \
  "mkdir -p '$VPS_REMOTE_BASE/releases/$REL_NAME/lectures' '$VPS_REMOTE_BASE/media/audio' '$VPS_REMOTE_BASE/media/pdfs'"

if command -v rsync >/dev/null 2>&1; then
  RSYNC_LINK_OPT=()
  if [ -n "$PREV_REL" ]; then
    RSYNC_LINK_OPT=(--link-dest="$PREV_REL/lectures")
  fi
  rsync -avz --delete "${RSYNC_LINK_OPT[@]}" \
    --exclude='/audio' --exclude='/pdfs' --exclude='*.tex' \
    -e "$RSYNC_RSH" "$ROOT_DIR/site/" "${VPS_USER}@${VPS_HOST}:$VPS_REMOTE_BASE/releases/$REL_NAME/lectures/"

  echo "==> 3. Incrementally syncing audio/ and pdfs/ to ${VPS_REMOTE_BASE}/media/..."
  if [ -d "$ROOT_DIR/site/audio" ]; then
    rsync -avz --delete-during -e "$RSYNC_RSH" "$ROOT_DIR/site/audio/" "${VPS_USER}@${VPS_HOST}:$VPS_REMOTE_BASE/media/audio/"
  fi
  if [ -d "$ROOT_DIR/site/pdfs" ]; then
    rsync -avz --delete -e "$RSYNC_RSH" "$ROOT_DIR/site/pdfs/" "${VPS_USER}@${VPS_HOST}:$VPS_REMOTE_BASE/media/pdfs/"
  fi
else
  tar -C "$ROOT_DIR/site" --exclude='./audio' --exclude='./pdfs' --exclude='*.tex' -czf - . | \
    ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}" "tar -xzf - -C '$VPS_REMOTE_BASE/releases/$REL_NAME/lectures'"
  for subdir in audio pdfs; do
    if [ -d "$ROOT_DIR/site/$subdir" ]; then
      tar -C "$ROOT_DIR/site/$subdir" -czf - . | \
        ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}" "tar -xzf - -C '$VPS_REMOTE_BASE/media/$subdir'"
    fi
  done
fi

echo "==> 4. Linking persistent media and swapping current release atomically..."
ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}" bash -s -- "$VPS_REMOTE_BASE" "$REL_NAME" <<'EOS'
set -euo pipefail
BASE="$1"
REL="$2"
REL_DIR="$BASE/releases/$REL"

rm -rf "$REL_DIR/lectures/audio" "$REL_DIR/lectures/pdfs"
ln -sfn "$BASE/media/audio" "$REL_DIR/lectures/audio"
ln -sfn "$BASE/media/pdfs" "$REL_DIR/lectures/pdfs"

if [ -L "$BASE/current" ]; then
  ln -sfn "$REL_DIR" "$BASE/.next_current"
  mv -Tf "$BASE/.next_current" "$BASE/current"
elif [ -d "$BASE/current" ]; then
  mv "$BASE/current" "$BASE/releases/legacy-$REL"
  ln -sfn "$REL_DIR" "$BASE/current"
else
  ln -sfn "$REL_DIR" "$BASE/current"
fi

# Retain newest 2 release directories
ls -1dt "$BASE"/releases/* 2>/dev/null | tail -n +3 | xargs -r rm -rf
du -sh "$BASE/current/lectures" "$BASE/media/audio" "$BASE/media/pdfs" 2>/dev/null || true
EOS

echo "==> Published to $SITE_URL (release $REL_NAME)"
