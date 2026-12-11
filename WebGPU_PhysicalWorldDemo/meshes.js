// meshes.js — Math, PCG World & Chunk Partitioning, and Procedural LowPoly 3D Meshes
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== World & Layout Constants =====================
  const WORLD_SIZE = 240.0;
  const HALF_WORLD = WORLD_SIZE * 0.5; // 120m
  const CHUNK_GRID = 8;                // 8 x 8 = 64 chunks
  const CHUNK_COUNT = CHUNK_GRID * CHUNK_GRID;
  const CHUNK_SIZE = WORLD_SIZE / CHUNK_GRID; // 30m per chunk
  const WIND_GRID = 128;               // 128 x 128 local wind grid = 128m x 128m
  const WIND_CELL_SIZE = 1.0;

  // Per-chunk species capacities: [0:Grass, 1:Pine, 2:Oak, 3:Birch, 4:Bush, 5:Cactus, 6:DeadTree, 7:Palm]
  const SPECIES_CAPS = [2400, 56, 44, 44, 88, 36, 40, 48];
  const SPECIES_COUNT = SPECIES_CAPS.length;
  const SPECIES_OFFSETS = [];
  let accOff = 0;
  for (let i = 0; i < SPECIES_CAPS.length; i++) {
    SPECIES_OFFSETS.push(accOff);
    accOff += SPECIES_CAPS[i];
  }
  const CHUNK_STRIDE = accOff; // 2756 instances per chunk
  const TOTAL_VEG_CAPACITY = CHUNK_COUNT * CHUNK_STRIDE; // 176,384 total slots
  const VEG_FLOATS = 16; // 4 x vec4<f32> = 64 bytes per instance
  const PARTICLE_COUNT = 28672; // 18,432 ambient dust + 6,144 elemental VFX + 4,096 chop/mow/fire debris
  const LOG_COUNT = 512;        // 512 GPU-simulated 3D rolling wood logs
  const MAX_EMITTERS = 48;

  WF.CONST = {
    WORLD_SIZE, HALF_WORLD, CHUNK_GRID, CHUNK_COUNT, CHUNK_SIZE,
    WIND_GRID, WIND_CELL_SIZE,
    SPECIES_CAPS, SPECIES_COUNT, SPECIES_OFFSETS, CHUNK_STRIDE, TOTAL_VEG_CAPACITY,
    VEG_FLOATS, PARTICLE_COUNT, LOG_COUNT, MAX_EMITTERS,
  };

  // ===================== Infinite 5-Biome Classifier & Terrain Height =====================
  // Must match WGSL evalBiomeWeights(x, z) and terrainHeight(x, z) identically!
  // Biomes: 0=普通丛林(Forest), 1=沙漠(Desert), 2=积雪(Snow), 3=熔岩(Lava), 4=雨林(Rainforest)
  const BIOME_META = [
    { id: 0, key: 'forest',     name: '普通丛林', icon: '🌿', color: '#6ee78e' },
    { id: 1, key: 'desert',     name: '黄金沙漠', icon: '🏜️', color: '#f5c26b' },
    { id: 2, key: 'snow',       name: '极寒积雪', icon: '❄️', color: '#9be7ff' },
    { id: 3, key: 'lava',       name: '炽热熔岩', icon: '🌋', color: '#ff7043' },
    { id: 4, key: 'rainforest', name: '热带雨林', icon: '🌴', color: '#38e8b0' },
  ];
  WF.BIOMES = BIOME_META;

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function evalBiomeWeights(x, z) {
    const wx = x * 0.0085 + Math.sin(z * 0.011 + 1.2) * 0.65;
    const wz = z * 0.0085 + Math.cos(x * 0.010 - 0.7) * 0.65;
    let temp  = 0.5 + 0.36 * Math.sin(wx * 1.15 + wz * 0.65) + 0.22 * Math.cos(wx * 0.55 - wz * 1.45 + 0.8);
    let humid = 0.5 + 0.36 * Math.cos(wx * 0.75 - wz * 1.10 + 0.4) + 0.22 * Math.sin(wx * 1.35 + wz * 0.45 - 0.6);

    // Keep spawn region (radius < 70m) guaranteed Temperate Woodland so opening vista is classic forest
    const originBlend = 1.0 - smoothstep(35.0, 95.0, Math.hypot(x, z));
    temp  = temp  * (1 - originBlend) + 0.50 * originBlend;
    humid = humid * (1 - originBlend) + 0.50 * originBlend;

    // 5 climate centers: Forest(0.5,0.5), Desert(0.88,0.14), Snow(0.12,0.22), Lava(0.88,0.86), Rainforest(0.18,0.86)
    const d0 = (temp - 0.50) ** 2 + (humid - 0.50) ** 2;
    const d1 = (temp - 0.88) ** 2 + (humid - 0.14) ** 2;
    const d2 = (temp - 0.12) ** 2 + (humid - 0.22) ** 2;
    const d3 = (temp - 0.88) ** 2 + (humid - 0.86) ** 2;
    const d4 = (temp - 0.18) ** 2 + (humid - 0.86) ** 2;

    const k = 15.0;
    let w0 = Math.exp(-d0 * k);
    let w1 = Math.exp(-d1 * k);
    let w2 = Math.exp(-d2 * k);
    let w3 = Math.exp(-d3 * k);
    let w4 = Math.exp(-d4 * k);
    const inv = 1.0 / (w0 + w1 + w2 + w3 + w4);
    w0 *= inv; w1 *= inv; w2 *= inv; w3 *= inv; w4 *= inv;

    const ws = [w0, w1, w2, w3, w4];
    let dominant = 0, bestW = w0;
    for (let i = 1; i < 5; i++) {
      if (ws[i] > bestW) { bestW = ws[i]; dominant = i; }
    }
    return { w0, w1, w2, w3, w4, weights: ws, dominant };
  }

  function terrainHeight(x, z) {
    if (WF.MechaFoundry?.isInFoundryMap?.()) {
      return WF.MechaFoundry.getTerrainHeight(x, z);
    }
    const b = evalBiomeWeights(x, z);
    // 0: Temperate Woodland rolling hills
    const h0 = Math.sin(x * 0.035) * Math.cos(z * 0.032) * 1.15
             + Math.sin((x + z) * 0.068) * 0.42
             + Math.cos(x * 0.11 - z * 0.09) * 0.16;
    // 1: Sweeping wind-carved desert sand dunes
    const h1 = Math.sin(x * 0.052 + z * 0.022 + Math.sin(z * 0.03) * 1.1) * 1.55
             + Math.cos(x * 0.024 - z * 0.048) * 0.65;
    // 2: Crisp alpine snowdrifts & ridges
    const h2 = Math.sin(x * 0.030 - z * 0.028) * 1.65
             + Math.abs(Math.sin(x * 0.058 + z * 0.044)) * 0.72 - 0.25;
    // 3: Volcanic basalt plateaus with sunken glowing magma channels (low troughs < -0.55)
    const h3 = Math.sin(x * 0.048) * Math.cos(z * 0.046) * 1.35
             + Math.sin((x - z) * 0.095) * 0.55 - 0.18;
    // 4: Lush undulating tropical rainforest terrain
    const h4 = Math.sin(x * 0.040 + z * 0.036) * 1.25
             + Math.cos(x * 0.082 - z * 0.075) * 0.48;

    const h = b.w0 * h0 + b.w1 * h1 + b.w2 * h2 + b.w3 * h3 + b.w4 * h4;
    const d = Math.hypot(x, z);
    const flat = smoothstep(7.0, 24.0, d);
    return h * (0.22 + 0.78 * flat);
  }

  // Locate a guaranteed pure coordinate for any of the 5 biomes near origin (for 1-click Biome Teleport!)
  function findBiomeCoordinate(targetBiome) {
    if (targetBiome === 0) return { x: 0, z: 0 };
    let bestX = 0, bestZ = 0, bestW = -1;
    for (let r = 130; r <= 900; r += 35) {
      const steps = 48;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = Math.round(Math.cos(a) * r);
        const z = Math.round(Math.sin(a) * r);
        const w = evalBiomeWeights(x, z).weights[targetBiome];
        if (w > bestW) {
          bestW = w; bestX = x; bestZ = z;
          if (w > 0.88) return { x: bestX, z: bestZ };
        }
      }
    }
    return { x: bestX, z: bestZ };
  }

  function terrainNormal(x, z) {
    const e = 0.35;
    const hL = terrainHeight(x - e, z);
    const hR = terrainHeight(x + e, z);
    const hD = terrainHeight(x, z - e);
    const hU = terrainHeight(x, z + e);
    let nx = hL - hR;
    let ny = 2.0 * e;
    let nz = hD - hU;
    const inv = 1.0 / Math.hypot(nx, ny, nz);
    return [nx * inv, ny * inv, nz * inv];
  }

  WF.evalBiomeWeights = evalBiomeWeights;
  WF.findBiomeCoordinate = findBiomeCoordinate;
  WF.terrainHeight = terrainHeight;
  WF.terrainNormal = terrainNormal;

  // ===================== Seeded PRNG & 2D Noise =====================
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2D(ix, iz, seed) {
    let n = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, z, seed) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2D(ix, iz, seed);
    const b = hash2D(ix + 1, iz, seed);
    const c = hash2D(ix, iz + 1, seed);
    const d = hash2D(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbm2D(x, z, seed) {
    let v = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < 4; i++) {
      v += amp * valueNoise2D(x * freq, z * freq, seed + i * 31);
      freq *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  // Infinite procedural winding dirt trail network passing through origin & repeating organically
  function modPos(a, m) {
    return ((a % m) + m) % m;
  }

  function pathFactor(x, z) {
    const period = 96.0;
    const d1 = Math.abs(modPos(z - Math.sin(x * 0.036) * 16.0 + period * 0.5, period) - period * 0.5);
    const d2 = Math.abs(modPos(x - Math.cos(z * 0.034) * 16.0 + period * 0.5, period) - period * 0.5);
    const dPath = Math.min(d1, d2);
    const trail = 1.0 - smoothstep(2.2, 5.2, dPath);
    const dCenter = Math.hypot(x, z);
    const plaza = 1.0 - smoothstep(4.5, 9.0, dCenter);
    return Math.max(trail * 0.88, plaza * 0.92);
  }

  function chunkSlotId(cx, cz) {
    const sx = modPos(cx, CHUNK_GRID);
    const sz = modPos(cz, CHUNK_GRID);
    return sz * CHUNK_GRID + sx;
  }

  WF.mulberry32 = mulberry32;
  WF.fbm2D = fbm2D;
  WF.pathFactor = pathFactor;
  WF.chunkSlotId = chunkSlotId;

  // ===================== Matrix & Frustum Math =====================
  // Column-major 4x4 matrices matching WebGPU / WGSL clip space z in [0, 1]
  function mat4Perspective(fovYRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovYRad * 0.5);
    const nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, far * nf, -1,
      0, 0, near * far * nf, 0,
    ]);
  }

  function mat4Ortho(left, right, bottom, top, near, far) {
    const lr = 1 / (left - right);
    const bt = 1 / (bottom - top);
    const nf = 1 / (near - far);
    return new Float32Array([
      -2 * lr, 0, 0, 0,
      0, -2 * bt, 0, 0,
      0, 0, nf, 0,
      (left + right) * lr, (top + bottom) * bt, near * nf, 1,
    ]);
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4Invert(m) {
    const out = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1.0 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  // Extract 6 frustum planes from WebGPU VP matrix (z in [0, 1])
  function extractFrustumPlanes(m) {
    // Row helpers: row r = [m[r], m[4+r], m[8+r], m[12+r]]
    const row = (r) => [m[r], m[4 + r], m[8 + r], m[12 + r]];
    const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]];
    const planes = [
      add(r3, r0), // Left
      sub(r3, r0), // Right
      add(r3, r1), // Bottom
      sub(r3, r1), // Top
      r2,          // Near (z >= 0)
      sub(r3, r2), // Far  (z <= w)
    ];
    for (const p of planes) {
      const inv = 1.0 / (Math.hypot(p[0], p[1], p[2]) || 1);
      p[0] *= inv; p[1] *= inv; p[2] *= inv; p[3] *= inv;
    }
    return planes;
  }

  function aabbInFrustum(planes, minX, minY, minZ, maxX, maxY, maxZ) {
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      const px = p[0] >= 0 ? maxX : minX;
      const py = p[1] >= 0 ? maxY : minY;
      const pz = p[2] >= 0 ? maxZ : minZ;
      if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) return false;
    }
    return true;
  }

  WF.Math = {
    mat4Perspective, mat4Ortho, mat4LookAt, mat4Mul, mat4Invert,
    extractFrustumPlanes, aabbInFrustum, smoothstep,
  };

  // ===================== LowPoly Faceted Mesh Builder =====================
  // Vertex stride = 12 floats (48 bytes):
  // [px, py, pz,  nx, ny, nz,  r, g, b,  bendWeight, partMask, pad]
  class MeshBuilder {
    constructor() {
      this.verts = [];
    }

    pushTri(p0, p1, p2, c0, c1, c2, bw0, bw1, bw2, partMask = 1.0) {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nx /= len; ny /= len; nz /= len;
      this.verts.push(
        p0[0], p0[1], p0[2], nx, ny, nz, c0[0], c0[1], c0[2], bw0, partMask, 0,
        p1[0], p1[1], p1[2], nx, ny, nz, c1[0], c1[1], c1[2], bw1, partMask, 0,
        p2[0], p2[1], p2[2], nx, ny, nz, c2[0], c2[1], c2[2], bw2, partMask, 0
      );
    }

    pushQuad(p0, p1, p2, p3, c0, c1, c2, c3, bw0, bw1, bw2, bw3, partMask = 1.0) {
      this.pushTri(p0, p1, p2, c0, c1, c2, bw0, bw1, bw2, partMask);
      this.pushTri(p0, p2, p3, c0, c2, c3, bw0, bw2, bw3, partMask);
    }

    // Tapered faceted cylinder / trunk / cone
    addFrustum(cx, cy, cz, rBot, rTop, height, sides, colBot, colTop, bwBot, bwTop, partMask, jitter = 0, rng = null) {
      const ringBot = [];
      const ringTop = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const j1 = jitter && rng ? 1 + (rng() - 0.5) * jitter : 1;
        const j2 = jitter && rng ? 1 + (rng() - 0.5) * jitter : 1;
        ringBot.push([cx + Math.cos(a) * rBot * j1, cy, cz + Math.sin(a) * rBot * j1]);
        ringTop.push([cx + Math.cos(a) * rTop * j2, cy + height, cz + Math.sin(a) * rTop * j2]);
      }
      const flip = height < 0;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const shade = 0.9 + 0.16 * Math.sin(i * 1.9 + 0.4);
        const cb = [colBot[0] * shade, colBot[1] * shade, colBot[2] * shade];
        const ct = [colTop[0] * shade, colTop[1] * shade, colTop[2] * shade];
        const i0 = flip ? i : j;
        const i1 = flip ? j : i;
        if (rTop > 0.002) {
          this.pushQuad(ringBot[i0], ringBot[i1], ringTop[i1], ringTop[i0], cb, cb, ct, ct, bwBot, bwBot, bwTop, bwTop, partMask);
        } else {
          const apex = [cx, cy + height, cz];
          this.pushTri(ringBot[i0], ringBot[i1], apex, cb, cb, ct, bwBot, bwBot, bwTop, partMask);
        }
      }
      // Underside cap for cones/foliage skirts
      if (rBot > 0.05 && partMask > 0.5 && !flip) {
        const botCenter = [cx, cy + height * 0.05, cz];
        const dark = [colBot[0] * 0.62, colBot[1] * 0.62, colBot[2] * 0.62];
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          this.pushTri(ringBot[i], ringBot[j], botCenter, dark, dark, dark, bwBot, bwBot, bwBot, partMask);
        }
      }
    }

    // Faceted low-poly icosahedron blob for tree crowns & bushes
    addIcoBlob(cx, cy, cz, rx, ry, rz, baseCol, heightNormRef, partMask, jitter, rng) {
      const t = (1 + Math.sqrt(5)) / 2;
      const rawV = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
        [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
      ];
      const verts = rawV.map((v) => {
        const inv = 1 / Math.hypot(v[0], v[1], v[2]);
        const j = 1 + (rng() - 0.5) * jitter;
        return [
          cx + v[0] * inv * rx * j,
          cy + v[1] * inv * ry * j,
          cz + v[2] * inv * rz * j,
        ];
      });
      const faces = [
        [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
        [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
        [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
        [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1],
      ];
      for (const f of faces) {
        const p0 = verts[f[0]], p1 = verts[f[1]], p2 = verts[f[2]];
        const avgY = (p0[1] + p1[1] + p2[1]) / 3;
        const grad = 0.78 + 0.34 * Math.max(0, Math.min(1, (avgY - (cy - ry)) / (2 * ry)));
        const fv = 0.92 + rng() * 0.16;
        const col = [baseCol[0] * grad * fv, baseCol[1] * grad * fv, baseCol[2] * grad * fv];
        const bw0 = Math.max(0.05, Math.min(1.1, p0[1] / heightNormRef));
        const bw1 = Math.max(0.05, Math.min(1.1, p1[1] / heightNormRef));
        const bw2 = Math.max(0.05, Math.min(1.1, p2[1] / heightNormRef));
        this.pushTri(p0, p1, p2, col, col, col, bw0, bw1, bw2, partMask);
      }
    }

    addBox(cx, cy, cz, sx, sy, sz, col, bwBot = 0, bwTop = 0, partMask = 0) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const v = [
        [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz],
        [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz],
        [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz],
        [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz],
      ];
      const faces = [
        [0,1,2,3,1.0], [5,4,7,6,0.92], [4,0,3,7,0.88],
        [1,5,6,2,0.96], [3,2,6,7,1.08], [4,5,1,0,0.72],
      ];
      for (const [a,b,c,d,sh] of faces) {
        const cc = [col[0]*sh, col[1]*sh, col[2]*sh];
        const bwa = v[a][1] > cy ? bwTop : bwBot;
        const bwb = v[b][1] > cy ? bwTop : bwBot;
        const bwc = v[c][1] > cy ? bwTop : bwBot;
        const bwd = v[d][1] > cy ? bwTop : bwBot;
        this.pushQuad(v[a], v[b], v[c], v[d], cc, cc, cc, cc, bwa, bwb, bwc, bwd, partMask);
      }
    }

    // Continuous angled/curved limb segment from point a to point b (zero stair-step gaps!)
    addLimb(a, b, r0, r1, sides, bw0, bw1, col0, col1, partMask = 0.0) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / len, uy = dy / len, uz = dz / len;
      const tx = Math.abs(uy) < 0.9 ? 0 : 1, ty = Math.abs(uy) < 0.9 ? 1 : 0, tz = 0;
      let bx = uy * tz - uz * ty, by = uz * tx - ux * tz, bz = ux * ty - uy * tx;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      const cx = by * uz - bz * uy, cy = bz * ux - bx * uz, cz = bx * uy - by * ux;
      const ring0 = [], ring1 = [];
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const rx = bx * ca + cx * sa, ry = by * ca + cy * sa, rz = bz * ca + cz * sa;
        ring0.push([a[0] + rx * r0, a[1] + ry * r0, a[2] + rz * r0]);
        ring1.push([b[0] + rx * r1, b[1] + ry * r1, b[2] + rz * r1]);
      }
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const sh = 0.88 + 0.18 * Math.sin(i * 1.9 + 0.4);
        const cA = [col0[0] * sh, col0[1] * sh, col0[2] * sh];
        const cB = [col1[0] * sh, col1[1] * sh, col1[2] * sh];
        if (r1 > 0.015) {
          this.pushQuad(ring0[j], ring0[i], ring1[i], ring1[j], cA, cA, cB, cB, bw0, bw0, bw1, bw1, partMask);
        } else {
          this.pushTri(ring0[j], ring0[i], b, cA, cA, cB, bw0, bw0, bw1, partMask);
        }
      }
    }

    build() {
      return {
        data: new Float32Array(this.verts),
        vertexCount: this.verts.length / 12,
      };
    }
  }
  WF.MeshBuilder = MeshBuilder;

  // ===================== 5 Vegetation Species Meshes =====================

  // Species 0: Multi-blade curved LowPoly Grass Tuft (double-sided in render pipeline)
  function createGrassTuftMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(101);
    const bladeCount = 4;
    const colBase = [0.14, 0.30, 0.10];
    const colMid  = [0.30, 0.56, 0.16];
    const colTip  = [0.64, 0.80, 0.24];

    for (let b = 0; b < bladeCount; b++) {
      const ang = (b / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.7;
      const dist = 0.08 + rng() * 0.18;
      const ox = Math.cos(ang) * dist;
      const oz = Math.sin(ang) * dist;
      const yaw = ang + (rng() - 0.5) * 0.8;
      const tx = -Math.sin(yaw), tz = Math.cos(yaw); // width tangent
      const lx = Math.cos(yaw), lz = Math.sin(yaw);  // lean direction
      const h = 0.90 + rng() * 0.52;
      const w0 = 0.095 + rng() * 0.035;
      const lean = 0.16 + rng() * 0.18;

      // 3 vertical segments -> smooth curved blade
      const segs = [
        { t: 0.0, w: w0,        l: 0.0,        c: colBase },
        { t: 0.42, w: w0 * 0.72, l: lean * 0.3, c: colMid },
        { t: 0.78, w: w0 * 0.36, l: lean * 0.75, c: colTip },
        { t: 1.0, w: 0.0,       l: lean,        c: colTip },
      ];
      for (let s = 0; s < 3; s++) {
        const s0 = segs[s], s1 = segs[s + 1];
        const y0 = s0.t * h, y1 = s1.t * h;
        const p0L = [ox + lx * s0.l - tx * s0.w, y0, oz + lz * s0.l - tz * s0.w];
        const p0R = [ox + lx * s0.l + tx * s0.w, y0, oz + lz * s0.l + tz * s0.w];
        if (s < 2) {
          const p1L = [ox + lx * s1.l - tx * s1.w, y1, oz + lz * s1.l - tz * s1.w];
          const p1R = [ox + lx * s1.l + tx * s1.w, y1, oz + lz * s1.l + tz * s1.w];
          mb.pushQuad(p0L, p0R, p1R, p1L, s0.c, s0.c, s1.c, s1.c, s0.t, s0.t, s1.t, s1.t, 1.0);
        } else {
          const tip = [ox + lx * s1.l, y1, oz + lz * s1.l];
          mb.pushTri(p0L, p0R, tip, s0.c, s0.c, s1.c, s0.t, s0.t, 1.0, 1.0);
        }
      }
    }
    return mb.build();
  }

  // Species 1: Tall Pine (continuous tapered trunk + rooted angled skeleton limbs when burned bald!)
  function createPineMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(202);
    const trunkBot = [0.27, 0.17, 0.11];
    const trunkTop = [0.34, 0.22, 0.14];
    mb.addLimb([0, 0, 0], [0, 5.2, 0], 0.30, 0.04, 6, 0.0, 0.85, trunkBot, trunkTop, 0.0);
    // Rooted angled pine skeleton boughs (all start inside trunk center -> zero floating pieces!)
    mb.addLimb([0, 2.2, 0], [ 0.85, 2.65,  0.22], 0.10, 0.01, 5, 0.32, 0.45, trunkBot, trunkTop, 0.0);
    mb.addLimb([0, 2.5, 0], [-0.78, 2.95, -0.35], 0.09, 0.01, 5, 0.38, 0.50, trunkBot, trunkTop, 0.0);
    mb.addLimb([0, 3.1, 0], [ 0.25, 3.55, -0.72], 0.08, 0.01, 5, 0.50, 0.62, trunkBot, trunkTop, 0.0);
    mb.addLimb([0, 3.6, 0], [-0.45, 4.10,  0.52], 0.07, 0.01, 5, 0.60, 0.72, trunkBot, trunkTop, 0.0);

    const tiers = [
      { y: 1.45, r: 1.75, h: 1.95, bw0: 0.22, bw1: 0.52, c0: [0.11, 0.28, 0.16], c1: [0.18, 0.40, 0.22] },
      { y: 2.65, r: 1.42, h: 1.75, bw0: 0.42, bw1: 0.72, c0: [0.13, 0.32, 0.18], c1: [0.21, 0.46, 0.24] },
      { y: 3.75, r: 1.06, h: 1.55, bw0: 0.62, bw1: 0.88, c0: [0.16, 0.37, 0.20], c1: [0.25, 0.52, 0.27] },
      { y: 4.70, r: 0.68, h: 1.45, bw0: 0.78, bw1: 1.02, c0: [0.20, 0.44, 0.22], c1: [0.31, 0.59, 0.30] },
    ];
    for (const t of tiers) {
      mb.addFrustum(0, t.y, 0, t.r, 0.0, t.h, 7, t.c0, t.c1, t.bw0, t.bw1, 1.0, 0.18, rng);
    }
    return mb.build();
  }

  // Species 2: Sturdy Broadleaf Oak (seamless gnarled trunk + forked boughs all connected at trunk!)
  function createOakMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(303);
    const bark0 = [0.28, 0.19, 0.12];
    const bark1 = [0.36, 0.25, 0.16];
    mb.addLimb([0, 0, 0], [0.06, 2.55, 0.02], 0.46, 0.26, 7, 0.0, 0.40, bark0, bark1, 0.0);
    mb.addLimb([0.05, 2.45, 0.02], [ 1.15, 3.85,  0.48], 0.20, 0.03, 5, 0.38, 0.72, bark0, bark1, 0.0);
    mb.addLimb([0.05, 2.45, 0.02], [-1.05, 3.90, -0.45], 0.19, 0.03, 5, 0.38, 0.72, bark0, bark1, 0.0);
    mb.addLimb([0.06, 2.50, 0.02], [-0.15, 4.55,  0.35], 0.17, 0.02, 5, 0.40, 0.82, bark0, bark1, 0.0);
    mb.addLimb([0.55, 3.15, 0.25], [ 0.95, 4.35, -0.25], 0.10, 0.01, 5, 0.55, 0.80, bark0, bark1, 0.0);

    const H = 5.6;
    mb.addIcoBlob(0.0,  4.05, 0.0,  1.85, 1.45, 1.80, [0.22, 0.46, 0.18], H, 1.0, 0.24, rng);
    mb.addIcoBlob(1.05, 3.45, 0.55, 1.25, 1.05, 1.20, [0.27, 0.52, 0.20], H, 1.0, 0.26, rng);
    mb.addIcoBlob(-0.95, 3.55, -0.5, 1.30, 1.05, 1.25, [0.19, 0.42, 0.16], H, 1.0, 0.26, rng);
    mb.addIcoBlob(0.15, 4.90, -0.25, 1.20, 0.95, 1.15, [0.33, 0.59, 0.22], H, 1.0, 0.22, rng);
    return mb.build();
  }

  // Species 3: Slender Flexible Birch (continuous swept white trunk + connected upper forks!)
  function createBirchMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(404);
    const white0 = [0.76, 0.75, 0.70];
    const white1 = [0.88, 0.87, 0.82];
    const darkBand = [0.28, 0.26, 0.24];
    mb.addLimb([0, 0, 0],         [0.08, 1.85, 0.02], 0.21, 0.14, 6, 0.0,  0.28, darkBand, white0, 0.0);
    mb.addLimb([0.08, 1.80, 0.02],[0.14, 3.95, 0.05], 0.14, 0.09, 6, 0.27, 0.62, white0, white1, 0.0);
    mb.addLimb([0.14, 3.90, 0.05],[0.02, 5.45, -0.08],0.09, 0.02, 5, 0.60, 0.88, white1, white1, 0.0);
    mb.addLimb([0.12, 3.35, 0.04],[0.88, 4.45,  0.42],0.07, 0.01, 5, 0.52, 0.78, white0, white1, 0.0);
    mb.addLimb([0.13, 3.65, 0.04],[-0.75, 4.65, -0.35],0.07, 0.01, 5, 0.56, 0.80, white0, white1, 0.0);

    const H = 6.5;
    mb.addIcoBlob(0.0,  5.35, 0.0,  1.25, 1.55, 1.25, [0.42, 0.66, 0.24], H, 1.0, 0.28, rng);
    mb.addIcoBlob(0.75, 4.15, 0.45, 0.95, 1.25, 0.95, [0.48, 0.70, 0.26], H, 1.0, 0.28, rng);
    mb.addIcoBlob(-0.70, 4.35, -0.35, 0.95, 1.30, 0.95, [0.38, 0.62, 0.23], H, 1.0, 0.28, rng);
    return mb.build();
  }

  // Species 4: LowPoly Woodland Bush
  function createBushMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(505);
    const H = 1.45;
    mb.addIcoBlob(0.0,  0.58, 0.0,  0.88, 0.68, 0.88, [0.22, 0.48, 0.19], H, 1.0, 0.30, rng);
    mb.addIcoBlob(0.55, 0.42, 0.32, 0.58, 0.46, 0.58, [0.28, 0.55, 0.22], H, 1.0, 0.30, rng);
    mb.addIcoBlob(-0.48, 0.45, -0.30, 0.60, 0.48, 0.56, [0.19, 0.44, 0.17], H, 1.0, 0.30, rng);
    return mb.build();
  }

  // Species 5: Desert Saguaro Cactus (ribbed upright column + two iconic curved arms!)
  function createCactusMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(606);
    const c0 = [0.20, 0.48, 0.22];
    const c1 = [0.28, 0.58, 0.26];
    const cTop = [0.36, 0.66, 0.30];
    // Main trunk
    mb.addFrustum(0, 0, 0, 0.32, 0.28, 3.6, 7, c0, c1, 0.0, 0.85, 0.0, 0.08, rng);
    mb.addIcoBlob(0, 3.68, 0, 0.30, 0.26, 0.30, cTop, 4.0, 0.0, 0.08, rng);
    // Right arm (horizontal bridge + vertical shaft)
    mb.addBox(0.52, 1.65, 0, 0.68, 0.30, 0.30, c1, 0.35, 0.45, 0.0);
    mb.addFrustum(0.76, 1.65, 0, 0.22, 0.19, 1.45, 6, c1, cTop, 0.42, 0.85, 0.0, 0.06, rng);
    mb.addIcoBlob(0.76, 3.14, 0, 0.20, 0.18, 0.20, cTop, 4.0, 0.0, 0.08, rng);
    // Left arm (slightly higher)
    mb.addBox(-0.48, 2.05, 0.05, 0.62, 0.28, 0.28, c1, 0.45, 0.55, 0.0);
    mb.addFrustum(-0.70, 2.05, 0.05, 0.20, 0.17, 1.25, 6, c1, cTop, 0.52, 0.88, 0.0, 0.06, rng);
    mb.addIcoBlob(-0.70, 3.34, 0.05, 0.18, 0.16, 0.18, cTop, 4.0, 0.0, 0.08, rng);
    return mb.build();
  }

  // Species 6: Volcanic / Wasteland Bare Leafless Deadwood Tree (ZERO leaves — charred gnarled branches!)
  function createDeadTreeMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(616);
    const char0 = [0.16, 0.13, 0.12];
    const char1 = [0.24, 0.19, 0.17];
    const ashTip = [0.30, 0.25, 0.23];
    // Helper for angled branch segment between pA and pB
    const addLimb = (a, b, r0, r1, bw0, bw1, col0, col1) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / len, uy = dy / len, uz = dz / len;
      let tx = Math.abs(uy) < 0.9 ? 0 : 1, ty = Math.abs(uy) < 0.9 ? 1 : 0, tz = 0;
      let bx_ = uy * tz - uz * ty, by_ = uz * tx - ux * tz, bz_ = ux * ty - uy * tx;
      const bl = Math.hypot(bx_, by_, bz_) || 1;
      bx_ /= bl; by_ /= bl; bz_ /= bl;
      const cx_ = by_ * uz - bz_ * uy, cy_ = bz_ * ux - bx_ * uz, cz_ = bx_ * uy - by_ * ux;
      const sides = 5;
      const ring0 = [], ring1 = [];
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const rx = bx_ * ca + cx_ * sa, ry = by_ * ca + cy_ * sa, rz = bz_ * ca + cz_ * sa;
        ring0.push([a[0] + rx * r0, a[1] + ry * r0, a[2] + rz * r0]);
        ring1.push([b[0] + rx * r1, b[1] + ry * r1, b[2] + rz * r1]);
      }
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const sh = 0.88 + 0.2 * Math.sin(i * 1.9);
        const cA = [col0[0] * sh, col0[1] * sh, col0[2] * sh];
        const cB = [col1[0] * sh, col1[1] * sh, col1[2] * sh];
        if (r1 > 0.015) {
          mb.pushQuad(ring0[j], ring0[i], ring1[i], ring1[j], cA, cA, cB, cB, bw0, bw0, bw1, bw1, 0.0);
        } else {
          mb.pushTri(ring0[j], ring0[i], b, cA, cA, cB, bw0, bw0, bw1, 0.0);
        }
      }
    };

    // Flared twisted root trunk -> forked jagged bare branches!
    addLimb([0, 0, 0],       [0.18, 1.8, 0.08],   0.42, 0.24, 0.0, 0.35, char0, char1);
    addLimb([0.18, 1.75, 0.08], [-0.15, 3.4, -0.10], 0.24, 0.14, 0.34, 0.70, char1, ashTip);
    addLimb([-0.15, 3.35, -0.10], [-0.95, 4.75, 0.35], 0.13, 0.01, 0.68, 1.0, char1, ashTip);
    addLimb([-0.15, 3.35, -0.10], [0.55, 4.95, -0.55], 0.12, 0.01, 0.68, 1.0, char1, ashTip);
    // Mid gnarled side boughs
    addLimb([0.14, 1.9, 0.06], [1.25, 3.05, 0.68], 0.16, 0.04, 0.38, 0.78, char0, ashTip);
    addLimb([1.20, 3.0, 0.65], [1.75, 3.85, 0.32], 0.06, 0.01, 0.76, 0.96, char1, ashTip);
    addLimb([0.05, 2.35, 0.0], [-1.15, 3.35, -0.75], 0.14, 0.02, 0.48, 0.85, char0, ashTip);
    addLimb([-0.65, 2.9, -0.45], [-0.95, 3.95, -1.05], 0.07, 0.01, 0.70, 0.95, char1, ashTip);
    return mb.build();
  }

  // Species 7: Tropical Palm Tree (curved ringed trunk + sweeping emerald palm fronds!)
  function createPalmTreeMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(626);
    const bark0 = [0.42, 0.30, 0.18];
    const bark1 = [0.54, 0.40, 0.25];
    const frond0 = [0.16, 0.56, 0.20];
    const frond1 = [0.34, 0.76, 0.26];

    // 6 seamlessly connected curved trunk segments reaching height ~5.6m (ZERO floating stair-step gaps!)
    let pPrev = [0, 0, 0];
    const segCount = 6;
    for (let s = 0; s < segCount; s++) {
      const t0 = s / segCount, t1 = (s + 1) / segCount;
      const pNext = [
        Math.pow(t1, 1.65) * 1.35,
        t1 * 5.65,
        Math.pow(t1, 1.65) * 0.42,
      ];
      const r0 = 0.34 * (1 - t0 * 0.52);
      const r1 = 0.34 * (1 - t1 * 0.52);
      mb.addLimb(pPrev, pNext, r0, r1, 6, t0 * 0.85, t1 * 0.85, bark0, bark1, 0.0);
      pPrev = pNext;
    }
    const [cx, cy, cz] = pPrev;
    // Closed tapered crown tip so bare burned palm trunk ends cleanly (no hollow hole)
    mb.addLimb(pPrev, [cx + 0.08, cy + 0.25, cz + 0.03], 0.16, 0.01, 6, 0.85, 0.90, bark1, bark1, 0.0);

    // Coconuts cluster (partMask = 1.0 so they burn away cleanly along with the palm fronds!)
    mb.addIcoBlob(cx + 0.22, cy - 0.15, cz + 0.15, 0.22, 0.24, 0.22, [0.38, 0.24, 0.12], 6.0, 1.0, 0.05, rng);
    mb.addIcoBlob(cx - 0.18, cy - 0.18, cz - 0.18, 0.21, 0.23, 0.21, [0.36, 0.22, 0.11], 6.0, 1.0, 0.05, rng);

    // 7 large sweeping palm fronds radiating outward & drooping gracefully
    const fronds = 7;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * Math.PI * 2 + (rng() - 0.5) * 0.22;
      const dx = Math.cos(a), dz = Math.sin(a);
      const px = -dz, pz = dx;
      const len = 2.6 + rng() * 0.7;
      const pts = [
        { d: 0.0,        y: 0.15,  w: 0.12, bw: 0.86, c: frond0 },
        { d: len * 0.35, y: 0.58,  w: 0.52, bw: 0.94, c: frond0 },
        { d: len * 0.72, y: 0.25,  w: 0.42, bw: 1.00, c: frond1 },
        { d: len,        y: -0.58, w: 0.0,  bw: 1.06, c: frond1 },
      ];
      for (let s = 0; s < 3; s++) {
        const a0 = pts[s], a1 = pts[s + 1];
        const m0 = [cx + dx * a0.d, cy + a0.y + 0.08, cz + dz * a0.d];
        const l0 = [cx + dx * a0.d - px * a0.w, cy + a0.y - 0.08, cz + dz * a0.d - pz * a0.w];
        const r0 = [cx + dx * a0.d + px * a0.w, cy + a0.y - 0.08, cz + dz * a0.d + pz * a0.w];
        const m1 = [cx + dx * a1.d, cy + a1.y + 0.06, cz + dz * a1.d];
        if (s < 2) {
          const l1 = [cx + dx * a1.d - px * a1.w, cy + a1.y - 0.08, cz + dz * a1.d - pz * a1.w];
          const r1 = [cx + dx * a1.d + px * a1.w, cy + a1.y - 0.08, cz + dz * a1.d + pz * a1.w];
          mb.pushQuad(l0, m0, m1, l1, a0.c, a0.c, a1.c, a1.c, a0.bw, a0.bw, a1.bw, a1.bw, 1.0);
          mb.pushQuad(m0, r0, r1, m1, a0.c, a0.c, a1.c, a1.c, a0.bw, a0.bw, a1.bw, a1.bw, 1.0);
          // Underside for double-sided visibility from all angles
          mb.pushQuad(m0, l0, l1, m1, a0.c, a0.c, a1.c, a1.c, a0.bw, a0.bw, a1.bw, a1.bw, 1.0);
          mb.pushQuad(r0, m0, m1, r1, a0.c, a0.c, a1.c, a1.c, a0.bw, a0.bw, a1.bw, a1.bw, 1.0);
        } else {
          mb.pushTri(l0, m0, m1, a0.c, a0.c, a1.c, a0.bw, a0.bw, a1.bw, 1.0);
          mb.pushTri(m0, r0, m1, a0.c, a0.c, a1.c, a0.bw, a0.bw, a1.bw, 1.0);
          mb.pushTri(m0, l0, m1, a0.c, a0.c, a1.c, a0.bw, a0.bw, a1.bw, 1.0);
          mb.pushTri(r0, m0, m1, a0.c, a0.c, a1.c, a0.bw, a0.bw, a1.bw, 1.0);
        }
      }
    }
    return mb.build();
  }

  // ===================== Infinite Sliding Faceted LowPoly Terrain Patch =====================
  // Local 160x160 grid covering [-120, +120] snapped in 1.5m steps around camera.
  // Each vertex encodes its triangle's 3 local XZ corners so vs_terrain computes exact flat
  // LowPoly normals & procedural biome colors at ANY infinite world coordinate!
  function createTerrainMesh() {
    const segs = 160;
    const step = WORLD_SIZE / segs; // 1.5m
    const verts = [];

    const pushTerrainTri = (ax, az, bx, bz, cx, cz, jitter) => {
      // Vertex layout (12 floats = 48 bytes):
      // pos:   [vx, 0, vz]
      // norm:  [ax, az, bx]
      // color: [bz, cx, cz]
      // vAttr: [jitter, 0, 0]
      verts.push(
        ax, 0, az, ax, az, bx, bz, cx, cz, jitter, 0, 0,
        bx, 0, bz, ax, az, bx, bz, cx, cz, jitter, 0, 0,
        cx, 0, cz, ax, az, bx, bz, cx, cz, jitter, 0, 0
      );
    };

    for (let iz = 0; iz < segs; iz++) {
      const z0 = -HALF_WORLD + iz * step;
      const z1 = z0 + step;
      for (let ix = 0; ix < segs; ix++) {
        const x0 = -HALF_WORLD + ix * step;
        const x1 = x0 + step;
        const jA = 0.95 + ((ix * 73 + iz * 131) & 15) / 160;
        const jB = 1.03 - (jA - 0.95);
        pushTerrainTri(x0, z0, x0, z1, x1, z0, jA);
        pushTerrainTri(x1, z0, x0, z1, x1, z1, jB);
      }
    }
    return {
      data: new Float32Array(verts),
      vertexCount: verts.length / 12,
    };
  }

  // ===================== Hero & Interactive 3D Object Meshes =====================
  function createHeroMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(777);
    // Boots / Legs
    mb.addBox(-0.18, 0.35, 0, 0.22, 0.70, 0.24, [0.16, 0.14, 0.16]);
    mb.addBox( 0.18, 0.35, 0, 0.22, 0.70, 0.24, [0.16, 0.14, 0.16]);
    // Armored Tunic Torso
    mb.addFrustum(0, 0.65, 0, 0.42, 0.34, 0.88, 6, [0.20, 0.24, 0.34], [0.28, 0.34, 0.48], 0, 0, 0);
    // Shoulder Pauldrons
    mb.addIcoBlob(-0.46, 1.42, 0, 0.26, 0.22, 0.26, [0.55, 0.58, 0.66], 2.0, 0, 0.08, rng);
    mb.addIcoBlob( 0.46, 1.42, 0, 0.26, 0.22, 0.26, [0.55, 0.58, 0.66], 2.0, 0, 0.08, rng);
    // Head + Diablo-style Hood
    mb.addIcoBlob(0, 1.76, 0.04, 0.26, 0.28, 0.26, [0.85, 0.72, 0.62], 2.0, 0, 0.04, rng);
    mb.addFrustum(0, 1.66, -0.04, 0.36, 0.12, 0.46, 6, [0.18, 0.22, 0.32], [0.14, 0.17, 0.26], 0, 0, 0);

    // Flowing Hero Cape (partMask = 1.0, bendWeight increases down to hem -> flutters in wind!)
    const capeTopL = [-0.34, 1.48, -0.24], capeTopR = [0.34, 1.48, -0.24];
    const capeMidL = [-0.42, 0.88, -0.44], capeMidR = [0.42, 0.88, -0.44];
    const capeBotL = [-0.52, 0.22, -0.68], capeBotR = [0.52, 0.22, -0.68];
    const cTop = [0.58, 0.16, 0.18], cMid = [0.46, 0.11, 0.15], cBot = [0.32, 0.08, 0.12];
    mb.pushQuad(capeTopL, capeTopR, capeMidR, capeMidL, cTop, cTop, cMid, cMid, 0.05, 0.05, 0.55, 0.55, 1.0);
    mb.pushQuad(capeMidL, capeMidR, capeBotR, capeBotL, cMid, cMid, cBot, cBot, 0.55, 0.55, 1.0, 1.0, 1.0);
    // Back face of cape so visible from all angles
    mb.pushQuad(capeTopR, capeTopL, capeMidL, capeMidR, cTop, cTop, cMid, cMid, 0.05, 0.05, 0.55, 0.55, 1.0);
    mb.pushQuad(capeMidR, capeMidL, capeBotL, capeBotR, cMid, cMid, cBot, cBot, 0.55, 0.55, 1.0, 1.0, 1.0);
    return mb.build();
  }

  // ===================== 4 Equipable LowPoly 3D Weapons (held in Hero's right hand!) =====================
  // Local origin = hand grip; blade extends forward (+Z) & upward (+Y); partMask=2.0 glows with Enchantment!

  // Weapon 1: Broadsword (烈风长剑)
  function createSwordMesh() {
    const mb = new MeshBuilder();
    mb.addFrustum(0, -0.35, 0, 0.055, 0.055, 0.45, 5, [0.32, 0.22, 0.14], [0.42, 0.28, 0.18], 0, 0, 0);
    mb.addBox(0, 0.12, 0, 0.52, 0.10, 0.14, [0.82, 0.68, 0.30]); // Golden crossguard
    mb.addBox(0, 0.88, 0, 0.16, 1.45, 0.06, [0.82, 0.88, 0.94]); // Steel blade
    mb.addBox(0, 0.90, 0, 0.08, 1.38, 0.08, [1.0, 1.0, 1.0], 0, 0, 2.0); // Glowing enchanted fuller!
    mb.addFrustum(0, 1.60, 0, 0.11, 0.0, 0.38, 4, [0.90, 0.95, 1.0], [1.0, 1.0, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Weapon 2: Heavy Double-Bit Battleaxe (狂战巨斧 — blades aligned along ±Z so sharp edge leads every vertical chop!)
  function createAxeMesh() {
    const mb = new MeshBuilder();
    mb.addFrustum(0, -0.55, 0, 0.065, 0.055, 2.25, 6, [0.36, 0.23, 0.13], [0.45, 0.30, 0.18], 0, 0, 0);
    mb.addBox(0, 1.32, 0, 0.22, 0.38, 0.28, [0.45, 0.48, 0.54]); // Iron collar
    // Heavy twin axe blades extending along +Z (front) and -Z (back), thin along X!
    mb.addBox(0, 1.34,  0.44, 0.09, 0.72, 0.58, [0.68, 0.72, 0.78]);
    mb.addBox(0, 1.34, -0.44, 0.09, 0.72, 0.58, [0.68, 0.72, 0.78]);
    // Tapered enchanted glowing sharp cutting edges on front (+Z) & back (-Z)!
    mb.addBox(0, 1.34,  0.75, 0.06, 0.80, 0.12, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addBox(0, 1.34, -0.75, 0.06, 0.80, 0.12, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addFrustum(0, 1.68, 0, 0.10, 0.0, 0.38, 4, [0.76, 0.80, 0.86], [1.0, 1.0, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Weapon 3: Long Dragon-Lance Spear (穿云长枪)
  function createSpearMesh() {
    const mb = new MeshBuilder();
    mb.addFrustum(0, -0.95, 0, 0.05, 0.045, 2.85, 6, [0.38, 0.26, 0.15], [0.48, 0.34, 0.20], 0, 0, 0);
    mb.addBox(0, 1.88, 0, 0.30, 0.10, 0.12, [0.85, 0.70, 0.32]); // Brass collar
    mb.addFrustum(0, 1.92, 0, 0.16, 0.0, 0.92, 4, [0.88, 0.94, 1.0], [1.0, 1.0, 1.0], 0, 0, 2.0); // Glowing lance tip!
    return mb.build();
  }

  // Weapon 4: Elemental Arcane Staff (元素法杖)
  function createStaffMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(779);
    mb.addFrustum(0, -0.65, 0, 0.055, 0.048, 2.25, 6, [0.38, 0.24, 0.14], [0.48, 0.32, 0.18], 0, 0, 0);
    mb.addBox( 0.18, 1.65, 0, 0.06, 0.32, 0.06, [0.88, 0.74, 0.34]);
    mb.addBox(-0.18, 1.65, 0, 0.06, 0.32, 0.06, [0.88, 0.74, 0.34]);
    mb.addIcoBlob(0, 1.82, 0, 0.23, 0.28, 0.23, [1.0, 1.0, 1.0], 2.5, 2.0, 0.06, rng);
    return mb.build();
  }

  // Weapon 5: Curved Twin Dagger / Scimitar (影刃双刀 — rendered in BOTH left & right hands!)
  function createDaggerMesh() {
    const mb = new MeshBuilder();
    mb.addFrustum(0, -0.25, 0, 0.045, 0.045, 0.34, 5, [0.22, 0.18, 0.24], [0.32, 0.26, 0.34], 0, 0, 0);
    mb.addBox(0, 0.10, 0, 0.34, 0.07, 0.10, [0.76, 0.64, 0.34]); // Guard
    // Curved assassin blade segments angling slightly forward
    mb.addBox(0, 0.52, 0.06, 0.12, 0.76, 0.05, [0.74, 0.80, 0.88]);
    mb.addBox(0, 0.56, 0.09, 0.06, 0.74, 0.05, [1.0, 1.0, 1.0], 0, 0, 2.0); // Glowing enchanted edge!
    mb.addFrustum(0, 0.88, 0.12, 0.09, 0.0, 0.42, 4, [0.88, 0.94, 1.0], [1.0, 1.0, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Weapon 6: Hunter Crossbow (猎魔连弩 — aimed horizontally along +Z!)
  function createCrossbowMesh() {
    const mb = new MeshBuilder();
    // Wooden stock & rail along +Z
    mb.addBox(0, 0, 0.32, 0.14, 0.16, 1.35, [0.46, 0.30, 0.16]);
    mb.addBox(0, 0.08, 0.42, 0.08, 0.06, 1.05, [0.34, 0.38, 0.44]);
    // Swept horizontal bow limbs (left & right wings)
    mb.addBox(-0.48, 0.02, 0.72, 0.88, 0.08, 0.14, [0.36, 0.24, 0.14]);
    mb.addBox( 0.48, 0.02, 0.72, 0.88, 0.08, 0.14, [0.36, 0.24, 0.14]);
    // Glowing enchanted bowstring & loaded bolt tip!
    mb.addBox(0, 0.08, 0.45, 1.65, 0.025, 0.025, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addBox(0, 0.12, 0.86, 0.06, 0.06, 0.72, [1.0, 1.0, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Weapon 7: Alchemical Rifle / Blunderbuss Firearm (炼金火铳 — aimed horizontally along +Z!)
  function createGunMesh() {
    const mb = new MeshBuilder();
    // Wooden rifle stock & grip
    mb.addBox(0, -0.06, -0.18, 0.15, 0.22, 0.65, [0.44, 0.26, 0.14]);
    // Heavy dark iron receiver & long barrel along +Z
    mb.addBox(0, 0.06, 0.45, 0.18, 0.20, 0.78, [0.28, 0.32, 0.38]);
    mb.addBox(0, 0.09, 1.08, 0.14, 0.14, 0.76, [0.22, 0.26, 0.32]);
    // Brass barrel bands & flared blunderbuss muzzle
    mb.addBox(0, 0.09, 0.82, 0.19, 0.19, 0.08, [0.85, 0.70, 0.30]);
    mb.addBox(0, 0.09, 1.44, 0.24, 0.24, 0.16, [0.80, 0.66, 0.28]);
    // Glowing alchemical energy chamber & muzzle ring!
    mb.addBox(0, 0.14, 0.45, 0.20, 0.10, 0.34, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addBox(0, 0.09, 1.50, 0.16, 0.16, 0.06, [1.0, 1.0, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Sleek Projectile Bolt / Bullet / Piercing Lance Mesh (aligned along +Z!)
  function createBoltMesh() {
    const mb = new MeshBuilder();
    mb.addBox(0, 0, 0, 0.10, 0.10, 1.35, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addBox(0, 0, 0.62, 0.22, 0.06, 0.34, [1.0, 1.0, 1.0], 0, 0, 2.0);
    mb.addBox(0, 0, -0.55, 0.24, 0.04, 0.26, [0.85, 0.92, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  // Heavy Riveted Steel Crate (Metal Material — fireproof, super heavy, glows red-hot when heated!)
  function createMetalCrateMesh() {
    const mb = new MeshBuilder();
    const steel = [0.56, 0.62, 0.70];
    const steelDark = [0.34, 0.38, 0.45];
    const coreGlow = [0.85, 0.90, 0.96];
    mb.addBox(0, 0, 0, 1.16, 1.16, 1.16, steel, 0, 0, 0);
    mb.addBox(0, 0.58, 0, 1.26, 0.14, 1.26, steelDark, 0, 0, 0);
    mb.addBox(0, -0.58, 0, 1.26, 0.14, 1.26, steelDark, 0, 0, 0);
    mb.addBox(0.58, 0, 0.58, 0.18, 1.24, 0.18, steelDark, 0, 0, 0);
    mb.addBox(-0.58, 0, 0.58, 0.18, 1.24, 0.18, steelDark, 0, 0, 0);
    mb.addBox(0.58, 0, -0.58, 0.18, 1.24, 0.18, steelDark, 0, 0, 0);
    mb.addBox(-0.58, 0, -0.58, 0.18, 1.24, 0.18, steelDark, 0, 0, 0);
    // Central metal plate that glows red-hot when heated (partMask = 2.0)!
    mb.addBox(0, 0, 0, 1.20, 0.38, 0.38, coreGlow, 0, 0, 2.0);
    mb.addBox(0, 0, 0, 0.38, 0.38, 1.20, coreGlow, 0, 0, 2.0);
    return mb.build();
  }

  // Jagged LowPoly Meteor / Elemental Projectile Core (for [3] Projectile & [4] Sky Meteor!)
  function createMeteorMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(888);
    mb.addIcoBlob(0, 0, 0, 1.0, 0.92, 1.0, [0.36, 0.35, 0.38], 1.0, 0.0, 0.32, rng);
    mb.addIcoBlob(0.12, 0.08, -0.10, 0.78, 0.76, 0.78, [1.0, 1.0, 1.0], 1.0, 2.0, 0.25, rng);
    return mb.build();
  }

  // Interactive 3D Object 1: Wind Fan Tower (base + rotor)
  function createFanTowerMesh() {
    const mb = new MeshBuilder();
    // Stone base + mast
    mb.addFrustum(0, 0, 0, 0.95, 0.65, 0.65, 6, [0.42, 0.44, 0.48], [0.52, 0.54, 0.58], 0, 0, 0);
    mb.addFrustum(0, 0.60, 0, 0.34, 0.22, 2.6, 6, [0.44, 0.34, 0.24], [0.50, 0.39, 0.28], 0, 0, 0);
    // Nacelle housing facing +Z
    mb.addBox(0, 3.2, 0.15, 0.72, 0.66, 1.35, [0.35, 0.42, 0.52]);
    // Directional arrow indicator on top
    mb.addFrustum(0, 3.65, 0.55, 0.26, 0.0, 0.55, 4, [0.35, 0.85, 1.0], [0.8, 0.98, 1.0], 0, 0, 2.0);
    return mb.build();
  }

  function createFanBladesMesh() {
    const mb = new MeshBuilder();
    mb.addBox(0, 0, 0, 0.36, 0.36, 0.36, [0.75, 0.78, 0.84]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, py = ca;
      const p0 = [ca * 0.20 - px * 0.12, sa * 0.20 - py * 0.12, 0.06];
      const p1 = [ca * 0.20 + px * 0.12, sa * 0.20 + py * 0.12, -0.06];
      const p2 = [ca * 1.95 + px * 0.28, sa * 1.95 + py * 0.28, -0.14];
      const p3 = [ca * 1.95 - px * 0.28, sa * 1.95 - py * 0.28, 0.14];
      const c0 = [0.85, 0.90, 0.96], c1 = [0.48, 0.82, 0.98];
      mb.pushQuad(p0, p1, p2, p3, c0, c0, c1, c1, 0, 0, 0, 0, 0);
      mb.pushQuad(p1, p0, p3, p2, c0, c0, c1, c1, 0, 0, 0, 0, 0);
    }
    return mb.build();
  }

  // Interactive 3D Object 2: Vortex Totem
  function createVortexTotemMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(802);
    mb.addFrustum(0, 0, 0, 1.05, 0.72, 0.55, 6, [0.28, 0.27, 0.34], [0.36, 0.35, 0.44], 0, 0, 0);
    // Floating double pyramid crystal
    mb.addFrustum(0, 1.95, 0, 0.62, 0.0, 1.45, 5, [0.46, 0.34, 0.92], [0.74, 0.86, 1.0], 0, 0, 2.0, 0.08, rng);
    mb.addFrustum(0, 1.95, 0, 0.62, 0.0, -1.1, 5, [0.34, 0.26, 0.75], [0.22, 0.18, 0.52], 0, 0, 2.0, 0.08, rng);
    return mb.build();
  }

  // Interactive 3D Object 3: Fire Brazier
  function createFireBrazierMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(803);
    mb.addFrustum(0, 0, 0, 0.92, 0.55, 0.85, 6, [0.25, 0.24, 0.26], [0.32, 0.30, 0.32], 0, 0, 0);
    mb.addFrustum(0, 0.78, 0, 0.58, 1.15, 0.58, 7, [0.22, 0.20, 0.22], [0.36, 0.28, 0.24], 0, 0, 0);
    // Glowing fire core
    mb.addIcoBlob(0, 1.42, 0, 0.78, 0.45, 0.78, [1.0, 0.42, 0.08], 2.0, 2.0, 0.22, rng);
    mb.addFrustum(0, 1.55, 0, 0.55, 0.0, 1.25, 5, [1.0, 0.55, 0.12], [1.0, 0.92, 0.45], 0.2, 1.0, 2.0, 0.25, rng);
    return mb.build();
  }

  // Interactive 3D Object 4: Frost Obelisk
  function createFrostObeliskMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(804);
    mb.addFrustum(0, 0, 0, 0.98, 0.72, 0.50, 6, [0.30, 0.40, 0.52], [0.48, 0.66, 0.80], 0, 0, 0);
    mb.addFrustum(0, 0.45, 0, 0.56, 0.0, 3.0, 5, [0.46, 0.86, 1.0], [0.90, 0.98, 1.0], 0, 0, 2.0, 0.16, rng);
    mb.addFrustum(0.52, 0.38, 0.32, 0.32, 0.0, 1.75, 5, [0.38, 0.78, 0.98], [0.85, 0.97, 1.0], 0, 0, 2.0, 0.16, rng);
    mb.addFrustum(-0.48, 0.38, -0.28, 0.30, 0.0, 1.55, 5, [0.38, 0.78, 0.98], [0.85, 0.97, 1.0], 0, 0, 2.0, 0.16, rng);
    return mb.build();
  }

  // Interactive 3D Object 5: Rolling Wind Orb
  function createWindOrbMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(805);
    mb.addIcoBlob(0, 0, 0, 0.95, 0.95, 0.95, [0.45, 0.88, 1.0], 1.0, 2.0, 0.05, rng);
    return mb.build();
  }

  // Interactive 3D Object 6: Light LowPoly Wooden Physics Crate (blown flying by wind & fire thermals!)
  function createCrateMesh() {
    const mb = new MeshBuilder();
    const woodMain = [0.60, 0.41, 0.23];
    const woodTrim = [0.40, 0.26, 0.14];
    mb.addBox(0, 0, 0, 1.15, 1.15, 1.15, woodMain, 0, 0, 0);
    // Corner cross framing planks
    mb.addBox(0, 0.56, 0, 1.24, 0.14, 1.24, woodTrim, 0, 0, 0);
    mb.addBox(0, -0.56, 0, 1.24, 0.14, 1.24, woodTrim, 0, 0, 0);
    mb.addBox(0.56, 0, 0.56, 0.16, 1.22, 0.16, woodTrim, 0, 0, 0);
    mb.addBox(-0.56, 0, 0.56, 0.16, 1.22, 0.16, woodTrim, 0, 0, 0);
    mb.addBox(0.56, 0, -0.56, 0.16, 1.22, 0.16, woodTrim, 0, 0, 0);
    mb.addBox(-0.56, 0, -0.56, 0.16, 1.22, 0.16, woodTrim, 0, 0, 0);
    return mb.build();
  }

  // Physical 3D Rolling Wood Log Segment (aligned along local X-axis: length ~1.45m, unit radius 1.0 scaled per instance)
  // partMask = 0.0 for bark sides (tinted per tree species!), 1.0 for pale fresh-cut wood end-caps
  function createWoodLogMesh() {
    const mb = new MeshBuilder();
    const sides = 7;
    const halfLen = 2.6; // in units of radius -> when radius=0.26m, length ~1.35m!
    const bark = [0.85, 0.85, 0.85]; // neutral bright so shader tints Oak/Pine brown vs Birch white cleanly!
    const cutWood = [0.84, 0.69, 0.48];
    const cutInner = [0.70, 0.52, 0.32];

    const ringL = [], ringR = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rVar = 0.94 + 0.12 * Math.sin(i * 2.3);
      ringL.push([-halfLen, Math.cos(a) * rVar, Math.sin(a) * rVar]);
      ringR.push([ halfLen, Math.cos(a) * rVar, Math.sin(a) * rVar]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const sh = 0.88 + 0.18 * Math.sin(i * 1.7 + 0.5);
      const cb = [bark[0] * sh, bark[1] * sh, bark[2] * sh];
      // Outward-facing bark quad
      mb.pushQuad(ringL[i], ringL[j], ringR[j], ringR[i], cb, cb, cb, cb, 0, 0, 0, 0, 0.0);
      // Left fresh-cut cap (-X normal)
      mb.pushTri(ringL[i], [-halfLen, 0, 0], ringL[j], cutWood, cutInner, cutWood, 0, 0, 0, 1.0);
      // Right fresh-cut cap (+X normal)
      mb.pushTri(ringR[j], [ halfLen, 0, 0], ringR[i], cutWood, cutInner, cutWood, 0, 0, 0, 1.0);
    }
    return mb.build();
  }

  // ===================== 5 Biome-Specific Interactive 3D Prop Meshes =====================

  // Desert Interactive Prop: Rolling Tumbleweed (light dry tangled twig ball blown easily by wind & catches fire!)
  function createTumbleweedMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(811);
    const twig = [0.68, 0.52, 0.30];
    const twigDark = [0.46, 0.34, 0.18];
    mb.addIcoBlob(0, 0, 0, 0.78, 0.74, 0.78, twig, 1.0, 0.0, 0.48, rng);
    mb.addIcoBlob(0.18, 0.12, -0.14, 0.62, 0.66, 0.62, twigDark, 1.0, 0.0, 0.45, rng);
    return mb.build();
  }

  // Snow Interactive Prop: Giant Faceted Snowball / Frost Boulder (rolls, kicks, melts under fire, shatters on slash!)
  function createSnowballMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(812);
    mb.addIcoBlob(0, 0, 0, 0.86, 0.82, 0.86, [0.88, 0.95, 1.0], 1.0, 0.0, 0.14, rng);
    mb.addIcoBlob(0.32, 0.34, 0.25, 0.32, 0.36, 0.32, [0.58, 0.88, 1.0], 1.0, 2.0, 0.12, rng);
    return mb.build();
  }

  // Lava Interactive Prop: Glowing Molten Magma Boulder (radiates real thermal lift, quenches into obsidian with ice!)
  function createLavaRockMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(813);
    mb.addIcoBlob(0, 0, 0, 0.92, 0.80, 0.92, [0.16, 0.13, 0.14], 1.0, 0.0, 0.36, rng);
    // Glowing molten magma core veins peaking through the basalt crust (partMask = 2.0)
    mb.addIcoBlob(0.18, 0.18, 0.15, 0.68, 0.60, 0.68, [1.0, 0.42, 0.08], 1.0, 2.0, 0.24, rng);
    return mb.build();
  }

  // Rainforest Interactive Prop: Bioluminescent Bouncy Spore Pod (super bouncy when kicked/slashed/wind-blown!)
  function createSporePodMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(814);
    mb.addIcoBlob(0, 0, 0, 0.72, 0.68, 0.72, [0.14, 0.56, 0.44], 1.0, 0.0, 0.22, rng);
    mb.addIcoBlob(0, 0.28, 0, 0.52, 0.44, 0.52, [0.32, 0.96, 0.78], 1.0, 2.0, 0.18, rng);
    mb.addIcoBlob(0.38, -0.05, 0.28, 0.28, 0.26, 0.28, [0.55, 1.0, 0.62], 1.0, 2.0, 0.15, rng);
    return mb.build();
  }

  // Woodland Forest Interactive Prop: Mossy Forest Boulder (Heavy, Non-Flammable)
  function createMossBoulderMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(815);
    mb.addIcoBlob(0, 0, 0, 0.88, 0.68, 0.82, [0.42, 0.45, 0.46], 1.0, 0.0, 0.30, rng);
    mb.addIcoBlob(0.05, 0.38, -0.05, 0.65, 0.35, 0.60, [0.24, 0.52, 0.20], 1.0, 0.0, 0.24, rng);
    return mb.build();
  }

  // Snow Biome Prop: Faceted Glacial Ice Spire (Destructible Crystal, Melts under Fire, Non-Flammable)
  function createIceSpireMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(816);
    mb.addFrustum(0, -0.5, 0, 0.72, 0.0, 2.7, 5, [0.44, 0.82, 0.98], [0.90, 0.98, 1.0], 0, 0, 2.0, 0.16, rng);
    mb.addFrustum(0.55, -0.5, 0.30, 0.40, 0.0, 1.6, 5, [0.38, 0.76, 0.96], [0.85, 0.96, 1.0], 0, 0, 2.0, 0.14, rng);
    mb.addFrustum(-0.48, -0.5, -0.32, 0.36, 0.0, 1.35, 5, [0.40, 0.78, 0.96], [0.86, 0.97, 1.0], 0, 0, 2.0, 0.14, rng);
    return mb.build();
  }

  // Lava Biome Prop: Volcanic Obsidian Spire with Glowing Magma Veins (Heavy, Non-Flammable, Emits Heat)
  function createVolcanicSpireMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(817);
    mb.addFrustum(0, -0.4, 0, 0.85, 0.16, 2.9, 6, [0.14, 0.11, 0.12], [0.22, 0.17, 0.16], 0, 0, 0.0, 0.20, rng);
    mb.addFrustum(0.45, -0.4, -0.25, 0.42, 0.0, 1.85, 5, [0.12, 0.10, 0.11], [0.20, 0.15, 0.14], 0, 0, 0.0, 0.18, rng);
    // Glowing magma crystal core protruding out of the obsidian
    mb.addFrustum(-0.22, 0.35, 0.32, 0.28, 0.0, 1.45, 5, [1.0, 0.35, 0.05], [1.0, 0.86, 0.28], 0, 0, 2.0, 0.12, rng);
    return mb.build();
  }

  // Desert Biome Prop: Layered Red-Sandstone Mesa Rock (Heavy, Non-Flammable)
  function createDesertRockMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(818);
    mb.addFrustum(0, -0.45, 0, 1.15, 0.85, 0.75, 6, [0.68, 0.42, 0.24], [0.78, 0.50, 0.28], 0, 0, 0.0, 0.18, rng);
    mb.addFrustum(0.15, 0.25, -0.10, 0.78, 0.48, 0.65, 6, [0.74, 0.46, 0.26], [0.84, 0.56, 0.32], 0, 0, 0.0, 0.18, rng);
    return mb.build();
  }

  // Rainforest Biome Prop: Giant Glowing Tropical Mushroom (Flammable, Bouncy, Emits Spore Burst!)
  function createGiantMushroomMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(819);
    mb.addFrustum(0, -0.5, 0, 0.26, 0.18, 1.4, 6, [0.78, 0.75, 0.68], [0.88, 0.86, 0.78], 0, 0, 0.0, 0.08, rng);
    mb.addFrustum(0, 0.78, 0, 1.15, 0.0, 0.82, 8, [0.16, 0.68, 0.56], [0.35, 0.96, 0.80], 0, 0, 2.0, 0.12, rng);
    mb.addFrustum(0.62, -0.5, 0.42, 0.14, 0.10, 0.72, 5, [0.76, 0.74, 0.66], [0.86, 0.84, 0.76], 0, 0, 0.0, 0.08, rng);
    mb.addFrustum(0.62, 0.18, 0.42, 0.55, 0.0, 0.42, 6, [0.22, 0.76, 0.64], [0.46, 1.0, 0.86], 0, 0, 2.0, 0.12, rng);
    return mb.build();
  }

  // ===================== Indestructible Biome Obstacles (Monsters & Hero Navigate Around!) =====================

  // 🌿 Forest Indestructible Obstacle: Ancient Mossy Granite Monolith & Bedrock Crag
  function createAncientMonolithMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(831);
    // Deeply rooted granite base crag (skirt down to -0.9 so it never floats on slopes!)
    mb.addFrustum(0, -0.9, 0, 1.72, 1.38, 1.85, 7, [0.26, 0.28, 0.30], [0.38, 0.41, 0.42], 0, 0, 0.0, 0.16, rng);
    // Tall weathered ancient standing monolith slab
    mb.addFrustum(0.05, 0.75, -0.05, 1.15, 0.68, 2.75, 6, [0.32, 0.35, 0.37], [0.46, 0.49, 0.50], 0, 0, 0.0, 0.14, rng);
    // Flanking heavy granite shoulders
    mb.addFrustum(-0.98, -0.85, 0.55, 0.95, 0.55, 1.95, 6, [0.25, 0.28, 0.29], [0.36, 0.40, 0.38], 0, 0, 0.0, 0.16, rng);
    mb.addFrustum(0.95, -0.85, -0.52, 0.88, 0.46, 1.65, 6, [0.24, 0.27, 0.29], [0.35, 0.38, 0.37], 0, 0, 0.0, 0.16, rng);
    // Lush emerald moss caps & ancient glowing forest rune band
    mb.addIcoBlob(-0.85, 1.05, 0.48, 0.65, 0.30, 0.60, [0.18, 0.46, 0.18], 0.0, 0.0, 0.20, rng);
    mb.addIcoBlob(0.08, 3.40, -0.05, 0.74, 0.28, 0.68, [0.20, 0.50, 0.20], 0.0, 0.0, 0.18, rng);
    mb.addFrustum(0.05, 1.95, -0.05, 0.96, 0.92, 0.24, 6, [0.28, 0.78, 0.62], [0.36, 0.88, 0.70], 0, 0, 2.0, 0.04, rng);
    return mb.build();
  }

  // 🏜️ Desert Indestructible Obstacle: Wind-Carved Sandstone Mesa Pillar & Ruin Obelisk
  function createSandstonePillarMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(832);
    // Wide stepped sandstone plinth
    mb.addFrustum(0, -0.9, 0, 1.78, 1.48, 1.55, 6, [0.60, 0.36, 0.20], [0.72, 0.45, 0.25], 0, 0, 0.0, 0.14, rng);
    // Mid wind-eroded undercut strata
    mb.addFrustum(0, 0.62, 0, 1.18, 1.02, 1.35, 6, [0.68, 0.41, 0.23], [0.78, 0.49, 0.27], 0, 0, 0.0, 0.12, rng);
    // Upper broad mesa crown + broken obelisk tip
    mb.addFrustum(0.08, 1.92, -0.06, 1.24, 0.88, 1.20, 6, [0.74, 0.47, 0.27], [0.84, 0.56, 0.32], 0, 0, 0.0, 0.14, rng);
    mb.addFrustum(-0.10, 3.05, 0.08, 0.56, 0.22, 0.95, 4, [0.78, 0.54, 0.32], [0.88, 0.64, 0.38], 0, 0, 0.0, 0.08, rng);
    // Flanking weathered stone buttress
    mb.addFrustum(1.02, -0.85, 0.45, 0.82, 0.42, 1.75, 5, [0.64, 0.38, 0.21], [0.76, 0.48, 0.27], 0, 0, 0.0, 0.15, rng);
    return mb.build();
  }

  // ❄️ Snow Indestructible Obstacle: Permafrost Alpine Bedrock Crag & Glacial Shelf
  function createGlacierCragMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(833);
    // Solid dark mountain bedrock core (unmeltable solid alpine granite!)
    mb.addFrustum(0, -0.9, 0, 1.76, 1.22, 2.35, 7, [0.20, 0.24, 0.30], [0.32, 0.38, 0.46], 0, 0, 0.0, 0.18, rng);
    mb.addFrustum(-0.18, 1.35, 0.10, 1.10, 0.35, 2.20, 6, [0.24, 0.30, 0.38], [0.40, 0.48, 0.58], 0, 0, 0.0, 0.16, rng);
    // Flanking dark crag shoulder
    mb.addFrustum(0.98, -0.85, -0.45, 0.96, 0.44, 2.15, 6, [0.22, 0.27, 0.34], [0.34, 0.42, 0.52], 0, 0, 0.0, 0.16, rng);
    // Thick packed snowdrifts & frozen glacial ice ribs clinging to the granite
    mb.addIcoBlob(0.10, 1.45, 0.35, 1.15, 0.45, 0.98, [0.88, 0.94, 0.99], 0.0, 0.0, 0.16, rng);
    mb.addIcoBlob(0.95, 1.22, -0.42, 0.65, 0.30, 0.62, [0.90, 0.96, 1.0], 0.0, 0.0, 0.14, rng);
    mb.addFrustum(-0.92, -0.75, 0.52, 0.62, 0.08, 2.10, 5, [0.42, 0.78, 0.96], [0.84, 0.96, 1.0], 0, 0, 2.0, 0.12, rng);
    return mb.build();
  }

  // 🌋 Lava Indestructible Obstacle: Giant's-Causeway Hexagonal Volcanic Basalt Column Cluster
  function createBasaltColumnMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(834);
    const cols = [
      { x: 0.0,   z: 0.0,   r: 0.78, h: 4.15 },
      { x: 0.95,  z: 0.28,  r: 0.66, h: 3.10 },
      { x: -0.90, z: 0.42,  r: 0.68, h: 2.75 },
      { x: 0.35,  z: -0.92, r: 0.64, h: 2.45 },
      { x: -0.58, z: -0.78, r: 0.62, h: 2.05 },
      { x: 0.12,  z: 0.96,  r: 0.58, h: 1.85 },
    ];
    for (const c of cols) {
      mb.addFrustum(c.x, -0.9, c.z, c.r * 1.08, c.r * 0.95, c.h, 6, [0.11, 0.10, 0.12], [0.22, 0.20, 0.23], 0, 0, 0.0, 0.06, rng);
    }
    // Glowing deep magma seam at the rock base
    mb.addFrustum(0, -0.55, 0, 1.56, 1.38, 0.68, 7, [0.95, 0.32, 0.05], [0.24, 0.14, 0.12], 0, 0, 2.0, 0.12, rng);
    return mb.build();
  }

  // 🌴 Rainforest Indestructible Obstacle: Overgrown Ancient Jungle Temple Stone Pillar
  function createTemplePillarMesh() {
    const mb = new MeshBuilder();
    const rng = mulberry32(835);
    // Heavy stepped square temple stone plinth (rooted deeply)
    mb.addFrustum(0, -0.9, 0, 1.78, 1.52, 1.50, 4, [0.26, 0.30, 0.26], [0.36, 0.40, 0.34], 0, 0, 0.0, 0.10, rng);
    // Carved main temple pillar shaft
    mb.addFrustum(0, 0.55, 0, 1.12, 0.96, 2.45, 4, [0.32, 0.36, 0.30], [0.42, 0.46, 0.38], 0, 0, 0.0, 0.09, rng);
    // Stepped ancient cornice cap
    mb.addFrustum(0, 2.95, 0, 1.28, 1.08, 0.58, 4, [0.30, 0.36, 0.28], [0.38, 0.44, 0.34], 0, 0, 0.0, 0.08, rng);
    // Glowing ancient jade glyph band
    mb.addFrustum(0, 1.72, 0, 1.08, 1.04, 0.24, 4, [0.18, 0.85, 0.68], [0.32, 0.96, 0.78], 0, 0, 2.0, 0.03, rng);
    // Lush hanging moss & jungle vine root shoulders
    mb.addIcoBlob(0.75, 0.65, 0.68, 0.65, 0.52, 0.62, [0.14, 0.44, 0.18], 0.0, 0.0, 0.22, rng);
    mb.addIcoBlob(-0.72, 2.85, -0.58, 0.72, 0.34, 0.66, [0.16, 0.50, 0.20], 0.0, 0.0, 0.20, rng);
    mb.addIcoBlob(0.15, 3.55, 0.10, 0.90, 0.28, 0.88, [0.18, 0.54, 0.22], 0.0, 0.0, 0.18, rng);
    return mb.build();
  }

  // ===================== Translucent Skill VFX Meshes =====================
  function createTornadoFunnelMesh() {
    const mb = new MeshBuilder();
    const rings = 10;
    const sides = 14;
    const height = 13.0;
    for (let r = 0; r < rings; r++) {
      const t0 = r / rings, t1 = (r + 1) / rings;
      const y0 = t0 * height, y1 = t1 * height;
      const rad0 = 0.75 + Math.pow(t0, 1.35) * 4.4;
      const rad1 = 0.75 + Math.pow(t1, 1.35) * 4.4;
      const twist0 = t0 * 4.8, twist1 = t1 * 4.8;
      for (let i = 0; i < sides; i++) {
        // Leave alternating vertical gaps so the tornado reads like swirling wind ribbons!
        if ((i + r) % 3 === 0) continue;
        const a0 = (i / sides) * Math.PI * 2 + twist0;
        const a1 = ((i + 1) / sides) * Math.PI * 2 + twist0;
        const b0 = (i / sides) * Math.PI * 2 + twist1;
        const b1 = ((i + 1) / sides) * Math.PI * 2 + twist1;
        const p0 = [Math.cos(a0) * rad0, y0, Math.sin(a0) * rad0];
        const p1 = [Math.cos(a1) * rad0, y0, Math.sin(a1) * rad0];
        const p2 = [Math.cos(b1) * rad1, y1, Math.sin(b1) * rad1];
        const p3 = [Math.cos(b0) * rad1, y1, Math.sin(b0) * rad1];
        const c0 = [1, 1, 1], c1 = [0.85, 0.92, 1.0];
        mb.pushQuad(p0, p1, p2, p3, c0, c0, c1, c1, t0, t0, t1, t1, 1.0);
        mb.pushQuad(p1, p0, p3, p2, c0, c0, c1, c1, t0, t0, t1, t1, 1.0);
      }
    }
    return mb.build();
  }

  function createShockRingMesh() {
    const mb = new MeshBuilder();
    const sides = 36;
    const rIn = 0.76, rOut = 1.0;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const p0 = [Math.cos(a0) * rIn,  0.18, Math.sin(a0) * rIn];
      const p1 = [Math.cos(a1) * rIn,  0.18, Math.sin(a1) * rIn];
      const p2 = [Math.cos(a1) * rOut, 0.55, Math.sin(a1) * rOut];
      const p3 = [Math.cos(a0) * rOut, 0.55, Math.sin(a0) * rOut];
      const c = [1, 1, 1];
      mb.pushQuad(p0, p1, p2, p3, c, c, c, c, 0, 0, 1, 1, 1);
      mb.pushQuad(p1, p0, p3, p2, c, c, c, c, 0, 0, 1, 1, 1);
    }
    return mb.build();
  }

  function createWindConeMesh() {
    const mb = new MeshBuilder();
    // Layered forward-sweeping chevron ribbons along +Z (0..1)
    for (let layer = 0; layer < 4; layer++) {
      const z0 = 0.1 + layer * 0.22;
      const z1 = z0 + 0.14;
      const w0 = 0.16 + z0 * 0.42;
      const w1 = 0.16 + z1 * 0.42;
      const y = 0.45 + (layer % 2) * 0.35;
      const p0 = [-w0, y, z0], p1 = [0, y + 0.2, z0 + 0.08], p2 = [w0, y, z0];
      const q0 = [-w1, y, z1], q1 = [0, y + 0.2, z1 + 0.08], q2 = [w1, y, z1];
      const c = [1, 1, 1];
      mb.pushQuad(p0, p1, q1, q0, c, c, c, c, 0, 0, 1, 1, 1);
      mb.pushQuad(p1, p2, q2, q1, c, c, c, c, 0, 0, 1, 1, 1);
      mb.pushQuad(p1, p0, q0, q1, c, c, c, c, 0, 0, 1, 1, 1);
      mb.pushQuad(p2, p1, q1, q2, c, c, c, c, 0, 0, 1, 1, 1);
    }
    return mb.build();
  }

  // Sweeping 3D Crescent Slash Arc for Basic Attack (unit radius, centered around +Z)
  function createSlashArcMesh() {
    const mb = new MeshBuilder();
    const segs = 22;
    const halfArc = Math.PI * 0.44;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const a0 = -halfArc + t0 * halfArc * 2;
      const a1 = -halfArc + t1 * halfArc * 2;
      // Crescent tapers to sharp points at both tips, thickest at center
      const thick0 = Math.sin(t0 * Math.PI);
      const thick1 = Math.sin(t1 * Math.PI);
      const rOut = 1.0;
      const rIn0 = 1.0 - 0.36 * thick0;
      const rIn1 = 1.0 - 0.36 * thick1;
      const y0 = 0.85 + Math.sin(t0 * Math.PI) * 0.16;
      const y1 = 0.85 + Math.sin(t1 * Math.PI) * 0.16;
      const p0 = [Math.sin(a0) * rIn0, y0, Math.cos(a0) * rIn0];
      const p1 = [Math.sin(a1) * rIn1, y1, Math.cos(a1) * rIn1];
      const p2 = [Math.sin(a1) * rOut, y1 + 0.08, Math.cos(a1) * rOut];
      const p3 = [Math.sin(a0) * rOut, y0 + 0.08, Math.cos(a0) * rOut];
      const cIn = [0.75, 0.90, 1.0], cOut = [1.0, 0.98, 0.88];
      mb.pushQuad(p0, p1, p2, p3, cIn, cIn, cOut, cOut, 0, 0, 1, 1, 1);
      mb.pushQuad(p1, p0, p3, p2, cIn, cIn, cOut, cOut, 0, 0, 1, 1, 1);
    }
    return mb.build();
  }

  // ⚡ Jagged 3D Forked Sky-to-Ground Lightning Bolt (unit height Y=0..1, scaled to 24–32m!)
  function createLightningBoltMesh() {
    const mb = new MeshBuilder();
    const core = [1.0, 0.96, 1.0];
    const glow = [0.68, 0.48, 1.0];
    const pts = [
      [0.00, 0.00,  0.00],
      [0.08, 0.14, -0.05],
      [-0.10, 0.29,  0.06],
      [0.12, 0.44, -0.07],
      [-0.07, 0.59,  0.08],
      [0.11, 0.74, -0.06],
      [-0.06, 0.88,  0.04],
      [0.02, 1.00,  0.00],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const r0 = 0.26 - i * 0.015;
      const r1 = 0.26 - (i + 1) * 0.015;
      mb.addLimb(pts[i], pts[i + 1], r0, r1, 5, 0, 0, core, core, 2.0);
    }
    // Fork branch 1 (mid-upper)
    const b1a = pts[4], b1b = [-0.26, 0.46, 0.18], b1c = [-0.42, 0.30, 0.28];
    mb.addLimb(b1a, b1b, 0.14, 0.08, 4, 0, 0, glow, glow, 2.0);
    mb.addLimb(b1b, b1c, 0.08, 0.02, 4, 0, 0, glow, glow, 2.0);
    // Fork branch 2 (lower-right)
    const b2a = pts[2], b2b = [0.22, 0.18, -0.16], b2c = [0.34, 0.04, -0.22];
    mb.addLimb(b2a, b2b, 0.13, 0.07, 4, 0, 0, glow, glow, 2.0);
    mb.addLimb(b2b, b2c, 0.07, 0.02, 4, 0, 0, glow, glow, 2.0);
    return mb.build();
  }

  // ⚡ Jagged 3D Chain-Lightning Arc (unit length along +Z from 0..1, spans any two 3D world points!)
  function createLightningArcMesh() {
    const mb = new MeshBuilder();
    const core = [0.95, 0.90, 1.0];
    const pts = [
      [0.00,  0.00, 0.00],
      [0.16,  0.14, 0.20],
      [-0.18, -0.08, 0.42],
      [0.20,  0.18, 0.64],
      [-0.14, -0.06, 0.84],
      [0.00,  0.00, 1.00],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      mb.addLimb(pts[i], pts[i + 1], 0.13, 0.11, 4, 0, 0, core, core, 2.0);
    }
    return mb.build();
  }

  // ===================== Infinite Deterministic PCG Chunk Generator =====================
  // Generates a single 30m x 30m chunk (cx, cz) into a reusable Float32Array (CHUNK_STRIDE * 16 floats)
  function generateChunkData(cx, cz, seed = 42, targetBuf = null, baseFloatOffset = 0) {
    const out = targetBuf || new Float32Array(CHUNK_STRIDE * VEG_FLOATS);
    // Clear target slice so unused slots have scale = 0
    out.fill(0, baseFloatOffset, baseFloatOffset + CHUNK_STRIDE * VEG_FLOATS);

    const chunkSeed = (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ Math.imul(seed, 83492791)) >>> 0;
    const rng = mulberry32(chunkSeed);
    const counts = new Array(SPECIES_COUNT).fill(0);

    const minX = cx * CHUNK_SIZE;
    const minZ = cz * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE;

    const writeLocal = (species, x, z, scale, rotY, colorSeed, stiffScale) => {
      const count = counts[species];
      if (count >= SPECIES_CAPS[species]) return false;
      const base = baseFloatOffset + (SPECIES_OFFSETS[species] + count) * VEG_FLOATS;
      const y = terrainHeight(x, z);
      out[base + 0] = x;
      out[base + 1] = y;
      out[base + 2] = z;
      out[base + 3] = scale;
      out[base + 4] = rotY;
      out[base + 5] = species;
      out[base + 6] = colorSeed;
      out[base + 7] = stiffScale;
      counts[species] = count + 1;
      return true;
    };

    // 0. Deterministic Indestructible Biome Landmarks / Solid Obstacles (1–2 per chunk; monsters & hero steer around!)
    const obstacles = [];
    const obsRng = mulberry32((chunkSeed ^ 0x9e3779b9) >>> 0);
    const obsTarget = obsRng() < 0.38 ? 2 : 1;
    for (let attempt = 0; attempt < 14 && obstacles.length < obsTarget; attempt++) {
      const ox = minX + 5.2 + obsRng() * (CHUNK_SIZE - 10.4);
      const oz = minZ + 5.2 + obsRng() * (CHUNK_SIZE - 10.4);
      if (Math.hypot(ox, oz) < 11.5) continue; // Keep hero spawn clear
      if (pathFactor(ox, oz) > 0.42) continue; // Don't block main forest trails
      let tooClose = false;
      for (const prev of obstacles) {
        if (Math.hypot(ox - prev.x, oz - prev.z) < 11.5) { tooClose = true; break; }
      }
      if (tooClose) continue;

      const bw = evalBiomeWeights(ox, oz);
      const oy = terrainHeight(ox, oz);
      if (bw.w3 > 0.38 && oy < -0.20) continue; // Keep out of molten lava river channels

      let kind = 'ancientmonolith';
      if (bw.dominant === 1) kind = 'sandstonepillar';
      else if (bw.dominant === 2) kind = 'glaciercrag';
      else if (bw.dominant === 3) kind = 'basaltcolumn';
      else if (bw.dominant === 4) kind = 'templepillar';

      const scale = 1.38 + obsRng() * 0.44; // Imposing solid landmark (~4.5–6.2m tall, 2.2–2.9m radius)
      const radius = scale * 1.56;
      obstacles.push({
        kind,
        material: 'stone',
        biome: bw.dominant,
        mass: 999999, // Immovable bedrock landmark (∞ kg)
        flammable: false,
        staticRoot: true,
        indestructible: true,
        isObstacle: true,
        x: ox,
        z: oz,
        y: oy,
        vx: 0, vy: 0, vz: 0,
        scale,
        radius,
        spin: obsRng() * Math.PI * 2,
        pitch: 0,
        hp: Infinity,
        burning: 0,
        cooled: 0,
        melt: 0,
        wet: 0,
        hotMetal: 0,
        alive: true,
      });
    }

    const hitsObstacle = (x, z, pad) => {
      for (let oi = 0; oi < obstacles.length; oi++) {
        const o = obstacles[oi];
        const dx = x - o.x, dz = z - o.z;
        const r = o.radius + pad;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    };

    // 1. Biome-Adapted Grass Layer (ZERO grass in pure Lava biome; sparse winter reeds in Snow!)
    const grassTarget = 2100;
    for (let i = 0; i < grassTarget; i++) {
      const x = minX + rng() * CHUNK_SIZE;
      const z = minZ + rng() * CHUNK_SIZE;
      const pf = pathFactor(x, z);
      if (pf > 0.55 && rng() < pf * 0.92) continue;
      if (hitsObstacle(x, z, -0.15)) continue;

      const bw = evalBiomeWeights(x, z);
      if (bw.w3 > 0.35) continue; // ZERO grass in volcanic lava wastes!
      const grassProb = bw.w0 * 0.88 + bw.w1 * 0.14 + bw.w2 * 0.12 + bw.w4 * 1.0;
      if (rng() > grassProb) continue;

      const density = fbm2D(x * 0.045, z * 0.045, seed + 19);
      if (density < 0.24 && rng() < 0.68 && bw.w4 < 0.5) continue;
      const biomeScale = bw.w0 * 1.0 + bw.w1 * 0.72 + bw.w2 * 0.65 + bw.w4 * 1.32;
      const scale = (0.72 + rng() * 0.75) * (0.75 + 0.48 * density) * biomeScale;
      writeLocal(0, x, z, scale, rng() * Math.PI * 2, rng(), 0.8 + rng() * 0.45);
    }

    // 2. Biome-Adapted Trees, Cacti, Bare Deadwood & Palms
    const attempts = 240;
    for (let i = 0; i < attempts; i++) {
      const x = minX + rng() * CHUNK_SIZE;
      const z = minZ + rng() * CHUNK_SIZE;
      const pf = pathFactor(x, z);
      if (pf > 0.30) continue;
      if (Math.hypot(x, z) < 9.5) continue;
      if (hitsObstacle(x, z, 1.35)) continue;

      const bw = evalBiomeWeights(x, z);
      const y = terrainHeight(x, z);
      if (bw.w3 > 0.32 && y < -0.15) continue; // Never grow inside molten lava rivers

      const treeProb = bw.w0 * 0.85 + bw.w1 * 0.24 + bw.w2 * 0.64 + bw.w3 * 0.30 + bw.w4 * 1.0;
      if (rng() > treeProb) continue;

      const forestMask = fbm2D(x * 0.022, z * 0.022, seed + 51);
      if (forestMask < 0.30 && rng() < 0.68 && bw.w4 < 0.5 && bw.dominant !== 1 && bw.dominant !== 3) continue;

      const r = rng();
      let species, scale;
      if (bw.dominant === 1) {
        // 🏜️ Desert: Saguaro Cacti (5), dry scrub bushes (4), desert deadwood (6), rare Oasis Palm (7)
        if (r < 0.52) { species = 5; scale = 0.75 + rng() * 0.55; }
        else if (r < 0.80) { species = 4; scale = 0.62 + rng() * 0.48; }
        else if (r < 0.92) { species = 6; scale = 0.65 + rng() * 0.40; }
        else { species = 7; scale = 0.80 + rng() * 0.38; }
      } else if (bw.dominant === 2) {
        // ❄️ Snow: Snow-capped Alpine Pines (1) & White Birches (3)
        species = r < 0.72 ? 1 : 3;
        scale = 0.88 + rng() * 0.58;
      } else if (bw.dominant === 3) {
        // 🌋 Lava: ONLY bare leafless charred Deadwood Trees (6) — ZERO leafy green trees!
        species = 6;
        scale = 0.78 + rng() * 0.55;
      } else if (bw.dominant === 4) {
        // 🌴 Rainforest: Towering Palms (7), giant Oaks (2), Birches (3) & oversized tropical fern bushes (4)
        if (r < 0.34) { species = 7; scale = 0.95 + rng() * 0.58; }
        else if (r < 0.64) { species = 4; scale = 1.05 + rng() * 0.80; }
        else if (r < 0.84) { species = 2; scale = 1.15 + rng() * 0.58; }
        else { species = 3; scale = 1.10 + rng() * 0.55; }
      } else {
        // 🌿 Temperate Woodland Forest
        const sub = fbm2D(x * 0.014 + 30, z * 0.014 - 20, seed + 93);
        if (r < 0.34) {
          species = 4; scale = 0.75 + rng() * 0.65;
        } else if (sub < 0.42) {
          species = r < 0.82 ? 1 : 3; scale = 0.82 + rng() * 0.55;
        } else if (sub < 0.62) {
          species = r < 0.74 ? 2 : 3; scale = 0.80 + rng() * 0.50;
        } else {
          species = r < 0.78 ? 3 : 1; scale = 0.82 + rng() * 0.52;
        }
      }
      writeLocal(species, x, z, scale, rng() * Math.PI * 2, rng(), 0.82 + rng() * 0.38);
    }

    // 3. Deterministic Biome-Specific Interactive 3D Props with Realistic Weight (mass) & Flammability!
    const props = obstacles.slice();
    const propCount = 4;
    for (let i = 0; i < propCount; i++) {
      const px = minX + 3.0 + rng() * (CHUNK_SIZE - 6.0);
      const pz = minZ + 3.0 + rng() * (CHUNK_SIZE - 6.0);
      if (Math.hypot(px, pz) < 7.5) continue;
      if (hitsObstacle(px, pz, 1.85)) continue;
      const bw = evalBiomeWeights(px, pz);
      const r = rng();

      // Realistic Physical Mass in Kilograms (kg)!
      let kind, material, mass, flammable, staticRoot = false, hp = 3.0, radiusMul = 0.78;
      if (bw.dominant === 1) {
        if (r < 0.62) { kind = 'tumbleweed'; material = 'wood';  mass = 4;   flammable = true;  hp = 1.0; radiusMul = 0.76; }
        else          { kind = 'desertrock'; material = 'stone'; mass = 360; flammable = false; hp = 5.0; radiusMul = 0.68; }
      } else if (bw.dominant === 2) {
        if (r < 0.55) { kind = 'snowball';   material = 'ice';   mass = 95;  flammable = false; hp = 2.5; radiusMul = 0.82; }
        else          { kind = 'icespire';   material = 'ice';   mass = 420; flammable = false; staticRoot = true; hp = 3.0; radiusMul = 0.60; }
      } else if (bw.dominant === 3) {
        if (r < 0.58) { kind = 'lavarock';      material = 'stone'; mass = 310; flammable = false; hp = 4.0; radiusMul = 0.80; }
        else          { kind = 'volcanicspire'; material = 'stone'; mass = 680; flammable = false; staticRoot = true; hp = 5.0; radiusMul = 0.65; }
      } else if (bw.dominant === 4) {
        if (r < 0.56) { kind = 'sporepod';   material = 'organic'; mass = 12; flammable = true; hp = 2.0; radiusMul = 0.72; }
        else          { kind = 'mushroom';   material = 'organic'; mass = 80; flammable = true; staticRoot = true; hp = 2.5; radiusMul = 0.62; }
      } else {
        kind = 'boulder'; material = 'stone'; mass = 260; flammable = false; hp = 4.5; radiusMul = 0.68;
      }

      const scale = kind === 'tumbleweed' ? (0.85 + rng() * 0.42) : (0.82 + rng() * 0.48);
      mass = Math.round(mass * Math.pow(scale, 2.2)); // Larger boulders/snowballs are proportionally heavier!
      const radius = scale * radiusMul;
      props.push({
        kind,
        material,
        biome: bw.dominant,
        mass,
        flammable,
        staticRoot,
        x: px,
        z: pz,
        y: terrainHeight(px, pz) + (staticRoot ? 0.35 * scale : radius),
        vx: 0, vy: 0, vz: 0,
        scale,
        radius,
        spin: rng() * Math.PI * 2,
        pitch: 0,
        hp,
        burning: 0,
        cooled: 0,
        melt: 0,
        wet: 0,
        hotMetal: 0,
        alive: true,
      });
    }

    return {
      data: out,
      counts,
      props,
      bounds: { cx, cz, minX, minY: -3.5, minZ, maxX, maxY: 13.0, maxZ },
    };
  }

  function generatePCGWorld(seed = 42, centerCX = 0, centerCZ = 0) {
    const data = new Float32Array(TOTAL_VEG_CAPACITY * VEG_FLOATS);
    const chunkCounts = new Array(CHUNK_COUNT);
    const chunkBounds = new Array(CHUNK_COUNT);
    let totalInstances = 0;

    for (let dz = -4; dz < 4; dz++) {
      for (let dx = -4; dx < 4; dx++) {
        const cx = centerCX + dx;
        const cz = centerCZ + dz;
        const slotId = chunkSlotId(cx, cz);
        const res = generateChunkData(cx, cz, seed, data, slotId * CHUNK_STRIDE * VEG_FLOATS);
        chunkCounts[slotId] = res.counts;
        chunkBounds[slotId] = res.bounds;
        for (let s = 0; s < SPECIES_COUNT; s++) totalInstances += res.counts[s];
      }
    }

    return { data, chunkCounts, chunkBounds, totalInstances };
  }

  WF.Meshes = {
    createGrassTuftMesh,
    createPineMesh,
    createOakMesh,
    createBirchMesh,
    createBushMesh,
    createCactusMesh,
    createDeadTreeMesh,
    createPalmTreeMesh,
    createTerrainMesh,
    createHeroMesh,
    createSwordMesh,
    createAxeMesh,
    createSpearMesh,
    createStaffMesh,
    createDaggerMesh,
    createCrossbowMesh,
    createGunMesh,
    createBoltMesh,
    createMetalCrateMesh,
    createMeteorMesh,
    createFanTowerMesh,
    createFanBladesMesh,
    createVortexTotemMesh,
    createFireBrazierMesh,
    createFrostObeliskMesh,
    createWindOrbMesh,
    createCrateMesh,
    createWoodLogMesh,
    createTumbleweedMesh,
    createSnowballMesh,
    createLavaRockMesh,
    createSporePodMesh,
    createMossBoulderMesh,
    createIceSpireMesh,
    createVolcanicSpireMesh,
    createDesertRockMesh,
    createGiantMushroomMesh,
    createAncientMonolithMesh,
    createSandstonePillarMesh,
    createGlacierCragMesh,
    createBasaltColumnMesh,
    createTemplePillarMesh,
    createTornadoFunnelMesh,
    createShockRingMesh,
    createWindConeMesh,
    createSlashArcMesh,
    createLightningBoltMesh,
    createLightningArcMesh,
    generateChunkData,
    generatePCGWorld,
  };
})();
