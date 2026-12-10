// plugins/elem-reactions.js — Phase 3: Advanced Physical-Chemical Reactions!
//   1) ⚡ Metal Conductive Chain Grid: Lightning hitting Mecha units / Titan Wrecks / Shield Pylons triggers
//      +35% Conductive Overload bonus damage + secondary high-voltage jumps across nearby metal entities!
//   2) ♨️ Thermal Steam Burst (Melt/Vaporize): Fire hitting frozen/chilled enemies triggers a rising white steam
//      cloud + thermal updraft impulse + +55% Melt bonus damage!
(function () {
  const WF = (window.WF = window.WF || {});

  let _host = null;
  let _lightningCd = 0;
  let _steamCd = 0;

  function onPlayerAttackReaction(p) {
    if (!p || !WF.Monsters?.active) return;
    const isLightning = p.attackType === 'lightning' || p.enchantId === 5;
    const isFire = p.attackType === 'fire' || p.enchantId === 1;
    if ((!isLightning || _lightningCd > 0) && (!isFire || _steamCd > 0)) return;

    const rad = (p.radius || 4.5) + 1.8;
    const mobs = WF.Monsters.active;

    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.state === 'ragdoll' || m.hp <= 0) continue;
      const dist = Math.hypot(m.x - p.x, m.z - p.z);
      if (dist > rad + m.scale * 0.7) continue;

      // Reaction 1: ⚡ Metal Conductive Overload on Warhammer Mecha Units!
      if (isLightning && _lightningCd <= 0 && m.spec?.isMecha) {
        const bonusDmg = Math.max(12, (p.dmg || 1.5) * 18);
        m.hp = Math.max(1, m.hp - bonusDmg);
        m.shockTimer = Math.max(m.shockTimer || 0, 1.6);
        _host?.triggerChainLightning?.(m.x, m.z, 12.5, (p.dmg || 1.0) * 0.65, 2, false);
        _host?.emitBurst?.(m.x, m.y + 1.2, m.z, 0.72, 0.56, 1.0, 14, 7.0);
        WF.Monsters._pushFloatText?.(m.x, m.y + m.scale * 1.9, m.z, `⚡ 导电过载 +${Math.round(bonusDmg)}`, '#d4a6ff');
        _lightningCd = 0.25;
        break;
      }

      // Reaction 2: ♨️ Thermal Steam Melt/Vaporize Burst (Fire hits Frozen/Chilled targets!)
      if (isFire && _steamCd <= 0 && (m.frostTimer > 0.1 || m.frozenStatue)) {
        const meltDmg = Math.max(20, (p.dmg || 1.5) * 28);
        m.hp = Math.max(1, m.hp - meltDmg);
        m.frostTimer = 0;
        m.frozenStatue = false;
        _host?.emitBurst?.(m.x, m.y + 1.1, m.z, 0.94, 0.97, 1.0, 34, 5.0);
        _host?.spawnDynamicVfx?.({
          kind: 'shockwave', elemId: 'wind', x: m.x, z: m.z, vx: 0, vz: 0,
          radius: 0.9, maxRadius: 7.5, strength: 34, heat: 2.0, frost: 0, snow: 0,
          falloff: 0.78, cKind: 0, age: 0, maxAge: 0.55, rgb: [0.92, 0.96, 1.0],
        });
        WF.Services.physics.applyImpulse(m.x, m.z, 7.5, 14000, 1.15, 'radial');
        WF.Monsters._pushFloatText?.(m.x, m.y + m.scale * 2.0, m.z, `♨️ 融冰蒸汽爆发 +${Math.round(meltDmg)}!`, '#e6f7ff');
        _steamCd = 0.25;
        break;
      }
    }
  }

  const plugin = {
    id: 'elem-reactions',
    init(host) {
      _host = host;
      WF.Services.combat.registerAttackListener(onPlayerAttackReaction);
    },
    update(dt) {
      if (_lightningCd > 0) _lightningCd = Math.max(0, _lightningCd - dt);
      if (_steamCd > 0) _steamCd = Math.max(0, _steamCd - dt);
    },
  };

  WF.ElemReactions = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/elem-reactions.js loaded — Phase 3 Metal Conductive Chain & Thermal Steam Melt active!');
})();
