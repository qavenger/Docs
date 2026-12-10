// plugins/resources.js — Physical 3D Entity Resource System, Magnetic Vacuum Pickup, Gravity-Skill Gathering & Stack Auto-Merge!
// All 9 resources spawn as distinct, high-visibility 3D meshes in the world; walking within pickupRadius magnetically vacuums them
// into the dedicated Stackable Resource & Currency Vault (💰 材料/货币), and Gravity Wells / Wind Skills pull them together!
(function () {
  const WF = (window.WF = window.WF || {});

  const RES_META = {
    gold:         { name: '帝国王冠币', icon: '🪙', col: '#ffd859', rgb: [1.00, 0.84, 0.24], scale: 0.72 },
    marks:        { name: '灵能徽记',   icon: '💠', col: '#80d4ff', rgb: [0.38, 0.84, 1.00], scale: 0.78 },
    timber:       { name: '原木',       icon: '🪵', col: '#d4a36a', rgb: [0.82, 0.62, 0.36], scale: 0.82 },
    charcoal:     { name: '焦炭',       icon: '⬛', col: '#ff8e52', rgb: [1.00, 0.44, 0.14], scale: 0.76 },
    frostCrystal: { name: '冰霜结晶',   icon: '❄️', col: '#6ce8ff', rgb: [0.44, 0.92, 1.00], scale: 0.82 },
    scrap:        { name: '机魂碎片',   icon: '⚙️', col: '#b8c8e0', rgb: [0.76, 0.84, 0.94], scale: 0.78 },
    dust:         { name: '奥术尘埃',   icon: '✨', col: '#d49cff', rgb: [0.80, 0.54, 1.00], scale: 0.76 },
    ceramite:     { name: '陶钢装甲板', icon: '🔩', col: '#78b0e8', rgb: [0.46, 0.72, 0.96], scale: 0.86 },
    marrow:       { name: '古兽骨髓晶', icon: '🦴', col: '#5effb8', rgb: [0.36, 1.00, 0.72], scale: 0.88 },
  };

  // ===================== 9 Distinct High-Visibility Procedural LowPoly 3D Resource Meshes =====================
  function registerResourceMeshes() {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    const rng = WF.mulberry32(4419);

    // 1. 🪙 Gold Crown Coin (thick spinning glowing gold disc + embossed star core)
    A.registerFactory('res:gold', () => {
      const b = new MB();
      b.addFrustum(0, 0.16, 0, 0.46, 0.46, 0.16, 10, [0.95, 0.74, 0.18], [1.0, 0.88, 0.36], 0, 0, 2.0);
      b.addIcoBlob(0, 0.24, 0, 0.22, 0.12, 0.22, [1.0, 0.95, 0.62], 1.0, 2.0, 0.02, rng);
      return b.build();
    });
    // 2. 💠 Psyker Mark (floating cyan octahedral rune prism)
    A.registerFactory('res:marks', () => {
      const b = new MB();
      b.addFrustum(0, 0.44, 0, 0.34, 0.02, 0.44, 4, [0.28, 0.76, 1.0], [0.82, 0.98, 1.0], 0, 0, 2.0);
      b.addFrustum(0, 0.00, 0, 0.02, 0.34, 0.44, 4, [0.82, 0.98, 1.0], [0.28, 0.76, 1.0], 0, 0, 2.0);
      return b.build();
    });
    // 3. 🪵 Timber Bundle (3 stacked logs with bright cut wood endcaps)
    A.registerFactory('res:timber', () => {
      const b = new MB();
      b.addLimb([-0.38, 0.16, -0.14], [0.38, 0.16, -0.14], 0.15, 0.15, 6, 0, 0, [0.56, 0.36, 0.18], [0.88, 0.72, 0.46]);
      b.addLimb([-0.38, 0.16,  0.14], [0.38, 0.16,  0.14], 0.15, 0.15, 6, 0, 0, [0.52, 0.34, 0.16], [0.88, 0.72, 0.46]);
      b.addLimb([-0.38, 0.38,  0.00], [0.38, 0.38,  0.00], 0.15, 0.15, 6, 0, 0, [0.60, 0.38, 0.20], [0.92, 0.76, 0.50]);
      return b.build();
    });
    // 4. ⬛ Charcoal Chunk (dark obsidian coal block + blazing orange-red ember heart)
    A.registerFactory('res:charcoal', () => {
      const b = new MB();
      b.addIcoBlob(0, 0.32, 0, 0.42, 0.34, 0.38, [0.16, 0.14, 0.14], 1.0, 0, 0.14, rng);
      b.addIcoBlob(0, 0.36, 0, 0.24, 0.20, 0.24, [1.0, 0.38, 0.08], 1.0, 2.0, 0.08, rng);
      return b.build();
    });
    // 5. ❄️ Frost Crystal Cluster (3 crisp hexagonal ice spires)
    A.registerFactory('res:frostCrystal', () => {
      const b = new MB();
      b.addFrustum(0, 0.0, 0, 0.26, 0.03, 0.88, 6, [0.36, 0.84, 1.0], [0.88, 0.99, 1.0], 0, 0, 2.0);
      b.addLimb([-0.14, 0.08, 0.06], [-0.42, 0.58, 0.18], 0.16, 0.02, 5, 0, 0, [0.30, 0.78, 0.98], [0.88, 0.99, 1.0], 2.0);
      b.addLimb([ 0.14, 0.08, -0.06], [0.40, 0.54, -0.16], 0.15, 0.02, 5, 0, 0, [0.30, 0.78, 0.98], [0.88, 0.99, 1.0], 2.0);
      return b.build();
    });
    // 6. ⚙️ Machine-Spirit Scrap (brass cog ring + glowing cyan micro-core)
    A.registerFactory('res:scrap', () => {
      const b = new MB();
      b.addFrustum(0, 0.14, 0, 0.46, 0.46, 0.16, 8, [0.76, 0.60, 0.26], [0.88, 0.72, 0.36], 0, 0, 0);
      b.addIcoBlob(0, 0.28, 0, 0.20, 0.20, 0.20, [0.42, 0.94, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    // 7. ✨ Arcane Dust Orb (floating violet-gold nebula core + satellite motes)
    A.registerFactory('res:dust', () => {
      const b = new MB();
      b.addIcoBlob(0, 0.42, 0, 0.30, 0.30, 0.30, [0.76, 0.38, 1.0], 1.0, 2.0, 0.08, rng);
      b.addIcoBlob( 0.30, 0.60,  0.14, 0.11, 0.11, 0.11, [1.0, 0.84, 0.42], 1.0, 2.0, 0.02, rng);
      b.addIcoBlob(-0.26, 0.26, -0.18, 0.10, 0.10, 0.10, [0.88, 0.72, 1.0], 1.0, 2.0, 0.02, rng);
      return b.build();
    });
    // 8. 🔩 Ceramite Armor Plate (heavy riveted blue-steel slab + gold rim)
    A.registerFactory('res:ceramite', () => {
      const b = new MB();
      b.addBox(0, 0.22, 0, 0.76, 0.20, 0.56, [0.30, 0.46, 0.70]);
      b.addBox(0, 0.33, 0, 0.80, 0.06, 0.12, [0.95, 0.78, 0.28], 0, 0, 2.0);
      return b.build();
    });
    // 9. 🦴 Ancient Marrow Crystal (ivory bone arc cradling an emerald crystal core!)
    A.registerFactory('res:marrow', () => {
      const b = new MB();
      b.addLimb([-0.42, 0.12, 0], [0.0, 0.52, 0], 0.14, 0.12, 5, 0, 0, [0.88, 0.84, 0.72], [0.92, 0.88, 0.78]);
      b.addLimb([ 0.0, 0.52, 0], [0.42, 0.12, 0], 0.12, 0.14, 5, 0, 0, [0.92, 0.88, 0.78], [0.88, 0.84, 0.72]);
      b.addFrustum(0, 0.08, 0, 0.22, 0.03, 0.78, 6, [0.22, 0.84, 0.62], [0.46, 1.0, 0.78], 0, 0, 2.0);
      return b.build();
    });
  }

  const MAX_ENTITIES = 96;
  const entities = []; // Active 3D physical resource entities on the ground
  let _host = null;
  let _toastAccum = {};
  let _toastTimer = 0;

  function getPickupRadius() {
    const base = 3.2;
    const mul = 1.0 + (WF.Equipment?.stats?.pickupRadiusMul || 0);
    const mechaBonus = WF.Mecha?.getPickupBonus ? WF.Mecha.getPickupBonus() : 0;
    const campBonus = WF.Stronghold?.getPickupBonus ? WF.Stronghold.getPickupBonus() : 0;
    return +(base * mul + mechaBonus + campBonus).toFixed(2);
  }

  function spawnResource(key, amount, x, z) {
    if (!RES_META[key] || !(amount > 0)) return;
    // Apply Stronghold Refinery harvest yield bonus if unlocked!
    const yieldMul = WF.Stronghold?.getYieldMul ? WF.Stronghold.getYieldMul() : 1.0;
    const finalAmt = Math.max(1, Math.round(amount * yieldMul));

    // Proximity Auto-Merge to prevent entity explosion & keep FPS locked at 60!
    const mergeDist = entities.length > 64 ? 4.2 : 2.1;
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      if (e.key === key && !e.vacuuming && Math.hypot(e.x - x, e.z - z) <= mergeDist) {
        e.amount += finalAmt;
        e.scaleMul = Math.min(1.55, 1.0 + Math.log2(1 + e.amount * 0.18) * 0.18);
        e.vy = Math.max(e.vy, 3.2);
        return e;
      }
    }

    if (entities.length >= MAX_ENTITIES) {
      // Merge into oldest matching key or consume oldest cleanly into vault
      const oldest = entities.shift();
      if (oldest) WF.Equipment?.addResources?.({ [oldest.key]: oldest.amount });
    }

    const gnd = WF.terrainHeight(x, z);
    const ang = Math.random() * Math.PI * 2;
    const spd = 2.2 + Math.random() * 3.8;
    const ent = {
      key,
      amount: finalAmt,
      x, y: gnd + 0.9, z,
      vx: Math.cos(ang) * spd,
      vy: 5.8 + Math.random() * 3.4,
      vz: Math.sin(ang) * spd,
      spin: Math.random() * 6.28,
      age: 0,
      maxAge: 110.0,
      vacuuming: false,
      scaleMul: Math.min(1.45, 1.0 + Math.log2(1 + finalAmt * 0.18) * 0.15),
    };
    entities.push(ent);
    return ent;
  }

  function spawnBundle(deltaMap, x, z) {
    if (!deltaMap) return;
    for (const k in deltaMap) {
      const amt = deltaMap[k];
      if (amt > 0 && RES_META[k]) {
        spawnResource(k, amt, x + (Math.random() - 0.5) * 1.4, z + (Math.random() - 0.5) * 1.4);
      }
    }
  }

  function vacuumNearby(x, z, rad = 24.0) {
    let n = 0;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (Math.hypot(e.x - x, e.z - z) <= rad) {
        e.vacuuming = true;
        n++;
      }
    }
    return n;
  }

  function update(dt, ctx) {
    const hero = ctx?.hero;
    if (!hero) return;
    const pickupRad = getPickupRadius();
    const heroSpd = Math.hypot(hero.vx || 0, hero.vz || 0);
    const mechaCapture = WF.Mecha?.isPiloting?.()
      ? Math.max(1.75, (WF.Mecha.getScaleMul?.() || 1.44) * 1.15)
      : 1.35;
    const gwDirX = ctx.gwDirX || 0, gwDirZ = ctx.gwDirZ || 0, windSpeed = ctx.windSpeed || 0;

    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      e.age += dt;
      if (e.age >= e.maxAge) { entities.splice(i, 1); continue; }

      const dx = hero.x - e.x, dz = hero.z - e.z;
      const dist = Math.hypot(dx, dz);

      if (e.age > 0.30 && dist <= pickupRad) {
        e.vacuuming = true;
      }

      if (e.vacuuming) {
        // Crisp quadratic magnetic homing pull straight into the hero/mecha (always outpaces high-speed Mecha!)
        const inv = dist > 0.05 ? 1 / dist : 0;
        const pullSpd = 16.0 + heroSpd * 1.35 + Math.max(0, pickupRad - dist) * 3.2;
        e.vx += (dx * inv * pullSpd - e.vx) * Math.min(1, dt * 18.0);
        e.vz += (dz * inv * pullSpd - e.vz) * Math.min(1, dt * 18.0);
        const targetY = WF.terrainHeight(hero.x, hero.z) + (WF.Mecha?.isPiloting?.() ? 1.35 * (WF.Mecha.getScaleMul?.() || 1.44) : 1.0);
        e.y += (targetY - e.y) * Math.min(1, dt * 12.0);
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.spin += dt * 9.0;

        const stepDist = Math.hypot(e.vx * dt, e.vz * dt);
        if (dist <= Math.max(mechaCapture, stepDist * 1.35)) {
          const meta = RES_META[e.key];
          WF.Equipment?.addResources?.({ [e.key]: e.amount });
          _toastAccum[e.key] = (_toastAccum[e.key] || 0) + e.amount;
          _toastTimer = 0.22;
          if (meta) _host?.emitBurst?.(hero.x, targetY, hero.z, meta.rgb[0], meta.rgb[1], meta.rgb[2], 6, 5.0);
          entities.splice(i, 1);
          continue;
        }
      } else {
        e.vy -= 21.0 * dt;
        if (windSpeed > 15.0) {
          e.vx += gwDirX * (windSpeed - 15.0) * 0.22 * dt;
          e.vz += gwDirZ * (windSpeed - 15.0) * 0.22 * dt;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        const gnd = WF.terrainHeight(e.x, e.z) + 0.16;
        if (e.y < gnd) {
          e.y = gnd;
          e.vy = e.vy < -1.8 ? -e.vy * 0.30 : 0;
          const fric = Math.exp(-dt * 6.8);
          e.vx *= fric; e.vz *= fric;
        }
        e.spin += dt * 2.6;
      }
    }

    if (_toastTimer > 0) {
      _toastTimer -= dt;
      if (_toastTimer <= 0) {
        const keys = Object.keys(_toastAccum);
        if (keys.length > 0) {
          const msg = keys.map((k) => `${RES_META[k]?.icon || ''}${RES_META[k]?.name || k} +${_toastAccum[k]}`).join(' · ');
          _host?.showToast?.(`🧲 磁吸拾取资源：${msg}`);
          _toastAccum = {};
        }
      }
    }
  }

  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    if (entities.length === 0) return;
    const A = WF.Services.assets;
    const ringMesh = vfxMeshes?.ring;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      const meta = RES_META[e.key];
      const mesh = A.get(`res:${e.key}`);
      if (!mesh || !meta) continue;
      const sc = meta.scale * e.scaleMul;
      const bob = Math.sin(simTime * 4.5 + i * 1.3) * 0.12;
      const [r, g, b] = meta.rgb;
      addPropDraw(
        mesh,
        makeModelMatrix(e.x, e.y + bob, e.z, e.spin, sc, sc, sc, 0, 0),
        [1, 1, 1, 1], [r * 1.3, g * 1.3, b * 1.3, 1.0], [0, 0, simTime, 0], false, false
      );
      // Crisp subtle ground ring so resources pop vividly through dense grass & at night!
      if (ringMesh && !e.vacuuming) {
        const gnd = WF.terrainHeight(e.x, e.z) + 0.10;
        addPropDraw(
          ringMesh,
          makeModelMatrix(e.x, gnd, e.z, simTime * 1.6 + i, 0.62 * e.scaleMul, 0.55, 0.62 * e.scaleMul),
          [r, g, b, 0.42], [r, g, b, 0.9], [0, 0, simTime, 0], false, true
        );
      }
    }
  }

  registerResourceMeshes();

  const plugin = {
    id: 'resources',
    entities,
    meta: RES_META,
    getPickupRadius,
    spawnResource,
    spawnBundle,
    init(host) {
      _host = host;
      // Gravity Wells & Wind Skills physically pull & gather scattered 3D resources!
      WF.Services.physics.registerImpulseHandler((ox, oz, rad, force, lift, mode) => {
        // Never kick resources away from walking Mecha tree-plowing!
        if (mode === 'plow') return;
        const hp = _host?.getHeroPos?.();
        const pullNearHero = mode === 'pull' && hp && Math.hypot(ox - hp.x, oz - hp.z) < 4.5;
        const effR = mode === 'pull' ? Math.max(rad * 1.35, 16.0) : rad;
        for (let i = 0; i < entities.length; i++) {
          const e = entities[i];
          if (e.vacuuming && mode !== 'pull') continue;
          const dx = e.x - ox, dz = e.z - oz;
          const dist = Math.hypot(dx, dz);
          if (dist > effR + 0.8) continue;
          const fall = Math.max(0.15, 1 - dist / Math.max(effR, 1));
          const inv = dist > 0.1 ? 1 / dist : 0;
          if (mode === 'pull') {
            if (pullNearHero) e.vacuuming = true;
            const dv = Math.min(18.0, 9.0 + force * fall * 0.00055);
            e.vx -= dx * inv * dv;
            e.vz -= dz * inv * dv;
            e.vy = Math.max(e.vy, 2.2);
          } else {
            const dv = Math.min(9.5, force * fall * 0.0004);
            e.vx += dx * inv * dv;
            e.vz += dz * inv * dv;
            e.vy = Math.max(e.vy, Math.min(6.0, dv * lift));
          }
        }
      });

      // Spawn a welcoming scenic ring of visible 3D resources around origin clearing (>4.5m so player walks over to feel magnetic vacuum!)
      spawnResource('gold', 25,  4.8,  1.2);
      spawnResource('ceramite', 3,  5.6, -2.5);
      spawnResource('charcoal', 4, -5.2, -1.8);
      spawnResource('marrow', 2,  -4.8,  2.2);
    },
    update,
    collectDraws,
    vacuumNearby,
  };

  WF.Resources = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/resources.js loaded — 9 Physical 3D Resource Entities, Magnetic Vacuum Pickup & Gravity Gathering active!');
})();
