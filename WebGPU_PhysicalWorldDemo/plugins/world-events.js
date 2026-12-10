// plugins/world-events.js — Phase 2: Dynamic Warhammer × Arcane World Events!
//   1) 🚀 帝国轨道补给舱 (Imperial Orbital Drop Pod): Sky descent -> 48kN impact -> 18s Mecha Defense Wave -> Mythic/Gem Fountain!
//   2) 🌀 腐化魔导裂隙 (Corrupted Arcane Rift): Towering Void Obelisk -> Periodic Gravity Pull + Mixed Raiders -> Purify for Mythic Stones!
(function () {
  const WF = (window.WF = window.WF || {});

  function buildEventMeshes() {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    const rng = WF.mulberry32(9917);

    // 1. Imperial Warhammer Orbital Drop Pod (5-sided armored drop capsule + 4 landing fins + beacon!)
    A.registerFactory('event:drop_pod', () => {
      const b = new MB();
      const steel = [0.30, 0.36, 0.48];
      const dark  = [0.16, 0.18, 0.24];
      const gold  = [0.92, 0.76, 0.28];
      const glow  = [1.00, 0.56, 0.16];
      b.addFrustum(0, 0.0, 0, 1.55, 1.25, 0.45, 5, dark, steel, 0, 0, 0);
      b.addFrustum(0, 0.45, 0, 1.28, 1.10, 2.35, 5, steel, steel, 0, 0, 0);
      b.addFrustum(0, 2.80, 0, 1.12, 0.42, 0.95, 5, gold, dark, 0, 0, 0);
      // 4 heavy aerodynamic stabilizer fins
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const fx = Math.cos(a) * 1.48, fz = Math.sin(a) * 1.48;
        b.addLimb([Math.cos(a) * 0.95, 2.65, Math.sin(a) * 0.95], [fx, 0.15, fz], 0.18, 0.30, 5, 0, 0, gold, dark);
      }
      // Blazing telemetry beacon & retro-thruster vents (pm=2!)
      b.addIcoBlob(0, 3.85, 0, 0.34, 0.34, 0.34, glow, 1.0, 2.0, 0.04, rng);
      b.addIcoBlob(0, 1.55, 1.18, 0.38, 0.42, 0.16, glow, 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // 2. Corrupted Arcane Rift Obelisk (Towering 5.2m Void Spire + Floating Shards!)
    A.registerFactory('event:arcane_rift', () => {
      const b = new MB();
      const obs  = [0.14, 0.10, 0.22];
      const purp = [0.74, 0.28, 1.00];
      const crim = [1.00, 0.24, 0.52];
      b.addFrustum(0, 0.0, 0, 2.10, 1.55, 0.50, 6, obs, purp, 0, 0, 0);
      b.addFrustum(0, 0.50, 0, 0.95, 0.42, 4.40, 6, obs, obs, 0, 0, 0);
      b.addIcoBlob(0, 2.75, 0, 0.85, 1.35, 0.85, purp, 1.0, 2.0, 0.10, rng);
      // 3 levitating corrupted rune shards
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        b.addFrustum(Math.cos(a) * 1.65, 1.45 + i * 0.55, Math.sin(a) * 1.65, 0.28, 0.04, 1.15, 4, crim, purp, 0, 0, 2.0);
      }
      return b.build();
    });
  }

  let _host = null;
  let _bannerEl = null;
  let _autoEventTimer = 75.0; // Natural random world event every ~75s if none active
  let activeEvent = null;     // { kind: 'drop_pod'|'arcane_rift', ... }

  function ensureBannerUI() {
    if (_bannerEl) return;
    const el = document.createElement('div');
    el.id = 'world-event-banner';
    el.style.cssText = `
      position: fixed; top: calc(54px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
      z-index: 26; display: none; padding: 6px 14px; border-radius: 10px;
      background: rgba(12, 16, 28, 0.90); backdrop-filter: blur(10px);
      border: 1.5px solid rgba(245, 185, 82, 0.65); color: #fff2cc;
      font-size: 12px; font-weight: 700; box-shadow: 0 8px 24px rgba(0,0,0,0.52);
      max-width: 92vw; text-align: center; pointer-events: none;
    `;
    document.body.appendChild(el);
    _bannerEl = el;

    // Inject World Event trigger buttons right into #win-world!
    const worldBody = document.querySelector('#win-world .win-body');
    if (worldBody && !document.getElementById('world-events-card')) {
      const card = document.createElement('div');
      card.className = 'sub-card';
      card.id = 'world-events-card';
      card.innerHTML = `
        <div class="ctrl-label"><span style="color:var(--gold);font-weight:700;">🚨 动态世界事件 (Phase 2)</span></div>
        <div class="btn-grid-2">
          <button class="btn fire" id="btn-evt-droppod">🚀 召唤轨道补给舱</button>
          <button class="btn" id="btn-evt-rift" style="border-color:rgba(192,132,252,0.55);color:#e4c4ff;">🌀 开启腐化裂隙</button>
        </div>
        <div style="font-size:10.5px;color:var(--muted);line-height:1.4;">
          轨道舱坠地引爆 48kN 冲击波并触发机甲防守波次，倒计时结束开启必出太古装+高阶宝石；腐化裂隙周期牵引周围，击碎核心净化并爆出高阶属性石！
        </div>
      `;
      worldBody.appendChild(card);
      card.querySelector('#btn-evt-droppod').addEventListener('click', () => {
        const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
        triggerDropPod(h.x + Math.sin(h.yaw) * 11.0, h.z + Math.cos(h.yaw) * 11.0);
      });
      card.querySelector('#btn-evt-rift').addEventListener('click', () => {
        const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
        triggerArcaneRift(h.x + Math.sin(h.yaw) * 12.0, h.z + Math.cos(h.yaw) * 12.0);
      });
    }
  }

  function spawnEventRaiders(x, z, ids) {
    if (!WF.Monsters || !WF.Monsters._spawnGroup) return;
    for (let i = 0; i < ids.length; i++) {
      const sp = WF.Monsters.catalog.find((m) => m.id === ids[i]);
      if (!sp) continue;
      const a = (i * Math.PI * 2) / Math.max(1, ids.length) + Math.random() * 0.5;
      const d = 5.5 + Math.random() * 3.5;
      WF.Monsters._spawnGroup(sp, x + Math.cos(a) * d, z + Math.sin(a) * d, 1, -1, Math.random);
    }
  }

  function triggerDropPod(x, z) {
    ensureBannerUI();
    const gnd = WF.terrainHeight(x, z);
    activeEvent = {
      kind: 'drop_pod',
      phase: 'falling', // 'falling' -> 'defend'
      x, z,
      y: gnd + 42.0,
      gnd,
      timer: 18.0,
      maxTimer: 18.0,
      waveSpawned: 0,
      hitFlash: 0,
    };
    _host?.showToast?.('🚀 警报！帝国轨道补给舱正在高速空投！');
    return activeEvent;
  }

  function triggerArcaneRift(x, z) {
    ensureBannerUI();
    const gnd = WF.terrainHeight(x, z);
    activeEvent = {
      kind: 'arcane_rift',
      phase: 'active',
      x, z, y: gnd, gnd,
      hp: 12.0,
      maxHp: 12.0,
      pulseTimer: 1.5,
      waveTimer: 5.5,
      hitFlash: 0,
    };
    spawnEventRaiders(x, z, ['servo_drone', 'crawler_automaton', 'desert_warden']);
    _host?.showToast?.('🌀 腐化魔导裂隙已撕裂空间！摧毁裂隙核心净化区域！');
    return activeEvent;
  }

  function completeEvent(ev) {
    const { x, z, gnd } = ev;
    activeEvent = null;
    if (_bannerEl) _bannerEl.style.display = 'none';
    _host?.addCamShake?.(0.32);

    if (ev.kind === 'drop_pod') {
      _host?.emitBurst?.(x, gnd + 1.8, z, 1.0, 0.82, 0.28, 64, 5.0);
      _host?.spawnDynamicVfx?.({
        kind: 'shockwave', elemId: 'fire', x, z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 12.0, strength: 36, heat: 3.0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 1, age: 0, maxAge: 0.6, rgb: [1.0, 0.82, 0.30],
      });
      if (WF.Equipment && WF.Loot) {
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomItem('boss', 'mythic'), x + 1.0, z);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomItem('boss', 'legendary'), x - 1.0, z);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomGem('boss'), x, z + 1.2);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomGem('boss'), x, z - 1.2);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomStone('boss'), x + 0.8, z + 0.8);
      }
      _host?.showToast?.('🎉 帝国轨道补给舱解锁！爆出太古装备 + 双高阶宝石 + 属性石！');
    } else {
      WF.DataChannel?.pushNatureRegrow?.(x, z, 16.0);
      _host?.emitBurst?.(x, gnd + 2.0, z, 0.42, 1.0, 0.76, 68, 5.0);
      _host?.spawnDynamicVfx?.({
        kind: 'shockwave', elemId: 'wind', x, z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 14.0, strength: 42, heat: 0, frost: 0, snow: 0,
        falloff: 0.7, cKind: 0, age: 0, maxAge: 0.65, rgb: [0.42, 1.0, 0.76],
      });
      if (WF.Equipment && WF.Loot) {
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomItem('boss', 'mythic'), x + 1.2, z);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomStone('boss', 'mythic'), x - 1.2, z);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomStone('boss', 'legendary'), x, z + 1.2);
        WF.Loot.spawnLootDrop(WF.Equipment.rollRandomGem('boss'), x, z - 1.2);
      }
      _host?.showToast?.('✨ 腐化魔导裂隙已净化！大地复苏并爆出太古属性石与神装！');
    }
  }

  function update(dt, ctx) {
    if (!activeEvent) {
      _autoEventTimer -= dt;
      if (_autoEventTimer <= 0) {
        _autoEventTimer = 85.0;
        const h = ctx.hero;
        if (h) {
          const ang = Math.random() * Math.PI * 2;
          const ex = h.x + Math.cos(ang) * 16.0, ez = h.z + Math.sin(ang) * 16.0;
          if (Math.random() < 0.55) triggerDropPod(ex, ez);
          else triggerArcaneRift(ex, ez);
        }
      }
      if (_bannerEl) _bannerEl.style.display = 'none';
      return;
    }

    const ev = activeEvent;
    if (ev.hitFlash > 0) ev.hitFlash = Math.max(0, ev.hitFlash - dt);

    if (ev.kind === 'drop_pod') {
      if (ev.phase === 'falling') {
        ev.y -= 38.0 * dt;
        if (Math.random() < 0.6) _host?.emitBurst?.(ev.x, ev.y + 1.8, ev.z, 1.0, 0.52, 0.14, 6, 5.0);
        if (ev.y <= ev.gnd) {
          ev.y = ev.gnd;
          ev.phase = 'defend';
          _host?.addCamShake?.(0.45);
          _host?.smashEnvironment?.(ev.x, ev.z, 9.5, 0, 1, 5.0, 1);
          WF.Services.physics.applyImpulse(ev.x, ev.z, 15.0, 48000, 0.78, 'radial');
          _host?.spawnDynamicVfx?.({
            kind: 'shockwave', elemId: 'fire', x: ev.x, z: ev.z, vx: 0, vz: 0,
            radius: 1.5, maxRadius: 15.0, strength: 62, heat: 5.5, frost: 0, snow: 0,
            falloff: 0.70, cKind: 1, age: 0, maxAge: 0.68, rgb: [1.0, 0.45, 0.12],
          });
          spawnEventRaiders(ev.x, ev.z, ['servo_drone', 'crawler_automaton', 'iron_dreadnought']);
          ev.waveSpawned = 1;
        }
      } else {
        ev.timer -= dt;
        if (ev.waveSpawned === 1 && ev.timer <= 9.0) {
          ev.waveSpawned = 2;
          spawnEventRaiders(ev.x, ev.z, ['servo_drone', 'arcane_sentinel']);
        }
        if (ev.timer <= 0) {
          completeEvent(ev);
          return;
        }
      }
      if (_bannerEl) {
        _bannerEl.style.display = 'block';
        _bannerEl.style.borderColor = 'rgba(255, 160, 56, 0.75)';
        _bannerEl.textContent = ev.phase === 'falling'
          ? '🚀 世界事件：帝国轨道补给舱即将坠落！注意冲击波！'
          : `🚀 帝国轨道补给舱解码防守中 · 剩余 ${Math.max(0, ev.timer).toFixed(1)}s（解锁必出太古神装+双高阶宝石）`;
      }
    } else if (ev.kind === 'arcane_rift') {
      ev.pulseTimer -= dt;
      if (ev.pulseTimer <= 0) {
        ev.pulseTimer = 3.2;
        _host?.spawnDynamicVfx?.({
          kind: 'gravityWell', elemId: 'lightning', x: ev.x, z: ev.z, vx: 0, vz: 0,
          radius: 13.5, impactForce: 20000, strength: -48, heat: 0, frost: 0, snow: 0,
          falloff: 0.72, cKind: 4, age: 0, maxAge: 2.0, rgb: [0.74, 0.30, 1.0],
        });
        WF.Services.physics.applyImpulse(ev.x, ev.z, 13.5, 18000, 0.25, 'pull');
      }
      ev.waveTimer -= dt;
      if (ev.waveTimer <= 0) {
        ev.waveTimer = 11.0;
        spawnEventRaiders(ev.x, ev.z, ['servo_drone', 'crawler_automaton']);
      }
      if (_bannerEl) {
        _bannerEl.style.display = 'block';
        _bannerEl.style.borderColor = 'rgba(192, 132, 252, 0.80)';
        _bannerEl.textContent = `🌀 世界事件：腐化魔导裂隙 · 核心耐久 ${Math.max(0, Math.ceil(ev.hp))}/${ev.maxHp}（攻击摧毁裂隙净化！）`;
      }
    }
  }

  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    if (!activeEvent) return;
    const ev = activeEvent;
    const A = WF.Services.assets;
    const ringMesh = vfxMeshes?.ring;
    const beamMesh = A.get('vfx:loot_beam');
    const tint = ev.hitFlash > 0 ? [1.8, 1.4, 1.8, 1] : [1, 1, 1, 1];

    if (ev.kind === 'drop_pod') {
      const m = A.get('event:drop_pod');
      if (m) addPropDraw(m, makeModelMatrix(ev.x, ev.y, ev.z, simTime * (ev.phase === 'falling' ? 4.0 : 0.15), 1.15, 1.15, 1.15), tint, [1.0, 0.62, 0.18, 1.0], [0, 0, simTime, 0], true, false);
      if (ringMesh) {
        const r = ev.phase === 'falling' ? 8.0 : 6.2;
        addPropDraw(ringMesh, makeModelMatrix(ev.x, ev.gnd + 0.18, ev.z, simTime * 2.5, r, 1.2, r), [1.0, 0.56, 0.14, 0.55], [1, 0.8, 0.3, 1], [0, 0, simTime, 0], false, true);
      }
      if (beamMesh) {
        addPropDraw(beamMesh, makeModelMatrix(ev.x, ev.gnd + 0.2, ev.z, simTime, 1.1, 1.4, 1.1), [1.0, 0.62, 0.18, 0.28], [1, 0.78, 0.3, 1], [0, 0, simTime, 0], false, true);
      }
    } else if (ev.kind === 'arcane_rift') {
      const m = A.get('event:arcane_rift');
      if (m) addPropDraw(m, makeModelMatrix(ev.x, ev.y, ev.z, simTime * 0.65, 1.15, 1.15, 1.15), tint, [0.78, 0.30, 1.0, 1.0], [0, 0, simTime, 0], true, false);
      if (ringMesh) {
        addPropDraw(ringMesh, makeModelMatrix(ev.x, ev.gnd + 0.22, ev.z, -simTime * 3.0, 7.5, 1.4, 7.5), [0.74, 0.26, 1.0, 0.58], [1.0, 0.32, 0.65, 1], [0, 0, simTime, 0], false, true);
      }
      if (beamMesh) {
        addPropDraw(beamMesh, makeModelMatrix(ev.x, ev.gnd + 0.2, ev.z, -simTime * 1.4, 1.25, 1.5, 1.25), [0.76, 0.28, 1.0, 0.30], [1, 0.38, 0.75, 1], [0, 0, simTime, 0], false, true);
      }
    }
  }

  buildEventMeshes();

  const plugin = {
    id: 'world-events',
    getActive: () => activeEvent,
    triggerDropPod,
    triggerArcaneRift,
    init(host) {
      _host = host;
      ensureBannerUI();
      WF.Services.combat.registerAttackListener((p) => {
        if (!activeEvent || activeEvent.kind !== 'arcane_rift' || !p) return;
        if (p.excludeIds && p.excludeIds.has('evt:rift')) return;
        const d = Math.hypot(activeEvent.x - p.x, activeEvent.z - p.z);
        if (d <= (p.radius || 4.0) + 2.6) {
          activeEvent.hp -= Math.max(0.8, p.dmg || 1.2);
          activeEvent.hitFlash = 0.18;
          _host?.emitBurst?.(activeEvent.x, activeEvent.gnd + 2.5, activeEvent.z, 0.78, 0.32, 1.0, 14, 5.0);
          if (activeEvent.hp <= 0) completeEvent(activeEvent);
        }
      });
      // Pure 2D XZ Swept-Segment Hit Detection so Crossbows & Guns cleanly hit the Corrupted Arcane Rift Core!
      WF.Services.combat.registerProjectileHitListener((p) => {
        if (!activeEvent || activeEvent.kind !== 'arcane_rift' || !p) return { hit: false, count: 0 };
        if (p.hitIds && p.hitIds.has('evt:rift')) return { hit: false, count: 0 };
        const vx = p.x1 - p.x0, vz = p.z1 - p.z0;
        const lenSq = vx * vx + vz * vz;
        const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((activeEvent.x - p.x0) * vx + (activeEvent.z - p.z0) * vz) / lenSq)) : 0;
        const cx = p.x0 + vx * t, cz = p.z0 + vz * t;
        const effR = 2.6 + (p.hitRadius || 0.85);
        if ((cx - activeEvent.x) ** 2 + (cz - activeEvent.z) ** 2 <= effR * effR) {
          if (p.hitIds) p.hitIds.add('evt:rift');
          activeEvent.hp -= Math.max(0.9, p.dmg || 1.2);
          activeEvent.hitFlash = 0.18;
          _host?.emitBurst?.(cx, activeEvent.gnd + 2.2, cz, 0.78, 0.32, 1.0, 14, 5.0);
          if (activeEvent.hp <= 0) completeEvent(activeEvent);
          return { hit: true, count: 1, hitX: cx, hitZ: cz, t };
        }
        return { hit: false, count: 0 };
      });
    },
    update,
    collectDraws,
  };

  WF.WorldEvents = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/world-events.js loaded — Phase 2 Imperial Drop Pods & Corrupted Arcane Rifts active!');
})();
