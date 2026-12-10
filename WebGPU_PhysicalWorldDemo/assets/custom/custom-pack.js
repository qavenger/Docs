// assets/custom/custom-pack.js — Example User Custom Asset & Behavior Pack!
// Demonstrates adding custom equipment + custom behaviors into assets/custom/ without touching core code.
// Delete this file (or empty assets/custom/manifest.json) and the game runs 100% cleanly on builtin assets!
(function () {
  const WF = (window.WF = window.WF || {});

  // Example Custom Behavior: Frost-Nova Footsteps (leaves chilly frost ripples as the player walks!)
  WF.Behaviors?.register('custom_frost_step', (ctx, params) => {
    const rad = params.radius || 2.8;
    const frost = params.frost || 3.8;
    ctx.spawnDynamicVfx({
      kind: 'shockwave', elemId: 'ice',
      x: ctx.hero.x, z: ctx.hero.z, vx: 0, vz: 0,
      radius: 0.6, maxRadius: rad, strength: 6,
      heat: 0, frost, snow: 0.85, falloff: 0.85, cKind: 2,
      age: 0, maxAge: 0.45, rgb: [0.48, 0.92, 1.0],
    });
  });

  // Example Custom Legendary Equipment registered from assets/custom/
  WF.Registry?.registerItem({
    id: 'custom_boots_froststride',
    name: '凛冬行者战靴 (自定义包)',
    slot: 'boots',
    rarity: 'legendary',
    meshId: 'armor:boots_winged',
    colors: { base: [0.16, 0.34, 0.56], accent: [0.55, 0.94, 1.0], glow: 1.0 },
    stats: { moveSpeedMul: 1.18, forceMul: 1.10 },
    desc: '来自 assets/custom/ 的自定义传奇靴：奔跑时在脚下凝结寒霜雪径。',
    behaviors: [
      { trigger: 'onMove', interval: 0.24, action: 'custom_frost_step', params: { radius: 2.8, frost: 3.6 } },
    ],
  });
})();
