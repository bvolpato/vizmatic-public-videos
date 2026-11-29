"""After a render: the 1080p copy of a master, the checks of the movie, and a report of what was delivered."""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
VIZ = REPO_ROOT / "node_modules/vizmatic"


def ffmpeg(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", *args], capture_output=True, text=True)


# A copy for a chat keeps the grain of a master. A copy for the gallery is about half as large, and it is the movie that a release carries.
COPIES = {"chat": ["-crf", "17", "-tune", "grain"], "web": ["-crf", "20", "-tune", "animation", "-x264-params", "subme=6:trellis=0"]}


def copy_1080p(source: Path, copy: Path, kind: str) -> None:
    """The picture of a movie at 1080p, with its sound, its captions and its chapters."""
    if not source.is_file():
        raise SystemExit(f"{source.name} is missing. Build it first with --master")
    print(f"  copy: {copy.name}", flush=True)
    done = ffmpeg(
        "-loglevel", "error", "-y", "-i", str(source), "-map", "0:v", "-map", "0:a", "-map", "0:s?", "-map_chapters", "0",
        "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-preset", "slow", *COPIES[kind],
        # 1080p at 60 fps fits level 4.2, which each player takes, with 4 reference frames or fewer.
        "-refs", "4", "-level:v", "4.2", "-pix_fmt", "yuv420p", "-c:a", "copy", "-c:s", "copy", "-movie_timescale", "60000", "-movflags", "+faststart", str(copy),
    )
    if done.returncode:
        raise SystemExit(f"{copy.name}: {done.stderr.strip()}")


def sha256(path: Path) -> str:
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def fetch_release(movie: Path, release: dict) -> None:
    """The movie of a video that is too slow for CI comes from a release, and its hash is in meta.json."""
    if movie.is_file() and sha256(movie) == release["sha256"]:
        print(f"  release: up to date ({movie.name})", flush=True)
        return
    print(f"  release: {release['url']}", flush=True)
    movie.parent.mkdir(parents=True, exist_ok=True)
    part = movie.with_suffix(".part")
    with urllib.request.urlopen(release["url"], timeout=60) as source, part.open("wb") as target:
        shutil.copyfileobj(source, target)
    found = sha256(part)
    if found != release["sha256"]:
        part.unlink()
        raise SystemExit(f"{movie.name}: the release has sha256 {found}, and meta.json wants {release['sha256']}")
    part.replace(movie)


def record(video_dir: Path, movie: Path, timing: str) -> None:
    """Keep with a movie the timing that its picture was rendered with. The sync step and the probe step read it."""
    subprocess.run(["uv", "run", str(VIZ / "tools/narration/record.py"), ".", str(movie), "--timing", timing], cwd=video_dir, check=True)


def step(video_dir: Path, name: str, *words: str) -> dict:
    """One step of `vizmatic narrated` on a movie. Its last line is its verdict."""
    done = subprocess.run(["node", str(VIZ / "dist/cli.js"), "narrated", name, ".", *words], cwd=video_dir, capture_output=True, text=True)
    lines = [line for line in done.stderr.splitlines() if line.startswith(f"{name}: ")] or (done.stderr.strip().splitlines() or [""])[-1:]
    print(f"  {' '.join(lines)}", flush=True)
    return {"passed": done.returncode == 0, "verdict": " ".join(lines).removeprefix(f"{name}: "), "output": done.stdout}


def measure(movie: Path) -> dict:
    """Decode the whole movie, and measure its frames and its sound."""
    decoded = ffmpeg("-v", "error", "-i", str(movie), "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-")
    probe = ["ffprobe", "-v", "error", "-select_streams", "v:0", "-of", "csv=p=0"]
    rate = subprocess.run([*probe, "-show_entries", "stream=r_frame_rate", str(movie)], capture_output=True, text=True, check=True).stdout.strip().strip(",")
    stamps = sorted(float(line.strip().strip(",")) for line in subprocess.run([*probe, "-show_entries", "packet=pts_time", str(movie)], capture_output=True, text=True, check=True).stdout.splitlines() if line.strip().strip(","))
    top, _, bottom = rate.partition("/")
    frame = float(bottom or 1) / float(top)
    sound = ffmpeg("-i", str(movie), "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    summary = sound[sound.rfind("Summary:"):]
    level = lambda key: float(found.group(1)) if (found := re.search(key + r":\s+(-?[\d.]+)", summary)) else None
    return {
        "decodes": decoded.returncode == 0 and not decoded.stderr.strip(),
        "frames": len(stamps),
        "evenFrames": all(abs(b - a - frame) < 0.001 for a, b in zip(stamps, stamps[1:])),
        "loudness": level("I"),
        "truePeak": level("Peak"),
    }


def deliver(video_dir: Path, movie: Path, timing: str, command: list[str], heard: bool = True) -> None:
    """
    Check a movie and write dist/<movie>.delivery.json. A check that does not pass stops the build after the report.
    `heard` is false for a copy, whose sound is the sound of the master.
    """
    record(video_dir, movie, timing)
    found = step(video_dir, "probe", str(movie))
    probe = json.loads(found.pop("output") or "{}")
    probe.pop("path", None)
    checks = {"probe": found}
    for name, words in (("sync", [str(movie)]), ("lag", [])) if heard else ():
        checks[name] = step(video_dir, name, *words)
        checks[name].pop("output")
        if not checks[name]["passed"]:
            break
    numbers = measure(movie)
    print(f"  measure: {numbers}", flush=True)
    made = movie.with_suffix(".manifest.json")
    said = json.loads(made.read_text(encoding="utf-8"))["films"][0]["outputs"][0] if made.is_file() else {}
    vtt = movie.with_suffix(".vtt")
    git = lambda cwd, *args: subprocess.run(["git", "-C", str(cwd), *args], capture_output=True, text=True).stdout.strip()
    matches = not vtt.is_file() or cues(vtt) == cues(movie)
    failed = [name for name, result in checks.items() if not result["passed"]]
    failed += [name for name in ("decodes", "evenFrames") if not numbers[name]] + ([] if matches else ["captions"])
    report = {
        "movie": movie.name,
        "passed": not failed,
        "command": " ".join(command),
        "sources": git(REPO_ROOT, "rev-parse", "HEAD") + (" and changes" if git(REPO_ROOT, "status", "--porcelain", "--", str(video_dir), "factory", "package.json") else ""),
        "vizmatic": json.loads((REPO_ROOT / "package.json").read_text(encoding="utf-8"))["dependencies"]["vizmatic"],
        "render": {key: said[key] for key in ("backend", "gpuPrecision", "backendReason", "encoder", "quality", "parts", "renderSeconds") if key in said},
        "probe": probe, "measure": numbers, "checks": checks, "captionsAreTheWebVTT": matches,
    }
    path = movie.with_suffix(".delivery.json")
    path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"  delivery: {path.relative_to(video_dir)}, {probe.get('size_mb')} MB, sha256 {probe.get('sha256')}", flush=True)
    if failed:
        raise SystemExit(f"{movie.name}: not passed: {', '.join(failed)}")


def cues(path: Path) -> list[str]:
    """The texts of the captions of a movie or of a WebVTT file."""
    said = ffmpeg("-v", "error", "-i", str(path), "-map", "0:s:0", "-f", "webvtt", "-").stdout
    return [" ".join(block.split("\n")[1:]) for block in said.split("\n\n")[1:]]
