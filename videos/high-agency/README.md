# High Agency: Be the One They Call

![High Agency: Be the One They Call](poster.png)

**Goal:** You wake up in a jail cell, far from home, with one phone call. The person you would call has a quality with a name. This film says what that quality is, and how to grow it. It adapts [High Agency in 30 Minutes](https://www.highagency.com/) by George Mack, and credits the essay on screen twice.

- **Watch online:** https://bvolpato.github.io/vizmatic-public-videos/high-agency/
- **Category:** Ideas & History
- **Format:** 3840x2160 @ 60 fps with `--master`, and a 1080p copy of it on the site (5:19)

## Scenes

1. **One phone call** (`scenes/call.ts`, 0:02): a cell, a phone on a brick wall, and the person who came to mind
2. **Against the current** (`scenes/current.ts`, 0:36): a spark that does not float, and a glass below a tap
3. **Three blades** (`scenes/lift.ts`, 1:00): clear thinking, a bias to action, and the nerve to disagree turn one propeller
4. **Is it physics?** (`scenes/wall.ts`, 1:28): the word "impossible" on a wall, one question, and the computer that Thorp and Shannon built
5. **Level one was a letter** (`scenes/letter.ts`, 2:10): Wilbur Wright writes to the Smithsonian, then builds a kite, gliders, and a wind tunnel
6. **Sixty-nine days** (`scenes/flight.ts`, 3:16): The New York Times of October 9, 1903, and four flights on December 17
7. **The unlocked door** (`scenes/bars.ts`, 3:50): five bars of a cell, and a way to take out each one
8. **This one** (`scenes/now.ts`, 4:34): four thousand weeks, one to steer, and the phone again

## Build & Check

```sh
uv run factory/build.py high-agency --check-only            # add --motion to check every frame, which takes 10 to 20 minutes
uv run factory/build.py high-agency --draft --jobs 3        # 1280x720
uv run factory/build.py high-agency --jobs 4                # 1920x1080 at 30 frames a second
uv run factory/build.py high-agency --master --jobs 5       # 3840x2160 at 60 frames a second, in half floats on the GPU
```

A frame with solids takes 1 to 3.5 seconds at 4K, so one process needs about four hours. In parts, five to seven at a time, the master took 46 minutes on one Apple laptop with other load.

`findings.json` lists each finding of the layout check that stays, with its reason.

## How it is made

- **Voice.** [Kokoro](https://github.com/hexgrad/kokoro) reads `script.json` on your machine. `timing.json` holds the measured time of each word.
- **Beat.** The score runs at 120 beats per minute. `align.py` lengthens the silence between takes until each word of `data/hits.json` lands on a beat. It starts from the holds of `data/base-holds.json`. Run it after a change of the script, and then the voice step again.
- **Score.** `score.py` synthesizes each instrument and writes `assets/score.wav`. `meta.json` names it, so the factory runs it after the voice. The instruments play less while the voice speaks. They answer in the pauses.
- **Mix.** `mix.music` in `film.json` keeps the music at one level. Under the voice it takes out only the band of speech from the center of the stereo image. That room stays open between two sentences, so the music does not swell there. The overall level of the music moves by at most 1.5 dB.
- **Picture.** Each scene is a function of the film time. `kit.ts` has the camera, the batched marks, and the type.
- **Rings.** In "The unlocked door", each ring of light is a circle in space. The half behind the bar is drawn before the bar.
- **Letter.** The pen follows the centerline of each glyph. The ink appears where the nib has been.
- **Solids.** The propeller, the roulette wheel, the computer, the skaters, the house, the shop, the kite, the gliders, the 1903 Flyer and the Moon are meshes with a light, shadows and materials (`solid3d`). `scenes/wright.ts` builds the machines from the dimensions of the sources. `scenes/figure.ts` builds the people.

## Fonts

The film registers each font from `assets/fonts`. The license of each font is in the same folder.

| Use | Font | License |
| --- | --- | --- |
| Titles and quotations | Fraunces | SIL Open Font License 1.1 |
| Title words and numbers | Archivo Expanded | SIL Open Font License 1.1 |
| Paint on the brick wall | Anton | SIL Open Font License 1.1 |
| Masthead of the newspaper | Chomsky | SIL Open Font License 1.1 |
| Text of the newspaper | Old Standard | SIL Open Font License 1.1 |
| The letter | Homemade Apple | Apache License 2.0 |

Fraunces and Archivo are fixed instances of the variable fonts. Chomsky is an independent design in the style of the masthead of The New York Times. The film does not use a font file of the newspaper.

## Sources

| Claim in the film | Source |
| --- | --- |
| The phone call, the tap, the five bars, and the question about physics | [George Mack, High Agency in 30 Minutes](https://www.highagency.com/) |
| The hockey injury in the winter of 1885-86, three years at home, and the bicycle shop | [National Park Service, Wilbur Wright](https://www.nps.gov/people/wilburwright.htm) |
| The letter of May 30, 1899. The text on the page is verbatim | [Smithsonian Institution Archives](https://siarchives.si.edu/collections/siris_arc_393141) and [Wright Brothers Aeroplane Company](https://www.wright-brothers.org/History_Wing/Wright_Story/Inventing_the_Airplane/Inkling_of_Idea/More_Info.htm) |
| "Not within a thousand years would man ever fly", and the tests of some two hundred wings | [U.S. Centennial of Flight Commission](https://centennialofflight.net/essay/Wright_Bros/1901/WR3.htm) |
| "From one million to ten million years", Friday, October 9, 1903, Vol. LIII, No. 16,774 | [Wikisource, Flying Machines Which Do Not Fly](https://en.wikisource.org/wiki/The_New_York_Times/1903/10/9/Flying_Machines_Which_Do_Not_Fly), page 6. The text is in `data/nyt-1903-10-09.txt` |
| 120 feet in 12 seconds, 175 and 200 feet, and 852 feet in 59 seconds | [National Park Service, the fourth flight](https://www.nps.gov/places/000/fourth-flight-landing.htm) |
| The first wearable computer, the toe switch, and an expected gain of 44 percent | [E. O. Thorp, The Invention of the First Wearable Computer, 1998](https://www.cs.virginia.edu/~evans/thorp.pdf) |
| The wheel and the ball are timed with the toe, eight tones, and the bettor hears the octant. The case is the size of a cigarette pack | [Thorp, 1998](https://www.cs.virginia.edu/~evans/thorp.pdf) and [UC Irvine Libraries, the Thorp exhibit](https://exhibits.lib.uci.edu/thorp/spin) |
| The dimensions of the 1903 Flyer | [Wright Brothers Aeroplane Company, Flyer I](https://www.wright-brothers.org/Information_Desk/Just_the_Facts/Airplanes/Flyer_I.htm) |
| The kite of 1899, the gliders, and the crash of 1901. "He was thrown forward into the rudder" | [National Park Service, The Road to the First Flight](https://www.nps.gov/wrbr/learn/historyculture/theroadtothefirstflight.htm) and [East Carolina University, the Wright diaries](https://digital.lib.ecu.edu/exhibits/wright/diaries/h1h1/) |
| The land on the Earth | [Natural Earth](https://www.naturalearthdata.com/), public domain |
| A piece of the airplane went to the moon with Apollo 11 | [National Air and Space Museum](https://airandspace.si.edu/collection-objects/wood-and-fabric-1903-wright-flyer-apollo11/nasm_A19721288000) |

Some claims need care:

- The essay gives 582 feet for the longest flight. The film uses 852 feet, the distance recorded by the National Park Service.
- The sentence about a thousand years is a memory of Orville Wright. The film says so on screen.
- The expected gain of 44 percent applies to the favored octant of the wheel. The film says so on screen.
- The newspaper page is a drawing, not a facsimile. It shows the real date, issue number, and editorial, set below the masthead. In the real issue, the editorial is on page 6.
- The kite, the gliders, and the airplane are models. The 1901 glider has no rudder, and the 1903 Flyer has a twin rudder, two propellers, and a pilot who lies on the lower wing. The propellers are 8.5 feet, and the source says 8 feet. The length of the rail is not from a source.
- The abstract of the paper of Thorp gives 44 percent for the octant. Section 3.2 gives 44 percent for the best number and 43 percent for the octant.
- The shape of the toe switch, the cut of the shoe, the colors of the wires and of the chips, and the clothes are inventions. No detail of them is a claim.
- The pond, the house, the room, the shop, and the season in which the lamp goes out are staging. The injury, the illness, the year 1889, and the bicycle shop are facts.

## Checks

These are the checks of the 4K master of November 28, 2026. The movie is 318.85 seconds long, 3840 x 2160 at 60 frames a second, and 701 MB. Its SHA-256 is `7b5e0dda648c0e77b631dc745f731eef62030f98b585933228e0dbc06741592e`. The 1080p copy is 309 MB. Git does not store a movie.

- FFmpeg decodes the whole file. Its 19,131 frames are evenly spaced. AVFoundation says that both files play, and it read 300 frames in 5 seconds from each.
- Each of the 44 parts is in half floats. The change of the picture over a seam is larger than beside it at two seams only. Both are cuts of the film, and the second cut has the same change there.
- `narrated sync` hears all 42 beats in their places. `narrated lag` finds each take within 0.02 seconds of its place. `narrated probe` finds the picture, the sound, 8 chapters and 117 captions. The captions in the movie are the captions of the WebVTT file.
- The sound is at -14.1 LUFS with a true peak of -1.4 dBTP.
- A check of long still parts found 2.3 seconds on the dark screen of 1901, 1.3 seconds on "you are the tap", and parts of the dark cell from 0.5 to 1.2 seconds. The black screen before "69 days" is 0.45 seconds long.
- The review read sheets of the whole film at one or two frames a second, sheets of the new scenes at five frames a second, and full frames of 16 moments of the master.
- The master was rendered from the sources before their port to the last names of `solid3d`. Twelve stills of the ported sources have a PSNR of 39 to 43 dB against frames of the master. This is the difference between the CPU and the GPU, and H.264.
- After the master, the materials of the wheel, the computer, the propeller, and the sand got the time of their own pixels. Before, the first frames of a part could show the state of a later frame: a draft in parts showed 2 such frames at 126 s and 3 at 66 s. Of 25 stills before and after, 24 are equal, and one differs by at most 2 of 255 levels. The gallery shows a 1080p copy of the master.
- The movie is H.264 with 8 bits. With the dark levels raised four times, faint steps show in the sky behind "HIGH AGENCY".

The layout check with `--motion` reports 8 errors and 75 warnings, which stay. `findings.json` has the reason of each kind:

- A line crosses a text in the 8 errors. In each of them a bar, a brick, or a streak is behind the text, and a dark band is between the two.
- The other crossings are sparks and rings of a burst, or the flash of a hit. Most are shorter than half a second.
- The keys of the phone are small text, because they are keys. Its display shows "1 CALL" for 0.4 seconds of one ring, after it showed the same words in the first scene.
- "HIGH AGENCY", "69 days", two labels of the split screen, and a name in the sky leave the frame while they move.

One person watched a 1080p review copy of this cut. No one has reported on the complete master yet.
