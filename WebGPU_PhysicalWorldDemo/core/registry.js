// core/registry.js — Micro-Kernel Plugin Registry, EventBus, Dual-Layer AssetService (builtin/custom),
// Behavior Registry, Niagara-Style GPU Data Channel & Core Services
// Pure zero-build browser script: enables 100% hot-pluggable weapons, skills, armor, monsters, props & assets!
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== 1. Lightweight Zero-Alloc EventBus =====================
  const _listeners = Object.create(null);
  const EventBus = {
    on(event, fn) {
      if (!event || typeof fn !== 'function') return;
      if (!_listeners[event]) _listeners[event] = [];
      _listeners[event].push(fn);
    },
    off(event, fn) {
      const arr = _listeners[event];
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    emit(event, payload) {
      const arr = _listeners[event];
      if (!arr || arr.length === 0) return;
      for (let i = 0; i < arr.length; i++) {
        arr[i](payload);
      }
    },
  };

  // ===================== 2. Niagara-Style GPU Data Channel (ActionChannel) =====================
  const MAX_ACTIONS = 64;
  const ACTION_FLOATS = 12;
  const _actionQueue = [];

  const DataChannel = {
    MAX_ACTIONS,
    ACTION_FLOATS,
    ACTION_BYTES: MAX_ACTIONS * ACTION_FLOATS * 4,

    pushAction(ev) {
      if (!ev || !ev.type) return;
      if (_actionQueue.length >= MAX_ACTIONS) return;
      _actionQueue.push(ev);
    },
    pushRemove(x, z, radius) { this.pushAction({ type: 1, x, z, radius }); },
    pushNatureRegrow(x, z, radius) { this.pushAction({ type: 2, x, z, radius }); },
    pushHealAll() { this.pushAction({ type: 3, x: 0, z: 0, radius: 0 }); },
    pushAttack(x, z, radius, dirX = 0, dirZ = 1, cosHalf = -1.1, dmgScale = 1.0, enchant = 0, force = 0) {
      this.pushAction({ type: 4, x, z, radius, dirX, dirZ, cosHalf, dmgScale, enchant, force });
    },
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
    clear() { _actionQueue.length = 0; },
  };

  // ===================== 3. Extensible Behavior Registry (Equipment & Skill Custom Logic) =====================
  // Users can add custom behaviors from assets/custom/ without touching core code!
  const _behaviors = Object.create(null);
  const Behaviors = {
    register(id, fn) {
      if (id && typeof fn === 'function') _behaviors[id] = fn;
    },
    has(id) { return !!_behaviors[id]; },
    run(id, ctx, params) {
      const fn = _behaviors[id];
      if (fn) fn(ctx, params || {});
    },
    list() { return Object.keys(_behaviors); },
  };

  // ===================== 4. Dual-Layer AssetService (assets/builtin/ + assets/custom/ Override!) =====================
  // Builtin assets form the safe baseline; Custom assets with the SAME ID override Builtin cleanly!
  const _assetMap = new Map();
  const _assetRaw = new Map();         // id -> { data: Float32Array, vertexCount } for live 3D UI preview!
  const _assetLayer = new Map();       // id -> 'builtin' | 'custom'
  const _factoryBuiltin = new Map();   // id -> () => { data, vertexCount }
  const _factoryCustom = new Map();    // id -> () => { data, vertexCount }
  let _fallbackMesh = null;
  let _uploadFn = null;

  const Services = {
    assets: {
      setFallback(gpuMesh) { _fallbackMesh = gpuMesh; },
      setUploader(uploadFn) { _uploadFn = uploadFn; },

      // Register procedural mesh factory into 'builtin' (default) or 'custom' (override) layer
      registerFactory(id, factoryFn, layer = 'builtin') {
        if (!id || typeof factoryFn !== 'function') return;
        if (layer === 'custom') _factoryCustom.set(id, factoryFn);
        else _factoryBuiltin.set(id, factoryFn);
        // If GPU uploader is already live (runtime hot-import!), upload immediately!
        if (_uploadFn && (layer === 'custom' || !_factoryCustom.has(id))) {
          const built = factoryFn();
          if (built && built.data) {
            _assetRaw.set(id, built);
            _assetMap.set(id, _uploadFn(built, `asset_${layer}_${id}`));
            _assetLayer.set(id, layer);
          }
        }
      },

      // Cleanly unregister a custom runtime-loaded Mod mesh (restoring builtin mesh if one existed!)
      unregister(id, layer = 'custom') {
        if (!id) return false;
        if (layer === 'custom') _factoryCustom.delete(id);
        else _factoryBuiltin.delete(id);
        if (layer === 'custom' && _factoryBuiltin.has(id) && _uploadFn) {
          const built = _factoryBuiltin.get(id)();
          if (built && built.data) {
            _assetRaw.set(id, built);
            _assetMap.set(id, _uploadFn(built, `asset_builtin_${id}`));
            _assetLayer.set(id, 'builtin');
          }
          return true;
        }
        _assetMap.delete(id);
        _assetRaw.delete(id);
        _assetLayer.delete(id);
        return true;
      },

      // Upload all queued builtin + custom mesh factories (custom overrides same-ID builtin!)
      uploadAllPending(uploadFn) {
        _uploadFn = uploadFn;
        for (const [id, fn] of _factoryBuiltin.entries()) {
          if (_factoryCustom.has(id)) continue; // Custom override wins!
          if (_assetMap.has(id)) continue;
          const built = fn();
          if (built && built.data) {
            _assetRaw.set(id, built);
            _assetMap.set(id, uploadFn(built, `asset_builtin_${id}`));
            _assetLayer.set(id, 'builtin');
          }
        }
        for (const [id, fn] of _factoryCustom.entries()) {
          const built = fn();
          if (built && built.data) {
            _assetRaw.set(id, built);
            _assetMap.set(id, uploadFn(built, `asset_custom_${id}`));
            _assetLayer.set(id, 'custom');
          }
        }
      },

      register(id, gpuMesh, layer = 'builtin', rawMesh = null) {
        if (!id || !gpuMesh) return gpuMesh;
        if (layer !== 'custom' && _assetLayer.get(id) === 'custom') return _assetMap.get(id);
        _assetMap.set(id, gpuMesh);
        if (rawMesh) _assetRaw.set(id, rawMesh);
        _assetLayer.set(id, layer);
        return gpuMesh;
      },
      has(id) { return _assetMap.has(id); },
      get(id) { return _assetMap.get(id) || _fallbackMesh; },
      getRaw(id) { return _assetRaw.get(id) || null; },
      getLayer(id) { return _assetLayer.get(id) || 'fallback'; },
      list() { return Array.from(_assetMap.keys()); },
      listCustom() {
        const res = [];
        for (const [k, v] of _assetLayer.entries()) if (v === 'custom') res.push(k);
        return res;
      },
    },

    // PhysicsService: unified Newtonian impulse receiver (crates, biome props, ragdolls, loot, etc.)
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

    // CombatService: damage, 2D XZ swept projectile hit, cursor aim assist & chain targets (safe no-op when monsters absent!)
    combat: {
      _attackListeners: [],
      _projectileListeners: [],
      _monsterOnPlayerAttack: null,
      _monsterCheckProjectileSegment: null,
      registerAttackListener(fn) { if (typeof fn === 'function') this._attackListeners.push(fn); },
      registerProjectileHitListener(fn) { if (typeof fn === 'function') this._projectileListeners.push(fn); },
      onPlayerAttack(payload) {
        if (this._monsterOnPlayerAttack) this._monsterOnPlayerAttack(payload);
        for (let i = 0; i < this._attackListeners.length; i++) {
          try { this._attackListeners[i](payload); } catch (_) {}
        }
      },
      checkProjectileSegment(params) {
        let best = null;
        if (this._monsterCheckProjectileSegment) {
          const mHit = this._monsterCheckProjectileSegment(params);
          if (mHit && mHit.hit) best = mHit;
        }
        // Also check all registered 2D XZ destructible landmarks / world-event cores!
        for (let i = 0; i < this._projectileListeners.length; i++) {
          try {
            const cHit = this._projectileListeners[i](params);
            if (cHit && cHit.hit) {
              if (!best) best = cHit;
              else if ((cHit.t !== undefined && best.t !== undefined) ? cHit.t < best.t : false) best = cHit;
            }
          } catch (_) {}
        }
        return best || { hit: false, count: 0 };
      },
      pickCursorMonsterXZ() { return null; },
      findChainTargets() { return []; },
      shockMonsterDirect() {},
      bind(impl) {
        if (!impl) return;
        if (impl.onPlayerAttack)         this._monsterOnPlayerAttack         = impl.onPlayerAttack.bind(impl);
        if (impl.checkProjectileSegment) this._monsterCheckProjectileSegment = impl.checkProjectileSegment.bind(impl);
        if (impl.pickCursorMonsterXZ)    this.pickCursorMonsterXZ            = impl.pickCursorMonsterXZ.bind(impl);
        if (impl.findChainTargets)       this.findChainTargets               = impl.findChainTargets.bind(impl);
        if (impl.shockMonsterDirect)     this.shockMonsterDirect             = impl.shockMonsterDirect.bind(impl);
      },
    },
  };

  // ===================== 5. Hot-Pluggable Plugin & Content Registry =====================
  const _plugins = [];
  const _pluginIds = new Set();
  const _customItems = [];
  const _customSkills = [];
  const _customElements = [];
  let _host = null;

  const Registry = {
    plugins: _plugins,
    customItems: _customItems,
    customSkills: _customSkills,
    customElements: _customElements,

    registerPlugin(plugin) {
      if (!plugin || !plugin.id || _pluginIds.has(plugin.id)) return;
      _pluginIds.add(plugin.id);
      _plugins.push(plugin);
      if (_host && typeof plugin.init === 'function') plugin.init(_host);
    },

    // Content registration queues (can be called before OR after plugins load!)
    registerItem(def) {
      if (!def || !def.id) return;
      _customItems.push(def);
      if (WF.Equipment?.registerTemplate) WF.Equipment.registerTemplate(def);
    },
    registerSkill(def) {
      if (!def || !def.type) return;
      _customSkills.push(def);
      if (WF.Skills?.registerSkill) WF.Skills.registerSkill(def);
    },
    registerElement(def) {
      if (!def || !def.id) return;
      _customElements.push(def);
      if (WF.Skills?.registerElement) WF.Skills.registerElement(def);
    },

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
    renderHudLabelsAll(cam) {
      for (let i = 0; i < _plugins.length; i++) {
        const p = _plugins[i];
        if (typeof p.renderHudLabels === 'function') p.renderHudLabels(cam);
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

  // ===================== 6. Zero-Build Optional Plugin & Custom Pack Manifest Loader =====================
  let _readyPromise = Promise.resolve([]);

  function _loadScript(url) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = false;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  const Manifest = {
    loaded: [],
    skipped: [],
    customPacksLoaded: [],
    get ready() { return _readyPromise; },

    loadList(urls, customManifestUrl = 'assets/custom/manifest.json') {
      const list = Array.isArray(urls) ? urls : [];
      _readyPromise = (async () => {
        for (const url of list) {
          const ok = await _loadScript(url);
          if (ok) this.loaded.push(url);
          else {
            this.skipped.push(url);
            console.info(`[HotPlug] Optional plugin skipped (missing): ${url}`);
          }
        }
        // Optionally fetch user-authored JSON content manifest from assets/custom/manifest.json (HTTP/GitHub Pages!)
        if (customManifestUrl && location.protocol !== 'file:') {
          try {
            const resp = await fetch(customManifestUrl, { cache: 'no-cache' });
            if (resp.ok) {
              const cfg = await resp.json();
              if (Array.isArray(cfg.scripts)) {
                for (const sc of cfg.scripts) {
                  const ok = await _loadScript(sc);
                  if (ok) this.customPacksLoaded.push(sc);
                }
              }
              if (Array.isArray(cfg.packs)) {
                for (const pkUrl of cfg.packs) {
                  try {
                    const pr = await fetch(pkUrl, { cache: 'no-cache' });
                    if (pr.ok) {
                      const pk = await pr.json();
                      this.applyJsonPack(pk, pkUrl);
                    }
                  } catch (_) {}
                }
              }
            }
          } catch (_) {
            // Silently ignore if user hasn't created assets/custom/manifest.json
          }
        }
        return this.loaded;
      })();
      return _readyPromise;
    },

    // Hot-apply a declarative JSON pack (items, skills, elements) at startup OR runtime without reloading!
    applyJsonPack(pack, label = 'custom-json') {
      if (!pack || typeof pack !== 'object') return { items: 0, skills: 0, elements: 0 };
      let nItems = 0, nSkills = 0, nElems = 0;
      if (Array.isArray(pack.items)) {
        for (const it of pack.items) { Registry.registerItem(it); nItems++; }
      }
      if (Array.isArray(pack.elements)) {
        for (const el of pack.elements) { Registry.registerElement(el); nElems++; }
      }
      if (Array.isArray(pack.skills)) {
        for (const sk of pack.skills) { Registry.registerSkill(sk); nSkills++; }
      }
      this.customPacksLoaded.push(label);
      console.info(`[CustomPack] Applied "${label}": +${nItems} items, +${nElems} elements, +${nSkills} skills`);
      EventBus.emit('content:updated', { label, nItems, nSkills, nElems });
      return { items: nItems, skills: nSkills, elements: nElems };
    },
  };

  WF.EventBus = EventBus;
  WF.DataChannel = DataChannel;
  WF.Behaviors = Behaviors;
  WF.Services = Services;
  WF.Registry = Registry;
  WF.Manifest = Manifest;
})();
