// shaders.js — All WGSL Compute & Render Shaders for WebGPU WindField + Vegetation
(function () {
  const WF = (window.WF = window.WF || {});

  // Shared WGSL helper functions (terrainHeight, noise, wind sampling)
  const COMMON_WGSL = /* wgsl */ `
struct SimUniforms {
  u0: vec4<f32>, // time, dt, worldSize, halfWorld
  u1: vec4<f32>, // globalWindDirX, globalWindDirZ, globalWindSpeed, gustStrength
  u2: vec4<f32>, // gridOriginX, gridOriginZ, gridSize (128), cellSize (1)
  u3: vec4<f32>, // gridShiftX, gridShiftZ, emitterCount, fireSpread
  u4: vec4<f32>, // heroPosX, heroPosY, heroPosZ, heroSpeed
  u5: vec4<f32>, // burnDuration, regrowDuration, freezeDuration, totalVegCapacity
  u6: vec4<f32>, // brushPosX, brushPosZ, brushRadius, brushAction (1=remove, 2=nature/rain, 3=healAll, 4=basicAttack, 5=meteorSmash)
  u7: vec4<f32>, // attackDirX, attackDirZ, attackCosHalf, attackTreeDmgScale
  u8: vec4<f32>, // weatherMode (0=clear,1=rain,2=snow,3=freeze,4=burn), weatherAccum, attackEnchant (0=none,1=fire,2=ice,3=wind,4=nature), pickupRad
  u9: vec4<f32>, // gridY (12|16), cellY (2.0), windAlgo (0=SemiLag, 1=Proj+Vort, 2=MacCormack+Vort+Proj), vortEps
};

struct RenderUniforms {
  viewProj: mat4x4<f32>,
  lightViewProj: mat4x4<f32>,
  camRight: vec4<f32>,
  camUp: vec4<f32>,
  camPos: vec4<f32>,
  sunDir: vec4<f32>,
  flags: vec4<u32>,          // chunkVisLo, chunkVisHi, shadowEnabled, debugFlags (bit0=wind, bit1=chunks, bits8..15=macroTerrainScale)
  cursorInfo: vec4<f32>,     // cursorX, cursorZ, cursorRadius, cursorMode
  cursorColor: vec4<f32>,    // r, g, b, alpha
  extra: vec4<f32>,          // time, gridOriginX, gridOriginZ, cellXZ
  weatherWeights: vec4<f32>, // smooth 0..1 weights: x=wet(rain/storm), y=snow, z=ice, w=burn
  sunColor: vec4<f32>,       // r, g, b (physical scaled sun/moon radiance), w = exposure
  skyAmbient: vec4<f32>,     // r, g, b (hemisphere sky zenith radiance), w = shadowMin (0.36 sunny -> 0.78 overcast)
  groundAmbient: vec4<f32>,  // r, g, b (hemisphere ground bounce radiance), w = lightningFlash (0..1.5)
  fogColor: vec4<f32>,       // r, g, b (atmospheric fog & clear horizon color), w = fogStrength
  wind3D: vec4<f32>,         // gXZ (48|64|96), gY (12|16), cellXZ, cellY
};

// Physically-motivated ACES Filmic Tone Mapping + Eye-Adaptation Exposure Curve
fn acesToneMap(col: vec3<f32>, exposure: f32) -> vec3<f32> {
  let x = max(col * exposure, vec3<f32>(0.0));
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3<f32>(0.0), vec3<f32>(1.0));
}

struct WindEmitter {
  posRadius: vec4<f32>,   // x, y, z, radius
  dirStrength: vec4<f32>, // dirX, dirZ, strength, type (0=dir, 1=vortex, 2=point, 3=velocity)
  elemParams: vec4<f32>,  // heatRate, frostRate, coneCosOrSwirl, falloff
  extra: vec4<f32>,       // active, colorKind, age, maxAge
};

struct VegInstance {
  base: vec4<f32>,   // posX, posY, posZ, scale (<=0 means empty/removed)
  params: vec4<f32>, // rotY, speciesId, colorSeed, stiffScale
  motion: vec4<f32>, // bendX, bendZ, velX, velZ
  status: vec4<f32>, // state (0=norm,1=burn,2=scorch,3=dead,4=regrow), timer, burnAmount, frostAmount
};

struct Particle {
  posLife: vec4<f32>, // x, y, z, life
  velSize: vec4<f32>, // vx, vy, vz, size
  colKind: vec4<f32>, // r, g, b, kind (0=dust, 1=fire, 2=ice, 3=wind/nature, 4=cutGrass, 5=woodChip/leaf)
};

struct LogBody {
  posLife: vec4<f32>,  // x, y, z, life (<=0 inactive)
  velRad: vec4<f32>,   // vx, vy, vz, radius
  axisSpin: vec4<f32>, // yaw, rollAngle, spinVel, tiltPitch
  metaCol: vec4<f32>,  // speciesId, charAmount, frostAmount, maxLife
};

// Niagara-Style Data Channel Event (up to 64 concurrent spatial actions per frame!)
struct ActionEvent {
  p0: vec4<f32>, // posX, posZ, radius, actionType (1=remove, 2=natureRegrow, 3=healAll, 4=attackSlash)
  p1: vec4<f32>, // dirX, dirZ, cosHalf, dmgScale
  p2: vec4<f32>, // enchantId, impactForce, extra0, extra1
};

// Data-Driven GPU Vegetation Asset Physics Row (eliminates WGSL switch sp — 100% plugin extensible!)
struct AssetPhys {
  p0: vec4<f32>, // stiffness, damping, drag, maxBend
  p1: vec4<f32>, // burnMult, spreadWeight, maxWindLoad, flags (bit0=isTree, bit1=dropsLogs, bit2=isGrass)
  p2: vec4<f32>, // logSegs, logBaseRad, boundY, boundR
};

fn hash12(p: vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn valueNoise2(p: vec2<f32>) -> f32 {
  // Wrap coordinates cleanly so noise stays crisp even at huge infinite world coordinates (e.g. ±100,000m)
  let pw = p - floor(p / 512.0) * 512.0;
  let i = floor(pw);
  let f = fract(pw);
  let u = f * f * (3.0 - 2.0 * f);
  let a = hash12(i + vec2<f32>(0.0, 0.0));
  let b = hash12(i + vec2<f32>(1.0, 0.0));
  let c = hash12(i + vec2<f32>(0.0, 1.0));
  let d = hash12(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

struct BiomeWeights {
  w0: f32, // Forest
  w1: f32, // Desert
  w2: f32, // Snow
  w3: f32, // Lava
  w4: f32, // Rainforest
};

fn evalBiomeWeights(x: f32, z: f32) -> BiomeWeights {
  let wx = x * 0.0085 + sin(z * 0.011 + 1.2) * 0.65;
  let wz = z * 0.0085 + cos(x * 0.010 - 0.7) * 0.65;
  var temp  = 0.5 + 0.36 * sin(wx * 1.15 + wz * 0.65) + 0.22 * cos(wx * 0.55 - wz * 1.45 + 0.8);
  var humid = 0.5 + 0.36 * cos(wx * 0.75 - wz * 1.10 + 0.4) + 0.22 * sin(wx * 1.35 + wz * 0.45 - 0.6);

  let originBlend = 1.0 - smoothstep(35.0, 95.0, length(vec2<f32>(x, z)));
  temp  = mix(temp,  0.50, originBlend);
  humid = mix(humid, 0.50, originBlend);

  let d0 = (temp - 0.50) * (temp - 0.50) + (humid - 0.50) * (humid - 0.50);
  let d1 = (temp - 0.88) * (temp - 0.88) + (humid - 0.14) * (humid - 0.14);
  let d2 = (temp - 0.12) * (temp - 0.12) + (humid - 0.22) * (humid - 0.22);
  let d3 = (temp - 0.88) * (temp - 0.88) + (humid - 0.86) * (humid - 0.86);
  let d4 = (temp - 0.18) * (temp - 0.18) + (humid - 0.86) * (humid - 0.86);

  let k = 15.0;
  var w0 = exp(-d0 * k);
  var w1 = exp(-d1 * k);
  var w2 = exp(-d2 * k);
  var w3 = exp(-d3 * k);
  var w4 = exp(-d4 * k);
  let inv = 1.0 / (w0 + w1 + w2 + w3 + w4);
  return BiomeWeights(w0 * inv, w1 * inv, w2 * inv, w3 * inv, w4 * inv);
}

fn terrainHeight(x: f32, z: f32) -> f32 {
  let b = evalBiomeWeights(x, z);
  let h0 = sin(x * 0.035) * cos(z * 0.032) * 1.15
         + sin((x + z) * 0.068) * 0.42
         + cos(x * 0.11 - z * 0.09) * 0.16;
  let h1 = sin(x * 0.052 + z * 0.022 + sin(z * 0.03) * 1.1) * 1.55
         + cos(x * 0.024 - z * 0.048) * 0.65;
  let h2 = sin(x * 0.030 - z * 0.028) * 1.65
         + abs(sin(x * 0.058 + z * 0.044)) * 0.72 - 0.25;
  let h3 = sin(x * 0.048) * cos(z * 0.046) * 1.35
         + sin((x - z) * 0.095) * 0.55 - 0.18;
  let h4 = sin(x * 0.040 + z * 0.036) * 1.25
         + cos(x * 0.082 - z * 0.075) * 0.48;

  let h = b.w0 * h0 + b.w1 * h1 + b.w2 * h2 + b.w3 * h3 + b.w4 * h4;
  let d = length(vec2<f32>(x, z));
  let flat = smoothstep(7.0, 24.0, d);
  return h * (0.22 + 0.78 * flat);
}

// Coherent traveling global wind gust waves ("麦浪" sweeping crests across meadows & forest canopy)
// Physically calibrated to Beaufort scale: 0.8 m/s = gentle air, 8.5 m/s = rolling wheat waves, 20+ m/s = gale/typhoon
fn evalGlobalWind(worldXZ: vec2<f32>, time: f32, dir: vec2<f32>, speed: f32, gust: f32) -> vec2<f32> {
  if (speed <= 0.001) {
    return vec2<f32>(0.0, 0.0);
  }
  let perp = vec2<f32>(-dir.y, dir.x);
  let along = dot(worldXZ, dir);
  let across = dot(worldXZ, perp);

  // Scale gust turbulence proportionally with wind speed so low speeds (e.g. 0.8 m/s) stay genuinely calm!
  let gustScale = smoothstep(0.0, 6.0, speed);
  let effGust = gust * gustScale;

  // Organic domain warp so wave fronts bend naturally like wind over open fields
  let scroll = dir * (time * (0.28 + speed * 0.075));
  let warp = (valueNoise2(worldXZ * 0.032 - scroll * 0.65) * 2.0 - 1.0) * 2.4;
  let fine = valueNoise2(worldXZ * 0.11 - scroll * 1.8 + vec2<f32>(13.7, 5.9)) * 2.0 - 1.0;

  // Primary sweeping wheat-wave crest (wavelength ~22m, distinct upright troughs vs bent crests)
  let waveSpd = 1.1 + speed * 0.28;
  let phase1 = along * 0.28 - time * waveSpd + warp + sin(across * 0.075 + time * 0.45) * 1.35;
  let crest1 = pow(sin(phase1) * 0.5 + 0.5, 1.85);

  // Secondary faster ripple wave
  let phase2 = along * 0.52 + across * 0.14 - time * (waveSpd * 1.45) + fine * 1.5;
  let crest2 = pow(sin(phase2) * 0.5 + 0.5, 2.2);

  // Total flow stays true to speed: troughs ~0.35*speed, crests ~1.15*speed + proportional gust
  let baseFlow = speed * (0.35 + 0.80 * crest1 + 0.20 * crest2);
  let gustFlow = effGust * (0.85 * crest1 + 0.35 * crest2 + fine * 0.20);
  let crossSway = (sin(phase1 * 0.5 + across * 0.09) * 0.35 + fine * 0.40) * (speed * 0.12 + effGust * 0.22);

  return dir * max(0.0, baseFlow + gustFlow) + perp * crossSway;
}
`;

  // ===================== 1. Compute Shader: Local Wind, Element & Snow Accumulation Field =====================
  // ===================== 1. Compute Shaders: True 3D Terrain-Following Local Wind Fluid Suite =====================
  // Strictly <= 8 storage buffers per stage (100% WebGPU core-spec compliant on every desktop/laptop/mobile GPU!):
  //   Algo 0: 3D Semi-Lagrangian Advection + 3D Buoyancy + Ground Cushion (1 pass — ultra-light fallback)
  //   Algo 1: 3D Semi-Lagrangian + 3D Vorticity Confinement + 4-iter Jacobi Pressure Projection (balanced default)
  //   Algo 2: 3D MacCormack 2nd-Order BFECC Advection + 3D Vorticity + 6-iter Pressure Projection (high-end fidelity)
  const WIND_SIM_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read> windPrev: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> windNext: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> emitters: array<WindEmitter>;
@group(0) @binding(4) var<storage, read_write> fireSpreadBuf: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read> snowPrev: array<f32>;
@group(0) @binding(6) var<storage, read_write> snowNext: array<f32>;
@group(0) @binding(7) var<storage, read> liftPrev: array<vec4<f32>>;
@group(0) @binding(8) var<storage, read_write> liftNext: array<vec4<f32>>;

fn idx3(x: i32, y: i32, z: i32, gXZ: i32) -> i32 {
  return (y * gXZ + z) * gXZ + x;
}

fn sampleSnowPrev(fx: f32, fz: f32, gXZ: i32) -> f32 {
  let maxF = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxF || fz > maxF) { return 0.0; }
  let x0 = i32(floor(fx));
  let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1);
  let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0);
  let tz = fz - f32(z0);
  return mix(
    mix(snowPrev[z0 * gXZ + x0], snowPrev[z0 * gXZ + x1], tx),
    mix(snowPrev[z1 * gXZ + x0], snowPrev[z1 * gXZ + x1], tx),
    tz
  );
}

fn trilinearWindPrev(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> vec4<f32> {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return vec4<f32>(0.0); }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = windPrev[idx3(x0, y0, z0, gXZ)]; let c100 = windPrev[idx3(x1, y0, z0, gXZ)];
  let c010 = windPrev[idx3(x0, y1, z0, gXZ)]; let c110 = windPrev[idx3(x1, y1, z0, gXZ)];
  let c001 = windPrev[idx3(x0, y0, z1, gXZ)]; let c101 = windPrev[idx3(x1, y0, z1, gXZ)];
  let c011 = windPrev[idx3(x0, y1, z1, gXZ)]; let c111 = windPrev[idx3(x1, y1, z1, gXZ)];
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}

fn trilinearLiftPrev(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> f32 {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return 0.0; }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = liftPrev[idx3(x0, y0, z0, gXZ)].x; let c100 = liftPrev[idx3(x1, y0, z0, gXZ)].x;
  let c010 = liftPrev[idx3(x0, y1, z0, gXZ)].x; let c110 = liftPrev[idx3(x1, y1, z0, gXZ)].x;
  let c001 = liftPrev[idx3(x0, y0, z1, gXZ)].x; let c101 = liftPrev[idx3(x1, y0, z1, gXZ)].x;
  let c011 = liftPrev[idx3(x0, y1, z1, gXZ)].x; let c111 = liftPrev[idx3(x1, y1, z1, gXZ)].x;
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}

// Helper: shared damping + 3D thermal buoyancy + 3D height-aware emitters + ground snow/fire!
fn applyWind3DForces(
  ix: i32, iy: i32, iz: i32, gXZ: i32, gY: i32, dt: f32, cellXZ: f32, cellY: f32, algo: i32,
  inVelXZ: vec2<f32>, inVelY: f32, inHeat: f32, inFrost: f32
) {
  let idx = idx3(ix, iy, iz, gXZ);
  let worldXZ = vec2<f32>(
    sim.u2.x + (f32(ix) + 0.5) * cellXZ,
    sim.u2.y + (f32(iz) + 0.5) * cellXZ
  );
  let gndH = terrainHeight(worldXZ.x, worldXZ.y);
  let worldY = gndH + (f32(iy) + 0.5) * cellY;
  let sx = f32(ix) + sim.u3.x;
  let sz = f32(iz) + sim.u3.y;

  var velXZ = inVelXZ * exp(-dt * select(1.15, 1.48, algo == 0));
  var velY  = inVelY  * exp(-dt * select(1.20, 1.55, algo == 0));
  var heat  = inHeat  * exp(-dt * 0.85);
  var frost = inFrost * exp(-dt * 0.68);

  // TRUE 3D THERMAL BUOYANCY (+Y updraft from fire/lava, -Y cold downdraft from frost!)
  velY += (heat * 13.5 - frost * 5.8) * dt;

  var snow = 0.0;
  if (iy == 0) {
    let idx2D = iz * gXZ + ix;
    snow = sampleSnowPrev(sx, sz, gXZ);
    let sAvg = (sampleSnowPrev(sx - 1.0, sz, gXZ) + sampleSnowPrev(sx + 1.0, sz, gXZ)
              + sampleSnowPrev(sx, sz - 1.0, gXZ) + sampleSnowPrev(sx, sz + 1.0, gXZ)) * 0.25;
    snow = mix(snow, sAvg, min(0.12, dt * 2.5)) * exp(-dt * 0.025);
    let wModeSim = i32(round(sim.u8.x));
    if (wModeSim == 1 || wModeSim == 5) { snow = max(0.0, snow - dt * 0.35); }
    if (wModeSim == 4) { snow = max(0.0, snow - dt * 0.45); }

    let spreadRaw = atomicExchange(&fireSpreadBuf[idx2D], 0u);
    if (spreadRaw > 0u && sim.u3.w > 0.5) {
      heat += min(2.6, f32(spreadRaw) * 0.008) * dt * 3.8;
    }

    let cellBiome = evalBiomeWeights(worldXZ.x, worldXZ.y);
    if (cellBiome.w3 > 0.42 && gndH < -0.28) {
      let lavaStrength = smoothstep(-0.28, -0.82, gndH) * cellBiome.w3;
      heat += lavaStrength * dt * 1.55;
    }
  }

  let emCount = u32(sim.u3.z);
  for (var i = 0u; i < emCount; i = i + 1u) {
    let em = emitters[i];
    if (em.extra.x < 0.5) { continue; }
    let toCellXZ = worldXZ - em.posRadius.xz;
    let distXZ = length(toCellXZ);
    let rad = max(em.posRadius.w, 0.5);
    if (distXZ > rad) { continue; }

    let eType = i32(round(em.dirStrength.w));
    let emY = em.posRadius.y;
    let vRad = select(max(4.5, rad * 0.65), max(16.0, rad * 1.35), eType == 1 || eType == 4);
    let dyEm = abs(worldY - emY);
    if (dyEm > vRad) { continue; }
    let vFall = pow(max(0.0, 1.0 - dyEm / vRad), 0.75);

    let normD = distXZ / rad;
    let falloff = pow(max(0.0, 1.0 - normD), max(0.5, em.elemParams.w)) * vFall;
    let strength = em.dirStrength.z;
    var influence = falloff;

    if (eType == 0) {
      let dir = normalize(em.dirStrength.xy + vec2<f32>(0.0001, 0.0));
      let along = dot(toCellXZ, dir);
      let perp = abs(toCellXZ.x * (-dir.y) + toCellXZ.y * dir.x);
      let halfWidth = 2.0 + max(0.0, along) * em.elemParams.z;
      if (along < -1.2 || perp > halfWidth) { continue; }
      let sideFall = smoothstep(halfWidth, halfWidth * 0.22, perp);
      let lenFall = smoothstep(-1.2, 1.2, along) * smoothstep(rad, rad * 0.14, along);
      influence = sideFall * lenFall * vFall;
      velXZ += dir * strength * influence * dt * 2.8;
      velY  += (em.elemParams.x * 0.45) * influence * dt * 2.4;
    } else if (eType == 1) {
      let dirOut = select(vec2<f32>(1.0, 0.0), toCellXZ / distXZ, distXZ > 0.05);
      let tangent = vec2<f32>(-dirOut.y, dirOut.x);
      let eyeProfile = smoothstep(0.0, 0.20, normD) * pow(max(0.0, 1.0 - normD), 0.78) * vFall;
      let swirl = em.elemParams.z;
      velXZ += (tangent * swirl - dirOut * 0.34) * strength * eyeProfile * dt * 3.2;
      velY  += abs(strength) * (0.55 * (1.0 - normD * 0.65)) * vFall * dt * 2.8;
      influence = max(eyeProfile, falloff * 0.72);
    } else if (eType == 2) {
      let dirOut = select(vec2<f32>(0.0, 0.0), toCellXZ / distXZ, distXZ > 0.05);
      velXZ += dirOut * strength * falloff * dt * 4.5;
      let upSign = select(-0.35, 0.55, strength >= 0.0);
      velY  += abs(strength) * upSign * falloff * dt * 2.8;
    } else if (eType == 3) {
      let objVel = em.dirStrength.xy;
      let spd = length(objVel);
      if (spd > 0.05) {
        let vDir = objVel / spd;
        let perpVec = vec2<f32>(-vDir.y, vDir.x);
        let sideSign = sign(dot(toCellXZ, perpVec));
        let wakeDir = vDir * 0.65 + perpVec * sideSign * 0.90;
        velXZ += wakeDir * (strength * min(spd, 34.0) * 0.16) * falloff * dt * 3.8;
        velY  += min(spd, 24.0) * 0.14 * falloff * dt * 2.2;
      }
    } else if (eType == 4) {
      velY += strength * falloff * dt * 4.2;
      if (algo == 0 && strength < 0.0 && iy <= 1) {
        let dirOut = select(vec2<f32>(0.0, 0.0), toCellXZ / distXZ, distXZ > 0.05);
        velXZ += dirOut * abs(strength) * 0.65 * falloff * dt * 3.6;
      }
    }

    if (em.elemParams.x > 0.0) { heat += em.elemParams.x * influence * dt * 2.6; }
    if (em.elemParams.y > 0.0) { frost += em.elemParams.y * influence * dt * 2.8; }
    if (iy == 0 && em.extra.z > 0.0) { snow = min(1.0, snow + em.extra.z * influence * dt * 1.45); }
    if (em.extra.y == 3.0 || em.extra.y == 8.0) { heat = max(0.0, heat - influence * dt * 5.0); }
  }

  let cancel = min(heat, frost);
  heat -= cancel; frost -= cancel;
  if (iy == 0 && heat > 0.12) { snow = max(0.0, snow - heat * dt * 1.4); }
  if (iy == 0 && velY < 0.0 && algo == 0) { velY *= -0.15; }
  if (iy == gY - 1 && velY > 0.0) { velY *= 0.25; }

  let v3 = vec3<f32>(velXZ.x, velY, velXZ.y);
  let spd3 = length(v3);
  if (spd3 > 68.0) {
    let sc = 68.0 / spd3;
    velXZ *= sc; velY *= sc;
  }

  windNext[idx] = vec4<f32>(velXZ.x, velXZ.y, min(heat, 5.0), min(frost, 5.0));
  liftNext[idx] = vec4<f32>(velY, 0.0, 0.0, 0.0);
  if (iy == 0) { snowNext[iz * gXZ + ix] = clamp(snow, 0.0, 1.0); }
}

// Algo 0 & 1 Main Pass: 3D Semi-Lagrangian Advection + 6-Neighbor Diffusion + Forces (8 storage buffers!)
@compute @workgroup_size(4, 4, 4)
fn cs_wind_sim(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z);
  let gY  = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }

  let dt = min(sim.u0.y, 0.033);
  let cellXZ = sim.u2.w;
  let cellY  = sim.u9.y;
  let algo   = i32(round(sim.u9.z));

  let sx = f32(ix) + sim.u3.x;
  let sy = f32(iy);
  let sz = f32(iz) + sim.u3.y;

  let curW = trilinearWindPrev(sx, sy, sz, gXZ, gY);
  let curVy = trilinearLiftPrev(sx, sy, sz, gXZ, gY);
  let gWind = sim.u1.xy * sim.u1.z;
  let advXZ = curW.xy * 0.55 + gWind * 0.25;
  let bx = sx - (advXZ.x * dt) / cellXZ;
  let by = sy - (curVy * 0.65 * dt) / cellY;
  let bz = sz - (advXZ.y * dt) / cellXZ;

  let advW  = trilinearWindPrev(bx, by, bz, gXZ, gY);
  let advVy = trilinearLiftPrev(bx, by, bz, gXZ, gY);

  // Fast 6-neighbor direct voxel reads (6 loads instead of 48 trilinear loads -> ~7x lower memory bandwidth!)
  let cix = clamp(i32(round(sx)), 0, gXZ - 1);
  let ciz = clamp(i32(round(sz)), 0, gXZ - 1);
  let xm = max(0, cix - 1); let xp = min(gXZ - 1, cix + 1);
  let ym = max(0, iy  - 1); let yp = min(gY  - 1, iy  + 1);
  let zm = max(0, ciz - 1); let zp = min(gXZ - 1, ciz + 1);
  let avgW = (
    windPrev[idx3(xm, iy, ciz, gXZ)] + windPrev[idx3(xp, iy, ciz, gXZ)] +
    windPrev[idx3(cix, ym, ciz, gXZ)] + windPrev[idx3(cix, yp, ciz, gXZ)] +
    windPrev[idx3(cix, iy, zm, gXZ)] + windPrev[idx3(cix, iy, zp, gXZ)]
  ) / 6.0;
  let avgVy = (
    liftPrev[idx3(xm, iy, ciz, gXZ)].x + liftPrev[idx3(xp, iy, ciz, gXZ)].x +
    liftPrev[idx3(cix, ym, ciz, gXZ)].x + liftPrev[idx3(cix, yp, ciz, gXZ)].x +
    liftPrev[idx3(cix, iy, zm, gXZ)].x + liftPrev[idx3(cix, iy, zp, gXZ)].x
  ) / 6.0;

  let diffVelK = select(min(0.14, dt * 3.4), min(0.24, dt * 5.6), algo == 0);
  let velXZ = mix(advW.xy, avgW.xy, diffVelK);
  let velY  = mix(advVy, avgVy, diffVelK);
  let heat  = mix(advW.z, avgW.z, min(0.24, dt * 5.0));
  let frost = mix(advW.w, avgW.w, min(0.20, dt * 4.0));

  applyWind3DForces(ix, iy, iz, gXZ, gY, dt, cellXZ, cellY, algo, velXZ, velY, heat, frost);
}

// Algo 2 Forces Pass: reads MacCormack-advected windNext/liftNext IN-PLACE & injects buoyancy/emitters/snow (6 storage buffers!)
@compute @workgroup_size(4, 4, 4)
fn cs_wind3d_forces_inplace(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z);
  let gY  = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }

  let idx = idx3(ix, iy, iz, gXZ);
  let dt = min(sim.u0.y, 0.033);
  let curW = windNext[idx];
  let curVy = liftNext[idx].x;
  applyWind3DForces(ix, iy, iz, gXZ, gY, dt, sim.u2.w, sim.u9.y, 2, curW.xy, curVy, curW.z, curW.w);
}

// Pass 2 (Algo 1 & 2): 3D Curl / Vorticity Confinement + 3D Divergence Computation (4 storage buffers!)
@compute @workgroup_size(4, 4, 4)
fn cs_wind3d_vort_div(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z);
  let gY  = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }

  let dt = min(sim.u0.y, 0.033);
  let epsVort = sim.u9.w;
  let xm = max(0, ix - 1); let xp = min(gXZ - 1, ix + 1);
  let ym = max(0, iy - 1); let yp = min(gY  - 1, iy + 1);
  let zm = max(0, iz - 1); let zp = min(gXZ - 1, iz + 1);

  let wL = windPrev[idx3(xm, iy, iz, gXZ)]; let wR = windPrev[idx3(xp, iy, iz, gXZ)];
  let wD = windPrev[idx3(ix, ym, iz, gXZ)]; let wU = windPrev[idx3(ix, yp, iz, gXZ)];
  let wB = windPrev[idx3(ix, iy, zm, gXZ)]; let wF = windPrev[idx3(ix, iy, zp, gXZ)];
  let vL = liftPrev[idx3(xm, iy, iz, gXZ)].x; let vR = liftPrev[idx3(xp, iy, iz, gXZ)].x;
  let vD = liftPrev[idx3(ix, ym, iz, gXZ)].x; let vU = liftPrev[idx3(ix, yp, iz, gXZ)].x;
  let vB = liftPrev[idx3(ix, iy, zm, gXZ)].x; let vF = liftPrev[idx3(ix, iy, zp, gXZ)].x;

  let omega = vec3<f32>(
    0.5 * ((wU.y - wD.y) - (vF - vB)),
    0.5 * ((wF.x - wB.x) - (wR.y - wL.y)),
    0.5 * ((vR - vL)     - (wU.x - wD.x))
  );
  let oMag = length(omega);

  let idx = idx3(ix, iy, iz, gXZ);
  var curW = windPrev[idx];
  var curVy = liftPrev[idx].x;
  if (oMag > 0.15 && epsVort > 0.001) {
    let gX = length(vec3<f32>(wR.x, vR, wR.y)) - length(vec3<f32>(wL.x, vL, wL.y));
    let gY_ = length(vec3<f32>(wU.x, vU, wU.y)) - length(vec3<f32>(wD.x, vD, wD.y));
    let gZ = length(vec3<f32>(wF.x, vF, wF.y)) - length(vec3<f32>(wB.x, vB, wB.y));
    let gN = vec3<f32>(gX, gY_, gZ);
    let gLen = length(gN);
    if (gLen > 0.05) {
      let fVort = cross(gN / gLen, omega) * epsVort * dt;
      curW.x += fVort.x;
      curVy  += fVort.y;
      curW.y += fVort.z;
    }
  }

  let vBelow = select(vD, -curVy, iy == 0);
  let div3 = 0.5 * ((wR.x - wL.x) + (vU - vBelow) + (wF.y - wB.y));

  windNext[idx] = curW;
  liftNext[idx] = vec4<f32>(curVy, 0.0, div3, oMag);
}

// Pass 3 (Algo 1 & 2): 3D Jacobi Poisson Pressure Solver (2 storage buffers!)
@compute @workgroup_size(4, 4, 4)
fn cs_wind3d_pressure(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z);
  let gY  = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }

  let idx = idx3(ix, iy, iz, gXZ);
  let cur = liftPrev[idx];
  let xm = max(0, ix - 1); let xp = min(gXZ - 1, ix + 1);
  let ym = max(0, iy - 1); let yp = min(gY  - 1, iy + 1);
  let zm = max(0, iz - 1); let zp = min(gXZ - 1, iz + 1);

  let pL = liftPrev[idx3(xm, iy, iz, gXZ)].y;
  let pR = liftPrev[idx3(xp, iy, iz, gXZ)].y;
  let pD = select(liftPrev[idx3(ix, ym, iz, gXZ)].y, cur.y, iy == 0);
  let pU = select(liftPrev[idx3(ix, yp, iz, gXZ)].y, 0.0,   iy == gY - 1);
  let pB = liftPrev[idx3(ix, iy, zm, gXZ)].y;
  let pF = liftPrev[idx3(ix, iy, zp, gXZ)].y;

  let pNew = (pL + pR + pD + pU + pB + pF - cur.z) / 6.0;
  liftNext[idx] = vec4<f32>(cur.x, pNew, cur.z, cur.w);
}

// Pass 4 (Algo 1 & 2): Subtract 3D Pressure Gradient -> Divergence-Free 3D Flow (4 storage buffers!)
@compute @workgroup_size(4, 4, 4)
fn cs_wind3d_project(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z);
  let gY  = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }

  let idx = idx3(ix, iy, iz, gXZ);
  var curW = windPrev[idx];
  let curL = liftPrev[idx];
  let xm = max(0, ix - 1); let xp = min(gXZ - 1, ix + 1);
  let ym = max(0, iy - 1); let yp = min(gY  - 1, iy + 1);
  let zm = max(0, iz - 1); let zp = min(gXZ - 1, iz + 1);

  let pL = liftPrev[idx3(xm, iy, iz, gXZ)].y;
  let pR = liftPrev[idx3(xp, iy, iz, gXZ)].y;
  let pD = select(liftPrev[idx3(ix, ym, iz, gXZ)].y, curL.y, iy == 0);
  let pU = select(liftPrev[idx3(ix, yp, iz, gXZ)].y, 0.0,    iy == gY - 1);
  let pB = liftPrev[idx3(ix, iy, zm, gXZ)].y;
  let pF = liftPrev[idx3(ix, iy, zp, gXZ)].y;

  curW.x -= 0.5 * (pR - pL);
  curW.y -= 0.5 * (pF - pB);
  var vy = curL.x - 0.5 * (pU - pD);
  if (iy == 0 && vy < 0.0) { vy = 0.0; }

  let v3 = vec3<f32>(curW.x, vy, curW.y);
  let spd3 = length(v3);
  if (spd3 > 68.0) {
    let sc = 68.0 / spd3;
    curW.x *= sc; curW.y *= sc; vy *= sc;
  }

  windNext[idx] = curW;
  liftNext[idx] = vec4<f32>(vy, curL.y, curL.z, curL.w);
}
`;

  // Separate compact MacCormack 2nd-Order BFECC Advection Module (strictly 4 & 6 storage buffers!)
  const WIND_MC_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read> windSrc: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> liftSrc: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> windDst: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> liftDst: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read> windHat: array<vec4<f32>>;
@group(0) @binding(6) var<storage, read> liftHat: array<vec4<f32>>;

fn idx3m(x: i32, y: i32, z: i32, gXZ: i32) -> i32 {
  return (y * gXZ + z) * gXZ + x;
}
fn sampleSrcW(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> vec4<f32> {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return vec4<f32>(0.0); }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = windSrc[idx3m(x0, y0, z0, gXZ)]; let c100 = windSrc[idx3m(x1, y0, z0, gXZ)];
  let c010 = windSrc[idx3m(x0, y1, z0, gXZ)]; let c110 = windSrc[idx3m(x1, y1, z0, gXZ)];
  let c001 = windSrc[idx3m(x0, y0, z1, gXZ)]; let c101 = windSrc[idx3m(x1, y0, z1, gXZ)];
  let c011 = windSrc[idx3m(x0, y1, z1, gXZ)]; let c111 = windSrc[idx3m(x1, y1, z1, gXZ)];
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}
fn sampleSrcL(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> f32 {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return 0.0; }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = liftSrc[idx3m(x0, y0, z0, gXZ)].x; let c100 = liftSrc[idx3m(x1, y0, z0, gXZ)].x;
  let c010 = liftSrc[idx3m(x0, y1, z0, gXZ)].x; let c110 = liftSrc[idx3m(x1, y1, z0, gXZ)].x;
  let c001 = liftSrc[idx3m(x0, y0, z1, gXZ)].x; let c101 = liftSrc[idx3m(x1, y0, z1, gXZ)].x;
  let c011 = liftSrc[idx3m(x0, y1, z1, gXZ)].x; let c111 = liftSrc[idx3m(x1, y1, z1, gXZ)].x;
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}
fn sampleHatW(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> vec4<f32> {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return vec4<f32>(0.0); }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = windHat[idx3m(x0, y0, z0, gXZ)]; let c100 = windHat[idx3m(x1, y0, z0, gXZ)];
  let c010 = windHat[idx3m(x0, y1, z0, gXZ)]; let c110 = windHat[idx3m(x1, y1, z0, gXZ)];
  let c001 = windHat[idx3m(x0, y0, z1, gXZ)]; let c101 = windHat[idx3m(x1, y0, z1, gXZ)];
  let c011 = windHat[idx3m(x0, y1, z1, gXZ)]; let c111 = windHat[idx3m(x1, y1, z1, gXZ)];
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}
fn sampleHatL(fx: f32, fy: f32, fz: f32, gXZ: i32, gY: i32) -> f32 {
  let maxXZ = f32(gXZ - 1);
  if (fx < 0.0 || fz < 0.0 || fx > maxXZ || fz > maxXZ) { return 0.0; }
  let cy = clamp(fy, 0.0, f32(gY - 1));
  let x0 = i32(floor(fx)); let y0 = i32(floor(cy)); let z0 = i32(floor(fz));
  let x1 = min(x0 + 1, gXZ - 1); let y1 = min(y0 + 1, gY - 1); let z1 = min(z0 + 1, gXZ - 1);
  let tx = fx - f32(x0); let ty = cy - f32(y0); let tz = fz - f32(z0);
  let c000 = liftHat[idx3m(x0, y0, z0, gXZ)].x; let c100 = liftHat[idx3m(x1, y0, z0, gXZ)].x;
  let c010 = liftHat[idx3m(x0, y1, z0, gXZ)].x; let c110 = liftHat[idx3m(x1, y1, z0, gXZ)].x;
  let c001 = liftHat[idx3m(x0, y0, z1, gXZ)].x; let c101 = liftHat[idx3m(x1, y0, z1, gXZ)].x;
  let c011 = liftHat[idx3m(x0, y1, z1, gXZ)].x; let c111 = liftHat[idx3m(x1, y1, z1, gXZ)].x;
  return mix(mix(mix(c000, c100, tx), mix(c010, c110, tx), ty), mix(mix(c001, c101, tx), mix(c011, c111, tx), ty), tz);
}

// MacCormack Step 1 (4 storage buffers): Forward Semi-Lagrangian into Aux
@compute @workgroup_size(4, 4, 4)
fn cs_mc_fwd(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z); let gY = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }
  let dt = min(sim.u0.y, 0.033);
  let sx = f32(ix) + sim.u3.x; let sy = f32(iy); let sz = f32(iz) + sim.u3.y;
  let curW = sampleSrcW(sx, sy, sz, gXZ, gY);
  let curVy = sampleSrcL(sx, sy, sz, gXZ, gY);
  let advXZ = curW.xy * 0.55 + sim.u1.xy * sim.u1.z * 0.25;
  let bx = sx - (advXZ.x * dt) / sim.u2.w;
  let by = sy - (curVy * 0.65 * dt) / sim.u9.y;
  let bz = sz - (advXZ.y * dt) / sim.u2.w;
  let idx = idx3m(ix, iy, iz, gXZ);
  windDst[idx] = sampleSrcW(bx, by, bz, gXZ, gY);
  liftDst[idx] = vec4<f32>(sampleSrcL(bx, by, bz, gXZ, gY), 0.0, 0.0, 0.0);
}

// MacCormack Step 2 (6 storage buffers): Backward Error Correction + BFECC Min/Max Clamp into B!
@compute @workgroup_size(4, 4, 4)
fn cs_mc_corr(@builtin(global_invocation_id) gid: vec3<u32>) {
  let gXZ = i32(sim.u2.z); let gY = i32(sim.u9.x);
  let ix = i32(gid.x); let iy = i32(gid.y); let iz = i32(gid.z);
  if (ix >= gXZ || iy >= gY || iz >= gXZ) { return; }
  let dt = min(sim.u0.y, 0.033);
  let sx = f32(ix) + sim.u3.x; let sy = f32(iy); let sz = f32(iz) + sim.u3.y;
  let curW = sampleSrcW(sx, sy, sz, gXZ, gY);
  let curVy = sampleSrcL(sx, sy, sz, gXZ, gY);
  let advXZ = curW.xy * 0.55 + sim.u1.xy * sim.u1.z * 0.25;
  let bx = sx - (advXZ.x * dt) / sim.u2.w;
  let by = sy - (curVy * 0.65 * dt) / sim.u9.y;
  let bz = sz - (advXZ.y * dt) / sim.u2.w;
  let fwdX = f32(ix) + (advXZ.x * dt) / sim.u2.w;
  let fwdY = f32(iy) + (curVy * 0.65 * dt) / sim.u9.y;
  let fwdZ = f32(iz) + (advXZ.y * dt) / sim.u2.w;

  let idx = idx3m(ix, iy, iz, gXZ);
  let hatW = windHat[idx]; let hatVy = liftHat[idx].x;
  let corrW  = hatW  + 0.5 * (curW  - sampleHatW(fwdX, fwdY, fwdZ, gXZ, gY));
  let corrVy = hatVy + 0.5 * (curVy - sampleHatL(fwdX, fwdY, fwdZ, gXZ, gY));

  // Fast direct 6-neighbor BFECC clamp (6 loads instead of 48 trilinear loads!)
  let bix = clamp(i32(round(bx)), 0, gXZ - 1);
  let biy = clamp(i32(round(by)), 0, gY  - 1);
  let biz = clamp(i32(round(bz)), 0, gXZ - 1);
  let xm = max(0, bix - 1); let xp = min(gXZ - 1, bix + 1);
  let ym = max(0, biy - 1); let yp = min(gY  - 1, biy + 1);
  let zm = max(0, biz - 1); let zp = min(gXZ - 1, biz + 1);

  let nL = windSrc[idx3m(xm, biy, biz, gXZ)]; let nR = windSrc[idx3m(xp, biy, biz, gXZ)];
  let nD = windSrc[idx3m(bix, ym, biz, gXZ)]; let nU = windSrc[idx3m(bix, yp, biz, gXZ)];
  let nB = windSrc[idx3m(bix, biy, zm, gXZ)]; let nF = windSrc[idx3m(bix, biy, zp, gXZ)];
  let loW = min(hatW, min(min(nL, nR), min(min(nD, nU), min(nB, nF))));
  let hiW = max(hatW, max(max(nL, nR), max(max(nD, nU), max(nB, nF))));

  let vL = liftSrc[idx3m(xm, biy, biz, gXZ)].x; let vR = liftSrc[idx3m(xp, biy, biz, gXZ)].x;
  let vD = liftSrc[idx3m(bix, ym, biz, gXZ)].x; let vU = liftSrc[idx3m(bix, yp, biz, gXZ)].x;
  let vB = liftSrc[idx3m(bix, biy, zm, gXZ)].x; let vF = liftSrc[idx3m(bix, biy, zp, gXZ)].x;
  let loV = min(hatVy, min(min(vL, vR), min(min(vD, vU), min(vB, vF))));
  let hiV = max(hatVy, max(max(vL, vR), max(max(vD, vU), max(vB, vF))));

  windDst[idx] = clamp(corrW, loW, hiW);
  liftDst[idx] = vec4<f32>(clamp(corrVy, loV, hiV), 0.0, 0.0, 0.0);
}
`;

  // ===================== 2. Compute Shader: GPU Vegetation Physics & Lifecycle =====================
  const VEG_SIM_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read> windField: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> veg: array<VegInstance>;
@group(0) @binding(3) var<storage, read_write> fireSpreadBuf: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> statsBuf: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(6) var<storage, read_write> logs: array<LogBody>;
@group(0) @binding(7) var<storage, read> actions: array<ActionEvent>;
@group(0) @binding(8) var<storage, read> assetTable: array<AssetPhys>;

fn vegPcg(input: u32) -> f32 {
  var st = input * 747796405u + 2891336453u;
  var w = ((st >> ((st >> 28u) + 4u)) ^ st) * 277803737u;
  return f32((w >> 22u) ^ w) / 4294967295.0;
}

fn spawnDebrisParticle(pos: vec3<f32>, vel: vec3<f32>, size: f32, life: f32, col: vec3<f32>, kind: f32) {
  let slot = 24576u + (atomicAdd(&statsBuf[4], 1u) % 4096u);
  particles[slot] = Particle(
    vec4<f32>(pos, life),
    vec4<f32>(vel, size),
    vec4<f32>(col, kind)
  );
}

fn spawnTreeWoodLogs(basePos: vec3<f32>, fallDir: vec2<f32>, sp: i32, scale: f32, idx: u32, time: f32, initBurn: f32, initFrost: f32) {
  let ap = assetTable[u32(clamp(sp, 0, 31))];
  let segCount = max(1u, u32(round(ap.p2.x)));
  let baseRad = max(0.12, ap.p2.y) * scale;
  let perp = vec2<f32>(-fallDir.y, fallDir.x);
  let baseYaw = atan2(perp.x, perp.y);
  let tick = u32(time * 60.0);

  for (var k = 0u; k < segCount; k = k + 1u) {
    let slot = atomicAdd(&statsBuf[5], 1u) % 512u;
    let s0 = (idx * 31u) ^ (k * 97u) ^ (tick * 13u);
    let r1 = vegPcg(s0 + 1u);
    let r2 = vegPcg(s0 + 2u);
    let r3 = vegPcg(s0 + 3u);

    let hOff = (0.55 + f32(k) * 1.15) * scale;
    let fwdOff = (0.45 + f32(k) * 0.72) * scale;
    let sideOff = (r1 - 0.5) * 0.65;
    let lPos = vec3<f32>(
      basePos.x + fallDir.x * fwdOff + perp.x * sideOff,
      basePos.y + hOff,
      basePos.z + fallDir.y * fwdOff + perp.y * sideOff
    );
    let pushSpd = (2.2 + f32(k) * 0.95 + r2 * 1.4);
    let lVel = vec3<f32>(
      fallDir.x * pushSpd + perp.x * (r1 - 0.5) * 2.0,
      1.8 + r3 * 1.8 + f32(k) * 0.45,
      fallDir.y * pushSpd + perp.y * (r1 - 0.5) * 2.0
    );
    let rad = baseRad * (1.0 - f32(k) * 0.11);
    let maxL = 12.0 + r2 * 4.0;
    let yaw = baseYaw + (r3 - 0.5) * 0.65;

    logs[slot] = LogBody(
      vec4<f32>(lPos, maxL),
      vec4<f32>(lVel, rad),
      vec4<f32>(yaw, r1 * 6.2831853, (r2 - 0.5) * 4.5, (r3 - 0.5) * 0.6),
      vec4<f32>(f32(sp), initBurn, initFrost, maxL)
    );
  }
}

struct SpeciesPhys {
  stiffness: f32,
  damping: f32,
  drag: f32,
  maxBend: f32,
  burnMult: f32,
  spreadWeight: u32,
  maxWindLoad: f32,
  flags: u32, // bit0=isTree, bit1=dropsLogs, bit2=isGrass
};

// O(1) GPU Storage Buffer Lookup — ZERO switch branching, 100% driven by plugins/veg-assets.js!
fn getSpeciesPhys(sp: i32) -> SpeciesPhys {
  let row = assetTable[u32(clamp(sp, 0, 31))];
  return SpeciesPhys(
    row.p0.x, row.p0.y, row.p0.z, row.p0.w,
    row.p1.x, u32(round(row.p1.y)), row.p1.z, u32(round(row.p1.w))
  );
}

fn sampleWindField(worldXZ: vec2<f32>) -> vec4<f32> {
  let gSize = sim.u2.z;
  let cellSize = sim.u2.w;
  let local = (worldXZ - sim.u2.xy) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return vec4<f32>(0.0);
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let tx = local.x - f32(x0);
  let tz = local.y - f32(z0);
  let gs = i32(gSize);
  let layerOff = gs * gs;
  // Blend ground layer (iy=0) and canopy layer (iy=1) so trees feel both ground downwash & canopy gusts!
  let c00 = mix(windField[z0 * gs + x0], windField[layerOff + z0 * gs + x0], 0.35);
  let c10 = mix(windField[z0 * gs + x0 + 1], windField[layerOff + z0 * gs + x0 + 1], 0.35);
  let c01 = mix(windField[(z0 + 1) * gs + x0], windField[layerOff + (z0 + 1) * gs + x0], 0.35);
  let c11 = mix(windField[(z0 + 1) * gs + x0 + 1], windField[layerOff + (z0 + 1) * gs + x0 + 1], 0.35);
  return mix(mix(c00, c10, tx), mix(c01, c11, tx), tz);
}

@compute @workgroup_size(256)
fn cs_veg_sim(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let maxCap = u32(sim.u5.w);
  if (idx >= maxCap) { return; }

  var inst = veg[idx];
  if (inst.base.w <= 0.001) { return; } // Empty or removed slot

  let dt = min(sim.u0.y, 0.033);
  let time = sim.u0.x;
  let posXZ = inst.base.xz;

  let sp = i32(round(inst.params.y));

  // Niagara-Style Concurrent GPU ActionChannel (up to 64 spatial events per frame — zero overwrites!)
  // 1 = Remove vegetation, 2 = Nature Bloom local, 3 = Global Heal All, 4 = Basic Attack / Meteor / Boss Smash
  let actionCount = min(u32(round(sim.u6.w)), 64u);
  for (var ai = 0u; ai < actionCount; ai = ai + 1u) {
    let act = actions[ai];
    let brushAction = i32(round(act.p0.w));
    if (brushAction == 1) {
      let dBrush = length(posXZ - act.p0.xy);
      if (dBrush <= act.p0.z) {
        inst.base.w = 0.0;
        veg[idx] = inst;
        return;
      }
    } else if (brushAction == 2) {
      let dBrush = length(posXZ - act.p0.xy);
      if (dBrush <= act.p0.z) {
        inst.status.w = 0.0; // instant thaw
        if (inst.status.x > 5.5 && inst.status.x < 6.5) {
          // Bald burned tree -> sprout fresh green foliage directly onto existing standing trunk (state 7.0)!
          inst.status.x = 7.0;
          inst.status.y = 0.0;
          inst.status.z = 1.0;
        } else if (inst.status.x > 0.5 && (inst.status.x < 3.5 || (inst.status.x > 4.5 && inst.status.x < 5.5))) {
          inst.status.x = 4.0;
          inst.status.y = 0.0;
          inst.status.z = 0.0;
        } else if (inst.status.x < 0.5) {
          inst.status.y = 0.0;
          inst.status.z = 0.0;
        }
      }
    } else if (brushAction == 3) {
      inst.status.w = 0.0;
      if (inst.status.x > 5.5 && inst.status.x < 6.5) {
        inst.status.x = 7.0;
        inst.status.y = 0.0;
        inst.status.z = 1.0;
      } else if (inst.status.x > 0.5 && (inst.status.x < 3.5 || (inst.status.x > 4.5 && inst.status.x < 5.5))) {
        inst.status.x = 4.0;
        inst.status.y = 0.0;
        inst.status.z = 0.0;
      } else {
        inst.status.y = 0.0;
        inst.status.z = 0.0;
      }
    } else if (brushAction == 4) {
      // 🗡️ Basic / Charged Attack / Projectile / Meteor / Boss Smash:
      // Nature Enchant (atkEnch == 4) also revives dead/scorched/bald vegetation right on the spot!
      let atkEnchPre = i32(round(act.p2.x));
      let canHit = inst.status.x < 1.5 || (inst.status.x > 3.5 && inst.status.x < 4.5) || inst.status.x > 5.5 || (atkEnchPre == 4);
      if (canHit) {
        let toVeg = posXZ - act.p0.xy;
        let dAtk = length(toVeg);
        let edgeNoise = (inst.params.z - 0.5) * 0.28 + (valueNoise2(posXZ * 0.55) - 0.5) * 0.24;
        let effRad = act.p0.z * select(1.0 + edgeNoise * 0.45, 1.0 + edgeNoise, sp == 0);
        if (dAtk <= effRad) {
          let atkDir = normalize(act.p1.xy + vec2<f32>(0.0001, 0.0));
          let cosA = select(1.0, dot(toVeg / dAtk, atkDir), dAtk > 0.35);
          let rimAngleJitter = select(0.0, (inst.params.z - 0.5) * 0.16, sp == 0);
          if (cosA >= act.p1.z + rimAngleJitter || dAtk <= 1.6) {
            let dmgScale = max(0.15, act.p1.w);
            let atkEnch = atkEnchPre; // 0=none, 1=fire, 2=ice, 3=wind, 4=nature, 5=lightning
          let radDir = select(atkDir, toVeg / dAtk, dAtk > 0.25);
          let fallDir = normalize(atkDir * 0.65 + radDir * 0.35);
          let perpD = vec2<f32>(-fallDir.y, fallDir.x);
          let tick = u32(time * 120.0);
          let hBiome = evalBiomeWeights(posXZ.x, posXZ.y);

          // 🌿 Nature Enchant: revives bald trees via Standing-Trunk Canopy Sprouting (state 7) & dead stumps via regrow (state 4)!
          if (atkEnch == 4 && inst.status.x > 0.5 && (inst.status.x < 3.5 || (inst.status.x > 5.5 && inst.status.x < 6.5))) {
            let nextS = select(4.0, 7.0, inst.status.x > 5.5 && inst.status.x < 6.5);
            let nextB = select(0.0, 1.0, nextS > 6.5);
            inst.status = vec4<f32>(nextS, 0.0, nextB, 0.0);
            inst.motion.z += fallDir.x * 5.0;
            inst.motion.w += fallDir.y * 5.0;
            if (sp > 0 || (idx & 3u) == 0u) {
              let h0 = (idx * 37u) ^ (tick * 23u);
              let r1 = vegPcg(h0 + 1u);
              let r2 = vegPcg(h0 + 2u);
              let gVel = vec3<f32>((r1 - 0.5) * 3.0, 3.2 + r2 * 4.0, (r2 - 0.5) * 3.0);
              let gCol = mix(vec3<f32>(0.24, 0.98, 0.50), vec3<f32>(0.88, 1.0, 0.38), r1);
              spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, select(0.5, 2.2, sp > 0), 0.0), gVel, 0.14 + r2 * 0.08, 1.2 + r1, gCol, 5.0);
            }
          } else if (inst.status.x < 1.5 || (inst.status.x > 3.5 && inst.status.x < 4.5) || inst.status.x > 5.5) {
            // ⚡ Wind Enchant: dramatic gale whip + bright cyan wind streaks on every struck plant!
            if (atkEnch == 3) {
              inst.motion.z += fallDir.x * 18.0;
              inst.motion.w += fallDir.y * 18.0;
              if (sp > 0 || (idx & 3u) == 0u) {
                let h0 = (idx * 53u) ^ (tick * 29u);
                let r1 = vegPcg(h0 + 1u);
                let wVel = vec3<f32>(fallDir.x * (16.0 + r1 * 10.0), 1.5 + r1 * 2.5, fallDir.y * (16.0 + r1 * 10.0));
                spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, select(0.5, 2.4, sp > 0), 0.0), wVel, 0.09 + r1 * 0.06, 0.55 + r1 * 0.35, vec3<f32>(0.55, 0.98, 1.0), 3.0);
              }
            }
            // Also if Nature Enchant hits living green plants, burst vibrant healing petals & thaw frost!
            if (atkEnch == 4) {
              inst.status.w = 0.0;
              if (sp > 0 || (idx & 7u) == 0u) {
                let h0 = (idx * 41u) ^ (tick * 19u);
                let r1 = vegPcg(h0 + 1u);
                let gVel = vec3<f32>(fallDir.x * 3.0 + (r1 - 0.5) * 3.0, 3.8 + r1 * 3.0, fallDir.y * 3.0);
                spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, select(0.4, 2.0, sp > 0), 0.0), gVel, 0.13, 1.0 + r1, vec3<f32>(0.36, 1.0, 0.56), 5.0);
              }
            }
            // For grass near the ragged outer rim, leave organic half-cut stubble on ~38% of tufts!
            let nearRimGrass = (sp == 0) && (dAtk > effRad * 0.78) && (inst.params.z > 0.62) && (inst.base.w > 0.48);
            if (nearRimGrass) {
              inst.base.w *= 0.54;
              inst.motion.z += fallDir.x * 9.5;
              inst.motion.w += fallDir.y * 9.5;
              let h0 = (idx * 29u) ^ (tick * 17u);
              let r1 = vegPcg(h0 + 1u);
              let r2 = vegPcg(h0 + 2u);
              let pVel = vec3<f32>(fallDir.x * 3.8 + perpD.x * (r1 - 0.5) * 3.5, 3.2 + r2 * 2.5, fallDir.y * 3.8 + perpD.y * (r1 - 0.5) * 3.5);
              let gCol = mix(vec3<f32>(0.34, 0.70, 0.18), vec3<f32>(0.84, 0.72, 0.30), hBiome.w1);
              spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, 0.45, 0.0), pVel, 0.08, 1.1 + r1, gCol, 4.0);
            } else {
              var hitDmg = 1.05; // sp == 0 (Grass): 1-hit clean cut!
              if (sp == 4) { hitDmg = 0.36 * dmgScale; }
              else if (sp == 3) { hitDmg = 0.34 * dmgScale; }
              else if (sp == 5) { hitDmg = 0.35 * dmgScale; }
              else if (sp == 6) { hitDmg = 0.30 * dmgScale; }
              else if (sp == 7) { hitDmg = 0.32 * dmgScale; }
              else if (sp == 1) { hitDmg = 0.26 * dmgScale; }
              else if (sp == 2) { hitDmg = 0.21 * dmgScale; }
              // Frozen brittle trees take bonus shatter damage!
              if (inst.status.w > 0.5 && atkEnch == 2) { hitDmg *= 1.45; }

              var felledNow = false;
              if (inst.status.x > 3.5 && inst.status.x < 4.5) {
                felledNow = true;
              } else if (inst.status.x > 5.5) {
                // Bald burned charred tree (state == 6.0): brittle charred trunk takes 1.35x chop damage!
                let nextDmg = inst.status.y + hitDmg * 1.35;
                if (nextDmg >= 1.0) {
                  felledNow = true;
                } else {
                  inst.status.y = nextDmg;
                  inst.motion.z += fallDir.x * 6.5;
                  inst.motion.w += fallDir.y * 6.5;
                }
              } else if (inst.status.x > 0.5) {
                inst.status.z += hitDmg * 1.25;
                if (inst.status.z >= 1.0 || sp == 0) {
                  felledNow = true;
                } else {
                  inst.motion.z += fallDir.x * 7.5;
                  inst.motion.w += fallDir.y * 7.5;
                }
              } else {
                let nextDmg = inst.status.y + hitDmg;
                if (nextDmg >= 1.0) {
                  felledNow = true;
                } else {
                  inst.status.y = nextDmg;
                  let imp = select(5.2, 8.2, sp == 4 || sp == 3 || sp == 7);
                  inst.motion.z += fallDir.x * imp;
                  inst.motion.w += fallDir.y * imp;
                  inst.status.w = max(0.0, inst.status.w - 0.35);
                  // Apply weapon enchantment on surviving hit vegetation!
                  if (atkEnch == 1 && inst.status.w < 0.2) {
                    inst.status.x = 1.0;
                    inst.status.y = 0.0;
                    inst.status.z = max(inst.status.z, 0.32);
                  } else if (atkEnch == 2) {
                    inst.status.w = 1.38;
                    inst.status.z = 0.0;
                  }
                }
              }

              if (sp == 0) {
                for (var k = 0u; k < 3u; k = k + 1u) {
                  let h0 = (idx * 29u) ^ (k * 101u) ^ (tick * 17u);
                  let r1 = vegPcg(h0 + 1u);
                  let r2 = vegPcg(h0 + 2u);
                  let r3 = vegPcg(h0 + 3u);
                  let pPos = inst.base.xyz + vec3<f32>((r1 - 0.5) * 0.45, 0.25 + r2 * 0.55, (r3 - 0.5) * 0.45);
                  let spdH = 2.8 + r1 * 4.5;
                  let pVel = vec3<f32>(
                    fallDir.x * spdH + perpD.x * (r2 - 0.5) * 4.6,
                    3.6 + r3 * 4.2,
                    fallDir.y * spdH + perpD.y * (r2 - 0.5) * 4.6
                  );
                  var grassCol = mix(vec3<f32>(0.28, 0.68, 0.16), vec3<f32>(0.68, 0.86, 0.26), r2);
                  grassCol = mix(grassCol, vec3<f32>(0.84, 0.70, 0.32), hBiome.w1 * 0.85);
                  grassCol = mix(grassCol, vec3<f32>(0.82, 0.92, 0.98), hBiome.w2 * 0.85);
                  grassCol = mix(grassCol, vec3<f32>(0.18, 0.86, 0.46), hBiome.w4 * 0.65);
                  if (atkEnch == 1) { grassCol = vec3<f32>(1.0, 0.45, 0.10); }
                  else if (atkEnch == 2) { grassCol = vec3<f32>(0.55, 0.92, 1.0); }
                  spawnDebrisParticle(pPos, pVel, 0.085 + r1 * 0.065, 1.3 + r3 * 1.4, grassCol, 4.0);
                }
              } else {
                let isBald = inst.status.x > 5.5;
                let isSnowTree = !isBald && (hBiome.w2 > 0.35 || sim.u8.x == 2.0) && (sp == 1 || sp == 2 || sp == 3 || sp == 4);
                let burstN = select(select(5u, 11u, felledNow), select(10u, 16u, felledNow), isSnowTree);
                for (var k = 0u; k < burstN; k = k + 1u) {
                  let h0 = (idx * 43u) ^ (k * 131u) ^ (tick * 19u);
                  let r1 = vegPcg(h0 + 1u);
                  let r2 = vegPcg(h0 + 2u);
                  let r3 = vegPcg(h0 + 3u);

                  var spawnH = 0.55 + r2 * 1.2;
                  var dCol = vec3<f32>(0.68, 0.46, 0.24);
                  var dSize = 0.10 + r1 * 0.08;
                  var pVel = vec3<f32>(
                    fallDir.x * (2.6 + r1 * 4.8) + perpD.x * (r2 - 0.5) * 5.2,
                    3.2 + r3 * 4.2,
                    fallDir.y * (2.6 + r1 * 4.8) + perpD.y * (r2 - 0.5) * 5.2
                  );

                  if (isSnowTree && k >= 2u) {
                    spawnH = 1.8 + r2 * 3.8;
                    dCol = mix(vec3<f32>(0.90, 0.96, 1.0), vec3<f32>(0.62, 0.88, 1.0), r3 * 0.5);
                    dSize = 0.13 + r1 * 0.11;
                    pVel = vec3<f32>((r1 - 0.5) * 4.5 + fallDir.x * 2.2, 1.2 + r3 * 2.8, (r2 - 0.5) * 4.5 + fallDir.y * 2.2);
                  } else if (isBald || hBiome.w3 > 0.35 || sp == 6) {
                    spawnH = 0.6 + r2 * 3.2;
                    dCol = select(vec3<f32>(0.18, 0.15, 0.14), vec3<f32>(1.0, 0.48, 0.10), r3 > 0.48);
                  } else if (sp == 5 || hBiome.w1 > 0.40) {
                    spawnH = 0.5 + r2 * 2.4;
                    dCol = select(vec3<f32>(0.88, 0.72, 0.42), vec3<f32>(0.32, 0.68, 0.28), sp == 5 && r3 > 0.35);
                  } else if (hBiome.w4 > 0.40) {
                    spawnH = select(0.6 + r2 * 1.1, 2.0 + r2 * 3.8, k >= 3u);
                    dCol = select(vec3<f32>(0.55, 0.38, 0.20), mix(vec3<f32>(0.16, 0.76, 0.36), vec3<f32>(0.35, 1.0, 0.78), r3), k >= 3u);
                  } else {
                    let isLeaf = (sp == 4) || (k >= 3u);
                    spawnH = select(0.55 + r2 * 0.95, select(1.8 + r2 * 3.4, 0.45 + r2 * 0.9, sp == 4), isLeaf);
                    let chipCol = select(vec3<f32>(0.68, 0.46, 0.24), vec3<f32>(0.84, 0.82, 0.76), sp == 3);
                    let leafCol = mix(vec3<f32>(0.22, 0.56, 0.18), vec3<f32>(0.48, 0.74, 0.24), r2);
                    dCol = select(chipCol, leafCol, isLeaf);
                  }
                  if (atkEnch == 1 && k < 3u) { dCol = vec3<f32>(1.0, 0.45, 0.08); }
                  else if (atkEnch == 2 && k < 3u) { dCol = vec3<f32>(0.58, 0.94, 1.0); }

                  let pPos = inst.base.xyz + vec3<f32>((r1 - 0.5) * 1.4, spawnH, (r3 - 0.5) * 1.4);
                  spawnDebrisParticle(pPos, pVel, dSize, 1.6 + r3 * 1.8, dCol, 5.0);
                }
              }

              if (felledNow) {
                if (sp == 1 || sp == 2 || sp == 3 || sp == 6 || sp == 7) {
                  // 🪵 Felled tree (including bald burned & frozen trees!) -> splits into physical 3D rolling wood logs!
                  let isBaldOrChar = (inst.status.x > 5.5) || (inst.status.z >= 0.45);
                  let logSp = select(sp, 6, isBaldOrChar); // Bald/charred trees drop charred dark logs!
                  let initBurn = select(inst.status.z, 1.0, inst.status.x > 5.5);
                  spawnTreeWoodLogs(inst.base.xyz, fallDir, logSp, inst.base.w, idx, time, initBurn, inst.status.w);
                  inst.status.x = 3.0;
                  inst.status.y = 0.0;
                  inst.status.z = 0.0;
                  inst.status.w = 0.0;
                  inst.motion = vec4<f32>(0.0);
                } else {
                  inst.status.x = 5.0;
                  inst.status.y = 0.0;
                  inst.status.w = 0.0;
                  inst.motion = vec4<f32>(fallDir.x * 1.35, fallDir.y * 1.35, 0.0, 0.0);
                }
              }
            }
          }
        }
      }
    }
  }
  }

  let phys = getSpeciesPhys(sp);
  let isTree = (phys.flags & 1u) != 0u;
  let dropsLogs = (phys.flags & 2u) != 0u;
  let burnDur = max(1.0, sim.u5.x * phys.burnMult);
  let regrowDur = max(2.0, sim.u5.y);
  let freezeDur = max(2.0, sim.u5.z);
  let weatherMode = i32(round(sim.u8.x)); // 0=clear, 1=rain, 2=snow, 3=freeze, 4=burn, 5=thunderstorm
  let isRainW = (weatherMode == 1 || weatherMode == 5);

  // Sample Global + Local Wind & Element Field + Global Weather Mode modifiers!
  let gWind = evalGlobalWind(posXZ, time, sim.u1.xy, sim.u1.z, sim.u1.w);
  let lField = sampleWindField(posXZ);
  let totalWind = gWind + lField.xy;
  var cellHeat = lField.z;
  var cellFrost = lField.w;

  if (weatherMode == 4) {
    // 🔥 Global Burn / Inferno Mode: ambient heat ignites flammable trees & grass!
    cellHeat += 0.58;
  } else if (weatherMode == 3) {
    // 🧊 Global Deep Freeze Mode: freezes vegetation solid!
    cellFrost += 0.42;
  } else if (isRainW) {
    // 🌧️/⛈️ Rain & Thunderstorm Mode: suppresses ordinary heat (lightning strikes > 1.8 still scorch!)
    cellHeat *= 0.35;
  } else if (weatherMode == 2) {
    // 🌨️ Global Snowfall Mode: dampens fire & gently chills
    cellHeat *= 0.45;
  }

  var state = inst.status.x; // 0=normal, 1=burning, 2=crumble, 3=dead, 4=regrow, 5=cut, 6=bald burned tree!
  var timer = inst.status.y;
  var burnAmt = inst.status.z;
  var frostAmt = inst.status.w;

  // --- Rain / Thunderstorm Extinguishing & Recovery ---
  if (isRainW) {
    if (state > 0.5 && state < 1.5) {
      burnAmt -= dt * 0.9;
      if (burnAmt <= 0.12) { state = 0.0; timer = 0.0; burnAmt = 0.0; }
    }
    frostAmt = max(0.0, frostAmt - dt * 0.55);
  }

  // --- Frost / Ice Mechanics ---
  if (cellFrost > 0.28 && (state < 1.5 || (state > 3.5 && state < 4.5) || state > 5.5)) {
    if (state > 0.5 && state < 1.5) {
      state = 0.0;
      timer = 0.0;
    }
    burnAmt = max(0.0, burnAmt - dt * 2.5);
    frostAmt = min(1.45, frostAmt + cellFrost * dt * select(2.2, 0.85, weatherMode == 3));
  } else if (frostAmt > 0.0) {
    let meltExtra = select(0.0, cellHeat * 2.6, cellHeat > 0.15);
    frostAmt = max(0.0, frostAmt - dt * (1.45 / freezeDur + meltExtra));
  }

  // --- Fire / Burn -> Bald Tree (state=6) / Grass Disappear -> Regrow State Machine ---
  if (state < 0.5) {
    if (cellHeat > 0.36 && frostAmt <= 0.08 && (!isRainW || cellHeat > 1.35)) {
      burnAmt += cellHeat * dt * 0.95;
      if (burnAmt >= 0.16) {
        state = 1.0;
        timer = 0.0;
      }
    } else if (burnAmt > 0.0) {
      burnAmt = max(0.0, burnAmt - dt * select(0.18, 0.85, isRainW || weatherMode == 2));
    }
  } else if (state < 1.5) {
    timer += dt;
    burnAmt = clamp(0.16 + 0.84 * (timer / burnDur), 0.16, 1.0);

    if (sim.u3.w > 0.5) {
      let localCell = floor((posXZ - sim.u2.xy) / sim.u2.w);
      let gs = i32(sim.u2.z);
      let cx = i32(localCell.x);
      let cz = i32(localCell.y);
      if (cx >= 0 && cz >= 0 && cx < gs && cz < gs) {
        atomicAdd(&fireSpreadBuf[cz * gs + cx], phys.spreadWeight);
      }
    }

    if (timer >= burnDur) {
      if (isTree) {
        // 🔥 Trees burn into BALD CHARRED SKELETONS (state = 6.0) instead of vanishing!
        // Only chopping fells them completely (or Rain / Nature heals their canopy back!)
        state = 6.0;
        timer = 0.0; // status.y becomes chop damage accumulator on bald tree!
        burnAmt = 1.0;
      } else {
        // Grass, Bushes & Cacti crumble and vanish
        state = 2.0;
        timer = 0.0;
        burnAmt = 1.0;
      }
    }
  } else if (state < 2.5) {
    timer += dt;
    burnAmt = 1.0;
    if (timer >= 1.4) {
      state = 3.0;
      timer = 0.0;
      burnAmt = 0.0;
      frostAmt = 0.0;
      inst.motion = vec4<f32>(0.0);
    }
  } else if (state < 3.5) {
    // Dead & waiting to regrow (Rain accelerates regrowth 3.5x!)
    timer += dt * select(1.0, 3.5, weatherMode == 1);
    if (timer >= regrowDur) {
      state = 4.0;
      timer = 0.0;
      burnAmt = 0.0;
      frostAmt = 0.0;
    }
  } else if (state < 4.5) {
    timer += dt;
    if (timer >= 1.8) {
      state = 0.0;
      timer = 0.0;
    }
  } else if (state < 5.5) {
    timer += dt;
    let fallDur = select(0.72, 0.24, sp == 0);
    if (timer >= fallDur) {
      state = 3.0;
      timer = 0.0;
      burnAmt = 0.0;
      frostAmt = 0.0;
      inst.motion = vec4<f32>(0.0);
    }
  } else if (state < 6.5) {
    // State 6.0: Bald Burned Charred Tree Skeleton!
    // Stays standing cleanly (even in ordinary Rain, which cools/wets it without replacing it with a new tree!).
    // Only chopping fells it, OR [6] Healing Rain / Nature Enchant sprouts fresh foliage onto this standing trunk (State 7.0)!
  } else {
    // State 7.0: Standing-Trunk Canopy Sprouting (2.2s — trunk stays 100% intact while leaves bud & bark washes clean!)
    timer += dt;
    burnAmt = max(0.0, 1.0 - timer / 2.2);
    if (timer >= 2.2) {
      state = 0.0;
      timer = 0.0;
      burnAmt = 0.0;
    }
  }

  // --- Spring-Damper Wind Bending Physics (bald burned trees still sway stiffly!) ---
  var bend = inst.motion.xy;
  var vel = inst.motion.zw;

  if (state < 2.5 || (state > 3.5 && state < 4.5) || state > 5.5) {
    let iceLock = smoothstep(0.18, 0.65, frostAmt);
    if (iceLock > 0.97) {
      // Frozen solid! Completely unaffected by wind (locked in its iced pose)
      vel = vec2<f32>(0.0);
    } else {
      let seed = inst.params.z;
      let flutterFreq = select(2.6, 5.4, sp == 0);
      let effectiveWind = gWind + lField.xy * 1.45;
      let windSpd = length(effectiveWind);
      // Beaufort-calibrated super-linear aerodynamic pressure:
      // 0.8 m/s -> ultra-gentle ~1cm quiver; 8.5 m/s -> clear rolling wheat waves; 25+ m/s & skills -> violent bending!
      let pressure = windSpd * (0.045 + 0.0115 * min(windSpd, 58.0));
      let aeroForce = select(vec2<f32>(0.0), (effectiveWind / windSpd) * pressure, windSpd > 0.001);
      let flutterAmp = min(windSpd, 24.0) * 0.012;
      let flutter = vec2<f32>(
        sin(time * flutterFreq + seed * 41.7 + posXZ.x * 0.7),
        cos(time * (flutterFreq * 1.13) + seed * 29.3 + posXZ.y * 0.7)
      ) * flutterAmp;

      let burnWeaken = 1.0 + burnAmt * 0.35; // Charred wood weakens slightly
      let force = (aeroForce + flutter) * phys.drag * (1.0 - iceLock) * burnWeaken;
      let k = phys.stiffness * inst.params.w * (1.0 + iceLock * 4.0);
      let c = phys.damping * (1.0 + iceLock * 2.5);

      let acc = force - k * bend - c * vel;
      vel += acc * dt;
      bend += vel * dt;

      // Soft non-linear saturation so extreme tornadoes bend dramatically without exploding
      let bLen = length(bend);
      if (bLen > phys.maxBend) {
        let ratio = phys.maxBend / bLen;
        bend *= ratio;
        vel *= 0.82;
      }
    }

    // 🌪️ Structural Wind-Load Breakage (Max Wind Tolerance Threshold + Probabilistic Overload Snap!):
    // Small shockwaves only sway trees violently; full-charged blasts & tornadoes exceed maxWindLoad ->
    // higher exceedance = higher breakage probability, snapping trees into rolling 3D wood logs & debris!
    if (state < 1.5 || state > 5.5) {
      let loadWind = gWind + lField.xy * 1.45;
      let loadSpd = length(loadWind);
      let brittleMul = (1.0 - burnAmt * 0.30) * select(1.0, 0.80, frostAmt > 0.45);
      let sizeBonus = mix(0.88, 1.18, clamp((inst.base.w - 0.7) / 0.8, 0.0, 1.0));
      let maxLoad = phys.maxWindLoad * inst.params.w * sizeBonus * brittleMul;

      if (loadSpd > maxLoad) {
        let excess = (loadSpd - maxLoad) / max(10.0, maxLoad * 0.50);
        // Smooth hazard rate: barely over threshold = low chance (~3–8%); far over threshold = high snap probability!
        let breakRate = (0.18 + excess * excess * 2.8) * min(excess, 3.0);
        let pSnap = 1.0 - exp(-breakRate * dt);
        let tickW = u32(time * 60.0);
        let roll = vegPcg((idx * 4099u) ^ (tickW * 7919u) ^ 0x517cc1b7u);
        if (roll < pSnap) {
          let wDir = loadWind / max(loadSpd, 0.001);
          let perpW = vec2<f32>(-wDir.y, wDir.x);
          let wasBald = state > 5.5 && state < 6.5;
          let isCharred = wasBald || burnAmt >= 0.78;
          timer = 0.0;
          bend = wDir * 1.35;
          vel = wDir * 7.5;

          if (sp == 0) {
            state = 5.0; // Uprooted grass blades
            // Uprooted grass blades blown downwind (throttled to keep particle pool clean)
            if ((idx & 3u) == 0u) {
              let h0 = (idx * 29u) ^ (tickW * 17u);
              let r1 = vegPcg(h0 + 1u);
              let r2 = vegPcg(h0 + 2u);
              let gVel = vec3<f32>(wDir.x * (5.0 + r1 * 5.0) + perpW.x * (r2 - 0.5) * 4.0, 3.0 + r2 * 3.5, wDir.y * (5.0 + r1 * 5.0) + perpW.y * (r2 - 0.5) * 4.0);
              spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, 0.35, 0.0), gVel, 0.09 + r1 * 0.05, 1.4 + r2 * 1.2, vec3<f32>(0.36, 0.74, 0.22), 4.0);
            }
          } else {
            // Trees snap into 3–4 rolling 3D GPU wood logs propelled downwind!
            if (dropsLogs) {
              let logSp = select(sp, 6, isCharred); // Bald / charred trees drop dark charred logs!
              let initBurn = select(burnAmt, 1.0, wasBald);
              spawnTreeWoodLogs(inst.base.xyz, wDir, logSp, inst.base.w, idx, time, initBurn, frostAmt);
              // Immediately transition log-dropping trees to stump/dead (State 3) so a phantom full tree never falls on top of the spawned rolling logs!
              state = 3.0;
              burnAmt = 0.0;
              frostAmt = 0.0;
              bend = vec2<f32>(0.0);
              vel = vec2<f32>(0.0);
            } else {
              state = 5.0; // Non-log bushes/cacti play rigid topple animation (preserving burnAmt!)
            }
            // Splintered wood chips / charcoal shards / leaves / icy shards burst!
            let burstCnt = select(7u, 11u, isTree);
            for (var k = 0u; k < burstCnt; k = k + 1u) {
              let h0 = (idx * 43u) ^ (k * 131u) ^ (tickW * 19u);
              let r1 = vegPcg(h0 + 1u);
              let r2 = vegPcg(h0 + 2u);
              let r3 = vegPcg(h0 + 3u);
              let normalCol = select(vec3<f32>(0.64, 0.44, 0.24), vec3<f32>(0.24, 0.62, 0.20), k >= 3u && burnAmt < 0.5);
              let charCol = select(vec3<f32>(0.15, 0.13, 0.12), vec3<f32>(0.32, 0.22, 0.16), r3 > 0.65);
              let dCol = select(select(normalCol, charCol, isCharred), vec3<f32>(0.70, 0.92, 1.0), frostAmt > 0.45);
              let pVel = vec3<f32>(
                wDir.x * (4.5 + r1 * 7.5) + perpW.x * (r2 - 0.5) * 6.0,
                3.2 + r3 * 4.8,
                wDir.y * (4.5 + r1 * 7.5) + perpW.y * (r2 - 0.5) * 6.0
              );
              spawnDebrisParticle(inst.base.xyz + vec3<f32>(0.0, 0.8 + r2 * 2.6, 0.0), pVel, 0.11 + r1 * 0.08, 1.5 + r3 * 1.4, dCol, 5.0);
            }
          }
        }
      }
    }
  }

  inst.motion = vec4<f32>(bend.x, bend.y, vel.x, vel.y);
  inst.status = vec4<f32>(state, timer, burnAmt, frostAmt);
  veg[idx] = inst;

  // Update live telemetry counters (atomic)
  if (state > 0.5 && state < 1.5) {
    atomicAdd(&statsBuf[1], 1u); // Burning
  } else if (state > 1.5) {
    atomicAdd(&statsBuf[2], 1u); // Scorched / Dead / Regrowing
  } else {
    atomicAdd(&statsBuf[0], 1u); // Normal Alive
    if (frostAmt > 0.35) {
      atomicAdd(&statsBuf[3], 1u); // Frozen
    }
  }
}
`;

  // ===================== 3. Compute Shader: GPU Airborne Dust & Elemental Particles (True 3D Wind + Lift!) =====================
  const PARTICLE_SIM_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read> windField: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> emitters: array<WindEmitter>;
@group(0) @binding(3) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(4) var<storage, read> liftField: array<vec4<f32>>;

fn sampleWind3D(worldPos: vec3<f32>) -> vec4<f32> {
  let gSize = sim.u2.z;
  let local = (worldPos.xz - sim.u2.xy) / sim.u2.w - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return vec4<f32>(0.0);
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let gs = i32(gSize);
  let gY = max(1, i32(sim.u9.x));
  let relY = max(0.0, worldPos.y - terrainHeight(worldPos.x, worldPos.z));
  let iy = clamp(i32(floor(relY / max(0.5, sim.u9.y))), 0, gY - 1);
  return windField[(iy * gs + z0) * gs + x0];
}

fn sampleLift3D(worldPos: vec3<f32>) -> f32 {
  let gSize = sim.u2.z;
  let local = (worldPos.xz - sim.u2.xy) / sim.u2.w - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return 0.0;
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let gs = i32(gSize);
  let gY = max(1, i32(sim.u9.x));
  let relY = max(0.0, worldPos.y - terrainHeight(worldPos.x, worldPos.z));
  let iy = clamp(i32(floor(relY / max(0.5, sim.u9.y))), 0, gY - 1);
  return liftField[(iy * gs + z0) * gs + x0].x;
}

fn sampleWind(worldXZ: vec2<f32>) -> vec4<f32> {
  return sampleWind3D(vec3<f32>(worldXZ.x, terrainHeight(worldXZ.x, worldXZ.y) + 0.5, worldXZ.y));
}

fn pcgHash(input: u32) -> u32 {
  var state = input * 747796405u + 2891336453u;
  var word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

fn pcgFloat(seed: u32) -> f32 {
  return f32(pcgHash(seed)) / 4294967295.0;
}

@compute @workgroup_size(256)
fn cs_particle_sim(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let totalP = arrayLength(&particles);
  if (idx >= totalP) { return; }

  var p = particles[idx];
  let dt = min(sim.u0.y, 0.033);
  let time = sim.u0.x;
  let frameTick = u32(time * 120.0);
  let heroXZ = sim.u4.xz;
  let heroY = sim.u4.y;
  let heroSpd = sim.u4.w;
  // Partition 28,672 particles into 3 clean pools:
  // [0 .. 18431]: Uniform airborne micro-dust
  // [18432 .. 24575]: Elemental VFX (embers, frost, wind streaks, nature)
  // [24576 .. 28671]: GPU Chop/Mow Debris (flying grass blades kind=4, wood chips & leaves kind=5)
  let isAmbient = idx < 18432u;
  let isDebris = idx >= 24576u;

  var pos = p.posLife.xyz;
  var life = p.posLife.w;
  var vel = p.velSize.xyz;
  var size = p.velSize.w;
  var col = p.colKind.xyz;
  var kind = p.colKind.w;

  if (isDebris) {
    // 🌿🪵 GPU-spawned Cut Grass Blades, Wood Chips & Leaf Bursts with gravity, bounce, wind blow-away & fire thermal lift!
    if (life <= 0.0 || size <= 0.001) {
      size = 0.0;
      life = 0.0;
    } else {
      life -= dt;
      let gWind = evalGlobalWind(pos.xz, time, sim.u1.xy, sim.u1.z, sim.u1.w);
      let lf = sampleWind3D(pos);
      let lfVy = sampleLift3D(pos);
      let totalW = gWind * 0.72 + lf.xy * 1.25;
      let localSpd = length(lf.xy);

      // True 3D vertical wind lift/downwash (lfVy) + aerodynamic turbulence + thermal buoyancy!
      let windLift = lfVy * 2.25 + max(0.0, localSpd - 8.5) * 0.65;
      let thermalLift = lf.z * 5.5;
      vel.y += (-14.5 + windLift + thermalLift) * dt;

      let dragK = select(2.6, 3.8, kind < 4.5); // Grass blades are lighter & catch wind faster than wood chips!
      vel.x = mix(vel.x, totalW.x * 0.92, min(1.0, dt * dragK));
      vel.z = mix(vel.z, totalW.y * 0.92, min(1.0, dt * dragK));

      // Subtle fire thermal swirl when lifted over flames
      if (lf.z > 0.25) {
        let ph = f32(idx) * 0.37 + time * 5.0;
        vel.x += cos(ph) * lf.z * 3.5 * dt;
        vel.z += sin(ph) * lf.z * 3.5 * dt;
        col = mix(col, vec3<f32>(1.0, 0.42, 0.08), min(1.0, dt * lf.z * 2.2));
      }

      pos += vel * dt;

      // Ground bounce & friction on terrainHeight(x, z)
      let gnd = terrainHeight(pos.x, pos.z) + 0.08;
      if (pos.y < gnd) {
        pos.y = gnd;
        if (vel.y < -1.2) {
          vel.y = -vel.y * 0.32;
        } else {
          vel.y = 0.0;
        }
        vel.x *= exp(-dt * 4.5);
        vel.z *= exp(-dt * 4.5);
      }

      if (life < 0.35) {
        size *= max(0.0, 1.0 - dt * 3.5);
      }
      if (life <= 0.0) { size = 0.0; }
    }
  } else if (isAmbient) {
    // Each dust mote has its own finite lifetime (4..9s) & drag diversity (0.58..1.42x)
    // so compressible gust fronts or box edges NEVER bunch particles into regular stripes!
    let weatherMode = i32(round(sim.u8.x)); // 0=clear, 1=rain, 2=snow, 3=freeze, 4=burn, 5=thunderstorm
    let isRain = (weatherMode == 1 || weatherMode == 5);
    let maxLife = select(4.0 + pcgFloat(idx * 17u + 3u) * 5.0, 0.85 + pcgFloat(idx * 17u + 3u) * 0.55, isRain);
    let dragMul = 0.58 + pcgFloat(idx * 31u + 7u) * 0.84;
    let ph = pcgFloat(idx * 53u + 11u) * 6.2831853;
    let boxHalf = 36.0;

    life -= dt;
    let rel = pos.xz - heroXZ;
    let outOfBox = abs(rel.x) > boxHalf || abs(rel.y) > boxHalf;

    if (life <= 0.0 || outOfBox || size <= 0.001) {
      let seedBase = (idx * 1973u) ^ (frameTick * 9277u) ^ 0x9e3779b9u;
      let rx = pcgFloat(seedBase + 1u);
      let rz = pcgFloat(seedBase + 2u);
      let ry = pcgFloat(seedBase + 3u);
      let spawnXZ = heroXZ + vec2<f32>((rx - 0.5) * boxHalf * 2.0, (rz - 0.5) * boxHalf * 2.0);
      let gndS = terrainHeight(spawnXZ.x, spawnXZ.y);
      let spawnY = select(gndS + 0.40 + ry * 7.8, gndS + 9.0 + ry * 11.0, isRain || weatherMode == 2);
      pos = vec3<f32>(spawnXZ.x, spawnY, spawnXZ.y);
      let steadyG = sim.u1.xy * sim.u1.z;
      let rainFall = select(-20.0 - ry * 6.0, -25.0 - ry * 7.0, weatherMode == 5);
      let initVy = select(select(0.0, -3.2 - ry * 1.8, weatherMode == 2), rainFall, isRain);
      vel = vec3<f32>(steadyG.x * 0.65 * dragMul, initVy, steadyG.y * 0.65 * dragMul);
      life = maxLife;
    } else {
      let steadyG = sim.u1.xy * sim.u1.z;
      let gustW = evalGlobalWind(pos.xz, time, sim.u1.xy, sim.u1.z, sim.u1.w);
      let smoothGlobal = mix(steadyG, gustW, 0.25);
      let lf = sampleWind(pos.xz);
      let totalW = smoothGlobal * 0.65 + lf.xy * 1.15;
      let wSpd = length(totalW);

      let eddyAmp = 0.42 + min(wSpd, 18.0) * 0.06;
      let eddy = vec2<f32>(
        sin(pos.z * 0.21 + time * 0.85 + ph),
        cos(pos.x * 0.21 - time * 0.78 + ph * 1.37)
      ) * eddyAmp;

      let bob = sin(time * 1.45 + ph) * 0.16;
      let localSpd = length(lf.xy);
      let thermalLift = lf.z * 5.8 - lf.w * 0.35;
      let windLift = max(0.0, localSpd - 10.0) * 0.38;

      var targetVy = bob + clamp(thermalLift + windLift, -0.5, 9.5);
      if (weatherMode == 1) { targetVy = -21.0 + windLift * 0.35; }
      else if (weatherMode == 5) { targetVy = -26.0 + windLift * 0.35; }
      else if (weatherMode == 2) { targetVy = -2.8 + bob * 1.8 + windLift * 0.5; }
      else if (weatherMode == 3) { targetVy = -0.85 + bob * 1.4; }
      else if (weatherMode == 4) { targetVy = 1.9 + bob + thermalLift; }

      var targetVel = vec3<f32>(
        totalW.x * 0.75 * dragMul + eddy.x,
        targetVy,
        totalW.y * 0.75 * dragMul + eddy.y
      );

      // Smooth aerodynamic parting around hero
      let toP = pos.xz - heroXZ;
      let dHero = length(toP);
      if (dHero < 5.0 && dHero > 0.05 && abs(pos.y - (heroY + 1.2)) < 3.2) {
        let pushFall = pow(1.0 - dHero / 5.0, 1.6);
        let dirOut = toP / dHero;
        let tang = vec2<f32>(-dirOut.y, dirOut.x) * select(-1.0, 1.0, (idx & 1u) == 0u);
        let pushVec = (dirOut * 0.65 + tang * 0.75) * (2.2 + heroSpd * 0.85) * pushFall;
        targetVel.x += pushVec.x;
        targetVel.z += pushVec.y;
      }

      vel = mix(vel, targetVel, min(1.0, dt * select(4.8, 9.5, isRain)));
      pos += vel * dt;

      let gnd = terrainHeight(pos.x, pos.z);
      if (isRain || weatherMode == 2) {
        if (pos.y < gnd + 0.15) { life = 0.0; } // Raindrop / snowflake hits ground -> respawn cleanly in sky!
      } else {
        if (pos.y < gnd + 0.30) { pos.y = gnd + 0.35; vel.y = abs(vel.y) * 0.4 + 0.15; }
        if (pos.y > gnd + 9.2)  { life = min(life, 0.35); }
      }
    }

    let lfNow = sampleWind(pos.xz);
    let wNow = length(sim.u1.xy * sim.u1.z + lfNow.xy);
    let pBiome = evalBiomeWeights(pos.x, pos.z);
    var baseDust = vec3<f32>(0.94, 0.88, 0.70) * pBiome.w0
                 + vec3<f32>(0.96, 0.79, 0.48) * pBiome.w1
                 + vec3<f32>(0.90, 0.96, 1.00) * pBiome.w2
                 + vec3<f32>(1.00, 0.45, 0.14) * pBiome.w3
                 + vec3<f32>(0.38, 0.98, 0.78) * pBiome.w4;
    if (isRain) {
      col = select(vec3<f32>(0.68, 0.86, 1.0), vec3<f32>(0.72, 0.82, 1.0), weatherMode == 5);
      size = select(0.042, 0.048, weatherMode == 5) + 0.020 * pcgFloat(idx * 71u + 19u);
      kind = 6.0; // Raindrop streak!
    } else if (weatherMode == 2) {
      col = vec3<f32>(0.95, 0.98, 1.0);
      size = 0.058 + 0.042 * pcgFloat(idx * 71u + 19u);
      kind = 0.0;
    } else if (weatherMode == 3) {
      col = mix(vec3<f32>(0.55, 0.92, 1.0), vec3<f32>(0.92, 0.98, 1.0), pcgFloat(idx * 41u + 5u));
      size = 0.045 + 0.035 * pcgFloat(idx * 71u + 19u);
      kind = 0.0;
    } else if (weatherMode == 4) {
      col = mix(vec3<f32>(1.0, 0.32, 0.05), vec3<f32>(1.0, 0.82, 0.24), pcgFloat(idx * 41u + 5u));
      size = 0.050 + 0.045 * pcgFloat(idx * 71u + 19u);
      kind = 0.0;
    } else {
      col = baseDust;
      if (lfNow.z > 0.30) {
        col = mix(col, vec3<f32>(1.0, 0.46, 0.12), clamp(lfNow.z * 0.8, 0.0, 1.0));
      } else if (lfNow.w > 0.30) {
        col = mix(col, vec3<f32>(0.58, 0.90, 1.0), clamp(lfNow.w * 0.8, 0.0, 1.0));
      } else if (wNow > 14.0) {
        col = mix(col, vec3<f32>(0.84, 0.96, 1.0), clamp((wNow - 14.0) * 0.05, 0.0, 0.8));
      }
      let snowSizeBoost = pBiome.w2 * 0.015 + pBiome.w4 * 0.014;
      size = 0.028 + 0.030 * pcgFloat(idx * 71u + 19u) + snowSizeBoost;
      kind = 0.0;
    }
  } else {
    // Elemental & Skill VFX particles (Fire Embers, Frost Crystals, Horizontal Gust Streaks, Nature Bloom)
    // Hero movement emitter has colorKind < 0 so it NEVER spawns extra particles!
    life -= dt;
    if (life <= 0.0) {
      let seedBase = (idx * 2657u) ^ (frameTick * 6271u) ^ 0x85ebca6bu;
      let r1 = pcgFloat(seedBase + 1u);
      let r2 = pcgFloat(seedBase + 2u);
      let r3 = pcgFloat(seedBase + 3u);
      let r4 = pcgFloat(seedBase + 4u);

      let emCount = u32(sim.u3.z);
      var spawned = false;

      if (emCount > 0u && r1 < 0.68) {
        let ei = pcgHash(seedBase + 5u) % emCount;
        let em = emitters[ei];
        let cKind = em.extra.y; // <0 = no spawn (hero/orb), 0=wind, 1=fire, 2=ice, 3=nature, 4=void
        if (em.extra.x > 0.5 && em.posRadius.w > 0.5 && cKind >= 0.0) {
          let ang = r3 * 6.2831853;
          let rad = sqrt(r4) * em.posRadius.w * 0.85;
          let spawnXZ = em.posRadius.xz + vec2<f32>(cos(ang) * rad, sin(ang) * rad);
          let gnd = terrainHeight(spawnXZ.x, spawnXZ.y);
          pos = vec3<f32>(spawnXZ.x, gnd + 0.45 + r1 * 2.4, spawnXZ.y);
          let eType = i32(round(em.dirStrength.w));
          let heatR = em.elemParams.x;
          let frostR = em.elemParams.y;

          // Compute natural horizontal wind velocity for this emitter!
          var initXZ = vec2<f32>(0.0, 0.0);
          if (eType == 0) {
            initXZ = normalize(em.dirStrength.xy + vec2<f32>(0.0001, 0.0)) * (em.dirStrength.z * 0.85);
          } else if (eType == 1) {
            let rel = spawnXZ - em.posRadius.xz;
            let rl = max(length(rel), 0.1);
            let tang = vec2<f32>(-rel.y / rl, rel.x / rl);
            initXZ = tang * (em.dirStrength.z * 0.65);
          } else if (eType == 2) {
            let rel = spawnXZ - em.posRadius.xz;
            let rl = max(length(rel), 0.1);
            initXZ = (rel / rl) * (em.dirStrength.z * 0.65);
          }

          if (cKind == 3.0) {
            // 🌧️ Rain / Natural Recovery Skill: falling healing raindrop streaks from sky + misty turquoise sheen!
            pos = vec3<f32>(spawnXZ.x, gnd + 7.5 + r1 * 8.5, spawnXZ.y);
            col = mix(vec3<f32>(0.52, 0.88, 1.0), vec3<f32>(0.42, 0.96, 0.72), r3 * 0.45);
            vel = vec3<f32>(initXZ.x * 0.35, -18.5 - r2 * 6.0, initXZ.y * 0.35);
            size = 0.055 + r1 * 0.03;
            life = 0.45 + r3 * 0.45;
            kind = 6.0;
          } else if (cKind == 5.0) {
            // 🌨️ Snowfall / Blizzard Skill: dense gently drifting white snowflakes!
            pos = vec3<f32>(spawnXZ.x, gnd + 5.5 + r1 * 8.5, spawnXZ.y);
            col = mix(vec3<f32>(0.90, 0.96, 1.0), vec3<f32>(1.0, 1.0, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.85 + (r3 - 0.5) * 1.2, -2.4 - r2 * 2.2, initXZ.y * 0.85 + (r4 - 0.5) * 1.2);
            size = 0.085 + r1 * 0.06;
            life = 1.1 + r2 * 0.9;
            kind = 2.0;
          } else if (cKind == 6.0) {
            // 🏜️ Sandstorm Skill (天降 + 风): howling horizontal golden sand streaks!
            pos = vec3<f32>(spawnXZ.x, gnd + 0.5 + r1 * 6.0, spawnXZ.y);
            col = mix(vec3<f32>(0.94, 0.74, 0.36), vec3<f32>(1.0, 0.88, 0.58), r3);
            vel = vec3<f32>(initXZ.x * 1.15, (r2 - 0.5) * 1.4, initXZ.y * 1.15);
            size = 0.065 + r1 * 0.055;
            life = 0.45 + r2 * 0.45;
            kind = 3.0;
          } else if (cKind == 7.0) {
            // 🧊 Hailstorm Skill (天降 + 冰): fast plummeting translucent ice hailstones!
            pos = vec3<f32>(spawnXZ.x, gnd + 9.0 + r1 * 10.0, spawnXZ.y);
            col = mix(vec3<f32>(0.55, 0.90, 1.0), vec3<f32>(0.94, 0.99, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.45, -23.0 - r2 * 7.0, initXZ.y * 0.45);
            size = 0.095 + r1 * 0.065;
            life = 0.48 + r2 * 0.38;
            kind = 6.0;
          } else if (cKind == 8.0) {
            // 💧 Hydro / Water Splash Skill: bright azure water droplets!
            pos = vec3<f32>(spawnXZ.x, gnd + 0.4 + r1 * 2.2, spawnXZ.y);
            col = mix(vec3<f32>(0.24, 0.72, 1.0), vec3<f32>(0.78, 0.94, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.65, 2.2 + r2 * 3.8, initXZ.y * 0.65);
            size = 0.075 + r1 * 0.065;
            life = 0.50 + r2 * 0.55;
            kind = 2.0;
          } else if (cKind == 10.0) {
            // ⚡ Lightning / Thunder Skill: crackling electric violet-cyan sparks & ionized plasma!
            pos = vec3<f32>(spawnXZ.x, gnd + 0.5 + r1 * 4.5, spawnXZ.y);
            col = mix(vec3<f32>(0.74, 0.46, 1.0), vec3<f32>(0.94, 0.96, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.8 + (r2 - 0.5) * 7.0, 1.8 + r1 * 4.5, initXZ.y * 0.8 + (r4 - 0.5) * 7.0);
            size = 0.065 + r1 * 0.065;
            life = 0.25 + r2 * 0.35;
            kind = 3.0;
          } else if (heatR > 0.1 || cKind == 1.0) {
            col = mix(vec3<f32>(1.0, 0.28, 0.04), vec3<f32>(1.0, 0.82, 0.20), r3);
            vel = vec3<f32>(initXZ.x * 0.5, 2.2 + r2 * 3.0, initXZ.y * 0.5);
            size = 0.075 + r1 * 0.08;
            life = 0.55 + r2 * 0.75;
            kind = 1.0;
          } else if (frostR > 0.1 || cKind == 2.0) {
            col = mix(vec3<f32>(0.42, 0.86, 1.0), vec3<f32>(0.88, 0.97, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.7, 0.15 + r2 * 0.55, initXZ.y * 0.7);
            size = 0.06 + r1 * 0.065;
            life = 0.65 + r2 * 0.80;
            kind = 2.0;
          } else if (cKind == 4.0) {
            col = mix(vec3<f32>(0.68, 0.38, 1.0), vec3<f32>(0.42, 0.80, 1.0), r3);
            vel = vec3<f32>(initXZ.x * 0.85, 0.15 + r2 * 0.45, initXZ.y * 0.85);
            size = 0.065 + r1 * 0.06;
            life = 0.45 + r3 * 0.55;
            kind = 3.0;
          } else {
            // Pure horizontal gust / tornado wind streak!
            col = mix(vec3<f32>(0.72, 0.92, 1.0), vec3<f32>(0.94, 0.98, 1.0), r3);
            let yLift = select(0.08 + (r2 - 0.5) * 0.35, 1.1 + r2 * 1.4, eType == 1);
            vel = vec3<f32>(initXZ.x, yLift, initXZ.y);
            size = 0.048 + r1 * 0.045;
            life = 0.38 + r2 * 0.45;
            kind = 3.0;
          }
          spawned = true;
        }
      }

      // Otherwise sample the live Local Wind/Element Grid for burning forest embers & frost mist
      if (!spawned) {
        let probeXZ = heroXZ + vec2<f32>((r1 - 0.5) * 68.0, (r2 - 0.5) * 68.0);
        let lf = sampleWind(probeXZ);
        let gnd = terrainHeight(probeXZ.x, probeXZ.y);
        if (lf.z > 0.35) {
          pos = vec3<f32>(probeXZ.x, gnd + 0.4 + r3 * 2.5, probeXZ.y);
          vel = vec3<f32>(lf.x * 0.55, 2.4 + r3 * 3.4, lf.y * 0.55);
          col = mix(vec3<f32>(1.0, 0.25, 0.03), vec3<f32>(1.0, 0.80, 0.18), r3);
          size = 0.075 + r3 * 0.085;
          life = 0.55 + r1 * 0.80;
          kind = 1.0;
        } else if (lf.w > 0.35) {
          pos = vec3<f32>(probeXZ.x, gnd + 0.5 + r3 * 3.8, probeXZ.y);
          vel = vec3<f32>(lf.x * 0.55, -0.35 + r3 * 0.55, lf.y * 0.55);
          col = mix(vec3<f32>(0.42, 0.86, 1.0), vec3<f32>(0.88, 0.97, 1.0), r3);
          size = 0.055 + r3 * 0.055;
          life = 0.70 + r1 * 0.85;
          kind = 2.0;
        } else {
          size = 0.0;
          life = 0.22 + r3 * 0.28;
        }
      }
    } else if (size > 0.001) {
      let gWind = evalGlobalWind(pos.xz, time, sim.u1.xy, sim.u1.z, sim.u1.w);
      let lf = sampleWind3D(pos);
      let lfVy = sampleLift3D(pos);
      let totalW = gWind * 0.65 + lf.xy * 1.15;
      vel.x = mix(vel.x, totalW.x * 0.82, min(1.0, dt * 4.5));
      vel.z = mix(vel.z, totalW.y * 0.82, min(1.0, dt * 4.5));
      if (kind == 1.0) {
        vel.y = mix(vel.y, max(2.0, lfVy * 1.15 + 1.8), min(1.0, dt * 3.5)); // True 3D thermal updraft!
      } else if (kind == 2.0) {
        vel.y = mix(vel.y, lfVy * 0.85 - 1.2, min(1.0, dt * 3.0)); // Snow catches 3D updrafts/downwash!
      } else if (kind == 6.0) {
        vel.y = min(vel.y, -16.0); // Falling raindrop streak!
      } else {
        vel.y = mix(vel.y, lfVy * 0.95, min(1.0, dt * 4.0)); // True 3D wind streaks follow vy!
      }
      pos += vel * dt;
      if (life < 0.25) {
        size *= max(0.0, 1.0 - dt * 4.5);
      }
    }
  }

  particles[idx] = Particle(
    vec4<f32>(pos, life),
    vec4<f32>(vel, size),
    vec4<f32>(col, kind)
  );
}
`;

  // ===================== 4. Render Shader: Vegetation (Main + Shadow) =====================
  const VEG_RENDER_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(0) @binding(1) var<storage, read> veg: array<VegInstance>;
@group(0) @binding(2) var shadowMap: texture_depth_2d;
@group(0) @binding(3) var shadowSampler: sampler_comparison;
@group(0) @binding(4) var<storage, read> snowField: array<f32>;
@group(0) @binding(5) var<storage, read> visibleIndices: array<u32>;

fn sampleSnowVeg(worldXZ: vec2<f32>) -> f32 {
  let gOrigin = ren.extra.yz;
  let cellSize = max(0.25, ren.wind3D.z);
  let gs = max(32, i32(ren.wind3D.x));
  let gSize = f32(gs);
  let local = (worldXZ - gOrigin) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) { return 0.0; }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  return snowField[z0 * gs + x0];
}

struct VertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) vAttr: vec3<f32>, // bendWeight, partMask, pad
};

struct VertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) effects: vec4<f32>, // burnAmount, frostAmount, state, regrowFlash
  @location(4) shadowCoord: vec3<f32>,
  @location(5) metaInfo: vec2<f32>, // bendWeight, partMask
};

fn computeVegWorld(v: VertIn, inst: VegInstance, time: f32) -> array<vec3<f32>, 2> {
  let state = inst.status.x;
  let timer = inst.status.y;
  let sp = i32(round(inst.params.y));
  var lifeScale = 1.0;

  if (state > 1.5 && state < 2.5) {
    // Scorched crumbling down to ash
    let t = clamp(timer / 1.4, 0.0, 1.0);
    lifeScale = pow(1.0 - t, 1.6);
  } else if (state > 2.5 && state < 3.5) {
    // Dead & waiting 30s -> invisible
    lifeScale = 0.0;
  } else if (state > 3.5 && state < 4.5) {
    // Elastic regrow pop-in over 1.8s!
    let t = clamp(timer / 1.8, 0.0, 1.0);
    let overshoot = 1.0 - pow(1.0 - t, 3.0) * cos(t * 7.8);
    lifeScale = max(0.0, overshoot);
  } else if (state > 4.5 && state < 5.5) {
    // State 5: Cut grass (fast shear) or Felled bush/cactus/charred trunk (timber topple + vanish)
    // CRITICAL FIX: If a bald/heavily charred tree or bush (burnAmt >= 0.80) is knocked down, NEVER regrow its burned-off canopy!
    if (v.vAttr.y > 0.5 && inst.status.z >= 0.80) {
      return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
    }
    if (sp == 0) {
      let t = clamp(timer / 0.24, 0.0, 1.0);
      lifeScale = max(0.0, 1.0 - t);
    } else {
      let t = clamp(timer / 0.72, 0.0, 1.0);
      lifeScale = smoothstep(1.0, 0.68, t);
    }
  } else if (state > 5.5 && state < 6.5) {
    // State 6: 🔥 BALD BURNED TREE SKELETON — foliage vertices (partMask > 0.5) are completely burned off!
    if (v.vAttr.y > 0.5) {
      return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
    }
  }

  // Foliage scaling:
  // - State 1 (burning) or State 5 (falling while partially burned): keep leaves shriveled as burnAmt -> 1.0!
  // - State 7 (canopy sprouting on standing trunk): trunk stays 100% intact while fresh leaves bud smoothly 0 -> 1!
  var partScale = 1.0;
  if (((state > 0.5 && state < 1.5) || (state > 4.5 && state < 5.5 && inst.status.z > 0.45)) && v.vAttr.y > 0.5) {
    partScale = max(0.18, 1.0 - smoothstep(0.45, 1.0, inst.status.z) * 0.78);
  } else if (state > 6.5 && v.vAttr.y > 0.5) {
    let t = clamp(timer / 2.2, 0.0, 1.0);
    partScale = smoothstep(0.0, 1.0, t);
    if (partScale <= 0.01) {
      return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
    }
  }

  let totalScale = inst.base.w * lifeScale;
  if (totalScale <= 0.002) {
    return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
  }

  // Rotate local mesh by instance yaw
  let cY = cos(inst.params.x);
  let sY = sin(inst.params.x);
  let lp = v.pos * (totalScale * partScale);
  var p = vec3<f32>(lp.x * cY - lp.z * sY, lp.y, lp.x * sY + lp.z * cY);
  var n = vec3<f32>(v.normal.x * cY - v.normal.z * sY, v.normal.y, v.normal.x * sY + v.normal.z * cY);

  // Special animation for State 5 (Felled / Cut):
  let bend = inst.motion.xy;
  let bendLen = length(bend);
  let bw = v.vAttr.x;
  let partMask = v.vAttr.y;

  if (state > 4.5 && state < 5.5) {
    let fDir = select(vec2<f32>(1.0, 0.0), bend / bendLen, bendLen > 0.001);
    if (sp == 0) {
      // Grass blades sheared & tossed outward in the slash direction!
      let t = clamp(timer / 0.24, 0.0, 1.0);
      p.x += fDir.x * t * (0.65 + bw * 1.4);
      p.z += fDir.y * t * (0.65 + bw * 1.4);
      p.y *= (1.0 - t * 0.75);
    } else {
      // Rigid sideways timber topple around trunk base!
      let t = clamp(timer / 0.72, 0.0, 1.0);
      let fallAngle = t * t * 1.48; // ~85 degrees
      let ca = cos(fallAngle);
      let sa = sin(fallAngle);
      let pH = dot(p.xz, fDir);
      let pPerp = p.xz - fDir * pH;
      let newH = pH * ca + p.y * sa;
      let newY = -pH * sa + p.y * ca;
      p = vec3<f32>(pPerp.x + fDir.x * newH, max(-0.2, newY), pPerp.y + fDir.y * newH);

      let nH = dot(n.xz, fDir);
      let nPerp = n.xz - fDir * nH;
      let newNH = nH * ca + n.y * sa;
      let newNY = -nH * sa + n.y * ca;
      n = normalize(vec3<f32>(nPerp.x + fDir.x * newNH, newNY, nPerp.y + fDir.y * newNH));
    }
    let worldP = inst.base.xyz + p;
    return array<vec3<f32>, 2>(worldP, n);
  }

  // Arc-preserving wind bend!
  if (bendLen > 0.0005 && bw > 0.001) {
    let bendCurve = select(pow(bw, 1.48), pow(bw, 1.25), sp == 0);
    let heightScale = select(3.1, 1.38, sp == 0) * totalScale;
    let dispXZ = bend * bendCurve * heightScale;

    // Preserve trunk/blade length as it bends over (graceful vertical drop)
    let dispMag = length(dispXZ);
    let arcDrop = min(p.y * 0.78, (dispMag * dispMag) / max(p.y * 1.55 + 0.30, 0.30));
    p.x += dispXZ.x;
    p.z += dispXZ.y;
    p.y -= arcDrop;

    // Rotate normal smoothly in the bend direction for realistic light shifting
    let bDir = bend / bendLen;
    let tiltAngle = min(1.38, bendLen * bendCurve * 0.95);
    let nHoriz = dot(n.xz, bDir);
    let ca = cos(tiltAngle);
    let sa = sin(tiltAngle);
    let newNHoriz = nHoriz * ca + n.y * sa;
    let newNY = -nHoriz * sa + n.y * ca;
    n = normalize(vec3<f32>(
      n.x + bDir.x * (newNHoriz - nHoriz),
      newNY,
      n.z + bDir.y * (newNHoriz - nHoriz)
    ));
  }

  // Subtle high-frequency foliage rustle scaled cleanly by actual wind bend (calm at 0 m/s, suppressed when frozen!)
  let frost = clamp(inst.status.w, 0.0, 1.0);
  if (partMask > 0.5 && frost < 0.7 && bendLen > 0.008) {
    let rustleAmp = min(bendLen, 1.2) * 0.055 * (1.0 - frost) * bw * totalScale;
    let phase = time * 5.8 + inst.params.z * 31.4 + v.pos.x * 2.1 + v.pos.y * 1.7;
    p.x += sin(phase) * rustleAmp;
    p.z += cos(phase * 1.17) * rustleAmp;
  }

  let worldP = inst.base.xyz + p;
  return array<vec3<f32>, 2>(worldP, n);
}

@vertex
fn vs_veg_main(v: VertIn, @builtin(instance_index) instIdx: u32) -> VertOut {
  var out: VertOut;
  // Niagara Indirect Mesh Renderer: fetch compacted frustum-visible particle index for this asset!
  let realIdx = visibleIndices[instIdx];
  let inst = veg[realIdx];
  let wpAndN = computeVegWorld(v, inst, ren.extra.x);
  let worldPos = wpAndN[0];

  if (worldPos.y < -5000.0) {
    out.clipPos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    return out;
  }

  out.clipPos = ren.viewProj * vec4<f32>(worldPos, 1.0);
  out.worldPos = worldPos;
  out.worldNormal = wpAndN[1];

  // Subtle per-instance organic color variation + sunlit wheat-wave ("麦浪") crest shimmer on bent grass!
  let seed = inst.params.z;
  let hueTint = vec3<f32>(
    0.88 + seed * 0.24,
    0.90 + fract(seed * 7.31) * 0.20,
    0.88 + fract(seed * 13.7) * 0.22
  );
  var baseCol = v.color * hueTint;
  let isGrass = inst.params.y < 0.5;
  let vBiome = evalBiomeWeights(inst.base.x, inst.base.z);

  // Biome-adaptive vegetation palettes:
  // 🏜️ Desert: dry golden-ochre grass & sun-baked olive desert scrub
  if (vBiome.w1 > 0.05) {
    let desCol = select(vec3<f32>(0.50, 0.48, 0.22), vec3<f32>(0.76, 0.62, 0.28), isGrass);
    baseCol = mix(baseCol, desCol * (0.85 + seed * 0.30), vBiome.w1 * select(0.75, 0.85, isGrass));
  }
  // ❄️ Snow biome OR Smooth Global Snowfall (weatherWeights.y) OR Local Snow Skill (snowField):
  // Smoothly blankets upward-facing tree canopies & grass tips in white snow WITHOUT freezing/locking trees!
  let localSnow = sampleSnowVeg(inst.base.xz);
  let snowCov = max(max(vBiome.w2, localSnow), ren.weatherWeights.y);
  if (snowCov > 0.02) {
    let snowTint = select(vec3<f32>(0.14, 0.30, 0.28), vec3<f32>(0.78, 0.88, 0.95), isGrass);
    baseCol = mix(baseCol, snowTint, snowCov * select(0.40, 0.68, isGrass));
    let sNoise = valueNoise2(worldPos.xz * 0.9 + vec2<f32>(seed * 17.0, worldPos.y * 0.7));
    let hitShakeOff = select(1.0, 1.0 - clamp(inst.status.y * 1.9, 0.0, 0.92), inst.status.x < 0.5 && inst.status.y > 0.01);
    let snowCap = smoothstep(0.14, 0.58, wpAndN[1].y + (sNoise - 0.5) * 0.26) * select(v.vAttr.y, v.vAttr.x, isGrass) * snowCov * hitShakeOff;
    baseCol = mix(baseCol, vec3<f32>(0.94, 0.97, 1.0), snowCap * 0.92);
  }
  // 🌋 Lava deadwood: sculpted dark charcoal-ash bark + warm ember-lit roots
  if (vBiome.w3 > 0.05 || (inst.params.y > 5.5 && inst.params.y < 6.5)) {
    let lavaW = max(vBiome.w3, select(0.0, 1.0, inst.params.y > 5.5 && inst.params.y < 6.5));
    let rootGlow = smoothstep(0.35, 0.0, v.vAttr.x) * vBiome.w3;
    baseCol = mix(baseCol, vec3<f32>(0.24, 0.21, 0.19), lavaW * 0.78);
    baseCol += vec3<f32>(0.65, 0.20, 0.03) * rootGlow * 0.65;
  }
  // 🌴 Rainforest: deep saturated emerald-turquoise lush jungle foliage
  if (vBiome.w4 > 0.05) {
    let rainCol = select(vec3<f32>(0.10, 0.56, 0.28), vec3<f32>(0.18, 0.68, 0.30), isGrass);
    baseCol = mix(baseCol, rainCol * (0.85 + seed * 0.35), vBiome.w4 * 0.62);
  }

  if (isGrass) {
    let bendMag = length(inst.motion.xy);
    let waveHighlight = smoothstep(0.14, 0.65, bendMag) * v.vAttr.x;
    let hiCol = mix(vec3<f32>(0.78, 0.88, 0.30), vec3<f32>(0.95, 0.84, 0.45), vBiome.w1);
    baseCol = mix(baseCol, hiCol, waveHighlight * 0.45);
  }
  // Subtle chop-wear tint on partially chopped trees/bushes (state == 0 & status.y > 0.01)
  if (inst.status.x < 0.5 && inst.status.y > 0.01 && !isGrass) {
    let dmg = clamp(inst.status.y, 0.0, 1.0);
    let baseZone = smoothstep(0.55, 0.05, v.vAttr.x);
    baseCol = mix(baseCol, vec3<f32>(0.82, 0.56, 0.28), dmg * (0.25 + 0.55 * baseZone));
  }
  out.color = baseCol;

  let regrowFlash = select(0.0, clamp(1.0 - inst.status.y / 1.8, 0.0, 1.0), inst.status.x > 3.5 && inst.status.x < 4.5);
  out.effects = vec4<f32>(inst.status.z, clamp(inst.status.w, 0.0, 1.0), inst.status.x, regrowFlash);

  let lp = ren.lightViewProj * vec4<f32>(worldPos, 1.0);
  let ndc = lp.xyz / lp.w;
  out.shadowCoord = vec3<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, ndc.z);
  out.metaInfo = v.vAttr.xy;
  return out;
}

@fragment
fn fs_veg_main(in: VertOut) -> @location(0) vec4<f32> {
  // Always execute textureSampleCompare in uniform control flow!
  let sUV = clamp(in.shadowCoord.xy, vec2<f32>(0.001), vec2<f32>(0.999));
  let sDepth = clamp(in.shadowCoord.z - 0.0022, 0.0, 1.0);
  let rawShadow = textureSampleCompare(shadowMap, shadowSampler, sUV, sDepth);
  let inShadowBounds = in.shadowCoord.x >= 0.0 && in.shadowCoord.x <= 1.0
                    && in.shadowCoord.y >= 0.0 && in.shadowCoord.y <= 1.0
                    && in.shadowCoord.z >= 0.0 && in.shadowCoord.z <= 1.0;
  let shadow = select(1.0, mix(ren.skyAmbient.w, 1.0, rawShadow), (ren.flags.z & 1u) != 0u && inShadowBounds);

  let N = normalize(in.worldNormal);
  let L = normalize(ren.sunDir.xyz);
  let V = normalize(ren.camPos.xyz - in.worldPos);

  // Physically-scaled Day-Night + Overcast Sky/Ground Hemisphere & Celestial Direct Lighting!
  let ndl = max(dot(N, L), 0.0);
  let backLight = max(dot(-N, L), 0.0) * 0.22 * in.metaInfo.y; // Foliage subsurface translucency!
  let hemi = N.y * 0.5 + 0.5;
  let flash = ren.groundAmbient.w;
  let ambient = mix(ren.groundAmbient.rgb, ren.skyAmbient.rgb, hemi) + vec3<f32>(0.55, 0.68, 1.0) * flash * (0.45 + 0.55 * hemi);
  let sunCol = ren.sunColor.rgb;
  let lightSum = ambient + sunCol * (ndl * shadow + backLight * shadow);
  var col = in.color * lightSum;

  // Fresh regrowing sprout vitality glow
  let regrowFlash = in.effects.w;
  if (regrowFlash > 0.01) {
    col = mix(col, vec3<f32>(0.42, 0.96, 0.44), regrowFlash * 0.58);
  }

  // 🔥 Burning & Charred 3D Charcoal Bark Visual Effect (preserves full 3D facet lighting!)
  let burnAmt = in.effects.x;
  let state = in.effects.z;
  let isBald = state > 5.5 && state < 6.5;
  if (burnAmt > 0.02 || isBald) {
    let time = ren.extra.x;
    let ashNoise = valueNoise2(in.worldPos.xz * 2.4 + vec2<f32>(in.worldPos.y * 1.3, 0.0));
    let charcoalAlbedo = mix(vec3<f32>(0.15, 0.13, 0.12), vec3<f32>(0.30, 0.27, 0.25), ashNoise);
    let rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.14;
    let litChar = charcoalAlbedo * (ambient * 1.15 + sunCol * (ndl * shadow * 1.1)) + vec3<f32>(0.28, 0.24, 0.22) * rim;
    // During state 7.0 (canopy sprouting), only the trunk gradually washes clean while fresh leaves stay green!
    let charBlend = select(smoothstep(0.05, 0.78, burnAmt) * select(1.0, 0.0, state > 6.5 && in.metaInfo.y > 0.5), 0.92, isBald);
    col = mix(col, litChar, charBlend);

    if (state > 0.5 && state < 2.2) {
      let flicker = 0.65 + 0.35 * sin(time * 18.0 + in.worldPos.x * 3.7 + in.worldPos.z * 4.1 + in.worldPos.y * 5.0);
      let flameNoise = valueNoise2(in.worldPos.xz * 1.9 + vec2<f32>(0.0, -time * 4.5));
      let emberBand = smoothstep(0.15, 0.85, flameNoise * 0.7 + (1.0 - in.metaInfo.x) * 0.45);
      let fireGlow = mix(vec3<f32>(1.0, 0.22, 0.02), vec3<f32>(1.0, 0.88, 0.32), emberBand * flicker);
      let intensity = select(burnAmt * 1.35, (1.0 - clamp((burnAmt - 0.8) * 3.0, 0.0, 0.8)), state > 1.5);
      col += fireGlow * emberBand * intensity * 1.25;
    } else if (isBald) {
      let pulse = 0.65 + 0.35 * sin(time * 3.2 + in.worldPos.x * 2.1 + in.worldPos.y * 3.4);
      let crack = smoothstep(0.68, 0.88, ashNoise) * smoothstep(0.75, 0.05, in.metaInfo.x);
      let rainDamp = 1.0 - ren.weatherWeights.x * 0.85;
      col += vec3<f32>(1.0, 0.30, 0.04) * crack * pulse * 0.65 * rainDamp;
    }
  }

  // 🌧️ Smooth Rain Wetness Gloss on foliage & bark (darker rich albedo + wet specular glint!)
  let wetW = ren.weatherWeights.x;
  if (wetW > 0.02) {
    let Hw = normalize(L + V);
    let wetSpec = pow(max(dot(N, Hw), 0.0), 36.0) * wetW * shadow;
    let wetFres = pow(1.0 - max(dot(N, V), 0.0), 3.0) * wetW * 0.18;
    col = mix(col, col * vec3<f32>(0.76, 0.82, 0.90), wetW * 0.55);
    col += vec3<f32>(0.55, 0.72, 0.90) * (wetSpec * 0.65 + wetFres);
  }

  // ❄️ Frozen Crystalline Ice Shell Visual Effect
  let frost = in.effects.y;
  if (frost > 0.02) {
    let fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    let H = normalize(L + V);
    let spec = pow(max(dot(N, H), 0.0), 28.0);
    let iceBase = mix(vec3<f32>(0.42, 0.78, 0.96), vec3<f32>(0.88, 0.97, 1.0), 0.35 + 0.45 * N.y);
    col = mix(col, iceBase * (0.65 + 0.55 * ndl * shadow), frost * 0.78);
    // Bright glassy icy rim + crystal specular glint!
    col += vec3<f32>(0.55, 0.92, 1.0) * fresnel * frost * 0.85;
    col += vec3<f32>(1.0, 1.0, 1.0) * spec * frost * 0.90;
  }

  // Dynamic atmospheric distance fog + ACES Filmic Exposure Curve
  let dist = length(ren.camPos.xyz - in.worldPos);
  let macroT = f32(max(1u, (ren.flags.w >> 8u) & 255u));
  let fSc = select(1.0, macroT * 1.55, macroT > 1.05);
  let fog = smoothstep(46.0 * fSc, 142.0 * fSc, dist);
  col = mix(col, ren.fogColor.rgb, fog * ren.fogColor.w);
  col = acesToneMap(col, ren.sunColor.w);

  return vec4<f32>(col, 1.0);
}

// Shadow Pass Vertex Shader for Trees
@vertex
fn vs_veg_shadow(v: VertIn, @builtin(instance_index) instIdx: u32) -> @builtin(position) vec4<f32> {
  let inst = veg[instIdx];
  let wpAndN = computeVegWorld(v, inst, ren.extra.x);
  if (wpAndN[0].y < -5000.0) {
    return vec4<f32>(2.0, 2.0, 2.0, 1.0);
  }
  return ren.lightViewProj * vec4<f32>(wpAndN[0], 1.0);
}
`;

  // ===================== 5. Render Shader: Terrain + Wind/Chunk Debug + 3D Cursor =====================
  const TERRAIN_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(0) @binding(1) var<storage, read> windField: array<vec4<f32>>;
@group(0) @binding(2) var shadowMap: texture_depth_2d;
@group(0) @binding(3) var shadowSampler: sampler_comparison;
@group(0) @binding(4) var<storage, read> snowField: array<f32>;

fn sampleSnowTerrain(worldXZ: vec2<f32>) -> f32 {
  let gOrigin = ren.extra.yz;
  let cellSize = max(0.25, ren.wind3D.z);
  let gs = max(32, i32(ren.wind3D.x));
  let gSize = f32(gs);
  let local = (worldXZ - gOrigin) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) { return 0.0; }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let tx = local.x - f32(x0);
  let tz = local.y - f32(z0);
  return mix(
    mix(snowField[z0 * gs + x0], snowField[z0 * gs + x0 + 1], tx),
    mix(snowField[(z0 + 1) * gs + x0], snowField[(z0 + 1) * gs + x0 + 1], tx),
    tz
  );
}

struct VertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) vAttr: vec3<f32>,
};

struct VertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) shadowCoord: vec3<f32>,
};

fn sampleWindTerrain(worldXZ: vec2<f32>) -> vec4<f32> {
  let gOrigin = ren.extra.yz;
  let cellSize = max(0.25, ren.wind3D.z);
  let gs = max(32, i32(ren.wind3D.x));
  let gSize = f32(gs);
  let local = (worldXZ - gOrigin) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return vec4<f32>(0.0);
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let tx = local.x - f32(x0);
  let tz = local.y - f32(z0);
  let c00 = windField[z0 * gs + x0];
  let c10 = windField[z0 * gs + x0 + 1];
  let c01 = windField[(z0 + 1) * gs + x0];
  let c11 = windField[(z0 + 1) * gs + x0 + 1];
  return mix(mix(c00, c10, tx), mix(c01, c11, tx), tz);
}

fn modPos(a: f32, m: f32) -> f32 {
  return a - m * floor(a / m);
}

fn pathFactorTerrain(x: f32, z: f32) -> f32 {
  let period = 96.0;
  let d1 = abs(modPos(z - sin(x * 0.036) * 16.0 + period * 0.5, period) - period * 0.5);
  let d2 = abs(modPos(x - cos(z * 0.034) * 16.0 + period * 0.5, period) - period * 0.5);
  let dPath = min(d1, d2);
  let trail = 1.0 - smoothstep(2.2, 5.2, dPath);
  let dCenter = length(vec2<f32>(x, z));
  let plaza = 1.0 - smoothstep(4.5, 9.0, dCenter);
  return max(trail * 0.88, plaza * 0.92);
}

fn fbmTerrain(p: vec2<f32>) -> f32 {
  var v = 0.0;
  var amp = 0.5;
  var q = p;
  for (var i = 0; i < 3; i = i + 1) {
    v += amp * valueNoise2(q);
    q = q * 2.02 + vec2<f32>(17.3, 9.7);
    amp *= 0.5;
  }
  return v;
}

@vertex
fn vs_terrain(v: VertIn) -> VertOut {
  var out: VertOut;
  // Terrain origin snapped to (1.5 * tSc) world lattice; dynamically stretches from 240m -> 720m for 50m Wonder-Class camera!
  let org = vec2<f32>(ren.camRight.w, ren.camUp.w);
  let tSc = f32(max(1u, (ren.flags.w >> 8u) & 255u));
  let wx = org.x + v.pos.x * tSc;
  let wz = org.y + v.pos.z * tSc;
  let worldP = vec3<f32>(wx, terrainHeight(wx, wz), wz);

  // Reconstruct the triangle's 3 world corners for exact faceted LowPoly flat normal & centroid color!
  let ax = org.x + v.normal.x * tSc; let az = org.y + v.normal.y * tSc;
  let bx = org.x + v.normal.z * tSc; let bz = org.y + v.color.x * tSc;
  let cx = org.x + v.color.y * tSc;  let cz = org.y + v.color.z * tSc;
  let pA = vec3<f32>(ax, terrainHeight(ax, az), az);
  let pB = vec3<f32>(bx, terrainHeight(bx, bz), bz);
  let pC = vec3<f32>(cx, terrainHeight(cx, cz), cz);
  let faceN = normalize(cross(pB - pA, pC - pA));
  let midXZ = (vec2<f32>(ax, az) + vec2<f32>(bx, bz) + vec2<f32>(cx, cz)) / 3.0;
  let midY = (pA.y + pB.y + pC.y) / 3.0;

  // Infinite procedural 5-biome + dirt trail coloration
  let pf = pathFactorTerrain(midXZ.x, midXZ.y);
  let moisture = fbmTerrain(midXZ * 0.025 + vec2<f32>(10.0, 10.0));
  let rocky = clamp((midY - 0.85) * 0.9, 0.0, 1.0);
  let bw = evalBiomeWeights(midXZ.x, midXZ.y);

  // 0: Forest woodland meadow
  var cForest = vec3<f32>(0.14 + moisture * 0.07, 0.23 + moisture * 0.10, 0.11 + moisture * 0.04);
  cForest = mix(cForest, vec3<f32>(0.26, 0.26, 0.25), rocky);
  cForest = mix(cForest, vec3<f32>(0.32, 0.25, 0.17), pf);

  // 1: Desert golden dunes & sandstone ridges
  let duneRipple = 0.92 + 0.16 * sin(midXZ.x * 0.35 + midXZ.y * 0.18 + moisture * 4.0);
  var cDesert = vec3<f32>(0.76, 0.58, 0.31) * duneRipple;
  cDesert = mix(cDesert, vec3<f32>(0.62, 0.42, 0.24), rocky * 0.65);
  cDesert = mix(cDesert, vec3<f32>(0.56, 0.43, 0.27), pf * 0.55);

  // 2: Snow crisp sunlit alpine snowdrifts & glacial ice patches in low basins
  let snowDrift = 0.96 + 0.08 * sin(midXZ.x * 0.22 - midXZ.y * 0.19 + moisture * 3.0);
  var cSnow = mix(vec3<f32>(0.80, 0.88, 0.96), vec3<f32>(0.94, 0.97, 1.0), moisture) * snowDrift;
  let iceBasin = smoothstep(-0.32, -0.78, midY);
  cSnow = mix(cSnow, vec3<f32>(0.42, 0.76, 0.94), iceBasin * 0.78);
  cSnow = mix(cSnow, vec3<f32>(0.68, 0.78, 0.88), rocky * 0.35);
  cSnow = mix(cSnow, vec3<f32>(0.72, 0.80, 0.88), pf * 0.30);

  // 3: Lava dark obsidian basalt & volcanic ash
  var cLava = mix(vec3<f32>(0.09, 0.08, 0.09), vec3<f32>(0.17, 0.14, 0.13), moisture);
  cLava = mix(cLava, vec3<f32>(0.22, 0.17, 0.15), rocky * 0.6);

  // 4: Rainforest deep lush emerald moss & dark fertile jungle humus
  var cRain = mix(vec3<f32>(0.07, 0.22, 0.11), vec3<f32>(0.12, 0.34, 0.16), moisture);
  cRain = mix(cRain, vec3<f32>(0.16, 0.24, 0.18), rocky * 0.5);
  cRain = mix(cRain, vec3<f32>(0.24, 0.19, 0.13), pf * 0.75);

  var col = cForest * bw.w0 + cDesert * bw.w1 + cSnow * bw.w2 + cLava * bw.w3 + cRain * bw.w4;
  col *= v.vAttr.x; // subtle per-triangle LowPoly facet variation

  out.clipPos = ren.viewProj * vec4<f32>(worldP, 1.0);
  out.worldPos = worldP;
  out.worldNormal = faceN;
  out.color = col;
  let lp = ren.lightViewProj * vec4<f32>(worldP, 1.0);
  let ndc = lp.xyz / lp.w;
  out.shadowCoord = vec3<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, ndc.z);
  return out;
}

@fragment
fn fs_terrain(in: VertOut) -> @location(0) vec4<f32> {
  let sUV = clamp(in.shadowCoord.xy, vec2<f32>(0.001), vec2<f32>(0.999));
  let sDepth = clamp(in.shadowCoord.z - 0.0018, 0.0, 1.0);
  let rawShadow = textureSampleCompare(shadowMap, shadowSampler, sUV, sDepth);
  let inShadowBounds = in.shadowCoord.x >= 0.0 && in.shadowCoord.x <= 1.0
                    && in.shadowCoord.y >= 0.0 && in.shadowCoord.y <= 1.0
                    && in.shadowCoord.z >= 0.0 && in.shadowCoord.z <= 1.0;
  let shadow = select(1.0, mix(ren.skyAmbient.w, 1.0, rawShadow), (ren.flags.z & 1u) != 0u && inShadowBounds);

  let N = normalize(in.worldNormal);
  let L = normalize(ren.sunDir.xyz);
  let ndl = max(dot(N, L), 0.0);
  let hemi = N.y * 0.5 + 0.5;
  let flash = ren.groundAmbient.w;
  let ambient = mix(ren.groundAmbient.rgb, ren.skyAmbient.rgb, hemi) + vec3<f32>(0.55, 0.68, 1.0) * flash * (0.45 + 0.55 * hemi);
  let sunCol = ren.sunColor.rgb;
  let lightSum = ambient + sunCol * ndl * shadow;
  var col = in.color * lightSum;

  // Sample local wind & thermal/frost field + Lava biome molten magma channels!
  let lf = sampleWindTerrain(in.worldPos.xz);
  let time = ren.extra.x;
  let fBiome = evalBiomeWeights(in.worldPos.x, in.worldPos.z);

  // 🌋 Animated glowing molten lava rivers & incandescent cracks in Lava biome!
  if (fBiome.w3 > 0.15) {
    let lavaMask = smoothstep(-0.22, -0.78, in.worldPos.y) * fBiome.w3;
    let crackNoise = valueNoise2(in.worldPos.xz * 0.45 + vec2<f32>(time * 0.12, -time * 0.09));
    let crackLine = smoothstep(0.66, 0.78, crackNoise) * smoothstep(0.5, -0.3, in.worldPos.y) * fBiome.w3 * 0.55;
    let magma = clamp(lavaMask + crackLine, 0.0, 1.0);
    if (magma > 0.01) {
      let flow = valueNoise2(in.worldPos.xz * 0.65 + vec2<f32>(time * 0.45, time * 0.32));
      let pulse = 0.78 + 0.22 * sin(time * 3.8 + flow * 6.0);
      let lavaCol = mix(vec3<f32>(0.95, 0.18, 0.02), vec3<f32>(1.0, 0.86, 0.24), clamp(flow * pulse * 1.15, 0.0, 1.0));
      col = mix(col, lavaCol * 1.35, magma);
    }
  }

  // ❄️ Smooth Multi-Channel Global Weather Blending (ZERO abrupt snapping when switching weathers!)
  let V = normalize(ren.camPos.xyz - in.worldPos);
  let H = normalize(L + V);
  let wetW  = ren.weatherWeights.x;
  let snowW = ren.weatherWeights.y;
  let iceW  = ren.weatherWeights.z;
  let burnW = ren.weatherWeights.w;

  if (fBiome.w2 > 0.25) {
    let snowSpec = pow(max(dot(N, H), 0.0), 18.0) * fBiome.w2 * shadow;
    col += vec3<f32>(0.32, 0.44, 0.56) * snowSpec;
  }
  if (wetW > 0.01) {
    // 🌧️ Rain: smooth wet darkened soil + glossy wet specular reflection
    let wetSpec = pow(max(dot(N, H), 0.0), 34.0) * wetW * shadow;
    col = mix(col, col * vec3<f32>(0.70, 0.76, 0.88), wetW * 0.68);
    col += vec3<f32>(0.38, 0.52, 0.68) * wetSpec * 0.90;
  }
  if (snowW > 0.01) {
    // 🌨️ Snowfall: organic patchy-to-full progressive white snow blanket (lit by real celestial + sky light!)
    let sn = valueNoise2(in.worldPos.xz * 0.14);
    let snMask = smoothstep(0.0, 0.72, snowW * (0.65 + 0.65 * sn));
    col = mix(col, vec3<f32>(0.88, 0.92, 0.98) * lightSum, snMask * 0.88);
  }
  if (iceW > 0.01) {
    // 🧊 Deep Freeze: smooth glassy cyan glacial ice rime across terrain
    let iceSpec = pow(max(dot(N, H), 0.0), 28.0) * iceW * shadow;
    col = mix(col, vec3<f32>(0.52, 0.82, 0.98) * lightSum, iceW * 0.70);
    col += (vec3<f32>(0.45, 0.78, 1.0) * sunCol) * iceSpec * 0.85;
  }
  if (burnW > 0.01) {
    // 🔥 Inferno: smooth warm glowing ember haze & scorched tint
    col = mix(col, col * vec3<f32>(1.18, 0.82, 0.64), burnW * 0.58);
  }

  // Local Snow Accumulation from Snow / Blizzard Skills (covers ground in crisp white snow!)
  let localSnowT = sampleSnowTerrain(in.worldPos.xz);
  if (localSnowT > 0.02) {
    let snN = valueNoise2(in.worldPos.xz * 0.25);
    let snBlend = smoothstep(0.03, 0.55, localSnowT * (0.8 + 0.4 * snN));
    let snowLit = vec3<f32>(0.90, 0.94, 0.99) * lightSum;
    col = mix(col, snowLit, snBlend * 0.90);
  }
  if (lf.z > 0.08) {
    // Scorched ground & glowing ember veins under fire!
    let heatK = clamp(lf.z * 0.65, 0.0, 1.0);
    let pulse = 0.78 + 0.22 * sin(time * 9.0 + in.worldPos.x * 1.4 + in.worldPos.z * 1.3);
    col = mix(col, vec3<f32>(0.10, 0.06, 0.04), heatK * 0.65);
    col += vec3<f32>(1.0, 0.34, 0.05) * heatK * pulse * 0.55;
  }
  if (lf.w > 0.08) {
    // Frost rime coating the terrain under ice skills!
    let frostK = clamp(lf.w * 0.72, 0.0, 1.0);
    col = mix(col, vec3<f32>(0.68, 0.90, 1.0), frostK * 0.62);
  }

  let debugFlags = ren.flags.w;
  let gOrigin = ren.extra.yz;
  let cellSize = max(0.25, ren.wind3D.z);
  let gSizeF = max(32.0, ren.wind3D.x);
  let gSpan = gSizeF * cellSize;
  let relGrid = in.worldPos.xz - gOrigin;
  let inWindBox = relGrid.x >= 0.0 && relGrid.y >= 0.0 && relGrid.x <= gSpan && relGrid.y <= gSpan;

  // Optional Wind Field Overlay (V): animated flow chevrons + speed tint + adaptive 128m..384m boundary
  if ((debugFlags & 1u) != 0u && inWindBox) {
    let wSpd = length(lf.xy);
    let heatCol = mix(vec3<f32>(0.08, 0.45, 0.95), vec3<f32>(0.15, 0.98, 0.68), clamp(wSpd / 12.0, 0.0, 1.0));
    let hotCol = mix(heatCol, vec3<f32>(1.0, 0.38, 0.15), clamp((wSpd - 12.0) / 16.0, 0.0, 1.0));
    col = mix(col, hotCol, clamp(wSpd * 0.032, 0.0, 0.58));

    // Procedural animated directional flow ticks scaled cleanly with windCellSize
    if (wSpd > 0.8) {
      let cell = fract(in.worldPos.xz / (3.0 * cellSize)) - vec2<f32>(0.5);
      let wDir = lf.xy / wSpd;
      let along = dot(cell, wDir);
      let perp = abs(cell.x * (-wDir.y) + cell.y * wDir.x);
      let anim = fract(along - time * (0.4 + wSpd * 0.08)) - 0.5;
      let arrowMask = smoothstep(0.08, 0.02, perp) * smoothstep(0.32, 0.05, abs(anim));
      col += vec3<f32>(0.65, 0.95, 1.0) * arrowMask * min(0.75, wSpd * 0.05);
    }

    // Crisp cyan border of the active local wind simulation domain
    let edgeDist = min(min(relGrid.x, gSpan - relGrid.x), min(relGrid.y, gSpan - relGrid.y));
    if (edgeDist < 0.65 * cellSize) {
      col = mix(col, vec3<f32>(0.25, 0.95, 1.0), 0.9);
    }
  }

  // Optional Partitioned Chunk Overlay (B): Infinite 30m Streaming Chunks + Frustum visibility highlight
  if ((debugFlags & 2u) != 0u) {
    let chunkX = i32(floor(in.worldPos.x / 30.0));
    let chunkZ = i32(floor(in.worldPos.z / 30.0));
    let sx = u32(((chunkX % 8) + 8) % 8);
    let sz = u32(((chunkZ % 8) + 8) % 8);
    let cid = sz * 8u + sx;
    let isVis = select(
      ((ren.flags.y >> (cid - 32u)) & 1u) != 0u,
      ((ren.flags.x >> cid) & 1u) != 0u,
      cid < 32u
    );
    let cellMod = vec2<f32>(modPos(in.worldPos.x, 30.0) / 30.0, modPos(in.worldPos.z, 30.0) / 30.0);
    let border = min(min(cellMod.x, 1.0 - cellMod.x), min(cellMod.y, 1.0 - cellMod.y));
    if (isVis) {
      col += vec3<f32>(0.04, 0.14, 0.07);
    } else {
      col *= 0.65;
    }
    if (border < 0.014) {
      col = select(vec3<f32>(0.85, 0.35, 0.25), vec3<f32>(0.35, 1.0, 0.55), isVis);
    }
    // Also outline the active Local Wind Box in bright cyan to show it covers camera frustum!
    if (inWindBox) {
      let edgeDist = min(min(relGrid.x, gSpan - relGrid.x), min(relGrid.y, gSpan - relGrid.y));
      if (edgeDist < 0.65 * cellSize) {
        col = vec3<f32>(0.20, 0.92, 1.0);
      }
    }
  }

  // 3D Ground Cursor / Skill Range / Vegetation Brush Ring
  if (ren.cursorColor.w > 0.01 && ren.cursorInfo.z > 0.1) {
    let dCur = length(in.worldPos.xz - ren.cursorInfo.xy);
    let rad = ren.cursorInfo.z;
    let ring = smoothstep(0.38, 0.06, abs(dCur - rad));
    let innerDot = smoothstep(0.45, 0.15, dCur);
    let fill = select(0.0, 0.14 * smoothstep(rad, rad * 0.2, dCur), dCur < rad);
    col = mix(col, ren.cursorColor.rgb, clamp((ring * 0.85 + innerDot * 0.55 + fill) * ren.cursorColor.w, 0.0, 0.9));
  }

  // Dynamic Distance Fog + ACES Filmic Exposure Curve
  let dist = length(ren.camPos.xyz - in.worldPos);
  let macroT = f32(max(1u, (ren.flags.w >> 8u) & 255u));
  let fSc = select(1.0, macroT * 1.55, macroT > 1.05);
  let fog = smoothstep(46.0 * fSc, 142.0 * fSc, dist);
  col = mix(col, ren.fogColor.rgb, fog * ren.fogColor.w);
  col = acesToneMap(col, ren.sunColor.w);

  return vec4<f32>(col, 1.0);
}
`;

  // ===================== 6. Render Shader: Hero, 3D Interactive Objects & Skill VFX =====================
  const PROP_WGSL = COMMON_WGSL + /* wgsl */ `
struct PropUniforms {
  model: mat4x4<f32>,
  tint: vec4<f32>,    // r, g, b, alpha
  accent: vec4<f32>,  // glow/crystal color rgb, glowStrength
  windVec: vec4<f32>, // wx, wz, time, capeAmp
  pad: vec4<f32>,
};

@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(1) @binding(0) var<uniform> prop: PropUniforms;

struct VertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) vAttr: vec3<f32>, // bendWeight, partMask (1=cape, 2=emissive crystal/fire/ice), pad
};

struct VertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) partMask: f32,
};

@vertex
fn vs_prop(v: VertIn) -> VertOut {
  var out: VertOut;
  var lp = v.pos;
  // Wind-reactive cape / flame tongue animation when partMask == 1.0 or bendWeight > 0
  if (v.vAttr.x > 0.01 && prop.windVec.w > 0.001) {
    let bw = v.vAttr.x;
    let t = prop.windVec.z;
    let wave = sin(t * 9.5 + lp.x * 5.0 - lp.y * 4.0) * 0.14 * bw * prop.windVec.w;
    lp.z -= bw * prop.windVec.w * 0.45;
    lp.x += wave;
    lp.y += abs(wave) * 0.45;
  }

  let wp = (prop.model * vec4<f32>(lp, 1.0)).xyz;
  let wn = normalize((prop.model * vec4<f32>(v.normal, 0.0)).xyz);
  out.clipPos = ren.viewProj * vec4<f32>(wp, 1.0);
  out.worldPos = wp;
  out.worldNormal = wn;
  out.color = v.color;
  out.partMask = v.vAttr.y;
  return out;
}

@vertex
fn vs_prop_shadow(v: VertIn) -> @builtin(position) vec4<f32> {
  let wp = (prop.model * vec4<f32>(v.pos, 1.0)).xyz;
  return ren.lightViewProj * vec4<f32>(wp, 1.0);
}

@fragment
fn fs_prop(in: VertOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let L = normalize(ren.sunDir.xyz);
  let V = normalize(ren.camPos.xyz - in.worldPos);
  let H = normalize(L + V);
  let ndl = max(dot(N, L), 0.0);
  let hemi = N.y * 0.5 + 0.5;
  let flash = ren.groundAmbient.w;
  let ambient = mix(ren.groundAmbient.rgb, ren.skyAmbient.rgb, hemi) * 1.15 + vec3<f32>(0.55, 0.68, 1.0) * flash * (0.45 + 0.55 * hemi);
  let sunCol = ren.sunColor.rgb;
  let lightSum = ambient + sunCol * ndl;
  var col = in.color * prop.tint.rgb * lightSum;

  // Glowing arcane crystals / flames / frost shards / enchanted weapon edges / lightning runes (partMask > 1.5)
  if (in.partMask > 1.5) {
    col = mix(col, prop.accent.rgb * 1.85, clamp(prop.accent.w, 0.0, 1.0));
  }

  // Smooth Global Weather Effects on ALL 3D Objects (Wetness, Snow Caps, Ice Crust, Heat Scorch!)
  let wetW  = ren.weatherWeights.x;
  let snowW = ren.weatherWeights.y;
  let iceW  = ren.weatherWeights.z;
  let burnW = ren.weatherWeights.w;

  if (wetW > 0.01 && in.partMask < 1.5) {
    let wetSpec = pow(max(dot(N, H), 0.0), 42.0) * wetW;
    let wetFres = pow(1.0 - max(dot(N, V), 0.0), 3.0) * wetW * 0.25;
    col = mix(col, col * vec3<f32>(0.72, 0.78, 0.88), wetW * 0.55);
    col += (vec3<f32>(0.55, 0.72, 0.92) * (sunCol + ambient * 0.8)) * (wetSpec * 0.85 + wetFres);
  }
  if (snowW > 0.01 && in.partMask < 1.5) {
    let topSnow = smoothstep(0.24, 0.72, N.y) * snowW;
    col = mix(col, vec3<f32>(0.90, 0.94, 0.99) * lightSum, topSnow * 0.88);
  }
  if (iceW > 0.01 && in.partMask < 1.5) {
    let fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    let spec = pow(max(dot(N, H), 0.0), 30.0);
    col = mix(col, vec3<f32>(0.54, 0.86, 1.0) * lightSum, iceW * 0.62);
    col += vec3<f32>(0.45, 0.84, 1.0) * (ambient + sunCol * 0.5) * fres * iceW + sunCol * spec * iceW * 0.65;
  }
  if (burnW > 0.01 && in.partMask < 1.5) {
    let fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    col = mix(col, col * vec3<f32>(1.15, 0.78, 0.58), burnW * 0.45);
    col += vec3<f32>(1.0, 0.36, 0.06) * fres * burnW * 0.55;
  }

  col = acesToneMap(col, ren.sunColor.w);
  return vec4<f32>(col, prop.tint.a);
}

@fragment
fn fs_vfx(in: VertOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let V = normalize(ren.camPos.xyz - in.worldPos);
  let edge = 0.45 + 0.55 * abs(dot(N, V));
  let col = prop.tint.rgb * (1.1 + prop.accent.w * 0.5);
  return vec4<f32>(col, prop.tint.a * edge);
}
`;

  // ===================== 7. Render Shader: GPU Billboards for Airborne Dust & VFX Particles =====================
  const PARTICLE_RENDER_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;

struct VertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) color: vec3<f32>,
  @location(2) alpha: f32,
};

fn pcgRenderFloat(input: u32) -> f32 {
  var state = input * 747796405u + 2891336453u;
  var word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return f32((word >> 22u) ^ word) / 4294967295.0;
}

@vertex
fn vs_particle(@builtin(vertex_index) vIdx: u32, @builtin(instance_index) instIdx: u32) -> VertOut {
  var out: VertOut;
  let p = particles[instIdx];
  let size = p.velSize.w;
  if (size <= 0.002 || p.posLife.w <= 0.0) {
    out.clipPos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    return out;
  }

  let corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, 1.0), vec2<f32>(-1.0, 1.0)
  );
  let c = corners[vIdx];

  // Velocity-aligned aerodynamic streak orientation for fast wind streaks AND tumbling cut-grass blades (kind == 4.0)!
  let spd = length(p.velSize.xyz);
  var wp = p.posLife.xyz;
  if (p.colKind.w > 5.5) {
    // 🌧️ Raindrop streak: thin glistening streak aligned cleanly along falling velocity!
    let vDir = select(vec3<f32>(0.0, -1.0, 0.0), p.velSize.xyz / spd, spd > 0.2);
    let viewDir = normalize(ren.camPos.xyz - p.posLife.xyz);
    let rawSide = cross(viewDir, vDir);
    let sideLen = length(rawSide);
    let sideDir = select(ren.camRight.xyz, rawSide / sideLen, sideLen > 0.01);
    let rainLen = size * 10.5;
    let rainWid = size * 0.42;
    wp = p.posLife.xyz + vDir * (c.x * rainLen) + sideDir * (c.y * rainWid);
  } else if (p.colKind.w > 3.5 && p.colKind.w < 4.5) {
    // Cut grass blade sliver: elongated green leaf/blade aligned with flight/tumble!
    let vDir = select(vec3<f32>(0.0, 1.0, 0.0), p.velSize.xyz / spd, spd > 0.2);
    let viewDir = normalize(ren.camPos.xyz - p.posLife.xyz);
    let rawSide = cross(viewDir, vDir);
    let sideLen = length(rawSide);
    let sideDir = select(ren.camRight.xyz, rawSide / sideLen, sideLen > 0.01);
    let bladeLen = size * 3.1;
    let bladeWid = size * 0.72;
    wp = p.posLife.xyz + vDir * (c.x * bladeLen) + sideDir * (c.y * bladeWid);
  } else if ((p.colKind.w > 2.5 && p.colKind.w < 3.5 && spd > 5.0) || (p.colKind.w < 3.5 && spd > 12.0)) {
    let vDir = p.velSize.xyz / spd;
    let viewDir = normalize(ren.camPos.xyz - p.posLife.xyz);
    let rawSide = cross(viewDir, vDir);
    let sideLen = length(rawSide);
    let sideDir = select(ren.camRight.xyz, rawSide / sideLen, sideLen > 0.01);
    let streakLen = size * (1.2 + min((spd - 5.0) * 0.18, 4.2));
    let streakWid = size * 0.65;
    wp = p.posLife.xyz + vDir * (c.x * streakLen) + sideDir * (c.y * streakWid);
  } else {
    let right = ren.camRight.xyz * (c.x * size);
    let up = ren.camUp.xyz * (c.y * size);
    wp = p.posLife.xyz + right + up;
  }

  out.clipPos = ren.viewProj * vec4<f32>(wp, 1.0);
  out.uv = c;
  out.color = p.colKind.xyz;
  // Smooth fade-in and fade-out for ambient dust; crisp full opacity for cut grass & wood chips!
  var lifeFade = clamp(p.posLife.w * 2.5, 0.0, 1.0);
  if (p.colKind.w < 0.5) {
    let maxLife = 4.0 + pcgRenderFloat(instIdx * 17u + 3u) * 5.0;
    let fadeOut = smoothstep(0.0, 1.0, p.posLife.w);
    let fadeIn = smoothstep(0.0, 0.85, max(0.0, maxLife - p.posLife.w));
    lifeFade = fadeOut * fadeIn;
  }
  let baseAlpha = select(select(0.76, 0.96, p.colKind.w > 3.5), 0.48, p.colKind.w < 0.5);
  out.alpha = baseAlpha * lifeFade;
  return out;
}

@fragment
fn fs_particle(in: VertOut) -> @location(0) vec4<f32> {
  let r2 = dot(in.uv, in.uv);
  if (r2 > 1.0) { discard; }
  let soft = pow(1.0 - r2, 1.6);
  return vec4<f32>(in.color * (1.0 + soft * 0.30), soft * in.alpha);
}
`;

  // ===================== 8. Compute Shader: GPU 3D Rolling Wood Logs Physics (Ignitable & Weighted!) =====================
  const LOG_SIM_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read> windField: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> logs: array<LogBody>;
@group(0) @binding(3) var<storage, read_write> fireSpreadBuf: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(5) var<storage, read_write> statsBuf: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read> liftField: array<vec4<f32>>;

fn logPcg(input: u32) -> f32 {
  var st = input * 747796405u + 2891336453u;
  var w = ((st >> ((st >> 28u) + 4u)) ^ st) * 277803737u;
  return f32((w >> 22u) ^ w) / 4294967295.0;
}

fn sampleWindLog3D(worldPos: vec3<f32>) -> vec4<f32> {
  let gSize = sim.u2.z;
  let cellSize = sim.u2.w;
  let local = (worldPos.xz - sim.u2.xy) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return vec4<f32>(0.0);
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let tx = local.x - f32(x0);
  let tz = local.y - f32(z0);
  let gs = i32(gSize);
  let gY = max(1, i32(sim.u9.x));
  let relY = max(0.0, worldPos.y - terrainHeight(worldPos.x, worldPos.z));
  let iy = clamp(i32(floor(relY / max(0.5, sim.u9.y))), 0, gY - 1);
  let yOff = iy * gs * gs;
  let c00 = windField[yOff + z0 * gs + x0];
  let c10 = windField[yOff + z0 * gs + x0 + 1];
  let c01 = windField[yOff + (z0 + 1) * gs + x0];
  let c11 = windField[yOff + (z0 + 1) * gs + x0 + 1];
  return mix(mix(c00, c10, tx), mix(c01, c11, tx), tz);
}

fn sampleLiftLog3D(worldPos: vec3<f32>) -> f32 {
  let gSize = sim.u2.z;
  let cellSize = sim.u2.w;
  let local = (worldPos.xz - sim.u2.xy) / cellSize - vec2<f32>(0.5, 0.5);
  if (local.x < 0.0 || local.y < 0.0 || local.x >= gSize - 1.0 || local.y >= gSize - 1.0) {
    return 0.0;
  }
  let x0 = i32(floor(local.x));
  let z0 = i32(floor(local.y));
  let gs = i32(gSize);
  let gY = max(1, i32(sim.u9.x));
  let relY = max(0.0, worldPos.y - terrainHeight(worldPos.x, worldPos.z));
  let iy = clamp(i32(floor(relY / max(0.5, sim.u9.y))), 0, gY - 1);
  return liftField[(iy * gs + z0) * gs + x0].x;
}

fn terrainSlopeXZ(x: f32, z: f32) -> vec2<f32> {
  let e = 0.35;
  let dhx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2.0 * e);
  let dhz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2.0 * e);
  return vec2<f32>(dhx, dhz);
}

@compute @workgroup_size(64)
fn cs_log_sim(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx >= arrayLength(&logs)) { return; }

  var lb = logs[idx];
  var life = lb.posLife.w;
  if (life <= 0.0) { return; }

  let dt = min(sim.u0.y, 0.033);
  let time = sim.u0.x;
  var pos = lb.posLife.xyz;
  var vel = lb.velRad.xyz;
  let rad = max(lb.velRad.w, 0.12);
  var yaw = lb.axisSpin.x;
  var roll = lb.axisSpin.y;
  var spinVel = lb.axisSpin.z;
  var pitch = lb.axisSpin.w;
  let sp = i32(round(lb.metaCol.x));
  var burnAmt = lb.metaCol.y; // >= 0.25 means actively IGNITED & burning!
  var frostAmt = lb.metaCol.z;
  let age = max(0.0, lb.metaCol.w - life);

  // 🪵 Zero-Overhead GPU Magnetic Vacuum Suction & Deferred Pickup for 3D Rolling Wood Logs!
  // Uses live hero pickupRadius (sim.u8.w: base 3.2m + Equipment Pickup Affix + Mecha Magnet Array + Refinery!)
  // Logs within pickupRadius visibly lift & zip magnetically into the hero, then harvest Timber/Charcoal/Frost!
  let pickupRad = max(3.2, sim.u8.w);
  let toHeroXZ = sim.u4.xz - pos.xz;
  let distHero = length(toHeroXZ);
  if (age > 0.35 && distHero < pickupRad && abs(pos.y - sim.u4.y) < 5.5) {
    let isCharLog = (sp == 6) || (burnAmt >= 0.40);
    let isFrostLog = (!isCharLog) && (frostAmt >= 0.45);
    let pullSpd = 15.5 + sim.u4.w * 1.35 + max(0.0, pickupRad - distHero) * 3.0;
    let stepDist = pullSpd * dt;

    if (distHero <= max(max(1.55, pickupRad * 0.26), stepDist * 1.35)) {
      if (isCharLog) {
        atomicAdd(&statsBuf[7], 1u);
      } else if (isFrostLog) {
        atomicAdd(&statsBuf[8], 1u);
      } else {
        atomicAdd(&statsBuf[6], 1u);
      }
      // Emit crisp GPU pickup burst particles right at the hero!
      let pCol = select(select(vec3<f32>(0.88, 0.66, 0.34), vec3<f32>(0.98, 0.48, 0.16), isCharLog), vec3<f32>(0.55, 0.94, 1.0), isFrostLog);
      for (var k = 0u; k < 5u; k = k + 1u) {
        let pSlot = 24576u + (atomicAdd(&statsBuf[4], 1u) % 4096u);
        let h0 = (idx * 31u + k * 97u) ^ u32(time * 60.0);
        let a = logPcg(h0) * 6.28318;
        particles[pSlot] = Particle(
          vec4<f32>(sim.u4.xyz + vec3<f32>(0.0, 0.95, 0.0), 0.55),
          vec4<f32>(cos(a) * 2.4, 3.6 + logPcg(h0 + 1u) * 2.2, sin(a) * 2.4, 0.11),
          vec4<f32>(pCol, 5.0)
        );
      }
      lb.posLife.w = 0.0;
      logs[idx] = lb;
      return;
    }

    // Smooth GPU Magnetic Homing Flight straight toward Hero!
    let dirH = toHeroXZ / max(distHero, 0.001);
    let blend = min(1.0, dt * 16.0);
    vel.x = mix(vel.x, dirH.x * pullSpd, blend);
    vel.z = mix(vel.z, dirH.y * pullSpd, blend);
    let targetY = sim.u4.y + 1.05;
    vel.y = (targetY - pos.y) * 9.5;
    pos += vel * dt;
    roll += dt * 12.0;
    yaw += dt * 4.5;
    life = max(life, 0.6); // Never despawn mid-vacuum!

    lb.posLife = vec4<f32>(pos, life);
    lb.velRad = vec4<f32>(vel, rad);
    lb.axisSpin = vec4<f32>(yaw, roll, spinVel, pitch);
    lb.metaCol = vec4<f32>(lb.metaCol.x, burnAmt, frostAmt, lb.metaCol.w);
    logs[idx] = lb;
    return;
  }

  // Sample Global Wind + True 3D Local Wind & Lift Field (vx, vy, vz, heat, frost) + Global Weather!
  let gWind = evalGlobalWind(pos.xz, time, sim.u1.xy, sim.u1.z, sim.u1.w);
  let lf = sampleWindLog3D(pos);
  let lfVy = sampleLiftLog3D(pos);
  let localSpd = length(lf.xy);
  if (abs(lfVy) > 2.2) {
    vel.y += lfVy * 0.42 * dt; // True 3D updrafts lift rolling logs; jet downwash presses them down!
  }
  let wMode = i32(round(sim.u8.x));
  let isRain = (wMode == 1 || wMode == 5);
  var heat = lf.z + select(0.0, 0.55, wMode == 4);
  var frost = lf.w + select(0.0, 0.45, wMode == 3);
  if (isRain) { heat *= 0.20; } // Rain / Thunderstorm suppresses fire!

  // 🔥 Flammable Wood Log Ignition & Self-Sustaining Fire (extinguished by Rain or Ice!)
  if (frost > 0.25 || isRain) {
    burnAmt = max(0.0, burnAmt - dt * select(3.0, 1.8, isRain));
    if (frost > 0.25) { frostAmt = min(1.0, frostAmt + frost * dt * 1.1); }
  } else {
    frostAmt = max(0.0, frostAmt - dt * 0.14);
    if (burnAmt >= 0.25) {
      // Actively burning! Self-sustains, chars toward 1.0, radiates heat back to fireSpreadBuf & emits flame sparks!
      burnAmt = min(1.0, burnAmt + dt * 0.20);
      life -= dt * 1.35; // Burns away faster while on fire!

      if (sim.u3.w > 0.5) {
        let localCell = floor((pos.xz - sim.u2.xy) / sim.u2.w);
        let gs = i32(sim.u2.z);
        let cx = i32(localCell.x);
        let cz = i32(localCell.y);
        if (cx >= 0 && cz >= 0 && cx < gs && cz < gs) {
          atomicAdd(&fireSpreadBuf[cz * gs + cx], 90u);
        }
      }

      // Emit live rising fire & ember sparks off burning logs!
      let tick = u32(time * 60.0);
      let rEmit = logPcg((idx * 67u) ^ (tick * 31u));
      if (rEmit < 0.35) {
        let slot = 24576u + (atomicAdd(&statsBuf[4], 1u) % 4096u);
        let r1 = logPcg(((idx * 19u) ^ (tick * 13u)) + 1u);
        let r2 = logPcg(((idx * 23u) ^ (tick * 17u)) + 2u);
        let fPos = pos + vec3<f32>((r1 - 0.5) * 0.9, rad * 0.8 + r2 * 0.3, (r2 - 0.5) * 0.9);
        let fVel = vec3<f32>(vel.x * 0.35 + (r1 - 0.5) * 1.4, 3.2 + r2 * 3.8, vel.z * 0.35 + (r2 - 0.5) * 1.4);
        let fCol = mix(vec3<f32>(1.0, 0.26, 0.03), vec3<f32>(1.0, 0.86, 0.24), r1);
        particles[slot] = Particle(vec4<f32>(fPos, 0.45 + r2 * 0.55), vec4<f32>(fVel, 0.11 + r1 * 0.09), vec4<f32>(fCol, 1.0));
      }
    } else if (heat > 0.26 && frostAmt < 0.18) {
      // Heating up toward ignition threshold (0.25)!
      burnAmt = min(1.0, burnAmt + heat * dt * 0.55);
    } else if (burnAmt > 0.0) {
      burnAmt = max(0.0, burnAmt - dt * 0.08);
    }
  }

  life -= dt;
  if (life <= 0.0) {
    lb.posLife.w = 0.0;
    logs[idx] = lb;
    return;
  }

  // ⚖️ Realistic Timber Mass in Kilograms (kg):
  // Birch (~55kg) < Palm (~68kg) < Pine/Deadwood (~85kg) < Dense Oak (~130kg), scaled by log cross-section!
  var massKg = 85.0;
  if (sp == 2) { massKg = 130.0; }     // Heavy dense Oak timber
  else if (sp == 3) { massKg = 55.0; } // Lighter slender Birch log
  else if (sp == 7) { massKg = 68.0; } // Fibrous Palm trunk
  let radScale = clamp(rad / 0.24, 0.75, 1.55);
  massKg *= radScale * radScale;
  if (isRain) { massKg *= 1.25; }  // Waterlogged timber is noticeably heavier in rain/storms!
  let invMass = 1.0 / massKg;

  let gnd = terrainHeight(pos.x, pos.z) + rad;
  let onGround = pos.y <= gnd + 0.08;

  // 1. Crisp Realistic Gravity (22.5 m/s^2 for tactile weighty feel!)
  vel.y -= 22.5 * dt;

  // 2. Newtonian Wind Drag Force (F = m * a) with Realistic Breakaway Threshold!
  // Normal 8.5 m/s breeze will NOT roll an 85 kg timber log; strong gusts/skills push & roll it heavily.
  let gSpd = length(gWind);
  var effGlobal = vec2<f32>(0.0);
  let gThresh = 12.0 + sqrt(massKg) * 0.75;
  if (gSpd > gThresh) {
    effGlobal = (gWind / gSpd) * (gSpd - gThresh) * 28.0;
  }
  var effLocal = vec2<f32>(0.0);
  let lThresh = 9.5 + sqrt(massKg) * 0.65;
  if (localSpd > lThresh) {
    effLocal = (lf.xy / localSpd) * (localSpd - lThresh) * 44.0;
  }
  let windAccelXZ = (effGlobal + effLocal) * select(1.15, 0.85, onGround) * invMass;
  vel.x += windAccelXZ.x * dt;
  vel.z += windAccelXZ.y * dt;

  // 3. Weight-Limited Aerodynamic Lift + Altitude Ceiling: heavy timber logs hop at most ~0.6–1.3m in tornadoes!
  let agl = max(0.0, pos.y - gnd);
  let maxAirH = clamp(32.0 / pow(massKg, 0.78) - 0.15, 0.0, 1.5);
  let liftThresh = 18.0 + sqrt(massKg) * 1.45;
  let maxLiftVy = clamp(7.2 - sqrt(massKg) * 0.42, 0.0, 4.4);
  if (localSpd > liftThresh && maxLiftVy > 0.2 && agl < maxAirH && vel.y < maxLiftVy) {
    let hFade = max(0.0, 1.0 - agl / max(0.2, maxAirH));
    let liftAcc = min((localSpd - liftThresh) * 32.0 * invMass, 28.0) * hFade;
    vel.y = min(maxLiftVy, vel.y + liftAcc * dt);
    spinVel += (localSpd - liftThresh) * 8.0 * invMass * dt;
  }

  // 4. 🔥 Subtle Thermal Convection (hot updrafts rattle/roll burning logs gently on ground; NEVER levitate 85 kg timber!)
  let totalHeat = heat + select(0.0, 0.40, burnAmt >= 0.25);
  if (totalHeat > 0.35) {
    let swAng = time * 4.2 + f32(idx) * 1.7;
    vel.x += cos(swAng) * totalHeat * 24.0 * invMass * dt;
    vel.z += sin(swAng) * totalHeat * 24.0 * invMass * dt;
    if (agl < 0.30 && vel.y < 1.0) {
      vel.y += min(totalHeat * 65.0 * invMass, 6.0) * dt;
    }
    spinVel += totalHeat * 18.0 * invMass * dt;
  }

  // 5. Hero physical kick / nudge when walking into logs (scaled by timber mass!)
  let toLog = pos.xz - sim.u4.xz;
  let dHero = length(toLog);
  if (dHero < 1.6 && dHero > 0.05 && abs(pos.y - sim.u4.y) < 1.8) {
    let kick = (toLog / dHero) * (120.0 + sim.u4.w * 28.0) * invMass * dt * 10.0;
    vel.x += kick.x;
    vel.z += kick.y;
  }

  // 6. Terrain Slope Rolling & Heavy Timber Rolling Resistance
  if (onGround) {
    let slope = terrainSlopeXZ(pos.x, pos.z);
    vel.x -= slope.x * 10.5 * dt;
    vel.z -= slope.y * 10.5 * dt;
    let dampCoeff = select(select(2.4 + sqrt(massKg) * 0.14, 0.38, wMode == 3), 3.4 + sqrt(massKg) * 0.18, isRain);
    let rollDamp = exp(-dt * dampCoeff);
    vel.x *= rollDamp;
    vel.z *= rollDamp;
  } else {
    let airDamp = exp(-dt * 0.45);
    vel.x *= airDamp;
    vel.z *= airDamp;
  }

  let vMag = length(vel);
  if (vMag > 22.0) { vel *= (22.0 / vMag); }

  pos += vel * dt;

  // Ground collision & heavy timber thud bounce
  let newGnd = terrainHeight(pos.x, pos.z) + rad;
  if (pos.y < newGnd) {
    pos.y = newGnd;
    if (vel.y < -1.8) {
      vel.y = -vel.y * 0.16;
    } else {
      vel.y = 0.0;
    }
  }

  // 7. Cylinder Rolling Alignment & Angular Rotation
  let horizSpd = length(vel.xz);
  if (pos.y <= newGnd + 0.12) {
    if (horizSpd > 0.18) {
      let vDir = vel.xz / horizSpd;
      let targetYaw = atan2(vDir.x, vDir.y);
      var dYaw = targetYaw - yaw;
      if (dYaw > 3.1415926) { dYaw -= 6.2831853; }
      if (dYaw < -3.1415926) { dYaw += 6.2831853; }
      if (dYaw > 1.5707963) { dYaw -= 3.1415926; }
      if (dYaw < -1.5707963) { dYaw += 3.1415926; }
      yaw += dYaw * min(1.0, dt * 6.0);
      let rollSign = select(-1.0, 1.0, dot(vDir, vec2<f32>(sin(yaw), cos(yaw))) >= 0.0);
      roll += rollSign * (horizSpd * dt / rad);
    }
    pitch *= exp(-dt * 8.0);
    spinVel *= exp(-dt * 4.5);
  } else {
    roll += (spinVel + horizSpd * 0.35) * dt;
    pitch += (spinVel * 0.6 + 1.4) * dt;
    yaw += spinVel * 0.3 * dt;
  }

  lb.posLife = vec4<f32>(pos, life);
  lb.velRad = vec4<f32>(vel, rad);
  lb.axisSpin = vec4<f32>(yaw, roll, spinVel, pitch);
  lb.metaCol = vec4<f32>(lb.metaCol.x, burnAmt, frostAmt, lb.metaCol.w);
  logs[idx] = lb;
}
`;

  // ===================== 9. Render Shader: GPU Instanced 3D LowPoly Wood Logs (Main + Shadow) =====================
  const LOG_RENDER_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(0) @binding(1) var<storage, read> logs: array<LogBody>;
@group(0) @binding(2) var shadowMap: texture_depth_2d;
@group(0) @binding(3) var shadowSampler: sampler_comparison;

struct VertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) vAttr: vec3<f32>, // bendWeight, partMask (0=bark, 1=cutWoodEndCap), pad
};

struct VertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) fx: vec2<f32>, // burnAmount (>=0.25 ignited!), frostAmount
  @location(4) shadowCoord: vec3<f32>,
};

fn transformLogVert(v: VertIn, lb: LogBody) -> array<vec3<f32>, 2> {
  let life = lb.posLife.w;
  if (life <= 0.001) {
    return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
  }
  let fadeScale = smoothstep(0.0, 1.4, life);
  let rad = lb.velRad.w * fadeScale;
  if (rad <= 0.002) {
    return array<vec3<f32>, 2>(vec3<f32>(0.0, -9999.0, 0.0), vec3<f32>(0.0, 1.0, 0.0));
  }

  let yaw = lb.axisSpin.x;
  let roll = lb.axisSpin.y;
  let pitch = lb.axisSpin.w;

  let cr = cos(roll); let sr = sin(roll);
  let p1 = vec3<f32>(v.pos.x, v.pos.y * cr - v.pos.z * sr, v.pos.y * sr + v.pos.z * cr);
  let n1 = vec3<f32>(v.normal.x, v.normal.y * cr - v.normal.z * sr, v.normal.y * sr + v.normal.z * cr);

  let cp = cos(pitch); let sp = sin(pitch);
  let p2 = vec3<f32>(p1.x * cp - p1.y * sp, p1.x * sp + p1.y * cp, p1.z);
  let n2 = vec3<f32>(n1.x * cp - n1.y * sp, n1.x * sp + n1.y * cp, n1.z);

  let cy = cos(yaw); let sy = sin(yaw);
  let p3 = vec3<f32>(p2.x * cy - p2.z * sy, p2.y, p2.x * sy + p2.z * cy);
  let n3 = normalize(vec3<f32>(n2.x * cy - n2.z * sy, n2.y, n2.x * sy + n2.z * cy));

  return array<vec3<f32>, 2>(lb.posLife.xyz + p3 * rad, n3);
}

@vertex
fn vs_log_main(v: VertIn, @builtin(instance_index) instIdx: u32) -> VertOut {
  var out: VertOut;
  let lb = logs[instIdx];
  let wpN = transformLogVert(v, lb);
  if (wpN[0].y < -5000.0) {
    out.clipPos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    return out;
  }

  let sp = i32(round(lb.metaCol.x));
  var barkTint = vec3<f32>(0.42, 0.28, 0.18); // Pine
  if (sp == 2) { barkTint = vec3<f32>(0.36, 0.24, 0.14); }      // Oak
  else if (sp == 3) { barkTint = vec3<f32>(0.90, 0.89, 0.84); } // Birch white bark!
  else if (sp == 6) { barkTint = vec3<f32>(0.18, 0.15, 0.14); } // Volcanic DeadTree charred bark!
  else if (sp == 7) { barkTint = vec3<f32>(0.54, 0.40, 0.24); } // Tropical Palm warm tan bark!

  out.color = select(v.color * barkTint, v.color, v.vAttr.y > 0.5);
  out.clipPos = ren.viewProj * vec4<f32>(wpN[0], 1.0);
  out.worldPos = wpN[0];
  out.worldNormal = wpN[1];
  out.fx = lb.metaCol.yz;
  let lp = ren.lightViewProj * vec4<f32>(wpN[0], 1.0);
  let ndc = lp.xyz / lp.w;
  out.shadowCoord = vec3<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, ndc.z);
  return out;
}

@fragment
fn fs_log_main(in: VertOut) -> @location(0) vec4<f32> {
  let sUV = clamp(in.shadowCoord.xy, vec2<f32>(0.001), vec2<f32>(0.999));
  let sDepth = clamp(in.shadowCoord.z - 0.0022, 0.0, 1.0);
  let rawShadow = textureSampleCompare(shadowMap, shadowSampler, sUV, sDepth);
  let inShadowBounds = in.shadowCoord.x >= 0.0 && in.shadowCoord.x <= 1.0
                    && in.shadowCoord.y >= 0.0 && in.shadowCoord.y <= 1.0
                    && in.shadowCoord.z >= 0.0 && in.shadowCoord.z <= 1.0;
  let shadow = select(1.0, mix(ren.skyAmbient.w, 1.0, rawShadow), (ren.flags.z & 1u) != 0u && inShadowBounds);

  let N = normalize(in.worldNormal);
  let L = normalize(ren.sunDir.xyz);
  let ndl = max(dot(N, L), 0.0);
  let hemi = N.y * 0.5 + 0.5;
  let flash = ren.groundAmbient.w;
  let ambient = mix(ren.groundAmbient.rgb, ren.skyAmbient.rgb, hemi) + vec3<f32>(0.55, 0.68, 1.0) * flash * (0.45 + 0.55 * hemi);
  let sunCol = ren.sunColor.rgb;
  let lightSum = ambient + sunCol * ndl * shadow;
  var col = in.color * lightSum;

  // 🔥 Ignited Burning Wood Log: dark charring + pulsing glowing orange-yellow fire cracks!
  let burnAmt = in.fx.x;
  if (burnAmt > 0.02) {
    let time = ren.extra.x;
    col = mix(col, vec3<f32>(0.06, 0.045, 0.04) * lightSum, smoothstep(0.05, 0.72, burnAmt));
    if (burnAmt >= 0.22) {
      let flicker = 0.68 + 0.32 * sin(time * 17.0 + in.worldPos.x * 5.0 + in.worldPos.z * 4.3);
      let crackN = valueNoise2(in.worldPos.xz * 2.6 + vec2<f32>(0.0, -time * 3.8));
      let ember = smoothstep(0.18, 0.78, crackN);
      let glow = mix(vec3<f32>(1.0, 0.22, 0.02), vec3<f32>(1.0, 0.88, 0.28), ember * flicker);
      col += glow * ember * clamp(burnAmt * 1.4, 0.35, 1.35) * 1.45;
    }
  }
  let frost = max(in.fx.y, ren.weatherWeights.z * 0.85);
  if (frost > 0.02) {
    col = mix(col, vec3<f32>(0.62, 0.90, 1.0) * lightSum, frost * 0.72);
  }
  if (ren.weatherWeights.x > 0.01) {
    let V = normalize(ren.camPos.xyz - in.worldPos);
    let H = normalize(L + V);
    let wetSpec = pow(max(dot(N, H), 0.0), 38.0) * ren.weatherWeights.x * shadow;
    col = mix(col, col * vec3<f32>(0.72, 0.78, 0.86), ren.weatherWeights.x * 0.55);
    col += (vec3<f32>(0.55, 0.74, 0.95) * (sunCol + ambient * 0.6)) * wetSpec * 0.8;
  }
  if (ren.weatherWeights.y > 0.01) {
    let topSnow = smoothstep(0.25, 0.72, N.y) * ren.weatherWeights.y;
    col = mix(col, vec3<f32>(0.90, 0.94, 0.99) * lightSum, topSnow * 0.85);
  }

  let dist = length(ren.camPos.xyz - in.worldPos);
  let macroT = f32(max(1u, (ren.flags.w >> 8u) & 255u));
  let fSc = select(1.0, macroT * 1.55, macroT > 1.05);
  let fog = smoothstep(46.0 * fSc, 142.0 * fSc, dist);
  col = mix(col, ren.fogColor.rgb, fog * ren.fogColor.w);
  col = acesToneMap(col, ren.sunColor.w);
  return vec4<f32>(col, 1.0);
}

@vertex
fn vs_log_shadow(v: VertIn, @builtin(instance_index) instIdx: u32) -> @builtin(position) vec4<f32> {
  let lb = logs[instIdx];
  let wpN = transformLogVert(v, lb);
  if (wpN[0].y < -5000.0) { return vec4<f32>(2.0, 2.0, 2.0, 1.0); }
  return ren.lightViewProj * vec4<f32>(wpN[0], 1.0);
}
`;

  // ===================== 2b. Niagara GPU Frustum Cull & Per-Asset Indirect Draw Compaction =====================
  const VEG_CULL_WGSL = COMMON_WGSL + /* wgsl */ `
struct VegCullUniforms {
  planes: array<vec4<f32>, 6>,
  counts: vec4<u32>, // totalVegCapacity, assetCount, 0, 0
};

struct DrawIndirectArgs {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
};

@group(0) @binding(0) var<uniform> cullU: VegCullUniforms;
@group(0) @binding(1) var<storage, read> veg: array<VegInstance>;
@group(0) @binding(2) var<storage, read> assetTable: array<AssetPhys>;
@group(0) @binding(3) var<storage, read> assetOffsets: array<u32>;
@group(0) @binding(4) var<storage, read_write> indirectArgs: array<DrawIndirectArgs>;
@group(0) @binding(5) var<storage, read_write> visibleIndices: array<u32>;

@compute @workgroup_size(256)
fn cs_veg_cull(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx >= cullU.counts.x) { return; }

  let inst = veg[idx];
  let sc = inst.base.w;
  if (sc <= 0.001) { return; }
  // Dead / vanished particles never enter the Vertex Shader!
  let st = inst.status.x;
  if (st > 2.5 && st < 3.5) { return; }

  let sp = u32(round(inst.params.y));
  if (sp >= cullU.counts.y) { return; }

  let ap = assetTable[sp];
  let center = inst.base.xyz + vec3<f32>(0.0, ap.p2.z * sc, 0.0);
  let rad = max(1.0, ap.p2.w * sc);

  // 6-Plane Camera Frustum Sphere Test (matches M.extractFrustumPlanes)
  for (var i = 0u; i < 6u; i = i + 1u) {
    let pl = cullU.planes[i];
    if (dot(pl.xyz, center) + pl.w < -rad) { return; }
  }

  let localSlot = atomicAdd(&indirectArgs[sp].instanceCount, 1u);
  let baseOff = assetOffsets[sp];
  visibleIndices[baseOff + localSlot] = idx;
}
`;

  // ===================== 10. GPU-Instanced 3D Local Wind Vector Arrow Debug Visualizer =====================
  // Renders live 3D directional arrows across the terrain-following 3D voxel volume!
  // Color coding: Gold/Orange = +vy thermal/vortex updraft | Cyan/Mint = horizontal wind | Violet/Blue = -vy jet downwash | Red = fierce gust!
  const WIND3D_DEBUG_WGSL = COMMON_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> ren: RenderUniforms;
@group(0) @binding(1) var<storage, read> windField: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> liftField: array<vec4<f32>>;

struct ArrowOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) col: vec4<f32>,
};

// Procedural 9-vertex crisp 3D double-finned arrow pointing along +Z (0..1) — zero vertex buffer needed!
fn arrowLocalVert(vid: u32) -> vec3<f32> {
  switch (vid) {
    // Horizontal diamond blade (shaft + arrowhead)
    case 0u: { return vec3<f32>(-0.07, 0.0, 0.00); }
    case 1u: { return vec3<f32>( 0.07, 0.0, 0.00); }
    case 2u: { return vec3<f32>( 0.00, 0.0, 0.68); }
    case 3u: { return vec3<f32>(-0.22, 0.0, 0.60); }
    case 4u: { return vec3<f32>( 0.22, 0.0, 0.60); }
    case 5u: { return vec3<f32>( 0.00, 0.0, 1.00); }
    // Vertical fin for unmistakable 3D pitch readability from top-down camera!
    case 6u: { return vec3<f32>( 0.0, -0.07, 0.00); }
    case 7u: { return vec3<f32>( 0.0,  0.07, 0.00); }
    case 8u: { return vec3<f32>( 0.0,  0.00, 0.68); }
    case 9u: { return vec3<f32>( 0.0, -0.22, 0.60); }
    case 10u:{ return vec3<f32>( 0.0,  0.22, 0.60); }
    default: { return vec3<f32>( 0.0,  0.00, 1.00); }
  }
}

@vertex
fn vs_wind3d_debug(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> ArrowOut {
  var out: ArrowOut;
  let gXZ = max(32u, u32(ren.wind3D.x));
  let gY  = max(8u,  u32(ren.wind3D.y));
  let cellXZ = max(0.5, ren.wind3D.z);
  let cellY  = max(0.5, ren.wind3D.w);

  // Sample every 2nd voxel in X, Y, Z (e.g. 32x8x32 = 8,192 crisp 3D probes on 64x16x64!)
  let strideXZ = 2u;
  let strideY  = 2u;
  let pXZ = gXZ / strideXZ;
  let pY  = gY  / strideY;
  if (iid >= pXZ * pY * pXZ) {
    out.clipPos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    out.col = vec4<f32>(0.0);
    return out;
  }

  let px = iid % pXZ;
  let rem = iid / pXZ;
  let pz = rem % pXZ;
  let py = rem / pXZ;

  let ix = px * strideXZ;
  let iy = py * strideY;
  let iz = pz * strideXZ;
  let idx = (iy * gXZ + iz) * gXZ + ix;

  let w = windField[idx];
  let l = liftField[idx];
  let vel = vec3<f32>(w.x, l.x, w.y);
  let spd = length(vel);

  // Cull quiet voxels cleanly so only active 3D wind/updraft/downwash structures draw!
  if (spd < 1.1) {
    out.clipPos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    out.col = vec4<f32>(0.0);
    return out;
  }

  let wx = ren.extra.y + (f32(ix) + 0.5) * cellXZ;
  let wz = ren.extra.z + (f32(iz) + 0.5) * cellXZ;
  let wy = terrainHeight(wx, wz) + (f32(iy) + 0.5) * cellY;
  let origin = vec3<f32>(wx, wy, wz);

  let fwd = vel / spd;
  let refUp = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(fwd.y) > 0.92);
  let right = normalize(cross(refUp, fwd));
  let up = cross(fwd, right);

  let lenScale = clamp(0.75 + spd * 0.14, 0.85, 3.6) * max(1.0, cellXZ * 0.55);
  let lv = arrowLocalVert(vid);
  let worldPos = origin + (right * lv.x + up * lv.y + fwd * lv.z) * lenScale;

  // Color code by vertical lift ratio & speed!
  let liftFrac = clamp(fwd.y, -1.0, 1.0);
  var c = mix(vec3<f32>(0.22, 0.86, 1.0), vec3<f32>(0.32, 1.0, 0.68), clamp(spd / 16.0, 0.0, 1.0));
  if (liftFrac > 0.12) {
    // Updraft (+vy): Bright Gold -> Blazing Orange!
    c = mix(c, vec3<f32>(1.0, 0.72, 0.16), smoothstep(0.12, 0.72, liftFrac));
  } else if (liftFrac < -0.12) {
    // Downwash (-vy): Deep Electric Violet / Cobalt!
    c = mix(c, vec3<f32>(0.68, 0.34, 1.0), smoothstep(0.12, 0.72, -liftFrac));
  }
  if (spd > 24.0) {
    c = mix(c, vec3<f32>(1.0, 0.28, 0.24), clamp((spd - 24.0) / 22.0, 0.0, 0.85));
  }
  let tipBright = select(0.82, 1.18, vid == 5u || vid == 11u);
  let alpha = clamp(0.35 + spd * 0.045, 0.35, 0.92);

  out.clipPos = ren.viewProj * vec4<f32>(worldPos, 1.0);
  out.col = vec4<f32>(c * tipBright, alpha);
  return out;
}

@fragment
fn fs_wind3d_debug(in: ArrowOut) -> @location(0) vec4<f32> {
  return in.col;
}
`;

  WF.Shaders = {
    WIND_SIM_WGSL,
    WIND_MC_WGSL,
    WIND3D_DEBUG_WGSL,
    VEG_SIM_WGSL,
    VEG_CULL_WGSL,
    PARTICLE_SIM_WGSL,
    LOG_SIM_WGSL,
    VEG_RENDER_WGSL,
    LOG_RENDER_WGSL,
    TERRAIN_WGSL,
    PROP_WGSL,
    PARTICLE_RENDER_WGSL,
  };
})();
