// mods/index.js — External Mod Directory Discovery Catalog
// Lives inside `mods/` (NOT in main engine code!). Add any new self-contained Mod folder here
// to have it appear automatically in the generic in-game Mod Loader UI (works on both file:// and http://).
(function () {
  const WF = (window.WF = window.WF || {});
  if (!WF.ModAPI?.registerAvailableMod) return;

  WF.ModAPI.registerAvailableMod({
    id: 'war-titan-legion',
    name: '🏰 帝国极寒泰坦军团 Mod (独立目录)',
    version: '3.0.0',
    badge: 'mods/war-titan-legion/',
    folder: 'mods/war-titan-legion',
    desc: '100% 自包含独立 Mod 目录：含 7 个原创 3D GPU 网格（含动态蝎尾骨骼）、3 枚原创 SVG 图标、2 套自写 3D 特效及 6 足寒冰巨蝎底盘/武器/躯干技代码。',
    files: [
      'assets/meshes.js  (7 原创 3D WebGPU 网格)',
      'assets/icons.js   (3 原创 SVG 矢量图标)',
      'ui/frost-titan-ui.js (Mod 专属独立冰晶舰桥 UI 布局)',
      'vfx/cryo-vfx.js   (2 套自写 3D 特效 update/wind/render)',
      'logic/scorpion-titan.js (自写 6足蝎尾渲染 + 冰霜履迹 + 冲刺冰塔 + 武装)',
    ],
  });
})();
