import { knots } from '../rendering/knots.js';

// A person's silhouette, features and colouring travel with them. Nothing
// in this part of the generator depends on the work they happen to do.
const skin = [
  0xe9a168, 0x81442f, 0xffc595, 0x9d543b, 0xf4b487, 0xc47b4f, 0xffd2ac, 0xaa664e, 0x653927, 0xe9ac86,
  0xd58959, 0x783b2e, 0xffbd87, 0xba775b, 0xf3c5a0, 0x8b5031,
];
const hair = [
  0x49213a, 0x271b21, 0xbe491c, 0x271d30, 0xc8bbaa, 0x66321c, 0xe79b40, 0x2c2534, 0x412029, 0x80342a,
  0x352428, 0x9c908a, 0x4c2b21, 0x20202b, 0xe5ae67, 0x68233c,
];

// Width affects the entire head, jaw only the lower face. The eyes and
// glasses are fitted in the same space. Keep the skeleton's anchors intact.
const styles = [
  'knot', 'fade', 'braids', 'puffs', 'wave', 'quiff', 'bob', 'part',
  'coils', 'sweep', 'plait', 'crop', 'ponytail', 'twists', 'pixie', 'buns',
];
const cuts = knots`
  1 .91 .985 1, 1.042 1.07 1.045 .81, .962 .92 1.092 .93, 1.034 1 .97 1.04,
  .966 .98 .93 .81, 1.013 1.06 1.057 .89, 1.032 .944 .954 1.06, .974 1.01 1.086 .82,
  1.01 .921 .96 .97, .985 1.064 .991 .86, 1.014 .934 1.092 .92, 1.028 1.064 1.026 .8,
  .982 .958 1.064 1.04, 1.018 1.01 .998 .93, 1.039 .94 1.088 .87, .965 1.005 .912 1.02
`;
const accessories = [
  { freckles: true }, { beard: 'full', brows: true }, { freckles: true },
  { studs: true }, { glasses: 'round' }, { beard: 'curl', brows: true },
  { studs: true }, { glasses: 'square' }, { studs: true, freckles: true },
  { beard: 'short' }, { glasses: 'round' }, { beard: 'whiskers', brows: true },
  { studs: true }, { brows: true }, { freckles: true },
  { studs: true },
];

const accessoryOffsets = [0, 13, 4, 13, 4];
export const looks = cuts.length * accessoryOffsets.length;

export function appearance(seed) {
  const group = Math.floor(seed / cuts.length) % accessoryOffsets.length;
  const index = (seed + 7 * group) % cuts.length;
  // A returning haircut gets a different face and body. The accessory
  // rotations keep broad sideburns away from braids, puffs and bobs.
  const [width, jaw, eyeSpan, eyeHeight] = cuts[(index + 3 * group) % cuts.length];
  return {
    style: styles[index],
    width,
    jaw,
    eyeSpan,
    eyeHeight,
    ...accessories[(index + accessoryOffsets[group]) % cuts.length],
    skin: skin[(index + 5 * group) % skin.length],
    hair: hair[(index + 9 * group) % hair.length],
    lean: [-5, 5, -2, 7, 1, -8, 4, -6][index % 8],
    part: (index + group) % 2 ? -1 : 1,
  };
}
