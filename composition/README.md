# Two for a Lemon

Internal composition and listening notes for Lemon Bay. The only file shipped for the instruments, scores, director and Web Audio adapter is `art/music`. The game also has a small loader and hooks in the UI. The score compiler runs on the build machine. The game never opens this lab, the comparison files or the decision logs.

## Audition a change

Run from the project root. Each output directory must be new so earlier takes survive.

```sh
node composition/audit.mjs /tmp/lemon-audit-01
node composition/listen.mjs /tmp/lemon-listen-01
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

A new listener gets six forms after the 32-bar opening. Lanterns, Canal, Sail and Dusk enter the available material at roughly two, four, six and eight hours. Each new form remains available. The entrance still starts with the call. Within a session, the director remembers the remaining sections, last form, harmonic route and lead allocation. Following an extended solo the flute gets a full eight bars. An interruption retires the unfinished section.

Only the count of scheduled two-bar passages persists in `localStorage.bayPairs`, checkpointed every four and shared across towns in that browser profile. It estimates musical exposure. Scheduling lookahead, interruptions, a short visit or simultaneous tabs can make the count differ from elapsed listening time. A suspended clock, a muted score and Rush Hour do not accrue wall time. Blocked storage still allows playback with in-session memory. No listening data leaves the device.

## Town readings

- Scale controls when the guitar enters and how often the bass has an answering part.
- The automated share controls how many of the four two-bar phrases can carry moving bass.
- Active trades with at least one partner allow a picked answer. When half the shops participate, the guitar can take eight bars.
- Two builds or upgrades within 24 seconds invite busier picking and extra fills for 24 seconds.
- Vault progress and reached production milestones change the harmonic and formal choices. Vault 9 and up favors alternate voicings. An idle mature town can linger on a low D while the harmony changes.
- A pointer release or keystroke keeps the performance attentive for 18 seconds. Tapping never restarts the measure.

The beat stays at 100 BPM. The town can change a bridge or a response without constantly changing tempo. The first complete reprise begins at 57.6 seconds in uninterrupted playback. A guitar quote can foreshadow it.

## Reading the evidence

The developing scenario spends earned coins through the game economy. It is one policy with varied action timing and choices. The other comparisons deliberately hold the town still. The 100-hour runs traverse decisions and voicings without allocating 300 hours of audio. They exclude Rush interruptions, which have separate tests.

The longest repeated passage is the longest pair of non-overlapping sequences anywhere in the run. The two occurrences may be hours apart. The parts comparison counts actual accompaniment attacks, melodic pitch, length, start and player. The melody comparison ignores the accompaniment and octave handoff. The form comparison uses just the eight-bar section names. A large hit calls for listening to both passages. It does not prove a listener will tire of them.

The score has a finite repertoire. An ordinary return after the last newly seen arrangement can still place familiar ideas in a different order. Days-later familiarity remains a listening question. See [research and listening protocol](research.md).

## Packing

After a change to production notation or synthesis, rebuild the bank. Packing replaces the score module with numeric tables and removes every `audit:` label. The optimizer tries short local variable names and re-parses the result to compare normalized bindings, statements and constants. A check can verify the checked-in bank without searching for names again. The byte gate reserves at least 660 bytes for the loader. Check the release size separately when changing UI integrations.
