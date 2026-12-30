import { appearance } from './appearance.js';

// Slow growth keeps the original three strollers on a new save and
// leaves room in the lanes for the workers making their own rounds.
export const population = (n) => 3 + Math.min(6, Math.floor(1.55 * Math.sqrt(Math.max(0, n - 1))));

export const locals = ['moss', 'june', 'kit', 'fern', 'wren', 'otis', 'nell', 'jasper', 'bay'];

// A shared skeleton fixes the joint lengths. Stride, posture, arm swing
// and the way someone greets you can still be particular to the wearer.
function neighbour(seed, id, name, dress, scale, stride, motion,
  [hair, skin, coat, shirt, scarf, trouser], details) {
  return { ...appearance(seed), id, name, stride, motion, dress,
    hair, skin, coat, shirt, scarf, trouser, ...details, scale };
}

export const neighbours = [
  neighbour(3, 'june', 'Fern', 'petal', 1.064, 0.757,
    { sway: 0.049, lean: 0.051, swing: 0.52, twist: 0.19, tempo: 6.46, left: true, rest: 0.78 },
    [0x301d27, 0x774131, 0xb63d59, 0xffefc6, 0xffc541, 0x4e3048],
    { cuff: 0xffc053, shoe: 0x642540, hide: 0x8c3954 }),
  neighbour(6, 'kit', 'Wren', 'raincoat', 0.892, 0.581,
    { lift: 0.065, bob: 0.044, lean: 0.096, swing: 0.395, elbow: -0.48, tempo: 10.21, left: true },
    [0x402338, 0xf9bd84, 0xf7ab29, 0xf7ab29, 0x285872, 0x1a4554],
    { glasses: 'round', cuff: 0xffd15b, shoe: 0xe17c20, hide: 0xffbd33 }),
  neighbour(1, 'moss', 'Otis', 'mariner', 1.103, 0.724,
    { lift: 0.078, bob: 0.032, sway: 0.016, lean: 0.065, swing: 0.607, elbow: -0.233, tempo: 4.84 },
    [0x452a24, 0x8b4930, 0xffedce, 0x2b5976, 0xca3629, 0x223858],
    { cuff: 0xfff2d9 }),
  neighbour(10, 'june', 'Nell', 'meadow', 0.974, 0.653,
    { lift: 0.045, bob: 0.024, lean: 0.062, sway: 0.027, swing: 0.316, twist: 0.09, tempo: 5.4 },
    [0xb46429, 0xffc195, 0x368577, 0xffdbac, 0xc53533, 0x31554f],
    { glasses: null, shoe: 0x4f3025, hide: 0x815535 }),
  neighbour(5, 'moss', 'Jasper', 'tweed', 0.974, 0.635,
    { lift: 0.063, lean: 0.118, sway: 0.031, swing: 0.547, twist: 0.195, elbow: -0.58, tempo: 7.48 },
    [0x813720, 0xe69b65, 0x427070, 0x427070, 0xb93826, 0x5d3c30],
    { glasses: 'square', cuff: 0xc38947 }),
  neighbour(8, 'kit', 'Bay', 'dungarees', 0.989, 0.699,
    { lift: 0.112, bob: 0.072, lean: 0.156, sway: 0.046, swing: 0.731, twist: 0.247, tempo: 11.5 },
    [0x291d29, 0xa95938, 0xe57342, 0xe57342, 0x39b8a1, 0x34547a],
    { cuff: 0xffd672 }),
];
