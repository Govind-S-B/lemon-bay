# Two for a Lemon

Internal composition and listening notes for Lemon Bay. The only file shipped for the instruments, scores, director and Web Audio adapter is `art/music`. The game also has a small loader and hooks in the UI. The score compiler runs on the build machine. The game never opens this lab, the comparison files or the decision logs.

## Audition a change

Run from the project root. Each output directory must be new so earlier takes survive.

```sh
node composition/audit.mjs /tmp/lemon-audit-01
node composition/listen.mjs /tmp/lemon-listen-01
node composition/audit.mjs /tmp/lemon-audit-long-01 1000
node composition/horizons.mjs /tmp/lemon-horizons-01
node build/pack-audio.mjs
node build/pack-audio.mjs --check
npm test
```

The first command without an output path prints just the measurements. With a path, the offline HTML links the score, played notes, similarity matrix, town events and instrument controls. Start with A and B at the two ends of a suspicious match. Inspect the bar before the join as well. A new window in the piano roll can hide an approach from another register. The JSON files give the long-run measurements and every two-bar decision for the first ten minutes of a seeded town.

The second command makes three pairs of mono WAVs and a separate key. Make notes before opening the key. Each pair uses a new random assignment, fixed synthesis noise by phrase and matched RMS. No limiting is applied. Try the other order with a second listener.

| Pair | Question | One change |
| --- | --- | --- |
| 01 | Which opening is easier to sing after one hearing? | Reverse the second pickup, preserving pitch inventory, timing and chords. |
| 02 | Does changing players still feel like one tune? | Give the first picked reply back to the flute, retaining the same backing. |
| 03 | Does the A in the picked answer sound crowded? | Restore the inner guitar string that holds B-flat. |

The long audit runs the three 1,000-hour scenarios. The horizons command walks a single seeded economy and all 750,008 decisions in order, retaining just the opening and 16 bars at hours 1, 10, 50, 100 and 1,000. The incoming room decay belongs to the previous two bars. These cuts share the same gain and use a repeatable noise seed per phrase. The eight short return visits all use the same saved listening history in succession. See `tracklist.json` for the sounded parts.

Use the music switch, normal input and a paid and practice round in a fresh browser profile for the final mix. These WAVs are for relative listening. The source lab uses the same synthesis with a separate seed per window. The running game uses one continuous audio random stream shared with the effects. The audit starts at the entrance of the first buffer, after the 270 ms startup allowance.

## What to change

| Concern | Source | Constraint |
| --- | --- | --- |
| Identity | `src/audio/score.js` | The opening F♯–A pickup occurs twice before the line climbs through B to D. Home quotes it, then alters the answer. |
| Form | `composition/compile.js` | Validate meter, ties, breathing space, playable chord shapes, quotation, both harmonic routes, and tonic landings. Twelve pulses to a beat, four beats to a bar. |
| Memory | `src/audio/director.js`, `src/runtime/sound.js` | Keep an eight-bar section intact. Follow the opening with a different 24–40 bar form at each boundary. Revisit the idea in a new role. |
| Town | `src/interface/tills.js`, `src/audio/engine.js` | Read the economy during the existing till pass. Change picking at a two-bar boundary. Use event timing for attention and growth. |
| Performance | `src/audio/flute.js`, `dash.js`, `room.js` | Keep slurs in one breath, ease into vibrato, delay the lead downbeat, and let the plucked upper modes decay. One 12 kHz mono buffer per two bars with a 400 ms room tail. |
| Evaluation | `composition/inspect.js`, `checks.js`, `sessions.js`, `render.js` | Compare played pitches and attacks separately from names, backing, dynamics and noise. Review the recordings as well as the counts. |

## Musical memory

A new town hears the call twice within the first bar. The first complete reprise begins at 57.6 seconds in uninterrupted playback. Returning to an existing town draws from five openings, then seven after four hours of scheduled village music. The first two bars and their answer belong together. The entrance order keeps at least three other starts between appearances of the same pickup. Any of the later responses can move between flute and guitar when the town supports it.

The first 32 bars establish the theme. A section keeps its opening gesture and has three pairs of written responses. The director remembers which response it used at each position in the previous section, including borrowed material. One choice in the town’s 31-bit memory changes after each form lands. A changed bit can alter a group of related answers, a key or an exchange. The other choices persist. After an extended solo or a full pause in the backing, the flute has space to return.

Six forms are available after the first statement. Lanterns, Canal, Sail and Dusk enter at approximately two, four, six and eight hours. After eight hours the music can settle in D, D-flat or C. The players change key only at a new form. Five pairs of sections can also trade places, each preserving the harmonic destination. An eligible exchange depends on the town’s current memory and is never forced at the threshold.

| Scheduled hours | Eight-bar exchange |
| --- | --- |
| 8 | Stall and Home |
| 32 | Porch and Dusk |
| 128 | Ferry and Lanterns |
| 512 | Shutters and Sail |
| 2,048 | Quay and Canal |

After all five are available the memory still changes at cadences. The score does have a finite vocabulary. The long-term question is how a familiar line feels in context.

Each town has one browser-local `bay.<save id>` entry containing its scheduled phrase count, last entrance and integer memory. It is updated at the start of each eight-bar section. Existing populated saves can inherit the former shared `bayPairs` count. A new empty town starts fresh. None of these values change the game save, replay or economy. An interruption retires the unfinished section. Lookahead, very short visits, concurrent tabs or device storage restrictions can make the count differ from actual listening. A suspended clock, a muted score and Rush Hour do not accrue elapsed wall time. Blocked storage still permits in-session playback. No listening data leaves the device.

## Town readings

- Scale controls when the guitar enters and how often the bass has an answering part.
- The automated share controls how many of the four two-bar phrases can carry moving bass.
- Active trades with at least one partner allow a picked answer. When half the shops participate, the guitar can take eight bars.
- Two builds or upgrades within 24 seconds invite busier picking and extra fills for 24 seconds.
- Vault progress and reached production milestones change the harmonic and formal choices. Vault 9 and up favors alternate voicings. An idle mature town can linger on a low D while the harmony changes.
- A pointer release or keystroke keeps the performance attentive for 18 seconds. Tapping never restarts the measure.

The beat stays at 100 BPM. The town can change a bridge or a response without constantly changing tempo. An exposed flute can keep four bars to itself. A mature, quiet town can leave the full eight bars open.

## Reading the evidence

The developing scenario spends earned coins through the game economy. It is one policy with varied action timing and choices. The other comparisons deliberately hold the town still. The default 100-hour runs and optional 1,000-hour runs traverse decisions and voicings without allocating the full audio. They exclude Rush interruptions, which have separate tests.

The longest repeated passage is the longest pair of non-overlapping sequences anywhere in the run. The two occurrences may be hours apart. The parts comparison counts actual accompaniment attacks, melodic pitch, length, start and player. The melody comparison ignores the accompaniment and octave handoff. The form comparison uses just the eight-bar section names. A change of key alone gets no credit for novelty. The return rate compares each complete eight-bar section to the preceding ten minutes at section boundaries. A large hit calls for listening to both passages. It does not prove a listener will tire of them.

Across 187,500 eight-bar sections in the 1,000-hour growing-town simulation (seed 7), the full parts recur within ten minutes 1,333 times. In the previous version (`506e9df`) the same measure gave 10,892. Matching just the melody yields 38,540 and 131,221 respectively. This comparison describes one simulated history. Days-later familiarity remains a listening question. See [research and listening protocol](research.md).

## Packing

After a change to production notation or synthesis, rebuild the bank. Packing replaces the score module with numeric tables and removes every `audit:` label. The optimizer tries short local variable names and re-parses the result to compare normalized bindings, statements and constants. A check can verify the checked-in bank without searching for names again. The byte gate requires the bank plus the independently minified loader and a 64-byte integration allowance to total less than 5,000 bytes. The previous counter and timing code now live in the bank. Check the whole game release separately when changing shared UI or economy code.
