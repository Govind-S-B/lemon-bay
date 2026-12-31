# Listening to Lemon Bay

## What should I remember?

Imagine a lemonade seller on a quiet street. A short call rises a minor third. There is room for a reply. The seller tries the same call again, this time carrying it up to a longer note. Later another player picks it up. This exchange is the identity of **Two for a Lemon**. A particular synthesizer, key or set of chord symbols alone cannot define it.

This is a design hypothesis. A composer can write a return, the compiler can prove it happened, and a listener can still miss it.

## Evidence that informed the design

- [Melody recognition experiment](https://pubmed.ncbi.nlm.nih.gov/7373245/) tested newly learned melodies with altered pitch information. Contour and pitch class both mattered. Preserve the relative shape and notes when one player answers in another octave.
- [Gold and colleagues](https://pubmed.ncbi.nlm.nih.gov/31636112/) measured preference in two samples of 43 and 27 listeners. Preference depended on how surprising an event was in its context. Give a first-time listener a stable prediction before changing an answer. The study gives us no fixed repeat count for a town game.
- [Witek and colleagues](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0094446) found a peak at intermediate syncopation in a survey using percussion patterns. Try a clear thumb pulse with syncopated upper voices. The stimuli here are different.
- [Nelias and colleagues](https://www.nature.com/articles/s42005-022-00995-z) tested systematic timing differences between a jazz soloist and accompaniment. Compare slightly delayed lead downbeats against a common pulse with the same swung subdivisions. Random timing noise alone does not model that relationship.
- [Plut and Pasquier](https://ieee-cog.org/2020/papers2019/paper_106.pdf) tested dynamic music and reported tension in a game. Adaptation itself influenced listeners even in a mismatched condition. Comparing a static mix to a reactive one cannot by itself establish that the player reads a particular state correctly.

These studies guided design choices. None evaluated this game.

## Questions before the next change

| Listening horizon | Prediction | How we could find out it is wrong |
| --- | --- | --- |
| 1–4 seconds | Two calls sound like a single recognizable gesture. | Listeners cannot describe or tap back the opening rhythm without replay. |
| 5–15 seconds | Repeating the pickup before extending it helps recall. | More people remember the changed-pickup control or hear the repetition as nagging. |
| 15–45 seconds | There is still one tune when the guitar takes the answer. | A blind comparison favors continuous flute for continuity and comfort. |
| 1–3 minutes | A held low note across changing harmony clears space for the return. | The contrasting middle sounds stalled, or listeners cannot locate a return. |
| 5–20 minutes | A familiar call remains welcome when register, comping and roles have changed. | People predict the same fill, reach for mute, or consistently mark the same phrase as tiring. |
| 1–10 hours | New readings can make a late town feel more settled without making it dull. | Repeated visits reveal no change, or listeners prefer the younger arrangement for a mature town. |
| Days and weeks | Re-entering via the call supports a sense of place. | Unprompted recall and recognition after a break are no better than for another opening. |

The intervals are hypotheses to revisit. A counter reaching a threshold says nothing about felt familiarity.

## Protocol

1. Freeze the score, random seed, version and treatment before listening. For a comparison change one musical decision, equalize playback level and conceal the assignment until the response is saved. Try both orders across listeners. Ask about the sound before showing its design rationale.
2. Ask for unaided recall before replay or naming a motif. Allow “neither”, “no difference” and “unsure”. Recognition after hearing two clips measures something different from free recall.
3. For a town test, keep the camera, effects and actions identical unless that action is the variable. Ask which take better fits a named situation. Record reasons, including notes about boredom, tension and attention. One preference does not establish a universal winner.
4. Run a longer session on separate days with order reversed. At 5, 10 and 20 minutes, mark the last memorable moment, whether the music got in the way and any desire to mute it. Do not interrupt play every phrase. Ask again before the next day's first playback. Keep sessions from the same person together when interpreting results.
5. Keep human responses, synthetic listening critiques and machine checks separate. Report raw counts by order, missing responses and uncertainty. A number of planned bars or a waveform hash cannot stand in for a person's rating. Make one change and repeat the affected comparison.

The early five-sketch comparison was exploratory. It mixed different melodies and arrangements. Three AI reviewers described the two-note call independently. Their favorites differed. A second pass identified repetitive articulation, predictable handoffs and a weak return after the plucked solo. Those critiques motivated new treatments. They are not human survey responses.

## Decisions from the listening passes

- Both AI listeners chose the grainier pluck for an exposed line and the gentler attack for accompaniment in a five-way comparison. Let the finger noise follow picking strength. Keep offbeat chords lighter than the thumb.
- In a three-way comparison of slur articulation, both listeners preferred retaining 32% of the fresh attack transient to eliminating it or repeating it in full. The lower phrase exposed repeated puffs most clearly.
- In four matched guitar takes, both listeners put the two upper strings with the inner voice omitted in their top two. With the full chord, B-flat could ring against A for 600 ms in the same register. The lighter part leaves the inflection to the melody. The listeners disagreed about how to voice the final major seventh. I kept the original voicing under the flute.
- Two listeners heard the opening comparison in opposite orders. Both favored repeating the rising pickup over reversing its two notes on the second pass. Both liked hearing the guitar carry the reply. Their preference for the pickup was slight. The controls can be regenerated with `composition/listen.mjs`.

All of these were model listening comparisons. They guided the composition, with no new human survey or inference about player retention.
