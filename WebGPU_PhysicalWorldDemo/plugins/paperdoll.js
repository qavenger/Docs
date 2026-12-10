// plugins/paperdoll.js — Diablo / WoW Modular 8-Slot Hero Paper-Doll Renderer + Live 3D Character Screen Preview!
// Base starter hero wears ONLY a simple linen shirt; equipping any piece dynamically renders its 3D mesh & color
// BOTH in the WebGPU 3D world AND inside the interactive 360° rotatable Diablo Character Preview canvas!
(function () {
  const WF = (window.WF = window.WF || {});

  // Empty slots render NOTHING over the clean basic-shirt starter body!
  const DEFAULT_LOOK = {
    head: null, shoulders: null, chest: null, cape: null,
    gloves: null, boots: null, mainhand: null, offhand: null,
  };

  const BODY_SLOTS = ['boots', 'chest', 'gloves', 'shoulders', 'head', 'cape'];

  function getSlotVisual(slot) {
    const eq = WF.Equipment?.getEquipped?.(slot);
    if (eq && eq.meshId) {
      return {
        meshId: eq.meshId,
        colors: eq.colors || { base: [0.82, 0.84, 0.88], accent: [0.55, 0.90, 1.0], glow: 0.65 },
      };
    }
    return DEFAULT_LOOK[slot] || null;
  }

  let _heroWalkPhase = 0;
  let _lastHeroSimTime = 0;
  let _heroFootRig = null;
  let _lastHeroIK = null;

  function ensureHeroFootRig() {
    if (_heroFootRig || !WF.FootIK) return _heroFootRig;
    _heroFootRig = WF.FootIK.createRig({
      feet: [
        { id: 'L', group: 0, restX:  0.19, restZ:  0.03, yawOffset:  0.08 },
        { id: 'R', group: 1, restX: -0.19, restZ: -0.03, yawOffset: -0.08 },
      ],
      stepDist: 0.42,
      stepYaw: 0.35,      // ~20° twist triggers crisp alternating turn-in-place footsteps!
      settleDist: 0.11,
      settleYaw: 0.14,
      stepDuration: 0.20,
      stepHeight: 0.24,
      velLead: 0.15,
      maxLead: 0.52,
      angLead: 0.16,
      maxPelvisDrop: 0.28,
      syncGroup: false,
    });
    return _heroFootRig;
  }

  function renderHero(ctx) {
    const {
      addPropDraw, makeModelMatrix,
      hero, heroY, heroRenderYaw, hScaleXZ, hScaleY, tremorX, tremorZ,
      heroTint, heroAccent, gwDirX, gwDirZ, simTime, capeAmp, isChg, chargeRatio, enchObj,
      placeHand, wpnKey, heroSpeed = 0, swingT = 0, swingSign = 1,
    } = ctx;

    const A = WF.Services?.assets;
    if (!A || !A.has('hero:body_base')) return false;

    // Procedural Skeletal Animation + Analytical 2-Bone Foot IK & Automatic Turn-in-Place Stepping!
    const dtAnim = Math.min(0.05, Math.max(0.0, simTime - (_lastHeroSimTime || simTime)));
    _lastHeroSimTime = simTime;
    const spdNorm = Math.min(1.0, heroSpeed / 9.5);
    if (heroSpeed > 0.35) _heroWalkPhase += dtAnim * (5.2 + heroSpeed * 0.72);
    const walkSin = Math.sin(_heroWalkPhase) * spdNorm;
    const breath  = Math.sin(simTime * 2.6) * 0.018 * (1.0 - spdNorm * 0.6);
    const runLean = spdNorm * 0.16 + (hero.dashTimer > 0 ? 0.26 : 0);
    const atkTwist = swingT > 0 ? Math.sin(swingT * Math.PI) * 0.38 * swingSign : (isChg ? -0.22 * chargeRatio : 0);
    const animYaw = heroRenderYaw + atkTwist;

    const FIK = WF.FootIK;
    const useFootIK = !!(FIK && A.has('hero:thigh_limb') && A.has('hero:shin_limb') && A.has('hero:foot_shoe'));
    let ikRes = null;
    if (useFootIK) {
      const rig = ensureHeroFootRig();
      ikRes = rig.update(dtAnim || 0.016, {
        x: hero.x,
        z: hero.z,
        yaw: heroRenderYaw,
        vx: hero.vx || 0,
        vz: hero.vz || 0,
        yawVel: hero.yawVel || 0,
        scale: hScaleXZ,
        walkSpeed: WF.Character?.effective?.moveSpeed || 9.5,
        isThrusterGlide: (hero.dashTimer || 0) > 0,
      });
      _lastHeroIK = ikRes;
    }

    const walkBob = ikRes ? ikRes.bobY : (Math.abs(Math.sin(_heroWalkPhase)) * 0.085 * spdNorm);
    const pelvisDrop = ikRes ? ikRes.pelvisDrop : 0;
    const hx = hero.x + tremorX, hy = heroY - pelvisDrop + walkBob, hz = hero.z + tremorZ;
    const baseMat = makeModelMatrix(hx, hy, hz, animYaw, hScaleXZ * (1 + breath), hScaleY * (1 + breath), hScaleXZ * (1 + breath), runLean, 0);
    const windZero = [0, 0, simTime, 0];

    // Check whether equipped boots have single-leg IK shin meshes
    const bootVis = getSlotVisual('boots');
    const ikBootMesh = (useFootIK && bootVis?.meshId && A.has(bootVis.meshId + '_shin')) ? A.get(bootVis.meshId + '_shin') : null;
    let ikBootTint = null, ikBootAccent = null;
    if (ikBootMesh && bootVis) {
      const bc = bootVis.colors?.base || [0.8, 0.82, 0.86];
      const ac = bootVis.colors?.accent || [heroAccent[0], heroAccent[1], heroAccent[2]];
      const gl = bootVis.colors?.glow !== undefined ? bootVis.colors.glow : 0.5;
      ikBootTint = [bc[0] * heroTint[0], bc[1] * heroTint[1], bc[2] * heroTint[2], 1.0];
      ikBootAccent = isChg
        ? [ac[0] * 0.5 + enchObj.rgb[0] * 0.8, ac[1] * 0.5 + enchObj.rgb[1] * 0.8, ac[2] * 0.5 + enchObj.rgb[2] * 0.8, Math.min(1.2, gl + chargeRatio * 0.6)]
        : [ac[0], ac[1], ac[2], gl];
    }

    // 1. Articulated Starter Hero Body (2-Bone Foot IK Legs + Ground Slope Alignment + Dynamic Arm Swing!)
    if (A.has('hero:torso_head') && A.has('hero:arm_limb') && (useFootIK || A.has('hero:leg_limb'))) {
      addPropDraw(A.get('hero:torso_head'), baseMat, heroTint, heroAccent, windZero, true, false);
      const cy = Math.cos(animYaw), sy = Math.sin(animYaw);

      if (useFootIK && ikRes) {
        // Clamp hip twist cleanly within ±45° of upper torso so waist never over-twists
        const rawHipErr = FIK.wrapAngle(ikRes.hipYaw - heroRenderYaw);
        const clampedHipYaw = heroRenderYaw + Math.max(-0.78, Math.min(0.78, rawHipErr));
        const hCy = Math.cos(clampedHipYaw), hSy = Math.sin(clampedHipYaw);
        const L1 = 0.39 * hScaleY;
        const L2 = 0.39 * hScaleY;
        const thighM = A.get('hero:thigh_limb');
        const shinM  = A.get('hero:shin_limb');
        const shoeM  = A.get('hero:foot_shoe');

        for (let fi = 0; fi < ikRes.feet.length; fi++) {
          const f = ikRes.feet[fi];
          const hipX = hx + hCy * (f.restX * hScaleXZ);
          const hipY = hy + 0.72 * hScaleY;
          const hipZ = hz - hSy * (f.restX * hScaleXZ);
          // Knee pole points forward along foot heading + slight outward splay so knees never collide
          const fCy = Math.cos(f.worldYaw), fSy = Math.sin(f.worldYaw);
          const outSign = f.restX >= 0 ? 1 : -1;
          const poleX = fSy + fCy * (0.24 * outSign);
          const poleZ = fCy - fSy * (0.24 * outSign);

          const sol = FIK.solveTwoBoneIK([hipX, hipY, hipZ], f.worldPos, L1, L2, [poleX, 0.12, poleZ]);
          const thighMat = FIK.makeBoneMatrix(hipX, hipY, hipZ, sol.knee[0], sol.knee[1], sol.knee[2], poleX, 0, poleZ, hScaleXZ, hScaleXZ, 0.39);
          const shinMat  = FIK.makeBoneMatrix(sol.knee[0], sol.knee[1], sol.knee[2], sol.foot[0], sol.foot[1], sol.foot[2], fSy, 0, fCy, hScaleXZ, hScaleXZ, 0.39);

          addPropDraw(thighM, thighMat, heroTint, heroAccent, windZero, true, false);
          if (ikBootMesh) {
            addPropDraw(ikBootMesh, shinMat, ikBootTint, ikBootAccent, windZero, true, false);
          } else {
            addPropDraw(shinM, shinMat, heroTint, heroAccent, windZero, true, false);
            const gn = f.groundNormal;
            const toePitch = f.stepping ? (Math.sin(f.stepT * Math.PI) * 0.28) : 0;
            const footMat = FIK.makeFootMatrix(sol.foot[0], sol.foot[1], sol.foot[2], f.worldYaw, toePitch, hScaleXZ, hScaleY, hScaleXZ, gn[0], gn[1], gn[2]);
            addPropDraw(shoeM, footMat, heroTint, heroAccent, windZero, true, false);
          }
        }
      } else {
        const legPitch = walkSin * 0.72;
        const legX = 0.18 * hScaleXZ, hipY = hy + 0.70 * hScaleY;
        addPropDraw(A.get('hero:leg_limb'), makeModelMatrix(hx - cy * legX, hipY, hz + sy * legX, animYaw, hScaleXZ, hScaleY, hScaleXZ,  legPitch, 0), heroTint, heroAccent, windZero, true, false);
        addPropDraw(A.get('hero:leg_limb'), makeModelMatrix(hx + cy * legX, hipY, hz - sy * legX, animYaw, hScaleXZ, hScaleY, hScaleXZ, -legPitch, 0), heroTint, heroAccent, windZero, true, false);
      }

      const punchR = swingT > 0 ? -Math.sin(swingT * Math.PI) * (wpnKey === 'unarmed' ? 1.55 : 1.15) * (swingSign > 0 ? 1 : 0.35) : (isChg ? -0.65 * chargeRatio : 0);
      const punchL = swingT > 0 ? -Math.sin(swingT * Math.PI) * (wpnKey === 'unarmed' ? 1.55 : 0.45) * (swingSign < 0 ? 1 : 0.35) : (isChg ? -0.35 * chargeRatio : 0);
      const armX = 0.42 * hScaleXZ, shY = hy + 1.38 * hScaleY;
      addPropDraw(A.get('hero:arm_limb'), makeModelMatrix(hx - cy * armX, shY, hz + sy * armX, animYaw, hScaleXZ, hScaleY, hScaleXZ, -walkSin * 0.62 + punchL,  0.08), heroTint, heroAccent, windZero, true, false);
      addPropDraw(A.get('hero:arm_limb'), makeModelMatrix(hx + cy * armX, shY, hz - sy * armX, animYaw, hScaleXZ, hScaleY, hScaleXZ,  walkSin * 0.62 + punchR, -0.08), heroTint, heroAccent, windZero, true, false);
    } else {
      addPropDraw(A.get('hero:body_base'), baseMat, heroTint, heroAccent, windZero, true, false);
    }

    // 2. Equipped Armor Sockets (Boots handled via IK shin above when supported; Chest, Gloves, Shoulders, Head, Wind-Fluttering Cape)
    for (let i = 0; i < BODY_SLOTS.length; i++) {
      const slot = BODY_SLOTS[i];
      if (slot === 'boots' && ikBootMesh) continue;
      const vis = getSlotVisual(slot);
      if (!vis || !vis.meshId) continue;
      const mesh = A.get(vis.meshId);
      if (!mesh) continue;

      const bc = vis.colors?.base || [0.8, 0.82, 0.86];
      const ac = vis.colors?.accent || [heroAccent[0], heroAccent[1], heroAccent[2]];
      const gl = vis.colors?.glow !== undefined ? vis.colors.glow : 0.5;

      const tint = [bc[0] * heroTint[0], bc[1] * heroTint[1], bc[2] * heroTint[2], 1.0];
      const accent = isChg
        ? [ac[0] * 0.5 + enchObj.rgb[0] * 0.8, ac[1] * 0.5 + enchObj.rgb[1] * 0.8, ac[2] * 0.5 + enchObj.rgb[2] * 0.8, Math.min(1.2, gl + chargeRatio * 0.6)]
        : [ac[0], ac[1], ac[2], gl];

      const windVec = slot === 'cape' ? [gwDirX, gwDirZ, simTime, capeAmp] : windZero;
      addPropDraw(mesh, baseMat, tint, accent, windVec, true, false);
    }

    // 3. Equipped Offhand Socket (Shield / Tower Shield / Floating Arcane Tome)
    const offVis = getSlotVisual('offhand');
    if (offVis && offVis.meshId && wpnKey !== 'dualblades') {
      const mesh = A.get(offVis.meshId);
      if (mesh) {
        const bc = offVis.colors?.base || [0.75, 0.78, 0.85];
        const ac = offVis.colors?.accent || [0.55, 0.88, 1.0];
        const gl = offVis.colors?.glow !== undefined ? offVis.colors.glow : 0.7;
        const isTome = offVis.meshId.includes('tome');
        const hover = isTome ? Math.sin(simTime * 3.5) * 0.14 : 0;
        const [ox, oy, oz] = placeHand(-0.56, isTome ? 0.34 : 0.24, (isTome ? 1.30 : 1.02) + hover);
        const rotY = isTome ? heroRenderYaw + simTime * 1.4 : heroRenderYaw - 0.35;
        const pitch = isTome ? 0.32 : (offVis.meshId.includes('tower') ? 0.08 : 1.57);
        const offMat = makeModelMatrix(ox, oy, oz, rotY, 1.05, 1.05, 1.05, pitch, 0);
        addPropDraw(mesh, offMat, [bc[0] * heroTint[0], bc[1] * heroTint[1], bc[2] * heroTint[2], 1], [ac[0], ac[1], ac[2], gl], windZero, true, false);
      }
    }

    // 4. Distinctive 3D Passive Equipment Auras for Equipped Legendary (Orange) & Mythic (Red) Gear!
    const vfxM = ctx.vfxMeshes;
    const eqMap = WF.Equipment?.equipped;
    if (vfxM && eqMap) {
      const activeAuras = new Map(); // auraId -> highestRarity ('legendary'|'mythic')
      for (const sl in eqMap) {
        const it = eqMap[sl];
        if (!it || !it.vfxAura) continue;
        if (it.rarity !== 'legendary' && it.rarity !== 'mythic') continue;
        if (activeAuras.get(it.vfxAura) !== 'mythic') activeAuras.set(it.vfxAura, it.rarity);
      }
      const dropMesh = A.get('vfx:loot_drop');
      const ringMesh = vfxM.ring;
      const arcMesh = vfxM.lightningArc;
      const hx = hero.x + tremorX, hz = hero.z + tremorZ;

      for (const [auraId, tier] of activeAuras.entries()) {
        const isMythic = tier === 'mythic';
        const boost = isMythic ? 1.22 : 0.92;
        const pulse = 0.86 + 0.14 * Math.sin(simTime * (isMythic ? 5.2 : 3.8));
        if (auraId === 'inferno_rings') {
          const col = isMythic ? [1.0, 0.26, 0.08] : [1.0, 0.50, 0.14];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.16, hz, simTime * 1.8, 1.85 * pulse, 1.1, 1.85 * pulse), [col[0], col[1], col[2], 0.55 * boost], [1.0, 0.72, 0.25, 1.0], windZero, false, true);
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 1.05, hz, -simTime * 2.4, 1.28, 0.85, 1.28, 0.36, 0.22), [col[0], col[1], col[2], 0.42 * boost], [1.0, 0.48, 0.10, 1.0], windZero, false, true);
          }
          if (dropMesh) {
            const cnt = isMythic ? 4 : 2;
            for (let k = 0; k < cnt; k++) {
              const a = simTime * 2.6 + (k * Math.PI * 2) / cnt;
              addPropDraw(dropMesh, makeModelMatrix(hx + Math.cos(a) * 1.45, heroY + 1.15 + Math.sin(simTime * 4 + k) * 0.22, hz + Math.sin(a) * 1.45, a * 2, 0.26, 0.34, 0.26), [col[0], col[1], col[2], 0.95], [1.0, 0.75, 0.20, 1.0], windZero, false, true);
            }
          }
        } else if (auraId === 'frost_orbit') {
          const col = isMythic ? [0.46, 0.94, 1.0] : [0.58, 0.88, 1.0];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.18, hz, -simTime * 1.2, 1.92 * pulse, 0.9, 1.92 * pulse), [col[0], col[1], col[2], 0.50 * boost], [0.85, 0.98, 1.0, 1.0], windZero, false, true);
          }
          if (dropMesh) {
            const cnt = isMythic ? 4 : 3;
            for (let k = 0; k < cnt; k++) {
              const a = -simTime * 2.1 + (k * Math.PI * 2) / cnt;
              addPropDraw(dropMesh, makeModelMatrix(hx + Math.cos(a) * 1.55, heroY + 1.35 + Math.cos(simTime * 3.2 + k) * 0.18, hz + Math.sin(a) * 1.55, -a, 0.24, 0.42, 0.24), [col[0], col[1], col[2], 0.92], [0.90, 1.0, 1.0, 1.0], windZero, false, true);
            }
          }
        } else if (auraId === 'thunder_crown') {
          const col = isMythic ? [0.82, 0.48, 1.0] : [0.64, 0.72, 1.0];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.18, hz, simTime * 3.4, 1.82 * pulse, 1.2, 1.82 * pulse), [col[0], col[1], col[2], 0.52 * boost], [0.95, 0.82, 1.0, 1.0], windZero, false, true);
          }
          if (arcMesh) {
            const cnt = isMythic ? 3 : 2;
            for (let k = 0; k < cnt; k++) {
              const a = simTime * 4.5 + (k * Math.PI * 2) / cnt;
              addPropDraw(arcMesh, makeModelMatrix(hx + Math.cos(a) * 1.05, heroY + 1.15 + Math.sin(simTime * 12 + k) * 0.25, hz + Math.sin(a) * 1.05, a + 1.2, 0.42, 0.42, 0.42, 0.4, 0.3), [col[0], col[1], col[2], 0.88], [1.0, 0.92, 1.0, 1.0], windZero, false, true);
            }
          }
        } else if (auraId === 'void_singularity') {
          const col = [0.76, 0.28, 1.0];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.22, hz, -simTime * 3.0, 1.98 * pulse, 1.2, 1.98 * pulse), [0.58, 0.18, 0.96, 0.58 * boost], [1.0, 0.36, 0.65, 1.0], windZero, false, true);
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 1.28, hz, simTime * 2.8, 1.38, 1.0, 1.38, 0.55, -0.35), [col[0], col[1], col[2], 0.52 * boost], [1.0, 0.30, 0.55, 1.0], windZero, false, true);
          }
          if (dropMesh) {
            for (let k = 0; k < 3; k++) {
              const a = simTime * 3.1 + (k * Math.PI * 2) / 3;
              addPropDraw(dropMesh, makeModelMatrix(hx + Math.cos(a) * 1.35, heroY + 1.55 + Math.sin(a * 2) * 0.25, hz + Math.sin(a) * 1.35, a * 3, 0.25, 0.25, 0.25), [0.95, 0.28, 0.62, 0.95], [0.82, 0.42, 1.0, 1.0], windZero, false, true);
            }
          }
        } else if (auraId === 'gale_tempest') {
          const col = [0.42, 0.98, 0.86];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.16, hz, simTime * 3.8, 1.88 * pulse, 1.1, 1.88 * pulse), [col[0], col[1], col[2], 0.48 * boost], [0.85, 1.0, 0.96, 1.0], windZero, false, true);
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.85, hz, -simTime * 4.2, 1.32, 0.9, 1.32, -0.22, 0.20), [col[0], col[1], col[2], 0.38 * boost], [0.65, 1.0, 0.95, 1.0], windZero, false, true);
          }
        } else if (auraId === 'solar_halo') {
          const col = [1.0, 0.80, 0.28];
          if (ringMesh) {
            addPropDraw(ringMesh, makeModelMatrix(hx, heroY + 0.16, hz, simTime * 1.5, 1.85 * pulse, 1.0, 1.85 * pulse), [col[0], col[1], col[2], 0.50 * boost], [1.0, 0.94, 0.65, 1.0], windZero, false, true);
          }
        }
      }
    }

    return true;
  }

  // ===================== Live 3D LowPoly Character Screen Preview Renderer =====================
  // Projects the EXACT real 3D meshes of the hero + all equipped armor & weapon sockets onto a 2D canvas
  // with flat directional lighting & 360° drag rotation — runs ONLY when the Character window is open (0ms in-game!)
  function renderPreview(canvas, previewYaw = Math.PI + 0.30) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const A = WF.Services?.assets;
    if (!A) return;

    // Moody Diablo Character Pedestal Background
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 14, W * 0.5, H * 0.52, W * 0.72);
    bg.addColorStop(0, '#232c3d');
    bg.addColorStop(0.58, '#131823');
    bg.addColorStop(1, '#090c12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Pedestal rune ring + Legendary/Mythic Aura Glow under hero's feet in Diablo Preview!
    const eqMap = WF.Equipment?.equipped || {};
    const auraPalette = {
      inferno_rings: '#ff6424',
      frost_orbit: '#5be6ff',
      thunder_crown: '#b876ff',
      void_singularity: '#e042ff',
      gale_tempest: '#4ef5cb',
      solar_halo: '#ffc94a',
    };
    const previewAuras = [];
    for (const sl in eqMap) {
      const it = eqMap[sl];
      if (it && it.vfxAura && (it.rarity === 'legendary' || it.rarity === 'mythic') && !previewAuras.includes(it.vfxAura)) {
        previewAuras.push(it.vfxAura);
      }
    }

    ctx.save();
    if (previewAuras.length > 0) {
      const mainAuraCol = auraPalette[previewAuras[0]] || '#ff852b';
      const auraGlow = ctx.createRadialGradient(W * 0.5, H * 0.50, 12, W * 0.5, H * 0.50, W * 0.46);
      auraGlow.addColorStop(0, mainAuraCol + '44');
      auraGlow.addColorStop(0.6, mainAuraCol + '16');
      auraGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGlow;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.strokeStyle = previewAuras.length > 0 ? (auraPalette[previewAuras[0]] || '#ff9b42') : 'rgba(245, 185, 82, 0.35)';
    ctx.lineWidth = previewAuras.length > 0 ? 2.6 : 2;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.855, W * 0.33, H * 0.06, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = previewAuras.length > 0 ? ((auraPalette[previewAuras[0]] || '#ff852b') + '26') : 'rgba(245, 185, 82, 0.08)';
    ctx.fill();
    for (let ai = 0; ai < previewAuras.length; ai++) {
      const col = auraPalette[previewAuras[ai]] || '#ff852b';
      ctx.strokeStyle = col + 'aa';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * (0.64 - ai * 0.14), W * (0.32 - ai * 0.03), H * 0.07, ai % 2 === 0 ? -0.18 : 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const tris = [];
    const cy = Math.cos(previewYaw), sy = Math.sin(previewYaw);
    const camPitch = 0.16;
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const camDist = 4.6;
    const focal = H * 1.48;
    const Lx = 0.48, Ly = 0.72, Lz = 0.50;

    const pushRawMesh = (raw, tint, accent, glow, ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0, sc = 1.0) => {
      if (!raw || !raw.data) return;
      const d = raw.data;
      const triCount = (raw.vertexCount / 3) | 0;
      const cX = Math.cos(rx), sX = Math.sin(rx);
      const cY = Math.cos(ry), sY = Math.sin(ry);
      const cZ = Math.cos(rz), sZ = Math.sin(rz);

      const xform = (px, py, pz) => {
        let x = px * sc, y = py * sc, z = pz * sc;
        // Local Rz -> Rx -> Ry
        const x1 = x * cZ - y * sZ, y1 = x * sZ + y * cZ;
        const y2 = y1 * cX - z * sX, z2 = y1 * sX + z * cX;
        const x3 = x1 * cY + z2 * sY, z3 = -x1 * sY + z2 * cY;
        const wx = x3 + ox, wy = y2 + oy - 1.06, wz = z3 + oz;
        // Orbit preview yaw + subtle camera pitch
        const gx = wx * cy + wz * sy;
        const gz = -wx * sy + wz * cy;
        const gy = wy * cp - gz * sp;
        const fz = wy * sp + gz * cp + camDist;
        const inv = focal / Math.max(0.5, fz);
        return [W * 0.5 + gx * inv, H * 0.50 - gy * inv, fz, gx, gy, gz];
      };

      for (let t = 0; t < triCount; t++) {
        const b0 = t * 36, b1 = b0 + 12, b2 = b0 + 24;
        const p0 = xform(d[b0], d[b0 + 1], d[b0 + 2]);
        const p1 = xform(d[b1], d[b1 + 1], d[b1 + 2]);
        const p2 = xform(d[b2], d[b2 + 1], d[b2 + 2]);
        if (p0[2] < 0.4 || p1[2] < 0.4 || p2[2] < 0.4) continue;

        // Compute flat face normal in camera/orbit space
        const ux = p1[3] - p0[3], uy = p1[4] - p0[4], uz = p1[5] - p0[5];
        const vx = p2[3] - p0[3], vy = p2[4] - p0[4], vz = p2[5] - p0[5];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;

        const pm = d[b0 + 10];
        let r = d[b0 + 6] * tint[0], g = d[b0 + 7] * tint[1], b = d[b0 + 8] * tint[2];
        if (pm > 1.5) {
          const k = Math.min(1, glow);
          r = r * (1 - k) + accent[0] * 1.25 * k;
          g = g * (1 - k) + accent[1] * 1.25 * k;
          b = b * (1 - k) + accent[2] * 1.25 * k;
        } else {
          const ndl = Math.max(0.0, nx * Lx + ny * Ly + nz * Lz);
          const lit = 0.40 + 0.85 * ndl;
          r *= lit; g *= lit; b *= lit;
        }
        const depth = (p0[2] + p1[2] + p2[2]) * 0.3333;
        tris.push({
          x0: p0[0], y0: p0[1], x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1],
          depth,
          col: `rgb(${Math.min(255, Math.round(r * 255))},${Math.min(255, Math.round(g * 255))},${Math.min(255, Math.round(b * 255))})`,
        });
      }
    };

    // 1. Base linen-shirt body
    pushRawMesh(A.getRaw('hero:body_base'), [1, 1, 1], [1, 1, 1], 0);

    // 2. Equipped body armor sockets
    for (let i = 0; i < BODY_SLOTS.length; i++) {
      const vis = getSlotVisual(BODY_SLOTS[i]);
      if (!vis || !vis.meshId) continue;
      pushRawMesh(
        A.getRaw(vis.meshId),
        vis.colors?.base || [0.85, 0.85, 0.9],
        vis.colors?.accent || [0.6, 0.9, 1.0],
        vis.colors?.glow ?? 0.7
      );
    }

    // 3. Equipped Offhand socket
    const mh = WF.Equipment?.getEquipped?.('mainhand');
    const offVis = getSlotVisual('offhand');
    if (offVis && offVis.meshId && mh?.weaponKey !== 'dualblades') {
      const isTome = offVis.meshId.includes('tome');
      pushRawMesh(
        A.getRaw(offVis.meshId),
        offVis.colors?.base || [0.75, 0.78, 0.86],
        offVis.colors?.accent || [0.55, 0.9, 1.0],
        offVis.colors?.glow ?? 0.8,
        -0.56, isTome ? 1.28 : 1.02, 0.22,
        isTome ? 0.3 : (offVis.meshId.includes('tower') ? 0.08 : 1.57), -0.35, 0, 0.95
      );
    }

    // 4. Equipped Mainhand 3D weapon (ONLY if mainhand slot has a weapon equipped!)
    if (mh && mh.weaponKey) {
      const wRaw = A.getRaw(`wpn:${mh.weaponKey}`);
      const ench = WF.Weapons?.enchants?.[mh.enchantId || 0] || { rgb: [0.95, 0.9, 0.65] };
      const wCol = mh.colors?.base || [1, 1, 1];
      const wAcc = mh.colors?.accent || ench.rgb;
      if (mh.weaponKey === 'dualblades') {
        pushRawMesh(wRaw, wCol, wAcc, 0.9,  0.54, 1.0, 0.24, 0.9,  0.3,  0.4, 0.95);
        pushRawMesh(wRaw, wCol, wAcc, 0.9, -0.54, 1.0, 0.24, 0.9, -0.3, -0.4, 0.95);
      } else if (mh.weaponKey === 'crossbow' || mh.weaponKey === 'gun') {
        pushRawMesh(wRaw, wCol, wAcc, 0.9, 0.38, 1.10, 0.36, 0.0, 0.0, 0.0, 0.95);
      } else {
        pushRawMesh(wRaw, wCol, wAcc, 0.9, 0.56, 1.04, 0.22, 0.35, 0.2, 0.15, 0.95);
      }
    }

    // Back-to-front painter sort
    tris.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0);
      ctx.lineTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.closePath();
      ctx.fill();
    }
  }

  WF.PaperDoll = {
    slots: ['head', 'shoulders', 'chest', 'cape', 'gloves', 'boots', 'mainhand', 'offhand'],
    defaultLook: DEFAULT_LOOK,
    renderHero,
    renderPreview,
    getFootIKState: () => _lastHeroIK,
    resetFootIK: () => _heroFootRig?.reset?.(),
  };

  console.info('[HotPlug] plugins/paperdoll.js loaded — Basic-shirt starter Paper-Doll + live 3D Character Preview active!');
})();
