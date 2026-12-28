import { smooth, mix, TAU, clamp, vec } from '../../scenery/core.js';
import { grip } from '../objects/carry.js';

// Heel lift, shoulder roll and arm swing. The miller plants his feet,
// the runner bounds, and the townsfolk keep more leisurely rhythms.
const walkStyle = {
  mine: { lift: 0.081, bob: 0.038, sway: 0.028, lean: 0.128, swing: 0.57, twist: 0.19, elbow: -0.35 },
  press: { lift: 0.117, bob: 0.062, sway: 0.021, lean: 0.191, swing: 0.76, twist: 0.284, elbow: -1.11 },
  drill: { lift: 0.084, bob: 0.052, sway: 0.037, lean: 0.092, swing: 0.61, twist: 0.17, elbow: -0.46 },
  works: { lift: 0.078, bob: 0.041, sway: 0.032, lean: 0.134, swing: 0.51, twist: 0.182, elbow: -0.48 },
  moss: { lift: 0.052, bob: 0.027, sway: 0.024, lean: 0.177, swing: 0.411, twist: 0.127, elbow: -0.34 },
  june: { lift: 0.061, bob: 0.037, sway: 0.04, lean: 0.069, swing: 0.461, twist: 0.132, elbow: -0.33 },
  kit: { lift: 0.104, bob: 0.061, sway: 0.036, lean: 0.139, swing: 0.716, twist: 0.232, elbow: -0.713 },
};

// One cycle is two steps. The planted sole moves backwards by the exact
// distance travelled along the path, heel first. During recovery the toe
// trails the knee and the ankle passes under the hip before touching down.
function step({ s, thigh, shin, foot, sole }, bodyY, walk, stride, length, who, shift) {
  const u = (((stride / TAU + (s === 1 ? 0.5 : 0)) % 1) + 1) % 1;
  const start = 0.462;
  const advance = Math.max(0, (u - start) / (1 - start));
  const lift = Math.sin(Math.PI * advance);
  const z =
    walk * length * (u <= start ? start * 0.5 - u : start * (smooth(0.044, 0.971, advance) - 0.5)) +
    (1 - walk) * (s * 0.04 + 0.016);
  const pitch =
    walk *
    (0.805 * lift * (1 - smooth(0.251, 0.826, advance)) -
      0.283 * smooth(0.71, 0.939, advance) * (1 - smooth(0.934, 1, advance)));
  const drop = walk * (lift * walkStyle[who.id].lift + Math.abs(pitch) * 0.041);
  sole.set(s * who.stance * 0.001 + shift, z + 0.029, drop);
  const d = bodyY - who.boot * 0.001 - drop;
  const swing = -Math.atan2(z, d);
  const bend = Math.acos(clamp(Math.hypot(z, d) / ((who.hip - who.boot) * 0.001), 0.03, 0.999995));
  thigh.rotation.set(swing - bend, 0, 0.012 * s * walk);
  shin.rotation.x = 2 * bend;
  foot.rotation.set(-swing - bend + pitch, s * (0.088 - 0.049 * walk), -0.012 * s * walk);
}

export function performanceFor(who, mesh, limbs, goods) {
  const bones = mesh.skeleton;
  const bone = (name) => bones.getBoneByName(name);
  const hips = bone('Hips'),
    torso = bone('Spine'),
    head = bone('Look'),
    hem = bone('Hem');
  const { id } = who;
  const cap = bone('Cap');
  const brim = vec();
  const miller = id === 'mine',
    runner = id === 'press',
    keeper = id === 'moss';
  const style = walkStyle[id];
  const salutation = { mine: 9.71, press: 13.1, drill: 10.73, works: 10.17, moss: 6.17, june: 7.98, kit: 14.3 }[
    id
  ];
  const phase = who.arm * 0.73;
  const hair = bone('Plait') || bone('Ponytail'),
    ribbon = bone('Ribbon'),
    scarf = bone('Knot');
  const satchel = bone('Satchel'),
    sash = bone('Sash');
  const restingX = head.position.x;
  const base = head.position.y;
  const lens = who.pitch;
  const folds = [bone('Fold -1'), bone('Fold 1')];
  // Each actor sets its own marks before drawing the shared material.
  let glanceX = 0,
    glanceY = 0,
    closure = 0,
    lift = 0;
  mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, pass) => {
    if (!pass.uniforms?.expression) return;
    pass.uniforms.expression.value.set(glanceX, glanceY, closure, lift);
    pass.uniformsNeedUpdate = true;
  };
  return (
    t,
    {
      stride = 0,
      walk = 0,
      carry = 0,
      bow = 0,
      wave = 0,
      look = 0,
      stepLength = who.stride,
      clap = 0,
      settle = 1,
      attention = 0,
      cheer = 0,
    } = {},
  ) => {
    const breath = Math.sin(t * 2.79 + 0.414);
    const beat = Math.sin(t * salutation);
    const dip = attention * (0.49 + 0.49 * Math.sin(4.21 * t));
    if (id === 'june') bow += 0.206 * dip;
    if (id === 'kit') bow += 0.094 * attention * (1 - beat * 0.634);
    if (cap) cap.rotation.x = -0.125 * wave * dip;
    const pendulum = walk * Math.cos(stride - 0.087);
    const sway = Math.sin(stride) * walk;
    const weight = carry * settle;
    const free = 1 - walk;
    const idle = free * (1 - carry) * (1 - wave) * (1 - clap) * (1 - bow);
    const hurry = runner || id === 'kit' ? walk * (1 - carry) : 0;
    const ease = 0.58 + 0.42 * Math.sin(t * 1.537 + phase);
    const perStride = stepLength / who.scale;
    const leg = (who.hip - who.boot) * 0.001;
    const high = Math.sqrt(Math.max(0.016, leg * leg - (0.234 * perStride) ** 2));
    const support = who.boot * 0.001 + high;
    const rise = Math.min(style.bob, leg - high - 0.005);
    const y =
      mix(who.hip * 0.001 - 0.013, support - 0.008, walk) +
      rise * sway * sway -
      0.006 * walk * Math.sin(stride * 2) -
      0.008 * weight +
      (id === 'kit' ? 0.019 * walk * Math.max(0, sway) ** 3 : 0) +
      0.0035 * breath * free -
      bow * 0.089;
    hips.position.set(-style.sway * sway + 0.022 * idle * Math.cos(phase), y, 0.013 * bow);
    const tilt = (keeper ? 0.095 : 0) + 0.009 * wave;
    const laugh = 0.029 * clap * Math.sin(14 * t) + 0.023 * wave * beat;
    const heave = miller ? -0.114 * weight : 0;
    torso.rotation.set(
      style.lean * walk +
        0.786 * bow +
        0.022 * breath +
        (miller ? 0.082 : -0.083) * weight +
        tilt * free +
        laugh,
      -style.twist * pendulum * (1 - 0.77 * carry) + (0.05 + 0.111 * ease) * idle * Math.sin(phase),
      -0.047 * sway - 0.056 * idle * Math.sin(phase) + heave - 0.077 * wave,
      'YXZ',
    );
    head.rotation.set(
      -lens -
        (style.lean - 0.047) * walk -
        0.287 * bow +
        0.018 * breath -
        (miller ? 0.054 : -0.021) * weight -
        0.85 * tilt * free -
        laugh -
        (keeper ? -0.057 : 0.263) * attention,
      look + 0.64 * style.twist * pendulum - 0.155 * idle * Math.sin(phase) - 0.107 * weight + 0.124 * wave,
      0.048 * sway - 0.096 * idle * Math.cos(phase) - 1.41 * heave - (keeper ? 0.279 : 0.112) * wave,
      'YXZ',
    );
    head.position.x = restingX + heave * 0.4;
    head.position.y = base - (miller ? 0.025 : id === 'moss' ? 0.009 : who.skirt ? 0.027 : 0.017);
    hem.rotation.set(-0.085 * walk - 0.104 * bow - 0.041 * idle, -0.038 * pendulum, 0.024 * sway);
    hem.scale.z = 1 + 0.071 * walk + 0.119 * bow;
    if (hair) {
      hair.rotation.set(
        0.24 + 0.187 * walk + 0.211 * bow + 0.114 * walk * Math.sin(2 * stride - 0.787),
        -0.157 * pendulum,
        0.276 * sway - 0.411 * look,
      );
      if (ribbon) ribbon.rotation.set(0.041 + 0.223 * Math.cos(2 * stride) * walk, 0.052, 0.331 * pendulum);
    }
    if (scarf)
      scarf.rotation.set(0.145 * breath + 0.424 * walk + 0.266 * sway, 0.193 * pendulum, 0.15 * breath);
    if (satchel) satchel.rotation.set(-0.415 * pendulum - 0.15, 0.129 * pendulum, -0.213 - 0.096 * sway);
    if (sash) sash.rotation.set(0.349 * pendulum - 0.084, 0.164 * sway, 0.133 * sway - 0.235);
    if (ribbon && !hair)
      ribbon.rotation.set(0.15 * breath + sway * 0.17, 0.079 * pendulum, 0.19 * walk * Math.cos(2 * stride));
    // Glances stay subtle. The whole head leads the look, and both
    // marks travel together across the curved surface of the face.
    const transfer = Math.min(1, bow + carry * (1 - settle));
    const sideLook =
      0.446 * look +
      0.079 * Math.sin(2.09 * t + phase) +
      0.174 * transfer * (runner ? -1 : id === 'drill' ? 1 : 0);
    const toward = Math.PI / 4 - mesh.parent.rotation.y - head.rotation.y - torso.rotation.y;
    glanceX = 23 * clamp(mix(sideLook, 0.468 * Math.sin(toward), attention), -0.269, 0.269);
    glanceY = mix(-5.5 * transfer - walk + breath, 3.1 + 0.47 * breath, attention);
    const reset = (t + 0.183 * Math.sin(t * 1.573) + phase) % 3.586;
    const blink = smooth(3.291, 3.37, reset) * (1 - smooth(3.386, 3.478, reset));
    closure = Math.max(cheer, blink * (1 - smooth(0.45, 0.89, attention)));
    lift = cheer;
    const waveSide = carry > 0.5 && (miller || id === 'drill') ? -1 : 1;
    for (const part of limbs) {
      const { s, arm, elbow, wrist, fingers, tips, thumb } = part;
      step(part, y, walk, stride, perStride, who, hips.position.x);
      // Drive the cloth from the leading knee, before it meets the panel.
      const fold = folds[s < 0 ? 0 : 1];
      const advance = smooth(0.567, 1.138, -part.thigh.rotation.x);
      fold.position.z = (who.skirt ? 0.064 : 0.079) * advance;
      fold.position.y = 0.011 * advance;
      fold.rotation.x = -0.066 * advance;
      const hello = s === waveSide ? wave : 0;
      const swing = -s * pendulum;
      const running = hurry * (runner ? 1 : 0.513);
      const curl = runner ? mix(-0.46, style.elbow, running) : style.elbow;
      const roll = walk * (0.241 - 0.083 * running);
      arm.rotation.set(
        (style.swing + 0.041 * weight) * swing + 0.055 + 0.369 * running + 0.071 * bow,
        0.055 * s,
        s * (0.212 + 0.023 * breath + 0.038 * walk + 0.109 * running),
        'ZXY',
      );
      elbow.rotation.set(mix(-0.251, curl, walk) + roll * swing, 0.024 * s, s * 0.038);
      const support = runner && s < 0 ? carry : 0;
      const open = hello * (keeper ? 0.33 : 1) + 0.819 * support;
      fingers.rotation.z = s * (open * 0.382 + 0.637 * clap + 0.172 * idle + 0.102 * walk * (1 - carry));
      tips.rotation.z = s * (open * 1.897 + 1.228 * clap + 0.068 * idle);
      thumb.rotation.x = -0.567 * open - 0.237 * clap;
      tips.scale.z = 1 + 0.205 * open;
      wrist.rotation.set(0.117 * swing, 0.126 * s, 0.141 * hello * Math.cos(t * salutation));

      // The left hand steadies the satchel strap, while the right one
      // stays free for a nod or a greeting. Send the thumb to the clasp.
      if (keeper && s === -1) grip(part, -0.034, 0.163 + 0.009 * breath, 0.199, 0.943 * (1 - clap));
      if (miller || id === 'works' || id === 'drill') {
        const rest = miller ? (s > 0 ? 0.94 : 0.27) : id === 'works' ? 0.918 : s < 0 ? 0.941 : 0;
        const waist = (who.spread + 4) * 0.001;
        grip(part, s * waist, 0.059 + 0.013 * ease, waist * 0.691, rest * idle);
      }
      if (id === 'june' && s < 0) {
        // Gather one side of the long skirt on the walk.
        grip(part, -0.179, 0.011 + walk * 0.014, 0.104, 0.919 * (1 - clap));
      }
      if (runner && s > 0) grip(part, 0.166, 0.073, 0.122, 0.926 * idle);

      if (hello && keeper) {
        brim.set(0.172, 0.177, 0.147).applyQuaternion(head.quaternion).add(head.position);
        grip(part, brim.x, brim.y, brim.z, hello);
      } else if (hello) {
        wrist.rotation.x += 0.254 * hello;
        wrist.rotation.y += s * hello * 1.478;
        arm.rotation.set(
          mix(arm.rotation.x, -0.232, hello),
          s * 0.083,
          mix(
            arm.rotation.z,
            s * ((id === 'kit' ? 2.068 : id === 'june' ? 1.318 : 1.741) + 0.074 * beat),
            hello,
          ),
          'ZXY',
        );
        elbow.rotation.set(
          mix(elbow.rotation.x, -0.337, hello),
          s * 0.111,
          mix(
            elbow.rotation.z,
            s * ((id === 'kit' ? 1.111 : id === 'june' ? 1.791 : 1.301) + 0.313 * beat),
            hello,
          ),
        );
      }
      if (clap) {
        const gap = 0.5 + 0.5 * Math.cos(14 * t);
        grip(part, s * (0.024 + 0.125 * gap), 0.236 + 0.029 * Math.sin(7 * t), 0.264, clap);
        wrist.rotation.x -= 0.198 * clap;
      }
    }
    goods?.(limbs, carry, torso.rotation.x, sway, pendulum, bow, settle);
  };
}
