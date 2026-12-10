// mods/war-titan-legion/entry.js
// Self-Contained Mod Entry Point: declares its own sub-modules inside `mods/war-titan-legion/`
// and mounts ALL assets, icons, VFX & gameplay logic through the engine's scoped ModContext!
(function () {
  const WF = (window.WF = window.WF || {});
  if (!WF.ModAPI?.defineMod) return;

  WF.ModAPI.defineMod({
    id: 'war-titan-legion',
    name: '🏰 帝国极寒泰坦军团 Mod (独立目录)',
    version: '3.0.0',
    description: '100% 自包含独立 Mod 目录（mods/war-titan-legion/）：包含 7 个原创 3D GPU 网格、3 枚原创 SVG 图标、2 套从零编写的 3D 特效（冰晶神矛 + 破土冰山尖塔）以及 6 足寒冰巨蝎动态蝎尾骨骼、冰霜履迹与 Space 蝎尾蛰击逻辑。主代码零硬编码！',
    scripts: [
      'assets/meshes.js',
      'assets/icons.js',
      'ui/frost-titan-ui.js',
      'vfx/cryo-vfx.js',
      'logic/scorpion-titan.js',
    ],
    mount(ctx) {
      const ModNS = window.__WF_MOD_WAR_TITAN__;
      if (!ModNS) throw new Error('Mod 子模块未加载');
      ModNS.registerMeshes(ctx);
      ModNS.registerIcons(ctx);
      ModNS.registerUi(ctx);
      ModNS.registerVfx(ctx);
      ModNS.registerLogic(ctx);
    },
    unmount() {
      // Optional custom teardown; ctx._dispose() automatically unregisters every mesh/icon/VFX/part!
      delete window.__WF_MOD_WAR_TITAN__;
    },
  });
})();
