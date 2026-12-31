# Lemon Bay audio

[Live village](index.html) · [Wild oats](index.html?cue=9) · [Rush Hour](index.html?scene=3) · [Listening room](index.html?mode=listen)

Through the Grass should feel like joining a walk already in progress. Leave room for a player to turn the camera, plan a purchase or watch the village. A clear musical thought can be followed by a much quieter answer. The number of shops never sets the loudness.

## What the player hears

The game and soundboard both load [the packed instrument bank](../art/music). [Default gains](../audio/levels.js) are **score 5 and effects 35**. A gesture enables the game audio. The first flute passage waits 8–18 seconds. Use the music button on the village toolbar to mute or enable audio. The preference lives outside the save.

The board starts immediately for auditioning. Use New walk to try another route, or Copy replay link to share the seed, slider settings and manual events. Open a replay link and press Play. The game chooses its own seed.

### Through the Grass

The [score](../audio/score.js) contains 180 seconds of original solo flute, 26 breaths and 52 allowed links. Each breath has a role and an explicit list of successors. Entry, return and exit are different decisions.

* Nine cues can begin a village passage. The [director](../audio/director.js) remembers the last six cues and favours less recent choices. A burst of activity can favour a quieter successor.
* A written continuation stays together. For example, at 0:54, Wild oats flows through The other side and Dapple into Shade. These four cues take 27.2 seconds. Only then can the director turn towards Footpath, Shadow or Far hedge, or leave the village quiet.
* A passage usually lasts around a minute. When its phrase count runs out, the director waits for one of ten written exits. The final note releases naturally. Effects remain available through 45–125 seconds of quiet.
* Rush Hour can interrupt any passage or quiet interval. The current voice releases as the 24-second Citrus Dash loop takes over. Ending a round stops the loop, gives the result room and returns through one of five softer cues after 1.2 seconds. A hidden result retires the loop without a catch-up payout.
* The [flute](../audio/flute.js) shapes pitch, breath pressure, harmonic balance and articulation continuously. A mono phrase is rendered just before it plays. The game contains no field recordings, plucked accompaniment for the village, or stored performances.

### Seven effects

Only the [seven base effects](../audio/effects.js) are approved. Judge the action first and give it one answer. Let the outcome carry secondary changes.

| Sound | Play it for | Leave quiet |
|---|---|---|
| Collect | Money reaching the Vault from a player action. Taps less than 260 ms apart share the first full cascade. Reuse the full sound once for a real win. | Passive and incidental deposits, receipts, practice and closing a round |
| Build | Successful placement, including a new combo. | Ghosts, moves, previews and buying attempts |
| Upgrade | A completed investment or Vault upgrade. | Hiring, individual levels within a purchase and incidental till payouts |
| Legendary | A rare placement replaces Build. Let the reveal stand alone for 800 ms. | Reopening details, moving an existing building and recalculated neighbours |
| Coach | One double bell when a visible visit reaches parking at 12 seconds | Arrival animation, offer opening, last call and departure |
| Match | Every positive judgment in all seven games, including streaks and crossing the goal. | Ignored taps, score counters and bonus increments |
| Miss | A judged penalty | Neutral exploration, a timer counting down or a streak expiring |

The coach and a Legendary reveal briefly lower the music. The seven minigames share Match and Miss in both real rounds and practice. A win with a real reward plays Collect once on the result screen. Chain and goal changes stay visual. Navigation, traffic, unattended shops and the camera remain silent.

## Listen and test

1. Try First stand and Busy town. Listen for a single coin cascade across several quick taps and the gap around a rare result.
2. Start Rush Hour. The coach rings at 1.4 seconds, the round starts at 5.3 and the win lands at 24.6. Listen for the flute returning at 25.8. Practice has no payout. The scenarios compress the wait for a coach.
3. In Explore score, use Full score, Once, Repeat cue or Junction. Choose an arrow to hear both sides of a particular link. Try the last cue into the first. Press R to enter a round or return early.
4. In the Listening room, compare the local recordings and previous mix at matched RMS. Blind A/B hides the order. The earlier recordings are references only. Inspect audio shows a spectrogram and envelope before the mixer.

From the project root, run `npm start` and open `http://127.0.0.1:4175/soundboard/`. The normal test suite needs Node and the package dependencies. The optional bank rebuild needs Python zopfli 0.4.3. Run it after editing the audio sources and before building the game.

```sh
node audio/pack.mjs
node audio/pack.mjs --check
npm test
```

Additional listening checks use Playwright with Chrome, FFmpeg and Python with NumPy and SciPy. The optional clips script reads the local Lemon Bay recordings in the Music folder. Pass a Mix 27 WAV as its argument to recreate the archive comparison. Set LOCAL_REFS=1 on the browser check to include these files.

```sh
node soundboard/review/browser.mjs http://127.0.0.1:4175/soundboard/
node soundboard/review/game.cjs http://127.0.0.1:4175/
node soundboard/review/arcade.mjs http://127.0.0.1:4175/
node soundboard/review/render.mjs http://127.0.0.1:4175/ /tmp/lemon-review 48000 full 2 3 4 session
python3 soundboard/review/diagnostics.py /tmp/lemon-review
```

The review WAVs have a uniform 12 dB listening gain. Measurements use the unamplified floats. The game build excludes this board, its local comparison recordings, the WAVs and the testing tools.

## Size and timing

Against revision 49b1983, the full release grew from 640,090 to 644,889 raw bytes. The 4,799-byte increase includes 4,186 bytes for the bank, 545 in the main module and 68 in the arcade module. Compare complete game totals from the same build toolchain when changing game hooks. The unit guard reserves 710 bytes above the bank for integration.

A 15-minute scripted Chrome render at 48 kHz reached three simultaneous sources and 1,610,800 bytes of actively playing PCM. Other memory includes the cached 24-second loop, the upcoming phrase and browser overhead. JavaScript synthesis and scheduling averaged 1.41 ms per second with a 27 ms longest call on this machine. These are offline measurements. Phone performance and total process memory remain unmeasured. The audio code uses no GPU rendering.
