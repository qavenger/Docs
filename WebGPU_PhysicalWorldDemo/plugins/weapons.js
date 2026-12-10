// plugins/weapons.js — Hot-Pluggable Weapons (7) x Mods (21 Mod-Driven Charged Moves) x Enchantments (6) Plugin
// Delete this file and the engine cleanly hides the weapon panel & runs unarmed with zero errors!
(function () {
  const WF = (window.WF = window.WF || {});

  const CATALOG = {
    unarmed: {
      key: 'unarmed', name: '空手拳击', icon: '👊', radius: 3.4, arcDeg: 105, dmgMul: 0.48, windMul: 0.45, cooldown: 0.24,
      mods: [
        { id: 'fist', name: '徒手格斗', desc: '未装备武器时的近身拳击',
          chargeName: '破风重拳', chargeDesc: '前冲蓄力轰出一记破风直拳并震开面前小怪' },
      ],
    },
    sword: {
      key: 'sword', name: '烈风长剑', icon: '🗡️', radius: 6.8, arcDeg: 145, dmgMul: 1.0, windMul: 1.0, cooldown: 0.22,
      mods: [
        { id: 'standard', name: '标准刃',   desc: '均衡快速水平斜斩',
          chargeName: '裂空断岳斩',   chargeDesc: '220° 顺逆双重巨刃交叉重斩 + 正前方强冲击波' },
        { id: 'wave',     name: '延伸剑气', desc: '每次普攻额外飞出一道 12m 月牙风刃',
          chargeName: '三连月牙风暴', chargeDesc: '扇形齐发 3 道 26m 巨型穿透月牙剑气波撕裂林道！' },
        { id: 'rapid',    name: '连斩轻刃', desc: '攻速翻倍，疾风骤雨连续斜斩',
          chargeName: '疾影七连闪',   chargeDesc: '高速前突并瞬间爆发 7 段极速幻影剑连斩！' },
      ],
    },
    axe: {
      key: 'axe', name: '狂战巨斧', icon: '🪓', radius: 7.4, arcDeg: 175, dmgMul: 2.2, windMul: 1.5, cooldown: 0.36,
      mods: [
        { id: 'heavy', name: '重斧裂地', desc: '2.2× 超强砍木与重击僵直，竖劈砸地',
          chargeName: '开山天崩劈',     chargeDesc: '跳劈重砸大地，向前方劈出 18m 裂地冲击沟壑与超高破木重击！' },
        { id: 'quake', name: '震地冲击', desc: '每次重劈额外引爆环形震荡波吹飞木桩',
          chargeName: '三重震岳崩',     chargeDesc: '原地连砸 3 次递增扩大的环形地震波，掀翻整片树林与木桩！' },
        { id: 'wide',  name: '巨刃回旋', desc: '挥砍半径 +3m、扩大至 240° 广域横扫',
          chargeName: '720° 狂战大旋风', chargeDesc: '高速旋转 720° 掀翻超广域 360° 树林与怪群并爆发巨型气浪！' },
      ],
    },
    spear: {
      key: 'spear', name: '穿云长枪', icon: '🔱', radius: 11.5, arcDeg: 52, dmgMul: 1.25, windMul: 1.35, cooldown: 0.24,
      mods: [
        { id: 'pierce', name: '穿云直刺', desc: '11.5m 超长距离直线猛刺 + 穿透风道',
          chargeName: '破空龙枪突刺', chargeDesc: '高速突进 20m 直线龙枪贯刺，沿途贯穿林木与敌阵！' },
        { id: 'flurry', name: '暴雨连刺', desc: '单次攻击瞬间连续突刺 3 枪！',
          chargeName: '百鸟朝凤枪阵', chargeDesc: '0.5 秒内向前方锥形区域狂风骤雨般连刺 8 枪！' },
        { id: 'throw',  name: '破风投矛', desc: '投掷旋转 3D 长枪穿透沿途草木与怪物',
          chargeName: '三叉星陨投枪', chargeDesc: '扇形投掷 3 支超巨型贯通长枪，穿透 30m 森林并落地引爆！' },
      ],
    },
    staff: {
      key: 'staff', name: '元素法杖', icon: '🪄', radius: 5.8, arcDeg: 360, dmgMul: 1.15, windMul: 1.1, cooldown: 0.28,
      mods: [
        { id: 'orb',   name: '元素光球', desc: '发射高伤爆裂魔法光球',
          chargeName: '聚能巨型元素球', chargeDesc: '缓慢推进的巨型穿透元素核球，沿途持续引爆并终点大爆！' },
        { id: 'split', name: '三连奥术', desc: '扇形齐射 3 发奥术法球',
          chargeName: '七星奥术散华',   chargeDesc: '扇形齐射 7 发高速爆裂奥术元素法球覆盖全场！' },
        { id: 'nova',  name: '瞬发新星', desc: '在光标处直接引爆无弹道元素法阵',
          chargeName: '星陨天罚大法阵', chargeDesc: '光标处先爆超广域元素法阵，再从高空召唤巨型陨石二段轰砸！' },
      ],
    },
    dualblades: {
      key: 'dualblades', name: '影刃双刀', icon: '⚔️', radius: 5.8, arcDeg: 130, dmgMul: 0.85, windMul: 1.0, cooldown: 0.13,
      mods: [
        { id: 'swift',   name: '疾影双刃', desc: '0.13s 极速左右交替双刀连斩',
          chargeName: '乱舞影杀阵',   chargeDesc: '高速突进并瞬间斩出 6 段极速连环影刃乱舞！' },
        { id: 'twin',    name: '交叉双斩', desc: '双手同时斩出 X 型双刀光，1.6× 爆发',
          chargeName: '绝命大十字斩', chargeDesc: '爆发巨型 X 型双重十字重斩 + 飞出双道交叉穿透刀气波！' },
        { id: 'chakram', name: '旋风飞刃', desc: '掷出 2 把高速旋转回旋飞刃切割往返！',
          chargeName: '六刃回旋风暴', chargeDesc: '向四周 6 个方向同时掷出 6 把旋转回旋飞刃往返收割全场！' },
      ],
    },
    crossbow: {
      key: 'crossbow', name: '猎魔连弩', icon: '🏹', radius: 4.5, arcDeg: 60, dmgMul: 1.1, windMul: 0.9, cooldown: 0.24,
      mods: [
        { id: 'heavy',     name: '精准重弩', desc: '高速重型弩箭，精准击退与破冰',
          chargeName: '破城穿云巨箭', chargeDesc: '射出一支 34m 极速贯通攻城巨箭，穿透整排目标并强力击飞！' },
        { id: 'burst',     name: '三连速射', desc: '扣动扳机瞬间 3 连发高速点射！',
          chargeName: '机关连珠九连发', chargeDesc: '0.5 秒内连续倾泻 9 支高速精准点射弩箭火力压制！' },
        { id: 'multishot', name: '五箭散射', desc: '一次齐射 5 支扇形弩箭横扫草海怪群',
          chargeName: '漫天箭雨齐射', chargeDesc: '一次扇形齐射 11 支高速附魔弩箭覆盖整片前方！' },
      ],
    },
    gun: {
      key: 'gun', name: '炼金火铳', icon: '🔫', radius: 5.0, arcDeg: 70, dmgMul: 1.3, windMul: 1.4, cooldown: 0.34,
      mods: [
        { id: 'pierce',  name: '穿甲贯通', desc: '极速穿甲弹，无视阻挡穿透沿途一切树与怪！',
          chargeName: '聚能轨道炮',       chargeDesc: '34m 极速贯通轨道冲击炮，穿透整排森林与怪物并伴随强后坐力！' },
        { id: 'shotgun', name: '爆裂霰弹', desc: '喷射 7 发广角霰弹 + 枪口猛烈近距风压！',
          chargeName: '地狱轰雷双管齐射', chargeDesc: '轰出 15 发超广角高爆霰弹 + 巨型扇形炮口冲击气浪！' },
        { id: 'grenade', name: '爆破榴弹', desc: '抛射弹跳高爆榴弹，落地炸飞树林与布娃娃！',
          chargeName: '集束地毯式榴弹',   chargeDesc: '扇形抛射 5 枚弹跳高爆集束榴弹，连环炸翻整片森林与布娃娃！' },
      ],
    },
  };
  const KEYS = Object.keys(CATALOG);

  const ENCHANTS = [
    { id: 0, name: '无附魔',   icon: '✨', rgb: [0.95, 0.92, 0.68], hex: '#ffe89c', heat: 0,   frost: 0,   windMul: 1.0,  cKind: -1 },
    { id: 1, name: '烈焰附魔', icon: '🔥', rgb: [1.0,  0.40, 0.10], hex: '#ff6a33', heat: 5.8, frost: 0,   windMul: 1.0,  cKind: 1  },
    { id: 2, name: '寒冰附魔', icon: '❄️', rgb: [0.45, 0.92, 1.0],  hex: '#6be4ff', heat: 0,   frost: 6.4, windMul: 1.0,  cKind: 2  },
    { id: 3, name: '疾风附魔', icon: '💨', rgb: [0.45, 1.0,  0.88], hex: '#69ffe0', heat: 0,   frost: 0,   windMul: 2.15, cKind: 0  },
    { id: 4, name: '自然附魔', icon: '🌿', rgb: [0.34, 1.0,  0.54], hex: '#5ee389', heat: 0,   frost: 0,   windMul: 1.0,  cKind: 3  },
    { id: 5, name: '雷电附魔', icon: '⚡', rgb: [0.78, 0.56, 1.0],  hex: '#c882ff', heat: 0,   frost: 0,   windMul: 1.08, cKind: 10 },
  ];

  function getEquippedWeaponKey(state) {
    const mh = WF.Equipment?.getEquipped?.('mainhand');
    if (mh && mh.weaponKey && CATALOG[mh.weaponKey]) return mh.weaponKey;
    return 'unarmed';
  }

  function getActiveMod(state, wpn) {
    const w = wpn || CATALOG[getEquippedWeaponKey(state)] || CATALOG.unarmed;
    const mh = WF.Equipment?.getEquipped?.('mainhand');
    const modId = (mh && mh.weaponKey === w.key && mh.modId) ? mh.modId : (state.weaponMods?.[w.key]);
    return w.mods.find((m) => m.id === modId) || w.mods[0];
  }

  function getActiveEnchant(state) {
    const mh = WF.Equipment?.getEquipped?.('mainhand');
    if (!mh || !mh.weaponKey) return ENCHANTS[0];
    const eid = mh.enchantId !== undefined && mh.enchantId !== null ? mh.enchantId : 0;
    return ENCHANTS[eid] || ENCHANTS[0];
  }

  function spawnEnchantBonusAt(x, z, rad, ench, scale, ctx) {
    const { dynamicSkills, spawnLightningBolt, triggerChainLightning } = ctx;
    if (ench.id === 3) {
      dynamicSkills.push({
        kind: 'tornado', elemId: 'wind',
        x, z, vx: 0, vz: 0,
        radius: Math.max(5.5, rad * 0.85),
        strength: 46 * scale, spread: 1.35, heat: 0, frost: 0, falloff: 0.78, cKind: 0,
        age: 0, maxAge: 0.65 * Math.min(1.8, scale), spin: Math.random() * 6, rgb: ench.rgb,
      });
    } else if (ench.id === 4) {
      dynamicSkills.push({
        kind: 'natureBloom', elemId: 'rain',
        x, z, vx: 0, vz: 0,
        radius: Math.max(5.0, rad * 0.9), maxRadius: Math.max(7.5, rad * 1.15),
        strength: 16 * scale, heat: 0, frost: 0, falloff: 0.85, cKind: 3,
        age: 0, maxAge: 1.15, rgb: ench.rgb,
      });
    } else if (ench.id === 5) {
      if (scale >= 1.15) {
        spawnLightningBolt(x, z, { radius: Math.max(4.5, rad * 0.72), impactForce: 11000 * scale, dmg: 1.8 * scale, chainRange: 12.0, chainJumps: 5, flash: 0.55, shake: 0.16 });
      } else {
        triggerChainLightning(x, z, Math.max(9.5, rad * 1.35), 0.85 * scale, 4, false);
      }
    }
  }

  function fireProjectile(opts, ctx) {
    const {
      x, z, dirX, dirZ, speed, range, radius, dmg, wind, ench,
      projMesh = 'bolt', piercing = false, boomerang = false, grenade = false, waveArc = false,
      isCharged = false, hitRadius = 0,
    } = opts;
    const gnd = WF.terrainHeight(x, z);
    ctx.dynamicSkills.push({
      kind: 'wpnProj',
      projMesh, piercing, boomerang, boomerangReturned: false, grenade, waveArc, isCharged,
      hitIds: new Set(),
      hitRadius: hitRadius > 0 ? hitRadius : (waveArc ? Math.max(1.8, radius * 0.55) : Math.max(0.78, Math.min(1.6, radius * 0.35))),
      originX: x, originZ: z,
      x, y: gnd + 1.35, z,
      vx: dirX * speed, vy: grenade ? 9.5 : 0, vz: dirZ * speed,
      dirX, dirZ,
      yaw: Math.atan2(dirX, dirZ),
      targetX: x + dirX * range, targetZ: z + dirZ * range,
      radius, strength: wind, dmgScale: dmg,
      heat: ench.heat, frost: ench.frost, falloff: 0.75,
      cKind: ench.cKind >= 0 ? ench.cKind : 0,
      enchantId: ench.id,
      elemId: ench.id === 5 ? 'lightning' : ench.id === 4 ? 'rain' : ench.id === 1 ? 'fire' : ench.id === 2 ? 'ice' : 'wind',
      hitStepTimer: 0, age: 0,
      maxAge: grenade ? 1.45 : (range / Math.max(speed, 1) + 0.06),
      spin: 0, rgb: ench.rgb,
    });
  }

  function performMeleeStrike(originX, originZ, dirX, dirZ, rad, arcDeg, dmg, wind, ench, opts, ctx) {
    const { state, dynamicSkills, hitBiomePropsWithSlash } = ctx;
    const cosHalf = arcDeg >= 355 ? -1.1 : Math.cos(((arcDeg * 0.5) * Math.PI) / 180);
    WF.DataChannel.pushAttack(originX, originZ, rad, dirX, dirZ, cosHalf, dmg, ench.id);

    hitBiomePropsWithSlash(originX, originZ, rad, dirX, dirZ, cosHalf, dmg, opts.knockMul || 1.0);
    const atkStyle = ench.id === 5 ? 'lightning' : ench.id === 1 ? 'fire' : ench.id === 2 ? 'ice' : ench.id === 3 ? 'vortex' : (opts.blast ? 'blast' : 'slash');
    const meleeForce = Math.round((opts.isCharged ? 1850 : 420) * Math.max(0.5, dmg) * (opts.knockMul || 1.0) * (opts.blast ? 1.85 : 1.0));
    const meleeLift = opts.blast ? 0.55 : (opts.isCharged ? 0.35 : 0.22);
    if (opts.blast || opts.isCharged) {
      WF.Services.physics.applyImpulse(originX, originZ, rad * 0.95, meleeForce * 0.75, meleeLift, 'radial');
    }
    WF.Services.combat.onPlayerAttack({
      x: originX, z: originZ, dirX, dirZ, radius: rad, cosHalf,
      dmg, attackType: atkStyle, enchantId: ench.id, isCharged: !!opts.isCharged,
      impactForce: meleeForce, liftRatio: meleeLift,
    });
    if (ench.id === 5) {
      const lx = originX + dirX * Math.min(rad * 0.55, 4.5);
      const lz = originZ + dirZ * Math.min(rad * 0.55, 4.5);
      spawnEnchantBonusAt(lx, lz, rad, ench, opts.isCharged ? 1.35 : 0.85, ctx);
    }

    const yaw = Math.atan2(dirX, dirZ);
    dynamicSkills.push({
      kind: 'slash',
      isThrust: !!opts.isThrust, isVertical: !!opts.isVertical,
      x: originX, z: originZ, vx: 0, vz: 0, dirX, dirZ,
      baseYaw: yaw + (opts.yawOff || 0),
      swingSign: opts.swingSign || state.basicAttack.swingSign,
      arcRad: (arcDeg * Math.PI) / 180,
      radius: rad, strength: wind,
      heat: ench.heat, frost: ench.frost, falloff: 0.82, cKind: ench.cKind,
      age: 0, maxAge: opts.vfxDur || 0.24, rgb: ench.rgb,
    });

    if (ench.id === 3 || ench.id === 4) {
      spawnEnchantBonusAt(originX + dirX * (rad * 0.45), originZ + dirZ * (rad * 0.45), rad * 0.65, ench, opts.isCharged ? 1.5 : 0.85, ctx);
    }
  }

  function triggerBasicAttack(tx, tz, ctx) {
    const { state, hero, dynamicSkills, delayedActions, resolveAimXZ, addCamShake } = ctx;
    const atk = state.basicAttack;
    if (atk.timer > 0) return;
    const wpnKey = getEquippedWeaponKey(state);
    const wpn = CATALOG[wpnKey] || CATALOG.unarmed;
    const modObj = getActiveMod(state, wpn);
    const mod = modObj.id;
    const ench = getActiveEnchant(state);

    const cdMul = (wpn.key === 'sword' && mod === 'rapid') ? 0.52 : 1.0;
    atk.timer = wpn.cooldown * cdMul;
    atk.swingSign = -atk.swingSign;
    state.weaponSwingDur = Math.max(0.14, Math.min(0.32, atk.timer * 1.15));
    state.weaponSwingTimer = state.weaponSwingDur;

    const aim = resolveAimXZ(tx, tz);
    const dx = aim.x - hero.x, dz = aim.z - hero.z;
    const len = Math.hypot(dx, dz);
    const dirX = len > 0.05 ? dx / len : Math.sin(hero.yaw);
    const dirZ = len > 0.05 ? dz / len : Math.cos(hero.yaw);
    hero.yaw = Math.atan2(dirX, dirZ);

    const eqS = WF.Equipment?.stats;
    const critMul = (eqS && Math.random() < eqS.critChance) ? 1.65 : 1.0;
    const baseRad = wpn.key === 'unarmed' ? wpn.radius : atk.radius;
    const effRad = (baseRad + (ench.id === 3 ? 2.2 : 0.0) + (wpn.key === 'axe' && mod === 'wide' ? 3.0 : 0.0)) * (eqS ? eqS.radiusMul : 1.0);
    const effArc = wpn.key === 'unarmed' ? wpn.arcDeg : ((wpn.key === 'axe' && mod === 'wide') ? 240 : atk.arcDeg);
    const effDmg = atk.dmgScale * wpn.dmgMul * (eqS ? eqS.dmgMul : 1.0) * critMul;
    const effWind = atk.windStrength * wpn.windMul * ench.windMul * (eqS ? eqS.windMul : 1.0);
    const spdMul = ench.id === 3 ? 1.35 : 1.0;

    if (wpn.key === 'unarmed') {
      // 👊 Bare-handed punch (when no weapon is equipped in Mainhand slot!)
      performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg, effWind, ench, { knockMul: 0.7, vfxDur: 0.14 }, ctx);
    } else if (wpn.key === 'sword') {
      performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg, effWind, ench, { knockMul: 1.0 }, ctx);
      if (mod === 'wave') {
        fireProjectile({
          x: hero.x + dirX * 1.4, z: hero.z + dirZ * 1.4, dirX, dirZ,
          speed: 24 * spdMul, range: 13, radius: 3.6, dmg: effDmg * 0.75, wind: effWind * 1.1,
          ench, projMesh: 'wave', piercing: true, waveArc: true,
        }, ctx);
      }
    } else if (wpn.key === 'axe') {
      performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg, effWind * 1.2, ench, { isVertical: true, knockMul: 1.65, blast: mod === 'quake' }, ctx);
      addCamShake(0.16);
      if (mod === 'quake') {
        const qx = hero.x + dirX * 3.5, qz = hero.z + dirZ * 3.5;
        dynamicSkills.push({
          kind: 'shockwave', x: qx, z: qz, vx: 0, vz: 0,
          radius: 1.5, maxRadius: effRad + 2.0,
          strength: effWind * 1.35, heat: ench.heat * 0.7, frost: ench.frost * 0.7, falloff: 0.72, cKind: ench.cKind >= 0 ? ench.cKind : 0,
          age: 0, maxAge: 0.45, rgb: ench.rgb,
        });
      }
    } else if (wpn.key === 'spear') {
      if (mod === 'throw') {
        fireProjectile({
          x: hero.x + dirX * 1.4, z: hero.z + dirZ * 1.4, dirX, dirZ,
          speed: 32 * spdMul, range: 24, radius: 3.0, dmg: effDmg * 1.15, wind: effWind * 1.2,
          ench, projMesh: 'spear', piercing: true,
        }, ctx);
      } else {
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg, effWind, ench, { isThrust: true, knockMul: 1.2 }, ctx);
        if (mod === 'flurry') {
          for (let k = 1; k <= 2; k++) {
            delayedActions.push({
              delay: k * 0.085,
              fn: () => {
                state.weaponSwingTimer = 0.14;
                performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg * 0.72, effWind * 0.8, ench, { isThrust: true, knockMul: 0.9 }, ctx);
              },
            });
          }
        }
      }
    } else if (wpn.key === 'staff') {
      const dist = Math.min(26.0, Math.max(4.0, len));
      if (mod === 'nova') {
        const nx = hero.x + dirX * dist, nz = hero.z + dirZ * dist;
        performMeleeStrike(nx, nz, dirX, dirZ, effRad, 360, effDmg * 1.2, effWind * 1.3, ench, { blast: true, knockMul: 1.4 }, ctx);
        dynamicSkills.push({
          kind: 'shockwave', x: nx, z: nz, vx: 0, vz: 0,
          radius: 1.2, maxRadius: effRad, strength: effWind * 1.4, heat: ench.heat, frost: ench.frost,
          falloff: 0.72, cKind: ench.cKind >= 0 ? ench.cKind : 0, age: 0, maxAge: 0.55, rgb: ench.rgb,
        });
      } else {
        const angles = mod === 'split' ? [-0.22, 0, 0.22] : [0];
        for (const aOff of angles) {
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.2, z: hero.z + bz * 1.2, dirX: bx, dirZ: bz,
            speed: 25 * spdMul, range: dist, radius: mod === 'split' ? effRad * 0.72 : effRad,
            dmg: mod === 'split' ? effDmg * 0.65 : effDmg, wind: effWind * 1.25,
            ench, projMesh: 'orb',
          }, ctx);
        }
      }
    } else if (wpn.key === 'dualblades') {
      if (mod === 'chakram') {
        for (const side of [-0.32, 0.32]) {
          const ca = Math.cos(side), sa = Math.sin(side);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.1, z: hero.z + bz * 1.1, dirX: bx, dirZ: bz,
            speed: 22 * spdMul, range: 14, radius: 3.2, dmg: effDmg * 0.9, wind: effWind,
            ench, projMesh: 'dagger', piercing: true, boomerang: true,
          }, ctx);
        }
      } else {
        const dmgMul = mod === 'twin' ? 1.55 : 1.0;
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, effRad, effArc, effDmg * dmgMul, effWind, ench, { vfxDur: 0.16 }, ctx);
        if (mod === 'twin') {
          dynamicSkills.push({
            kind: 'slash', x: hero.x, z: hero.z, vx: 0, vz: 0, dirX, dirZ,
            baseYaw: hero.yaw, swingSign: -atk.swingSign, arcRad: (effArc * Math.PI) / 180,
            radius: effRad, strength: 0, heat: 0, frost: 0, falloff: 0.85, cKind: -1, age: 0, maxAge: 0.16, rgb: ench.rgb,
          });
        }
      }
    } else if (wpn.key === 'crossbow') {
      const fireBolt = (aOff, dmgM = 1.0) => {
        const ca = Math.cos(aOff), sa = Math.sin(aOff);
        const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
        fireProjectile({
          x: hero.x + bx * 1.1, z: hero.z + bz * 1.1, dirX: bx, dirZ: bz,
          speed: 38 * spdMul, range: 26, radius: 3.2, dmg: effDmg * dmgM, wind: effWind * 0.9,
          ench, projMesh: 'bolt',
        }, ctx);
      };
      if (mod === 'multishot') {
        for (const aOff of [-0.34, -0.17, 0, 0.17, 0.34]) fireBolt(aOff, 0.62);
      } else if (mod === 'burst') {
        fireBolt(0, 0.72);
        for (let k = 1; k <= 2; k++) {
          delayedActions.push({
            delay: k * 0.068,
            fn: () => { state.weaponSwingTimer = 0.09; fireBolt((Math.random() - 0.5) * 0.06, 0.72); },
          });
        }
      } else {
        fireBolt(0, 1.25);
      }
    } else if (wpn.key === 'gun') {
      state.muzzleFlashTimer = 0.09;
      addCamShake(0.14);
      hero.vx -= dirX * 2.5; hero.vz -= dirZ * 2.5;
      if (mod === 'shotgun') {
        for (let k = -3; k <= 3; k++) {
          const aOff = k * 0.095 + (Math.random() - 0.5) * 0.04;
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.3, z: hero.z + bz * 1.3, dirX: bx, dirZ: bz,
            speed: (34 + Math.random() * 6) * spdMul, range: 15, radius: 2.8, dmg: effDmg * 0.48, wind: effWind * 0.7,
            ench, projMesh: 'bolt',
          }, ctx);
        }
        dynamicSkills.push({
          kind: 'slash', isThrust: false, x: hero.x, z: hero.z, vx: 0, vz: 0, dirX, dirZ,
          baseYaw: hero.yaw, swingSign: 1, arcRad: 1.05, radius: 7.5,
          strength: effWind * 1.65, heat: Math.max(1.5, ench.heat), frost: ench.frost, falloff: 0.85,
          cKind: ench.cKind >= 0 ? ench.cKind : 0, age: 0, maxAge: 0.18, rgb: ench.rgb,
        });
      } else if (mod === 'grenade') {
        fireProjectile({
          x: hero.x + dirX * 1.2, z: hero.z + dirZ * 1.2, dirX, dirZ,
          speed: 17 * spdMul, range: 20, radius: 7.5, dmg: effDmg * 1.85, wind: effWind * 1.8,
          ench, projMesh: 'orb', grenade: true,
        }, ctx);
      } else {
        fireProjectile({
          x: hero.x + dirX * 1.3, z: hero.z + dirZ * 1.3, dirX, dirZ,
          speed: 48 * spdMul, range: 30, radius: 3.2, dmg: effDmg * 1.35, wind: effWind * 1.3,
          ench, projMesh: 'bolt', piercing: true,
        }, ctx);
      }
    }
  }

  function triggerChargedAttack(tx, tz, chargeRatio, ctx) {
    const { state, hero, dynamicSkills, delayedActions, resolveAimXZ, addCamShake, showToast } = ctx;
    const atk = state.basicAttack;
    const wpnKey = getEquippedWeaponKey(state);
    const wpn = CATALOG[wpnKey] || CATALOG.unarmed;
    const modObj = getActiveMod(state, wpn);
    const mod = modObj.id;
    const ench = getActiveEnchant(state);
    atk.timer = wpn.cooldown * 1.2;
    atk.swingSign = -atk.swingSign;
    state.weaponSwingDur = 0.36;
    state.weaponSwingTimer = 0.36;

    const aim = resolveAimXZ(tx, tz);
    const dx = aim.x - hero.x, dz = aim.z - hero.z;
    const len = Math.hypot(dx, dz);
    const dirX = len > 0.05 ? dx / len : Math.sin(hero.yaw);
    const dirZ = len > 0.05 ? dz / len : Math.cos(hero.yaw);
    hero.yaw = Math.atan2(dirX, dirZ);

    const eqS = WF.Equipment?.stats;
    const critMul = (eqS && Math.random() < eqS.critChance) ? 1.65 : 1.0;
    const baseRad = wpn.key === 'unarmed' ? wpn.radius : atk.radius;
    const rad = baseRad * (1.0 + (atk.chargeRadMult - 1.0) * chargeRatio) * (eqS ? eqS.radiusMul : 1.0);
    const dmg = atk.dmgScale * wpn.dmgMul * (1.0 + (atk.chargeDmgMult - 1.0) * chargeRatio) * (eqS ? eqS.dmgMul : 1.0) * critMul;
    const windStr = atk.chargeWind * ench.windMul * (0.45 + 0.55 * chargeRatio) * (eqS ? eqS.windMul : 1.0);
    const spdMul = ench.id === 3 ? 1.3 : 1.0;

    if (wpn.key === 'unarmed') {
      // 👊 Charged bare-handed lunging haymaker punch!
      hero.dashDirX = dirX; hero.dashDirZ = dirZ;
      hero.dashTimer = 0.16;
      addCamShake(0.18);
      performMeleeStrike(hero.x, hero.z, dirX, dirZ, Math.max(4.5, rad), 135, dmg * 1.15, windStr * 0.75, ench, { isCharged: true, blast: true, knockMul: 1.5, vfxDur: 0.22 }, ctx);
      dynamicSkills.push({
        kind: 'shockwave', x: hero.x + dirX * 2.5, z: hero.z + dirZ * 2.5, vx: 0, vz: 0,
        radius: 1.0, maxRadius: Math.max(5.5, rad), strength: windStr * 0.75,
        heat: 0, frost: 0, falloff: 0.8, cKind: 0, age: 0, maxAge: 0.35, rgb: [0.95, 0.92, 0.75],
      });
    } else if (wpn.key === 'sword') {
      if (mod === 'wave') {
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 0.72, 160, dmg * 0.55, windStr * 0.85, ench, { isCharged: true, knockMul: 1.4 }, ctx);
        for (const aOff of [-0.26, 0, 0.26]) {
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.5, z: hero.z + bz * 1.5, dirX: bx, dirZ: bz,
            speed: 28 * spdMul, range: 26, radius: Math.max(5.2, rad * 0.62), dmg: dmg * 0.72, wind: windStr * 1.15,
            ench, projMesh: 'wave', piercing: true, waveArc: true, isCharged: true,
          }, ctx);
        }
      } else if (mod === 'rapid') {
        hero.dashDirX = dirX; hero.dashDirZ = dirZ;
        hero.dashTimer = 0.26;
        for (let k = 0; k < 7; k++) {
          delayedActions.push({
            delay: k * 0.062,
            fn: () => {
              state.weaponSwingTimer = 0.11;
              state.basicAttack.swingSign = -state.basicAttack.swingSign;
              performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 0.82, 185, dmg * 0.28, windStr * 0.48, ench, { isCharged: true, vfxDur: 0.14, knockMul: 1.0 }, ctx);
            },
          });
        }
      } else {
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 1.05, 220, dmg * 0.78, windStr * 1.1, ench, { isCharged: true, knockMul: 1.9, vfxDur: 0.28 }, ctx);
        delayedActions.push({
          delay: 0.12,
          fn: () => {
            state.weaponSwingTimer = 0.22;
            state.basicAttack.swingSign = -state.basicAttack.swingSign;
            performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 1.12, 220, dmg * 0.78, windStr * 1.2, ench, { isCharged: true, blast: true, knockMul: 2.1, vfxDur: 0.30 }, ctx);
            dynamicSkills.push({
              kind: 'shockwave', x: hero.x + dirX * 4.0, z: hero.z + dirZ * 4.0, vx: 0, vz: 0,
              radius: 2.0, maxRadius: rad + 2.5, strength: windStr * 1.25,
              heat: ench.heat, frost: ench.frost, falloff: 0.68, cKind: ench.cKind >= 0 ? ench.cKind : 0,
              age: 0, maxAge: 0.55, rgb: ench.rgb,
            });
          },
        });
      }
    } else if (wpn.key === 'axe') {
      if (mod === 'quake') {
        for (let k = 0; k < 3; k++) {
          delayedActions.push({
            delay: k * 0.18,
            fn: () => {
              const rK = rad * (0.72 + k * 0.28);
              state.weaponSwingTimer = 0.22;
              addCamShake(0.22 + k * 0.08);
              performMeleeStrike(hero.x, hero.z, dirX, dirZ, rK, 360, dmg * (0.42 + k * 0.14), windStr * (0.9 + k * 0.3), ench, { isCharged: true, isVertical: true, blast: true, knockMul: 2.0, vfxDur: 0.24 }, ctx);
              dynamicSkills.push({
                kind: 'shockwave', x: hero.x, z: hero.z, vx: 0, vz: 0,
                radius: 2.0, maxRadius: rK + 3.0, strength: windStr * (1.0 + k * 0.32),
                heat: ench.heat, frost: ench.frost, falloff: 0.65, cKind: ench.cKind >= 0 ? ench.cKind : 0,
                age: 0, maxAge: 0.65, rgb: ench.rgb,
              });
            },
          });
        }
      } else if (mod === 'wide') {
        state.weaponSpinTimer = 0.65;
        const wideRad = rad + 3.5;
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, wideRad, 360, dmg * 0.72, windStr * 1.4, ench, { isCharged: true, blast: true, knockMul: 2.3, vfxDur: 0.45 }, ctx);
        delayedActions.push({
          delay: 0.24,
          fn: () => performMeleeStrike(hero.x, hero.z, dirX, dirZ, wideRad * 1.08, 360, dmg * 0.68, windStr * 1.3, ench, { isCharged: true, blast: true, knockMul: 2.2, vfxDur: 0.35 }, ctx),
        });
        dynamicSkills.push({
          kind: 'tornado', x: hero.x, z: hero.z, vx: dirX * 3.0, vz: dirZ * 3.0,
          radius: wideRad, strength: windStr * 1.35, spread: 1.35,
          heat: ench.heat * 1.2, frost: ench.frost * 1.2, falloff: 0.72, cKind: ench.cKind >= 0 ? ench.cKind : 0,
          age: 0, maxAge: 0.95, spin: 0, rgb: ench.rgb,
        });
      } else {
        addCamShake(0.36);
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 1.05, 130, dmg * 1.35, windStr * 1.45, ench, { isCharged: true, isVertical: true, blast: true, knockMul: 2.6, vfxDur: 0.36 }, ctx);
        for (let k = 1; k <= 4; k++) {
          delayedActions.push({
            delay: k * 0.065,
            fn: () => {
              const fx = hero.x + dirX * (k * 4.2), fz = hero.z + dirZ * (k * 4.2);
              performMeleeStrike(fx, fz, dirX, dirZ, 4.8 + k * 0.4, 360, dmg * 0.55, windStr * 0.9, ench, { isCharged: true, blast: true, knockMul: 2.2, vfxDur: 0.22 }, ctx);
              dynamicSkills.push({
                kind: 'shockwave', x: fx, z: fz, vx: 0, vz: 0,
                radius: 1.5, maxRadius: 5.5 + k * 0.7, strength: windStr * 1.1,
                heat: ench.heat, frost: ench.frost, falloff: 0.7, cKind: ench.cKind >= 0 ? ench.cKind : 0,
                age: 0, maxAge: 0.5, rgb: ench.rgb,
              });
            },
          });
        }
      }
    } else if (wpn.key === 'spear') {
      if (mod === 'flurry') {
        for (let k = 0; k < 8; k++) {
          delayedActions.push({
            delay: k * 0.062,
            fn: () => {
              const aOff = ((k % 5) - 2) * 0.14;
              const ca = Math.cos(aOff), sa = Math.sin(aOff);
              const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
              state.weaponSwingTimer = 0.10;
              performMeleeStrike(hero.x, hero.z, bx, bz, Math.max(13.5, rad * 0.95), 42, dmg * 0.32, windStr * 0.55, ench, { isCharged: true, isThrust: true, knockMul: 1.15, vfxDur: 0.14 }, ctx);
            },
          });
        }
      } else if (mod === 'throw') {
        for (const aOff of [-0.22, 0, 0.22]) {
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.5, z: hero.z + bz * 1.5, dirX: bx, dirZ: bz,
            speed: 40 * spdMul, range: 30, radius: 5.2, dmg: dmg * 0.78, wind: windStr * 1.25,
            ench, projMesh: 'spear', piercing: true, isCharged: true,
          }, ctx);
        }
      } else {
        hero.dashDirX = dirX; hero.dashDirZ = dirZ;
        hero.dashTimer = 0.42;
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, Math.max(15, rad), 60, dmg * 1.1, windStr * 1.35, ench, { isCharged: true, isThrust: true, knockMul: 2.1 }, ctx);
        fireProjectile({
          x: hero.x + dirX * 1.5, z: hero.z + dirZ * 1.5, dirX, dirZ,
          speed: 42 * spdMul, range: 24, radius: 4.8, dmg: dmg * 0.9, wind: windStr * 1.3,
          ench, projMesh: 'spear', piercing: true, isCharged: true,
        }, ctx);
      }
    } else if (wpn.key === 'staff') {
      const dist = Math.min(28, Math.max(5, len));
      const tx2 = hero.x + dirX * dist, tz2 = hero.z + dirZ * dist;
      if (mod === 'split') {
        for (let k = -3; k <= 3; k++) {
          const aOff = k * 0.13;
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.3, z: hero.z + bz * 1.3, dirX: bx, dirZ: bz,
            speed: 28 * spdMul, range: Math.max(20, dist + 4), radius: Math.max(4.5, rad * 0.55),
            dmg: dmg * 0.42, wind: windStr * 0.75, ench, projMesh: 'orb', isCharged: true,
          }, ctx);
        }
      } else if (mod === 'nova') {
        performMeleeStrike(tx2, tz2, dirX, dirZ, Math.max(10, rad), 360, dmg * 0.78, windStr * 1.25, ench, { isCharged: true, blast: true, knockMul: 1.6 }, ctx);
        dynamicSkills.push({
          kind: 'shockwave', x: tx2, z: tz2, vx: 0, vz: 0,
          radius: 2.0, maxRadius: Math.max(11, rad + 2.0), strength: windStr * 1.3,
          heat: ench.heat * 1.2, frost: ench.frost * 1.2, falloff: 0.65, cKind: ench.cKind >= 0 ? ench.cKind : 0,
          age: 0, maxAge: 0.7, rgb: ench.rgb,
        });
        const gnd = WF.terrainHeight(tx2, tz2);
        dynamicSkills.push({
          kind: 'meteor',
          elemId: ench.id === 5 ? 'lightning' : ench.id === 4 ? 'rain' : ench.id === 1 ? 'fire' : ench.id === 2 ? 'ice' : 'wind',
          x: tx2 - dirX * 4.5, y: gnd + 24.0, z: tz2 - dirZ * 4.5,
          targetX: tx2, targetZ: tz2, vx: dirX * 7.0, vy: -36.0, vz: dirZ * 7.0,
          radius: Math.max(11, rad), strength: windStr * 1.35,
          heat: ench.heat * 1.3, frost: ench.frost * 1.3, falloff: 0.65,
          cKind: ench.cKind >= 0 ? ench.cKind : 0, age: 0, maxAge: 2.2, spin: 0, rgb: ench.rgb,
        });
      } else {
        fireProjectile({
          x: hero.x + dirX * 1.6, z: hero.z + dirZ * 1.6, dirX, dirZ,
          speed: 15 * spdMul, range: 26, radius: Math.max(7.2, rad * 0.85), hitRadius: 2.8,
          dmg: dmg * 1.15, wind: windStr * 1.45, ench, projMesh: 'orb', piercing: true, isCharged: true,
        }, ctx);
      }
    } else if (wpn.key === 'dualblades') {
      if (mod === 'twin') {
        performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 1.05, 190, dmg * 0.85, windStr * 1.1, ench, { isCharged: true, knockMul: 1.7, vfxDur: 0.24 }, ctx);
        dynamicSkills.push({
          kind: 'slash', x: hero.x, z: hero.z, vx: 0, vz: 0, dirX, dirZ,
          baseYaw: hero.yaw, swingSign: -atk.swingSign, arcRad: (190 * Math.PI) / 180,
          radius: rad * 1.05, strength: 0, heat: 0, frost: 0, falloff: 0.85, cKind: -1, age: 0, maxAge: 0.24, rgb: ench.rgb,
        });
        for (const aOff of [-0.14, 0.14]) {
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.4, z: hero.z + bz * 1.4, dirX: bx, dirZ: bz,
            speed: 30 * spdMul, range: 20, radius: 4.5, dmg: dmg * 0.68, wind: windStr * 1.0,
            ench, projMesh: 'wave', piercing: true, waveArc: true, isCharged: true,
          }, ctx);
        }
      } else if (mod === 'chakram') {
        for (let k = 0; k < 6; k++) {
          const ang = hero.yaw + (k / 6) * Math.PI * 2;
          const bx = Math.sin(ang), bz = Math.cos(ang);
          fireProjectile({
            x: hero.x + bx * 1.2, z: hero.z + bz * 1.2, dirX: bx, dirZ: bz,
            speed: 24 * spdMul, range: 17, radius: 3.8, dmg: dmg * 0.58, wind: windStr * 0.85,
            ench, projMesh: 'dagger', piercing: true, boomerang: true, isCharged: true,
          }, ctx);
        }
      } else {
        hero.dashDirX = dirX; hero.dashDirZ = dirZ;
        hero.dashTimer = 0.26;
        for (let k = 0; k < 6; k++) {
          delayedActions.push({
            delay: k * 0.072,
            fn: () => {
              state.weaponSwingTimer = 0.13;
              state.basicAttack.swingSign = -state.basicAttack.swingSign;
              performMeleeStrike(hero.x, hero.z, dirX, dirZ, rad * 0.90, 220, dmg * 0.34, windStr * 0.55, ench, { isCharged: true, vfxDur: 0.17, knockMul: 1.2 }, ctx);
            },
          });
        }
      }
    } else if (wpn.key === 'crossbow') {
      if (mod === 'heavy') {
        addCamShake(0.24);
        fireProjectile({
          x: hero.x + dirX * 1.3, z: hero.z + dirZ * 1.3, dirX, dirZ,
          speed: 56 * spdMul, range: 34, radius: 6.0, hitRadius: 1.6, dmg: dmg * 1.45, wind: windStr * 1.45,
          ench, projMesh: 'bolt', piercing: true, isCharged: true,
        }, ctx);
      } else if (mod === 'burst') {
        for (let k = 0; k < 9; k++) {
          delayedActions.push({
            delay: k * 0.056,
            fn: () => {
              state.weaponSwingTimer = 0.08;
              const j = (Math.random() - 0.5) * 0.09;
              const ca = Math.cos(j), sa = Math.sin(j);
              const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
              fireProjectile({
                x: hero.x + bx * 1.2, z: hero.z + bz * 1.2, dirX: bx, dirZ: bz,
                speed: 44 * spdMul, range: 28, radius: 3.4, dmg: dmg * 0.32, wind: windStr * 0.55,
                ench, projMesh: 'bolt', piercing: chargeRatio >= 0.9, isCharged: true,
              }, ctx);
            },
          });
        }
      } else {
        for (let k = -5; k <= 5; k++) {
          const aOff = k * 0.09;
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.2, z: hero.z + bz * 1.2, dirX: bx, dirZ: bz,
            speed: 42 * spdMul, range: 28, radius: 3.8, dmg: dmg * 0.36, wind: windStr * 0.62,
            ench, projMesh: 'bolt', piercing: chargeRatio >= 0.85, isCharged: true,
          }, ctx);
        }
      }
    } else if (wpn.key === 'gun') {
      state.muzzleFlashTimer = 0.20;
      addCamShake(0.38);
      if (mod === 'shotgun') {
        hero.vx -= dirX * 11.0; hero.vz -= dirZ * 11.0;
        for (let k = -7; k <= 7; k++) {
          const aOff = k * 0.072 + (Math.random() - 0.5) * 0.03;
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.3, z: hero.z + bz * 1.3, dirX: bx, dirZ: bz,
            speed: (36 + Math.random() * 8) * spdMul, range: 18, radius: 3.5, dmg: dmg * 0.28, wind: windStr * 0.55,
            ench, projMesh: 'bolt', isCharged: true,
          }, ctx);
        }
        dynamicSkills.push({
          kind: 'slash', isThrust: false, x: hero.x, z: hero.z, vx: 0, vz: 0, dirX, dirZ,
          baseYaw: hero.yaw, swingSign: 1, arcRad: 1.55, radius: 11.5,
          strength: windStr * 1.65, heat: Math.max(2.5, ench.heat), frost: ench.frost, falloff: 0.78,
          cKind: ench.cKind >= 0 ? ench.cKind : 0, age: 0, maxAge: 0.24, rgb: ench.rgb,
        });
      } else if (mod === 'grenade') {
        hero.vx -= dirX * 5.5; hero.vz -= dirZ * 5.5;
        for (let k = -2; k <= 2; k++) {
          const aOff = k * 0.20;
          const ca = Math.cos(aOff), sa = Math.sin(aOff);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          fireProjectile({
            x: hero.x + bx * 1.2, z: hero.z + bz * 1.2, dirX: bx, dirZ: bz,
            speed: (16 + Math.abs(k) * 1.8) * spdMul, range: 24, radius: 8.5, dmg: dmg * 0.75, wind: windStr * 1.2,
            ench, projMesh: 'orb', grenade: true, isCharged: true,
          }, ctx);
        }
      } else {
        hero.vx -= dirX * 9.5; hero.vz -= dirZ * 9.5;
        fireProjectile({
          x: hero.x + dirX * 1.4, z: hero.z + dirZ * 1.4, dirX, dirZ,
          speed: 62 * spdMul, range: 34, radius: 5.8, hitRadius: 1.8, dmg: dmg * 1.3, wind: windStr * 1.55,
          ench, projMesh: 'bolt', piercing: true, isCharged: true,
        }, ctx);
        dynamicSkills.push({
          kind: 'shockwave', x: hero.x + dirX * 3.0, z: hero.z + dirZ * 3.0, vx: 0, vz: 0,
          radius: 1.5, maxRadius: 11.0, strength: windStr * 1.25,
          heat: ench.heat, frost: ench.frost, falloff: 0.72, cKind: ench.cKind >= 0 ? ench.cKind : 0,
          age: 0, maxAge: 0.45, rgb: ench.rgb,
        });
      }
    }

    if (chargeRatio >= 0.95) {
      showToast(`${wpn.icon}${ench.icon} [${modObj.name}] 满蓄力释放【${ench.id > 0 ? ench.name.slice(0, 2) + '·' : ''}${modObj.chargeName}】！`);
    }
  }

  WF.Weapons = {
    catalog: CATALOG,
    keys: KEYS,
    enchants: ENCHANTS,
    registerWeapon(def) { if (def && def.key) { CATALOG[def.key] = def; if (!KEYS.includes(def.key)) KEYS.push(def.key); } },
    registerEnchant(def) { if (def && def.name) ENCHANTS.push(def); },
    getEquippedWeaponKey,
    getActiveMod,
    getActiveEnchant,
    spawnEnchantBonusAt,
    fireProjectile,
    performMeleeStrike,
    triggerBasicAttack,
    triggerChargedAttack,
  };

  console.info(`[HotPlug] plugins/weapons.js loaded — ${KEYS.length} weapons × 3 mods (${KEYS.length * 3} charged attacks) × ${ENCHANTS.length} enchants active!`);
})();
