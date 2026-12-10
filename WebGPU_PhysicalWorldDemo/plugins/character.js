// plugins/character.js — Decoupled Character Ability, Stat Modifier & Action-Movement Controller
// Cleanly separates Hardware Input (InputIntent: keyboard/mouse/touch/AI) from Character Capabilities
// (Base Attributes + Equipment StatPipeline + Custom Modifiers -> Movement, Casting, Charging & Dash rules).
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== 1. Configurable Base Character Capabilities =====================
  const base = {
    moveSpeed: 9.5,                 // Base run speed (m/s)
    sprintMult: 1.55,               // Sprint multiplier when holding Shift
    massKg: 85,                     // Physical mass (kg) — heavier units turn & accelerate with weightier inertia
    turnRate: 11.5,                 // Max angular turn speed (rad/s) toward mouse cursor (upper turret / hero)
    chassisTurnRate: 8.5,           // Lower chassis/hull turn rate (rad/s) for split-hull vehicles & walkers
    locomotionMode: 'human',        // 'human' | 'dread' | 'sentinel' | 'hexapod' | 'wheeled' | 'tracked' | 'hover'
    accelRate: 11.5,                // Startup acceleration responsiveness (1/s)
    decelRate: 9.5,                 // Braking deceleration responsiveness (1/s)
    faceCursor: true,               // Twin-stick aim: smoothly face mouse cursor while strafing in any direction
    castMovePenalty: 1.00,          // 1.00 = 100% speed penalty while charging spells (0.0 = full run speed!)
    weaponChargePenalty: 0.50,      // 0.50 = 50% speed penalty while charging weapon/unarmed attack
    castCancelAtFullPenalty: true,  // When effective castMovePenalty >= 0.99, movement input cancels spell cast
    dashInterruptsCast: true,       // Whether triggering Dash interrupts an active spell charge
    castChargeTime: 1.35,           // Base time (s) to reach 100% full spell charge
    weaponChargeTime: 1.10,         // Base time (s) to reach 100% full weapon charge
    castTapThreshold: 0.12,         // Tap vs Hold threshold for spells (s)
    weaponTapThreshold: 0.14,       // Tap vs Hold threshold for weapon attacks (s)
    dashDuration: 0.38,             // Dash duration (s)
    dashSpeedMult: 3.2,             // Dash speed multiplier over base moveSpeed (min 24 m/s)
  };

  // Extensible runtime modifiers: Map<id, (eff, base, eqStats) => void>
  // Plugins, buffs, custom gear or scripts can register modifiers without touching input or engine code!
  const _modifiers = new Map();

  // Cached effective character capabilities (recomputed ONLY on config/equip/modifier change — 0 alloc/frame!)
  const effective = {
    moveSpeed: 9.5,
    sprintMult: 1.55,
    massKg: 85,
    turnRate: 11.5,
    chassisTurnRate: 8.5,
    locomotionMode: 'human',
    accelRate: 11.5,
    decelRate: 9.5,
    faceCursor: true,
    castMovePenalty: 1.00,
    castMoveSpeedMult: 0.0,
    weaponChargePenalty: 0.50,
    weaponChargeMoveMult: 0.50,
    castCancelAtFullPenalty: true,
    dashInterruptsCast: true,
    castChargeTime: 1.35,
    weaponChargeTime: 1.10,
    chargeSpeedMul: 1.0,
    dashSpeed: 30.4,
    dashDuration: 0.38,
    canMoveWhileCasting: false,
  };

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function recompute() {
    const eq = WF.Equipment?.stats || null;
    const mvMul  = eq ? (eq.moveSpeedMul || 1.0) : 1.0;
    const chgMul = eq ? (eq.chargeSpeedMul || 1.0) : 1.0;
    const dshMul = eq ? (eq.dashSpeedMul || 1.0) : 1.0;
    const castPenRed = eq ? (eq.castMovePenaltyRed || 0.0) : 0.0;
    const wpnPenRed  = eq ? (eq.weaponChargePenaltyRed || 0.0) : 0.0;

    effective.moveSpeed            = base.moveSpeed * mvMul;
    effective.sprintMult           = base.sprintMult;
    effective.massKg               = base.massKg;
    effective.turnRate             = base.turnRate;
    effective.chassisTurnRate      = base.chassisTurnRate;
    effective.locomotionMode       = base.locomotionMode;
    effective.accelRate            = base.accelRate;
    effective.decelRate            = base.decelRate;
    effective.faceCursor           = !!base.faceCursor;
    effective.castMovePenalty      = clamp01(base.castMovePenalty - castPenRed);
    effective.castMoveSpeedMult    = 1.0 - effective.castMovePenalty;
    effective.weaponChargePenalty  = clamp01(base.weaponChargePenalty - wpnPenRed);
    effective.weaponChargeMoveMult = 1.0 - effective.weaponChargePenalty;
    effective.castCancelAtFullPenalty = !!base.castCancelAtFullPenalty;
    effective.dashInterruptsCast   = !!base.dashInterruptsCast;
    effective.chargeSpeedMul       = Math.max(0.25, chgMul);
    effective.castChargeTime       = Math.max(0.28, base.castChargeTime / effective.chargeSpeedMul);
    effective.weaponChargeTime     = Math.max(0.28, base.weaponChargeTime / effective.chargeSpeedMul);
    effective.dashSpeed            = Math.max(24.0, base.moveSpeed * base.dashSpeedMult) * dshMul;
    effective.dashDuration         = base.dashDuration;

    // Run any custom external capability modifiers
    for (const fn of _modifiers.values()) {
      try { fn(effective, base, eq); } catch (err) { console.warn('[Character] modifier error:', err); }
    }

    effective.castMovePenalty      = clamp01(effective.castMovePenalty);
    effective.castMoveSpeedMult    = 1.0 - effective.castMovePenalty;
    effective.weaponChargePenalty  = clamp01(effective.weaponChargePenalty);
    effective.weaponChargeMoveMult = 1.0 - effective.weaponChargePenalty;
    effective.canMoveWhileCasting  = effective.castMovePenalty < 0.99;

    WF.EventBus?.emit('character:statsChanged', { base, effective });
    return effective;
  }

  function setBase(patch) {
    if (!patch) return effective;
    Object.assign(base, patch);
    return recompute();
  }

  function addModifier(id, fn) {
    if (!id || typeof fn !== 'function') return;
    _modifiers.set(id, fn);
    recompute();
  }

  function removeModifier(id) {
    if (_modifiers.delete(id)) recompute();
  }

  // ===================== 2. Decoupled Action-Movement Controller Step =====================
  // InputIntent is pure hardware intent:
  //   { moveX, moveZ, moveMag, sprintHeld, aimX, aimZ, aimValid, dashPressed, dashDirX, dashDirZ }
  // CharacterController decides how this hero's abilities respond to that intent!
  function step(dt, intent, ctx) {
    const { hero, state, cancelSkillCharge, resolveObstacleCircle, onDash } = ctx;
    const sc = state.skillCharge;
    const atk = state.basicAttack;

    // Keep state durations synced with effective capabilities
    sc.maxDur = effective.castChargeTime;
    atk.chargeDuration = effective.weaponChargeTime;

    // 1. Dash Intent
    if (intent.dashPressed) {
      if (sc.active && effective.dashInterruptsCast) {
        cancelSkillCharge('🚫 冲刺打断蓄力，施法已取消');
      }
      hero.dashDirX = intent.dashDirX;
      hero.dashDirZ = intent.dashDirZ;
      hero.dashTimer = effective.dashDuration;
      onDash?.(hero.dashDirX, hero.dashDirZ);
    }

    // 2. Spell Charge Rule (driven purely by effective.castMovePenalty & castCancelAtFullPenalty!)
    if (sc.active) {
      const immobilized = effective.castMovePenalty >= 0.99;
      if (immobilized && effective.castCancelAtFullPenalty && intent.moveMag > 0.05) {
        cancelSkillCharge('🚫 施法移速惩罚100%：移动打断蓄力，施法已取消');
      } else {
        sc.elapsed += dt;
      }
    }

    // 3. Weapon Charge Accumulation
    let weaponChargeRatio = 0;
    if (atk.charging) {
      atk.chargeElapsed += dt;
      if (atk.chargeElapsed >= base.weaponTapThreshold) {
        weaponChargeRatio = Math.min(
          1.0,
          (atk.chargeElapsed - base.weaponTapThreshold) / Math.max(0.20, effective.weaponChargeTime - base.weaponTapThreshold)
        );
      }
    }

    let skillChargeRatio = 0;
    if (sc.active) {
      skillChargeRatio = sc.elapsed < base.castTapThreshold
        ? 0.0
        : Math.min(1.0, (sc.elapsed - base.castTapThreshold) / Math.max(0.20, effective.castChargeTime - base.castTapThreshold));
    }

    // 4. Physical Kinematics: Chassis-Specific Locomotion Physics (Wheeled Ackermann+Drift / Tracked Neutral-Steer /
    //    Hover Boost-Glide / Hexapod All-Terrain / Bipedal Split-Torso!) + Weight-Scaled Smooth Mouse-Tracking Turret!
    const prevVx = hero.vx || 0;
    const prevVz = hero.vz || 0;
    const prevYaw = hero.yaw || 0;
    if (hero.chassisYaw === undefined) hero.chassisYaw = hero.yaw || 0;
    hero.steerAngle = hero.steerAngle || 0;
    hero.driftSlip = 0;
    hero.isPivoting = false;
    let activeMoveMult = 1.0;
    const loco = effective.locomotionMode || 'human';

    const wrapAngle = (a) => {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };

    if (hero.dashTimer > 0) {
      hero.dashTimer -= dt;
      const dashBlend = Math.min(1.0, dt * Math.max(8.0, effective.accelRate * 1.8));
      hero.vx += (hero.dashDirX * effective.dashSpeed - hero.vx) * dashBlend;
      hero.vz += (hero.dashDirZ * effective.dashSpeed - hero.vz) * dashBlend;
      const dYaw = Math.atan2(hero.dashDirX, hero.dashDirZ);
      hero.chassisYaw += wrapAngle(dYaw - hero.chassisYaw) * Math.min(1, dt * 10.0);
    } else {
      if (sc.active) {
        activeMoveMult = Math.min(activeMoveMult, effective.castMoveSpeedMult);
      }
      const mh = state.mechaHands;
      const mechaHold = mh && ((mh.left.held && mh.left.elapsed >= base.weaponTapThreshold * 0.5) || (mh.right.held && mh.right.elapsed >= base.weaponTapThreshold * 0.5));
      const anyAttackHold = (atk.charging && atk.chargeElapsed >= base.weaponTapThreshold * 0.5) || mechaHold;
      if (anyAttackHold) {
        activeMoveMult = Math.min(activeMoveMult, effective.weaponChargeMoveMult);
      }

      const allowSprint = intent.sprintHeld && !sc.active && !anyAttackHold;
      const mechaBoostMul = WF.Mecha?.getLiveSpeedMult ? WF.Mecha.getLiveSpeedMult() : 1.0;
      const maxSpd = effective.moveSpeed * Math.max(allowSprint ? effective.sprintMult : 1.0, mechaBoostMul) * activeMoveMult;

      if (activeMoveMult <= 0.005) {
        const brake = Math.max(3.2, effective.decelRate * 1.4);
        hero.vx *= Math.exp(-dt * brake);
        hero.vz *= Math.exp(-dt * brake);
        hero.steerAngle *= Math.exp(-dt * 10.0);
      } else if (loco === 'wheeled') {
        // 🏎️ 6×6 WHEELED CHASSIS: Authentic Ackermann Car Steering + Reverse Gear + High-Speed Powerslide Drift!
        const chF = Math.sin(hero.chassisYaw), chFz = Math.cos(hero.chassisYaw);
        const chR = chFz, chRz = -chF;
        let vFwd = hero.vx * chF + hero.vz * chFz;
        let vLat = hero.vx * chR + hero.vz * chRz;

        if (intent.moveMag > 0.05) {
          const wantYaw = Math.atan2(intent.moveX, intent.moveZ);
          const errFwd = wrapAngle(wantYaw - hero.chassisYaw);
          const absErr = Math.abs(errFwd);
          // Reverse gear when target is steeply behind while moving slowly!
          const useReverse = absErr > 2.22 && vFwd < 4.5;
          const steerErr = useReverse ? wrapAngle(wantYaw - (hero.chassisYaw + Math.PI)) : errFwd;
          const targetSteer = Math.max(-0.56, Math.min(0.56, steerErr));
          hero.steerAngle += (targetSteer - hero.steerAngle) * Math.min(1, dt * 11.0);

          // Throttle & braking along longitudinal hull axis
          const targetFwd = useReverse
            ? (-maxSpd * 0.55)
            : (maxSpd * (0.45 + 0.55 * Math.max(0, Math.cos(errFwd * 0.85))));
          const accelR = (targetFwd * vFwd < 0) ? (effective.decelRate * 1.65) : effective.accelRate;
          vFwd += (targetFwd - vFwd) * (1.0 - Math.exp(-dt * accelR));

          // Ackermann turning: MUST be rolling to carve turns (cannot spin on the spot like a tank!)
          const rollFactor = Math.min(1.0, Math.abs(vFwd) / 3.8);
          const dirSign = vFwd >= -0.15 ? 1.0 : -1.0;
          const yawRate = hero.steerAngle * effective.chassisTurnRate * (0.16 + 0.84 * rollFactor) * dirSign;
          hero.chassisYaw += yawRate * dt;
        } else {
          // Rolling coast & smooth wheel recenter
          hero.steerAngle *= Math.exp(-dt * 8.0);
          vFwd *= Math.exp(-dt * effective.decelRate * 0.72);
          if (Math.abs(vFwd) < 0.08) vFwd = 0;
        }

        // Tire lateral friction: tight grip at low speed, controllable powerslide drift at high speed!
        const speedNorm = Math.min(1.0, Math.abs(vFwd) / Math.max(8.0, maxSpd));
        const latGrip = 9.5 - speedNorm * 5.2; // High speed -> ~4.3 lateral grip = juicy drift!
        vLat *= Math.exp(-dt * latGrip);
        hero.driftSlip = Math.abs(vLat);

        const nF = Math.sin(hero.chassisYaw), nFz = Math.cos(hero.chassisYaw);
        const nR = nFz, nRz = -nF;
        hero.vx = nF * vFwd + nR * vLat;
        hero.vz = nFz * vFwd + nRz * vLat;
        hero.chassisFwdSpeed = vFwd;
      } else if (loco === 'tracked') {
        // 🚜 HEAVY TRACKED CHASSIS: Differential-Track Neutral-Steer Pivot in Place + Zero Sideways Strafe!
        const chF = Math.sin(hero.chassisYaw), chFz = Math.cos(hero.chassisYaw);
        const chR = chFz, chRz = -chF;
        let vFwd = hero.vx * chF + hero.vz * chFz;
        let vLat = hero.vx * chR + hero.vz * chRz;

        if (intent.moveMag > 0.05) {
          const wantYaw = Math.atan2(intent.moveX, intent.moveZ);
          const errFwd = wrapAngle(wantYaw - hero.chassisYaw);
          const useReverse = Math.abs(errFwd) > 2.38 && vFwd < 2.2;
          const turnErr = useReverse ? wrapAngle(wantYaw - (hero.chassisYaw + Math.PI)) : errFwd;

          // Neutral-steer differential tracks can pivot right on the spot!
          const maxPivot = effective.chassisTurnRate * dt;
          const pivotStep = Math.max(-maxPivot, Math.min(maxPivot, turnErr * Math.min(1, dt * 6.0)));
          hero.chassisYaw += pivotStep;
          hero.isPivoting = Math.abs(turnErr) > 0.35;

          // Forward/reverse track throttle kicks in strongly as hull aligns with course
          const align = useReverse ? Math.max(0, -Math.cos(errFwd)) : Math.max(0, Math.cos(errFwd));
          const targetFwd = (useReverse ? -0.62 : 1.0) * maxSpd * Math.pow(align, 1.35);
          const rate = Math.abs(targetFwd) > Math.abs(vFwd) ? effective.accelRate : (effective.decelRate * 1.4);
          vFwd += (targetFwd - vFwd) * (1.0 - Math.exp(-dt * rate));
        } else {
          vFwd *= Math.exp(-dt * effective.decelRate * 1.35);
          if (Math.abs(vFwd) < 0.05) vFwd = 0;
        }

        // Steel treads lock laterally — virtually zero sideways slip!
        vLat *= Math.exp(-dt * 20.0);
        const nF = Math.sin(hero.chassisYaw), nFz = Math.cos(hero.chassisYaw);
        const nR = nFz, nRz = -nF;
        hero.vx = nF * vFwd + nR * vLat;
        hero.vz = nFz * vFwd + nRz * vLat;
        hero.chassisFwdSpeed = vFwd;
      } else if (loco === 'hover') {
        // 🛸 HOVER REPULSOR CHASSIS: 360° Omnidirectional Thrust + Low-Friction Momentum Boost-Glide!
        const tvx = intent.moveX * maxSpd;
        const tvz = intent.moveZ * maxSpd;
        const rate = intent.moveMag > 0.01 ? effective.accelRate : effective.decelRate; // Low decel = silky hover glide!
        const alpha = 1.0 - Math.exp(-dt * Math.max(0.9, rate));
        hero.vx += (tvx - hero.vx) * alpha;
        hero.vz += (tvz - hero.vz) * alpha;
        if (intent.moveMag <= 0.01 && Math.hypot(hero.vx, hero.vz) < 0.08) { hero.vx = 0; hero.vz = 0; }
        const hSp = Math.hypot(hero.vx, hero.vz);
        if (hSp > 0.6) {
          const vYaw = Math.atan2(hero.vx, hero.vz);
          hero.chassisYaw += wrapAngle(vYaw - hero.chassisYaw) * Math.min(1, dt * 4.2);
        }
        hero.chassisFwdSpeed = hSp;
      } else {
        // 🚶 Human / 🛡️ Dreadnought / 🦿 Sentinel / 🕷️ Hexapod: Omnidirectional Strafe w/ Distinct Inertia & Split-Pelvis!
        const tvx = intent.moveX * maxSpd;
        const tvz = intent.moveZ * maxSpd;
        const curSpd = Math.hypot(hero.vx, hero.vz);
        const dotDir = (curSpd > 0.4 && intent.moveMag > 0.05) ? ((hero.vx * intent.moveX + hero.vz * intent.moveZ) / curSpd) : 1.0;
        const isReversing = dotDir < -0.2;
        const rate = intent.moveMag > 0.01
          ? (isReversing ? effective.decelRate * 1.15 : effective.accelRate)
          : effective.decelRate;
        const alpha = 1.0 - Math.exp(-dt * Math.max(1.2, rate));
        hero.vx += (tvx - hero.vx) * alpha;
        hero.vz += (tvz - hero.vz) * alpha;
        if (intent.moveMag <= 0.01 && Math.hypot(hero.vx, hero.vz) < 0.06) {
          hero.vx = 0; hero.vz = 0;
        }
        // Lower legs/pelvis align smoothly along walk direction (Hexapod stays rock-steady facing turret/cursor!)
        if (loco === 'hexapod') {
          hero.chassisYaw += wrapAngle(hero.yaw - hero.chassisYaw) * Math.min(1, dt * 5.0);
        } else if (intent.moveMag > 0.05) {
          const mvYaw = Math.atan2(intent.moveX, intent.moveZ);
          // For bipeds walking backward relative to turret, keep legs aligned within forward/reverse stride hemisphere!
          let legErr = wrapAngle(mvYaw - hero.chassisYaw);
          if (Math.abs(legErr) > Math.PI * 0.58) legErr = wrapAngle(mvYaw + Math.PI - hero.chassisYaw);
          hero.chassisYaw += legErr * Math.min(1, dt * effective.chassisTurnRate);
        } else {
          hero.chassisYaw += wrapAngle(hero.yaw - hero.chassisYaw) * Math.min(1, dt * 2.5);
        }
        hero.chassisFwdSpeed = Math.hypot(hero.vx, hero.vz);
      }
    }

    // 5. Weight-Scaled Smooth Upper-Torso / Turret Orientation (Always tracks mouse cursor smoothly!)
    let targetYaw = null;
    if (effective.faceCursor && intent.aimValid) {
      const adx = intent.aimX - hero.x;
      const adz = intent.aimZ - hero.z;
      if (adx * adx + adz * adz > 0.04) {
        targetYaw = Math.atan2(adx, adz);
      }
    } else if (intent.moveMag > 0.01 && activeMoveMult > 0.005) {
      targetYaw = Math.atan2(intent.moveX, intent.moveZ);
    }

    if (targetYaw !== null) {
      const diff = wrapAngle(targetYaw - hero.yaw);
      const maxStep = Math.max(0.8, effective.turnRate) * dt;
      const desired = diff * Math.min(1.0, dt * Math.max(2.5, effective.turnRate * 1.15));
      const clampedStep = Math.max(-maxStep, Math.min(maxStep, desired));
      hero.yaw += clampedStep;
    }

    // Compute live physical momentum telemetry (chassis pitch/roll lean & turning torque!)
    const invDt = dt > 0.0001 ? (1.0 / dt) : 60.0;
    const rawAx = (hero.vx - prevVx) * invDt;
    const rawAz = (hero.vz - prevVz) * invDt;
    hero.ax = (hero.ax || 0) + (rawAx - (hero.ax || 0)) * Math.min(1, dt * 8.0);
    hero.az = (hero.az || 0) + (rawAz - (hero.az || 0)) * Math.min(1, dt * 8.0);
    const dyaw = wrapAngle(hero.yaw - prevYaw);
    hero.yawVel = (hero.yawVel || 0) + (dyaw * invDt - (hero.yawVel || 0)) * Math.min(1, dt * 10.0);

    const fX = Math.sin(hero.yaw), fZ = Math.cos(hero.yaw);
    const rX = fZ, rZ = -fX;
    const fwdAccel  = hero.ax * fX + hero.az * fZ;
    const sideAccel = hero.ax * rX + hero.az * rZ;
    const fwdVel    = hero.vx * fX + hero.vz * fZ;
    const sideVel   = hero.vx * rX + hero.vz * rZ;
    const leanMul = loco === 'hover' ? 2.15 : loco === 'tracked' ? 0.55 : (effective.massKg > 500 ? 1.35 : 0.75);
    const tgtPitch  = Math.max(-0.26, Math.min(0.26, (fwdAccel * 0.010 + fwdVel * 0.008) * leanMul));
    const tgtRoll   = Math.max(-0.28, Math.min(0.28, (-sideAccel * 0.011 - sideVel * 0.006 - hero.yawVel * 0.032) * leanMul));
    hero.pitchTilt  = (hero.pitchTilt || 0) + (tgtPitch - (hero.pitchTilt || 0)) * Math.min(1, dt * 7.5);
    hero.rollTilt   = (hero.rollTilt  || 0) + (tgtRoll  - (hero.rollTilt  || 0)) * Math.min(1, dt * 7.5);
    hero.fwdSpeed   = fwdVel;
    hero.strafeSpeed = sideVel;

    hero.x += hero.vx * dt;
    hero.z += hero.vz * dt;
    const isAirborneFly = !!(WF.Mecha?.isFlying?.());
    if (!isAirborneFly) {
      const collRad = effective.massKg >= 8000 ? 1.85 : effective.massKg >= 2000 ? 1.25 : 0.88;
      const hObs = resolveObstacleCircle(hero.x, hero.z, collRad, hero.vx, hero.vz, 0.0);
      if (hObs.hit) {
        hero.x = hObs.x; hero.z = hObs.z; hero.vx = hObs.vx; hero.vz = hObs.vz;
      }
    }

    return {
      skillChargeRatio,
      weaponChargeRatio,
      activeMoveMult,
      canMoveWhileCasting: effective.canMoveWhileCasting,
    };
  }

  WF.EventBus?.on('equip:changed', recompute);
  recompute();

  WF.Character = {
    base,
    effective,
    setBase,
    recompute,
    addModifier,
    removeModifier,
    step,
  };

  console.info('[HotPlug] plugins/character.js loaded — Decoupled InputIntent ↔ Character Ability & Charge-Penalty Controller active!');
})();
