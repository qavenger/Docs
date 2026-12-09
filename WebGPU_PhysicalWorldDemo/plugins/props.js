// plugins/props.js — Hot-Pluggable Interactive 3D Objects, Biome Props & Indestructible Obstacles Plugin
// Registers all prop/obstacle meshes into WF.Services.assets (with fallback placeholder safety!),
// binds WF.Services.obstacles & WF.Services.physics. Delete this file and the world runs obstacle/prop-free with zero errors!
(function () {
  const WF = (window.WF = window.WF || {});

  const DEFAULT_MASS = {
    fan: 320, vortex: 500, fire: 180, frost: 240,
    orb: 24, crate: 45, metalcrate: 260,
  };

  function createInitialObjects() {
    let id = 1;
    return [
      { id: id++, kind: 'fan',        material: 'metal', mass: 320, name: '定向风机 #1', x: -12.0, z: 6.5,  angle: -35, strength: 16, radius: 13, enabled: true, spin: 0, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0 },
      { id: id++, kind: 'vortex',     material: 'stone', mass: 500, name: '漩涡图腾 #2', x: 11.5,  z: -8.0, angle: 0,   strength: 16, radius: 10, enabled: true, spin: 0, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0 },
      { id: id++, kind: 'fire',       material: 'metal', mass: 180, name: '烈焰火盆 #3', x: -12.5, z: -9.0, angle: 0,   strength: 5,  radius: 5.5, enabled: true, spin: 0, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0 },
      { id: id++, kind: 'frost',      material: 'ice',   mass: 240, name: '寒冰水晶 #4', x: 11.0,  z: 7.5,  angle: 0,   strength: 5,  radius: 6.5, enabled: true, spin: 0, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0 },
      { id: id++, kind: 'orb',        material: 'metal', mass: 24,  name: '可推风球 #5', x: 3.5,   z: 4.5,  angle: 0,   strength: 20, radius: 7.5, enabled: true, spin: 0, vx: 0, vy: 0, vz: 0, y: WF.terrainHeight(3.5, 4.5) + 0.98, pitch: 0 },
      { id: id++, kind: 'crate',      material: 'wood',  mass: 45,  name: '物理木箱 #6', x: -4.2,  z: 3.8,  angle: 0,   strength: 0,  radius: 4.0, enabled: true, spin: 0.4, vx: 0, vy: 0, vz: 0, y: WF.terrainHeight(-4.2, 3.8) + 0.62, pitch: 0, burning: 0, wet: 0 },
      { id: id++, kind: 'metalcrate', material: 'metal', mass: 260, name: '金属铁箱 #7', x: -5.8,  z: 1.5,  angle: 0,   strength: 0,  radius: 4.0, enabled: true, spin: 0.2, vx: 0, vy: 0, vz: 0, y: WF.terrainHeight(-5.8, 1.5) + 0.62, pitch: 0, hotMetal: 0 },
    ];
  }

  function registerMeshes(uploadMesh) {
    const M = WF.Meshes;
    const A = WF.Services.assets;
    // Interactive 3D Object Meshes
    A.register('obj:fan_tower',  uploadMesh(M.createFanTowerMesh(),   'mesh_fan_tower'));
    A.register('obj:fan_blades', uploadMesh(M.createFanBladesMesh(),  'mesh_fan_blades'));
    A.register('obj:vortex',     uploadMesh(M.createVortexTotemMesh(),'mesh_vortex_totem'));
    A.register('obj:fire',       uploadMesh(M.createFireBrazierMesh(),'mesh_fire_brazier'));
    A.register('obj:frost',      uploadMesh(M.createFrostObeliskMesh(),'mesh_frost_obelisk'));
    A.register('obj:orb',        uploadMesh(M.createWindOrbMesh(),    'mesh_wind_orb'));
    A.register('obj:crate',      uploadMesh(M.createCrateMesh(),      'mesh_crate'));
    A.register('obj:metalcrate', uploadMesh(M.createMetalCrateMesh(), 'mesh_metal_crate'));
    // Destructible Biome Prop Meshes
    A.register('prop:tumbleweed',    uploadMesh(M.createTumbleweedMesh(),    'mesh_tumbleweed'));
    A.register('prop:snowball',      uploadMesh(M.createSnowballMesh(),      'mesh_snowball'));
    A.register('prop:lavarock',      uploadMesh(M.createLavaRockMesh(),      'mesh_lavarock'));
    A.register('prop:sporepod',      uploadMesh(M.createSporePodMesh(),      'mesh_sporepod'));
    A.register('prop:boulder',       uploadMesh(M.createMossBoulderMesh(),   'mesh_boulder'));
    A.register('prop:icespire',      uploadMesh(M.createIceSpireMesh(),      'mesh_icespire'));
    A.register('prop:volcanicspire', uploadMesh(M.createVolcanicSpireMesh(), 'mesh_volcanicspire'));
    A.register('prop:desertrock',    uploadMesh(M.createDesertRockMesh(),    'mesh_desertrock'));
    A.register('prop:mushroom',      uploadMesh(M.createGiantMushroomMesh(), 'mesh_mushroom'));
    // Indestructible Solid Biome Obstacle Meshes
    A.register('prop:ancientmonolith', uploadMesh(M.createAncientMonolithMesh(), 'mesh_obs_monolith'));
    A.register('prop:sandstonepillar', uploadMesh(M.createSandstonePillarMesh(), 'mesh_obs_sandstone'));
    A.register('prop:glaciercrag',     uploadMesh(M.createGlacierCragMesh(),     'mesh_obs_glacier'));
    A.register('prop:basaltcolumn',    uploadMesh(M.createBasaltColumnMesh(),    'mesh_obs_basalt'));
    A.register('prop:templepillar',    uploadMesh(M.createTemplePillarMesh(),    'mesh_obs_temple'));
  }

  function emitEmitters(ctx) {
    const { interactiveObjects, chunkProps, hero, pushEmitter, C } = ctx;
    for (const obj of interactiveObjects) {
      if (!obj.enabled) continue;
      const y = WF.terrainHeight(obj.x, obj.z) + 1.2;
      if (obj.kind === 'fan') {
        const a = (obj.angle * Math.PI) / 180;
        pushEmitter(obj.x, y, obj.z, obj.radius, Math.cos(a), Math.sin(a), obj.strength * 1.45, 0.0, 0, 0, 0.30, 0.85, 0);
      } else if (obj.kind === 'vortex') {
        pushEmitter(obj.x, y, obj.z, obj.radius, 0, 0, obj.strength * 1.5, 1.0, 0, 0, 1.15, 0.85, 4);
      } else if (obj.kind === 'fire') {
        pushEmitter(obj.x, y, obj.z, obj.radius, 0, 0, obj.strength * 0.45, 2.0, 3.8, 0, 0, 1.1, 1);
      } else if (obj.kind === 'frost') {
        pushEmitter(obj.x, y, obj.z, obj.radius, 0, 0, obj.strength * 0.35, 2.0, 0, 4.4, 0, 1.0, 2);
      } else if (obj.kind === 'orb') {
        const spd = Math.hypot(obj.vx, obj.vz);
        if (spd > 0.25) {
          pushEmitter(obj.x, y, obj.z, obj.radius, obj.vx, obj.vz, obj.strength * 1.4, 3.0, 0, 0, 0, 1.0, -1.0);
        }
      } else if (obj.kind === 'crate' && (obj.burning || 0) >= 0.25) {
        pushEmitter(obj.x, obj.y || y, obj.z, 4.8, 0, 0, 2.5, 2.0, 3.0, 0, 0, 1.0, 1);
      } else if (obj.kind === 'metalcrate' && (obj.hotMetal || 0) >= 0.45) {
        pushEmitter(obj.x, obj.y || y, obj.z, 3.8, 0, 0, 1.0, 2.0, 2.2 * obj.hotMetal, 0, 0, 1.1, 1);
      }
    }

    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const list = chunkProps[cid];
      if (!list || list.length === 0) continue;
      for (const p of list) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - hero.x, p.z - hero.z) > 42) continue;
        if ((p.kind === 'lavarock' || p.kind === 'volcanicspire') && p.cooled < 0.5) {
          pushEmitter(p.x, p.y, p.z, 5.0, 0, 0, 2.0, 2.0, 2.4, 0, 0, 1.1, 1);
        } else if (p.flammable && p.burning >= 0.25) {
          pushEmitter(p.x, p.y, p.z, 4.4, 0, 0, 2.5, 2.0, 3.2, 0, 0, 1.0, 1);
        }
      }
    }
  }

  function collectDraws(addPropDraw, makeModelMatrix, ctx) {
    const { visibleChunks, chunkProps, interactiveObjects, selectedObjId, shockRingVfxMesh, simTime } = ctx;
    const A = WF.Services.assets;

    // 1. Streamed Biome Props & Indestructible Landmarks (uses AssetService with built-in placeholder fallback!)
    for (let i = 0; i < visibleChunks.length; i++) {
      const list = chunkProps[visibleChunks[i]];
      if (!list || list.length === 0) continue;
      for (const p of list) {
        if (!p.alive) continue;
        const mesh = A.get(`prop:${p.kind}`);
        if (!mesh) continue;
        const sc = p.scale * (1.0 - p.melt * 0.72);
        if (sc <= 0.1) continue;

        let tint = [1, 1, 1, 1];
        let accent = [0, 0, 0, 0];
        if (p.flammable && p.burning > 0.1) {
          const pulse = 0.8 + 0.2 * Math.sin(simTime * 16 + p.x);
          tint = [1.0 + p.burning * 0.4 * pulse, Math.max(0.2, 0.7 - p.burning * 0.45), 0.15, 1];
          accent = [1.0, 0.48, 0.08, p.burning * pulse];
        } else if (p.kind === 'snowball' || p.kind === 'icespire') {
          accent = [0.62, 0.94, 1.0, p.kind === 'icespire' ? 0.85 : 0.50];
        } else if (p.kind === 'lavarock' || p.kind === 'volcanicspire') {
          const hot = 1.0 - p.cooled;
          accent = [1.0, 0.44, 0.08, hot * (0.85 + 0.15 * Math.sin(simTime * 6 + p.x))];
          if (p.cooled > 0.3) tint = [0.75, 0.82, 0.92, 1];
        } else if (p.kind === 'sporepod' || p.kind === 'mushroom') {
          const glow = 0.72 + 0.28 * Math.sin(simTime * 4.5 + p.z);
          accent = [0.35, 1.0, 0.76, glow];
        } else if (p.kind === 'ancientmonolith') {
          accent = [0.28, 0.88, 0.68, 0.42 + 0.16 * Math.sin(simTime * 2.2 + p.x)];
        } else if (p.kind === 'glaciercrag') {
          accent = [0.58, 0.90, 1.0, 0.55];
        } else if (p.kind === 'basaltcolumn') {
          accent = [1.0, 0.36, 0.06, 0.65 + 0.20 * Math.sin(simTime * 4.2 + p.z)];
        } else if (p.kind === 'templepillar') {
          accent = [0.22, 0.92, 0.72, 0.55 + 0.20 * Math.sin(simTime * 2.8 + p.x)];
        }

        const rx = p.staticRoot ? 0 : p.pitch;
        const rz = p.staticRoot ? 0 : p.pitch * 0.5;
        addPropDraw(mesh, makeModelMatrix(p.x, p.y, p.z, p.spin, sc, sc, sc, rx, rz), tint, accent, [0, 0, simTime, 0], true, false);
      }
    }

    // 2. Interactive 3D Objects (Fans, Vortex Totems, Fire Braziers, Frost Obelisks, Orbs, Wood & Cast-Iron Crates)
    for (const obj of interactiveObjects) {
      const oy = WF.terrainHeight(obj.x, obj.z);
      const dim = obj.enabled ? 1.0 : 0.45;
      const isSel = obj.id === selectedObjId;
      const selBoost = isSel ? 1.18 : 1.0;

      if (obj.kind === 'fan') {
        const aRad = (obj.angle * Math.PI) / 180;
        const fanYaw = Math.atan2(Math.cos(aRad), Math.sin(aRad));
        addPropDraw(A.get('obj:fan_tower'), makeModelMatrix(obj.x, oy, obj.z, fanYaw, selBoost, selBoost, selBoost),
          [dim, dim, dim, 1], [0.4, 0.9, 1.0, obj.enabled ? 0.9 : 0.1], [0, 0, simTime, 0], true, false);
        const bx = obj.x + Math.sin(fanYaw) * 0.88 * selBoost;
        const bz = obj.z + Math.cos(fanYaw) * 0.88 * selBoost;
        addPropDraw(A.get('obj:fan_blades'), makeModelMatrix(bx, oy + 3.2 * selBoost, bz, fanYaw, selBoost, selBoost, selBoost, 0, obj.spin),
          [dim, dim, dim, 1], [0.5, 0.9, 1.0, 0.4], [0, 0, simTime, 0], true, false);
      } else if (obj.kind === 'vortex') {
        const hover = Math.sin(simTime * 3.0 + obj.id) * 0.25;
        addPropDraw(A.get('obj:vortex'), makeModelMatrix(obj.x, oy + hover, obj.z, obj.spin, selBoost, selBoost, selBoost),
          [dim, dim, dim, 1], [0.68, 0.42, 1.0, obj.enabled ? 1.0 : 0.15], [0, 0, simTime, 0], true, false);
      } else if (obj.kind === 'fire') {
        addPropDraw(A.get('obj:fire'), makeModelMatrix(obj.x, oy, obj.z, obj.id, selBoost, selBoost, selBoost),
          [dim, dim, dim, 1], [1.0, 0.45, 0.10, obj.enabled ? 1.0 : 0.1], [0, 0, simTime, obj.enabled ? 1.1 : 0], true, false);
      } else if (obj.kind === 'frost') {
        const hover = Math.sin(simTime * 2.4 + obj.id) * 0.18;
        addPropDraw(A.get('obj:frost'), makeModelMatrix(obj.x, oy + hover, obj.z, obj.spin, selBoost, selBoost, selBoost),
          [dim, dim, dim, 1], [0.55, 0.94, 1.0, obj.enabled ? 0.95 : 0.15], [0, 0, simTime, 0], true, false);
      } else if (obj.kind === 'orb') {
        const orbY = Number.isFinite(obj.y) ? obj.y : oy + 0.98 * selBoost;
        addPropDraw(A.get('obj:orb'), makeModelMatrix(obj.x, orbY, obj.z, obj.spin, selBoost, selBoost, selBoost, obj.spin * 0.7 + (obj.pitch || 0), 0),
          [dim, dim, dim, 1], [0.48, 0.92, 1.0, obj.enabled ? 0.85 : 0.2], [0, 0, simTime, 0], true, false);
      } else if (obj.kind === 'crate') {
        const crY = Number.isFinite(obj.y) ? obj.y : oy + 0.62 * selBoost;
        const b = obj.burning || 0;
        const crTint = b > 0.1
          ? [1.15 - b * 0.4, Math.max(0.2, 0.7 - b * 0.5), 0.18, 1]
          : [dim * (1 - (obj.wet || 0) * 0.25), dim * (1 - (obj.wet || 0) * 0.22), dim, 1];
        addPropDraw(A.get('obj:crate'), makeModelMatrix(obj.x, crY, obj.z, obj.spin, selBoost, selBoost, selBoost, obj.pitch || 0, (obj.pitch || 0) * 0.6),
          crTint, [1.0, 0.45, 0.08, b], [0, 0, simTime, 0], true, false);
      } else if (obj.kind === 'metalcrate') {
        const mcY = Number.isFinite(obj.y) ? obj.y : oy + 0.62 * selBoost;
        const hot = obj.hotMetal || 0;
        const mcTint = hot > 0.1 ? [1.0 + hot * 0.45, 1.0 - hot * 0.35, 1.0 - hot * 0.6, 1] : [dim, dim, dim, 1];
        addPropDraw(A.get('obj:metalcrate'), makeModelMatrix(obj.x, mcY, obj.z, obj.spin, selBoost, selBoost, selBoost, obj.pitch || 0, (obj.pitch || 0) * 0.6),
          mcTint, [1.0, 0.38, 0.06, hot], [0, 0, simTime, 0], true, false);
      }

      if (isSel && shockRingVfxMesh) {
        addPropDraw(shockRingVfxMesh, makeModelMatrix(obj.x, oy + 0.12, obj.z, simTime * 1.2, 2.2, 1.0, 2.2),
          [1.0, 0.82, 0.30, 0.85], [1, 0.85, 0.35, 1.0], [0, 0, simTime, 0], false, true);
      }
    }
  }

  WF.Props = {
    DEFAULT_MASS,
    createInitialObjects,
    registerMeshes,
    emitEmitters,
    collectDraws,
  };

  console.info('[HotPlug] plugins/props.js loaded — 7 interactive 3D objects, 9 biome props & 5 indestructible obstacles registered via AssetService!');
})();
