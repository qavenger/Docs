// plugins/equipment.js — 8-Slot Diablo/WoW Equipment System, Cached StatPipeline & Default/Custom Behavior Hooks
// Items without `behaviors` automatically execute Default Behavior (stats + 3D Paper-Doll mesh & color swap).
// Items with `behaviors` execute declarative OR custom JS hooks (onEquip, onMove, onDash, onAttack, onHit, onKill, onTick)!
(function () {
  const WF = (window.WF = window.WF || {});

  const SLOTS = [
    { id: 'head',      name: '头盔', icon: '🪖' },
    { id: 'shoulders', name: '肩甲', icon: '🛡️' },
    { id: 'chest',     name: '胸甲', icon: '🦺' },
    { id: 'cape',      name: '披风', icon: '🧣' },
    { id: 'gloves',    name: '护手', icon: '🧤' },
    { id: 'boots',     name: '战靴', icon: '👢' },
    { id: 'mainhand',  name: '主手', icon: '⚔️' },
    { id: 'offhand',   name: '副手', icon: '🔰' },
  ];

  const RARITIES = {
    common:    { id: 'common',    name: '普通', color: '#cbd5e1', rgb: [0.80, 0.84, 0.90], affixMin: 0, affixMax: 0, statMul: 1.00, beamH: 0.0  },
    magic:     { id: 'magic',     name: '魔法', color: '#56b4ff', rgb: [0.34, 0.70, 1.00], affixMin: 1, affixMax: 2, statMul: 1.12, beamH: 5.5  },
    rare:      { id: 'rare',      name: '稀有', color: '#ffd147', rgb: [1.00, 0.82, 0.28], affixMin: 3, affixMax: 4, statMul: 1.25, beamH: 8.2  },
    legendary: { id: 'legendary', name: '传奇', color: '#ff852b', rgb: [1.00, 0.52, 0.16], affixMin: 3, affixMax: 4, statMul: 1.42, beamH: 11.5 },
    mythic:    { id: 'mythic',    name: '太古', color: '#ff3b5c', rgb: [1.00, 0.24, 0.36], affixMin: 4, affixMax: 4, statMul: 1.60, beamH: 14.5 },
  };

  // ===================== Data-Driven Affix Asset Registry + Mod Filter Layer (WF.Affixes) =====================
  // Affixes are first-class modular assets with tags/slots/weights; Mods or users can register new affix packs
  // OR selectively block individual affixes / tags / custom predicates so blocked affixes NEVER roll!
  const AFFIX_POOL = [
    { id: 'affix_dmg',         key: 'dmgMul',                 label: '伤害威力',       tags: ['offense'],            min: 0.08, max: 0.26, weight: 1.0, fmt: (v) => `+${Math.round(v * 100)}% 伤害` },
    { id: 'affix_force',       key: 'forceMul',               label: '物理冲击力',     tags: ['physics', 'offense'], min: 0.15, max: 0.45, weight: 1.0, fmt: (v) => `+${Math.round(v * 100)}% 冲击力(击飞)` },
    { id: 'affix_wind',        key: 'windMul',                label: '风压强度',       tags: ['physics', 'wind'],    min: 0.12, max: 0.38, weight: 0.9, fmt: (v) => `+${Math.round(v * 100)}% 风压` },
    { id: 'affix_radius',      key: 'radiusMul',              label: '范围扩张',       tags: ['magic', 'area'],      min: 0.06, max: 0.20, weight: 0.95, fmt: (v) => `+${Math.round(v * 100)}% 攻击/技能范围` },
    { id: 'affix_movespd',     key: 'moveSpeedMul',           label: '移动速度',       tags: ['mobility'],           min: 0.06, max: 0.22, weight: 0.95, fmt: (v) => `+${Math.round(v * 100)}% 移速` },
    { id: 'affix_chargespd',   key: 'chargeSpeedMul',         label: '蓄力效率',       tags: ['charge', 'magic'],    min: 0.10, max: 0.30, weight: 0.95, fmt: (v) => `+${Math.round(v * 100)}% 蓄力速度` },
    { id: 'affix_crit',        key: 'critChance',             label: '暴击几率',       tags: ['offense'],            min: 0.05, max: 0.18, weight: 0.9, fmt: (v) => `+${Math.round(v * 100)}% 暴击率` },
    { id: 'affix_dash',        key: 'dashSpeedMul',           label: '冲刺爆发',       tags: ['mobility'],           min: 0.10, max: 0.28, weight: 0.85, fmt: (v) => `+${Math.round(v * 100)}% 冲刺速度` },
    { id: 'affix_cast_pen',    key: 'castMovePenaltyRed',     label: '施法移速惩罚减免', tags: ['mobility', 'magic'],  min: 0.15, max: 0.42, weight: 0.8, fmt: (v) => `施法蓄力移速惩罚 -${Math.round(v * 100)}%` },
    { id: 'affix_wpn_pen',     key: 'weaponChargePenaltyRed', label: '武器蓄力惩罚减免', tags: ['mobility', 'charge'], min: 0.15, max: 0.45, weight: 0.8, fmt: (v) => `武器蓄力移速惩罚 -${Math.round(v * 100)}%` },
    { id: 'affix_pickup',      key: 'pickupRadiusMul',        label: '资源磁吸拾取范围', tags: ['utility', 'loot'],    min: 0.18, max: 0.55, weight: 0.85, fmt: (v) => `+${Math.round(v * 100)}% 拾取吸附范围` },
  ];

  const _blockedAffixIds = new Set();
  const _blockedAffixTags = new Set();
  const _customAffixFilters = new Map(); // filterName -> (affix, ctx) => boolean (false = filtered out)

  const AffixRegistry = {
    list: () => AFFIX_POOL,
    get: (idOrKey) => AFFIX_POOL.find((a) => a.id === idOrKey || a.key === idOrKey) || null,
    register(def) {
      if (!def || !def.key) return;
      const item = {
        id: def.id || `affix_${def.key}`,
        tags: def.tags || ['custom'],
        weight: def.weight ?? 1.0,
        fmt: def.fmt || ((v) => `${def.label || def.key} +${Math.round(v * 100)}%`),
        ...def,
      };
      const idx = AFFIX_POOL.findIndex((a) => a.id === item.id);
      if (idx >= 0) AFFIX_POOL[idx] = item;
      else AFFIX_POOL.push(item);
      WF.EventBus?.emit('affixes:changed');
    },
    registerPack(list) {
      if (Array.isArray(list)) for (const d of list) this.register(d);
    },
    blockAffix(id) { _blockedAffixIds.add(id); WF.EventBus?.emit('affixes:changed'); },
    unblockAffix(id) { _blockedAffixIds.delete(id); WF.EventBus?.emit('affixes:changed'); },
    toggleBlockAffix(id) {
      if (_blockedAffixIds.has(id)) _blockedAffixIds.delete(id);
      else _blockedAffixIds.add(id);
      WF.EventBus?.emit('affixes:changed');
      return _blockedAffixIds.has(id);
    },
    isBlocked(id) { return _blockedAffixIds.has(id); },
    blockTag(tag) { _blockedAffixTags.add(tag); WF.EventBus?.emit('affixes:changed'); },
    unblockTag(tag) { _blockedAffixTags.delete(tag); WF.EventBus?.emit('affixes:changed'); },
    getBlockedIds: () => Array.from(_blockedAffixIds),
    getBlockedTags: () => Array.from(_blockedAffixTags),
    addFilter(name, fn) { if (name && typeof fn === 'function') { _customAffixFilters.set(name, fn); WF.EventBus?.emit('affixes:changed'); } },
    removeFilter(name) { if (_customAffixFilters.delete(name)) WF.EventBus?.emit('affixes:changed'); },
    getEligible(ctx = {}) {
      return AFFIX_POOL.filter((a) => {
        if (_blockedAffixIds.has(a.id) || _blockedAffixIds.has(a.key)) return false;
        if (Array.isArray(a.tags)) {
          for (let i = 0; i < a.tags.length; i++) {
            if (_blockedAffixTags.has(a.tags[i])) return false;
          }
        }
        if (Array.isArray(a.slots) && ctx.slot && !a.slots.includes(ctx.slot)) return false;
        for (const fn of _customAffixFilters.values()) {
          try { if (fn(a, ctx) === false) return false; } catch (_) {}
        }
        return true;
      });
    },
    pickWeighted(eligible) {
      if (!eligible || eligible.length === 0) return null;
      let total = 0;
      for (let i = 0; i < eligible.length; i++) total += Math.max(0.01, eligible[i].weight || 1.0);
      let r = Math.random() * total;
      for (let i = 0; i < eligible.length; i++) {
        r -= Math.max(0.01, eligible[i].weight || 1.0);
        if (r <= 0) return eligible[i];
      }
      return eligible[eligible.length - 1];
    },
  };
  WF.Affixes = AffixRegistry;

  // ===================== Extensible Weapon Gem Tier Registry (Defaults = 5 Tiers; Open for Higher Tiers!) =====================
  const GEM_TIERS = {
    common:    { id: 'common',    name: '普通', color: '#cbd5e1', rgb: [0.80, 0.84, 0.90], tierRank: 1, statMul: 0.70, beamH: 0.0  },
    magic:     { id: 'magic',     name: '魔法', color: '#56b4ff', rgb: [0.34, 0.70, 1.00], tierRank: 2, statMul: 0.95, beamH: 5.5  },
    rare:      { id: 'rare',      name: '稀有', color: '#ffd147', rgb: [1.00, 0.82, 0.28], tierRank: 3, statMul: 1.25, beamH: 8.2  },
    legendary: { id: 'legendary', name: '传奇', color: '#ff852b', rgb: [1.00, 0.52, 0.16], tierRank: 4, statMul: 1.60, beamH: 11.5 },
    mythic:    { id: 'mythic',    name: '太古', color: '#ff3b5c', rgb: [1.00, 0.24, 0.36], tierRank: 5, statMul: 2.05, beamH: 14.5 },
  };
  function registerGemTier(def) {
    if (!def || !def.id) return;
    GEM_TIERS[def.id] = {
      tierRank: Object.keys(GEM_TIERS).length + 1,
      statMul: 2.4,
      beamH: 16.0,
      color: '#e879f9',
      rgb: [0.91, 0.47, 0.98],
      ...def,
    };
    if (!RARITIES[def.id]) {
      // Allow loot beams/UI to render future higher gem tiers seamlessly!
      RARITIES[def.id] = { id: def.id, name: def.name, color: def.color, rgb: def.rgb, affixMin: 4, affixMax: 5, statMul: def.statMul, beamH: def.beamH };
    }
  }

  // 6 Tech-Arcane Weapon Gems (each grants a special weapon bonus affix!)
  const GEM_TYPES = [
    { id: 'ruby_fury',        name: '炽核红晶',   icon: '♦️', key: 'dmgMul',                 min: 0.08, max: 0.18, extraKey: 'critChance', extraMin: 0.03, extraMax: 0.08, desc: '战锤铸炉红晶：强化武器基础伤害与致命一击' },
    { id: 'sapphire_cast',    name: '冰穹流晶',   icon: '🔷', key: 'castMovePenaltyRed',     min: 0.10, max: 0.24, extraKey: 'chargeSpeedMul', extraMin: 0.06, extraMax: 0.14, desc: '奥术流晶：减免施法蓄力移速惩罚并提速' },
    { id: 'emerald_charge',   name: '疾风翠晶',   icon: '❇️', key: 'weaponChargePenaltyRed', min: 0.12, max: 0.26, extraKey: 'moveSpeedMul', extraMin: 0.04, extraMax: 0.10, desc: '灵动翠晶：减免武器蓄力移速惩罚并增速' },
    { id: 'amethyst_volt',    name: '雷弧紫晶',   icon: '🔮', key: 'chargeSpeedMul',         min: 0.10, max: 0.22, extraKey: 'radiusMul', extraMin: 0.05, extraMax: 0.12, desc: '高能电弧晶：加快蓄力并扩张挥砍/法术范围' },
    { id: 'obsidian_force',   name: '奇点暗晶',   icon: '🖤', key: 'forceMul',               min: 0.14, max: 0.34, extraKey: 'windMul', extraMin: 0.10, extraMax: 0.22, desc: '重力奇点晶：巨幅增强击飞冲击力与风压' },
    { id: 'gold_omnissiah',   name: '机魂圣金晶', icon: '✴️', key: 'dmgMul',                 min: 0.07, max: 0.16, extraKey: 'dashSpeedMul', extraMin: 0.08, extraMax: 0.18, desc: '帝国机械神教圣晶：兼顾输出与冲刺机动' },
  ];

  function createWeaponGem(gemTypeId = null, tierId = 'rare') {
    const gt = GEM_TYPES.find((g) => g.id === gemTypeId) || GEM_TYPES[Math.floor(Math.random() * GEM_TYPES.length)];
    const tier = GEM_TIERS[tierId] || GEM_TIERS.common;
    const r1 = rollSkewed(gt.min * tier.statMul, gt.max * tier.statMul, tierId);
    const r2 = rollSkewed(gt.extraMin * tier.statMul, gt.extraMax * tier.statMul, tierId);
    const af1 = AffixRegistry.get(gt.key);
    const af2 = AffixRegistry.get(gt.extraKey);
    const gemAffixes = [
      { key: gt.key, value: r1.value, min: r1.min, max: r1.max, pct: r1.pct, grade: r1.grade, text: af1 ? af1.fmt(r1.value) : `${gt.key} +${Math.round(r1.value * 100)}%` },
      { key: gt.extraKey, value: r2.value, min: r2.min, max: r2.max, pct: r2.pct, grade: r2.grade, text: af2 ? af2.fmt(r2.value) : `${gt.extraKey} +${Math.round(r2.value * 100)}%` },
    ];
    return {
      uid: nextUid++,
      kind: 'gem',
      gemTypeId: gt.id,
      icon: gt.icon,
      rarity: tier.id,
      tierRank: tier.tierRank,
      rarityName: tier.name,
      name: `${gt.icon} ${tier.name}·${gt.name}`,
      affixes: gemAffixes,
      rollScore: Math.round((r1.pct + r2.pct) * 0.5),
      desc: `${gt.desc}（可镶嵌至任意装备的宝石插槽）`,
    };
  }

  function rollRandomGem(tier = 'minion', forceTier = null) {
    let tKey = forceTier;
    if (!tKey) {
      const r = Math.random();
      if (tier === 'boss')       tKey = r < 0.26 ? 'mythic' : r < 0.80 ? 'legendary' : 'rare';
      else if (tier === 'elite') tKey = r < 0.06 ? 'mythic' : r < 0.30 ? 'legendary' : r < 0.74 ? 'rare' : 'magic';
      else                       tKey = r < 0.02 ? 'legendary' : r < 0.16 ? 'rare' : r < 0.55 ? 'magic' : 'common';
    }
    return createWeaponGem(null, tKey);
  }

  // Higher-rarity weapons have higher chance of sockets AND more sockets (up to 3)!
  function rollWeaponSocketCount(rKey) {
    const r = Math.random();
    if (rKey === 'mythic')    return r < 0.55 ? 3 : 2;                 // 2-3 sockets (55% 3-socket!)
    if (rKey === 'legendary') return r < 0.28 ? 3 : r < 0.78 ? 2 : 1;  // 1-3 sockets
    if (rKey === 'rare')      return r < 0.38 ? 2 : r < 0.90 ? 1 : 0;  // 0-2 sockets
    if (rKey === 'magic')     return r < 0.12 ? 2 : r < 0.62 ? 1 : 0;  // 0-2 sockets
    return r < 0.28 ? 1 : 0;                                            // 0-1 socket
  }

  // ===================== Built-in Declarative Equipment Behaviors =====================
  function registerBuiltinBehaviors() {
    const B = WF.Behaviors;
    if (!B) return;

    // 1. 🔥 Flame-Walker Trail (Boots: walking leaves real fire emitters that ignite grass & burn foes!)
    B.register('fire_trail', (ctx, p) => {
      const rad = p.radius || 2.5;
      const heat = p.heat || 5.2;
      ctx.spawnDynamicVfx({
        kind: 'shockwave', elemId: 'fire',
        x: ctx.hero.x, z: ctx.hero.z, vx: 0, vz: 0,
        radius: 0.45, maxRadius: rad, strength: p.wind || 5,
        heat, frost: 0, snow: 0, falloff: 0.82, cKind: 1,
        age: 0, maxAge: p.duration || 0.72, rgb: [1.0, 0.42, 0.10],
      });
      if (p.dmg) {
        WF.Services.combat.onPlayerAttack({
          x: ctx.hero.x, z: ctx.hero.z, dirX: 0, dirZ: 1, radius: rad, cosHalf: -1.1,
          dmg: p.dmg, attackType: 'fire', enchantId: 1, isCharged: false, impactForce: 320,
        });
      }
    });

    // 2. ❄️ Frost-Walker Trail (Boots: walking leaves chilly frost/snow patches!)
    B.register('ice_trail', (ctx, p) => {
      ctx.spawnDynamicVfx({
        kind: 'shockwave', elemId: 'ice',
        x: ctx.hero.x, z: ctx.hero.z, vx: 0, vz: 0,
        radius: 0.45, maxRadius: p.radius || 2.6, strength: 4,
        heat: 0, frost: p.frost || 4.2, snow: p.snow || 1.2, falloff: 0.85, cKind: 2,
        age: 0, maxAge: p.duration || 0.65, rgb: [0.48, 0.92, 1.0],
      });
    });

    // 3. ⚡ Storm-Caller Arc (Shoulders/Helm: periodic chain lightning or on-attack lightning!)
    B.register('thunder_arc', (ctx, p) => {
      ctx.triggerChainLightning(
        ctx.x !== undefined ? ctx.x : ctx.hero.x,
        ctx.z !== undefined ? ctx.z : ctx.hero.z,
        p.range || 12.5, p.dmg || 0.95, p.jumps || 3, !!p.charged
      );
    });

    // 4. 💥 Corpse Explosion (Gloves/Helm: killed monsters detonate in a massive shockwave launching nearby ragdolls & crates!)
    B.register('corpse_explosion', (ctx, p) => {
      const tx = ctx.x !== undefined ? ctx.x : ctx.hero.x;
      const tz = ctx.z !== undefined ? ctx.z : ctx.hero.z;
      const rad = p.radius || 9.5;
      const force = p.impactForce || 28000;
      ctx.spawnDynamicVfx({
        kind: 'shockwave', elemId: 'fire',
        x: tx, z: tz, vx: 0, vz: 0,
        radius: 1.5, maxRadius: rad, strength: 42,
        heat: 5.2, frost: 0, snow: 0, falloff: 0.68, cKind: 1,
        age: 0, maxAge: 0.58, rgb: [1.0, 0.34, 0.12],
      });
      WF.Services.physics.applyImpulse(tx, tz, rad, force, 0.72, 'radial');
      WF.Services.combat.onPlayerAttack({
        x: tx, z: tz, dirX: 0, dirZ: 1, radius: rad * 0.92, cosHalf: -1.1,
        dmg: p.dmg || 2.4, attackType: 'blast', enchantId: 1, isCharged: true,
        impactForce: force, liftRatio: 0.72,
      });
      ctx.addCamShake(0.22);
    });

    // 5. 🌪️ Gale Dash Nova (Cape/Boots/Offhand: dashing blasts a radial elemental shockwave!)
    B.register('dash_nova', (ctx, p) => {
      const elem = p.elem || 'wind';
      const rad = p.radius || 10.5;
      const force = p.impactForce || 14000;
      ctx.spawnDynamicVfx({
        kind: 'shockwave', elemId: elem,
        x: ctx.hero.x, z: ctx.hero.z, vx: 0, vz: 0,
        radius: 1.4, maxRadius: rad, strength: p.wind || 52,
        heat: elem === 'fire' ? 5.2 : 0, frost: elem === 'ice' ? 5.5 : 0, snow: elem === 'snow' ? 1.5 : 0,
        falloff: 0.72, cKind: elem === 'fire' ? 1 : elem === 'ice' ? 2 : elem === 'lightning' ? 10 : 0,
        age: 0, maxAge: 0.55, rgb: p.rgb || [0.48, 0.95, 1.0],
      });
      WF.Services.physics.applyImpulse(ctx.hero.x, ctx.hero.z, rad, force, 0.45, 'radial');
      WF.Services.combat.onPlayerAttack({
        x: ctx.hero.x, z: ctx.hero.z, dirX: 0, dirZ: 1, radius: rad * 0.9, cosHalf: -1.1,
        dmg: p.dmg || 1.6, attackType: elem === 'lightning' ? 'lightning' : elem === 'fire' ? 'fire' : elem === 'ice' ? 'ice' : 'blast',
        enchantId: elem === 'fire' ? 1 : elem === 'ice' ? 2 : elem === 'lightning' ? 5 : 0,
        isCharged: false, impactForce: force, liftRatio: 0.45,
      });
    });

    // 6. 🌿 Verdant Step (Chest/Cape: heals & sprouts burnt bald trees as you walk!)
    B.register('nature_step', (ctx, p) => {
      WF.DataChannel.pushNatureRegrow(ctx.hero.x, ctx.hero.z, p.radius || 6.5);
    });

    // 7. ☄️ Sky Thunderbolt Proc (Weapons/Offhand/Helm: chance on attack to call down a sky bolt!)
    B.register('sky_bolt_proc', (ctx, p) => {
      if (Math.random() > (p.chance || 0.35)) return;
      const tx = ctx.x !== undefined ? ctx.x : ctx.hero.x + Math.sin(ctx.hero.yaw) * 6;
      const tz = ctx.z !== undefined ? ctx.z : ctx.hero.z + Math.cos(ctx.hero.yaw) * 6;
      ctx.spawnLightningBolt(tx, tz, {
        radius: p.radius || 4.8, impactForce: p.impactForce || 12000, dmg: p.dmg || 2.0,
        chainRange: 11.0, chainJumps: 3, flash: 0.55, shake: 0.16, noWind: true,
      });
    });

    // 8. ☄️ Cataclysm Meteor Call (Legendary/Mythic: attacks/charged hits call down a real 3D physical Meteor!)
    B.register('meteor_call', (ctx, p) => {
      if (p.chargedOnly && !ctx.isCharged) return;
      if (Math.random() > (p.chance || 0.55)) return;
      const tx = ctx.x !== undefined ? ctx.x : ctx.hero.x + Math.sin(ctx.hero.yaw) * 7.5;
      const tz = ctx.z !== undefined ? ctx.z : ctx.hero.z + Math.cos(ctx.hero.yaw) * 7.5;
      const gnd = WF.terrainHeight(tx, tz);
      const dx = tx - ctx.hero.x, dz = tz - ctx.hero.z;
      const dl = Math.hypot(dx, dz) || 1;
      ctx.spawnDynamicVfx({
        kind: 'meteor', elemId: p.elem || 'fire',
        x: tx - (dx / dl) * 4.5, y: gnd + 24.0, z: tz - (dz / dl) * 4.5,
        targetX: tx, targetZ: tz,
        vx: (dx / dl) * 7.0, vy: -36.0, vz: (dz / dl) * 7.0,
        radius: p.radius || 10.5, strength: 48, visualScale: p.visualScale || 1.75,
        impactForce: p.impactForce || 42000, liftRatio: 0.85, dmgScale: p.dmg || 3.4,
        heat: 6.5, frost: 0, snow: 0, falloff: 0.72, cKind: 1,
        age: 0, maxAge: 2.2, spin: 0, rgb: [1.0, 0.36, 0.10],
      });
    });

    // 9. 🌑 Void Singularity Pull (Mythic: rips open a Gravity Well sucking enemies, crates & ragdolls inward!)
    B.register('singularity_pull', (ctx, p) => {
      if (Math.random() > (p.chance || 0.65)) return;
      const tx = ctx.x !== undefined ? ctx.x : ctx.hero.x + Math.sin(ctx.hero.yaw) * 7.0;
      const tz = ctx.z !== undefined ? ctx.z : ctx.hero.z + Math.cos(ctx.hero.yaw) * 7.0;
      const rad = p.radius || 11.5;
      const force = p.impactForce || 24000;
      ctx.spawnDynamicVfx({
        kind: 'gravityWell', elemId: 'lightning',
        x: tx, z: tz, vx: 0, vz: 0,
        radius: rad, impactForce: force,
        strength: -(p.strength || 58), heat: 0, frost: 0, snow: 0,
        falloff: 0.70, cKind: 4,
        age: 0, maxAge: p.duration || 2.4, rgb: [0.68, 0.32, 1.0],
      });
      WF.Services.physics.applyImpulse(tx, tz, rad, force, 0.22, 'pull');
    });

    // 10. 🌪️ Roaming Mini-Tornado Proc (Legendary/Mythic: attacks unleash an elemental tornado!)
    B.register('mini_tornado_proc', (ctx, p) => {
      if (Math.random() > (p.chance || 0.45)) return;
      const tx = ctx.x !== undefined ? ctx.x : ctx.hero.x + Math.sin(ctx.hero.yaw) * 8;
      const tz = ctx.z !== undefined ? ctx.z : ctx.hero.z + Math.cos(ctx.hero.yaw) * 8;
      const dx = tx - ctx.hero.x, dz = tz - ctx.hero.z;
      const dl = Math.hypot(dx, dz) || 1;
      const spd = p.speed || 9.5;
      const elem = p.elem || 'wind';
      const rgb = elem === 'fire' ? [1.0, 0.42, 0.12] : elem === 'ice' ? [0.46, 0.92, 1.0] : elem === 'lightning' ? [0.76, 0.52, 1.0] : [0.48, 0.96, 1.0];
      ctx.spawnDynamicVfx({
        kind: 'tornado', elemId: elem,
        x: ctx.hero.x + (dx / dl) * 2.4, z: ctx.hero.z + (dz / dl) * 2.4,
        vx: (dx / dl) * spd, vz: (dz / dl) * spd,
        radius: p.radius || 7.2, strength: p.strength || 48, spread: 1.35, visualScale: 0.72,
        impactForce: p.impactForce || 16000,
        heat: elem === 'fire' ? 5.0 : 0, frost: elem === 'ice' ? 5.2 : 0, snow: elem === 'ice' ? 1.5 : 0,
        falloff: 0.76, cKind: elem === 'fire' ? 1 : elem === 'ice' ? 2 : elem === 'lightning' ? 10 : 0,
        age: 0, maxAge: p.duration || 2.8, spin: 0, rgb,
      });
    });

    // 11. ⚡ Triple Sky-Thunder Dash (Mythic Boots: dashing calls down 3 lightning bolts along your trail!)
    B.register('triple_thunder_dash', (ctx, p) => {
      const dx = ctx.dirX || Math.sin(ctx.hero.yaw), dz = ctx.dirZ || Math.cos(ctx.hero.yaw);
      const sx = ctx.hero.x, sz = ctx.hero.z;
      for (let i = 0; i < 3; i++) {
        const bx = sx + dx * (2.5 + i * 3.8);
        const bz = sz + dz * (2.5 + i * 3.8);
        ctx.spawnLightningBolt(bx, bz, {
          radius: p.radius || 4.8, impactForce: p.impactForce || 14000, dmg: p.dmg || 2.0,
          chainRange: 10.5, chainJumps: 3, flash: i === 0 ? 0.55 : 0.25, shake: 0.14, noWind: true,
        });
      }
    });

    // 12. ❄️ Eternal Blizzard Frost Nova (Mythic Helm/Offhand: periodic 360° Blizzard Frost Nova!)
    B.register('frost_nova_pulse', (ctx, p) => {
      const rad = p.radius || 10.5;
      const force = p.impactForce || 14500;
      ctx.spawnDynamicVfx({
        kind: 'shockwave', elemId: 'ice',
        x: ctx.hero.x, z: ctx.hero.z, vx: 0, vz: 0,
        radius: 1.4, maxRadius: rad, strength: 28,
        heat: 0, frost: 6.5, snow: 2.8, falloff: 0.70, cKind: 2,
        age: 0, maxAge: 0.65, rgb: [0.55, 0.95, 1.0],
      });
      WF.Services.physics.applyImpulse(ctx.hero.x, ctx.hero.z, rad, force, 0.35, 'radial');
      WF.Services.combat.onPlayerAttack({
        x: ctx.hero.x, z: ctx.hero.z, dirX: 0, dirZ: 1, radius: rad * 0.92, cosHalf: -1.1,
        dmg: p.dmg || 1.7, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: force, liftRatio: 0.35,
      });
    });

    // 13. 🌑 Astral Void Echo Dash (Mythic Cape: dashing leaves a Singularity Vortex at departure point!)
    B.register('void_echo_dash', (ctx, p) => {
      const tx = ctx.hero.x, tz = ctx.hero.z;
      const rad = p.radius || 11.0;
      ctx.spawnDynamicVfx({
        kind: 'gravityWell', elemId: 'lightning',
        x: tx, z: tz, vx: 0, vz: 0,
        radius: rad, impactForce: p.impactForce || 22000,
        strength: -54, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4,
        age: 0, maxAge: 2.2, rgb: [0.72, 0.38, 1.0],
      });
      WF.Services.physics.applyImpulse(tx, tz, rad, p.impactForce || 22000, 0.3, 'pull');
    });
  }

  // ===================== Built-in Equipment Template Catalog =====================
  const TEMPLATES = [
    // --- Default-Behavior Ordinary Armor Pieces (stats + Paper-Doll visual change only) ---
    {
      id: 'head_iron_helm', name: '钢铸骑士盔', slot: 'head', rarity: 'common',
      meshId: 'armor:head_helm', colors: { base: [0.64, 0.68, 0.74], accent: [0.48, 0.85, 1.0], glow: 0.55 },
      stats: { dmgMul: 0.06, forceMul: 0.10 }, desc: '默认行为：坚实钢盔，提供基础战斗与抗压加成。',
    },
    {
      id: 'shoulders_steel', name: '重钢圆肩甲', slot: 'shoulders', rarity: 'common',
      meshId: 'armor:shoulders_plate', colors: { base: [0.58, 0.62, 0.68], accent: [0.95, 0.82, 0.40], glow: 0.40 },
      stats: { forceMul: 0.14, windMul: 0.08 }, desc: '默认行为：沉稳肩甲，增强击退冲击力。',
    },
    {
      id: 'chest_knight_plate', name: '圣殿重胸铠', slot: 'chest', rarity: 'magic',
      meshId: 'armor:chest_plate', colors: { base: [0.56, 0.60, 0.68], accent: [0.98, 0.82, 0.34], glow: 0.85 },
      stats: { dmgMul: 0.12, forceMul: 0.18 }, desc: '默认行为：厚重胸甲与金色圣殿徽记。',
    },
    {
      id: 'gloves_steel_gauntlet', name: '铁卫重拳套', slot: 'gloves', rarity: 'common',
      meshId: 'armor:gloves_gauntlet', colors: { base: [0.52, 0.56, 0.62], accent: [0.65, 0.90, 1.0], glow: 0.45 },
      stats: { chargeSpeedMul: 0.14, forceMul: 0.12 }, desc: '默认行为：加快蓄力速度并强化打击力度。',
    },
    {
      id: 'boots_ranger_leather', name: '迅捷游侠靴', slot: 'boots', rarity: 'common',
      meshId: 'armor:boots_leather', colors: { base: [0.34, 0.24, 0.16], accent: [0.48, 0.95, 0.62], glow: 0.25 },
      stats: { moveSpeedMul: 0.14, dashSpeedMul: 0.12 }, desc: '默认行为：纯属性提升移动与冲刺速度，无额外特效。',
    },
    {
      id: 'cape_royal_blue', name: '苍穹游侠披风', slot: 'cape', rarity: 'magic',
      meshId: 'armor:cape_split', colors: { base: [0.18, 0.42, 0.72], accent: [0.55, 0.92, 1.0], glow: 0.45 },
      stats: { moveSpeedMul: 0.08, windMul: 0.20 }, desc: '默认行为：双燕尾披风随风飘舞，增幅风压。',
    },
    {
      id: 'offhand_iron_shield', name: '壁垒圆盾', slot: 'offhand', rarity: 'magic',
      meshId: 'armor:offhand_shield', colors: { base: [0.50, 0.56, 0.64], accent: [0.48, 0.88, 1.0], glow: 0.65 },
      stats: { forceMul: 0.20, dmgMul: 0.08 }, desc: '默认行为：左持符文圆盾，稳固下盘并增强冲击力。',
    },

    // --- Signature Legendary / Mythic Pieces with Custom Behaviors! ---
    {
      id: 'boots_flame_walker', name: '焚径战靴', slot: 'boots', rarity: 'legendary',
      meshId: 'armor:boots_winged', colors: { base: [0.24, 0.12, 0.12], accent: [1.0, 0.42, 0.08], glow: 1.0 },
      stats: { moveSpeedMul: 0.22, dashSpeedMul: 0.20 },
      desc: '【自定义行为】行走与冲刺时脚下持续燃起烈焰尾迹，点燃沿途草木并灼烧敌人！',
      behaviors: [
        { trigger: 'onMove', interval: 0.15, action: 'fire_trail', params: { radius: 2.5, heat: 5.2, dmg: 0.38, duration: 0.75 } },
        { trigger: 'onDash', action: 'dash_nova', params: { elem: 'fire', radius: 9.0, impactForce: 14000, rgb: [1.0, 0.40, 0.10] } },
      ],
    },
    {
      id: 'head_demon_horns', name: '炼狱魔角战盔', slot: 'head', rarity: 'mythic',
      meshId: 'armor:head_horns', colors: { base: [0.16, 0.12, 0.15], accent: [1.0, 0.26, 0.14], glow: 1.0 },
      stats: { dmgMul: 0.28, critChance: 0.16, forceMul: 0.30 },
      desc: '【自定义行为】击杀怪物时引爆尸爆冲击波（28kN），将周围布娃娃与物件炸飞！',
      behaviors: [
        { trigger: 'onKill', action: 'corpse_explosion', params: { radius: 10.5, impactForce: 28000, dmg: 2.6 } },
      ],
    },
    {
      id: 'head_storm_crown', name: '雷神天冠', slot: 'head', rarity: 'legendary',
      meshId: 'armor:head_crown', colors: { base: [0.85, 0.72, 0.32], accent: [0.78, 0.56, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.20, chargeSpeedMul: 0.24, radiusMul: 0.14 },
      desc: '【自定义行为】攻击时 40% 概率引动高压天雷劈落目标并跳跃连锁闪电！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.55, action: 'sky_bolt_proc', params: { chance: 0.42, radius: 5.2, impactForce: 13500, dmg: 2.2 } },
      ],
    },
    {
      id: 'shoulders_thunder_spikes', name: '雷霆尖刺巨肩', slot: 'shoulders', rarity: 'legendary',
      meshId: 'armor:shoulders_spiked', colors: { base: [0.22, 0.20, 0.36], accent: [0.82, 0.56, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.18, forceMul: 0.32, windMul: 0.22 },
      desc: '【自定义行为】每 1.6 秒自动向周围敌人与金属物件释放 3 跳高压连锁电弧！',
      behaviors: [
        { trigger: 'onTick', interval: 1.6, action: 'thunder_arc', params: { range: 13.0, dmg: 0.95, jumps: 3 } },
      ],
    },
    {
      id: 'shoulders_glacier_crystal', name: '极霜晶石护肩', slot: 'shoulders', rarity: 'rare',
      meshId: 'armor:shoulders_crystal', colors: { base: [0.24, 0.48, 0.68], accent: [0.55, 0.94, 1.0], glow: 1.0 },
      stats: { radiusMul: 0.16, chargeSpeedMul: 0.18 },
      desc: '【自定义行为】冲刺时原地爆发极寒冰环冻结四周敌人与草木！',
      behaviors: [
        { trigger: 'onDash', action: 'dash_nova', params: { elem: 'ice', radius: 11.0, impactForce: 11000, rgb: [0.48, 0.92, 1.0] } },
      ],
    },
    {
      id: 'chest_archmage_emerald', name: '翡翠德鲁伊法袍', slot: 'chest', rarity: 'legendary',
      meshId: 'armor:chest_robe', colors: { base: [0.14, 0.42, 0.28], accent: [0.36, 1.0, 0.64], glow: 0.95 },
      stats: { radiusMul: 0.20, chargeSpeedMul: 0.26, moveSpeedMul: 0.10 },
      desc: '【自定义行为】移动时步步生春，自动令周围烧焦的秃树重新抽出翠绿树冠！',
      behaviors: [
        { trigger: 'onMove', interval: 0.55, action: 'nature_step', params: { radius: 7.5 } },
      ],
    },
    {
      id: 'chest_obsidian_juggernaut', name: '黑曜泰坦战铠', slot: 'chest', rarity: 'mythic',
      meshId: 'armor:chest_plate', colors: { base: [0.16, 0.15, 0.18], accent: [1.0, 0.56, 0.14], glow: 1.0 },
      stats: { dmgMul: 0.24, forceMul: 0.55, windMul: 0.30 },
      desc: '默认行为(太古重甲)：巨额 +55% 物理冲击力，轻松把精英与 Boss 尸体轰飞！',
    },
    {
      id: 'cape_gale_sovereign', name: '飓风王者披风', slot: 'cape', rarity: 'legendary',
      meshId: 'armor:cape_mantle', colors: { base: [0.16, 0.46, 0.56], accent: [0.48, 1.0, 0.88], glow: 0.95 },
      stats: { moveSpeedMul: 0.16, windMul: 0.42, dashSpeedMul: 0.26, castMovePenaltyRed: 0.40, weaponChargePenaltyRed: 0.50 },
      desc: '【灵动施法 & 疾风冲刺】施法蓄力移速惩罚-40%(解锁边走边蓄法术)，武器蓄力惩罚-50%(满速蓄斩)，冲刺爆发13m狂暴气浪！',
      behaviors: [
        { trigger: 'onDash', action: 'dash_nova', params: { elem: 'wind', radius: 13.0, wind: 68, impactForce: 19000, rgb: [0.48, 1.0, 0.88] } },
      ],
    },
    {
      id: 'boots_spellstrider', name: '织法行者长靴', slot: 'boots', rarity: 'legendary',
      meshId: 'armor:boots_winged', colors: { base: [0.16, 0.22, 0.52], accent: [0.58, 0.85, 1.0], glow: 0.95 },
      stats: { moveSpeedMul: 0.16, chargeSpeedMul: 0.20, castMovePenaltyRed: 0.60 },
      desc: '【高速移动施法】大幅减免 60% 施法蓄力移速惩罚，允许灵活走位蓄力高阶法术！',
      behaviors: [],
    },
    {
      id: 'gloves_battle_tempo', name: '战舞狂潮护手', slot: 'gloves', rarity: 'rare',
      meshId: 'armor:gloves_gauntlet', colors: { base: [0.42, 0.26, 0.16], accent: [1.0, 0.76, 0.26], glow: 0.78 },
      stats: { dmgMul: 0.15, chargeSpeedMul: 0.22, weaponChargePenaltyRed: 0.35 },
      desc: '【疾走蓄斩】减免 35% 武器蓄力移速惩罚并提升蓄力速度。',
      behaviors: [],
    },
    {
      id: 'gloves_hellfire_claws', name: '冥火裂爪护手', slot: 'gloves', rarity: 'legendary',
      meshId: 'armor:gloves_claw', colors: { base: [0.22, 0.14, 0.18], accent: [1.0, 0.34, 0.12], glow: 1.0 },
      stats: { dmgMul: 0.24, critChance: 0.14, chargeSpeedMul: 0.22 },
      desc: '【自定义行为】击杀敌人时激发烈焰爆破！',
      behaviors: [
        { trigger: 'onKill', action: 'corpse_explosion', params: { radius: 8.5, impactForce: 22000, dmg: 1.8 } },
      ],
    },
    {
      id: 'offhand_titan_tower', name: '圣殿泰坦塔盾', slot: 'offhand', rarity: 'legendary',
      meshId: 'armor:offhand_tower', colors: { base: [0.68, 0.60, 0.34], accent: [1.0, 0.88, 0.45], glow: 0.95 },
      stats: { forceMul: 0.42, dmgMul: 0.14, radiusMul: 0.10 },
      desc: '【自定义行为】冲刺撞击时产生强力金色圣光冲击波掀翻敌人！',
      behaviors: [
        { trigger: 'onDash', action: 'dash_nova', params: { elem: 'wind', radius: 11.5, wind: 56, impactForce: 21000, rgb: [1.0, 0.86, 0.42] } },
      ],
    },
    {
      id: 'offhand_arcane_tome', name: '星穹悬浮魔导书', slot: 'offhand', rarity: 'mythic',
      meshId: 'armor:offhand_tome', colors: { base: [0.28, 0.16, 0.48], accent: [0.80, 0.56, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.26, radiusMul: 0.22, chargeSpeedMul: 0.30 },
      desc: '【自定义行为】左悬浮旋转魔导书；每次攻击释放自动连锁电弧！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.40, action: 'thunder_arc', params: { range: 13.5, dmg: 1.15, jumps: 4, charged: true } },
      ],
    },
    // --- Droppable Mainhand Weapons (ALL 7 weapon families — unarmed when empty!) ---
    {
      id: 'wpn_starter_sword', name: '精钢长剑', slot: 'mainhand', rarity: 'common',
      weaponKey: 'sword', modId: 'standard', enchantId: 0,
      stats: { dmgMul: 0.08, forceMul: 0.08 },
      desc: '单手长剑 [标准刃]：蓄力释放裂空断岳斩。',
    },
    {
      id: 'wpn_gale_blade', name: '月牙疾风剑', slot: 'mainhand', rarity: 'rare',
      weaponKey: 'sword', modId: 'wave', enchantId: 3,
      stats: { dmgMul: 0.18, windMul: 0.25 },
      desc: '稀有长剑 [延伸剑气·疾风]：普攻飞月牙刃，蓄力三连月牙风暴！',
    },
    {
      id: 'wpn_sunfire_axe', name: '烈阳焚天战斧', slot: 'mainhand', rarity: 'legendary',
      weaponKey: 'axe', modId: 'quake', enchantId: 1,
      stats: { dmgMul: 0.26, forceMul: 0.38 },
      desc: '传奇巨斧 [震地冲击·烈焰]：蓄力三重震岳崩，大幅增强物理击飞与斩木！',
    },
    {
      id: 'wpn_frost_spear', name: '寒霜龙骑长枪', slot: 'mainhand', rarity: 'rare',
      weaponKey: 'spear', modId: 'throw', enchantId: 2,
      stats: { dmgMul: 0.20, radiusMul: 0.14 },
      desc: '稀有长枪 [破风投矛·寒冰]：投掷穿透长枪，蓄力三叉星陨投枪！',
    },
    {
      id: 'wpn_nature_staff', name: '翡翠星陨法杖', slot: 'mainhand', rarity: 'legendary',
      weaponKey: 'staff', modId: 'nova', enchantId: 4,
      stats: { dmgMul: 0.22, radiusMul: 0.22, chargeSpeedMul: 0.20 },
      desc: '传奇法杖 [瞬发新星·自然]：蓄力星陨天罚大法阵 + 复苏草木！',
    },
    {
      id: 'wpn_shadow_daggers', name: '回旋影杀双刃', slot: 'mainhand', rarity: 'rare',
      weaponKey: 'dualblades', modId: 'chakram', enchantId: 3,
      stats: { dmgMul: 0.16, moveSpeedMul: 0.12, critChance: 0.12 },
      desc: '稀有双刀 [旋风飞刃·疾风]：蓄力六刃回旋风暴！',
    },
    {
      id: 'wpn_siege_crossbow', name: '破城连珠重弩', slot: 'mainhand', rarity: 'rare',
      weaponKey: 'crossbow', modId: 'multishot', enchantId: 2,
      stats: { dmgMul: 0.18, critChance: 0.10 },
      desc: '稀有连弩 [五箭散射·寒冰]：蓄力漫天箭雨齐射！',
    },
    {
      id: 'wpn_grenade_cannon', name: '炼金爆破榴弹铳', slot: 'mainhand', rarity: 'legendary',
      weaponKey: 'gun', modId: 'grenade', enchantId: 1,
      stats: { dmgMul: 0.24, forceMul: 0.44 },
      desc: '传奇火铳 [爆破榴弹·烈焰]：蓄力 5 枚弹跳集束高爆榴弹炸飞全场！',
    },
    {
      id: 'wpn_thunder_railgun', name: '雷神轨道火铳', slot: 'mainhand', rarity: 'mythic',
      vfxAura: 'thunder_crown',
      weaponKey: 'gun', modId: 'pierce', enchantId: 5,
      stats: { dmgMul: 0.32, critChance: 0.15, forceMul: 0.30 },
      desc: '【太古神威】太古火铳 [穿甲贯通·雷电]：周身萦绕高压雷环，蓄力 34m 轨道炮，射击高概率引动天雷轰击！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.45, action: 'sky_bolt_proc', params: { chance: 0.45, radius: 5.5, impactForce: 15000, dmg: 2.5 } },
      ],
    },

    // --- 4 Brand-New Legendary & Mythic Themed Sets (with Signature 3D Visual Auras & Special Effects!) ---
    // Set A: 🌋 末日陨星套 (Cataclysm Meteor — Fire/Gravity)
    {
      id: 'chest_cataclysm_plate', name: '灾厄熔核胸甲', slot: 'chest', rarity: 'mythic',
      vfxAura: 'inferno_rings',
      meshId: 'armor:chest_plate', colors: { base: [0.20, 0.08, 0.08], accent: [1.0, 0.34, 0.06], glow: 1.0 },
      stats: { dmgMul: 0.28, forceMul: 0.44, radiusMul: 0.18 },
      desc: '【太古神威 · 末日熔环】周身旋转炽烈熔岩火环；每 2.4 秒向四周爆发熔火脉冲，引燃草木并震飞敌人！',
      behaviors: [
        { trigger: 'onTick', interval: 2.4, action: 'dash_nova', params: { elem: 'fire', radius: 9.5, wind: 36, impactForce: 16500, dmg: 1.6, rgb: [1.0, 0.36, 0.08] } },
      ],
    },
    {
      id: 'shoulders_meteor_pauldrons', name: '陨星灾炎重肩', slot: 'shoulders', rarity: 'legendary',
      vfxAura: 'inferno_rings',
      meshId: 'armor:shoulders_spiked', colors: { base: [0.28, 0.12, 0.10], accent: [1.0, 0.48, 0.12], glow: 1.0 },
      stats: { dmgMul: 0.22, forceMul: 0.38, weaponChargePenaltyRed: 0.28 },
      desc: '【传奇特效 · 陨石天降】周身浮现烈焰火环；蓄力重击命中时 70% 概率额外召唤一颗真实 3D 陨石轰炸目标(42kN)！',
      behaviors: [
        { trigger: 'onAttack', interval: 1.2, action: 'meteor_call', params: { chargedOnly: true, chance: 0.70, radius: 10.5, impactForce: 42000, dmg: 3.4 } },
      ],
    },
    {
      id: 'wpn_cataclysm_greataxe', name: '焚天灭世巨斧', slot: 'mainhand', rarity: 'mythic',
      vfxAura: 'inferno_rings',
      weaponKey: 'axe', modId: 'whirlwind', enchantId: 1,
      stats: { dmgMul: 0.36, forceMul: 0.52, weaponChargePenaltyRed: 0.35 },
      desc: '【太古神威 · 灭世陨火】烈焰旋风战斧，武器蓄力惩罚大幅减免；攻击高概率天降陨石，击杀引爆 30kN 尸爆！',
      behaviors: [
        { trigger: 'onAttack', interval: 1.1, action: 'meteor_call', params: { chance: 0.42, radius: 9.5, impactForce: 38000, dmg: 3.0 } },
        { trigger: 'onKill', action: 'corpse_explosion', params: { radius: 11.0, impactForce: 30000, dmg: 2.8 } },
      ],
    },

    // Set B: ❄️ 永冬冰霜套 (Eternal Winter — Frost/Blizzard)
    {
      id: 'head_frost_lich_crown', name: '永冬巫妖王冠', slot: 'head', rarity: 'mythic',
      vfxAura: 'frost_orbit',
      meshId: 'armor:head_crown', colors: { base: [0.16, 0.34, 0.56], accent: [0.58, 0.96, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.24, radiusMul: 0.24, castMovePenaltyRed: 0.35 },
      desc: '【太古神威 · 永冬环绕】环绕旋转的极寒冰晶星轨；每 2.8 秒释放 360° 暴风雪冰环冻结四周并降雪！',
      behaviors: [
        { trigger: 'onTick', interval: 2.8, action: 'frost_nova_pulse', params: { radius: 11.0, impactForce: 15000, dmg: 1.8 } },
      ],
    },
    {
      id: 'chest_glacier_aegis', name: '极冰圣殿胸铠', slot: 'chest', rarity: 'legendary',
      vfxAura: 'frost_orbit',
      meshId: 'armor:chest_plate', colors: { base: [0.22, 0.44, 0.64], accent: [0.62, 0.96, 1.0], glow: 0.95 },
      stats: { forceMul: 0.30, castMovePenaltyRed: 0.32, moveSpeedMul: 0.12 },
      desc: '【传奇特效 · 冰晶步履】周身晶霜环绕，减免施法移速惩罚；移动时脚下凝结极寒冰霜尾迹！',
      behaviors: [
        { trigger: 'onMove', interval: 0.22, action: 'ice_trail', params: { radius: 2.8, frost: 4.8, snow: 1.8, duration: 0.75 } },
      ],
    },
    {
      id: 'offhand_blizzard_grimoire', name: '暴风雪禁忌法典', slot: 'offhand', rarity: 'mythic',
      vfxAura: 'frost_orbit',
      meshId: 'armor:offhand_tome', colors: { base: [0.12, 0.28, 0.54], accent: [0.52, 0.96, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.26, radiusMul: 0.24, chargeSpeedMul: 0.28, castMovePenaltyRed: 0.45 },
      desc: '【太古神威 · 寒风暴潮】减免巨额施法惩罚；攻击时 55% 概率向前席卷一道极寒冰龙卷！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.95, action: 'mini_tornado_proc', params: { elem: 'ice', chance: 0.55, radius: 7.5, duration: 2.6 } },
      ],
    },

    // Set C: ⚡ 苍穹雷神套 (Skybreaker Tempest — Lightning/Wind)
    {
      id: 'chest_stormlord_raiment', name: '苍穹雷帝战袍', slot: 'chest', rarity: 'mythic',
      vfxAura: 'thunder_crown',
      meshId: 'armor:chest_robe', colors: { base: [0.18, 0.14, 0.36], accent: [0.80, 0.56, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.28, windMul: 0.36, chargeSpeedMul: 0.28, castMovePenaltyRed: 0.35 },
      desc: '【太古神威 · 雷帝电穹】周身跃动高压紫电光环；每 1.5 秒释放 4 跳连锁雷弧，冲刺引爆雷霆风环！',
      behaviors: [
        { trigger: 'onTick', interval: 1.5, action: 'thunder_arc', params: { range: 14.0, dmg: 1.15, jumps: 4, charged: true } },
        { trigger: 'onDash', action: 'dash_nova', params: { elem: 'lightning', radius: 11.5, wind: 54, impactForce: 18000, rgb: [0.80, 0.56, 1.0] } },
      ],
    },
    {
      id: 'boots_thunderstep_greaves', name: '瞬雷疾影战靴', slot: 'boots', rarity: 'mythic',
      vfxAura: 'thunder_crown',
      meshId: 'armor:boots_winged', colors: { base: [0.22, 0.16, 0.42], accent: [0.84, 0.62, 1.0], glow: 1.0 },
      stats: { moveSpeedMul: 0.26, dashSpeedMul: 0.32, weaponChargePenaltyRed: 0.40 },
      desc: '【太古神威 · 三重天雷步】极速移速与冲刺；每次冲刺沿路径连续劈落 3 道高压天雷！',
      behaviors: [
        { trigger: 'onDash', action: 'triple_thunder_dash', params: { radius: 5.0, impactForce: 15000, dmg: 2.2 } },
      ],
    },
    {
      id: 'wpn_tempest_spear', name: '裂空风暴神枪', slot: 'mainhand', rarity: 'legendary',
      vfxAura: 'gale_tempest',
      weaponKey: 'spear', modId: 'flurry', enchantId: 5,
      stats: { dmgMul: 0.26, windMul: 0.42, moveSpeedMul: 0.12 },
      desc: '【传奇特效 · 风暴游龙】周身碧青风旋萦绕；雷电连刺攻击高概率释放游走风龙卷撕裂战场！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.85, action: 'mini_tornado_proc', params: { elem: 'wind', chance: 0.52, radius: 7.2, duration: 2.8 } },
      ],
    },

    // Set D: 🌑 虚空奇点套 (Void Singularity — Gravity/Mobility)
    {
      id: 'head_void_observer', name: '虚空星瞳王冠', slot: 'head', rarity: 'mythic',
      vfxAura: 'void_singularity',
      meshId: 'armor:head_horns', colors: { base: [0.10, 0.08, 0.20], accent: [0.74, 0.36, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.30, critChance: 0.18, radiusMul: 0.22 },
      desc: '【太古神威 · 奇点凝视】周身浮现深紫虚空引力环；攻击时 60% 概率在目标点撕开引力奇点将怪物与箱子吸入！',
      behaviors: [
        { trigger: 'onAttack', interval: 1.3, action: 'singularity_pull', params: { chance: 0.60, radius: 12.0, impactForce: 25000, duration: 2.5 } },
      ],
    },
    {
      id: 'gloves_singularity_gauntlets', name: '奇点引力拳套', slot: 'gloves', rarity: 'mythic',
      vfxAura: 'void_singularity',
      meshId: 'armor:gloves_claw', colors: { base: [0.12, 0.09, 0.22], accent: [0.76, 0.38, 1.0], glow: 1.0 },
      stats: { dmgMul: 0.28, forceMul: 0.48, critChance: 0.16, weaponChargePenaltyRed: 0.40 },
      desc: '【太古神威 · 终焉坍缩】巨额冲击与蓄力移速减免；击杀敌人先产生奇点引力坍缩再引爆强力冲击波！',
      behaviors: [
        { trigger: 'onKill', action: 'singularity_pull', params: { chance: 1.0, radius: 11.5, impactForce: 26000, duration: 1.8 } },
        { trigger: 'onKill', action: 'corpse_explosion', params: { radius: 9.5, impactForce: 24000, dmg: 2.2 } },
      ],
    },
    {
      id: 'cape_astral_shroud', name: '星界幻影斗篷', slot: 'cape', rarity: 'mythic',
      vfxAura: 'void_singularity',
      meshId: 'armor:cape_split', colors: { base: [0.10, 0.08, 0.24], accent: [0.72, 0.44, 1.0], glow: 1.0 },
      stats: { moveSpeedMul: 0.22, dashSpeedMul: 0.30, castMovePenaltyRed: 0.65, weaponChargePenaltyRed: 0.50 },
      desc: '【太古神威 · 星界瞬步】超高施法(-65%)与武器(-50%)蓄力惩罚减免；冲刺在原地留下虚空奇点漩涡牵引追兵！',
      behaviors: [
        { trigger: 'onDash', action: 'void_echo_dash', params: { radius: 11.5, impactForce: 24000 } },
      ],
    },

    // --- Extra Common / Magic / Rare Progression Templates (Rich Drop Variety!) ---
    {
      id: 'head_scout_hood', name: '林地斥候兜帽', slot: 'head', rarity: 'magic',
      meshId: 'armor:head_hood', colors: { base: [0.22, 0.38, 0.26], accent: [0.58, 0.94, 0.52], glow: 0.35 },
      stats: { moveSpeedMul: 0.10, critChance: 0.08, castMovePenaltyRed: 0.18 },
      desc: '轻盈斥候兜帽：小幅提升暴击并略微减免施法移速惩罚。',
    },
    {
      id: 'shoulders_ranger_pads', name: '轻风游侠护肩', slot: 'shoulders', rarity: 'magic',
      meshId: 'armor:shoulders_plate', colors: { base: [0.36, 0.30, 0.22], accent: [0.55, 0.90, 0.72], glow: 0.35 },
      stats: { windMul: 0.18, chargeSpeedMul: 0.12, weaponChargePenaltyRed: 0.18 },
      desc: '轻装游侠肩垫：提升蓄力效率并略减武器蓄力移速惩罚。',
    },
    {
      id: 'chest_scale_mail', name: '银鳞战甲', slot: 'chest', rarity: 'rare',
      meshId: 'armor:chest_tunic', colors: { base: [0.46, 0.52, 0.60], accent: [0.52, 0.88, 1.0], glow: 0.60 },
      stats: { dmgMul: 0.14, forceMul: 0.22, moveSpeedMul: 0.08 },
      desc: '稀有银鳞甲：兼顾冲击力与机动性的均衡胸甲。',
    },
    {
      id: 'boots_traveler_striders', name: '旅者疾行皮靴', slot: 'boots', rarity: 'magic',
      meshId: 'armor:boots_leather', colors: { base: [0.38, 0.26, 0.18], accent: [0.95, 0.80, 0.42], glow: 0.30 },
      stats: { moveSpeedMul: 0.16, castMovePenaltyRed: 0.22 },
      desc: '轻便旅行靴：提升移速并轻微减免施法蓄力时的移速惩罚。',
    },
    {
      id: 'offhand_oak_buckler', name: '古橡符文小盾', slot: 'offhand', rarity: 'common',
      meshId: 'armor:offhand_shield', colors: { base: [0.44, 0.30, 0.18], accent: [0.42, 0.92, 0.58], glow: 0.35 },
      stats: { forceMul: 0.14, radiusMul: 0.08 },
      desc: '木质小圆盾：轻巧顺手，小幅增强范围与物理推力。',
    },
  ];

  // ===================== Right-Skewed Stat Roller (Higher values are exponentially rarer!) =====================
  // Skew exponent per rarity: higher exponent => harder to hit top of range!
  const ROLL_SKEW = { common: 2.5, magic: 2.35, rare: 2.15, legendary: 1.85, mythic: 1.55 };

  function rollSkewed(min, max, rKey = 'common') {
    const exp = ROLL_SKEW[rKey] || 2.2;
    const t = Math.pow(Math.random(), exp); // 0..1 strongly skewed toward lower values; near-1.0 is genuinely rare!
    const raw = min + (max - min) * t;
    const value = +raw.toFixed(2);
    const span = Math.max(0.0001, max - min);
    const pct = Math.min(100, Math.max(0, Math.round(((value - min) / span) * 100)));
    const grade = pct >= 97 ? '✦满值' : pct >= 84 ? '★极品' : pct >= 60 ? '优良' : '';
    return { value, min: +min.toFixed(2), max: +max.toFixed(2), pct, grade };
  }

  // Fallback bonus Legendary / Mythic Powers + 3D Auras when any template drops as Orange or Red!
  const FALLBACK_LEGENDARY_POWERS = [
    { aura: 'inferno_rings', label: '【传奇烈焰光环】攻击 45% 概率召唤 3D 陨石坠击(34kN)！', behavior: { trigger: 'onAttack', interval: 1.3, action: 'meteor_call', params: { chance: 0.45, radius: 9.0, impactForce: 34000, dmg: 2.8 } } },
    { aura: 'thunder_crown', label: '【传奇雷霆光环】攻击 42% 概率劈落高压天雷连锁跳转！', behavior: { trigger: 'onAttack', interval: 0.75, action: 'sky_bolt_proc', params: { chance: 0.42, radius: 5.0, impactForce: 13500, dmg: 2.2 } } },
    { aura: 'frost_orbit',   label: '【传奇霜晶星环】每 3.0 秒释放 360° 极寒冰环冻结四周！', behavior: { trigger: 'onTick', interval: 3.0, action: 'frost_nova_pulse', params: { radius: 9.5, impactForce: 13000, dmg: 1.5 } } },
    { aura: 'gale_tempest',  label: '【传奇飓风漩涡】攻击 48% 概率释放游走风龙卷！', behavior: { trigger: 'onAttack', interval: 1.0, action: 'mini_tornado_proc', params: { elem: 'wind', chance: 0.48, radius: 6.8, duration: 2.4 } } },
    { aura: 'void_singularity', label: '【太古虚空引力】击杀敌人撕开奇点引力井聚怪并爆破！', behavior: { trigger: 'onKill', action: 'singularity_pull', params: { chance: 1.0, radius: 10.5, impactForce: 22000, duration: 2.0 } } },
    { aura: 'solar_halo',    label: '【传奇圣阳冲击】冲刺释放 11m 耀金气浪掀翻全场！', behavior: { trigger: 'onDash', action: 'dash_nova', params: { elem: 'fire', radius: 11.0, wind: 52, impactForce: 18000, rgb: [1.0, 0.82, 0.32] } } },
  ];

  // Auto-infer signature 3D aura for existing legendary/mythic templates without explicit vfxAura
  function inferVfxAura(tpl, rKey) {
    if (rKey !== 'legendary' && rKey !== 'mythic') return null;
    if (tpl.vfxAura) return tpl.vfxAura;
    const text = `${tpl.id} ${tpl.name} ${tpl.desc || ''}`;
    if (/flame|fire|demon|hell|sun|lava|grenade|meteor|cataclysm/.test(text)) return 'inferno_rings';
    if (/storm|thunder|railgun|lightning|arcane/.test(text)) return 'thunder_crown';
    if (/frost|ice|glacier|blizzard/.test(text)) return 'frost_orbit';
    if (/void|singularity|astral/.test(text)) return 'void_singularity';
    if (/gale|wind|emerald|nature|tempest|spellstrider/.test(text)) return 'gale_tempest';
    return 'solar_halo';
  }

  // ===================== Attribute Stones (5 Rarities — Socketed into 5 Equipped Spell Slots!) =====================
  const STONE_POWER_MUL = { common: 1.00, magic: 1.15, rare: 1.32, legendary: 1.55, mythic: 1.85 };
  const STONE_BONUS_POOL = ['chain_lightning', 'mini_tornado', 'corpse_blast', 'fire_ring', 'frost_ring', 'gravity_pull', 'sky_bolt', 'nature_regrow'];

  function createAttributeStone(elemId = 'fire', rarity = 'common') {
    const rar = RARITIES[rarity] || RARITIES.common;
    const elems = WF.Skills?.elements || [
      { id: 'wind', name: '风', icon: '💨', color: '#7be3ff', rgb: [0.48, 0.90, 1.0] },
      { id: 'fire', name: '火', icon: '🔥', color: '#ff6a33', rgb: [1.0, 0.40, 0.12] },
      { id: 'ice', name: '冰', icon: '❄️', color: '#6be4ff', rgb: [0.42, 0.90, 1.0] },
      { id: 'water', name: '水', icon: '💧', color: '#3eb8ff', rgb: [0.26, 0.76, 1.0] },
      { id: 'snow', name: '雪', icon: '🌨️', color: '#e2f6ff', rgb: [0.88, 0.96, 1.0] },
      { id: 'lightning', name: '雷', icon: '⚡', color: '#c882ff', rgb: [0.78, 0.56, 1.0] },
    ];
    const el = elems.find((e) => e.id === elemId) || elems[0];
    const baseMul = STONE_POWER_MUL[rarity] || 1.0;
    const loMul = +(baseMul * 0.90).toFixed(2);
    const hiMul = +(baseMul * 1.16).toFixed(2);
    const mulRoll = rollSkewed(loMul, hiMul, rarity);
    const powerMul = mulRoll.value;
    const bonusEffects = [];
    const bonusCount = rarity === 'mythic' ? 2 : rarity === 'legendary' ? 1 : 0;
    for (let i = 0; i < bonusCount; i++) {
      const pick = STONE_BONUS_POOL[Math.floor(Math.random() * STONE_BONUS_POOL.length)];
      if (!bonusEffects.includes(pick)) bonusEffects.push(pick);
    }
    const fxNames = bonusEffects.map((id) => WF.Skills?.extraEffectDefs?.find((d) => d.id === id)?.name || id);
    return {
      uid: nextUid++,
      kind: 'stone',
      elemId: el.id,
      elemName: el.name,
      elemIcon: el.icon,
      elemColor: el.color,
      elemRgb: el.rgb,
      rarity,
      rarityName: rar.name,
      powerMul,
      powerRoll: mulRoll,
      bonusEffects,
      name: `${el.icon} ${rar.name}·${el.name}之属性石`,
      desc: `镶嵌至法术槽赋予【${el.name}】属性 · 威力 ×${powerMul.toFixed(2)} [${loMul.toFixed(2)}–${hiMul.toFixed(2)}]${mulRoll.grade ? ` ${mulRoll.grade}` : ''}${fxNames.length ? ` · 附带 ${fxNames.join(' + ')}` : ''}`,
    };
  }

  function rollRandomStone(tier = 'minion', forceRarity = null) {
    let rKey = forceRarity;
    if (!rKey) {
      const r = Math.random();
      if (tier === 'boss')       rKey = r < 0.30 ? 'mythic' : r < 0.85 ? 'legendary' : 'rare';
      else if (tier === 'elite') rKey = r < 0.08 ? 'mythic' : r < 0.36 ? 'legendary' : r < 0.78 ? 'rare' : 'magic';
      else                       rKey = r < 0.03 ? 'legendary' : r < 0.18 ? 'rare' : r < 0.58 ? 'magic' : 'common';
    }
    const elems = WF.Skills?.elements || [{ id: 'wind' }, { id: 'fire' }, { id: 'ice' }, { id: 'water' }, { id: 'snow' }, { id: 'lightning' }];
    const el = elems[Math.floor(Math.random() * elems.length)];
    return createAttributeStone(el.id, rKey);
  }

  // ===================== Runtime Equipment & Inventory State =====================
  let nextUid = 1;
  const equipped = {
    head: null, shoulders: null, chest: null, cape: null,
    gloves: null, boots: null, mainhand: null, offhand: null,
  };
  const inventory = [];
  const _behaviorTimers = new Map(); // `${itemUid}:${idx}` -> cooldown remaining

  // ===================== Phase 1: 4 Theme Set Bonuses (2-Piece & 4-Piece) + Salvage/Reforge Forge =====================
  const SETS = {
    set_cataclysm: {
      id: 'set_cataclysm', name: '🌋 末日陨星套', color: '#ff6b35',
      members: ['chest_cataclysm_plate', 'shoulders_meteor_pauldrons', 'wpn_cataclysm_greataxe', 'boots_flame_walker', 'head_demon_horns', 'gloves_hellfire_claws', 'wpn_sunfire_axe', 'wpn_grenade_cannon'],
      bonus2: { label: '2件：+25% 伤害 · +35% 物理击飞冲击力', stats: { dmgMul: 0.25, forceMul: 0.35 } },
      bonus4: {
        label: '4件：+25% 蓄力速度 · 攻击高概率天降 3D 陨石(45kN) + 击杀引爆 32kN 尸爆',
        stats: { chargeSpeedMul: 0.25 },
        behaviors: [
          { trigger: 'onAttack', interval: 0.9, action: 'meteor_call', params: { chance: 0.62, radius: 11.0, impactForce: 45000, dmg: 3.6 } },
          { trigger: 'onKill', action: 'corpse_explosion', params: { radius: 11.5, impactForce: 32000, dmg: 3.0 } },
        ],
      },
    },
    set_winter: {
      id: 'set_winter', name: '❄️ 永冬冰霜套', color: '#64e6ff',
      members: ['head_frost_lich_crown', 'chest_glacier_aegis', 'offhand_blizzard_grimoire', 'shoulders_glacier_crystal', 'wpn_frost_spear', 'wpn_siege_crossbow'],
      bonus2: { label: '2件：施法移速惩罚 -25% · +20% 范围', stats: { castMovePenaltyRed: 0.25, radiusMul: 0.20 } },
      bonus4: {
        label: '4件：+30% 蓄力速度 · 每 2.2 秒释放 12m 暴风雪极寒新星冻结降雪',
        stats: { chargeSpeedMul: 0.30 },
        behaviors: [
          { trigger: 'onTick', interval: 2.2, action: 'frost_nova_pulse', params: { radius: 12.0, impactForce: 17000, dmg: 2.2 } },
        ],
      },
    },
    set_stormlord: {
      id: 'set_stormlord', name: '⚡ 苍穹雷神套', color: '#c484ff',
      members: ['chest_stormlord_raiment', 'boots_thunderstep_greaves', 'wpn_tempest_spear', 'head_storm_crown', 'shoulders_thunder_spikes', 'wpn_thunder_railgun', 'cape_gale_sovereign', 'wpn_gale_blade'],
      bonus2: { label: '2件：+18% 移速 · +35% 风压 · +20% 冲刺速度', stats: { moveSpeedMul: 0.18, windMul: 0.35, dashSpeedMul: 0.20 } },
      bonus4: {
        label: '4件：+18% 暴击 · 施法惩罚 -30% · 每 1.2 秒 5 跳连锁雷弧 + 冲刺三道天雷',
        stats: { critChance: 0.18, castMovePenaltyRed: 0.30 },
        behaviors: [
          { trigger: 'onTick', interval: 1.2, action: 'thunder_arc', params: { range: 15.0, dmg: 1.35, jumps: 5, charged: true } },
          { trigger: 'onDash', action: 'triple_thunder_dash', params: { radius: 5.5, impactForce: 16500, dmg: 2.5 } },
        ],
      },
    },
    set_void: {
      id: 'set_void', name: '🌑 虚空奇点套', color: '#d85eff',
      members: ['head_void_observer', 'gloves_singularity_gauntlets', 'cape_astral_shroud', 'offhand_arcane_tome', 'boots_spellstrider'],
      bonus2: { label: '2件：+14% 暴击 · 武器蓄力惩罚 -30%', stats: { critChance: 0.14, weaponChargePenaltyRed: 0.30 } },
      bonus4: {
        label: '4件：+35% 伤害 · 施法惩罚 -40% · 攻击/冲刺撕开 13m 奇点引力井聚怪坍缩',
        stats: { dmgMul: 0.35, castMovePenaltyRed: 0.40 },
        behaviors: [
          { trigger: 'onAttack', interval: 1.1, action: 'singularity_pull', params: { chance: 0.72, radius: 13.0, impactForce: 30000, duration: 2.6 } },
          { trigger: 'onDash', action: 'void_echo_dash', params: { radius: 12.5, impactForce: 28000 } },
        ],
      },
    },
  };

  function resolveSetId(tplId) {
    for (const sid in SETS) {
      if (SETS[sid].members.includes(tplId)) return sid;
    }
    return null;
  }

  // ===================== Dedicated Resource & Currency Vault (Separated from 48-slot Gear Bag!) =====================
  const RESOURCE_DEFS = [
    // Currencies
    { key: 'gold',         cat: 'currency', icon: '🪙', name: '帝国王冠币', color: '#ffd859', source: '击杀怪物、开启宝箱与任务赏金；用于宝石合成、重铸与领地建造' },
    { key: 'marks',        cat: 'currency', icon: '💠', name: '灵能徽记',   color: '#80d4ff', source: '击杀精英/Boss、净化魔导裂隙；用于魔导学院学习高阶法术' },
    // Natural & GPU-Simulated Ecological Resources
    { key: 'timber',       cat: 'natural',  icon: '🪵', name: '原木',       color: '#d4a36a', source: '砍倒或吹断活树产生 GPU 物理滚木，靠近自动拾取' },
    { key: 'charcoal',     cat: 'natural',  icon: '⬛', name: '焦炭',       color: '#ff8e52', source: '击倒烧焦的树木（焦木）或燃烧滚木后靠近拾取，用于锻炉与炼金燃料' },
    { key: 'frostCrystal', cat: 'natural',  icon: '❄️', name: '冰霜结晶',   color: '#6ce8ff', source: '击倒冰冻树木或极寒雪原木料拾取，用于寒冰附魔与机甲冷却核心' },
    // Warhammer Tech & Arcane Industrial Materials
    { key: 'scrap',        cat: 'tech',     icon: '⚙️', name: '机魂碎片',   color: '#b8c8e0', source: '分解装备、击杀机械单位与拆解陨落泰坦残骸；用于重铸与打孔' },
    { key: 'dust',         cat: 'tech',     icon: '✨', name: '奥术尘埃',   color: '#d49cff', source: '分解装备、开采魔导晶矿脉与巨兽遗骸；用于重铸与附魔' },
    { key: 'ceramite',     cat: 'tech',     icon: '🔩', name: '陶钢装甲板', color: '#78b0e8', source: '击毁无畏机甲/铸造泰坦与泰坦残骸；用于玩家机甲拼装与铸造所升级' },
    { key: 'marrow',       cat: 'tech',     icon: '🦴', name: '古兽骨髓晶', color: '#5effb8', source: '开采远古巨兽遗骸与击杀巨兽 Boss；用于魔导学院与高阶奥术核心' },
  ];

  const materials = {
    gold: 350, marks: 20,
    timber: 10, charcoal: 6, frostCrystal: 4,
    scrap: 65, dust: 45, ceramite: 12, marrow: 4,
  };
  function addResources(delta) {
    if (!delta) return;
    let changed = false;
    for (const k in delta) {
      const v = delta[k];
      if (typeof v === 'number' && v !== 0 && k in materials) {
        materials[k] = Math.max(0, Math.round(materials[k] + v));
        changed = true;
      }
    }
    if (changed) WF.EventBus?.emit('inventory:changed', { inventory, materials });
  }
  const SALVAGE_YIELD = {
    common:    { scrap: 6,   dust: 4   },
    magic:     { scrap: 14,  dust: 10  },
    rare:      { scrap: 28,  dust: 20  },
    legendary: { scrap: 60,  dust: 48  },
    mythic:    { scrap: 120, dust: 100 },
  };
  let activeSets = []; // Cached [{ set, count, has2, has4 }]
  let activeSetBehaviors = []; // Cached active 4-piece set behaviors

  // Cached aggregated Hero Stats (recomputed ONLY on equip/unequip — ZERO per-frame allocation!)
  const stats = {
    dmgMul: 1.0,
    forceMul: 1.0,
    windMul: 1.0,
    radiusMul: 1.0,
    moveSpeedMul: 1.0,
    chargeSpeedMul: 1.0,
    critChance: 0.08,
    dashSpeedMul: 1.0,
    castMovePenaltyRed: 0.0,
    weaponChargePenaltyRed: 0.0,
    pickupRadiusMul: 0.0,
  };

  function recomputeStats() {
    stats.dmgMul = 1.0;
    stats.forceMul = 1.0;
    stats.windMul = 1.0;
    stats.radiusMul = 1.0;
    stats.moveSpeedMul = 1.0;
    stats.chargeSpeedMul = 1.0;
    stats.critChance = 0.08;
    stats.dashSpeedMul = 1.0;
    stats.castMovePenaltyRed = 0.0;
    stats.weaponChargePenaltyRed = 0.0;
    stats.pickupRadiusMul = 0.0;

    for (const sl of SLOTS) {
      const it = equipped[sl.id];
      if (!it) continue;
      const addMap = (m) => {
        if (!m) return;
        for (const k in m) {
          if (k in stats) stats[k] += m[k];
        }
      };
      addMap(it.stats);
      if (Array.isArray(it.affixes)) {
        for (let i = 0; i < it.affixes.length; i++) {
          const af = it.affixes[i];
          if (af.key in stats) stats[af.key] += af.value;
        }
      }
      // Aggregate all socketed Weapon Gems!
      if (Array.isArray(it.sockets)) {
        for (let gi = 0; gi < it.sockets.length; gi++) {
          const gem = it.sockets[gi];
          if (!gem || !Array.isArray(gem.affixes)) continue;
          for (let ai = 0; ai < gem.affixes.length; ai++) {
            const af = gem.affixes[ai];
            if (af.key in stats) stats[af.key] += af.value;
          }
        }
      }
    }

    // Recompute Active 2-Piece & 4-Piece Set Bonuses (ZERO per-frame allocation!)
    const setCounts = {};
    for (const sl of SLOTS) {
      const it = equipped[sl.id];
      const sid = it?.setId || (it?.templateId ? resolveSetId(it.templateId) : null);
      if (sid) setCounts[sid] = (setCounts[sid] || 0) + 1;
    }
    activeSets = [];
    activeSetBehaviors = [];
    for (const sid in setCounts) {
      const def = SETS[sid];
      if (!def) continue;
      const cnt = setCounts[sid];
      const has2 = cnt >= 2;
      const has4 = cnt >= 4;
      activeSets.push({ id: sid, set: def, count: cnt, has2, has4 });
      if (has2 && def.bonus2?.stats) {
        for (const k in def.bonus2.stats) if (k in stats) stats[k] += def.bonus2.stats[k];
      }
      if (has4 && def.bonus4?.stats) {
        for (const k in def.bonus4.stats) if (k in stats) stats[k] += def.bonus4.stats[k];
      }
      if (has4 && Array.isArray(def.bonus4?.behaviors)) {
        for (let bi = 0; bi < def.bonus4.behaviors.length; bi++) {
          activeSetBehaviors.push({ key: `set:${sid}:${bi}`, behavior: def.bonus4.behaviors[bi] });
        }
      }
    }

    WF.EventBus?.emit('equip:changed', { equipped, stats, activeSets });
  }

  function instantiateItem(template, forceRarity = null, opts = {}) {
    const rKey = forceRarity || template.rarity || 'common';
    const rar = RARITIES[rKey] || RARITIES.common;
    const nAffix = rar.affixMin + Math.floor(Math.random() * (rar.affixMax - rar.affixMin + 1));
    const used = new Set();
    const affixes = [];
    const statScale = rar.statMul / 1.15;

    // 1. Roll Random Affixes using Modular AffixRegistry + Mod Filters + Right-Skewed Power-Law!
    const eligiblePool = AffixRegistry.getEligible({ slot: template.slot, rarity: rKey, template });
    for (let i = 0; i < nAffix; i++) {
      const remaining = eligiblePool.filter((a) => !used.has(a.key));
      const cand = AffixRegistry.pickWeighted(remaining);
      if (!cand) break;
      used.add(cand.key);
      const lo = cand.min * (0.78 + 0.14 * statScale);
      const hi = cand.max * Math.max(0.92, statScale);
      const rolled = rollSkewed(lo, hi, rKey);
      affixes.push({
        id: cand.id,
        key: cand.key,
        value: rolled.value,
        min: rolled.min,
        max: rolled.max,
        pct: rolled.pct,
        grade: rolled.grade,
        text: cand.fmt(rolled.value),
      });
    }

    // 2. Roll Template Base Stats within Per-Template Fluctuation Range (respects blocked affixes? Base template stats stay intact unless filtered by mods!)
    const scaledStats = {};
    const rolledStats = [];
    const tplScale = 0.85 + 0.15 * rar.statMul;
    if (template.stats) {
      for (const k in template.stats) {
        const spec = template.stats[k];
        const lo = Array.isArray(spec) ? spec[0] * tplScale : spec * 0.68 * tplScale;
        const hi = Array.isArray(spec) ? spec[1] * tplScale : spec * 1.32 * tplScale;
        const rolled = rollSkewed(lo, hi, rKey);
        scaledStats[k] = rolled.value;
        const afDef = AffixRegistry.get(k);
        rolledStats.push({
          key: k,
          value: rolled.value,
          min: rolled.min,
          max: rolled.max,
          pct: rolled.pct,
          grade: rolled.grade,
          text: afDef ? afDef.fmt(rolled.value) : `${k} +${Math.round(rolled.value * 100)}%`,
        });
      }
    }

    // 3. Signature Legendary (Orange) & Mythic (Red) Equipment Effects + 3D Visual Auras!
    const behaviors = Array.isArray(template.behaviors)
      ? template.behaviors.map((b) => ({ ...b, params: { ...(b.params || {}) } }))
      : [];
    let vfxAura = inferVfxAura(template, rKey);
    let desc = template.desc || '';
    if ((rKey === 'legendary' || rKey === 'mythic') && behaviors.length === 0) {
      const bonus = FALLBACK_LEGENDARY_POWERS[Math.floor(Math.random() * FALLBACK_LEGENDARY_POWERS.length)];
      behaviors.push({ ...bonus.behavior, params: { ...bonus.behavior.params } });
      if (!vfxAura) vfxAura = bonus.aura;
      desc = desc ? `${desc} ${bonus.label}` : bonus.label;
    }

    // 4. Universal Gear Gem Sockets (ALL 8 equipment slots roll 0..3 sockets!) & Weapon Innate Attack-Mode Implicit
    const isWeapon = template.slot === 'mainhand' && !!template.weaponKey;
    const socketCount = opts.forceSockets !== undefined
      ? Math.min(3, Math.max(0, opts.forceSockets))
      : rollWeaponSocketCount(rKey);
    const sockets = Array.from({ length: socketCount }, () => null);
    let resolvedModId = template.modId || null;
    let implicitMode = null;
    if (isWeapon) {
      const wMods = WF.Weapons?.catalog?.[template.weaponKey]?.mods || [];
      if (wMods.length > 0) {
        if (rKey !== 'legendary' && rKey !== 'mythic' && !opts.lockTemplateMode) {
          // Non-unique weapons randomly roll one of that weapon's 3 attack modes as an innate implicit!
          const rolledMode = wMods[Math.floor(Math.random() * wMods.length)];
          resolvedModId = rolledMode.id;
          implicitMode = { id: rolledMode.id, name: rolledMode.name, desc: rolledMode.desc, chargeName: rolledMode.chargeName, chargeDesc: rolledMode.chargeDesc };
        } else {
          const found = wMods.find((m) => m.id === resolvedModId) || wMods[0];
          resolvedModId = found.id;
          implicitMode = { id: found.id, name: found.name, desc: found.desc, chargeName: found.chargeName, chargeDesc: found.chargeDesc };
        }
      }
    }

    // Compute overall item roll perfection score (0..100%)
    const allRolls = [...rolledStats, ...affixes];
    const rollScore = allRolls.length > 0
      ? Math.round(allRolls.reduce((s, r) => s + r.pct, 0) / allRolls.length)
      : 50;

    return {
      uid: nextUid++,
      kind: 'gear',
      templateId: template.id,
      setId: template.setId || resolveSetId(template.id),
      name: template.name,
      slot: template.slot,
      rarity: rKey,
      vfxAura,
      rollScore,
      meshId: template.meshId || null,
      weaponKey: template.weaponKey || null,
      modId: resolvedModId,
      implicitMode,
      enchantId: template.enchantId !== undefined ? template.enchantId : 0,
      canEnchant: isWeapon && rKey !== 'legendary' && rKey !== 'mythic',
      socketCount,
      sockets,
      colors: template.colors ? {
        base: template.colors.base.slice(),
        accent: template.colors.accent.slice(),
        glow: Math.max(template.colors.glow || 0.5, rKey === 'mythic' ? 1.0 : rKey === 'legendary' ? 0.92 : 0),
      } : null,
      stats: scaledStats,
      rolledStats,
      affixes,
      desc,
      behaviors,
    };
  }

  function rollRandomItem(tier = 'minion', forceRarity = null) {
    // 22% Attribute Stones (for 5-slot Spellbook), 18% Weapon Gems (for 0-3 Weapon Sockets), 60% Gear (Armor + 7 Weapon types)
    const kindRoll = Math.random();
    if (kindRoll < 0.22) return rollRandomStone(tier, forceRarity);
    if (kindRoll < 0.40) return rollRandomGem(tier, forceRarity);
    let rKey = forceRarity;
    if (!rKey) {
      const r = Math.random();
      if (tier === 'boss')       rKey = r < 0.28 ? 'mythic' : r < 0.85 ? 'legendary' : 'rare';
      else if (tier === 'elite') rKey = r < 0.06 ? 'mythic' : r < 0.34 ? 'legendary' : r < 0.78 ? 'rare' : 'magic';
      else                       rKey = r < 0.02 ? 'legendary' : r < 0.16 ? 'rare' : r < 0.56 ? 'magic' : 'common';
    }
    let pool = TEMPLATES;
    if (rKey === 'legendary' || rKey === 'mythic') {
      const hi = TEMPLATES.filter((t) => t.rarity === 'legendary' || t.rarity === 'mythic' || (t.behaviors && t.behaviors.length > 0));
      if (hi.length > 0) pool = hi;
    } else if (rKey === 'common') {
      const lo = TEMPLATES.filter((t) => !t.behaviors || t.behaviors.length === 0);
      if (lo.length > 0) pool = lo;
    }
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    return instantiateItem(tpl, rKey);
  }

  function addToInventory(item) {
    if (!item) return;
    if (inventory.length >= 48) inventory.shift();
    inventory.push(item);
    WF.EventBus?.emit('inventory:changed', { inventory });
  }

  function discardItem(uid) {
    const idx = inventory.findIndex((it) => it.uid === uid);
    if (idx < 0) return false;
    inventory.splice(idx, 1);
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function equipItem(uid, host) {
    const idx = inventory.findIndex((it) => it.uid === uid);
    if (idx < 0) return false;
    const item = inventory[idx];
    if (item.kind === 'stone' || item.kind === 'gem') return false;
    const prev = equipped[item.slot];
    inventory.splice(idx, 1);
    if (prev) inventory.push(prev);
    equipped[item.slot] = item;
    recomputeStats();
    if (item.slot === 'mainhand' && host?.syncWeaponFromEquip) {
      host.syncWeaponFromEquip(item);
    }
    triggerHook('onEquip', { item }, host);
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function unequipSlot(slot, host) {
    const prev = equipped[slot];
    if (!prev) return false;
    equipped[slot] = null;
    inventory.push(prev);
    recomputeStats();
    if (slot === 'mainhand' && host?.syncWeaponFromEquip) {
      host.syncWeaponFromEquip(null);
    }
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  // ===================== Universal Gear Gem Socketing (ALL 8 Slots) & Below-Orange Weapon Enchanting =====================
  function resolveGearItem(itemOrUid) {
    if (!itemOrUid) return equipped.mainhand || null;
    if (typeof itemOrUid === 'object') return itemOrUid;
    for (const sl of SLOTS) if (equipped[sl.id]?.uid === itemOrUid) return equipped[sl.id];
    return inventory.find((it) => it.uid === itemOrUid) || null;
  }

  function setWeaponMode(itemOrUid, modId, host) {
    const wpn = resolveGearItem(itemOrUid);
    if (!wpn || !wpn.weaponKey) return false;
    const cat = WF.Weapons?.catalog?.[wpn.weaponKey];
    if (!cat || !cat.mods?.some((m) => m.id === modId)) return false;
    wpn.modId = modId;
    if (equipped.mainhand === wpn && host?.syncWeaponFromEquip) host.syncWeaponFromEquip(wpn);
    WF.EventBus?.emit('equip:changed', { equipped, stats });
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function enchantWeapon(itemOrUid, enchantId, host) {
    const wpn = resolveGearItem(itemOrUid);
    if (!wpn || !wpn.weaponKey) return false;
    // Only non-Orange/non-Red weapons (common/magic/rare) can be freely enchanted!
    if (wpn.rarity === 'legendary' || wpn.rarity === 'mythic') return false;
    const enchList = WF.Weapons?.enchants || [];
    const eid = Math.max(0, Math.min(enchList.length - 1, enchantId | 0));
    wpn.enchantId = eid;
    if (equipped.mainhand === wpn && host?.syncWeaponFromEquip) host.syncWeaponFromEquip(wpn);
    WF.EventBus?.emit('equip:changed', { equipped, stats });
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function socketWeaponGem(itemOrUid, socketIdx, gemUid, host) {
    const gear = resolveGearItem(itemOrUid);
    if (!gear || gear.kind !== 'gear' || !Array.isArray(gear.sockets) || socketIdx < 0 || socketIdx >= gear.sockets.length) return false;
    const gIdx = inventory.findIndex((it) => it.uid === gemUid && it.kind === 'gem');
    if (gIdx < 0) return false;
    const gem = inventory[gIdx];
    inventory.splice(gIdx, 1);
    const prev = gear.sockets[socketIdx];
    if (prev) inventory.push(prev);
    gear.sockets[socketIdx] = gem;
    recomputeStats();
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function unsocketWeaponGem(itemOrUid, socketIdx, host) {
    const gear = resolveGearItem(itemOrUid);
    if (!gear || gear.kind !== 'gear' || !Array.isArray(gear.sockets) || socketIdx < 0 || socketIdx >= gear.sockets.length) return false;
    const prev = gear.sockets[socketIdx];
    if (!prev) return false;
    gear.sockets[socketIdx] = null;
    inventory.push(prev);
    recomputeStats();
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  // ===================== Phase 1 Forge: Salvage -> Materials -> Lock & Reforge / Socket Punch / Gem Upgrade =====================
  function findAnyItem(itemOrUid) {
    if (!itemOrUid) return null;
    if (typeof itemOrUid === 'object') return itemOrUid;
    for (const sl of SLOTS) if (equipped[sl.id]?.uid === itemOrUid) return equipped[sl.id];
    return inventory.find((it) => it.uid === itemOrUid) || null;
  }

  function salvageItem(uid) {
    const idx = inventory.findIndex((it) => it.uid === uid);
    if (idx < 0) return null;
    const it = inventory[idx];
    const y = SALVAGE_YIELD[it.rarity] || SALVAGE_YIELD.common;
    inventory.splice(idx, 1);
    materials.scrap += y.scrap;
    materials.dust += y.dust;
    WF.EventBus?.emit('inventory:changed', { inventory, materials });
    return { item: it, scrap: y.scrap, dust: y.dust };
  }

  function salvageByUids(uids) {
    const set = new Set(uids || []);
    let count = 0, scrap = 0, dust = 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      const it = inventory[i];
      if (!set.has(it.uid)) continue;
      const y = SALVAGE_YIELD[it.rarity] || SALVAGE_YIELD.common;
      inventory.splice(i, 1);
      scrap += y.scrap; dust += y.dust; count++;
    }
    if (count > 0) {
      materials.scrap += scrap; materials.dust += dust;
      WF.EventBus?.emit('inventory:changed', { inventory, materials });
    }
    return { count, scrap, dust };
  }

  function salvageLowTier() {
    const uids = inventory.filter((it) => it.rarity === 'common' || it.rarity === 'magic').map((it) => it.uid);
    return salvageByUids(uids);
  }

  function reforgeItemAffixes(itemOrUid, lockedIdx = -1) {
    const it = findAnyItem(itemOrUid);
    if (!it || it.kind !== 'gear' || !Array.isArray(it.affixes) || it.affixes.length === 0) {
      return { ok: false, msg: '该装备无随机词条可重铸' };
    }
    const costScrap = 15, costDust = 10;
    if (materials.scrap < costScrap || materials.dust < costDust) {
      return { ok: false, msg: `材料不足（需 ⚙️${costScrap} 碎片 + ✨${costDust} 尘埃）` };
    }
    const rar = RARITIES[it.rarity] || RARITIES.common;
    const statScale = rar.statMul / 1.15;
    const eligiblePool = AffixRegistry.getEligible({ slot: it.slot, rarity: it.rarity });
    if (eligiblePool.length === 0) return { ok: false, msg: '所有词条均被过滤屏蔽，请先放开至少 1 条词条' };

    materials.scrap -= costScrap;
    materials.dust -= costDust;

    const locked = (lockedIdx >= 0 && lockedIdx < it.affixes.length) ? it.affixes[lockedIdx] : null;
    const used = new Set(locked ? [locked.key] : []);
    const nextAffixes = [];
    for (let i = 0; i < it.affixes.length; i++) {
      if (locked && i === lockedIdx) {
        nextAffixes.push({ ...locked, locked: true });
        continue;
      }
      const rem = eligiblePool.filter((a) => !used.has(a.key));
      const cand = AffixRegistry.pickWeighted(rem.length > 0 ? rem : eligiblePool);
      if (!cand) continue;
      used.add(cand.key);
      const lo = cand.min * (0.78 + 0.14 * statScale);
      const hi = cand.max * Math.max(0.92, statScale);
      const rolled = rollSkewed(lo, hi, it.rarity);
      nextAffixes.push({
        id: cand.id, key: cand.key, value: rolled.value,
        min: rolled.min, max: rolled.max, pct: rolled.pct, grade: rolled.grade,
        text: cand.fmt(rolled.value),
      });
    }
    it.affixes = nextAffixes;
    const allRolls = [...(it.rolledStats || []), ...it.affixes];
    it.rollScore = allRolls.length > 0 ? Math.round(allRolls.reduce((s, r) => s + r.pct, 0) / allRolls.length) : 50;
    recomputeStats();
    WF.EventBus?.emit('inventory:changed', { inventory, materials });
    return { ok: true, item: it };
  }

  function punchWeaponSocket(itemOrUid) {
    const gear = resolveGearItem(itemOrUid);
    if (!gear || gear.kind !== 'gear') return { ok: false, msg: '仅装备支持打孔' };
    if (!Array.isArray(gear.sockets)) gear.sockets = [];
    if (gear.sockets.length >= 3) return { ok: false, msg: '已达最大 3 宝石插槽上限' };
    const costScrap = 25, costDust = 20;
    if (materials.scrap < costScrap || materials.dust < costDust) {
      return { ok: false, msg: `打孔材料不足（需 ⚙️${costScrap} + ✨${costDust}）` };
    }
    materials.scrap -= costScrap;
    materials.dust -= costDust;
    gear.sockets.push(null);
    gear.socketCount = gear.sockets.length;
    WF.EventBus?.emit('equip:changed', { equipped, stats, activeSets });
    WF.EventBus?.emit('inventory:changed', { inventory, materials });
    return { ok: true, sockets: gear.socketCount };
  }

  // ===================== Scaling N-for-1 Gem Synthesis (Higher Tier -> Higher N Required!) =====================
  // Common(1)->Magic(2): N=2 | Magic(2)->Rare(3): N=3 | Rare(3)->Legendary(4): N=4 | Legendary(4)->Mythic(5): N=5 | Mythic(5)->Tier6: N=6!
  function getGemSynthesisNeed(tierId) {
    const t = GEM_TIERS[tierId];
    return t ? Math.max(2, t.tierRank + 1) : 3;
  }

  function getNextGemTier(tierId) {
    const tiers = Object.values(GEM_TIERS).sort((a, b) => a.tierRank - b.tierRank);
    const curPos = tiers.findIndex((t) => t.id === tierId);
    if (curPos < 0 || curPos >= tiers.length - 1) return null;
    return tiers[curPos + 1];
  }

  function fuseGems(gemTypeId, tierId) {
    const nextTier = getNextGemTier(tierId);
    if (!nextTier) return { ok: false, msg: '该品级宝石已达当前最高阶，无法继续合成' };
    const need = getGemSynthesisNeed(tierId);
    const matching = inventory
      .filter((it) => it.kind === 'gem' && it.gemTypeId === gemTypeId && it.rarity === tierId)
      .sort((a, b) => (a.rollScore || 50) - (b.rollScore || 50)); // Consume lower-roll gems first!
    if (matching.length < need) {
      return { ok: false, msg: `合成需 ${need} 颗同类同品质宝石（当前仅有 ${matching.length} 颗）` };
    }
    const feeGold = need * 35;
    if (materials.gold < feeGold) {
      return { ok: false, msg: `王冠币不足（合成需 🪙${feeGold}，当前 ${materials.gold}）` };
    }
    materials.gold -= feeGold;
    const toConsume = new Set(matching.slice(0, need).map((g) => g.uid));
    for (let i = inventory.length - 1; i >= 0; i--) {
      if (toConsume.has(inventory[i].uid)) inventory.splice(i, 1);
    }
    const fused = createWeaponGem(gemTypeId, nextTier.id);
    inventory.push(fused);
    WF.EventBus?.emit('inventory:changed', { inventory, materials });
    return { ok: true, gem: fused, consumed: need, feeGold };
  }

  function upgradeGem(gemUid) {
    // Legacy convenience wrapper: redirects to N-for-1 Gem Synthesis!
    const gem = inventory.find((it) => it.uid === gemUid && it.kind === 'gem');
    if (!gem) return { ok: false, msg: '未找到该宝石' };
    return fuseGems(gem.gemTypeId, gem.rarity);
  }

  // ===================== 5-Slot Equipped Spellbook + Socketed Attribute Stones =====================
  const spellSlots = [
    { skillType: 'shockwave',  stone: createAttributeStone('wind', 'common') },
    { skillType: 'projectile', stone: createAttributeStone('fire', 'magic') },
    { skillType: 'meteor',     stone: null },
    { skillType: null,         stone: null },
    { skillType: null,         stone: null },
  ];

  function getSpellLoadout(slotIdx) {
    const sl = spellSlots[slotIdx];
    const fallbackEl = WF.Skills?.neutralElement || { id: 'neutral', name: '无属性', icon: '⚪', color: '#cbd5e1', rgb: [0.82, 0.86, 0.92], cKind: -1, heat: 0, frost: 0, snow: 0 };
    if (!sl || !sl.skillType) {
      return { slotIdx, skill: null, element: fallbackEl, elem: fallbackEl, stone: sl?.stone || null, powerMul: sl?.stone?.powerMul || 1.0, bonusEffects: sl?.stone?.bonusEffects || [] };
    }
    const sk = WF.Skills?.list?.find((s) => s.type === sl.skillType) || null;
    const el = sl.stone
      ? (WF.Skills?.elements?.find((e) => e.id === sl.stone.elemId) || fallbackEl)
      : fallbackEl;
    return {
      slotIdx,
      skill: sk,
      element: el,
      elem: el,
      stone: sl.stone || null,
      powerMul: sl.stone?.powerMul || 1.0,
      bonusEffects: sl.stone?.bonusEffects || [],
    };
  }

  function setSpellSlot(slotIdx, skillType) {
    if (slotIdx < 0 || slotIdx >= spellSlots.length) return;
    spellSlots[slotIdx].skillType = skillType || null;
    WF.EventBus?.emit('skills:updated');
  }

  function socketStone(slotIdx, stoneUid) {
    if (slotIdx < 0 || slotIdx >= spellSlots.length) return false;
    const idx = inventory.findIndex((it) => it.uid === stoneUid && it.kind === 'stone');
    if (idx < 0) return false;
    const st = inventory[idx];
    inventory.splice(idx, 1);
    const prev = spellSlots[slotIdx].stone;
    if (prev) inventory.push(prev);
    spellSlots[slotIdx].stone = st;
    WF.EventBus?.emit('skills:updated');
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  function unsocketStone(slotIdx) {
    if (slotIdx < 0 || slotIdx >= spellSlots.length) return false;
    const prev = spellSlots[slotIdx].stone;
    if (!prev) return false;
    spellSlots[slotIdx].stone = null;
    inventory.push(prev);
    WF.EventBus?.emit('skills:updated');
    WF.EventBus?.emit('inventory:changed', { inventory });
    return true;
  }

  // Trigger all equipped item custom behaviors matching `triggerName` (with per-behavior cooldown!)
  function triggerHook(triggerName, payload, host) {
    if (!host) return;
    const ctx = { ...host, ...(payload || {}) };
    for (let si = 0; si < SLOTS.length; si++) {
      const item = equipped[SLOTS[si].id];
      if (!item || !item.behaviors || item.behaviors.length === 0) continue;
      for (let bi = 0; bi < item.behaviors.length; bi++) {
        const b = item.behaviors[bi];
        if (b.trigger !== triggerName) continue;
        const key = `${item.uid}:${bi}`;
        if ((_behaviorTimers.get(key) || 0) > 0) continue;
        if (b.interval > 0) _behaviorTimers.set(key, b.interval);
        WF.Behaviors?.run(b.action, ctx, b.params);
      }
    }
    // Fire Active 4-Piece Set Bonus Behaviors!
    for (let i = 0; i < activeSetBehaviors.length; i++) {
      const entry = activeSetBehaviors[i];
      const b = entry.behavior;
      if (b.trigger !== triggerName) continue;
      if ((_behaviorTimers.get(entry.key) || 0) > 0) continue;
      if (b.interval > 0) _behaviorTimers.set(entry.key, b.interval);
      WF.Behaviors?.run(b.action, ctx, b.params);
    }
  }

  function update(dt, heroSpeed, host) {
    // Tick behavior cooldowns
    for (const [k, v] of _behaviorTimers.entries()) {
      const nv = v - dt;
      if (nv <= 0) _behaviorTimers.delete(k);
      else _behaviorTimers.set(k, nv);
    }
    triggerHook('onTick', { dt }, host);
    if (heroSpeed > 1.2) {
      triggerHook('onMove', { dt, heroSpeed }, host);
    }
  }

  function registerTemplate(def) {
    if (!def || !def.id) return;
    const idx = TEMPLATES.findIndex((t) => t.id === def.id);
    if (idx >= 0) TEMPLATES[idx] = def; // Same ID overrides builtin!
    else TEMPLATES.push(def);
  }

  // Absorb any custom items already queued by assets/custom/ before plugins/equipment.js loaded!
  registerBuiltinBehaviors();
  if (WF.Registry?.customItems) {
    for (const ci of WF.Registry.customItems) registerTemplate(ci);
  }

  // Starter Inventory: 2-socket Rare Sword + Legendary Boots & Cape + Mythic Chest + 2 Common Ruby Gems (ready for 2->1 Fusion!) + Rare/Legendary Gems + 2 Attribute Stones!
  addToInventory(instantiateItem(TEMPLATES.find((t) => t.id === 'wpn_starter_sword'), 'rare', { forceSockets: 2 }));
  addToInventory(instantiateItem(TEMPLATES.find((t) => t.id === 'boots_flame_walker'), 'legendary'));
  addToInventory(instantiateItem(TEMPLATES.find((t) => t.id === 'cape_gale_sovereign'), 'legendary'));
  addToInventory(instantiateItem(TEMPLATES.find((t) => t.id === 'chest_stormlord_raiment'), 'mythic'));
  addToInventory(createWeaponGem('ruby_fury', 'common'));
  addToInventory(createWeaponGem('ruby_fury', 'common'));
  addToInventory(createWeaponGem('ruby_fury', 'rare'));
  addToInventory(createWeaponGem('sapphire_cast', 'legendary'));
  addToInventory(createAttributeStone('ice', 'magic'));
  addToInventory(createAttributeStone('lightning', 'rare'));

  WF.Equipment = {
    SLOTS,
    RARITIES,
    SETS,
    RESOURCE_DEFS,
    AFFIX_POOL,
    GEM_TIERS,
    GEM_TYPES,
    STONE_POWER_MUL,
    templates: TEMPLATES,
    equipped,
    inventory,
    spellSlots,
    stats,
    materials,
    addResources,
    getActiveSets: () => activeSets,
    resolveSetId,
    registerTemplate,
    registerGemTier,
    instantiateItem,
    rollSkewed,
    createWeaponGem,
    rollRandomGem,
    getGemSynthesisNeed,
    getNextGemTier,
    fuseGems,
    createAttributeStone,
    rollRandomStone,
    rollRandomItem,
    addToInventory,
    discardItem,
    salvageItem,
    salvageByUids,
    salvageLowTier,
    reforgeItemAffixes,
    punchWeaponSocket,
    upgradeGem,
    equipItem,
    unequipSlot,
    setWeaponMode,
    enchantWeapon,
    socketWeaponGem,
    unsocketWeaponGem,
    getEquipped: (slot) => equipped[slot] || null,
    getSpellLoadout,
    setSpellSlot,
    socketStone,
    unsocketStone,
    recomputeStats,
    triggerHook,
    update,
  };

  console.info(`[HotPlug] plugins/equipment.js loaded — ${TEMPLATES.length} gear templates, AffixRegistry+Filters, 0-3 Weapon Sockets & Gems active!`);
})();
