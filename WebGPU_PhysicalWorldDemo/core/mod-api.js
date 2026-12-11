// ============================================================================
// core/mod-api.js — Unified Declarative Modding API, Schema Discovery,
// Static Validator, 60 FPS Safety Clamper, Undo/Redo Stack & Cindy/IDE Live Bridge
//
// Works BOTH inside the WebGPU Browser Engine (window.WF.ModAPI) AND headlessly
// in Node.js (module.exports) so Cindy Skills / Cindy Plugins can validate &
// simulate .wfmod.json packs deterministically with ZERO eval / arbitrary code!
// ============================================================================
(function (root) {
  const isBrowser = typeof window !== 'undefined';
  const WF = isBrowser ? (window.WF = window.WF || {}) : (root.WF || {});

  const PROTOCOL_VERSION = 'wf-mod-ops/v1';

  // Strict 60 FPS Performance & Balance Safety Budgets (enforced on all AI/User Mods!)
  const SAFETY_BUDGETS = Object.freeze({
    scaleMul:      { min: 0.70, max: 5.50 },
    dmgMul:        { min: 0.30, max: 4.00 },
    rangeMul:      { min: 0.50, max: 2.50 },
    blastMul:      { min: 0.50, max: 2.20 },
    heatCapMul:    { min: 0.50, max: 3.00 },
    coolMul:       { min: 0.40, max: 3.00 },
    slots:         { min: 1,    max: 10   },
    subCount:      { min: 1,    max: 6    },
    impactForce:   { min: 0,    max: 95000 },
    moveSpeed:     { min: 3.0,  max: 24.0 },
    turnRate:      { min: 0.8,  max: 18.0 },
    skillDur:      { min: 1.0,  max: 12.0 },
    skillCd:       { min: 2.0,  max: 30.0 },
    maxPrimitives: 48,
    maxVfxSteps:   5,
    maxOpsPerPack: 80,
  });

  // Canonical static fallback enumerations (augmented live from WF.* registries in browser!)
  const DEFAULT_ENUMS = {
    vfxKinds: [
      'wpnProj', 'vlsMissile', 'homingMissile', 'flameJet', 'orbitalBeacon',
      'projectile', 'meteor', 'gravityWell', 'downpourZone', 'tornado',
      'laserBeam', 'railBeam', 'pulseBeam', 'mechaBeam', 'slash',
      'lightningBolt', 'lightningArc', 'shockwave', 'frostNova', 'natureBloom', 'dashRing',
    ],
    mechaSlots: ['frame', 'armor', 'engine', 'chassis', 'legs', 'torso', 'core', 'shoulder', 'back', 'arms'],
    mechaTopologies: ['humanoid', 'tank', 'carrier'],
    mechaScaleClasses: ['S', 'M', 'L', 'XL'],
    locomotionModes: ['human', 'dread', 'sentinel', 'hexapod', 'wheeled', 'tracked', 'hover'],
    torsoSkillIds: [
      'stealth', 'scan_pulse', 'aegis_field', 'arcane_surge', 'afterburner',
      'siege_anchor', 'dome_barrier', 'imperator_wrath', 'leviathan_rift',
    ],
    torsoMeshIds: [
      'naked', 'scout', 'scout_orb', 'standard', 'arcane', 'valkyrie',
      'bastion', 'juggernaut', 'titan_cathedral', 'titan_leviathan',
    ],
    armHandRules: ['universal', 'left_only', 'right_only', 'two_handed'],
    holdModes: ['channel', 'charge'],
    equipSlots: ['mainhand', 'offhand', 'head', 'chest', 'shoulders', 'gloves', 'boots', 'cape'],
    rarities: ['common', 'magic', 'rare', 'legendary', 'mythic'],
    vfxAuras: ['inferno_rings', 'frost_orbit', 'thunder_crown', 'void_singularity', 'gale_tempest', 'none'],
    weaponKeys: ['sword', 'axe', 'crossbow', 'spear', 'dualblades', 'staff'],
    behaviorTriggers: ['onAttack', 'onHit', 'onKill', 'onDash', 'onTick'],
    behaviorActions: [
      'meteor_call', 'sky_bolt_proc', 'frost_nova_pulse', 'void_echo_dash',
      'tornado_proc', 'chain_lightning_proc', 'steam_burst', 'corpse_blast',
    ],
    monsterTopologies: ['humanoid', 'drone', 'hexapod', 'dreadnought', 'chicken_walker', 'war_titan'],
    vfxMotions: ['spiral_lance', 'rising_pillar', 'orbiting_shards'],
    meshPrimitives: ['box', 'frustum', 'limb', 'blob'],
    supportedOps: [
      'registerMesh', 'unregisterMesh',
      'registerIcon', 'unregisterIcon',
      'registerCustomVfx', 'registerVfxChain', 'unregisterVfx',
      'upsertItem', 'registerAffix', 'blockAffix', 'unblockAffix', 'blockAffixTag',
      'registerGemTier', 'setCharacterBase',
      'registerMechaPart', 'unregisterMechaPart', 'equipMechaLoadout',
      'registerElement', 'patchSkill', 'grantItem', 'grantGem',
    ],
  };

  const loadedMods = new Map(); // modId -> { modId, modName, version, enabled, pack, appliedAt, opsCount, undoOps, assetsSummary }
  const customIcons = new Map(); // iconId -> sanitized SVG string
  const undoStack = [];
  const redoStack = [];
  let _bridge = null;

  // Sanitize declarative SVG icon markup (strips any script/foreignObject/event handlers!)
  function sanitizeSvg(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/<\s*(script|foreignObject|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript\s*:/gi, '');
  }

  function getIconHtml(iconRef, fallback = '✨', sizePx = 18) {
    if (iconRef && customIcons.has(iconRef)) {
      const svg = customIcons.get(iconRef);
      return `<span class="wf-custom-icon" style="display:inline-flex;align-items:center;justify-content:center;width:${sizePx}px;height:${sizePx}px;vertical-align:middle;">${svg}</span>`;
    }
    return fallback || iconRef || '✨';
  }

  function clampNum(v, range, fallback) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.max(range.min, Math.min(range.max, v));
  }

  function getCapabilities() {
    const vfxKinds = WF.VfxEffects?.archetypes
      ? Array.from(WF.VfxEffects.archetypes.keys())
      : [...DEFAULT_ENUMS.vfxKinds];
    const torsoSkillIds = WF.Mecha?.getTorsoSkillIds
      ? WF.Mecha.getTorsoSkillIds()
      : [...DEFAULT_ENUMS.torsoSkillIds];
    const mechaParts = WF.Mecha?.parts ? {
      chassisIds: WF.Mecha.parts.legs.map((x) => x.id),
      torsoIds: WF.Mecha.parts.torso.map((x) => x.id),
      coreIds: WF.Mecha.parts.core.map((x) => x.id),
      shoulderIds: (WF.Mecha.parts.shoulder || []).map((x) => x.id),
      backIds: WF.Mecha.parts.back.map((x) => x.id),
      armIds: WF.Mecha.parts.arms.map((x) => x.id),
    } : {
      chassisIds: ['dread', 'sentinel', 'hexapod', 'wheeled', 'tracked', 'hover'],
      torsoIds: [...DEFAULT_ENUMS.torsoMeshIds],
      coreIds: ['plasma', 'arcane', 'cryo', 'void'],
      shoulderIds: ['railcannon', 'silo', 'pdlaser', 'micromis', 'sh_mortar', 'sh_flak'],
      backIds: ['wings', 'thruster', 'radiator', 'vls_bay', 'tesla_coil', 'chrono_pack', 'grav_gen', 'voidshield', 'dronebay', 'cathedral', 'magnet'],
      armIds: ['chainsword', 'laser', 'gatling', 'missile', 'claw', 'tesla', 'shield', 'volcano', '2h_chainaxe', '2h_flamer', '2h_railgun'],
    };
    const gemTiers = WF.Equipment?.GEM_TIERS
      ? Object.keys(WF.Equipment.GEM_TIERS)
      : ['common', 'magic', 'rare', 'legendary', 'mythic'];
    const affixIds = WF.Affixes?.getAll
      ? WF.Affixes.getAll().map((a) => a.id)
      : ['affix_dmg', 'affix_force', 'affix_wind', 'affix_radius', 'affix_move', 'affix_charge', 'affix_crit', 'affix_castpen', 'affix_wpnpen', 'affix_pickup'];

    return {
      protocol: PROTOCOL_VERSION,
      engine: 'WebGPU_PhysicalWorldDemo',
      runtime: isBrowser ? 'browser' : 'node-headless',
      supportedOps: [...DEFAULT_ENUMS.supportedOps],
      vfxKinds,
      vfxMotions: [...DEFAULT_ENUMS.vfxMotions],
      meshPrimitives: [...DEFAULT_ENUMS.meshPrimitives],
      customIcons: Array.from(customIcons.keys()),
      mecha: {
        ...mechaParts,
        version: '2.0',
        slots: [...DEFAULT_ENUMS.mechaSlots],
        topologies: [...DEFAULT_ENUMS.mechaTopologies],
        scaleClasses: [...DEFAULT_ENUMS.mechaScaleClasses],
        locomotionModes: [...DEFAULT_ENUMS.locomotionModes],
        torsoSkillIds,
        torsoMeshIds: [...DEFAULT_ENUMS.torsoMeshIds],
        armHandRules: [...DEFAULT_ENUMS.armHandRules],
        holdModes: [...DEFAULT_ENUMS.holdModes],
      },
      equipment: {
        slots: [...DEFAULT_ENUMS.equipSlots],
        rarities: [...DEFAULT_ENUMS.rarities],
        gemTiers,
        vfxAuras: [...DEFAULT_ENUMS.vfxAuras],
        weaponKeys: [...DEFAULT_ENUMS.weaponKeys],
        affixIds,
        behaviorTriggers: [...DEFAULT_ENUMS.behaviorTriggers],
        behaviorActions: [...DEFAULT_ENUMS.behaviorActions],
      },
      monsters: {
        topologies: [...DEFAULT_ENUMS.monsterTopologies],
      },
      safetyBudgets: SAFETY_BUDGETS,
    };
  }

  // ===================== Pure Deterministic Static Validator (Zero Eval!) =====================
  function validateOps(ops) {
    const caps = getCapabilities();
    const errors = [];
    const warnings = [];
    let estParticleBudget = 0;

    if (!Array.isArray(ops)) {
      return {
        ok: false,
        errors: [{ path: 'ops', code: 'ERR_NOT_ARRAY', message: 'ops 必须是操作指令数组', suggestion: '传入形如 [{ "op": "upsertItem", "data": {...} }] 的数组' }],
        warnings,
        budgetReport: { opsCount: 0, estParticleBudget: 0, within60FpsBudget: true },
      };
    }
    if (ops.length > SAFETY_BUDGETS.maxOpsPerPack) {
      errors.push({
        path: 'ops',
        code: 'ERR_TOO_MANY_OPS',
        message: `单次指令数量 ${ops.length} 超过安全上限 (${SAFETY_BUDGETS.maxOpsPerPack})`,
        suggestion: `拆分为 <= ${SAFETY_BUDGETS.maxOpsPerPack} 条指令`,
      });
    }

    const checkRange = (val, range, path) => {
      if (val === undefined) return;
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        errors.push({ path, code: 'ERR_INVALID_NUMBER', message: `${path} 必须是有限数字`, suggestion: `取值区间 [${range.min}, ${range.max}]` });
      } else if (val < range.min || val > range.max) {
        errors.push({
          path,
          code: 'ERR_BUDGET_LIMIT',
          message: `${path}=${val} 超出 60 FPS/平衡安全区间 [${range.min}, ${range.max}]`,
          suggestion: `建议调整至 ${Math.max(range.min, Math.min(range.max, val))}`,
        });
      }
    };

    ops.forEach((entry, i) => {
      const p = `ops[${i}]`;
      if (!entry || typeof entry !== 'object') {
        errors.push({ path: p, code: 'ERR_INVALID_OP', message: '指令必须是对象' });
        return;
      }
      const op = entry.op;
      const d = entry.data || entry.item || entry.torso || entry.part || entry;
      if (!caps.supportedOps.includes(op)) {
        errors.push({ path: `${p}.op`, code: 'ERR_UNKNOWN_OP', message: `不支持的指令 "${op}"`, suggestion: `合法指令: ${caps.supportedOps.join(', ')}` });
        return;
      }

      if (op === 'upsertItem') {
        if (!d.id || !d.name) errors.push({ path: `${p}.data`, code: 'ERR_MISSING_FIELDS', message: 'upsertItem 必须提供 id 与 name' });
        if (d.slot && !caps.equipment.slots.includes(d.slot)) {
          errors.push({ path: `${p}.data.slot`, code: 'ERR_UNKNOWN_SLOT', message: `非法装备部位 "${d.slot}"`, suggestion: `合法值: ${caps.equipment.slots.join(', ')}` });
        }
        if (d.rarity && !caps.equipment.rarities.includes(d.rarity)) {
          errors.push({ path: `${p}.data.rarity`, code: 'ERR_UNKNOWN_RARITY', message: `非法品质 "${d.rarity}"`, suggestion: `合法值: ${caps.equipment.rarities.join(', ')}` });
        }
        if (d.vfxAura && !caps.equipment.vfxAuras.includes(d.vfxAura)) {
          errors.push({ path: `${p}.data.vfxAura`, code: 'ERR_UNKNOWN_AURA', message: `非法光环 "${d.vfxAura}"`, suggestion: `合法值: ${caps.equipment.vfxAuras.join(', ')}` });
        }
      } else if (op === 'registerMechaPart') {
        const slot = entry.slot || d.slot;
        if (!caps.mecha.slots.includes(slot)) {
          errors.push({ path: `${p}.slot`, code: 'ERR_UNKNOWN_MECHA_SLOT', message: `非法机甲部件类型 "${slot}"`, suggestion: `合法值: ${caps.mecha.slots.join(', ')}` });
        }
        if (!d.id || !d.name) errors.push({ path: `${p}.data`, code: 'ERR_MISSING_FIELDS', message: 'registerMechaPart 必须提供 id 与 name' });
        if (slot === 'torso') {
          checkRange(d.scaleMul, SAFETY_BUDGETS.scaleMul, `${p}.data.scaleMul`);
          checkRange(d.dmgMul, SAFETY_BUDGETS.dmgMul, `${p}.data.dmgMul`);
          checkRange(d.rangeMul, SAFETY_BUDGETS.rangeMul, `${p}.data.rangeMul`);
          checkRange(d.blastMul, SAFETY_BUDGETS.blastMul, `${p}.data.blastMul`);
          checkRange(d.heatCapMul, SAFETY_BUDGETS.heatCapMul, `${p}.data.heatCapMul`);
          checkRange(d.coolMul, SAFETY_BUDGETS.coolMul, `${p}.data.coolMul`);
          checkRange(d.slots, SAFETY_BUDGETS.slots, `${p}.data.slots`);
          checkRange(d.skillDur, SAFETY_BUDGETS.skillDur, `${p}.data.skillDur`);
          checkRange(d.skillCd, SAFETY_BUDGETS.skillCd, `${p}.data.skillCd`);
          if (d.skillId && !caps.mecha.torsoSkillIds.includes(d.skillId)) {
            errors.push({ path: `${p}.data.skillId`, code: 'ERR_UNKNOWN_TORSO_SKILL', message: `未知躯干技能 "${d.skillId}"`, suggestion: `合法值: ${caps.mecha.torsoSkillIds.join(', ')}` });
          }
          if (d.meshTorsoId && !caps.mecha.torsoMeshIds.includes(d.meshTorsoId)) {
            warnings.push({ path: `${p}.data.meshTorsoId`, message: `meshTorsoId "${d.meshTorsoId}" 未在内置网格库中，将回退至 standard` });
          }
        }
      } else if (op === 'registerMesh') {
        if (!d.id || !Array.isArray(d.primitives) || d.primitives.length === 0) {
          errors.push({ path: `${p}.data`, code: 'ERR_INVALID_MESH', message: 'registerMesh 必须提供 id 与非空 primitives 数组' });
        } else if (d.primitives.length > SAFETY_BUDGETS.maxPrimitives) {
          errors.push({ path: `${p}.data.primitives`, code: 'ERR_BUDGET_LIMIT', message: `网格图元数 ${d.primitives.length} 超出上限 (${SAFETY_BUDGETS.maxPrimitives})`, suggestion: `精简至 <= ${SAFETY_BUDGETS.maxPrimitives} 个图元` });
        } else {
          d.primitives.forEach((pr, pi) => {
            if (!DEFAULT_ENUMS.meshPrimitives.includes(pr.type)) {
              errors.push({ path: `${p}.data.primitives[${pi}].type`, code: 'ERR_UNKNOWN_PRIMITIVE', message: `未知几何图元 "${pr.type}"`, suggestion: `合法值: ${DEFAULT_ENUMS.meshPrimitives.join(', ')}` });
            }
          });
        }
      } else if (op === 'registerIcon') {
        if (!d.id || !d.svg) errors.push({ path: `${p}.data`, code: 'ERR_INVALID_ICON', message: 'registerIcon 必须提供 id 与 svg 字符串' });
      } else if (op === 'registerCustomVfx') {
        if (!d.id) errors.push({ path: `${p}.data.id`, code: 'ERR_MISSING_ID', message: 'registerCustomVfx 必须提供 id' });
        if (!d.motion || !DEFAULT_ENUMS.vfxMotions.includes(d.motion)) {
          errors.push({ path: `${p}.data.motion`, code: 'ERR_UNKNOWN_MOTION', message: `未知自定义特效运动模型 "${d.motion}"`, suggestion: `合法值: ${DEFAULT_ENUMS.vfxMotions.join(', ')}` });
        }
        if (d.impact?.subCount !== undefined) checkRange(d.impact.subCount, SAFETY_BUDGETS.subCount, `${p}.data.impact.subCount`);
        estParticleBudget += 16;
      } else if (op === 'registerVfxChain') {
        if (!d.id) errors.push({ path: `${p}.data.id`, code: 'ERR_MISSING_ID', message: 'registerVfxChain 必须提供 id' });
        if (Array.isArray(d.steps)) {
          if (d.steps.length === 0) {
            errors.push({ path: `${p}.data.steps`, code: 'ERR_EMPTY_STEPS', message: 'registerVfxChain 的 steps 不能为空数组' });
          } else if (d.steps.length > SAFETY_BUDGETS.maxVfxSteps) {
            errors.push({ path: `${p}.data.steps`, code: 'ERR_BUDGET_LIMIT', message: `VFX 时间轴步数 ${d.steps.length} 超出 60 FPS 上限 (${SAFETY_BUDGETS.maxVfxSteps})`, suggestion: `精简至 <= ${SAFETY_BUDGETS.maxVfxSteps} 步` });
          }
          d.steps.forEach((st, si) => {
            if (!st?.kind || !caps.vfxKinds.includes(st.kind)) {
              errors.push({ path: `${p}.data.steps[${si}].kind`, code: 'ERR_UNKNOWN_VFX', message: `未知特效步原型 "${st?.kind}"`, suggestion: `合法原型: ${caps.vfxKinds.join(', ')}` });
            }
            if (st?.force !== undefined) checkRange(st.force, SAFETY_BUDGETS.impactForce, `${p}.data.steps[${si}].force`);
          });
          estParticleBudget += d.steps.length * 10;
        } else {
          const baseKind = d.base || d.launch;
          if (!baseKind || !caps.vfxKinds.includes(baseKind)) {
            errors.push({ path: `${p}.data.base`, code: 'ERR_UNKNOWN_VFX', message: `未知基础特效原型 "${baseKind}"`, suggestion: `合法原型: ${caps.vfxKinds.join(', ')}` });
          }
          if (d.onImpact?.count !== undefined) {
            checkRange(d.onImpact.count, SAFETY_BUDGETS.subCount, `${p}.data.onImpact.count`);
            estParticleBudget += (d.onImpact.count || 0) * 8;
          }
          estParticleBudget += 12;
        }
      } else if (op === 'setCharacterBase') {
        checkRange(d.moveSpeed, SAFETY_BUDGETS.moveSpeed, `${p}.data.moveSpeed`);
        checkRange(d.turnRate, SAFETY_BUDGETS.turnRate, `${p}.data.turnRate`);
      } else if (op === 'registerGemTier') {
        if (!d.id || !d.name) errors.push({ path: `${p}.data`, code: 'ERR_MISSING_FIELDS', message: 'registerGemTier 必须提供 id 与 name' });
      } else if (op === 'registerAffix') {
        if (!d.id || !d.key || !d.label) errors.push({ path: `${p}.data`, code: 'ERR_MISSING_FIELDS', message: 'registerAffix 必须提供 id, key, label' });
      }
    });

    return {
      ok: errors.length === 0,
      errors,
      warnings,
      budgetReport: {
        opsCount: ops.length,
        estParticleBudget,
        within60FpsBudget: estParticleBudget <= 240,
      },
    };
  }

  // ===================== Declarative Parametric 3D Mesh Compiler (Pure Data -> GPU Buffer!) =====================
  function installCustomMesh(spec) {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A || !spec?.id || !Array.isArray(spec.primitives)) return false;
    A.registerFactory(spec.id, () => {
      const b = new MB();
      const rng = WF.mulberry32 ? WF.mulberry32(9001) : Math.random;
      for (const pr of spec.primitives) {
        const pm = pr.pm || 0;
        if (pr.type === 'box') {
          const [x, y, z] = pr.pos || [0, 0, 0];
          const [w, h, d] = pr.size || [1, 1, 1];
          b.addBox(x, y, z, w, h, d, pr.color || [0.7, 0.8, 0.9], 0, 0, pm);
        } else if (pr.type === 'frustum') {
          const [x, y, z] = pr.pos || [0, 0, 0];
          b.addFrustum(x, y, z, pr.rBottom ?? 0.5, pr.rTop ?? 0.1, pr.height ?? 1.0, pr.segs || 6, pr.colorBottom || [0.5, 0.7, 0.9], pr.colorTop || pr.colorBottom || [0.8, 0.95, 1.0], 0, 0, pm);
        } else if (pr.type === 'limb') {
          b.addLimb(pr.from || [0, 0, 0], pr.to || [0, 1, 0], pr.r0 ?? 0.15, pr.r1 ?? 0.12, pr.segs || 6, 0, 0, pr.color0 || [0.6, 0.8, 1.0], pr.color1 || pr.color0 || [0.9, 0.95, 1.0], pm);
        } else if (pr.type === 'blob') {
          const [x, y, z] = pr.pos || [0, 0, 0];
          const [rx, ry, rz] = pr.radius || [0.4, 0.4, 0.4];
          b.addIcoBlob(x, y, z, rx, ry, rz, pr.color || [0.6, 0.9, 1.0], 1.0, pm, pr.jitter ?? 0.03, rng);
        }
      }
      return b.build();
    }, 'custom');
    return true;
  }

  // ===================== Self-Contained Mod Directory Package Loader (mods/<modId>/) =====================
  // Mods live 100% inside their own folder (assets, meshes, icons, VFX code, chassis/weapon logic, entry.js).
  // The engine provides ONLY a scoped lifecycle context `ctx` and automatically tracks & cleans up EVERY
  // resource registered by the Mod when `unloadMod(modId)` is called!
  const registeredPackages = new Map(); // modId -> { meta, mount(ctx), unmount?(ctx) }
  const availableCatalog = new Map();   // modId -> discovery metadata registered by mods/index.js

  function registerAvailableMod(meta) {
    if (!meta || !meta.id) return false;
    availableCatalog.set(meta.id, Object.assign({ source: 'folder' }, meta));
    WF.EventBus?.emit('modapi:catalogChanged', { mods: getAvailableMods() });
    return true;
  }

  function getAvailableMods() {
    return Array.from(availableCatalog.values());
  }

  async function discoverMods(indexPath = 'mods/index.js') {
    if (!isBrowser) return getAvailableMods();
    try {
      await loadScriptTag(indexPath);
    } catch (_) {
      // Optional: if mods/index.js does not exist, users can still load any folder path or local JSON file!
    }
    WF.EventBus?.emit('modapi:catalogChanged', { mods: getAvailableMods() });
    return getAvailableMods();
  }

  function loadScriptTag(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`;
      s.onload = () => { s.remove(); resolve(); };
      s.onerror = () => { s.remove(); reject(new Error(`无法加载 Mod 脚本: ${src}`)); };
      document.head.appendChild(s);
    });
  }

  function defineMod(modDef) {
    if (!modDef || !modDef.id || typeof modDef.mount !== 'function') {
      throw new Error('defineMod 必须包含 id 与 mount(ctx) 函数');
    }
    registeredPackages.set(modDef.id, modDef);
    return modDef;
  }

  function createModContext(modId) {
    const cleanups = [];
    const counts = { meshes: 0, icons: 0, vfx: 0, mechaParts: 0, items: 0, hooks: 0 };
    const prevLoadout = WF.Mecha?.loadout ? JSON.parse(JSON.stringify(WF.Mecha.loadout)) : null;
    let loadoutChanged = false;

    const ctx = {
      modId,
      WF,
      MeshBuilder: WF.MeshBuilder,
      mulberry32: WF.mulberry32,
      terrainHeight: (...a) => WF.terrainHeight(...a),

      // 1) Register Mod's OWN 3D WebGPU Mesh factory directly (built inside mods/<id>/assets/meshes.js!)
      registerMesh(id, factoryFn) {
        if (!WF.Services?.assets || !id || typeof factoryFn !== 'function') return;
        WF.Services.assets.registerFactory(id, factoryFn, 'custom');
        counts.meshes++;
        cleanups.push(() => WF.Services.assets.unregister?.(id, 'custom'));
      },

      // 2) Register Mod's OWN SVG Icon (defined inside mods/<id>/assets/icons.js!)
      registerIcon(id, svgStr) {
        if (!id || !svgStr) return;
        customIcons.set(id, sanitizeSvg(svgStr));
        counts.icons++;
        cleanups.push(() => customIcons.delete(id));
      },

      // 3) Register Mod's OWN Custom 3D VFX Archetype { update, emitWind, render } (written inside mods/<id>/vfx/!)
      registerVfx(kind, vfxDef) {
        if (!WF.VfxEffects || !kind || !vfxDef) return;
        WF.VfxEffects.register(kind, vfxDef);
        counts.vfx++;
        cleanups.push(() => WF.VfxEffects.unregister?.(kind));
      },

      // 4) Register Mod's OWN Mecha Part (with its own onRender / onUpdate / onDash / onFire / onActive!)
      registerMechaPart(slot, partDef) {
        if (!WF.Mecha?.registerPart || !slot || !partDef?.id) return;
        WF.Mecha.registerPart(slot, partDef);
        counts.mechaParts++;
        cleanups.push(() => WF.Mecha.unregisterPart?.(slot, partDef.id));
      },

      // 5) Register Mod's OWN Torso [5] Tactical Skill Logic
      registerTorsoSkill(skillId, fn) {
        if (!WF.Mecha?.registerTorsoSkill || !skillId || typeof fn !== 'function') return;
        WF.Mecha.registerTorsoSkill(skillId, fn);
        counts.hooks++;
      },

      // 5B) Register Mod's OWN Independent Mecha UI Layout (auto-unregistered on unload!)
      registerMechaUiLayout(layoutId, layoutDef) {
        if (!WF.MechaUI?.registerLayout || !layoutId || !layoutDef) return;
        WF.MechaUI.registerLayout(layoutId, layoutDef);
        counts.hooks++;
        cleanups.push(() => WF.MechaUI.unregisterLayout?.(layoutId));
      },

      // 6) Register Equipment / Gem Tier / Grant Items
      registerGemTier(def) {
        if (WF.Equipment?.registerGemTier) { WF.Equipment.registerGemTier(def); }
      },
      registerItem(tpl, autoGrant = true) {
        if (!WF.Equipment) return;
        WF.Equipment.registerTemplate?.(tpl);
        if (autoGrant && WF.Equipment.instantiateItem && WF.Equipment.addToInventory) {
          WF.Equipment.addToInventory(WF.Equipment.instantiateItem(tpl));
        }
        counts.items++;
      },
      grantGem(type, tier) {
        if (WF.Equipment?.createWeaponGem && WF.Equipment?.addToInventory) {
          WF.Equipment.addToInventory(WF.Equipment.createWeaponGem(type, tier));
        }
      },
      equipMechaLoadout(patch) {
        if (!WF.Mecha?.loadout || !patch) return;
        loadoutChanged = true;
        const L = WF.Mecha.loadout;
        if (patch.legs) L.legs = patch.legs;
        if (patch.frame) { L.frame = patch.frame; L.customTorsoId = null; }
        if (patch.armor) { L.armor = patch.armor; L.customTorsoId = null; }
        if (patch.torso && !patch.frame && !patch.armor) {
          L.torso = patch.torso;
          L.customTorsoId = patch.torso;
        }
        if (patch.core) L.core = patch.core;
        if (patch.larmId !== undefined) L.larmId = patch.larmId;
        if (patch.rarmId !== undefined) L.rarmId = patch.rarmId;
        if (patch.twoHandId !== undefined) L.twoHandId = patch.twoHandId;
        if (patch.lshoulderId !== undefined) L.lshoulderId = patch.lshoulderId;
        if (patch.rshoulderId !== undefined) L.rshoulderId = patch.rshoulderId;
        if (patch.socketMap && typeof patch.socketMap === 'object') {
          L.socketMap = Object.assign({}, patch.socketMap);
          WF.Mecha.reconcileSocketsToFrame?.(false);
        } else if (Array.isArray(patch.back)) {
          L.socketMap = {};
          WF.Mecha.syncBackList?.();
          for (const bpId of patch.back) WF.Mecha.equipPart?.('back', bpId);
        } else if (patch.frame) {
          WF.Mecha.reconcileSocketsToFrame?.(false);
        }
        WF.Character?.recompute?.();
        WF.EventBus?.emit('skills:updated');
        WF.MechaUI?.render?.();
      },
      onCleanup(fn) {
        if (typeof fn === 'function') cleanups.push(fn);
      },
      _getCounts: () => counts,
      _dispose() {
        for (let i = cleanups.length - 1; i >= 0; i--) {
          try { cleanups[i](); } catch (err) { console.warn('[ModAPI] cleanup error:', err); }
        }
        if (loadoutChanged && prevLoadout && WF.Mecha?.loadout) {
          Object.assign(WF.Mecha.loadout, prevLoadout);
          WF.Character?.recompute?.();
          WF.EventBus?.emit('skills:updated');
          WF.Mecha.registerPart('core', WF.Mecha.parts.core[0]);
        }
        return cleanups.length + (loadoutChanged ? 1 : 0);
      },
    };
    return ctx;
  }

  async function loadModDirectory(folderPath, expectedId) {
    if (!isBrowser) throw new Error('loadModDirectory 仅支持浏览器运行时');
    const baseDir = folderPath.replace(/\/+$/, '');
    // Load the Mod's own entry.js (which loads all its own sibling files inside mods/<id>/!)
    await loadScriptTag(`${baseDir}/entry.js`);
    const modDef = expectedId
      ? registeredPackages.get(expectedId)
      : Array.from(registeredPackages.values()).pop();
    if (!modDef) throw new Error(`Mod 目录 ${baseDir}/entry.js 未调用 WF.ModAPI.defineMod(...)`);

    // If Mod declares sub-scripts inside its own folder, load them all in order!
    if (Array.isArray(modDef.scripts) && modDef.scripts.length > 0) {
      for (const rel of modDef.scripts) {
        await loadScriptTag(`${baseDir}/${rel}`);
      }
    }

    const modId = modDef.id;
    if (loadedMods.has(modId)) unloadMod(modId, true);

    const ctx = createModContext(modId);
    await modDef.mount(ctx);
    const counts = ctx._getCounts();

    loadedMods.set(modId, {
      modId,
      modName: modDef.name || modId,
      version: modDef.version || '1.0.0',
      description: modDef.description || '',
      folder: baseDir,
      files: modDef.scripts || ['entry.js'],
      isModuleMod: true,
      enabled: true,
      opsCount: counts.meshes + counts.icons + counts.vfx + counts.mechaParts + counts.items,
      counts,
      appliedAt: new Date().toISOString().slice(0, 19),
      _ctx: ctx,
      _modDef: modDef,
    });
    WF.EventBus?.emit('modapi:modsChanged', { mods: getLoadedMods() });
    return { ok: true, modId, modName: modDef.name || modId, counts, folder: baseDir };
  }

  // ===================== Composite Declarative VFX Chain Builder (Pure Data!) =====================
  function installVfxChain(spec) {
    if (!WF.VfxEffects) return false;
    const steps = Array.isArray(spec.steps) && spec.steps.length > 0 ? spec.steps.slice(0, SAFETY_BUDGETS.maxVfxSteps) : null;
    const baseKind = spec.base || spec.launch || steps?.[0]?.kind || 'vlsMissile';
    const baseDef = WF.VfxEffects.archetypes.get(baseKind);
    if (!baseDef) return false;

    const customRgb = Array.isArray(spec.rgb) ? spec.rgb : (Array.isArray(steps?.[0]?.rgb) ? steps[0].rgb : null);
    const onImpact = spec.onImpact || null;
    const subCount = clampNum(onImpact?.count, SAFETY_BUDGETS.subCount, 4);

    WF.VfxEffects.register(spec.id, {
      update(ds, dt, ctx, idx) {
        if (customRgb && !ds._rgbPatched) { ds.rgb = customRgb; ds._rgbPatched = true; }
        // Multi-step timeline chain emitter (steps[1..N] fire automatically at their delay timestamp!)
        if (steps && steps.length > 1) {
          ds._firedSteps = ds._firedSteps || new Set([0]);
          for (let si = 1; si < steps.length; si++) {
            const st = steps[si];
            if (!ds._firedSteps.has(si) && (ds.age || 0) >= (st.delay || si * 0.15)) {
              ds._firedSteps.add(si);
              WF.VfxEffects.spawn({
                kind: st.kind, x: ds.x, y: ds.y ?? (WF.terrainHeight(ds.x, ds.z) + 1.0), z: ds.z,
                targetX: ds.targetX ?? ds.x, targetZ: ds.targetZ ?? ds.z,
                radius: st.radius || 7.0, dmgScale: st.dmgScale || 1.8,
                strength: (st.force || 18000) * 0.002,
                rgb: Array.isArray(st.rgb) ? st.rgb : (ds.rgb || [1.0, 0.55, 0.2]),
                age: 0, maxAge: 1.4, hitIds: new Set(),
              });
            }
          }
        }
        const alive = baseDef.update ? baseDef.update(ds, dt, ctx, idx) : (ds.age < ds.maxAge);
        if (alive === false && onImpact) {
          const ix = ds.x, iz = ds.z;
          const iy = WF.terrainHeight(ix, iz) + 1.4;
          if (onImpact.template === 'cluster_submunition' || onImpact.spawn === 'cluster_submunition') {
            const elem = onImpact.elem || spec.elemId || 'fire';
            const subRgb = customRgb || (elem === 'ice' ? [0.46, 0.94, 1.0] : elem === 'lightning' ? [0.76, 0.52, 1.0] : [1.0, 0.48, 0.14]);
            for (let b = 0; b < subCount; b++) {
              const a = (b / subCount) * Math.PI * 2 + 0.35;
              const bx = Math.cos(a), bz = Math.sin(a);
              WF.VfxEffects.spawn({
                kind: 'wpnProj', projMesh: 'orb', elemId: elem,
                x: ix, y: iy, z: iz,
                vx: bx * 11.0, vy: 9.0, vz: bz * 11.0, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz),
                targetX: ix + bx * 8.5, targetZ: iz + bz * 8.5,
                radius: clampNum(onImpact.radius, { min: 2, max: 10 }, 5.0),
                hitRadius: 1.2, strength: 30, dmgScale: (ds.dmgScale || 1.5) * 0.65,
                heat: elem === 'fire' ? (onImpact.heat ?? 5.5) : 0,
                frost: elem === 'ice' ? (onImpact.frost ?? 6.5) : 0,
                cKind: elem === 'ice' ? 2 : elem === 'lightning' ? 10 : 1,
                enchantId: elem === 'ice' ? 2 : elem === 'lightning' ? 5 : 1,
                grenade: true, isCharged: true, hitIds: new Set(), hitStepTimer: 0,
                age: 0, maxAge: 0.72, spin: 0, rgb: subRgb,
              });
            }
          } else if (onImpact.template === 'chain_lightning') {
            WF.VfxEffects.triggerChainLightning(ix, iz, 13.0, ds.dmgScale || 1.8, Math.min(6, subCount), true, ctx);
          }
        }
        return alive;
      },
      emitWind: baseDef.emitWind ? (ds, fade, y, ck, sn, ctx) => baseDef.emitWind(ds, fade, y, ck, sn, ctx) : undefined,
      render: baseDef.render ? (ds, y, fade, ctx) => baseDef.render(ds, y, fade, ctx) : undefined,
    });
    return true;
  }

  // ===================== Transactional Ops Executor + Undo Stack =====================
  function applyOps(ops, opts = {}) {
    const report = validateOps(ops);
    if (!report.ok) {
      return { ok: false, dryRun: !!opts.dryRun, applied: 0, ...report };
    }
    if (opts.dryRun) {
      return { ok: true, dryRun: true, applied: 0, ...report };
    }

    const undoOps = [];
    let applied = 0;

    for (const entry of ops) {
      const op = entry.op;
      const d = entry.data || entry.item || entry.torso || entry.part || entry;

      if (op === 'registerMesh') {
        if (installCustomMesh(d)) {
          undoOps.push({ op: 'unregisterMesh', data: { id: d.id } });
          applied++;
        }
      } else if (op === 'unregisterMesh') {
        if (WF.Services?.assets?.unregister?.(d.id || entry.id, 'custom')) applied++;
      } else if (op === 'registerIcon') {
        customIcons.set(d.id, sanitizeSvg(d.svg));
        undoOps.push({ op: 'unregisterIcon', data: { id: d.id } });
        applied++;
      } else if (op === 'unregisterIcon') {
        if (customIcons.delete(d.id || entry.id)) applied++;
      } else if (op === 'unregisterVfx') {
        if (WF.VfxEffects?.unregister?.(d.id || entry.id)) applied++;
      } else if (op === 'upsertItem' && WF.Equipment) {
        if (WF.Equipment.registerTemplate) WF.Equipment.registerTemplate(d);
        else if (WF.Equipment.registerItemTemplate) WF.Equipment.registerItemTemplate(d);
        if (d.autoGrant !== false && WF.Equipment.instantiateItem && WF.Equipment.addToInventory) {
          WF.Equipment.addToInventory(WF.Equipment.instantiateItem(d));
        }
        applied++;
      } else if (op === 'registerAffix' && WF.Affixes?.registerPack) {
        const def = Object.assign({}, d);
        if (typeof def.fmt !== 'function') {
          const suffix = def.unit || '%';
          def.fmt = (v) => `${def.label} +${Math.round(v * (suffix === '%' ? 100 : 1))}${suffix}`;
        }
        WF.Affixes.registerPack([def]);
        applied++;
      } else if (op === 'blockAffix' && WF.Affixes?.blockAffix) {
        const id = d.id || entry.id;
        WF.Affixes.blockAffix(id);
        undoOps.push({ op: 'unblockAffix', data: { id } });
        applied++;
      } else if (op === 'unblockAffix' && WF.Affixes?.unblockAffix) {
        const id = d.id || entry.id;
        WF.Affixes.unblockAffix(id);
        undoOps.push({ op: 'blockAffix', data: { id } });
        applied++;
      } else if (op === 'blockAffixTag' && WF.Affixes?.blockTag) {
        WF.Affixes.blockTag(d.tag || entry.tag);
        applied++;
      } else if (op === 'registerGemTier' && WF.Equipment?.registerGemTier) {
        WF.Equipment.registerGemTier(d);
        applied++;
      } else if (op === 'setCharacterBase' && WF.Character?.setBase) {
        const prev = {};
        for (const k of Object.keys(d)) prev[k] = WF.Character.base[k];
        WF.Character.setBase(d);
        undoOps.push({ op: 'setCharacterBase', data: prev });
        applied++;
      } else if (op === 'registerMechaPart' && WF.Mecha?.registerPart) {
        const slot = entry.slot || d.slot;
        const partDef = Object.assign({}, d);
        if (slot === 'torso') {
          partDef.scaleMul   = clampNum(partDef.scaleMul, SAFETY_BUDGETS.scaleMul, 1.44);
          partDef.dmgMul     = clampNum(partDef.dmgMul, SAFETY_BUDGETS.dmgMul, 1.12);
          partDef.rangeMul   = clampNum(partDef.rangeMul, SAFETY_BUDGETS.rangeMul, 1.10);
          partDef.blastMul   = clampNum(partDef.blastMul, SAFETY_BUDGETS.blastMul, 1.06);
          partDef.heatCapMul = clampNum(partDef.heatCapMul, SAFETY_BUDGETS.heatCapMul, 1.05);
          partDef.coolMul    = clampNum(partDef.coolMul, SAFETY_BUDGETS.coolMul, 1.05);
          partDef.slots      = Math.round(clampNum(partDef.slots, SAFETY_BUDGETS.slots, 4));
          partDef.armOff     = partDef.armOff || (1.0 + Math.min(0.55, (partDef.scaleMul - 1.0) * 0.28));
          partDef.spdMul     = partDef.spdMul || Math.max(0.68, 1.25 - partDef.scaleMul * 0.18);
          partDef.tier       = partDef.tier || (partDef.scaleMul >= 2.5 ? 'Boss巨型' : partDef.scaleMul >= 1.85 ? '重型' : partDef.scaleMul >= 1.3 ? '中型' : '轻型');
          partDef.skillIcon  = partDef.skillIcon || '✨';
          partDef.skillName  = partDef.skillName || '战术力场';
          partDef.skillDesc  = partDef.skillDesc || 'Mod 自定义躯干战术技能';
        }
        WF.Mecha.registerPart(slot, partDef);
        undoOps.push({ op: 'unregisterMechaPart', slot, data: { id: partDef.id } });
        applied++;
      } else if (op === 'unregisterMechaPart' && WF.Mecha?.unregisterPart) {
        const slot = entry.slot || d.slot;
        if (WF.Mecha.unregisterPart(slot, d.id || entry.id)) applied++;
      } else if (op === 'equipMechaLoadout' && WF.Mecha?.loadout) {
        const prev = JSON.parse(JSON.stringify(WF.Mecha.loadout));
        const L = WF.Mecha.loadout;
        if (d.legs) L.legs = d.legs;
        if (d.frame) { L.frame = d.frame; L.customTorsoId = null; }
        if (d.armor) { L.armor = d.armor; L.customTorsoId = null; }
        if (d.torso && !d.frame && !d.armor) { L.torso = d.torso; L.customTorsoId = d.torso; }
        if (d.core) L.core = d.core;
        if (d.larmId !== undefined) L.larmId = d.larmId;
        if (d.rarmId !== undefined) L.rarmId = d.rarmId;
        if (d.twoHandId !== undefined) L.twoHandId = d.twoHandId;
        if (d.lshoulderId !== undefined) L.lshoulderId = d.lshoulderId;
        if (d.rshoulderId !== undefined) L.rshoulderId = d.rshoulderId;
        if (d.socketMap && typeof d.socketMap === 'object') {
          L.socketMap = Object.assign({}, d.socketMap);
          WF.Mecha.reconcileSocketsToFrame?.(false);
        } else if (Array.isArray(d.back)) {
          L.socketMap = {};
          WF.Mecha.syncBackList?.();
          for (const bpId of d.back) WF.Mecha.equipPart?.('back', bpId);
        } else if (d.frame) {
          WF.Mecha.reconcileSocketsToFrame?.(false);
        }
        WF.Character?.recompute?.();
        WF.EventBus?.emit('skills:updated');
        WF.MechaUI?.render?.();
        undoOps.push({ op: 'equipMechaLoadout', data: prev });
        applied++;
      } else if (op === 'registerVfxChain') {
        if (installVfxChain(d)) {
          undoOps.push({ op: 'unregisterVfx', data: { id: d.id } });
          applied++;
        }
      } else if (op === 'registerElement' && WF.Skills?.registerElement) {
        WF.Skills.registerElement(d);
        applied++;
      } else if (op === 'patchSkill' && WF.Skills?.list) {
        const sk = WF.Skills.list.find((s) => s.id === d.id) || WF.Skills.list[d.index];
        if (sk) {
          if (typeof d.maxRange === 'number') sk.maxRange = clampNum(d.maxRange, { min: 8, max: 48 }, sk.maxRange);
          if (typeof d.radius === 'number')   sk.radius   = clampNum(d.radius, { min: 3, max: 36 }, sk.radius);
          if (typeof d.heat === 'number')     sk.heat     = clampNum(d.heat, { min: 0, max: 12 }, sk.heat);
          if (typeof d.frost === 'number')    sk.frost    = clampNum(d.frost, { min: 0, max: 12 }, sk.frost);
          applied++;
        }
      } else if (op === 'grantItem' && WF.Equipment) {
        const tpl = WF.Equipment.TEMPLATES?.find?.((t) => t.id === (d.templateId || d.id)) || d;
        const inst = WF.Equipment.instantiateItem?.(tpl, d.rarity);
        if (inst) { WF.Equipment.addToInventory?.(inst); applied++; }
      } else if (op === 'grantGem' && WF.Equipment) {
        const g = WF.Equipment.createWeaponGem?.(d.type, d.tier);
        if (g) { WF.Equipment.addToInventory?.(g); applied++; }
      }
    }

    if (opts.recordUndo !== false && undoOps.length > 0) {
      undoStack.push({ modId: opts.modId || 'custom', ops, undoOps, ts: Date.now() });
      if (undoStack.length > 30) undoStack.shift();
      redoStack.length = 0;
    }

    WF.EventBus?.emit('modapi:applied', { modId: opts.modId || 'custom', applied });
    return { ok: true, dryRun: false, applied, undoOps, ...report };
  }

  // Convert legacy Phase-4 .json pack OR new .wfmod.json (with `ops`) cleanly into Ops & apply!
  function packToOps(pack) {
    if (!pack || typeof pack !== 'object') return [];
    if (Array.isArray(pack.ops)) return pack.ops;
    const ops = [];
    if (pack.characterBase) ops.push({ op: 'setCharacterBase', data: pack.characterBase });
    if (Array.isArray(pack.gemTiers)) pack.gemTiers.forEach((g) => ops.push({ op: 'registerGemTier', data: g }));
    if (Array.isArray(pack.affixes)) pack.affixes.forEach((a) => ops.push({ op: 'registerAffix', data: a }));
    if (Array.isArray(pack.blockedAffixes)) pack.blockedAffixes.forEach((id) => ops.push({ op: 'blockAffix', data: { id } }));
    if (Array.isArray(pack.blockedTags)) pack.blockedTags.forEach((tag) => ops.push({ op: 'blockAffixTag', data: { tag } }));
    if (Array.isArray(pack.items)) pack.items.forEach((item) => ops.push({ op: 'upsertItem', data: item }));
    if (Array.isArray(pack.mechaParts)) pack.mechaParts.forEach((mp) => ops.push({ op: 'registerMechaPart', slot: mp.slot, data: mp }));
    if (Array.isArray(pack.vfxChains)) pack.vfxChains.forEach((vc) => ops.push({ op: 'registerVfxChain', data: vc }));
    if (Array.isArray(pack.grantGems)) pack.grantGems.forEach((g) => ops.push({ op: 'grantGem', data: g }));
    return ops;
  }

  function applyModPack(pack, opts = {}) {
    const ops = packToOps(pack);
    const modId = pack.modId || pack.modName || `mod_${Date.now()}`;
    // If same modId is already loaded, cleanly unload old version first so re-loading never duplicates!
    if (!opts.dryRun && loadedMods.has(modId)) {
      unloadMod(modId, true);
    }
    const res = applyOps(ops, { ...opts, modId });
    if (res.ok && !opts.dryRun) {
      const counts = { meshes: 0, icons: 0, vfx: 0, mechaParts: 0, items: 0 };
      for (const e of ops) {
        if (e.op === 'registerMesh') counts.meshes++;
        else if (e.op === 'registerIcon') counts.icons++;
        else if (e.op === 'registerCustomVfx' || e.op === 'registerVfxChain') counts.vfx++;
        else if (e.op === 'registerMechaPart') counts.mechaParts++;
        else if (e.op === 'upsertItem') counts.items++;
      }
      loadedMods.set(modId, {
        modId,
        modName: pack.modName || modId,
        version: pack.version || '1.0.0',
        description: pack.description || '',
        enabled: true,
        opsCount: ops.length,
        counts,
        appliedAt: new Date().toISOString().slice(0, 19),
        undoOps: (res.undoOps || []).slice().reverse(),
        pack,
      });
      WF.EventBus?.emit('modapi:modsChanged', { mods: getLoadedMods() });
    }
    return { ...res, modId };
  }

  // Independent Per-Mod Unload (Works for BOTH Self-Contained Folder Mods AND Declarative JSON Mods!)
  function unloadMod(modId, silent = false) {
    const rec = loadedMods.get(modId);
    if (!rec) return { ok: false, message: `未找到已加载的 Mod: ${modId}` };
    let undone = 0;
    if (rec.isModuleMod && rec._ctx) {
      try { rec._modDef?.unmount?.(rec._ctx); } catch (err) { console.warn('[ModAPI] unmount error:', err); }
      undone = rec._ctx._dispose();
    } else {
      const uOps = rec.undoOps || [];
      if (uOps.length > 0) {
        const res = applyOps(uOps, { recordUndo: false, modId });
        undone = res.applied || 0;
      }
    }
    loadedMods.delete(modId);
    for (let i = undoStack.length - 1; i >= 0; i--) {
      if (undoStack[i].modId === modId) undoStack.splice(i, 1);
    }
    if (!silent) {
      WF.EventBus?.emit('modapi:modsChanged', { mods: getLoadedMods() });
      WF.EventBus?.emit('skills:updated');
    }
    return { ok: true, modId, modName: rec.modName, undone };
  }

  function undo() {
    const top = undoStack.pop();
    if (!top) return { ok: false, message: '没有可撤销的 Mod 操作' };
    const res = applyOps(top.undoOps, { recordUndo: false, modId: top.modId });
    loadedMods.delete(top.modId);
    redoStack.push(top);
    WF.EventBus?.emit('modapi:modsChanged', { mods: getLoadedMods() });
    return { ok: res.ok, undone: top.undoOps.length, modId: top.modId };
  }

  function redo() {
    const top = redoStack.pop();
    if (!top) return { ok: false, message: '没有可重做的 Mod 操作' };
    const res = applyOps(top.ops, { recordUndo: false, modId: top.modId });
    undoStack.push(top);
    return { ok: res.ok, redone: top.ops.length, modId: top.modId };
  }

  // ===================== Automated Balance & 60 FPS Telemetry Evaluator (For Cindy / Mod Studio!) =====================
  function evaluateMod(packOrOps) {
    const ops = Array.isArray(packOrOps) ? packOrOps : packToOps(packOrOps);
    const validation = validateOps(ops);
    const mechaSummary = [];
    for (const entry of ops) {
      if (entry.op === 'registerMechaPart' && (entry.slot === 'torso' || entry.data?.slot === 'torso')) {
        const d = entry.data || entry;
        const tons = (d.mass || 2.0) + 3.8;
        const estTurn = +Math.max(1.55, Math.min(7.2, 8.4 / Math.pow(Math.max(1.0, tons / 2.2), 0.56))).toFixed(2);
        mechaSummary.push({
          id: d.id,
          name: d.name,
          estTons: +tons.toFixed(1),
          estTurnRate: estTurn,
          estDpsFactor: +(d.dmgMul || 1.0).toFixed(2),
          estHeatCap: Math.round(100 * (d.heatCapMul || 1.0)),
        });
      }
    }
    let powerSum = 0, powerCnt = 0;
    for (const entry of ops) {
      const d = entry.data || entry;
      if (entry.op === 'upsertItem' && d?.stats) {
        powerSum += 100 * (1 + (d.stats.dmgMul || 0) + (d.stats.forceMul || 0) * 0.6);
        powerCnt++;
      } else if (entry.op === 'registerMechaPart' && d?.dmgMul) {
        powerSum += 100 * d.dmgMul;
        powerCnt++;
      } else if (entry.op === 'registerVfxChain' && Array.isArray(d?.steps)) {
        const sDmg = d.steps.reduce((a, s) => a + (s.dmgScale || 1), 0);
        powerSum += sDmg * 38;
        powerCnt++;
      }
    }
    const avgPowerScore = powerCnt > 0 ? Math.round(powerSum / powerCnt) : 100;

    return {
      protocol: PROTOCOL_VERSION,
      valid: validation.ok,
      avgPowerScore,
      errors: validation.errors,
      warnings: validation.warnings,
      budgetReport: validation.budgetReport,
      mechaSummary,
    };
  }

  function getLoadedMods() {
    return Array.from(loadedMods.values());
  }

  // ===================== Cross-Tab BroadcastChannel Live Bridge ('wf-mod-bridge') =====================
  function initBridge() {
    if (!isBrowser || typeof BroadcastChannel === 'undefined' || _bridge) return;
    try {
      _bridge = new BroadcastChannel('wf-mod-bridge');
      _bridge.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object' || !msg.type) return;
        const reply = (payload) => _bridge.postMessage({ replyTo: msg.reqId, type: `${msg.type}:res`, ...payload });
        if (msg.type === 'wf-mod:ping') {
          reply({ ok: true, protocol: PROTOCOL_VERSION, loadedCount: loadedMods.size });
        } else if (msg.type === 'wf-mod:get-capabilities') {
          reply({ ok: true, capabilities: getCapabilities() });
        } else if (msg.type === 'wf-mod:validate-ops') {
          reply(validateOps(msg.ops));
        } else if (msg.type === 'wf-mod:apply-ops') {
          reply(applyOps(msg.ops, { dryRun: !!msg.dryRun, modId: msg.modId || 'bridge' }));
        } else if (msg.type === 'wf-mod:apply-pack') {
          reply(applyModPack(msg.pack, { dryRun: !!msg.dryRun }));
        } else if (msg.type === 'wf-mod:evaluate') {
          reply({ ok: true, evaluation: evaluateMod(msg.pack || msg.ops) });
        } else if (msg.type === 'wf-mod:undo') {
          reply(undo());
        } else if (msg.type === 'wf-mod:unload') {
          reply(unloadMod(msg.modId));
        } else if (msg.type === 'wf-mod:list-loaded') {
          reply({ ok: true, loaded: getLoadedMods() });
        }
      };
    } catch (_) {}
  }

  // Optional SSE Live File-Watcher Bridge (connects automatically ONLY when served by mod-studio/bridge-server.mjs!)
  let _sse = null;
  function initSseBridge() {
    if (!isBrowser || typeof EventSource === 'undefined' || _sse) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    // Probe lightweight health flag before opening EventSource so ordinary static servers stay 100% quiet!
    fetch('/api/bridge-ping', { cache: 'no-store' }).then((r) => {
      if (!r.ok) return;
      _sse = new EventSource('/api/events');
      _sse.addEventListener('mod-updated', (ev) => {
        try {
          const payload = JSON.parse(ev.data || '{}');
          if (payload.pack) {
            const res = applyModPack(payload.pack);
            WF.EventBus?.emit('modapi:sseApplied', { modId: payload.modId, ok: res.ok });
            console.info(`[ModBridge SSE] Hot-reloaded ${payload.modId || 'mod'} (${res.applied || 0} ops)`);
          }
        } catch (err) {
          console.warn('[ModBridge SSE] parse/apply error:', err);
        }
      });
    }).catch(() => {});
  }

  const ModAPI = {
    PROTOCOL_VERSION,
    SAFETY_BUDGETS,
    getCapabilities,
    validateOps,
    defineMod,
    registerAvailableMod,
    getAvailableMods,
    discoverMods,
    loadModDirectory,
    applyOps,
    applyModPack,
    unloadMod,
    packToOps,
    evaluateMod,
    getIconHtml,
    customIcons,
    undo,
    redo,
    getLoadedMods,
    getHistory: () => ({ undoCount: undoStack.length, redoCount: redoStack.length }),
    initBridge,
  };

  if (isBrowser) {
    WF.ModAPI = ModAPI;
    window.WF_MOD_API = ModAPI;
    initBridge();
    initSseBridge();
    console.info('[Core] core/mod-api.js loaded — Declarative WF.ModAPI, Static Validator, Undo Stack, BroadcastChannel & SSE Bridge active!');
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ModAPI;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
