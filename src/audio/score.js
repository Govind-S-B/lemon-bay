// Lemon Bay · Two for a Lemon. A call at the stall, a reply down the street.
// Twelve pulses per beat, eight plus four for a swung pair. The two bars of
// each line finish on a breath. Upper case is octave 4, lower case 5.
// Each chord carries the thumb, two guide tones, a colour and a passing bass.
// The second pair of chords is a different route for the same tune.
// A comma drops an octave. = continues the previous tone. ~ marks a fill.
// prettier-ignore
const grips = {
  'D6/9': [38,54,59,64,45], 'Dmaj7': [38,54,57,61,42], 'D9': [38,54,60,64,45],
  'D/F#': [42,50,57,62,45], 'D6/A': [45,54,59,62,42],
  'Bm9': [35,50,57,61,42], 'Bm/A': [45,50,54,59,42],
  'B9': [35,51,57,61,42], 'B7b9': [35,51,57,60,42],
  'Em7': [40,50,55,59,47], 'Em7/G': [43,50,55,59,40],
  'A9': [45,49,55,59,40], 'A13': [45,49,55,66,40], 'A9sus': [45,50,55,59,40],
  'G6': [43,50,59,64,38], 'Gmaj7': [43,54,59,62,47], 'Gm6': [43,52,58,62,38],
  'C9': [36,52,58,62,43], 'F#m7': [42,52,57,61,37],
  'F#7': [42,52,58,61,37], 'F#7/A#': [46,52,58,61,42],
  'E13': [40,50,56,61,47],
  'C#ø': [37,52,55,59,40]
};
// prettier-ignore
const sections = [
  // Head. The second call starts a step higher. G major turns minor
  // underneath the held sixth. Listen for B, Bb, A on the way home.
  ['Stall',
    ['D6/9 Bm9 D/F# Bm/A', '-8 F#4 A12 -8 F#4 A8 B4 | d15 -5 c#4 B8 A4 F#8 -4'],
    ['Em7 D9 Em7/G D9', 'G8 F#4 E8 -4 B16 A4 G4 | F#18 E6 D12 -12'],
    ['G6 Gm6 Gmaj7 C9', '-8 G4 B12 -8 G4 B8 d4 | e12 d8 Bb4 A16 G4 -4'],
    ['D/F# D6/9 D6/A Dmaj7', 'F#8 A4 D12 -4 ~E4 F#4 E8 -4 | D24 -24']],

  // Keep the same pickup and change its direction. A single quieter call.
  ['Porch',
    ['Dmaj7 Bm9 F#m7 Bm9', '-8 F#4 A8 -4 F#8 E4 D8 -4 | B,12 ~C#8 D4 F#12 E8 -4'],
    ['Em7 A9 Em7/G A13', 'G14 F#6 E4 B,12 D8 -4 | C#14 E6 G4 A12 -12'],
    ['Dmaj7 F#m7 Bm9 F#m7', '-8 F#4 A8 -4 F#8 E4 D8 -4 | C#12 ~D8 E4 A12 F#8 -4'],
    ['Em7 D6/9 A9sus Dmaj7', 'G8 F#4 E12 D8 C#4 B,8 -4 | D26 -22']],

  // Bridge by way of the relative minor. Stretch the pickup over two beats.
  ['Ferry',
    ['C#ø F#7 Em7 F#7/A#', '-12 E12 G16 F#4 -4 | E12 C#8 -12 E4 F#8 -4'],
    ['Bm9 Bm/A Bm9 D9', 'A14 F#6 D12 ~E8 C#4 -4 | D20 F#4 A10 -14'],
    ['Gmaj7 F#m7 G6 D/F#', '-12 B12 d14 c#6 -4 | A16 F#8 E8 D4 E8 -4'],
    ['Em7 A9 E13 A9sus', 'F#8 E4 B,12 -8 ~C#4 D8 -4 | E18 G6 F#8 E4 -12']],

  // The flute leans back, the guitar fills the gaps.
  ['Shutters',
    ['D6/9 Bm9 D/F# Bm/A', '-32 D16 | =20 -28'],
    ['Em7 A9 Em7/G A9sus', '-8 B,4 E24 -12 | -8 F#4 G20 -16'],
    ['F#m7 B9 Dmaj7 B7b9', '-12 ~E8 F#4 A24 | =12 -12 F#4 D#8 -12'],
    ['Em7 A9 Em7/G A9sus', '-8 E8 G4 B24 -4 | -8 F#4 E8 ~F#4 A16 -8']],

  // A temporary pull toward A. Keep the third of E13 for the end of the line.
  ['Quay',
    ['D6/9 F#m7 F#m7 Dmaj7', '-8 E4 A8 B4 c#14 B4 A6 | F#8 -4 E16 ~D4 E4 F#8 -4'],
    ['Bm9 E13 Bm9 E13', 'B8 A4 F#12 -8 D4 E8 -4 | G#12 F#8 E4 B12 -12'],
    ['Dmaj7 F#7 A9 F#7/A#', '-8 E4 A8 B4 c#14 B4 A6 | Bb8 -4 F#12 ~D4 E8 -12'],
    ['Bm9 A9 Em7 A9sus', 'D8 F#4 B16 A4 F#8 -8 | A18 G6 E8 -16']],

  // Return. Start exactly as before. Let the cadence answer the first call.
  ['Home',
    'Stall.1',
    ['Em7 D9 Em7/G D9', 'G8 F#4 E8 -8 ~D4 E4 G8 A4 | c12 B8 A4 F#12 -12'],
    'Stall.3',
    ['D6/A D6/9 A9sus Dmaj7', 'F#12 ~A8 E4 D12 -4 C#8 | D24 -24']],

  // Reassemble older memories and save a very long low landing for the end.
  ['Dusk',
    ['D6/9 Bm9 D/F# Bm/A', '-8 D4 F#12 -8 D4 F#8 A4 | F#12 E8 D4 E12 -12'],
    ['Em7 A9 Em7/G A9sus', '-36 B,8 D4 | E24 G8 F#4 E8 -4'],
    'Stall.3',
    ['D/F# D6/9 D6/A Dmaj7', 'F#8 E4 D32 -4 | -8 ~E4 D24 -12']],

  // The first long visit. Stretch the call, then give it a downward answer.
  ['Lanterns',
    ['D6/9 Bm9 D/F# Bm/A', '-8 F#8 A24 -8 | -8 F#8 A16 B8 -8'],
    ['G6 Gm6 Gmaj7 C9', 'd24 B8 A4 G8 -4 | Bb12 A8 G4 E12 -12'],
    'Ferry.3',
    'Shutters.4'],

  // A day off. The flutist waits three beats before coming in.
  ['Sail',
    'Shutters.1',
    'Dusk.2',
    ['D6/9 Bm9 D/F# Bm/A', '-8 D8 F#24 -8 | -8 D8 F#16 A8 -8'],
    'Quay.4'],

  // A lower call, a held answer and a turn back to the minor.
  ['Canal',
    ['D6/9 Bm9 D/F# Bm/A', '-8 D4 F#12 -8 D4 F#8 A4 | B24 A8 F#4 -12'],
    'Dusk.2',
    'Shutters.3',
    'Ferry.4'],
];

// A chord shape has five strings. A gesture lists the tick and the
// strings to play. Pluck simultaneous attacks as a small rolled chord.
// prettier-ignore
const patterns = {
  spare: [[0, 0], [20, 123]],
  push: [[0, 0], [8, 123], [24, 4], [32, 12]],
  ripple: [[0, 0], [12, 12], [20, 3], [32, 21]],
  walk: [[0, 0], [12, 123], [24, 4], [36, 21]],
  answer: [[0, 0], [8, 2], [12, 3], [24, 4], [32, 2], [36, 1]],
  echo: [[0, 0], [8, 1], [12, 2], [32, 2], [36, 3]],
  // When the guitar carries the tune, the melody supplies the B-flat
  // over Gm6. Leave the middle string free so it can move straight to A.
  open: [[0, 0], [20, 13]],
};

export const score = {
  title: 'Two for a Lemon',
  // The pitches are relative to F#4. The second pickup starts on
  // the same pitch before extending the call up to D5.
  identity: {
    home: 62,
    hook: 'Stall.1',
    returns: ['Home.1'],
    attacks: [8, 12, 32, 36, 44, 48],
    intervals: [0, 3, 0, 3, 5, 8],
  },
  grips,
  patterns,
  sections,
  grammar: {
    // A section contains four uninterrupted two-bar thoughts.
    opening: 'Stall Porch Ferry Home',
    idleAnswer: 'Shutters',
    busyBridge: 'Quay',
    dominants: ['D9', 'B9', 'B7b9', 'A9', 'A13', 'A9sus', 'C9', 'F#7', 'F#7/A#', 'E13'],
    // Leave D, spend at least one section away, cadence back in D.
    episodes: [
      'Shutters Porch Stall',
      'Ferry Shutters Quay Home',
      'Quay Ferry Porch',
      'Shutters Porch Quay Ferry Home',
      'Quay Shutters Stall',
      'Ferry Porch Home',
      'Lanterns Quay Stall',
      'Canal Porch Shutters Ferry Home',
      'Sail Quay Stall',
      'Lanterns Stall Shutters Dusk',
    ],
    departures: ['Ferry', 'Shutters', 'Quay', 'Lanterns', 'Canal', 'Sail'],
    cadences: ['Stall', 'Porch', 'Home', 'Dusk'],
    // These are entrance forms, in addition to the ten interior forms.
    // Adjacent entries have different calls AND disjoint replies. Only
    // Stall and Ferry can take a shortcut. At least three visits separate calls.
    returning: 'Porch Shutters Ferry Home',
    entries: ['Stall', 'Shutters', 'Quay', 'Porch', 'Ferry', 'Lanterns', 'Canal'],
    // The first two bars identify a section. Each following
    // two-bar thought has one other written route, with its own harmony.
    // A closing D may only borrow another tonic landing.
    replies: {
      Stall: 'Home.2 Quay.3 Home.4',
      Porch: 'Shutters.2 Ferry.3 Home.4',
      Ferry: 'Quay.2 Shutters.3 Quay.4',
      Shutters: 'Porch.2 Porch.3 Ferry.4',
      Quay: 'Ferry.2 Stall.3 Shutters.4',
      Home: 'Stall.2 Quay.3 Stall.4',
      Lanterns: 'Home.2 Shutters.3 Quay.4',
      Canal: 'Porch.2 Ferry.3 Shutters.4',
      Sail: 'Shutters.2 Porch.3 Ferry.4',
      Dusk: 'Stall.2 Quay.3 Porch.4',
    },
    // In an extended solo, quote the call in place of the falling answer.
    quote: ['Porch.3', 'Stall.1'],
  },
};
