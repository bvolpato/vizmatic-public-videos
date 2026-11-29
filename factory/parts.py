"""Render one movie in parts, several processes at a time, and join the parts without a new encode.

One Vizmatic process draws the solids of a film on one thread, so a film with much 3D is faster in parts.
This module is the only place that knows about parts. Remove it when the film command takes --jobs.
A part that is done stays done: a run that stopped continues with the same sources.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

PART_SECONDS = 6  # Whole seconds, so each part starts on a frame at any rate.


def film_seconds(video_dir: Path) -> float:
    """The length of a narrated film: its words, its holds, one gap after each scene, and the tail."""
    timing = json.loads((video_dir / "timing.json").read_text(encoding="utf-8"))
    spoken = sum(beat["duration"] + beat["hold"] for scene in timing["scenes"] for beat in scene["beats"])
    return timing["lead"] + spoken + timing["gap"] * len(timing["scenes"]) + timing["tail"]


def ranges(seconds: float) -> list[str]:
    """The ranges of the parts. The last one is open and at least half a part long, so no part is too short."""
    count = max(1, round(seconds / PART_SECONDS))
    return [f"{i * PART_SECONDS}:{'' if i == count - 1 else (i + 1) * PART_SECONDS}" for i in range(count)]


def run(cmd: list[str], cwd: Path, log: Path) -> None:
    with log.open("w", encoding="utf-8") as out:
        if subprocess.run(cmd, cwd=cwd, stdout=out, stderr=subprocess.STDOUT).returncode:
            raise RuntimeError(f"{log.name}: {log.read_text(encoding='utf-8').strip()[-1500:]}")


def render_in_parts(film: list[str], size: list[str], video_dir: Path, name: str, jobs: int, key: str, backend: str) -> Path:
    """Render dist/<name>.mp4 and dist/<name>.vtt. `film` is the film command without a name, a size and a sound."""
    seconds, dist = film_seconds(video_dir), video_dir / "dist"
    work = dist / "parts" / f"{name}-{key[:12]}"
    work.mkdir(parents=True, exist_ok=True)
    workers = os.environ.get("VIZMATIC_WORKERS") or str(max(1, min(6, (os.cpu_count() or 4) // jobs)))
    out = ["--out", str(work), "--format", "mp4"]
    # A choice by speed could differ from part to part, so "auto" is the CPU here.
    paint = ["--backend", "gpu" if backend == "gpu" else "cpu"]

    def part(index: int, span: str) -> None:
        # The manifest is the last file that a render writes.
        if not (work / f"p{index:03d}.manifest.json").is_file():
            run([*film, *size, *paint, *out, "--name", f"p{index:03d}", "--range", span, "--workers", workers], video_dir, work / f"p{index:03d}.log")

    def sound() -> None:
        # The whole film at a small size and one frame in a second: the sound, the captions and the chapters of the movie.
        if not (work / "sound.manifest.json").is_file():
            run([*film, "--width", "320", "--fps", "1", "--backend", "cpu", *out, "--name", "sound", "--audio", "narration.wav", "--workers", workers], video_dir, work / "sound.log")

    spans, start = ranges(seconds), time.time()
    with ThreadPoolExecutor(jobs) as pool:
        tasks = [pool.submit(sound), *(pool.submit(part, i, span) for i, span in enumerate(spans))]
        try:
            for done, task in enumerate(as_completed(tasks), 1):
                task.result()
                print(f"  parts: {done} of {len(tasks)} done in {time.time() - start:.0f} s", flush=True)
        except BaseException:
            for task in tasks:
                task.cancel()
            raise

    # The manifests say how each part was painted: one that differs would show at its ends.
    said = [manifest(work / f"p{i:03d}.manifest.json") for i in range(len(spans))]
    painted = {(o["backend"], o.get("gpuPrecision"), "half floats" in o["backendReason"], o["encoder"]) for o in said}
    if len(painted) != 1:
        raise RuntimeError(f"{name}: the parts are not painted in one way: {sorted(map(str, painted))}")
    frames = sum(o["frameCount"] for o in said)
    (work / "list.txt").write_text("".join(f"file 'p{i:03d}.mp4'\n" for i in range(len(spans))), encoding="utf-8")
    movie = dist / f"{name}.mp4"
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
            "-f", "concat", "-i", str(work / "list.txt"), "-i", str(work / "sound.mp4"),
            "-map", "0:v:0", "-map", "1:a:0", "-map", "1:s?", "-map_metadata", "1", "-map_chapters", "1",
            # The sound was made to a whole second. Frames at 60 in a second need a fine clock for the chapters and the captions, too.
            "-c", "copy", "-t", f"{frames / said[0]['fps']:.6f}", "-movie_timescale", "60000", "-movflags", "+faststart", str(movie),
        ],
        check=True,
    )
    (work / "sound.vtt").replace(dist / f"{name}.vtt")
    whole = {**said[0], "frameCount": frames, "duration": frames / said[0]["fps"], "bytes": movie.stat().st_size, "parts": len(spans), "renderSeconds": round(time.time() - start)}
    (dist / f"{name}.manifest.json").write_text(json.dumps({"films": [{"name": name, "duration": seconds, "outputs": [whole]}]}, indent=2) + "\n", encoding="utf-8")
    shutil.rmtree(work)
    return movie


def manifest(path: Path) -> dict:
    """What a film command says of the movie that it wrote."""
    return json.loads(path.read_text(encoding="utf-8"))["films"][0]["outputs"][0]
