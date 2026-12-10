// plugins/ragdoll.js — Independent Physics Ragdoll Service (5-Part 3D Articulated Corpses)
// Cleanly separated from the Hero Paper-Doll equipment system; handles monster corpses, Newtonian impulses & corpse explosions!
(function () {
  const WF = (window.WF = window.WF || {});

  function createParts(m, srcX, srcZ, dirX, dirZ, style, impactForce = 450, liftRatio = 0.35) {
    const s = m.scale;
    const dx = m.x - srcX, dz = m.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    const outX = dx / d, outZ = dz / d;
    const fDirX = dirX || outX, fDirZ = dirZ || outZ;

    const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);
    const offsets = [
      { key: 'torso', ox: 0,         oy: 1.05 * s, oz: 0, rad: 0.36 * s },
      { key: 'head',  ox: 0,         oy: 1.72 * s, oz: 0, rad: 0.28 * s },
      { key: 'arm',   ox: -0.54 * s, oy: 1.15 * s, oz: 0, rad: 0.22 * s },
      { key: 'arm',   ox:  0.54 * s, oy: 1.15 * s, oz: 0, rad: 0.22 * s },
      { key: 'legs',  ox: 0,         oy: 0.42 * s, oz: 0, rad: 0.28 * s },
    ];

    const isMinion = m.spec.tier === 'minion';
    const mKg = Math.max(40, m.mass || 80);
    const forceDvH = Math.min(20.0, impactForce / mKg);
    const forceDvV = Math.min(14.0, (impactForce * liftRatio) / mKg);

    return offsets.map((o, idx) => {
      const wx = m.x + o.ox * cy - o.oz * sy;
      const wy = m.y + o.oy;
      const wz = m.z + o.ox * sy + o.oz * cy;
      let vx = 0, vy = 1.0, vz = 0, spinV = 2.5;

      if (isMinion) {
        const baseH = Math.max(4.5, forceDvH);
        const baseV = Math.max(3.2, forceDvV);
        if (style === 'vortex') {
          const tangX = -outZ, tangZ = outX;
          vx = tangX * baseH + outX * 2.5 + (Math.random() - 0.5) * 3.0;
          vz = tangZ * baseH + outZ * 2.5 + (Math.random() - 0.5) * 3.0;
          vy = baseV + Math.random() * 2.5;
          spinV = 12;
        } else if (style === 'ice') {
          vx = outX * baseH; vz = outZ * baseH; vy = Math.min(4.0, baseV * 0.45); spinV = 2.0;
        } else {
          const perpX = -fDirZ, perpZ = fDirX;
          const side = (idx % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.0);
          vx = outX * baseH + perpX * side;
          vz = outZ * baseH + perpZ * side;
          vy = baseV + Math.random() * 2.2;
          spinV = Math.min(16, 4 + baseH * 0.7);
        }
      } else if (m.spec.tier === 'elite') {
        vx = outX * Math.max(1.8, forceDvH) + (Math.random() - 0.5) * Math.min(3.0, 1.2 + forceDvH * 0.2);
        vz = outZ * Math.max(1.8, forceDvH) + (Math.random() - 0.5) * Math.min(3.0, 1.2 + forceDvH * 0.2);
        vy = Math.max(1.5, forceDvV) + Math.random() * 1.0;
        spinV = Math.min(11, 2.0 + forceDvH * 0.45);
      } else {
        vx = outX * Math.max(0.9, forceDvH) + (Math.random() - 0.5) * Math.min(2.4, 0.8 + forceDvH * 0.2);
        vz = outZ * Math.max(0.9, forceDvH) + (Math.random() - 0.5) * Math.min(2.4, 0.8 + forceDvH * 0.2);
        vy = Math.max(0.6, forceDvV) + Math.random() * 0.6;
        spinV = Math.min(8.5, 1.0 + forceDvH * 0.45);
      }

      return {
        key: o.key, x: wx, y: wy, z: wz, vx, vy, vz, rad: o.rad,
        yaw: m.yaw, pitch: (Math.random() - 0.5) * 0.5, roll: (Math.random() - 0.5) * 0.5, spinV,
        restDist: Math.hypot(o.ox, o.oy - 1.05 * s, o.oz),
      };
    });
  }

  function stepMonsterRagdoll(m, dt, env, gwDirX, gwDirZ, windSpeed, weatherMode, resolveObstacle) {
    const parts = m.ragdollParts;
    if (!parts || parts.length === 0) return;
    const torso = parts[0];
    const s = m.scale;
    const localSpd = Math.hypot(env.wx, env.wz);
    const massKg = Math.max(40, m.mass || 80);
    const invMass = 1.0 / massKg;
    const liftThresh = 14.0 + Math.sqrt(massKg) * 1.45;
    const maxLiftVy = Math.max(0.0, 10.5 - Math.sqrt(massKg) * 0.62);
    const maxRagSpd = 24.0;

    if (env.heat > 0.35) m.charAmount = Math.min(1.0, m.charAmount + env.heat * dt * 0.4);
    if (env.frost > 0.35) m.frozenStatue = true;
    else if (weatherMode === 4) m.frozenStatue = false;

    for (let pi = 0; pi < parts.length; pi++) {
      const pt = parts[pi];
      const gnd = WF.terrainHeight(pt.x, pt.z) + pt.rad;
      const onGnd = pt.y <= gnd + 0.08;
      const agl = Math.max(0, pt.y - gnd);
      const maxAirH = Math.max(0.0, Math.min(3.5, 42.0 / Math.pow(massKg, 0.75) - 0.15));

      pt.vy -= 22.5 * dt;
      const gThresh = Math.min(28.0, 5.0 + Math.sqrt(massKg) * 1.25);
      const gForce = Math.max(0, windSpeed - gThresh) * 18.0;
      pt.vx += (gwDirX * gForce + env.wx * 38.0) * invMass * dt;
      pt.vz += (gwDirZ * gForce + env.wz * 38.0) * invMass * dt;
      if (localSpd > liftThresh && maxLiftVy > 0.25 && agl < maxAirH && pt.vy < maxLiftVy) {
        const hFade = Math.max(0, 1.0 - agl / Math.max(0.2, maxAirH));
        pt.vy = Math.min(maxLiftVy, pt.vy + Math.min(26.0, (localSpd - liftThresh) * 32.0 * invMass) * hFade * dt);
        pt.spinV += (localSpd - liftThresh) * 6.0 * invMass * dt;
      }
      if (env.heat > 0.35 && massKg < 110 && agl < maxAirH && pt.vy < 3.0) {
        pt.vy = Math.min(3.0, pt.vy + env.heat * 80.0 * invMass * dt);
      }

      const fric = (m.frozenStatue || weatherMode === 3) ? 0.45 : (onGnd ? (m.spec.tier === 'boss' ? 6.5 : m.spec.tier === 'elite' ? 4.8 : 3.4) : 0.48);
      const dmp = Math.exp(-dt * fric);
      pt.vx *= dmp; pt.vz *= dmp;
      const sp = Math.hypot(pt.vx, pt.vy, pt.vz);
      if (sp > maxRagSpd) { const k = maxRagSpd / sp; pt.vx *= k; pt.vy *= k; pt.vz *= k; }

      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      if (resolveObstacle) {
        const ro = resolveObstacle(pt.x, pt.z, pt.rad, pt.vx, pt.vz, 0.30);
        if (ro.hit) { pt.x = ro.x; pt.z = ro.z; pt.vx = ro.vx; pt.vz = ro.vz; }
      }
      const ng = WF.terrainHeight(pt.x, pt.z) + pt.rad;
      if (pt.y < ng) {
        pt.y = ng;
        const bnc = m.spec.tier === 'boss' ? 0.08 : m.spec.tier === 'elite' ? 0.16 : (m.frozenStatue ? 0.14 : 0.28);
        if (pt.vy < -1.6) pt.vy = -pt.vy * bnc;
        else pt.vy = 0;
        pt.spinV *= Math.exp(-dt * 5.5);
      }
      const hSpd = Math.hypot(pt.vx, pt.vz);
      pt.pitch += (pt.spinV * 0.55 + hSpd * 0.25) * dt;
      pt.roll  += (pt.spinV * 0.40) * dt;
      pt.yaw   += (pt.spinV * 0.30) * dt;
    }

    const maxStretch = m.deathStyle === 'slash' && m.spec.tier === 'minion' ? 2.2 : 1.15;
    for (let pi = 1; pi < parts.length; pi++) {
      const pt = parts[pi];
      const dx = pt.x - torso.x, dy = pt.y - torso.y, dz = pt.z - torso.z;
      const dist = Math.hypot(dx, dy, dz) || 0.01;
      const target = Math.max(0.35 * s, pt.restDist * maxStretch);
      if (dist > target) {
        const pull = (dist - target) * 0.45;
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        pt.x -= nx * pull; pt.y -= ny * pull; pt.z -= nz * pull;
        torso.x += nx * pull * 0.2; torso.y += ny * pull * 0.2; torso.z += nz * pull * 0.2;
      }
    }
    m.x = torso.x; m.y = torso.y; m.z = torso.z;
  }

  WF.Ragdoll = {
    createParts,
    stepMonsterRagdoll,
  };

  console.info('[HotPlug] plugins/ragdoll.js loaded — Independent 5-part Physics Ragdoll service active!');
})();
