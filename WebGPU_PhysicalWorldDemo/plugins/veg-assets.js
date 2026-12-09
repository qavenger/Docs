// plugins/veg-assets.js — Hot-Pluggable Niagara-Style GPU Vegetation Asset Definitions
// Each registered asset uploads 1 row into GPU AssetPhysicsTable (zero WGSL switch!) & gets 1 drawIndirect Mesh Renderer!
// Delete this file and the engine cleanly boots with terrain + wind + day-night + hero (zero errors).
(function () {
  const WF = (window.WF = window.WF || {});

  const MAX_ASSETS = 32;
  const ASSET_FLOATS = 12; // 3 x vec4<f32> = 48 bytes per AssetPhys row in GPU Storage Buffer

  const LIST = [];

  function register(def) {
    if (!def || !def.id) return;
    const sp = def.sp !== undefined ? def.sp : LIST.length;
    LIST[sp] = {
      sp,
      id: def.id,
      name: def.name || def.id,
      doubleSided: !!def.doubleSided,
      stiffness: def.stiffness ?? 16.0,
      damping: def.damping ?? 3.0,
      drag: def.drag ?? 0.8,
      maxBend: def.maxBend ?? 0.9,
      burnMult: def.burnMult ?? 1.0,
      spreadWeight: def.spreadWeight ?? 50,
      maxWindLoad: def.maxWindLoad ?? 55.0,
      isTree: !!def.isTree,
      dropsLogs: !!def.dropsLogs,
      isGrass: !!def.isGrass,
      logSegs: def.logSegs ?? 4,
      logBaseRad: def.logBaseRad ?? 0.24,
      hitDamageStep: def.hitDamageStep ?? 0.25,
      boundY: def.boundY ?? 2.6,
      boundR: def.boundR ?? 3.6,
      meshFactory: def.meshFactory,
    };
  }

  // Register all 8 built-in biome-adapted vegetation species (matches C.SPECIES_CAPS indices 0..7)
  register({
    sp: 0, id: 'grass', name: '野草', doubleSided: true, isGrass: true,
    stiffness: 20.0, damping: 4.4, drag: 2.35, maxBend: 1.55,
    burnMult: 0.68, spreadWeight: 12, maxWindLoad: 55.0,
    isTree: false, dropsLogs: false, logSegs: 0, logBaseRad: 0.1, hitDamageStep: 1.0,
    boundY: 0.45, boundR: 1.35,
    meshFactory: () => WF.Meshes.createGrassTuftMesh(),
  });
  register({
    sp: 1, id: 'pine', name: '高松', doubleSided: false,
    stiffness: 14.0, damping: 2.8, drag: 0.72, maxBend: 0.88,
    burnMult: 1.00, spreadWeight: 65, maxWindLoad: 58.0,
    isTree: true, dropsLogs: true, logSegs: 4, logBaseRad: 0.24, hitDamageStep: 0.26,
    boundY: 3.2, boundR: 4.6,
    meshFactory: () => WF.Meshes.createPineMesh(),
  });
  register({
    sp: 2, id: 'oak', name: '粗壮橡树', doubleSided: false,
    stiffness: 20.0, damping: 3.4, drag: 0.48, maxBend: 0.62,
    burnMult: 1.25, spreadWeight: 80, maxWindLoad: 68.0,
    isTree: true, dropsLogs: true, logSegs: 3, logBaseRad: 0.31, hitDamageStep: 0.20,
    boundY: 3.0, boundR: 4.8,
    meshFactory: () => WF.Meshes.createOakMesh(),
  });
  register({
    sp: 3, id: 'birch', name: '柔韧白桦', doubleSided: false,
    stiffness: 11.0, damping: 2.3, drag: 1.10, maxBend: 1.15,
    burnMult: 0.88, spreadWeight: 55, maxWindLoad: 48.0,
    isTree: true, dropsLogs: true, logSegs: 4, logBaseRad: 0.18, hitDamageStep: 0.32,
    boundY: 3.0, boundR: 4.4,
    meshFactory: () => WF.Meshes.createBirchMesh(),
  });
  register({
    sp: 4, id: 'bush', name: '低矮灌木', doubleSided: false,
    stiffness: 18.0, damping: 3.8, drag: 1.05, maxBend: 0.96,
    burnMult: 0.78, spreadWeight: 35, maxWindLoad: 44.0,
    isTree: false, dropsLogs: false, logSegs: 0, logBaseRad: 0.15, hitDamageStep: 0.36,
    boundY: 0.85, boundR: 2.2,
    meshFactory: () => WF.Meshes.createBushMesh(),
  });
  register({
    sp: 5, id: 'cactus', name: '沙漠仙人掌', doubleSided: false,
    stiffness: 30.0, damping: 4.6, drag: 0.28, maxBend: 0.30,
    burnMult: 1.50, spreadWeight: 25, maxWindLoad: 62.0,
    isTree: false, dropsLogs: false, logSegs: 0, logBaseRad: 0.22, hitDamageStep: 0.30,
    boundY: 2.1, boundR: 3.2,
    meshFactory: () => WF.Meshes.createCactusMesh(),
  });
  register({
    sp: 6, id: 'deadtree', name: '熔岩枯树', doubleSided: false,
    stiffness: 22.0, damping: 3.6, drag: 0.42, maxBend: 0.45,
    burnMult: 0.75, spreadWeight: 70, maxWindLoad: 38.0,
    isTree: true, dropsLogs: true, logSegs: 3, logBaseRad: 0.25, hitDamageStep: 0.36,
    boundY: 2.6, boundR: 3.8,
    meshFactory: () => WF.Meshes.createDeadTreeMesh(),
  });
  register({
    sp: 7, id: 'palm', name: '热带棕榈', doubleSided: false,
    stiffness: 9.5, damping: 2.1, drag: 1.28, maxBend: 1.25,
    burnMult: 0.92, spreadWeight: 60, maxWindLoad: 53.0,
    isTree: true, dropsLogs: true, logSegs: 4, logBaseRad: 0.22, hitDamageStep: 0.28,
    boundY: 3.6, boundR: 5.2,
    meshFactory: () => WF.Meshes.createPalmTreeMesh(),
  });

  function packPhysicsTable() {
    const out = new Float32Array(MAX_ASSETS * ASSET_FLOATS);
    for (let i = 0; i < LIST.length && i < MAX_ASSETS; i++) {
      const a = LIST[i];
      if (!a) continue;
      const b = i * ASSET_FLOATS;
      const flags = (a.isTree ? 1 : 0) | (a.dropsLogs ? 2 : 0) | (a.isGrass ? 4 : 0);
      out[b + 0]  = a.stiffness;
      out[b + 1]  = a.damping;
      out[b + 2]  = a.drag;
      out[b + 3]  = a.maxBend;
      out[b + 4]  = a.burnMult;
      out[b + 5]  = a.spreadWeight;
      out[b + 6]  = a.maxWindLoad;
      out[b + 7]  = flags;
      out[b + 8]  = a.logSegs;
      out[b + 9]  = a.logBaseRad;
      out[b + 10] = a.boundY;
      out[b + 11] = a.boundR;
    }
    return out;
  }

  WF.VegAssets = {
    MAX_ASSETS,
    ASSET_FLOATS,
    ASSET_BYTES: MAX_ASSETS * ASSET_FLOATS * 4,
    list: LIST,
    register,
    packPhysicsTable,
  };

  console.info(`[HotPlug] plugins/veg-assets.js loaded — ${LIST.length} GPU vegetation assets registered (data-driven AssetPhysicsTable + drawIndirect)!`);
})();
