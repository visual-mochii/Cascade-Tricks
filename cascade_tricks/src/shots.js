import * as THREE from 'three';
import { makeHuman } from './human.js';
import { glowSprite, sparks, rippleOverlay } from './props.js';
import { materials } from './materials.js';
import { lerp, smooth, easeOut, easeIn, easeInOut, range, V, cam, place, shake, ikArm } from './anim.js';

export const DURATION = 28.0;

export const CAPTIONS = [
  [0.0,  'If you tried'],
  [0.7,  'a perfect'],
  [1.3,  'trick combo'],
  [2.5,  'some people think'],
  [3.6,  'you just need'],
  [4.3,  'enough speed'],
  [5.6,  'But momentum'],
  [6.2,  'builds up'],
  [7.4,  'each trick'],
  [8.1,  'adds force'],
  [9.0,  'to the next'],
  [10.3, 'A kickflip'],
  [11.2, 'spins the board'],
  [12.1, 'at 300 RPM'],
  [13.4, 'then a grind'],
  [14.3, 'channels it'],
  [15.1, 'along the rail'],
  [16.5, 'The cascade'],
  [17.3, 'locks in'],
  [18.1, 'perfect timing'],
  [19.5, 'land wrong'],
  [20.3, 'and the force'],
  [21.1, 'spikes hard'],
  [22.4, 'land right'],
  [23.2, 'and energy'],
  [24.0, 'flows through'],
  [25.3, 'every joint'],
  [26.1, 'like water', 27.2],
];

export const FADES = [[5.42, 5.6, 5.7, 5.85]];

function idle(t, k = 1) { return Math.sin(t * 1.6) * 0.012 * k; }

const STAND = {
  lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0],
  lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07],
};
function standPose(h, t, extra = {}) {
  const p = { ...STAND, ...extra };
  p.chest = [idle(t) + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0];
  h.setPose(p);
}

// ---- prop builders ----
function board() {
  const M = materials();
  const g = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.195, 0.012, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xd44820, roughness: 0.6, metalness: 0.0 })
  );
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  for (const z of [-0.19, 0.19]) {
    const tr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.19, 10),
      new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 })
    );
    tr.rotation.z = Math.PI / 2; tr.position.set(0, -0.015, z);
    tr.castShadow = true; g.add(tr);
    for (const x of [-0.088, 0.088]) {
      const wh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.025, 20),
        new THREE.MeshStandardMaterial({ color: 0xeeeebb, roughness: 0.9 })
      );
      wh.rotation.z = Math.PI / 2; wh.position.set(x, -0.027, z);
      wh.castShadow = true; g.add(wh);
    }
  }
  return g;
}

function rail() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.9, roughness: 0.2 })
  );
  r.rotation.z = Math.PI / 2; r.castShadow = r.receiveShadow = true; g.add(r);
  for (const x of [-1.0, 0, 1.0]) {
    const sup = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.55, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.7, roughness: 0.3 })
    );
    sup.position.set(x, -0.3, 0); sup.castShadow = true; g.add(sup);
  }
  return g;
}

// ============ SHOT 1: skater approaches camera at speed ============
function shot1({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-2, 7, 3] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const c = cam(42);
  return {
    scene, camera: c,
    update(t) {
      const k = easeInOut(range(t, 0, 2.4));
      const z = lerp(3.2, 0.42, k);
      sk.root.position.set(0.04, 0, z);
      sk.root.rotation.y = Math.PI;
      bd.position.set(0.04, 0.03, z + 0.08);
      bd.rotation.y = Math.PI;
      const push = Math.sin(t * 2.8) * 0.025;
      sk.setPose({
        ...STAND,
        drop: -0.04 + push,
        pelvis: [0.08, 0, 0],
        spine: [-0.12, 0, 0],
        chest: [idle(t) - 0.08, 0, 0],
        neck: [0.08, 0, 0],
        lSh: [-0.1, 0, 0.55], lEl: [-0.3, 0, 0],
        rSh: [-0.1, 0, -0.55], rEl: [-0.3, 0, 0],
      });
      const s = shake(t, 0.7);
      place(c, [-0.08 + s[0], 1.52 + s[1], -0.5], [0.04, 1.3, z]);
      return { dof: { focus: z + 0.6, aperture: 0.003, maxblur: 0.009 }, bloom: 0.4 };
    },
  };
}

// ============ SHOT 2: kickflip — board spins under feet, slow-mo ============
function shot2({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-3, 6, 4] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const sp = sparks(60, { speed: 0.5, spread: 2.0, gravity: -3, life: 0.55, size: 0.009, seed: 7, color: [1, 0.8, 0.2] });
  scene.add(sp);
  const c = cam(36);
  return {
    scene, camera: c,
    update(t) {
      const airT = range(t, 0, 1.6);
      const arcY = airT < 0.5 ? easeOut(airT * 2) : 1 - easeIn((airT - 0.5) * 2);
      const bodyY = lerp(0.0, 0.42, arcY);
      sk.root.position.set(0, bodyY, 0);
      const spin = Math.min(1, range(t, 0.08, 0.95)) * Math.PI * 2;
      const boardY = bodyY - 0.08 - 0.12 * Math.sin(Math.PI * range(t, 0.08, 1.4));
      bd.position.set(0, Math.max(0.03, boardY), 0.04);
      bd.rotation.z = spin;
      sp.position.set(0, boardY + 0.01, 0.04);
      sp.update(t - 0.08);
      const inAir = smooth(range(t, 0.1, 0.5)) * (1 - smooth(range(t, 0.9, 1.5)));
      sk.setPose({
        ...STAND,
        drop: -0.06 * (1 - inAir),
        spine: [-0.05 + 0.1 * inAir, 0, 0],
        chest: [0.05 * inAir, 0, 0],
        lSh: [-0.3, 0, lerp(0.16, 0.9, inAir)], lEl: [-0.5, 0, 0],
        rSh: [-0.3, 0, lerp(-0.16, -0.9, inAir)], rEl: [-0.5, 0, 0],
        lHip: [lerp(0, -0.55, inAir), 0, 0.07], rHip: [lerp(0, -0.55, inAir), 0, -0.07],
        lKn: [lerp(0, 0.75, inAir), 0, 0], rKn: [lerp(0, 0.75, inAir), 0, 0],
      });
      const ang = lerp(-0.4, 0.3, easeInOut(range(t, 0, 1.6)));
      const dist = lerp(1.9, 1.7, easeInOut(range(t, 0, 1.6)));
      const s = shake(t, 0.4, 2);
      place(c, [Math.sin(ang) * dist + s[0], 1.3 + bodyY * 0.4 + s[1], Math.cos(ang) * dist], [0, 0.9 + bodyY * 0.5, 0]);
      return { dof: { focus: dist * 0.9, aperture: 0.006, maxblur: 0.014 }, bloom: 0.5 };
    },
  };
}

// ============ SHOT 3: board lands, grind approach toward rail ============
function shot3({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-2, 6, 5] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const rl = rail(); rl.position.set(0.9, 0.57, 0); rl.rotation.y = 0.08; scene.add(rl);
  const c = cam(44);
  return {
    scene, camera: c,
    update(t) {
      const rollK = easeInOut(range(t, 0.3, 2.3));
      const z = lerp(0, -1.1, rollK);
      const x = lerp(0, 0.72, rollK);
      sk.root.position.set(x, 0, z);
      sk.root.rotation.y = lerp(0, -0.55, rollK);
      bd.position.set(x, 0.03, z + 0.06);
      bd.rotation.y = sk.root.rotation.y;
      const crouch = smooth(range(t, 0, 0.35)) * 0.5;
      standPose(sk, t, {
        drop: -0.05 * crouch,
        spine: [-0.1 * crouch, 0.08 * rollK, 0],
        chest: [idle(t) - 0.05 * crouch, 0, 0],
        lSh: [-0.1, 0, lerp(0.16, 0.5, rollK)], lEl: [-0.3, 0, 0],
        rSh: [-0.1, 0, lerp(-0.16, -0.4, rollK)], rEl: [-0.25, 0, 0],
      });
      const s = shake(t, 0.5, 4);
      place(c, [-0.6 + s[0], 1.6 + s[1], 2.6], [x + 0.1, 1.1, z - 0.3]);
      return { dof: { focus: 2.6, aperture: 0.0022, maxblur: 0.008 }, bloom: 0.35 };
    },
  };
}

// ============ SHOT 4: 50-50 grind on the rail, sparks under trucks ============
function shot4({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-2, 5, 5] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const rl = rail(); rl.position.set(0, 0.57, 0); rl.rotation.y = 0.08; scene.add(rl);
  const spFront = sparks(50, { speed: 0.9, spread: 0.8, gravity: -4, life: 0.35, size: 0.011, seed: 15, color: [1, 0.7, 0.15] });
  const spBack  = sparks(50, { speed: 0.9, spread: 0.8, gravity: -4, life: 0.35, size: 0.011, seed: 23, color: [1, 0.65, 0.1] });
  scene.add(spFront, spBack);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const slide = easeInOut(range(t, 0, 2.3));
      const z = lerp(-1.0, 1.0, slide);
      const railH = 0.57;
      bd.position.set(-0.01, railH + 0.012, z);
      bd.rotation.y = 0.08;
      sk.root.position.set(-0.01, railH - 0.0, z);
      sk.root.rotation.y = 0.08;
      spFront.position.set(-0.01, railH - 0.015, z + 0.19);
      spBack.position.set(-0.01, railH - 0.015, z - 0.19);
      spFront.update(t % 0.35); spBack.update((t + 0.08) % 0.35);
      standPose(sk, t, {
        drop: -0.03,
        pelvis: [0.05, 0, 0],
        spine: [-0.08, 0, 0],
        chest: [idle(t), 0, 0],
        neck: [0.06, 0.1, 0],
        lSh: [-0.1, 0, 0.42], lEl: [-0.35, 0, 0],
        rSh: [-0.1, 0, -0.35], rEl: [-0.28, 0, 0],
      });
      const k = easeInOut(range(t, 0, 2.3));
      const s = shake(t, 0.6, 5);
      place(c, [-0.6 + s[0], 0.82 + s[1], lerp(-2.0, -1.0, k)], [-0.01, railH + 0.3, z + 0.5]);
      return { dof: { focus: 1.5, aperture: 0.008, maxblur: 0.014 }, bloom: 0.55 };
    },
  };
}

// ============ SHOT 5: bad landing — impact ripple up the leg ============
function shot5({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  // invisible disc for ripple
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 48),
    new THREE.MeshStandardMaterial({ visible: false, side: THREE.DoubleSide })
  );
  disc.rotation.x = -Math.PI / 2; disc.position.set(0.04, 0.001, 0.1);
  scene.add(disc);
  const rp = rippleOverlay(disc);
  const sp = sparks(80, { speed: 1.1, spread: 1.5, gravity: -5, life: 0.5, size: 0.013, seed: 31, color: [1, 0.3, 0.1] });
  sp.position.set(0.04, 0.02, 0.1); scene.add(sp);
  const c = cam(36);
  const TH = 0.55;
  return {
    scene, camera: c,
    update(t) {
      const it = t - TH;
      const pain = smooth(range(it, 0, 0.9));
      const sh = Math.sin(t * 20) * 0.018 * pain;
      const boardFlip = easeOut(range(t, TH - 0.05, TH + 0.3));
      bd.position.set(0.1 + boardFlip * 0.4, Math.max(0.02, 0.18 - boardFlip * 0.16), 0.1 + boardFlip * 0.2);
      bd.rotation.z = boardFlip * 0.9;
      sk.root.position.set(0.04, 0, 0.0);
      sk.setPose({
        ...STAND,
        drop: -0.02 * pain,
        pelvis: [-0.04 * pain, 0, 0],
        spine: [-0.08 * pain + sh * 0.3, 0, 0],
        chest: [-0.1 * pain, 0.08 * pain, 0],
        neck: [-0.18 * pain, 0.1 * pain + sh, 0],
        head: [-0.22 * pain, 0.08 * pain, sh * 0.4],
        lSh: [0.05 - 0.3 * pain, 0, 0.16 + 0.2 * pain],
        rSh: [0.05 - 0.5 * pain, 0, -0.2 - 0.3 * pain],
      });
      sk.setMouth(pain * (0.9 + 0.08 * Math.sin(t * 11)));
      sp.update(it);
      const u = rp.material.uniforms;
      u.uCenter.value.set(0, 0, 0);
      u.uAmp.value = it > 0 ? 0.6 + 0.3 * smooth(range(it, 0, 2.0)) : 0;
      u.uRadius.value = it > 0 ? 0.04 + easeOut(range(it, 0, 2.5)) * 0.14 : 0;
      u.uRings.value = 180; u.uSpot.value = 0.035; u.uSpotAmp.value = 1.1; u.uTime.value = t;
      const k = easeInOut(range(t, 0, 3.4));
      const ss = shake(t, 1.5 + 2.5 * pain, 8);
      place(c, [lerp(-0.3, -0.22, k) + ss[0], lerp(1.6, 1.55, k) + ss[1], lerp(1.4, 1.15, k)], [0.04, 1.3, 0]);
      return { dof: { focus: c.position.distanceTo(V(0, 1.3, 0.05)), aperture: 0.006, maxblur: 0.012 }, bloom: 0.5 };
    },
  };
}

// ============ SHOT 6: perfect landing — gold ripple spreads through legs ============
function shot6({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5, sunDir: [-3, 6, 3] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 48),
    new THREE.MeshStandardMaterial({ visible: false, side: THREE.DoubleSide })
  );
  disc.rotation.x = -Math.PI / 2; disc.position.set(0.04, 0.001, 0.08);
  scene.add(disc);
  const rp = rippleOverlay(disc);
  // patch frag shader for gold-green colour
  rp.material.fragmentShader = rp.material.fragmentShader.replace(
    'mix(vec3(0.9,0.05,0.06), vec3(1.0,0.45,0.42)',
    'mix(vec3(0.2,0.78,0.22), vec3(1.0,0.88,0.15)'
  );
  rp.material.needsUpdate = true;
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      bd.position.set(0.04, 0.03, 0.08); bd.rotation.set(0, 0, 0);
      sk.root.position.set(0.04, 0, 0.0);
      const absorb = easeOut(range(t, 0, 0.5)) * (1 - easeOut(range(t, 0.5, 2.0)));
      standPose(sk, t, {
        drop: -0.09 * absorb,
        pelvis: [-0.04 * absorb, 0, 0],
        spine: [-0.06 * absorb, 0, 0],
        chest: [idle(t) - 0.04 * absorb, 0, 0],
        lHip: [0.1 * absorb, 0, 0.07], rHip: [0.1 * absorb, 0, -0.07],
        lKn: [0.4 * absorb, 0, 0], rKn: [0.4 * absorb, 0, 0],
        lSh: [-0.1, 0, lerp(0.16, 0.5, absorb)],
        rSh: [-0.1, 0, lerp(-0.16, -0.5, absorb)],
      });
      const u = rp.material.uniforms;
      u.uCenter.value.set(0, 0, 0);
      u.uAmp.value = t < 0.1 ? 0 : Math.min(1, t * 4) * (1 - 0.5 * smooth(range(t, 4.5, 6.4)));
      u.uRadius.value = easeOut(range(t, 0.1, 5.5)) * 0.26;
      u.uRings.value = 320; u.uSpot.value = 0.055; u.uSpotAmp.value = 0.8; u.uTime.value = t * 0.8;
      const k = easeInOut(range(t, 0, 6.4));
      const ang = lerp(-0.5, -0.2, k);
      const R = lerp(1.1, 0.95, k);
      const s = shake(t, 0.4, 9);
      place(c, [Math.sin(ang) * R + s[0], lerp(1.5, 1.4, k) + s[1], Math.cos(ang) * R], [0.04, 1.2, 0.08]);
      return { dof: { focus: R * 0.85, aperture: 0.007, maxblur: 0.012 }, bloom: 0.52 };
    },
  };
}

// ============ SHOT 7: energy flows — slow orbit, cyan glow particles ============
function shot7({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const spFlow = sparks(90, { speed: 0.6, spread: 0.4, gravity: 2.0, life: 1.2, size: 0.007, seed: 44, color: [0.3, 0.9, 1.0] });
  spFlow.position.set(0.04, 0.0, 0.08); scene.add(spFlow);
  const glow = glowSprite(0x40d8ff, 0.18);
  glow.position.set(0.04, 1.1, 0.08); scene.add(glow);
  const c = cam(38);
  return {
    scene, camera: c,
    update(t) {
      bd.position.set(0.04, 0.03, 0.08);
      sk.root.position.set(0.04, 0, 0.0);
      standPose(sk, t, {
        spine: [0.04, 0.05 * Math.sin(t * 0.8), 0],
        chest: [idle(t), 0.04 * Math.sin(t * 0.9 + 0.5), 0],
        neck: [0.04, 0.03, 0],
        lSh: [0.0, 0, 0.22], rSh: [0.0, 0, -0.22],
        lEl: [-0.35, 0, 0], rEl: [-0.35, 0, 0],
      });
      spFlow.update(t % 1.2);
      const pulse = 0.06 + 0.04 * Math.sin(t * 3.1);
      glow.scale.setScalar(pulse);
      glow.material.opacity = 0.55 + 0.3 * Math.sin(t * 2.5);
      const ang = lerp(0.6, -0.6, easeInOut(range(t, 0, 2.2)));
      const R = 1.65;
      const s = shake(t, 0.3, 6);
      place(c, [Math.sin(ang) * R + s[0], 1.52 + s[1], Math.cos(ang) * R], [0.04, 1.2, 0.08]);
      return { dof: { focus: R * 0.92, aperture: 0.004, maxblur: 0.009 }, bloom: 0.75 };
    },
  };
}

// ============ SHOT 8: wide pull-back — skater rolls away, arms raised ============
function shot8({ makeStage }) {
  const scene = makeStage({ shadowSize: 5, sunDir: [-2, 8, 2] });
  const sk = makeHuman('archer'); scene.add(sk.root);
  const bd = board(); scene.add(bd);
  const c = cam(44);
  return {
    scene, camera: c,
    update(t) {
      const k = easeOut(range(t, 0, 2.6));
      const z = lerp(0, 2.8, k);
      sk.root.position.set(0.04, 0, z);
      sk.root.rotation.y = Math.PI;
      bd.position.set(0.04, 0.03, z + 0.06);
      bd.rotation.y = Math.PI;
      const hype = smooth(range(t, 0.3, 1.2));
      standPose(sk, t, {
        spine: [-0.1, 0, 0],
        chest: [idle(t) - 0.08, 0, 0],
        lSh: [lerp(0.05, -1.4, hype), 0, lerp(0.16, 0.0, hype)],
        lEl: [lerp(-0.25, 0.3, hype), 0, 0],
        rSh: [lerp(0.05, -1.4, hype), 0, lerp(-0.16, 0.0, hype)],
        rEl: [lerp(-0.25, 0.3, hype), 0, 0],
      });
      const pull = easeInOut(range(t, 0, 2.6));
      const s = shake(t, 0.35, 10);
      place(c,
        [lerp(-0.08, -0.3, pull) + s[0], lerp(1.5, 2.1, pull) + s[1], lerp(-0.6, -3.5, pull)],
        [0.04, 1.2, z]);
      return { dof: { focus: c.position.distanceTo(sk.root.position), aperture: 0.0015, maxblur: 0.006 }, bloom: 0.4 };
    },
  };
}

export const SHOTS = [
  { start:  0.0,  end:  2.42, build: shot1 },
  { start:  2.42, end:  5.6,  build: shot2 },
  { start:  5.6,  end:  8.75, build: shot3 },
  { start:  8.75, end: 11.5,  build: shot4 },
  { start: 11.5,  end: 16.5,  build: shot5 },
  { start: 16.5,  end: 22.4,  build: shot6 },
  { start: 22.4,  end: 24.65, build: shot7 },
  { start: 24.65, end: DURATION + 1, build: shot8 },
];
