// plugins/world-containers.js — High-Visibility Destructible Chests & Monumental Visual-Wonder Landmarks:
//   1) 🪵 符文古木宝箱 (Enlarged High-Visibility Rune Chest on Stone Pedestal)
//   2) 👑 帝国圣金秘宝箱 (Grand Imperial Gilded Reliquary Chest with Radiant Beacon)
//   3) 🤖 陨落泰坦机甲残骸 (Colossal 6m Warhammer Fallen War-Titan / Dreadnought Visual Wonder!)
//   4) 🦴 远古巨兽遗骸 (Colossal 6.5m Ancient Leviathan Ribcage & Horned Skull — Arcane Attribute-Stone Resource!)
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== Monumental Procedural LowPoly 3D Landmark Meshes =====================
  function buildContainerMeshes() {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    const rng = WF.mulberry32(7741);

    // 1 & 2. High-Visibility Enlarged ARPG Treasure Chest (1.75x - 2.15x larger + stone dais + bright lock emblem!)
    function createChestMesh(woodCol, bandCol, lockCol, big = false) {
      const b = new MB();
      const s = big ? 2.05 : 1.72;
      const stone = [0.34, 0.36, 0.40];
      // Elevated octagonal stone dais plinth for crisp ground separation
      b.addFrustum(0, 0.0, 0, 1.05 * s, 0.92 * s, 0.16 * s, 8, stone, bandCol, 0, 0, 0);
      const baseY = 0.15 * s;
      // Wide stout chest body
      b.addBox(0, baseY + 0.34 * s, 0, 1.24 * s, 0.68 * s, 0.96 * s, woodCol);
      // Vaulted arched lid
      b.addFrustum(0, baseY + 0.66 * s, 0, 0.86 * s, 0.56 * s, 0.38 * s, 4, woodCol, bandCol, 0, 0, 0);
      // Thick corner reinforcement pillars
      const cxOff = 0.58 * s, czOff = 0.44 * s;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          b.addBox(sx * cxOff, baseY + 0.42 * s, sz * czOff, 0.14 * s, 0.86 * s, 0.14 * s, bandCol);
        }
      }
      // Horizontal gilded/iron rim band
      b.addBox(0, baseY + 0.64 * s, 0, 1.32 * s, 0.10 * s, 1.04 * s, bandCol);
      // Bright emissive front & rear rune lock plates (pm=2!)
      b.addIcoBlob(0, baseY + 0.62 * s,  0.54 * s, 0.22 * s, 0.24 * s, 0.12 * s, lockCol, 1.0, 2.0, 0.03, rng);
      b.addIcoBlob(0, baseY + 0.62 * s, -0.54 * s, 0.18 * s, 0.20 * s, 0.10 * s, lockCol, 1.0, 2.0, 0.03, rng);
      if (big) {
        // Grand Imperial Aquila Winged Crest + Glowing Crown Relic atop lid!
        b.addBox(0, baseY + 1.08 * s, 0, 1.18 * s, 0.12 * s, 0.16 * s, bandCol);
        b.addIcoBlob(0, baseY + 1.26 * s, 0, 0.24 * s, 0.28 * s, 0.24 * s, lockCol, 1.0, 2.0, 0.04, rng);
      }
      return b.build();
    }

    // 3. Colossal Fallen War-Titan / Heavy Mech Wreckage (~6.5m wide × 4.9m tall visual wonder!)
    function createColossalMechWreckMesh() {
      const b = new MB();
      const hull  = [0.30, 0.36, 0.46];
      const rust  = [0.48, 0.27, 0.16];
      const dark  = [0.16, 0.18, 0.23];
      const gold  = [0.84, 0.66, 0.24];
      const core  = [0.38, 0.94, 1.00];

      // Impact crater berm ring around the fallen Titan
      b.addFrustum(0, 0.0, 0, 3.65, 3.10, 0.42, 10, [0.24, 0.22, 0.20], rust, 0, 0, 0);

      // Massive tilted Warhammer War-Titan Armored Sarcophagus Hull (half-buried!)
      b.addBox(-0.15, 1.35, -0.10, 3.60, 2.55, 2.95, hull);
      // Heavy sloped shoulder pauldrons with Imperial gold trim
      b.addBox(-1.85, 2.10, -0.30, 1.65, 1.55, 1.85, hull);
      b.addBox(-1.85, 2.86, -0.30, 1.72, 0.18, 1.92, gold);
      b.addBox( 1.75, 1.75, -0.15, 1.55, 1.35, 1.70, rust);

      // Towering Broken Gothic Cathedral Shoulder Spire (4.9m tall landmark silhouette!)
      b.addBox(-1.85, 3.45, -0.35, 0.96, 1.25, 0.96, gold);
      b.addFrustum(-1.85, 4.05, -0.35, 0.68, 0.04, 1.25, 4, gold, core, 0, 0, 0);

      // Giant Armored Titan Visor Head slumped forward
      b.addBox(0.10, 2.82, 0.72, 1.32, 0.96, 1.28, dark);
      b.addBox(0.10, 2.86, 1.38, 0.92, 0.22, 0.16, [1.0, 0.30, 0.16], 0, 0, 2.0);

      // Massive Exposed Blazing Cyan Plasma Reactor Core in chest breach (pm=2!)
      b.addIcoBlob(0.18, 1.55, 1.48, 0.68, 0.68, 0.46, core, 1.0, 2.0, 0.06, rng);

      // Giant Shattered Volcano Siege Cannon Arm jutting diagonally across the earth (4.5m long!)
      b.addLimb([1.85, 1.75, 0.25], [3.35, 0.75, 1.35], 0.56, 0.42, 6, 0, 0, dark, hull);
      b.addLimb([3.35, 0.75, 1.35], [4.55, 0.44, 2.15], 0.30, 0.24, 6, 0, 0, dark, gold);
      b.addIcoBlob(4.62, 0.42, 2.18, 0.24, 0.24, 0.24, core, 1.0, 2.0, 0.04, rng);

      // Twin Massive Rear Exhaust Smokestacks + Severed Hydraulic Titan Foot
      b.addLimb([-0.95, 2.45, -1.25], [-1.35, 4.45, -1.65], 0.28, 0.20, 6, 0, 0, dark, rust);
      b.addLimb([ 0.45, 2.35, -1.35], [ 0.65, 4.05, -1.70], 0.26, 0.19, 6, 0, 0, dark, rust);
      b.addBox(-2.65, 0.38, 1.65, 1.45, 0.72, 1.25, dark);

      return b.build();
    }

    // 4. Colossal Ancient Leviathan / Behemoth Skeleton Remains (~6.8m long × 3.9m tall Arcane Resource Wonder!)
    function createColossalBeastRemainsMesh() {
      const b = new MB();
      const bone  = [0.90, 0.86, 0.76];
      const boneD = [0.66, 0.60, 0.50];
      const horn  = [0.36, 0.30, 0.26];
      const mana  = [0.42, 1.00, 0.76];

      // Ancient earth mound beneath skeleton
      b.addFrustum(0, 0.0, 0, 3.65, 3.05, 0.32, 10, [0.28, 0.25, 0.22], [0.22, 0.20, 0.18], 0, 0, 0);

      // Massive Spine Vertebrae Ridge running along Z (-2.4m -> +1.8m)
      for (let i = 0; i < 6; i++) {
        const vz = -2.4 + i * 0.84;
        const vy = 0.44 + Math.sin((i / 5) * Math.PI) * 0.46;
        b.addIcoBlob(0, vy, vz, 0.48, 0.44, 0.38, boneD, 1.0, 0, 0.08, rng);
      }

      // 5 Pairs of Towering Curved Mammoth Ribcage Arches (up to 3.6m tall visual wonder!)
      for (let r = 0; r < 5; r++) {
        const rz = -1.9 + r * 0.85;
        const archS = 0.76 + Math.sin(((r + 0.5) / 5) * Math.PI) * 0.42;
        const tipH = 3.35 * archS;
        const midX = 2.05 * archS;
        const topX = 0.78 * archS;
        b.addLimb([-0.28, 0.35, rz], [-midX, tipH * 0.55, rz + 0.10], 0.24, 0.18, 5, 0, 0, boneD, bone);
        b.addLimb([-midX, tipH * 0.55, rz + 0.10], [-topX, tipH, rz + 0.18], 0.18, 0.07, 5, 0, 0, bone, bone);
        b.addLimb([ 0.28, 0.35, rz], [ midX, tipH * 0.55, rz + 0.10], 0.24, 0.18, 5, 0, 0, boneD, bone);
        b.addLimb([ midX, tipH * 0.55, rz + 0.10], [ topX, tipH, rz + 0.18], 0.18, 0.07, 5, 0, 0, bone, bone);
      }

      // Giant Horned Dragon / Behemoth Skull resting dramatically at +Z (+2.45m)
      b.addIcoBlob(0, 1.18, 2.35, 1.20, 0.96, 1.42, bone, 1.0, 0, 0.10, rng);
      b.addBox(0, 0.72, 3.45, 1.12, 0.62, 1.05, boneD);
      // Twin massive sweeping curved horns (4.6m wide span!)
      b.addLimb([-0.68, 1.58, 1.95], [-1.95, 2.85, 1.10], 0.30, 0.16, 6, 0, 0, horn, boneD);
      b.addLimb([-1.95, 2.85, 1.10], [-2.45, 3.78, 0.62], 0.16, 0.04, 5, 0, 0, boneD, horn);
      b.addLimb([ 0.68, 1.58, 1.95], [ 1.95, 2.85, 1.10], 0.30, 0.16, 6, 0, 0, horn, boneD);
      b.addLimb([ 1.95, 2.85, 1.10], [ 2.45, 3.78, 0.62], 0.16, 0.04, 5, 0, 0, boneD, horn);
      // Glowing hollow eye sockets
      b.addIcoBlob(-0.62, 1.36, 3.05, 0.24, 0.24, 0.18, mana, 1.0, 2.0, 0.03, rng);
      b.addIcoBlob( 0.62, 1.36, 3.05, 0.24, 0.24, 0.18, mana, 1.0, 2.0, 0.03, rng);

      // Radiant Arcane Crystal Marrow Spire growing straight from the center of the ribcage!
      b.addFrustum(0, 0.45, -0.15, 0.68, 0.06, 2.65, 6, [0.20, 0.78, 0.64], mana, 0, 0, 2.0);
      b.addIcoBlob(0, 1.65, -0.15, 0.56, 0.78, 0.56, mana, 1.0, 2.0, 0.06, rng);

      return b.build();
    }

    // 5. Phase 3: Harvestable Arcane Mana Crystal Vein (Cluster of Violet-Gold Crystal Spires!)
    function createManaVeinMesh() {
      const b = new MB();
      const rock = [0.24, 0.22, 0.30];
      const crys = [0.76, 0.44, 1.00];
      const gold = [1.00, 0.84, 0.36];
      b.addFrustum(0, 0.0, 0, 2.25, 1.75, 0.55, 7, rock, rock, 0, 0, 0);
      b.addFrustum(0, 0.45, 0, 0.62, 0.05, 3.20, 6, crys, gold, 0, 0, 2.0);
      const angles = [0.2, 1.4, 2.6, 3.8, 5.1];
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        const r = 0.78 + (i % 2) * 0.35;
        const h = 1.65 + (i % 3) * 0.45;
        b.addLimb([Math.cos(a) * r * 0.55, 0.35, Math.sin(a) * r * 0.55], [Math.cos(a) * r * 1.45, h, Math.sin(a) * r * 1.45], 0.32, 0.04, 5, 0, 0, crys, gold, 2.0);
      }
      return b.build();
    }

    // 6. Phase 3: Destructible Imperial Energy Shield Pylon (Smashing triggers 14m EMP Chain-Lightning!)
    function createShieldPylonMesh() {
      const b = new MB();
      const base = [0.26, 0.30, 0.36];
      const brass = [0.84, 0.68, 0.28];
      const elec = [0.46, 0.92, 1.00];
      b.addFrustum(0, 0.0, 0, 1.45, 1.10, 0.65, 6, base, brass, 0, 0, 0);
      b.addFrustum(0, 0.65, 0, 0.52, 0.34, 3.25, 6, base, base, 0, 0, 0);
      // 3 glowing Tesla induction rings
      for (let i = 0; i < 3; i++) {
        b.addFrustum(0, 1.35 + i * 0.75, 0, 0.92 - i * 0.10, 0.92 - i * 0.10, 0.14, 8, brass, elec, 0, 0, 2.0);
      }
      b.addIcoBlob(0, 4.15, 0, 0.46, 0.46, 0.46, elec, 1.0, 2.0, 0.05, rng);
      return b.build();
    }

    A.registerFactory('world:chest_wooden',  () => createChestMesh([0.56, 0.36, 0.16], [0.62, 0.68, 0.76], [0.38, 0.94, 1.0], false));
    A.registerFactory('world:chest_gilded',  () => createChestMesh([0.46, 0.14, 0.14], [1.0, 0.82, 0.24],  [1.0, 0.92, 0.40], true));
    A.registerFactory('world:mech_wreck',    () => createColossalMechWreckMesh());
    A.registerFactory('world:beast_remains', () => createColossalBeastRemainsMesh());
    A.registerFactory('world:mana_vein',     () => createManaVeinMesh());
    A.registerFactory('world:shield_pylon',  () => createShieldPylonMesh());
  }

  // ===================== Landmark Definitions & Infinite Chunk Streaming =====================
  const TYPES = {
    chest_wooden: {
      id: 'chest_wooden', name: '🪵 符文古木宝箱', meshId: 'world:chest_wooden',
      hp: 2.2, radius: 1.75, labelY: 2.4, tier: 'elite', dropCount: 2,
      col: '#f2cf94', sparkRgb: [0.90, 0.68, 0.34], beamRgb: [0.42, 0.92, 1.0],
      hasBeam: true, beamScale: 0.55, beamH: 0.48,
    },
    chest_gilded: {
      id: 'chest_gilded', name: '👑 帝国圣金秘宝箱', meshId: 'world:chest_gilded',
      hp: 3.6, radius: 2.05, labelY: 3.2, tier: 'boss', dropCount: 3,
      col: '#ffe066', sparkRgb: [1.0, 0.86, 0.28], beamRgb: [1.0, 0.80, 0.24],
      hasBeam: true, beamScale: 0.82, beamH: 0.85,
    },
    mech_wreck: {
      id: 'mech_wreck', name: '🤖 陨落泰坦机甲残骸', meshId: 'world:mech_wreck',
      hp: 5.5, radius: 3.45, labelY: 4.9, tier: 'boss', dropCount: 4,
      col: '#7ce8ff', sparkRgb: [0.42, 0.94, 1.0], beamRgb: [0.38, 0.90, 1.0],
      hasBeam: true, beamScale: 1.25, beamH: 1.05, isMech: true, isWonder: true,
    },
    beast_remains: {
      id: 'beast_remains', name: '🦴 远古巨兽遗骸 (魔晶矿)', meshId: 'world:beast_remains',
      hp: 5.5, radius: 3.50, labelY: 4.4, tier: 'boss', dropCount: 4,
      col: '#6effc4', sparkRgb: [0.42, 1.0, 0.76], beamRgb: [0.40, 1.0, 0.72],
      hasBeam: true, beamScale: 1.25, beamH: 0.98, isBeast: true, isWonder: true,
    },
    mana_vein: {
      id: 'mana_vein', name: '💎 魔导晶矿脉', meshId: 'world:mana_vein',
      hp: 3.2, radius: 2.10, labelY: 3.7, tier: 'boss', dropCount: 3,
      col: '#d28eff', sparkRgb: [0.80, 0.50, 1.0], beamRgb: [0.80, 0.48, 1.0],
      hasBeam: true, beamScale: 0.85, beamH: 0.82, isVein: true,
    },
    shield_pylon: {
      id: 'shield_pylon', name: '⚡ 帝国能源护盾塔', meshId: 'world:shield_pylon',
      hp: 3.0, radius: 1.80, labelY: 4.6, tier: 'elite', dropCount: 2,
      col: '#5ce6ff', sparkRgb: [0.46, 0.92, 1.0], beamRgb: [0.46, 0.92, 1.0],
      hasBeam: true, beamScale: 0.75, beamH: 0.90, isPylon: true, isMech: true,
    },
  };

  let nextId = 1;
  const containers = [];
  let _host = null;
  let _hudCanvas = null, _hudCtx = null;

  function hash2D(x, z, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function spawnOne(typeId, x, z, slotId, yaw = 0) {
    const def = TYPES[typeId];
    if (!def) return null;
    const c = {
      id: nextId++,
      slotId,
      typeId,
      def,
      x, z,
      yaw,
      hp: def.hp,
      maxHp: def.hp,
      hitFlash: 0,
      shake: 0,
      sparkTimer: 0.5 + Math.random() * 1.4,
    };
    containers.push(c);
    return c;
  }

  function onChunkLoaded(slotId, cx, cz, seed) {
    for (let i = containers.length - 1; i >= 0; i--) {
      if (containers[i].slotId === slotId) containers.splice(i, 1);
    }

    const chunkSize = WF.CONST?.CHUNK_SIZE || 32;
    const baseX = cx * chunkSize;
    const baseZ = cz * chunkSize;

    // Origin scenic battlefield: all 4 landmarks clearly visible & unobstructed around the starting clearing!
    if (cx === 0 && cz === 0) {
      spawnOne('chest_wooden',   5.2,   3.8, slotId, -0.5);
      spawnOne('chest_gilded',  -5.4,   4.0, slotId,  0.4);
      spawnOne('mech_wreck',    10.8,  -8.8, slotId,  0.85);
      spawnOne('beast_remains', -10.8, -8.6, slotId, -0.65);
      return;
    }

    const h0 = hash2D(cx, cz, seed ^ 0x51a7);
    const count = h0 < 0.30 ? 0 : h0 < 0.78 ? 1 : 2;
    for (let k = 0; k < count; k++) {
      const rx = hash2D(cx * 3 + k, cz * 5 + 1, seed ^ 0x91e1);
      const rz = hash2D(cx * 7 + 2, cz * 3 + k, seed ^ 0x2b7f);
      const rt = hash2D(cx + k * 13, cz - k * 7, seed ^ 0xc44d);
      const wx = baseX + (rx - 0.5) * (chunkSize - 9.0);
      const wz = baseZ + (rz - 0.5) * (chunkSize - 9.0);
      if (Math.hypot(wx, wz) < 8.5) continue;
      const typeId = rt < 0.24 ? 'chest_wooden' : rt < 0.40 ? 'chest_gilded' : rt < 0.58 ? 'mech_wreck' : rt < 0.74 ? 'beast_remains' : rt < 0.88 ? 'mana_vein' : 'shield_pylon';
      spawnOne(typeId, wx, wz, slotId, rx * Math.PI * 2);
    }
  }

  function shatterContainer(idx) {
    const c = containers[idx];
    if (!c) return;
    containers.splice(idx, 1);
    const def = c.def;
    const y = WF.terrainHeight(c.x, c.z) + (def.isWonder ? 1.4 : 0.7);

    // 1. Epic particle explosion & radial shockwave
    _host?.emitBurst?.(c.x, y, c.z, def.sparkRgb[0], def.sparkRgb[1], def.sparkRgb[2], def.isWonder ? 54 : 32, def.isMech ? 7.0 : 5.0);
    _host?.spawnDynamicVfx?.({
      kind: 'shockwave', elemId: def.isMech ? 'lightning' : def.isBeast ? 'wind' : 'fire',
      x: c.x, z: c.z, vx: 0, vz: 0,
      radius: 1.0, maxRadius: def.isWonder ? 9.0 : 5.2, strength: def.isWonder ? 24 : 12,
      heat: 0, frost: 0, snow: 0, falloff: 1.0, cKind: -1,
      age: 0, maxAge: 0.46, rgb: def.beamRgb,
    });
    _host?.addCamShake?.(def.isWonder ? 0.28 : 0.14);

    if (def.isPylon) {
      // Tactical EMP Overcharge Chain-Lightning Burst shocking all nearby Mecha units!
      _host?.triggerChainLightning?.(c.x, c.z, 15.0, 3.2, 5, true);
      WF.Services.physics.applyImpulse(c.x, c.z, 12.0, 22000, 0.55, 'radial');
    }

    // 2. Burst Physical 3D Resource & Currency Entities onto the battlefield (walk close to magnetically vacuum!)
    let resBundle = null;
    if (def.isMech) resBundle = { ceramite: 4, scrap: 24, gold: 80 };
    else if (def.isBeast) resBundle = { marrow: 3, dust: 22, marks: 6 };
    else if (def.isVein) resBundle = { dust: 28, frostCrystal: 3, marks: 5 };
    else if (def.id === 'chest_gilded') resBundle = { gold: 180, marks: 8 };
    else resBundle = { gold: 55, timber: 3 };
    if (WF.Resources?.spawnBundle) WF.Resources.spawnBundle(resBundle, c.x, c.z);
    else WF.Equipment?.addResources?.(resBundle);
    if (WF.Equipment && WF.Loot) {
      for (let i = 0; i < def.dropCount; i++) {
        let item;
        if (def.isVein) {
          item = i < 2 ? WF.Equipment.rollRandomGem('boss') : WF.Equipment.rollRandomStone('boss');
        } else if (def.isPylon) {
          item = WF.Equipment.rollRandomGem('elite');
        } else if (def.isMech) {
          // Colossal Fallen Titan Wreckage: guaranteed 2 high-tier Tech-Arcane Gems + Legendary/Mythic Gear!
          item = i < 2
            ? WF.Equipment.rollRandomGem('boss')
            : WF.Equipment.rollRandomItem('boss', Math.random() < 0.42 ? 'mythic' : 'legendary');
        } else if (def.isBeast) {
          // Colossal Ancient Beast Remains: Arcane Resource Landmark — guaranteed 2 high-tier Attribute Stones + Mythic/Legendary Gear!
          item = i < 2
            ? WF.Equipment.rollRandomStone('boss')
            : WF.Equipment.rollRandomItem('boss', Math.random() < 0.42 ? 'mythic' : 'legendary');
        } else if (def.id === 'chest_gilded' && i === 0) {
          item = WF.Equipment.rollRandomItem('boss', Math.random() < 0.40 ? 'mythic' : 'legendary');
        } else {
          item = WF.Equipment.rollRandomItem(def.tier);
        }
        WF.Loot.spawnLootDrop(item, c.x + (Math.random() - 0.5) * (def.isWonder ? 2.4 : 1.2), c.z + (Math.random() - 0.5) * (def.isWonder ? 2.4 : 1.2));
      }
    }
    const verb = def.isBeast ? '开采远古巨兽遗骸' : def.isMech ? '拆解陨落泰坦残骸' : '开启宝箱';
    _host?.showToast?.(`💥 ${verb}【${def.name}】！爆出 ${def.dropCount} 件高阶资源与装备！`);
  }

  function damageArea(x, z, radius, dmg, dirX = 0, dirZ = 1, cosHalf = -1.1, excludeIds = null) {
    let hitCount = 0;
    for (let i = containers.length - 1; i >= 0; i--) {
      const c = containers[i];
      const tagId = `wc:${c.id}`;
      if (excludeIds && excludeIds.has(tagId)) continue;
      const dx = c.x - x, dz = c.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius + c.def.radius) continue;
      if (cosHalf > -0.95 && dist > 0.6) {
        const dot = (dx * dirX + dz * dirZ) / dist;
        if (dot < cosHalf) continue;
      }
      c.hp -= Math.max(0.75, dmg || 1.0);
      c.hitFlash = 0.18;
      c.shake = 0.26;
      hitCount++;
      const y = WF.terrainHeight(c.x, c.z) + (c.def.isWonder ? 1.5 : 0.8);
      _host?.emitBurst?.(c.x, y, c.z, c.def.sparkRgb[0], c.def.sparkRgb[1], c.def.sparkRgb[2], 12, 5.0);
      if (c.hp <= 0) shatterContainer(i);
    }
    return hitCount;
  }

  // Pure 2D XZ Continuous Swept-Segment Hit Detection for Ranged Weapons (Crossbow, Gun, Spear, Skill Projectiles!)
  // Completely ignores Y height so tall Fallen Titan Wreckage, Beast Remains & Chests are ALWAYS cleanly hit!
  function checkProjectileSegment2D(p) {
    if (!p || containers.length === 0) return { hit: false, count: 0 };
    const { x0, z0, x1, z1, hitRadius = 0.85, dmg = 1.2, piercing = false, hitIds = null } = p;
    const vx = x1 - x0, vz = z1 - z0;
    const segLenSq = vx * vx + vz * vz;

    let hitCount = 0;
    let bestT = 2.0, bestX = x1, bestZ = z1;

    for (let i = containers.length - 1; i >= 0; i--) {
      const c = containers[i];
      const tagId = `wc:${c.id}`;
      if (hitIds && hitIds.has(tagId)) continue;
      const effR = c.def.radius + hitRadius;
      let t = 0;
      if (segLenSq > 1e-6) {
        t = Math.max(0, Math.min(1, ((c.x - x0) * vx + (c.z - z0) * vz) / segLenSq));
      }
      const cx = x0 + vx * t;
      const cz = z0 + vz * t;
      const distSq = (cx - c.x) * (cx - c.x) + (cz - c.z) * (cz - c.z);
      if (distSq <= effR * effR) {
        if (hitIds) hitIds.add(tagId);
        c.hp -= Math.max(0.85, dmg || 1.2);
        c.hitFlash = 0.18;
        c.shake = 0.26;
        hitCount++;
        const y = WF.terrainHeight(c.x, c.z) + (c.def.isWonder ? 1.5 : 0.8);
        _host?.emitBurst?.(cx, y, cz, c.def.sparkRgb[0], c.def.sparkRgb[1], c.def.sparkRgb[2], 14, 5.0);
        if (t < bestT) { bestT = t; bestX = cx; bestZ = cz; }
        if (c.hp <= 0) shatterContainer(i);
        if (!piercing) break;
      }
    }
    return hitCount > 0 ? { hit: true, count: hitCount, hitX: bestX, hitZ: bestZ, t: bestT } : { hit: false, count: 0 };
  }

  function update(dt) {
    for (let i = 0; i < containers.length; i++) {
      const c = containers[i];
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
      if (c.def.isWonder) {
        c.sparkTimer -= dt;
        if (c.sparkTimer <= 0) {
          c.sparkTimer = 1.1 + Math.random() * 1.6;
          const y = WF.terrainHeight(c.x, c.z) + (c.def.isMech ? 1.65 : 1.85);
          _host?.emitBurst?.(c.x, y, c.z, c.def.sparkRgb[0], c.def.sparkRgb[1], c.def.sparkRgb[2], 6, c.def.isMech ? 7.0 : 5.0);
        }
      }
    }
  }

  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    const A = WF.Services.assets;
    const beamMesh = A.get('vfx:loot_beam');
    const ringMesh = vfxMeshes?.ring;
    for (let i = 0; i < containers.length; i++) {
      const c = containers[i];
      const mesh = A.get(c.def.meshId);
      if (!mesh) continue;
      const y = WF.terrainHeight(c.x, c.z);
      const sx = c.shake > 0 ? Math.sin(simTime * 70) * 0.12 * (c.shake / 0.26) : 0;
      const sz = c.shake > 0 ? Math.cos(simTime * 64) * 0.12 * (c.shake / 0.26) : 0;
      const tint = c.hitFlash > 0 ? [1.75, 1.55, 1.25, 1.0] : [1, 1, 1, 1];
      const pulse = 0.76 + 0.24 * Math.sin(simTime * (c.def.isMech ? 6.5 : 3.2) + i);
      const [br, bg, bb] = c.def.beamRgb;

      addPropDraw(mesh, makeModelMatrix(c.x + sx, y, c.z + sz, c.yaw, 1, 1, 1), tint, [br, bg, bb, pulse], [0, 0, simTime, 0], true, false);

      // High-visibility ground beacon ring + subtle light pillar!
      if (ringMesh) {
        const rr = c.def.radius * (0.95 + 0.08 * pulse);
        addPropDraw(ringMesh, makeModelMatrix(c.x, y + 0.15, c.z, simTime * 1.1, rr, 0.85, rr), [br, bg, bb, (c.def.isWonder ? 0.34 : 0.42) * pulse], [br, bg, bb, 0.9], [0, 0, simTime, 0], false, true);
      }
      if (c.def.hasBeam && beamMesh) {
        addPropDraw(
          beamMesh,
          makeModelMatrix(c.x, y + 0.3, c.z, simTime * 0.7, c.def.beamScale, c.def.beamH, c.def.beamScale),
          [br, bg, bb, 0.24 * pulse], [br, bg, bb, 0.9], [0, 0, simTime, 0], false, true
        );
      }
    }
  }

  function renderHudLabels(cam) {
    if (containers.length === 0 || !cam?.viewProj) return;
    if (!_hudCanvas) {
      _hudCanvas = document.getElementById('hud-overlay');
      _hudCtx = _hudCanvas ? _hudCanvas.getContext('2d') : null;
    }
    if (!_hudCtx) return;
    const ctx = _hudCtx;
    const w = _hudCanvas.width, h = _hudCanvas.height;
    const vp = cam.viewProj;
    const hpPos = _host?.getHeroPos?.();

    ctx.save();
    ctx.font = '700 11px "Segoe UI","PingFang SC",sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < containers.length; i++) {
      const c = containers[i];
      if (hpPos && Math.hypot(c.x - hpPos.x, c.z - hpPos.z) > 28.0) continue;
      const wy = WF.terrainHeight(c.x, c.z) + c.def.labelY;
      const cx = vp[0] * c.x + vp[4] * wy + vp[8] * c.z + vp[12];
      const cy = vp[1] * c.x + vp[5] * wy + vp[9] * c.z + vp[13];
      const cw = vp[3] * c.x + vp[7] * wy + vp[11] * c.z + vp[15];
      if (cw <= 0.1) continue;
      const sx = (cx / cw * 0.5 + 0.5) * w;
      const sy = (0.5 - cy / cw * 0.5) * h;
      if (sx < -80 || sx > w + 80 || sy < -30 || sy > h + 30) continue;

      const actTag = c.def.isBeast ? '开采魔晶' : c.def.isMech ? '拆解残骸' : '击破开启';
      const label = `${c.def.name} ${c.hp < c.maxHp ? `(${Math.ceil(c.hp)}/${Math.ceil(c.maxHp)})` : `[${actTag}]`}`;
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.84)';
      ctx.strokeStyle = c.def.col;
      ctx.lineWidth = c.def.isWonder ? 1.6 : 1.25;
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 10, tw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.def.col;
      ctx.fillText(label, sx, sy + 3.5);
    }
    ctx.restore();
  }

  buildContainerMeshes();

  const plugin = {
    id: 'world-containers',
    containers,
    types: TYPES,
    init(host) {
      _host = host;
      WF.Services.combat.registerAttackListener((p) => {
        if (!p) return;
        damageArea(p.x, p.z, p.radius || 4.0, p.dmg || 1.2, p.dirX || 0, p.dirZ || 1, p.cosHalf !== undefined ? p.cosHalf : -1.1, p.excludeIds || null);
      });
      WF.Services.combat.registerProjectileHitListener(checkProjectileSegment2D);
      WF.Services.physics.registerImpulseHandler((ox, oz, rad, force) => {
        if (force >= 6500) {
          damageArea(ox, oz, rad * 0.85, Math.min(4.5, force / 9000), 0, 1, -1.1);
        }
      });
    },
    onChunkLoaded,
    update,
    collectDraws,
    renderHudLabels,
    spawnOne,
    damageArea,
  };

  WF.WorldContainers = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/world-containers.js loaded — Enlarged Chests, Colossal Fallen Titan Wreck & Ancient Beast Remains active!');
})();
