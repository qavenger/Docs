// mods/war-titan-legion/logic/scorpion-titan.js
// 100% Mod-owned gameplay & rendering logic:
//   - Custom 6-Legged Cryo Siege Scorpion skeletal renderer (with animated whipping tail on Dash!)
//   - Custom per-frame Cryo Frost-Wake trail + forward Ice-Pincer Crush
//   - Custom Spacebar Dash Scorpion Tail Sting -> Erupts 5.4m 3D Frost Spire!
//   - Custom Arm Weapon `onFire` (fires spinning 3D Ice Crystal Spears from exact Muzzle Socket)
//   - Custom Back Hardpoint `onActive` (50m Void Rail Lance + 6-jump Chain Lightning)
//   - Custom Torso [5] Skill (Frost Imperator War-Bell!)
(function () {
  const ModNS = (window.__WF_MOD_WAR_TITAN__ = window.__WF_MOD_WAR_TITAN__ || {});

  ModNS.registerLogic = function registerLogic(ctx) {
    const WF = ctx.WF;
    let trailCd = 0;
    let ramCd = 0;
    let tailStingAnim = 0; // Animated scorpion tail whip forward on Spacebar Dash!
    let scorpFootRig = null;
    let scorpLastIK = null;
    let scorpLastSimTime = 0;

    function ensureScorpFootRig() {
      if (scorpFootRig || !WF.FootIK) return scorpFootRig;
      scorpFootRig = WF.FootIK.createRig({
        feet: [
          { id: 'L0', group: 0, restX:  2.05, restZ: -1.16 },
          { id: 'R0', group: 1, restX: -2.05, restZ: -1.16 },
          { id: 'L1', group: 1, restX:  2.26, restZ:  0.00 },
          { id: 'R1', group: 0, restX: -2.26, restZ:  0.00 },
          { id: 'L2', group: 0, restX:  2.05, restZ:  1.16 },
          { id: 'R2', group: 1, restX: -2.05, restZ:  1.16 },
        ],
        stepDist: 1.02,
        stepYaw: 0.28,
        settleDist: 0.22,
        settleYaw: 0.15,
        stepDuration: 0.26,
        stepHeight: 0.56,
        velLead: 0.22,
        maxLead: 1.12,
        angLead: 0.20,
        maxPelvisDrop: 0.58,
        syncGroup: true,
      });
      return scorpFootRig;
    }

    // 1. Custom Chassis: 6-Legged Cryo Siege Scorpion (OWN render + OWN update + OWN dash!)
    ctx.registerMechaPart('legs', {
      id: 'mod_wtl_frost_scorpion',
      name: '寒冰巨蝎底盘(独立Mod)',
      iconId: 'mod:wtl:icon_scorpion',
      locomotionMode: 'hexapod',
      mass: 3.8,
      spd: 11.8,
      shield: 2400,
      wpnPen: 0.0,
      meleeMul: 1.15,
      rangeMul: 1.15,
      blastMul: 1.32,
      spreadMul: 0.60,
      coolBonus: 1.25,
      passive: '[独立Mod代码] 6足液压冰爪+动态蝎尾 · 移动冻结地面并冷却 · Space 蝎尾蛰击破土冰塔！',
      desc: '全部网格与行为代码均来自 mods/war-titan-legion/：动态蝎尾骨骼 + 冰霜履迹 + Space 冰塔冲刺',

      // Mod's OWN 3D skeletal renderer!
      onRender(r) {
        const hullM = r.A.get('mod:wtl:chassis_scorpion_hull');
        const tailM = r.A.get('mod:wtl:chassis_scorpion_tail');
        const legM  = r.A.get('mod:wtl:leg_cryo_claw');
        if (!hullM || !legM) return false;

        const chCy = Math.cos(r.chYaw), chSy = Math.sin(r.chYaw);
        r.addPropDraw(hullM, r.makeModelMatrix(r.px, r.py, r.pz, r.chYaw, r.sc, r.sc, r.sc, r.pitchLean * 0.35, r.rollLean * 0.35), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);

        // Articulated curving scorpion tail whipping forward dramatically during Dash!
        if (tailM) {
          const stingPitch = tailStingAnim > 0
            ? (Math.sin((tailStingAnim / 0.55) * Math.PI) * 0.85)
            : (Math.sin(r.simTime * 3.2) * 0.08);
          const tx = r.px - chSy * (0.95 * r.sc);
          const tz = r.pz - chCy * (0.95 * r.sc);
          r.addPropDraw(tailM, r.makeModelMatrix(tx, r.py + 1.05 * r.sc, tz, r.chYaw, r.sc, r.sc, r.sc, stingPitch, 0), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);
        }

        // 6 Articulated hydraulic ice-claw legs driven by generic WF.FootIK (Tripod Gait + Turn-in-Place + Ground Slope!)
        const FIK = WF.FootIK;
        const femM = r.A.get('mod:wtl:leg_cryo_femur');
        const tibM = r.A.get('mod:wtl:leg_cryo_tibia');
        if (r.isPiloting && FIK && femM && tibM) {
          const dtR = Math.min(0.05, Math.max(0.001, r.simTime - (scorpLastSimTime || r.simTime)));
          scorpLastSimTime = r.simTime;
          const rig = ensureScorpFootRig();
          scorpLastIK = rig.update(dtR, {
            x: r.px, z: r.pz, yaw: r.chYaw,
            vx: r.vx || 0, vz: r.vz || 0, yawVel: r.yawVel || 0,
            scale: r.sc,
            massKg: (r.tons || 11.0) * 1000,
            walkSpeed: r.walkSpeed || 11.8,
            flightAlt: r.flightAlt || 0,
            isThrusterGlide: !!r.isThrusterGlide,
            onPlant: (foot, worldPos) => {
              r.host?.emitBurst?.(worldPos[0], worldPos[1] + 0.18, worldPos[2], 0.50, 0.94, 1.0, 4, 3.4);
            },
          });
          const hipSockets = [
            [ 0.86, -0.68], [-0.86, -0.68],
            [ 0.92,  0.00], [-0.92,  0.00],
            [ 0.86,  0.68], [-0.86,  0.68],
          ];
          const L1 = 1.24 * r.sc, L2 = 1.66 * r.sc;
          for (let fi = 0; fi < scorpLastIK.feet.length && fi < hipSockets.length; fi++) {
            const f = scorpLastIK.feet[fi];
            const [sxOff, szOff] = hipSockets[fi];
            const hipX = r.px + chCy * (sxOff * r.sc) + chSy * (szOff * r.sc);
            const hipY = r.py + 0.98 * r.sc;
            const hipZ = r.pz - chSy * (sxOff * r.sc) + chCy * (szOff * r.sc);
            const dx = f.worldPos[0] - hipX, dz = f.worldPos[2] - hipZ;
            const dH = Math.hypot(dx, dz) || 1.0;
            const sol = FIK.solveTwoBoneIK([hipX, hipY, hipZ], f.worldPos, L1, L2, [(dx / dH) * 0.40, 1.0, (dz / dH) * 0.40]);
            r.addPropDraw(femM, FIK.makeBoneMatrix(hipX, hipY, hipZ, sol.knee[0], sol.knee[1], sol.knee[2], dx / dH, 0.5, dz / dH, r.sc, r.sc, 1.0), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);
            r.addPropDraw(tibM, FIK.makeBoneMatrix(sol.knee[0], sol.knee[1], sol.knee[2], sol.foot[0], sol.foot[1], sol.foot[2], dx / dH, 0.2, dz / dH, r.sc, r.sc, 1.0), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);
          }
        } else {
          const zOffs = [-0.68, 0.0, 0.68];
          for (let li = 0; li < 3; li++) {
            const zf = zOffs[li] * r.sc;
            const triL = Math.sin(r.walkPhase * 1.45 + (li % 2 === 0 ? 0 : Math.PI)) * r.moveNorm;
            const triR = -triL;
            const lx = r.px + chSy * zf, lz = r.pz + chCy * zf;
            const side = 0.86 * r.sc;
            r.addPropDraw(legM, r.makeModelMatrix(lx + chCy * side, r.py + 0.96 * r.sc, lz - chSy * side, r.chYaw + zOffs[li] * 0.45 + triR * 0.32, r.sc, r.sc, r.sc, 0, triR * 0.28), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);
            r.addPropDraw(legM, r.makeModelMatrix(lx - chCy * side, r.py + 0.96 * r.sc, lz + chSy * side, r.chYaw + Math.PI - zOffs[li] * 0.45 - triL * 0.32, r.sc, r.sc, r.sc, 0, -triL * 0.28), r.flashCol, r.acc, r.wZero, r.castShad, r.useAlphaPass);
          }
        }
        return true;
      },

      // Mod's OWN per-frame chassis movement logic (Cryo Frost-Wake behind + Front Ice-Pincer Tree Shatter!)
      onUpdate(dt, m) {
        if (tailStingAnim > 0) tailStingAnim = Math.max(0, tailStingAnim - dt);
        if (trailCd > 0) trailCd = Math.max(0, trailCd - dt);
        if (ramCd > 0) ramCd = Math.max(0, ramCd - dt);
        if (m.hSpd <= 0.65) return;

        if (trailCd <= 0) {
          trailCd = 0.36;
          const rad = 5.4 * Math.min(1.4, m.sc * 0.55);
          const bx = m.hero.x - Math.sin(m.chYaw) * 0.85 * m.sc;
          const bz = m.hero.z - Math.cos(m.chYaw) * 0.85 * m.sc;
          m.host?.spawnDynamicVfx?.({
            kind: 'shockwave', elemId: 'ice', x: bx, z: bz, vx: 0, vz: 0,
            radius: 1.0, maxRadius: rad, strength: 16, heat: 0, frost: 8.5, snow: 3.0,
            falloff: 0.78, cKind: 2, age: 0, maxAge: 0.48, rgb: [0.46, 0.94, 1.0],
          });
          // Shatter trees behind/under the scorpion with heavy physical ice-crush (dmgScale=5.2 -> fells full oaks into frost crystal logs!)
          WF.DataChannel.pushAttack(bx, bz, rad * 0.72, Math.sin(m.chYaw), Math.cos(m.chYaw), -1.1, 5.2, 2);
          WF.Services.combat.onPlayerAttack({ x: bx, z: bz, dirX: Math.sin(m.chYaw), dirZ: Math.cos(m.chYaw), radius: rad * 0.85, cosHalf: -1.1, dmg: 1.1, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 7500 });
          m.host?.emitBurst?.(bx, WF.terrainHeight(bx, bz) + 0.4, bz, 0.46, 0.94, 1.0, 7, 4.0);
          m.coolHeat(4.0);
        }
        if (m.hSpd >= 3.5 && ramCd <= 0) {
          ramCd = 0.28;
          const rx = m.hero.x + Math.sin(m.chYaw) * 1.55 * m.sc;
          const rz = m.hero.z + Math.cos(m.chYaw) * 1.55 * m.sc;
          const rad = 3.6 * Math.min(1.45, m.sc * 0.65);
          WF.DataChannel.pushAttack(rx, rz, rad, Math.sin(m.chYaw), Math.cos(m.chYaw), 0.0, 6.0, 0);
          WF.Services.physics.applyImpulse(rx, rz, rad, 19000, 0.50, 'radial');
          WF.Services.combat.onPlayerAttack({ x: rx, z: rz, dirX: Math.sin(m.chYaw), dirZ: Math.cos(m.chYaw), radius: rad, cosHalf: 0.1, dmg: 2.2, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 19000 });
        }
      },

      // Mod's OWN Spacebar Dash Scorpion Tail Sting -> Erupts Mod's OWN 5.4m Frost Spire!
      onDash(dx, dz, m) {
        tailStingAnim = 0.55;
        const tx = m.pos.x + (dx || Math.sin(m.pos.yaw || 0)) * 5.2;
        const tz = m.pos.z + (dz || Math.cos(m.pos.yaw || 0)) * 5.2;
        WF.VfxEffects.spawn({
          kind: 'mod:wtl:frost_spire', elemId: 'ice', x: tx, y: WF.terrainHeight(tx, tz), z: tz,
          radius: 8.5, impactForce: 32000, dmgScale: 3.4, scale: 1.25, age: 0, maxAge: 1.5, yaw: m.pos.yaw || 0,
        });
        m.host?.showToast?.('🦂 寒冰巨蝎尾针蛰击！前方破土升起 5.4m 极寒冰山尖塔！');
      },
    });

    // 2. Custom Boss Torso + Custom [5] Frost Bell Torso Skill
    ctx.registerTorsoSkill('mod:wtl:frost_bell', ({ hero, tx, tz, dynamicSkills, delayedActions, addCamShake, host }) => {
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'ice', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 2.0, maxRadius: 22.0, strength: 68, heat: 0, frost: 10.0, snow: 4.5,
        falloff: 0.66, cKind: 2, age: 0, maxAge: 0.75, rgb: [0.46, 0.96, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 22.0, 42000, 0.72, 'radial');
      // Ring of 4 erupting Frost Spires around the target!
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + (hero.yaw || 0);
        const sx = tx + Math.cos(a) * 6.0, sz = tz + Math.sin(a) * 6.0;
        const spawnOne = () => WF.VfxEffects.spawn({
          kind: 'mod:wtl:frost_spire', elemId: 'ice', x: sx, y: WF.terrainHeight(sx, sz), z: sz,
          radius: 7.5, impactForce: 30000, dmgScale: 3.6, scale: 1.25, age: 0, maxAge: 1.6, yaw: a,
        });
        if (k === 0 || !delayedActions) spawnOne();
        else delayedActions.push({ delay: k * 0.16, fn: spawnOne });
      }
      addCamShake?.(0.42);
      host?.showToast?.('🔔 冰霜审判圣钟敲响！四座 5.4m 冰山尖塔破土冻结战场！');
    });

    ctx.registerMechaPart('torso', {
      id: 'mod_wtl_frost_crown',
      name: '冰霜晶冕泰坦(独立Mod·Boss·8槽)',
      iconId: 'mod:wtl:icon_frost_crown',
      uiLayout: 'mod:wtl:frost_titan_ui',
      tier: 'Boss巨型',
      meshId: 'mod:wtl:torso_frost_crown',
      scaleMul: 2.95,
      armOff: 1.54,
      slots: 8,
      mass: 9.8,
      shield: 3100,
      spdMul: 0.74,
      allowSpell: true,
      dmgMul: 1.92,
      rangeMul: 1.60,
      blastMul: 1.58,
      heatCapMul: 1.85,
      coolMul: 1.25,
      skillId: 'mod:wtl:frost_bell',
      skillIcon: '🔔',
      skillName: '冰霜圣钟',
      skillDur: 5.5,
      skillCd: 12.0,
      skillCol: '#56f0ff',
      skillDesc: '[独立Mod技能] 22m 极寒圣钟震波 + 目标周围升起 4 座 5.4m 冰山尖塔！',
      desc: '[独立Mod 2.95×Boss躯干] 原创三晶塔冰冕网格 + 专属 [5] 四塔冰霜圣钟',
    });

    // 3. Custom Zero-Point Core
    ctx.registerMechaPart('core', {
      id: 'mod_wtl_zero_point',
      name: '💠 零点星核(独立Mod)',
      icon: '💠',
      activeName: '零点极寒脉冲',
      mass: 0.5,
      heatMax: 220,
      coolRate: 34,
      dmgMul: 1.45,
      rgb: [0.32, 0.96, 1.0],
      col: '#52f5ff',
      desc: '[独立Mod核心] 热容 220 · 火力+45% · 极速散热',
    });

    // 4. Custom Arm Weapon with OWN `onFire` (fires Mod's OWN spinning 3D Ice Crystal Spears from muzzle socket!)
    ctx.registerMechaPart('arms', {
      id: 'mod_wtl_cryo_lance',
      handRule: 'universal',
      holdMode: 'charge',
      meshId: 'mod:wtl:arm_cryo_lance',
      muzzleSocket: [0.0, 0.0, 2.55],
      iconId: 'mod:wtl:icon_cryo_lance',
      icon: '❄️',
      name: '寒冰晶矛炮(独立Mod)',
      chargeName: '三联冰晶神矛破土冰塔',
      mass: 0.7,
      power: 72,
      elem: 'ice',
      heat: 14,
      desc: '[独立Mod武装] 轻击1发/蓄力3发 Mod 原创 3D 旋转冰晶神矛，命中破土升起 5.4m 冰山尖塔！',
      onFire(f) {
        const cnt = f.isCharged ? 3 : 1;
        const spd = 46.0 * Math.min(1.25, f.rangeMul);
        for (let k = 0; k < cnt; k++) {
          const launch = () => {
            const mNow = f.getWeaponMuzzleWorld(f.hero, f.wpn, f.sideSign);
            const a3 = f.compute3DAim(mNow.x, mNow.y, mNow.z, f.tx, f.tz, 1.1);
            const spread = (k - (cnt - 1) * 0.5) * 0.14;
            const ca = Math.cos(spread), sa = Math.sin(spread);
            const bx = a3.dirX * ca - a3.dirZ * sa, bz = a3.dirX * sa + a3.dirZ * ca;
            const rangeL = Math.max(18, a3.hDist + 6) * f.rangeMul;
            WF.VfxEffects.spawn({
              kind: 'mod:wtl:cryo_spear', elemId: 'ice',
              x: mNow.x, y: mNow.y, z: mNow.z,
              vx: bx * spd, vy: a3.uy * spd, vz: bz * spd,
              targetX: mNow.x + bx * rangeL, targetZ: mNow.z + bz * rangeL,
              radius: 6.8 * f.blastMul, impactForce: 26000 * f.blastMul, dmgScale: f.dmg * 1.25,
              visualScale: f.isCharged ? 1.35 : 1.0,
              age: 0, maxAge: rangeL / spd + 0.15, yaw: Math.atan2(bx, bz), pitch: a3.pitch,
            });
            f.host?.emitBurst?.(mNow.x, mNow.y, mNow.z, 0.52, 0.96, 1.0, 9, 5.0);
          };
          if (k === 0 || !f.actCtx.delayedActions) launch();
          else f.actCtx.delayedActions.push({ delay: k * 0.08, fn: launch });
        }
        f.actCtx.addCamShake?.(f.isCharged ? 0.26 : 0.14);
      },
    });

    // 5. Custom Back Hardpoint with OWN `onActive` (50m Void Rail Lance + 6-jump Chain Lightning!)
    ctx.registerMechaPart('back', {
      id: 'mod_wtl_void_rail',
      name: '🌌 虚空轨道炮阵(独立Mod)',
      icon: '🌌',
      slots: 2,
      mass: 0.9,
      power: 66,
      spdBonus: 0,
      meshId: 'mecha:back_railcannon',
      desc: '[独立Mod 2槽] 按 [3] 从肩部发射 50m 虚空马赫环光束并引爆 6 跳连锁天雷！',
      onActive(b) {
        const a3 = b.compute3DAim(b.socket.x, b.socket.y, b.socket.z, b.tx, b.tz, 1.1);
        const len = 50.0 * b.rangeMul;
        const ex = b.socket.x + a3.dirX * len, ez = b.socket.z + a3.dirZ * len;
        WF.VfxEffects.spawn({
          kind: 'railBeam', elemId: 'lightning',
          x: b.socket.x, y: b.socket.y, z: b.socket.z,
          yaw: a3.yaw, pitch: a3.pitch, length: len, width: 3.0, ringCount: 9,
          age: 0, maxAge: 0.52, rgb: [0.74, 0.42, 1.0],
        });
        WF.Services.combat.checkProjectileSegment({
          x0: b.socket.x, z0: b.socket.z, x1: ex, z1: ez, hitRadius: 2.2,
          dirX: a3.dirX, dirZ: a3.dirZ, dmg: 4.6, attackType: 'lightning', enchantId: 5, isCharged: true, piercing: true, hitIds: new Set(),
        });
        b.actCtx.triggerChainLightning?.(b.tx, b.tz, 16.0, 2.6, 6, true);
      },
    });

    // 6. Custom 6th-Tier Gem + Mythic Titan Hammer + Auto-Equip Loadout
    ctx.registerGemTier({ id: 'omnissiah_core', name: '神机核心', color: '#e879f9', rgb: [0.91, 0.47, 0.98], tierRank: 6, statMul: 2.65, beamH: 16.5 });
    ctx.registerItem({
      id: 'mod_wpn_titan_hammer',
      name: '铸造霸主·泰坦战锤',
      slot: 'mainhand',
      rarity: 'mythic',
      vfxAura: 'thunder_crown',
      weaponKey: 'axe', modId: 'quake', enchantId: 5,
      stats: { dmgMul: 0.42, forceMul: 0.65, weaponChargePenaltyRed: 0.45 },
      desc: '【帝国极寒泰坦军团 Mod】蓄力重击召唤天雷与 45kN 陨石冲击！',
      behaviors: [
        { trigger: 'onAttack', interval: 0.9, action: 'sky_bolt_proc', params: { chance: 0.65, radius: 6.0, impactForce: 18000, dmg: 2.8 } },
        { trigger: 'onAttack', interval: 1.4, action: 'meteor_call', params: { chargedOnly: true, chance: 0.85, radius: 11.0, impactForce: 45000, dmg: 3.8 } },
      ],
    });
    ctx.grantGem('gold_omnissiah', 'omnissiah_core');

    ctx.equipMechaLoadout({
      legs: 'mod_wtl_frost_scorpion',
      torso: 'mod_wtl_frost_crown',
      core: 'mod_wtl_zero_point',
      twoHandId: null,
      larmId: 'mod_wtl_cryo_lance',
      rarmId: 'gatling',
      back: ['mod_wtl_void_rail', 'silo', 'magnet', 'pdlaser'],
    });
  };
})();
