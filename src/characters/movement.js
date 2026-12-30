import { knots } from '../rendering/knots.js';
import { smooth, mix, TAU, clamp, vec } from '../rendering/meshes.js';
import { arc, pulse } from './steps.js';
import { poseRig } from './pose.js';
import { grip } from '../buildings/carry.js';

// The final pair controls how close each hand rests to the belt.
function gait([lift, bob, sway, lean, swing, twist, elbow, tempo, phase, leftRest, rightRest]) {
  return { lift, bob, sway, lean, swing, twist, elbow, tempo, phase, leftRest, rightRest };
}
const [mine, press, drill, works, moss, june, kit] = knots`
  .081 .038 .028 .128 .57 .19 -.35 9.71 134.32 .17 .93,
  .117 .062 .021 .191 .76 .284 -1.11 13.1 127.02 0 .876,
  .084 .052 .037 .092 .61 .17 -.46 10.73 118.99 .817 0,
  .078 .041 .032 .134 .51 .182 -.48 10.17 123.37 .762 .762,
  .052 .027 .024 .177 .411 .127 -.34 6.17 124.83 0 0,
  .061 .037 .04 .069 .461 .132 -.33 7.98 126.29 0 0,
  .104 .061 .036 .139 .716 .232 -.713 14.3 122.64 0 0
`.map(gait);
const walkStyle = { mine, press, drill, works, moss, june, kit };

// Two steps per stride. A planted sole moves back by the exact distance travelled.
function step({ s, thigh, shin, foot, sole }, bodyY, walk, stride, length, who, shift, liftHeight, seated) {
  let z = s * 0.04 + 0.016, pitch = 0, lift = 0;
  if (walk) {
    const u = (((stride / TAU + (s === 1 ? 0.5 : 0)) % 1) + 1) % 1;
    const start = 0.462;
    const advance = Math.max(0, (u - start) / (1 - start));
    lift = arc(advance);
    z =
      walk * length * (u <= start ? start * 0.5 - u : start * (smooth(0.044, 0.971, advance) - 0.5)) +
      (1 - walk) * z;
    pitch =
      walk *
      (0.805 * lift * (1 - smooth(0.251, 0.826, advance)) -
        0.283 * smooth(0.71, 0.939, advance) * (1 - smooth(0.934, 1, advance)));
  }
  const drop = walk * (lift * liftHeight + Math.abs(pitch) * 0.041);
  sole.set(s * who.stance * 0.001 + shift, z + 0.029, drop);
  const d = bodyY - who.boot * 0.001 - drop;
  const swing = -Math.atan2(z, d);
  const bend = Math.acos(clamp(Math.hypot(z, d) / ((who.hip - who.boot) * 0.001), 0.03, 0.999995));
  // Ease into the coach seat before updating the joints.
  const sit = (a, b) => (seated ? mix(a, b, seated) : a);
  thigh.rotation.set(sit(swing - bend, -1.47), 0, 0.012 * s * walk);
  shin.rotation.x = sit(2 * bend, 1.36);
  foot.rotation.set(sit(-swing - bend + pitch, 0.15), s * (0.088 - 0.049 * walk), -0.012 * s * walk);
}

export function actorDetail(renderer, _scene, camera, geometry, pass) {
  if (!geometry || !camera) return;
  // Shadows always use the map range. A close-up always uses the full mesh.
  const pixels = !pass.uniforms?.expression ? 0 : camera.top <= 4 ? Infinity :
    (renderer?.domElement?.height || 1080) / (camera.top - camera.bottom);
  const data = geometry.userData;
  const range = pixels >= 105 ? data.skyRange : pixels >= 32 ? data.villageRange : data.mapRange;
  geometry.setDrawRange(range.start, range.count);
}

export function performanceFor(who, mesh, limbs) {
  const bones = mesh.skeleton;
  const bone = (name) => bones.getBoneByName(name);
  const hips = bone('Hips'),
    torso = bone('Spine'),
    head = bone('Look'),
    hem = bone('Hem');
  poseRig(bones, torso);
  const { id, dress } = who;
  const june = id === 'june', kit = id === 'kit', picker = id === 'drill';
  const cap = bone('Cap');
  const brim = vec();
  const miller = id === 'mine',
    runner = id === 'press',
    keeper = id === 'moss' && !dress && !who.role;
  const style = who.motion ? { ...walkStyle[id], ...who.motion } : walkStyle[id];
  const captain = dress === 'mariner',
    spectacles = dress === 'tweed';
  const bothHands = dress === 'dungarees',
    curtsy = dress === 'meadow';
  const { tempo, phase, leftRest, rightRest } = style;
  const phaseX = Math.cos(phase),
    phaseY = Math.sin(phase);
  const hair = bone('Plait') || bone('Ponytail'),
    ribbon = bone('Ribbon');
  const pack = bone('Pack'),
    purse = bone('Purse'),
    scarf = bone('Scarf'),
    sash = bone('Sash');
  const leg = (who.hip - who.boot) * 0.001;
  const restingX = head.position.x;
  const base = head.position.y;
  const skirt = ['raincoat', 'meadow', 'petal'].includes(dress);
  const folds = [bone('Fold -1'), bone('Fold 1')];
  // Uniforms share the rest pose. Only these joints move off their marks.
  if (who.role) for (const b of [hips, head, ...folds]) b.position = b.position.clone();
  // Each actor sets its own marks before drawing the shared material.
  let glanceX = 0,
    glanceY = 0,
    closure = 0,
    lift = 0;
  mesh.onBeforeRender = (renderer, _scene, camera, geometry, pass) => {
    actorDetail(renderer, _scene, camera, geometry, pass);
    const expression = pass.uniforms?.expression;
    if (!expression) return;
    expression.value.set(glanceX, glanceY, closure, lift);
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
      seated = 0,
    } = {},
  ) => {
    const breath = Math.sin(t * 2.79 + 0.414);
    const beat = Math.sin(t * tempo), flick = Math.cos(t * tempo);
    const dip = attention && attention * (0.49 + 0.49 * Math.sin(4.21 * t));
    if (june) bow += (curtsy ? 0.39 : 0.206) * dip;
    if (kit) bow += 0.094 * attention * (1 - beat * 0.634);
    if (cap) cap.rotation.x = -0.125 * wave * dip;
    const pendulum = walk * Math.cos(stride - 0.087);
    const sway = Math.sin(stride) * walk;
    const weight = carry * settle;
    const free = 1 - walk;
    const idle = free * (1 - carry) * (1 - wave) * (1 - clap) * (1 - bow);
    const ease = 0.58 + 0.42 * Math.sin(t * 1.537 + phase);
    const perStride = stepLength / who.scale;
    const high = Math.sqrt(Math.max(0.016, leg * leg - (0.234 * perStride) ** 2));
    const support = who.boot * 0.001 + high;
    const rise = Math.min(style.bob, leg - high - 0.005);
    const y =
      mix(who.hip * 0.001 - 0.013, support - 0.008, walk) +
      rise * sway * sway -
      0.006 * walk * Math.sin(stride * 2) -
      0.008 * weight +
      (kit ? 0.019 * walk * Math.max(0, sway) ** 3 : 0) +
      0.0035 * breath * free -
      bow * 0.089;
    hips.position.set(-style.sway * sway + 0.022 * idle * phaseX, y, 0.013 * bow);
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
      -style.twist * pendulum * (1 - 0.77 * carry) + (0.05 + 0.111 * ease) * idle * phaseY,
      -0.047 * sway - 0.056 * idle * phaseY + heave - 0.077 * wave,
      'YXZ',
    );
    head.rotation.set(
      -who.pitch -
        (style.lean - 0.047) * walk -
        0.287 * bow +
        0.018 * breath -
        (miller ? 0.054 : -0.021) * weight -
        0.85 * tilt * free -
        laugh -
        (keeper || captain ? -0.057 : spectacles ? 0.153 : 0.263) * attention,
      look + 0.64 * style.twist * pendulum - 0.155 * idle * phaseY - 0.107 * weight + 0.124 * wave,
      0.048 * sway - 0.096 * idle * phaseX - 1.41 * heave - (keeper ? 0.279 : 0.112) * wave,
      'YXZ',
    );
    head.position.x = restingX + heave * 0.4;
    head.position.y = base - (miller ? 0.023 : keeper ? 0.009 : 0.017);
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
    // The load lags the turn of the shoulders.
    const trail = (pack || scarf) && walk * Math.sin(2 * stride - 0.92);
    if (pack) pack.rotation.set(0.037 + 0.043 * trail + 0.044 * walk, 0.047 * pendulum, 0.064 * sway);
    if (purse) purse.rotation.set(0.137 * pendulum - 0.089, 0.064 * pendulum, 0.105 * sway);
    if (scarf)
      scarf.rotation.set(0.093 * breath + 0.372 * walk + 0.154 * trail, 0.14 * pendulum, 0.052 + 0.16 * sway);
    if (sash) sash.rotation.set(0.249 * pendulum - 0.084, 0.164 * sway, 0.133 * sway - 0.134);
    if (ribbon && !hair)
      ribbon.rotation.set(0.15 * breath + sway * 0.17, 0.079 * pendulum, 0.19 * walk * Math.cos(2 * stride));
    const transfer = Math.min(1, bow + carry * (1 - settle));
    const sideLook =
      0.446 * look +
      0.079 * Math.sin(2.09 * t + phase) +
      0.174 * transfer * (runner ? -1 : picker ? 1 : 0);
    const toward = Math.PI / 4 - mesh.parent.rotation.y - head.rotation.y - torso.rotation.y;
    glanceX = 23 * clamp(mix(sideLook, 0.468 * Math.sin(toward), attention), -0.269, 0.269);
    glanceY = mix(-5.5 * transfer - walk + breath, 3.1 + 0.47 * breath, attention);
    const reset = (t + 0.183 * Math.sin(t * 1.573) + phase) % 3.586;
    const blink = pulse(reset, 3.291, 3.37, 3.386, 3.478);
    closure = Math.max(cheer, blink * (1 - smooth(0.45, 0.89, attention)));
    lift = cheer;
    const waveSide = style.left || (carry > 0.5 && (miller || picker)) ? -1 : 1;
    const running = walk * (1 - carry) * (runner ? 1 : kit ? 0.513 : 0);
    const curl = runner ? mix(-0.46, style.elbow, running) : style.elbow;
    const roll = walk * (0.241 - 0.083 * running);
    for (const part of limbs) {
      const { s, arm, elbow, wrist, fingers, tips, thumb } = part;
      step(part, y, walk, stride, perStride, who, hips.position.x, style.lift, seated);
      // Drive the cloth from the leading knee, before it meets the panel.
      const fold = folds[s < 0 ? 0 : 1];
      const advance = smooth(0.388, 1.119, -part.thigh.rotation.x);
      fold.position.z = (skirt ? 0.106 : 0.063) * advance;
      fold.position.y = 0.011 * advance;
      fold.rotation.x = -0.066 * advance;
      const hello = s === waveSide || bothHands || curtsy ? wave : 0;
      const swing = -s * pendulum;
      arm.rotation.set(
        (style.swing + 0.041 * weight) * swing + 0.055 + 0.369 * running + 0.071 * bow,
        0.055 * s,
        s * (0.172 + 0.016 * breath + 0.027 * walk + 0.066 * running),
        'ZXY',
      );
      elbow.rotation.set(mix(-0.207, curl, walk) + roll * swing, 0.024 * s, s * 0.038);
      const support = runner && s < 0 ? carry : 0;
      const open = hello * (keeper || spectacles ? 0.33 : 1) + 0.819 * support;
      const relax = Math.min(1, open + clap + 0.49 * seated + 0.148 * idle + 0.085 * walk * (1 - carry));
      fingers.rotation.z = s * mix(-1.064, -0.037, relax);
      tips.rotation.z = s * mix(-1.367, -0.052, relax);
      thumb.rotation.x = -0.617 * open - 0.292 * clap;
      tips.scale.z = 1 + 0.141 * open;
      wrist.rotation.set(0.117 * swing, 0.126 * s, 0.141 * hello * flick);

      // Moss steadies the left shoulder strap while he tips his cap.
      if (keeper && s === -1) grip(part, -0.103, 0.137 + 0.006 * breath, 0.143, 0.986 * (1 - clap));
      const rest = s < 0 ? leftRest : (style.rest ?? rightRest);
      const relaxed = idle + (style.rest ? wave : 0);
      if (rest && relaxed) {
        const waist = (who.spread + 26) * 0.001;
        grip(part, s * waist, 0.037 + 0.012 * ease, 0.079, rest * relaxed);
      }

      // Seated passengers rest their hands on their knees, clear of the cushion.
      if (seated) grip(part, s * 0.09, 0.067, 0.153, seated);

      if (hello && (keeper || captain || spectacles)) {
        // Follow the brim or temple in chest space through the nod.
        if (captain) brim.set(0.144, 0.169, 0.184);
        else if (spectacles) brim.set(0.145, 0.116 + 0.019 * dip, 0.175);
        else brim.set(0.167, 0.156, 0.136);
        brim.applyQuaternion(head.quaternion).add(head.position);
        grip(part, brim.x, brim.y, brim.z, hello);
      } else if (hello && curtsy) {
        grip(part, s * 0.029, 0.14, 0.163, hello);
      } else if (hello) {
        const flutter = bothHands && s < 0 ? Math.sin(t * tempo + 1.84) : beat;
        const hand = wrist.rotation;
        hand.set(hand.x + 0.254 * hello, hand.y + s * hello * 1.478, hand.z);
        arm.rotation.set(
          mix(arm.rotation.x, -0.232, hello),
          s * 0.083,
          mix(
            arm.rotation.z,
            s * ((kit ? 2.068 : june ? 1.318 : 1.741) + 0.074 * flutter),
            hello,
          ),
          'ZXY',
        );
        elbow.rotation.set(
          mix(elbow.rotation.x, -0.337, hello),
          s * 0.111,
          mix(
            elbow.rotation.z,
            s * ((bothHands ? 0.88 : kit ? 1.111 : june ? 1.791 : 1.301) + 0.313 * flutter),
            hello,
          ),
        );
      }
      if (clap) {
        const gap = 0.5 + 0.5 * Math.cos(14 * t);
        grip(part, s * (0.024 + 0.125 * gap), 0.189 + 0.023 * Math.sin(7 * t), 0.228, clap);
        wrist.rotation.x -= 0.198 * clap;
      }
    }
  };
}
