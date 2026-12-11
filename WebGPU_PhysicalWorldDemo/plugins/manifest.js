// plugins/manifest.js — Declarative Hot-Pluggable Content Manifest
// Loads builtin common assets + optional plugins, then merges user overrides from assets/custom/manifest.json!
// Delete ANY plugin file and the game still runs cleanly with zero errors.
(function () {
  const WF = (window.WF = window.WF || {});
  const PLUGIN_LIST = [
    'assets/builtin/hero-armor.js',
    'plugins/veg-assets.js',
    'plugins/vfx-effects.js',
    'plugins/props.js',
    'plugins/ragdoll.js',
    'plugins/paperdoll.js',
    'plugins/equipment.js',
    'plugins/character.js',
    'plugins/loot.js',
    'plugins/world-containers.js',
    'plugins/resources.js',
    'plugins/stronghold.js',
    'plugins/mecha.js',
    'plugins/mecha-foundry.js',
    'plugins/mecha-ui.js',
    'plugins/world-events.js',
    'plugins/elem-reactions.js',
    'plugins/mod-studio.js',
    'plugins/skills.js',
    'plugins/dev-sandbox.js',
    'plugins/weapons.js',
    'monsters.js',
  ];
  if (WF.Manifest) {
    WF.Manifest.loadList(PLUGIN_LIST, 'assets/custom/manifest.json');
  }
})();
