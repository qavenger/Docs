// mods/war-titan-legion/vfx/cryo-vfx.js
// 100% Mod-owned 3D VFX algorithms (update + wind emitter + WebGPU render) — ZERO templates in core engine!
(function () {
  const ModNS = (window.__WF_MOD_WAR_TITAN__ = window.__WF_MOD_WAR_TITAN__ || {});

  ModNS.registerVfx = function registerVfx(ctx) {
    const WF = ctx.WF;

    // 1. Mod's OWN Ground-Erupting 5.4m Frost Crystal Spire VFX
    ctx.registerVfx('mod:wtl:frost_spire', {
      update(ds, dt, vctx) {
        if (!ds._erupted) {
          ds._erupted = true;
          const rad = ds.radius || 7.2;
          const force = ds.impactForce || 28000;
          WF.DataChannel.pushAttack(ds.x, ds.z, rad, 0, 1, -1.1, ds.dmgScale || 2.6, 2);
          vctx.hitBiomePropsWithSlash(ds.x, ds.z, rad, 0, 1, -1.1, ds.dmgScale || 2.6, 1.9);
          WF.Services.physics.applyImpulse(ds.x, ds.z, rad, force, 0.72, 'radial');
          WF.Services.combat.onPlayerAttack({
            x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: rad, cosHalf: -1.1,
            dmg: ds.dmgScale || 2.6, attackType: 'ice', enchantId: 2, isCharged: true, impactForce: force, liftRatio: 0.72,
          });
          vctx.hostAPI.emitBurst(ds.x, WF.terrainHeight(ds.x, ds.z) + 1.6, ds.z, 0.56, 0.96, 1.0, 24, 5.0);
          vctx.addCamShake(0.20);
        }
        return ds.age < ds.maxAge;
      },
      emitWind(ds, fade, y, ck, sn, vctx) {
        vctx.pushEmitter(ds.x, y, ds.z, 8.5, 0, 0, 28 * fade, 2.0, 0, 9.5 * fade, 0, 0.74, 2, 3.5 * fade);
      },
      render(ds, y, fade, vctx) {
        const { addPropDraw, makeModelMatrix, simTime, meshes } = vctx;
        const spireMesh = WF.Services.assets.get('mod:wtl:vfx_frost_spire');
        if (!spireMesh) return;
        const t = Math.min(1.0, ds.age / Math.max(0.1, ds.maxAge));
        const rise = Math.min(1.0, t / 0.16);
        const sink = t > 0.76 ? (1.0 - (t - 0.76) / 0.24) : 1.0;
        const sc = (ds.scale || 1.15) * sink;
        const hSc = sc * Math.pow(rise, 0.55);
        addPropDraw(spireMesh, makeModelMatrix(ds.x, y - (1 - rise) * 2.4, ds.z, (ds.yaw || 0) + ds.age * 0.4, sc, hSc, sc), [0.68, 0.96, 1.0, 0.96], [0.52, 0.96, 1.0, 1.0], [0, 0, simTime, 0], true, false);
        addPropDraw(meshes.shockRing, makeModelMatrix(ds.x, y + 0.22, ds.z, simTime * 4.5, (ds.radius || 7.2) * Math.min(1.0, rise * 1.15), 1.5, (ds.radius || 7.2) * Math.min(1.0, rise * 1.15)), [0.48, 0.94, 1.0, 0.65 * fade], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      },
    });

    // 2. Mod's OWN Spinning 3D Ice Crystal Spear Projectile -> Erupts Frost Spire on Impact!
    ctx.registerVfx('mod:wtl:cryo_spear', {
      update(ds, dt, vctx) {
        const prevX = ds.x, prevZ = ds.z;
        ds.x += ds.vx * dt;
        ds.y += (ds.vy || 0) * dt;
        ds.z += ds.vz * dt;
        const gndNow = WF.terrainHeight(ds.x, ds.z);
        const hSpd = Math.hypot(ds.vx, ds.vz) || 0.001;
        ds.yaw = Math.atan2(ds.vx, ds.vz);
        ds.pitch = -Math.atan2(ds.vy || 0, hSpd);
        if (Math.random() < 0.82) {
          vctx.hostAPI.emitBurst(ds.x, ds.y, ds.z, 0.68, 0.96, 1.0, 2, 4.0);
        }
        const segHit = WF.Services.combat.checkProjectileSegment({
          x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
          hitRadius: 1.5, dirX: ds.vx / hSpd, dirZ: ds.vz / hSpd,
          dmg: ds.dmgScale || 2.4, attackType: 'ice', enchantId: 2, isCharged: true, piercing: false, hitIds: ds.hitIds || (ds.hitIds = new Set()),
        });
        const dTgt = Math.hypot((ds.targetX ?? ds.x) - ds.x, (ds.targetZ ?? ds.z) - ds.z);
        if ((segHit && segHit.hit) || ds.y <= gndNow + 0.55 || dTgt < 1.6 || ds.age >= ds.maxAge) {
          const ix = segHit?.hit ? segHit.hitX : ds.x;
          const iz = segHit?.hit ? segHit.hitZ : ds.z;
          // Spawn Mod's OWN Frost Spire right at impact!
          WF.VfxEffects.spawn({
            kind: 'mod:wtl:frost_spire', elemId: 'ice', x: ix, y: WF.terrainHeight(ix, iz), z: iz,
            radius: ds.radius || 7.0, impactForce: ds.impactForce || 26000, dmgScale: (ds.dmgScale || 2.4) * 0.95,
            scale: ds.visualScale || 1.15, age: 0, maxAge: 1.45, yaw: ds.yaw,
          });
          return false;
        }
        return true;
      },
      emitWind(ds, fade, y, ck, sn, vctx) {
        vctx.pushEmitter(ds.x, y, ds.z, 5.2, ds.vx, ds.vz, 22 * fade, 3.0, 0, 6.0 * fade, 0, 0.85, 2, 2.0 * fade);
      },
      render(ds, y, fade, vctx) {
        const { addPropDraw, makeModelMatrix, simTime, meshes } = vctx;
        const spearMesh = WF.Services.assets.get('mod:wtl:vfx_ice_spear');
        if (!spearMesh) return;
        const sc = 1.45 * (ds.visualScale || 1.0);
        addPropDraw(spearMesh, makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw || 0, sc, sc, sc, ds.pitch || 0, ds.age * 14.0), [0.58, 0.96, 1.0, 1.0], [1, 1, 1, 1], [0, 0, simTime, 0], true, false);
        for (let k = 0; k < 2; k++) {
          const a = ds.age * 16.0 + k * Math.PI;
          addPropDraw(meshes.shockRing, makeModelMatrix(ds.x + Math.cos(a) * 0.72 * sc, ds.y + Math.sin(a) * 0.52 * sc, ds.z + Math.sin(a) * 0.72 * sc, a, 0.52 * sc, 0.7, 0.52 * sc, Math.PI * 0.5, a), [0.52, 0.96, 1.0, 0.75], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
        }
      },
    });
  };
})();
