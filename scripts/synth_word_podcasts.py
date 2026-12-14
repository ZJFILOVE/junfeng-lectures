#!/usr/bin/env python3
"""
Fish Audio 3.0 (`s3-pro-free`) 3-Voice Dual-Host Word Podcast Synthesizer.

Generates one ~45-55s 3-voice WebM Opus (18 kbps VBR mono, cues_to_front=1)
track per vocabulary word at:
  /home/zhu/Projects/junfeng-lectures/site/audio/words/<bucket>/<slug>.webm

Voice Cast (all Fish Audio 3.0 `s3-pro-free` with `temperature: 0.80`, `top_p: 0.80`):
- spk 0: Female Chinese Host (`活力女声`, bf6c479f5a384b8d857310030035824b)
- spk 1: Male Chinese Co-host (`青年男声`, 54bb123f256947d08eb184541793926d)
- spk 2: Native English Demo Voice (`Maya_Intl`, 97658b3f0c3b48c99384bcd50851db3d)

Features:
- Turn-level parallel HTTP synthesis in `per-turn` mode (dedicated turn pool + word pool
  so all turns of a word synthesize concurrently with zero thread-pool deadlock).
- Gentle silence trimming (`-46dB`) + conversational breathing gaps (`0.13s` between
  Chinese turns, `0.20s` before native English turns) + unified `loudnorm=I=-16:TP=-1.5:LRA=11`.
- Producer-consumer `--watch` mode tails `/home/zhu/讲义/英语/word_deep_cards_cache.jsonl`.
- Strict HTTP 402 handling: immediately stops all synthesis, flushes manifest, exits 42
  (NEVER silently switches TTS providers).
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import random
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from word_card_utils import (
    FISH_VOICE_FEMALE_PRIMARY,
    FISH_VOICE_MALE_PRIMARY,
    FISH_VOICE_NATIVE_EN,
    word_audio_rel_path,
    word_key,
)

PROJECT_ROOT = SCRIPT_DIR.parent
SITE_DIR = PROJECT_ROOT / "site"
CACHE_JSONL = Path("/home/zhu/讲义/英语/word_deep_cards_cache.jsonl")
DONE_SENTINEL = Path("/home/zhu/讲义/英语/.word_cards_gen_done")
AUDIO_MANIFEST_JSONL = Path("/home/zhu/讲义/英语/word_audio_manifest.jsonl")
FISH_ENV_FILE = Path("/home/zhu/.config/fish-audio/env.sh")

DEFAULT_FISH_MODEL = "s3-pro-free"
MIN_VALID_DURATION_S = 15.0
MAX_VALID_DURATION_S = 140.0


class QuotaExhaustedError(RuntimeError):
    pass


def load_fish_config(env_file: Path = FISH_ENV_FILE) -> Tuple[str, str]:
    api_key = (os.environ.get("FISH_API_KEY") or os.environ.get("FISH_AUDIO_API_KEY") or "").strip()
    base_url = os.environ.get("FISH_AUDIO_BASE_URL", "").strip()

    if (not api_key or not base_url) and env_file.exists():
        for raw_line in env_file.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("export "):
                line = line[len("export "):].strip()
            if "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k in ("FISH_API_KEY", "FISH_AUDIO_API_KEY") and not api_key:
                if not v.startswith("$"):
                    api_key = v
            elif k == "FISH_AUDIO_BASE_URL" and not base_url:
                base_url = v

    if not base_url:
        base_url = "https://api.fish.audio"
    return api_key, base_url.rstrip("/")


class FishHTTPClient:
    def __init__(self, api_key: str, base_url: str, model: str = DEFAULT_FISH_MODEL, max_retries: int = 5):
        self.api_key = api_key
        self.base_url = base_url
        self.model = model
        self.max_retries = max_retries
        self._proxy_lock = threading.Lock()
        self._use_local_proxy = False
        self._throttle_lock = threading.Lock()
        self._throttle_until = 0.0

    def _open_request(self, req: urllib.request.Request, timeout: int = 120) -> bytes:
        has_env_proxy = bool(os.environ.get("https_proxy") or os.environ.get("http_proxy"))
        if self._use_local_proxy and not has_env_proxy:
            opener = urllib.request.build_opener(
                urllib.request.ProxyHandler({
                    "http": "http://127.0.0.1:7897",
                    "https": "http://127.0.0.1:7897",
                })
            )
            with opener.open(req, timeout=timeout) as resp:
                return resp.read()
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.URLError:
            if not has_env_proxy:
                opener = urllib.request.build_opener(
                    urllib.request.ProxyHandler({
                        "http": "http://127.0.0.1:7897",
                        "https": "http://127.0.0.1:7897",
                    })
                )
                with opener.open(req, timeout=timeout) as resp:
                    data = resp.read()
                with self._proxy_lock:
                    self._use_local_proxy = True
                return data
            raise

    def tts(self, payload: Dict[str, Any], stop_event: threading.Event) -> bytes:
        endpoint = f"{self.base_url}/v1/tts"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
            "model": self.model,
        }
        attempt = 0
        while True:
            if stop_event.is_set():
                raise RuntimeError("Synthesis stopped")
            with self._throttle_lock:
                wait_s = self._throttle_until - time.monotonic()
            if wait_s > 0:
                time.sleep(min(wait_s, 10.0))

            req = urllib.request.Request(endpoint, data=body, headers=headers, method="POST")
            try:
                audio_bytes = self._open_request(req, timeout=120)
                if len(audio_bytes) < 512:
                    raise RuntimeError(f"Fish Audio returned suspiciously small response ({len(audio_bytes)} bytes)")
                return audio_bytes
            except urllib.error.HTTPError as exc:
                err_body = ""
                try:
                    err_body = exc.read().decode("utf-8", errors="replace")[:400]
                except Exception:
                    pass
                status = exc.code
                if status == 402:
                    stop_event.set()
                    raise QuotaExhaustedError(f"Fish Audio HTTP 402 hard quota exhausted: {err_body}")
                if status in (429, 500, 502, 503, 504) and attempt < self.max_retries:
                    backoff = min(30.0, 2.0 * (2 ** attempt)) + random.uniform(0.4, 1.8)
                    if status == 429:
                        with self._throttle_lock:
                            self._throttle_until = max(self._throttle_until, time.monotonic() + min(backoff, 6.0))
                    attempt += 1
                    time.sleep(backoff)
                    continue
                raise RuntimeError(f"Fish Audio HTTP {status}: {err_body}")
            except Exception as exc:
                if attempt < self.max_retries and not stop_event.is_set():
                    backoff = min(20.0, 1.5 * (2 ** attempt)) + random.uniform(0.3, 1.2)
                    attempt += 1
                    time.sleep(backoff)
                    continue
                raise


def ffprobe_audio(path: Path) -> Optional[Dict[str, Any]]:
    if not path.is_file() or path.stat().st_size < 256:
        return None
    try:
        res = subprocess.run(
            [
                "ffprobe", "-v", "error",
                "-show_entries", "format=duration:stream=codec_name,channels",
                "-of", "json",
                str(path),
            ],
            capture_output=True,
            text=True,
            timeout=15,
            check=True,
        )
        info = json.loads(res.stdout)
        dur = float(info.get("format", {}).get("duration") or 0.0)
        streams = info.get("streams") or []
        codec = streams[0].get("codec_name") if streams else ""
        channels = int(streams[0].get("channels") or 0) if streams else 0
        return {"duration": dur, "codec_name": codec, "channels": channels, "bytes": path.stat().st_size}
    except Exception:
        return None


def is_valid_webm(path: Path) -> Tuple[bool, Optional[Dict[str, Any]]]:
    info = ffprobe_audio(path)
    if not info:
        return False, None
    ok = (
        info["codec_name"] == "opus"
        and info["channels"] == 1
        and MIN_VALID_DURATION_S <= info["duration"] <= MAX_VALID_DURATION_S
    )
    return ok, info


def encode_webm_opus(src_audio: Path, dst_webm: Path) -> None:
    dst_webm.parent.mkdir(parents=True, exist_ok=True)
    tmp_webm = dst_webm.with_name(f".{dst_webm.name}.tmp.{threading.get_ident()}.webm")
    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(src_audio),
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-c:a", "libopus",
                "-b:a", "18k",
                "-vbr", "on",
                "-compression_level", "10",
                "-application", "voip",
                "-ac", "1",
                "-f", "webm",
                "-cues_to_front", "1",
                str(tmp_webm),
            ],
            check=True,
            capture_output=True,
            text=True,
            timeout=60,
        )
        ok, info = is_valid_webm(tmp_webm)
        if not ok:
            raise RuntimeError(f"Encoded WebM failed probe validation: {info}")
        os.replace(tmp_webm, dst_webm)
    finally:
        if tmp_webm.exists():
            tmp_webm.unlink(missing_ok=True)


def synthesize_word(
    record: Dict[str, Any],
    client: FishHTTPClient,
    turn_pool: concurrent.futures.ThreadPoolExecutor,
    ffmpeg_sem: threading.Semaphore,
    stop_event: threading.Event,
    female_id: str,
    male_id: str,
    en_id: str,
    out_path: Optional[Path] = None,
) -> Dict[str, Any]:
    w = record["w"]
    wk = word_key(w)
    dialogue = record["dialogue"]
    rel_path = word_audio_rel_path(w)
    dst_webm = out_path or (SITE_DIR / rel_path)

    voice_by_spk = {0: female_id, 1: male_id, 2: en_id}

    def fetch_turn_audio(idx: int, turn: Dict[str, Any]) -> Tuple[int, int, bytes]:
        spk = int(turn.get("spk", 0))
        txt = str(turn.get("text") or "").strip()
        ref_id = voice_by_spk.get(spk, female_id)
        payload = {
            "text": txt,
            "reference_id": ref_id,
            "temperature": 0.80,
            "top_p": 0.80,
            "format": "mp3",
            "mp3_bitrate": 128,
            "chunk_length": 250,
            "max_new_tokens": 1024,
            "latency": "balanced",
            "normalize": True,
        }
        return idx, spk, client.tts(payload, stop_event)

    # Dispatch all turns of this word concurrently to turn_pool
    futs = [turn_pool.submit(fetch_turn_audio, idx, turn) for idx, turn in enumerate(dialogue)]
    turn_results: List[Optional[Tuple[int, bytes]]] = [None] * len(dialogue)
    for fut in concurrent.futures.as_completed(futs):
        idx, spk, raw_bytes = fut.result()
        turn_results[idx] = (spk, raw_bytes)

    with tempfile.TemporaryDirectory(prefix="wc_tts_") as tmpdir_str:
        tmpdir = Path(tmpdir_str)
        mp3_paths: List[Path] = []
        filter_parts: List[str] = []
        concat_inputs: List[str] = []
        cmd: List[str] = ["ffmpeg", "-y", "-v", "error"]

        for idx, item in enumerate(turn_results):
            assert item is not None
            spk, raw_bytes = item
            t_mp3 = tmpdir / f"t_{idx:02d}.mp3"
            t_mp3.write_bytes(raw_bytes)
            mp3_paths.append(t_mp3)
            cmd.extend(["-i", str(t_mp3)])

            next_spk = turn_results[idx + 1][0] if idx + 1 < len(turn_results) and turn_results[idx + 1] else spk
            pad_s = 0.14 if idx == len(turn_results) - 1 else (0.36 if next_spk == 2 or spk == 2 else 0.20)
            filter_parts.append(
                f"[{idx}:a]"
                "aresample=24000,"
                "aformat=sample_fmts=fltp:channel_layouts=mono,"
                "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.04,"
                "areverse,"
                "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.08,"
                "areverse,"
                "afade=t=in:st=0:d=0.008,"
                f"apad=pad_dur={pad_s:.2f}"
                f"[a{idx}]"
            )
            concat_inputs.append(f"[a{idx}]")

        n_turns = len(turn_results)
        filter_complex = (
            ";".join(filter_parts)
            + f";{''.join(concat_inputs)}concat=n={n_turns}:v=0:a=1[cat];"
            "[cat]loudnorm=I=-16:TP=-1.5:LRA=11[out]"
        )
        dst_webm.parent.mkdir(parents=True, exist_ok=True)
        tmp_webm = dst_webm.with_name(f".{dst_webm.name}.tmp.{threading.get_ident()}.webm")
        cmd.extend([
            "-filter_complex", filter_complex,
            "-map", "[out]",
            "-c:a", "libopus",
            "-b:a", "18k",
            "-vbr", "on",
            "-compression_level", "10",
            "-application", "voip",
            "-ac", "1",
            "-f", "webm",
            "-cues_to_front", "1",
            str(tmp_webm),
        ])
        try:
            with ffmpeg_sem:
                try:
                    subprocess.run(cmd, check=True, capture_output=True, text=True, timeout=60)
                    ok, info = is_valid_webm(tmp_webm)
                    if not ok:
                        raise RuntimeError(f"Single-pass encoded WebM failed probe: {info}")
                    os.replace(tmp_webm, dst_webm)
                except Exception:
                    if tmp_webm.exists():
                        tmp_webm.unlink(missing_ok=True)
                    # Fallback multi-step ffmpeg if single-pass filter_complex fails
                    turn_wavs: List[Path] = []
                    for idx, item in enumerate(turn_results):
                        assert item is not None
                        spk, _ = item
                        t_mp3 = mp3_paths[idx]
                        t_wav = tmpdir / f"t_{idx:02d}.wav"
                        next_spk = turn_results[idx + 1][0] if idx + 1 < len(turn_results) and turn_results[idx + 1] else spk
                        pad_s = 0.14 if idx == len(turn_results) - 1 else (0.36 if next_spk == 2 or spk == 2 else 0.20)
                        subprocess.run(
                            [
                                "ffmpeg", "-y", "-v", "error",
                                "-i", str(t_mp3),
                                "-af", (
                                    "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.04,"
                                    "areverse,"
                                    "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.08,"
                                    "areverse,"
                                    "afade=t=in:st=0:d=0.008,"
                                    f"apad=pad_dur={pad_s:.2f}"
                                ),
                                "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le",
                                str(t_wav),
                            ],
                            check=True,
                            capture_output=True,
                            timeout=30,
                        )
                        turn_wavs.append(t_wav)
                    concat_txt = tmpdir / "concat.txt"
                    concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in turn_wavs), encoding="utf-8")
                    merged_wav = tmpdir / "merged.wav"
                    subprocess.run(
                        ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", str(merged_wav)],
                        check=True, capture_output=True, timeout=30,
                    )
                    encode_webm_opus(merged_wav, dst_webm)
        finally:
            if tmp_webm.exists():
                tmp_webm.unlink(missing_ok=True)

    info = ffprobe_audio(dst_webm)
    assert info is not None
    return {
        "w_key": wk,
        "w": w,
        "audio": rel_path,
        "dur": round(info["duration"], 3),
        "bytes": info["bytes"],
        "mode": "per-turn-3v",
    }


def load_cache_records(cache_path: Path) -> Dict[str, Dict[str, Any]]:
    records: Dict[str, Dict[str, Any]] = {}
    if not cache_path.is_file():
        return records
    with cache_path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
            except Exception:
                continue
            if isinstance(rec, dict) and rec.get("w") and isinstance(rec.get("dialogue"), list):
                wk = word_key(rec["w"])
                records[wk] = rec
    return records


def run_pilot(args: argparse.Namespace, client: FishHTTPClient, ffmpeg_sem: threading.Semaphore) -> int:
    pilot_file = Path(args.pilot_file) if args.pilot_file else None
    if pilot_file and pilot_file.is_file():
        data = json.loads(pilot_file.read_text(encoding="utf-8"))
        if isinstance(data, dict) and "dialogue" in data:
            rec = data
        else:
            raise RuntimeError(f"Invalid pilot JSON in {pilot_file}")
    else:
        records = load_cache_records(Path(args.cache_jsonl))
        wk = word_key(args.pilot)
        if wk not in records:
            raise RuntimeError(f"Pilot word {args.pilot!r} not found in {args.cache_jsonl} and no --pilot-file given")
        rec = records[wk]

    stop_event = threading.Event()
    out_path = Path(args.pilot_out) if args.pilot_out else (SITE_DIR / word_audio_rel_path(rec["w"]))
    t0 = time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as turn_pool:
        res = synthesize_word(
            rec,
            client,
            turn_pool,
            ffmpeg_sem,
            stop_event,
            female_id=args.female_id,
            male_id=args.male_id,
            en_id=args.en_id,
            out_path=out_path,
        )
    elapsed = time.monotonic() - t0
    res["elapsed_s"] = round(elapsed, 2)
    res["out_path"] = str(out_path)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


def run_batch_or_watch(args: argparse.Namespace, client: FishHTTPClient, ffmpeg_sem: threading.Semaphore) -> int:
    cache_path = Path(args.cache_jsonl)
    manifest_path = Path(args.manifest_jsonl)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    sentinel_path = Path(args.done_sentinel)

    stop_event = threading.Event()
    manifest_lock = threading.Lock()
    dispatched: set[str] = set()
    completed = 0
    skipped = 0
    failed: Dict[str, str] = {}
    quota_error: Optional[QuotaExhaustedError] = None

    def append_manifest(item: Dict[str, Any]) -> None:
        line = json.dumps(item, ensure_ascii=False, separators=(",", ":")) + "\n"
        with manifest_lock:
            with manifest_path.open("a", encoding="utf-8") as mf:
                mf.write(line)
                mf.flush()

    t_start = time.monotonic()
    last_log = 0.0
    in_flight: Dict[concurrent.futures.Future, str] = {}
    file_offset = 0

    existing_manifest: Dict[str, Dict[str, Any]] = {}
    if not args.force and manifest_path.is_file():
        with manifest_path.open("r", encoding="utf-8") as mf:
            for line in mf:
                s = line.strip()
                if not s:
                    continue
                try:
                    m = json.loads(s)
                    if isinstance(m, dict) and m.get("w_key") and float(m.get("dur") or 0) >= MIN_VALID_DURATION_S:
                        existing_manifest[m["w_key"]] = m
                except Exception:
                    pass

    word_workers = min(220, max(16, args.workers // 2))
    with (
        concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as turn_pool,
        concurrent.futures.ThreadPoolExecutor(max_workers=word_workers) as word_pool,
    ):
        def worker_task(rec: Dict[str, Any]) -> Tuple[str, Optional[Dict[str, Any]], Optional[Exception]]:
            wk = word_key(rec["w"])
            dst = SITE_DIR / word_audio_rel_path(rec["w"])
            if not args.force and dst.is_file() and dst.stat().st_size >= 20480:
                if wk in existing_manifest:
                    return "skipped", existing_manifest[wk], None
                ok, info = is_valid_webm(dst)
                if ok and info is not None:
                    return "skipped", {
                        "w_key": wk,
                        "w": rec["w"],
                        "audio": word_audio_rel_path(rec["w"]),
                        "dur": round(info["duration"], 3),
                        "bytes": info["bytes"],
                        "mode": "existing",
                    }, None
            try:
                res = synthesize_word(
                    rec,
                    client,
                    turn_pool,
                    ffmpeg_sem,
                    stop_event,
                    female_id=args.female_id,
                    male_id=args.male_id,
                    en_id=args.en_id,
                )
                return "ok", res, None
            except QuotaExhaustedError as qe:
                return "quota", None, qe
            except Exception as exc:
                return "err", None, exc

        if cache_path.is_file():
            with cache_path.open("r", encoding="utf-8") as cf:
                while True:
                    line = cf.readline()
                    if not line:
                        file_offset = cf.tell()
                        break
                    s = line.strip()
                    if not s:
                        continue
                    try:
                        rec = json.loads(s)
                    except Exception:
                        continue
                    if not isinstance(rec, dict) or not rec.get("w") or not isinstance(rec.get("dialogue"), list):
                        continue
                    wk = word_key(rec["w"])
                    if wk in dispatched:
                        continue
                    dispatched.add(wk)
                    fut = word_pool.submit(worker_task, rec)
                    in_flight[fut] = wk

        print(
            f"[synth] Initial queue: {len(dispatched)} word(s) | watch={args.watch} | "
            f"turn_workers={args.workers} word_workers={word_workers} | model={args.model}",
            flush=True,
        )

        while True:
            if args.watch and not stop_event.is_set() and cache_path.is_file():
                with cache_path.open("r", encoding="utf-8") as cf:
                    cf.seek(file_offset)
                    while True:
                        line = cf.readline()
                        if not line:
                            file_offset = cf.tell()
                            break
                        s = line.strip()
                        if not s:
                            continue
                        try:
                            rec = json.loads(s)
                        except Exception:
                            continue
                        if not isinstance(rec, dict) or not rec.get("w") or not isinstance(rec.get("dialogue"), list):
                            continue
                        wk = word_key(rec["w"])
                        if wk in dispatched:
                            continue
                        dispatched.add(wk)
                        fut = word_pool.submit(worker_task, rec)
                        in_flight[fut] = wk

            done_futs = [f for f in list(in_flight.keys()) if f.done()]
            for fut in done_futs:
                wk = in_flight.pop(fut)
                try:
                    status, payload, exc = fut.result()
                except Exception as exc:
                    status, payload, exc = "err", None, exc

                if status == "ok" and payload:
                    completed += 1
                    append_manifest(payload)
                    failed.pop(wk, None)
                elif status == "skipped" and payload:
                    skipped += 1
                    failed.pop(wk, None)
                elif status == "quota":
                    quota_error = exc  # type: ignore[assignment]
                    stop_event.set()
                else:
                    failed[wk] = str(exc)
                    print(f"[synth][ERR] {wk}: {exc}", file=sys.stderr, flush=True)

            now = time.monotonic()
            if now - last_log >= 15.0:
                last_log = now
                elapsed = now - t_start
                rate = completed / max(elapsed, 1.0) * 60.0
                print(
                    f"[synth] dispatched={len(dispatched)} done={completed} skipped={skipped} "
                    f"in_flight={len(in_flight)} failed={len(failed)} rate={rate:.1f}/min elapsed={elapsed:.0f}s",
                    flush=True,
                )

            if quota_error is not None:
                for f in list(in_flight.keys()):
                    f.cancel()
                print(f"[synth][FATAL] {quota_error}", file=sys.stderr, flush=True)
                return 42

            if not in_flight:
                if not args.watch:
                    break
                if sentinel_path.is_file():
                    size_now = cache_path.stat().st_size if cache_path.is_file() else 0
                    if size_now <= file_offset:
                        break
                    continue
                time.sleep(2.0)
            else:
                time.sleep(0.25)

    elapsed = time.monotonic() - t_start
    print(
        f"[synth] FINISHED in {elapsed:.1f}s | dispatched={len(dispatched)} "
        f"synthesized={completed} skipped={skipped} failed={len(failed)}",
        flush=True,
    )
    if failed:
        fail_log = Path("/home/zhu/讲义/英语/word_audio_failed.json")
        fail_log.write_text(json.dumps(failed, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[synth] Failed words written to {fail_log}", file=sys.stderr, flush=True)
        return 1
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Fish Audio 3.0 3-Voice Word Podcast Synthesizer")
    parser.add_argument("--cache-jsonl", default=str(CACHE_JSONL))
    parser.add_argument("--manifest-jsonl", default=str(AUDIO_MANIFEST_JSONL))
    parser.add_argument("--done-sentinel", default=str(DONE_SENTINEL))
    parser.add_argument("--model", default=DEFAULT_FISH_MODEL)
    parser.add_argument("--mode", choices=("per-turn",), default="per-turn")
    parser.add_argument("--female-id", default=FISH_VOICE_FEMALE_PRIMARY)
    parser.add_argument("--male-id", default=FISH_VOICE_MALE_PRIMARY)
    parser.add_argument("--en-id", default=FISH_VOICE_NATIVE_EN)
    parser.add_argument("--workers", type=int, default=35)
    parser.add_argument("--ffmpeg-workers", type=int, default=min(12, os.cpu_count() or 8))
    parser.add_argument("--watch", action="store_true")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--pilot", default="", help="Run single-word pilot for given word")
    parser.add_argument("--pilot-file", default="", help="Optional JSON file containing single word record for pilot")
    parser.add_argument("--pilot-out", default="", help="Optional output path for pilot webm")
    args = parser.parse_args()

    api_key, base_url = load_fish_config()
    if not api_key:
        print(f"ERROR: FISH_API_KEY not found in env or {FISH_ENV_FILE}", file=sys.stderr)
        return 1

    client = FishHTTPClient(api_key=api_key, base_url=base_url, model=args.model)
    ffmpeg_sem = threading.Semaphore(max(1, args.ffmpeg_workers))

    if args.pilot:
        return run_pilot(args, client, ffmpeg_sem)
    return run_batch_or_watch(args, client, ffmpeg_sem)


if __name__ == "__main__":
    raise SystemExit(main())
