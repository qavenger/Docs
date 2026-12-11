// ============================================================================
// plugins/mecha-foundry.js — UNIFIED 3D MECHA FOUNDRY & PLAYABLE PROVING GROUND
//
// Single-Map Seamless Experience (Proposal 1 Assembly + Proposal 4 Combat/Salvage):
//   - North Sector (z = -46..-10): Covered Industrial Assembly Hangar Bay with
//     dynamically scaling Lv.1-Lv.4 Gantry, moving overhead crane trolley,
//     hydraulic lift clamps, weapon/armor racks & 2.0m standing mechanic.
//   - Special Gantry Pad (0, 0, -28):
//       * Walk/drive Mecha onto the glowing pad -> 1.35s 3D Hoist-Up Cinematic
//         (crane locks on, lifts Mecha onto pedestal, swoops into 360° Assembly!)
//       * Click "下台进入测试场" (or ESC) -> 1.25s 3D Deploy-Down Cinematic
//         (clamps retract, Mecha strides/rolls off the gantry into Proving Ground!)
//   - South/West/East Playable Proving Ground (144m x 144m):
//       * True Sloped 3D Terrain: 15° & 26° West climbing ramps (+4.2m / +7.6m
//         elevated plateau) + South-East -3.0m sunken blast crater!
//       * Full WebGPU 3D Local Wind Fluid Simulation + Giant Spinning Wind-Tunnel
//         Turbine Fan pushing light/naked Mechas & blowing particles/logs!
//       * Destructibles: 8 Chain-Explosive Fuel Barrels, 6 Concrete Barricades,
//         10 Destructible Test Timber Trees!
//       * Proposal 4 Live Combat & Limb-Break Salvage: Heavy Prototype Combat
//         Automaton fires plasma bolts at your SP Armor Plates; defeating it severs
//         its arm into a 3D Salvageable Boss Weapon (`salvage_siege_plasma`)!
//       * Chrono Speed Trap Gate (live m/s & km/h) + 3m/6m/12m Flight Rings +
//         DPS / Repair / 10t Armor Targets + One-Click Reset Proving Ground!
// ============================================================================
(function () {
  const WF = (window.WF = window.WF || {});

  const GANTRY_POS = { x: 0, z: -28 };
  const DEPLOY_POS = { x: 0, z: -10 };
  const MAP_HALF = 62;

  let _host = null;
  let _foundryUi = null;
  let frameBadge = null;
  let inFoundryMap = false;
  // State Machine: 'proving' | 'hoisting' | 'assembly' | 'deploying'
  let scenePhase = 'assembly';
  let animT = 0;
  let animStartPos = { x: 0, y: 0, z: -28, yaw: 0 };
  let reboardLockTimer = 0;
  let savedWorldHero = { x: 0, z: 0, yaw: 0, wasPiloting: false };

  let weldFlash = 0;
  let sparkActiveTimer = 0;
  let speedTrapFlash = 0;
  let lastTrapSpeed = 0;
  let prevHeroZ = -10;
  let turbineAngle = 0;
  let dpsSampleTimer = 0;
  let lastCam = null;

  // Interactive 3D Assembly Orbit Camera (Size-Adaptive S/M/L/XL!)
  const orbit = {
    yaw: 0.42,       targetYaw: 0.42,
    pitch: 0.22,     targetPitch: 0.22,
    dist: 14.5,      targetDist: 14.5,
    focusX: 0,       targetFocusX: 0,
    focusY: 3.4,     targetFocusY: 3.4,
    focusZ: -28,     targetFocusZ: -28,
    autoSpin: false,
    dragging: false,
    lastX: 0, lastY: 0,
    downX: 0, downY: 0,
  };
  let selectedHotspot = 'frame';
  let _lastRenderedHotspot = null;
  let pinDisplayMode = 'smart'; // 'smart' (front full / back ghost dot) | 'dots' (compact beacons) | 'off' (pure 3D view)

  // ===================== 1. Analytical Proving Ground Terrain Height (Slopes, Plateau & Crater!) =====================
  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function getTerrainHeight(x, z) {
    // North Hangar Assembly Bay & Center Launch Runway: dead flat reinforced concrete (y = 0)
    if (z < 2) return 0.0;

    let h = 0.0;
    // A. West Climbing Ramp & Two-Tier Elevated Proving Plateau (x in [-54, -15], z in [4, 52])
    const westMask = smoothstep(-14.5, -18.5, x) * smoothstep(-58, -51, x);
    if (westMask > 0.001) {
      const tier1 = 4.2 * smoothstep(4.0, 19.0, z) * smoothstep(54.0, 48.0, z);
      const tier2 = 3.4 * smoothstep(28.0, 39.0, z) * smoothstep(53.0, 47.5, z);
      h += (tier1 + tier2) * westMask;
    }

    // B. South-East Sunken Blast Crater (center x=32, z=36, radius ~18m, depth -3.0m)
    const dCrater = Math.hypot(x - 32.0, z - 36.0);
    if (dCrater < 19.5) {
      const bowl = 1.0 - smoothstep(6.5, 18.5, dCrater);
      const rim = Math.exp(-Math.pow((dCrater - 15.5) / 2.6, 2)) * 0.95;
      h += -3.0 * bowl + rim;
    }

    // C. Gentle Proving Bumps / Suspension Washboards on Center-South Track (x in [-10, 10], z in [24, 48])
    const trackMask = smoothstep(12.5, 9.0, Math.abs(x)) * smoothstep(22, 26, z) * smoothstep(52, 47, z);
    if (trackMask > 0.001) {
      h += Math.sin(z * 0.65) * 0.52 * trackMask;
    }
    return h;
  }

  // ===================== 2. Playable Proving Ground Interactive Entities =====================
  let barrels = [];
  let barricades = [];
  let testTrees = [];
  let salvageDrops = [];
  let enemyBolts = [];
  let protoBot = null;

  const targets = [
    { id: 'tgt_light',  name: '🎯 轻型靶标 (0.5t)', kind: 'combat', x: 18, z: -2,  radius: 1.4, height: 2.6, mass: 500,   hp: 1000, maxHp: 1000, dpsAcc: 0, lastDps: 0, peakHit: 0, hitFlash: 0, sx: 0, sz: 0, col: [0.34, 0.88, 1.0] },
    { id: 'tgt_repair', name: '🛠️ 残血友机修复靶', kind: 'repair', x: -16, z: -4, radius: 1.8, height: 3.4, mass: 2000,  hp: 360,  maxHp: 1200, dpsAcc: 0, lastDps: 0, peakHit: 0, hitFlash: 0, sx: 0, sz: 0, col: [0.32, 1.0, 0.66] },
    { id: 'tgt_titan',  name: '👑 10t 泰坦装甲靶',  kind: 'combat', x: 32, z: 36,  radius: 2.6, height: 5.2, mass: 10000, hp: 5000, maxHp: 5000, dpsAcc: 0, lastDps: 0, peakHit: 0, hitFlash: 0, sx: 0, sz: 0, col: [1.0, 0.36, 0.48] },
  ];

  const flightRings = [
    { x: -12, z: 18, alt: 3.2, label: '3m 跃跳环', passed: 0 },
    { x: -12, z: 30, alt: 6.4, label: '6m 飞翼环', passed: 0 },
    { x: -12, z: 42, alt: 11.5, label: '12m 泰坦高空环', passed: 0 },
  ];

  function resetProvingGround(silent = false) {
    // 1. 8 Chain-Explosive Red Fuel Barrels around Crater & Barricades
    barrels = [
      { x: 20, z: 24 }, { x: 23, z: 26 }, { x: 26, z: 24 },
      { x: 38, z: 26 }, { x: 40, z: 30 },
      { x: 24, z: 44 }, { x: 28, z: 46 }, { x: 14, z: 16 },
    ].map((p, i) => ({ id: i, x: p.x, z: p.z, hp: 35, alive: true, hitFlash: 0 }));

    // 2. 6 Destructible Concrete/Steel Cover Barricades
    barricades = [
      { x: 16, z: 14, yaw: 0.25 }, { x: 22, z: 18, yaw: -0.2 },
      { x: 18, z: 34, yaw: 1.45 }, { x: 44, z: 36, yaw: 1.55 },
      { x: -24, z: 24, yaw: 0.0 }, { x: -34, z: 42, yaw: 0.0 },
    ].map((b, i) => ({ id: i, x: b.x, z: b.z, yaw: b.yaw, hp: 140, maxHp: 140, alive: true, hitFlash: 0 }));

    // 3. 10 Destructible Test Timber Trees (on West Slope & South Timber Lot)
    testTrees = [
      { x: -46, z: 10 }, { x: -42, z: 16 }, { x: -48, z: 24 }, { x: -44, z: 34 }, { x: -48, z: 44 },
      { x: -10, z: 48 }, { x: -4,  z: 52 }, { x: 4,   z: 50 }, { x: 10,  z: 48 }, { x: 16,  z: 52 },
    ].map((t, i) => ({ id: i, x: t.x, z: t.z, hp: 90, alive: true, hitFlash: 0, sc: 0.92 + (i % 3) * 0.16 }));

    // 4. Proposal 4 Live Heavy Prototype Combat Automaton (fires plasma at player SP + drops salvageable Boss Arm!)
    protoBot = {
      x: 6, z: 34, homeX: 6, homeZ: 34, yaw: Math.PI,
      hp: 900, maxHp: 900, alive: true, armSevered: false,
      fireCd: 2.2, hitFlash: 0, patrolAng: 0,
    };
    enemyBolts = [];
    salvageDrops = [];

    for (const t of targets) {
      t.hp = t.kind === 'repair' ? Math.round(t.maxHp * 0.30) : t.maxHp;
      t.dpsAcc = 0; t.lastDps = 0; t.peakHit = 0;
    }
    if (!silent) _host?.showToast?.('🔄 试车场已重置：油桶、掩体、测试林与重装原型靶机全部就位！');
  }

  // ===================== 3. Handcrafted 3D Industrial Meshes & Sloped Terrain Mesh =====================
  function registerFoundryMeshes() {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    const steel  = [0.22, 0.27, 0.34];
    const steelL = [0.34, 0.40, 0.48];
    const dark   = [0.10, 0.13, 0.19];
    const warnY  = [0.96, 0.74, 0.14];
    const cyan   = [0.34, 0.92, 1.0];
    const amber  = [1.0, 0.56, 0.16];
    const red    = [0.92, 0.22, 0.24];

    // 1) True 3D Sloped Proving Ground Terrain Mesh (72 x 72 grid over 144m x 144m!)
    A.registerFactory('foundry:terrain', () => {
      const b = new MB();
      const N = 64;
      const minX = -68, maxX = 68, minZ = -56, maxZ = 68;
      const dx = (maxX - minX) / N, dz = (maxZ - minZ) / N;
      const pushV = (x, y, z, nx, ny, nz, r, g, bl) => {
        b.verts.push(x, y, z, nx, ny, nz, r, g, bl, 0, 0, 0);
      };
      const surfCol = (x, z, y) => {
        // North Hangar concrete bay
        if (z < -8 && Math.abs(x) < 28) {
          const grid = (Math.abs(x % 6) < 0.22 || Math.abs(z % 6) < 0.22) ? -0.03 : 0;
          return [0.17 + grid, 0.21 + grid, 0.27 + grid];
        }
        // Center runway lane with yellow edges
        if (Math.abs(x) < 10.5 && z >= -8 && z < 22) {
          if (Math.abs(x) > 9.4) return [0.76, 0.58, 0.14];
          return [0.21, 0.24, 0.30];
        }
        // West Climbing Ramp & Elevated Rocky Concrete Plateau
        if (y > 0.35) {
          const t = Math.min(1, y / 7.5);
          return [0.28 + t * 0.16, 0.26 + t * 0.11, 0.24 + t * 0.06];
        }
        // South-East Blast Crater scorched earth
        if (y < -0.35) {
          const d = Math.min(1, -y / 3.0);
          return [0.22 - d * 0.08, 0.19 - d * 0.07, 0.17 - d * 0.05];
        }
        // Proving gravel/compacted dirt floor
        const pat = ((Math.floor(x / 8) + Math.floor(z / 8)) & 1) ? 0.02 : -0.01;
        return [0.26 + pat, 0.25 + pat, 0.23 + pat];
      };
      const normAt = (x, z) => {
        const e = 0.5;
        const hL = getTerrainHeight(x - e, z), hR = getTerrainHeight(x + e, z);
        const hD = getTerrainHeight(x, z - e), hU = getTerrainHeight(x, z + e);
        const nx = hL - hR, ny = 2 * e, nz = hD - hU;
        const inv = 1 / Math.hypot(nx, ny, nz);
        return [nx * inv, ny * inv, nz * inv];
      };
      for (let iz = 0; iz < N; iz++) {
        for (let ix = 0; ix < N; ix++) {
          const x0 = minX + ix * dx, x1 = x0 + dx;
          const z0 = minZ + iz * dz, z1 = z0 + dz;
          const y00 = getTerrainHeight(x0, z0), y10 = getTerrainHeight(x1, z0);
          const y01 = getTerrainHeight(x0, z1), y11 = getTerrainHeight(x1, z1);
          const n00 = normAt(x0, z0), n10 = normAt(x1, z0), n01 = normAt(x0, z1), n11 = normAt(x1, z1);
          const c00 = surfCol(x0, z0, y00), c10 = surfCol(x1, z0, y10), c01 = surfCol(x0, z1, y01), c11 = surfCol(x1, z1, y11);
          // CCW upward facing triangles
          pushV(x0, y00, z0, n00[0], n00[1], n00[2], c00[0], c00[1], c00[2]);
          pushV(x0, y01, z1, n01[0], n01[1], n01[2], c01[0], c01[1], c01[2]);
          pushV(x1, y10, z0, n10[0], n10[1], n10[2], c10[0], c10[1], c10[2]);

          pushV(x1, y10, z0, n10[0], n10[1], n10[2], c10[0], c10[1], c10[2]);
          pushV(x0, y01, z1, n01[0], n01[1], n01[2], c01[0], c01[1], c01[2]);
          pushV(x1, y11, z1, n11[0], n11[1], n11[2], c11[0], c11[1], c11[2]);
        }
      }
      return b.build();
    });

    // 2) Hydraulic Gantry Turntable Pad, Pillars, Overhead Bridge & Moving Hoist Trolley
    A.registerFactory('foundry:pad', () => {
      const b = new MB();
      b.addFrustum(0, 0.0, 0, 1.08, 1.00, 0.24, 20, dark, steel, 0, 0, 0);
      b.addFrustum(0, 0.24, 0, 0.92, 0.90, 0.08, 20, warnY, warnY, 0, 0, 0);
      b.addFrustum(0, 0.32, 0, 0.78, 0.78, 0.05, 20, [0.15, 0.22, 0.30], [0.19, 0.27, 0.36], 0, 0, 0);
      return b.build();
    });
    A.registerFactory('foundry:pillar', () => {
      const b = new MB();
      b.addBox(0, 0.5, 0, 0.95, 1.0, 0.95, steel);
      b.addBox(0, 0.10, 0, 1.30, 0.22, 1.30, warnY);
      b.addBox(0, 0.95, 0, 1.20, 0.12, 1.20, warnY);
      b.addBox(0, 0.5, 0.52, 0.20, 0.84, 0.08, cyan, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:beam', () => {
      const b = new MB();
      b.addBox(0, 0, 0, 1.06, 0.82, 1.24, warnY);
      b.addBox(0, 0.46, 0, 0.98, 0.26, 0.84, dark);
      return b.build();
    });
    A.registerFactory('foundry:hoist_clamp', () => {
      const b = new MB();
      b.addBox(0, 0, 0, 1.9, 0.55, 1.5, steelL);
      b.addBox(-0.72, -0.75, 0, 0.24, 1.2, 0.32, warnY);
      b.addBox( 0.72, -0.75, 0, 0.24, 1.2, 0.32, warnY);
      b.addBox(0, -0.25, 0, 0.45, 0.22, 0.45, amber, 0, 0, 2.0);
      return b.build();
    });

    // 3) Hangar Bay Ribbed Columns, Catwalks, Spare Racks & Perimeter Industrial Walls
    A.registerFactory('foundry:hangar_rib', () => {
      const b = new MB();
      b.addBox(0, 12, 0, 2.0, 24, 2.4, steel);
      b.addBox(0, 1.8, 1.3, 2.4, 3.6, 0.5, warnY);
      b.addBox(0, 8.8, 2.4, 2.4, 0.42, 3.0, steelL);
      b.addBox(0, 9.7, 3.8, 2.4, 0.16, 0.16, warnY);
      b.addBox(0, 21.5, 1.6, 1.8, 0.65, 1.0, amber, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:rack', () => {
      const b = new MB();
      b.addBox(0, 0.25, 0, 5.4, 0.5, 2.6, dark);
      for (const rx of [-2.4, 2.4]) b.addBox(rx, 2.8, -0.9, 0.32, 5.2, 0.32, steelL);
      b.addBox(0, 5.3, -0.9, 5.2, 0.35, 0.45, warnY);
      b.addBox(-1.3, 2.4, -0.2, 1.4, 2.0, 0.5, [0.26, 0.36, 0.48]);
      b.addBox( 1.2, 2.6, -0.2, 1.4, 2.4, 0.5, [0.38, 0.30, 0.24]);
      b.addBox(0, 5.6, -0.9, 2.8, 0.22, 0.24, cyan, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:wall_seg', () => {
      const b = new MB();
      b.addBox(0, 2.4, 0, 16.0, 4.8, 1.4, steel);
      b.addBox(0, 4.9, 0, 16.2, 0.45, 1.6, warnY);
      b.addBox(-7.4, 3.6, 0.75, 0.8, 7.2, 0.8, dark);
      b.addBox( 7.4, 3.6, 0.75, 0.8, 7.2, 0.8, dark);
      b.addBox(0, 6.8, 0.8, 2.4, 0.42, 0.4, amber, 0, 0, 2.0);
      return b.build();
    });

    // 4) Giant Wind-Tunnel Turbine Cowling + Spinning 6-Blade Rotor!
    A.registerFactory('foundry:turbine_housing', () => {
      const b = new MB();
      b.addBox(0, 0.6, 0, 5.5, 1.2, 8.6, dark);
      b.addBox(0, 5.2, -3.9, 5.2, 8.4, 1.0, steel);
      b.addBox(0, 5.2,  3.9, 5.2, 8.4, 1.0, steel);
      b.addBox(0, 9.6, 0, 5.6, 1.1, 8.8, warnY);
      b.addBox(-2.6, 9.6, 0, 0.35, 0.6, 7.6, cyan, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:turbine_rotor', () => {
      const b = new MB();
      b.addFrustum(0, 0, 0, 0.95, 0.75, 1.2, 8, dark, warnY, 0, 0, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        b.addLimb([0, 0, 0], [0, Math.cos(a) * 3.55, Math.sin(a) * 3.55], 0.48, 0.24, 4, 0, 0, steelL, cyan, 0);
      }
      return b.build();
    });

    // 5) Chrono Speed Trap Gate + Destructible Explosive Barrel + Concrete Barricade + Test Tree
    A.registerFactory('foundry:speed_gate', () => {
      const b = new MB();
      b.addBox(-9.5, 4.2, 0, 0.9, 8.4, 1.1, steel);
      b.addBox( 9.5, 4.2, 0, 0.9, 8.4, 1.1, steel);
      b.addBox(0, 8.6, 0, 20.4, 1.1, 1.3, dark);
      b.addBox(0, 8.6, 0.7, 14.0, 0.42, 0.2, [0.34, 1.0, 0.68], 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:barrel', () => {
      const b = new MB();
      b.addFrustum(0, 0.0, 0, 0.68, 0.68, 1.85, 10, red, [1.0, 0.32, 0.20], 0, 0, 0);
      b.addFrustum(0, 0.62, 0, 0.72, 0.72, 0.24, 10, warnY, warnY, 0, 0, 0);
      b.addFrustum(0, 1.28, 0, 0.72, 0.72, 0.24, 10, warnY, warnY, 0, 0, 0);
      b.addIcoBlob(0, 1.92, 0, 0.22, 0.14, 0.22, amber, 1.0, 2.0, 0.02, Math.random);
      return b.build();
    });
    A.registerFactory('foundry:barricade', () => {
      const b = new MB();
      b.addBox(0, 0.95, 0, 4.4, 1.9, 1.15, [0.34, 0.37, 0.42]);
      b.addBox(0, 1.96, 0, 4.5, 0.28, 1.25, warnY);
      b.addBox(-1.6, 0.95, 0.62, 0.55, 1.7, 0.24, dark);
      b.addBox( 1.6, 0.95, 0.62, 0.55, 1.7, 0.24, dark);
      return b.build();
    });
    A.registerFactory('foundry:test_tree', () => {
      const b = new MB();
      b.addFrustum(0, 0.0, 0, 0.38, 0.24, 2.6, 6, [0.34, 0.22, 0.14], [0.42, 0.28, 0.18], 0, 0, 0);
      b.addFrustum(0, 2.0, 0, 1.85, 0.25, 2.6, 7, [0.16, 0.44, 0.22], [0.22, 0.56, 0.28], 0, 0, 0);
      b.addFrustum(0, 3.8, 0, 1.35, 0.06, 2.4, 7, [0.18, 0.50, 0.24], [0.28, 0.64, 0.32], 0, 0, 0);
      return b.build();
    });

    // 6) Proposal 4 Live Heavy Prototype Combat Automaton + Glowing Salvageable Boss Arm Crate!
    A.registerFactory('foundry:proto_bot', () => {
      const b = new MB();
      b.addBox(-0.65, 0.9, 0, 0.55, 1.8, 0.65, dark);
      b.addBox( 0.65, 0.9, 0, 0.55, 1.8, 0.65, dark);
      b.addBox(0, 2.55, 0, 2.1, 1.7, 1.45, [0.26, 0.22, 0.34]);
      b.addBox(0, 3.65, 0.15, 0.9, 0.65, 0.85, dark);
      b.addBox(0, 3.68, 0.60, 0.62, 0.22, 0.12, [1.0, 0.24, 0.44], 0, 0, 2.0);
      // Oversized Glowing Purple-Gold Boss Plasma Siege Arm on Right!
      b.addBox( 1.55, 2.45, 0.65, 0.72, 0.72, 2.45, [0.36, 0.18, 0.44]);
      b.addIcoBlob(1.55, 2.45, 1.98, 0.38, 0.38, 0.38, [1.0, 0.42, 0.96], 1.0, 2.0, 0.04, Math.random);
      b.addBox(-1.45, 2.35, 0.25, 0.55, 0.95, 1.15, steelL);
      return b.build();
    });
    A.registerFactory('foundry:salvage_drop', () => {
      const b = new MB();
      b.addBox(0, 0.55, 0, 0.95, 0.75, 2.15, [0.36, 0.18, 0.46]);
      b.addBox(0, 0.55, 0.2, 1.08, 0.24, 0.35, warnY);
      b.addIcoBlob(0, 0.62, 1.15, 0.40, 0.40, 0.40, [1.0, 0.44, 0.96], 1.0, 2.0, 0.04, Math.random);
      return b.build();
    });

    // 7) 2.0m Standing Human Pilot Reference & Proving Target Dummy
    A.registerFactory('foundry:pilot_ref', () => {
      const b = new MB();
      const suit = [0.22, 0.28, 0.38];
      b.addBox(-0.14, 0.46, 0, 0.16, 0.92, 0.18, dark);
      b.addBox( 0.14, 0.46, 0, 0.16, 0.92, 0.18, dark);
      b.addBox(0, 1.22, 0, 0.44, 0.64, 0.26, suit);
      b.addBox(-0.30, 1.18, 0, 0.14, 0.54, 0.16, suit);
      b.addBox( 0.30, 1.18, 0, 0.14, 0.54, 0.16, suit);
      b.addBox(0, 1.72, 0, 0.28, 0.30, 0.28, [0.85, 0.88, 0.92]);
      b.addBox(0, 1.74, 0.14, 0.20, 0.10, 0.06, cyan, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('foundry:target', () => {
      const b = new MB();
      b.addFrustum(0, 0.0, 0, 0.82, 0.64, 0.42, 8, dark, steel, 0, 0, 0);
      b.addBox(0, 1.25, 0, 0.34, 1.75, 0.34, steel);
      b.addBox(0, 1.68, 0, 1.18, 1.18, 0.54, [0.22, 0.28, 0.38]);
      b.addIcoBlob(0, 1.68, 0.32, 0.36, 0.36, 0.14, [1.0, 0.36, 0.42], 1.0, 2.0, 0.02, Math.random);
      b.addBox(0, 2.48, 0, 0.52, 0.38, 0.44, warnY);
      return b.build();
    });
  }

  // Computes true unscaled peak height of the assembled rig (armor + tallest dorsal spire + F-MAGLEV halo) for zero-crop camera framing!
  function getRigMaxLocalY() {
    const M = WF.Mecha;
    const F = M?.getFrame?.();
    const A = M?.getArmor?.();
    const env = M.getBodyMounts();
    let maxY = Math.max(env.topY, F.topology === 'tank' ? 3.05+env.turretLift : 0);
    if (M.getLShoulder() || M.getRShoulder()) maxY = Math.max(maxY,env.shoulderY+1.3);
    for (const sk of (F?.sockets || [])) {
      const tr = WF.MechaV2.resolveSocketTransform(sk,F,A,env.form ? env : null);
      if (!tr) continue;
      const bp = M?.getSocketPart?.(sk.id);
      const modH = !bp ? 0.35
        : bp.id === 'cathedral' ? 1.98
        : bp.id === 'tesla_coil' ? 1.85
        : bp.id === 'grav_gen' ? 1.25
        : bp.id === 'maglev_aegis' ? 1.15
        : bp.id === 'maglev_bits' || bp.id === 'maglev_cryo' ? 0.95
        : 0.78;
      maxY = Math.max(maxY, tr.y + modH * (tr.scale || 1.0));
    }
    return maxY + M.getLegHeightOffset() + (M.getLeg().id === 'hover' ? 0.50 : 0);
  }

  function getIdealAssemblyFraming(distMul = 1.0) {
    const sc = WF.Mecha.getTorso().scaleMul || 1.62;
    const topLocalY = getRigMaxLocalY();
    const rigH = topLocalY * sc;
    // Perspective FOV 42° -> tan(21°) = 0.3839; add generous 1.48x headroom so spires + floating Mag-Lev halo never crop!
    const dist = Math.max(10.5, (rigH / (2 * 0.3839)) * 1.48) * distMul;
    const fy = 1.25 + rigH * 0.50;
    return { dist, fy, rigH, sc };
  }

  // ===================== 4. Standardized Industrial Socket 3D Hotspots on the Gantry =====================
  function getHangarHotspots() {
    const M = WF.Mecha;
    const F = M?.getFrame?.();
    const A = M?.getArmor?.();
    const C = M?.getCore?.();
    const L = M?.getLeg?.();
    const gLv = M?.getGantryLevel?.() || 2;
    const gSpec = WF.MechaV2?.getGantry?.(gLv) || { pillarH: 13, spanW: 14.5 };
    const sc = M.getTorso().scaleMul || 1.62;
    const mounts = M.getBodyMounts();
    const isTank = F?.topology === 'tank';
    const gx = GANTRY_POS.x, gz = GANTRY_POS.z;
    const baseY = 1.25 + sc*M.getLegHeightOffset() + (L.id === 'hover' ? 0.36*Math.min(1.5,sc*0.72) : 0);
    const bow = mounts.frontZ || 1.1;

    const list = [
      { id: 'frame', group: 'core', dir: [0, 0.65, 0.76], equipSlot: 'frame', tabKey: 'frames', icon: '🦴', label: '骨架', sub: F ? `${F.scaleClass}·${F.heightMeters}m` : 'M',
        pos: [gx, baseY + mounts.topY * sc, gz + 0.15 * sc], hitR: 0.72 * sc, cam: { yaw: 0.38, pitch: 0.22, distMul: 1.05, fy: baseY + 1.95 * sc } },
      { id: 'armor', group: 'armor', dir: [0, 0.05, 1.0], equipSlot: 'armor', tabKey: 'armors', icon: '🛡️', label: '躯干装甲', sub: A ? A.tier : '中甲',
        pos: [gx, baseY + ((mounts.deckY || 2.64)-0.49) * sc, gz + bow * sc], hitR: 0.78 * sc, cam: { yaw: 0.18, pitch: 0.16, distMul: 0.96, fy: baseY + 1.85 * sc } },
      { id: 'core', group: 'core', dir: [0.35, -0.1, -0.93], equipSlot: 'core', tabKey: 'core', icon: '⚡', label: '动力引擎', sub: C ? `${C.maxTons || 28}t` : '炉',
        pos: [gx + mounts.halfW * 0.30 * sc, baseY + mounts.lowY * sc, gz + mounts.backZ * sc], hitR: 0.75 * sc, cam: { yaw: 2.70, pitch: 0.22, distMul: 0.98, fy: baseY + 1.85 * sc } },
      { id: 'legs', group: 'core', dir: [0, -0.25, 0.97], equipSlot: 'legs', tabKey: 'legs', icon: '🦶', label: '底盘下肢', sub: L ? L.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 4) : '双足',
        pos: [gx, baseY + 0.62 * sc, gz + 0.65 * sc], hitR: 0.85 * sc, cam: { yaw: 0.55, pitch: 0.10, distMul: 0.94, fy: baseY + 0.95 * sc } },
      { id: 'larm', group: 'weapon', dir: isTank ? [0, 0.35, 0.94] : [-0.90, 0, 0.44], equipSlot: 'larm', tabKey: 'arms', icon: isTank ? '🎯' : '⚔️', label: isTank ? '360°主炮塔' : '左臂武器', sub: M?.getLArm?.()?.name?.slice(0, 5) || '空槽',
        pos: isTank ? [gx, baseY + (2.62+mounts.turretLift)*sc, gz+1.30*sc] : [gx-mounts.armX*sc, baseY+mounts.armY*sc, gz+mounts.armZ*sc], hitR: 0.75 * sc, cam: { yaw: isTank ? 0.58 : -0.68, pitch: 0.18, distMul: 0.96, fy: baseY + 1.85 * sc } },
      { id: 'rarm', group: 'weapon', dir: isTank ? [0.45, 0.25, 0.86] : [0.90, 0, 0.44], equipSlot: 'rarm', tabKey: 'arms', icon: '🔫', label: isTank ? '同轴副武' : '右臂武器', sub: M?.getRArm?.()?.name?.slice(0, 5) || '空槽',
        pos: isTank ? [gx-0.24*sc, baseY+(2.62+mounts.turretLift)*sc, gz+1.16*sc] : [gx+mounts.armX*sc, baseY+mounts.armY*sc, gz+mounts.armZ*sc], hitR: 0.75 * sc, cam: { yaw: 0.72, pitch: 0.18, distMul: 0.96, fy: baseY + 1.85 * sc } },
      { id: 'lshoulder', group: 'weapon', dir: [-0.82, 0.45, 0.35], equipSlot: 'lshoulder', tabKey: 'shoulder', icon: '🎯', label: isTank ? '左侧翼' : '左肩挂点', sub: M?.getLShoulder?.()?.name?.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 4) || '空槽',
        pos: [gx-mounts.shoulderX*sc, baseY+mounts.shoulderY*sc, gz+mounts.shoulderZ*sc], hitR: 0.58 * sc, cam: { yaw: -0.52, pitch: 0.28, distMul: 0.94, fy: baseY + 2.35 * sc } },
      { id: 'rshoulder', group: 'weapon', dir: [0.82, 0.45, 0.35], equipSlot: 'rshoulder', tabKey: 'shoulder', icon: '⚡', label: isTank ? '右侧翼' : '右肩挂点', sub: M?.getRShoulder?.()?.name?.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 4) || '空槽',
        pos: [gx+mounts.shoulderX*sc, baseY+mounts.shoulderY*sc, gz+mounts.shoulderZ*sc], hitR: 0.58 * sc, cam: { yaw: 0.52, pitch: 0.28, distMul: 0.94, fy: baseY + 2.35 * sc } },
      { id: 'gantry', group: 'gantry', dir: [0, 1, 0], equipSlot: 'gantry', tabKey: 'gantry', icon: '🏗️', label: `组装台架 Lv.${gLv}`, sub: gLv < 4 ? '升级' : 'MAX',
        pos: [gx, gSpec.pillarH + 0.6, gz], hitR: 2.2, cam: { yaw: 0.62, pitch: 0.18, distMul: 1.35, fy: gSpec.pillarH * 0.50 } },
    ];
    const sockets = F?.sockets || [];
    for (const sk of sockets) {
      const tr = WF.MechaV2.resolveSocketTransform(sk,F,A,mounts.form ? mounts : null);
      const std = WF.MechaV2?.SOCKET_STANDARDS?.[sk.type] || { icon: '🔌', short: sk.type, color: '#56c2ff' };
      const curP = M?.getSocketPart?.(sk.id);
      const camYaw = sk.mount === 'top_twin_l' ? 2.42 : sk.mount === 'top_twin_r' ? 3.86 : sk.mount === 'maglev_halo' ? 2.82 : 2.68;
      // Exact outward surface normal for Front/Back Depth Occlusion!
      const dir = tr.isFloating ? [0, 0.92, -0.38]
        : sk.mount === 'top_twin_l' ? [-0.45, 0.42, -0.78]
        : sk.mount === 'top_twin_r' ? [ 0.45, 0.42, -0.78]
        : sk.mount === 'top_center' ? [0, 0.52, -0.85]
        : [0, 0.05, -1.0];
      list.push({
        id: `socket:${sk.id}`,
        group: 'socket',
        dir,
        socketId: sk.id,
        socketType: sk.type,
        socketStd: std,
        equipSlot: `socket:${sk.id}`,
        tabKey: 'socket',
        icon: std.icon,
        label: sk.label,
        sub: curP ? curP.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 6) : `空(${std.short})`,
        pos: [gx + tr.x * sc, baseY + (tr.y + (tr.isFloating ? 0.35 : 0.28)) * sc, gz + tr.z * sc],
        hitR: (tr.isFloating ? 0.92 : 0.72) * sc,
        cam: { yaw: camYaw, pitch: tr.isFloating ? 0.20 : 0.26, distMul: 1.08, fy: baseY + tr.y * sc },
      });
    }
    return list;
  }

  function focusHotspot(id) {
    const hs = getHangarHotspots().find((h) => h.id === id);
    if (!hs) return;
    selectedHotspot = id;
    orbit.autoSpin = false;
    const fr = getIdealAssemblyFraming(hs.cam?.distMul || 1.0);
    if (hs.cam) {
      orbit.targetYaw = hs.cam.yaw;
      orbit.targetPitch = hs.cam.pitch;
      orbit.targetDist = fr.dist;
      orbit.targetFocusX = GANTRY_POS.x;
      orbit.targetFocusY = (hs.cam.fy + fr.fy) * 0.5;
      orbit.targetFocusZ = GANTRY_POS.z;
    }
    renderFoundryOverlay();
  }

  // ===================== 5. Enter / Exit Unified Foundry+Proving Map & Hoist/Deploy Animations =====================
  function enterFoundryMap(startOnGantry = true) {
    if (!inFoundryMap) {
      const hp = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
      savedWorldHero = { x: hp.x, z: hp.z, yaw: hp.yaw || 0, wasPiloting: !!WF.Mecha?.isPiloting?.() };
      inFoundryMap = true;
      resetProvingGround(true);
      document.querySelectorAll('.console-win').forEach((w) => w.classList.add('hidden'));
      document.body.classList.add('foundry-map-mode');
    }
    WF.Mecha?.restoreSP?.(99999);
    if (startOnGantry) {
      startHoistAnimation(GANTRY_POS.x, GANTRY_POS.z + 4.5, Math.PI);
    } else {
      startDeployAnimation();
    }
  }

  function leaveFoundryMap() {
    if (!inFoundryMap) return;
    inFoundryMap = false;
    document.body.classList.remove('foundry-map-mode', 'foundry-assembly-mode');
    if (_foundryUi) _foundryUi.style.display = 'none';
    _host?.teleportHero?.(savedWorldHero.x, savedWorldHero.z);
    if (!savedWorldHero.wasPiloting && WF.Mecha?.isPiloting?.()) {
      WF.Mecha.dismountMecha?.();
    }
    _host?.showToast?.('🌍 已离开机甲工厂，返回无尽大世界！');
  }

  function startHoistAnimation(fromX, fromZ, fromYaw) {
    scenePhase = 'hoisting';
    animT = 0;
    animStartPos = { x: fromX, y: getTerrainHeight(fromX, fromZ), z: fromZ, yaw: fromYaw };
    document.body.classList.add('foundry-assembly-mode');
    WF.Mecha?.restoreSP?.(99999);
    WF.Mecha?.setParkedAt?.(GANTRY_POS.x, GANTRY_POS.z, 0);

    const fr = getIdealAssemblyFraming(1.0);
    const sc = fr.sc;
    orbit.targetYaw = 0.44;
    orbit.targetPitch = 0.22;
    orbit.targetDist = fr.dist;
    orbit.targetFocusX = GANTRY_POS.x;
    orbit.targetFocusY = fr.fy;
    orbit.targetFocusZ = GANTRY_POS.z;

    triggerWeldSparks([GANTRY_POS.x, 1.5 * sc, GANTRY_POS.z]);
    ensureFoundryOverlay();
    renderFoundryOverlay();
    _host?.showToast?.('🏗️ 龙门吊臂锁定中 — 正在将机甲吊装上组装台架（SP 与结构已满补）！');
  }

  function startDeployAnimation() {
    if (scenePhase === 'deploying' || scenePhase === 'proving') return;
    scenePhase = 'deploying';
    animT = 0;
    reboardLockTimer = 3.6; // Grace window after stepping off gantry so you don't immediately re-trigger hoist!
    selectedHotspot = null;
    document.body.classList.remove('foundry-assembly-mode');
    triggerWeldSparks([GANTRY_POS.x, 1.2, GANTRY_POS.z]);
    renderFoundryOverlay();
    _host?.showToast?.('🚀 液压锁具解除 — 机甲正在下台驶入 3D 试车场！');
  }

  function getLiveAnimatedMechaPose() {
    const sc = WF.Mecha?.getFrame?.()?.scaleMul || 1.62;
    if (scenePhase === 'hoisting') {
      const p = Math.min(1, animT / 1.35);
      const e = p * p * (3 - 2 * p);
      // Slide to pad center first (0..0.45), then hydraulic crane hoists vertically up to +1.25m (0.45..1.0)!
      const moveP = Math.min(1, e / 0.48);
      const liftP = Math.max(0, (e - 0.42) / 0.58);
      const x = animStartPos.x + (GANTRY_POS.x - animStartPos.x) * moveP;
      const z = animStartPos.z + (GANTRY_POS.z - animStartPos.z) * moveP;
      const y = liftP * 1.25;
      const yaw = animStartPos.yaw * (1 - e);
      return { x, y, z, yaw, hoistClampY: (1 - liftP) * 3.5 + (3.6 * sc + 1.4), liftP, moving: moveP < 1 };
    }
    if (scenePhase === 'assembly') {
      const gLvNow = WF.Mecha?.getGantryLevel?.() || 2;
      const gSpNow = WF.MechaV2?.getGantry?.(gLvNow) || { pillarH: 13 };
      // Retract overhead crane clamp cleanly up beneath the overhead bridge so it NEVER clips or obscures top tactical/Mag-Lev modules!
      return { x: GANTRY_POS.x, y: 1.25, z: GANTRY_POS.z, yaw: 0, hoistClampY: gSpNow.pillarH - 0.95, liftP: 1, moving: false };
    }
    if (scenePhase === 'deploying') {
      const p = Math.min(1, animT / 1.25);
      const e = p * p * (3 - 2 * p);
      // Lower hydraulic turntable (0..0.42), then stride/roll forward out into Proving Ground (0.42..1.0)!
      const lowerP = Math.min(1, e / 0.42);
      const walkP = Math.max(0, (e - 0.38) / 0.62);
      const y = 1.25 * (1 - lowerP);
      const z = GANTRY_POS.z + (DEPLOY_POS.z - GANTRY_POS.z) * walkP;
      return { x: GANTRY_POS.x, y, z, yaw: 0, hoistClampY: 3.6 * sc + 1.4 + lowerP * 5.0, liftP: 1 - lowerP, moving: walkP > 0 };
    }
    return null;
  }

  // ===================== 6. Size-Adaptive Camera (Assembly Orbit + Hoist/Deploy + Proving Ground!) =====================
  function isCameraOverridden() {
    return inFoundryMap && scenePhase !== 'proving';
  }

  function computeCamera(dt, aspect, M) {
    const fr = getIdealAssemblyFraming(1.0);
    const sc = fr.sc;
    const minD = Math.max(4.8, 3.0 + sc * 2.0);
    const maxD = Math.max(44.0, fr.dist * 1.95);

    if (scenePhase === 'deploying') {
      const pose = getLiveAnimatedMechaPose();
      orbit.targetFocusX = pose.x;
      orbit.targetFocusY = pose.y + 1.4 * sc;
      orbit.targetFocusZ = pose.z;
      orbit.targetYaw = 0.08;
      orbit.targetPitch = 0.68;
      orbit.targetDist = Math.max(24.0, 16.0 + sc * 7.2);
    } else if (scenePhase === 'hoisting') {
      const pose = getLiveAnimatedMechaPose();
      orbit.targetFocusX = pose.x;
      orbit.targetFocusY = fr.fy;
      orbit.targetFocusZ = pose.z;
      orbit.targetDist = fr.dist;
    } else {
      orbit.targetDist = Math.max(minD, Math.min(maxD, orbit.targetDist));
      orbit.targetPitch = Math.max(0.05, Math.min(1.08, orbit.targetPitch));
      if (orbit.autoSpin && !orbit.dragging) orbit.targetYaw += dt * 0.32;
    }

    const k = Math.min(1, dt * 7.2);
    orbit.yaw    += (orbit.targetYaw - orbit.yaw) * k;
    orbit.pitch  += (orbit.targetPitch - orbit.pitch) * k;
    orbit.dist   += (orbit.targetDist - orbit.dist) * k;
    orbit.focusX += (orbit.targetFocusX - orbit.focusX) * k;
    orbit.focusY += (orbit.targetFocusY - orbit.focusY) * k;
    orbit.focusZ += (orbit.targetFocusZ - orbit.focusZ) * k;

    const cosP = Math.cos(orbit.pitch), sinP = Math.sin(orbit.pitch);
    const cx = orbit.focusX + Math.sin(orbit.yaw) * cosP * orbit.dist;
    const cy = Math.max(1.0, orbit.focusY + sinP * orbit.dist);
    const cz = orbit.focusZ + Math.cos(orbit.yaw) * cosP * orbit.dist;

    const camPos = [cx, cy, cz];
    const target = [orbit.focusX, orbit.focusY, orbit.focusZ];
    const proj = M.mat4Perspective((42 * Math.PI) / 180, aspect, 0.5, 280.0);
    const view = M.mat4LookAt(camPos, target, [0, 1, 0]);
    const viewProj = M.mat4Mul(proj, view);
    lastCam = { pos: camPos, target, viewProj, right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]] };
    return lastCam;
  }

  // ===================== 7. Real 3D Wind Emitter Contribution (Giant East Wind-Tunnel Fan!) =====================
  function collectWindEmitters(pushEmitter) {
    if (!inFoundryMap) return;
    // Giant East Wind-Tunnel Blower at (46, 8) shooting a massive 3D wind jet westward (-X) across the Proving Track!
    // Signature: pushEmitter(x, y, z, rad, dx, dz, str, type, heat, frost, swirlOrCone, falloff, colorKind, snowRate)
    const yFan = getTerrainHeight(46, 8) + 4.8;
    pushEmitter(45.0, yFan, 8.0, 32.0, -1.0, 0.0, 62.0, 0.0, 0.0, 0.0, 0.34, 0.52, 0.0, 0.0);
  }

  // ===================== 8. Simulation Update (Animations, Wind Push, Combat Automaton, Salvage, Speed Trap!) =====================
  function triggerBarrelExplosion(bar) {
    if (!bar.alive) return;
    bar.alive = false;
    const by = getTerrainHeight(bar.x, bar.z) + 1.0;
    _host?.emitBurst?.(bar.x, by, bar.z, 1.0, 0.48, 0.14, 38, 6.0);
    _host?.addCamShake?.(0.32);
    _host?.spawnDynamicVfx?.({
      kind: 'shockwave', elemId: 'fire', x: bar.x, z: bar.z, vx: 0, vz: 0,
      radius: 1.0, maxRadius: 11.5, strength: 62, heat: 9.5, frost: 0, snow: 0,
      falloff: 0.72, cKind: 1, age: 0, maxAge: 0.58, rgb: [1.0, 0.42, 0.12],
    });
    // Chain-detonate nearby barrels & damage barricades/trees/protoBot!
    for (const ob of barrels) {
      if (ob.alive && Math.hypot(ob.x - bar.x, ob.z - bar.z) < 9.5) ob.hp -= 60;
    }
    for (const bc of barricades) {
      if (bc.alive && Math.hypot(bc.x - bar.x, bc.z - bar.z) < 9.5) damageBarricade(bc, 90);
    }
    for (const tr of testTrees) {
      if (tr.alive && Math.hypot(tr.x - bar.x, tr.z - bar.z) < 9.5) damageTestTree(tr, 95);
    }
    if (protoBot?.alive && Math.hypot(protoBot.x - bar.x, protoBot.z - bar.z) < 11.0) {
      damageProtoBot(240);
    }
  }

  function damageBarricade(bc, amt) {
    if (!bc.alive) return;
    bc.hp -= amt;
    bc.hitFlash = 0.20;
    const y = getTerrainHeight(bc.x, bc.z) + 1.1;
    _host?.emitBurst?.(bc.x, y, bc.z, 0.62, 0.64, 0.68, 10, 5.0);
    if (bc.hp <= 0) {
      bc.alive = false;
      _host?.emitBurst?.(bc.x, y, bc.z, 0.85, 0.72, 0.35, 32, 6.0);
      _host?.addCamShake?.(0.18);
    }
  }

  function damageTestTree(tr, amt) {
    if (!tr.alive) return;
    tr.hp -= amt;
    tr.hitFlash = 0.18;
    const y = getTerrainHeight(tr.x, tr.z) + 1.6;
    _host?.emitBurst?.(tr.x, y, tr.z, 0.32, 0.76, 0.34, 10, 5.0);
    if (tr.hp <= 0) {
      tr.alive = false;
      _host?.emitBurst?.(tr.x, y, tr.z, 0.56, 0.38, 0.22, 26, 5.0);
    }
  }

  function damageProtoBot(amt) {
    if (!protoBot || !protoBot.alive) return;
    protoBot.hp -= amt;
    protoBot.hitFlash = 0.20;
    const y = getTerrainHeight(protoBot.x, protoBot.z) + 2.2;
    _host?.emitBurst?.(protoBot.x, y, protoBot.z, 1.0, 0.44, 0.96, 14, 5.5);
    if (protoBot.hp <= 0) {
      protoBot.alive = false;
      protoBot.armSevered = true;
      _host?.emitBurst?.(protoBot.x, y, protoBot.z, 1.0, 0.46, 0.96, 46, 6.5);
      _host?.addCamShake?.(0.42);
      _host?.spawnDynamicVfx?.({
        kind: 'shockwave', elemId: 'lightning', x: protoBot.x, z: protoBot.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 13.0, strength: 54, heat: 6.0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 0.62, rgb: [1.0, 0.44, 0.96],
      });
      // Proposal 4 Limb-Break Salvage Drop!
      salvageDrops.push({
        partId: 'salvage_siege_plasma',
        label: '☢️ 试验型等离子攻城臂 [夺件]',
        x: protoBot.x + 1.8, z: protoBot.z,
        spin: 0,
      });
      _host?.showToast?.('💥 方案4断肢成功！重装靶机右臂脱落 — 靠近拾取【☢️ 试验型等离子攻城臂】并回台架焊装！');
    }
  }

  function update(dt, ctx) {
    if (weldFlash > 0) weldFlash = Math.max(0, weldFlash - dt);
    if (sparkActiveTimer > 0) sparkActiveTimer = Math.max(0, sparkActiveTimer - dt);
    if (reboardLockTimer > 0) reboardLockTimer = Math.max(0, reboardLockTimer - dt);
    if (speedTrapFlash > 0) speedTrapFlash = Math.max(0, speedTrapFlash - dt);
    if (!inFoundryMap) return;

    turbineAngle = (turbineAngle + dt * 7.8) % (Math.PI * 2);

    // 1. Advance Hoist-Up & Deploy-Down 3D Animations!
    if (scenePhase === 'hoisting') {
      animT += dt;
      if (animT >= 1.35) {
        scenePhase = 'assembly';
        triggerWeldSparks([GANTRY_POS.x, 1.25 + 1.8 * (WF.Mecha?.getFrame?.()?.scaleMul || 1.5), GANTRY_POS.z]);
        renderFoundryOverlay();
      }
      return;
    }
    if (scenePhase === 'deploying') {
      animT += dt;
      if (animT >= 1.25) {
        scenePhase = 'proving';
        WF.Mecha?.enterPilotingImmediate?.(DEPLOY_POS.x, DEPLOY_POS.z, 0);
        prevHeroZ = DEPLOY_POS.z;
        renderFoundryOverlay();
        _host?.showToast?.('🏎️ 出厂就绪！西侧爬坡高台 · 东侧巨型风洞 · 南侧爆破与断肢夺件靶场 · 走回北侧台架自动吊装！');
      }
      return;
    }
    if (scenePhase !== 'proving') return;

    // 2. Proving Ground Active Gameplay!
    const hero = ctx?.hero;
    if (hero) {
      // Keep player cleanly inside the compact 124m x 124m Proving Complex perimeter!
      hero.x = Math.max(-MAP_HALF, Math.min(MAP_HALF, hero.x));
      hero.z = Math.max(-44, Math.min(MAP_HALF, hero.z));

      const sc = WF.Mecha?.getScaleMul?.() || 1.62;
      const tons = WF.Mecha?.getTotalMassTons?.() || 12;

      // A) Step/Drive onto the Special Gantry Pad -> Trigger Automatic 3D Hoist-Up Animation!
      const dGantry = Math.hypot(hero.x - GANTRY_POS.x, hero.z - GANTRY_POS.z);
      const padTriggerR = Math.max(5.2, 3.0 + sc * 1.45);
      if (reboardLockTimer <= 0 && dGantry < padTriggerR) {
        startHoistAnimation(hero.x, hero.z, hero.yaw || 0);
        return;
      }

      // B) Giant East Wind-Tunnel Corridor Physics Push (light/naked frames feel strong lateral wind push; heavy tanks hold rock steady!)
      if (hero.x > -4 && hero.x < 44 && Math.abs(hero.z - 8) < 9.5) {
        const pushAcc = Math.min(18.0, 145.0 / Math.max(4.0, tons));
        hero.vx -= pushAcc * dt;
      }

      // C) Heavy Mecha Physical Ramming of Barrels, Barricades & Test Trees!
      const hSpd = Math.hypot(hero.vx || 0, hero.vz || 0);
      const isAir = WF.Mecha?.isFlying?.() || (WF.Mecha?.getFlightAlt?.() || 0) > 0.5;
      if (!isAir) {
        const ramR = Math.max(1.8, 1.35 * sc);
        for (const bar of barrels) {
          if (bar.alive && Math.hypot(bar.x - hero.x, bar.z - hero.z) < ramR + 0.8) {
            triggerBarrelExplosion(bar);
          }
        }
        if (tons >= 16 || hSpd > 11) {
          for (const tr of testTrees) {
            if (tr.alive && Math.hypot(tr.x - hero.x, tr.z - hero.z) < ramR + 0.9) damageTestTree(tr, 100);
          }
          if (tons >= 26) {
            for (const bc of barricades) {
              if (bc.alive && Math.hypot(bc.x - hero.x, bc.z - hero.z) < ramR + 1.6) damageBarricade(bc, 160);
            }
          }
        }
      }

      // D) Chrono Speed Trap Gate at z = 10, |x| < 9.5
      if (Math.abs(hero.x) < 9.5 && ((prevHeroZ < 10 && hero.z >= 10) || (prevHeroZ > 10 && hero.z <= 10))) {
        lastTrapSpeed = hSpd;
        speedTrapFlash = 2.6;
        _host?.showToast?.(`⚡ 测速龙门记录：${hSpd.toFixed(1)} m/s (${Math.round(hSpd * 3.6)} km/h)！`);
      }
      prevHeroZ = hero.z;

      // E) Flight Altitude Calibration Rings
      const alt = WF.Mecha?.getFlightAlt?.() || 0;
      for (const fr of flightRings) {
        if (fr.passed > 0) fr.passed = Math.max(0, fr.passed - dt);
        if (fr.passed <= 0 && Math.hypot(hero.x - fr.x, hero.z - fr.z) < 4.5 && alt >= fr.alt - 1.2) {
          fr.passed = 3.0;
          _host?.showToast?.(`🪽 飞跃【${fr.label}】成功！(实测离地 ${alt.toFixed(1)}m)`);
        }
      }

      // F) Proposal 4 Magnetic Salvage Pickup!
      for (let si = salvageDrops.length - 1; si >= 0; si--) {
        const sd = salvageDrops[si];
        sd.spin += dt * 2.4;
        const d = Math.hypot(hero.x - sd.x, hero.z - sd.z);
        if (d < 12.0) {
          const pull = Math.min(1, dt * 5.0);
          sd.x += (hero.x - sd.x) * pull;
          sd.z += (hero.z - sd.z) * pull;
        }
        if (d < Math.max(3.2, 1.8 * sc)) {
          WF.Mecha?.unlockSalvagePart?.(sd.partId, sd.label);
          salvageDrops.splice(si, 1);
          renderFoundryOverlay();
        }
      }

      // G) Proposal 4 Live Heavy Prototype Combat Automaton AI (fires dodgeable plasma bolts at your SP Armor!)
      if (protoBot?.alive) {
        if (protoBot.hitFlash > 0) protoBot.hitFlash = Math.max(0, protoBot.hitFlash - dt);
        protoBot.patrolAng += dt * 0.55;
        protoBot.x = protoBot.homeX + Math.cos(protoBot.patrolAng) * 7.5;
        protoBot.z = protoBot.homeZ + Math.sin(protoBot.patrolAng) * 4.5;
        const dx = hero.x - protoBot.x, dz = hero.z - protoBot.z;
        const dist = Math.hypot(dx, dz) || 1;
        protoBot.yaw = Math.atan2(dx, dz);
        protoBot.fireCd -= dt;
        if (protoBot.fireCd <= 0 && dist < 44 && !WF.Mecha?.isStealthed?.()) {
          protoBot.fireCd = 2.6;
          const bSpd = 24.0;
          enemyBolts.push({
            x: protoBot.x + (dx / dist) * 1.8, y: getTerrainHeight(protoBot.x, protoBot.z) + 2.5, z: protoBot.z + (dz / dist) * 1.8,
            vx: (dx / dist) * bSpd, vz: (dz / dist) * bSpd, life: 2.2,
          });
          _host?.emitBurst?.(protoBot.x + (dx / dist) * 2.0, getTerrainHeight(protoBot.x, protoBot.z) + 2.5, protoBot.z + (dz / dist) * 2.0, 1.0, 0.36, 0.92, 10, 5.0);
        }
      }

      // H) Update Enemy Plasma Bolts -> Hit Player SP External Armor Plates!
      for (let bi = enemyBolts.length - 1; bi >= 0; bi--) {
        const eb = enemyBolts[bi];
        eb.life -= dt;
        eb.x += eb.vx * dt;
        eb.z += eb.vz * dt;
        eb.y = getTerrainHeight(eb.x, eb.z) + 2.1;
        if (eb.life <= 0) { enemyBolts.splice(bi, 1); continue; }
        if (Math.hypot(eb.x - hero.x, eb.z - hero.z) < Math.max(1.8, 1.15 * sc)) {
          WF.Mecha?.takeMechaDamage?.(140, { x: hero.x, y: getTerrainHeight(hero.x, hero.z), z: hero.z });
          updateProvingHudLive();
          enemyBolts.splice(bi, 1);
        }
      }
    }

    // Check delayed barrel chain explosions
    for (const bar of barrels) {
      if (bar.alive && bar.hp <= 0) triggerBarrelExplosion(bar);
      if (bar.hitFlash > 0) bar.hitFlash = Math.max(0, bar.hitFlash - dt);
    }
    for (const bc of barricades) if (bc.hitFlash > 0) bc.hitFlash = Math.max(0, bc.hitFlash - dt);
    for (const tr of testTrees) if (tr.hitFlash > 0) tr.hitFlash = Math.max(0, tr.hitFlash - dt);

    dpsSampleTimer += dt;
    if (dpsSampleTimer >= 1.0) {
      dpsSampleTimer = 0;
      for (const t of targets) { t.lastDps = Math.round(t.dpsAcc); t.dpsAcc = 0; }
      updateProvingHudLive();
    }
    for (const t of targets) {
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      t.sx *= Math.max(0, 1 - dt * 10);
      t.sz *= Math.max(0, 1 - dt * 10);
    }
  }

  // ===================== 9. Unified 3D Draw Collector (Hangar + Gantry + Animated Mecha + Proving Ground!) =====================
  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    if (!inFoundryMap) return;
    const A = WF.Services?.assets;
    if (!A) return;
    const wZero = [0, 0, simTime, 0];
    const gLv = WF.Mecha?.getGantryLevel?.() || 2;
    const gSpec = WF.MechaV2?.getGantry?.(gLv) || { pillarH: 13, spanW: 14.5 };
    const halfSpan = gSpec.spanW * 0.5;
    const sc = WF.Mecha?.getFrame?.()?.scaleMul || 1.62;
    const weldAcc = weldFlash > 0 ? [1.0, 0.86, 0.28, 1.4] : [0.36, 0.92, 1.0, 0.95];

    // 1. Sloped 3D Proving Ground Terrain
    const terM = A.get('foundry:terrain');
    if (terM) addPropDraw(terM, makeModelMatrix(0, 0, 0, 0, 1, 1, 1), [1, 1, 1, 1], [0.3, 0.8, 1.0, 0.6], wZero, false, false);

    // 2. North Industrial Assembly Hangar Bay Architecture (Ribbed Columns, Racks, Walls)
    const ribM = A.get('foundry:hangar_rib');
    if (ribM) {
      for (const rz of [-42, -32, -22, -12]) {
        addPropDraw(ribM, makeModelMatrix(-24, 0, rz,  Math.PI * 0.5, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.62, 0.22, 1], wZero, false, false);
        addPropDraw(ribM, makeModelMatrix( 24, 0, rz, -Math.PI * 0.5, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.62, 0.22, 1], wZero, false, false);
      }
    }
    const rackM = A.get('foundry:rack');
    if (rackM) {
      addPropDraw(rackM, makeModelMatrix(-17, 0, -34,  0.42, 1.15, 1.15, 1.15), [1, 1, 1, 1], [0.36, 0.94, 1.0, 0.9], wZero, true, false);
      addPropDraw(rackM, makeModelMatrix( 17, 0, -34, -0.42, 1.15, 1.15, 1.15), [1, 1, 1, 1], [1.0, 0.62, 0.22, 0.9], wZero, true, false);
    }
    const wallM = A.get('foundry:wall_seg');
    if (wallM) {
      for (let wx = -56; wx <= 56; wx += 16) {
        addPropDraw(wallM, makeModelMatrix(wx, 0, -49, 0, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.6, 0.2, 0.8], wZero, false, false);
        addPropDraw(wallM, makeModelMatrix(wx, 0,  64, Math.PI, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.6, 0.2, 0.8], wZero, false, false);
      }
      for (let wz = -40; wz <= 56; wz += 16) {
        addPropDraw(wallM, makeModelMatrix(-64, 0, wz,  Math.PI * 0.5, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.6, 0.2, 0.8], wZero, false, false);
        addPropDraw(wallM, makeModelMatrix( 64, 0, wz, -Math.PI * 0.5, 1, 1, 1), [1, 1, 1, 1], [1.0, 0.6, 0.2, 0.8], wZero, false, false);
      }
    }

    // 3. Central Upgradeable Lv.1->Lv.4 Gantry + Animated Hydraulic Turntable + Moving Crane Clamps!
    const pose = getLiveAnimatedMechaPose();
    const padLift = pose ? pose.liftP * 0.95 : 0;
    const padM = A.get('foundry:pad');
    const pilM = A.get('foundry:pillar');
    const bemM = A.get('foundry:beam');
    const clpM = A.get('foundry:hoist_clamp');
    if (padM) addPropDraw(padM, makeModelMatrix(GANTRY_POS.x, padLift, GANTRY_POS.z, simTime * 0.08, halfSpan * 0.88, 1.0, halfSpan * 0.88), [1, 1, 1, 1], weldAcc, wZero, false, false);
    if (pilM) {
      addPropDraw(pilM, makeModelMatrix(GANTRY_POS.x - halfSpan, 0, GANTRY_POS.z, 0, 1.15, gSpec.pillarH, 1.15), [1, 1, 1, 1], weldAcc, wZero, true, false);
      addPropDraw(pilM, makeModelMatrix(GANTRY_POS.x + halfSpan, 0, GANTRY_POS.z, Math.PI, 1.15, gSpec.pillarH, 1.15), [1, 1, 1, 1], weldAcc, wZero, true, false);
    }
    if (bemM) addPropDraw(bemM, makeModelMatrix(GANTRY_POS.x, gSpec.pillarH, GANTRY_POS.z, 0, gSpec.spanW, 1.1, 1.1), [1, 1, 1, 1], weldAcc, wZero, true, false);
    if (clpM) {
      const cy = pose ? Math.min(gSpec.pillarH - 0.8, pose.hoistClampY) : (gSpec.pillarH - 1.2);
      addPropDraw(clpM, makeModelMatrix(GANTRY_POS.x, cy, GANTRY_POS.z, 0, 1.2, 1.2, 1.2), [1, 1, 1, 1], weldAcc, wZero, true, false);
    }

    // Glowing Gantry Step-On Trigger Ring when driving in Proving Ground!
    if (scenePhase === 'proving' && vfxMeshes?.ring) {
      const pRing = 0.92 + 0.08 * Math.sin(simTime * 4.0);
      const rTrig = Math.max(5.2, 3.0 + sc * 1.45) * pRing;
      addPropDraw(vfxMeshes.ring, makeModelMatrix(GANTRY_POS.x, 0.25, GANTRY_POS.z, simTime * 1.4, rTrig, 0.9, rTrig), [1.0, 0.78, 0.24, 0.55], [1.0, 0.84, 0.32, 1], wZero, false, true);
    }

    // 4. 2.0m Standing Mechanic/Pilot Reference right beside the Gantry!
    const pilotM = A.get('foundry:pilot_ref');
    if (pilotM) {
      const px = GANTRY_POS.x + Math.max(3.2, 1.85 * sc + 1.2);
      addPropDraw(pilotM, makeModelMatrix(px, 0.05, GANTRY_POS.z + 2.2, -0.55, 1.05, 1.05, 1.05), [1, 1, 1, 1], [0.36, 0.94, 1.0, 1], wZero, true, false);
    }

    // 5. Render the Mecha DURING Hoisting / Assembly / Deploying animations!
    if (pose && typeof WF.Mecha?.drawAssembledMecha === 'function') {
      WF.Mecha.drawAssembledMecha(
        pose.x, pose.y, pose.z, pose.yaw, pose.moving ? 6.5 : 0,
        weldFlash > 0 ? [1.22, 1.08, 0.86, 1] : [1, 1, 1, 1],
        simTime, addPropDraw, makeModelMatrix, vfxMeshes, false
      );
      // 3D Holographic Selection Ring around clicked hotspot in Assembly!
      if (scenePhase === 'assembly' && selectedHotspot && vfxMeshes?.ring) {
        const hs = getHangarHotspots().find((h) => h.id === selectedHotspot);
        if (hs) {
          const pulse = 0.88 + 0.14 * Math.sin(simTime * 6.5);
          const r = Math.max(0.9, hs.hitR * 1.45) * pulse;
          addPropDraw(vfxMeshes.ring, makeModelMatrix(hs.pos[0], hs.pos[1], hs.pos[2], simTime * 2.2, r, 0.65, r), [0.36, 0.96, 1.0, 0.55], [0.48, 0.98, 1.0, 1], wZero, false, true);
        }
      }
    }

    // 6. Proving Ground Interactive Props: Giant Wind-Tunnel Fan, Chrono Gate, Barrels, Barricades, Trees, Targets, ProtoBot, Salvage!
    const thM = A.get('foundry:turbine_housing'), trM = A.get('foundry:turbine_rotor');
    if (thM) addPropDraw(thM, makeModelMatrix(46, getTerrainHeight(46, 8), 8, 0, 1.15, 1.15, 1.15), [1, 1, 1, 1], [0.34, 0.94, 1.0, 1], wZero, true, false);
    if (trM) addPropDraw(trM, makeModelMatrix(43.2, getTerrainHeight(46, 8) + 5.2, 8, 0, 1.1, 1.1, 1.1, turbineAngle, 0), [1, 1, 1, 1], [0.38, 0.96, 1.0, 1.2], wZero, true, false);

    const sgM = A.get('foundry:speed_gate');
    if (sgM) addPropDraw(sgM, makeModelMatrix(0, 0, 10, 0, 1, 1, 1), [1, 1, 1, 1], speedTrapFlash > 0 ? [0.34, 1.0, 0.68, 1.5] : [0.34, 0.88, 1.0, 0.9], wZero, true, false);

    const barM = A.get('foundry:barrel');
    if (barM) {
      for (const b of barrels) {
        if (!b.alive) continue;
        addPropDraw(barM, makeModelMatrix(b.x, getTerrainHeight(b.x, b.z), b.z, 0, 1.15, 1.15, 1.15), b.hitFlash > 0 ? [1.5, 1.2, 1.0, 1] : [1, 1, 1, 1], [1.0, 0.42, 0.14, 1], wZero, true, false);
      }
    }
    const bcM = A.get('foundry:barricade');
    if (bcM) {
      for (const bc of barricades) {
        if (!bc.alive) continue;
        addPropDraw(bcM, makeModelMatrix(bc.x, getTerrainHeight(bc.x, bc.z), bc.z, bc.yaw, 1, 1, 1), bc.hitFlash > 0 ? [1.4, 1.2, 1.1, 1] : [1, 1, 1, 1], [1.0, 0.78, 0.22, 0.8], wZero, true, false);
      }
    }
    const ttM = A.get('foundry:test_tree');
    if (ttM) {
      for (const tr of testTrees) {
        if (!tr.alive) continue;
        addPropDraw(ttM, makeModelMatrix(tr.x, getTerrainHeight(tr.x, tr.z), tr.z, tr.id * 1.1, tr.sc, tr.sc, tr.sc), tr.hitFlash > 0 ? [1.4, 1.1, 0.9, 1] : [1, 1, 1, 1], [0.25, 0.72, 0.30, 0.5], wZero, true, false);
      }
    }
    const tgtM = A.get('foundry:target');
    if (tgtM) {
      for (const t of targets) {
        const y = getTerrainHeight(t.x, t.z);
        const s = t.height / 2.6;
        addPropDraw(tgtM, makeModelMatrix(t.x + t.sx, y, t.z + t.sz, -Math.PI * 0.5, s, s, s), t.hitFlash > 0 ? [1.4, 1.15, 0.95, 1] : [1, 1, 1, 1], [...t.col, 1], wZero, true, false);
      }
    }
    if (protoBot?.alive) {
      const pbM = A.get('foundry:proto_bot');
      if (pbM) {
        const py = getTerrainHeight(protoBot.x, protoBot.z);
        addPropDraw(pbM, makeModelMatrix(protoBot.x, py, protoBot.z, protoBot.yaw, 1.35, 1.35, 1.35), protoBot.hitFlash > 0 ? [1.5, 1.1, 1.3, 1] : [1, 1, 1, 1], [1.0, 0.36, 0.92, 1.2], wZero, true, false);
      }
    }
    const sdM = A.get('foundry:salvage_drop');
    if (sdM && salvageDrops.length > 0) {
      for (const sd of salvageDrops) {
        const sy = getTerrainHeight(sd.x, sd.z) + 0.55 + Math.sin(simTime * 4.2) * 0.22;
        addPropDraw(sdM, makeModelMatrix(sd.x, sy, sd.z, sd.spin, 1.25, 1.25, 1.25), [1.15, 1.05, 1.2, 1], [1.0, 0.44, 0.96, 1.4], wZero, true, false);
        if (vfxMeshes?.ring) addPropDraw(vfxMeshes.ring, makeModelMatrix(sd.x, getTerrainHeight(sd.x, sd.z) + 0.18, sd.z, simTime * 3.0, 2.4, 1.2, 2.4), [1.0, 0.42, 0.96, 0.65], [1, 0.6, 1, 1], wZero, false, true);
      }
    }
    if (enemyBolts.length > 0 && vfxMeshes?.ring) {
      for (const eb of enemyBolts) {
        addPropDraw(vfxMeshes.ring, makeModelMatrix(eb.x, eb.y, eb.z, simTime * 9.0, 0.85, 1.4, 0.85), [1.0, 0.28, 0.88, 0.92], [1, 0.5, 1, 1.4], wZero, false, true);
      }
    }
    // Glowing 3m / 6m / 12m Flight Altitude Calibration Rings
    if (vfxMeshes?.ring) {
      for (const fr of flightRings) {
        const gy = getTerrainHeight(fr.x, fr.z);
        const col = fr.passed > 0 ? [0.34, 1.0, 0.66, 0.85] : [0.76, 0.48, 1.0, 0.58];
        addPropDraw(vfxMeshes.ring, makeModelMatrix(fr.x, gy + fr.alt, fr.z, simTime * 1.8, 3.8, 1.2, 3.8), col, col, wZero, false, true);
      }
    }
  }

  // ===================== 10. Clean Diegetic 3D UI (Assembly Mode + Compact Proving HUD!) =====================
  function injectFoundryStyles() {
    if (document.getElementById('wf-foundry-style')) return;
    const st = document.createElement('style');
    st.id = 'wf-foundry-style';
    st.textContent = `
      body.foundry-assembly-mode #top-bar,
      body.foundry-assembly-mode #skill-bar-wrap,
      body.foundry-assembly-mode #mobile-controls,
      body.foundry-assembly-mode .controls-hint,
      body.foundry-assembly-mode #dock-left { display: none !important; }
      body.foundry-map-mode #hud-overlay { display: none !important; }

      #wf-foundry-ui { position: fixed; inset: 0; pointer-events: none; z-index: 48; font-family: 'Segoe UI', system-ui, sans-serif; }
      #hg-fps-badge {
        font: 700 10.5px monospace; white-space: nowrap; padding: 1px 6px; border-radius: 6px;
        background: rgba(0,0,0,0.45); border: 1px solid rgba(78,245,176,0.35); color: #9eb7d8;
      }
      .hg-top-left {
        position: fixed; top: 12px; left: 14px; pointer-events: auto;
        display: flex; flex-direction: column; gap: 6px; max-width: min(46vw, 410px);
        padding: 9px 12px; border-radius: 12px;
        background: rgba(8, 13, 24, 0.88); border: 1px solid rgba(245, 185, 82, 0.45);
      }
      .hg-top-right {
        position: fixed; top: 12px; right: 14px; pointer-events: auto;
        display: flex; flex-direction: column; gap: 5px; width: min(42vw, 316px);
        padding: 9px 12px; border-radius: 12px;
        background: rgba(8, 13, 24, 0.88); border: 1px solid rgba(86, 194, 255, 0.42);
      }
      .hg-bottom-dock {
        position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%);
        pointer-events: auto; width: min(94vw, 960px);
        padding: 9px 12px; border-radius: 13px;
        background: rgba(8, 13, 24, 0.90); border: 1px solid rgba(86, 194, 255, 0.44);
        display: flex; flex-direction: column; gap: 7px;
      }
      .hg-strip { display: flex; gap: 7px; overflow-x: auto; padding-bottom: 3px; }
      .hg-strip::-webkit-scrollbar { height: 5px; }
      .hg-strip::-webkit-scrollbar-thumb { background: rgba(148,178,218,0.36); border-radius: 3px; }
      .hg-card {
        flex: 0 0 auto; min-width: 168px; max-width: 222px;
        padding: 7px 9px; border-radius: 9px; cursor: pointer; text-align: left;
        background: rgba(14, 22, 38, 0.92); border: 1.5px solid rgba(148, 178, 218, 0.28);
        color: #e2eeff; font-size: 11px; display: flex; flex-direction: column; gap: 3px;
      }
      .hg-card:hover { border-color: #56f0ff; background: rgba(22, 36, 58, 0.96); }
      .hg-card.active { border-color: #4ef5b0; background: rgba(20, 48, 44, 0.94); }
      .hg-card.locked { opacity: 0.50; border-style: dashed; }
      .hg-card-desc {
        font-size: 10px; color: #b4cbe6; line-height: 1.38;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      /* Left 4-Layer Architectural Selector Rail (Clean hierarchy, auto-orbits camera to exact face!) */
      .hg-layer-rail {
        position: fixed; left: 14px; top: 180px; bottom: 152px; width: 224px;
        pointer-events: auto; overflow-y: auto; padding: 8px 9px; border-radius: 12px;
        background: rgba(8, 13, 24, 0.86); border: 1px solid rgba(148, 178, 218, 0.30);
        display: flex; flex-direction: column; gap: 6px;
      }
      .hg-layer-rail::-webkit-scrollbar { width: 4px; }
      .hg-layer-rail::-webkit-scrollbar-thumb { background: rgba(148,178,218,0.34); border-radius: 3px; }
      .hg-lr-sec { font-size: 10px; font-weight: 800; color: #8fa9c8; letter-spacing: 0.4px; margin-top: 2px; border-bottom: 1px solid rgba(148,178,218,0.16); padding-bottom: 2px; }
      .hg-lr-item {
        display: flex; justify-content: space-between; align-items: center; gap: 5px;
        padding: 5px 7px; border-radius: 7px; cursor: pointer; text-align: left;
        background: rgba(14, 22, 38, 0.85); border: 1px solid rgba(148, 178, 218, 0.22);
        color: #dce9fc; font-size: 11px;
      }
      .hg-lr-item:hover { border-color: #56f0ff; background: rgba(24, 38, 62, 0.95); }
      .hg-lr-item.active { border-color: #4ef5b0; background: rgba(16, 48, 44, 0.94); color: #e2fff4; }
      /* Depth-Aware 3D Anchor Pins (Front = crisp scaled callout | Back = subtle ghost beacon dot!) */
      .hg-pin {
        position: absolute; top: 0; left: 0; pointer-events: auto; cursor: pointer; will-change: transform, opacity;
        display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px;
        background: rgba(7, 12, 22, 0.84); border: 1.5px solid rgba(86, 194, 255, 0.58);
        color: #eaf4ff; font-size: 10.5px; font-weight: 700; white-space: nowrap;
      }
      .hg-pin.tier-core { border-color: rgba(245, 185, 82, 0.72); }
      .hg-pin.tier-weapon { border-color: rgba(86, 194, 255, 0.72); }
      .hg-pin.tier-socket { border-color: var(--pin-col, #c084fc); background: rgba(14, 16, 30, 0.88); }
      .hg-pin.ghost {
        padding: 4px; border-radius: 50%; background: rgba(10, 18, 32, 0.52);
        border: 1.5px dashed rgba(160, 196, 236, 0.55); opacity: 0.42;
      }
      .hg-pin.ghost .pin-txt { display: none; }
      .hg-pin.ghost:hover { opacity: 0.95; padding: 3px 8px; border-radius: 999px; border-style: solid; }
      .hg-pin.ghost:hover .pin-txt { display: inline; }
      .hg-pin:hover { border-color: #ffe4a8; background: rgba(18, 30, 52, 0.96); }
      .hg-pin.sel { border-color: #4ef5b0 !important; background: rgba(12, 46, 42, 0.96); color: #d6fff0; opacity: 1 !important; }
      .hg-pin .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pin-col, #56f0ff); flex-shrink: 0; }
      .hg-pin.sel .dot { background: #4ef5b0; }
      .hg-btn {
        padding: 4px 9px; border-radius: 7px; font-size: 11px; font-weight: 700; cursor: pointer;
        background: rgba(16, 26, 44, 0.92); border: 1px solid rgba(148, 178, 218, 0.36); color: #e2eeff;
      }
      .hg-btn:hover { border-color: #56f0ff; color: #fff; }
      .hg-btn.gold { background: linear-gradient(135deg, rgba(255,133,43,0.34), rgba(245,185,82,0.28)); border-color: #f5b952; color: #fff6dc; }
    `;
    document.head.appendChild(st);
  }

  function ensureFoundryOverlay() {
    injectFoundryStyles();
    if (_foundryUi) { _foundryUi.style.display = 'block'; return _foundryUi; }
    const el = document.createElement('div');
    el.id = 'wf-foundry-ui';
    el.innerHTML = `
      <div id="hg-pins-layer" style="position:fixed;inset:0;pointer-events:none;"></div>
      <div class="hg-top-left" id="hg-top-left"></div>
      <div class="hg-layer-rail" id="hg-layer-rail" style="display:none;"></div>
      <div class="hg-top-right" id="hg-top-right"></div>
      <div class="hg-bottom-dock" id="hg-bottom-dock"></div>
    `;
    document.body.appendChild(el);
    _foundryUi = el;
    return el;
  }

  function getFrameBadge() {
    if (!frameBadge) {
      frameBadge = document.createElement('span');
      frameBadge.id = 'hg-fps-badge';
      frameBadge.textContent = '— FPS';
    }
    return frameBadge;
  }

  function updateFrameTiming(fps, avgMs) {
    const badge = getFrameBadge();
    const text = `${fps} FPS · ${avgMs.toFixed(1)}ms`;
    if (badge.textContent === text) return;
    badge.textContent = text;
    badge.style.color = fps < 40 ? '#ff6b81' : fps < 56 ? '#ffd859' : '#4ef5b0';
  }

  function updateProvingHudLive() {
    if (!inFoundryMap || scenePhase !== 'proving') return;
    const tr = document.getElementById('hg-top-right');
    if (!tr || !WF.Mecha) return;
    const sp = WF.Mecha.getSP();
    const hull = WF.Mecha.getHull();
    const tel = WF.Mecha.getTelemetry();
    tr.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#dce9fc;"><span>🛡️ 外挂 SP 装甲片</span><b style="color:${sp.cur > 0 ? '#4ef5b0' : '#ff5277'};">${sp.cur} / ${sp.max}</b></div>
      <div style="height:5px;border-radius:3px;background:#162033;overflow:hidden;"><div style="height:100%;width:${sp.pct}%;background:${sp.cur > 0 ? '#4ef5b0' : '#ff5277'};"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#dce9fc;"><span>⚙️ 骨架结构耐久</span><b style="color:#ffd859;">${hull.cur} / ${hull.max}</b></div>
      <div style="height:5px;border-radius:3px;background:#162033;overflow:hidden;"><div style="height:100%;width:${hull.pct}%;background:#ffd859;"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#9fd8ff;">
        <span>⚖️ ${tel?.totalTons}t/${tel?.maxTons}t</span>
        <span>🪽 TWR ${tel?.twr}</span>
        <span>${speedTrapFlash > 0 ? `⚡ ${Math.round(lastTrapSpeed * 3.6)} km/h` : '🎯 靶场在线'}</span>
      </div>
    `;
  }

  function renderFoundryOverlay() {
    if (!inFoundryMap) return;
    ensureFoundryOverlay();
    const changedHotspot = selectedHotspot !== _lastRenderedHotspot;
    _lastRenderedHotspot = selectedHotspot;
    const resetIds = changedHotspot ? ['hg-part-cards'] : [];
    const run = () => _renderFoundryOverlayInner();
    if (WF.UI?.preserveScroll) WF.UI.preserveScroll(_foundryUi, run, { resetIds });
    else run();
  }

  function _renderFoundryOverlayInner() {
    const M = WF.Mecha;
    if (!M) return;
    const F = M.getFrame?.();
    const A = M.getArmor?.();
    const C = M.getCore?.();
    const L = M.getLeg?.();
    const tel = M.getTelemetry?.();
    const sp = M.getSP?.() || { cur: 0, max: 0, pct: 0 };
    const hull = M.getHull?.() || { cur: 1000, max: 1000, pct: 100 };
    const gLv = M.getGantryLevel?.() || 2;
    const gSpec = WF.MechaV2?.getGantry?.(gLv) || { name: `Lv.${gLv} 台架` };
    const sbUnlock = M.isSandboxUnlock?.() ?? true;

    const tl = document.getElementById('hg-top-left');
    const rail = document.getElementById('hg-layer-rail');
    const tr = document.getElementById('hg-top-right');
    const dock = document.getElementById('hg-bottom-dock');
    const pinsLayer = document.getElementById('hg-pins-layer');

    if (scenePhase === 'proving') {
      tl.style.top = '54px';
      tr.style.top = '54px';
      if (rail) rail.style.display = 'none';
      dock.style.display = 'none';
      pinsLayer.innerHTML = '';
      tl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <b style="font-size:12.5px;color:#ffe4a8;">🏎️ 3D 机甲试车场 (方案4 实战检验)</b>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="hg-btn gold" id="pg-go-gantry">🏗️ 回台架吊装组装</button>
          <button type="button" class="hg-btn" id="pg-reset">🔄 重置靶场/油桶</button>
          <button type="button" class="hg-btn" id="pg-wind-dbg">🔬 3D风场Debug</button>
          <button type="button" class="hg-btn" id="pg-exit-world">🌍 返回大世界</button>
        </div>
        <div style="font-size:10px;color:#9eb7d8;">• 走到北侧发光台架自动触发吊装动画 · 西侧 26° 爬坡高台 · 东侧巨型风洞 · 南侧油桶/掩体/可断肢原型机</div>
      `;
      tl.firstElementChild.append(getFrameBadge());
      tl.querySelector('#pg-go-gantry').onclick = () => {
        const h = _host?.getHeroPos?.() || { x: 0, z: -12, yaw: 0 };
        startHoistAnimation(h.x, h.z, h.yaw || 0);
      };
      tl.querySelector('#pg-reset').onclick = () => resetProvingGround(false);
      tl.querySelector('#pg-wind-dbg').onclick = () => {
        const cur = WF.WindConfig?.get?.()?.debugView;
        WF.WindConfig?.set?.({ debug: !cur });
        _host?.showToast?.(!cur ? '🔬 已开启 3D 局部风场矢量箭头 Debug（看东侧巨型风洞气流！）' : '🔬 已关闭 3D 风场 Debug');
      };
      tl.querySelector('#pg-exit-world').onclick = () => leaveFoundryMap();
      updateProvingHudLive();
      return;
    }

    // Hoisting / Assembly / Deploying Top Bars
    tl.style.top = '12px';
    tr.style.top = '12px';
    tl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <b style="font-size:13.5px;color:#ffe4a8;">🏭 3D 机甲工厂 · 台架组装 (方案1 物理挂点)</b>
        <div class="hg-title-badges" style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:10.5px;padding:1px 7px;border-radius:999px;border:1px solid ${tel?.role?.col || '#56f0ff'};color:${tel?.role?.col || '#56f0ff'};font-weight:700;">${tel?.role?.tag || '机甲 2.0'}</span>
        </div>
      </div>
      <div style="font-size:11px;color:#cfe2fb;display:flex;gap:8px;flex-wrap:wrap;">
        <span>📏 <b>${F?.heightMeters || 6.5}m</b> (旁立 2.0m 技师)</span>
        <span>🏗️ <b>${gSpec.name}</b></span>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="hg-btn gold" id="hg-btn-deploy">🚀 下台进入测试场 (ESC)</button>
        ${gLv < 4 ? `<button type="button" class="hg-btn" id="hg-btn-upg-g" style="border-color:#ffd859;color:#ffe4a8;">⬆️ 升至 Lv.${gLv + 1}</button>` : ''}
        <button type="button" class="hg-btn" id="hg-btn-spin">${orbit.autoSpin ? '⏸ 停转' : '🔄 360°'}</button>
        <button type="button" class="hg-btn" id="hg-btn-pinmode">${pinDisplayMode === 'smart' ? '👁️ 智能景深' : pinDisplayMode === 'dots' ? '👁️ 仅圆点' : '👁️ 隐藏标注'}</button>
        <button type="button" class="hg-btn" id="hg-btn-exit-w">🌍 返回大世界</button>
        <label style="font-size:10.5px;color:#9de2ff;display:inline-flex;align-items:center;gap:3px;cursor:pointer;">
          <input type="checkbox" id="hg-chk-sb" ${sbUnlock ? 'checked' : ''} /> 🔓全解锁
        </label>
      </div>
      <div style="font-size:10px;color:#8da2bd;">🖱️ 拖拽 360° 环绕 · 左侧 4 层树自动转向该面 · 悬停任意部件卡片查看完整说明</div>
    `;
    tl.querySelector('.hg-title-badges').prepend(getFrameBadge());
    tl.querySelector('#hg-btn-deploy').onclick = () => startDeployAnimation();
    tl.querySelector('#hg-btn-upg-g')?.addEventListener('click', () => { M.upgradeGantry?.(true); triggerWeldSparks([GANTRY_POS.x, gSpec.pillarH * 0.7, GANTRY_POS.z]); renderFoundryOverlay(); });
    tl.querySelector('#hg-btn-spin').onclick = () => { orbit.autoSpin = !orbit.autoSpin; renderFoundryOverlay(); };
    tl.querySelector('#hg-btn-pinmode').onclick = () => {
      pinDisplayMode = pinDisplayMode === 'smart' ? 'dots' : pinDisplayMode === 'dots' ? 'off' : 'smart';
      renderFoundryOverlay();
    };
    tl.querySelector('#hg-btn-exit-w').onclick = () => leaveFoundryMap();
    tl.querySelector('#hg-chk-sb').onchange = (e) => { M.setSandboxUnlock?.(e.target.checked); renderFoundryOverlay(); };

    // Left 4-Layer Architectural Selector Rail (Cleanly grouped — eliminates hunting through overlapping 3D pills!)
    if (rail) {
      if (scenePhase === 'assembly') {
        rail.style.display = 'flex';
        const allHs = getHangarHotspots();
        const groups = [
          { key: 'core',   title: '① 必选核心三件套' },
          { key: 'armor',  title: '② 正交躯干装甲壳' },
          { key: 'socket', title: '③ 标准工业背部接口 (自动转背)' },
          { key: 'weapon', title: '④ 臂载 / 肩部武器挂点' },
          { key: 'gantry', title: '🏗️ 装配台架等级' },
        ];
        rail.innerHTML = '';
        for (const g of groups) {
          const itemsG = allHs.filter((h) => h.group === g.key);
          if (!itemsG.length) continue;
          const sec = document.createElement('div');
          sec.className = 'hg-lr-sec';
          sec.textContent = g.title;
          rail.appendChild(sec);
          for (const hs of itemsG) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'hg-lr-item' + (selectedHotspot === hs.id ? ' active' : '');
            const cCol = hs.socketStd?.color || (hs.group === 'core' ? '#ffd859' : hs.group === 'armor' ? '#7df2b0' : '#8ce0ff');
            btn.innerHTML = `
              <span style="display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                <span>${hs.icon}</span>
                <b style="color:${cCol};font-size:10.5px;">${hs.label.replace(/\s*\[.*\]/, '')}</b>
              </span>
              <span style="font-size:10px;color:#b8d4f4;flex-shrink:0;">${hs.sub}</span>
            `;
            btn.onclick = () => focusHotspot(hs.id);
            rail.appendChild(btn);
          }
        }
      } else {
        rail.style.display = 'none';
      }
    }

    // Top-Right Proposal 1 + 4 Telemetry
    const loadCol = !tel ? '#4ef5b0' : tel.loadState === 'overload' ? '#ff4f70' : tel.loadState === 'heavy' ? '#ffd859' : '#4ef5b0';
    const pwrCol = !tel ? '#56c2ff' : tel.powerRatio > 1.0 ? '#ff4f70' : '#56c2ff';
    const twrTxt = !tel || tel.flightCapability === 'none' ? '未装飞翼'
      : tel.flightCapability === 'flight' ? `TWR ${tel.twr} ✅ 持续飞行`
      : tel.flightCapability === 'hop' ? `TWR ${tel.twr} 🟡 低空跃跳`
      : `TWR ${tel.twr} 🔴 过重禁飞`;
    tr.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#dce9fc;"><span>⚖️ 额定载重</span><b style="color:${loadCol};">${tel?.totalTons || 0} / ${tel?.maxTons || 28} t</b></div>
      <div style="height:5px;border-radius:3px;background:#162033;overflow:hidden;"><div style="height:100%;width:${Math.min(100, Math.round((tel?.loadRatio || 0.4) * 100))}%;background:${loadCol};"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#dce9fc;"><span>⚡ 引擎功率</span><b style="color:${pwrCol};">${tel?.usedMW || 0} / ${tel?.maxMW || 240} MW</b></div>
      <div style="height:5px;border-radius:3px;background:#162033;overflow:hidden;"><div style="height:100%;width:${Math.min(100, Math.round((tel?.powerRatio || 0.4) * 100))}%;background:${pwrCol};"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#dce9fc;">
        <span>🛡️ SP: <b style="color:#7df2b0;">${sp.max}</b> · ⚙️结构: <b style="color:#ffd859;">${hull.max}</b></span>
        <span>🪽 <b style="color:${tel?.flightCapability === 'flight' ? '#4ef5b0' : '#ffd859'};">${twrTxt}</b></span>
      </div>
      ${tel?.warnings?.length ? `<div style="font-size:10px;color:#ffb4c2;line-height:1.4;border-top:1px solid rgba(255,82,119,0.3);padding-top:4px;">${tel.warnings.join('<br/>')}</div>` : ''}
    `;

    // Bottom Strip only in 'assembly'
    if (scenePhase !== 'assembly') {
      dock.style.display = 'none';
      return;
    }
    const hs = getHangarHotspots().find((h) => h.id === selectedHotspot);
    if (!hs) { dock.style.display = 'none'; return; }
    dock.style.display = 'flex';

    if (hs.id === 'gantry') {
      const tiers = WF.MechaV2?.GANTRY_TIERS || [];
      dock.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="font-size:12px;color:#ffe4a8;">🏗️ 3D 组装台架升级（当前 Lv.${gLv} · 实时改变龙门架高度与跨度）</b>
          <button type="button" class="hg-btn" id="hg-close-strip">收起</button>
        </div>
        <div class="hg-strip">
          ${tiers.map((t) => `<div class="hg-card ${t.level === gLv ? 'active' : ''}" data-gantry-lv="${t.level}"><b>${t.name}</b><span style="font-size:10px;color:#9de2ff;">起吊 ≤${t.maxLiftTons >= 999 ? '∞' : t.maxLiftTons}t · 龙门高 ${t.pillarH}m</span><span style="font-size:10px;color:#b5cbe8;">${t.desc.slice(0, 34)}…</span></div>`).join('')}
        </div>
      `;
      dock.querySelector('#hg-close-strip').onclick = () => { selectedHotspot = null; renderFoundryOverlay(); };
      dock.querySelectorAll('[data-gantry-lv]').forEach((c) => {
        c.onclick = () => {
          const lv = parseInt(c.dataset.gantryLv, 10);
          while (M.getGantryLevel() < lv) M.upgradeGantry(true);
          triggerWeldSparks([GANTRY_POS.x, gSpec.pillarH * 0.7, GANTRY_POS.z]);
          renderFoundryOverlay();
        };
      });
      return;
    }

    // Standardized Plug-Socket Filtering (compatible plugs sorted first; incompatible plugs clearly badged!)
    let items = [];
    if (hs.tabKey === 'socket') {
      const skType = hs.socketType;
      const allBack = M.parts.back || [];
      const compat = allBack.filter((b) => WF.MechaV2?.canPlugFit?.(skType, b.plugType));
      const incompat = allBack.filter((b) => !WF.MechaV2?.canPlugFit?.(skType, b.plugType));
      items = [...compat, ...incompat];
    } else {
      items = M.parts[hs.tabKey] || [];
    }

    const curId = hs.id === 'frame' ? F?.id
      : hs.id === 'armor' ? A?.id
      : hs.id === 'core' ? C?.id
      : hs.id === 'legs' ? L?.id
      : hs.tabKey === 'socket' ? (M.getSocketPart?.(hs.socketId)?.id || null)
      : hs.id === 'larm' ? M.getLArm?.()?.id
      : hs.id === 'rarm' ? M.getRArm?.()?.id
      : hs.id === 'lshoulder' ? M.getLShoulder?.()?.id
      : hs.id === 'rshoulder' ? M.getRShoulder?.()?.id
      : null;
    const canUnequip = hs.tabKey === 'socket' || ['armor', 'larm', 'rarm', 'lshoulder', 'rshoulder'].includes(hs.id);
    const stdBanner = hs.socketStd
      ? `<span style="font-size:10.5px;padding:1px 6px;border-radius:5px;background:rgba(0,0,0,0.45);border:1px solid ${hs.socketStd.color};color:${hs.socketStd.color};">标准 ${hs.socketStd.code} · 兼容 [${hs.socketStd.accepts.join(' / ')}]</span>`
      : `<span style="font-size:10.5px;color:#8ce0ff;font-weight:500;">(点击下方组件即刻焊装)</span>`;

    dock.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <b style="font-size:12px;color:#ffe4a8;">${hs.icon} ${hs.tabKey === 'socket' ? '工业接口' : '物理挂点'}：【${hs.label}】</b>
          ${stdBanner}
        </div>
        <div style="display:flex;gap:5px;">
          ${canUnequip ? `<button type="button" class="hg-btn" id="hg-unequip-cur" style="border-color:#ff5277;color:#ffb4c2;">🧹 ${hs.id === 'armor' ? '卸甲(切裸骨)' : '拔出清空'}</button>` : ''}
          <button type="button" class="hg-btn" id="hg-close-strip">✕ 纯净观赏</button>
        </div>
      </div>
      <div class="hg-strip" id="hg-part-cards"></div>
    `;
    dock.querySelector('#hg-close-strip').onclick = () => { selectedHotspot = null; renderFoundryOverlay(); };
    dock.querySelector('#hg-unequip-cur')?.addEventListener('click', () => {
      M.unequipPart(hs.equipSlot);
      triggerWeldSparks(hs.pos);
      renderFoundryOverlay();
    });

    const strip = dock.querySelector('#hg-part-cards');
    WF.UI?.enableHorizontalWheel?.(strip);
    let dividerInserted = false;
    items.forEach((p) => {
      const isEq = curId === p.id;
      const lockedGantry = hs.id === 'frame' && !sbUnlock && (p.gantryReq || 1) > gLv;
      const lockedSalvage = !!(p.salvageReq && !M.isPartUnlocked?.(p));
      const lockedPlug = hs.tabKey === 'socket' && !WF.MechaV2?.canPlugFit?.(hs.socketType, p.plugType);
      if (lockedPlug && !dividerInserted) {
        dividerInserted = true;
        const div = document.createElement('div');
        div.style.cssText = 'flex:0 0 auto;display:flex;align-items:center;padding:0 8px;border-left:1px dashed rgba(255,123,148,0.45);color:#ff94a8;font-size:10px;writing-mode:horizontal-tb;white-space:nowrap;';
        div.textContent = '🔒 不兼容规格 →';
        strip.appendChild(div);
      }
      const locked = lockedGantry || lockedSalvage || lockedPlug;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hg-card' + (isEq ? ' active' : '') + (locked ? ' locked' : '');
      const plugStd = p.plugType ? WF.MechaV2?.SOCKET_STANDARDS?.[p.plugType] : null;
      const meta = hs.id === 'frame' ? `${p.heightMeters}m · ${p.baseTon}t · ${(p.sockets || []).map((s) => s.type).join('+')}`
        : hs.id === 'armor' ? `${p.tier} · ×${p.massRatio}重 · SP ${p.spBase}`
        : hs.id === 'core' ? `${p.maxTons || 28}t / ${p.maxMW || 240}MW`
        : hs.tabKey === 'socket' ? `[${p.plugType}] ${p.mass}t · ${p.thrustTons ? `${p.thrustTons}t升力` : `${p.mw || 32}MW`}`
        : hs.id === 'legs' ? `${p.spd} m/s · ${p.mass}t`
        : `${p.mass || 0.6}t · 威力${p.power || 40}`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:4px;">
          <b>${p.name}</b>
          ${lockedPlug ? `<span style="color:#ff7b94;font-size:9.5px;">🔌需${p.plugType}</span>` : lockedSalvage ? '<span style="color:#ff84e8;">🔒夺件</span>' : lockedGantry ? `<span style="color:#ff7b94;">🔒Lv.${p.gantryReq}</span>` : isEq ? '<span style="color:#4ef5b0;">✓</span>' : ''}
        </div>
        <div style="font-size:10px;color:${plugStd ? plugStd.color : '#8ce0ff'};">${meta}</div>
        <div class="hg-card-desc">${p.desc || p.passive || ''}</div>
      `;
      // Rich Floating Tactical Tooltip with FULL UNTRUNCATED stats & description!
      WF.UI?.bindTooltip?.(card, () => {
        const pills = [];
        if (p.heightMeters) pills.push(`📏 身高 ${p.heightMeters}m`);
        if (p.baseTon !== undefined) pills.push(`⚖️ 骨重 ${p.baseTon}t`);
        else if (p.mass !== undefined) pills.push(`⚖️ 重量 ${p.mass}t`);
        if (p.maxTons) pills.push(`🏋️ 额定 ${p.maxTons}t`);
        if (p.maxMW) pills.push(`⚡ 功率 ${p.maxMW} MW`);
        else if (p.mw) pills.push(`⚡ 功耗 ${p.mw} MW`);
        if (p.thrustTons) pills.push(`🪽 推力 ${p.thrustTons}t`);
        if (p.spBase !== undefined) pills.push(`🛡️ SP基值 ${p.spBase}`);
        if (p.power) pills.push(`💥 威力 ${p.power}`);
        if (p.heat) pills.push(`🔥 产热 ${p.heat}`);
        if (p.cd) pills.push(`⏳ 冷却 ${p.cd}s`);
        if (p.spd) pills.push(`🏎️ 极速 ${p.spd} m/s`);
        if (p.holdMode) pills.push(`⌨️ ${p.holdMode === 'flight' ? '按住[SPACE]飞天' : p.holdMode === 'boost' ? '按住[SPACE]推进' : p.holdMode === 'cool' ? '按住[SPACE]散热' : p.holdMode === 'channel' ? '按住持续引导' : '长按蓄力'}`);
        const badgeHtml = plugStd
          ? `<span class="tt-badge" style="background:${plugStd.color}22;border:1px solid ${plugStd.color};color:${plugStd.color};">${plugStd.icon} ${plugStd.code}</span>`
          : p.scaleClass
          ? `<span class="tt-badge" style="background:rgba(245,185,82,0.2);border:1px solid #ffd859;color:#ffe4a8;">${p.scaleClass}级 · ${p.topologyLabel}</span>`
          : p.tier
          ? `<span class="tt-badge" style="background:rgba(86,194,255,0.2);border:1px solid #56c2ff;color:#9de2ff;">${p.tier}</span>`
          : '';
        const warnLine = lockedPlug
          ? `<div class="tt-warn">🔌 插头规格不兼容：当前接口为 [${hs.socketType}]，此组件需要 [${p.plugType}] 接口！</div>`
          : lockedSalvage
          ? `<div class="tt-warn">🔒 方案 4 战场断肢夺件：请下台前往南侧测试场击毁重装原型机并拾取脱落右臂解锁！</div>`
          : lockedGantry
          ? `<div class="tt-warn">🏗️ 需要 Lv.${p.gantryReq} 组装台架（或勾选左上「全解锁」自由试车）。</div>`
          : '';
        const extraSkill = p.skillDesc ? `<div style="margin-top:5px;color:#ffe4a8;font-size:11px;">✨ <b>专属技【${p.skillName}】</b>：${p.skillDesc}</div>` : '';
        return `
          <div class="tt-head"><span class="tt-title">${p.name}</span>${badgeHtml}</div>
          ${pills.length ? `<div class="tt-stats">${pills.map((x) => `<span class="tt-pill">${x}</span>`).join('')}</div>` : ''}
          <div class="tt-desc">${p.desc || p.passive || ''}</div>
          ${extraSkill}${warnLine}
        `;
      });
      card.onclick = () => {
        const ok = M.equipPart(hs.equipSlot, p.id);
        if (ok) {
          triggerWeldSparks(hs.pos);
          if (hs.id === 'frame') {
            const frNew = getIdealAssemblyFraming(1.0);
            orbit.targetDist = frNew.dist;
            orbit.targetFocusY = frNew.fy;
          }
        }
        renderFoundryOverlay();
      };
      strip.appendChild(card);
    });
  }

  function triggerWeldSparks(pos) {
    weldFlash = 0.45;
    sparkActiveTimer = 1.1;
    const [x, y, z] = pos || [GANTRY_POS.x, 2.5, GANTRY_POS.z];
    _host?.emitBurst?.(x, y, z, 1.0, 0.84, 0.28, 12, 3.2);
    _host?.emitBurst?.(x, y + 0.25, z, 0.38, 0.96, 1.0, 6, 3.0);
  }

  // ===================== 11. 3D Canvas Orbit + Click Picking + Projected Labels =====================
  function bindFoundryControls() {
    const canvas = document.getElementById('gpu-canvas');
    if (!canvas || canvas._wfFoundryBound) return;
    canvas._wfFoundryBound = true;

    canvas.addEventListener('pointerdown', (e) => {
      if (!inFoundryMap || scenePhase !== 'assembly') return;
      orbit.dragging = true;
      orbit.lastX = orbit.downX = e.clientX;
      orbit.lastY = orbit.downY = e.clientY;
    }, true);
    window.addEventListener('pointermove', (e) => {
      if (!inFoundryMap || scenePhase !== 'assembly' || !orbit.dragging) return;
      const dx = e.clientX - orbit.lastX, dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX; orbit.lastY = e.clientY;
      orbit.autoSpin = false;
      orbit.targetYaw -= dx * 0.0085;
      orbit.targetPitch += dy * 0.0065;
    }, true);
    window.addEventListener('pointerup', (e) => {
      if (!inFoundryMap || scenePhase !== 'assembly' || !orbit.dragging) return;
      orbit.dragging = false;
      if (Math.hypot(e.clientX - orbit.downX, e.clientY - orbit.downY) < 6 && lastCam) {
        let bestId = null, bestPx = 58;
        for (const hs of getHangarHotspots()) {
          const scr = projectToScreen(hs.pos[0], hs.pos[1], hs.pos[2], lastCam);
          if (!scr) continue;
          const d = Math.hypot(scr.x - e.clientX, scr.y - e.clientY);
          if (d < bestPx) { bestPx = d; bestId = hs.id; }
        }
        if (bestId) focusHotspot(bestId);
      }
    }, true);
    canvas.addEventListener('wheel', (e) => {
      if (!inFoundryMap || scenePhase !== 'assembly') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      orbit.targetDist *= (e.deltaY > 0 ? 1.10 : 0.90);
    }, { passive: false, capture: true });
    window.addEventListener('keydown', (e) => {
      if (!inFoundryMap) return;
      if (e.key === 'Escape' && scenePhase === 'assembly') {
        e.preventDefault();
        e.stopImmediatePropagation();
        startDeployAnimation();
      }
    }, true);
  }

  function projectToScreen(wx, wy, wz, cam) {
    if (!cam?.viewProj) return null;
    const m = cam.viewProj;
    const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
    const cy = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
    const cw = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
    if (cw <= 0.1) return null;
    const nx = cx / cw, ny = cy / cw;
    if (nx < -1.08 || nx > 1.08 || ny < -1.08 || ny > 1.08) return null;
    return { x: (nx * 0.5 + 0.5) * window.innerWidth, y: (0.5 - ny * 0.5) * window.innerHeight };
  }

  function renderHudLabels(cam) {
    if (!inFoundryMap || !cam?.viewProj) return;
    const pinsLayer = document.getElementById('hg-pins-layer');
    if (!pinsLayer) return;

    if (scenePhase === 'assembly') {
      if (pinDisplayMode === 'off') {
        if (pinsLayer.childElementCount > 0) pinsLayer.innerHTML = '';
        return;
      }
      const hotspots = getHangarHotspots();
      const existing = new Map();
      pinsLayer.querySelectorAll('.hg-pin').forEach((n) => existing.set(n.dataset.hid, n));
      const validIds = new Set(hotspots.map((h) => h.id));
      for (const [id, node] of existing.entries()) if (!validIds.has(id)) node.remove();

      const camPos = cam.pos || [0, 8, -14];
      const baseDist = Math.max(8, orbit.dist || 16);

      // Project with TRUE 3D Depth (distance perspective scale + front/back facing occlusion!)
      const placed = [];
      for (const hs of hotspots) {
        let pin = existing.get(hs.id);
        if (!pin) {
          pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'hg-pin';
          pin.dataset.hid = hs.id;
          pin.onclick = (e) => { e.stopPropagation(); focusHotspot(hs.id); };
          WF.UI?.bindTooltip?.(pin, () => {
            const hNow = getHangarHotspots().find((x) => x.id === pin.dataset.hid);
            if (!hNow) return '';
            const st = hNow.socketStd;
            return `<div class="tt-head"><span class="tt-title">${hNow.icon} ${hNow.label}</span>${st ? `<span class="tt-badge" style="background:${st.color}22;border:1px solid ${st.color};color:${st.color};">${st.code}</span>` : ''}</div><div class="tt-desc">当前装配：<b>${hNow.sub}</b><br/>${st ? st.desc : '点击将自动旋转镜头对焦此部位并展开装配栏'}</div>`;
          });
          pinsLayer.appendChild(pin);
        }
        const scr = projectToScreen(hs.pos[0], hs.pos[1], hs.pos[2], cam);
        if (!scr) { if (pin._vis !== false) { pin.style.display = 'none'; pin._vis = false; } continue; }
        if (pin._vis !== true) { pin.style.display = 'inline-flex'; pin._vis = true; }

        const toCamX = camPos[0] - hs.pos[0], toCamY = camPos[1] - hs.pos[1], toCamZ = camPos[2] - hs.pos[2];
        const camDist = Math.hypot(toCamX, toCamY, toCamZ) || 1;
        const dir = hs.dir || [0, 1, 0];
        const facingDot = (dir[0] * toCamX + dir[1] * toCamY + dir[2] * toCamZ) / camDist;
        const isSel = hs.id === selectedHotspot;
        const isGhost = !isSel && (pinDisplayMode === 'dots' || facingDot < 0.08);
        const depthScale = isSel ? 1.06 : Math.max(0.80, Math.min(1.08, baseDist / camDist));
        const pinCol = hs.socketStd?.color || (hs.group === 'core' ? '#ffd859' : hs.group === 'armor' ? '#4ef5b0' : '#56c2ff');
        const tierCls = hs.group === 'socket' ? 'tier-socket' : hs.group === 'weapon' ? 'tier-weapon' : 'tier-core';

        const clsNow = `hg-pin ${tierCls}${isSel ? ' sel' : ''}${isGhost ? ' ghost' : ''}`;
        if (pin._cls !== clsNow) { pin.className = clsNow; pin._cls = clsNow; }
        if (pin._col !== pinCol) { pin.style.setProperty('--pin-col', pinCol); pin._col = pinCol; }

        const shortLbl = hs.socketStd ? `[${hs.socketStd.code}] ${hs.sub}` : `${hs.label} · ${hs.sub}`;
        const html = `<span class="dot"></span><span class="pin-txt">${hs.icon} ${shortLbl}</span>`;
        if (pin._lastHtml !== html) { pin.innerHTML = html; pin._lastHtml = html; }
        placed.push({ pin, x: scr.x, y: scr.y, isSel, isGhost, depthScale, camDist, w: isGhost ? 22 : 148, h: isGhost ? 22 : 26 });
      }

      // Only run 2D repulsion on full visible front-facing labels so ghost dots stay exact on their 3D surface!
      const fronts = placed.filter((p) => !p.isGhost);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < fronts.length; i++) {
          for (let j = i + 1; j < fronts.length; j++) {
            const a = fronts[i], b = fronts[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const ox = (a.w + b.w) * 0.46 - Math.abs(dx);
            const oy = (a.h + b.h) * 0.56 - Math.abs(dy);
            if (ox > 0 && oy > 0) {
              const pushY = oy * 0.55 * (dy >= 0 ? 1 : -1);
              a.y -= pushY; b.y += pushY;
            }
          }
        }
      }

      const maxY = window.innerHeight - (selectedHotspot ? 156 : 34);
      for (const p of placed) {
        const rx = Math.round(Math.max(248, Math.min(window.innerWidth - 82, p.x)));
        const ry = Math.round(Math.max(76, Math.min(maxY, p.y)));
        const scR = p.depthScale.toFixed(2);
        const zIdx = p.isSel ? 500 : Math.max(1, Math.round(300 - p.camDist * 2));
        if (p.pin._lx !== rx || p.pin._ly !== ry || p.pin._lsc !== scR) {
          p.pin.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scR})`;
          p.pin.style.zIndex = String(zIdx);
          p.pin._lx = rx; p.pin._ly = ry; p.pin._lsc = scR;
        }
      }
      return;
    }

    if (scenePhase !== 'proving') {
      if (pinsLayer.childElementCount > 0) pinsLayer.innerHTML = '';
      return;
    }

    // Proving Ground World-Anchored Labels (Gantry Pad, Wind-Tunnel Fan, ProtoBot HP, Salvage Drop, Targets!)
    const badges = [];
    const addBadge = (wx, wy, wz, html, borderCol = 'rgba(86,194,255,0.55)') => {
      const s = projectToScreen(wx, wy, wz, cam);
      if (!s) return;
      badges.push(`<div style="position:absolute;left:0;top:0;transform:translate3d(${Math.round(s.x)}px,${Math.round(s.y)}px,0) translate(-50%,-100%);padding:3px 7px;border-radius:6px;background:rgba(7,12,22,0.84);border:1px solid ${borderCol};color:#eef6ff;font-size:10.5px;white-space:nowrap;">${html}</div>`);
    };
    addBadge(GANTRY_POS.x, 4.2, GANTRY_POS.z, '🏗️ <b>机甲组装台架</b>（走上去自动吊装组装）', 'rgba(245,185,82,0.75)');
    addBadge(46, getTerrainHeight(46, 8) + 10.6, 8, '💨 <b>巨型风洞风机</b>（真实 3D 强风流）', 'rgba(86,240,255,0.70)');
    addBadge(0, 9.6, 10, speedTrapFlash > 0 ? `⚡ <b>测速门：${lastTrapSpeed.toFixed(1)} m/s (${Math.round(lastTrapSpeed * 3.6)} km/h)</b>` : '⚡ <b>测速龙门</b>', 'rgba(78,245,176,0.70)');
    if (protoBot?.alive) {
      addBadge(protoBot.x, getTerrainHeight(protoBot.x, protoBot.z) + 5.4, protoBot.z, `🤖 <b>试验型重装靶机</b> HP ${Math.max(0, Math.round(protoBot.hp))}/${protoBot.maxHp} · <span style="color:#ff94ec;">击毁可断肢夺件</span>`, 'rgba(255,96,232,0.75)');
    }
    for (const sd of salvageDrops) {
      addBadge(sd.x, getTerrainHeight(sd.x, sd.z) + 2.4, sd.z, `✨ <b>${sd.label}</b>（靠近回收解锁）`, 'rgba(255,112,240,0.9)');
    }
    for (const t of targets) {
      const y = getTerrainHeight(t.x, t.z);
      const sub = t.kind === 'repair'
        ? `耐久 ${t.hp}/${t.maxHp} · 🛠️维修臂修复`
        : `HP ${t.hp}/${t.maxHp} · <b>${t.lastDps} DPS</b>`;
      addBadge(t.x, y + t.height + 0.8, t.z, `<b>${t.name}</b> <span style="color:#9fd8ff;">${sub}</span>`, t.kind === 'repair' ? 'rgba(78,245,176,0.65)' : 'rgba(255,104,124,0.65)');
    }
    pinsLayer.innerHTML = badges.join('');
  }

  // ===================== 12. Combat Hit Wiring (Targets, Barrels, Barricades, Trees, ProtoBot!) =====================
  function applyTargetDamage(t, dmg, impactForce = 0, dirX = 0, dirZ = 1) {
    if (t.kind === 'repair') return;
    const val = Math.max(1, Math.round(dmg * 18));
    t.hp -= val; t.dpsAcc += val; t.peakHit = Math.max(t.peakHit, val); t.hitFlash = 0.20;
    const kb = Math.min(1.6, (impactForce || 0) / Math.max(1000, t.mass * 3.5));
    t.sx = dirX * kb; t.sz = dirZ * kb;
    _host?.emitBurst?.(t.x, getTerrainHeight(t.x, t.z) + t.height * 0.55, t.z, 1.0, 0.62, 0.22, 10, 5.0);
    if (t.hp <= 0) {
      t.hp = t.maxHp;
      _host?.emitBurst?.(t.x, getTerrainHeight(t.x, t.z) + t.height * 0.6, t.z, 1.0, 0.38, 0.18, 28, 6.0);
    }
  }

  function onRepairBeam(wx, wz, healAmt) {
    const rt = targets.find((t) => t.kind === 'repair');
    if (!rt || !inFoundryMap) return false;
    if (Math.hypot(wx - rt.x, wz - rt.z) > 7.0) return false;
    rt.hp = Math.min(rt.maxHp, rt.hp + healAmt);
    rt.hitFlash = 0.20;
    if (rt.hp >= rt.maxHp) {
      rt.hp = Math.round(rt.maxHp * 0.30);
      _host?.showToast?.('🛠️ 友机修复靶已满额修复！自动重置为 30% 供继续测试！');
    }
    return true;
  }

  function getNearestTarget(x, z, maxR = 38) {
    if (!inFoundryMap) return null;
    let best = null, bestD = maxR;
    if (protoBot?.alive) {
      const d = Math.hypot(protoBot.x - x, protoBot.z - z);
      if (d < bestD) { bestD = d; best = { x: protoBot.x, y: getTerrainHeight(protoBot.x, protoBot.z) + 2.2, z: protoBot.z }; }
    }
    for (const t of targets) {
      if (t.kind !== 'combat') continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bestD) { bestD = d; best = { x: t.x, y: getTerrainHeight(t.x, t.z) + t.height * 0.5, z: t.z }; }
    }
    return best;
  }

  function handleAreaHit(payload) {
    if (!inFoundryMap || scenePhase !== 'proving') return;
    const rad = payload.radius || 7;
    const dmgVal = Math.max(12, Math.round((payload.dmg || 1.5) * 20));
    const hitCheck = (ex, ez, er) => {
      const dx = ex - payload.x, dz = ez - payload.z;
      const d = Math.hypot(dx, dz);
      if (d > rad + er) return null;
      if (payload.cosHalf > -0.99 && d > 0.2 && ((dx * payload.dirX + dz * payload.dirZ) / d) < payload.cosHalf) return null;
      return { dx: d > 0.1 ? dx / d : 0, dz: d > 0.1 ? dz / d : 1 };
    };
    for (const t of targets) { const h = hitCheck(t.x, t.z, t.radius); if (h) applyTargetDamage(t, payload.dmg || 1.5, payload.impactForce || 12000, h.dx, h.dz); }
    for (const b of barrels) { if (b.alive && hitCheck(b.x, b.z, 1.0)) triggerBarrelExplosion(b); }
    for (const bc of barricades) { if (bc.alive && hitCheck(bc.x, bc.z, 2.2)) damageBarricade(bc, dmgVal); }
    for (const tr of testTrees) { if (tr.alive && hitCheck(tr.x, tr.z, 1.4)) damageTestTree(tr, dmgVal); }
    if (protoBot?.alive && hitCheck(protoBot.x, protoBot.z, 2.2)) damageProtoBot(dmgVal);
  }

  function handleSegmentHit(params) {
    if (!inFoundryMap || scenePhase !== 'proving') return { hit: false, count: 0 };
    const sx = params.x0, sz = params.z0;
    const vx = params.x1 - sx, vz = params.z1 - sz;
    const lenSq = vx * vx + vz * vz || 1;
    const hr = params.hitRadius || 1.3;
    const dmgVal = Math.max(12, Math.round((params.dmg || 1.5) * 20));
    let hitAny = false, hitCount = 0;

    const segDist = (ex, ez) => {
      const proj = Math.max(0, Math.min(1, ((ex - sx) * vx + (ez - sz) * vz) / lenSq));
      return { proj, d: Math.hypot(ex - (sx + vx * proj), ez - (sz + vz * proj)) };
    };
    for (const b of barrels) {
      if (!b.alive) continue;
      if (segDist(b.x, b.z).d <= 1.0 + hr) { triggerBarrelExplosion(b); hitAny = true; hitCount++; }
    }
    for (const bc of barricades) {
      if (!bc.alive) continue;
      if (segDist(bc.x, bc.z).d <= 2.1 + hr) { damageBarricade(bc, dmgVal); hitAny = true; hitCount++; }
    }
    for (const tr of testTrees) {
      if (!tr.alive) continue;
      if (segDist(tr.x, tr.z).d <= 1.3 + hr) { damageTestTree(tr, dmgVal); hitAny = true; hitCount++; }
    }
    if (protoBot?.alive && segDist(protoBot.x, protoBot.z).d <= 2.1 + hr) {
      damageProtoBot(dmgVal); hitAny = true; hitCount++;
    }
    for (const t of targets) {
      if (t.kind !== 'combat') continue;
      const sd = segDist(t.x, t.z);
      if (sd.d <= t.radius + hr) {
        applyTargetDamage(t, params.dmg || 1.5, 14000, params.dirX || 0, params.dirZ || 1);
        hitAny = true; hitCount++;
        if (!params.piercing) return { hit: true, t: sd.proj, x: t.x, z: t.z, count: 1 };
      }
    }
    return { hit: hitAny, count: hitCount };
  }

  function init(host) {
    _host = host;
    registerFoundryMeshes();
    bindFoundryControls();

    const bar = document.getElementById('console-bar');
    if (bar && !document.getElementById('btn-enter-hangar-3d')) {
      const btn = document.createElement('button');
      btn.id = 'btn-enter-hangar-3d';
      btn.className = 'dock-pill';
      btn.style.cssText = 'border-color:rgba(245,185,82,0.72);color:#ffe4a8;background:rgba(245,185,82,0.16);';
      btn.textContent = '🏭 机甲工厂 & 试车场';
      btn.title = '切换至统一 3D 机甲工厂与可玩试车场地图（台架吊装组装 + 地形爬坡 + 完整3D风场 + 爆破断肢夺件）';
      btn.onclick = (e) => { e.stopPropagation(); enterFoundryMap(true); };
      bar.appendChild(btn);
    }

    WF.EventBus?.on('mecha:foundryWeld', () => {
      weldFlash = 0.65;
      if (inFoundryMap) {
        triggerWeldSparks([GANTRY_POS.x, 1.25 + 1.8 * (WF.Mecha?.getFrame?.()?.scaleMul || 1.5), GANTRY_POS.z]);
        renderFoundryOverlay();
      }
    });

    WF.Services?.combat?.registerAttackListener?.(handleAreaHit);
    WF.Services?.combat?.registerProjectileHitListener?.(handleSegmentHit);
  }

  const plugin = {
    id: 'mecha-foundry',
    init,
    update,
    collectDraws,
    collectWindEmitters,
    computeCamera,
    renderHudLabels,
    updateFrameTiming,
    getTerrainHeight,
    isInFoundryMap: () => inFoundryMap,
    isInHangarScene: () => inFoundryMap && scenePhase !== 'proving',
    isCameraOverridden,
    getPhase: () => scenePhase,
    enterFoundryMap,
    enterHangarScene: () => enterFoundryMap(true),
    exitHangarScene: () => startDeployAnimation(),
    leaveFoundryMap,
    startHoistAnimation,
    startDeployAnimation,
    resetProvingGround,
    focusHotspot,
    setOrbitView(yaw, pitch, distMul = 1.0, immediate = false) {
      const fr = getIdealAssemblyFraming(distMul);
      orbit.autoSpin = false;
      orbit.targetYaw = yaw; orbit.targetPitch = pitch; orbit.targetDist = fr.dist;
      orbit.targetFocusX = GANTRY_POS.x; orbit.targetFocusY = fr.fy; orbit.targetFocusZ = GANTRY_POS.z;
      if (immediate) {
        orbit.yaw = yaw; orbit.pitch = pitch; orbit.dist = fr.dist;
        orbit.focusX = GANTRY_POS.x; orbit.focusY = fr.fy; orbit.focusZ = GANTRY_POS.z;
      }
    },
    setSelectedHotspot(id) { selectedHotspot = id; renderFoundryOverlay(); },
    teleportToFoundry: () => enterFoundryMap(true),
    onRepairBeam,
    getNearestTarget,
    getTargets: () => targets,
    getProtoBot: () => protoBot,
    getBarrels: () => barrels,
    getHotspots: getHangarHotspots,
  };

  WF.MechaFoundry = plugin;
  WF.Registry?.registerPlugin?.(plugin);
  console.log('[HotPlug] plugins/mecha-foundry.js loaded — Unified 3D Foundry + Playable Proving Ground (Hoist/Deploy Anim, Slopes, Full 3D Wind, Destructibles & Proposal 4 Salvage) active!');
})();
