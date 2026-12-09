// app.js — WebGPU Engine, Wind & Vegetation Simulation, Hero + 10 Skills, Interactive 3D Objects & UI
(async function () {
  const WF = window.WF;
  if (WF.Manifest && WF.Manifest.ready) {
    await WF.Manifest.ready; // Wait for all hot-pluggable manifest plugins to load (missing ones skip cleanly!)
  }
  const C = WF.CONST;
  const M = WF.Math;

  // ===================== UI Error Helper =====================
  function showError(msg) {
    const ov = document.getElementById('error-overlay');
    const pre = document.getElementById('error-msg');
    if (pre) pre.textContent = String(msg);
    if (ov) ov.classList.add('show');
  }

  let toastTimer = null;
  function showToast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  // ===================== Hot-Pluggable Skills & Weapons Bridges (Zero Crash When Deleted!) =====================
  const HAS_SKILLS  = !!WF.Skills;
  const HAS_WEAPONS = !!WF.Weapons;
  const HAS_PROPS   = !!WF.Props;
  const SKILLS         = WF.Skills?.list          || [];
  const DEFAULT_SKILLS = WF.Skills?.defaults      || [];
  const SKILL_ELEMENTS = WF.Skills?.elements      || [];
  const DOWNPOUR_NAMES = WF.Skills?.downpourNames || {};
  const WEAPONS        = WF.Weapons?.catalog      || {};
  const WEAPON_KEYS    = WF.Weapons?.keys         || [];
  const ENCHANTS       = WF.Weapons?.enchants     || [{ id: 0, name: "无附魔", icon: "✨", rgb: [0.95, 0.92, 0.68], hex: "#ffe89c", heat: 0, frost: 0, windMul: 1.0, cKind: -1 }];
  function getActiveWeaponMod(wpn) {
    if (!HAS_WEAPONS) return { id: "none", name: "徒手", desc: "", chargeName: "无", chargeDesc: "" };
    return WF.Weapons.getActiveMod(state, wpn);
  }

  const WEATHERS = [
    { id: 0, name: '晴朗', icon: '☀️' },
    { id: 1, name: '下雨', icon: '🌧️' },
    { id: 2, name: '下雪', icon: '🌨️' },
    { id: 3, name: '结冰', icon: '🧊' },
    { id: 4, name: '燃烧', icon: '🔥' },
    { id: 5, name: '雷雨', icon: '⛈️' },
  ];

  const MATERIAL_LABELS = {
    wood:    '🪵 木材 (可燃 · 下雨受潮)',
    stone:   '🪨 石材 (防火 · 沉重)',
    metal:   '⚙️ 金属 (防火 · 导热发红 · 冰面打滑)',
    ice:     '❄️ 寒冰 (受热融化 · 下雪变大)',
    organic: '🍄 有机孢子 (可燃 · 高弹 · 雨中活跃)',
  };

  // ===================== WebGPU Initialization =====================
  if (!navigator.gpu) {
    showError('navigator.gpu 不存在：请使用支持 WebGPU 的 Chrome/Edge，并通过 http://localhost 或支持的安全上下文打开。');
    return;
  }

  let adapter, device;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('未能获取到可用的 GPU Adapter。');
    device = await adapter.requestDevice();
  } catch (err) {
    showError(err.message || err);
    return;
  }

  device.lost.then((info) => {
    showError(`WebGPU 设备丢失: ${info.message || info.reason}`);
  });

  // Display GPU adapter info if available
  try {
    const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : null);
    if (info) {
      const label = info.description || info.device || info.vendor || 'WebGPU GPU';
      document.getElementById('gpu-name').textContent = label.slice(0, 26);
    }
  } catch (_) {}

  const canvas = document.getElementById('gpu-canvas');
  const ctx = canvas.getContext('webgpu');
  const canvasFormat = navigator.gpu.getPreferredCanvasFormat();
  const SAMPLE_COUNT = 4;

  function configureCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    ctx.configure({
      device,
      format: canvasFormat,
      alphaMode: 'opaque',
    });
  }
  configureCanvas();

  let msaaColorTex = null;
  let depthTex = null;
  function recreateScreenTargets() {
    if (msaaColorTex) msaaColorTex.destroy();
    if (depthTex) depthTex.destroy();
    msaaColorTex = device.createTexture({
      size: [canvas.width, canvas.height],
      sampleCount: SAMPLE_COUNT,
      format: canvasFormat,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    depthTex = device.createTexture({
      size: [canvas.width, canvas.height],
      sampleCount: SAMPLE_COUNT,
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
  }
  recreateScreenTargets();

  window.addEventListener('resize', () => {
    configureCanvas();
    recreateScreenTargets();
  });

  // ===================== Shader Modules with Validation =====================
  async function compileShader(label, code) {
    const mod = device.createShaderModule({ label, code });
    if (mod.getCompilationInfo) {
      const info = await mod.getCompilationInfo();
      const errs = info.messages.filter((m) => m.type === 'error');
      if (errs.length > 0) {
        const text = errs.map((e) => `${label}:${e.lineNum}:${e.linePos} ${e.message}`).join('\n');
        throw new Error(text);
      }
    }
    return mod;
  }

  let smWindSim, smVegSim, smVegCull, smParticleSim, smLogSim, smVegRender, smLogRender, smTerrain, smProp, smParticleRender;
  try {
    [smWindSim, smVegSim, smVegCull, smParticleSim, smLogSim, smVegRender, smLogRender, smTerrain, smProp, smParticleRender] = await Promise.all([
      compileShader('wind_sim', WF.Shaders.WIND_SIM_WGSL),
      compileShader('veg_sim', WF.Shaders.VEG_SIM_WGSL),
      compileShader('veg_cull', WF.Shaders.VEG_CULL_WGSL),
      compileShader('particle_sim', WF.Shaders.PARTICLE_SIM_WGSL),
      compileShader('log_sim', WF.Shaders.LOG_SIM_WGSL),
      compileShader('veg_render', WF.Shaders.VEG_RENDER_WGSL),
      compileShader('log_render', WF.Shaders.LOG_RENDER_WGSL),
      compileShader('terrain_render', WF.Shaders.TERRAIN_WGSL),
      compileShader('prop_render', WF.Shaders.PROP_WGSL),
      compileShader('particle_render', WF.Shaders.PARTICLE_RENDER_WGSL),
    ]);
  } catch (err) {
    showError('WGSL 着色器编译失败:\n' + err.message);
    return;
  }

  // ===================== Upload Procedural LowPoly Meshes =====================
  function uploadMesh(meshObj, label) {
    const buf = device.createBuffer({
      label,
      size: meshObj.data.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buf, 0, meshObj.data);
    return { buffer: buf, vertexCount: meshObj.vertexCount };
  }

  // Hot-Pluggable Niagara GPU Vegetation Assets (empty cleanly if plugins/veg-assets.js is deleted!)
  const HAS_VEG_ASSETS = !!(WF.VegAssets && WF.VegAssets.list.length > 0);
  const vegAssetDefs = HAS_VEG_ASSETS ? WF.VegAssets.list : [];
  const vegMeshes = vegAssetDefs.map((va) => {
    const m = uploadMesh(va.meshFactory(), `mesh_veg_${va.id}`);
    WF.Services.assets.register(`veg:${va.id}`, m);
    return m;
  });

  const terrainMesh = uploadMesh(WF.Meshes.createTerrainMesh(42), 'mesh_terrain');
  const heroMesh = uploadMesh(WF.Meshes.createHeroMesh(), 'mesh_hero');
  const weaponMeshes = {
    sword:      uploadMesh(WF.Meshes.createSwordMesh(),    'mesh_wpn_sword'),
    axe:        uploadMesh(WF.Meshes.createAxeMesh(),      'mesh_wpn_axe'),
    spear:      uploadMesh(WF.Meshes.createSpearMesh(),    'mesh_wpn_spear'),
    staff:      uploadMesh(WF.Meshes.createStaffMesh(),    'mesh_wpn_staff'),
    dualblades: uploadMesh(WF.Meshes.createDaggerMesh(),   'mesh_wpn_dagger'),
    crossbow:   uploadMesh(WF.Meshes.createCrossbowMesh(), 'mesh_wpn_crossbow'),
    gun:        uploadMesh(WF.Meshes.createGunMesh(),      'mesh_wpn_gun'),
  };
  const boltMesh = uploadMesh(WF.Meshes.createBoltMesh(), 'mesh_bolt');
  const meteorMesh = uploadMesh(WF.Meshes.createMeteorMesh(), 'mesh_meteor');
  const woodLogMesh = uploadMesh(WF.Meshes.createWoodLogMesh(), 'mesh_wood_log');
  if (HAS_PROPS) {
    WF.Props.registerMeshes(uploadMesh);
  }
  const tornadoVfxMesh = uploadMesh(WF.Meshes.createTornadoFunnelMesh(), 'mesh_vfx_tornado');
  const shockRingVfxMesh = uploadMesh(WF.Meshes.createShockRingMesh(), 'mesh_vfx_ring');
  const windConeVfxMesh = uploadMesh(WF.Meshes.createWindConeMesh(), 'mesh_vfx_cone');
  const slashArcVfxMesh = uploadMesh(WF.Meshes.createSlashArcMesh(), 'mesh_vfx_slash');
  const lightningBoltMesh = uploadMesh(WF.Meshes.createLightningBoltMesh(), 'mesh_vfx_lbolt');
  const lightningArcMesh  = uploadMesh(WF.Meshes.createLightningArcMesh(),  'mesh_vfx_larc');

  // ===================== Simulation & Render GPU Buffers =====================
  const simUniformBuf = device.createBuffer({
    size: 144, // 9 x vec4<f32>
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const renderUniformBuf = device.createBuffer({
    size: 336, // 84 floats: viewProj, lightViewProj, cam, sunDir, flags, cursor, extra, weatherWeights, sunColor, skyAmbient, groundAmbient, fogColor
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  // Ping-pong Local Wind & Element Field (128x128 vec4<f32> = 262,144 bytes)
  const windFieldByteSize = C.WIND_GRID * C.WIND_GRID * 16;
  const windFieldA = device.createBuffer({
    size: windFieldByteSize,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const windFieldB = device.createBuffer({
    size: windFieldByteSize,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const fireSpreadBuf = device.createBuffer({
    size: C.WIND_GRID * C.WIND_GRID * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  // Ping-pong Local Snow Accumulation Field (128x128 f32 = 65,536 bytes — separates Snow from Ice Freeze!)
  const snowFieldByteSize = C.WIND_GRID * C.WIND_GRID * 4;
  const snowFieldA = device.createBuffer({
    size: snowFieldByteSize,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const snowFieldB = device.createBuffer({
    size: snowFieldByteSize,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });

  // Wind Emitter Storage Buffer
  const emitterBuf = device.createBuffer({
    size: C.MAX_EMITTERS * 64,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });

  // Unified Vegetation Storage Buffer (180,224 x 64 bytes = ~11.5 MB)
  const vegBuf = device.createBuffer({
    size: C.TOTAL_VEG_CAPACITY * 64,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });

  // Atomic Ecosystem Stats Buffer + Persistent Ring-Buffer Cursors ([4]=debrisHead, [5]=logHead)
  const statsBuf = device.createBuffer({
    size: 32,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
  });
  const statsReadBuf = device.createBuffer({
    size: 32,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  const zeroStats = new Uint32Array(4); // Only reset [0..3] per frame; keep [4..5] ring cursors persistent!

  // GPU Physical 3D Rolling Wood Logs Storage Buffer (512 x 64 bytes)
  const logsBuf = device.createBuffer({
    size: C.LOG_COUNT * 64,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });

  // Niagara-Style GPU Data Channel: ActionChannel (64 concurrent spatial actions/frame x 48 bytes = 3,072 bytes)
  const actionChannelBuf = device.createBuffer({
    size: WF.DataChannel.ACTION_BYTES,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const actionChannelCPU = new Float32Array(WF.DataChannel.MAX_ACTIONS * WF.DataChannel.ACTION_FLOATS);

  // Niagara-Style Data-Driven GPU Vegetation AssetPhysicsTable + Frustum Cull & Indirect Draw Buffers!
  const MAX_VEG_ASSETS = WF.VegAssets ? WF.VegAssets.MAX_ASSETS : 32;
  const assetTableBuf = device.createBuffer({
    size: MAX_VEG_ASSETS * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  if (HAS_VEG_ASSETS) {
    device.queue.writeBuffer(assetTableBuf, 0, WF.VegAssets.packPhysicsTable());
  }

  // 256-byte-aligned per-asset visible index slices (works universally on WebGPU Core Spec with firstInstance=0!)
  const vegAssetOffsetsCPU = new Uint32Array(MAX_VEG_ASSETS);
  const vegAssetCaps = new Uint32Array(MAX_VEG_ASSETS);
  let totalVisSlots = 64; // Minimum non-zero buffer even when veg-assets.js is deleted
  if (HAS_VEG_ASSETS) {
    totalVisSlots = 0;
    for (let s = 0; s < vegAssetDefs.length; s++) {
      const rawCap = (C.SPECIES_CAPS[s] || 64) * C.CHUNK_COUNT;
      const alignedCap = Math.ceil(rawCap / 64) * 64; // 64 u32 = 256 bytes alignment
      vegAssetOffsetsCPU[s] = totalVisSlots;
      vegAssetCaps[s] = alignedCap;
      totalVisSlots += alignedCap;
    }
  }
  const vegAssetOffsetsBuf = device.createBuffer({
    size: MAX_VEG_ASSETS * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(vegAssetOffsetsBuf, 0, vegAssetOffsetsCPU);

  const vegVisibleIdxBuf = device.createBuffer({
    size: totalVisSlots * 4,
    usage: GPUBufferUsage.STORAGE,
  });
  const vegIndirectBuf = device.createBuffer({
    size: MAX_VEG_ASSETS * 16,
    usage: GPUBufferUsage.INDIRECT | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const vegIndirectResetCPU = new Uint32Array(MAX_VEG_ASSETS * 4);
  for (let s = 0; s < vegAssetDefs.length; s++) {
    vegIndirectResetCPU[s * 4 + 0] = vegMeshes[s].vertexCount;
    vegIndirectResetCPU[s * 4 + 1] = 0; // instanceCount atomically filled by cs_veg_cull!
    vegIndirectResetCPU[s * 4 + 2] = 0;
    vegIndirectResetCPU[s * 4 + 3] = 0; // firstInstance = 0 (100% core spec!)
  }
  const vegCullUniformBuf = device.createBuffer({
    size: 112, // 6 x vec4<f32> planes + vec4<u32> meta
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const vegCullUniformCPU = new ArrayBuffer(112);
  const vegCullFloat = new Float32Array(vegCullUniformCPU);
  const vegCullUint  = new Uint32Array(vegCullUniformCPU);

  // Built-in placeholder fallback mesh for AssetService (ensures missing asset plugins NEVER crash rendering!)
  {
    const fb = new WF.MeshBuilder();
    fb.addBox(0, 0.5, 0, 0.5, 0.5, 0.5, [0.75, 0.78, 0.85], 0, 0, 0.0);
    WF.Services.assets.setFallback(uploadMesh(fb.build(), 'mesh_fallback_placeholder'));
  }

  // GPU Particles Storage Buffer (28,672 x 48 bytes)
  const particleBuf = device.createBuffer({
    size: C.PARTICLE_COUNT * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  function initParticles(centerX = 0, centerZ = 0) {
    const pData = new Float32Array(C.PARTICLE_COUNT * 12);
    const rng = WF.mulberry32(9001);
    const ambientLimit = 18432;
    const elemLimit = 24576;
    for (let i = 0; i < C.PARTICLE_COUNT; i++) {
      const b = i * 12;
      if (i < elemLimit) {
        const x = centerX + (rng() - 0.5) * 72;
        const z = centerZ + (rng() - 0.5) * 72;
        const y = WF.terrainHeight(x, z) + 0.45 + rng() * 8.0;
        pData[b + 0] = x; pData[b + 1] = y; pData[b + 2] = z;
        pData[b + 3] = i < ambientLimit ? (0.4 + rng() * 8.0) : rng() * 0.5;
        pData[b + 7] = i < ambientLimit ? 0.04 : 0.0;
        pData[b + 8] = 0.94; pData[b + 9] = 0.88; pData[b + 10] = 0.70;
        pData[b + 11] = 0.0;
      } else {
        // Chop/mow debris slice [24576..28671] starts empty until player slashes grass/trees!
        pData[b + 3] = 0.0;
        pData[b + 7] = 0.0;
      }
    }
    device.queue.writeBuffer(particleBuf, 0, pData);
  }
  initParticles(0, 0);

  // Dynamic Uniform Buffer for Hero + 3D Props + Biome Props + Optional Monsters & Ragdolls (768 slots x 256 bytes)
  const MAX_PROP_SLOTS = 768;
  const PROP_STRIDE = 256;
  const propUniformBuf = device.createBuffer({
    size: MAX_PROP_SLOTS * PROP_STRIDE,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const propUploadArray = new Float32Array((MAX_PROP_SLOTS * PROP_STRIDE) / 4);

  // Shadow Map Texture & Comparison Sampler (1024 x 1024 depth32float)
  const SHADOW_SIZE = 1024;
  const shadowTex = device.createTexture({
    size: [SHADOW_SIZE, SHADOW_SIZE],
    format: 'depth32float',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const shadowTexView = shadowTex.createView();
  const shadowSampler = device.createSampler({
    compare: 'less',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  // ===================== Pipelines & Bind Groups =====================
  const vertexLayout = {
    arrayStride: 48,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },  // pos
      { shaderLocation: 1, offset: 12, format: 'float32x3' }, // normal
      { shaderLocation: 2, offset: 24, format: 'float32x3' }, // color
      { shaderLocation: 3, offset: 36, format: 'float32x3' }, // bendWeight, partMask, pad
    ],
  };

  // Compute Pipelines
  const windSimPipe = device.createComputePipeline({
    layout: 'auto',
    compute: { module: smWindSim, entryPoint: 'cs_wind_sim' },
  });
  const vegSimPipe = device.createComputePipeline({
    layout: 'auto',
    compute: { module: smVegSim, entryPoint: 'cs_veg_sim' },
  });
  const vegCullPipe = device.createComputePipeline({
    layout: 'auto',
    compute: { module: smVegCull, entryPoint: 'cs_veg_cull' },
  });
  const particleSimPipe = device.createComputePipeline({
    layout: 'auto',
    compute: { module: smParticleSim, entryPoint: 'cs_particle_sim' },
  });
  const logSimPipe = device.createComputePipeline({
    layout: 'auto',
    compute: { module: smLogSim, entryPoint: 'cs_log_sim' },
  });

  // Render Pipelines
  const vegShadowPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smVegRender, entryPoint: 'vs_veg_shadow', buffers: [vertexLayout] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
  });
  const logShadowPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smLogRender, entryPoint: 'vs_log_shadow', buffers: [vertexLayout] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
  });
  const logRenderPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smLogRender, entryPoint: 'vs_log_main', buffers: [vertexLayout] },
    fragment: { module: smLogRender, entryPoint: 'fs_log_main', targets: [{ format: canvasFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  const propShadowBGL0 = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }],
  });
  const propDynamicBGL1 = device.createBindGroupLayout({
    entries: [{
      binding: 0,
      visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 128 },
    }],
  });
  const propMainBGL0 = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
  });

  const propShadowPipe = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [propShadowBGL0, propDynamicBGL1] }),
    vertex: { module: smProp, entryPoint: 'vs_prop_shadow', buffers: [vertexLayout] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
  });

  const terrainPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smTerrain, entryPoint: 'vs_terrain', buffers: [vertexLayout] },
    fragment: { module: smTerrain, entryPoint: 'fs_terrain', targets: [{ format: canvasFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  const vegTreesPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smVegRender, entryPoint: 'vs_veg_main', buffers: [vertexLayout] },
    fragment: { module: smVegRender, entryPoint: 'fs_veg_main', targets: [{ format: canvasFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  // Double-sided grass pipeline so blades are visible from every angle
  const vegGrassPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smVegRender, entryPoint: 'vs_veg_main', buffers: [vertexLayout] },
    fragment: { module: smVegRender, entryPoint: 'fs_veg_main', targets: [{ format: canvasFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  const propMainPipe = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [propMainBGL0, propDynamicBGL1] }),
    vertex: { module: smProp, entryPoint: 'vs_prop', buffers: [vertexLayout] },
    fragment: { module: smProp, entryPoint: 'fs_prop', targets: [{ format: canvasFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  const vfxPipe = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [propMainBGL0, propDynamicBGL1] }),
    vertex: { module: smProp, entryPoint: 'vs_prop', buffers: [vertexLayout] },
    fragment: {
      module: smProp,
      entryPoint: 'fs_vfx',
      targets: [{
        format: canvasFormat,
        blend: {
          color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
        },
      }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  const particlePipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: smParticleRender, entryPoint: 'vs_particle' },
    fragment: {
      module: smParticleRender,
      entryPoint: 'fs_particle',
      targets: [{
        format: canvasFormat,
        blend: {
          color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
        },
      }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
    multisample: { count: SAMPLE_COUNT },
  });

  // Pre-create Ping-Pong Bind Groups (zero per-frame allocations!)
  const windSimBG_AB = device.createBindGroup({
    layout: windSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldA } },
      { binding: 2, resource: { buffer: windFieldB } },
      { binding: 3, resource: { buffer: emitterBuf } },
      { binding: 4, resource: { buffer: fireSpreadBuf } },
      { binding: 5, resource: { buffer: snowFieldA } },
      { binding: 6, resource: { buffer: snowFieldB } },
    ],
  });
  const windSimBG_BA = device.createBindGroup({
    layout: windSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldB } },
      { binding: 2, resource: { buffer: windFieldA } },
      { binding: 3, resource: { buffer: emitterBuf } },
      { binding: 4, resource: { buffer: fireSpreadBuf } },
      { binding: 5, resource: { buffer: snowFieldB } },
      { binding: 6, resource: { buffer: snowFieldA } },
    ],
  });

  const vegSimBG_A = device.createBindGroup({
    layout: vegSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldA } },
      { binding: 2, resource: { buffer: vegBuf } },
      { binding: 3, resource: { buffer: fireSpreadBuf } },
      { binding: 4, resource: { buffer: statsBuf } },
      { binding: 5, resource: { buffer: particleBuf } },
      { binding: 6, resource: { buffer: logsBuf } },
      { binding: 7, resource: { buffer: actionChannelBuf } },
      { binding: 8, resource: { buffer: assetTableBuf } },
    ],
  });
  const vegSimBG_B = device.createBindGroup({
    layout: vegSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldB } },
      { binding: 2, resource: { buffer: vegBuf } },
      { binding: 3, resource: { buffer: fireSpreadBuf } },
      { binding: 4, resource: { buffer: statsBuf } },
      { binding: 5, resource: { buffer: particleBuf } },
      { binding: 6, resource: { buffer: logsBuf } },
      { binding: 7, resource: { buffer: actionChannelBuf } },
      { binding: 8, resource: { buffer: assetTableBuf } },
    ],
  });
  const vegCullBG = device.createBindGroup({
    layout: vegCullPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: vegCullUniformBuf } },
      { binding: 1, resource: { buffer: vegBuf } },
      { binding: 2, resource: { buffer: assetTableBuf } },
      { binding: 3, resource: { buffer: vegAssetOffsetsBuf } },
      { binding: 4, resource: { buffer: vegIndirectBuf } },
      { binding: 5, resource: { buffer: vegVisibleIdxBuf } },
    ],
  });

  const logSimBG_A = device.createBindGroup({
    layout: logSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldA } },
      { binding: 2, resource: { buffer: logsBuf } },
      { binding: 3, resource: { buffer: fireSpreadBuf } },
      { binding: 4, resource: { buffer: particleBuf } },
      { binding: 5, resource: { buffer: statsBuf } },
    ],
  });
  const logSimBG_B = device.createBindGroup({
    layout: logSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldB } },
      { binding: 2, resource: { buffer: logsBuf } },
      { binding: 3, resource: { buffer: fireSpreadBuf } },
      { binding: 4, resource: { buffer: particleBuf } },
      { binding: 5, resource: { buffer: statsBuf } },
    ],
  });

  const logRenderBG = device.createBindGroup({
    layout: logRenderPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: logsBuf } },
      { binding: 2, resource: shadowTexView },
      { binding: 3, resource: shadowSampler },
    ],
  });
  const logShadowBG = device.createBindGroup({
    layout: logShadowPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: logsBuf } },
    ],
  });

  const particleSimBG_A = device.createBindGroup({
    layout: particleSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldA } },
      { binding: 2, resource: { buffer: emitterBuf } },
      { binding: 3, resource: { buffer: particleBuf } },
    ],
  });
  const particleSimBG_B = device.createBindGroup({
    layout: particleSimPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: simUniformBuf } },
      { binding: 1, resource: { buffer: windFieldB } },
      { binding: 2, resource: { buffer: emitterBuf } },
      { binding: 3, resource: { buffer: particleBuf } },
    ],
  });

  const terrainBG_A = device.createBindGroup({
    layout: terrainPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: windFieldA } },
      { binding: 2, resource: shadowTexView },
      { binding: 3, resource: shadowSampler },
      { binding: 4, resource: { buffer: snowFieldA } },
    ],
  });
  const terrainBG_B = device.createBindGroup({
    layout: terrainPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: windFieldB } },
      { binding: 2, resource: shadowTexView },
      { binding: 3, resource: shadowSampler },
      { binding: 4, resource: { buffer: snowFieldB } },
    ],
  });

  // Per-Asset Niagara Indirect Mesh Renderers (each asset gets 1 drawIndirect call & its own 256B-aligned visible index slice!)
  const vegRenderers = vegAssetDefs.map((va, s) => {
    const pipe = va.doubleSided ? vegGrassPipe : vegTreesPipe;
    const visSlice = { buffer: vegVisibleIdxBuf, offset: vegAssetOffsetsCPU[s] * 4, size: vegAssetCaps[s] * 4 };
    return {
      sp: s,
      def: va,
      pipe,
      mesh: vegMeshes[s],
      bgA: device.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: renderUniformBuf } },
          { binding: 1, resource: { buffer: vegBuf } },
          { binding: 2, resource: shadowTexView },
          { binding: 3, resource: shadowSampler },
          { binding: 4, resource: { buffer: snowFieldA } },
          { binding: 5, resource: visSlice },
        ],
      }),
      bgB: device.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: renderUniformBuf } },
          { binding: 1, resource: { buffer: vegBuf } },
          { binding: 2, resource: shadowTexView },
          { binding: 3, resource: shadowSampler },
          { binding: 4, resource: { buffer: snowFieldB } },
          { binding: 5, resource: visSlice },
        ],
      }),
    };
  });
  if (!HAS_VEG_ASSETS) {
    document.getElementById('win-veg')?.classList.add('hidden');
    document.querySelector('[data-win-toggle="win-veg"]')?.setAttribute('style', 'display:none');
    document.querySelector('[data-mode="add"]')?.setAttribute('style', 'display:none');
    document.querySelector('[data-mode="remove"]')?.setAttribute('style', 'display:none');
  }
  const vegShadowBG = device.createBindGroup({
    layout: vegShadowPipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: vegBuf } },
    ],
  });

  const propMainBG0 = device.createBindGroup({
    layout: propMainBGL0,
    entries: [{ binding: 0, resource: { buffer: renderUniformBuf } }],
  });
  const propShadowBG0 = device.createBindGroup({
    layout: propShadowBGL0,
    entries: [{ binding: 0, resource: { buffer: renderUniformBuf } }],
  });
  const propDynamicBG1 = device.createBindGroup({
    layout: propDynamicBGL1,
    entries: [{ binding: 0, resource: { buffer: propUniformBuf, offset: 0, size: 128 } }],
  });

  const particleRenderBG = device.createBindGroup({
    layout: particlePipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: renderUniformBuf } },
      { binding: 1, resource: { buffer: particleBuf } },
    ],
  });

  // ===================== Infinite Streaming PCG World & Explicit Old-Chunk Unloading =====================
  // Active load radius = 2 chunks -> 5x5 = 25 chunks (150m x 150m, covers viewport + 128m local wind!)
  // Explicit unload radius = 3 chunks -> any chunk with max(|cx-heroCX|, |cz-heroCZ|) > 3 is automatically
  // unloaded (CPU metadata cleared & GPU slot zeroed so compute & render skip it completely, preventing lag!)
  const CHUNK_LOAD_RADIUS = 2;
  const CHUNK_UNLOAD_RADIUS = 3;

  let worldSeed = 42;
  const chunkCounts = Array.from({ length: C.CHUNK_COUNT }, () => new Array(C.SPECIES_COUNT).fill(0));
  const chunkBounds = new Array(C.CHUNK_COUNT).fill(null);
  const chunkProps  = Array.from({ length: C.CHUNK_COUNT }, () => []);
  let totalVegCount = 0;
  let activeChunkCount = 0;
  let unloadedChunkTotal = 0;
  const singleChunkScratch = new Float32Array(C.CHUNK_STRIDE * C.VEG_FLOATS);
  const zeroChunkScratch = new Float32Array(C.CHUNK_STRIDE * C.VEG_FLOATS);

  function unloadChunkSlot(slotId) {
    if (!chunkBounds[slotId]) return false;
    let oldSum = 0;
    for (let s = 0; s < C.SPECIES_COUNT; s++) {
      oldSum += chunkCounts[slotId][s];
      chunkCounts[slotId][s] = 0;
    }
    chunkBounds[slotId] = null;
    chunkProps[slotId] = [];
    totalVegCount = Math.max(0, totalVegCount - oldSum);
    activeChunkCount = Math.max(0, activeChunkCount - 1);
    unloadedChunkTotal++;
    // Zero GPU buffer slice so cs_veg_sim immediately skips all unloaded slots (base.w == 0)
    device.queue.writeBuffer(vegBuf, slotId * C.CHUNK_STRIDE * 64, zeroChunkScratch);
    WF.Monsters?.onChunkUnloaded?.(slotId);
    return true;
  }

  function loadChunkIntoSlot(cx, cz) {
    const slotId = WF.chunkSlotId(cx, cz);
    const cur = chunkBounds[slotId];
    if (cur && cur.cx === cx && cur.cz === cz) return false;
    if (cur) {
      let oldSum = 0;
      for (let s = 0; s < C.SPECIES_COUNT; s++) oldSum += chunkCounts[slotId][s];
      totalVegCount = Math.max(0, totalVegCount - oldSum);
      unloadedChunkTotal++;
    } else {
      activeChunkCount++;
    }
    const res = WF.Meshes.generateChunkData(cx, cz, worldSeed, singleChunkScratch, 0);
    if (HAS_VEG_ASSETS) {
      device.queue.writeBuffer(vegBuf, slotId * C.CHUNK_STRIDE * 64, singleChunkScratch);
      chunkCounts[slotId] = res.counts;
      for (let s = 0; s < C.SPECIES_COUNT; s++) totalVegCount += res.counts[s];
    } else {
      chunkCounts[slotId] = new Array(C.SPECIES_COUNT).fill(0);
    }
    chunkBounds[slotId] = res.bounds;
    chunkProps[slotId]  = HAS_PROPS ? (res.props || []) : [];
    WF.Monsters?.onChunkLoaded?.(slotId, cx, cz, worldSeed);
    WF.Registry.onChunkLoaded(slotId, cx, cz, worldSeed);
    return true;
  }

  function loadPCGWorld(seed, centerCX = 0, centerCZ = 0, resetUnloadStat = false) {
    worldSeed = seed;
    if (resetUnloadStat) unloadedChunkTotal = 0;
    WF.Monsters?.onWorldReset?.();

    // Unload any previously loaded slots cleanly
    for (let sid = 0; sid < C.CHUNK_COUNT; sid++) {
      if (chunkBounds[sid]) unloadChunkSlot(sid);
    }
    if (resetUnloadStat) unloadedChunkTotal = 0;

    // Load the active 5x5 neighborhood around (centerCX, centerCZ)
    for (let dz = -CHUNK_LOAD_RADIUS; dz <= CHUNK_LOAD_RADIUS; dz++) {
      for (let dx = -CHUNK_LOAD_RADIUS; dx <= CHUNK_LOAD_RADIUS; dx++) {
        loadChunkIntoSlot(centerCX + dx, centerCZ + dz);
      }
    }

    // Clear wind & snow fields cleanly
    const zeros = new Float32Array(C.WIND_GRID * C.WIND_GRID * 4);
    const snowZeros = new Float32Array(C.WIND_GRID * C.WIND_GRID);
    device.queue.writeBuffer(windFieldA, 0, zeros);
    device.queue.writeBuffer(windFieldB, 0, zeros);
    device.queue.writeBuffer(snowFieldA, 0, snowZeros);
    device.queue.writeBuffer(snowFieldB, 0, snowZeros);
    document.getElementById('stat-total').textContent = totalVegCount.toLocaleString();
    document.getElementById('stat-unloaded').textContent = unloadedChunkTotal.toLocaleString();
  }
  loadPCGWorld(worldSeed, 0, 0, true);

  // Automatic streaming:
  // 1) Immediately UNLOAD any old chunks farther than CHUNK_UNLOAD_RADIUS from hero!
  // 2) Progressively LOAD up to `maxLoadPerFrame` missing chunks inside CHUNK_LOAD_RADIUS!
  function streamInfiniteChunks(focusX, focusZ, maxLoadPerFrame = 2) {
    const centerCX = Math.floor(focusX / C.CHUNK_SIZE);
    const centerCZ = Math.floor(focusZ / C.CHUNK_SIZE);
    let changed = false;

    // Step 1: Evict / unload all far old chunks automatically so GPU stays lean and never lags
    for (let sid = 0; sid < C.CHUNK_COUNT; sid++) {
      const b = chunkBounds[sid];
      if (!b) continue;
      if (Math.abs(b.cx - centerCX) > CHUNK_UNLOAD_RADIUS || Math.abs(b.cz - centerCZ) > CHUNK_UNLOAD_RADIUS) {
        unloadChunkSlot(sid);
        changed = true;
      }
    }

    // Step 2: Load nearest missing chunks inside CHUNK_LOAD_RADIUS first
    let loaded = 0;
    for (let ring = 0; ring <= CHUNK_LOAD_RADIUS && loaded < maxLoadPerFrame; ring++) {
      for (let dz = -ring; dz <= ring && loaded < maxLoadPerFrame; dz++) {
        for (let dx = -ring; dx <= ring && loaded < maxLoadPerFrame; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          if (loadChunkIntoSlot(centerCX + dx, centerCZ + dz)) {
            loaded++;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      document.getElementById('stat-total').textContent = totalVegCount.toLocaleString();
      document.getElementById('stat-unloaded').textContent = unloadedChunkTotal.toLocaleString();
    }
  }

  // Dynamic Add Vegetation into any active chunk in the infinite world via partial queue.writeBuffer!
  function addVegetationAt(wx, wz, radius, speciesChoice) {
    const countToSpawn = speciesChoice === 0 ? 45 : speciesChoice === -1 ? 26 : 5;
    let added = 0;

    for (let i = 0; i < countToSpawn; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const x = wx + Math.cos(ang) * r;
      const z = wz + Math.sin(ang) * r;
      const cx = Math.floor(x / C.CHUNK_SIZE);
      const cz = Math.floor(z / C.CHUNK_SIZE);
      const slotId = WF.chunkSlotId(cx, cz);
      const b = chunkBounds[slotId];
      if (!b || b.cx !== cx || b.cz !== cz) continue;

      let sp = speciesChoice;
      if (sp < 0) {
        const rr = Math.random();
        sp = rr < 0.72 ? 0 : rr < 0.80 ? 4 : rr < 0.87 ? 1 : rr < 0.94 ? 2 : 3;
      }

      const curCount = chunkCounts[slotId][sp];
      if (curCount >= C.SPECIES_CAPS[sp]) continue;

      const slot = slotId * C.CHUNK_STRIDE + C.SPECIES_OFFSETS[sp] + curCount;
      const y = WF.terrainHeight(x, z);
      const scale = sp === 0 ? 0.78 + Math.random() * 0.72 : 0.82 + Math.random() * 0.55;
      const instData = new Float32Array(16);
      instData[0] = x; instData[1] = y; instData[2] = z; instData[3] = scale;
      instData[4] = Math.random() * Math.PI * 2; instData[5] = sp;
      instData[6] = Math.random(); instData[7] = 0.82 + Math.random() * 0.36;
      // Trigger elastic regrow pop-in animation (state = 4.0) so planted trees pop out of the ground!
      instData[12] = 4.0; instData[13] = 0.0; instData[14] = 0.0; instData[15] = 0.0;

      device.queue.writeBuffer(vegBuf, slot * 64, instData);
      chunkCounts[slotId][sp] = curCount + 1;
      totalVegCount++;
      added++;
    }
    if (added > 0) {
      document.getElementById('stat-total').textContent = totalVegCount.toLocaleString();
    }
  }

  // ===================== Simulation Parameters & Interactive State =====================
  const state = {
    mode: 'skill', // 'skill' | 'attack' | 'add' | 'remove' | 'drag'
    activeSkill: 0,     // 0..4 (1-5: Shockwave, Gravity, Projectile, Meteor, Tornado)
    activeElement: 0,   // 0..4 (6-0: Wind, Fire, Ice, Rain/Nature, Blizzard)
    weatherMode: 0,     // 0=Clear, 1=Rain, 2=Snow, 3=Freeze, 4=Burn
    weatherAccum: 0.0,
    weatherWeights: [0, 0, 0, 0], // Smooth 0..1 continuous transition weights: [wet, snow, ice, burn]
    overcastWeight: 0,            // Smooth 0..1 overcast sky dimming (Rain/Thunderstorm/Snow)
    stormWeight: 0,               // Smooth 0..1 deep thunderstorm gloom
    lightningFlash: 0,            // Global sky flash intensity from lightning strikes
    thunderTimer: 2.0,            // Countdown to next random thunderstorm lightning strike
    dayNight: {
      timeHours: 10.0,            // 0..24h real-time clock (starts at crisp 10:00 AM!)
      paused: false,
      speed: 1.0,                 // 1.0x = 6 real minutes (360s) for a complete 24-hour cycle!
    },
    weapon: 'sword',    // 'sword' | 'axe' | 'spear' | 'staff' | 'dualblades' | 'crossbow' | 'gun'
    weaponMods: {
      sword: 'standard', axe: 'heavy', spear: 'pierce', staff: 'orb',
      dualblades: 'swift', crossbow: 'heavy', gun: 'pierce',
    },
    weaponEnchant: 0,   // 0=None, 1=Fire, 2=Ice, 3=Wind, 4=Nature
    weaponSwingTimer: 0,
    weaponSwingDur: 0.26,
    weaponSpinTimer: 0, // For Axe 720-degree Berserker Whirlwind spin!
    muzzleFlashTimer: 0,
    windAngleDeg: 35,
    windSpeed: 8.5,
    windGust: 5.5,
    burnDuration: 5.0,
    regrowDuration: 30.0,
    freezeDuration: 12.0,
    fireSpread: true,
    brushSpecies: -1,
    brushRadius: 7.0,
    zoom: 1.0,
    showWindOverlay: false,
    showChunkOverlay: false,
    shadowEnabled: true,
    pendingBrushAction: 0, // 0=none, 1=remove, 2=nature/rain, 3=healAll, 4=basicAttack/meteorSmash
    pendingBrushPos: [0, 0],
    pendingBrushRad: 7.0,
    pendingAttack: { dirX: 0, dirZ: 1, cosHalf: 0.38, dmgScale: 1.0, enchant: 0 },
    heroWind: {
      enabled: true,
      moveSpeed: 9.5,
      strength: 24,
      radius: 6.5,
    },
    basicAttack: {
      radius: 6.8,
      arcDeg: 145,
      windStrength: 18,
      dmgScale: 1.0,
      cooldown: 0.22,
      timer: 0,
      swingSign: 1,
      charging: false,
      chargeButton: -1,
      chargeElapsed: 0,
      chargeDuration: 1.1,
      chargeEffect: 'whirlwind',
      chargeRadMult: 1.9,
      chargeDmgMult: 4.5,
      chargeWind: 56,
      chargeElem: 6.0,
    },
    skillCharge: {
      active: false,
      skillIdx: 0,
      elapsed: 0,
      maxDur: 1.45,
      canceled: false,
    },
  };

  const CHARGE_EFFECT_META = {
    whirlwind:     { name: '360° 飓风旋风斩', icon: '🌪️', rgb: [1.0, 0.86, 0.35], hex: '#ffdb58' },
    fireCleave:    { name: '烈焰裂地斩',     icon: '🔥', rgb: [1.0, 0.40, 0.10], hex: '#ff6a33' },
    frostShatter:  { name: '极寒冰爆斩',     icon: '❄️', rgb: [0.45, 0.92, 1.0], hex: '#6be4ff' },
    gravityVortex: { name: '聚风撕裂斩',     icon: '🌀', rgb: [0.76, 0.45, 1.0], hex: '#c07bff' },
    lightningDash: { name: '破空疾风斩',     icon: '⚡', rgb: [0.42, 1.0, 0.78], hex: '#69ffb4' },
  };

  // Hero state
  const hero = {
    x: 0, z: 0, vx: 0, vz: 0, yaw: 0,
    dashTimer: 0, dashDirX: 0, dashDirZ: 1,
  };

  // Camera state (Diablo 4 top-down perspective)
  const cam = {
    focusX: 0, focusZ: 0,
    viewProj: new Float32Array(16),
    invViewProj: new Float32Array(16),
    pos: [0, 26, 21],
    right: [1, 0, 0],
    up: [0, 1, 0],
  };

  // Sliding Local Wind Grid Origin (integer-snapped so zero jitter)
  let gridOriginX = -C.WIND_GRID / 2;
  let gridOriginZ = -C.WIND_GRID / 2;
  let pingPong = 0;

  // Dynamic Skill Emitters / VFX instances
  const dynamicSkills = [];

  // Hot-Pluggable Interactive 3D Objects (empty cleanly when plugins/props.js is deleted!)
  const OBJ_DEFAULT_MASS = HAS_PROPS ? WF.Props.DEFAULT_MASS : {};
  const interactiveObjects = HAS_PROPS ? WF.Props.createInitialObjects() : [];
  let nextObjId = interactiveObjects.length + 1;
  if (!HAS_PROPS) {
    document.getElementById('win-objects')?.classList.add('hidden');
    document.querySelector('[data-win-toggle="win-objects"]')?.setAttribute('style', 'display:none');
    document.querySelector('[data-mode="drag"]')?.setAttribute('style', 'display:none');
    document.getElementById('btn-summon-objs')?.setAttribute('style', 'display:none');
  }
  let selectedObjId = null;
  let draggingObj = null;

  // Cursor / Input State
  const keys = {};
  const pointer = {
    ndcX: 0, ndcY: 0,
    worldX: 0, worldZ: 0,
    valid: false,
    hasMoved: false,
    down: false,
    paintCooldown: 0,
  };

  // ===================== Raycast Screen -> Analytical Terrain =====================
  function updateCursorWorld() {
    if (!pointer.hasMoved) return;
    const inv = cam.invViewProj;
    if (!inv) return;
    const unproject = (nx, ny, nz) => {
      const x = inv[0] * nx + inv[4] * ny + inv[8] * nz + inv[12];
      const y = inv[1] * nx + inv[5] * ny + inv[9] * nz + inv[13];
      const z = inv[2] * nx + inv[6] * ny + inv[10] * nz + inv[14];
      const w = inv[3] * nx + inv[7] * ny + inv[11] * nz + inv[15];
      return [x / w, y / w, z / w];
    };
    const pNear = unproject(pointer.ndcX, pointer.ndcY, 0.0);
    const pFar  = unproject(pointer.ndcX, pointer.ndcY, 1.0);
    const dx = pFar[0] - pNear[0], dy = pFar[1] - pNear[1], dz = pFar[2] - pNear[2];
    if (Math.abs(dy) < 1e-5) return;

    // Intersect y=0 plane then refine 3 iterations against analytical terrainHeight(x,z)
    let t = -pNear[1] / dy;
    if (t < 0) return;
    for (let i = 0; i < 3; i++) {
      const rx = pNear[0] + dx * t;
      const rz = pNear[2] + dz * t;
      const ty = WF.terrainHeight(rx, rz);
      t = (ty - pNear[1]) / dy;
    }
    const wx = pNear[0] + dx * t;
    const wz = pNear[2] + dz * t;
    if (Number.isFinite(wx) && Number.isFinite(wz)) {
      pointer.worldX = wx;
      pointer.worldZ = wz;
      pointer.valid = true;
    }
  }

  function pickInteractiveObject(wx, wz) {
    let best = null, bestD = 2.6;
    for (const obj of interactiveObjects) {
      const d = Math.hypot(obj.x - wx, obj.z - wz);
      if (d < bestD) { bestD = d; best = obj; }
    }
    return best;
  }

  // ===================== Skill & Basic/Charged Attack Casting Logic =====================
  // Emit biome-matched 3D burst particles when hitting/shattering interactive biome props!
  let cpuDebrisCursor = 2048;
  function emitPropBurstParticles(p, count = 14) {
    const arr = new Float32Array(count * 12);
    for (let i = 0; i < count; i++) {
      const b = i * 12;
      const a = Math.random() * Math.PI * 2;
      const spdH = 2.5 + Math.random() * 6.5;
      const vy = 3.2 + Math.random() * 5.8;
      let r = 0.72, g = 0.68, bl = 0.62, kind = 5.0;
      if (p.kind === 'snowball' || p.kind === 'icespire') {
        // ❄️ White snow puffs & sparkling cyan ice shards!
        const isIce = p.kind === 'icespire' || Math.random() > 0.55;
        r = isIce ? 0.58 : 0.92; g = isIce ? 0.92 : 0.96; bl = 1.0;
      } else if (p.kind === 'lavarock' || p.kind === 'volcanicspire') {
        // 🌋 Glowing orange magma sparks & dark volcanic basalt shards!
        const hot = p.cooled < 0.5 && Math.random() > 0.35;
        r = hot ? 1.0 : 0.20; g = hot ? 0.35 + Math.random() * 0.45 : 0.17; bl = hot ? 0.06 : 0.18;
        kind = hot ? 1.0 : 5.0;
      } else if (p.kind === 'tumbleweed' || p.kind === 'desertrock') {
        // 🏜️ Golden sand puffs & dry twig/sandstone fragments!
        r = 0.86; g = 0.66 + Math.random() * 0.12; bl = 0.36;
      } else if (p.kind === 'sporepod' || p.kind === 'mushroom') {
        // 🌴 Glowing bioluminescent turquoise-lime spore clouds!
        r = 0.25 + Math.random() * 0.2; g = 0.95; bl = 0.72 + Math.random() * 0.2;
      } else {
        // 🌿 Mossy stone chips & forest moss!
        const moss = Math.random() > 0.5;
        r = moss ? 0.26 : 0.48; g = moss ? 0.56 : 0.50; bl = moss ? 0.20 : 0.52;
      }
      arr[b + 0] = p.x + (Math.random() - 0.5) * p.radius;
      arr[b + 1] = p.y + (Math.random() - 0.2) * p.radius;
      arr[b + 2] = p.z + (Math.random() - 0.5) * p.radius;
      arr[b + 3] = 1.1 + Math.random() * 1.4; // life
      arr[b + 4] = Math.cos(a) * spdH + (p.vx || 0) * 0.35;
      arr[b + 5] = vy;
      arr[b + 6] = Math.sin(a) * spdH + (p.vz || 0) * 0.35;
      arr[b + 7] = 0.10 + Math.random() * 0.09; // size
      arr[b + 8] = r; arr[b + 9] = g; arr[b + 10] = bl; arr[b + 11] = kind;
    }
    const baseSlot = 24576 + (cpuDebrisCursor % 4096);
    const fit = Math.min(count, 28672 - baseSlot);
    device.queue.writeBuffer(particleBuf, baseSlot * 48, arr, 0, fit * 12);
    cpuDebrisCursor = (cpuDebrisCursor + count) % 4096;
  }

  // ===================== Fast 2D XZ Indestructible Obstacle Queries & Avoidance =====================
  function forEachNearbyObstacle(x, z, fn) {
    const ccx = Math.floor(x / C.CHUNK_SIZE);
    const ccz = Math.floor(z / C.CHUNK_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ccx + dx, cz = ccz + dz;
        const sid = WF.chunkSlotId(cx, cz);
        const cb = chunkBounds[sid];
        if (!cb || cb.cx !== cx || cb.cz !== cz) continue;
        const list = chunkProps[sid];
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!p.isObstacle) break; // Obstacles are always placed at the front of chunkProps!
          fn(p);
        }
      }
    }
  }

  function resolveObstacleCircle(x, z, entityRad, vx = 0, vz = 0, bounce = 0.0) {
    let rx = x, rz = z, rvx = vx, rvz = vz, hit = false, hitObs = null, nx = 0, nz = 0;
    for (let pass = 0; pass < 2; pass++) {
      forEachNearbyObstacle(rx, rz, (obs) => {
        const dx = rx - obs.x, dz = rz - obs.z;
        const minDist = obs.radius + entityRad;
        const d2 = dx * dx + dz * dz;
        if (d2 < minDist * minDist) {
          const d = Math.sqrt(d2);
          const onx = d > 1e-4 ? dx / d : 1.0;
          const onz = d > 1e-4 ? dz / d : 0.0;
          const pen = minDist - d;
          rx += onx * pen;
          rz += onz * pen;
          const vn = rvx * onx + rvz * onz;
          if (vn < 0) {
            rvx -= (1.0 + bounce) * vn * onx;
            rvz -= (1.0 + bounce) * vn * onz;
          }
          hit = true; hitObs = obs; nx = onx; nz = onz;
        }
      });
    }
    return { x: rx, z: rz, vx: rvx, vz: rvz, hit, obs: hitObs, nx, nz };
  }

  function raycastObstacleSegment(x0, z0, x1, z1, projRad = 0.25) {
    const sdx = x1 - x0, sdz = z1 - z0;
    const lenSq = sdx * sdx + sdz * sdz;
    let best = null;
    const midX = (x0 + x1) * 0.5, midZ = (z0 + z1) * 0.5;
    forEachNearbyObstacle(midX, midZ, (obs) => {
      const rr = obs.radius + projRad;
      let t = 0;
      if (lenSq > 1e-8) {
        t = ((obs.x - x0) * sdx + (obs.z - z0) * sdz) / lenSq;
        t = Math.max(0, Math.min(1, t));
      }
      const cx = x0 + sdx * t, cz = z0 + sdz * t;
      const dx = cx - obs.x, dz = cz - obs.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= rr * rr) {
        if (!best || t < best.t) {
          const d = Math.sqrt(d2) || 1;
          best = { t, x: cx, z: cz, obs, nx: dx / d, nz: dz / d };
        }
      }
    });
    return best;
  }

  // Smooth predictive tangential steering so monsters cleanly walk around indestructible pillars without getting stuck!
  function steerAroundObstacles(x, z, moveX, moveZ, entityRad, biasSign = 1, targetX = null, targetZ = null) {
    const mLen = Math.hypot(moveX, moveZ);
    if (mLen < 0.01) return { moveX, moveZ, avoiding: false, side: biasSign };
    const fdx = moveX / mLen, fdz = moveZ / mLen;
    const lookAhead = Math.max(6.2, entityRad * 2.8 + 4.2);

    let closestObs = null, closestProj = lookAhead + 1, closestLat = 0, closestClear = 0;
    forEachNearbyObstacle(x + fdx * (lookAhead * 0.45), z + fdz * (lookAhead * 0.45), (obs) => {
      const toX = obs.x - x, toZ = obs.z - z;
      const proj = toX * fdx + toZ * fdz;
      const clearRad = obs.radius + entityRad + 1.05;
      if (proj < -obs.radius * 0.4 || proj > lookAhead + obs.radius) return;
      // Lateral offset of obstacle relative to forward direction (right-hand perpendicular = (-fdz, fdx))
      const lat = toX * (-fdz) + toZ * fdx;
      if (Math.abs(lat) < clearRad && proj < closestProj) {
        closestObs = obs;
        closestProj = proj;
        closestLat = lat;
        closestClear = clearRad;
      }
    });

    if (!closestObs) return { moveX, moveZ, avoiding: false, side: biasSign };

    // Choose a consistent detour side (away from obstacle center; if dead-center, prefer side closer to target or stable bias)
    let side;
    if (Math.abs(closestLat) > 0.42) {
      side = closestLat > 0 ? -1 : 1; // Obstacle is to +perp, so steer toward -perp (and vice versa)
    } else if (targetX !== null && targetZ !== null) {
      const tLat = (targetX - closestObs.x) * (-fdz) + (targetZ - closestObs.z) * fdx;
      side = Math.abs(tLat) > 0.3 ? (tLat >= 0 ? 1 : -1) : biasSign;
    } else {
      side = biasSign;
    }

    // Compute smooth tangent direction around the obstacle circumference
    const relX = x - closestObs.x, relZ = z - closestObs.z;
    const dist = Math.hypot(relX, relZ) || 1;
    const radX = relX / dist, radZ = relZ / dist;
    // Perpendicular to forward in chosen detour direction
    const perpX = (-fdz) * side, perpZ = fdx * side;
    // Blend stronger as the monster gets closer to the obstacle boundary
    const urgency = Math.min(1.0, Math.max(0.28, 1.0 - (dist - closestClear) / Math.max(2.5, lookAhead)));
    const pushOut = dist < closestClear + 0.6 ? Math.min(1.0, (closestClear + 0.6 - dist) / 1.4) : 0.0;
    let sx = fdx * (1.0 - urgency * 0.72) + perpX * (0.55 + urgency * 0.95) + radX * pushOut * 0.85;
    let sz = fdz * (1.0 - urgency * 0.72) + perpZ * (0.55 + urgency * 0.95) + radZ * pushOut * 0.85;
    const sLen = Math.hypot(sx, sz) || 1;
    return { moveX: (sx / sLen) * mLen, moveZ: (sz / sLen) * mLen, avoiding: true, side };
  }

  function hitBiomePropsWithSlash(originX, originZ, rad, dirX, dirZ, cosHalf, dmg, knockMul = 1.0) {
    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const list = chunkProps[cid];
      if (!list || list.length === 0) continue;
      for (const p of list) {
        if (!p.alive) continue;
        const dx = p.x - originX, dz = p.z - originZ;
        const d = Math.hypot(dx, dz);
        if (d > rad + p.radius) continue;
        const cosA = d > 0.25 ? (dx * dirX + dz * dirZ) / d : 1.0;
        if (cosA < cosHalf && d > 1.8) continue;

        if (p.indestructible) {
          // Solid indestructible stone/bedrock landmark: immune to damage & knockback, emits crisp stone-clink sparks!
          const sx = d > 0.1 ? p.x - (dx / d) * p.radius : p.x;
          const sz = d > 0.1 ? p.z - (dz / d) * p.radius : p.z;
          emitPropBurstParticles({ kind: 'boulder', x: sx, y: WF.terrainHeight(sx, sz) + 1.1, z: sz, radius: 0.4, vx: -dirX * 3, vz: -dirZ * 3 }, 5);
          continue;
        }

        const outX = d > 0.1 ? dx / d : dirX;
        const outZ = d > 0.1 ? dz / d : dirZ;
        const massKg = Math.max(2.0, p.mass || 60.0);
        if (!p.staticRoot) {
          // Newtonian impulse (J / massKg) with realistic weight-capped hop height!
          const impulseXZ = 240.0 * knockMul;
          const dvXZ = Math.min(13.0, impulseXZ / massKg);
          const maxHopVy = p.kind === 'sporepod' ? 7.2 : p.kind === 'tumbleweed' ? 6.8 : Math.max(0.0, Math.min(4.8, 110.0 / massKg));
          p.vx += (dirX * 0.55 + outX * 0.45) * dvXZ;
          p.vz += (dirZ * 0.55 + outZ * 0.45) * dvXZ;
          if (maxHopVy > 0.4) p.vy = Math.max(p.vy, Math.min(maxHopVy, maxHopVy * Math.min(1.25, knockMul)));
        }
        p.hp -= dmg;
        emitPropBurstParticles(p, p.hp <= 0 ? 22 : 10);
        if (p.hp <= 0) {
          p.alive = false;
        }
      }
    }
  }

  // ===================== Skill-Specific Real Newtonian Impulse (N·s / kg) on All Scene Objects =====================
  // Distinct force profiles: 'radial' (Meteor/Shockwave/Blast), 'pull' (Gravity Well), 'vortex' (Tornado)
  function applyWorldImpactImpulse(originX, originZ, radius, impactForce, liftRatio = 0.45, mode = 'radial') {
    if (!impactForce || impactForce <= 1) return;
    const applyToBody = (body, massKg, objRad, maxH, maxV) => {
      const dx = body.x - originX, dz = body.z - originZ;
      const d = Math.hypot(dx, dz);
      const effR = radius + objRad;
      if (d > effR) return;
      const fall = Math.pow(Math.max(0, 1.0 - d / Math.max(effR, 0.5)), 0.65);
      const invD = d > 0.15 ? 1.0 / d : 0.0;
      const outX = invD > 0 ? dx * invD : Math.cos(body.spin || 0);
      const outZ = invD > 0 ? dz * invD : Math.sin(body.spin || 0);

      const J = impactForce * fall;
      const dvH = Math.min(maxH, J / Math.max(2.0, massKg));
      const dvV = Math.min(maxV, (J * liftRatio) / Math.max(2.0, massKg));

      if (mode === 'pull') {
        // Gravity Well inward suction toward singularity core!
        if (d > 1.2) {
          body.vx -= outX * dvH;
          body.vz -= outZ * dvH;
          if (dvV > 0.4) body.vy = Math.min(maxV, (body.vy || 0) + dvV * 0.45);
        }
      } else if (mode === 'vortex') {
        // Tornado tangential orbit + inward pull + vortex lift
        const tangX = -outZ, tangZ = outX;
        body.vx += (tangX * 0.88 - outX * 0.28) * dvH;
        body.vz += (tangZ * 0.88 - outZ * 0.28) * dvH;
        if (dvV > 0.35) body.vy = Math.min(maxV, (body.vy || 0) + dvV);
      } else {
        // Radial explosive / seismic crater catapult (Meteor / Shockwave / Projectile)
        body.vx += outX * dvH;
        body.vz += outZ * dvH;
        if (dvV > 0.45) body.vy = Math.max(body.vy || 0, Math.min(maxV, (body.vy || 0) * 0.35 + dvV));
      }
    };

    // 1. Dynamic Interactive 3D Objects (24kg Orb, 45kg Wood Crate, 260kg Cast-Iron Crate)
    for (const obj of interactiveObjects) {
      if ((obj.kind !== 'orb' && obj.kind !== 'crate' && obj.kind !== 'metalcrate') || obj === draggingObj) continue;
      const massKg = (obj.mass || OBJ_DEFAULT_MASS[obj.kind] || 45) + (obj.kind === 'crate' ? (obj.wet || 0) * 13 : 0);
      const maxH = obj.kind === 'metalcrate' ? 16.0 : obj.kind === 'crate' ? 20.0 : 24.0;
      const maxV = obj.kind === 'metalcrate' ? 7.5 : obj.kind === 'crate' ? 9.5 : 11.0;
      applyToBody(obj, massKg, 0.85, maxH, maxV);
    }

    // 2. Movable Streamed Biome Props (4kg Tumbleweed .. 360kg Sandstone Boulders!)
    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const list = chunkProps[cid];
      if (!list || list.length === 0) continue;
      for (const p of list) {
        if (!p.alive || p.staticRoot || p.indestructible) continue;
        const massKg = Math.max(2.0, (p.mass || 60) + (p.material === 'wood' ? (p.wet || 0) * 6 : 0));
        const maxH = massKg > 180 ? 15.0 : massKg > 40 ? 19.0 : 25.0;
        const maxV = massKg > 180 ? 6.8 : massKg > 40 ? 9.0 : 12.0;
        applyToBody(p, massKg, p.radius || 0.8, maxH, maxV);
      }
    }
  }

  function getSkillImpactForce(sk, chargeRatio, el = null) {
    return WF.Skills ? WF.Skills.getImpactForce(sk, chargeRatio, el) : 0;
  }

  // ===================== ⚡ Lightning Bolts, Chain-Lightning Arcs & Metal Rod Conduction =====================
  function triggerChainLightning(originX, originZ, jumpRange = 11.5, dmg = 1.1, maxJumps = 4, isCharged = false) {
    const isWet = state.weatherMode === 1 || state.weatherMode === 5 || state.weatherWeights[0] > 0.35;
    const effRange = jumpRange * (isWet ? 1.38 : 1.0); // Wet weather conducts lightning further!
    const effDmg = dmg * (isWet ? 1.32 : 1.0) * (isCharged ? 52 : 36);
    const targets = WF.Monsters?.findChainTargets?.(originX, originZ, effRange, maxJumps) || [];
    let ax = originX, ay = WF.terrainHeight(originX, originZ) + 1.3, az = originZ;
    for (let ti = 0; ti < targets.length; ti++) {
      const m = targets[ti];
      const bx = m.x, by = m.y + m.scale * 1.05, bz = m.z;
      dynamicSkills.push({
        kind: 'lightningArc',
        ax, ay, az, bx, by, bz,
        x: (ax + bx) * 0.5, z: (az + bz) * 0.5,
        age: 0, maxAge: 0.24, rgb: [0.82, 0.62, 1.0],
      });
      WF.Monsters?.shockMonsterDirect?.(m, effDmg * Math.pow(0.86, ti), ax, az, isWet ? 3.2 : 2.2, isCharged ? 2200 : 950);
      ax = bx; ay = by; az = bz;
    }
    // Also arc to nearby metallic objects (Lightning Rod / Metal Conduction sparks!)
    for (const obj of interactiveObjects) {
      if (obj.material !== 'metal') continue;
      const dm = Math.hypot(obj.x - originX, obj.z - originZ);
      if (dm > 0.4 && dm < effRange * 0.85) {
        const oy = (Number.isFinite(obj.y) ? obj.y : WF.terrainHeight(obj.x, obj.z)) + 0.9;
        dynamicSkills.push({
          kind: 'lightningArc',
          ax: originX, ay: WF.terrainHeight(originX, originZ) + 1.2, az: originZ,
          bx: obj.x, by: oy, bz: obj.z,
          x: obj.x, z: obj.z, age: 0, maxAge: 0.22, rgb: [0.68, 0.88, 1.0],
        });
        emitPropBurstParticles({ kind: 'boulder', x: obj.x, y: oy, z: obj.z, radius: 0.5, vx: 0, vz: 0 }, 8);
        break;
      }
    }
  }

  function spawnLightningBolt(tx, tz, opts = {}) {
    let sx = tx, sz = tz;
    // Metallic Lightning-Rod Attraction: tall metal crates/fans/orbs within 8.5m draw sky bolts!
    if (opts.preferMetal) {
      let bestM = null, bestD = 8.5;
      for (const obj of interactiveObjects) {
        if (obj.material !== 'metal') continue;
        const d = Math.hypot(obj.x - tx, obj.z - tz);
        if (d < bestD) { bestD = d; bestM = obj; }
      }
      if (bestM) { sx = bestM.x; sz = bestM.z; }
    }

    const gnd = WF.terrainHeight(sx, sz);
    const boltRadius = opts.radius || 5.2;
    const boltForce = opts.impactForce || 14500;
    const boltDmg = opts.dmg || 2.8;
    const isWet = state.weatherMode === 1 || state.weatherMode === 5 || state.weatherWeights[0] > 0.35;

    // 1. 3D Forked Sky-to-Ground Bolt VFX + Global Atmospheric Sky Flash + Camera Micro-Shake!
    dynamicSkills.push({
      kind: 'lightningBolt',
      x: sx, y: gnd, z: sz,
      height: opts.height || 30.0,
      thickness: opts.thickness || 1.15,
      yaw: Math.random() * Math.PI * 2,
      age: 0, maxAge: 0.30,
      rgb: [0.84, 0.66, 1.0],
    });
    // Electric spark burst & localized direct-strike scorch heat (can ignite dry trees/crates!)
    dynamicSkills.push({
      kind: 'shockwave', elemId: 'lightning',
      x: sx, z: sz, vx: 0, vz: 0,
      radius: 0.8, maxRadius: boltRadius,
      strength: opts.noWind ? 0 : 24,
      heat: isWet ? 1.8 : 4.2, frost: 0, snow: 0,
      falloff: 0.8, cKind: 10,
      age: 0, maxAge: 0.34, rgb: [0.80, 0.58, 1.0],
    });
    state.lightningFlash = Math.max(state.lightningFlash, opts.flash !== undefined ? opts.flash : 0.85);
    camShake = Math.max(camShake, opts.shake !== undefined ? opts.shake : 0.24);

    // 2. Physical Thunderclap Impulse + Monster Shock + Chain Lightning!
    applyWorldImpactImpulse(sx, sz, boltRadius * 1.15, boltForce, 0.52, 'radial');
    hitBiomePropsWithSlash(sx, sz, boltRadius * 0.75, 0, 1, -1.1, 2.2, 1.3);
    WF.Monsters?.onPlayerAttack?.({
      x: sx, z: sz, dirX: 0, dirZ: 1, radius: boltRadius * 0.95, cosHalf: -1.1,
      dmg: boltDmg * (isWet ? 1.35 : 1.0), attackType: 'lightning', enchantId: 5,
      isCharged: true, impactForce: boltForce, liftRatio: 0.50,
    });
    triggerChainLightning(sx, sz, opts.chainRange || 11.0, boltDmg * 0.55, opts.chainJumps || 4, true);

    // 3. Brief visual feedback if Hero stands right on a random thunderstorm strike
    if (opts.canZapHero && Math.hypot(hero.x - sx, hero.z - sz) < 2.6) {
      triggerHeroHit(0.55);
    }
  }

  // ===================== 🌅 Physically-Based Real-Time Day–Night + Weather Lighting Model =====================
  // 6 real minutes (360s) = 24h cycle | Kasten–Young air-mass Rayleigh extinction + smooth ACES eye-adaptation!
  function evaluateDayNightLighting(timeHours, weatherWeights, overcastW, stormW, flash) {
    const h = ((timeHours % 24) + 24) % 24;
    // Solar hour angle: 6:00 sunrise (0), 12:00 zenith (pi/2), 18:00 sunset (pi), 00:00 nadir (3pi/2)
    const theta = ((h - 6.0) / 24.0) * Math.PI * 2.0;
    const sinElev = Math.sin(theta) * 0.915; // Peak mid-latitude noon elevation ~66.2 deg
    const cosElev = Math.sqrt(Math.max(0.0, 1.0 - sinElev * sinElev));
    const sunX = Math.cos(theta) * cosElev;
    const sunY = sinElev;
    const sunZ = 0.36 * cosElev + 0.14; // Slight southern tilt so low-angle shadows sweep cleanly across top-down view!
    const sLen = Math.hypot(sunX, sunY, sunZ) || 1;
    const sunVec = [sunX / sLen, sunY / sLen, sunZ / sLen];
    const elevDeg = Math.asin(Math.max(-1, Math.min(1, sunVec[1]))) * (180 / Math.PI);

    // Smooth day/twilight/night factors
    const dayVis = Math.max(0, Math.min(1, (elevDeg + 3.0) / 14.0));
    const nightVis = Math.max(0, Math.min(1, (-elevDeg + 2.0) / 14.0));
    const twilight = Math.exp(-Math.pow((elevDeg - 1.0) / 8.5, 2.0));

    // Kasten–Young Optical Air Mass -> Physical Rayleigh Wavelength Transmittance T(lambda) = exp(-beta * m)
    let sunR = 0, sunG = 0, sunB = 0;
    if (elevDeg > -2.0) {
      const eClamped = Math.max(0.8, elevDeg);
      const airMass = Math.min(28.0, 1.0 / (Math.sin(eClamped * Math.PI / 180) + 0.15 * Math.pow(eClamped + 3.885, -1.253)));
      const sunFade = Math.max(0, Math.min(1, (elevDeg + 2.0) / 7.0));
      // Rayleigh scattering removes blue first at low horizon angles -> warm amber-orange golden hour!
      const tR = Math.exp(-0.085 * airMass);
      const tG = Math.exp(-0.185 * airMass);
      const tB = Math.exp(-0.360 * airMass);
      const directScale = 2.05 * sunFade * (0.45 + 0.55 * Math.sin(eClamped * Math.PI / 180));
      sunR = tR * directScale;
      sunG = tG * directScale;
      sunB = tB * directScale;
    }

    // Moon trajectory (opposite side of sky during night)
    const moonX = -sunVec[0], moonY = Math.max(0.28, -sunVec[1]), moonZ = -sunVec[2] * 0.6 + 0.35;
    const mLen = Math.hypot(moonX, moonY, moonZ) || 1;
    const moonVec = [moonX / mLen, moonY / mLen, moonZ / mLen];
    const moonIntensity = nightVis * 0.38;
    const moonR = 0.52 * moonIntensity, moonG = 0.66 * moonIntensity, moonB = 0.96 * moonIntensity;

    // Active directional light (Sun during day/dusk, Moon during night — clamped elevation >= 15 deg for clean shadow maps!)
    const useSun = dayVis >= nightVis;
    const rawL = useSun ? sunVec : moonVec;
    const minY = 0.27; // >= 15.6 deg shadow angle avoids grazing top-down shadow acne
    const lY = Math.max(minY, rawL[1]);
    const hScale = Math.sqrt(Math.max(0.01, 1.0 - lY * lY)) / Math.max(0.01, Math.hypot(rawL[0], rawL[2]));
    const lightDir = [rawL[0] * hScale, lY, rawL[2] * hScale];

    // Overcast Cloud Attenuation (Rain = 0.78 overcast, Thunderstorm = 1.0 heavy storm cloud deck!)
    const cloudDim = Math.max(0, Math.min(1, overcastW * 0.80 + stormW * 0.20));
    const directCloudKeep = 1.0 - cloudDim * 0.84; // Heavy rain/storm suppresses harsh direct sun!
    let dirR = (sunR + moonR) * directCloudKeep;
    let dirG = (sunG + moonG) * directCloudKeep;
    let dirB = (sunB + moonB) * directCloudKeep;

    // Hemisphere Sky & Ground Ambient Radiance across Day / Golden-Blue Twilight / Moonlit Night
    let skyR = 0.44 * dayVis + 0.42 * twilight + 0.08 * nightVis;
    let skyG = 0.58 * dayVis + 0.29 * twilight + 0.12 * nightVis;
    let skyB = 0.82 * dayVis + 0.42 * twilight + 0.24 * nightVis;

    let gndR = 0.20 * dayVis + 0.16 * twilight + 0.045 * nightVis;
    let gndG = 0.22 * dayVis + 0.13 * twilight + 0.055 * nightVis;
    let gndB = 0.22 * dayVis + 0.16 * twilight + 0.095 * nightVis;

    // Overcast Rain & Storm Sky Mood Shift (cool moody slate clouds, darker in Thunderstorm!)
    if (cloudDim > 0.01) {
      const stormDark = 1.0 - stormW * 0.42;
      const oLuma = (0.36 * dayVis + 0.18 * twilight + 0.09 * nightVis) * stormDark;
      skyR = skyR * (1 - cloudDim) + (oLuma * 0.76) * cloudDim;
      skyG = skyG * (1 - cloudDim) + (oLuma * 0.86) * cloudDim;
      skyB = skyB * (1 - cloudDim) + (oLuma * 1.06) * cloudDim;
      gndR = gndR * (1 - cloudDim) + (oLuma * 0.44) * cloudDim;
      gndG = gndG * (1 - cloudDim) + (oLuma * 0.50) * cloudDim;
      gndB = gndB * (1 - cloudDim) + (oLuma * 0.62) * cloudDim;
    }

    // Inferno Burn weather warm ember sky tint
    const burnW = weatherWeights[3] || 0;
    if (burnW > 0.01) {
      skyR += 0.32 * burnW; skyG += 0.11 * burnW; skyB -= 0.06 * burnW;
      gndR += 0.16 * burnW; gndG += 0.05 * burnW;
    }

    // Atmospheric Horizon Fog Color
    let fogR = 0.28 * dayVis + 0.34 * twilight + 0.04 * nightVis;
    let fogG = 0.38 * dayVis + 0.22 * twilight + 0.06 * nightVis;
    let fogB = 0.54 * dayVis + 0.30 * twilight + 0.13 * nightVis;
    if (cloudDim > 0.01) {
      const fBase = (0.20 * dayVis + 0.10 * twilight + 0.035 * nightVis) * (1.0 - stormW * 0.45);
      fogR = fogR * (1 - cloudDim) + fBase * 0.78 * cloudDim;
      fogG = fogG * (1 - cloudDim) + fBase * 0.88 * cloudDim;
      fogB = fogB * (1 - cloudDim) + fBase * 1.08 * cloudDim;
    }
    if (burnW > 0.01) { fogR += 0.18 * burnW; fogG += 0.06 * burnW; }
    // Brief sky fog flash during lightning!
    fogR += flash * 0.32; fogG += flash * 0.38; fogB += flash * 0.55;

    // Shadow contrast softens naturally under overcast rain clouds & moonlit night
    const shadowMin = Math.min(0.84, 0.38 + cloudDim * 0.38 + nightVis * 0.22);
    const fogStrength = Math.min(0.92, 0.66 + cloudDim * 0.20 + nightVis * 0.08);

    // Smooth Physical Eye-Adaptation Exposure Curve (prevents noon blowout & keeps night/storms rich & readable!)
    const sceneLuma = (dirR * 0.299 + dirG * 0.587 + dirB * 0.114) * 0.55
                    + ((skyR + gndR) * 0.5 * 0.299 + (skyG + gndG) * 0.5 * 0.587 + (skyB + gndB) * 0.5 * 0.114);
    const exposure = Math.max(0.86, Math.min(2.15, Math.pow(0.82 / Math.max(sceneLuma, 0.10), 0.44) * 1.02));

    // Tone-mapped clearValue matching ACES fog horizon seamlessly
    const tm = (v) => { const x = Math.max(0, v * exposure); return Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); };
    return {
      lightDir,
      elevDeg,
      sunColor:      [dirR, dirG, dirB, exposure],
      skyAmbient:    [Math.max(0, skyR), Math.max(0, skyG), Math.max(0, skyB), shadowMin],
      groundAmbient: [Math.max(0, gndR), Math.max(0, gndG), Math.max(0, gndB), flash],
      fogColor:      [Math.max(0, fogR), Math.max(0, fogG), Math.max(0, fogB), fogStrength],
      clearRgb:      [tm(fogR), tm(fogG), tm(fogB)],
    };
  }

  const delayedActions = [];

  function resolveAimXZ(tx, tz) {
    if (pointer.hasMoved && cam.viewProj) {
      const picked = WF.Services.combat.pickCursorMonsterXZ(pointer.ndcX, pointer.ndcY, cam.viewProj);
      if (picked) return picked;
    }
    return { x: tx, z: tz };
  }

  function makePluginActionCtx() {
    return {
      state, hero, dynamicSkills, delayedActions,
      resolveAimXZ, hitBiomePropsWithSlash, spawnLightningBolt, triggerChainLightning, showToast,
      addCamShake: (v) => { camShake = Math.max(camShake, v); },
    };
  }

  function spawnEnchantBonusAt(x, z, rad, ench, scale = 1.0) {
    WF.Weapons?.spawnEnchantBonusAt?.(x, z, rad, ench, scale, makePluginActionCtx());
  }

  function triggerBasicAttack(tx, tz) {
    if (!HAS_WEAPONS) return;
    WF.Weapons.triggerBasicAttack(tx, tz, makePluginActionCtx());
  }

  function triggerChargedAttack(tx, tz, chargeRatio) {
    if (!HAS_WEAPONS) return;
    WF.Weapons.triggerChargedAttack(tx, tz, chargeRatio, makePluginActionCtx());
  }

  function computeSkillAim(sk, ratio, cursorX, cursorZ) {
    if (!HAS_SKILLS || !sk) {
      return { scale: 1, effRadius: 8, maxRange: 20, tx: cursorX, tz: cursorZ, dirX: 0, dirZ: 1, dist: 1 };
    }
    return WF.Skills.computeAim(sk, ratio, hero, cursorX, cursorZ);
  }

  function triggerSkillWithCharge(skillIdx, cursorX, cursorZ, chargeRatio = 0.0) {
    if (!HAS_SKILLS) return;
    WF.Skills.cast(skillIdx, cursorX, cursorZ, chargeRatio, makePluginActionCtx());
  }

  // ===================== UI Construction & Event Bindings =====================
  const skillBarEl = document.getElementById('skill-bar');
  const skillDescEl = document.getElementById('skill-desc');

  function renderSkillBar() {
    if (!HAS_SKILLS || SKILLS.length === 0) {
      if (skillBarEl) skillBarEl.style.display = 'none';
      if (skillDescEl) skillDescEl.style.display = 'none';
      document.getElementById('win-skill')?.classList.add('hidden');
      document.querySelector('[data-win-toggle="win-skill"]')?.setAttribute('style', 'display:none');
      document.querySelector('[data-mode="skill"]')?.setAttribute('style', 'display:none');
      return;
    }
    skillBarEl.innerHTML = '';
    const curEl = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];

    // Left 5 slots: Skill Archetypes [1..5]
    SKILLS.forEach((sk, idx) => {
      const slot = document.createElement('div');
      slot.className = 'skill-slot' + (state.activeSkill === idx ? ' active' : '');
      const col = curEl.id === 'wind' ? sk.color : curEl.color;
      slot.style.setProperty('--slot-color', col);
      slot.style.setProperty('--slot-glow', col + '88');
      slot.innerHTML = `<span class="skill-key">${sk.key}</span><div class="skill-icon">${sk.icon}</div><div class="skill-name">${sk.name}</div>`;
      slot.addEventListener('click', () => selectSkill(idx));
      skillBarEl.appendChild(slot);
    });

    // Crisp visual separator between Skill Types (1-5) and Element Attributes (6-0)
    const sep = document.createElement('div');
    sep.style.cssText = 'width:2px;height:44px;align-self:center;background:rgba(180,195,220,0.28);margin:0 3px;border-radius:2px;';
    skillBarEl.appendChild(sep);

    // Right 5 slots: Switchable Elemental Attributes [6..0]
    SKILL_ELEMENTS.forEach((el, idx) => {
      const slot = document.createElement('div');
      slot.className = 'skill-slot' + (state.activeElement === idx ? ' active' : '');
      slot.style.setProperty('--slot-color', el.color);
      slot.style.setProperty('--slot-glow', el.color + '88');
      slot.innerHTML = `<span class="skill-key">${el.key}</span><div class="skill-icon">${el.icon}</div><div class="skill-name">${el.name}</div>`;
      slot.addEventListener('click', () => selectElement(idx));
      skillBarEl.appendChild(slot);
    });

    const curSk = SKILLS[state.activeSkill];
    if (curSk.type === 'downpour') {
      const dp = DOWNPOUR_NAMES[curEl.id];
      skillDescEl.textContent = `当前组合 [${curSk.key}+${curEl.key}] ${dp.icon} 【${dp.name}】 — ${dp.desc}`;
    } else {
      skillDescEl.textContent = `当前组合 [${curSk.key}+${curEl.key}] ${curEl.icon}${curEl.name}·${curSk.icon}${curSk.name} — ${curSk.desc}｜${curEl.desc}`;
    }
  }

  function selectSkill(idx) {
    if (!HAS_SKILLS || SKILLS.length === 0) return;
    cancelSkillCharge();
    state.activeSkill = idx % SKILLS.length;
    if (state.mode !== 'skill') setMode('skill');
    renderSkillBar();
    syncSkillConfigUI();
  }

  function selectElement(idx) {
    if (!HAS_SKILLS || SKILL_ELEMENTS.length === 0) return;
    state.activeElement = idx % SKILL_ELEMENTS.length;
    if (state.mode !== 'skill') setMode('skill');
    renderSkillBar();
    syncSkillConfigUI();
  }

  function updateWeaponChargeBanner() {
    if (!HAS_WEAPONS) {
      document.querySelector('[data-mode="attack"]')?.setAttribute('style', 'display:none');
      const heroWin = document.getElementById('win-hero');
      if (heroWin) {
        const cards = heroWin.querySelectorAll('.sub-card');
        if (cards[0]) cards[0].style.display = 'none'; // Weapon/Mod/Enchant selector card
        if (cards[2]) cards[2].style.display = 'none'; // Basic Attack params card
        if (cards[3]) cards[3].style.display = 'none'; // Charged Attack banner card
      }
      return;
    }
    const w = WEAPONS[state.weapon] || WEAPONS.sword;
    const mod = getActiveWeaponMod(w);
    const ench = ENCHANTS[state.weaponEnchant] || ENCHANTS[0];
    const el = document.getElementById('val-wpn-charge');
    if (el) {
      const enchNote = ench.id > 0 ? ` + ${ench.icon}${ench.name}` : '';
      el.textContent = `${w.icon} [${mod.name}] 【${mod.chargeName}】${enchNote} — ${mod.chargeDesc}`;
      el.style.borderColor = ench.hex + '66';
    }
  }

  function renderWeaponModBar() {
    if (!HAS_WEAPONS) return;
    const bar = document.getElementById('weapon-mod-bar');
    if (!bar) return;
    const w = WEAPONS[state.weapon] || WEAPONS.sword;
    const curModId = state.weaponMods[w.key] || w.mods[0].id;
    bar.innerHTML = '';
    for (const m of w.mods) {
      const b = document.createElement('button');
      b.className = 'btn' + (m.id === curModId ? ' active' : '');
      b.textContent = m.name;
      b.title = `${m.desc}｜蓄力技【${m.chargeName}】：${m.chargeDesc}`;
      b.addEventListener('click', () => {
        state.weaponMods[w.key] = m.id;
        renderWeaponModBar();
        updateWeaponChargeBanner();
        showToast(`🔧 ${w.icon} ${w.name} 改装【${m.name}】→ 蓄力技【${m.chargeName}】`);
      });
      bar.appendChild(b);
      if (m.id === curModId) {
        const lbl = document.getElementById('val-mod');
        if (lbl) lbl.textContent = m.name;
      }
    }
  }

  function selectWeapon(wpnKey) {
    if (!WEAPONS[wpnKey]) return;
    state.weapon = wpnKey;
    const w = WEAPONS[wpnKey];
    const ench = ENCHANTS[state.weaponEnchant] || ENCHANTS[0];
    state.basicAttack.radius = w.radius;
    state.basicAttack.arcDeg = w.arcDeg;
    state.basicAttack.cooldown = w.cooldown;
    document.getElementById('val-weapon').textContent = `${w.icon} ${w.name}`;
    document.getElementById('rng-atk-rad').value = w.radius;
    document.getElementById('val-atk-rad').textContent = `${w.radius.toFixed(1)} m`;
    document.getElementById('rng-atk-arc').value = w.arcDeg;
    document.getElementById('val-atk-arc').textContent = `${w.arcDeg}°`;
    document.querySelectorAll('[data-weapon]').forEach((b) => b.classList.toggle('active', b.dataset.weapon === wpnKey));
    renderWeaponModBar();
    updateWeaponChargeBanner();

    // Visual Weapon-Switch Flash Ring VFX around Hero!
    dynamicSkills.push({
      kind: 'dashRing', x: hero.x, z: hero.z, vx: 0, vz: 0,
      radius: 1.0, maxRadius: 4.5, strength: 8, heat: 0, frost: 0, falloff: 1.0, cKind: -1,
      age: 0, maxAge: 0.35, rgb: ench.rgb,
    });
    const curMod = getActiveWeaponMod(w);
    showToast(`⚔️ 切换武器：${w.icon} ${w.name} [${curMod.name}] — 蓄力技【${curMod.chargeName}】`);
  }

  function selectEnchant(eId) {
    state.weaponEnchant = eId % ENCHANTS.length;
    const ench = ENCHANTS[state.weaponEnchant];
    document.getElementById('val-enchant').textContent = `${ench.icon} ${ench.name}`;
    document.querySelectorAll('[data-enchant]').forEach((b) => b.classList.toggle('active', +b.dataset.enchant === state.weaponEnchant));
    updateWeaponChargeBanner();
    dynamicSkills.push({
      kind: 'dashRing', x: hero.x, z: hero.z, vx: 0, vz: 0,
      radius: 0.8, maxRadius: 3.8, strength: 6, heat: 0, frost: 0, falloff: 1.0, cKind: -1,
      age: 0, maxAge: 0.32, rgb: ench.rgb,
    });
    showToast(`✨ 武器附魔：${ench.icon} ${ench.name}`);
  }

  document.querySelectorAll('[data-weapon]').forEach((b) => b.addEventListener('click', () => selectWeapon(b.dataset.weapon)));
  document.querySelectorAll('[data-enchant]').forEach((b) => b.addEventListener('click', () => selectEnchant(+b.dataset.enchant)));

  // Global Weather & Environment Mode Switcher (Smooth Multi-Channel Blending — ZERO Snapping!)
  document.querySelectorAll('[data-weather]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wid = +btn.dataset.weather;
      state.weatherMode = wid;
      const wInfo = WEATHERS.find((w) => w.id === wid) || WEATHERS[0];
      document.getElementById('val-weather').textContent = `${wInfo.icon} ${wInfo.name}`;
      document.querySelectorAll('[data-weather]').forEach((b) => b.classList.toggle('active', +b.dataset.weather === wid));
      if (wid === 5) state.thunderTimer = 0.6;
      showToast(`🌦️ 正在平滑过渡至环境模式：${wInfo.icon} ${wInfo.name}`);
    });
  });

  // Real-Time Day-Night Cycle Controls (6 real minutes = full 24h cycle!)
  const rngTod = document.getElementById('rng-tod');
  const btnTodPause = document.getElementById('btn-tod-pause');
  if (rngTod) {
    rngTod.addEventListener('input', () => { state.dayNight.timeHours = +rngTod.value; });
  }
  if (btnTodPause) {
    btnTodPause.addEventListener('click', () => {
      state.dayNight.paused = !state.dayNight.paused;
      btnTodPause.textContent = state.dayNight.paused ? '▶ 继续' : '⏸ 暂停';
      btnTodPause.classList.toggle('active', state.dayNight.paused);
    });
  }
  document.querySelectorAll('[data-tod-spd]').forEach((b) => {
    b.addEventListener('click', () => {
      state.dayNight.speed = +b.dataset.todSpd;
      document.querySelectorAll('[data-tod-spd]').forEach((x) => x.classList.toggle('active', +x.dataset.todSpd === state.dayNight.speed));
      showToast(`⏱️ 昼夜流速：${state.dayNight.speed}× (${(360 / state.dayNight.speed).toFixed(0)}秒 = 24小时)`);
    });
  });
  document.querySelectorAll('[data-tod-set]').forEach((b) => {
    b.addEventListener('click', () => {
      state.dayNight.timeHours = +b.dataset.todSet;
      if (rngTod) rngTod.value = state.dayNight.timeHours.toFixed(2);
      showToast(`🌅 已切换时刻至 ${b.textContent}`);
    });
  });

  // Per-Skill Parameter Customizer UI
  const rngSkStr = document.getElementById('rng-sk-str');
  const rngSkRad = document.getElementById('rng-sk-rad');
  const rngSkDur = document.getElementById('rng-sk-dur');
  const rngSkSpread = document.getElementById('rng-sk-spread');
  const rngSkHeat = document.getElementById('rng-sk-heat');
  const rngSkFrost = document.getElementById('rng-sk-frost');
  const rngSkFalloff = document.getElementById('rng-sk-falloff');

  function syncSkillConfigUI() {
    if (!HAS_SKILLS || SKILLS.length === 0) return;
    const sk = SKILLS[state.activeSkill];
    const el = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];
    const noWindDownpour = sk.type === 'downpour' && el.id !== 'wind';
    document.getElementById('sk-cfg-title').textContent = `${sk.icon} 技能 [${sk.key}] ${sk.name} · 自定义`;
    rngSkStr.value = sk.strength;
    rngSkStr.disabled = noWindDownpour;
    rngSkRad.value = sk.radius;
    rngSkDur.value = sk.duration || 1.0;
    rngSkSpread.value = sk.spread || 0.36;
    rngSkHeat.value = sk.heat;
    rngSkFrost.value = sk.frost;
    rngSkFalloff.value = sk.falloff;
    document.getElementById('val-sk-str').textContent = noWindDownpour ? '0 (仅风属性有风)' : `${sk.strength}`;
    document.getElementById('val-sk-rad').textContent = `${sk.radius.toFixed(1)} m`;
    document.getElementById('val-sk-dur').textContent = `${(sk.duration || 0).toFixed(1)} s`;
    document.getElementById('val-sk-spread').textContent = `${(sk.spread || 0).toFixed(2)}`;
    document.getElementById('val-sk-heat').textContent = `${sk.heat.toFixed(1)}`;
    document.getElementById('val-sk-frost').textContent = `${sk.frost.toFixed(1)}`;
    document.getElementById('val-sk-falloff').textContent = `${sk.falloff.toFixed(2)}`;
    document.getElementById('row-sk-dur').style.display = sk.hasDur ? 'flex' : 'none';
    document.getElementById('row-sk-spread').style.display = sk.hasSpread ? 'flex' : 'none';
  }

  rngSkStr.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.strength = +rngSkStr.value;
    document.getElementById('val-sk-str').textContent = `${sk.strength}`;
  });
  rngSkRad.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.radius = +rngSkRad.value;
    document.getElementById('val-sk-rad').textContent = `${sk.radius.toFixed(1)} m`;
  });
  rngSkDur.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.duration = +rngSkDur.value;
    document.getElementById('val-sk-dur').textContent = `${sk.duration.toFixed(1)} s`;
  });
  rngSkSpread.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.spread = +rngSkSpread.value;
    document.getElementById('val-sk-spread').textContent = `${sk.spread.toFixed(2)}`;
  });
  rngSkHeat.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.heat = +rngSkHeat.value;
    document.getElementById('val-sk-heat').textContent = `${sk.heat.toFixed(1)}`;
  });
  rngSkFrost.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.frost = +rngSkFrost.value;
    document.getElementById('val-sk-frost').textContent = `${sk.frost.toFixed(1)}`;
  });
  rngSkFalloff.addEventListener('input', () => {
    const sk = SKILLS[state.activeSkill]; sk.falloff = +rngSkFalloff.value;
    document.getElementById('val-sk-falloff').textContent = `${sk.falloff.toFixed(2)}`;
  });
  document.getElementById('btn-sk-reset').addEventListener('click', (e) => {
    e.stopPropagation();
    Object.assign(SKILLS[state.activeSkill], DEFAULT_SKILLS[state.activeSkill]);
    syncSkillConfigUI();
    showToast(`↺ 已重置 [${SKILLS[state.activeSkill].name}] 默认参数`);
  });

  // Hero Movement Wind & Basic Attack Customizer UI
  document.getElementById('chk-hero-wind').addEventListener('change', (e) => {
    state.heroWind.enabled = e.target.checked;
  });
  document.getElementById('rng-hero-spd').addEventListener('input', (e) => {
    state.heroWind.moveSpeed = +e.target.value;
    document.getElementById('val-hero-spd').textContent = `${state.heroWind.moveSpeed.toFixed(1)} m/s`;
  });
  document.getElementById('rng-hero-wstr').addEventListener('input', (e) => {
    state.heroWind.strength = +e.target.value;
    document.getElementById('val-hero-wstr').textContent = `${state.heroWind.strength}`;
  });
  document.getElementById('rng-hero-wrad').addEventListener('input', (e) => {
    state.heroWind.radius = +e.target.value;
    document.getElementById('val-hero-wrad').textContent = `${state.heroWind.radius.toFixed(1)} m`;
  });

  document.getElementById('rng-atk-rad').addEventListener('input', (e) => {
    state.basicAttack.radius = +e.target.value;
    document.getElementById('val-atk-rad').textContent = `${state.basicAttack.radius.toFixed(1)} m`;
  });
  document.getElementById('rng-atk-arc').addEventListener('input', (e) => {
    state.basicAttack.arcDeg = +e.target.value;
    document.getElementById('val-atk-arc').textContent = `${state.basicAttack.arcDeg}°`;
  });
  document.getElementById('rng-atk-wind').addEventListener('input', (e) => {
    state.basicAttack.windStrength = +e.target.value;
    document.getElementById('val-atk-wind').textContent = `${state.basicAttack.windStrength}`;
  });
  document.getElementById('rng-atk-dmg').addEventListener('input', (e) => {
    state.basicAttack.dmgScale = +e.target.value;
    const bushHits = Math.ceil(1.0 / (0.36 * state.basicAttack.dmgScale));
    const oakHits = Math.ceil(1.0 / (0.21 * state.basicAttack.dmgScale));
    document.getElementById('val-atk-dmg').textContent = `${state.basicAttack.dmgScale.toFixed(1)}× (草1刀/灌木${bushHits}/橡树${oakHits})`;
  });

  // Editable Charged Basic Attack Timing/Power Sliders (move is fixed per weapon + active Enchantment!)
  document.getElementById('rng-chg-time').addEventListener('input', (e) => {
    state.basicAttack.chargeDuration = +e.target.value;
    document.getElementById('val-chg-time').textContent = `${state.basicAttack.chargeDuration.toFixed(1)} s`;
  });
  document.getElementById('rng-chg-rad').addEventListener('input', (e) => {
    state.basicAttack.chargeRadMult = +e.target.value;
    document.getElementById('val-chg-rad').textContent = `${state.basicAttack.chargeRadMult.toFixed(1)}×`;
  });
  document.getElementById('rng-chg-dmg').addEventListener('input', (e) => {
    state.basicAttack.chargeDmgMult = +e.target.value;
    document.getElementById('val-chg-dmg').textContent = `${state.basicAttack.chargeDmgMult.toFixed(1)}×`;
  });
  document.getElementById('rng-chg-wind').addEventListener('input', (e) => {
    state.basicAttack.chargeWind = +e.target.value;
    document.getElementById('val-chg-wind').textContent = `${state.basicAttack.chargeWind}`;
  });
  renderWeaponModBar();
  updateWeaponChargeBanner();

  function cancelSkillCharge(reasonToast = '') {
    if (!state.skillCharge.active) return false;
    state.skillCharge.active = false;
    state.skillCharge.elapsed = 0;
    state.skillCharge.canceled = true;
    if (reasonToast) showToast(reasonToast);
    return true;
  }

  function setMode(mode) {
    cancelSkillCharge();
    state.mode = mode;
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    canvas.style.cursor = mode === 'drag' ? 'grab' : 'crosshair';
  }

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  // Top Toggle Chips & Modular Console Window Manager
  const btnWindOv = document.getElementById('btn-toggle-wind');
  const btnChunkOv = document.getElementById('btn-toggle-chunks');
  const btnShadow = document.getElementById('btn-toggle-shadow');
  const btnPanel = document.getElementById('btn-toggle-panel');
  const dockLeft = document.getElementById('dock-left');
  const dockRight = document.getElementById('dock-right');
  let allDocksHidden = false;

  function syncConsolePill(winId) {
    const win = document.getElementById(winId);
    const pill = document.querySelector(`[data-win-toggle="${winId}"]`);
    const minBtn = document.querySelector(`[data-win-min="${winId}"]`);
    if (!win) return;
    // Keep missing hot-plug plugin windows & switcher pills cleanly hidden!
    const disabled = (winId === 'win-skill' && !HAS_SKILLS)
                  || (winId === 'win-attack' && !HAS_WEAPONS)
                  || (winId === 'win-veg' && !HAS_VEG_ASSETS)
                  || (winId === 'win-objects' && !HAS_PROPS);
    if (disabled) {
      win.classList.add('hidden');
      if (pill) pill.style.display = 'none';
      return;
    }
    const isHidden = win.classList.contains('hidden');
    const isMin = win.classList.contains('minimized');
    if (minBtn) minBtn.textContent = isMin ? '+' : '—';
    if (pill) {
      pill.classList.toggle('shown', !isHidden && !isMin);
      pill.classList.toggle('minimized', !isHidden && isMin);
    }
  }

  function syncAllConsolePills() {
    document.querySelectorAll('.console-win').forEach((w) => syncConsolePill(w.id));
  }

  function openConsole(winId) {
    const win = document.getElementById(winId);
    if (!win) return;
    if (allDocksHidden) togglePanel();
    win.classList.remove('hidden', 'minimized');
    syncConsolePill(winId);
  }

  function toggleMinConsole(winId) {
    const win = document.getElementById(winId);
    if (!win) return;
    win.classList.remove('hidden');
    win.classList.toggle('minimized');
    syncConsolePill(winId);
  }

  function hideConsole(winId) {
    const win = document.getElementById(winId);
    if (!win) return;
    win.classList.add('hidden');
    syncConsolePill(winId);
  }

  // Click launcher pill: hidden -> open; minimized -> expand; open -> hide!
  document.querySelectorAll('[data-win-toggle]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const id = pill.dataset.winToggle;
      const win = document.getElementById(id);
      if (!win) return;
      if (allDocksHidden) togglePanel();
      if (win.classList.contains('hidden')) {
        win.classList.remove('hidden', 'minimized');
      } else if (win.classList.contains('minimized')) {
        win.classList.remove('minimized');
      } else {
        win.classList.add('hidden');
      }
      syncConsolePill(id);
    });
  });

  // Click panel header -> toggle minimize/expand
  document.querySelectorAll('[data-win-head]').forEach((head) => {
    head.addEventListener('click', () => toggleMinConsole(head.dataset.winHead));
  });
  document.querySelectorAll('[data-win-min]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMinConsole(btn.dataset.winMin);
    });
  });
  document.querySelectorAll('[data-win-hide]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideConsole(btn.dataset.winHide);
    });
  });
  document.getElementById('btn-min-all').addEventListener('click', () => {
    document.querySelectorAll('.console-win').forEach((w) => {
      if (!w.classList.contains('hidden')) w.classList.add('minimized');
      syncConsolePill(w.id);
    });
  });

  function toggleWindOverlay() {
    state.showWindOverlay = !state.showWindOverlay;
    btnWindOv.classList.toggle('on', state.showWindOverlay);
  }
  function toggleChunkOverlay() {
    state.showChunkOverlay = !state.showChunkOverlay;
    btnChunkOv.classList.toggle('on', state.showChunkOverlay);
  }
  function toggleShadow() {
    state.shadowEnabled = !state.shadowEnabled;
    btnShadow.classList.toggle('on', state.shadowEnabled);
  }
  const mobileBackdrop = document.getElementById('mobile-drawer-backdrop');
  const mobTopPanelBtn = document.getElementById('mob-top-panel-btn');
  const btnUiMode = document.getElementById('btn-ui-mode');
  let uiModeOverride = null; // null = auto | 'mobile' | 'desktop'
  try {
    const saved = localStorage.getItem('wf_ui_mode');
    if (saved === 'mobile' || saved === 'desktop') uiModeOverride = saved;
  } catch (_) {}

  function detectAutoMobile() {
    const narrow = window.innerWidth <= 900;
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const mobileUA = /Android|iPhone|iPad|iPod|HarmonyOS|Mobile/i.test(navigator.userAgent || '');
    return narrow || coarse || (navigator.maxTouchPoints > 0 && mobileUA);
  }
  function isMobileLayout() {
    if (uiModeOverride === 'mobile') return true;
    if (uiModeOverride === 'desktop') return false;
    return detectAutoMobile();
  }
  function syncMobileLayoutClass() {
    const mob = isMobileLayout();
    document.body.classList.toggle('mobile-ui', mob);
    if (mobileBackdrop) mobileBackdrop.classList.toggle('show', mob && !allDocksHidden);
    if (mobTopPanelBtn) mobTopPanelBtn.classList.toggle('on', !allDocksHidden);
    if (btnUiMode) btnUiMode.textContent = mob ? '🖥️ PC版' : '📱 移动版';
  }
  function setDocksHidden(hidden) {
    allDocksHidden = hidden;
    dockLeft.classList.toggle('all-hidden', allDocksHidden);
    dockRight.classList.toggle('all-hidden', allDocksHidden);
    btnPanel.classList.toggle('on', !allDocksHidden);
    if (mobileBackdrop) mobileBackdrop.classList.toggle('show', isMobileLayout() && !allDocksHidden);
    if (mobTopPanelBtn) mobTopPanelBtn.classList.toggle('on', !allDocksHidden);
  }
  function togglePanel() { setDocksHidden(!allDocksHidden); }

  if (mobTopPanelBtn) mobTopPanelBtn.addEventListener('click', togglePanel);
  if (btnUiMode) {
    btnUiMode.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextMob = !isMobileLayout();
      uiModeOverride = nextMob ? 'mobile' : 'desktop';
      try { localStorage.setItem('wf_ui_mode', uiModeOverride); } catch (_) {}
      setDocksHidden(nextMob); // Tuck consoles on mobile, show on desktop
      syncMobileLayoutClass();
      showToast(nextMob ? '📱 已切换为移动端触控界面' : '🖥️ 已切换为 PC 桌面界面');
    });
  }
  if (mobileBackdrop) {
    mobileBackdrop.addEventListener('click', () => { if (!allDocksHidden) togglePanel(); });
  }
  // Start with console drawer tucked away on phones so the 3D WebGPU world is immediately full-screen!
  setDocksHidden(isMobileLayout());
  syncMobileLayoutClass();
  window.addEventListener('resize', syncMobileLayoutClass);
  btnWindOv.addEventListener('click', toggleWindOverlay);
  btnChunkOv.addEventListener('click', toggleChunkOverlay);
  btnShadow.addEventListener('click', toggleShadow);
  btnPanel.addEventListener('click', togglePanel);
  syncAllConsolePills();

  // ===================== Optional Hot-Pluggable Monsters Plugin Initialization =====================
  // If monsters.js is deleted/missing, WF.Monsters is undefined and everything below skips cleanly!
  let heroHitFlash = 0;
  let camShake = 0;
  let hitVignetteTimer = null;

  function triggerHeroHit(strength = 0.6) {
    // Visual feedback ONLY — Hero never loses HP or dies!
    heroHitFlash = 0.24;
    camShake = Math.max(camShake, strength * 0.48);
    const vig = document.getElementById('hit-vignette');
    if (vig) {
      vig.classList.add('flash');
      clearTimeout(hitVignetteTimer);
      hitVignetteTimer = setTimeout(() => vig.classList.remove('flash'), 190);
    }
  }

  function registerConsoleWin(winId, pillLabel) {
    const win = document.getElementById(winId);
    if (!win) return;
    const head = win.querySelector(`[data-win-head="${winId}"]`);
    const minB = win.querySelector(`[data-win-min="${winId}"]`);
    const hidB = win.querySelector(`[data-win-hide="${winId}"]`);
    head?.addEventListener('click', () => toggleMinConsole(winId));
    minB?.addEventListener('click', (e) => { e.stopPropagation(); toggleMinConsole(winId); });
    hidB?.addEventListener('click', (e) => { e.stopPropagation(); hideConsole(winId); });

    const bar = document.getElementById('console-bar');
    if (bar) {
      const pill = document.createElement('button');
      pill.className = 'dock-pill minimized';
      pill.dataset.winToggle = winId;
      pill.textContent = pillLabel;
      pill.addEventListener('click', () => {
        if (allDocksHidden) togglePanel();
        if (win.classList.contains('hidden')) win.classList.remove('hidden', 'minimized');
        else if (win.classList.contains('minimized')) win.classList.remove('minimized');
        else win.classList.add('hidden');
        syncConsolePill(winId);
      });
      bar.appendChild(pill);
    }
    syncConsolePill(winId);
  }

  // Bind Core Services (PhysicsService, ObstacleService, CombatService) for zero-coupling plugin access!
  WF.Services.obstacles.bind({
    resolveCircle: resolveObstacleCircle,
    steerAround: steerAroundObstacles,
    raycastSegment: raycastObstacleSegment,
  });
  WF.Services.physics.registerImpulseHandler(applyWorldImpactImpulse);

  const hostAPI = {
    uploadMesh,
    showToast,
    triggerHeroHit,
    registerConsoleWin,
    resolveObstacleCircle,
    steerAroundObstacles,
    raycastObstacleSegment,
    dataChannel: WF.DataChannel,
    services: WF.Services,
    getHeroPos: () => ({ x: hero.x, y: WF.terrainHeight(hero.x, hero.z), z: hero.z }),
    // Lets Colossal Boss footsteps, bull-charges, leap-slams & Elite attacks physically smash trees via ActionChannel!
    smashEnvironment: (x, z, radius, dirX = 0, dirZ = 1, dmg = 3.5, enchant = 0) => {
      WF.DataChannel.pushAttack(x, z, radius, dirX, dirZ, -1.1, dmg, enchant);
      hitBiomePropsWithSlash(x, z, radius, dirX, dirZ, -1.1, dmg, 1.5);
    },
    emitBurst: (x, y, z, r, g, b, count, kind = 5.0) => {
      const arr = new Float32Array(count * 12);
      for (let i = 0; i < count; i++) {
        const base = i * 12;
        const a = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 6.5;
        arr[base + 0] = x + (Math.random() - 0.5) * 0.8;
        arr[base + 1] = y + Math.random() * 0.8;
        arr[base + 2] = z + (Math.random() - 0.5) * 0.8;
        arr[base + 3] = 0.7 + Math.random() * 1.1;
        arr[base + 4] = Math.cos(a) * spd;
        arr[base + 5] = 3.0 + Math.random() * 5.5;
        arr[base + 6] = Math.sin(a) * spd;
        arr[base + 7] = 0.09 + Math.random() * 0.09;
        arr[base + 8] = r; arr[base + 9] = g; arr[base + 10] = b; arr[base + 11] = kind;
      }
      const baseSlot = 24576 + (cpuDebrisCursor % 4096);
      const fit = Math.min(count, 28672 - baseSlot);
      device.queue.writeBuffer(particleBuf, baseSlot * 48, arr, 0, fit * 12);
      cpuDebrisCursor = (cpuDebrisCursor + count) % 4096;
    },
  };

  if (WF.Monsters) {
    WF.Monsters.init(hostAPI);
    WF.Services.combat.bind(WF.Monsters);
    // Populate monsters for the initially loaded 5x5 chunks around origin
    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const b = chunkBounds[cid];
      if (b) WF.Monsters.onChunkLoaded(cid, b.cx, b.cz, worldSeed);
    }
  }
  WF.Registry.initAll(hostAPI);
  for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
    const b = chunkBounds[cid];
    if (b) WF.Registry.onChunkLoaded(cid, b.cx, b.cz, worldSeed);
  }

  // Interactive Wind Compass Canvas
  const compassCanvas = document.getElementById('wind-compass');
  const cctx = compassCanvas.getContext('2d');
  const rngWindAngle = document.getElementById('rng-wind-angle');
  const rngWindSpeed = document.getElementById('rng-wind-speed');
  const rngWindGust  = document.getElementById('rng-wind-gust');

  function drawWindCompass() {
    const w = compassCanvas.width, h = compassCanvas.height;
    const cx = w / 2, cy = h / 2, r = w * 0.44;
    cctx.clearRect(0, 0, w, h);

    // Subtle dark disc background
    cctx.fillStyle = 'rgba(12, 20, 34, 0.92)';
    cctx.beginPath();
    cctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    cctx.fill();

    // Concentric rings
    cctx.strokeStyle = 'rgba(130, 185, 240, 0.34)';
    cctx.lineWidth = 1;
    for (const f of [0.33, 0.66, 1.0]) {
      cctx.beginPath();
      cctx.arc(cx, cy, r * f, 0, Math.PI * 2);
      cctx.stroke();
    }
    // Crosshair + N/E/S/W
    cctx.beginPath();
    cctx.moveTo(cx - r, cy); cctx.lineTo(cx + r, cy);
    cctx.moveTo(cx, cy - r); cctx.lineTo(cx, cy + r);
    cctx.stroke();

    cctx.fillStyle = '#c8e4ff';
    cctx.font = 'bold 9px monospace';
    cctx.textAlign = 'center';
    cctx.fillText('N', cx, 11);
    cctx.fillText('S', cx, h - 4);
    cctx.fillText('E', w - 7, cy + 3);
    cctx.fillText('W', 7, cy + 3);

    // Wind vector arrow
    const rad = (state.windAngleDeg * Math.PI) / 180;
    const mag = Math.max(0.22, Math.min(1.0, state.windSpeed / 28.0)) * r;
    const ex = cx + Math.cos(rad) * mag;
    const ey = cy + Math.sin(rad) * mag;

    cctx.strokeStyle = '#56d4ff';
    cctx.lineWidth = 3.0;
    cctx.beginPath();
    cctx.moveTo(cx, cy);
    cctx.lineTo(ex, ey);
    cctx.stroke();

    // Center dot
    cctx.fillStyle = '#ffffff';
    cctx.beginPath();
    cctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
    cctx.fill();

    // Arrowhead
    const headLen = 9;
    cctx.fillStyle = '#9beeff';
    cctx.beginPath();
    cctx.moveTo(ex, ey);
    cctx.lineTo(ex - headLen * Math.cos(rad - 0.45), ey - headLen * Math.sin(rad - 0.45));
    cctx.lineTo(ex - headLen * Math.cos(rad + 0.45), ey - headLen * Math.sin(rad + 0.45));
    cctx.closePath();
    cctx.fill();

    // Sync sliders & text
    document.getElementById('val-wind-angle').textContent = `${Math.round(state.windAngleDeg)}°`;
    document.getElementById('val-wind-speed').textContent = `${state.windSpeed.toFixed(1)} m/s`;
    document.getElementById('val-wind-gust').textContent  = `${state.windGust.toFixed(1)}`;
    rngWindAngle.value = state.windAngleDeg;
    rngWindSpeed.value = state.windSpeed;
    rngWindGust.value  = state.windGust;
  }

  let compassDragging = false;
  function updateCompassFromEvent(e) {
    const rect = compassCanvas.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    const dist = Math.min(1, Math.hypot(dx, dy) / (rect.width * 0.44));
    state.windAngleDeg = Math.round(deg);
    state.windSpeed = Math.round(dist * 28 * 5) / 5;
    drawWindCompass();
  }
  compassCanvas.addEventListener('pointerdown', (e) => {
    compassDragging = true;
    compassCanvas.setPointerCapture(e.pointerId);
    updateCompassFromEvent(e);
  });
  compassCanvas.addEventListener('pointermove', (e) => { if (compassDragging) updateCompassFromEvent(e); });
  compassCanvas.addEventListener('pointerup', () => { compassDragging = false; });

  rngWindAngle.addEventListener('input', () => { state.windAngleDeg = +rngWindAngle.value; drawWindCompass(); });
  rngWindSpeed.addEventListener('input', () => { state.windSpeed = +rngWindSpeed.value; drawWindCompass(); });
  rngWindGust.addEventListener('input',  () => { state.windGust = +rngWindGust.value; drawWindCompass(); });

  const WIND_PRESETS = {
    calm:      { speed: 2.2,  gust: 1.5 },
    breeze:    { speed: 8.5,  gust: 5.5 },
    gale:      { speed: 17.5, gust: 10.5 },
    hurricane: { speed: 26.5, gust: 15.0 },
  };
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = WIND_PRESETS[btn.dataset.preset];
      state.windSpeed = p.speed;
      state.windGust = p.gust;
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      drawWindCompass();
    });
  });

  // Interactive 3D Object List & Inspector UI
  const objListEl = document.getElementById('obj-list');
  const selObjCard = document.getElementById('selected-obj-card');
  const chkObjEn = document.getElementById('chk-obj-enabled');
  const rngObjStr = document.getElementById('rng-obj-str');
  const rngObjRad = document.getElementById('rng-obj-rad');
  const rngObjAngle = document.getElementById('rng-obj-angle');

  function getSelectedObj() {
    return interactiveObjects.find((o) => o.id === selectedObjId) || null;
  }

  function refreshObjectUI() {
    document.getElementById('obj-count-lbl').textContent = `${interactiveObjects.length} 个`;
    objListEl.innerHTML = '';
    const icons = { fan: '🌀', vortex: '🔮', fire: '🔥', frost: '❄️', orb: '⚪', crate: '🪵', metalcrate: '⚙️' };
    for (const obj of interactiveObjects) {
      const b = document.createElement('button');
      b.className = 'btn' + (obj.id === selectedObjId ? ' active' : '');
      b.textContent = `${icons[obj.kind] || '•'} ${obj.name}`;
      b.addEventListener('click', () => {
        selectedObjId = obj.id;
        refreshObjectUI();
      });
      objListEl.appendChild(b);
    }

    const sel = getSelectedObj();
    if (sel) {
      selObjCard.classList.add('show');
      document.getElementById('sel-obj-title').textContent = sel.name;
      const matEl = document.getElementById('val-obj-mat');
      const mKg = Math.round((sel.mass || OBJ_DEFAULT_MASS[sel.kind] || 60) + (sel.kind === 'crate' ? (sel.wet || 0) * 13 : 0));
      if (matEl) matEl.textContent = `${MATERIAL_LABELS[sel.material || 'stone'] || '🪨 石材'} · ⚖️ ${mKg} kg`;
      chkObjEn.checked = sel.enabled;
      rngObjStr.value = sel.strength;
      rngObjRad.value = sel.radius;
      rngObjAngle.value = sel.angle;
      document.getElementById('val-obj-str').textContent = sel.strength.toFixed(1);
      document.getElementById('val-obj-rad').textContent = `${sel.radius.toFixed(1)} m`;
      document.getElementById('val-obj-angle').textContent = `${Math.round(sel.angle)}°`;
      document.getElementById('row-obj-angle').style.display = sel.kind === 'fan' ? 'flex' : 'none';
    } else {
      selObjCard.classList.remove('show');
    }
  }

  chkObjEn.addEventListener('change', () => { const s = getSelectedObj(); if (s) s.enabled = chkObjEn.checked; });
  rngObjStr.addEventListener('input', () => {
    const s = getSelectedObj();
    if (s) { s.strength = +rngObjStr.value; document.getElementById('val-obj-str').textContent = s.strength.toFixed(1); }
  });
  rngObjRad.addEventListener('input', () => {
    const s = getSelectedObj();
    if (s) { s.radius = +rngObjRad.value; document.getElementById('val-obj-rad').textContent = `${s.radius.toFixed(1)} m`; }
  });
  rngObjAngle.addEventListener('input', () => {
    const s = getSelectedObj();
    if (s) { s.angle = +rngObjAngle.value; document.getElementById('val-obj-angle').textContent = `${Math.round(s.angle)}°`; }
  });
  document.getElementById('btn-del-obj').addEventListener('click', () => {
    const idx = interactiveObjects.findIndex((o) => o.id === selectedObjId);
    if (idx >= 0) {
      interactiveObjects.splice(idx, 1);
      selectedObjId = null;
      refreshObjectUI();
    }
  });

  document.querySelectorAll('[data-spawn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.spawn;
      const names = { fan: '定向风机', vortex: '漩涡图腾', fire: '烈焰火盆', frost: '寒冰水晶', orb: '可推风球', crate: '物理木箱', metalcrate: '金属铁箱' };
      const mats  = { fan: 'metal', vortex: 'stone', fire: 'metal', frost: 'ice', orb: 'metal', crate: 'wood', metalcrate: 'metal' };
      const ang = Math.random() * Math.PI * 2;
      const sx = hero.x + Math.cos(ang) * 5.2;
      const sz = hero.z + Math.sin(ang) * 5.2;
      const obj = {
        id: nextObjId++,
        kind,
        material: mats[kind] || 'stone',
        mass: OBJ_DEFAULT_MASS[kind] || 60,
        name: `${names[kind]} #${nextObjId - 1}`,
        x: sx,
        z: sz,
        y: WF.terrainHeight(sx, sz) + (kind === 'orb' ? 1.5 : kind === 'crate' || kind === 'metalcrate' ? 1.8 : 0),
        angle: state.windAngleDeg,
        strength: kind === 'fan' || kind === 'vortex' ? 18 : kind === 'orb' ? 20 : kind === 'crate' || kind === 'metalcrate' ? 0 : 8,
        radius: kind === 'fan' ? 14 : kind === 'vortex' ? 11 : kind === 'crate' || kind === 'metalcrate' ? 4 : 8,
        enabled: true,
        spin: Math.random() * 3,
        pitch: 0,
        burning: 0, wet: 0, hotMetal: 0,
        vx: kind === 'orb' ? Math.cos(ang) * 4 : 0,
        vy: kind === 'crate' || kind === 'metalcrate' || kind === 'orb' ? 2.5 : 0,
        vz: kind === 'orb' ? Math.sin(ang) * 4 : 0,
      };
      interactiveObjects.push(obj);
      selectedObjId = obj.id;
      setMode('drag');
      openConsole('win-objects');
      refreshObjectUI();
      showToast(`已放置 ${obj.name} (${MATERIAL_LABELS[obj.material]})`);
    });
  });

  // Vegetation & Lifecycle Controls
  document.getElementById('sel-brush-species').addEventListener('change', (e) => { state.brushSpecies = +e.target.value; });
  document.getElementById('rng-brush-rad').addEventListener('input', (e) => {
    state.brushRadius = +e.target.value;
    document.getElementById('val-brush-rad').textContent = `${state.brushRadius.toFixed(1)} m`;
  });
  document.getElementById('rng-burn-dur').addEventListener('input', (e) => {
    state.burnDuration = +e.target.value;
    document.getElementById('val-burn-dur').textContent = `${state.burnDuration.toFixed(1)} s`;
  });
  document.getElementById('rng-regrow-dur').addEventListener('input', (e) => {
    state.regrowDuration = +e.target.value;
    document.getElementById('val-regrow-dur').textContent = `${state.regrowDuration.toFixed(1)} s`;
  });
  document.getElementById('rng-freeze-dur').addEventListener('input', (e) => {
    state.freezeDuration = +e.target.value;
    document.getElementById('val-freeze-dur').textContent = `${state.freezeDuration.toFixed(1)} s`;
  });
  document.getElementById('chk-fire-spread').addEventListener('change', (e) => { state.fireSpread = e.target.checked; });
  document.getElementById('btn-heal-all').addEventListener('click', () => {
    WF.DataChannel.pushHealAll(); // Global heal & regrow via ActionChannel
    showToast('🌱 全局植被已复苏并解冻！');
  });
  document.getElementById('btn-regen-pcg').addEventListener('click', () => {
    const cx = Math.floor(hero.x / C.CHUNK_SIZE);
    const cz = Math.floor(hero.z / C.CHUNK_SIZE);
    loadPCGWorld(worldSeed + 137, cx, cz, true);
    showToast(`🎲 已重新 PCG 生成无限世界 (Seed ${worldSeed}) — 活跃 ${activeChunkCount} 区块 / ${totalVegCount.toLocaleString()} 株`);
  });

  function summonObjectsNearHero() {
    const offsets = [[-12.0, 6.5], [11.5, -8.0], [-12.5, -9.0], [11.0, 7.5], [3.5, 4.5], [-4.2, 3.8]];
    interactiveObjects.forEach((obj, idx) => {
      const off = offsets[idx % offsets.length];
      const ang = idx * 1.3;
      obj.x = hero.x + (idx < offsets.length ? off[0] : Math.cos(ang) * 7.5);
      obj.z = hero.z + (idx < offsets.length ? off[1] : Math.sin(ang) * 7.5);
      obj.y = WF.terrainHeight(obj.x, obj.z) + (obj.kind === 'orb' ? 1.2 : obj.kind === 'crate' ? 1.0 : 0);
      obj.vx = 0; obj.vy = 0; obj.vz = 0;
    });
  }

  function teleportHero(tx, tz) {
    if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
      showToast('⚠️ 请输入有效的数字坐标');
      return;
    }
    // Clamp within comfortable JS/float32 precision (±500,000m = 1,000km span!)
    tx = Math.max(-500000, Math.min(500000, tx));
    tz = Math.max(-500000, Math.min(500000, tz));

    const prevX = hero.x, prevZ = hero.z;
    hero.x = tx; hero.z = tz; hero.vx = 0; hero.vz = 0; hero.dashTimer = 0;
    cam.focusX = tx; cam.focusZ = tz;
    dynamicSkills.length = 0;

    // Snap local wind domain immediately to new coordinate
    gridOriginX = Math.floor(tx - C.WIND_GRID * 0.5);
    gridOriginZ = Math.floor(tz - C.WIND_GRID * 0.5);

    // Unload old distant chunks & load new 5x5 neighborhood around destination
    const cx = Math.floor(tx / C.CHUNK_SIZE);
    const cz = Math.floor(tz / C.CHUNK_SIZE);
    loadPCGWorld(worldSeed, cx, cz, false);
    initParticles(tx, tz);

    const carry = document.getElementById('chk-tp-carry');
    if (carry && carry.checked) {
      const dx = tx - prevX, dz = tz - prevZ;
      for (const obj of interactiveObjects) {
        obj.x += dx; obj.z += dz;
        obj.y = WF.terrainHeight(obj.x, obj.z) + (obj.kind === 'orb' ? 1.0 : obj.kind === 'crate' ? 0.65 : 0);
        obj.vx = 0; obj.vy = 0; obj.vz = 0;
      }
    }

    document.getElementById('inp-tp-x').value = Math.round(tx);
    document.getElementById('inp-tp-z').value = Math.round(tz);
    showToast(`⚡ 已传送至 (${Math.round(tx)}, ${Math.round(tz)}) · 区块 (${cx}, ${cz}) · 已自动卸载旧区块`);
  }

  const inpTpX = document.getElementById('inp-tp-x');
  const inpTpZ = document.getElementById('inp-tp-z');
  const triggerInputTeleport = () => teleportHero(parseFloat(inpTpX.value), parseFloat(inpTpZ.value));

  document.getElementById('btn-teleport').addEventListener('click', triggerInputTeleport);
  inpTpX.addEventListener('keydown', (e) => { if (e.key === 'Enter') triggerInputTeleport(); });
  inpTpZ.addEventListener('keydown', (e) => { if (e.key === 'Enter') triggerInputTeleport(); });

  document.querySelectorAll('[data-tp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [x, z] = btn.dataset.tp.split(',').map(Number);
      teleportHero(x, z);
    });
  });

  document.getElementById('btn-tp-rand').addEventListener('click', () => {
    const rx = Math.round((Math.random() - 0.5) * 20000);
    const rz = Math.round((Math.random() - 0.5) * 20000);
    teleportHero(rx, rz);
  });

  // 5 One-Click Biome Teleport Buttons (Forest, Desert, Snow, Lava, Rainforest)
  document.querySelectorAll('[data-tp-biome]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bId = parseInt(btn.dataset.tpBiome, 10);
      const pos = WF.findBiomeCoordinate(bId);
      const info = WF.BIOMES[bId];
      teleportHero(pos.x, pos.z);
      showToast(`${info.icon} 已传送至【${info.name}】(${pos.x}, ${pos.z})`);
    });
  });

  document.getElementById('btn-summon-objs').addEventListener('click', () => {
    summonObjectsNearHero();
    showToast('🧲 已将全部 3D 交互物件召回至主角身边');
  });

  const rngZoom = document.getElementById('rng-zoom');
  rngZoom.addEventListener('input', () => {
    state.zoom = +rngZoom.value;
    document.getElementById('val-zoom').textContent = `${state.zoom.toFixed(2)}×`;
  });

  // ===================== Keyboard & Canvas Pointer Events =====================
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    keys[k] = true;

    if (e.key >= '1' && e.key <= '6') { selectSkill(parseInt(e.key, 10) - 1); }
    else if (e.key === '7') { selectElement(0); }
    else if (e.key === '8') { selectElement(1); }
    else if (e.key === '9') { selectElement(2); }
    else if (e.key === '0') { selectElement(3); }
    else if (e.key === '-' || e.key === '_') { selectElement(4); }
    else if (e.key === '=' || e.key === '+') { selectElement(5); }
    else if (k === 'z' && HAS_WEAPONS && WEAPON_KEYS.length > 0) {
      const nextIdx = (WEAPON_KEYS.indexOf(state.weapon) + 1) % WEAPON_KEYS.length;
      selectWeapon(WEAPON_KEYS[nextIdx]);
    }
    else if (k === 'x' && HAS_WEAPONS) {
      selectEnchant((state.weaponEnchant + 1) % ENCHANTS.length);
    }
    else if (k === 'q') setMode('skill');
    else if (k === 'f') setMode('attack');
    else if (k === 'e') setMode('add');
    else if (k === 'r') setMode('remove');
    else if (k === 't') setMode('drag');
    else if (k === 'v') toggleWindOverlay();
    else if (k === 'b') toggleChunkOverlay();
    else if (k === 'h') toggleShadow();
    else if (e.key === 'Tab') { e.preventDefault(); togglePanel(); }
    else if (e.code === 'Space') {
      e.preventDefault();
      cancelSkillCharge('🚫 冲刺打断蓄力，施法已取消');
      // Quick velocity dash toward cursor or movement direction!
      const dx = pointer.worldX - hero.x, dz = pointer.worldZ - hero.z;
      const len = Math.hypot(dx, dz) || 1;
      hero.dashDirX = dx / len;
      hero.dashDirZ = dz / len;
      hero.dashTimer = 0.38;
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  function updatePointerNDC(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.ndcY = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    pointer.hasMoved = true;
    updateCursorWorld();
  }

  // ===================== Mobile Virtual Joystick, ARPG Buttons & 2-Finger Pinch-to-Zoom =====================
  const joyInput = { active: false, pointerId: -1, x: 0, z: 0 };
  const mobHoldState = { skillBtn: false, attackBtn: false };
  const activeCanvasTouches = new Map();
  let pinchStartDist = 0, pinchStartZoom = 1.0;

  function getMobileAimWorld(preferDist = 12.0) {
    // Auto-lock nearest living monster within range for crisp mobile ARPG feel; otherwise aim ahead along hero.yaw!
    let best = null, bestD = preferDist + 8.0;
    const mobs = WF.Monsters?.active;
    if (mobs && mobs.length > 0) {
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (m.state === 'ragdoll') continue;
        const d = Math.hypot(m.x - hero.x, m.z - hero.z);
        if (d < bestD) { bestD = d; best = m; }
      }
    }
    if (best) return { x: best.x, z: best.z };
    const fX = Math.sin(hero.yaw), fZ = Math.cos(hero.yaw);
    return { x: hero.x + fX * preferDist, z: hero.z + fZ * preferDist };
  }

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');
  if (joyZone && joyKnob) {
    const updateJoy = (clientX, clientY) => {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.36;
      const dx = clientX - cx, dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const nx = dist > 1 ? dx / dist : 0;
      const ny = dist > 1 ? dy / dist : 0;
      joyKnob.style.transform = `translate(${(nx * clamped).toFixed(1)}px, ${(ny * clamped).toFixed(1)}px)`;
      const mag = clamped / maxR;
      joyInput.x = mag > 0.12 ? nx * mag : 0;
      joyInput.z = mag > 0.12 ? ny * mag : 0;
    };
    const resetJoy = () => {
      joyInput.active = false; joyInput.pointerId = -1; joyInput.x = 0; joyInput.z = 0;
      joyZone.classList.remove('active');
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      joyInput.active = true; joyInput.pointerId = e.pointerId;
      joyZone.classList.add('active');
      joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (!joyInput.active || e.pointerId !== joyInput.pointerId) return;
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointerup', (e) => { if (e.pointerId === joyInput.pointerId) resetJoy(); });
    joyZone.addEventListener('pointercancel', (e) => { if (e.pointerId === joyInput.pointerId) resetJoy(); });
  }

  // Mobile Action Buttons (respect hot-pluggable plugins cleanly!)
  const mobBtnAttack  = document.getElementById('mob-btn-attack');
  const mobBtnSkill   = document.getElementById('mob-btn-skill');
  const mobBtnDash    = document.getElementById('mob-btn-dash');
  const mobBtnWeapon  = document.getElementById('mob-btn-weapon');
  const mobBtnEnchant = document.getElementById('mob-btn-enchant');

  if (!HAS_WEAPONS) {
    if (mobBtnAttack)  mobBtnAttack.style.display  = 'none';
    if (mobBtnWeapon)  mobBtnWeapon.style.display  = 'none';
    if (mobBtnEnchant) mobBtnEnchant.style.display = 'none';
  }
  if (!HAS_SKILLS && mobBtnSkill) mobBtnSkill.style.display = 'none';

  if (mobBtnAttack && HAS_WEAPONS) {
    const releaseMobAtk = () => {
      mobBtnAttack.classList.remove('pressed');
      if (!mobHoldState.attackBtn) return;
      mobHoldState.attackBtn = false;
      const elapsed = state.basicAttack.chargeElapsed;
      state.basicAttack.charging = false;
      state.basicAttack.chargeButton = -1;
      state.basicAttack.chargeElapsed = 0;
      const aim = getMobileAimWorld(10.0);
      pointer.worldX = aim.x; pointer.worldZ = aim.z; pointer.valid = true;
      if (elapsed >= 0.24) {
        const ratio = Math.min(1.0, elapsed / Math.max(0.3, state.basicAttack.chargeDuration));
        triggerChargedAttack(aim.x, aim.z, ratio);
      } else {
        triggerBasicAttack(aim.x, aim.z);
      }
    };
    mobBtnAttack.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      mobBtnAttack.setPointerCapture(e.pointerId);
      mobBtnAttack.classList.add('pressed');
      mobHoldState.attackBtn = true;
      const aim = getMobileAimWorld(10.0);
      pointer.worldX = aim.x; pointer.worldZ = aim.z; pointer.valid = true;
      state.basicAttack.charging = true;
      state.basicAttack.chargeButton = 99;
      state.basicAttack.chargeElapsed = 0;
    });
    mobBtnAttack.addEventListener('pointerup', releaseMobAtk);
    mobBtnAttack.addEventListener('pointercancel', releaseMobAtk);
  }

  if (mobBtnSkill && HAS_SKILLS) {
    const releaseMobSkill = () => {
      mobBtnSkill.classList.remove('pressed');
      if (!mobHoldState.skillBtn) return;
      mobHoldState.skillBtn = false;
      const wasActive = state.skillCharge.active;
      const elapsed = state.skillCharge.elapsed;
      const skIdx = state.skillCharge.skillIdx;
      state.skillCharge.active = false;
      state.skillCharge.elapsed = 0;
      state.skillCharge.canceled = false;
      if (wasActive) {
        const ratio = elapsed < 0.12 ? 0.0 : Math.min(1.0, (elapsed - 0.12) / Math.max(0.25, state.skillCharge.maxDur - 0.12));
        const aim = getMobileAimWorld(14.0);
        triggerSkillWithCharge(skIdx, aim.x, aim.z, ratio);
      }
    };
    mobBtnSkill.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      mobBtnSkill.setPointerCapture(e.pointerId);
      mobBtnSkill.classList.add('pressed');
      mobHoldState.skillBtn = true;
      const aim = getMobileAimWorld(14.0);
      pointer.worldX = aim.x; pointer.worldZ = aim.z; pointer.valid = true;
      state.skillCharge.active = true;
      state.skillCharge.skillIdx = state.activeSkill;
      state.skillCharge.elapsed = 0;
      state.skillCharge.canceled = false;
      hero.vx *= 0.15; hero.vz *= 0.15;
    });
    mobBtnSkill.addEventListener('pointerup', releaseMobSkill);
    mobBtnSkill.addEventListener('pointercancel', releaseMobSkill);
  }

  if (mobBtnDash) {
    mobBtnDash.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      cancelSkillCharge('🚫 冲刺打断蓄力，施法已取消');
      const jLen = Math.hypot(joyInput.x, joyInput.z);
      hero.dashDirX = jLen > 0.15 ? joyInput.x / jLen : Math.sin(hero.yaw);
      hero.dashDirZ = jLen > 0.15 ? joyInput.z / jLen : Math.cos(hero.yaw);
      hero.dashTimer = 0.38;
    });
  }
  if (mobBtnWeapon && HAS_WEAPONS) {
    mobBtnWeapon.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextIdx = (WEAPON_KEYS.indexOf(state.weapon) + 1) % WEAPON_KEYS.length;
      selectWeapon(WEAPON_KEYS[nextIdx]);
    });
  }
  if (mobBtnEnchant && HAS_WEAPONS) {
    mobBtnEnchant.addEventListener('click', (e) => {
      e.stopPropagation();
      selectEnchant((state.weaponEnchant + 1) % ENCHANTS.length);
    });
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      activeCanvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeCanvasTouches.size === 2) {
        // 2-Finger Pinch-to-Zoom starts: cleanly cancel any accidental single-finger cast/charge!
        cancelSkillCharge();
        state.basicAttack.charging = false;
        pointer.down = false;
        draggingObj = null;
        const pts = Array.from(activeCanvasTouches.values());
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        pinchStartZoom = state.zoom;
        return;
      }
      if (activeCanvasTouches.size > 2) return;
    }
    updatePointerNDC(e);
    // Right-click starts Basic Attack / Hold-to-Charge immediately from ANY mode (when Weapons plugin loaded!)
    if (e.button === 2) {
      if (!HAS_WEAPONS) return;
      state.basicAttack.charging = true;
      state.basicAttack.chargeButton = 2;
      state.basicAttack.chargeElapsed = 0;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0) return;
    pointer.down = true;
    canvas.setPointerCapture(e.pointerId);

    if (state.mode === 'attack') {
      if (!HAS_WEAPONS) return;
      state.basicAttack.charging = true;
      state.basicAttack.chargeButton = 0;
      state.basicAttack.chargeElapsed = 0;
    } else if (state.mode === 'drag') {
      const picked = pickInteractiveObject(pointer.worldX, pointer.worldZ);
      if (picked) {
        selectedObjId = picked.id;
        draggingObj = picked;
        canvas.style.cursor = 'grabbing';
        openConsole('win-objects');
        refreshObjectUI();
      } else {
        selectedObjId = null;
        refreshObjectUI();
      }
    } else if (state.mode === 'skill') {
      if (!HAS_SKILLS) return;
      // All 6 skills use Hold-to-Charge Release (Tap = 50% radius/range -> Full Charge = 150% radius/range; moving cancels cast!)
      state.skillCharge.active = true;
      state.skillCharge.skillIdx = state.activeSkill;
      state.skillCharge.elapsed = 0;
      state.skillCharge.canceled = false;
      hero.vx *= 0.15;
      hero.vz *= 0.15;
    } else if (state.mode === 'add') {
      addVegetationAt(pointer.worldX, pointer.worldZ, state.brushRadius, state.brushSpecies);
      pointer.paintCooldown = 0.08;
    } else if (state.mode === 'remove') {
      WF.DataChannel.pushRemove(pointer.worldX, pointer.worldZ, state.brushRadius);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && activeCanvasTouches.has(e.pointerId)) {
      activeCanvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeCanvasTouches.size === 2 && pinchStartDist > 0) {
        const pts = Array.from(activeCanvasTouches.values());
        const dNow = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        state.zoom = Math.max(0.65, Math.min(2.4, pinchStartZoom * (pinchStartDist / dNow)));
        rngZoom.value = state.zoom;
        document.getElementById('val-zoom').textContent = `${state.zoom.toFixed(2)}×`;
        return;
      }
    }
    updatePointerNDC(e);
    if (draggingObj && pointer.down) {
      const nx = pointer.worldX;
      const nz = pointer.worldZ;
      draggingObj.vx = (nx - draggingObj.x) * 14.0;
      draggingObj.vz = (nz - draggingObj.z) * 14.0;
      draggingObj.x = nx;
      draggingObj.z = nz;
    }
  });

  const handleCanvasPointerEnd = (e) => {
    if (e.pointerType === 'touch') {
      activeCanvasTouches.delete(e.pointerId);
      if (activeCanvasTouches.size < 2) pinchStartDist = 0;
    }
    if (e.button === 0 && (state.skillCharge.active || state.skillCharge.canceled)) {
      const wasActive = state.skillCharge.active;
      const elapsed = state.skillCharge.elapsed;
      const skIdx = state.skillCharge.skillIdx;
      state.skillCharge.active = false;
      state.skillCharge.elapsed = 0;
      state.skillCharge.canceled = false;
      if (wasActive) {
        // Instant click (<0.12s) -> ratio 0.0 (50% radius/range); Hold -> linearly up to 1.0 (150% radius/range)!
        const ratio = elapsed < 0.12
          ? 0.0
          : Math.min(1.0, (elapsed - 0.12) / Math.max(0.25, state.skillCharge.maxDur - 0.12));
        triggerSkillWithCharge(skIdx, pointer.worldX, pointer.worldZ, ratio);
      }
    }
    if (state.basicAttack.charging && (e.button === state.basicAttack.chargeButton || e.button === undefined)) {
      const elapsed = state.basicAttack.chargeElapsed;
      state.basicAttack.charging = false;
      state.basicAttack.chargeButton = -1;
      state.basicAttack.chargeElapsed = 0;
      if (elapsed >= 0.24) {
        const ratio = Math.min(1.0, elapsed / Math.max(0.3, state.basicAttack.chargeDuration));
        triggerChargedAttack(pointer.worldX, pointer.worldZ, ratio);
      } else {
        triggerBasicAttack(pointer.worldX, pointer.worldZ);
      }
    }
    if (e.button === 0 || e.pointerType === 'touch') pointer.down = false;
    draggingObj = null;
    if (state.mode === 'drag') canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', handleCanvasPointerEnd);
  canvas.addEventListener('pointercancel', handleCanvasPointerEnd);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.zoom = Math.max(0.65, Math.min(2.4, state.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
    rngZoom.value = state.zoom;
    document.getElementById('val-zoom').textContent = `${state.zoom.toFixed(2)}×`;
  }, { passive: false });

  renderSkillBar();
  syncSkillConfigUI();
  syncAllConsolePills();
  if (!HAS_SKILLS && state.mode === 'skill') setMode(HAS_WEAPONS ? 'attack' : HAS_PROPS ? 'drag' : 'none');
  drawWindCompass();
  refreshObjectUI();

  // ===================== Matrix Helpers for Props & VFX =====================
  function makeModelMatrix(tx, ty, tz, rotY, sx, sy, sz, rotX = 0, rotZ = 0) {
    const cy = Math.cos(rotY), sy_ = Math.sin(rotY);
    const cx = Math.cos(rotX), sx_ = Math.sin(rotX);
    const cz = Math.cos(rotZ), sz_ = Math.sin(rotZ);
    // R = Ry * Rx * Rz * S
    const r00 = cy * cz + sy_ * sx_ * sz_;
    const r01 = cz * sy_ * sx_ - cy * sz_;
    const r02 = cx * sy_;
    const r10 = cx * sz_;
    const r11 = cx * cz;
    const r12 = -sx_;
    const r20 = cy * sx_ * sz_ - cz * sy_;
    const r21 = sy_ * sz_ + cy * cz * sx_;
    const r22 = cy * cx;
    return [
      r00 * sx, r10 * sx, r20 * sx, 0,
      r01 * sy, r11 * sy, r21 * sy, 0,
      r02 * sz, r12 * sz, r22 * sz, 0,
      tx, ty, tz, 1,
    ];
  }

  // ===================== Telemetry & Async GPU Stats Readback =====================
  let simTime = 0;
  let lastFrameTs = performance.now();
  let fpsAccum = 0, fpsFrames = 0, fpsDisplayTimer = 0;
  let readbackPending = false;
  let frameCounter = 0;

  const simUniformData = new Float32Array(36);
  const renderUniformBufCPU = new ArrayBuffer(336);
  const renderUFloat = new Float32Array(renderUniformBufCPU);
  const renderUUint  = new Uint32Array(renderUniformBufCPU);
  const emitterArray = new Float32Array(C.MAX_EMITTERS * 16);

  // ===================== Main 60+ FPS Simulation & Render Loop =====================
  function frame(now) {
    requestAnimationFrame(frame);

    const rawDt = (now - lastFrameTs) / 1000;
    lastFrameTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.033);
    simTime += dt;
    frameCounter++;

    // FPS Counter
    fpsAccum += rawDt;
    fpsFrames++;
    fpsDisplayTimer += rawDt;
    if (fpsDisplayTimer >= 0.35) {
      const avgMs = (fpsAccum / fpsFrames) * 1000;
      const fps = Math.round(1000 / Math.max(avgMs, 0.1));
      const fpsEl = document.getElementById('stat-fps');
      fpsEl.textContent = `${fps} FPS`;
      fpsEl.className = 'fps-badge' + (fps < 40 ? ' bad' : fps < 56 ? ' warn' : '');
      document.getElementById('stat-ms').textContent = avgMs.toFixed(1);
      fpsAccum = 0; fpsFrames = 0; fpsDisplayTimer = 0;
    }

    // 1. Hero Movement (WASD / Arrows / Mobile Virtual Analog Joystick / Shift / Space Dash)
    let moveX = joyInput.x, moveZ = joyInput.z;
    if (keys['w'] || keys['arrowup'])    moveZ -= 1;
    if (keys['s'] || keys['arrowdown'])  moveZ += 1;
    if (keys['a'] || keys['arrowleft'])  moveX -= 1;
    if (keys['d'] || keys['arrowright']) moveX += 1;
    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 1.0) { moveX /= mLen; moveZ /= mLen; }

    // Keep live mobile auto-aim telegraph updated while holding virtual skill/attack button!
    if (mobHoldState.skillBtn && state.skillCharge.active) {
      const aim = getMobileAimWorld(14.0);
      pointer.worldX = aim.x; pointer.worldZ = aim.z; pointer.valid = true;
    } else if (mobHoldState.attackBtn && state.basicAttack.charging) {
      const aim = getMobileAimWorld(10.0);
      pointer.worldX = aim.x; pointer.worldZ = aim.z; pointer.valid = true;
    }

    if (state.basicAttack.timer > 0) state.basicAttack.timer = Math.max(0, state.basicAttack.timer - dt);

    // Skill Charging Movement Lock & Move-to-Cancel Rule!
    if (state.skillCharge.active) {
      if (mLen > 0.01) {
        cancelSkillCharge('🚫 移动打断技能蓄力，施法已取消');
      } else {
        state.skillCharge.elapsed += dt;
      }
    }

    if (hero.dashTimer > 0) {
      hero.dashTimer -= dt;
      const dashSpd = Math.max(24.0, state.heroWind.moveSpeed * 3.2);
      hero.vx = hero.dashDirX * dashSpd;
      hero.vz = hero.dashDirZ * dashSpd;
      hero.yaw = Math.atan2(hero.dashDirX, hero.dashDirZ);
    } else if (state.skillCharge.active) {
      // Planted feet while charging any skill (zero movement; smoothly face cursor!)
      hero.vx *= Math.exp(-dt * 18.0);
      hero.vz *= Math.exp(-dt * 18.0);
      if (pointer.valid) {
        hero.yaw = Math.atan2(pointer.worldX - hero.x, pointer.worldZ - hero.z);
      }
    } else {
      const baseSpd = state.heroWind.moveSpeed;
      const maxSpd = keys['shift'] ? baseSpd * 1.55 : baseSpd;
      const tvx = moveX * maxSpd, tvz = moveZ * maxSpd;
      const accel = mLen > 0.01 ? 14.0 : 10.0;
      hero.vx += (tvx - hero.vx) * Math.min(1, dt * accel);
      hero.vz += (tvz - hero.vz) * Math.min(1, dt * accel);
      if (mLen > 0.01) {
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - hero.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        hero.yaw += diff * Math.min(1, dt * 12);
      }
    }
    hero.x += hero.vx * dt;
    hero.z += hero.vz * dt;
    const hObs = resolveObstacleCircle(hero.x, hero.z, 0.88, hero.vx, hero.vz, 0.0);
    if (hObs.hit) {
      hero.x = hObs.x; hero.z = hObs.z; hero.vx = hObs.vx; hero.vz = hObs.vz;
    }
    const heroY = WF.terrainHeight(hero.x, hero.z);
    const heroSpeed = Math.hypot(hero.vx, hero.vz);

    // 2. Smooth Diablo-4 Top-Down Camera Following Hero
    cam.focusX += (hero.x - cam.focusX) * Math.min(1, dt * 8.5);
    cam.focusZ += (hero.z - cam.focusZ) * Math.min(1, dt * 8.5);
    // Stream newly entered chunks seamlessly as the hero explores the infinite world!
    streamInfiniteChunks(cam.focusX, cam.focusZ, 2);
    const focusY = WF.terrainHeight(cam.focusX, cam.focusZ) + 0.8;
    const camHeight = 26.5 * state.zoom;
    const camBack   = 21.5 * state.zoom;
    if (camShake > 0) camShake = Math.max(0, camShake - dt * 2.4);
    if (heroHitFlash > 0) heroHitFlash = Math.max(0, heroHitFlash - dt);
    const shX = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    const shZ = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    const camPos = [cam.focusX + shX, focusY + camHeight, cam.focusZ + camBack + shZ];
    const target = [cam.focusX + shX * 0.5, focusY, cam.focusZ + shZ * 0.5];
    cam.pos = camPos;

    const aspect = canvas.width / Math.max(1, canvas.height);
    const proj = M.mat4Perspective((42 * Math.PI) / 180, aspect, 1.0, 260.0);
    const view = M.mat4LookAt(camPos, target, [0, 1, 0]);
    cam.viewProj = M.mat4Mul(proj, view);
    cam.invViewProj = M.mat4Invert(cam.viewProj);
    // Extract camera basis for GPU billboard particles
    cam.right = [view[0], view[4], view[8]];
    cam.up    = [view[1], view[5], view[9]];

    updateCursorWorld();

    // Continuous brush painting / removing while holding mouse button
    if (pointer.down && pointer.valid) {
      if (state.mode === 'add') {
        pointer.paintCooldown -= dt;
        if (pointer.paintCooldown <= 0) {
          addVegetationAt(pointer.worldX, pointer.worldZ, state.brushRadius, state.brushSpecies);
          pointer.paintCooldown = 0.08;
        }
      } else if (state.mode === 'remove') {
        WF.DataChannel.pushRemove(pointer.worldX, pointer.worldZ, state.brushRadius);
      }
    }

    // Update Hold-to-Charge HUD Bar for BOTH Skill Charging (50%->150%) & Mod-Driven Weapon Charging!
    const atk = state.basicAttack;
    let chargeRatio = 0;
    let skillChargeRatio = 0;
    let skillAimPreview = null;
    const chgWrap = document.getElementById('charge-bar-wrap');
    const curWpn = WEAPONS[state.weapon] || WEAPONS.sword;
    const curMod = getActiveWeaponMod(curWpn);
    const curEnch = ENCHANTS[state.weaponEnchant] || ENCHANTS[0];

    if (state.skillCharge.active) {
      const sc = state.skillCharge;
      const sk = SKILLS[sc.skillIdx] || SKILLS[state.activeSkill];
      const el = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];
      skillChargeRatio = sc.elapsed < 0.12
        ? 0.0
        : Math.min(1.0, (sc.elapsed - 0.12) / Math.max(0.25, sc.maxDur - 0.12));
      skillAimPreview = computeSkillAim(sk, skillChargeRatio, pointer.worldX, pointer.worldZ);
      const colHex = el.id === 'wind' ? sk.color : el.color;
      const skLabel = sk.type === 'downpour' ? DOWNPOUR_NAMES[el.id].name : `${el.name}·${sk.name}`;
      const pctScale = Math.round(skillAimPreview.scale * 100);
      const liveForce = getSkillImpactForce(sk, skillChargeRatio, el);
      const forceTag = liveForce >= 1000 ? ` · 冲击力 ${(liveForce / 1000).toFixed(1)}kN` : '';
      chgWrap.classList.add('show');
      chgWrap.style.borderColor = colHex;
      const fill = document.getElementById('charge-fill');
      fill.style.width = `${Math.round(skillChargeRatio * 100)}%`;
      fill.style.background = skillChargeRatio >= 0.99
        ? `linear-gradient(90deg, #fff, ${colHex}, #fff)`
        : `linear-gradient(90deg, ${colHex}aa, ${colHex})`;
      document.getElementById('charge-bar-label').textContent = skillChargeRatio >= 0.99
        ? `${el.icon} 满蓄力 150%！【${skLabel}】半径 ${skillAimPreview.effRadius.toFixed(1)}m · 射程 ${skillAimPreview.maxRange.toFixed(1)}m${forceTag}（松开放出 / 移动取消）`
        : `${el.icon} 蓄力【${skLabel}】×${pctScale}% · 半径 ${skillAimPreview.effRadius.toFixed(1)}m · 射程 ${skillAimPreview.maxRange.toFixed(1)}m${forceTag}（移动取消）`;
    } else if (atk.charging) {
      atk.chargeElapsed += dt;
      if (atk.chargeElapsed >= 0.14) {
        chargeRatio = Math.min(1.0, (atk.chargeElapsed - 0.14) / Math.max(0.25, atk.chargeDuration - 0.14));
        if (pointer.valid) {
          hero.yaw = Math.atan2(pointer.worldX - hero.x, pointer.worldZ - hero.z);
        }
        chgWrap.classList.add('show');
        chgWrap.style.borderColor = curEnch.hex;
        const fill = document.getElementById('charge-fill');
        fill.style.width = `${Math.round(chargeRatio * 100)}%`;
        fill.style.background = chargeRatio >= 0.99
          ? `linear-gradient(90deg, #fff, ${curEnch.hex}, #fff)`
          : `linear-gradient(90deg, ${curEnch.hex}aa, ${curEnch.hex})`;
        const chgTitle = `${curEnch.id > 0 ? curEnch.name.slice(0,2) + '·' : ''}${curMod.chargeName}`;
        document.getElementById('charge-bar-label').textContent = chargeRatio >= 0.99
          ? `${curWpn.icon}${curEnch.icon} [${curMod.name}] 满蓄力！松开释放【${chgTitle}】`
          : `${curWpn.icon}${curEnch.icon} [${curMod.name}] 蓄力 (${chgTitle}) ${Math.round(chargeRatio * 100)}%`;
      }
    } else {
      chgWrap.classList.remove('show');
    }

    // Run delayed multi-burst weapon actions (Crossbow 3-burst, Spear 3-flurry, Dual-Blades 5-hit Phantom Flurry!)
    for (let i = delayedActions.length - 1; i >= 0; i--) {
      delayedActions[i].delay -= dt;
      if (delayedActions[i].delay <= 0) {
        const actFn = delayedActions[i].fn;
        delayedActions.splice(i, 1);
        actFn();
      }
    }

    // 3. Sliding 128m x 128m Local Wind Domain centered on Hero (integer-snapped)
    const targetOriginX = Math.floor(cam.focusX - C.WIND_GRID * 0.5);
    const targetOriginZ = Math.floor(cam.focusZ - C.WIND_GRID * 0.5);
    const gridShiftX = targetOriginX - gridOriginX;
    const gridShiftZ = targetOriginZ - gridOriginZ;
    gridOriginX = targetOriginX;
    gridOriginZ = targetOriginZ;

    // 4. Update Interactive 3D Object Rotors & Dragging State
    const windRad = (state.windAngleDeg * Math.PI) / 180;
    const gwDirX = Math.cos(windRad), gwDirZ = Math.sin(windRad);

    // Smoothly transition all 4 independent weather weights [wet, snow, ice, burn] + overcast/storm weights (~3.3s blend!)
    for (let wi = 0; wi < 4; wi++) {
      const target = (wi === 0 && (state.weatherMode === 1 || state.weatherMode === 5))
        ? 1.0
        : (state.weatherMode === wi + 1 ? 1.0 : 0.0);
      const rate = target > state.weatherWeights[wi] ? 0.30 : 0.36;
      const diff = target - state.weatherWeights[wi];
      if (Math.abs(diff) <= rate * dt) state.weatherWeights[wi] = target;
      else state.weatherWeights[wi] += Math.sign(diff) * rate * dt;
    }
    const targetOvercast = state.weatherMode === 5 ? 1.0 : state.weatherMode === 1 ? 0.80 : state.weatherMode === 2 ? 0.36 : state.weatherMode === 3 ? 0.22 : 0.0;
    const targetStorm = state.weatherMode === 5 ? 1.0 : 0.0;
    state.overcastWeight += (targetOvercast - state.overcastWeight) * Math.min(1, dt * 0.85);
    state.stormWeight += (targetStorm - state.stormWeight) * Math.min(1, dt * 0.85);
    state.weatherAccum = Math.max(state.weatherWeights[0], state.weatherWeights[1], state.weatherWeights[2], state.weatherWeights[3]);
    if (state.lightningFlash > 0) state.lightningFlash = Math.max(0, state.lightningFlash - dt * 4.2);

    // 🌅 Real-Time Physically-Based Day–Night Clock (6 real minutes = 360s = complete 24h cycle!)
    if (!state.dayNight.paused) {
      state.dayNight.timeHours = (state.dayNight.timeHours + (24.0 / 360.0) * state.dayNight.speed * dt) % 24.0;
    }

    // ⛈️ Global Thunderstorm Weather: Random High-Voltage Sky Lightning Strikes (drawn to metal rods!)
    if (state.weatherMode === 5) {
      state.thunderTimer -= dt;
      if (state.thunderTimer <= 0) {
        state.thunderTimer = 1.6 + Math.random() * 2.2;
        const ang = Math.random() * Math.PI * 2;
        const dist = 4.5 + Math.sqrt(Math.random()) * 32.0;
        const lx = hero.x + Math.cos(ang) * dist;
        const lz = hero.z + Math.sin(ang) * dist;
        spawnLightningBolt(lx, lz, {
          preferMetal: true, noWind: true, canZapHero: true,
          radius: 5.5, impactForce: 14000, dmg: 2.6,
          chainRange: 12.5, chainJumps: 4, flash: 1.05, shake: 0.26,
        });
      }
    }
    if (state.weaponSwingTimer > 0) state.weaponSwingTimer = Math.max(0, state.weaponSwingTimer - dt);
    if (state.weaponSpinTimer > 0)  state.weaponSpinTimer  = Math.max(0, state.weaponSpinTimer - dt);
    if (state.muzzleFlashTimer > 0) state.muzzleFlashTimer = Math.max(0, state.muzzleFlashTimer - dt);

    for (const obj of interactiveObjects) {
      if (obj.kind === 'fan' && obj.enabled) {
        obj.spin += dt * (2.5 + obj.strength * 0.35);
      } else if (obj.kind === 'vortex' && obj.enabled) {
        obj.spin += dt * 3.8;
      } else if (obj.kind === 'frost') {
        obj.spin += dt * 1.1;
      } else if ((obj.kind === 'orb' || obj.kind === 'crate' || obj.kind === 'metalcrate') && obj === draggingObj) {
        obj.y = WF.terrainHeight(obj.x, obj.z) + (obj.kind === 'orb' ? 0.98 : 0.62);
        obj.vy = 0;
      }
    }

    // 5. Update Dynamic Active Skill Effects (Shockwaves, Projectiles, Weapon Projectiles, Sky Meteors, Tornadoes, Slashes!)
    for (let i = dynamicSkills.length - 1; i >= 0; i--) {
      const ds = dynamicSkills[i];
      ds.age += dt;
      if (ds.kind === 'wpnProj') {
        const prevX = ds.x, prevZ = ds.z;
        if (ds.boomerang && ds.age > ds.maxAge * 0.45) {
          if (!ds.boomerangReturned) {
            ds.boomerangReturned = true;
            if (ds.hitIds) ds.hitIds.clear(); // Allow hitting again on return pass!
          }
          const tx = hero.x - ds.x, tz = hero.z - ds.z;
          const dl = Math.hypot(tx, tz) || 1;
          ds.vx += (tx / dl * 28 - ds.vx) * Math.min(1, dt * 6.5);
          ds.vz += (tz / dl * 28 - ds.vz) * Math.min(1, dt * 6.5);
          if (dl < 1.8 && ds.age > ds.maxAge * 0.65) { dynamicSkills.splice(i, 1); continue; }
        }
        ds.x += ds.vx * dt;
        ds.z += ds.vz * dt;
        if (ds.grenade) {
          ds.vy -= 22.0 * dt;
          ds.y += ds.vy * dt;
          const gnd = WF.terrainHeight(ds.x, ds.z) + 0.45;
          if (ds.y < gnd) { ds.y = gnd; ds.vy = Math.abs(ds.vy) * 0.48; ds.vx *= 0.82; ds.vz *= 0.82; }
        } else {
          ds.y = WF.terrainHeight(ds.x, ds.z) + 1.35;
        }
        ds.spin += dt * 16.0;
        ds.yaw = Math.atan2(ds.vx, ds.vz);

        const pStyle = ds.enchantId === 1 ? 'fire' : ds.enchantId === 2 ? 'ice' : ds.enchantId === 3 ? 'vortex' : (ds.grenade ? 'blast' : 'slash');
        let hitObstacle = false;
        let directMonsterHit = false;

        // 1) Pure 2D XZ Segment Check vs Solid Indestructible Obstacles
        const obsHit = raycastObstacleSegment(prevX, prevZ, ds.x, ds.z, ds.grenade ? 0.45 : 0.25);
        if (obsHit) {
          if (ds.grenade || ds.boomerang) {
            // Grenades & boomerangs ricochet crisply off solid stone pillars!
            const res = resolveObstacleCircle(ds.x, ds.z, 0.55, ds.vx, ds.vz, 0.65);
            ds.x = res.x; ds.z = res.z; ds.vx = res.vx; ds.vz = res.vz;
            emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.1, z: obsHit.z, radius: 0.35, vx: obsHit.nx * 3, vz: obsHit.nz * 3 }, 6);
          } else if (!ds.waveArc) {
            ds.x = obsHit.x; ds.z = obsHit.z;
            hitObstacle = true;
            emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.2, z: obsHit.z, radius: 0.35, vx: obsHit.nx * 4, vz: obsHit.nz * 4 }, 10);
          }
        }

        // 2) Pure 2D XZ Continuous Swept-Segment Monster Hit Detection (Ignores Y height! Zero missed small monsters!)
        if (WF.Monsters?.checkProjectileSegment) {
          const segHit = WF.Monsters.checkProjectileSegment({
            x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
            hitRadius: ds.hitRadius || 0.85,
            dirX: ds.dirX, dirZ: ds.dirZ,
            dmg: ds.dmgScale * (ds.grenade ? 1.8 : 1.0),
            attackType: pStyle,
            enchantId: ds.enchantId || 0,
            isCharged: !!ds.isCharged || !!ds.grenade,
            piercing: !!ds.piercing,
            hitIds: ds.hitIds,
          });
          if (segHit && segHit.hit && !ds.piercing) {
            ds.x = segHit.hitX;
            ds.z = segHit.hitZ;
            directMonsterHit = true;
          }
        }

        // Piercing projectiles also carve vegetation & destructible biome props along flight path
        if (ds.piercing && !hitObstacle) {
          ds.hitStepTimer -= dt;
          if (ds.hitStepTimer <= 0) {
            ds.hitStepTimer = 0.055;
            WF.DataChannel.pushAttack(ds.x, ds.z, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale * 0.7, ds.enchantId || 0);
            hitBiomePropsWithSlash(ds.x, ds.z, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale * 0.7, 1.3);
          }
        }

        const distRem = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
        const expired = hitObstacle || directMonsterHit || ds.age >= ds.maxAge || (!ds.piercing && !ds.grenade && distRem < 1.2);
        if (expired) {
          if (!ds.boomerang) {
            const ix = ds.x, iz = ds.z;
            WF.DataChannel.pushAttack(ix, iz, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale, ds.enchantId || 0);
            hitBiomePropsWithSlash(ix, iz, ds.radius, ds.dirX, ds.dirZ, -1.1, ds.dmgScale, ds.grenade ? 2.2 : 1.2);
            const wpnImpactForce = Math.round((ds.grenade ? 11500 : ds.isCharged ? 4800 : 1200) * Math.max(0.6, ds.dmgScale || 1.0));
            const wpnLift = ds.grenade ? 0.68 : 0.35;
            applyWorldImpactImpulse(ix, iz, ds.grenade ? ds.radius * 1.2 : ds.radius, wpnImpactForce, wpnLift, 'radial');
            // Apply splash damage to any OTHER monsters inside impact radius (excluding monsters already hit directly by this projectile!)
            WF.Monsters?.onPlayerAttack?.({
              x: ix, z: iz, dirX: ds.dirX, dirZ: ds.dirZ, radius: ds.radius, cosHalf: -1.1,
              dmg: ds.dmgScale * (ds.grenade ? 1.8 : 1.0), attackType: pStyle, enchantId: ds.enchantId || 0,
              isCharged: !!ds.isCharged || !!ds.grenade, excludeIds: ds.hitIds,
              impactForce: wpnImpactForce, liftRatio: wpnLift,
            });
            dynamicSkills.push({
              kind: 'shockwave', elemId: ds.elemId,
              x: ix, z: iz, vx: 0, vz: 0,
              radius: 1.2, maxRadius: ds.grenade ? ds.radius * 1.4 : ds.radius,
              strength: ds.strength * (ds.grenade ? 1.6 : 1.0), heat: ds.heat, frost: ds.frost,
              falloff: 0.72, cKind: ds.cKind, age: 0, maxAge: ds.grenade ? 0.65 : 0.35, rgb: ds.rgb,
            });
            if (ds.enchantId === 3 || ds.enchantId === 4 || ds.enchantId === 5) {
              spawnEnchantBonusAt(ix, iz, ds.radius, ENCHANTS[ds.enchantId], ds.grenade ? 1.4 : (ds.isCharged ? 1.25 : 0.85));
            }
          }
          dynamicSkills.splice(i, 1);
          continue;
        }
      } else if (ds.kind === 'projectile') {
        const prevX = ds.x, prevZ = ds.z;
        ds.x += ds.vx * dt;
        ds.z += ds.vz * dt;
        ds.y = WF.terrainHeight(ds.x, ds.z) + 1.5;
        ds.spin += dt * 11.0;

        let hitEarly = false;
        const obsHit = raycastObstacleSegment(prevX, prevZ, ds.x, ds.z, 0.45);
        if (obsHit) {
          ds.x = obsHit.x; ds.z = obsHit.z; hitEarly = true;
          emitPropBurstParticles({ kind: 'boulder', x: obsHit.x, y: WF.terrainHeight(obsHit.x, obsHit.z) + 1.2, z: obsHit.z, radius: 0.4, vx: obsHit.nx * 4, vz: obsHit.nz * 4 }, 10);
        } else if (WF.Monsters?.checkProjectileSegment) {
          if (!ds.hitIds) ds.hitIds = new Set();
          const pStyle = ds.elemId === 'fire' || ds.enchantId === 1 ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow' || ds.enchantId === 2) ? 'ice' : 'blast';
          const segHit = WF.Monsters.checkProjectileSegment({
            x0: prevX, z0: prevZ, x1: ds.x, z1: ds.z,
            hitRadius: 1.05,
            dirX: ds.vx, dirZ: ds.vz,
            dmg: ds.fromStaff ? (ds.dmgScale || 1.2) : 2.8,
            attackType: pStyle,
            enchantId: ds.enchantId || (ds.elemId === 'fire' ? 1 : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 2 : 0),
            isCharged: !ds.fromStaff,
            piercing: false,
            hitIds: ds.hitIds,
          });
          if (segHit && segHit.hit) {
            ds.x = segHit.hitX; ds.z = segHit.hitZ; hitEarly = true;
          }
        }

        const distRem = Math.hypot(ds.targetX - ds.x, ds.targetZ - ds.z);
        if (hitEarly || distRem < 1.3 || ds.age >= ds.maxAge) {
          // ☄️ Projectile Impact Detonation! (Note: offensive Water Splash does NOT regrow forest — only [6]天降+水 does!)
          const ix = ds.x, iz = ds.z;
          if (ds.fromStaff) {
            WF.DataChannel.pushAttack(ix, iz, ds.radius, 0, 1, -1.1, ds.dmgScale || 1.2, ds.enchantId || 0);
            hitBiomePropsWithSlash(ix, iz, ds.radius, 0, 1, -1.1, ds.dmgScale || 1.2, 1.3);
          }
          const projForce = ds.impactForce || 4800;
          applyWorldImpactImpulse(ix, iz, ds.radius, projForce, 0.45, 'radial');
          dynamicSkills.push({
            kind: 'shockwave', elemId: ds.elemId,
            x: ix, z: iz, vx: 0, vz: 0,
            radius: 2.0, maxRadius: ds.radius,
            strength: ds.strength * 1.15, heat: ds.heat, frost: ds.frost, snow: ds.snow || 0,
            falloff: ds.falloff || 0.72, cKind: ds.cKind,
            age: 0, maxAge: 0.75, rgb: ds.rgb,
          });
          const pStyle = ds.elemId === 'lightning' || ds.enchantId === 5 ? 'lightning' : ds.elemId === 'fire' || ds.enchantId === 1 ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow' || ds.enchantId === 2) ? 'ice' : 'blast';
          WF.Monsters?.onPlayerAttack?.({
            x: ix, z: iz, dirX: 0, dirZ: 1, radius: ds.radius * 0.90, cosHalf: -1.1,
            dmg: ds.fromStaff ? (ds.dmgScale || 1.2) : (ds.dmgScale || 2.8), attackType: pStyle,
            enchantId: ds.enchantId || (ds.elemId === 'lightning' ? 5 : ds.elemId === 'fire' ? 1 : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 2 : 0),
            isCharged: !ds.fromStaff, excludeIds: ds.hitIds,
            impactForce: projForce, liftRatio: 0.45,
          });
          if (ds.elemId === 'lightning' || ds.enchantId === 5) {
            spawnLightningBolt(ix, iz, { radius: Math.max(5.0, ds.radius * 0.65), impactForce: projForce * 0.65, dmg: 1.6, chainRange: 12.0, chainJumps: 4, flash: 0.55, shake: 0.16, noWind: true });
          }
          dynamicSkills.splice(i, 1);
          continue;
        }
      } else if (ds.kind === 'meteor') {
        ds.x += ds.vx * dt;
        ds.y += ds.vy * dt;
        ds.z += ds.vz * dt;
        ds.vy -= 26.0 * dt;
        ds.spin += dt * 7.0;
        const gnd = WF.terrainHeight(ds.x, ds.z) + 1.1;
        if (ds.y <= gnd || ds.age >= ds.maxAge) {
          const ix = ds.x, iz = ds.z;
          const mForce = ds.impactForce || 38000;
          const mLift = ds.liftRatio || 0.85;
          camShake = Math.max(camShake, Math.min(0.65, 0.24 + mForce / 140000));
          const mEnch = ds.elemId === 'lightning' ? 5 : ds.elemId === 'fire' ? 1 : ds.elemId === 'ice' ? 2 : 0;
          WF.DataChannel.pushAttack(ix, iz, ds.radius * 0.78, 0, 1, -1.1, ds.dmgScale || 4.5, mEnch, mForce);
          hitBiomePropsWithSlash(ix, iz, ds.radius * 0.85, 0, 1, -1.1, ds.dmgScale || 4.5, 2.2);
          // 🪨 Seismic Meteor Crater Catapult: blasts crates, 260kg iron boxes, 360kg boulders, Elites & even 9-ton Boss corpses!
          applyWorldImpactImpulse(ix, iz, ds.radius * 1.10, mForce, mLift, 'radial');
          const mStyle = ds.elemId === 'lightning' ? 'lightning' : ds.elemId === 'fire' ? 'fire' : (ds.elemId === 'ice' || ds.elemId === 'snow') ? 'ice' : 'blast';
          WF.Monsters?.onPlayerAttack?.({
            x: ix, z: iz, dirX: 0, dirZ: 1, radius: ds.radius * 0.96, cosHalf: -1.1,
            dmg: ds.dmgScale || 4.2, attackType: mStyle,
            enchantId: mEnch,
            isCharged: true, impactForce: mForce, liftRatio: mLift,
          });
          if (ds.elemId === 'lightning') {
            spawnLightningBolt(ix, iz, { radius: ds.radius * 0.75, impactForce: 14000, dmg: 2.2, chainRange: 14.0, chainJumps: 5, flash: 0.95, shake: 0.30, height: 34.0, thickness: 1.45, noWind: true });
          }
          dynamicSkills.push({
            kind: 'shockwave', elemId: ds.elemId,
            x: ix, z: iz, vx: 0, vz: 0,
            radius: 3.0, maxRadius: ds.radius,
            strength: ds.noWind ? 0 : ds.strength * 1.25, heat: ds.heat, frost: ds.frost, snow: ds.snow || 0,
            falloff: ds.falloff || 0.65, cKind: ds.cKind,
            age: 0, maxAge: 0.95, rgb: ds.rgb,
          });
          dynamicSkills.splice(i, 1);
          continue;
        }
      } else if (ds.age >= ds.maxAge) {
        dynamicSkills.splice(i, 1);
        continue;
      } else if (ds.kind === 'gravityWell') {
        // 🌀 Periodic Singularity Pull on all scene objects, boulders & Elite/Boss corpses!
        if (frameCounter % 6 === 0) {
          const pullF = (ds.impactForce || 14000) * 0.14;
          applyWorldImpactImpulse(ds.x, ds.z, ds.radius, pullF, 0.12, 'pull');
          WF.Monsters?.onPlayerAttack?.({
            x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius, cosHalf: -1.1,
            dmg: 0, attackType: 'vortex', enchantId: 0, isCharged: false,
            impactForce: pullF * 1.4, liftRatio: 0.12, pullInward: true, corpseAndPullOnly: true,
          });
        }
        if (ds.elemId === 'lightning' && frameCounter % 24 === 0) {
          triggerChainLightning(ds.x, ds.z, ds.radius * 0.92, 1.1, 4, true);
        }
      } else if (ds.kind === 'downpourZone') {
        // Periodic ticks for [6] Downpour Weather Zones (Healing Rain, Hailstorm, Blizzard, Thunderstorm!)
        if (ds.subType === 'healingrain' && frameCounter % 18 === 0) {
          WF.DataChannel.pushNatureRegrow(ds.x, ds.z, ds.radius);
        } else if (ds.subType === 'hailstorm' && frameCounter % 16 === 0) {
          WF.Monsters?.onPlayerAttack?.({
            x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.9, cosHalf: -1.1,
            dmg: 1.1, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 650, liftRatio: 0.05,
          });
        } else if (ds.subType === 'blizzard' && frameCounter % 20 === 0) {
          // Snow/Blizzard freezes MONSTERS inside the zone while covering trees in snow WITHOUT locking trees!
          WF.Monsters?.onPlayerAttack?.({
            x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.9, cosHalf: -1.1,
            dmg: 0.55, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 0, liftRatio: 0,
          });
        } else if (ds.subType === 'thunderstorm') {
          // ⛈️ 雷暴天劫: ZERO wind force, rapid high-voltage sky lightning bolts across the area!
          ds.boltCd = (ds.boltCd || 0) - dt;
          if (ds.boltCd <= 0) {
            ds.boltCd = 0.38 + Math.random() * 0.28;
            const ang = Math.random() * Math.PI * 2;
            const rr = Math.sqrt(Math.random()) * ds.radius * 0.88;
            spawnLightningBolt(ds.x + Math.cos(ang) * rr, ds.z + Math.sin(ang) * rr, {
              preferMetal: true, noWind: true,
              radius: Math.max(4.8, ds.radius * 0.34),
              impactForce: ds.impactForce || 14500,
              dmg: 2.4, chainRange: 12.0, chainJumps: 4, flash: 0.72, shake: 0.20,
            });
          }
        }
      } else if (ds.kind === 'tornado') {
        const wanderX = Math.cos(simTime * 2.1 + i * 3.0) * 3.2;
        const wanderZ = Math.sin(simTime * 1.8 + i * 2.1) * 3.2;
        ds.x += (ds.vx + wanderX) * dt;
        ds.z += (ds.vz + wanderZ) * dt;
        ds.spin += dt * 7.5;
        // 🌪️ Periodic Vortex Swirl & Lift proportional to Tornado charge & strength!
        if (frameCounter % 6 === 0 && ds.impactForce) {
          const vF = ds.impactForce * 0.14;
          applyWorldImpactImpulse(ds.x, ds.z, ds.radius, vF, 0.42, 'vortex');
          WF.Monsters?.onPlayerAttack?.({
            x: ds.x, z: ds.z, dirX: 0, dirZ: 1, radius: ds.radius * 0.95, cosHalf: -1.1,
            dmg: 0, attackType: 'vortex', enchantId: 0, isCharged: false,
            impactForce: vF * 1.5, liftRatio: 0.45, vortexSwirl: true, corpseAndPullOnly: true,
          });
        }
        if (ds.elemId === 'lightning' && frameCounter % 26 === 0) {
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.random() * ds.radius * 0.7;
          spawnLightningBolt(ds.x + Math.cos(ang) * rr, ds.z + Math.sin(ang) * rr, {
            preferMetal: true, noWind: true, radius: 5.0, impactForce: 11500, dmg: 1.9, chainRange: 11.5, chainJumps: 3, flash: 0.55, shake: 0.15,
          });
        }
      } else if (ds.maxRadius) {
        const t = ds.age / ds.maxAge;
        ds.radius = 2.0 + (ds.maxRadius - 2.0) * Math.pow(t, 0.55);
      }
    }

    // 6. Pack All Active Wind Emitters into GPU Emitter Buffer (extra.z = snowRate!)
    let emitterCount = 0;
    const pushEmitter = (x, y, z, rad, dx, dz, str, type, heat, frost, swirlOrCone, falloff, colorKind, snowRate = 0.0) => {
      if (emitterCount >= C.MAX_EMITTERS) return;
      const b = emitterCount * 16;
      emitterArray[b + 0] = x; emitterArray[b + 1] = y; emitterArray[b + 2] = z; emitterArray[b + 3] = rad;
      emitterArray[b + 4] = dx; emitterArray[b + 5] = dz; emitterArray[b + 6] = str; emitterArray[b + 7] = type;
      emitterArray[b + 8] = heat; emitterArray[b + 9] = frost; emitterArray[b + 10] = swirlOrCone; emitterArray[b + 11] = falloff;
      emitterArray[b + 12] = 1.0; emitterArray[b + 13] = colorKind; emitterArray[b + 14] = snowRate; emitterArray[b + 15] = 1.0;
      emitterCount++;
    };

    // Emitter 0: Hero Velocity-Following Wind Generator
    if (state.heroWind.enabled && heroSpeed > 0.3 && state.heroWind.strength > 0) {
      const isDash = hero.dashTimer > 0;
      pushEmitter(
        hero.x, heroY + 1.0, hero.z,
        isDash ? Math.max(state.heroWind.radius * 1.4, 11.0) : state.heroWind.radius,
        hero.vx, hero.vz,
        isDash ? Math.max(state.heroWind.strength * 1.8, 44.0) : state.heroWind.strength,
        3.0, 0, 0, 0, 1.0, -1.0, 0
      );
    }

    // Subtle inward elemental gather breeze around Hero while charging a skill!
    let activeChannelVfx = null;
    if (state.skillCharge.active && skillAimPreview) {
      const sk = SKILLS[state.skillCharge.skillIdx] || SKILLS[state.activeSkill];
      const el = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];
      const rgb = el.id === 'wind' ? sk.rgb : el.rgb;
      if (skillChargeRatio > 0.05 && !(sk.type === 'downpour' && el.id !== 'wind')) {
        pushEmitter(hero.x, heroY + 1.0, hero.z, 5.5 + skillChargeRatio * 4.5, 0, 0, -10.0 * skillChargeRatio, 2.0, 0, 0, 0, 0.9, el.cKind, 0);
      }
      activeChannelVfx = {
        kind: 'skillCharge',
        sk, el, rgb,
        ratio: skillChargeRatio,
        aim: skillAimPreview,
      };
    }

    // Dynamic Skill Emitters + Gravity Wells + Downpour Weather Zones + Weapon Blade Impulses
    for (const ds of dynamicSkills) {
      const y = Number.isFinite(ds.y) ? ds.y : WF.terrainHeight(ds.x, ds.z) + 1.0;
      const fade = Math.min(1.0, (ds.maxAge - ds.age) * 2.5);
      const ck = ds.cKind !== undefined ? ds.cKind : (ds.heat > 0.2 ? 1 : ds.frost > 0.2 ? 2 : 0);
      const sn = (ds.snow || 0) * fade;
      if (ds.kind === 'tornado') {
        pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 1.0, ds.heat * fade, ds.frost * fade, ds.spread || 1.32, ds.falloff || 0.75, ck, sn);
        pushEmitter(ds.x, y, ds.z, ds.radius * 0.75, ds.vx, ds.vz, 24.0 * fade, 3.0, 0, 0, 0, 1.0, -1.0, 0);
      } else if (ds.kind === 'gravityWell') {
        pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 2.0, ds.heat * fade, ds.frost * fade, 0, ds.falloff || 0.72, ck, sn);
      } else if (ds.kind === 'downpourZone') {
        const isSandstorm = ds.subType === 'sandstorm';
        const eType = isSandstorm ? 0.0 : 2.0;
        const emStr = isSandstorm ? ds.strength * fade : 0.0;
        pushEmitter(ds.x, y, ds.z, ds.radius, ds.dirX || gwDirX, ds.dirZ || gwDirZ, emStr, eType, ds.heat * fade, ds.frost * fade, isSandstorm ? 0.85 : 1.0, ds.falloff || 0.72, ck, sn);
      } else if (ds.kind === 'projectile' || ds.kind === 'wpnProj') {
        const wRad = ds.waveArc ? Math.max(5.5, ds.radius) : 4.5;
        pushEmitter(ds.x, y, ds.z, wRad, ds.vx, ds.vz, ds.waveArc ? 36.0 : 24.0, 3.0, ds.heat * 0.55, ds.frost * 0.55, 0, 0.9, ck, sn * 0.6);
      } else if (ds.kind === 'meteor') {
        pushEmitter(ds.x, y, ds.z, 7.0, 0, 0, ds.noWind ? 0.0 : 14.0, 2.0, ds.heat * 0.35, ds.frost * 0.35, 0, 1.0, ck, sn * 0.5);
      } else if (ds.kind === 'shockwave' || ds.kind === 'frostNova' || ds.kind === 'natureBloom' || ds.kind === 'dashRing') {
        pushEmitter(ds.x, y, ds.z, ds.radius, 0, 0, ds.strength * fade, 2.0, ds.heat * fade, ds.frost * fade, 0, ds.falloff || 0.7, ds.kind === 'dashRing' ? -1.0 : ck, sn);
      } else if (ds.kind === 'slash' && (ds.strength > 0.1 || ds.heat > 0.1 || ds.frost > 0.1)) {
        pushEmitter(ds.x, y, ds.z, ds.radius + 1.5, ds.dirX, ds.dirZ, ds.strength * fade, 0.0, ds.heat * fade, ds.frost * fade, ds.isThrust ? 0.22 : 0.75, 0.85, ck, 0);
      }
    }

    // Interactive 3D Object & Streamed Biome Prop Emitters (delegated to hot-pluggable plugins/props.js!)
    if (HAS_PROPS) {
      WF.Props.emitEmitters({ interactiveObjects, chunkProps, hero, pushEmitter, C });
    }

    // Charging Gather-Wind Emitter: pulls nearby grass & air dust inward while Hero charges Basic Attack!
    if (chargeRatio > 0.05) {
      const cRad = atk.radius * (1.0 + (atk.chargeRadMult - 1.0) * chargeRatio);
      const cKind = atk.chargeEffect === 'fireCleave' ? 1 : atk.chargeEffect === 'frostShatter' ? 2 : atk.chargeEffect === 'gravityVortex' ? 4 : 0;
      pushEmitter(hero.x, heroY + 1.0, hero.z, cRad, 0, 0, -16.0 * chargeRatio, 2.0, 0, 0, 0, 0.85, cKind);
    }

    // Update Optional Hot-Pluggable Monsters Module (AI, Boss Mechanics, Ragdolls & Monster Skill Emitters!)
    WF.Monsters?.update?.({
      dt, simTime, frameCounter, hero, heroY, cam, gwDirX, gwDirZ,
      windSpeed: state.windSpeed, weatherMode: state.weatherMode,
      emitterArray, emitterCount, pushEmitter,
    });

    if (emitterCount > 0) {
      device.queue.writeBuffer(emitterBuf, 0, emitterArray, 0, emitterCount * 16);
    }

    // 6b. Full 3D Physics for Dynamic 3D Props (Wind Orbs, Wooden Crates, Heavy Steel Metal Crates!)
    // Distinct material reactions to Global Weather (Rain/Snow/Freeze/Burn) + Local Wind + Fire Heat!
    const wModeNow = state.weatherMode;
    for (let oi = interactiveObjects.length - 1; oi >= 0; oi--) {
      const obj = interactiveObjects[oi];
      if ((obj.kind !== 'orb' && obj.kind !== 'crate' && obj.kind !== 'metalcrate') || obj === draggingObj) continue;
      const halfH = obj.kind === 'orb' ? 0.98 : 0.62;
      const gndY = WF.terrainHeight(obj.x, obj.z) + halfH;
      if (!Number.isFinite(obj.y) || obj.y < gndY - 5) obj.y = gndY;
      const onGnd = obj.y <= gndY + 0.08;

      let lwx = 0, lwz = 0, lHeat = wModeNow === 4 ? 0.85 : 0, lFrost = wModeNow === 3 ? 0.85 : 0;
      for (let i = 0; i < emitterCount; i++) {
        const b = i * 16;
        const ex = emitterArray[b + 0], ez = emitterArray[b + 2], rad = emitterArray[b + 3];
        const dx = obj.x - ex, dz = obj.z - ez;
        const dist = Math.hypot(dx, dz);
        if (dist > rad || (dist < 0.25 && (emitterArray[b + 7] === 3 || obj.kind === 'crate' || obj.kind === 'metalcrate'))) continue;
        const normD = dist / Math.max(rad, 0.5);
        const fall = Math.pow(Math.max(0, 1 - normD), Math.max(0.5, emitterArray[b + 11]));
        const eType = Math.round(emitterArray[b + 7]);
        const str = emitterArray[b + 6];
        let inf = fall;

        if (eType === 0) {
          const dirX = emitterArray[b + 4], dirZ = emitterArray[b + 5];
          const along = dx * dirX + dz * dirZ;
          const perp = Math.abs(dx * -dirZ + dz * dirX);
          const halfW = 2.0 + Math.max(0, along) * emitterArray[b + 10];
          if (along < -1.2 || perp > halfW) continue;
          inf = Math.max(0, 1 - perp / halfW) * Math.max(0, 1 - Math.max(0, along) / rad);
          lwx += dirX * str * inf * 1.1; lwz += dirZ * str * inf * 1.1;
        } else if (eType === 1) {
          const inv = dist > 0.05 ? 1 / dist : 0;
          const outX = dx * inv, outZ = dz * inv;
          const sw = emitterArray[b + 10] || 1.2;
          lwx += (-outZ * sw - outX * 0.35) * str * fall * 1.15;
          lwz += ( outX * sw - outZ * 0.35) * str * fall * 1.15;
        } else if (eType === 2) {
          const inv = dist > 0.05 ? 1 / dist : 0;
          lwx += dx * inv * str * fall * 1.25; lwz += dz * inv * str * fall * 1.25;
        } else if (eType === 3) {
          const ovx = emitterArray[b + 4], ovz = emitterArray[b + 5];
          const ospd = Math.hypot(ovx, ovz);
          if (ospd > 0.2) {
            lwx += (ovx / ospd) * str * Math.min(ospd, 28) * 0.08 * fall;
            lwz += (ovz / ospd) * str * Math.min(ospd, 28) * 0.08 * fall;
          }
        }
        if (emitterArray[b + 8] > 0) lHeat += emitterArray[b + 8] * inf;
        if (emitterArray[b + 9] > 0) lFrost += emitterArray[b + 9] * inf;
      }

      // Material-specific Weather & Elemental Reactions!
      if (obj.kind === 'crate') {
        // 🪵 Wood Material: Rain/Thunderstorm wets & extinguishes; Fire ignites & burns down!
        if (wModeNow === 1 || wModeNow === 5) {
          obj.wet = Math.min(1.0, (obj.wet || 0) + dt * 0.6);
          obj.burning = Math.max(0, (obj.burning || 0) - dt * 2.0);
        } else {
          obj.wet = Math.max(0, (obj.wet || 0) - dt * 0.15);
          if (lFrost > 0.35) {
            obj.burning = Math.max(0, (obj.burning || 0) - dt * 2.5);
          } else if ((obj.burning || 0) >= 0.25) {
            obj.burning = Math.min(1.0, obj.burning + dt * 0.16);
            if (obj.burning >= 1.0) {
              emitPropBurstParticles({ kind: 'lavarock', cooled: 0, x: obj.x, y: obj.y, z: obj.z, radius: 0.7, vx: obj.vx, vz: obj.vz }, 16);
              interactiveObjects.splice(oi, 1);
              if (selectedObjId === obj.id) selectedObjId = null;
              refreshObjectUI();
              continue;
            }
          } else if (lHeat > 0.55 && (obj.wet || 0) < 0.5) {
            obj.burning = (obj.burning || 0) + lHeat * dt * 0.35;
          }
        }
      } else if (obj.kind === 'metalcrate') {
        // ⚙️ Metal Material: Fireproof, super heavy, heats RED-HOT under Fire/Burn and cools rapidly in Rain/Storm/Ice!
        if (wModeNow === 1 || wModeNow === 5 || lFrost > 0.35) {
          obj.hotMetal = Math.max(0, (obj.hotMetal || 0) - dt * 1.4);
        } else if (lHeat > 0.4) {
          obj.hotMetal = Math.min(1.0, (obj.hotMetal || 0) + lHeat * dt * 0.38);
        } else {
          obj.hotMetal = Math.max(0, (obj.hotMetal || 0) - dt * 0.12);
        }
      }

      const localSpd = Math.hypot(lwx, lwz);
      // ⚖️ Realistic Physical Mass in Kilograms (kg): Orb=24kg, Wood Crate=45kg (+13kg wet), Cast-Iron Crate=260kg
      const baseMass = obj.mass || OBJ_DEFAULT_MASS[obj.kind] || 45;
      const massKg = Math.max(4.0, baseMass + (obj.kind === 'crate' ? (obj.wet || 0) * 13.0 : 0));
      const invMass = 1.0 / massKg;
      const dragArea = obj.kind === 'orb' ? 0.90 : 1.25;

      // Crisp 22 m/s^2 gravity for grounded tactile weight
      obj.vy = (obj.vy || 0) - 22.0 * dt;

      // Newtonian wind drag with realistic static-friction breakaway threshold
      const gThresh = Math.min(28.0, 3.0 + Math.sqrt(massKg) * 1.35);
      const gForce = Math.max(0, state.windSpeed - gThresh) * 20.0 * dragArea;
      const lThresh = Math.min(24.0, 2.5 + Math.sqrt(massKg) * 1.15);
      const lScale = localSpd > lThresh ? (localSpd - lThresh) / Math.max(localSpd, 0.01) : 0.0;
      const lForceX = lwx * lScale * 34.0 * dragArea;
      const lForceZ = lwz * lScale * 34.0 * dragArea;
      obj.vx += (gwDirX * gForce + lForceX) * invMass * dt;
      obj.vz += (gwDirZ * gForce + lForceZ) * invMass * dt;

      // Weight-limited aerodynamic lift + altitude ceiling: 45kg crate only tumbles ~1.3m off ground; 260kg iron NEVER lifts!
      const agl = Math.max(0, obj.y - gndY);
      const maxAirH = Math.max(0.0, 22.0 / Math.pow(massKg, 0.72) - 0.15);
      const liftThresh = 14.0 + Math.sqrt(massKg) * 2.2;
      const maxLiftVy = Math.max(0.0, 11.2 - Math.sqrt(massKg) * 0.92);
      if (localSpd > liftThresh && maxLiftVy > 0.25 && agl < maxAirH && obj.vy < maxLiftVy) {
        const hFade = Math.max(0, 1.0 - agl / Math.max(0.2, maxAirH));
        const liftAcc = Math.min(28.0, ((localSpd - liftThresh) * 32.0) * invMass) * hFade;
        obj.vy = Math.min(maxLiftVy, obj.vy + liftAcc * dt);
      }
      // Subtle fire thermal convection: rattles/slides lightly on ground, NEVER levitates a 45 kg crate!
      if (lHeat > 0.30) {
        obj.vx += Math.cos(simTime * 4.0 + obj.id) * lHeat * 30.0 * invMass * dt;
        obj.vz += Math.sin(simTime * 4.0 + obj.id) * lHeat * 30.0 * invMass * dt;
        if (agl < 0.35 && obj.vy < 1.0) obj.vy += Math.min(6.0, lHeat * 55.0 * invMass) * dt;
      }

      const dhx = obj.x - hero.x, dhz = obj.z - hero.z;
      const dh = Math.hypot(dhx, dhz);
      if (dh < 2.0 && dh > 0.01 && Math.abs(obj.y - (heroY + 1.0)) < 2.2) {
        const pushAcc = ((2.0 - dh) * 460.0 + heroSpeed * 45.0) * invMass;
        obj.vx += (dhx / dh) * pushAcc * dt * 2.4;
        obj.vz += (dhz / dh) * pushAcc * dt * 2.4;
        if (obj.kind === 'orb' && obj.vy < 2.2) obj.vy += Math.min(2.2, heroSpeed * 0.14) * dt * 6.0;
      }

      // 🧊 Deep Freeze weather makes the ground slick & icy (low friction sliding!)
      const gndFric = wModeNow === 3 ? 0.38 : (obj.kind === 'orb' ? 1.45 : obj.kind === 'metalcrate' ? 4.6 : 3.2);
      const damp = onGnd ? Math.exp(-dt * gndFric) : Math.exp(-dt * 0.45);
      obj.vx *= damp; obj.vz *= damp;

      const maxSpd = obj.kind === 'metalcrate' ? 11.0 : obj.kind === 'crate' ? 18.0 : 24.0;
      const vSpd = Math.hypot(obj.vx, obj.vy, obj.vz);
      if (vSpd > maxSpd) { const s = maxSpd / vSpd; obj.vx *= s; obj.vy *= s; obj.vz *= s; }

      obj.x += obj.vx * dt; obj.y += obj.vy * dt; obj.z += obj.vz * dt;
      const oObs = resolveObstacleCircle(obj.x, obj.z, halfH + 0.15, obj.vx, obj.vz, 0.25);
      if (oObs.hit) { obj.x = oObs.x; obj.z = oObs.z; obj.vx = oObs.vx; obj.vz = oObs.vz; }

      const newGnd = WF.terrainHeight(obj.x, obj.z) + halfH;
      if (obj.y < newGnd) {
        obj.y = newGnd;
        if (obj.vy < -1.8) obj.vy = -obj.vy * (obj.kind === 'orb' ? 0.40 : obj.kind === 'metalcrate' ? 0.06 : 0.16);
        else obj.vy = 0;
        obj.pitch = (obj.pitch || 0) * Math.exp(-dt * 10.0);
      } else {
        obj.pitch = (obj.pitch || 0) + (Math.hypot(obj.vx, obj.vz) * 0.30 + Math.abs(obj.vy) * 0.35) * dt;
      }
      obj.spin += Math.hypot(obj.vx, obj.vz) * dt * (obj.kind === 'orb' ? 1.15 : 0.65);
    }

    // 6c. Full 3D Physics, Realistic Weight, Material & Weather Effects for Streamed Biome Props!
    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const list = chunkProps[cid];
      if (!list || list.length === 0) continue;
      for (const p of list) {
        if (!p.alive || p.indestructible) continue;
        if (Math.hypot(p.x - hero.x, p.z - hero.z) > 65) continue;

        let lwx = 0, lwz = 0, lHeat = wModeNow === 4 ? 0.85 : 0, lFrost = wModeNow === 3 ? 0.85 : 0;
        for (let i = 0; i < emitterCount; i++) {
          const b = i * 16;
          const ex = emitterArray[b + 0], ez = emitterArray[b + 2], rad = emitterArray[b + 3];
          const dx = p.x - ex, dz = p.z - ez;
          const dist = Math.hypot(dx, dz);
          if (dist > rad || dist < 0.25) continue;
          const fall = Math.pow(Math.max(0, 1 - dist / Math.max(rad, 0.5)), Math.max(0.5, emitterArray[b + 11]));
          const eType = Math.round(emitterArray[b + 7]);
          const str = emitterArray[b + 6];
          let inf = fall;
          if (eType === 0) {
            const dirX = emitterArray[b + 4], dirZ = emitterArray[b + 5];
            const along = dx * dirX + dz * dirZ;
            const perp = Math.abs(dx * -dirZ + dz * dirX);
            const halfW = 2.0 + Math.max(0, along) * emitterArray[b + 10];
            if (along < -1.2 || perp > halfW) continue;
            inf = Math.max(0, 1 - perp / halfW) * Math.max(0, 1 - Math.max(0, along) / rad);
            lwx += dirX * str * inf; lwz += dirZ * str * inf;
          } else if (eType === 1) {
            const inv = 1 / dist;
            const sw = emitterArray[b + 10] || 1.2;
            lwx += (-dz * inv * sw - dx * inv * 0.35) * str * fall;
            lwz += ( dx * inv * sw - dz * inv * 0.35) * str * fall;
          } else if (eType === 2) {
            const inv = 1 / dist;
            lwx += dx * inv * str * fall * 1.15;
            lwz += dz * inv * str * fall * 1.15;
          }
          if (emitterArray[b + 8] > 0) lHeat += emitterArray[b + 8] * inf;
          if (emitterArray[b + 9] > 0) lFrost += emitterArray[b + 9] * inf;
        }

        // Material + Weather reactions!
        if (wModeNow === 1 || wModeNow === 5) {
          p.wet = Math.min(1.0, (p.wet || 0) + dt * 0.5);
          if (p.flammable) p.burning = Math.max(0.0, p.burning - dt * 2.0);
          if (p.kind === 'lavarock' || p.kind === 'volcanicspire') p.cooled = Math.min(1.0, p.cooled + dt * 0.35);
        } else {
          p.wet = Math.max(0.0, (p.wet || 0) - dt * 0.15);
          if (p.flammable) {
            if (lFrost > 0.35) {
              p.burning = Math.max(0.0, p.burning - dt * 2.5);
            } else if (p.burning >= 0.25) {
              p.burning = Math.min(1.0, p.burning + dt * (p.kind === 'tumbleweed' ? 0.24 : 0.16));
              if (p.burning >= 1.0) { emitPropBurstParticles(p, 16); p.alive = false; continue; }
            } else if (lHeat > 0.45 && (p.wet || 0) < 0.45) {
              p.burning = Math.min(1.0, p.burning + lHeat * dt * (p.kind === 'tumbleweed' ? 0.95 : 0.45));
            }
          } else if (p.material === 'ice') {
            if (wModeNow === 2 || wModeNow === 3) p.melt = Math.max(0.0, p.melt - dt * 0.25); // Snow/Freeze regrows ice!
            else if (lHeat > 0.4) {
              p.melt += lHeat * dt * (p.kind === 'snowball' ? 0.28 : 0.18);
              if (p.melt >= 1.0) { emitPropBurstParticles(p, 12); p.alive = false; continue; }
            }
          } else if (p.kind === 'lavarock' || p.kind === 'volcanicspire') {
            if (lFrost > 0.4) p.cooled = Math.min(1.0, p.cooled + lFrost * dt * 0.7);
            else if (lHeat > 0.6) p.cooled = Math.max(0.0, p.cooled - dt * 0.4);
          }
        }
        if (p.staticRoot) continue;

        // ⚖️ Real Kilogram Mass (kg): Tumbleweed ~4kg, SporePod ~12kg, Snowball ~95kg, Boulders ~260–360kg!
        const massKg = Math.max(2.0, (p.mass || 60.0) + (p.material === 'wood' ? (p.wet || 0) * 6.0 : 0));
        const invMass = 1.0 / massKg;
        const gndY = WF.terrainHeight(p.x, p.z) + p.radius * (1.0 - p.melt * 0.7);
        const onGnd = p.y <= gndY + 0.08;
        const bounce = p.material === 'organic' ? (wModeNow === 1 ? 0.72 : 0.62) : p.kind === 'tumbleweed' ? 0.48 : massKg > 120 ? 0.08 : 0.22;

        p.vy -= 22.0 * dt;
        const gThresh = Math.min(30.0, Math.max(0.5, (Math.sqrt(massKg) - 1.4) * 1.9));
        const gForce = Math.max(0, state.windSpeed - gThresh) * 20.0;
        const localSpd = Math.hypot(lwx, lwz);
        const lThresh = Math.min(26.0, 2.0 + Math.sqrt(massKg) * 1.15);
        const lScale = localSpd > lThresh ? (localSpd - lThresh) / Math.max(localSpd, 0.01) : 0.0;

        p.vx += (gwDirX * gForce + lwx * lScale * 36.0) * invMass * dt;
        p.vz += (gwDirZ * gForce + lwz * lScale * 36.0) * invMass * dt;

        // Weight-capped aerodynamic lift + altitude ceiling: 4kg tumbleweed soars ~8m, 12kg sporepod ~4m, 95kg snowball <0.8m, 260kg boulder stays grounded!
        const agl = Math.max(0, p.y - gndY);
        const maxAirH = Math.max(0.0, 26.0 / Math.pow(massKg, 0.72) - 0.15);
        const liftThresh = 6.5 + Math.sqrt(massKg) * 2.1;
        const maxLiftVy = Math.max(0.0, 12.8 - Math.sqrt(massKg) * 0.95);
        if (localSpd > liftThresh && maxLiftVy > 0.2 && agl < maxAirH && p.vy < maxLiftVy) {
          const hFade = Math.max(0, 1.0 - agl / Math.max(0.2, maxAirH));
          const liftAcc = Math.min(30.0, (localSpd - liftThresh) * 30.0 * invMass) * hFade;
          p.vy = Math.min(maxLiftVy, p.vy + liftAcc * dt);
        }
        // Thermal updraft only lifts very light items (tumbleweed / sporepod); heavy rocks stay firmly planted!
        if (lHeat > 0.30 && massKg < 35.0 && agl < maxAirH) {
          const tCap = Math.max(0.0, 8.5 - massKg * 0.22);
          if (p.vy < tCap) p.vy = Math.min(tCap, p.vy + lHeat * 60.0 * invMass * dt);
        }

        const dhx = p.x - hero.x, dhz = p.z - hero.z;
        const dh = Math.hypot(dhx, dhz);
        if (dh < p.radius + 1.05 && dh > 0.01 && Math.abs(p.y - (heroY + 0.9)) < 2.0) {
          const pushAcc = ((p.radius + 1.05 - dh) * 420.0 + heroSpeed * 42.0) * invMass;
          p.vx += (dhx / dh) * pushAcc * dt * 2.2;
          p.vz += (dhz / dh) * pushAcc * dt * 2.2;
          if (massKg < 15.0) p.vy = Math.max(p.vy, 4.2);
        }

        const baseFric = wModeNow === 3 ? 0.35 : (1.1 + Math.min(4.2, Math.sqrt(massKg) * 0.26));
        const damp = onGnd ? Math.exp(-dt * baseFric) : Math.exp(-dt * 0.42);
        p.vx *= damp; p.vz *= damp;
        const maxPropSpd = massKg > 150 ? 11.0 : massKg > 40 ? 16.0 : 25.0;
        const spNow = Math.hypot(p.vx, p.vy, p.vz);
        if (spNow > maxPropSpd) { const s = maxPropSpd / spNow; p.vx *= s; p.vy *= s; p.vz *= s; }

        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const effRad = p.radius * (1.0 - p.melt * 0.7);
        const pObs = resolveObstacleCircle(p.x, p.z, effRad, p.vx, p.vz, bounce);
        if (pObs.hit) { p.x = pObs.x; p.z = pObs.z; p.vx = pObs.vx; p.vz = pObs.vz; }
        const newGnd = WF.terrainHeight(p.x, p.z) + effRad;
        if (p.y < newGnd) {
          p.y = newGnd;
          if (p.vy < -1.5) p.vy = -p.vy * bounce;
          else p.vy = 0;
        }
        const hSpd = Math.hypot(p.vx, p.vz);
        p.spin += hSpd * dt * (1.0 / Math.max(0.35, effRad));
        p.pitch += (onGnd ? hSpd * 0.35 : (hSpd * 0.45 + Math.abs(p.vy) * 0.35)) * dt;
      }
    }

    // 7. Flush Niagara-Style GPU ActionChannel (up to 64 concurrent spatial actions/frame!) & Upload SimUniforms
    const actionCount = WF.DataChannel.flushToFloat32(actionChannelCPU);
    if (actionCount > 0) {
      device.queue.writeBuffer(actionChannelBuf, 0, actionChannelCPU, 0, actionCount * WF.DataChannel.ACTION_FLOATS);
    }
    simUniformData.set([
      simTime, dt, C.WORLD_SIZE, C.HALF_WORLD,
      gwDirX, gwDirZ, state.windSpeed, state.windGust,
      gridOriginX, gridOriginZ, C.WIND_GRID, C.WIND_CELL_SIZE,
      gridShiftX, gridShiftZ, emitterCount, state.fireSpread ? 1.0 : 0.0,
      hero.x, heroY, hero.z, heroSpeed,
      state.burnDuration, state.regrowDuration, state.freezeDuration, C.TOTAL_VEG_CAPACITY,
      0, 0, 0, actionCount,
      0, 0, -1.1, 1.0,
      state.weatherMode, state.weatherAccum, 0, 0,
    ]);
    device.queue.writeBuffer(simUniformBuf, 0, simUniformData);

    // 8. Chunk Frustum Culling (Partitioned Rendering — 64 Chunks)
    const frustumPlanes = M.extractFrustumPlanes(cam.viewProj);
    const visibleChunks = [];
    let chunkVisLo = 0, chunkVisHi = 0;
    let drawnInstances = 0;

    for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
      const b = chunkBounds[cid];
      if (!b) continue;
      if (M.aabbInFrustum(frustumPlanes, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ)) {
        visibleChunks.push(cid);
        if (cid < 32) chunkVisLo |= (1 << cid);
        else chunkVisHi |= (1 << (cid - 32));
        for (let s = 0; s < C.SPECIES_COUNT; s++) drawnInstances += chunkCounts[cid][s];
      }
    }

    // 🌅 Evaluate Real-Time Physically-Based Day–Night + Weather Lighting (6 min = 24h cycle!)
    const lighting = evaluateDayNightLighting(
      state.dayNight.timeHours,
      state.weatherWeights,
      state.overcastWeight,
      state.stormWeight,
      state.lightningFlash
    );
    const sunDir = lighting.lightDir;
    const shadowHalf = 34.0 * Math.min(1.5, Math.max(0.85, state.zoom));
    const lightEye = [cam.focusX + sunDir[0] * 55, focusY + sunDir[1] * 55, cam.focusZ + sunDir[2] * 55];
    const lightView = M.mat4LookAt(lightEye, [cam.focusX, focusY, cam.focusZ], [0, 1, 0]);
    const lightProj = M.mat4Ortho(-shadowHalf, shadowHalf, -shadowHalf, shadowHalf, 5.0, 130.0);
    const lightViewProj = M.mat4Mul(lightProj, lightView);
    const shadowPlanes = M.extractFrustumPlanes(lightViewProj);
    const shadowChunks = [];
    if (state.shadowEnabled) {
      for (let cid = 0; cid < C.CHUNK_COUNT; cid++) {
        const b = chunkBounds[cid];
        if (!b) continue;
        if (M.aabbInFrustum(shadowPlanes, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ)) {
          shadowChunks.push(cid);
        }
      }
    }

    // Update Telemetry Partition, Biome, Day-Night Clock & Real-Time Coordinate Stats
    if (frameCounter % 4 === 0) {
      document.getElementById('stat-chunks').textContent = `${visibleChunks.length} / ${activeChunkCount}`;
      document.getElementById('stat-drawn').textContent = drawnInstances.toLocaleString();
      document.getElementById('stat-pos-x').textContent = hero.x.toFixed(1);
      document.getElementById('stat-pos-z').textContent = hero.z.toFixed(1);
      document.getElementById('stat-chunk-xy').textContent = `(${Math.floor(hero.x / C.CHUNK_SIZE)}, ${Math.floor(hero.z / C.CHUNK_SIZE)})`;
      document.getElementById('panel-coord-live').textContent = `${Math.round(hero.x)}, ${Math.round(hero.z)}`;
      const curB = WF.BIOMES[WF.evalBiomeWeights(hero.x, hero.z).dominant];
      const bEl = document.getElementById('stat-biome');
      if (bEl && curB) {
        bEl.textContent = `${curB.icon} ${curB.name}`;
        bEl.style.color = curB.color;
        bEl.style.borderColor = curB.color + '66';
      }
      // Update Day-Night HUD clock & scrubber
      const th = state.dayNight.timeHours;
      const hh = Math.floor(th) % 24;
      const mm = Math.floor((th - Math.floor(th)) * 60);
      const phaseIcon = th >= 5.2 && th < 7.5 ? '🌅' : th >= 7.5 && th < 16.8 ? '☀️' : th >= 16.8 && th < 19.2 ? '🌇' : '🌙';
      const todEl = document.getElementById('val-tod');
      if (todEl) todEl.textContent = `${phaseIcon} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${Math.round(lighting.elevDeg)}°`;
      if (rngTod && document.activeElement !== rngTod) rngTod.value = th.toFixed(2);
    }

    // 9. Upload RenderUniforms (camRight.w & camUp.w carry 1.5m-snapped infinite terrain origin!)
    const terrainOriginX = Math.floor(cam.focusX / 1.5) * 1.5;
    const terrainOriginZ = Math.floor(cam.focusZ / 1.5) * 1.5;
    renderUFloat.set(cam.viewProj, 0);
    renderUFloat.set(lightViewProj, 16);
    renderUFloat.set([cam.right[0], cam.right[1], cam.right[2], terrainOriginX], 32);
    renderUFloat.set([cam.up[0], cam.up[1], cam.up[2], terrainOriginZ], 36);
    renderUFloat.set([cam.pos[0], cam.pos[1], cam.pos[2], state.weatherAccum], 40);
    renderUFloat.set([sunDir[0], sunDir[1], sunDir[2], state.weatherMode], 44);
    renderUUint[48] = chunkVisLo >>> 0;
    renderUUint[49] = chunkVisHi >>> 0;
    renderUUint[50] = state.shadowEnabled ? 1 : 0;
    renderUUint[51] = (state.showWindOverlay ? 1 : 0) | (state.showChunkOverlay ? 2 : 0);

    // 3D Ground Cursor Ring (expands dynamically during Skill Charging 50%->150% & Weapon Hold-to-Charge!)
    let curRad = state.brushRadius;
    let curCol = [0.35, 0.85, 1.0, pointer.valid ? 0.85 : 0.0];
    if (state.skillCharge.active && skillAimPreview) {
      const sk = SKILLS[state.skillCharge.skillIdx] || SKILLS[state.activeSkill];
      const el = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];
      const rgb = el.id === 'wind' ? sk.rgb : el.rgb;
      curRad = skillAimPreview.effRadius;
      curCol = [rgb[0], rgb[1], rgb[2], 0.95];
      renderUFloat.set([skillAimPreview.tx, skillAimPreview.tz, curRad, 4], 52);
    } else if (chargeRatio > 0.02) {
      curRad = atk.radius * (1.0 + (atk.chargeRadMult - 1.0) * chargeRatio);
      curCol = [curEnch.rgb[0], curEnch.rgb[1], curEnch.rgb[2], 0.92];
      renderUFloat.set([hero.x, hero.z, curRad, 4], 52);
    } else if (state.mode === 'attack') {
      curRad = state.basicAttack.radius;
      curCol = [1.0, 0.82, 0.34, 0.82];
      renderUFloat.set([hero.x, hero.z, curRad, 4], 52);
    } else if (state.mode === 'skill' && HAS_SKILLS && SKILLS[state.activeSkill]) {
      const sk = SKILLS[state.activeSkill];
      const el = SKILL_ELEMENTS[state.activeElement] || SKILL_ELEMENTS[0];
      const rgb = el.id === 'wind' ? sk.rgb : el.rgb;
      const tapAim = computeSkillAim(sk, 0.0, pointer.worldX, pointer.worldZ);
      curRad = tapAim.effRadius; // Shows exact instant-click 50% radius preview before holding!
      curCol = [rgb[0], rgb[1], rgb[2], pointer.valid ? 0.78 : 0.0];
      renderUFloat.set([tapAim.tx, tapAim.tz, curRad, 0], 52);
    } else if (state.mode === 'add') {
      curCol = [0.35, 0.95, 0.55, pointer.valid ? 0.9 : 0.0];
    } else if (state.mode === 'remove') {
      curCol = [1.0, 0.34, 0.38, pointer.valid ? 0.9 : 0.0];
    } else if (state.mode === 'drag') {
      const sel = getSelectedObj();
      if (sel) {
        curRad = sel.radius;
        curCol = [1.0, 0.80, 0.32, 0.78];
        renderUFloat.set([sel.x, sel.z, curRad, 3], 52);
      } else {
        renderUFloat.set([pointer.worldX, pointer.worldZ, 2.2, 3], 52);
        curCol = [1.0, 0.82, 0.38, pointer.valid ? 0.65 : 0.0];
      }
    }
    if (!state.skillCharge.active && chargeRatio <= 0.02 && state.mode !== 'drag' && state.mode !== 'attack' && state.mode !== 'skill') {
      renderUFloat.set([pointer.worldX, pointer.worldZ, curRad, 0], 52);
    }
    renderUFloat.set(curCol, 56);
    renderUFloat.set([simTime, gridOriginX, gridOriginZ, C.WIND_GRID], 60);
    renderUFloat.set(state.weatherWeights, 64);
    renderUFloat.set(lighting.sunColor, 68);
    renderUFloat.set(lighting.skyAmbient, 72);
    renderUFloat.set(lighting.groundAmbient, 76);
    renderUFloat.set(lighting.fogColor, 80);
    device.queue.writeBuffer(renderUniformBuf, 0, renderUniformBufCPU);

    // 10. Prepare Dynamic Prop & VFX Draw Slots
    const propDraws = [];
    const vfxDraws = [];
    let propSlot = 0;

    const addPropDraw = (mesh, modelMat, tint, accent, windVec, castShadow = true, isVfx = false) => {
      if (propSlot >= MAX_PROP_SLOTS) return;
      const base = (propSlot * PROP_STRIDE) / 4;
      propUploadArray.set(modelMat, base + 0);
      propUploadArray.set(tint, base + 16);
      propUploadArray.set(accent, base + 20);
      propUploadArray.set(windVec, base + 24);
      const entry = { mesh, offset: propSlot * PROP_STRIDE, castShadow };
      if (isVfx) vfxDraws.push(entry);
      else propDraws.push(entry);
      propSlot++;
    };

    // Hero Prop (with weapon-specific spin & charging coiled stance!)
    const activeSk = SKILLS[state.activeSkill] || { rgb: [0.48, 0.90, 1.0] };
    const enchObj = ENCHANTS[state.weaponEnchant] || ENCHANTS[0];
    const isChg = chargeRatio > 0.02;
    const pulseChg = isChg ? (0.85 + 0.15 * Math.sin(simTime * (12 + chargeRatio * 18))) : 1.0;
    const hScaleXZ = 1.05 * (1.0 + chargeRatio * 0.12);
    const hScaleY  = 1.05 * (1.0 - chargeRatio * 0.14);
    const tremorX  = chargeRatio >= 0.92 ? Math.sin(simTime * 55) * 0.06 : 0;
    const tremorZ  = chargeRatio >= 0.92 ? Math.cos(simTime * 61) * 0.06 : 0;
    const spinYawOff = state.weaponSpinTimer > 0 ? (1.0 - state.weaponSpinTimer / 0.55) * Math.PI * 4.0 : 0;
    const heroRenderYaw = hero.yaw + spinYawOff;

    const heroTint = heroHitFlash > 0
      ? [1.8, 0.45, 0.45, 1]
      : isChg
      ? [1 + chargeRatio * enchObj.rgb[0] * 0.45 * pulseChg, 1 + chargeRatio * enchObj.rgb[1] * 0.45 * pulseChg, 1 + chargeRatio * enchObj.rgb[2] * 0.45 * pulseChg, 1]
      : [1, 1, 1, 1];
    const heroAccent = isChg
      ? [enchObj.rgb[0] * (1.2 + chargeRatio), enchObj.rgb[1] * (1.2 + chargeRatio), enchObj.rgb[2] * (1.2 + chargeRatio), 1.0]
      : [activeSk.rgb[0], activeSk.rgb[1], activeSk.rgb[2], 1.0];
    const capeAmp = Math.min(2.6, 0.35 + state.windSpeed * 0.04 + heroSpeed * 0.10 + chargeRatio * 1.15);

    addPropDraw(
      heroMesh,
      makeModelMatrix(hero.x + tremorX, heroY, hero.z + tremorZ, heroRenderYaw, hScaleXZ, hScaleY, hScaleXZ),
      heroTint,
      heroAccent,
      [gwDirX, gwDirZ, simTime, capeAmp],
      true, false
    );

    // Hero Equipped 3D Weapon(s) — cleanly skipped when hot-pluggable weapons.js is removed!
    const wpnKey = HAS_WEAPONS ? state.weapon : '__unarmed__';
    const wpnMesh = HAS_WEAPONS ? (weaponMeshes[wpnKey] || weaponMeshes.sword) : null;
    const swingT = state.weaponSwingTimer > 0 ? (1.0 - state.weaponSwingTimer / Math.max(0.08, state.weaponSwingDur)) : 0;
    const swSin = Math.sin(swingT * Math.PI);
    const handCos = Math.cos(heroRenderYaw), handSin = Math.sin(heroRenderYaw);
    const wpnGlow = enchObj.id === 0 ? (isChg ? 0.95 : 0.35) : (0.95 + 0.18 * Math.sin(simTime * 11));
    const wpnAccent = [enchObj.rgb[0] * (1.0 + chargeRatio * 0.7), enchObj.rgb[1] * (1.0 + chargeRatio * 0.7), enchObj.rgb[2] * (1.0 + chargeRatio * 0.7), wpnGlow];

    const placeHand = (side, fwd, up) => [
      hero.x + tremorX + handCos * side + handSin * fwd,
      heroY + up * (1.0 - chargeRatio * 0.08),
      hero.z + tremorZ - handSin * side + handCos * fwd,
    ];

    if (wpnKey === 'sword') {
      // 🗡️ Sword: snappy wide horizontal alternating diagonal cleave!
      const sgn = state.basicAttack.swingSign;
      const rotY = swingT > 0 ? (-1.55 + swingT * 3.1) * sgn : (isChg ? -0.95 * chargeRatio : 0.18);
      const pitch = swingT > 0 ? 1.18 : (isChg ? 0.45 : 0.35);
      const roll = swingT > 0 ? 0.55 * sgn : 0.15;
      const [hx, hy, hz] = placeHand(0.58, 0.28 + swSin * 0.32, 1.05);
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw + rotY, 1.08, 1.08, 1.08, pitch, roll), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'axe') {
      // 🪓 Axe (blades aligned along ±Z): sharp cutting edge leads straight down on vertical chops & slices flat during 720° Whirlwind!
      const isSpin = state.weaponSpinTimer > 0;
      const pitch = isSpin ? 1.48 : (swingT > 0 ? (swingT < 0.28 ? -1.15 * (swingT / 0.28) : -1.15 + ((swingT - 0.28) / 0.72) * 3.10) : (isChg ? -1.05 * chargeRatio : 0.22));
      const rotY = isSpin ? 0.35 : 0.0;
      const roll = isSpin ? 1.57 : 0.0; // roll=0 keeps ±Z cutting edge slicing vertically downward; roll=π/2 slices horizontally in whirlwind!
      const [hx, hy, hz] = placeHand(0.56, 0.26 + (swingT > 0.28 ? 0.45 : 0), isSpin ? 1.12 : (1.10 + (swingT > 0 && swingT < 0.32 ? 0.58 : 0)));
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw + rotY, 1.16, 1.16, 1.16, pitch, roll), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'spear') {
      // 🔱 Spear: couched horizontally forward + sharp linear piston-jab thrust (+1.4m lunge)!
      const jab = swingT > 0 ? (swingT < 0.2 ? -0.45 * (swingT / 0.2) : -0.45 + Math.sin(((swingT - 0.2) / 0.8) * Math.PI) * 1.85) : (isChg ? -0.55 * chargeRatio : 0);
      const [hx, hy, hz] = placeHand(0.52, 0.45 + jab, 1.05);
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw, 1.12, 1.12, 1.12, 1.42, 0), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'staff') {
      // 🪄 Staff: lifts skyward & channels pulsing orb spin!
      const lift = swingT > 0 ? swSin * 0.55 : (isChg ? chargeRatio * 0.52 : 0);
      const [hx, hy, hz] = placeHand(0.58, 0.28, 1.05 + lift);
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw + (swingT > 0 ? swingT * 6.28 : simTime * 0.8), 1.08, 1.08, 1.08, 0.15 + swSin * 0.35, 0), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'dualblades') {
      // ⚔️ Dual Blades: renders BOTH Right & Left curved daggers with ultra-fast alternating X-cross scissor swings!
      const sgn = state.basicAttack.swingSign;
      const rSwing = swingT > 0 ? (-1.4 + swingT * 2.8) * (sgn > 0 ? 1 : -0.45) : (isChg ? -0.75 * chargeRatio : 0.28);
      const lSwing = swingT > 0 ? (-1.4 + swingT * 2.8) * (sgn < 0 ? -1 : 0.45) : (isChg ?  0.75 * chargeRatio : -0.28);
      const [rx, ry, rz] = placeHand( 0.56, 0.32 + swSin * 0.35, 1.02);
      const [lx, ly, lz] = placeHand(-0.56, 0.32 + swSin * 0.35, 1.02);
      addPropDraw(wpnMesh, makeModelMatrix(rx, ry, rz, heroRenderYaw + rSwing, 1.08, 1.08, 1.08, 1.12,  0.48), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
      addPropDraw(wpnMesh, makeModelMatrix(lx, ly, lz, heroRenderYaw + lSwing, 1.08, 1.08, 1.08, 1.12, -0.48), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'crossbow') {
      // 🏹 Crossbow: held horizontally forward with crisp backward recoil kick on every shot!
      const recoil = swingT > 0 ? -swSin * 0.38 : 0;
      const [hx, hy, hz] = placeHand(0.32, 0.48 + recoil, 1.14);
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw, 1.08, 1.08, 1.08, -swSin * 0.16, 0), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
    } else if (wpnKey === 'gun') {
      // 🔫 Firearm: horizontal aim + sharp upward barrel recoil kick + bright 3D Muzzle Flash!
      const recoil = swingT > 0 ? -swSin * 0.42 : 0;
      const kickPitch = swingT > 0 ? -swSin * 0.62 : (isChg ? -0.12 * chargeRatio : 0);
      const [hx, hy, hz] = placeHand(0.34, 0.45 + recoil, 1.16);
      addPropDraw(wpnMesh, makeModelMatrix(hx, hy, hz, heroRenderYaw, 1.10, 1.10, 1.10, kickPitch, 0), [1, 1, 1, 1], wpnAccent, [0, 0, simTime, 0], true, false);
      if (state.muzzleFlashTimer > 0) {
        const [mx, my, mz] = placeHand(0.34, 2.05, 1.25);
        addPropDraw(windConeVfxMesh, makeModelMatrix(mx, my - 0.55, mz, heroRenderYaw, 1.6, 1.3, 3.2),
          [enchObj.rgb[0], enchObj.rgb[1], enchObj.rgb[2], 0.88], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
      }
    }

    // 3D Visual Charge Aura Rings around Hero while holding Basic Attack!
    if (isChg) {
      const targetRad = atk.radius * (1.0 + (atk.chargeRadMult - 1.0) * chargeRatio);
      const shrinkPhase = 1.0 - ((simTime * (1.4 + chargeRatio * 1.6)) % 1.0);
      const innerR = Math.max(1.1, targetRad * shrinkPhase);
      addPropDraw(
        shockRingVfxMesh,
        makeModelMatrix(hero.x, heroY + 0.35 + (1.0 - shrinkPhase) * 0.9, hero.z, simTime * (4.0 + chargeRatio * 6.0), innerR, 1.4, innerR),
        [enchObj.rgb[0], enchObj.rgb[1], enchObj.rgb[2], 0.55 + 0.35 * chargeRatio],
        [enchObj.rgb[0], enchObj.rgb[1], enchObj.rgb[2], 1.0],
        [0, 0, simTime, 0], false, true
      );
      const haloR = 1.65 + (chargeRatio >= 0.98 ? Math.sin(simTime * 20) * 0.25 + 0.35 : chargeRatio * 0.45);
      addPropDraw(
        shockRingVfxMesh,
        makeModelMatrix(hero.x, heroY + 0.65, hero.z, -simTime * 5.0, haloR, 2.2, haloR),
        [enchObj.rgb[0], enchObj.rgb[1], enchObj.rgb[2], 0.45 + 0.50 * chargeRatio],
        [1, 1, 1, 1.0],
        [0, 0, simTime, 0], false, true
      );
    }

    // Render Streamed Biome Props, Indestructible Obstacles & Interactive 3D Objects via Hot-Pluggable plugins/props.js!
    if (HAS_PROPS) {
      WF.Props.collectDraws(addPropDraw, makeModelMatrix, {
        visibleChunks, chunkProps, interactiveObjects, selectedObjId, shockRingVfxMesh, simTime,
      });
    }

    // Translucent 3D Skill & Weapon Projectile / Slash VFX Meshes
    for (const ds of dynamicSkills) {
      const y = WF.terrainHeight(ds.x, ds.z);
      const fade = Math.min(1.0, (ds.maxAge - ds.age) * 2.2);
      if (ds.kind === 'wpnProj') {
        if (ds.projMesh === 'wave') {
          // Giant flying crescent sword-energy wave!
          addPropDraw(
            slashArcVfxMesh,
            makeModelMatrix(ds.x, ds.y - 0.65, ds.z, ds.yaw, ds.radius * 0.95, 1.35, ds.radius * 0.75),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.85 * fade],
            [1, 1, 1, 1], [0, 0, simTime, 0], false, true
          );
        } else if (ds.projMesh === 'spear') {
          addPropDraw(
            weaponMeshes.spear,
            makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw, 1.25, 1.25, 1.25, 1.57, ds.spin),
            [1, 1, 1, 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false
          );
        } else if (ds.projMesh === 'dagger') {
          addPropDraw(
            weaponMeshes.dualblades,
            makeModelMatrix(ds.x, ds.y, ds.z, ds.spin * 1.4, 1.4, 1.4, 1.4, 1.57, 0),
            [1, 1, 1, 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0], [0, 0, simTime, 0], true, false
          );
        } else if (ds.projMesh === 'orb') {
          const sc = ds.grenade ? 0.68 : 0.62;
          addPropDraw(
            meteorMesh,
            makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, sc, sc, sc, ds.spin * 0.7, 0),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [0, 0, simTime, 0], true, false
          );
        } else {
          // Crossbow bolt / Gun bullet / Railcannon beam!
          const lenS = ds.piercing ? 2.4 : 1.15;
          addPropDraw(
            boltMesh,
            makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw, 1.0, 1.0, lenS),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1], [0, 0, simTime, 0], false, false
          );
        }
      } else if (ds.kind === 'lightningBolt') {
        // ⚡ Blinding 3D Forked Sky-to-Ground Lightning Bolt + Ground Impact Ring!
        const flicker = Math.sin(simTime * 85 + ds.x) > -0.35 ? 1.0 : 0.45;
        const lifeT = 1.0 - ds.age / ds.maxAge;
        const thick = (ds.thickness || 1.15) * (0.65 + 0.55 * lifeT);
        addPropDraw(
          lightningBoltMesh,
          makeModelMatrix(ds.x, ds.y, ds.z, ds.yaw || 0, thick * 1.4, ds.height || 30.0, thick * 1.4),
          [1.6, 1.45, 2.0, Math.min(1.0, lifeT * 1.4) * flicker],
          [0.95, 0.85, 1.0, 1.0],
          [0, 0, simTime, 0], false, true
        );
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(ds.x, ds.y + 0.20, ds.z, simTime * 6.0, 1.2 + (1.0 - lifeT) * 5.2, 1.6, 1.2 + (1.0 - lifeT) * 5.2),
          [0.82, 0.62, 1.0, 0.85 * lifeT],
          [1, 1, 1, 1],
          [0, 0, simTime, 0], false, true
        );
      } else if (ds.kind === 'lightningArc') {
        // ⚡ Jagged 3D Chain-Lightning Arc spanning exact 3D points (ax,ay,az) -> (bx,by,bz)!
        const dx = ds.bx - ds.ax, dy = ds.by - ds.ay, dz = ds.bz - ds.az;
        const dist3D = Math.hypot(dx, dy, dz) || 0.1;
        const yawA = Math.atan2(dx, dz);
        const pitchA = -Math.asin(Math.max(-1, Math.min(1, dy / dist3D)));
        const lifeT = 1.0 - ds.age / ds.maxAge;
        addPropDraw(
          lightningArcMesh,
          makeModelMatrix(ds.ax, ds.ay, ds.az, yawA, 1.0, 1.0, dist3D, pitchA, simTime * 18.0),
          [1.45, 1.25, 2.0, Math.min(1.0, lifeT * 1.5)],
          [0.92, 0.80, 1.0, 1.0],
          [0, 0, simTime, 0], false, true
        );
      } else if (ds.kind === 'projectile') {
        const sc = ds.fromStaff ? 0.62 : 0.95;
        addPropDraw(
          meteorMesh,
          makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, sc, sc, sc, ds.spin * 0.8, 0),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], true, false
        );
      } else if (ds.kind === 'meteor') {
        // Giant spinning sky meteor + glowing impact target warning ring on the ground!
        const ms = ds.visualScale || 2.4;
        addPropDraw(
          meteorMesh,
          makeModelMatrix(ds.x, ds.y, ds.z, ds.spin, ms, ms, ms, ds.spin * 0.7, ds.spin * 0.4),
          [0.95, 0.92, 0.90, 1.0],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], true, false
        );
        const ty = WF.terrainHeight(ds.targetX, ds.targetZ) + 0.18;
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(ds.targetX, ty, ds.targetZ, simTime * 4.0, ds.radius * 0.75, 1.4, ds.radius * 0.75),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.75],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
      } else if (ds.kind === 'gravityWell') {
        // Persistent Gravity Well: outer boundary ring + 2 inward-collapsing suction rings!
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(ds.x, y + 0.18, ds.z, -simTime * 2.4, ds.radius, 1.2, ds.radius),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.48 * fade],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
        for (let k = 0; k < 2; k++) {
          const shrink = 1.0 - (((simTime * 1.35 + k * 0.5) % 1.0));
          const rIn = Math.max(1.2, ds.radius * shrink);
          addPropDraw(
            shockRingVfxMesh,
            makeModelMatrix(ds.x, y + 0.28 + (1.0 - shrink) * 0.45, ds.z, -simTime * 4.5, rIn, 1.5, rIn),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.65 * fade * (1.0 - shrink * 0.4)],
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
            [0, 0, simTime, 0], false, true
          );
        }
      } else if (ds.kind === 'slash') {
        const t = Math.min(1.0, ds.age / ds.maxAge);
        const alpha = Math.sin(t * Math.PI) * 0.92;
        if (ds.isThrust) {
          // 🔱 Spear Piercing Thrust VFX: sleek narrow forward wind-lance chevron!
          const r = ds.radius * (0.65 + 0.38 * t);
          addPropDraw(
            windConeVfxMesh,
            makeModelMatrix(hero.x, heroY + 0.45, hero.z, ds.baseYaw, 2.2, 1.1, r),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], alpha * 0.85],
            [1, 1, 1, 1], [0, 0, simTime, 0], false, true
          );
        } else {
          const sweep = (t - 0.5) * ds.arcRad * 0.72 * ds.swingSign;
          const r = ds.radius * (0.78 + 0.25 * t);
          const rollV = ds.isVertical ? 1.18 : 0.0;
          addPropDraw(
            slashArcVfxMesh,
            makeModelMatrix(hero.x, heroY + (ds.isVertical ? 0.95 : 0.15), hero.z, ds.baseYaw + sweep, r, 1.0, r, 0, rollV),
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], alpha],
            [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
            [0, 0, simTime, 0], false, true
          );
        }
      } else if (ds.kind === 'downpourZone') {
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(ds.x, y + 0.16, ds.z, simTime * 1.4, ds.radius, 1.0, ds.radius),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.45 * fade],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
      } else if (ds.kind === 'tornado') {
        const ts = ds.visualScale || 1.0;
        addPropDraw(
          tornadoVfxMesh,
          makeModelMatrix(ds.x, y, ds.z, ds.spin, ts, ts, ts),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.42 * fade],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
      } else if (ds.maxRadius) {
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(ds.x, y + 0.15, ds.z, simTime * 2.5, ds.radius, 1.5, ds.radius),
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 0.65 * fade],
          [ds.rgb[0], ds.rgb[1], ds.rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
      }
    }

    if (activeChannelVfx) {
      if (activeChannelVfx.kind === 'skillCharge') {
        // 🎯 Intuitive Live 3D Skill Charge Range & Area Visualizer (50% -> 150% real-time expansion!)
        const { sk, rgb, ratio, aim } = activeChannelVfx;
        const ty = WF.terrainHeight(aim.tx, aim.tz);
        const pulse = 0.85 + 0.15 * Math.sin(simTime * (10.0 + ratio * 14.0));
        const readyGlow = ratio >= 0.99 ? 1.25 : 1.0;

        // 1) Outer Max Cast/Shot Range Boundary Ring around Hero (visibly grows from 50% -> 150%!)
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(hero.x, heroY + 0.14, hero.z, simTime * 0.6, aim.maxRange, 0.7, aim.maxRange),
          [rgb[0], rgb[1], rgb[2], 0.24 + ratio * 0.14],
          [rgb[0], rgb[1], rgb[2], 0.7],
          [0, 0, simTime, 0], false, true
        );

        // 2) Live Directional Range Arrow / Trajectory Corridor from Hero to Target (grows with range!)
        const yawAim = Math.atan2(aim.dirX, aim.dirZ);
        if (aim.dist > 1.5) {
          const isLinear = sk.type === 'projectile' || sk.type === 'tornado';
          const coneW = isLinear ? Math.max(2.2, aim.effRadius * 0.34) : 2.0;
          const coneAlpha = isLinear ? (0.48 + ratio * 0.28) : (0.24 + ratio * 0.16);
          addPropDraw(
            windConeVfxMesh,
            makeModelMatrix(hero.x, heroY + 0.35, hero.z, yawAim, coneW, 1.0, aim.dist),
            [rgb[0] * readyGlow, rgb[1] * readyGlow, rgb[2] * readyGlow, coneAlpha],
            [rgb[0], rgb[1], rgb[2], 1.0],
            [0, 0, simTime, 0], false, true
          );
        }

        // 3) Live Impact Area Ring at (tx, tz) visibly swelling from 50% -> 150% radius!
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(aim.tx, ty + 0.22, aim.tz, simTime * (2.2 + ratio * 3.0), aim.effRadius, 1.4, aim.effRadius),
          [rgb[0] * readyGlow, rgb[1] * readyGlow, rgb[2] * readyGlow, (0.58 + ratio * 0.32) * pulse],
          [rgb[0], rgb[1], rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
        // Inner live fill-pulse ring at target showing charge progress!
        const fillR = Math.max(1.0, aim.effRadius * (0.25 + 0.75 * ratio));
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(aim.tx, ty + 0.30, aim.tz, -simTime * 3.2, fillR, 1.1, fillR),
          [1.0, 1.0, 1.0, 0.28 + ratio * 0.34],
          [rgb[0], rgb[1], rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );

        // 4) Hero Casting Aura Ring around feet (shows rooted casting stance!)
        const auraR = 1.65 + ratio * 0.75 + Math.sin(simTime * 16) * 0.12;
        addPropDraw(
          shockRingVfxMesh,
          makeModelMatrix(hero.x, heroY + 0.25, hero.z, -simTime * 5.0, auraR, 1.8, auraR),
          [rgb[0] * readyGlow, rgb[1] * readyGlow, rgb[2] * readyGlow, 0.55 + ratio * 0.35],
          [rgb[0], rgb[1], rgb[2], 1.0],
          [0, 0, simTime, 0], false, true
        );
      }
    }

    // Collect 3D Draw Calls from Optional Hot-Pluggable Monsters Module (Living + Ragdolls + Telegraphs!)
    WF.Monsters?.collectDraws?.(addPropDraw, makeModelMatrix, shockRingVfxMesh, meteorMesh, simTime);

    if (propSlot > 0) {
      device.queue.writeBuffer(propUniformBuf, 0, propUploadArray, 0, (propSlot * PROP_STRIDE) / 4);
    }

    // Reset atomic ecosystem telemetry counters & GPU Niagara Cull/Indirect buffers before command pass
    device.queue.writeBuffer(statsBuf, 0, zeroStats);
    if (HAS_VEG_ASSETS && vegRenderers.length > 0) {
      for (let pi = 0; pi < 6; pi++) {
        vegCullFloat.set(frustumPlanes[pi], pi * 4);
      }
      vegCullUint[24] = C.TOTAL_VEG_CAPACITY;
      vegCullUint[25] = vegRenderers.length;
      vegCullUint[26] = 0;
      vegCullUint[27] = 0;
      device.queue.writeBuffer(vegCullUniformBuf, 0, vegCullUniformCPU);
      device.queue.writeBuffer(vegIndirectBuf, 0, vegIndirectResetCPU, 0, vegRenderers.length * 4);
    }

    // ===================== Record WebGPU Command Buffer =====================
    const enc = device.createCommandEncoder();

    // --- Pass 1: GPU Compute Simulation (Local Wind + Vegetation Physics + GPU Frustum Cull + Particles) ---
    const cp = enc.beginComputePass();

    // 1a. Local Wind & Element Field Ping-Pong
    cp.setPipeline(windSimPipe);
    cp.setBindGroup(0, pingPong === 0 ? windSimBG_AB : windSimBG_BA);
    cp.dispatchWorkgroups(C.WIND_GRID / 8, C.WIND_GRID / 8);

    // Downstream passes read from the just-written wind buffer (B when pingPong==0, A when pingPong==1)
    const readFromB = pingPong === 0;

    // 1b. Niagara GPU Vegetation Physics + GPU Frustum Culling & Per-Asset Indirect Draw Compaction!
    if (HAS_VEG_ASSETS && vegRenderers.length > 0) {
      cp.setPipeline(vegSimPipe);
      cp.setBindGroup(0, readFromB ? vegSimBG_B : vegSimBG_A);
      cp.dispatchWorkgroups(Math.ceil(C.TOTAL_VEG_CAPACITY / 256));

      cp.setPipeline(vegCullPipe);
      cp.setBindGroup(0, vegCullBG);
      cp.dispatchWorkgroups(Math.ceil(C.TOTAL_VEG_CAPACITY / 256));
    }

    // 1c. GPU 3D Physical Rolling Wood Logs (512 logs: gravity, rolling, wind blow-away, fire thermal lift)
    cp.setPipeline(logSimPipe);
    cp.setBindGroup(0, readFromB ? logSimBG_B : logSimBG_A);
    cp.dispatchWorkgroups(Math.ceil(C.LOG_COUNT / 64));

    // 1d. Airborne Dust, Elemental VFX & Cut-Grass/Wood-Chip Debris (28,672 particles)
    cp.setPipeline(particleSimPipe);
    cp.setBindGroup(0, readFromB ? particleSimBG_B : particleSimBG_A);
    cp.dispatchWorkgroups(Math.ceil(C.PARTICLE_COUNT / 256));

    cp.end();

    // --- Pass 2: Directional Shadow Map Pass (Trees + Wood Logs + Hero + 3D Objects) ---
    if (state.shadowEnabled) {
      const sp = enc.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: {
          view: shadowTexView,
          depthClearValue: 1.0,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
      });
      if (HAS_VEG_ASSETS && vegRenderers.length > 0) {
        sp.setPipeline(vegShadowPipe);
        sp.setBindGroup(0, vegShadowBG);
        for (let s = 0; s < vegRenderers.length; s++) {
          const va = vegRenderers[s];
          if (va.def.isGrass) continue;
          sp.setVertexBuffer(0, va.mesh.buffer);
          const vc = va.mesh.vertexCount;
          const sOff = C.SPECIES_OFFSETS[s];
          for (let i = 0; i < shadowChunks.length; i++) {
            const cid = shadowChunks[i];
            const cnt = chunkCounts[cid][s];
            if (cnt > 0) {
              sp.draw(vc, cnt, 0, cid * C.CHUNK_STRIDE + sOff);
            }
          }
        }
      }
      // Physical 3D rolling wood logs cast dynamic shadows too!
      sp.setPipeline(logShadowPipe);
      sp.setBindGroup(0, logShadowBG);
      sp.setVertexBuffer(0, woodLogMesh.buffer);
      sp.draw(woodLogMesh.vertexCount, C.LOG_COUNT);

      // Hero & 3D Interactive Objects cast shadows too!
      sp.setPipeline(propShadowPipe);
      sp.setBindGroup(0, propShadowBG0);
      for (const pd of propDraws) {
        if (!pd.castShadow) continue;
        sp.setBindGroup(1, propDynamicBG1, [pd.offset]);
        sp.setVertexBuffer(0, pd.mesh.buffer);
        sp.draw(pd.mesh.vertexCount);
      }
      sp.end();
    }

    // --- Pass 3: Main Scene Render Pass (4x MSAA) ---
    const rp = enc.beginRenderPass({
      colorAttachments: [{
        view: msaaColorTex.createView(),
        resolveTarget: ctx.getCurrentTexture().createView(),
        clearValue: { r: lighting.clearRgb[0], g: lighting.clearRgb[1], b: lighting.clearRgb[2], a: 1.0 },
        loadOp: 'clear',
        storeOp: 'discard',
      }],
      depthStencilAttachment: {
        view: depthTex.createView(),
        depthClearValue: 1.0,
        depthLoadOp: 'clear',
        depthStoreOp: 'discard',
      },
    });

    // 3a. Terrain (with shadow, heat/frost ground tint, wind/chunk debug overlays & 3D cursor)
    rp.setPipeline(terrainPipe);
    rp.setBindGroup(0, readFromB ? terrainBG_B : terrainBG_A);
    rp.setVertexBuffer(0, terrainMesh.buffer);
    rp.draw(terrainMesh.vertexCount);

    // 3b. Niagara Per-Asset GPU Indirect Mesh Renderers: EXACTLY 1 drawIndirect() per vegetation asset!
    if (HAS_VEG_ASSETS && vegRenderers.length > 0) {
      let lastPipe = null;
      for (let s = 0; s < vegRenderers.length; s++) {
        const va = vegRenderers[s];
        if (va.pipe !== lastPipe) {
          rp.setPipeline(va.pipe);
          lastPipe = va.pipe;
        }
        rp.setBindGroup(0, readFromB ? va.bgB : va.bgA);
        rp.setVertexBuffer(0, va.mesh.buffer);
        rp.drawIndirect(vegIndirectBuf, s * 16);
      }
    }

    // 3c-2. GPU Physical 3D Rolling Wood Logs (512 instanced slots)
    rp.setPipeline(logRenderPipe);
    rp.setBindGroup(0, logRenderBG);
    rp.setVertexBuffer(0, woodLogMesh.buffer);
    rp.draw(woodLogMesh.vertexCount, C.LOG_COUNT);

    // 3d. Hero & Interactive 3D Objects
    rp.setPipeline(propMainPipe);
    rp.setBindGroup(0, propMainBG0);
    for (const pd of propDraws) {
      rp.setBindGroup(1, propDynamicBG1, [pd.offset]);
      rp.setVertexBuffer(0, pd.mesh.buffer);
      rp.draw(pd.mesh.vertexCount);
    }

    // 3e. Translucent 3D Skill VFX Meshes (Tornadoes, Rings, Cones)
    if (vfxDraws.length > 0) {
      rp.setPipeline(vfxPipe);
      rp.setBindGroup(0, propMainBG0);
      for (const vd of vfxDraws) {
        rp.setBindGroup(1, propDynamicBG1, [vd.offset]);
        rp.setVertexBuffer(0, vd.mesh.buffer);
        rp.draw(vd.mesh.vertexCount);
      }
    }

    // 3f. GPU Airborne Dust & Elemental Particles (24,576 billboards)
    rp.setPipeline(particlePipe);
    rp.setBindGroup(0, particleRenderBG);
    rp.draw(6, C.PARTICLE_COUNT);

    rp.end();

    // Non-blocking periodic ecosystem counter readback (every 20 frames)
    const doReadback = !readbackPending && frameCounter % 20 === 0;
    if (doReadback) {
      enc.copyBufferToBuffer(statsBuf, 0, statsReadBuf, 0, 32);
    }

    device.queue.submit([enc.finish()]);
    pingPong = 1 - pingPong;

    if (doReadback) {
      readbackPending = true;
      statsReadBuf.mapAsync(GPUMapMode.READ).then(() => {
        const arr = new Uint32Array(statsReadBuf.getMappedRange());
        document.getElementById('eco-alive').textContent = arr[0].toLocaleString();
        document.getElementById('eco-burn').textContent = arr[1].toLocaleString();
        document.getElementById('eco-regrow').textContent = arr[2].toLocaleString();
        document.getElementById('eco-ice').textContent = arr[3].toLocaleString();
        statsReadBuf.unmap();
        readbackPending = false;
      }).catch(() => {
        readbackPending = false;
      });
    }
  }

  requestAnimationFrame(frame);
  showToast('🌪️ WebGPU 风场系统已就绪 · WASD 移动，1-9/0 切换技能，左键施放！');
})();
