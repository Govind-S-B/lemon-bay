import { knots } from '../rendering/knots.js';

// Joint positions are in thousandths of a tile. Independent limb scales
// let a longer stride leave the fit of the boots and gloves unchanged.
function build(name, [
  eyeY, faceZ, head, hip, shoulder, neck, spread, arm, reach,
  weight, hand, stance, boot, leg, sole, scale, pitch, stride,
], shoe, hide) {
  return {
    name, eyeY, faceZ, head, hip, shoulder, neck, spread, arm, reach,
    weight, hand, stance, boot, leg, sole, scale, pitch, stride, shoe, hide,
  };
}

const [flint, pip, viola, poppy, moss, june, kit] = knots`
  839 47 1.21 382 617 713 141 150 135 .818 .92 73 64 .904 1.035 1.117 .268 .805,
  824 32 1.293 363 586 677 113 142 124 .669 .799 57 57 .694 .869 .984 .263 .718,
  852 24 1.282 389 618 710 112 143 131 .652 .752 58 58 .703 .884 1.034 .252 .74,
  823 39 1.248 361 594 684 129 149 128 .758 .861 67 62 .829 .96 1.017 .271 .722,
  802 74 1.162 356 575 663 131 149 129 .746 .831 65 61 .784 .939 1.018 .326 .673,
  852 28 1.285 391 624 714 109 144 132 .636 .737 56 57 .685 .866 1.012 .238 .71,
  815 31 1.302 354 577 667 112 139 130 .65 .765 57 56 .691 .864 .932 .277 .695
`;

// Only residents and the two Crew portraits need a look outside work.
// Employees get their features and colours from appearance and uniform.
function everyday(crown, [skin, hair, jaw, eyeSpan], [shirt, cuff, coat, scarf, trouser, glove]) {
  return { crown, skin, hair, jaw, eyeSpan, shirt, cuff, coat, scarf, trouser, glove };
}

export const people = {
  mine: {
    ...build('Flint', flint, 0x653527, 0x9a4e26),
    ...everyday('miller', [0xf2af74, 0x432824, 1.06, 1.035],
      [0x5489ae, 0xc6d8cf, 0x396282, 0xc54d28, 0x374255, 0x824327]),
  },
  press: build('Pip', pip, 0x713c24, 0x9e502a),
  drill: {
    ...build('Viola', viola, 0x683624, 0xa85b2e),
    ...everyday('orchard', [0xffc694, 0xad3021, 0.966, 1.005],
      [0xa7b654, 0xffdfa1, 0x557245, 0x9ab33b, 0x4b403a, 0x874426]),
  },
  works: build('Poppy', poppy, 0x62302b, 0xa6562c),
  moss: {
    ...build('Moss', moss, 0x55302a, 0x96502e),
    ...everyday('keeper', [0xeaa86f, 0xbca382, 1.026, 1.015],
      [0x348789, 0xb6c5a6, 0x285967, 0xed9f2a, 0x473941, 0x704236]),
    brows: true, beard: 'whiskers', eyeHeight: 0.806,
  },
  june: {
    ...build('June', june, 0x652f2f, 0x8c4428),
    ...everyday('ponytail', [0xbf744c, 0x451e32, 0.938, 0.955],
      [0xf6d999, 0xf7e3bb, 0x345891, 0x962f62, 0x383344, 0x6d3830]),
    eyeHeight: 1.035, bare: true, studs: true,
  },
  kit: {
    ...build('Kit', kit, 0x593336, 0x9e502e),
    ...everyday('pixie', [0xffc38d, 0xd8681d, 1, 0.98],
      [0x80a087, 0xffddae, 0xf1d29f, 0xd53423, 0x52404a, 0x57313a]),
    freckles: true, bare: true, eyeHeight: 0.89,
  },
};
