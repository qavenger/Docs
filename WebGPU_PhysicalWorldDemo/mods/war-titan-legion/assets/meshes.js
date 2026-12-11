// mods/war-titan-legion/assets/meshes.js
// 100% Mod-owned 3D WebGPU procedural meshes — ZERO asset definitions in main engine code!
(function () {
  const ModNS = (window.__WF_MOD_WAR_TITAN__ = window.__WF_MOD_WAR_TITAN__ || {});

  ModNS.registerMeshes = function registerMeshes(ctx) {
    const MB = ctx.MeshBuilder;
    const rng = ctx.mulberry32 ? ctx.mulberry32(4099) : Math.random;
    const cobalt = [0.16, 0.30, 0.48];
    const iceArm = [0.34, 0.62, 0.86];
    const gold   = [0.95, 0.78, 0.30];
    const cyan   = [0.42, 0.94, 1.00];
    const white  = [0.95, 0.99, 1.00];

    // 1. Original 3D Chassis Hull: Cryo Siege Scorpion Body + Twin Mandible Pincers + Cryo Coolant Tanks
    ctx.registerMesh('mod:wtl:chassis_scorpion_hull', () => {
      const b = new MB();
      b.addFrustum(0, 0.70, 0, 1.32, 1.08, 0.56, 6, cobalt, iceArm, 0, 0, 0);
      b.addFrustum(0, 1.24, 0, 1.10, 0.96, 0.16, 6, gold, gold, 0, 0, 0);
      // Forward twin hydraulic cryo-pincer mandibles
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.72, 0.88, 0.92], [s * 1.02, 0.76, 1.88], 0.21, 0.14, 5, 0, 0, iceArm, gold);
        b.addLimb([s * 1.02, 0.76, 1.88], [s * 0.40, 0.70, 2.44], 0.14, 0.03, 5, 0, 0, cyan, white, 2.0);
        // Side cryogenic coolant cylinders
        b.addIcoBlob(s * 0.92, 0.98, -0.45, 0.26, 0.26, 0.46, cyan, 1.0, 2.0, 0.03, rng);
      }
      return b.build();
    });

    // 2. Original Articulated Scorpion Tail Sub-Mesh (pivot at rear socket (0,0,0) — whips forward on Dash!)
    ctx.registerMesh('mod:wtl:chassis_scorpion_tail', () => {
      const b = new MB();
      b.addLimb([0, 0.0, 0.0],    [0, 0.85, -0.82], 0.24, 0.19, 6, 0, 0, cobalt, iceArm);
      b.addLimb([0, 0.85, -0.82], [0, 1.72, -0.35], 0.19, 0.13, 6, 0, 0, iceArm, gold);
      b.addLimb([0, 1.72, -0.35], [0, 2.05,  0.48], 0.13, 0.02, 5, 0, 0, cyan, white, 2.0); // Glowing Cryo Stinger!
      b.addIcoBlob(0, 1.72, -0.35, 0.20, 0.20, 0.20, gold, 1.0, 0, 0.02, rng);
      return b.build();
    });

    // 3. Original Hydraulic Cryo Claw Leg (fallback rigid + 2-Bone Analytical Foot-IK Femur/Tibia sub-meshes!)
    ctx.registerMesh('mod:wtl:leg_cryo_claw', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0.98, 0.44, 0], 0.18, 0.14, 6, 0, 0, cobalt, gold);
      b.addIcoBlob(0.98, 0.44, 0, 0.21, 0.21, 0.21, cyan, 1.0, 2.0, 0.02, rng);
      b.addLimb([0.98, 0.44, 0], [1.48, -0.96, 0], 0.14, 0.04, 5, 0, 0, iceArm, white, 2.0);
      return b.build();
    });
    ctx.registerMesh('mod:wtl:leg_cryo_femur', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, -1.0, 0], 0.19, 0.15, 6, 0, 0, cobalt, gold);
      b.addIcoBlob(0, -0.98, 0, 0.22, 0.22, 0.22, cyan, 1.0, 2.0, 0.02, rng);
      return b.build();
    });
    ctx.registerMesh('mod:wtl:leg_cryo_tibia', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, -1.0, 0], 0.15, 0.045, 5, 0, 0, iceArm, white, 2.0);
      return b.build();
    });

    // 4. Original 50m Wonder-Class Frost-Crown Imperator Torso (Hex-Citadel + Human-Scale Gothic Windows + Command Bridge + 3 Glacial Spires!)
    ctx.registerMesh('mod:wtl:torso_frost_crown', () => {
      const b = new MB();
      b.addFrustum(0, 1.38, 0, 1.16, 1.40, 1.24, 6, cobalt, iceArm, 0, 0, 0);
      b.addFrustum(0, 2.60, 0, 1.46, 1.08, 0.24, 6, gold, gold, 0, 0, 0);
      b.addFrustum(0, 2.82, -0.05, 0.46, 0.03, 1.68, 5, cyan, white, 0, 0, 2.0);
      for (const s of [-1, 1]) {
        b.addFrustum(s * 1.22, 2.48, -0.10, 0.38, 0.03, 1.42, 5, [0.28, 0.84, 1.0], white, 0, 0, 2.0);
        b.addLimb([s * 1.25, 2.20, 0.35], [0, 2.42, 1.28], 0.16, 0.12, 5, 0, 0, gold, cyan);
        // Side bastion fortress towers with tiny human-scale glowing lancet windows!
        b.addBox(s * 1.12, 2.02, -0.18, 0.44, 0.72, 0.56, cobalt);
        for (const wy of [1.82, 2.02, 2.22]) {
          b.addBox(s * 1.12, wy, 0.12, 0.08, 0.10, 0.04, gold, 0, 0, 2.0);
          b.addBox(s * 1.35, wy, -0.18, 0.04, 0.10, 0.08, cyan, 0, 0, 2.0);
        }
      }
      // Human-scale glowing gothic cathedral window strip along front hull (immediately conveys 50m skyscraper scale!)
      for (const wx of [-0.62, -0.38, 0.38, 0.62]) {
        b.addBox(wx, 1.72, 1.18, 0.07, 0.18, 0.04, [1.0, 0.86, 0.48], 0, 0, 2.0);
        b.addBox(wx, 2.18, 1.22, 0.07, 0.16, 0.04, [1.0, 0.86, 0.48], 0, 0, 2.0);
      }
      // Command bridge observation deck & glowing beacon runway lights on top deck!
      b.addBox(0, 2.74, 0.78, 0.74, 0.16, 0.34, [0.10, 0.14, 0.22]);
      for (const bx of [-0.26, -0.13, 0, 0.13, 0.26]) {
        b.addBox(bx, 2.75, 0.96, 0.07, 0.05, 0.03, [1.0, 0.84, 0.38], 0, 0, 2.0);
      }
      b.addIcoBlob(0, 2.02, 1.18, 0.46, 0.50, 0.24, cyan, 1.0, 2.0, 0.04, rng);
      b.addBox(0, 2.86, 0.62, 0.52, 0.16, 0.10, white, 0, 0, 2.0);
      return b.build();
    });

    // 5. Original Tri-Prong Cryo Prism Lance Arm Weapon
    ctx.registerMesh('mod:wtl:arm_cryo_lance', () => {
      const b = new MB();
      b.addBox(0, 0, 0.42, 0.54, 0.54, 1.02, cobalt);
      b.addBox(0, 0, 0.96, 0.60, 0.60, 0.14, gold);
      b.addLimb([-0.22, 0.0, 0.98], [-0.12, 0.0, 2.50], 0.11, 0.04, 5, 0, 0, cyan, white, 2.0);
      b.addLimb([ 0.22, 0.0, 0.98], [ 0.12, 0.0, 2.50], 0.11, 0.04, 5, 0, 0, cyan, white, 2.0);
      b.addLimb([ 0.00, 0.24, 0.98], [ 0.00, 0.10, 2.44], 0.10, 0.04, 5, 0, 0, gold, cyan);
      b.addIcoBlob(0, 0, 2.54, 0.22, 0.22, 0.28, cyan, 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // 6. Original 3D Projectile Mesh: Spinning Ice Crystal Spear
    ctx.registerMesh('mod:wtl:vfx_ice_spear', () => {
      const b = new MB();
      b.addLimb([0, 0, -1.65], [0, 0, 0.25], 0.08, 0.26, 6, 0, 0, [0.28, 0.76, 1.0], cyan, 2.0);
      b.addLimb([0, 0,  0.25], [0, 0, 1.85], 0.26, 0.02, 6, 0, 0, cyan, white, 2.0);
      b.addBox(0,  0.34, -0.75, 0.06, 0.44, 0.65, cyan, 0, 0, 2.0);
      b.addBox(0, -0.34, -0.75, 0.06, 0.44, 0.65, cyan, 0, 0, 2.0);
      b.addBox( 0.34, 0, -0.75, 0.44, 0.06, 0.65, gold, 0, 0, 2.0);
      b.addBox(-0.34, 0, -0.75, 0.44, 0.06, 0.65, gold, 0, 0, 2.0);
      return b.build();
    });

    // 7. Original 3D Eruption Mesh: 5.4m Towering Frost Crystal Spire Cluster
    ctx.registerMesh('mod:wtl:vfx_frost_spire', () => {
      const b = new MB();
      b.addFrustum(0,     0,  0,    1.35, 0.06, 5.4, 6, [0.28, 0.80, 1.0], white, 0, 0, 2.0);
      b.addFrustum(-0.95, 0,  0.45, 0.68, 0.04, 2.9, 5, cyan, white, 0, 0, 2.0);
      b.addFrustum( 0.95, 0, -0.45, 0.68, 0.04, 2.9, 5, cyan, white, 0, 0, 2.0);
      b.addFrustum( 0.25, 0,  0.95, 0.56, 0.04, 2.3, 5, [0.52, 0.94, 1.0], white, 0, 0, 2.0);
      return b.build();
    });
  };
})();
