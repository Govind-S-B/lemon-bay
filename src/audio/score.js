// Through the Grass, in G. Each tick lasts 50 ms. F means F sharp.
// Lowercase c, d and e are in the next octave. A dash is a breath.
// Each row has a name, role, allowed successors (zero-based) and notation.
// Without a trailing rest, the player carries the note across the junction.
// A single successor joins these rows into one longer musical passage.
export const phrases = [
  ['Meadow','Theme',[1],'D15 G16 A16 B18 A4 G9 A16 G8 E8 D17 -4'],
  ['A turn','Answer',[2,6,12],'D8 E16 G9 F7 G18 B16 A29 -6'],
  ['Tall grass','Reprise',[3],'D15 G16 A16 B17 d3 B8 A16 G8 E8 G8 A4 B13'],
  ['Out of sight','Rest',[4,8,15],'A9 G3 E12 D12 G18 -4 A6 G6 E12 G18 F6 G28 -5'],

  ['On the breeze','Lilt',[5],'B9 A3 G6 E6 G12 d15 B3 A6 G6 A15 B3 A6 G6 E12 G12 E15 -3'],
  ['Over the stile','Answer',[6,8,16],'D12 E6 G9 B3 A12 E6 G18 -4 A6 B6 d9 B3 G12 A9 G3 F12 G24 -4'],
  ['In the lee','Quiet',[7],'E18 G3 E9 D18 E6 G22 -5'],
  ['A little further','Rest',[8,12,17],'B6 d6 B13 A5 G14 A9 G3 E12 G6 D18 -5 E6 F6 G12 A6 B6 A19 G7 E6 D18 -5'],

  ['Wild oats','Theme',[9],'G6 A3 B9 d18 B6 A6 B9 A3 G15 E9 G6 A3 B9 A15 G6 E6'],
  ['The other side','Continuation',[10],'D11 E5 G12 B12 d14 -4 B6 d6 e12 d9 B3 A25 -5'],
  ['Dapple','Answer',[11],'G6 A3 B9 d18 B6 A6 B9 A3 G15 E9 G6 A3 B9 c12 B6 A12 G12'],
  ['Shade','Rest',[12,15,22],'A20 G5 E9 D17 -6 G12 A6 G6 E18 F6 G29 -5'],

  ['Footpath','Lilt',[13],'D9 E3 G12 A6 B18 A3 G9 E12 -4'],
  ['Half a step','Continuation',[14],'E9 G3 A12 B6 d18 B3 A9 G12 B12 d6 e14 d4 B8 A12 G16 -5'],
  ['At the gate','Reprise',[15,17,23],'G6 A6 B12 A6 G6 E12 D15 -4 D9 E3 G12 A6 B18 d3 B9 A12 -2 G9 A3 G12 E6 D12 G22 -6'],
  ['Shadow','Quiet',[16,20,24],'B16 c3 B9 A6 G18 E12 D6 E3 G12 A6 G17 F6 E18'],
  ['Glimpse','Bridge',[17,22,0],'D18 -4 D6 G12 B18 A12 G6 E9 G3 E16 D6 G27 -5'],

  ['Sunlit','Theme',[18],'G8 A8 G8 A8 B9 d10 B9 A4 G4 A18 -5'],
  ['Underfoot','Answer',[19],'E6 G12 F6 E6 D21 -3 E8 D8 E8 G8 B12 A4 G16 -4 A8 B8 A4 G4 E12 G12 A9 G16'],
  ['Slow bend','Quiet',[20,24,2],'E21 G5 E9 D18 -6 A15 G4 E15 F9 G24 -4'],
  ['Buttercups','Lilt',[21],'D9 G3 B12 A6 G6 E18 -3 E6 F6 G6 A6 B6 c6 B6 A6 G6 F6 G15'],
  ['Crossing','Answer',[22,0,2],'E9 G6 A6 F6 G19 -6 E6 F6 G6 B6 A6 G6 F6 G9 E9 G6 A6 G24 -5'],

  ['Far hedge','Quiet',[23,6,12],'D12 G3 A3 B14 A4 G18 -5 E6 G12 d20 B6 A9 G6 E14 D19 -5'],
  ['Lingering','Bridge',[24,4,8],'E12 G6 A16 B6 A9 G19 -6 B6 A9 G3 E12 G6 F12 A16'],
  ['Once more','Reprise',[25],'G6 B17 A3 G9 A16 G7 E7 D18 -5 D6 E6 G15 E6 G6 A21 -2'],
  ['Open field','Rest',[0,6,15],'B9 d3 B9 A6 G15 E6 G16 -3 D12 E9 G3 F12 G24 -6'],
]
export const entries = [0,4,6,8,12,17,20,22,24]
export const returns = [6,11,15,19,22]
export const exits = [3,5,7,11,14,19,21,22,25]
export const scale = {'-':0,D:2,E:4,F:6,G:7,A:9,B:11,c:12,d:14,e:16}
export function parse(line){
  return line.split(' ').map(token=>[scale[token[0]],+token.slice(1)])
}
export const ticks = /* @__PURE__ */ phrases.map(p=>parse(p[3]).reduce((n,[,time])=>n+time,0))
