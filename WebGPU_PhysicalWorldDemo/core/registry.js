// core/registry.js — Micro-Kernel Plugin Registry, Niagara-Style GPU Data Channel & Core Services
// Pure zero-build browser script: enables 100% hot-pluggable weapons, skills, monsters, props & assets!
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== 1. Niagara-Style GPU Data Channel (ActionChannel) =====================
  // Replaces single-slot sim.u6 brush action with a 64-event/frame concurrent GPU action buffer!
  // Each ActionEvent = 3 x vec4<f32> = 12 floats = 48 bytes:
  //   p0: (posX, posZ, radius, actionType)   [1=remove, 2=natureRegrow, 3=healAll, 4=attackSlash]
  //   p1: (dirX, dirZ, cosHalf, dmgScale)
  //   p2: (enchantId, impactForce, extra0, extra1)
  const MAX_ACTIONS = 64;
  const ACTION_FLOATS = 12;
  const _actionQueue = [];

  const DataChannel = {
    MAX_ACTIONS,
    ACTION_FLOATS,
    ACTION_BYTES: MAX_ACTIONS * ACTION_FLOATS * 4,

    // Any plugin (weapons, skills, monsters, weather, brushes) pushes spatial actions here concurrently!
    pushAction(ev) {
      if (!ev || !ev.type) return;
      if (_actionQueue.length >= MAX_ACTIONS) return;
      _actionQueue.push(ev);
    },

    // Convenience wrappers
    pushRemove(x, z, radius) {
      this.pushAction({ type: 1, x, z, radius });
    },
    pushNatureRegrow(x, z, radius) {
      this.pushAction({ type: 2, x, z, radius });
    },
    pushHealAll() {
      this.pushAction({ type: 3, x: 0, z: 0, radius: 0 });
    },
    pushAttack(x, z, radius, dirX = 0, dirZ = 1, cosHalf = -1.1, dmgScale = 1.0, enchant = 0, force = 0) {
      this.pushAction({ type: 4, x, z, radius, dirX, dirZ, cosHalf, dmgScale, enchant, force });
    },

    // Pack all queued actions for this frame into a Float32Array and clear queue
    flushToFloat32(outArr) {
      const count = Math.min(_actionQueue.length, MAX_ACTIONS);
      for (let i = 0; i < count; i++) {
        const ev = _actionQueue[i];
        const b = i * ACTION_FLOATS;
        outArr[b + 0]  = ev.x || 0;
        outArr[b + 1]  = ev.z || 0;
        outArr[b + 2]  = ev.radius || 0;
        outArr[b + 3]  = ev.type || 0;
        outArr[b + 4]  = ev.dirX !== undefined ? ev.dirX : 0;
        outArr[b + 5]  = ev.dirZ !== undefined ? ev.dirZ : 1;
        outArr[b + 6]  = ev.cosHalf !== undefined ? ev.cosHalf : -1.1;
        outArr[b + 7]  = ev.dmgScale !== undefined ? ev.dmgScale : 1.0;
        outArr[b + 8]  = ev.enchant || 0;
        outArr[b + 9]  = ev.force || 0;
        outArr[b + 10] = ev.extra0 || 0;
        outArr[b + 11] = ev.extra1 || 0;
      }
      _actionQueue.length = 0;
      return count;
    },

    clear() {
      _actionQueue.length = 0;
    },
  };

  // ===================== 2. Four Decoupled Core Services (Safe No-Op Fallbacks!) =====================
  // Missing plugins NEVER crash the engine: every service degrades gracefully when no provider is loaded.
  const _assetMap = new Map();
  let _fallbackMesh = null;

  const Services = {
    // AssetService: look up uploaded GPU meshes by string ID, falling back to built-in placeholder cube!
    assets: {
      setFallback(gpuMesh) { _fallbackMesh = gpuMesh; },
      register(id, gpuMesh) { if (id && gpuMesh) _assetMap.set(id, gpuMesh); return gpuMesh; },
      has(id) { return _assetMap.has(id); },
      get(id) { return _assetMap.get(id) || _fallbackMesh; },
      list() { return Array.from(_assetMap.keys()); },
    },

    // PhysicsService: unified Newtonian impulse receiver (crates, biome props, rigidbodies, etc.)
    physics: {
      _impulseHandlers: [],
      registerImpulseHandler(fn) { if (typeof fn === 'function') this._impulseHandlers.push(fn); },
      applyImpulse(x, z, radius, impactForce, liftRatio = 0.45, mode = 'radial') {
        for (let i = 0; i < this._impulseHandlers.length; i++) {
          this._impulseHandlers[i](x, z, radius, impactForce, liftRatio, mode);
        }
      },
    },

    // ObstacleService: 2D XZ indestructible obstacle queries (safe no-op when obstacle plugin absent!)
    obstacles: {
      resolveCircle(x, z, rad, vx = 0, vz = 0, bounce = 0) {
        return { x, z, vx, vz, hit: false, obs: null, nx: 0, nz: 0 };
      },
      raycastSegment() { return null; },
      steerAround(x, z, moveX, moveZ, rad, biasSign = 1) {
        return { moveX, moveZ, avoiding: false, side: biasSign };
      },
      bind(impl) {
        if (impl.resolveCircle)  this.resolveCircle  = impl.resolveCircle;
        if (impl.raycastSegment) this.raycastSegment = impl.raycastSegment;
        if (impl.steerAround)    this.steerAround    = impl.steerAround;
      },
    },

    // CombatService: damage, projectile hit, cursor aim assist & chain targets (safe no-op when monsters absent!)
    combat: {
      onPlayerAttack() {},
      checkProjectileSegment() { return { hit: false, count: 0 }; },
      pickCursorMonsterXZ() { return null; },
      findChainTargets() { return []; },
      shockMonsterDirect() {},
      bind(impl) {
        if (!impl) return;
        if (impl.onPlayerAttack)         this.onPlayerAttack         = impl.onPlayerAttack.bind(impl);
        if (impl.checkProjectileSegment) this.checkProjectileSegment = impl.checkProjectileSegment.bind(impl);
        if (impl.pickCursorMonsterXZ)    this.pickCursorMonsterXZ    = impl.pickCursorMonsterXZ.bind(impl);
        if (impl.findChainTargets)       this.findChainTargets       = impl.findChainTargets.bind(impl);
        if (impl.shockMonsterDirect)     this.shockMonsterDirect     = impl.shockMonsterDirect.bind(impl);
      },
    },
  };

  // ===================== 3. Hot-Pluggable Plugin & Content Registry =====================
  const _plugins = [];
  const _pluginIds = new Set();
  const _weapons = new Map();
  const _skills = [];
  const _elements = [];
  const _vegAssets = [];
  let _host = null;

  const Registry = {
    plugins: _plugins,
    weapons: _weapons,
    skills: _skills,
    elements: _elements,
    vegAssets: _vegAssets,

    registerPlugin(plugin) {
      if (!plugin || !plugin.id || _pluginIds.has(plugin.id)) return;
      _pluginIds.add(plugin.id);
      _plugins.push(plugin);
      if (_host && typeof plugin.init === 'function') {
        plugin.init(_host);
      }
    },

    registerWeapon(def) { if (def && def.key) _weapons.set(def.key, def); },
    registerSkill(def) { if (def && def.type) _skills.push(def); },
    registerElement(def) { if (def && def.id) _elements.push(def); },
    registerVegAsset(def) { if (def && def.id) _vegAssets.push(def); },

    initAll(hostAPI) {
      _host = hostAPI;
      for (const p of _plugins) {
        if (typeof p.init === 'function') p.init(hostAPI);
      }
    },
    updateAll(dt, ctx) {
      for (let i = 0; i < _plugins.length; i++) {
        const p = _plugins[i];
        if (typeof p.update === 'function') p.update(dt, ctx);
      }
    },
    collectDrawsAll(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
      for (let i = 0; i < _plugins.length; i++) {
        const p = _plugins[i];
        if (typeof p.collectDraws === 'function') p.collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime);
      }
    },
    onChunkLoaded(slotId, cx, cz, seed) {
      for (let i = 0; i < _plugins.length; i++) _plugins[i].onChunkLoaded?.(slotId, cx, cz, seed);
    },
    onChunkUnloaded(slotId) {
      for (let i = 0; i < _plugins.length; i++) _plugins[i].onChunkUnloaded?.(slotId);
    },
    onWorldReset() {
      for (let i = 0; i < _plugins.length; i++) _plugins[i].onWorldReset?.();
    },
  };

  // ===================== 4. Zero-Build Optional Plugin Manifest Loader =====================
  // Loads script URLs in order; missing/deleted files are silently skipped so the game ALWAYS boots!
  let _readyPromise = Promise.resolve([]);
  const Manifest = {
    loaded: [],
    skipped: [],
    get ready() { return _readyPromise; },

    loadList(urls) {
      const list = Array.isArray(urls) ? urls : [];
      _readyPromise = (async () => {
        for (const url of list) {
          await new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = url;
            s.async = false;
            s.onload = () => { this.loaded.push(url); resolve(); };
            s.onerror = () => {
              this.skipped.push(url);
              console.info(`[HotPlug] Optional plugin skipped (missing): ${url}`);
              resolve();
            };
            document.head.appendChild(s);
          });
        }
        return this.loaded;
      })();
      return _readyPromise;
    },
  };

  WF.DataChannel = DataChannel;
  WF.Services = Services;
  WF.Registry = Registry;
  WF.Manifest = Manifest;
})();
