#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# ///
"""Put the moments of the film on the beat of the score.

The score runs at 120 beats per minute, so a bar is 2 seconds and a beat is 0.5 seconds. `hits.json` lists
the words that must land on a bar or on a beat. This script lengthens the silence before the take of each
word, and writes the new holds into script.json. `base.json` keeps the holds that were written by hand.

Usage: align.py   (then run the voice step again, which makes no new take)"""
import json
import re
from pathlib import Path

root = Path(__file__).parent
script = json.loads((root / "script.json").read_text())
timing = json.loads((root / "timing.json").read_text())
base_file = root / "data" / "base-holds.json"
ids = [scene["id"] for scene in script["scenes"]]
if base_file.exists():
    base = json.loads(base_file.read_text())
else:
    base = {"pause": script["timeline"]["pause"], **{scene["id"]: [beat["hold"] for beat in scene["beats"]] for scene in script["scenes"]}}
    base_file.write_text(json.dumps(base, indent=1) + "\n")
hits = json.loads((root / "data" / "hits.json").read_text())
gap = script["timeline"]["gap"]
plain = lambda word: re.sub(r"[^\w]", "", word).lower()


def word_time(beat, hit):
    if "word" not in hit:
        return 0.0
    found = [word for word in beat["words"] if plain(word["text"]) == plain(hit["word"])]
    assert found, (hit, [word["text"] for word in beat["words"]])
    return found[hit.get("nth", 0)]["end" if hit.get("edge") == "end" else "start"]


wanted = {(hit["scene"], hit["beat"]): hit for hit in hits}
assert len(wanted) == len(hits), "one hit for each take"
now, before, placed = base["pause"], None, []
for s, scene in enumerate(timing["scenes"]):
    holds = list(base[scene["id"]])
    for b, beat in enumerate(scene["beats"]):
        hit = wanted.pop((scene["id"], b), None)
        if hit:
            at = now + word_time(beat, hit) + hit.get("offset", 0.0)
            wait = -at % hit["grid"]
            wait = 0.0 if wait > hit["grid"] - 1e-6 else wait
            wait = round(wait, 3)
            if before is None: script["timeline"]["pause"] = round(base["pause"] + wait, 3)
            else: before[0]["hold"] = round(before[0]["hold"] + wait, 3)
            now += wait
            placed.append(f'{scene["id"]}/{b} {hit.get("word", "start")}: {now + word_time(beat, hit) + hit.get("offset", 0.0):.2f} s (bar {(now + word_time(beat, hit) + hit.get("offset", 0.0)) / 2:.2f}), {wait:+.2f}')
        before = (script["scenes"][s]["beats"][b],)
        before[0]["hold"] = holds[b]
        now += beat["duration"] + holds[b]
    now += gap
assert not wanted, wanted
# Nothing after the last take: the tail is in the timeline.
(root / "script.json").write_text(json.dumps(script, indent=2, ensure_ascii=False) + "\n")
print("\n".join(placed))
print(f"film: {now + script['timeline']['tail']:.2f} s")
