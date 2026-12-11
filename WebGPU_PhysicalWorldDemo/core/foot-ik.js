// core/foot-ik.js — Reusable Procedural 2-Bone Foot IK, Ground Slope Adaptation & Automatic Turn-in-Place Gait Solver
// Shared by: Human Hero (paperdoll.js), Bipedal & Hexapod Mecha (mecha.js), and any external Mod legged chassis!
(function () {
  const WF = (window.WF = window.WF || {});

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Terrain height + surface normal sampler (gracefully falls back to flat ground if WF.terrainHeight unavailable)
  function sampleGround(x, z, groundYFn) {
    const fn = groundYFn || WF.terrainHeight;
    if (typeof fn !== 'function') return { y: 0, nx: 0, ny: 1, nz: 0 };
    const y = fn(x, z);
    const eps = 0.28;
    const hL = fn(x - eps, z);
    const hR = fn(x + eps, z);
    const hD = fn(x, z - eps);
    const hU = fn(x, z + eps);
    let nx = hL - hR;
    let ny = 2.0 * eps;
    let nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1.0;
    return { y, nx: nx / len, ny: ny / len, nz: nz / len };
  }

  // ===================== 1. Analytical 2-Bone 3D IK Solver =====================
  // Solves exact 3D knee & clamped foot world positions given hip, target foot, bone lengths L1/L2, and knee pole direction.
  function solveTwoBoneIK(hip, target, L1, L2, poleDir) {
    const dx = target[0] - hip[0];
    const dy = target[1] - hip[1];
    const dz = target[2] - hip[2];
    const rawDist = Math.hypot(dx, dy, dz);
    const minD = Math.abs(L1 - L2) + 0.004;
    const maxD = (L1 + L2) * 0.996;
    const d = clamp(rawDist, minD, maxD);

    let ux = 0, uy = -1, uz = 0;
    if (rawDist > 1e-5) {
      ux = dx / rawDist;
      uy = dy / rawDist;
      uz = dz / rawDist;
    }

    // Law of cosines: distance along hip->foot axis & perpendicular knee bend height
    const a = (L1 * L1 - L2 * L2 + d * d) / (2.0 * d);
    const hSq = L1 * L1 - a * a;
    const h = hSq > 0 ? Math.sqrt(hSq) : 0;

    // Project poleDir perpendicular to unit bone-chord u
    let px = poleDir[0], py = poleDir[1], pz = poleDir[2];
    const dot = px * ux + py * uy + pz * uz;
    px -= dot * ux;
    py -= dot * uy;
    pz -= dot * uz;
    let pLen = Math.hypot(px, py, pz);
    if (pLen < 1e-4) {
      // Safe orthogonal fallback when target is nearly collinear with poleDir
      const fx = Math.abs(uy) < 0.9 ? 0 : 1;
      const fy = Math.abs(uy) < 0.9 ? 1 : 0;
      const fz = 0;
      px = uy * fz - uz * fy;
      py = uz * fx - ux * fz;
      pz = ux * fy - uy * fx;
      pLen = Math.hypot(px, py, pz) || 1.0;
    }
    px /= pLen;
    py /= pLen;
    pz /= pLen;

    const knee = [
      hip[0] + ux * a + px * h,
      hip[1] + uy * a + py * h,
      hip[2] + uz * a + pz * h,
    ];
    const foot = [
      hip[0] + ux * d,
      hip[1] + uy * d,
      hip[2] + uz * d,
    ];
    return { knee, foot, dist: d, stretched: rawDist > maxD };
  }

  // ===================== 2. Gimbal-Lock-Free 3D Bone & Grounded Foot Matrices =====================
  // Builds a column-major 4x4 matrix placing a mesh defined from (0, 0, 0) down to (0, -unitLen, 0)
  // directly between world points A (start joint) and B (end joint), with local +Z facing hintDir!
  function makeBoneMatrix(ax, ay, az, bx, by, bz, hintX, hintY, hintZ, sx, sz, unitLen = 1.0) {
    let ux = ax - bx, uy = ay - by, uz = az - bz;
    let len = Math.hypot(ux, uy, uz);
    if (len < 1e-5) {
      ux = 0; uy = 1; uz = 0;
      len = unitLen;
    } else {
      ux /= len; uy /= len; uz /= len;
    }

    // right = normalize(cross(up, hint))
    let rx = uy * hintZ - uz * hintY;
    let ry = uz * hintX - ux * hintZ;
    let rz = ux * hintY - uy * hintX;
    let rLen = Math.hypot(rx, ry, rz);
    if (rLen < 1e-4) {
      const fx = Math.abs(ux) < 0.8 ? 1 : 0;
      const fz = Math.abs(ux) < 0.8 ? 0 : 1;
      rx = uy * fz;
      ry = uz * fx - ux * fz;
      rz = -uy * fx;
      rLen = Math.hypot(rx, ry, rz) || 1.0;
    }
    rx /= rLen; ry /= rLen; rz /= rLen;

    // fwd = cross(right, up) -> orthonormal right-handed basis [right, up, fwd]
    const fx = ry * uz - rz * uy;
    const fy = rz * ux - rx * uz;
    const fz = rx * uy - ry * ux;
    const sy = len / Math.max(1e-4, unitLen);

    return [
      rx * sx, ry * sx, rz * sx, 0,
      ux * sy, uy * sy, uz * sy, 0,
      fx * sz, fy * sz, fz * sz, 0,
      ax, ay, az, 1,
    ];
  }

  // Builds a grounded foot/boot matrix aligned to footYaw + terrain slope normal + optional mid-step toe pitch!
  function makeFootMatrix(fx, fy, fz, footYaw, footPitch, sx, sy, sz, nx = 0, ny = 1, nz = 0) {
    const f0x = Math.sin(footYaw), f0z = Math.cos(footYaw);
    // right = normalize(cross(N, fwd0))
    let rx = ny * f0z;
    let ry = nz * f0x - nx * f0z;
    let rz = -ny * f0x;
    const rLen = Math.hypot(rx, ry, rz) || 1.0;
    rx /= rLen; ry /= rLen; rz /= rLen;

    // fwd = cross(right, N)
    const bx = ry * nz - rz * ny;
    const by = rz * nx - rx * nz;
    const bz = rx * ny - ry * nx;

    // Tilt around right axis by footPitch (positive pitch dips toe slightly during swing)
    const cp = Math.cos(footPitch), sp = Math.sin(footPitch);
    const ux = nx * cp - bx * sp;
    const uy = ny * cp - by * sp;
    const uz = nz * cp - bz * sp;
    const zx = bx * cp + nx * sp;
    const zy = by * cp + ny * sp;
    const zz = bz * cp + nz * sp;

    return [
      rx * sx, ry * sx, rz * sx, 0,
      ux * sy, uy * sy, uz * sy, 0,
      zx * sz, zy * sz, zz * sz, 0,
      fx, fy, fz, 1,
    ];
  }

  // ===================== 3. Stateful Procedural Foot-Lock & Automatic Turn-in-Place Rig =====================
  function createRig(cfg) {
    const defs = cfg.feet || [];
    const syncGroup = !!cfg.syncGroup;
    const stepDistBase = cfg.stepDist ?? 0.52;
    const stepYawThresh = cfg.stepYaw ?? 0.40;
    const settleDistBase = cfg.settleDist ?? 0.14;
    const settleYawThresh = cfg.settleYaw ?? 0.16;
    const stepDurBase = cfg.stepDuration ?? 0.22;
    const stepHeightBase = cfg.stepHeight ?? 0.24;
    const velLead = cfg.velLead ?? 0.16;
    const maxLeadBase = cfg.maxLead ?? 0.56;
    const angLead = cfg.angLead ?? 0.18;
    const maxPelvisDropBase = cfg.maxPelvisDrop ?? 0.34;
    const maxFootLagBase = cfg.maxFootLag ?? (syncGroup ? 1.45 : 1.02);

    let initialized = false;
    let pelvisDrop = 0;
    let impactDip = 0;
    let strideDip = 0;
    let supportRoll = 0;
    let stompPauseTimer = 0;
    let hipYaw = 0;
    let bobY = 0;
    let stepCount = 0;
    let lastGroupStepped = -1;

    const feet = defs.map((d, idx) => ({
      idx,
      id: d.id || `foot_${idx}`,
      group: d.group ?? (idx % 2),
      restX: d.restX || 0,
      restZ: d.restZ || 0,
      yawOffset: d.yawOffset || 0,
      worldPos: [0, 0, 0],
      worldYaw: 0,
      groundNormal: [0, 1, 0],
      stepping: false,
      stepT: 0,
      stepDur: stepDurBase,
      stepArcH: stepHeightBase,
      startPos: [0, 0, 0],
      endPos: [0, 0, 0],
      startYaw: 0,
      endYaw: 0,
      liftFrac: 0,
      idealPos: [0, 0, 0],
      idealYaw: 0,
      distErr: 0,
      yawErr: 0,
    }));

    function reset() {
      initialized = false;
      pelvisDrop = 0;
      impactDip = 0;
      strideDip = 0;
      supportRoll = 0;
      stompPauseTimer = 0;
      bobY = 0;
      lastGroupStepped = -1;
      for (const f of feet) {
        f.stepping = false;
        f.stepT = 0;
        f.liftFrac = 0;
      }
    }

    function snapAll(x, z, yaw, sc, groundYFn) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (const f of feet) {
        const wx = x + cy * (f.restX * sc) + sy * (f.restZ * sc);
        const wz = z - sy * (f.restX * sc) + cy * (f.restZ * sc);
        const g = sampleGround(wx, wz, groundYFn);
        f.worldPos[0] = wx;
        f.worldPos[1] = g.y;
        f.worldPos[2] = wz;
        f.worldYaw = yaw + f.yawOffset;
        f.groundNormal[0] = g.nx;
        f.groundNormal[1] = g.ny;
        f.groundNormal[2] = g.nz;
        f.stepping = false;
        f.stepT = 0;
        f.liftFrac = 0;
      }
      hipYaw = yaw;
      pelvisDrop = 0;
      bobY = 0;
      initialized = true;
    }

    function startStep(f, dur, arcH) {
      f.stepping = true;
      f.stepT = 0;
      f.stepDur = dur;
      f.stepArcH = arcH;
      f.startPos[0] = f.worldPos[0];
      f.startPos[1] = f.worldPos[1];
      f.startPos[2] = f.worldPos[2];
      f.endPos[0] = f.idealPos[0];
      f.endPos[1] = f.idealPos[1];
      f.endPos[2] = f.idealPos[2];
      f.startYaw = f.worldYaw;
      f.endYaw = f.idealYaw;
      lastGroupStepped = f.group;
      stepCount++;
    }

    function update(dt, state) {
      const {
        x, z, yaw,
        vx = 0, vz = 0,
        yawVel = 0,
        scale = 1.0,
        massKg = 75,
        walkSpeed = 9.5,
        flightAlt = 0,
        isThrusterGlide = false,
        isDashing = false,
        groundYFn,
        onPlant,
      } = state;

      const sc = Math.max(0.25, scale);
      const speed = Math.hypot(vx, vz);
      const absYawVel = Math.abs(yawVel);
      const safeDt = clamp(dt, 0.0001, 0.05);

      // Weight & Froude-number similarity scaling:
      // Humans (~75kg) -> 0; Boss Titans (13.6t) -> ~1.45; 50m Wonder-Class Colossi (1800t) -> ~2.25 (1.6-2.0s monumental strides!)
      const baseHeavy = clamp((massKg - 1200) / 8500, 0, 1.55);
      const colossusExtra = massKg > 40000 ? clamp(Math.log10(massKg / 40000) * 0.42, 0, 0.75) : 0;
      const heaviness = baseHeavy + colossusExtra;
      const scalePow = Math.pow(Math.max(1.0, sc), 0.65);
      const weightDurMul = scalePow * (1.0 + heaviness * 0.56);

      if (stompPauseTimer > 0) stompPauseTimer = Math.max(0, stompPauseTimer - safeDt);
      impactDip *= Math.exp(-safeDt * (9.0 - Math.min(4.0, heaviness * 2.5)));

      if (!initialized) {
        snapAll(x, z, yaw, sc, groundYFn);
      } else {
        // Teleport / respawn guard
        let maxTeleportDist = 0;
        for (const f of feet) {
          const d = Math.hypot(x - f.worldPos[0], z - f.worldPos[2]);
          if (d > maxTeleportDist) maxTeleportDist = d;
        }
        if (maxTeleportDist > Math.max(5.5, 4.8 * sc)) {
          snapAll(x, z, yaw, sc, groundYFn);
        }
      }

      // 0. Thruster-Glide / Aerial Flight Stance:
      // ONLY triggered when a thruster/flight attachment (Seraphim Wings flight, Vector Thruster boost, Hover, Mod Dash) or Human Dodge is actively boosting!
      // Regular walking & Shift sprinting NEVER slide — legs always step cleanly on the ground!
      const dashMode = !!(isThrusterGlide || isDashing || flightAlt > 0.18);
      if (dashMode) {
        stompPauseTimer = 0;
        const mvYaw = speed > 0.5 ? Math.atan2(vx, vz) : yaw;
        const mCy = Math.cos(mvYaw), mSy = Math.sin(mvYaw);
        const yCy = Math.cos(yaw), ySy = Math.sin(yaw);
        const blend = Math.min(1, safeDt * 24.0);
        for (let i = 0; i < feet.length; i++) {
          const f = feet[i];
          f.stepping = false;
          f.stepT = 0;
          let tx, tz, hoverH;
          if (syncGroup) {
            // Hexapod: tuck 6 legs neatly inward & lifted slightly in an aggressive pounce/boost skim!
            tx = x + yCy * (f.restX * sc * 0.84) + ySy * (f.restZ * sc * 0.84);
            tz = z - ySy * (f.restX * sc * 0.84) + yCy * (f.restZ * sc * 0.84);
            hoverH = (0.22 + (f.group === 0 ? 0.08 : 0.0)) * sc;
          } else {
            // Biped Armored-Core thruster glide: lead foot braced slightly forward, rear foot tucked athletically under knee!
            const fwdOff = (f.group === 0 ? 0.34 : -0.26) * sc;
            tx = x + yCy * (f.restX * sc) + mSy * fwdOff;
            tz = z - ySy * (f.restX * sc) + mCy * fwdOff;
            hoverH = (f.group === 0 ? 0.14 : 0.24) * sc;
          }
          const g = sampleGround(tx, tz, groundYFn);
          // Velocity feed-forward eliminates steady-state lag completely even at 44 m/s boost or mid-air flight!
          f.worldPos[0] += vx * safeDt;
          f.worldPos[2] += vz * safeDt;
          f.worldPos[0] += (tx - f.worldPos[0]) * blend;
          f.worldPos[1] += (g.y + flightAlt + hoverH - f.worldPos[1]) * blend;
          f.worldPos[2] += (tz - f.worldPos[2]) * blend;
          f.worldYaw += wrapAngle(mvYaw + f.yawOffset - f.worldYaw) * blend;
          f.groundNormal[0] = 0;
          f.groundNormal[1] = 1;
          f.groundNormal[2] = 0;
          f.liftFrac = 0.65;
          f.idealPos[0] = tx; f.idealPos[1] = g.y; f.idealPos[2] = tz;
          f.distErr = 0; f.yawErr = 0;
        }
        hipYaw += wrapAngle(mvYaw - hipYaw) * Math.min(1, safeDt * 16.0);
        pelvisDrop *= Math.exp(-safeDt * 12.0);
        strideDip += (0.10 * sc - strideDip) * Math.min(1, safeDt * 12.0);
        supportRoll *= Math.exp(-safeDt * 12.0);
        bobY += (0.08 * sc - bobY) * Math.min(1, safeDt * 12.0);
        return {
          feet,
          pelvisDrop: pelvisDrop + strideDip,
          impactDip: 0,
          supportRoll,
          hipYaw,
          bobY,
          anyStepping: true,
          stepCount,
        };
      }

      // 1. Closed-Form Symmetric Kinematic Stride Law:
      // Every foot lands boldly at +F IN FRONT of hip and lifts off symmetrically at -F BEHIND hip!
      // Exact steady-state law: (T_swing + T_pause) = 2 * F / speed -> guarantees B == F (1:1 symmetry, ZERO drag, ZERO hopping!)
      const isSprinting = speed > Math.max(3.0, walkSpeed * 1.12);
      const strideHalf = stepDistBase * sc * (isSprinting ? 1.16 : 1.05);
      const maxFootLag = Math.max(strideHalf * 1.48, maxFootLagBase * sc);
      const settleDist = settleDistBase * sc;

      const mvX = speed > 0.25 ? (vx / speed) : 0;
      const mvZ = speed > 0.25 ? (vz / speed) : 0;
      const moveRamp = clamp(speed / Math.max(1.2, walkSpeed * 0.30), 0, 1.0);
      const fwdReach = strideHalf * 1.16 * moveRamp; // Bold +F forward reach in front of hip!
      const leadX = mvX * fwdReach;
      const leadZ = mvZ * fwdReach;

      const predYaw = yaw + clamp(yawVel * angLead * (1.0 + heaviness * 0.25), -0.52, 0.52);
      const pCy = Math.cos(predYaw), pSy = Math.sin(predYaw);
      const yCy = Math.cos(yaw), ySy = Math.sin(yaw);

      // Exact closed-form 1:1 symmetric stride law: v * (T_swing + 2 * T_pause) = 1.96 * F -> B_max == F (0.98..1.05 symmetry!)
      const isIdle = speed < 0.25 && absYawVel < 0.35;
      const normSpeed = speed / Math.pow(Math.max(1.0, sc), 0.78);
      const paceFactor = clamp(1.0 + normSpeed * 0.08 + absYawVel * 0.16, 1.0, heaviness > 0.35 ? 1.50 : 2.10);
      const froudeDur = (stepDurBase * weightDurMul) / paceFactor;
      const F = Math.max(strideHalf * 0.85, fwdReach);
      const pauseSpanFrac = heaviness > 0.12 ? (syncGroup ? 0.08 : 0.12) : 0.04; // p = pauseSpanFrac * F
      const swingSpanFrac = 1.94 - 2.0 * pauseSpanFrac;                           // s + 2p = 1.94 * F -> B_max ≈ 0.94 * F!
      const kinematicSwing = speed > 0.6 ? ((swingSpanFrac * F) / speed) : froudeDur;
      const dynDur = clamp(Math.min(froudeDur * 1.25, kinematicSwing), 0.13, Math.max(0.85, Math.min(2.4, stepDurBase * weightDurMul * 1.35)));
      const maxSafePause = speed > 0.6 ? clamp((pauseSpanFrac * F) / speed, 0, Math.min(0.38, heaviness * 0.16)) : Math.min(0.32, heaviness * 0.14);

      // Compute live hip home & bold forward landing target for every foot
      for (const f of feet) {
        const homeX = x + yCy * (f.restX * sc) + ySy * (f.restZ * sc);
        const homeZ = z - ySy * (f.restX * sc) + yCy * (f.restZ * sc);
        const ix = x + pCy * (f.restX * sc) + pSy * (f.restZ * sc) + leadX;
        const iz = z - pSy * (f.restX * sc) + pCy * (f.restZ * sc) + leadZ;
        const g = sampleGround(ix, iz, groundYFn);
        f.homeX = homeX;
        f.homeZ = homeZ;
        f.idealPos[0] = ix;
        f.idealPos[1] = g.y;
        f.idealPos[2] = iz;
        f.idealYaw = predYaw + f.yawOffset;
        f.homeErr = Math.hypot(f.worldPos[0] - homeX, f.worldPos[2] - homeZ);
        f.signedFwd = speed > 0.25
          ? ((f.worldPos[0] - homeX) * mvX + (f.worldPos[2] - homeZ) * mvZ)
          : 0;
        f.distErr = Math.hypot(ix - f.worldPos[0], iz - f.worldPos[2]);
        f.yawErr = Math.abs(wrapAngle(yaw + f.yawOffset - f.worldYaw));
      }

      // 2. Advance active stepping feet
      const steppingGroups = new Set();
      let maxLift = 0;
      let rollBias = 0;
      for (const f of feet) {
        if (!f.stepping) {
          // Keep planted foot solidly glued to ground height & slope normal!
          const g = sampleGround(f.worldPos[0], f.worldPos[2], groundYFn);
          f.worldPos[1] = g.y;
          f.groundNormal[0] = g.nx;
          f.groundNormal[1] = g.ny;
          f.groundNormal[2] = g.nz;
          f.liftFrac = 0;
          continue;
        }
        f.stepT += safeDt / Math.max(0.08, f.stepDur);
        // Zero-lag direct tracking of live forward target so the swinging foot ALWAYS lands squarely at +1.12*R IN FRONT of the hip!
        f.endPos[0] = f.idealPos[0];
        f.endPos[1] = f.idealPos[1];
        f.endPos[2] = f.idealPos[2];
        f.endYaw = f.idealYaw;

        if (f.stepT >= 1.0) {
          f.stepping = false;
          f.stepT = 1.0;
          f.liftFrac = 0;
          f.worldPos[0] = f.endPos[0];
          f.worldPos[2] = f.endPos[2];
          const g = sampleGround(f.worldPos[0], f.worldPos[2], groundYFn);
          f.worldPos[1] = g.y;
          f.worldYaw = f.endYaw;
          f.groundNormal[0] = g.nx;
          f.groundNormal[1] = g.ny;
          f.groundNormal[2] = g.nz;
          // Heavy hydraulic stomp-down shock absorption + kinematically safe double-support beat!
          if (heaviness > 0.10) {
            impactDip = Math.min(0.28 * sc, impactDip + (0.055 + heaviness * 0.095) * sc);
            stompPauseTimer = Math.max(stompPauseTimer, Math.min(maxSafePause, heaviness * (syncGroup ? 0.09 : 0.14)));
          }
          if (typeof onPlant === 'function') {
            onPlant(f, f.worldPos, sc);
          }
        } else {
          steppingGroups.add(f.group);
          const t = f.stepT;
          // Smooth forward sweep + heavy deliberate lift -> decisive stomp-down arc!
          const horizT = t * t * (3.0 - 2.0 * t);
          const arcPhase = Math.pow(t, 1.0 - Math.min(0.22, heaviness * 0.18));
          const arc = Math.sin(arcPhase * Math.PI);
          f.liftFrac = arc;
          if (arc > maxLift) maxLift = arc;
          if (!syncGroup && Math.abs(f.restX) > 0.05) {
            rollBias += (f.restX > 0 ? -1 : 1) * arc;
          }
          const wx = f.startPos[0] + (f.endPos[0] - f.startPos[0]) * horizT;
          const wz = f.startPos[2] + (f.endPos[2] - f.startPos[2]) * horizT;
          const baseY = f.startPos[1] + (f.endPos[1] - f.startPos[1]) * horizT;
          const midG = sampleGround(wx, wz, groundYFn);
          const clearY = Math.max(baseY, midG.y);
          f.worldPos[0] = wx;
          f.worldPos[1] = clearY + arc * f.stepArcH;
          f.worldPos[2] = wz;
          f.worldYaw = f.startYaw + wrapAngle(f.endYaw - f.startYaw) * horizT;
          f.groundNormal[0] = midG.nx * (1 - arc * 0.65);
          f.groundNormal[1] = midG.ny * (1 - arc * 0.65) + arc * 0.65;
          f.groundNormal[2] = midG.nz * (1 - arc * 0.65);
        }
      }

      // 3. Trigger symmetric alternating forward steps — NEVER lift both feet airborne simultaneously!
      let bestCandidate = null;
      let bestScore = 0;
      for (const f of feet) {
        if (f.stepping) continue;
        const otherInAir = steppingGroups.size > 0 && !steppingGroups.has(f.group);
        // Strict grounded biped invariant: never break alternating gait unless extreme >1.85*R knockback stretch!
        const extremeEmergency = f.homeErr > strideHalf * 1.85;
        if (otherInAir && !extremeEmergency) continue;
        if (stompPauseTimer > 0 && f.signedFwd > -(fwdReach * 1.08)) continue;

        const rearTrigger = speed > 0.35 && f.signedFwd < -(fwdReach * 0.72);
        const startMoveTrigger = speed > 0.55 && steppingGroups.size === 0 && f.signedFwd < -(strideHalf * 0.10) && f.distErr > strideHalf * 0.78;
        const dRatio = f.homeErr / Math.max(0.05, strideHalf * 0.96);
        const yRatio = f.yawErr / Math.max(0.05, stepYawThresh);
        const needsStep = rearTrigger || startMoveTrigger || dRatio >= 1.0 || yRatio >= 1.0;
        const needsSettle = isIdle && steppingGroups.size === 0 && stompPauseTimer <= 0 && (f.homeErr > settleDist || f.yawErr > settleYawThresh);
        if (!needsStep && !needsSettle) continue;

        const altBonus = (f.group !== lastGroupStepped) ? 0.25 : 0.0;
        const rearUrgency = f.signedFwd < 0 ? (-f.signedFwd / Math.max(0.05, strideHalf)) : 0;
        const score = Math.max(dRatio, yRatio, rearUrgency) + altBonus + (needsSettle ? 0.05 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = f;
        }
      }

      if (bestCandidate) {
        const calcArc = (f) => {
          const span = Math.hypot(f.idealPos[0] - f.worldPos[0], f.idealPos[2] - f.worldPos[2]);
          const intensity = clamp(span / Math.max(0.1, strideHalf * 1.6), 0.48, 1.32);
          return stepHeightBase * sc * intensity;
        };
        // Crisp first takeoff step from standing rest (0 -> +R) uses shorter duration so the rear support foot never falls behind!
        const isFirstLaunchStep = speed > 0.55 && bestCandidate.signedFwd > -(strideHalf * 0.36);
        const stepDurNow = isFirstLaunchStep ? Math.max(0.13, dynDur * 0.58) : dynDur;
        if (syncGroup) {
          const grp = bestCandidate.group;
          for (const f of feet) {
            if (f.group === grp && !f.stepping) {
              startStep(f, stepDurNow, calcArc(f));
            }
          }
        } else {
          startStep(bestCandidate, stepDurNow, calcArc(bestCandidate));
        }
      }

      // 3b. Hard Physical Max-Reach Leash: guarantees NO leg can EVER drag far behind the hip at any speed!
      for (const f of feet) {
        const ldx = f.worldPos[0] - f.homeX;
        const ldz = f.worldPos[2] - f.homeZ;
        const lag = Math.hypot(ldx, ldz);
        if (lag > maxFootLag && lag > 1e-4) {
          const pull = maxFootLag / lag;
          f.worldPos[0] = f.homeX + ldx * pull;
          f.worldPos[2] = f.homeZ + ldz * pull;
          if (!f.stepping) {
            const g = sampleGround(f.worldPos[0], f.worldPos[2], groundYFn);
            f.worldPos[1] = g.y;
          }
        }
      }

      // 4. Compute natural pelvis height adaptation (slopes + stride crouch + heavy stomp shock-absorber dip!) & weight-shift roll
      const centerY = sampleGround(x, z, groundYFn).y;
      let lowestFootDelta = 0;
      let sumSin = 0, sumCos = 0;
      for (const f of feet) {
        const fy = f.stepping ? Math.min(f.startPos[1], f.endPos[1]) : f.worldPos[1];
        const dy = fy - centerY;
        if (dy < lowestFootDelta) lowestFootDelta = dy;
        const cleanYaw = f.worldYaw - f.yawOffset;
        sumSin += Math.sin(cleanYaw);
        sumCos += Math.cos(cleanYaw);
      }
      const targetDrop = clamp(-lowestFootDelta * 0.78, 0, maxPelvisDropBase * sc);
      pelvisDrop += (targetDrop - pelvisDrop) * Math.min(1, safeDt * 14.0);

      // Slight walking crouch for heavy bipeds so longer strides stay comfortably within 2-bone knee reach!
      const wantStrideDip = (!syncGroup && heaviness > 0.15 && speed > 0.4)
        ? Math.min(0.16 * sc, (speed / Math.max(4.0, 7.0 * sc)) * 0.18 * sc * heaviness)
        : 0;
      strideDip += (wantStrideDip - strideDip) * Math.min(1, safeDt * 7.0);

      const avgFootYaw = Math.atan2(sumSin, sumCos);
      const targetHipYaw = avgFootYaw + wrapAngle(yaw - avgFootYaw) * 0.25;
      hipYaw += wrapAngle(targetHipYaw - hipYaw) * Math.min(1, safeDt * 12.0);

      // Subtle step weight bounce minus hydraulic stomp compression
      const targetBob = maxLift * (0.048 + heaviness * 0.025) * sc;
      bobY += (targetBob - bobY) * Math.min(1, safeDt * (15.0 - Math.min(6.0, heaviness * 4.5)));

      // Weight-shift torso roll (heavy Titans rock subtly onto their planted support foot!)
      const targetRoll = rollBias * (0.035 + heaviness * 0.055);
      supportRoll += (targetRoll - supportRoll) * Math.min(1, safeDt * 9.0);

      return {
        feet,
        pelvisDrop: pelvisDrop + strideDip + impactDip,
        impactDip,
        supportRoll,
        hipYaw,
        bobY,
        anyStepping: steppingGroups.size > 0 || !!bestCandidate,
        stepCount,
      };
    }

    return {
      feet,
      update,
      reset,
      getStepCount: () => stepCount,
      getHipYaw: () => hipYaw,
      getPelvisDrop: () => pelvisDrop,
    };
  }

  WF.FootIK = {
    wrapAngle,
    sampleGround,
    solveTwoBoneIK,
    makeBoneMatrix,
    makeFootMatrix,
    createRig,
  };
})();
