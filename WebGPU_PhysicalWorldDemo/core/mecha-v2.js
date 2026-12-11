// ============================================================================
// core/mecha-v2.js — Mecha 2.0 Four-Layer Industrial Architecture,
// Standardized Plug-Socket Interface System & Deterministic Physics Solver
//
// Interface / Socket Standards (Electrical Outlet Analogy — 0 Clipping, 0 Slots!):
//   - P-STD    : Standard Rear Propulsion Port (S / M / M-Tank)
//   - P-HEAVY  : Heavy High-Thrust Propulsion Port (L / XL; downward-compat w/ P-STD)
//   - T-LIGHT  : Compact Light Tactical Rail (S Exo; compact gear only)
//   - T-HEAVY  : Heavy Hardpoint Deck (M / M-Tank Rear / L-Carrier Twin / XL Aux)
//   - T-TITAN  : Colossal Titan Superstructure Deck (L-Knight / XL; Cathedral Spires!)
//   - F-MAGLEV : Floating Mag-Lev Halo Interface (Hovering zero-clip orbital hardpoints!)
//
// Works BOTH in Browser (window.WF.MechaV2) AND in Node.js (module.exports).
// ============================================================================
(function (root) {
  const isBrowser = typeof window !== 'undefined';
  const WF = isBrowser ? (window.WF = window.WF || {}) : (root.WF || {});

  // ===================== 1. Standardized Industrial Interface / Socket Spec =====================
  const SOCKET_STANDARDS = Object.freeze({
    'P-STD': {
      code: 'P-STD', name: '标准推进接口', short: '推·标准', icon: '🔥', color: '#ff9c38',
      accepts: ['P-STD'],
      desc: '标准下背推进/散热法兰（适配轻型飞翼、矢量推进器、涡轮散热扇）',
    },
    'P-HEAVY': {
      code: 'P-HEAVY', name: '重型高推接口', short: '推·重型', icon: '🦅', color: '#ffd859',
      accepts: ['P-HEAVY', 'P-STD'],
      desc: '大型四栓液压推进法兰（向下兼容标准推进件，并独占 68t 泰坦四联矢量翼）',
    },
    'T-LIGHT': {
      code: 'T-LIGHT', name: '轻型战术导轨', short: '战·轻轨', icon: '🔌', color: '#56c2ff',
      accepts: ['T-LIGHT'],
      desc: '紧凑型顶背快拆导轨（仅适配轻量紧凑战术模块，杜绝小机身背巨塔）',
    },
    'T-HEAVY': {
      code: 'T-HEAVY', name: '重型工业硬点', short: '战·重坞', icon: '🏭', color: '#7df2b0',
      accepts: ['T-HEAVY', 'T-LIGHT'],
      desc: '加宽防震装甲基座（向下兼容轻轨，适配垂发导弹井、特斯拉塔、炮塔舱、奇点仪）',
    },
    'T-TITAN': {
      code: 'T-TITAN', name: '泰坦超重基座', short: '战·泰坦', icon: '👑', color: '#ff5277',
      accepts: ['T-TITAN', 'T-HEAVY', 'T-LIGHT'],
      desc: '巨型哥特桥台超重基座（向下兼容全系战术件，独占圣殿双塔轨道炮等建筑级模块）',
    },
    'F-MAGLEV': {
      code: 'F-MAGLEV', name: '悬浮磁浮接口', short: '悬浮力场', icon: '✨', color: '#c084fc',
      accepts: ['F-MAGLEV', 'T-LIGHT'],
      desc: '反重力磁浮环科技接口：挂载物悬浮于机甲外侧/上空力场域，零物理接触、零穿模！',
    },
  });

  function canPlugFit(socketType, plugType) {
    const std = SOCKET_STANDARDS[socketType];
    if (!std) return false;
    return std.accepts.includes(plugType || 'T-LIGHT');
  }

  // ===================== 2. Exact Measured 3D Armor Envelopes (from Mesh AABB Audit!) =====================
  // Ensures EVERY socket snaps flush to the ACTUAL surface of whichever Armor Shell is equipped!
  // Values in unscaled Mecha local coordinates (sc = 1.0):
  //   backZ : rear-most solid back surface (-Z)
  //   topY  : clean dorsal top mounting deck (+Y)
  //   halfW : lateral torso half-width (+X)
  //   lowY  : lower-back propulsion flange height (+Y)
  const ARMOR_ENVELOPES = Object.freeze({
    naked:           { backZ: -0.58, topY: 2.66, halfW: 0.68, lowY: 1.90, needsSpine: true  },
    scout:           { backZ: -0.74, topY: 2.52, halfW: 0.96, lowY: 1.92, needsSpine: false },
    scout_orb:       { backZ: -0.90, topY: 2.66, halfW: 0.86, lowY: 1.96, needsSpine: false },
    valkyrie:        { backZ: -0.70, topY: 2.70, halfW: 1.16, lowY: 1.92, needsSpine: false },
    standard:        { backZ: -1.00, topY: 2.98, halfW: 1.24, lowY: 2.02, needsSpine: false },
    arcane:          { backZ: -0.84, topY: 3.16, halfW: 1.12, lowY: 2.02, needsSpine: false },
    bastion:         { backZ: -1.02, topY: 3.16, halfW: 1.56, lowY: 2.06, needsSpine: false },
    juggernaut:      { backZ: -1.22, topY: 2.88, halfW: 1.66, lowY: 1.96, needsSpine: false },
    titan_cathedral: { backZ: -1.30, topY: 3.38, halfW: 1.74, lowY: 2.08, rearDeckZ: -1.82, needsSpine: false },
    titan_leviathan: { backZ: -0.94, topY: 3.42, halfW: 1.62, lowY: 2.10, rearDeckZ: -1.46, needsSpine: false },
  });

  function getArmorEnvelope(shellStyle) {
    return ARMOR_ENVELOPES[shellStyle] || ARMOR_ENVELOPES.standard;
  }

  // Dimensions are in unscaled upper-body space. +Z is the prow; Y=0 is the chassis datum.
  // The roof is a load-bearing plane. Crown ornaments and bridge windows live above it.
  const HULL_FORMS = {
    exo:     { width: 0.78, bow: 0.71, stern: 0.56, roof: 2.48, rows: 1 },
    assault: { width: 1.01, bow: 0.90, stern: 0.78, roof: 2.63, rows: 2 },
    knight:  { width: 1.12, bow: 1.05, stern: 0.86, roof: 2.87, rows: 3 },
    citadel: { width: 1.34, bow: 1.17, stern: 1.04, roof: 2.93, rows: 4 },
    tank:    { width: 1.24, bow: 1.39, stern: 1.30, roof: 2.34, rows: 2 },
    carrier: { width: 1.39, bow: 1.06, stern: 1.20, roof: 2.48, rows: 3 },
  };
  const SHELL_BUILD = {
    naked: 0.76, scout: 0.84, valkyrie: 0.92, standard: 1,
    bastion: 1.08, juggernaut: 1.13, titan_cathedral: 1.16,
  };
  const fittedHulls = new Map();

  function getShellLayout(frame, style) {
    if (!Object.hasOwn(SHELL_BUILD, style)) return null;
    const rank = ({ S:1, M:2, L:3, XL:4 })[frame?.scaleClass] || 2;
    const form = frame?.topology === 'tank' ? 'tank' : frame?.topology === 'carrier' ? 'carrier'
      : ['exo','assault','knight','citadel'][rank-1];
    const rankDelta = form === 'tank' ? rank-2 : form === 'carrier' ? rank-3 : 0;
    const key = form + (rankDelta ? '_' + frame.scaleClass : '') + '_' + style;
    if (fittedHulls.has(key)) return fittedHulls.get(key);
    const spec = HULL_FORMS[form], gauge = SHELL_BUILD[style];
    const halfW = spec.width * gauge * (1+0.075*rankDelta);
    const frontZ = spec.bow * gauge * (1+0.05*rankDelta);
    const backZ = -spec.stern * gauge * (1+0.12*rankDelta);
    const deckY = spec.roof + (gauge - 1) * 0.38;
    const isTank = form === 'tank';
    const topY = isTank ? deckY : deckY + (style === 'titan_cathedral' ? 0.69 : form === 'citadel' ? 0.53 : 0.37);
    const shoulderX = isTank ? Math.max(2.24, halfW + 0.42) : halfW + 0.18;
    const layout = Object.freeze({
      meshId: 'mecha:torso_' + key, form, style, rows: spec.rows+rankDelta,
      halfW, frontZ, backZ, deckY, topY, lowY: isTank ? 1.64 : 1.88,
      armX: halfW + 0.50, armY: 1.87, armZ: frontZ * 0.54,
      shoulderX, shoulderY: isTank ? deckY + 0.12 : Math.max(2.88, deckY + 0.12),
      shoulderZ: isTank ? 0.10 : frontZ * 0.12,
      twoHandZ: frontZ + 0.20, turretLift: deckY - 2.28,
    });
    fittedHulls.set(key, layout);
    return layout;
  }

  // Computes exact non-overlapping local 3D socket transform [x, y, z, scale] + anchor point on torso back for real 3D support struts!
  function resolveSocketTransform(socketDef, frame, armor, layout = getShellLayout(frame, armor?.shellStyle || 'standard')) {
    const env = layout || getArmorEnvelope(armor?.shellStyle || 'standard');
    const isTank = frame?.topology === 'tank';
    const mount = socketDef.mount || 'rear_low';
    const sx = socketDef.xOff || 0;
    const sc = socketDef.scale || 1.0;

    if (layout) {
      // Keep lateral arm travel, the central roof race and the lower wing sweep in separate volumes.
      const twin = mount === 'top_twin_l' || mount === 'top_twin_r';
      const x = twin ? (mount === 'top_twin_l' ? -1 : 1) * Math.max(0.97, env.halfW * 0.76) : sx;
      const propZ = env.backZ - 0.34;
      const deckZ = isTank ? Math.min(-2.92, env.backZ - 0.93) : env.backZ - 0.54;
      const rackY = isTank ? 2.49 : Math.max(env.deckY + 0.08, env.lowY + 1.18);
      if (mount === 'maglev_halo') {
        return { x, y: rackY + 2.54, z: deckZ - 0.78, scale: sc, isFloating: true, anchor: null, mount };
      }
      if (mount === 'rear_low') {
        return { x, y: env.lowY, z: propZ, scale: sc, isFloating: false, anchor: [x, env.lowY, env.backZ + 0.05], mount };
      }
      return { x, y: rackY, z: deckZ, scale: isTank ? sc * 0.88 : sc, isFloating: false,
        anchor: [x * 0.58, env.deckY - 0.24, env.backZ + 0.10], mount };
    }

    if (mount === 'maglev_halo') {
      // Hovers WELL ABOVE tall dorsal spires (tesla_coil/cathedral) & aft — 0 overlap with ANY dorsal turret/spire!
      return {
        x: sx,
        y: Math.max(env.topY + 1.65, isTank ? 4.55 : 4.65),
        z: (env.rearDeckZ || env.backZ) - 1.08,
        scale: sc,
        isFloating: true,
        anchor: null,
        mount,
      };
    }

    if (isTank) {
      // Tank Turret sits on elevated cupola; rear_low propulsion & rear_upper bustle bolt solidly onto rear hull deck!
      if (mount === 'rear_low') {
        const zP = Math.min(env.backZ, -1.04) - 0.10;
        return { x: sx, y: 1.62, z: zP, scale: sc, isFloating: false, anchor: [sx, 1.62, env.backZ + 0.28], mount };
      }
      const zR = Math.min(env.backZ, -1.08) - 0.34;
      return { x: sx, y: 2.18, z: zR, scale: sc * 0.88, isFloating: false, anchor: [sx, 1.72, env.backZ + 0.20], mount };
    }

    if (mount === 'rear_low') {
      // Rear propulsion port bolted directly to lower-mid back carapace!
      const zP = env.backZ - 0.04;
      return { x: sx, y: env.lowY, z: zP, scale: sc, isFloating: false, anchor: [sx, env.lowY, env.backZ + 0.22], mount };
    }

    if (mount === 'top_center') {
      // Single centered dorsal deck mount sitting solidly on an armored rear-top steel bridge!
      const zDeck = env.rearDeckZ ? (env.backZ - 0.44) : (env.backZ - 0.16);
      const yDeck = env.rearDeckZ ? (env.lowY + 0.92) : (env.topY + 0.02);
      return { x: 0, y: yDeck, z: zDeck, scale: sc, isFloating: false, anchor: [0, env.lowY + 0.35, env.backZ + 0.20], mount };
    }

    if (mount === 'top_twin_l' || mount === 'top_twin_r') {
      // Twin side-by-side outrigger armored weapon decks bolted via heavy diagonal steel struts to the torso backplate!
      const side = mount === 'top_twin_l' ? -1 : 1;
      const sepX = Math.max(0.92, env.halfW * 0.68);
      const zDeck = env.backZ - 0.42;
      const yDeck = Math.min(env.topY - 0.05, env.lowY + 0.88);
      return {
        x: side * sepX, y: yDeck, z: zDeck, scale: sc, isFloating: false,
        anchor: [side * (env.halfW * 0.36), env.lowY + 0.28, env.backZ + 0.18],
        mount,
      };
    }

    return { x: sx, y: env.topY - 0.18, z: env.backZ - 0.42, scale: sc, isFloating: false, anchor: [sx, env.lowY + 0.3, env.backZ + 0.18], mount };
  }

  // ===================== 3. Phase 0 Upgradeable Foundry Gantry Tiers (Lv.1 -> Lv.4) =====================
  const GANTRY_TIERS = [
    {
      level: 1, id: 'gantry_lv1', name: 'Lv.1 轻型维修台架', maxScaleRank: 1, maxLiftTons: 14,
      pillarH: 8.5, spanW: 10.0, cost: null,
      desc: '可吊装 S 级外骨骼骨架 (3.6m · ≤14t)，支持标准推进口与轻型战术导轨。',
    },
    {
      level: 2, id: 'gantry_lv2', name: 'Lv.2 军工液压龙门架', maxScaleRank: 2, maxLiftTons: 32,
      pillarH: 13.0, spanW: 14.5, cost: { scrap: 25, timber: 15 },
      desc: '解锁 M 级战术与战车炮塔骨架 (5.8–6.5m · ≤32t)、重型硬点、磁浮接口与 SP 装甲。',
    },
    {
      level: 3, id: 'gantry_lv3', name: 'Lv.3 重装攻城装配坞', maxScaleRank: 3, maxLiftTons: 68,
      pillarH: 21.0, spanW: 26.0, cost: { scrap: 60, alloy: 25, crystal: 15 },
      desc: '解锁 L 级骑士/母舰骨架 (10.5–11.5m · ≤68t)、重型高推口、双联甲板坞与引擎超频(+15%)。',
    },
    {
      level: 4, id: 'gantry_lv4', name: 'Lv.4 帝国泰坦巨神船坞', maxScaleRank: 4, maxLiftTons: 999,
      pillarH: 34.0, spanW: 38.5, cost: { scrap: 120, alloy: 60, crystal: 40, core: 10 },
      desc: '解锁全系 + XL 战将泰坦巨神骨架 (19.5m · 载重无上限)、泰坦超重基座与战场断肢移植！',
    },
  ];

  // ===================== 4. Topologies & Frames (With Typed Non-Overlapping Industrial Sockets!) =====================
  const TOPOLOGIES = {
    humanoid: { id: 'humanoid', label: '类人型', armLabelL: '左臂挂点', armLabelR: '右臂挂点', shLabelL: '左肩挂点', shLabelR: '右肩挂点' },
    tank:     { id: 'tank',     label: '战车炮塔', armLabelL: '360°重装主炮塔', armLabelR: '同轴副武器', shLabelL: '左车体侧翼', shLabelR: '右车体侧翼' },
    carrier:  { id: 'carrier',  label: '母舰工程', armLabelL: '左工程/武器臂', armLabelR: '右工程/武器臂', shLabelL: '左肩挂点', shLabelR: '右肩挂点' },
  };

  const FRAMES = [
    {
      id: 's_exo_humanoid', name: '🦴 S·外骨骼类人骨 (3.6m)',
      scaleClass: 'S', scaleRank: 1, topology: 'humanoid', topologyLabel: '类人型',
      heightMeters: 3.6, scaleMul: 0.90, armOff: 1.02,
      baseTon: 1.4, baseMW: 18, baseHP: 520,
      dmgMul: 0.94, rangeMul: 0.96, blastMul: 0.92, heatCapMul: 0.90, spdMul: 1.16,
      gantryReq: 1,
      sockets: [
        { id: 'prop_main', type: 'P-STD',   mount: 'rear_low',   scale: 0.92, label: '下背推进口 [P-STD]',   defaultPlug: 'wings' },
        { id: 'tact_top',  type: 'T-LIGHT', mount: 'top_center', scale: 0.86, label: '顶背轻轨 [T-LIGHT]',   defaultPlug: 'magnet' },
      ],
      desc: '[3.6m · 轻量级接口] 配备 1×标准推进口 + 1×轻型战术导轨；仅适配轻巧设备，极致灵活不超重。',
    },
    {
      id: 'm_tac_humanoid', name: '⚙️ M·战术主力类人骨 (6.5m)',
      scaleClass: 'M', scaleRank: 2, topology: 'humanoid', topologyLabel: '类人型',
      heightMeters: 6.5, scaleMul: 1.62, armOff: 1.16,
      baseTon: 3.8, baseMW: 36, baseHP: 1150,
      dmgMul: 1.14, rangeMul: 1.12, blastMul: 1.08, heatCapMul: 1.08, spdMul: 1.00,
      gantryReq: 2,
      sockets: [
        { id: 'prop_main',   type: 'P-STD',    mount: 'rear_low',    scale: 1.00, label: '下背推进口 [P-STD]',    defaultPlug: 'wings' },
        { id: 'tact_top',    type: 'T-HEAVY',  mount: 'top_center',  scale: 0.96, label: '顶背重硬点 [T-HEAVY]',  defaultPlug: 'vls_bay' },
        { id: 'maglev_halo', type: 'F-MAGLEV', mount: 'maglev_halo', scale: 0.95, label: '悬浮磁浮环 [F-MAGLEV]', defaultPlug: 'maglev_bits' },
      ],
      desc: '[6.5m · 主力三接口] 标准推进口 + 重型硬点 + 悬浮磁浮科技环！可同时飞翼 + 导弹井 + 浮游光束炮且 0 穿模！',
    },
    {
      id: 'm_tank_turret', name: '🚜 M·重装炮塔战车骨 (5.8m)',
      scaleClass: 'M', scaleRank: 2, topology: 'tank', topologyLabel: '战车炮塔',
      heightMeters: 5.8, scaleMul: 1.48, armOff: 1.05,
      baseTon: 4.6, baseMW: 42, baseHP: 1480,
      dmgMul: 1.34, rangeMul: 1.24, blastMul: 1.22, heatCapMul: 1.22, spdMul: 0.96,
      turretDmgMul: 1.35, recoilMul: 0.45,
      gantryReq: 2,
      sockets: [
        { id: 'prop_main', type: 'P-STD',   mount: 'rear_low',   scale: 0.95, label: '车尾推进舱 [P-STD]',   defaultPlug: 'thruster' },
        { id: 'tact_rear', type: 'T-HEAVY', mount: 'rear_upper', scale: 0.88, label: '车尾甲板坞 [T-HEAVY]', defaultPlug: 'turret_pod' },
      ],
      desc: '[5.8m · 360°炮塔] 车尾双接口彻底避让顶部 360° 重炮塔回转半径，绝不穿模！',
    },
    {
      id: 'l_knight_humanoid', name: '🏰 L·骑士重机类人骨 (11.5m)',
      scaleClass: 'L', scaleRank: 3, topology: 'humanoid', topologyLabel: '类人型',
      heightMeters: 11.5, scaleMul: 2.86, armOff: 1.34,
      baseTon: 9.8, baseMW: 74, baseHP: 2600,
      dmgMul: 1.44, rangeMul: 1.30, blastMul: 1.28, heatCapMul: 1.36, spdMul: 0.88,
      gantryReq: 3,
      sockets: [
        { id: 'prop_main',  type: 'P-HEAVY', mount: 'rear_low',   scale: 1.04, label: '重型高推口 [P-HEAVY]', defaultPlug: 'heavy_wings' },
        { id: 'tact_titan', type: 'T-TITAN', mount: 'top_center', scale: 1.02, label: '泰坦主基座 [T-TITAN]', defaultPlug: 'cathedral' },
      ],
      desc: '[11.5m · 重型接口] 解锁重型高推口（装 68t 泰坦矢量翼）与泰坦超重基座（装圣殿双塔轨道炮）！',
    },
    {
      id: 'l_carrier_rig', name: '📡 L·工程母舰双坞骨 (10.5m)',
      scaleClass: 'L', scaleRank: 3, topology: 'carrier', topologyLabel: '母舰工程',
      heightMeters: 10.5, scaleMul: 2.62, armOff: 1.30,
      baseTon: 10.5, baseMW: 86, baseHP: 2850,
      dmgMul: 1.26, rangeMul: 1.28, blastMul: 1.20, heatCapMul: 1.42, spdMul: 0.86,
      droneCapBonus: 2, repairBonus: 1.45,
      gantryReq: 3,
      sockets: [
        { id: 'prop_main',   type: 'P-HEAVY',  mount: 'rear_low',    scale: 1.00, label: '重型推进口 [P-HEAVY]',  defaultPlug: 'radiator' },
        { id: 'tact_l',      type: 'T-HEAVY',  mount: 'top_twin_l',  scale: 0.78, label: '左甲板重坞 [T-HEAVY]',  defaultPlug: 'turret_pod' },
        { id: 'tact_r',      type: 'T-HEAVY',  mount: 'top_twin_r',  scale: 0.78, label: '右甲板重坞 [T-HEAVY]',  defaultPlug: 'dronebay' },
        { id: 'maglev_halo', type: 'F-MAGLEV', mount: 'maglev_halo', scale: 1.05, label: '母舰磁浮环 [F-MAGLEV]', defaultPlug: 'maglev_aegis' },
      ],
      desc: '[10.5m · 四接口母舰] 左右分置双甲板重坞（0 重叠）+ 重型推进 + 上空磁浮盾环，终极工程召唤平台！',
    },
    {
      id: 'xl_titan_warlord', name: '👑 XL·战将泰坦巨神骨 (19.5m)',
      scaleClass: 'XL', scaleRank: 4, topology: 'humanoid', topologyLabel: '泰坦巨神',
      heightMeters: 19.5, scaleMul: 4.85, armOff: 1.50,
      baseTon: 24.0, baseMW: 150, baseHP: 6200,
      dmgMul: 1.90, rangeMul: 1.58, blastMul: 1.56, heatCapMul: 1.72, spdMul: 0.74,
      gantryReq: 4,
      sockets: [
        { id: 'prop_main',   type: 'P-HEAVY',  mount: 'rear_low',    scale: 1.06, label: '泰坦主推进 [P-HEAVY]',  defaultPlug: 'heavy_wings' },
        { id: 'tact_l',      type: 'T-TITAN',  mount: 'top_twin_l',  scale: 0.84, label: '左肩背圣基 [T-TITAN]',  defaultPlug: 'cathedral' },
        { id: 'tact_r',      type: 'T-HEAVY',  mount: 'top_twin_r',  scale: 0.84, label: '右肩背重坞 [T-HEAVY]',  defaultPlug: 'vls_bay' },
        { id: 'maglev_halo', type: 'F-MAGLEV', mount: 'maglev_halo', scale: 1.12, label: '神圣磁浮环 [F-MAGLEV]', defaultPlug: 'maglev_bits' },
      ],
      desc: '[19.5m · 全规格顶级接口] 重型推进 + 左泰坦基座 + 右重型硬点 + 上空神圣磁浮光环，四位分立零穿模！',
    },
  ];

  // ===================== 5. Engines / Power Plants =====================
  const ENGINES = [
    {
      id: 'diesel_v12', name: '🛢️ V12 涡轮柴油机', icon: '🛢️', activeName: '涡轮增压泄压爆冲',
      affinity: 'kinetic', affinityLabel: '动能高扭',
      mass: 0.8, maxTons: 14.0, maxMW: 210, heatMax: 105, coolRate: 20, dmgMul: 1.15,
      rgb: [1.0, 0.74, 0.28], col: '#ffd066',
      desc: '额定 14t / 210 MW · 轻便高扭矩，适合 S/M 级高机动与裸骨试车架！',
    },
    {
      id: 'plasma', name: '⚡ 高压等离子热炉', icon: '⚡', activeName: '等离子超载冲击波',
      affinity: 'fire', affinityLabel: '火/热能',
      mass: 1.4, maxTons: 28.0, maxMW: 360, heatMax: 120, coolRate: 21, dmgMul: 1.32,
      rgb: [1.0, 0.54, 0.16], col: '#ff9438',
      desc: '额定 28t / 360 MW · 火/热能武器威力+20%，主动释放 14m 灼热冲击波泄热！',
    },
    {
      id: 'cryo', name: '❄️ 液氮超导冷炉', icon: '❄️', activeName: '液氮急冷冰环',
      affinity: 'ice', affinityLabel: '冰/液氮',
      mass: 1.2, maxTons: 26.0, maxMW: 330, heatMax: 190, coolRate: 34, dmgMul: 1.14,
      rgb: [0.38, 0.92, 1.0], col: '#56e6ff',
      desc: '额定 26t / 330 MW · 散热速率极快，主动瞬间清空全部热量并冰冻周遭敌群！',
    },
    {
      id: 'fusion_heavy', name: '🔋 重型工业聚变堆', icon: '🔋', activeName: '电磁过载脉冲链',
      affinity: 'lightning', affinityLabel: '电/电磁',
      mass: 2.6, maxTons: 52.0, maxMW: 520, heatMax: 155, coolRate: 26, dmgMul: 1.28,
      rgb: [0.56, 0.72, 1.0], col: '#7ce8ff',
      desc: '额定 52t / 520 MW · L 级骑士与重装母舰标配，电磁武器+18%并自带 6 跳链雷泄压！',
    },
    {
      id: 'titan_twin', name: '☢️ 泰坦双联聚变炉', icon: '☢️', activeName: '双炉奇点引力坍缩',
      affinity: 'all', affinityLabel: '双炉超导',
      mass: 5.5, maxTons: 108.0, maxMW: 860, heatMax: 210, coolRate: 30, dmgMul: 1.40,
      rgb: [0.88, 0.34, 1.0], col: '#e042ff',
      desc: '额定 108t / 860 MW · XL 战将泰坦专属心脏！支撑极限重甲+全套重火力依然游刃有余！',
    },
  ];

  // ===================== 6. Orthogonal Torso Armor Shells =====================
  const ARMORS = [
    {
      id: 'naked', name: '🦴 裸骨架 (0甲·极速试车)', tier: '裸骨', shellStyle: 'naked',
      massRatio: 0.0, mwCost: 0, spBase: 0, spdMul: 1.22, coolMul: 1.38, heatCapMul: 0.92,
      allowSpell: false,
      skillId: 'scan_pulse', skillIcon: '📡', skillName: '裸骨超频扫描', skillDur: 5.0, skillCd: 8.5, skillCol: '#4ef5b0',
      skillDesc: '裸骨无遮挡高频扫描 28m：标记增伤 +35%、减速敌人并磁吸周遭资源！',
      desc: '[0t · 0 SP · 移速+22%/散热+38%] 暴露内部工业钢骨与背脊挂载架，极速试车必备！',
    },
    {
      id: 'light_alloy', name: '🪶 轻型空心钛甲 (高机动)', tier: '轻型', shellStyle: 'scout',
      massRatio: 0.34, mwCost: 12, spBase: 360, spdMul: 1.12, coolMul: 1.24, heatCapMul: 0.96,
      allowSpell: false,
      skillId: 'stealth', skillIcon: '👻', skillName: '光学隐身幕', skillDur: 4.5, skillCd: 10.0, skillCol: '#56f0ff',
      skillDesc: '光学迷彩隐身 4.5s：丢失仇恨、移速+35%，破隐首击触发 2.2× 伏击暴击！',
      desc: '[超轻 0.34× · 移速+12%/散热+24%] 装在 XL 泰坦骨架上可打造 19.5m 轻装高速突击泰坦！',
    },
    {
      id: 'valkyrie_aero', name: '🦅 空战流线翼甲 (气动)', tier: '轻中', shellStyle: 'valkyrie',
      massRatio: 0.48, mwCost: 18, spBase: 580, spdMul: 1.08, coolMul: 1.16, heatCapMul: 1.04,
      allowSpell: false,
      skillId: 'afterburner', skillIcon: '🚀', skillName: '音爆加力冲刺', skillDur: 3.5, skillCd: 9.0, skillCol: '#ff9438',
      skillDesc: '点燃双涡轮音爆加力 3.5s：移速暴涨 +65%，身后留下烈焰飓风灼烧尾迹！',
      desc: '[气动 0.48× · 移速+8%/推进产热-20%] 专为空战飞翼与高速游击设计的流线外壳。',
    },
    {
      id: 'med_ceramic', name: '⚙️ 中型圣殿陶瓷甲 (均衡)', tier: '中型', shellStyle: 'standard',
      massRatio: 0.68, mwCost: 24, spBase: 880, spdMul: 1.00, coolMul: 1.05, heatCapMul: 1.10,
      allowSpell: true,
      skillId: 'aegis_field', skillIcon: '🛡️', skillName: '圣殿偏转力场', skillDur: 5.0, skillCd: 11.0, skillCol: '#ffd859',
      skillDesc: '展开 5.0s 金蓝偏转力场：每 1.2s 脉冲震飞近身敌人并降低 50% 热量累积！',
      desc: '[均衡 0.68× · 耐火防电陶瓷层] 攻守兼备的主力战甲外壳，支持同步施法。',
    },
    {
      id: 'eng_bastion', name: '🛠️ 重装工程防爆甲 (工兵)', tier: '重工', shellStyle: 'bastion',
      massRatio: 0.92, mwCost: 30, spBase: 1320, spdMul: 0.92, coolMul: 1.02, heatCapMul: 1.25,
      allowSpell: false,
      skillId: 'siege_anchor', skillIcon: '🏰', skillName: '液压攻城地锚', skillDur: 6.0, skillCd: 11.5, skillCol: '#ffad42',
      skillDesc: '打入重型液压地锚 6.0s：武器威力 +55%、射程 +30%、热量累积减半且防击退！',
      desc: '[防爆 0.92× · SP修复效率+35%] 工程抢修车与阵地炮台标配防爆壳体。',
    },
    {
      id: 'heavy_reactive', name: '🛡️ 重型复合反应甲 (铁壁)', tier: '重型', shellStyle: 'juggernaut',
      massRatio: 1.20, mwCost: 36, spBase: 1780, spdMul: 0.85, coolMul: 0.90, heatCapMul: 1.36,
      allowSpell: false,
      skillId: 'dome_barrier', skillIcon: '🔰', skillName: '绝对穹顶力场', skillDur: 5.5, skillCd: 12.0, skillCol: '#ff5277',
      skillDesc: '展开 7.5m 猩金绝对穹顶 5.5s：强力弹开并震伤一切靠近敌群！',
      desc: '[重甲 1.20× · 超厚 SP 反应片] 套在 S 骨上是袖珍铁罐，套在 XL 骨上是移动城塞！',
    },
    {
      id: 'titan_cathedral_plate', name: '⛪ 帝国圣殿重装堡壳 (终极)', tier: '泰坦甲', shellStyle: 'titan_cathedral',
      massRatio: 1.48, mwCost: 50, spBase: 2550, spdMul: 0.78, coolMul: 0.85, heatCapMul: 1.50,
      allowSpell: true,
      skillId: 'imperator_wrath', skillIcon: '🔔', skillName: '帝国圣钟天罚', skillDur: 5.0, skillCd: 14.5, skillCol: '#ffe066',
      skillDesc: '敲响帝国战争圣钟：22m 42kN 震荡清场、瞬间泄热 45% 并呼唤 4 道轨道等离子轰击！',
      desc: '[终极 1.48× · 最高 SP 外挂层] 哥特教堂双尖塔装甲壳，接口自动后延齐平外甲！',
    },
  ];

  // Backward-compatible region helper
  const PROPULSION_PLUGS = new Set(['P-STD', 'P-HEAVY']);
  function getBackRegion(partOrId) {
    if (partOrId && typeof partOrId === 'object') {
      if (partOrId.plugType) return PROPULSION_PLUGS.has(partOrId.plugType) ? 'propulsion' : 'tactical';
      if (partOrId.region) return partOrId.region;
    }
    const id = typeof partOrId === 'string' ? partOrId : partOrId?.id;
    return (id === 'wings' || id === 'heavy_wings' || id === 'thruster' || id === 'radiator') ? 'propulsion' : 'tactical';
  }

  function detectRole(frame, armor, loadout, mountedBack) {
    const ids = mountedBack.map((b) => b.id);
    const arms = [loadout.twoHandId, loadout.larmId, loadout.rarmId].filter(Boolean);
    if (armor.id === 'naked') return { tag: '🏎️ 裸骨极速试车架', col: '#56f0ff' };
    if (frame.topology === 'tank') return { tag: '🚜 重装炮塔战车', col: '#ffd859' };
    if (arms.includes('repair_beam') || armor.id === 'eng_bastion') return { tag: '🛠️ 工程维修/后勤车', col: '#7df2b0' };
    if (ids.includes('maglev_bits') || ids.includes('maglev_aegis') || ids.includes('maglev_cryo')) {
      if (frame.scaleRank >= 4) return { tag: '👑 磁浮圣殿泰坦', col: '#ff5277' };
      if (frame.topology === 'carrier') return { tag: '📡 磁浮召唤母舰', col: '#c084fc' };
      return { tag: '✨ 浮游磁浮战甲', col: '#c084fc' };
    }
    if (frame.topology === 'carrier' || ids.includes('dronebay')) return { tag: '📡 召唤母舰/阵地指挥', col: '#c084fc' };
    if (arms.includes('hydro_cannon') || arms.includes('cryo_spray')) return { tag: '🌊 物理元素控场机', col: '#56e6ff' };
    if (ids.includes('wings') || ids.includes('heavy_wings')) {
      return { tag: frame.scaleRank >= 3 ? '🦅 轻装空战巨神' : '🪽 高速空战飞翼', col: '#ffad42' };
    }
    if (frame.scaleRank >= 4) return { tag: '👑 战将泰坦要塞', col: '#ff5277' };
    if (armor.massRatio >= 1.1) return { tag: '🛡️ 重甲攻城堡垒', col: '#ff852b' };
    return { tag: '⚔️ 全能战术突击机', col: '#6bb8ff' };
  }

  // ===================== 7. Deterministic Socket-Aware Physics Telemetry Solver =====================
  function computeTelemetry(loadout, catalogs = {}, gantryLevel = 4) {
    const chassisList = catalogs.legs || [];
    const armList = catalogs.arms || [];
    const shList = catalogs.shoulder || [];
    const backList = catalogs.back || [];
    const frameList = catalogs.frames || FRAMES;
    const armorList = catalogs.armors || ARMORS;
    const engineList = catalogs.engines || ENGINES;

    const L = chassisList.find((x) => x.id === loadout.legs) || chassisList[0] || { id: 'dread', mass: 2.2, spd: 9.2, shield: 1000 };
    const F = frameList.find((x) => x.id === loadout.frame) || frameList[1] || FRAMES[1];
    const A = armorList.find((x) => x.id === loadout.armor) || armorList[3] || ARMORS[3];
    const E = engineList.find((x) => x.id === loadout.core) || engineList[1] || ENGINES[1];
    const topoSpec = TOPOLOGIES[F.topology] || TOPOLOGIES.humanoid;
    const sockets = F.sockets || [];

    const twoH = loadout.twoHandId ? armList.find((x) => x.id === loadout.twoHandId) : null;
    const la = twoH || (loadout.larmId ? armList.find((x) => x.id === loadout.larmId) : null);
    const ra = twoH || (loadout.rarmId ? armList.find((x) => x.id === loadout.rarmId) : null);
    const ls = loadout.lshoulderId ? shList.find((x) => x.id === loadout.lshoulderId) : null;
    const rs = loadout.rshoulderId ? shList.find((x) => x.id === loadout.rshoulderId) : null;

    // Resolve all plugged dorsal attachments via `loadout.socketMap` (fallback to `loadout.back`)
    const socketMap = loadout.socketMap || {};
    const mountedEntries = [];
    const seenIds = new Set();
    for (const sk of sockets) {
      const pid = socketMap[sk.id];
      if (!pid) continue;
      const part = backList.find((b) => b.id === pid);
      if (!part) continue;
      seenIds.add(pid);
      mountedEntries.push({ socket: sk, part, transform: resolveSocketTransform(sk, F, A) });
    }
    if (mountedEntries.length === 0 && Array.isArray(loadout.back)) {
      for (const pid of loadout.back) {
        if (seenIds.has(pid)) continue;
        const part = backList.find((b) => b.id === pid);
        if (part) mountedEntries.push({ socket: sockets[0] || null, part, transform: null });
      }
    }
    const allBackParts = mountedEntries.map((e) => e.part);

    // 1. Scale-calibrated Mass Calculation (t)
    const chassisScaleMass = (L.mass || 1.5) * (0.55 + F.scaleMul * 0.48);
    const armorMass = F.baseTon * (A.massRatio ?? 0.68);
    const armMass = F.topology === 'tank'
      ? ((la || ra) ? ((la || ra).mass || 0.8) * 1.35 : 0)
      : (twoH ? (twoH.mass || 1.4) : ((la?.mass || 0) + (ra?.mass || 0)));
    const shMass = (ls?.mass || 0) + (rs?.mass || 0);
    const backMass = allBackParts.reduce((s, b) => s + (b.mass || 0.6), 0);
    const totalTons = +(chassisScaleMass + F.baseTon + armorMass + (E.mass || 1.2) + armMass + shMass + backMass).toFixed(2);

    const gantryOverclock = gantryLevel >= 3 ? 1.15 : 1.0;
    const maxTons = +((E.maxTons || 28) * gantryOverclock).toFixed(1);
    const loadRatio = +(totalTons / Math.max(1, maxTons)).toFixed(3);
    const loadState = loadRatio > 1.0 ? 'overload' : loadRatio > 0.78 ? 'heavy' : loadRatio < 0.48 ? 'light' : 'normal';

    // 2. Power Consumption (MW)
    const armMW = F.topology === 'tank'
      ? ((la || ra)?.mw || ((la || ra)?.heat || 10) * 3.2)
      : (twoH ? (twoH.mw || (twoH.heat || 16) * 3.8) : (((la?.mw || (la?.heat || 0) * 2.5) + (ra?.mw || (ra?.heat || 0) * 2.5))));
    const shMW = ((ls?.mw || (ls?.power || 0) * 0.7) + (rs?.mw || (rs?.power || 0) * 0.7));
    const backMW = allBackParts.reduce((s, b) => s + (b.mw || 28), 0);
    const usedMW = Math.round((F.baseMW || 30) + (A.mwCost || 0) + armMW + shMW + backMW);
    const maxMW = Math.round((E.maxMW || 240) * gantryOverclock);
    const powerRatio = +(usedMW / Math.max(1, maxMW)).toFixed(3);

    // 3. True Propulsion Thrust & Thrust-to-Weight Ratio (TWR!)
    let thrustTons = 0;
    let hasFlightModule = false;
    for (const bp of allBackParts) {
      if (bp.thrustTons) thrustTons += bp.thrustTons;
      if (bp.holdMode === 'flight') hasFlightModule = true;
    }
    const twr = +(thrustTons / Math.max(0.5, totalTons)).toFixed(2);
    const flightCapability = !hasFlightModule ? 'none' : (twr >= 1.0 ? 'flight' : twr >= 0.50 ? 'hop' : 'underpowered');

    // 4. Proposal 4: Independent SP External Armor Plates + Hull Structure HP
    const maglevSpBonus = allBackParts.some((b) => b.id === 'maglev_aegis') ? 260 : 0;
    const maxSP = Math.round((A.spBase || 0) * (0.45 + F.scaleRank * 0.38)) + maglevSpBonus;
    const maxHull = Math.round((F.baseHP || 1000) + (L.shield || 800) * 0.35);

    // 5. Speed, Turn, Heat & Cooling Multipliers
    let loadSpdMul = 1.0, loadTurnMul = 1.0;
    if (loadRatio < 0.55) {
      loadSpdMul = 1.0 + (0.55 - loadRatio) * 0.32;
      loadTurnMul = 1.0 + (0.55 - loadRatio) * 0.35;
    } else if (loadRatio <= 1.0) {
      loadSpdMul = 1.0 - (loadRatio - 0.55) * 0.36;
      loadTurnMul = 1.0 - (loadRatio - 0.55) * 0.40;
    } else {
      loadSpdMul = Math.max(0.36, 0.84 - (loadRatio - 1.0) * 0.65);
      loadTurnMul = Math.max(0.42, 0.82 - (loadRatio - 1.0) * 0.60);
    }
    const maglevCoolBonus = allBackParts.some((b) => b.id === 'maglev_cryo') ? 1.35 : 1.0;
    const powerHeatMul = powerRatio > 1.0 ? (1.0 + (powerRatio - 1.0) * 0.95) : (0.86 + powerRatio * 0.14);
    const powerCoolMul = (powerRatio > 1.0 ? Math.max(0.52, 1.0 - (powerRatio - 1.0) * 0.55) : 1.0) * maglevCoolBonus;

    const warnings = [];
    if (loadRatio > 1.0) warnings.push(`⚠️ 载重超载 (${totalTons}t / ${maxTons}t)：移速衰减且禁冲刺！请换大引擎或改轻甲/裸骨。`);
    if (powerRatio > 1.0) warnings.push(`⚡ 功率超负荷 (${usedMW}/${maxMW} MW)：武器产热激增 ×${powerHeatMul.toFixed(2)}！`);
    if (hasFlightModule && twr < 1.0) {
      warnings.push(twr >= 0.50
        ? `🪽 推重比不足 (TWR ${twr} < 1.0)：无法持续飞行，[SPACE] 降级为低空跃跳！`
        : `🪽 推重比严重不足 (TWR ${twr})：机甲过重无法离地，请换装【🦅 泰坦四联矢量翼】或减重！`);
    }

    const role = detectRole(F, A, loadout, allBackParts);

    return {
      frame: F, armor: A, engine: E, chassis: L, topoSpec,
      sockets, mountedEntries,
      scaleMul: F.scaleMul, heightMeters: F.heightMeters,
      topology: F.topology, isTurretMode: F.topology === 'tank',
      totalTons, maxTons, loadRatio, loadState,
      usedMW, maxMW, powerRatio,
      maxSP, maxHull,
      thrustTons, twr, flightCapability,
      loadSpdMul, loadTurnMul, powerHeatMul, powerCoolMul,
      role, warnings,
    };
  }

  const MechaV2 = {
    VERSION: '2.2.0',
    SOCKET_STANDARDS,
    ARMOR_ENVELOPES,
    GANTRY_TIERS,
    TOPOLOGIES,
    FRAMES,
    ENGINES,
    ARMORS,
    canPlugFit,
    getArmorEnvelope,
    getShellLayout,
    resolveSocketTransform,
    getBackRegion,
    computeTelemetry,
    getGantry(level) { return GANTRY_TIERS.find((g) => g.level === level) || GANTRY_TIERS[0]; },
    getFrame(id) { return FRAMES.find((f) => f.id === id) || FRAMES[1]; },
    getArmor(id) { return ARMORS.find((a) => a.id === id) || ARMORS[3]; },
    getEngine(id) { return ENGINES.find((e) => e.id === id) || ENGINES[1]; },
  };

  if (isBrowser) WF.MechaV2 = MechaV2;
  if (typeof module !== 'undefined' && module.exports) module.exports = MechaV2;
})(typeof globalThis !== 'undefined' ? globalThis : this);
