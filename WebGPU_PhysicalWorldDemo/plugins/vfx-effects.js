// ============================================================================
// plugins/vfx-effects.js — Hot-Pluggable Combat VFX & Reusable Effect Archetype Registry
// Decouples all dynamic combat projectiles, beams, fluid plumes, VLS missiles,
// orbital beacons, meteors, tornadoes, gravity wells, lightning & wind emitters
// out of app.js into a modular archetype registry (WF.VfxEffects).
//
// Any plugin or Mod can register new 3D effect templates at runtime:
//   WF.VfxEffects.register('myCustomEffect', {
//     update(ds, dt, ctx, idx) { ... return false to remove ... },
//     emitWind(ds, fade, y, ck, sn, ctx) { ... },
//     render(ds, y, fade, ctx) { ... },
//   });
// ============================================================================
(function () {
  const WF = (window.WF = window.WF || {});

  const list = [];
  const archetypes = new Map();
  let _vfxAssetsRegistered = false;

  function ensureVfxMeshes() {
    if (_vfxAssetsRegistered) return;
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    _vfxAssetsRegistered = true;

    // 🚀 Sculpted 3D Guided Missile Mesh (oriented along +Z nose, -Z thruster nozzle!)
    A.registerFactory('vfx:missile', () => {
      const b = new MB();
      const body = [0.84, 0.87, 0.92];
      const dark = [0.22, 0.25, 0.30];
      const red  = [0.92, 0.20, 0.16];
      const flame = [1.0, 0.72, 0.18];
      // Sleek cylindrical fuselage along Z (-0.75 -> +0.48)
      b.addLimb([0, 0, -0.72], [0, 0, 0.48], 0.15, 0.15, 8, 0, 0, dark, body);
      // Pointed Crimson Warhead Cone (+0.48 -> +1.05)
      b.addLimb([0, 0, 0.48], [0, 0, 1.06], 0.15, 0.015, 8, 0, 0, red, [1.0, 0.35, 0.18]);
      // 4 Swept Tail Stabilizer Fins
      b.addBox(0,  0.22, -0.58, 0.04, 0.28, 0.34, red);
      b.addBox(0, -0.22, -0.58, 0.04, 0.28, 0.34, red);
      b.addBox( 0.22, 0, -0.58, 0.28, 0.04, 0.34, red);
      b.addBox(-0.22, 0, -0.58, 0.28, 0.04, 0.34, red);
      // Glowing Rocket Motor Exhaust Plume Cone (-0.72 -> -1.35, pm=2 emissive!)
      b.addLimb([0, 0, -0.72], [0, 0, -1.38], 0.14, 0.02, 6, 0, 0, [1.0, 0.96, 0.72], flame, 2.0);
      return b.build();
    });

    // 🔫 Razor-Sharp Elongated Gatling Tracer Streak (oriented along +Z)
    A.registerFactory('vfx:tracer', () => {
      const b = new MB();
      b.addLimb([0, 0, -1.35], [0, 0, 0.55], 0.055, 0.085, 5, 0, 0, [1.0, 0.62, 0.14], [1.0, 0.98, 0.72], 2.0);
      b.addLimb([0, 0, 0.55], [0, 0, 0.95], 0.085, 0.01, 5, 0, 0, [1.0, 0.98, 0.85], [1.0, 1.0, 1.0], 2.0);
      return b.build();
    });

    // 🔦 Precision Cylinder Beam Core along +Z (0 -> +1.0) for Distinct Lasers & Pulse Beams!
    A.registerFactory('vfx:beam_rod', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, 0, 1.0], 0.5, 0.5, 8, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
      return b.build();
    });
  }

  function register(kind, def) {
    if (!kind || !def) return;
    archetypes.set(kind, def);
  }

  function unregister(kind) {
    if (!kind) return false;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].kind === kind) list.splice(i, 1);
    }
    return archetypes.delete(kind);
  }

  function spawn(ev) {
    if (ev) list.push(ev);
    return ev;
  }

  function clear() {
    list.length = 0;
  }

  // ===================== ⚡ Reusable Lightning Helpers =====================
  function triggerChainLightning(originX, originZ, jumpRange = 11.5, dmg = 1.1, maxJumps = 4, isCharged = false, ctx = null) {
    const state = ctx?.state;
    const isWet = state ? (state.weatherMode === 1 || state.weatherMode === 5 || state.weatherWeights[0] > 0.35) : false;
    const effRange = jumpRange * (isWet ? 1.38 : 1.0);
    const effDmg = dmg * (isWet ? 1.32 : 1.0) * (isCharged ? 52 : 36);
    const targets = WF.Monsters?.findChainTargets?.(originX, originZ, effRange, maxJumps) || [];
    let ax = originX, ay = WF.terrainHeight(originX, originZ) + 1.3, az = originZ;
    for (let ti = 0; ti < targets.length; ti++) {
      const m = targets[ti];
      const bx = m.x, by = m.y + m.scale * 1.05, bz = m.z;
      list.push({
        kind: 'lightningArc',
        ax, ay, az, bx, by, bz,
        x: (ax + bx) * 0.5, z: (az + bz) * 0.5,
        age: 0, maxAge: 0.24, rgb: [0.82, 0.62, 1.0],
      });
      WF.Monsters?.shockMonsterDirect?.(m, effDmg * Math.pow(0.86, ti), ax, az, isWet ? 3.2 : 2.2, isCharged ? 2200 : 950);
      ax = bx; ay = by; az = bz;
    }
    const objs = ctx?.interactiveObjects || [];
    for (const obj of objs) {
      if (obj.material !== 'metal') continue;
      const dm = Math.hypot(obj.x - originX, obj.z - originZ);
      if (dm > 0.4 && dm < effRange * 0.85) {
        const oy = (Number.isFinite(obj.y) ? obj.y : WF.terrainHeight(obj.x, obj.z)) + 0.9;
        list.push({
          kind: 'lightningArc',
          ax: originX, ay: WF.terrainHeight(originX, originZ) + 1.2, az: originZ,
          bx: obj.x, by: oy, bz: obj.z,
          x: obj.x, z: obj.z, age: 0, maxAge: 0.22, rgb: [0.68, 0.88, 1.0],
        });
        ctx?.emitPropBurstParticles?.({ kind: 'boulder', x: obj.x, y: oy, z: obj.z, radius: 0.5, vx: 0, vz: 0 }, 8);
        break;
      }
    }
  }

  function spawnLightningBolt(tx, tz, opts = {}, ctx = null) {
    let sx = tx, sz = tz;
    const objs = ctx?.interactiveObjects || [];
    if (opts.preferMetal) {
      let bestM = null, bestD = 8.5;
      for (const obj of objs) {
        if (obj.material !== 'metal') continue;
        const d = Math.hypot(obj.x - tx, obj.z - tz);
        if (d < bestD) { bestD = d; bestM = obj; }
      }
      if (bestM) { sx = bestM.x; sz = bestM.z; }
    }

    const state = ctx?.state;
    const gnd = WF.terrainHeight(sx, sz);
    const boltRadius = opts.radius || 5.2;
    const boltForce = opts.impactForce || 14500;
    const boltDmg = opts.dmg || 2.8;
    const isWet = state ? (state.weatherMode === 1 || state.weatherMode === 5 || state.weatherWeights[0] > 0.35) : false;

    list.push({
      kind: 'lightningBolt',
      x: sx, y: gnd, z: sz,
      height: opts.height || 30.0,
      thickness: opts.thickness || 1.15,
      yaw: Math.random() * Math.PI * 2,
      age: 0, maxAge: 0.30,
      rgb: [0.84, 0.66, 1.0],
    });
    list.push({
      kind: 'shockwave', elemId: 'lightning',
      x: sx, z: sz, vx: 0, vz: 0,
      radius: 0.8, maxRadius: boltRadius,
      strength: opts.noWind ? 0 : 24,
      heat: isWet ? 1.8 : 4.2, frost: 0, snow: 0,
      falloff: 0.8, cKind: 10,
      age: 0, maxAge: 0.34, rgb: [0.80, 0.58, 1.0],
    });
    if (state) state.lightningFlash = Math.max(state.lightningFlash, opts.flash !== undefined ? opts.flash : 0.85);
    ctx?.addCamShake?.(opts.shake !== undefined ? opts.shake : 0.24);

    ctx?.applyWorldImpactImpulse?.(sx, sz, boltRadius * 1.15, boltForce, 0.52, 'radial');
    ctx?.hitBiomePropsWithSlash?.(sx, sz, boltRadius * 0.75, 0, 1, -1.1, 2.2, 1.3);
    WF.Monsters?.onPlayerAttack?.({
      x: sx, z: sz, dirX: 0, dirZ: 1, radius: boltRadius * 0.95, cosHalf: -1.1,
      dmg: boltDmg * (isWet ? 1.35 : 1.0), attackType: 'lightning', enchantId: 5,
      isCharged: true, impactForce: boltForce, liftRatio: 0.50,
    });
    triggerChainLightning(sx, sz, opts.chainRange || 11.0, boltDmg * 0.55, opts.chainJumps || 4, true, ctx);

    if (opts.canZapHero && ctx?.hero && Math.hypot(ctx.hero.x - sx, ctx.hero.z - sz) < 2.6) {
      ctx?.triggerHeroHit?.(0.55);
    }
  }

  // ===================== 1. Weapon Projectiles (Bolts, Waves, Grenades, Boomerangs, Rockets) =====================
  register('wpnProj', {
    update(ds, dt, ctx) {
      const prevX = ds.x, prevZ = ds.z;
      if (ds.boomerang && ds.age > ds.maxAge * 0.45) {
        if (!ds.boomerangReturned) {
          ds.boomerangReturned = true;
          if (ds.hitIds) ds.hitIds.clear();
        }
        const tx = ctx.hero.x - ds.x, tz = ctx.hero.z - ds.z;
        const dl = Math.hypot(tx, tz) || 1;
        ds.vx += (tx / dl * 28 - ds.vx) * Math.min(1, dt * 6.5);
        ds.vz += (tz / dl * 28 - ds.vz) * Math.min(1, dt * 6.5);
        if (dl < 1.8 && ds.age > ds.maxAge * 0.65) return false;
      }
      ds.x += ds.vx * dt;
      ds.z += ds.vz * dt;
      if (ds.grenade) {
        ds.vy -= 22.0 * dt;
        ds.y += ds.vy * dt;
        const gnd = WF.terrainHeight(ds.x, ds.z) + 0.45;
        if (ds.y < gnd) { ds.y = gnd; ds.vy = Math.abs(ds.vy) * 0.48; ds.vx *= 0.82; ds.vz *= 0.82; }
      } else if (ds.freeY) {
        // True 3D ballistic ray from elevated Mecha muzzle socket down toward target!
        ds.y += (ds.vy || 0) * dt;
        const gndMin = WF.terrainHeight(ds.x, ds.z) + 0.40;
        if (ds.y < gndMin) { ds.y = gndMin; ds.vy = 0; }
      } else {
        ds.y = WF.terrainHeight(ds.x, ds.z) + (ds.yOffset || 1.35);
      }
      ds.spin += dt * 16.0;
      const hSpdW = Math.hypot(ds.vx, ds.vz) || 0.001;
      ds.yaw = Math.atan2(ds.vx, ds.vz);
      ds.pitch = ds.freeY ? -Math.atan2(ds.vy || 0, hSpdW) : 0;

      const pStyle = ds.enchantId === 1 ? 'fire' : ds.enchantId === 2 ? 'ice' : ds.enchantId === 3 ? 'vortex' : (ds.grenade ? 'blast' : 'slash');
      let hitObstacle = false;
      let directMonsterHit = false;

      const obsHit = ctx.raycastObstacleSegment(prevX, prevZ, ds.x, ds.z, ds.grenade ? 0.45 : 0.25);
      if (obsHit) {
        if (ds.grenade || ds.boomerang) {
          const res = ctx.resolveObstacleCircle(ds.x, ds.z, 0.55, ds.vx, ds.vz, 0.65);
          ds.x = res.x; ds.z = res.z; ds.vx = res.vx; ds.vz = res.vz;
          ctx.emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.1, z: obsHit.z, radius: 0.35, vx: obsHit.nx * 3, vz: obsHit.nz * 3 }, 6);
        } else if (!ds.waveArc) {
          ds.x = obsHit.x; ds.z = obsHit.z;
          hitObstacle = true;
          ctx.emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.2, z: obsHit.z, radius: 0.35, vx: obsHit.nx * 4, vz: obsHit.nz * 4 }, 10);
        }
      }

      const segHit = WF.Services.combat.checkProjectileSegment({
        x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
        hitRadius: ds.hitRadius || 0.85,
        dirX: ds.dirX, dirZ: ds.dirZ,
        dmg: ds.dmgScale * (ds.grenade ? 1.8 : 1.0),
        attackType: pStyle,
        enchantId: ds.enchantId || 0,
        isCharged: !!ds.isCharged || !!ds.grenade,
        piercing: !!ds.piercing,
        hitIds: ds.hitIds,
      });
      if (segHit && segHit.hit && !ds.piercing) {
        ds.x = segHit.hitX;
        ds.z = segHit.hitZ;
        directMonsterHit = true;
      }

      if (ds.piercing && !hitObstacle) {
        ds.hitStepTimer -= dt;
        if (ds.hitStepTimer <= 0) {
          ds.hitStepTimer = 0.055;
          WF.DataChannel.pushAttack(ds.x, ds.z, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale * 0.7, ds.enchantId || 0);
          ctx.hitBiomePropsWithSlash(ds.x, ds.z, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale * 0.7, 1.3);
        }
      }

      const distRem = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
      const expired = hitObstacle || directMonsterHit || ds.age >= ds.maxAge || (!ds.piercing && !ds.grenade && distRem < 1.2);
      if (expired) {
        if (!ds.boomerang) {
          const ix = ds.x, iz = ds.z;
          WF.DataChannel.pushAttack(ix, iz, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale, ds.enchantId || 0);
          ctx.hitBiomePropsWithSlash(ix, iz, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale, ds.grenade ? 2.2 : 1.2);
          const wpnImpactForce = Math.round((ds.grenade ? 11500 : ds.isCharged ? 4800 : 1200) * Math.max(0.6, ds.dmgScale || 1.0));
          const wpnLift = ds.grenade ? 0.68 : 0.35;
          ctx.applyWorldImpactImpulse(ix, iz, ds.grenade ? ds.radius * 1.2 : ds.radius, wpnImpactForce, wpnLift, 'radial');
          WF.Services.combat.onPlayerAttack({
            x: ix, z: iz, dirX: ds.dirX, dirZ: ds.dirZ, radius: ds.radius, cosHalf: -1.1,
            dmg: ds.dmgScale * (ds.grenade ? 1.8 : 1.0), attackType: pStyle, enchantId: ds.enchantId || 0,
            isCharged: !!ds.isCharged || !!ds.grenade, excludeIds: ds.hitIds,
            impactForce: wpnImpactForce, liftRatio: wpnLift,
          });
          list.push({
            kind: 'shockwave', elemId: ds.elemId,
            x: ix, z: iz, vx: 0, vz: 0,
            radius: 1.2, maxRadius: ds.grenade ? ds.radius * 1.4 : ds.radius,
            strength: ds.strength * (ds.grenade ? 1.6 : 1.0), heat: ds.heat, frost: ds.frost,
            falloff: 0.72, cKind: ds.cKind, age: 0, maxAge: ds.grenade ? 0.65 : 0.35, rgb: ds.rgb,
          });
          if (ds.enchantId === 3 || ds.enchantId === 4 || ds.enchantId === 5) {
            ctx.spawnEnchantBonusAt(ix, iz, ds.radius, ctx.ENCHANTS[ds.enchantId], ds.grenade ? 1.4 : (ds.isCharged ? 1.25 : 0.85));
          }
        }
        return false;
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      const wRad = ds.waveArc ? Math.max(5.5, ds.radius) : 4.5;
      ctx.pushEmitter(ds.x, y, ds.z, wRad, ds.vx, ds.vz, ds.waveArc ? 36.0 : 24.0, 3.0, ds.heat * 0.55, ds.frost * 0.55, 0, 0.9, ck, sn * 0.6);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      if (ds.projMesh === 'wave') {
        addPropDraw(meshes.slashArc, makeModelMatrix(ds.x, ds.y - 0.65, ds.z, ds.yaw, ds.radius * 0.95, 1.35, ds.radius * 0.75), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.85 * fade], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      } else if (ds.projMesh === 'spear') {
        addPropDraw(meshes.weaponMeshes.spear, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw, 1.25, 1.25, 1.25, 1.57, ds.spin), [1, 1, 1, 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false);
      } else if (ds.projMesh === 'dagger') {
        addPropDraw(meshes.weaponMeshes.dualblades, makeModelMatrix(ds.x, ds.y, ds.z, ds.spin * 1.4, 1.4, 1.4, 1.4, 1.57, 0), [1, 1, 1, 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false);
      } else if (ds.projMesh === 'orb') {
        const sc = ds.grenade ? 0.68 : 0.62;
        addPropDraw(meshes.meteor, makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, sc, sc, sc, ds.spin * 0.7, 0), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [0, 0, simTime, 0], true, false);
      } else if (ds.projMesh === 'tracer') {
        const tMesh = WF.Services?.assets?.get('vfx:tracer') || meshes.bolt;
        addPropDraw(tMesh, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw, 1.05, 1.05, 1.65, ds.pitch || 0, 0), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [1.0, 0.96, 0.72, 1.0], [0, 0, simTime, 0], false, true);
      } else {
        const lenS = ds.piercing ? 2.4 : 1.15;
        addPropDraw(meshes.bolt, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw, 1.0, 1.0, lenS, ds.pitch || 0, 0), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [0, 0, simTime, 0], false, false);
      }
    },
  });

  // ===================== 2. VLS Vertical Launch System Lofted Missile =====================
  register('vlsMissile', {
    update(ds, dt, ctx) {
      if (ds.lockMob && ds.lockMob.state !== 'ragdoll' && ds.lockMob.hp > 0) {
        ds.targetX = ds.lockMob.x;
        ds.targetZ = ds.lockMob.z;
      }
      const tGnd = WF.terrainHeight(ds.targetX, ds.targetZ);
      if (ds.age < (ds.boostDur || 0.38)) {
        ds.vy = Math.min(30.0, (ds.vy || 22.0) + 14.0 * dt);
        ds.vx *= Math.exp(-dt * 1.4);
        ds.vz *= Math.exp(-dt * 1.4);
      } else {
        const dx = ds.targetX - ds.x;
        const dy = (tGnd + 0.45) - ds.y;
        const dz = ds.targetZ - ds.z;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        const diveSpd = ds.diveSpeed || 38.0;
        const steer = Math.min(1.0, dt * (ds.steerRate || 8.5));
        ds.vx += ((dx / d3) * diveSpd - ds.vx) * steer;
        ds.vy += ((dy / d3) * diveSpd - ds.vy) * steer;
        ds.vz += ((dz / d3) * diveSpd - ds.vz) * steer;
      }
      ds.x += ds.vx * dt;
      ds.y += ds.vy * dt;
      ds.z += ds.vz * dt;
      const hSpd = Math.hypot(ds.vx, ds.vz) || 0.001;
      ds.yaw = Math.atan2(ds.vx, ds.vz);
      ds.pitch = -Math.atan2(ds.vy, hSpd);
      if (Math.random() < 0.72) {
        ctx.hostAPI.emitBurst(ds.x, ds.y, ds.z, 1.0, 0.64, 0.20, 2, 5.0);
      }
      const gndNow = WF.terrainHeight(ds.x, ds.z);
      const d2Tgt = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
      const impacted = (ds.age >= (ds.boostDur || 0.38) && (ds.y <= gndNow + 0.75 || (d2Tgt < 1.6 && ds.y < gndNow + 2.4))) || ds.age >= ds.maxAge;
      if (impacted) {
        const ix = ds.x, iz = ds.z;
        const rad = ds.radius || 5.8;
        const force = ds.impactForce || 18000;
        WF.DataChannel.pushAttack(ix, iz, rad, ds.vx / hSpd, ds.vz / hSpd, -1.1, ds.dmgScale || 2.0, 1);
        ctx.hitBiomePropsWithSlash(ix, iz, rad, 0, 1, -1.1, ds.dmgScale || 2.0, 1.8);
        WF.Services.physics.applyImpulse(ix, iz, rad * 1.15, force, 0.65, 'radial');
        WF.Services.combat.onPlayerAttack({
          x: ix, z: iz, dirX: 0, dirZ: 1, radius: rad, cosHalf: -1.1,
          dmg: ds.dmgScale || 2.0, attackType: 'fire', enchantId: 1, isCharged: true, impactForce: force, liftRatio: 0.65,
        });
        list.push({
          kind: 'shockwave', elemId: 'fire', x: ix, z: iz, vx: 0, vz: 0,
          radius: 1.0, maxRadius: rad, strength: 38, heat: 5.5, frost: 0, snow: 0,
          falloff: 0.72, cKind: 1, age: 0, maxAge: 0.50, rgb: ds.rgb || [1.0, 0.42, 0.10],
        });
        ctx.hostAPI.emitBurst(ix, gndNow + 0.9, iz, 1.0, 0.48, 0.12, 18, 5.0);
        ctx.addCamShake(0.14);
        return false;
      }
      return true;
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const mMesh = WF.Services?.assets?.get('vfx:missile') || meshes.bolt;
      addPropDraw(mMesh, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw || 0, 1.38, 1.38, 1.55, ds.pitch || 0, ds.age * 8), [1.0, 0.94, 0.88, 1.0], [1.0, 0.56, 0.16, 1.0], [0, 0, simTime, 0], true, false);
      const ty = WF.terrainHeight(ds.targetX, ds.targetZ) + 0.16;
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.targetX, ty, ds.targetZ, simTime * 5.0, (ds.radius || 5.0) * 0.55, 1.0, (ds.radius || 5.0) * 0.55), [1.0, 0.36, 0.14, 0.52], [1.0, 0.52, 0.16, 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 2B. Guided Pod Homing Missile (Authentic Rocket Arc + Smoke Trail, NOT Fireballs!) =====================
  register('homingMissile', {
    update(ds, dt, ctx) {
      const prevX = ds.x, prevZ = ds.z;
      if (ds.lockMob && ds.lockMob.state !== 'ragdoll' && ds.lockMob.hp > 0) {
        ds.targetX = ds.lockMob.x;
        ds.targetZ = ds.lockMob.z;
      }
      const tGnd = WF.terrainHeight(ds.targetX, ds.targetZ) + 0.95;
      const gndCur = WF.terrainHeight(ds.x, ds.z);
      const dTgtPre = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
      const ejectDur = ds.ejectDur || 0.11;
      if (ds.age < ejectDur) {
        // Phase 1: Crisp lateral pod-eject kick + brief ignition pause before motor roar!
        ds.vy = (ds.vy || 3.5) - 4.0 * dt;
      } else {
        // Phase 2: Terrain-hugging cruise clearance (clears hills & ridges!) -> terminal dive into target!
        const cruiseY = dTgtPre > 4.5 ? Math.max(tGnd, gndCur + 2.2) : tGnd;
        const dx = ds.targetX - ds.x;
        const dy = cruiseY - ds.y;
        const dz = ds.targetZ - ds.z;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        const spd = Math.min(ds.maxSpeed || 44.0, (ds.curSpeed || 18.0) + 52.0 * dt);
        ds.curSpeed = spd;
        const weave = Math.sin(ds.age * 16.0 + (ds.weavePhase || 0)) * Math.min(1.0, d3 / 10.0) * 0.16;
        const rx = -dz / d3, rz = dx / d3;
        const desVx = (dx / d3 + rx * weave) * spd;
        const desVy = (dy / d3) * spd + Math.cos(ds.age * 14.0 + (ds.weavePhase || 0)) * Math.min(1.0, d3 / 12.0) * 1.8;
        const desVz = (dz / d3 + rz * weave) * spd;
        const steer = Math.min(1.0, dt * (ds.steerRate || 9.0));
        ds.vx += (desVx - ds.vx) * steer;
        ds.vy += (desVy - ds.vy) * steer;
        ds.vz += (desVz - ds.vz) * steer;
      }
      ds.x += ds.vx * dt;
      ds.y += ds.vy * dt;
      ds.z += ds.vz * dt;
      const gndNow = WF.terrainHeight(ds.x, ds.z);
      const dTgt = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
      if (dTgt > 3.5 && ds.y < gndNow + 1.1) ds.y = gndNow + 1.1;
      else if (ds.y < gndNow + 0.35 && ds.age < ejectDur + 0.08) ds.y = gndNow + 0.35;

      const hSpd = Math.hypot(ds.vx, ds.vz) || 0.001;
      ds.yaw = Math.atan2(ds.vx, ds.vz);
      ds.pitch = -Math.atan2(ds.vy, hSpd);

      // Authentic white-grey rocket smoke puffs + bright thruster sparks!
      if (Math.random() < 0.85) {
        const bx = ds.x - (ds.vx / hSpd) * 0.85;
        const bz = ds.z - (ds.vz / hSpd) * 0.85;
        ctx.hostAPI.emitBurst(bx, ds.y, bz, 0.86, 0.84, 0.80, 2, 3.0);
        if (Math.random() < 0.45) ctx.hostAPI.emitBurst(bx, ds.y, bz, 1.0, 0.65, 0.22, 1, 5.0);
      }

      // Continuous 2D XZ swept collision against Monsters & Destructible Landmarks!
      const segHit = WF.Services.combat.checkProjectileSegment({
        x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
        hitRadius: ds.hitRadius || 1.25,
        dirX: ds.vx / hSpd, dirZ: ds.vz / hSpd,
        dmg: ds.dmgScale || 1.4, attackType: 'fire', enchantId: 1,
        isCharged: true, piercing: false, hitIds: ds.hitIds || (ds.hitIds = new Set()),
      });
      const impacted = (segHit && segHit.hit) || (dTgt <= 3.5 && ds.y <= gndNow + 0.45) || (ds.age > 0.25 && dTgt < 1.35) || ds.age >= ds.maxAge;
      if (impacted) {
        const ix = segHit?.hit ? segHit.hitX : ds.x;
        const iz = segHit?.hit ? segHit.hitZ : ds.z;
        const rad = ds.radius || 5.4;
        const force = ds.impactForce || 16500;
        WF.DataChannel.pushAttack(ix, iz, rad, ds.vx / hSpd, ds.vz / hSpd, -1.1, ds.dmgScale || 1.5, 1);
        ctx.hitBiomePropsWithSlash(ix, iz, rad, 0, 1, -1.1, ds.dmgScale || 1.5, 1.7);
        WF.Services.physics.applyImpulse(ix, iz, rad * 1.1, force, 0.62, 'radial');
        WF.Services.combat.onPlayerAttack({
          x: ix, z: iz, dirX: 0, dirZ: 1, radius: rad, cosHalf: -1.1,
          dmg: ds.dmgScale || 1.5, attackType: 'fire', enchantId: 1, isCharged: true,
          excludeIds: ds.hitIds, impactForce: force, liftRatio: 0.62,
        });
        list.push({
          kind: 'shockwave', elemId: 'fire', x: ix, z: iz, vx: 0, vz: 0,
          radius: 1.0, maxRadius: rad, strength: 36, heat: 5.2, frost: 0, snow: 0,
          falloff: 0.72, cKind: 1, age: 0, maxAge: 0.44, rgb: [1.0, 0.46, 0.12],
        });
        ctx.hostAPI.emitBurst(ix, gndNow + 0.8, iz, 1.0, 0.56, 0.14, 14, 5.0);
        ctx.addCamShake(0.11);
        return false;
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, 3.6, ds.vx, ds.vz, 22.0, 3.0, 2.2, 0, 0, 0.9, 1, 0);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const mMesh = WF.Services?.assets?.get('vfx:missile') || meshes.bolt;
      addPropDraw(mMesh, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw || 0, 1.18, 1.18, 1.32, ds.pitch || 0, ds.age * 12), [1.0, 0.96, 0.92, 1.0], [1.0, 0.62, 0.18, 1.0], [0, 0, simTime, 0], true, false);
    },
  });

  // ===================== 3. Propagating Fluid Flamethrower Plume =====================
  register('flameJet', {
    update(ds, dt, ctx) {
      const t = Math.min(1.0, ds.age / Math.max(0.1, ds.maxAge));
      const drag = Math.exp(-dt * (ds.drag || 2.35));
      ds.vx *= drag;
      ds.vz *= drag;
      if (ds.vy !== undefined) ds.vy = ds.vy * drag + (1.2 - t * 0.4) * dt;
      ds.x += ds.vx * dt;
      ds.z += ds.vz * dt;
      const gndF = WF.terrainHeight(ds.x, ds.z);
      ds.y = Math.max(gndF + 0.55, (ds.y || gndF + 1.8) + (ds.vy !== undefined ? ds.vy : (0.85 - t * 0.4)) * dt);
      ds.radius = (ds.startRad || 0.72) + ((ds.maxRadius || 3.4) - (ds.startRad || 0.72)) * Math.pow(t, 0.65);
      ds.spin = (ds.spin || 0) + dt * 5.2;
      ds.hitTimer = (ds.hitTimer || 0) - dt;
      if (ds.hitTimer <= 0) {
        ds.hitTimer = 0.11;
        WF.DataChannel.pushAttack(ds.x, ds.z, ds.radius * 1.1, ds.dirX || 0, ds.dirZ || 1, -1.1, (ds.dmgScale || 0.75) * 0.8, 1);
        WF.Services.combat.onPlayerAttack({
          x: ds.x, z: ds.z, dirX: ds.dirX || 0, dirZ: ds.dirZ || 1,
          radius: ds.radius * 1.05, cosHalf: -1.1, dmg: ds.dmgScale || 0.75,
          attackType: 'fire', enchantId: 1, isCharged: false, impactForce: ds.impactForce || 4800,
        });
        if (Math.random() < 0.55) {
          ctx.hostAPI.emitBurst(ds.x, ds.y, ds.z, 1.0, 0.45 + (1 - t) * 0.4, 0.08, 3, 5.0);
        }
      }
      return ds.age < ds.maxAge;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius * 1.35, ds.vx, ds.vz, 16.0 * fade, 3.0, (ds.heat || 8.0) * fade, 0.0, 0, 0.85, 1, 0);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const t = Math.min(1.0, ds.age / Math.max(0.1, ds.maxAge));
      const rC = 1.0;
      const gC = Math.max(0.16, 0.92 - t * 0.78);
      const bC = Math.max(0.03, 0.52 - t * 0.50);
      const aC = Math.sin(Math.min(1, t * 3.5) * Math.PI * 0.5) * Math.pow(1.0 - t, 0.65) * 0.82;
      const sc = ds.radius * 0.58;
      addPropDraw(meshes.meteor, makeModelMatrix(ds.x, ds.y, ds.z, ds.spin || 0, sc, sc * 0.88, sc * 1.15, (ds.spin || 0) * 0.5, 0), [rC, gC, bC, aC], [1.0, Math.min(1.0, gC + 0.25), bC + 0.1, 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 4. Orbital Strike Designator Beacon =====================
  register('orbitalBeacon', {
    update(ds, dt, ctx) {
      if (ds.age >= ds.maxAge) {
        const ix = ds.x, iz = ds.z, rad = ds.radius || 9.5, force = ds.impactForce || 48000;
        spawnLightningBolt(ix, iz, { radius: rad, impactForce: force, dmg: ds.dmgScale || 4.8, chainRange: 13.5, chainJumps: 4, flash: 0.75, shake: 0.34, noWind: false }, ctx);
        list.push({
          kind: 'shockwave', elemId: 'fire', x: ix, z: iz, vx: 0, vz: 0,
          radius: 1.5, maxRadius: rad * 1.2, strength: 64, heat: 7.0, frost: 0, snow: 0,
          falloff: 0.68, cKind: 1, age: 0, maxAge: 0.65, rgb: ds.rgb || [1.0, 0.68, 0.22],
        });
        ctx.hostAPI.smashEnvironment(ix, iz, rad * 0.85, 0, 1, 5.0, 1);
        return false;
      }
      return true;
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const t = Math.min(1.0, ds.age / Math.max(0.1, ds.maxAge));
      const ty = WF.terrainHeight(ds.x, ds.z) + 0.18;
      const radOuter = ds.radius || 9.5;
      const radShrink = Math.max(0.8, radOuter * (1.0 - t));
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, ty, ds.z, simTime * 4.5, radOuter, 1.3, radOuter), [1.0, 0.32, 0.16, 0.55], [1, 0.5, 0.2, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, ty + 0.08, ds.z, -simTime * 8.0, radShrink, 1.5, radShrink), [1.0, 0.88, 0.36, 0.88], [1, 0.95, 0.6, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(meshes.lightningBolt, makeModelMatrix(ds.x, ty, ds.z, simTime * 6, 0.45 * (1 + t), 34.0, 0.45 * (1 + t)), [1.0, 0.72, 0.26, 0.65], [1, 0.9, 0.5, 1], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 5. Spell & Staff Energy Projectiles =====================
  register('projectile', {
    update(ds, dt, ctx) {
      const prevX = ds.x, prevZ = ds.z;
      ds.x += ds.vx * dt;
      ds.z += ds.vz * dt;
      ds.y = WF.terrainHeight(ds.x, ds.z) + 1.5;
      ds.spin += dt * 11.0;

      let hitEarly = false;
      const obsHit = ctx.raycastObstacleSegment(prevX, prevZ, ds.x, ds.z, 0.45);
      if (obsHit) {
        ds.x = obsHit.x; ds.z = obsHit.z; hitEarly = true;
        ctx.emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.2, z: obsHit.z, radius: 0.4, vx: obsHit.nx * 4, vz: obsHit.nz * 4 }, 10);
      } else {
        if (!ds.hitIds) ds.hitIds = new Set();
        const pStyle = ds.elemId === 'fire' || ds.enchantId === 1 ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow' || ds.enchantId === 2) ? 'ice' : 'blast';
        const segHit = WF.Services.combat.checkProjectileSegment({
          x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
          hitRadius: 1.05, dirX: ds.vx, dirZ: ds.vz,
          dmg: ds.fromStaff ? (ds.dmgScale || 1.2) : 2.8,
          attackType: pStyle,
          enchantId: ds.enchantId || (ds.elemId === 'fire' ? 1 : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 2 : 0),
          isCharged: !ds.fromStaff, piercing: false, hitIds: ds.hitIds,
        });
        if (segHit && segHit.hit) {
          ds.x = segHit.hitX; ds.z = segHit.hitZ; hitEarly = true;
        }
      }

      const distRem = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
      if (hitEarly || distRem < 1.3 || ds.age >= ds.maxAge) {
        const ix = ds.x, iz = ds.z;
        if (ds.fromStaff) {
          WF.DataChannel.pushAttack(ix, iz, ds.radius, 0, 1, -1.1, ds.dmgScale || 1.2, ds.enchantId || 0);
          ctx.hitBiomePropsWithSlash(ix, iz, ds.radius, 0, 1, -1.1, ds.dmgScale || 1.2, 1.3);
        }
        const projForce = ds.impactForce || 4800;
        ctx.applyWorldImpactImpulse(ix, iz, ds.radius, projForce, 0.45, 'radial');
        list.push({
          kind: 'shockwave', elemId: ds.elemId,
          x: ix, z: iz, vx: 0, vz: 0,
          radius: 2.0, maxRadius: ds.radius,
          strength: ds.strength * 1.15, heat: ds.heat, frost: ds.frost, snow: ds.snow || 0,
          falloff: ds.falloff || 0.72, cKind: ds.cKind,
          age: 0, maxAge: 0.75, rgb: ds.rgb,
        });
        const pStyle = ds.elemId === 'lightning' || ds.enchantId === 5 ? 'lightning' : ds.elemId === 'fire' || ds.enchantId === 1 ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow' || ds.enchantId === 2) ? 'ice' : 'blast';
        WF.Services.combat.onPlayerAttack({
          x: ix, z: iz, dirX: 0, dirZ: 1, radius: ds.radius * 0.90, cosHalf: -1.1,
          dmg: ds.fromStaff ? (ds.dmgScale || 1.2) : (ds.dmgScale || 2.8), attackType: pStyle,
          enchantId: ds.enchantId || (ds.elemId === 'lightning' ? 5 : ds.elemId === 'fire' ? 1 : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 2 : 0),
          isCharged: !ds.fromStaff, excludeIds: ds.hitIds, impactForce: projForce, liftRatio: 0.45,
        });
        if (ds.elemId === 'lightning' || ds.enchantId === 5) {
          spawnLightningBolt(ix, iz, { radius: Math.max(5.0, ds.radius * 0.65), impactForce: projForce * 0.65, dmg: 1.6, chainRange: 12.0, chainJumps: 4, flash: 0.55, shake: 0.16, noWind: true }, ctx);
        }
        return false;
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, 4.5, ds.vx, ds.vz, 24.0, 3.0, ds.heat * 0.55, ds.frost * 0.55, 0, 0.9, ck, sn * 0.6);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const sc = ds.fromStaff ? 0.62 : 0.95;
      addPropDraw(meshes.meteor, makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, sc, sc, sc, ds.spin * 0.8, 0), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false);
    },
  });

  // ===================== 6. Sky Meteor / Siege Volcano Shell =====================
  register('meteor', {
    update(ds, dt, ctx) {
      ds.x += ds.vx * dt;
      ds.y += ds.vy * dt;
      ds.z += ds.vz * dt;
      ds.vy -= 26.0 * dt;
      ds.spin += dt * 7.0;
      const gnd = WF.terrainHeight(ds.x, ds.z) + 1.1;
      if (ds.y <= gnd || ds.age >= ds.maxAge) {
        const ix = ds.x, iz = ds.z;
        const mForce = ds.impactForce || 38000;
        const mLift = ds.liftRatio || 0.85;
        ctx.addCamShake(Math.min(0.65, 0.24 + mForce / 140000));
        const mEnch = ds.elemId === 'lightning' ? 5 : ds.elemId === 'fire' ? 1 : ds.elemId === 'ice' ? 2 : 0;
        WF.DataChannel.pushAttack(ix, iz, ds.radius * 0.78, 0, 1, -1.1, ds.dmgScale || 4.5, mEnch, mForce);
        ctx.hitBiomePropsWithSlash(ix, iz, ds.radius * 0.85, 0, 1, -1.1, ds.dmgScale || 4.5, 2.2);
        ctx.applyWorldImpactImpulse(ix, iz, ds.radius * 1.10, mForce, mLift, 'radial');
        const mStyle = ds.elemId === 'lightning' ? 'lightning' : ds.elemId === 'fire' ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 'ice' : 'blast';
        WF.Monsters?.onPlayerAttack?.({
          x: ix, z: iz, dirX: 0, dirZ: 1, radius: ds.radius * 0.96, cosHalf: -1.1,
          dmg: ds.dmgScale || 4.2, attackType: mStyle, enchantId: mEnch,
          isCharged: true, impactForce: mForce, liftRatio: mLift,
        });
        if (ds.elemId === 'lightning') {
          spawnLightningBolt(ix, iz, { radius: ds.radius * 0.75, impactForce: 14000, dmg: 2.2, chainRange: 14.0, chainJumps: 5, flash: 0.95, shake: 0.30, height: 34.0, thickness: 1.45, noWind: true }, ctx);
        }
        list.push({
          kind: 'shockwave', elemId: ds.elemId,
          x: ix, z: iz, vx: 0, vz: 0,
          radius: 3.0, maxRadius: ds.radius,
          strength: ds.noWind ? 0 : ds.strength * 1.25, heat: ds.heat, frost: ds.frost, snow: ds.snow || 0,
          falloff: ds.falloff || 0.65, cKind: ds.cKind,
          age: 0, maxAge: 0.95, rgb: ds.rgb,
        });
        return false;
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, 7.0, 0, 0, ds.noWind ? 0.0 : 14.0, 2.0, ds.heat * 0.35, ds.frost * 0.35, 0, 1.0, ck, sn * 0.5);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const ms = ds.visualScale || 2.4;
      addPropDraw(meshes.meteor, makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, ms, ms, ms, ds.spin * 0.7, ds.spin * 0.4), [0.95, 0.92, 0.90, 1.0], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false);
      const ty = WF.terrainHeight(ds.targetX, ds.targetZ) + 0.18;
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.targetX, ty, ds.targetZ, simTime * 4.0, ds.radius * 0.75, 1.4, ds.radius * 0.75), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.75], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 7. Singularity Gravity Well =====================
  register('gravityWell', {
    update(ds, dt, ctx) {
      if (ds.age >= ds.maxAge) return false;
      if (ctx.frameCounter % 6 === 0) {
        const pullF = (ds.impactForce || 14000) * 0.14;
        ctx.applyWorldImpactImpulse(ds.x, ds.z, ds.radius, pullF, 0.12, 'pull');
        WF.Monsters?.onPlayerAttack?.({
          x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius, cosHalf: -1.1,
          dmg: 0, attackType: 'vortex', enchantId: 0, isCharged: false,
          impactForce: pullF * 1.4, liftRatio: 0.12, pullInward: true, corpseAndPullOnly: true,
        });
      }
      if (ds.elemId === 'lightning' && ctx.frameCounter % 24 === 0) {
        triggerChainLightning(ds.x, ds.z, ds.radius * 0.92, 1.1, 4, true, ctx);
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 2.0, ds.heat * fade, ds.frost * fade, 0, ds.falloff || 0.72, ck, sn);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.18, ds.z, -simTime * 2.4, ds.radius, 1.2, ds.radius), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.48 * fade], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
      for (let k = 0; k < 2; k++) {
        const shrink = 1.0 - (((simTime * 1.35 + k * 0.5) % 1.0));
        const rIn = Math.max(1.2, ds.radius * shrink);
        addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.28 + (1.0 - shrink) * 0.45, ds.z, -simTime * 4.5, rIn, 1.5, rIn), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.65 * fade * (1.0 - shrink * 0.4)], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
      }
    },
  });

  // ===================== 8. Downpour Weather Zones (Rain/Hail/Blizzard/Thunderstorm/Sandstorm) =====================
  register('downpourZone', {
    update(ds, dt, ctx) {
      if (ds.age >= ds.maxAge) return false;
      if (ds.subType === 'healingrain' && ctx.frameCounter % 18 === 0) {
        WF.DataChannel.pushNatureRegrow(ds.x, ds.z, ds.radius);
      } else if (ds.subType === 'hailstorm' && ctx.frameCounter % 16 === 0) {
        WF.Monsters?.onPlayerAttack?.({
          x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.9, cosHalf: -1.1,
          dmg: 1.1, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 650, liftRatio: 0.05,
        });
      } else if (ds.subType === 'blizzard' && ctx.frameCounter % 20 === 0) {
        WF.Monsters?.onPlayerAttack?.({
          x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.9, cosHalf: -1.1,
          dmg: 0.55, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 0, liftRatio: 0,
        });
      } else if (ds.subType === 'thunderstorm') {
        ds.boltCd = (ds.boltCd || 0) - dt;
        if (ds.boltCd <= 0) {
          ds.boltCd = 0.38 + Math.random() * 0.28;
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.sqrt(Math.random()) * ds.radius * 0.88;
          spawnLightningBolt(ds.x + Math.cos(ang) * rr, ds.z + Math.sin(ang) * rr, {
            preferMetal: true, noWind: true,
            radius: Math.max(4.8, ds.radius * 0.34),
            impactForce: ds.impactForce || 14500,
            dmg: 2.4, chainRange: 12.0, chainJumps: 4, flash: 0.72, shake: 0.20,
          }, ctx);
        }
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      const isSandstorm = ds.subType === 'sandstorm';
      const eType = isSandstorm ? 0.0 : 2.0;
      const emStr = isSandstorm ? ds.strength * fade : 0.0;
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius, ds.dirX || ctx.gwDirX, ds.dirZ || ctx.gwDirZ, emStr, eType, ds.heat * fade, ds.frost * fade, isSandstorm ? 0.85 : 1.0, ds.falloff || 0.72, ck, sn);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.16, ds.z, simTime * 1.4, ds.radius, 1.0, ds.radius), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.45 * fade], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 9. Wandering Elemental Tornado =====================
  register('tornado', {
    update(ds, dt, ctx, i) {
      if (ds.age >= ds.maxAge) return false;
      const wanderX = Math.cos(ctx.simTime * 2.1 + i * 3.0) * 3.2;
      const wanderZ = Math.sin(ctx.simTime * 1.8 + i * 2.1) * 3.2;
      ds.x += (ds.vx + wanderX) * dt;
      ds.z += (ds.vz + wanderZ) * dt;
      ds.spin += dt * 7.5;
      if (ctx.frameCounter % 6 === 0 && ds.impactForce) {
        const vF = ds.impactForce * 0.14;
        ctx.applyWorldImpactImpulse(ds.x, ds.z, ds.radius, vF, 0.42, 'vortex');
        WF.Monsters?.onPlayerAttack?.({
          x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.95, cosHalf: -1.1,
          dmg: 0, attackType: 'vortex', enchantId: 0, isCharged: false,
          impactForce: vF * 1.5, liftRatio: 0.45, vortexSwirl: true, corpseAndPullOnly: true,
        });
      }
      if (ds.elemId === 'lightning' && ctx.frameCounter % 26 === 0) {
        const ang = Math.random() * Math.PI * 2;
        const rr = Math.random() * ds.radius * 0.7;
        spawnLightningBolt(ds.x + Math.cos(ang) * rr, ds.z + Math.sin(ang) * rr, {
          preferMetal: true, noWind: true, radius: 5.0, impactForce: 11500, dmg: 1.9, chainRange: 11.5, chainJumps: 3, flash: 0.55, shake: 0.15,
        }, ctx);
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 1.0, ds.heat * fade, ds.frost * fade, ds.spread || 1.32, ds.falloff || 0.75, ck, sn);
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius * 0.75, ds.vx, ds.vz, 24.0 * fade, 3.0, 0, 0, 0, 1.0, -1.0, 0);
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const ts = ds.visualScale || 1.0;
      addPropDraw(meshes.tornado, makeModelMatrix(ds.x, y, ds.z, ds.spin, ts, ts, ts), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.42 * fade], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 10. Distinct Laser, Railgun & Pulse Beam VFX (Each Weapon Looks Unmistakably Unique!) =====================
  // 10A. Surgical Continuous Plasma Laser (Arm Laser): crisp thin cyan-white beam rod + traveling spiral ion rings + impact flare!
  register('laserBeam', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const rod = WF.Services?.assets?.get('vfx:beam_rod') || meshes.windCone;
      const t = Math.min(1.0, ds.age / Math.max(0.06, ds.maxAge));
      const life = Math.pow(1.0 - t, 0.55);
      const pulse = 0.88 + 0.12 * Math.sin(simTime * 58.0);
      const rgb = ds.rgb || [0.22, 0.96, 1.0];
      const by = ds.y !== undefined ? ds.y : y + 1.8;
      const radOut = (ds.width || 0.72) * 0.48 * pulse;
      const radCore = radOut * 0.42;
      // Outer cyan plasma sheath + blazing white surgical core
      addPropDraw(rod, makeModelMatrix(ds.x, by, ds.z, ds.yaw, radOut, radOut, ds.length, ds.pitch || 0, 0), [rgb[0], rgb[1], rgb[2], 0.62 * life], [rgb[0] * 1.4, rgb[1] * 1.4, rgb[2] * 1.4, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(rod, makeModelMatrix(ds.x, by, ds.z, ds.yaw, radCore, radCore, ds.length, ds.pitch || 0, 0), [1.0, 1.0, 1.0, 0.95 * life], [1.0, 1.0, 1.0, 1], [0, 0, simTime, 0], false, true);
      // 3 Traveling spiral ion rings zipping down the true 3D pitched laser beam!
      const pitchB = ds.pitch || 0;
      const cp = Math.cos(pitchB), sp = Math.sin(pitchB);
      const sx = Math.sin(ds.yaw) * cp, syDir = -sp, cz = Math.cos(ds.yaw) * cp;
      for (let k = 0; k < 3; k++) {
        const frac = ((simTime * 3.8 + k / 3) % 1.0);
        const rx = ds.x + sx * ds.length * frac;
        const ry = by + syDir * ds.length * frac;
        const rz = ds.z + cz * ds.length * frac;
        const rSz = 0.65 + Math.sin(frac * Math.PI) * 0.45;
        addPropDraw(meshes.shockRing, makeModelMatrix(rx, ry, rz, ds.yaw, rSz, 1.0, rSz, Math.PI * 0.5 + pitchB, simTime * 12), [rgb[0], rgb[1], rgb[2], 0.75 * life], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      }
      // Blazing endpoint scorch flare
      const ex = ds.x + sx * ds.length, ez = ds.z + cz * ds.length;
      const ey = Math.max(WF.terrainHeight(ex, ez) + 0.30, by + syDir * ds.length);
      addPropDraw(meshes.shockRing, makeModelMatrix(ex, ey, ez, simTime * 9.0, 1.65 * pulse, 1.4, 1.65 * pulse), [rgb[0], rgb[1], rgb[2], 0.85 * life], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
    },
  });

  // 10B. Hyper-Velocity Electromagnetic Railgun Shock-Lance (Shoulder Railcannon & 2H Super-Heavy Railgun):
  // Violet-cyan lightning lance + 7 sequential expanding Mach-cone shock rings along the entire 3D firing corridor!
  register('railBeam', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const rod = WF.Services?.assets?.get('vfx:beam_rod') || meshes.windCone;
      const t = Math.min(1.0, ds.age / Math.max(0.08, ds.maxAge));
      const life = Math.pow(1.0 - t, 0.65);
      const rgb = ds.rgb || [0.64, 0.44, 1.0];
      const by = ds.y !== undefined ? ds.y : y + 2.2;
      const pitchB = ds.pitch || 0;
      const cp = Math.cos(pitchB), sp = Math.sin(pitchB);
      const wOut = (ds.width || 2.2) * (0.42 + 0.30 * (1 - t));
      const wCore = wOut * 0.36;
      addPropDraw(rod, makeModelMatrix(ds.x, by, ds.z, ds.yaw, wOut, wOut, ds.length, pitchB, 0), [rgb[0], rgb[1], rgb[2], 0.68 * life], [rgb[0] * 1.3, rgb[1] * 1.3, 1.0, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(rod, makeModelMatrix(ds.x, by, ds.z, ds.yaw, wCore, wCore, ds.length, pitchB, 0), [0.95, 0.98, 1.0, 0.96 * life], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      // 7 Expanding Mach-Cone Sonic Shock Rings spaced along the true 3D pitched rail trajectory!
      const sx = Math.sin(ds.yaw) * cp, syDir = -sp, cz = Math.cos(ds.yaw) * cp;
      const rings = ds.ringCount || 7;
      for (let k = 1; k <= rings; k++) {
        const frac = k / (rings + 0.5);
        const rx = ds.x + sx * ds.length * frac;
        const ry = by + syDir * ds.length * frac;
        const rz = ds.z + cz * ds.length * frac;
        const expand = (0.75 + t * 2.6) * (0.75 + 0.35 * (1 - frac));
        addPropDraw(meshes.shockRing, makeModelMatrix(rx, ry, rz, ds.yaw, expand, 1.2, expand, Math.PI * 0.5 + pitchB, k * 0.6), [0.48, 0.92, 1.0, 0.72 * life], [0.85, 0.72, 1.0, 1], [0, 0, simTime, 0], false, true);
      }
    },
  });

  // 10C. Point-Defense / Drone Snappy Crimson Pulse Laser (3D point-to-point snap beam!)
  register('pulseBeam', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const rod = WF.Services?.assets?.get('vfx:beam_rod') || meshes.windCone;
      const dx = ds.bx - ds.ax, dy = ds.by - ds.ay, dz = ds.bz - ds.az;
      const dist3D = Math.hypot(dx, dy, dz) || 0.1;
      const yawA = Math.atan2(dx, dz);
      const pitchA = -Math.asin(Math.max(-1, Math.min(1, dy / dist3D)));
      const life = Math.pow(1.0 - ds.age / Math.max(0.05, ds.maxAge), 0.5);
      const rgb = ds.rgb || [1.0, 0.24, 0.44];
      const rad = (ds.thickness || 0.24) * (0.6 + 0.6 * life);
      addPropDraw(rod, makeModelMatrix(ds.ax, ds.ay, ds.az, yawA, rad, rad, dist3D, pitchA, 0), [rgb[0], rgb[1], rgb[2], 0.90 * life], [1.0, 0.65, 0.75, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.bx, ds.by, ds.bz, simTime * 10, 0.9 + (1 - life) * 1.4, 1.0, 0.9 + (1 - life) * 1.4), [rgb[0], rgb[1], rgb[2], 0.85 * life], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
    },
  });

  register('mechaBeam', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const t = Math.min(1.0, ds.age / Math.max(0.08, ds.maxAge));
      const aOut = Math.pow(1.0 - t, 0.65) * 0.72;
      const aIn  = Math.pow(1.0 - t, 0.45) * 0.92;
      const pulse = 0.92 + 0.08 * Math.sin(simTime * 42.0);
      const wOut = ds.width * pulse * (0.85 + 0.25 * t);
      const wIn  = ds.width * 0.45 * pulse;
      const cr = ds.coreRgb || [1, 1, 1];
      const by = (ds.y !== undefined ? ds.y : y + 1.8) - 0.65;
      addPropDraw(meshes.windCone, makeModelMatrix(ds.x, by, ds.z, ds.yaw, wOut, wOut * 0.55, ds.length), [ds.rgb[0], ds.rgb[1], ds.rgb[2], aOut], [ds.rgb[0] * 1.3, ds.rgb[1] * 1.3, ds.rgb[2] * 1.3, 1.0], [0, 0, simTime, 0], false, true);
      addPropDraw(meshes.windCone, makeModelMatrix(ds.x, by + 0.12, ds.z, ds.yaw, wIn, wIn * 0.48, ds.length * 0.96), [cr[0], cr[1], cr[2], aIn], [cr[0], cr[1], cr[2], 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  register('slash', {
    emitWind(ds, fade, y, ck, sn, ctx) {
      if (ds.strength > 0.1 || ds.heat > 0.1 || ds.frost > 0.1) {
        ctx.pushEmitter(ds.x, y, ds.z, ds.radius + 1.5, ds.dirX, ds.dirZ, ds.strength * fade, 0.0, ds.heat * fade, ds.frost * fade, ds.isThrust ? 0.22 : 0.75, 0.85, ck, 0);
      }
    },
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, hero, heroY, meshes } = ctx;
      const t = Math.min(1.0, ds.age / ds.maxAge);
      const alpha = Math.sin(t * Math.PI) * 0.92;
      if (ds.isThrust) {
        const r = ds.radius * (0.65 + 0.38 * t);
        addPropDraw(meshes.windCone, makeModelMatrix(hero.x, heroY + 0.45, hero.z, ds.baseYaw, 2.2, 1.1, r), [ds.rgb[0], ds.rgb[1], ds.rgb[2], alpha * 0.85], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      } else {
        const sweep = (t - 0.5) * ds.arcRad * 0.72 * ds.swingSign;
        const r = ds.radius * (0.78 + 0.25 * t);
        const rollV = ds.isVertical ? 1.18 : 0.0;
        addPropDraw(meshes.slashArc, makeModelMatrix(hero.x, heroY + (ds.isVertical ? 0.95 : 0.15), hero.z, ds.baseYaw + sweep, r, 1.0, r, 0, rollV), [ds.rgb[0], ds.rgb[1], ds.rgb[2], alpha], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
      }
    },
  });

  register('lightningBolt', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const flicker = Math.sin(simTime * 85 + ds.x) > -0.35 ? 1.0 : 0.45;
      const lifeT = 1.0 - ds.age / ds.maxAge;
      const thick = (ds.thickness || 1.15) * (0.65 + 0.55 * lifeT);
      addPropDraw(meshes.lightningBolt, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw || 0, thick * 1.4, ds.height || 30.0, thick * 1.4), [1.6, 1.45, 2.0, Math.min(1.0, lifeT * 1.4) * flicker], [0.95, 0.85, 1.0, 1.0], [0, 0, simTime, 0], false, true);
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, ds.y + 0.20, ds.z, simTime * 6.0, 1.2 + (1.0 - lifeT) * 5.2, 1.6, 1.2 + (1.0 - lifeT) * 5.2), [0.82, 0.62, 1.0, 0.85 * lifeT], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
    },
  });

  register('lightningArc', {
    render(ds, y, fade, ctx) {
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      const dx = ds.bx - ds.ax, dy = ds.by - ds.ay, dz = ds.bz - ds.az;
      const dist3D = Math.hypot(dx, dy, dz) || 0.1;
      const yawA = Math.atan2(dx, dz);
      const pitchA = -Math.asin(Math.max(-1, Math.min(1, dy / dist3D)));
      const lifeT = 1.0 - ds.age / ds.maxAge;
      addPropDraw(meshes.lightningArc, makeModelMatrix(ds.ax, ds.ay, ds.az, yawA, 1.0, 1.0, dist3D, pitchA, simTime * 18.0), [1.45, 1.25, 2.0, Math.min(1.0, lifeT * 1.5)], [0.92, 0.80, 1.0, 1.0], [0, 0, simTime, 0], false, true);
    },
  });

  // ===================== 11. Expanding Rings (shockwave / frostNova / natureBloom / dashRing) =====================
  const expandingRingDef = {
    update(ds) {
      if (ds.age >= ds.maxAge) return false;
      if (ds.maxRadius) {
        const t = ds.age / ds.maxAge;
        ds.radius = 2.0 + (ds.maxRadius - 2.0) * Math.pow(t, 0.55);
      }
      return true;
    },
    emitWind(ds, fade, y, ck, sn, ctx) {
      ctx.pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 2.0, ds.heat * fade, ds.frost * fade, 0, ds.falloff || 0.7, ds.kind === 'dashRing' ? -1.0 : ck, sn);
    },
    render(ds, y, fade, ctx) {
      if (!ds.maxRadius) return;
      const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
      addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.15, ds.z, simTime * 2.5, ds.radius, 1.5, ds.radius), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.65 * fade], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
    },
  };
  for (const k of ['shockwave', 'frostNova', 'natureBloom', 'dashRing']) {
    register(k, expandingRingDef);
  }

  // ===================== Unified Frame Pipeline =====================
  function update(dt, ctx) {
    for (let i = list.length - 1; i >= 0; i--) {
      const ds = list[i];
      ds.age += dt;
      const def = archetypes.get(ds.kind);
      if (def && def.update) {
        const alive = def.update(ds, dt, ctx, i);
        if (alive === false) {
          list.splice(i, 1);
        }
      } else if (ds.age >= ds.maxAge) {
        list.splice(i, 1);
      } else if (ds.maxRadius) {
        const t = ds.age / ds.maxAge;
        ds.radius = 2.0 + (ds.maxRadius - 2.0) * Math.pow(t, 0.55);
      }
    }
  }

  function emitWind(ctx) {
    for (const ds of list) {
      const def = archetypes.get(ds.kind);
      if (!def || !def.emitWind) continue;
      const y = Number.isFinite(ds.y) ? ds.y : WF.terrainHeight(ds.x, ds.z) + 1.0;
      const fade = Math.min(1.0, (ds.maxAge - ds.age) * 2.5);
      const ck = ds.cKind !== undefined ? ds.cKind : (ds.heat > 0.2 ? 1 : ds.frost > 0.2 ? 2 : 0);
      const sn = (ds.snow || 0) * fade;
      def.emitWind(ds, fade, y, ck, sn, ctx);
    }
  }

  function render(ctx) {
    ensureVfxMeshes();
    for (const ds of list) {
      const def = archetypes.get(ds.kind);
      const y = WF.terrainHeight(ds.x, ds.z);
      const fade = Math.min(1.0, (ds.maxAge - ds.age) * 2.2);
      if (def && def.render) {
        def.render(ds, y, fade, ctx);
      } else if (ds.maxRadius) {
        const { addPropDraw, makeModelMatrix, simTime, meshes } = ctx;
        addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.15, ds.z, simTime * 2.5, ds.radius, 1.5, ds.radius), [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.65 * fade], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
      }
    }
  }

  WF.VfxEffects = {
    list,
    archetypes,
    register,
    unregister,
    spawn,
    clear,
    triggerChainLightning,
    spawnLightningBolt,
    update,
    emitWind,
    render,
  };
})();
