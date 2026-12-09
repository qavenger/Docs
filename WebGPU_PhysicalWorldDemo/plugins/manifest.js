// plugins/manifest.js — Declarative Hot-Pluggable Content Manifest
// Add new content by dropping a JS file and adding its path here; delete ANY file and the game still runs cleanly!
(function () {
  const WF = (window.WF = window.WF || {});
  const PLUGIN_LIST = [
    'plugins/veg-assets.js',
    'plugins/props.js',
    'plugins/skills.js',
    'plugins/weapons.js',
    'monsters.js',
  ];
  if (WF.Manifest) {
    WF.Manifest.loadList(PLUGIN_LIST);
  }
})();
