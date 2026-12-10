// assets/builtin/hero-armor.js — Official Built-in Common Asset Pack:
// Modular Hero Base Skeleton + 8-Slot Diablo/WoW Paper-Doll Armor & Offhand 3D Meshes + 3D Loot Beam!
// Authored with neutral silver-white base albedo so ANY equipment rarity/color tint looks crisp & rich!
(function () {
  const WF = (window.WF = window.WF || {});
  const MB = WF.MeshBuilder;
  const A = WF.Services?.assets;
  if (!MB || !A) return;

  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 0. Base Hero Body Skeleton — Clean Basic Linen Shirt + Cloth Trousers + Bare Hands + Simple Shoes!
  // Zero armor/hood/cape/pauldrons by default; equipping any piece visually layers & transforms the hero!
  A.registerFactory('hero:body_base', () => {
    const mb = new MB();
    const rng = seeded(700);
    // Simple basic shoes & dark cloth trousers
    mb.addBox(-0.18, 0.10, 0.03, 0.21, 0.20, 0.26, [0.22, 0.18, 0.16]);
    mb.addBox( 0.18, 0.10, 0.03, 0.21, 0.20, 0.26, [0.22, 0.18, 0.16]);
    mb.addBox(-0.18, 0.44, 0,    0.19, 0.52, 0.21, [0.24, 0.26, 0.30]);
    mb.addBox( 0.18, 0.44, 0,    0.19, 0.52, 0.21, [0.24, 0.26, 0.30]);
    // Basic off-white linen shirt torso + brown leather waist cord
    mb.addFrustum(0, 0.68, 0, 0.36, 0.31, 0.82, 6, [0.80, 0.78, 0.72], [0.90, 0.88, 0.82], 0, 0, 0);
    mb.addBox(0, 0.72, 0, 0.62, 0.08, 0.46, [0.38, 0.28, 0.18]);
    // Short linen shirt sleeves
    mb.addBox(-0.42, 1.32, 0.01, 0.19, 0.24, 0.20, [0.86, 0.84, 0.78]);
    mb.addBox( 0.42, 1.32, 0.01, 0.19, 0.24, 0.20, [0.86, 0.84, 0.78]);
    // Bare forearms & hands (unarmed fists!)
    mb.addBox(-0.43, 1.00, 0.03, 0.14, 0.38, 0.15, [0.88, 0.74, 0.62]);
    mb.addBox( 0.43, 1.00, 0.03, 0.14, 0.38, 0.15, [0.88, 0.74, 0.62]);
    // Neck, head & simple dark hair cap
    mb.addFrustum(0, 1.48, 0.02, 0.11, 0.10, 0.14, 6, [0.85, 0.70, 0.58], [0.88, 0.74, 0.62], 0, 0, 0);
    mb.addIcoBlob(0, 1.76, 0.04, 0.25, 0.27, 0.25, [0.90, 0.76, 0.64], 2.0, 0, 0.03, rng);
    mb.addIcoBlob(0, 1.88, -0.02, 0.26, 0.17, 0.26, [0.20, 0.16, 0.14], 2.0, 0, 0.04, rng);
    return mb.build();
  }, 'builtin');

  // 0b. Articulated Hero Sub-Meshes for Live Procedural Skeletal Animation (Walk Stride, Arm Swing, Breathing, Attack Lunge!)
  A.registerFactory('hero:torso_head', () => {
    const mb = new MB();
    const rng = seeded(701);
    mb.addFrustum(0, 0.68, 0, 0.36, 0.31, 0.82, 6, [0.80, 0.78, 0.72], [0.90, 0.88, 0.82], 0, 0, 0);
    mb.addBox(0, 0.72, 0, 0.62, 0.08, 0.46, [0.38, 0.28, 0.18]);
    mb.addFrustum(0, 1.48, 0.02, 0.11, 0.10, 0.14, 6, [0.85, 0.70, 0.58], [0.88, 0.74, 0.62], 0, 0, 0);
    mb.addIcoBlob(0, 1.76, 0.04, 0.25, 0.27, 0.25, [0.90, 0.76, 0.64], 2.0, 0, 0.03, rng);
    mb.addIcoBlob(0, 1.88, -0.02, 0.26, 0.17, 0.26, [0.20, 0.16, 0.14], 2.0, 0, 0.04, rng);
    return mb.build();
  }, 'builtin');

  A.registerFactory('hero:leg_limb', () => {
    const mb = new MB();
    // Origin at hip pivot (y=0.70 in hero space), hanging downward!
    mb.addBox(0, -0.26, 0,    0.19, 0.52, 0.21, [0.24, 0.26, 0.30]);
    mb.addBox(0, -0.60, 0.03, 0.21, 0.20, 0.26, [0.22, 0.18, 0.16]);
    return mb.build();
  }, 'builtin');

  // 2-Bone Analytical Foot-IK Hero Leg Sub-Meshes (Thigh + Shin + Ground-Aligned Foot!)
  A.registerFactory('hero:thigh_limb', () => {
    const mb = new MB();
    // Origin at hip (0,0,0), extends down to knee (0, -0.39, 0)
    mb.addBox(0, -0.19, 0.00, 0.20, 0.40, 0.22, [0.24, 0.26, 0.32]);
    mb.addBox(0, -0.36, 0.08, 0.16, 0.10, 0.08, [0.30, 0.32, 0.38]); // Knee cap facing +Z
    return mb.build();
  }, 'builtin');

  A.registerFactory('hero:shin_limb', () => {
    const mb = new MB();
    // Origin at knee (0,0,0), extends down to ankle (0, -0.39, 0)
    mb.addBox(0, -0.18, 0.00, 0.17, 0.36, 0.19, [0.22, 0.23, 0.28]);
    return mb.build();
  }, 'builtin');

  A.registerFactory('hero:foot_shoe', () => {
    const mb = new MB();
    // Origin at ground sole center (0,0,0), toe pointing +Z
    mb.addBox(0, 0.09, 0.05, 0.21, 0.17, 0.30, [0.24, 0.19, 0.16]);
    mb.addBox(0, 0.05, 0.17, 0.18, 0.09, 0.10, [0.18, 0.14, 0.12]); // Toe cap
    return mb.build();
  }, 'builtin');

  A.registerFactory('hero:arm_limb', () => {
    const mb = new MB();
    // Origin at shoulder pivot (y=1.40 in hero space), hanging downward!
    mb.addBox(0, -0.08, 0.01, 0.19, 0.24, 0.20, [0.86, 0.84, 0.78]);
    mb.addBox(0, -0.40, 0.03, 0.14, 0.38, 0.15, [0.88, 0.74, 0.62]);
    return mb.build();
  }, 'builtin');

  // ==================== HEAD SLOT (Helm / Hood / Crown / Demon Horns) ====================
  A.registerFactory('armor:head_hood', () => {
    const mb = new MB();
    mb.addFrustum(0, 1.62, -0.04, 0.38, 0.13, 0.50, 6, [0.85, 0.86, 0.90], [0.74, 0.76, 0.82], 0, 0, 0);
    mb.addBox(0, 1.82, 0.22, 0.28, 0.07, 0.12, [1.0, 1.0, 1.0], 0, 0, 2.0); // Glowing brow trim
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:head_helm', () => {
    const mb = new MB();
    mb.addFrustum(0, 1.56, 0.02, 0.34, 0.30, 0.48, 6, [0.84, 0.86, 0.90], [0.96, 0.98, 1.0], 0, 0, 0);
    mb.addBox(0, 2.12, -0.02, 0.09, 0.22, 0.42, [0.94, 0.94, 0.98], 0, 0, 2.0); // Glowing crest plume!
    mb.addBox(0, 1.78, 0.28, 0.34, 0.08, 0.07, [1.0, 1.0, 1.0], 0, 0, 2.0);    // Glowing visor slit!
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:head_crown', () => {
    const mb = new MB();
    mb.addFrustum(0, 1.92, 0.03, 0.30, 0.32, 0.16, 6, [0.96, 0.94, 0.86], [1.0, 0.98, 0.92], 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mb.addFrustum(Math.sin(a) * 0.27, 2.06, 0.03 + Math.cos(a) * 0.27, 0.07, 0.0, 0.26, 4, [1, 1, 1], [1, 1, 1], 0, 0, 2.0);
    }
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:head_horns', () => {
    const mb = new MB();
    mb.addFrustum(0, 1.56, 0.02, 0.35, 0.29, 0.46, 6, [0.80, 0.82, 0.86], [0.90, 0.92, 0.96], 0, 0, 0);
    // Sweeping Diablo-style twin war horns
    mb.addLimb([-0.24, 1.94, 0.04], [-0.52, 2.26, -0.06], 0.11, 0.06, 5, 0, 0, [0.92, 0.90, 0.86], [1, 1, 1], 2.0);
    mb.addLimb([-0.52, 2.26, -0.06], [-0.46, 2.52, 0.10], 0.06, 0.01, 5, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addLimb([ 0.24, 1.94, 0.04], [ 0.52, 2.26, -0.06], 0.11, 0.06, 5, 0, 0, [0.92, 0.90, 0.86], [1, 1, 1], 2.0);
    mb.addLimb([ 0.52, 2.26, -0.06], [ 0.46, 2.52, 0.10], 0.06, 0.01, 5, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addBox(0, 1.78, 0.29, 0.28, 0.07, 0.06, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  // ==================== SHOULDERS SLOT (Pauldrons / Spiked / Floating Crystals) ====================
  A.registerFactory('armor:shoulders_plate', () => {
    const mb = new MB();
    const rng = seeded(701);
    mb.addIcoBlob(-0.47, 1.44, 0, 0.28, 0.23, 0.28, [0.88, 0.90, 0.94], 2.0, 0, 0.07, rng);
    mb.addIcoBlob( 0.47, 1.44, 0, 0.28, 0.23, 0.28, [0.88, 0.90, 0.94], 2.0, 0, 0.07, rng);
    mb.addBox(-0.47, 1.56, 0, 0.14, 0.08, 0.22, [1, 1, 1], 0, 0, 2.0);
    mb.addBox( 0.47, 1.56, 0, 0.14, 0.08, 0.22, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:shoulders_spiked', () => {
    const mb = new MB();
    const rng = seeded(702);
    // Massive WoW-style heroic wide layered pauldrons with glowing spikes!
    mb.addIcoBlob(-0.54, 1.46, 0, 0.36, 0.30, 0.36, [0.86, 0.88, 0.92], 2.0, 0, 0.09, rng);
    mb.addIcoBlob( 0.54, 1.46, 0, 0.36, 0.30, 0.36, [0.86, 0.88, 0.92], 2.0, 0, 0.09, rng);
    mb.addLimb([-0.62, 1.60, 0], [-0.94, 1.98, -0.06], 0.11, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addLimb([ 0.62, 1.60, 0], [ 0.94, 1.98, -0.06], 0.11, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addLimb([-0.46, 1.68, 0.08], [-0.58, 2.06, 0.12], 0.08, 0.01, 4, 0, 0, [0.95, 0.95, 1.0], [1, 1, 1], 2.0);
    mb.addLimb([ 0.46, 1.68, 0.08], [ 0.58, 2.06, 0.12], 0.08, 0.01, 4, 0, 0, [0.95, 0.95, 1.0], [1, 1, 1], 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:shoulders_crystal', () => {
    const mb = new MB();
    mb.addFrustum(-0.56, 1.38, 0, 0.24, 0.0, 0.68, 5, [0.85, 0.92, 1.0], [1, 1, 1], 0, 0, 2.0);
    mb.addFrustum( 0.56, 1.38, 0, 0.24, 0.0, 0.68, 5, [0.85, 0.92, 1.0], [1, 1, 1], 0, 0, 2.0);
    mb.addBox(-0.46, 1.38, 0, 0.26, 0.16, 0.28, [0.88, 0.90, 0.94]);
    mb.addBox( 0.46, 1.38, 0, 0.26, 0.16, 0.28, [0.88, 0.90, 0.94]);
    return mb.build();
  }, 'builtin');

  // ==================== CHEST SLOT (Tunic / Heavy Plate / Archmage Robe) ====================
  A.registerFactory('armor:chest_tunic', () => {
    const mb = new MB();
    mb.addFrustum(0, 0.64, 0, 0.43, 0.35, 0.89, 6, [0.84, 0.86, 0.90], [0.94, 0.96, 1.0], 0, 0, 0);
    mb.addBox(0, 0.82, 0.02, 0.66, 0.12, 0.52, [0.68, 0.62, 0.54]); // Belt
    mb.addBox(0, 0.82, 0.29, 0.16, 0.14, 0.07, [1, 1, 1], 0, 0, 2.0); // Belt buckle
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:chest_plate', () => {
    const mb = new MB();
    mb.addFrustum(0, 0.66, 0, 0.46, 0.42, 0.90, 6, [0.82, 0.84, 0.88], [0.96, 0.98, 1.0], 0, 0, 0);
    mb.addBox(0, 1.18, 0.24, 0.52, 0.44, 0.26, [0.92, 0.94, 0.98]);     // Sculpted breastplate
    mb.addBox(0, 1.22, 0.38, 0.18, 0.22, 0.06, [1, 1, 1], 0, 0, 2.0);   // Glowing core rune crest!
    mb.addBox(0, 0.72, 0, 0.74, 0.16, 0.58, [0.78, 0.78, 0.84]);        // Heavy fauld waistguard
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:chest_robe', () => {
    const mb = new MB();
    mb.addFrustum(0, 0.20, 0, 0.54, 0.36, 1.32, 8, [0.80, 0.82, 0.88], [0.95, 0.96, 1.0], 0, 0, 0);
    mb.addBox(0, 0.88, 0.34, 0.18, 0.92, 0.06, [1, 1, 1], 0, 0, 2.0); // Glowing arcane front stole!
    mb.addFrustum(0, 1.44, -0.02, 0.44, 0.48, 0.22, 6, [0.92, 0.94, 0.98], [1, 1, 1], 0, 0, 2.0); // High arcane collar
    return mb.build();
  }, 'builtin');

  // ==================== CAPE SLOT (Wind-Driven Real-Time Flutter via partMask=1.0!) ====================
  A.registerFactory('armor:cape_classic', () => {
    const mb = new MB();
    const topL = [-0.35, 1.48, -0.24], topR = [0.35, 1.48, -0.24];
    const midL = [-0.44, 0.88, -0.45], midR = [0.44, 0.88, -0.45];
    const botL = [-0.54, 0.20, -0.70], botR = [0.54, 0.20, -0.70];
    const c0 = [0.96, 0.96, 0.98], c1 = [0.84, 0.84, 0.88], c2 = [0.70, 0.70, 0.76];
    mb.pushQuad(topL, topR, midR, midL, c0, c0, c1, c1, 0.05, 0.05, 0.55, 0.55, 1.0);
    mb.pushQuad(midL, midR, botR, botL, c1, c1, c2, c2, 0.55, 0.55, 1.00, 1.00, 1.0);
    mb.pushQuad(topR, topL, midL, midR, c0, c0, c1, c1, 0.05, 0.05, 0.55, 0.55, 1.0);
    mb.pushQuad(midR, midL, botL, botR, c1, c1, c2, c2, 0.55, 0.55, 1.00, 1.00, 1.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:cape_split', () => {
    const mb = new MB();
    const c0 = [0.96, 0.96, 1.0], c1 = [0.76, 0.78, 0.84];
    // Twin fluttering assassin swallowtail ribbons!
    for (const s of [-1, 1]) {
      const a0 = [s * 0.08, 1.48, -0.24], a1 = [s * 0.38, 1.48, -0.24];
      const b0 = [s * 0.14, 0.82, -0.46], b1 = [s * 0.48, 0.82, -0.46];
      const tip = [s * 0.36, 0.14, -0.76];
      mb.pushQuad(a0, a1, b1, b0, c0, c0, c1, c1, 0.05, 0.05, 0.55, 0.55, 1.0);
      mb.pushQuad(a1, a0, b0, b1, c0, c0, c1, c1, 0.05, 0.05, 0.55, 0.55, 1.0);
      mb.pushTri(b0, b1, tip, c1, c1, c0, 0.55, 0.55, 1.0, 1.0);
      mb.pushTri(b1, b0, tip, c1, c1, c0, 0.55, 0.55, 1.0, 1.0);
    }
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:cape_mantle', () => {
    const mb = new MB();
    const topL = [-0.46, 1.54, -0.22], topR = [0.46, 1.54, -0.22];
    const midL = [-0.58, 0.86, -0.48], midR = [0.58, 0.86, -0.48];
    const botL = [-0.68, 0.14, -0.78], botR = [0.68, 0.14, -0.78];
    const c0 = [0.98, 0.98, 1.0], c1 = [0.85, 0.86, 0.90], c2 = [0.74, 0.74, 0.80];
    mb.pushQuad(topL, topR, midR, midL, c0, c0, c1, c1, 0.06, 0.06, 0.56, 0.56, 1.0);
    mb.pushQuad(midL, midR, botR, botL, c1, c1, c2, c2, 0.56, 0.56, 1.00, 1.00, 1.0);
    mb.pushQuad(topR, topL, midL, midR, c0, c0, c1, c1, 0.06, 0.06, 0.56, 0.56, 1.0);
    mb.pushQuad(midR, midL, botL, botR, c1, c1, c2, c2, 0.56, 0.56, 1.00, 1.00, 1.0);
    mb.addBox(0, 1.54, -0.22, 0.86, 0.14, 0.18, [1, 1, 1], 0, 0, 2.0); // Glowing royal mantle clasp!
    return mb.build();
  }, 'builtin');

  // ==================== GLOVES SLOT (Leather Bracers / Heavy Gauntlets / Runic Claws) ====================
  A.registerFactory('armor:gloves_leather', () => {
    const mb = new MB();
    mb.addBox(-0.46, 0.92, 0.06, 0.20, 0.26, 0.22, [0.84, 0.82, 0.78]);
    mb.addBox( 0.46, 0.92, 0.06, 0.20, 0.26, 0.22, [0.84, 0.82, 0.78]);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:gloves_gauntlet', () => {
    const mb = new MB();
    mb.addBox(-0.47, 0.92, 0.08, 0.25, 0.34, 0.26, [0.90, 0.92, 0.96]);
    mb.addBox( 0.47, 0.92, 0.08, 0.25, 0.34, 0.26, [0.90, 0.92, 0.96]);
    mb.addBox(-0.47, 0.84, 0.21, 0.20, 0.10, 0.08, [1, 1, 1], 0, 0, 2.0);
    mb.addBox( 0.47, 0.84, 0.21, 0.20, 0.10, 0.08, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:gloves_claw', () => {
    const mb = new MB();
    mb.addBox(-0.47, 0.92, 0.08, 0.24, 0.30, 0.25, [0.84, 0.86, 0.90]);
    mb.addBox( 0.47, 0.92, 0.08, 0.24, 0.30, 0.25, [0.84, 0.86, 0.90]);
    for (const s of [-1, 1]) {
      for (const ox of [-0.07, 0, 0.07]) {
        mb.addLimb([s * 0.47 + ox, 0.84, 0.16], [s * 0.47 + ox, 0.68, 0.38], 0.035, 0.005, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
      }
    }
    return mb.build();
  }, 'builtin');

  // ==================== BOOTS SLOT (Leather / Heavy Greaves / Flame-Walker Winged Boots!) ====================
  A.registerFactory('armor:boots_leather', () => {
    const mb = new MB();
    mb.addBox(-0.18, 0.22, 0.04, 0.24, 0.44, 0.30, [0.82, 0.80, 0.78]);
    mb.addBox( 0.18, 0.22, 0.04, 0.24, 0.44, 0.30, [0.82, 0.80, 0.78]);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:boots_greaves', () => {
    const mb = new MB();
    mb.addBox(-0.19, 0.28, 0.05, 0.27, 0.56, 0.34, [0.88, 0.90, 0.95]);
    mb.addBox( 0.19, 0.28, 0.05, 0.27, 0.56, 0.34, [0.88, 0.90, 0.95]);
    mb.addBox(-0.19, 0.54, 0.22, 0.18, 0.14, 0.08, [1, 1, 1], 0, 0, 2.0); // Glowing knee guards!
    mb.addBox( 0.19, 0.54, 0.22, 0.18, 0.14, 0.08, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:boots_winged', () => {
    const mb = new MB();
    mb.addBox(-0.19, 0.26, 0.05, 0.26, 0.52, 0.34, [0.86, 0.88, 0.92]);
    mb.addBox( 0.19, 0.26, 0.05, 0.26, 0.52, 0.34, [0.86, 0.88, 0.92]);
    // Glowing heel soles + sweeping winged boot fins!
    mb.addBox(-0.19, 0.06, 0.05, 0.28, 0.10, 0.38, [1, 1, 1], 0, 0, 2.0);
    mb.addBox( 0.19, 0.06, 0.05, 0.28, 0.10, 0.38, [1, 1, 1], 0, 0, 2.0);
    mb.addLimb([-0.30, 0.36, -0.05], [-0.52, 0.54, -0.32], 0.08, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addLimb([ 0.30, 0.36, -0.05], [ 0.52, 0.54, -0.32], 0.08, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    return mb.build();
  }, 'builtin');

  // Single-Leg IK-Attached Boot Meshes (Origin at knee (0,0,0) -> sole (0,-0.39,0), toe +Z)
  A.registerFactory('armor:boots_leather_shin', () => {
    const mb = new MB();
    mb.addBox(0, -0.20, 0.02, 0.23, 0.40, 0.28, [0.82, 0.80, 0.78]);
    mb.addBox(0, -0.34, 0.10, 0.22, 0.13, 0.24, [0.76, 0.74, 0.72]);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:boots_greaves_shin', () => {
    const mb = new MB();
    mb.addBox(0, -0.19, 0.03, 0.26, 0.42, 0.30, [0.88, 0.90, 0.95]);
    mb.addBox(0, -0.02, 0.16, 0.18, 0.14, 0.08, [1, 1, 1], 0, 0, 2.0); // Glowing knee guard!
    mb.addBox(0, -0.34, 0.11, 0.25, 0.14, 0.26, [0.84, 0.86, 0.92]);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:boots_winged_shin', () => {
    const mb = new MB();
    mb.addBox(0, -0.19, 0.03, 0.25, 0.41, 0.30, [0.86, 0.88, 0.92]);
    mb.addBox(0, -0.35, 0.08, 0.27, 0.10, 0.34, [1, 1, 1], 0, 0, 2.0); // Glowing sole!
    mb.addLimb([-0.12, -0.14, -0.04], [-0.26, 0.04, -0.28], 0.06, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    mb.addLimb([ 0.12, -0.14, -0.04], [ 0.26, 0.04, -0.28], 0.06, 0.01, 4, 0, 0, [1, 1, 1], [1, 1, 1], 2.0);
    return mb.build();
  }, 'builtin');

  // ==================== OFFHAND SLOT (Shield / Tower Shield / Arcane Tome / Floating Orb) ====================
  A.registerFactory('armor:offhand_shield', () => {
    const mb = new MB();
    mb.addFrustum(0, 0, 0, 0.46, 0.46, 0.10, 8, [0.86, 0.88, 0.92], [0.94, 0.96, 1.0], 0, 0, 0);
    mb.addFrustum(0, 0.06, 0, 0.20, 0.04, 0.14, 6, [1, 1, 1], [1, 1, 1], 0, 0, 2.0); // Glowing shield boss!
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:offhand_tower', () => {
    const mb = new MB();
    mb.addBox(0, 0, 0, 0.66, 1.15, 0.14, [0.84, 0.86, 0.92]);
    mb.addBox(0, 0.04, 0.08, 0.18, 0.86, 0.06, [1, 1, 1], 0, 0, 2.0);
    mb.addBox(0, 0.16, 0.08, 0.48, 0.16, 0.06, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('armor:offhand_tome', () => {
    const mb = new MB();
    mb.addBox(0, 0, 0, 0.44, 0.56, 0.14, [0.86, 0.84, 0.90]);
    mb.addBox(0, 0, 0.08, 0.28, 0.36, 0.04, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  // ==================== 3D LOOT DROP BEAM & CHEST CUBE ====================
  A.registerFactory('vfx:loot_beam', () => {
    const mb = new MB();
    // Tall slender glowing sky pillar (unit radius, 12m tall)
    mb.addFrustum(0, 0.0, 0, 0.24, 0.06, 11.5, 8, [1, 1, 1], [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  A.registerFactory('vfx:loot_drop', () => {
    const mb = new MB();
    const rng = seeded(709);
    // Faceted glowing loot crystal/relic crate
    mb.addIcoBlob(0, 0, 0, 0.36, 0.44, 0.36, [1, 1, 1], 1.0, 0, 0.05, rng);
    mb.addBox(0, 0, 0, 0.52, 0.12, 0.52, [1, 1, 1], 0, 0, 2.0);
    return mb.build();
  }, 'builtin');

  console.info('[Assets:Builtin] assets/builtin/hero-armor.js registered — 19 modular Paper-Doll & Loot 3D meshes!');
})();
