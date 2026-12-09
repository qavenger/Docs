// plugins/skills.js — Hot-Pluggable Skill Archetypes (1-6) x Elemental Attributes (7..=) Plugin
// Delete this file and the engine cleanly hides the skill bar & runs with zero errors!
(function () {
  const WF = (window.WF = window.WF || {});

  const SKILLS = [
    {
      key: '1', name: '冲击波', icon: '💥', color: '#ffd166', rgb: [1.0, 0.84, 0.42],
      type: 'shockwave', channeled: false, hasDur: true, hasSpread: false,
      strength: 66, radius: 19, baseRange: 20, duration: 0.85, spread: 0, heat: 0, frost: 0, falloff: 0.65,
      desc: '蓄力径向气浪(50%→150%范围与射程) — 压倒植被、吹飞木桩物件并施加属性',
    },
    {
      key: '2', name: '引力场', icon: '🌀', color: '#b47cff', rgb: [0.72, 0.45, 1.0],
      type: 'gravity', channeled: false, hasDur: true, hasSpread: false,
      strength: 58, radius: 19, baseRange: 22, duration: 3.6, spread: 0, heat: 0, frost: 0, falloff: 0.72,
      desc: '蓄力投放持续引力漩涡(50%→150%范围与射程) — 将草木、木桩与怪物卷向中心',
    },
    {
      key: '3', name: '飞弹', icon: '☄️', color: '#56c2ff', rgb: [0.34, 0.80, 1.0],
      type: 'projectile', channeled: false, hasDur: true, hasSpread: false,
      strength: 56, radius: 13, baseRange: 26, duration: 1.6, spread: 0, heat: 0, frost: 0, falloff: 0.72,
      desc: '蓄力发射高速 3D 元素飞弹(50%→150%射程与爆破半径) — 命中即引爆冲击',
    },
    {
      key: '4', name: '落石', icon: '🪨', color: '#f5a65b', rgb: [0.96, 0.65, 0.36],
      type: 'meteor', channeled: false, hasDur: true, hasSpread: false,
      strength: 76, radius: 15, baseRange: 24, duration: 0.95, spread: 0, heat: 0, frost: 0, falloff: 0.65,
      desc: '蓄力召唤巨型落石砸落(50%→150%范围与射程) — 砸断树林变木桩并引爆属性',
    },
    {
      key: '5', name: '龙卷风', icon: '🌪️', color: '#8be9fd', rgb: [0.58, 0.92, 1.0],
      type: 'tornado', channeled: false, hasDur: true, hasSpread: true,
      strength: 56, radius: 16, baseRange: 24, duration: 6.5, spread: 1.32, heat: 0, frost: 0, falloff: 0.75,
      desc: '蓄力召唤可移动 3D 旋风漏斗(50%→150%卷风半径与行进射程) — 卷弯林木飞沙走石',
    },
    {
      key: '6', name: '降雨/天降', icon: '🌧️', color: '#5ee389', rgb: [0.38, 0.92, 0.72],
      type: 'downpour', channeled: false, hasDur: true, hasSpread: false,
      strength: 42, radius: 19, baseRange: 24, duration: 4.8, spread: 0, heat: 0, frost: 0, falloff: 0.72,
      desc: '蓄力区域天降气象(50%→150%范围与射程) — 风=沙尘暴 · 火=流星雨 · 冰=冰雹 · 水=复苏 · 雪=暴风雪',
    },
  ];
  const DEFAULT_SKILLS = SKILLS.map((s) => ({ ...s }));

  const ELEMENTS = [
    { key: '7', id: 'wind',      name: '风', icon: '💨', color: '#7be3ff', rgb: [0.48, 0.90, 1.0],  windMul: 1.35, heat: 0,   frost: 0,   snow: 0,   cKind: 0,  desc: '强化风压吹飞 (+35%风力)；配合[降雨]=沙尘暴' },
    { key: '8', id: 'fire',      name: '火', icon: '🔥', color: '#ff6a33', rgb: [1.0,  0.40, 0.12], windMul: 1.0,  heat: 6.2, frost: 0,   snow: 0,   cKind: 1,  desc: '炽热灼烧成秃树+热升力；配合[降雨]=流星雨' },
    { key: '9', id: 'ice',       name: '冰', icon: '❄️', color: '#6be4ff', rgb: [0.42, 0.90, 1.0],  windMul: 0.95, heat: 0,   frost: 6.8, snow: 0,   cKind: 2,  desc: '极寒冰冻锁死树木与怪物；配合[降雨]=冰雹' },
    { key: '0', id: 'water',     name: '水', icon: '💧', color: '#3eb8ff', rgb: [0.26, 0.76, 1.0],  windMul: 0.92, heat: 0,   frost: 0,   snow: 0,   cKind: 8,  desc: '水波灭火降温润湿；配合[降雨]=降雨复苏(植被再生!)' },
    { key: '-', id: 'snow',      name: '雪', icon: '🌨️', color: '#e2f6ff', rgb: [0.88, 0.96, 1.0],  windMul: 1.05, heat: 0,   frost: 0,   snow: 1.6, cKind: 5,  desc: '区域覆盖积雪(不锁死树木)，击中怪物才施加冻结；配合[降雨]=暴风雪' },
    { key: '=', id: 'lightning', name: '雷', icon: '⚡', color: '#c882ff', rgb: [0.78, 0.56, 1.0],  windMul: 1.08, heat: 0,   frost: 0,   snow: 0,   cKind: 10, desc: '高压雷电麻痹并跳跃连锁电弧(金属导电/雨天增幅)；配合[降雨]=雷暴天劫' },
  ];

  const DOWNPOUR_NAMES = {
    wind:      { icon: '🏜️', name: '沙尘暴',   desc: '呼啸狂暴沙尘风暴，漫天黄沙剧烈吹弯树木并吹飞滚物' },
    fire:      { icon: '☄️', name: '流星雨',   desc: '连续降下多颗炽热火流星，砸断树林变木桩并引发火海(无风力)' },
    ice:       { icon: '🧊', name: '冰雹',     desc: '高速倾泻锋利冰雹，砸击怪物并将整片森林冻僵(无风力)' },
    water:     { icon: '🌧️', name: '降雨复苏', desc: '降下治愈甘霖，瞬间灭火并令烧秃的树木与草丛破土重生(无风力)' },
    snow:      { icon: '🌨️', name: '暴风雪',   desc: '漫天飞雪覆盖地表与树冠(树仍随风摆动)，击中怪物则冻结(无风力)' },
    lightning: { icon: '⛈️', name: '雷暴天劫', desc: '区域内高频降下高压天雷(无风力)，优先劈中金属并引发连锁电弧！' },
  };

  function getImpactForce(sk, chargeRatio, el = null) {
    const defSk = DEFAULT_SKILLS.find((s) => s.type === sk.type) || sk;
    const strMul = Math.max(0.25, sk.strength / Math.max(1, defSk.strength || 50));
    const chgMul = 0.55 + 1.65 * Math.max(0, Math.min(1, chargeRatio));
    if (sk.type === 'meteor')     return Math.round(35500 * strMul * chgMul);
    if (sk.type === 'shockwave')  return Math.round(8800  * strMul * chgMul);
    if (sk.type === 'gravity')    return Math.round(14000 * strMul * chgMul);
    if (sk.type === 'tornado')    return Math.round(11500 * strMul * chgMul);
    if (sk.type === 'projectile') return Math.round(4200  * strMul * chgMul);
    if (sk.type === 'downpour') {
      if (el?.id === 'fire')      return Math.round(18000 * strMul * chgMul);
      if (el?.id === 'lightning') return Math.round(14500 * strMul * chgMul);
      if (el?.id === 'ice')       return Math.round(650   * chgMul);
      return 0;
    }
    return Math.round(4000 * strMul * chgMul);
  }

  function computeAim(sk, ratio, hero, cursorX, cursorZ) {
    const rClamped = Math.max(0, Math.min(1, ratio));
    const scale = 0.5 + 1.0 * rClamped; // 0.5x on tap -> 1.5x at full charge!
    const effRadius = sk.radius * scale;
    const maxRange = (sk.baseRange || 24) * scale;
    const dx = cursorX - hero.x, dz = cursorZ - hero.z;
    const rawLen = Math.hypot(dx, dz);
    const dirX = rawLen > 0.05 ? dx / rawLen : Math.sin(hero.yaw);
    const dirZ = rawLen > 0.05 ? dz / rawLen : Math.cos(hero.yaw);
    const dist = (sk.type === 'projectile' || sk.type === 'tornado')
      ? Math.max(Math.min(maxRange, Math.max(4.0, rawLen)), maxRange * 0.55)
      : Math.min(maxRange, rawLen);
    const tx = hero.x + dirX * dist;
    const tz = hero.z + dirZ * dist;
    return { scale, effRadius, maxRange, tx, tz, dirX, dirZ, dist };
  }

  function cast(skillIdx, cursorX, cursorZ, chargeRatio, ctx) {
    const { state, hero, dynamicSkills, delayedActions, triggerChainLightning, showToast } = ctx;
    const sk = SKILLS[skillIdx];
    if (!sk) return;
    const el = ELEMENTS[state.activeElement] || ELEMENTS[0];
    const aim = computeAim(sk, chargeRatio, hero, cursorX, cursorZ);
    const { effRadius, maxRange, tx, tz, dirX, dirZ, dist } = aim;
    hero.yaw = Math.atan2(dirX, dirZ);

    const effStr = sk.strength * el.windMul * (0.55 + 0.95 * chargeRatio);
    const effForce = getImpactForce(sk, chargeRatio, el);
    const effHeat = Math.max(sk.heat, el.heat);
    const effFrost = Math.max(sk.frost, el.frost);
    const effSnow = el.snow || 0;
    const effCKind = el.cKind;
    const rgb = el.id === 'wind' ? sk.rgb : el.rgb;

    if (sk.type === 'shockwave') {
      dynamicSkills.push({
        kind: 'shockwave', elemId: el.id,
        x: tx, z: tz, vx: 0, vz: 0,
        radius: 2.0, maxRadius: effRadius,
        strength: effStr, heat: effHeat, frost: effFrost, snow: effSnow,
        falloff: sk.falloff, cKind: effCKind,
        age: 0, maxAge: Math.max(0.4, sk.duration), rgb,
      });
      WF.Services.physics.applyImpulse(tx, tz, effRadius, effForce, 0.34, 'radial');
      const swStyle = el.id === 'lightning' ? 'lightning' : el.id === 'fire' ? 'fire' : (el.id === 'ice' || el.id === 'snow') ? 'ice' : 'blast';
      WF.Services.combat.onPlayerAttack({
        x: tx, z: tz, dirX, dirZ, radius: effRadius * 0.92, cosHalf: -1.1,
        dmg: 2.0 + 1.8 * chargeRatio, attackType: swStyle,
        enchantId: el.id === 'lightning' ? 5 : el.id === 'fire' ? 1 : (el.id === 'ice' || el.id === 'snow') ? 2 : 0,
        isCharged: chargeRatio >= 0.5, impactForce: effForce, liftRatio: 0.34,
      });
      if (el.id === 'lightning') {
        triggerChainLightning(tx, tz, effRadius * 0.95, 1.5 + 1.2 * chargeRatio, Math.round(4 + 3 * chargeRatio), chargeRatio >= 0.5);
        state.lightningFlash = Math.max(state.lightningFlash, 0.45 + 0.35 * chargeRatio);
      }
    } else if (sk.type === 'gravity') {
      dynamicSkills.push({
        kind: 'gravityWell', elemId: el.id,
        x: tx, z: tz, vx: 0, vz: 0,
        radius: effRadius, impactForce: effForce,
        strength: -effStr, heat: effHeat, frost: effFrost, snow: effSnow,
        falloff: sk.falloff, cKind: effCKind === 0 ? 4 : effCKind,
        age: 0, maxAge: Math.max(1.4, (sk.duration || 3.6) * (0.65 + 0.65 * chargeRatio)), rgb,
      });
    } else if (sk.type === 'projectile') {
      const boltSpd = 28.0 + 8.0 * chargeRatio;
      const travelDist = Math.min(maxRange, Math.max(5.0, dist));
      dynamicSkills.push({
        kind: 'projectile', elemId: el.id,
        x: hero.x + dirX * 1.4, y: WF.terrainHeight(hero.x, hero.z) + 1.8, z: hero.z + dirZ * 1.4,
        vx: dirX * boltSpd, vz: dirZ * boltSpd,
        targetX: hero.x + dirX * travelDist, targetZ: hero.z + dirZ * travelDist,
        radius: effRadius, strength: effStr, dmgScale: 1.5 + 1.4 * chargeRatio, impactForce: effForce,
        heat: effHeat, frost: effFrost, snow: effSnow, falloff: sk.falloff, cKind: effCKind,
        age: 0, maxAge: travelDist / boltSpd + 0.05, spin: 0, rgb,
      });
    } else if (sk.type === 'meteor') {
      const gnd = WF.terrainHeight(tx, tz);
      dynamicSkills.push({
        kind: 'meteor', elemId: el.id,
        x: tx - dirX * 5.0, y: gnd + 26.0, z: tz - dirZ * 5.0,
        targetX: tx, targetZ: tz,
        vx: dirX * 7.5, vy: -36.0, vz: dirZ * 7.5,
        radius: effRadius, strength: effStr, visualScale: 1.55 + 1.45 * chargeRatio,
        impactForce: effForce, liftRatio: 0.85, dmgScale: 3.4 + 2.8 * chargeRatio,
        heat: effHeat, frost: effFrost, snow: effSnow, falloff: sk.falloff, cKind: effCKind,
        age: 0, maxAge: 2.5, spin: 0, rgb,
      });
    } else if (sk.type === 'tornado') {
      const dur = Math.max(1.0, sk.duration * (0.60 + 0.65 * chargeRatio));
      const spd = (maxRange / Math.max(dur, 1.0)) * 1.05;
      dynamicSkills.push({
        kind: 'tornado', elemId: el.id,
        x: hero.x + dirX * 2.8, z: hero.z + dirZ * 2.8,
        vx: dirX * spd, vz: dirZ * spd,
        radius: effRadius, strength: effStr, spread: sk.spread, visualScale: 0.62 + 0.72 * chargeRatio,
        impactForce: effForce,
        heat: effHeat, frost: effFrost, snow: effSnow, falloff: sk.falloff, cKind: effCKind,
        age: 0, maxAge: dur, spin: 0, rgb,
      });
    } else if (sk.type === 'downpour') {
      const dur = Math.max(1.5, sk.duration * (0.75 + 0.45 * chargeRatio));
      if (el.id === 'wind') {
        dynamicSkills.push({
          kind: 'downpourZone', subType: 'sandstorm', elemId: 'wind',
          x: tx, z: tz, dirX, dirZ, radius: effRadius,
          strength: effStr * 1.15, heat: 0, frost: 0, snow: 0, falloff: 0.72, cKind: 6.0,
          age: 0, maxAge: dur, rgb: [0.95, 0.78, 0.40],
        });
      } else if (el.id === 'fire') {
        const count = Math.round(4 + 6 * chargeRatio);
        for (let k = 0; k < count; k++) {
          delayedActions.push({
            delay: k * 0.34,
            fn: () => {
              const ang = Math.random() * Math.PI * 2;
              const rr = Math.sqrt(Math.random()) * effRadius * 0.85;
              const mx = tx + Math.cos(ang) * rr, mz = tz + Math.sin(ang) * rr;
              const mg = WF.terrainHeight(mx, mz);
              dynamicSkills.push({
                kind: 'meteor', elemId: 'fire', noWind: true,
                x: mx - 4.5, y: mg + 25.0, z: mz - 3.5,
                targetX: mx, targetZ: mz, vx: 6.5, vy: -35.0, vz: 5.0,
                radius: Math.max(6.5, effRadius * 0.52), strength: 0, visualScale: 1.4 + 1.1 * chargeRatio,
                impactForce: effForce, liftRatio: 0.72, dmgScale: 2.6 + 1.8 * chargeRatio,
                heat: 6.5, frost: 0, snow: 0, falloff: 0.68, cKind: 1.0,
                age: 0, maxAge: 2.2, spin: 0, rgb: [1.0, 0.40, 0.12],
              });
            },
          });
        }
      } else if (el.id === 'ice') {
        dynamicSkills.push({
          kind: 'downpourZone', subType: 'hailstorm', elemId: 'ice',
          x: tx, z: tz, dirX, dirZ, radius: effRadius,
          strength: 0, heat: 0, frost: 6.8, snow: 0.5, falloff: 0.72, cKind: 7.0,
          age: 0, maxAge: dur, rgb: [0.48, 0.92, 1.0],
        });
      } else if (el.id === 'water') {
        WF.DataChannel.pushNatureRegrow(tx, tz, effRadius);
        dynamicSkills.push({
          kind: 'downpourZone', subType: 'healingrain', elemId: 'water',
          x: tx, z: tz, dirX, dirZ, radius: effRadius,
          strength: 0, heat: 0, frost: 0, snow: 0, falloff: 0.85, cKind: 3.0,
          age: 0, maxAge: dur, rgb: [0.36, 0.94, 0.68],
        });
      } else if (el.id === 'snow') {
        dynamicSkills.push({
          kind: 'downpourZone', subType: 'blizzard', elemId: 'snow',
          x: tx, z: tz, dirX, dirZ, radius: effRadius,
          strength: 0, heat: 0, frost: 0, snow: 2.2, falloff: 0.72, cKind: 5.0,
          age: 0, maxAge: dur, rgb: [0.88, 0.96, 1.0],
        });
      } else if (el.id === 'lightning') {
        dynamicSkills.push({
          kind: 'downpourZone', subType: 'thunderstorm', elemId: 'lightning',
          x: tx, z: tz, dirX, dirZ, radius: effRadius,
          strength: 0, heat: 0, frost: 0, snow: 0, falloff: 0.75, cKind: 10.0,
          impactForce: effForce, boltCd: 0.05,
          age: 0, maxAge: dur, rgb: [0.80, 0.58, 1.0],
        });
      }
    }

    if (chargeRatio >= 0.95) {
      const dp = DOWNPOUR_NAMES[el.id];
      const label = sk.type === 'downpour' && dp ? dp.name : `${el.name}·${sk.name}`;
      showToast(`${el.icon} 满蓄力 150% 释放【${label}】(半径 ${effRadius.toFixed(1)}m · 射程 ${maxRange.toFixed(1)}m)`);
    }
  }

  WF.Skills = {
    list: SKILLS,
    defaults: DEFAULT_SKILLS,
    elements: ELEMENTS,
    downpourNames: DOWNPOUR_NAMES,
    registerSkill(def) { if (def && def.type) { SKILLS.push(def); DEFAULT_SKILLS.push({ ...def }); } },
    registerElement(def) { if (def && def.id) ELEMENTS.push(def); },
    getImpactForce,
    computeAim,
    cast,
  };

  console.info(`[HotPlug] plugins/skills.js loaded — ${SKILLS.length} skill archetypes × ${ELEMENTS.length} elements active!`);
})();
