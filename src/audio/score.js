// Avalon Union City · F# minor. A pickup, a rising fifth, then two different answers.
// The lilt groups six ticks to an eighth, with room at the ends of lines.
// F, G and c are sharp. Each tick is 50 ms. C is natural. A dash releases the slur.
// A single successor protects a thought until its answer has been played.
export const phrases = [
  ['Union City','Theme',[1],'E6 F18 c18 B6 A12 B9 A3 G6 F19 -5 E6'],
  ['Across the water','Answer',[2],'F18 c18 B6 A12 G6 B15 -5'],
  ['Second call','Theme',[3],'A9 B3 c18 B6 A12 F18 -6 A9 B3 c15 B3 A6 B12 G6 E17 -5 F6 G6'],
  ['Low reply','Quiet',[4],'A18 G6 F12 E6 F31 -6 F9 A3 B18 A6 B9 c3 B12 A6'],
  ['Two windows','Quiet',[5],'B9 c3 e12 c6 d6 c9 B3 A6 -5 A6 G6 F12 A9 G3 E27 F6'],
  ['The last hum','Rest',[6,12,18],'A12 G6 F12 E9 D3 E6 F31 -6'],

  // Move the little three-note pickup through two registers. Leave the
  // fifth hanging over the join, then let the low voice take it back.
  ['Skipping stones','Lilt',[7],'F9 A3 B15 A3 G6 F18 -5 F9 A3 B12 c17 B6'],
  ['Ripples','Answer',[8,14,20],'A12 F6 E15 F3 A12 G6 E9 D3 E6 F25 -5'],
  ['Along the quay','Quiet',[9],'A18 G6 F18 E6 D27 -6 E9 F3 A18 G6'],
  ['Loose rope','Continuation',[10,16,12],'F12 E6 D18 F9 E3 D6 E20 -5 E6 F12 A6 G12 -5'],
  ['Ferry bell','Theme',[11],'E6 F18 c18 B6 A12 B9 A3 G6 F27 -5 A6 B6'],
  ['Drifting','Rest',[12,18,0],'c15 B3 A12 G6 A18 -6 F9 A3 G6 F18 -6'],

  // Give the high answer a lower echo, then stretch the space between calls.
  ['Two swallows','Quiet',[13],'A9 B3 c18 A6 B12 G6 E27 -5 A9 B3 c12 B6'],
  ['In the reeds','Answer',[14,8,24],'A12 B9 A3 F15 E3 D12 -5 E6 F12 G6 F19 -5'],
  ['Still water','Quiet',[15],'D18 F12 A18 G6 F28 -6 D12 F6 A12 B6'],
  ['Reflection','Bridge',[16,10,20],'c18 B6 A12 G9 F3 E18 -6 E6 G12 F21 -5'],
  ['Lanterns','Lilt',[17],'A9 B3 c12 B6 A6 F12 -5 A6 B4 C2 c12 d23 c6'],
  ['Coming in','Rest',[18,0,6],'B12 A6 B18 G6 F12 E6 D12 -6 E9 F3 G6 F18 -5'],

  ['Under the pier','Quiet',[19],'F24 E6 D18 F12 E31 -6 E9 F3 A12 G6'],
  ['Between boards','Answer',[20,12,22],'F18 A9 G3 E12 D6 E16 -5 F9 A3 B18 -5'],
  ['Westward','Theme',[21],'E6 F18 c18 B6 A12 B7 C2 c3 B18 -5 A6 B6 c17'],
  ['A light left on','Rest',[22,6,14],'d12 c6 B12 A18 F6 A12 G6 E19 F18 -5'],
  ['Last crossing','Quiet',[23],'B18 G6 A12 F18 E31 -6 E9 F3 A18 B6'],
  ['A little longer','Bridge',[24,8,16],'c12 A6 B9 A3 G12 E18 -6 D9 E3 F19 G12 -5'],
  ['Homeward','Reprise',[25],'A9 B3 c18 B6 A12 F18 -6 E6 F18 c22 B9 A3 B6'],
  ['At the door','Rest',[0,10,18],'A12 B9 A3 G6 F18 -6 D12 E6 F12 G6 F19 -6'],
]
export const entries = [0,6,8,10,12,14,18,20,22,24]
export const returns = [8,14,18,22]
export const exits = [5,7,11,13,17,21,25]
export const scale = {'-':0,D:2,E:4,F:6,G:8,A:9,B:11,C:12,c:13,d:14,e:16}
export function parse(line){
  return line.split(' ').map(token=>[scale[token[0]],+token.slice(1)])
}
export const ticks = /* @__PURE__ */ phrases.map(p=>parse(p[3]).reduce((n,[,time])=>n+time,0))
