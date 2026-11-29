#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Unified, multi-stage cached video factory for vizmatic-public-videos.

Caches each stage independently so unchanged work is never repeated:
  1. voice  -- skipped when script.json, voice settings, and audio/*.wav match
  2. score  -- for a video with a score of its own: meta.json["score"] names a script that writes
               film.json["mix"]["music"], or score.json is a plan for `vizmatic narrated score`.
               Skipped when the timing and the files of the score match
  3. mix    -- skipped when timing.json, audio/*.wav, the score, and film.json["mix"] match
  4. render -- skipped when picture + audio match; remuxes audio in <1s without
               re-rendering video frames when only narration.wav changed.

--master renders 3840x2160 at 60 fps in half floats on the GPU, makes a 1080p copy, and checks both.
--jobs N renders any movie in parts, N processes at a time. --verify checks a movie after its render.

Defaults to free local Kokoro narration. Loads .env from the repository root so setting
VIZMATIC_VOICE_PROVIDER=elevenlabs + ELEVENLABS_VOICE=liam opts into ElevenLabs cleanly.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import deliver
import parts

REPO_ROOT = Path(__file__).resolve().parent.parent
VIDEOS_DIR = REPO_ROOT / "videos"
VIZ_CLI = REPO_ROOT / "node_modules/vizmatic/dist/cli.js"
TSC_BIN = (
    REPO_ROOT / "node_modules/vizmatic/node_modules/typescript/bin/tsc"
    if (REPO_ROOT / "node_modules/vizmatic/node_modules/typescript/bin/tsc").is_file()
    else REPO_ROOT / "node_modules/typescript/bin/tsc"
)
GLOBAL_TRIGGERS = ("factory/", "package.json", "package-lock.json", "tsconfig.base.json", ".github/workflows/pages.yml")


def load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


def discover_videos() -> dict[str, Path]:
    found: dict[str, Path] = {}
    for film_json in sorted(VIDEOS_DIR.rglob("film.json")):
        rel = film_json.parent.relative_to(VIDEOS_DIR).as_posix()
        found[rel] = film_json.parent
    return found


def changed_videos(base_ref: str, all_videos: dict[str, Path]) -> list[str]:
    try:
        out = subprocess.check_output(
            ["git", "-C", str(REPO_ROOT), "diff", "--name-only", f"{base_ref}...HEAD"],
            text=True,
        )
    except subprocess.CalledProcessError:
        return list(all_videos.keys())
    paths = [p.strip() for p in out.splitlines() if p.strip()]
    if any(p.startswith(GLOBAL_TRIGGERS) for p in paths):
        print("factory/engine or Vizmatic version changed -> selecting all videos", flush=True)
        return list(all_videos.keys())
    return [slug for slug in all_videos if any(p.startswith(f"videos/{slug}/") for p in paths)]


def run_cmd(cmd: list[str], cwd: Path) -> None:
    print("  $", " ".join(cmd), flush=True)
    subprocess.run(cmd, cwd=cwd, check=True)


def digest_items(files: list[Path], extra: object = None) -> str | None:
    parts: dict[str, str] = {}
    for p in sorted(set(files)):
        if not p.is_file():
            return None
        resolved = p.resolve()
        try:
            key = resolved.relative_to(REPO_ROOT).as_posix()
        except ValueError:
            key = resolved.as_posix()
        parts[key] = deliver.sha256(p)
    payload = json.dumps({"files": parts, "extra": extra}, sort_keys=True).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def read_stamp(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def write_stamp(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def timing_wavs(video_dir: Path) -> list[Path] | None:
    tp = video_dir / "timing.json"
    if not tp.is_file():
        return None
    try:
        data = json.loads(tp.read_text(encoding="utf-8"))
        wavs = [video_dir / "audio" / beat["wav"] for sc in data["scenes"] for beat in sc["beats"]]
        return wavs if wavs and all(w.is_file() and w.stat().st_size > 44 for w in wavs) else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def voice_key(video_dir: Path, film_cfg: dict, provider: str) -> str:
    extra: dict[str, object] = {
        "provider": provider,
        "voice": film_cfg.get("voice"),
    }
    files = [video_dir / "script.json"]
    if (video_dir / "score.json").is_file():
        files.append(video_dir / "score.json")  # The plan of a score moves the takes onto its beat.
    if provider == "elevenlabs":
        files.append(REPO_ROOT / "factory/voice_elevenlabs.py")
        extra.update(
            {
                "el_voice": os.environ.get("ELEVENLABS_VOICE", ""),
                "el_voice_id": os.environ.get("ELEVENLABS_VOICE_ID", ""),
                "el_model": os.environ.get("ELEVENLABS_MODEL_ID", ""),
                "el_speed": os.environ.get("ELEVENLABS_SPEED", ""),
            }
        )
    return digest_items(files, extra) or ""


def music_wav(video_dir: Path, film_cfg: dict) -> Path | None:
    """The WAV of the score that the mix puts under the voice, for a video that has one."""
    named = (film_cfg.get("mix") or {}).get("music", {}).get("wav")
    if named:
        return video_dir / named
    return video_dir / "audio/score.wav" if (video_dir / "score.json").is_file() else None


def score_command(video_dir: Path, meta_cfg: dict) -> tuple[list[str], list[Path]] | None:
    """How to make the score of a video, and the files that it is made from beside timing.json."""
    given = meta_cfg.get("score")
    if given:
        script, reads = (given, []) if isinstance(given, str) else (given["run"], given.get("reads", []))
        runner = ["uv", "run"] if script.endswith(".py") else ["node"]
        return [*runner, script], [video_dir / script, *(video_dir / name for name in reads)]
    if (video_dir / "score.json").is_file():
        return ["node", str(VIZ_CLI), "narrated", "score", "."], [video_dir / "score.json"]
    return None


def build_score(video_dir: Path, film_cfg: dict, meta_cfg: dict, force: bool) -> None:
    wav, how = music_wav(video_dir, film_cfg), score_command(video_dir, meta_cfg)
    if wav is None or how is None:
        return
    command, files = how
    stamp = video_dir / "audio/.cache/score.json"
    key = lambda: digest_items([*files, video_dir / "timing.json"], {"command": command[-1], "wav": wav.name})
    previous = read_stamp(stamp)
    if not force and wav.is_file() and previous == {"key": key(), "wav": deliver.sha256(wav)}:
        print("  score: up to date (cached)", flush=True)
        return
    run_cmd(command, video_dir)
    assert wav.is_file(), f"{video_dir.name}: the score step did not write {wav.relative_to(video_dir)}"
    write_stamp(stamp, {"key": key(), "wav": deliver.sha256(wav)})


def mix_key(video_dir: Path, film_cfg: dict, wavs: list[Path]) -> str:
    extra = {"output": film_cfg["output"], "mix": film_cfg.get("mix")}
    own = [video_dir / effect["wav"] for effect in (film_cfg.get("mix") or {}).get("effects", []) if "wav" in effect]
    music = music_wav(video_dir, film_cfg)
    return digest_items([video_dir / "timing.json", *wavs, *own, *([music] if music else [])], extra) or ""


@dataclass(frozen=True)
class Picture:
    """What a render makes: the name of its movie, its size and rate, and the settings of its encoder."""

    name: str
    kind: str  # draft, web or master
    width: int
    fps: int
    quality: str
    backend: str
    encoder: str


def wanted_picture(film_cfg: dict, meta_cfg: dict, args: argparse.Namespace) -> Picture:
    output, backend = film_cfg["output"], os.environ.get("VIZMATIC_BACKEND", "auto")
    # Use libx264 for final high-quality renders so Vizmatic's anti-banding x264 tuning and dither grain are preserved
    # (hardware NVENC/VideoToolbox quantize subtle dark radial gradients into visible concentric rings).
    encoder = os.environ.get("VIZMATIC_ENCODER", "auto" if args.draft else "libx264")
    if args.master:
        size = {"width": 3840, "fps": 60, **meta_cfg.get("master", {})}
        return Picture(f"{output}-master", "master", size["width"], size["fps"], "high", "gpu", "libx264")
    if args.draft:
        return Picture(f"{output}-draft", "draft", 1280, meta_cfg.get("fps", 30), "draft", backend, encoder)
    return Picture(output, "web", meta_cfg.get("width", 1920), meta_cfg.get("fps", 30), "high", backend, encoder)


def picture_key(video_dir: Path, film_cfg: dict, meta_cfg: dict, picture: Picture) -> str:
    files: list[Path] = []
    for rel in ("package.json", "tsconfig.base.json", "factory/style.ts", "factory/caption-alignment.ts"):
        p = REPO_ROOT / rel
        if p.is_file():
            files.append(p)
    for p in sorted(video_dir.rglob("*")):
        if not p.is_file():
            continue
        if any(part in ("dist", "stills", "audio", "target", "node_modules", "lab") for part in p.parts):
            continue
        # The sound has keys of its own: the script of a score, its plan and its WAV do not change the picture.
        if p.suffix in (".py", ".wav") or p.name in ("poster.png", "film.json", "meta.json", "score.json", "findings.json", "README.md", ".DS_Store"):
            continue
        files.append(p)
    film_visual = {k: v for k, v in film_cfg.items() if k not in ("voice", "mix")}
    extra = {
        "film": film_visual,
        "draft": picture.kind == "draft",
        "width": picture.width,
        "fps": picture.fps,
        "posterAt": meta_cfg.get("posterAt", 2.0),
        **({"master": True} if picture.kind == "master" else {}),
    }
    return digest_items(files, extra) or ""


def ensure_local_node_modules(video_dir: Path) -> None:
    nm = video_dir / "node_modules"
    nm.mkdir(exist_ok=True)
    link = nm / "vizmatic"
    target = (REPO_ROOT / "node_modules/vizmatic").resolve()
    if link.is_symlink() or link.exists():
        if link.resolve() == target:
            return
        link.unlink()
    link.symlink_to(target)


def render_standalone_poster(video_dir: Path, meta_cfg: dict, film_cfg: dict) -> bool:
    """Render poster.png directly from scenes/poster.ts without baking a split-second intro into the MP4."""
    poster_src = video_dir / "scenes/poster.ts"
    if not poster_src.is_file():
        return False
    poster_t = float(meta_cfg.get("posterFrame", meta_cfg.get("posterAt", 0.45)))
    if poster_t <= 0 or poster_t >= 0.68:
        poster_t = 0.45
    width = str(meta_cfg.get("width", 1920))
    rel_factory = os.path.relpath(REPO_ROOT / "factory/style", video_dir).replace(os.sep, "/")
    bloom = str(meta_cfg.get("posterBloom", 0.24))
    entry_path = video_dir / ".poster-entry.ts"
    tmp_dir = video_dir / ".poster-tmp"
    entry_code = (
        "import { film } from 'vizmatic/stage'\n"
        f"import {{ COSMOS }} from '{rel_factory}'\n"
        "import { poster } from './scenes/poster'\n\n"
        f"export default film({{ width: 1920, height: 1080, fps: 30, background: COSMOS.bg, bloom: {bloom}, bleed: true }}, (s) => {{\n"
        "    poster(s, { intro: 0.7, gap: 0.35, tail: 0, end: 0.7 })\n"
        "    s.at(0.7, () => {})\n"
        "})\n"
    )
    try:
        entry_path.write_text(entry_code, encoding="utf-8")
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir)
        run_cmd(
            [
                "node", str(VIZ_CLI), "film", entry_path.name,
                "--frame", f"{poster_t:.3f}",
                "--width", width,
                "--out", tmp_dir.name,
            ],
            video_dir,
        )
        rendered = sorted(tmp_dir.glob("*.png"))
        assert rendered, f"{video_dir.name}: standalone poster render produced no PNG"
        rendered[0].replace(video_dir / "poster.png")
        return True
    finally:
        entry_path.unlink(missing_ok=True)
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir)


def make_poster(video_dir: Path, meta_cfg: dict, film_cfg: dict, mp4: Path, width: int = 1920) -> None:
    """poster.png from scenes/poster.ts, or the frame of the movie at posterAt."""
    if render_standalone_poster(video_dir, meta_cfg, film_cfg):
        return
    scale = ["-vf", "scale=1920:-2:flags=lanczos"] if width > 1920 else []
    run_cmd(
        [
            "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
            "-ss", str(meta_cfg.get("posterAt", 2.0)), "-i", str(mp4), "-frames:v", "1", "-update", "1", *scale, "poster.png",
        ],
        video_dir,
    )


def check_film(video_dir: Path, film_cfg: dict, motion: bool) -> None:
    """TypeScript and the layout check. findings.json lists the findings that a video keeps, each with its reason."""
    run_cmd(["node", str(TSC_BIN), "-p", "tsconfig.json"], video_dir)
    flags = list(film_cfg.get("check", ["--text-size", "26"]))
    if motion and "--motion" not in flags:
        flags.append("--motion")
    command = ["node", str(VIZ_CLI), "check", film_cfg.get("entry", "film.ts"), *flags]
    kept_path = video_dir / "findings.json"
    if not kept_path.is_file():
        run_cmd(command, video_dir)
        return
    print("  $", " ".join(command), "--json", flush=True)
    said = subprocess.run([*command, "--json"], cwd=video_dir, stdout=subprocess.PIPE, text=True).stdout
    found = [finding for file in json.loads(said)["files"] for finding in file["diagnostics"]]
    kept = json.loads(kept_path.read_text(encoding="utf-8"))
    used, new = [0] * len(kept), []
    for finding in found:
        for index, entry in enumerate(kept):
            same = all(finding.get(field) == entry[field] for field in ("code", "severity", "text") if field in entry)
            if same and used[index] < entry.get("most", 1):
                used[index] += 1
                break
        else:
            new.append(finding)
    for finding in new:
        print(f"  {finding['severity']} {finding['code']} at {finding.get('time', 0):.2f}s: {finding['message']}", flush=True)
    errors = sum(finding["severity"] == "error" for finding in new)
    print(f"  check: {len(found)} finding(s), {sum(used)} kept by findings.json, {errors} new error(s), {len(new) - errors} new warning(s)", flush=True)
    if errors:
        raise SystemExit(f"{video_dir.name}: {errors} new error(s). Correct each one, or give it a reason in findings.json")


def build_video(slug: str, video_dir: Path, args: argparse.Namespace) -> None:
    print(f"\n=== [{slug}] ===", flush=True)
    if not VIZ_CLI.is_file():
        raise SystemExit("Missing node_modules/vizmatic. Run ./factory/setup-vizmatic.sh first.")
    ensure_local_node_modules(video_dir)
    film_cfg = json.loads((video_dir / "film.json").read_text(encoding="utf-8"))
    meta_path = video_dir / "meta.json"
    meta_cfg = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.is_file() else {}
    picture = wanted_picture(film_cfg, meta_cfg, args)
    mp4 = video_dir / "dist" / f"{picture.name}.mp4"
    audio_cache_dir = video_dir / "audio/.cache"
    render_cache_dir = video_dir / "dist/.cache"
    provider = os.environ.get("VIZMATIC_VOICE_PROVIDER", "kokoro").strip().lower()

    partial = args.check_only or args.voice_only or args.poster_only
    if args.released and "release" in meta_cfg and picture.kind == "web" and not (partial or args.web_copy):
        deliver.fetch_release(mp4, meta_cfg["release"])
        return

    if args.web_copy:
        deliver.copy_1080p(mp4.with_name(f"{mp4.stem}-1080p.mp4"), mp4, "web")
        print(f"  release: {mp4.name} has {mp4.stat().st_size / 1e6:.0f} MB. Upload it, and give meta.json this hash: {deliver.sha256(mp4)}", flush=True)
        return

    if args.poster_only:
        if (video_dir / "scenes/poster.ts").is_file() or mp4.is_file():
            make_poster(video_dir, meta_cfg, film_cfg, mp4, picture.width)
        else:
            print("  poster: no scenes/poster.ts and no rendered MP4 yet (skipping)", flush=True)
        return

    # ── Stage 1, 2 & 3: Voice + Score + Mix (independently cached under audio/.cache) ────
    if not args.check_only:
        v_stamp = audio_cache_dir / "voice.json"
        v_key = voice_key(video_dir, film_cfg, provider)
        existing_wavs = timing_wavs(video_dir)
        v_prev = read_stamp(v_stamp)
        if not args.force and existing_wavs and v_prev.get("key") == v_key and v_prev.get("wavs") == digest_items([video_dir / "timing.json", *existing_wavs]):
            print("  voice: up to date (cached)", flush=True)
        else:
            if provider == "elevenlabs":
                run_cmd(["uv", "run", str(REPO_ROOT / "factory/voice_elevenlabs.py"), "."], video_dir)
            else:
                run_cmd(["node", str(VIZ_CLI), "narrated", "voice", "."], video_dir)
            existing_wavs = timing_wavs(video_dir)

        assert existing_wavs, f"{slug}: voice step did not produce audio takes"
        build_score(video_dir, film_cfg, meta_cfg, args.force)
        # A plan of a score moves the takes onto its beat, so the stamp of the voice follows the score.
        write_stamp(v_stamp, {"key": v_key, "wavs": digest_items([video_dir / "timing.json", *existing_wavs])})
        m_stamp = audio_cache_dir / "mix.json"
        m_key = mix_key(video_dir, film_cfg, existing_wavs)
        narration_wav = video_dir / "narration.wav"
        m_prev = read_stamp(m_stamp)
        if not args.force and narration_wav.is_file() and m_prev.get("key") == m_key and m_prev.get("narration") == deliver.sha256(narration_wav):
            print("  mix: up to date (cached)", flush=True)
        else:
            run_cmd(["node", str(VIZ_CLI), "narrated", "mix", "."], video_dir)
            write_stamp(m_stamp, {"key": m_key, "narration": deliver.sha256(narration_wav)})

        if args.voice_only:
            return

    # ── Stage 4: Typecheck + Vizmatic Layout Check ────────────────────────────
    check_film(video_dir, film_cfg, args.motion)
    if args.check_only:
        return

    # ── Stage 5: Render (or instant audio-only remux when picture unchanged!) ─
    r_stamp = render_cache_dir / ("render.json" if picture.kind == "web" else f"render-{picture.kind}.json")
    p_key = picture_key(video_dir, film_cfg, meta_cfg, picture)
    a_key = deliver.sha256(video_dir / "narration.wav")
    r_prev = read_stamp(r_stamp)
    poster = video_dir / "poster.png"
    timing_sha = deliver.sha256(video_dir / "timing.json")

    if not args.force and mp4.is_file() and r_prev.get("picture") == p_key:
        if r_prev.get("audio") == a_key and (args.draft or poster.is_file()):
            print(f"  render: up to date ({mp4.name})", flush=True)
            finish(video_dir, mp4, picture, timing_sha, args, rendered=False)
            return
        if r_prev.get("audio") != a_key:
            print("  render: picture unchanged, remuxing updated narration.wav (0 frames re-rendered)", flush=True)
            tmp_mp4 = mp4.with_name(f".{mp4.stem}.remux.mp4")
            run_cmd(
                [
                    "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                    "-i", str(mp4), "-i", "narration.wav",
                    "-map", "0:v:0", "-map", "1:a:0", "-map", "0:s?",
                    "-map_metadata", "0", "-map_chapters", "0",
                    "-c:v", "copy", "-c:s", "copy",
                    "-c:a", "aac", "-b:a", "384k", "-ar", "48000", "-ac", "2",
                    "-movflags", "+faststart", str(tmp_mp4),
                ],
                video_dir,
            )
            tmp_mp4.replace(mp4)
        if not args.draft and not poster.is_file():
            make_poster(video_dir, meta_cfg, film_cfg, mp4, picture.width)
        write_stamp(r_stamp, {"picture": p_key, "audio": a_key, "provider": provider})
        finish(video_dir, mp4, picture, timing_sha, args, rendered=True)
        return

    workers = os.environ.get("VIZMATIC_WORKERS") or str(min(6, os.cpu_count() or 4))
    film = [
        "node", str(VIZ_CLI), "film", film_cfg.get("entry", "film.ts"),
        "--quality", picture.quality, "--encoder", picture.encoder, "--dither", "--motion-blur", "1",
    ]
    size = ["--width", str(picture.width), "--fps", str(picture.fps)]
    if args.jobs > 1:
        key = hashlib.sha256((p_key + a_key).encode("utf-8")).hexdigest()
        parts.render_in_parts(film, size, video_dir, picture.name, args.jobs, key, picture.backend)
    else:
        run_cmd(
            [
                *film, *size, "--backend", picture.backend,
                "--name", picture.name, "--out", "dist", "--format", "mp4",
                "--audio", "narration.wav", "--workers", workers,
            ],
            video_dir,
        )
    if picture.kind == "master":
        # A master in bytes has contour lines in its glows, so a GPU that cannot paint in half floats stops here.
        made = parts.manifest(mp4.with_suffix(".manifest.json"))
        assert made.get("gpuPrecision") == "half-float" or "half floats" in made["backendReason"], f"{slug}: the master is not in half floats: {made['backendReason']}"
    if not args.draft:
        make_poster(video_dir, meta_cfg, film_cfg, mp4, picture.width)
    write_stamp(r_stamp, {"picture": p_key, "audio": a_key, "provider": provider})
    finish(video_dir, mp4, picture, timing_sha, args, rendered=True)


def finish(video_dir: Path, mp4: Path, picture: Picture, timing_sha: str, args: argparse.Namespace, rendered: bool) -> None:
    """After a render: the 1080p copy of a master, and the checks of a movie with --master or --verify."""
    master = picture.kind == "master"
    if not (args.verify or master):
        return
    movies = [mp4]
    if master:
        movies.append(mp4.with_name(f"{mp4.stem.removesuffix('-master')}-1080p.mp4"))
        if rendered or not movies[1].is_file():
            deliver.copy_1080p(mp4, movies[1], "chat")
    command = ["uv", "run", "factory/build.py", *sys.argv[1:]]
    for movie in movies:
        if args.verify or rendered or not read_stamp(movie.with_suffix(".delivery.json")).get("passed"):
            deliver.deliver(video_dir, movie, timing_sha, command, heard=movie == mp4)


def main() -> None:
    load_dotenv(REPO_ROOT / ".env")
    parser = argparse.ArgumentParser(description="Build Vizmatic public videos with granular stage caching.")
    parser.add_argument("slugs", nargs="*", help="Video slugs under videos/ (e.g. riemann-hypothesis)")
    parser.add_argument("--all", action="store_true", help="Build every video in videos/")
    parser.add_argument("--changed", metavar="BASE_REF", help="Build only videos changed since BASE_REF (or all if factory/Vizmatic changed)")
    parser.add_argument("--list", action="store_true", help="List available video slugs")
    parser.add_argument("--list-json", action="store_true", help="Print all available video slugs as a JSON array")
    parser.add_argument("--list-changed", metavar="BASE_REF", help="Print changed video slugs as JSON")
    parser.add_argument("--check-only", action="store_true", help="Run TypeScript and Vizmatic checks without synthesizing or rendering")
    parser.add_argument("--voice-only", action="store_true", help="Synthesize voice and mix narration.wav only")
    parser.add_argument("--poster-only", action="store_true", help="Render standalone poster.png from scenes/poster.ts (or MP4 fallback) only")
    parser.add_argument("--draft", action="store_true", help="Render 720p draft MP4")
    parser.add_argument("--master", action="store_true", help="Render <output>-master.mp4 at 3840 px and 60 fps in half floats on the GPU, with a 1080p copy and a delivery report (meta.json[\"master\"] changes width and fps)")
    parser.add_argument("--web-copy", action="store_true", help="Make <output>.mp4 for the gallery from <output>-1080p.mp4, for a release, and print its hash")
    parser.add_argument("--released", action="store_true", default=os.environ.get("VIZMATIC_RELEASED") == "1", help="Download the movie of each video with a release in meta.json, and do not render it (also VIZMATIC_RELEASED=1)")
    parser.add_argument("--jobs", type=int, default=int(os.environ.get("VIZMATIC_JOBS", "1")), metavar="N", help="Render in parts, N processes at a time (default 1, or VIZMATIC_JOBS)")
    parser.add_argument("--motion", action="store_true", help="Run the layout check on every frame, too")
    parser.add_argument("--verify", action="store_true", help="After the render: probe, sync, lag, a full decode, and dist/<movie>.delivery.json (always on with --master)")
    parser.add_argument("--force", action="store_true", help="Ignore cached stage stamps")
    args = parser.parse_args()
    if args.master + args.draft + args.web_copy > 1:
        parser.error("--master, --draft and --web-copy make three movies: choose one")

    all_videos = discover_videos()
    if args.list:
        for slug in all_videos:
            print(slug)
        return
    if args.list_json:
        print(json.dumps(list(all_videos.keys())))
        return
    if args.list_changed:
        print(json.dumps(changed_videos(args.list_changed, all_videos)))
        return

    if args.all:
        targets = list(all_videos.keys())
    elif args.changed:
        targets = changed_videos(args.changed, all_videos)
    elif args.slugs:
        targets = args.slugs
    else:
        parser.error("Specify video slug(s), --all, or --changed <base-ref>")

    if not targets:
        print("No videos changed — nothing to build.")
        return

    for slug in targets:
        if slug not in all_videos:
            raise SystemExit(f"Unknown video slug {slug!r}. Available: {', '.join(all_videos)}")
        build_video(slug, all_videos[slug], args)


if __name__ == "__main__":
    main()
