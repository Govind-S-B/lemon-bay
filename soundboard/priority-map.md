# Lemon Bay audio

[Live village](index.html) · [Keep walking](index.html?continuous=1) · [Wild oats](index.html?passage=5) · [Rush Hour](index.html?scene=3) · [Listening room](index.html?mode=listen)

Through the Grass should feel like joining a walk already in progress. Leave room for a player to turn the camera, plan a purchase or watch the village. A clear musical thought can be followed by a much quieter answer. The number of shops never sets the loudness.

## What the player hears

The game and soundboard both load [the packed instrument bank](../art/music). [Default gains](../audio/levels.js) are **score 5 and effects 35**. A gesture enables the game audio. The first flute passage waits 8–18 seconds. Use the music button on the village toolbar to mute or enable audio. The preference lives outside the save.

The board starts immediately for auditioning. Use **New walk** to try another route. **Keep walking** skips long quiet intervals on the board. **Copy replay link** saves the seed, slider settings and manual events for a village audition. Open a replay link and press Play. The game chooses its own seed.

### Through the Grass

The [score](../audio/score.js) contains three minutes of original solo flute. A cue point is a time at which a new section can start. Its length depends on the music that follows. The 26 sections run from 3.8 to 10.55 seconds. Written continuations group them into **13 passages from 6.6 to 26.8 seconds**. There are 52 allowed links.

* Nine cues can open a walk. The [director](../audio/director.js) remembers up to 32 cues and the last turn at each junction. It favours a different answer when a theme returns. A coach visit or Legendary reveal can favour a quieter neighbour.
* Wild oats begins at 0:53.8 in score order. The other side, Dapple and Shade follow in sequence. After those 26.8 seconds, the director can turn towards Footpath, Shadow or Far hedge, or leave the village quiet. Shadow takes just 6.6 seconds before the next choice.
* A walk usually lasts about a minute. Once its cue budget runs out, the director waits for one of nine written exits. A curved 3.5-second entrance and release shape the whole walk. Effects remain available through 45–125 seconds of quiet.
* On connected notes, the [flute](../audio/flute.js) carries its phase, pitch, air and pressure across the join. The outgoing and incoming voices overlap for 10 ms. A 400 ms room response rings through the junction. Written breaths can have a trace of intake. Quieter replies, held notes and slight timing changes give prominent phrases some space.
* Rush Hour can interrupt any cue or quiet interval. The flute releases as the 24-second Citrus Dash loop takes over. Ending a round stops the loop, gives the result room and returns through one of five softer cues after 1.2 seconds. A hidden result retires the loop without a catch-up payout.
* The game synthesizes a mono cue ahead of playback. Its bank contains the notation, routing, instruments and effects. No field recordings or stored performances ship with the game.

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
3. Try [Walk 1](index.html?walk=1), [Walk 2](index.html?walk=2) and [Walk 3](index.html?walk=3) for fixed paths lasting 60.5, 70 and 82.1 seconds. Together they cover the whole score. The dotted bars on the melody display mark cue boundaries.
4. In **Explore score**, select a passage to hear it once. Each arrow plays that passage and one possible continuation. Switch to **26 cues** for isolated notes and phrases, repeats, individual junctions or playback to the end. Short auditions use shorter volume ramps to let the flute reach its normal level. **Full score** loops all three minutes. Press R to enter a round or return early.
5. In the **Listening room**, compare earlier local recordings, Mix 31 and current passages at matched volume. Blind A/B hides the order. Inspect audio shows a spectrogram and envelope before the mixer.

From the project root, run `npm start` and open `http://127.0.0.1:4175/soundboard/`. The normal test suite needs Node and the package dependencies. The optional bank rebuild needs Python zopfli 0.4.3. Run it after editing the audio sources and before building the game.

```sh
node audio/pack.mjs
node audio/pack.mjs --check
npm test
```

Additional listening checks use Playwright with Chrome, FFmpeg and Python with NumPy and SciPy. The optional clips script reads the local Lemon Bay recordings in the Music folder. Pass the Mix 27 and Mix 31 WAVs as its two optional arguments to recreate the archive comparisons. Set LOCAL_REFS=1 on the browser check to include these files.

```sh
node soundboard/review/browser.mjs http://127.0.0.1:4175/soundboard/
node soundboard/review/game.cjs http://127.0.0.1:4175/
node soundboard/review/arcade.mjs http://127.0.0.1:4175/
node soundboard/review/render.mjs http://127.0.0.1:4175/ /tmp/lemon-review 48000 full links take1 take2 take3 2 3 4 continuous session
python3 soundboard/review/diagnostics.py /tmp/lemon-review
node soundboard/review/walks.mjs /tmp/lemon-review/continuous.json
```

The review WAVs have a uniform 12 dB listening gain. Measurements use the unamplified floats. The game build excludes this board, its local comparison recordings, the WAVs and the testing tools.

## Size and timing

Against revision 49b1983, the full release grew from 640,090 to 645,018 raw bytes. The **4,928-byte increase** includes 4,317 bytes for the bank, 543 in the main module and 68 in the arcade module. Compare complete game totals from the same build toolchain when changing game hooks. The unit guard reserves 660 bytes above the bank for integration.

A 15-minute scripted Chrome render at 48 kHz reached four simultaneous sources and 1,855,600 bytes of actively playing PCM. Other memory includes the cached 24-second loop, the upcoming cue and browser overhead. JavaScript synthesis and scheduling averaged 1.25 ms per second with a 25.2 ms longest call on this machine. These are offline measurements. Phone performance and total process memory remain unmeasured. The audio code uses no GPU rendering.

The [walk test](review/walks.mjs) simulated 500 six-minute, uninterrupted walks without effects. Eight contained a repeated run of eight cue IDs, down from 297 with the earlier 15-cue history and no turn memory. All 52 links occurred. The first simulated route matched the packed browser render for seed 528. This checks repetition of whole routes. Short melodic motifs are deliberately familiar.
