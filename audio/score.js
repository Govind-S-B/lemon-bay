// Through the Grass. One tick is 50 ms. F is F sharp, c and d are the upper C and D.
// A row is a breath, not necessarily a decision. Single successors lock a sequence.
// Empty space after an open question is shorter than the rest after an answer.
//                 name, role, next (zero-based), note lengths including rests
export const phrases = [
  ['Meadow', 'Theme', [1], 'D14 G15 A15 B18 A4 G9 A16 G7 E8 D14 -9'],
  ['A turn', 'Answer', [2,6,12], 'D8 E15 G8 F7 G16 B13 A24 -14'],
  ['Tall grass', 'Reprise', [3], 'D13 G15 A14 B16 A4 G9 A16 G7 E7 D13 -8'],
  ['Out of sight', 'Rest', [4,8,15], 'E7 G14 B6 -3 B7 A13 G26 -14 G6 A6 G5 E7 D15 E9 G12 -16'],

  ['On the breeze', 'Lilt', [5], 'G5 A4 B11 G6 A15 -5 G5 A4 B11 G5 A6 B6 d12 B3 A6 G9 E10 -8'],
  ['Over the stile', 'Answer', [6,10,20], 'G6 A5 B11 G6 A19 G5 F4 E6 D19 -9 D5 E6 G16 A6 B5 A4 G17 -17'],
  ['In the lee', 'Quiet', [7], 'G20 A5 G8 E20 -9 D8 G19 F7 E16 -10'],
  ['A little further', 'Rest', [8,12,17], 'D11 E3 D11 -7 D11 G17 A7 G12 -7 E6 G7 F9 G17 -15'],

  ['Wild oats', 'Theme', [9], 'G7 A6 B12 d9 B4 A8 G9 A3 B8 A17 G6 E6 D12 -6'],
  ['The other side', 'Continuation', [10], 'E6 G7 A17 G4 F7 G10 A7 B16 -4'],
  ['Dapple', 'Answer', [11], 'A9 B5 d6 B8 A9 G6 E9 G13 E6 D13 -6 E6 G7 A15 G6 F4 G14 B6 A16 -6'],
  ['Shade', 'Rest', [12,15,22], 'B6 c6 B6 A7 G20 -11 E13 G4 F7 E7 D21 -9 D6 E6 G12 E7 D6 G14 -15'],

  ['Footpath', 'Lilt', [13], 'E6 F6 G11 A6 G6 B13 A6 G11 E7 D12 -6 E6 G6 A12 G6 A6 B17 -5'],
  ['Half a step', 'Continuation', [14], 'A12 G6 E12 G6 A6 B12 d9 B3 A12 -5 A6 G12 E13 D18 -10'],
  ['At the gate', 'Reprise', [15,19,23], 'D12 G15 A12 B16 A4 G8 A9 G6 E7 G22 -17'],
  ['Shadow', 'Quiet', [16,20,24], 'B11 A8 G21 -19 D15 G15 E10 D21 -16'],
  ['Glimpse', 'Bridge', [17,22,0], 'D6 G10 E4 D14 -7 A10 G4 E8 G20 -8'],

  ['Sunlit', 'Theme', [18], 'G7 A6 G7 A5 B8 d13 B5 A3 G6 A17 -9 E7 G7 A11 B7 A3 G8 E10 D14 -9'],
  ['Underfoot', 'Answer', [19], 'G7 A6 G7 A5 B8 d13 B5 A3 G6 A17 -8 B5 d10 B5 A6 G12 E6 G7 A8 G4 E8 D16 -10'],
  ['Slow bend', 'Quiet', [20,24,2], 'G23 E8 D27 -12 B9 A6 G16 E10 D20 -17'],
  ['Buttercups', 'Lilt', [21], 'D6 G5 B3 A8 G5 E12 -4 D6 G5 A10 B4 A5 G12 E8 -4 G9 A6 B9 A13 -10'],
  ['Crossing', 'Answer', [22,0,11], 'G11 A6 G5 E13 D6 E5 G14 -5 D6 G5 B3 A9 G6 E4 G19 -17'],

  ['Far hedge', 'Quiet', [23,6,12], 'D11 E13 G18 -9 E7 G7 B19 A3 G9 E8 D16 -13'],
  ['Lingering', 'Bridge', [24,4,8], 'G9 A3 G7 E12 D18 -11 E7 G8 A15 B7 A4 G17 -10'],
  ['Once more', 'Reprise', [25], 'G6 A7 B17 A7 G4 E8 D14 -7 D7 E6 G13 B6 A3 G8 E7 G11 A16 -8'],
  ['Open field', 'Rest', [0,6,15], 'B12 A7 G15 E7 G19 -11 D9 E12 F7 G27 -18'],
]
export const entries = [0,4,6,8,12,17,20,22,24]
export const returns = [6,11,15,19,22]
export const exits = [3,5,7,11,14,15,19,21,22,25]
export const scale = {'-':0,D:2,E:4,F:6,G:7,A:9,B:11,c:12,d:14}
export function parse(line){
  return line.split(' ').map(token=>[scale[token[0]],+token.slice(1)])
}
export const ticks = /* @__PURE__ */ phrases.map(p=>parse(p[3]).reduce((n,[,time])=>n+time,0))
