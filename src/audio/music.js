import { compile } from '../../composition/compile.js';
import { score } from './score.js';

export const {
  voices: grips,
  hands,
  lines,
  forms: sets,
  slots,
  answers,
  entries,
  quote,
  idleAnswer,
  busyBridge,
} = compile(score);

// Citrus Dash. Bake alternating strokes and the two thinner turnaround
// chords into the same table as the village score.
export const chords = Array.from({ length: 48 }, (_, beat) => {
  // prettier-ignore
  const chord = [
    [57,62,66], [55,59,62], [54,59,62], [52,57,61],
    [62,66,69], [59,62,67], [59,62,66], [57,61,64],
    [54,57,62], [55,62,67], [54,59,62], [57,61,64],
  ][beat >> 2];
  if (beat === 31) chord.shift();
  if (beat === 47) chord.splice(1, 1);
  return (beat % 2 ? chord.reverse() : chord).map((n) => n - 33);
});

// The two string parts share the same low A as zero in the packed table.
export const voices = grips.map((row) => row.map((p) => p - 33));
export const quoteFrom = quote[0],
  quoteTo = quote[1];
