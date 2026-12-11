// plugins/loot.js — Diablo-Style Character Paper-Doll Screen (Live 360° 3D Preview + Anatomical 8-Slot Layout + Tile Bag),
// Dedicated 5-Slot Spellbook & Attribute Stone Socketing Screen, 5-Rarity 3D Physical Loot Beams & Runtime JSON Import!
(function () {
  const WF = (window.WF = window.WF || {});

  const drops = []; // Active 3D loot drops on the ground
  let _host = null;
  let _hudCanvas = null, _hudCtx = null;
  let _previewYaw = Math.PI + 0.30;
  let _previewAngVel = 0.0;
  let _previewRaf = 0;
  let _previewLastTs = 0;
  let _bagFilter = 'all'; // 'all' | 'gear' | 'gem' | 'stone' | 'vault'
  let _draggedUid = null;
  let _fastSalvageMode = false;   // Diablo Blacksmith Hammer Mode: 1-click instant salvage in bag!
  let _armedSpecialUid = null;    // Safety confirm for Legendary/Mythic in Fast-Salvage mode
  let _lastFilteredUids = [];     // Cached UIDs of current filtered bag view for 1-click batch salvage
  let _bagSlotFilter = 'all'; // 'all' | 'head' | 'shoulders' | ...
  let _bagAffixFilter = 'all'; // 'all' | affixKey | '__special__' | '__socketed__'
  let _bagRarityFilter = 'all'; // 'all' | 'common' | 'magic' | 'rare' | 'legendary' | 'mythic'
  let _bagElemFilter = 'all'; // 'all' | 'wind' | 'fire' | 'ice' | 'water' | 'snow' | 'lightning'
  let _bagSearch = '';
  let _selectedBagUid = null;
  let _selectedSlot = null; // Non-null when inspecting an equipped Paper-Doll slot (explicit unequip!)
  let _selectedSocketIdx = -1; // Selected gem socket in Workbench for explicit unsocketing!
  let _lockedAffixIdx = -1;
  let _selectedSpellSlot = 0;

  function clearSelection() {
    _selectedBagUid = null;
    _selectedSlot = null;
    _selectedSocketIdx = -1;
    _lockedAffixIdx = -1;
  }

  function tickPreviewInertia(ts) {
    const win = document.getElementById('win-equip');
    const cv = document.getElementById('hero-preview-canvas');
    if (!win || win.classList.contains('hidden') || !cv || Math.abs(_previewAngVel) < 0.012) {
      _previewAngVel = 0;
      _previewRaf = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.004, (ts - (_previewLastTs || ts)) * 0.001));
    _previewLastTs = ts;
    _previewYaw += _previewAngVel * dt;
    // Exponential viscous angular friction damping (torque inertia!)
    _previewAngVel *= Math.exp(-dt * 4.4);
    WF.PaperDoll?.renderPreview?.(cv, _previewYaw);
    _previewRaf = requestAnimationFrame(tickPreviewInertia);
  }
  function kickPreviewInertia() {
    if (!_previewRaf) {
      _previewLastTs = performance.now();
      _previewRaf = requestAnimationFrame(tickPreviewInertia);
    }
  }

  function spawnLootDrop(item, x, z, opts = {}) {
    if (!item) return;
    const gnd = WF.terrainHeight(x, z);
    const ang = Math.random() * Math.PI * 2;
    const spd = opts.playerDropped ? 1.4 : (2.6 + Math.random() * 3.8);
    drops.push({
      item,
      x, y: gnd + 1.1, z,
      vx: Math.cos(ang) * spd,
      vy: opts.playerDropped ? 4.2 : (7.2 + Math.random() * 3.5),
      vz: Math.sin(ang) * spd,
      spin: Math.random() * 6.28,
      age: 0,
      maxAge: 90.0,
      playerDropped: !!opts.playerDropped,
      vacuuming: false,
    });
    if (drops.length > 52) drops.shift();
  }

  function spawnLootFountain(x, z, tier = 'boss') {
    if (!WF.Equipment) return;
    const count = tier === 'boss' ? 5 : tier === 'elite' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const item = (tier === 'boss' && i === count - 1)
        ? WF.Equipment.rollRandomStone(tier) // Bosses ALWAYS drop at least 1 high-tier Attribute Stone + gear!
        : WF.Equipment.rollRandomItem(tier);
      spawnLootDrop(item, x + (Math.random() - 0.5) * 1.3, z + (Math.random() - 0.5) * 1.3);
    }
  }

  function pickupNearby(heroX, heroZ, rad = 2.6) {
    if (!WF.Equipment) return 0;
    let picked = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.age < 0.45) continue;
      if (Math.hypot(d.x - heroX, d.z - heroZ) <= rad) {
        const it = d.item;
        const rar = WF.Equipment.RARITIES[it.rarity] || WF.Equipment.RARITIES.common;
        WF.Equipment.addToInventory(it);
        drops.splice(i, 1);
        picked++;
        _host?.showToast?.(`🎒 拾取【${rar.name}】${it.name}`);
      }
    }
    if (picked > 0) { renderEquipUI(); renderSpellUI(); }
    return picked;
  }

  function vacuumNearby(heroX, heroZ, rad = 24.0) {
    let n = 0;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (!d.playerDropped && Math.hypot(d.x - heroX, d.z - heroZ) <= rad) {
        d.vacuuming = true;
        n++;
      }
    }
    return n;
  }

  function update(dt, ctx) {
    const { hero, gwDirX, gwDirZ, windSpeed } = ctx;
    const pickupRad = WF.Resources?.getPickupRadius ? WF.Resources.getPickupRadius() : 3.2;
    const heroSpd = Math.hypot(hero.vx || 0, hero.vz || 0);
    const mechaCapture = WF.Mecha?.isPiloting?.()
      ? Math.max(1.75, (WF.Mecha.getScaleMul?.() || 1.44) * 1.15)
      : 1.35;
    let picked = 0;

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      if (d.age >= d.maxAge) { drops.splice(i, 1); continue; }

      const dx = hero.x - d.x, dz = hero.z - d.z;
      const dist = Math.hypot(dx, dz);

      // Explicitly player-dropped items from bag stay safely on ground until hero steps outside pickupRad + 2m!
      if (d.playerDropped && dist > pickupRad + 2.0) d.playerDropped = false;

      if (!d.playerDropped && d.age >= 0.35 && dist <= pickupRad) {
        d.vacuuming = true;
      }

      if (d.vacuuming) {
        const inv = dist > 0.05 ? 1 / dist : 0;
        const pullSpd = 16.0 + heroSpd * 1.35 + Math.max(0, pickupRad - dist) * 3.0;
        d.vx += (dx * inv * pullSpd - d.vx) * Math.min(1, dt * 18.0);
        d.vz += (dz * inv * pullSpd - d.vz) * Math.min(1, dt * 18.0);
        const targetY = WF.terrainHeight(hero.x, hero.z) + (WF.Mecha?.isPiloting?.() ? 1.35 * (WF.Mecha.getScaleMul?.() || 1.44) : 1.05);
        d.y += (targetY - d.y) * Math.min(1, dt * 12.0);
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        d.spin += dt * 8.0;

        const stepDist = Math.hypot(d.vx * dt, d.vz * dt);
        if (dist <= Math.max(mechaCapture, stepDist * 1.35)) {
          const it = d.item;
          const rar = WF.Equipment.RARITIES[it.rarity] || WF.Equipment.RARITIES.common;
          WF.Equipment.addToInventory(it);
          drops.splice(i, 1);
          picked++;
          _host?.showToast?.(`🎒 拾取【${rar.name}】${it.name}`);
          continue;
        }
      } else {
        d.vy -= 22.0 * dt;
        if (windSpeed > 14.0) {
          d.vx += gwDirX * (windSpeed - 14.0) * 0.28 * dt;
          d.vz += gwDirZ * (windSpeed - 14.0) * 0.28 * dt;
        }
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        const gnd = WF.terrainHeight(d.x, d.z) + 0.42;
        if (d.y < gnd) {
          d.y = gnd;
          d.vy = d.vy < -1.8 ? -d.vy * 0.32 : 0;
          const fric = Math.exp(-dt * 6.5);
          d.vx *= fric; d.vz *= fric;
        }
        d.spin += dt * 2.2;
      }
    }
    if (picked > 0) { renderEquipUI(); renderSpellUI(); }
  }

  function collectDraws(addPropDraw, makeModelMatrix, simTime) {
    if (drops.length === 0 || !WF.Equipment) return;
    const A = WF.Services.assets;
    const dropMesh = A.get('vfx:loot_drop');
    const beamMesh = A.get('vfx:loot_beam');

    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const rar = WF.Equipment.RARITIES[d.item.rarity] || WF.Equipment.RARITIES.common;
      const [r, g, b] = rar.rgb;
      const bob = Math.sin(simTime * 4.0 + i) * 0.14;
      const sc = d.item.kind === 'stone' ? 0.68 : 0.88;

      if (dropMesh) {
        addPropDraw(
          dropMesh,
          makeModelMatrix(d.x, d.y + bob, d.z, d.spin, sc, sc, sc, 0.35, 0),
          [r, g, b, 1.0], [r * 1.3, g * 1.3, b * 1.3, 1.0], [0, 0, simTime, 0], true, false
        );
      }
      if (beamMesh && rar.beamH > 0.5) {
        const pulse = 0.78 + 0.22 * Math.sin(simTime * 5.0 + i * 2.0);
        const hScale = rar.beamH / 11.5;
        addPropDraw(
          beamMesh,
          makeModelMatrix(d.x, WF.terrainHeight(d.x, d.z), d.z, simTime * 1.5, 0.9 * pulse, hScale, 0.9 * pulse),
          [r, g, b, 0.44 * pulse], [r * 1.4, g * 1.4, b * 1.4, 1.0], [0, 0, simTime, 0], false, true
        );
      }
    }
  }

  function renderHudLabels(cam) {
    if (drops.length === 0 || !WF.Equipment) return;
    // Keep macro-camera skies crystal-clean when piloting 50m+ Wonder-Class Colossi (3D loot beams remain visible!)
    if (WF.Mecha?.isPiloting?.() && (WF.Mecha.getScaleMul?.() || 1) >= 5.0) return;
    if (!_hudCanvas) {
      _hudCanvas = document.getElementById('hud-overlay');
      _hudCtx = _hudCanvas ? _hudCanvas.getContext('2d') : null;
    }
    if (!_hudCtx || !cam.viewProj) return;
    const ctx = _hudCtx;
    const w = _hudCanvas.width, h = _hudCanvas.height;
    const vp = cam.viewProj;

    ctx.save();
    ctx.font = '700 11px "Segoe UI","PingFang SC",sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const wy = d.y + 1.05;
      const cx = vp[0] * d.x + vp[4] * wy + vp[8] * d.z + vp[12];
      const cy = vp[1] * d.x + vp[5] * wy + vp[9] * d.z + vp[13];
      const cw = vp[3] * d.x + vp[7] * wy + vp[11] * d.z + vp[15];
      if (cw <= 0.1) continue;
      const sx = (cx / cw * 0.5 + 0.5) * w;
      const sy = (0.5 - cy / cw * 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;

      const rar = WF.Equipment.RARITIES[d.item.rarity] || WF.Equipment.RARITIES.common;
      const label = d.item.name;
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
      ctx.strokeStyle = rar.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 11, tw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rar.color;
      ctx.fillText(label, sx, sy + 3);
    }
    ctx.restore();
  }

  // ===================== Diablo-Style Character & Bag Screen + 5-Slot Spellbook UI =====================
  function injectUI(host) {
    if (document.getElementById('win-equip')) return;

    const style = document.createElement('style');
    style.textContent = `
      /* Right-Side Docked Diablo Character & Spellbook Drawers (keeps 3D Hero completely visible!) */
      #win-equip, #win-spells {
        position: fixed;
        top: calc(50px + env(safe-area-inset-top));
        right: max(12px, env(safe-area-inset-right));
        left: auto; transform: none;
        width: min(46vw, 580px);
        min-width: min(94vw, 370px);
        max-height: calc(100vh - 122px);
        z-index: 42;
      }
      #win-equip .win-body, #win-spells .win-body {
        overflow-y: auto; max-height: calc(100vh - 166px);
      }
      .diablo-char-layout {
        display: grid; grid-template-columns: 288px 1fr; gap: 9px; align-items: start;
      }
      @media (max-width: 1240px) {
        .diablo-char-layout { grid-template-columns: 1fr; }
      }

      /* Anatomical Diablo Paper-Doll Grid surrounding the Live 3D Hero Canvas */
      .doll-stage {
        display: grid;
        grid-template-columns: 64px 1fr 64px;
        grid-template-rows: 58px 66px 66px 66px;
        gap: 6px;
        align-items: center; justify-items: center;
        background: radial-gradient(circle at center, rgba(32, 38, 52, 0.72), rgba(10, 13, 20, 0.92));
        border: 1px solid rgba(190, 165, 118, 0.35);
        border-radius: 10px; padding: 8px;
      }
      .doll-preview-wrap {
        grid-column: 2; grid-row: 2 / 4;
        width: 100%; height: 100%;
        position: relative; border-radius: 8px; overflow: hidden;
        border: 1px solid rgba(190, 165, 118, 0.30); cursor: grab;
      }
      .doll-preview-wrap:active { cursor: grabbing; }
      #hero-preview-canvas { width: 100%; height: 100%; display: block; touch-action: none; }
      .doll-rot-hint {
        position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%);
        font-size: 9.5px; color: rgba(230, 215, 180, 0.75); pointer-events: none; white-space: nowrap;
        background: rgba(0,0,0,0.45); padding: 1px 6px; border-radius: 999px;
      }
      .doll-slot {
        width: 62px; height: 58px; border-radius: 8px;
        background: linear-gradient(180deg, rgba(24, 29, 40, 0.92), rgba(12, 16, 24, 0.96));
        border: 1.5px solid rgba(155, 145, 125, 0.36);
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
        cursor: pointer; color: #dbe7f7; transition: all 0.13s ease; padding: 2px; position: relative;
      }
      @keyframes legPulse {
        0%, 100% { box-shadow: 0 0 8px rgba(255, 133, 43, 0.48), inset 0 0 8px rgba(255, 155, 66, 0.20); }
        50%      { box-shadow: 0 0 16px rgba(255, 166, 62, 0.85), inset 0 0 12px rgba(255, 166, 62, 0.36); }
      }
      @keyframes mythicPulse {
        0%, 100% { box-shadow: 0 0 10px rgba(255, 59, 92, 0.65), inset 0 0 10px rgba(255, 59, 92, 0.28); }
        50%      { box-shadow: 0 0 20px rgba(255, 72, 136, 0.98), inset 0 0 16px rgba(224, 64, 251, 0.42); }
      }
      .rar-legendary { animation: legPulse 2.4s ease-in-out infinite; }
      .rar-mythic    { animation: mythicPulse 1.7s ease-in-out infinite; }
      .rar-star {
        position: absolute; top: 1px; right: 3px; font-size: 9px; line-height: 1; font-weight: 800; pointer-events: none;
      }
      .insp-stat-line { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #b8dcff; gap: 6px; }
      .insp-range { font-size: 10px; color: #748aa8; font-family: monospace; }
      .insp-grade-max { color: #ff4f7b; font-weight: 800; }
      .insp-grade-hi  { color: #ffd147; font-weight: 700; }
      .insp-power-box {
        border-radius: 7px; padding: 6px 8px; font-size: 11px; line-height: 1.45; margin-top: 2px;
      }
      .insp-power-box.legendary {
        background: linear-gradient(135deg, rgba(255, 133, 43, 0.16), rgba(45, 22, 10, 0.82));
        border: 1px solid rgba(255, 148, 56, 0.62); color: #ffd7a6;
      }
      .insp-power-box.mythic {
        background: linear-gradient(135deg, rgba(255, 59, 92, 0.22), rgba(52, 12, 34, 0.88));
        border: 1px solid rgba(255, 72, 122, 0.78); color: #ffd0df;
      }
      .doll-slot:hover { border-color: #f5c364; background: rgba(44, 52, 70, 0.95); }
      .doll-slot .ds-ico { font-size: 18px; line-height: 1; }
      .doll-slot .ds-nm { font-size: 9.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 56px; }
      .doll-slot[data-slot="head"]      { grid-column: 2; grid-row: 1; }
      .doll-slot[data-slot="shoulders"] { grid-column: 1; grid-row: 2; }
      .doll-slot[data-slot="cape"]      { grid-column: 3; grid-row: 2; }
      .doll-slot[data-slot="chest"]     { grid-column: 1; grid-row: 3; }
      .doll-slot[data-slot="gloves"]    { grid-column: 3; grid-row: 3; }
      .doll-slot[data-slot="mainhand"]  { grid-column: 1; grid-row: 4; }
      .doll-slot[data-slot="boots"]     { grid-column: 2; grid-row: 4; }
      .doll-slot[data-slot="offhand"]   { grid-column: 3; grid-row: 4; }

      .eq-stats-bar { display:flex; flex-wrap:wrap; gap:4px; font-size:10.5px; color:#b8d4f4; margin-top:6px; }
      .eq-stats-bar span { background:rgba(86,194,255,0.12); border:1px solid rgba(86,194,255,0.28); padding:2px 6px; border-radius:5px; }

      /* Diablo Tile Inventory Grid + Inspector */
      .bag-grid {
        display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px;
        max-height: 175px; overflow-y: auto; padding: 2px;
      }
      .bag-tile {
        aspect-ratio: 1 / 1; border-radius: 7px;
        background: rgba(16, 21, 32, 0.92);
        border: 1.5px solid rgba(148, 176, 214, 0.28);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        cursor: pointer; position: relative; padding: 2px; transition: all 0.12s ease;
      }
      .bag-tile:hover { transform: translateY(-1px); border-color: #fff; }
      .bag-tile.selected { box-shadow: 0 0 0 2px #fff; }
      .bag-tile .bt-ico { font-size: 18px; line-height: 1; }
      .bag-tile .bt-tag { font-size: 8.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; margin-top: 2px; }

      .item-inspector {
        background: rgba(12, 16, 25, 0.96); border: 1px solid rgba(190, 165, 118, 0.45);
        border-radius: 9px; padding: 8px 10px; display: flex; flex-direction: column; gap: 5px;
        min-height: 92px;
      }
      #eq-import-box { display:none; flex-direction:column; gap:5px; margin-top:6px; }
      #eq-import-box.show { display:flex; }
      #eq-import-json {
        width:100%; height:84px; resize:vertical; background:rgba(8,12,18,0.95); color:#d8f2ff;
        border:1px solid rgba(86,194,255,0.45); border-radius:7px; padding:6px; font-family:monospace; font-size:11px;
        user-select:text; -webkit-user-select:text;
      }

      /* 5-Slot Spellbook & Attribute Stone Socketing UI */
      .spell-slots-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
      @media (max-width: 640px) { .spell-slots-row { grid-template-columns: repeat(2, 1fr); } }
      .spell-slot-card {
        background: rgba(18, 24, 36, 0.92); border: 1.5px solid rgba(148, 176, 214, 0.28);
        border-radius: 10px; padding: 7px; display: flex; flex-direction: column; gap: 6px;
        cursor: pointer; transition: all 0.13s ease;
      }
      .spell-slot-card.active {
        border-color: #56c2ff; box-shadow: 0 0 14px rgba(86, 194, 255, 0.28);
        background: rgba(24, 34, 52, 0.96);
      }
      .stone-socket-btn {
        width: 100%; padding: 5px 6px; border-radius: 7px;
        background: rgba(10, 14, 22, 0.9); border: 1.5px dashed rgba(160, 185, 220, 0.35);
        color: #9bb4d4; font-size: 11px; font-weight: 700; cursor: pointer; text-align: center;
      }
      .stone-socket-btn.filled { border-style: solid; }
      .stone-bag-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; max-height: 190px; overflow-y: auto; }
      @media (max-width: 560px) { .stone-bag-grid { grid-template-columns: 1fr; } }
      #affix-filter-box { display:none; flex-direction:column; gap:5px; margin-top:4px; }
      #affix-filter-box.show { display:flex; }
      .affix-chip-wrap { display:flex; flex-wrap:wrap; gap:4px; }
      .affix-chip {
        padding: 2px 7px; border-radius: 6px; font-size: 10.5px; cursor: pointer;
        border: 1px solid rgba(86,194,255,0.40); background: rgba(86,194,255,0.12); color: #d8f2ff;
      }
      .affix-chip.blocked {
        border-color: rgba(248,113,113,0.55); background: rgba(248,113,113,0.16); color: #fca5a5; text-decoration: line-through;
      }
      .gem-sock-row { display:flex; gap:5px; flex-wrap:wrap; }
      .gem-sock-btn {
        flex: 1; min-width: 72px; padding: 4px 6px; border-radius: 7px; font-size: 10.5px; font-weight: 700;
        background: rgba(12,16,24,0.92); border: 1.5px dashed rgba(155,175,205,0.40); color: #9ab3d4; cursor: pointer;
      }
      .gem-sock-btn.filled { border-style: solid; }
      .bag-sub-bar { display:flex; flex-direction:column; gap:5px; padding-top:2px; border-top:1px solid rgba(148,176,214,0.16); }
      .bag-sub-row { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }
      .bag-sub-pill {
        padding: 2px 6px; border-radius: 5px; font-size: 10px; cursor: pointer;
        border: 1px solid rgba(148,176,214,0.28); background: rgba(16,22,34,0.85); color: #b5cbe6;
      }
      .bag-sub-pill.active {
        border-color: #56c2ff; background: rgba(86,194,255,0.22); color: #ffffff; font-weight: 700;
      }
      .bag-sel-sm {
        background: rgba(10,14,22,0.92); color: #d8ebff; border: 1px solid rgba(148,176,214,0.32);
        border-radius: 6px; padding: 2px 5px; font-size: 10.5px; flex: 1; min-width: 82px;
      }
      .bag-search-inp {
        background: rgba(10,14,22,0.92); color: #e8f4ff; border: 1px solid rgba(148,176,214,0.32);
        border-radius: 6px; padding: 2px 7px; font-size: 10.5px; flex: 1.2; min-width: 96px;
        user-select: text; -webkit-user-select: text;
      }
      .bt-slot-tag {
        position: absolute; top: 1px; left: 3px; font-size: 8.5px; line-height: 1.1; font-weight: 700;
        color: rgba(210, 228, 248, 0.78); background: rgba(8,12,20,0.68); padding: 0 2px; border-radius: 3px;
        pointer-events: none;
      }
      .bt-socks {
        position: absolute; bottom: 13px; right: 3px; font-size: 8px; line-height: 1; color: #ffe07d; pointer-events: none;
      }
      .doll-slot.selected { box-shadow: 0 0 0 2px #fff, 0 0 14px rgba(255,255,255,0.45) !important; }
      .cmp-box {
        margin-top: 4px; padding: 7px 8px; border-radius: 8px;
        background: rgba(16, 22, 34, 0.94); border: 1px solid rgba(148, 178, 218, 0.35);
        display: flex; flex-direction: column; gap: 4px;
      }
      .cmp-deltas { display: flex; flex-wrap: wrap; gap: 4px; }
      .cmp-up   { font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 5px; background: rgba(74, 222, 128, 0.14); border: 1px solid rgba(74, 222, 128, 0.45); color: #7df2b0; }
      .cmp-down { font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 5px; background: rgba(248, 113, 113, 0.14); border: 1px solid rgba(248, 113, 113, 0.45); color: #fca5a5; }
      .cmp-same { font-size: 10.5px; padding: 1px 6px; border-radius: 5px; background: rgba(148, 163, 184, 0.12); color: #9fb2c9; }
      .drop-target-hover {
        box-shadow: 0 0 0 2.5px #ffd859, 0 0 18px rgba(255, 216, 89, 0.72) !important;
        background: rgba(255, 216, 89, 0.20) !important;
      }
      .vault-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; max-height: 280px; overflow-y: auto; }
      .vault-card {
        background: rgba(14, 20, 32, 0.94); border: 1px solid rgba(148, 178, 218, 0.28);
        border-radius: 8px; padding: 6px 8px; display: flex; flex-direction: column; gap: 2px;
      }
      .vault-head { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 700; }
      .vault-src  { font-size: 9.5px; color: #8da2bd; line-height: 1.35; }
      /* Fixed 3-Column Action Dock in Inspector (ZERO button jumping across item types!) */
      .insp-action-dock {
        display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px;
        padding: 5px 0 4px; border-bottom: 1px solid rgba(148, 178, 218, 0.16);
      }
      .insp-action-dock .btn {
        width: 100%; padding: 5px 4px; font-size: 11px; font-weight: 700; text-align: center;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .insp-action-dock .btn:disabled {
        opacity: 0.36; cursor: not-allowed; filter: grayscale(0.7);
      }
      /* Diablo Blacksmith Fast-Salvage & Batch-Salvage Strip */
      .salvage-bar {
        display: flex; flex-wrap: wrap; gap: 4px; align-items: center;
        padding: 4px 6px; border-radius: 7px;
        background: rgba(28, 18, 14, 0.72); border: 1px solid rgba(245, 185, 82, 0.28);
      }
      .salvage-bar.armed {
        background: linear-gradient(135deg, rgba(255, 110, 42, 0.24), rgba(40, 16, 12, 0.90));
        border-color: rgba(255, 138, 48, 0.85);
        box-shadow: 0 0 12px rgba(255, 120, 40, 0.28);
      }
      #bag-grid.fast-salvage .bag-tile { cursor: crosshair; }
      #bag-grid.fast-salvage .bag-tile:hover {
        border-color: #ff6b35 !important;
        box-shadow: 0 0 0 2px #ff6b35, 0 0 12px rgba(255, 107, 53, 0.65);
      }
    `;
    document.head.appendChild(style);

    // 1. Diablo Character & Inventory Modal (#win-equip)
    const charWin = document.createElement('section');
    charWin.className = 'console-win hidden';
    charWin.id = 'win-equip';
    charWin.innerHTML = `
      <div class="win-head" data-win-head="win-equip">
        <span class="win-title">🎒 角色纸娃娃 & 暗黑背包</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-equip" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body">
        <div class="diablo-char-layout">
          <div>
            <div class="doll-stage" id="doll-stage">
              <button class="doll-slot" data-slot="head"></button>
              <button class="doll-slot" data-slot="shoulders"></button>
              <div class="doll-preview-wrap" id="doll-preview-wrap">
                <canvas id="hero-preview-canvas" width="220" height="248"></canvas>
                <span class="doll-rot-hint">↔ 扭矩拖拽 360° 甩转</span>
              </div>
              <button class="doll-slot" data-slot="cape"></button>
              <button class="doll-slot" data-slot="chest"></button>
              <button class="doll-slot" data-slot="gloves"></button>
              <button class="doll-slot" data-slot="mainhand"></button>
              <button class="doll-slot" data-slot="boots"></button>
              <button class="doll-slot" data-slot="offhand"></button>
            </div>
            <div class="eq-stats-bar" id="eq-stats-bar"></div>
            <div class="sub-card" id="wpn-forge-card" style="margin-top:6px;gap:5px;"></div>
          </div>

          <div style="display:flex;flex-direction:column;gap:7px;">
            <div class="btn-grid">
              <button class="btn fire" id="btn-test-loot">🎁 爆战利品</button>
              <button class="btn nature" id="btn-pickup-all">🧲 全拾取</button>
              <button class="btn" id="btn-toggle-affix-filter">🎛️ 词条过滤</button>
              <button class="btn" id="btn-toggle-import">📥 JSON</button>
            </div>
            <div class="sub-card" id="affix-filter-box">
              <div class="ctrl-label"><span>🎛️ 词条资产过滤器 (Mod 屏蔽机制 · 点击屏蔽/恢复)</span></div>
              <div class="affix-chip-wrap" id="affix-filter-chips"></div>
            </div>
            <div class="sub-card" style="gap:6px;">
              <div class="ctrl-label">
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <button class="btn active" data-bag-tab="all" style="padding:2px 6px;font-size:10.5px;">全部</button>
                  <button class="btn" data-bag-tab="gear" style="padding:2px 6px;font-size:10.5px;">装备</button>
                  <button class="btn" data-bag-tab="gem" style="padding:2px 6px;font-size:10.5px;">宝石</button>
                  <button class="btn" data-bag-tab="stone" style="padding:2px 6px;font-size:10.5px;">属性石</button>
                  <button class="btn" data-bag-tab="vault" style="padding:2px 6px;font-size:10.5px;border-color:rgba(245,185,82,0.45);color:#ffe4a8;">💰材料/货币</button>
                </div>
                <div style="display:flex;gap:5px;align-items:center;">
                  <button class="bag-sub-pill" id="btn-bag-reset-filters" style="display:none;border-color:rgba(245,185,82,0.5);color:#ffe08a;">↺ 清空筛选</button>
                  <span id="bag-count-lbl">0 / 48</span>
                </div>
              </div>
              <!-- Progressive Sub-Filters (Slot + Affix + Rarity + Element + Instant Search!) -->
              <div class="bag-sub-bar" id="bag-sub-bar">
                <div class="bag-sub-row">
                  <select class="bag-sel-sm" id="sel-bag-rarity" title="按品质筛选">
                    <option value="all">全部品质</option>
                    <option value="mythic">🔴 太古</option>
                    <option value="legendary">🟠 传奇</option>
                    <option value="rare">🟡 稀有</option>
                    <option value="magic">🔵 魔法</option>
                    <option value="common">⚪ 普通</option>
                  </select>
                  <select class="bag-sel-sm" id="sel-bag-affix" title="按词条或特殊属性筛选"></select>
                  <input type="text" class="bag-search-inp" id="inp-bag-search" placeholder="🔍 搜名称/词条..." />
                </div>
                <div class="bag-sub-row" id="bag-slot-pills"></div>
                <div class="bag-sub-row" id="bag-elem-pills" style="display:none;"></div>
                <!-- Diablo Blacksmith Fast-Salvage & Batch-Salvage Strip (also accepts Drag-to-Anvil!) -->
                <div class="salvage-bar" id="salvage-bar">
                  <button class="bag-sub-pill" id="btn-fast-salvage" style="border-color:rgba(255,148,56,0.55);color:#ffd296;" title="开启后单击背包任意格子直接分解（支持拖入此区域分解）">🔨 快速分解: 关</button>
                  <button class="bag-sub-pill" id="btn-salvage-low" title="一键分解背包内所有普通(白)+魔法(蓝)物品">♻️ 清白/蓝</button>
                  <button class="bag-sub-pill" id="btn-salvage-rare" title="一键分解背包内所有稀有(黄)物品">♻️ 清黄装</button>
                  <button class="bag-sub-pill" id="btn-salvage-filtered" style="border-color:rgba(248,113,113,0.45);color:#ffb4b4;" title="一键分解当前筛选条件下的所有背包物品（橙/红需先显式筛选）">♻️ 清当前筛选</button>
                </div>
              </div>
              <div class="bag-grid" id="bag-grid"></div>
              <div id="bag-vault-panel" style="display:none;"></div>
            </div>
            <div class="item-inspector" id="item-inspector">
              <div style="font-size:11.5px;color:#8fa6c4;">点击左侧装备槽可卸下，或点击背包格子查看词缀并穿戴。</div>
            </div>
            <div class="sub-card" id="eq-import-box">
              <div class="ctrl-label"><span>热导入自定义装备/属性石/技能 JSON</span></div>
              <textarea id="eq-import-json" spellcheck="false"></textarea>
              <div class="btn-grid-2">
                <button class="btn active" id="btn-apply-import">✅ 立即挂载入包</button>
                <button class="btn" id="btn-fill-sample">📋 示例模板</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(charWin);

    // 2. Dedicated 5-Slot Spellbook & Attribute Stone Socketing Modal (#win-spells)
    const spellWin = document.createElement('section');
    spellWin.className = 'console-win hidden';
    spellWin.id = 'win-spells';
    spellWin.innerHTML = `
      <div class="win-head" data-win-head="win-spells">
        <span class="win-title">🔮 法术配置与属性石镶嵌 (最多装备 5 个法术 · 按 1–5 切换)</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-spells" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body">
        <div class="spell-slots-row" id="spell-slots-row"></div>
        <div class="sub-card" style="margin-top:4px;">
          <div class="ctrl-label">
            <span id="stone-bag-title">💎 属性石背包 (点击属性石立即镶嵌至当前选中的法术槽)</span>
            <button class="btn fire" id="btn-drop-stones" style="padding:2px 8px;font-size:10.5px;">💎 随机测试掉落3颗属性石</button>
          </div>
          <div class="stone-bag-grid" id="stone-bag-grid"></div>
        </div>
      </div>
    `;
    document.body.appendChild(spellWin);

    host.registerConsoleWin?.('win-equip', '🎒 角色');
    host.registerConsoleWin?.('win-spells', '🔮 法术');

    // Interactive 360° Torque-Physics Rotation on the 3D Hero Preview Canvas!
    // Fixed direction: dragging RIGHT turns the hero's front naturally to the RIGHT; stronger flick applies higher angular torque!
    const previewWrap = charWin.querySelector('#doll-preview-wrap');
    const previewCanvas = charWin.querySelector('#hero-preview-canvas');
    let dragRot = false, lastX = 0, lastMoveTs = 0;
    previewWrap.addEventListener('pointerdown', (e) => {
      dragRot = true;
      lastX = e.clientX;
      lastMoveTs = performance.now();
      _previewAngVel *= 0.2;
      previewWrap.setPointerCapture(e.pointerId);
    });
    previewWrap.addEventListener('pointermove', (e) => {
      if (!dragRot) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dtSec = Math.max(0.008, (now - lastMoveTs) * 0.001);
      lastX = e.clientX;
      lastMoveTs = now;
      // Corrected sign (-dx): dragging right pulls the front of the character to the right!
      const dYaw = -dx * 0.0155;
      _previewYaw += dYaw;
      // Apply real angular torque impulse proportional to drag speed (flicking hard spins much faster!)
      const instVel = dYaw / dtSec;
      const torqueGain = 1.0 + Math.min(1.8, Math.abs(instVel) * 0.14);
      _previewAngVel = Math.max(-18.0, Math.min(18.0, _previewAngVel * 0.35 + instVel * 0.65 * torqueGain));
      WF.PaperDoll?.renderPreview?.(previewCanvas, _previewYaw);
    });
    const endDragRot = () => {
      if (!dragRot) return;
      dragRot = false;
      if (performance.now() - lastMoveTs > 90) _previewAngVel *= 0.25;
      if (Math.abs(_previewAngVel) >= 0.05) kickPreviewInertia();
    };
    previewWrap.addEventListener('pointerup', endDragRot);
    previewWrap.addEventListener('pointercancel', endDragRot);

    // Drag Gear directly onto the 3D Hero Preview Canvas -> Auto-Equip into its matching slot!
    previewWrap.addEventListener('dragover', (e) => {
      const dragged = _draggedUid ? WF.Equipment.inventory.find((x) => x.uid === _draggedUid) : null;
      if (dragged && dragged.kind === 'gear' && dragged.slot) {
        e.preventDefault();
        previewWrap.classList.add('drop-target-hover');
      }
    });
    previewWrap.addEventListener('dragleave', () => previewWrap.classList.remove('drop-target-hover'));
    previewWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      previewWrap.classList.remove('drop-target-hover');
      const uid = _draggedUid || +(e.dataTransfer?.getData('text/plain') || 0);
      const dragged = WF.Equipment.inventory.find((x) => x.uid === uid && x.kind === 'gear');
      _draggedUid = null;
      if (!dragged) return;
      WF.Equipment.equipItem(dragged.uid, _host);
      clearSelection();
      renderEquipUI();
      _host?.showToast?.(`✅ 已拖放至 3D 角色穿戴【${dragged.name}】！`);
    });

    // Drag Bag Item OUTSIDE #win-equip -> Drop Physically onto the 3D Ground in front of Hero!
    document.addEventListener('dragover', (e) => {
      if (!_draggedUid || charWin.classList.contains('hidden')) return;
      if (!charWin.contains(e.target)) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      }
    });
    document.addEventListener('drop', (e) => {
      if (!_draggedUid || charWin.classList.contains('hidden')) return;
      if (charWin.contains(e.target)) return;
      e.preventDefault();
      const uid = _draggedUid;
      _draggedUid = null;
      const item = WF.Equipment.inventory.find((x) => x.uid === uid);
      if (!item) return;
      WF.Equipment.discardItem(item.uid);
      const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
      const yaw = h.yaw || 0;
      // Drop 3.6m ahead of Hero marked playerDropped so magnetic vacuum won't snap it straight back into bag!
      spawnLootDrop(item, h.x + Math.sin(yaw) * 3.6, h.z + Math.cos(yaw) * 3.6, { playerDropped: true });
      clearSelection();
      renderEquipUI();
      _host?.showToast?.(`📤 已将【${item.name}】丢弃至地面！`);
    });

    // Slot click -> SELECT equipped item for explicit inspect / unequip (NO auto-unequip!)
    // Double-click -> Quick Unequip shortcut!
    // Also supports Drag-and-Drop: drag Gear onto matching slot to equip, OR drag Gem onto ANY socketed slot!
    charWin.querySelectorAll('.doll-slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sl = btn.dataset.slot;
        const eq = WF.Equipment.getEquipped(sl);
        if (eq) {
          _selectedSlot = sl;
          _selectedBagUid = null;
          _selectedSocketIdx = -1;
          _lockedAffixIdx = -1;
          renderEquipUI();
        } else {
          clearSelection();
          renderEquipUI();
          _host?.showToast?.(`该槽位暂无已穿戴装备 — 可从右侧背包双击、拖入此槽位或拖到 3D 角色上穿戴`);
        }
      });
      btn.addEventListener('dblclick', () => {
        const sl = btn.dataset.slot;
        const eq = WF.Equipment.getEquipped(sl);
        if (!eq) return;
        WF.Equipment.unequipSlot(sl, _host);
        clearSelection();
        renderEquipUI();
        _host?.showToast?.(`⬇️ 双击卸下【${eq.name}】并放回背包`);
      });
      btn.addEventListener('dragover', (e) => {
        const dragged = _draggedUid ? WF.Equipment.inventory.find((x) => x.uid === _draggedUid) : null;
        if (!dragged) return;
        const sl = btn.dataset.slot;
        const validGear = dragged.kind === 'gear' && dragged.slot === sl;
        const validGem = dragged.kind === 'gem' && WF.Equipment.getEquipped(sl)?.sockets?.length > 0;
        if (validGear || validGem) {
          e.preventDefault();
          btn.classList.add('drop-target-hover');
        }
      });
      btn.addEventListener('dragleave', () => btn.classList.remove('drop-target-hover'));
      btn.addEventListener('drop', (e) => {
        e.preventDefault();
        btn.classList.remove('drop-target-hover');
        const uid = _draggedUid || +(e.dataTransfer?.getData('text/plain') || 0);
        const dragged = WF.Equipment.inventory.find((x) => x.uid === uid);
        _draggedUid = null;
        if (!dragged) return;
        const sl = btn.dataset.slot;
        if (dragged.kind === 'gear' && dragged.slot === sl) {
          WF.Equipment.equipItem(dragged.uid, _host);
          clearSelection();
          renderEquipUI();
          _host?.showToast?.(`✅ 拖放穿戴【${dragged.name}】！`);
        } else if (dragged.kind === 'gem') {
          const curEq = WF.Equipment.getEquipped(sl);
          if (curEq && Array.isArray(curEq.sockets) && curEq.sockets.length > 0) {
            let si = curEq.sockets.findIndex((s) => !s);
            if (si < 0) si = 0;
            WF.Equipment.socketWeaponGem(curEq, si, dragged.uid, _host);
            clearSelection();
            renderEquipUI();
            _host?.showToast?.(`💠 拖放镶嵌【${dragged.name}】至【${curEq.name}】插槽 ${si + 1}！`);
          }
        }
      });
    });

    // Bag tabs & Progressive Sub-Filter bindings
    charWin.querySelectorAll('[data-bag-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        _bagFilter = b.dataset.bagTab;
        if (_bagFilter === 'gem' || _bagFilter === 'stone') _bagSlotFilter = 'all';
        if (_bagFilter !== 'stone') _bagElemFilter = 'all';
        charWin.querySelectorAll('[data-bag-tab]').forEach((x) => x.classList.toggle('active', x.dataset.bagTab === _bagFilter));
        renderEquipUI();
      });
    });
    charWin.querySelector('#sel-bag-rarity')?.addEventListener('change', (e) => {
      _bagRarityFilter = e.target.value;
      renderEquipUI();
    });
    charWin.querySelector('#sel-bag-affix')?.addEventListener('change', (e) => {
      _bagAffixFilter = e.target.value;
      renderEquipUI();
    });
    charWin.querySelector('#inp-bag-search')?.addEventListener('input', (e) => {
      _bagSearch = (e.target.value || '').trim().toLowerCase();
      renderEquipUI();
    });
    charWin.querySelector('#btn-bag-reset-filters')?.addEventListener('click', () => {
      _bagSlotFilter = 'all';
      _bagAffixFilter = 'all';
      _bagRarityFilter = 'all';
      _bagElemFilter = 'all';
      _bagSearch = '';
      const rSel = document.getElementById('sel-bag-rarity'); if (rSel) rSel.value = 'all';
      const aSel = document.getElementById('sel-bag-affix'); if (aSel) aSel.value = 'all';
      const sInp = document.getElementById('inp-bag-search'); if (sInp) sInp.value = '';
      renderEquipUI();
    });

    // Diablo Blacksmith Fast-Salvage Mode + Batch Salvage + Drag-to-Anvil!
    const salvageBarEl = charWin.querySelector('#salvage-bar');
    const fastSalvBtn = charWin.querySelector('#btn-fast-salvage');
    fastSalvBtn?.addEventListener('click', () => {
      _fastSalvageMode = !_fastSalvageMode;
      _armedSpecialUid = null;
      renderEquipUI();
      _host?.showToast?.(_fastSalvageMode ? '🔨 快速分解已开启：单击背包白/蓝/黄格直接秒拆（橙/红连点两次确认）' : '✅ 已退出快速分解模式');
    });
    charWin.querySelector('#btn-salvage-low')?.addEventListener('click', () => {
      const res = WF.Equipment.salvageLowTier();
      _host?.showToast?.(res.count > 0 ? `♻️ 批量分解 ${res.count} 件白/蓝物品 → +${res.scrap}⚙️碎片 +${res.dust}✨尘埃` : '背包内暂无普通/魔法物品可分解');
    });
    charWin.querySelector('#btn-salvage-rare')?.addEventListener('click', () => {
      const uids = WF.Equipment.inventory.filter((x) => x.rarity === 'rare').map((x) => x.uid);
      const res = WF.Equipment.salvageByUids(uids);
      _host?.showToast?.(res.count > 0 ? `♻️ 批量分解 ${res.count} 件稀有黄装 → +${res.scrap}⚙️碎片 +${res.dust}✨尘埃` : '背包内暂无稀有黄装可分解');
    });
    charWin.querySelector('#btn-salvage-filtered')?.addEventListener('click', () => {
      // Safety: unless user explicitly filtered to legendary/mythic, protect Orange/Red items during batch salvage!
      const allowHi = _bagRarityFilter === 'legendary' || _bagRarityFilter === 'mythic';
      const targets = WF.Equipment.inventory.filter((x) =>
        _lastFilteredUids.includes(x.uid) && (allowHi || (x.rarity !== 'legendary' && x.rarity !== 'mythic'))
      );
      const res = WF.Equipment.salvageByUids(targets.map((x) => x.uid));
      _host?.showToast?.(res.count > 0
        ? `♻️ 已清理当前筛选 ${res.count} 件 → +${res.scrap}⚙️碎片 +${res.dust}✨尘埃${!allowHi ? '（已自动保护橙/红装）' : ''}`
        : '当前筛选无可分解物品（橙/红装已受保护，如需批量拆请先在品质下拉中显式选择）');
    });
    if (salvageBarEl) {
      salvageBarEl.addEventListener('dragover', (e) => {
        if (_draggedUid) { e.preventDefault(); salvageBarEl.classList.add('drop-target-hover'); }
      });
      salvageBarEl.addEventListener('dragleave', () => salvageBarEl.classList.remove('drop-target-hover'));
      salvageBarEl.addEventListener('drop', (e) => {
        e.preventDefault();
        salvageBarEl.classList.remove('drop-target-hover');
        const uid = _draggedUid || +(e.dataTransfer?.getData('text/plain') || 0);
        _draggedUid = null;
        if (!uid) return;
        const res = WF.Equipment.salvageItem(uid);
        if (res) _host?.showToast?.(`🔨 拖入分解【${res.item.name}】→ +${res.scrap}⚙️碎片 +${res.dust}✨尘埃`);
      });
    }

    const sampleJson = JSON.stringify({
      items: [{
        id: 'user_custom_inferno_boots',
        name: '自定义·陨火神靴',
        slot: 'boots',
        rarity: 'mythic',
        meshId: 'armor:boots_winged',
        colors: { base: [0.35, 0.08, 0.08], accent: [1.0, 0.65, 0.10], glow: 1.0 },
        stats: { moveSpeedMul: 0.30, forceMul: 0.35 },
        desc: '热导入自定义靴：每步脚下点燃大火，冲刺引爆火焰冲击！',
        behaviors: [
          { trigger: 'onMove', interval: 0.14, action: 'fire_trail', params: { radius: 3.0, heat: 6.0, dmg: 0.5 } },
          { trigger: 'onDash', action: 'dash_nova', params: { elem: 'fire', radius: 11.0, impactForce: 18000 } },
        ],
      }],
    }, null, 2);

    charWin.querySelector('#btn-test-loot').addEventListener('click', () => {
      const h = host.getHeroPos();
      spawnLootFountain(h.x + Math.sin(h.yaw || 0) * 3.5, h.z + Math.cos(h.yaw || 0) * 3.5, 'boss');
      host.showToast('🎁 传奇装备与高阶属性石已掉落至地面！');
    });
    charWin.querySelector('#btn-pickup-all').addEventListener('click', () => {
      const h = host.getHeroPos();
      const n = pickupNearby(h.x, h.z, 999);
      if (n === 0) host.showToast('地面暂无可拾取物品');
    });
    const impBox = charWin.querySelector('#eq-import-box');
    const impTa = charWin.querySelector('#eq-import-json');
    const affixBox = charWin.querySelector('#affix-filter-box');
    impTa.value = sampleJson;
    charWin.querySelector('#btn-toggle-affix-filter').addEventListener('click', () => {
      affixBox.classList.toggle('show');
      renderAffixFilterChips();
    });
    charWin.querySelector('#btn-toggle-import').addEventListener('click', () => impBox.classList.toggle('show'));
    charWin.querySelector('#btn-fill-sample').addEventListener('click', () => { impTa.value = sampleJson; });
    charWin.querySelector('#btn-apply-import').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(impTa.value);
        const res = WF.Manifest.applyJsonPack(parsed, 'runtime-import');
        if (Array.isArray(parsed.affixes)) WF.Affixes?.registerPack(parsed.affixes);
        if (Array.isArray(parsed.blockedAffixes)) for (const id of parsed.blockedAffixes) WF.Affixes?.blockAffix(id);
        if (Array.isArray(parsed.items)) {
          for (const tpl of parsed.items) WF.Equipment.addToInventory(WF.Equipment.instantiateItem(tpl));
        }
        renderEquipUI();
        renderAffixFilterChips();
        host.showToast(`✅ 热导入成功！+${res.items} 装备 / +${res.elements} 属性 / +${res.skills} 技能`);
        impBox.classList.remove('show');
      } catch (err) {
        host.showToast(`❌ JSON 解析失败: ${err.message}`);
      }
    });

    spellWin.querySelector('#btn-drop-stones').addEventListener('click', () => {
      for (let i = 0; i < 3; i++) {
        WF.Equipment.addToInventory(WF.Equipment.rollRandomStone(i === 0 ? 'boss' : 'elite'));
      }
      renderSpellUI();
      renderEquipUI();
      host.showToast('💎 已生成 3 颗随机品质属性石放入背包！');
    });

    WF.EventBus.on('equip:changed', () => { renderEquipUI(); });
    WF.EventBus.on('character:statsChanged', () => { renderEquipUI(); });
    WF.EventBus.on('inventory:changed', () => { renderEquipUI(); renderSpellUI(); });
    WF.EventBus.on('skills:updated', () => { renderSpellUI(); });
    WF.EventBus.on('affixes:changed', () => { renderAffixFilterChips(); });
    renderAffixFilterChips();
    renderEquipUI();
    renderSpellUI();
  }

  function renderAffixFilterChips() {
    const wrap = document.getElementById('affix-filter-chips');
    if (!wrap || !WF.Affixes) return;
    const run = () => {
      wrap.innerHTML = '';
      for (const af of WF.Affixes.list()) {
        const blocked = WF.Affixes.isBlocked(af.id);
        const chip = document.createElement('button');
        chip.className = 'affix-chip' + (blocked ? ' blocked' : '');
        chip.textContent = `${blocked ? '🚫' : '✅'} ${af.label}`;
        chip.title = blocked ? `已屏蔽（新掉落不会再出现此词条）· 点击恢复` : `生效中 [${(af.tags || []).join(',')}] · 点击屏蔽`;
        chip.addEventListener('click', () => {
          const nowBlocked = WF.Affixes.toggleBlockAffix(af.id);
          _host?.showToast?.(nowBlocked ? `🚫 已屏蔽词条【${af.label}】，后续掉落不再出现` : `✅ 已恢复词条【${af.label}】`);
        });
        wrap.appendChild(chip);
      }
    };
    const win = document.getElementById('win-equip');
    if (win && WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run);
    else run();
  }

  function itemIcon(it) {
    if (it.kind === 'stone') return it.elemIcon || '💎';
    if (it.kind === 'gem') return it.icon || '💠';
    if (it.slot === 'mainhand' && it.weaponKey && WF.Weapons?.catalog?.[it.weaponKey]) {
      return WF.Weapons.catalog[it.weaponKey].icon;
    }
    const sl = WF.Equipment.SLOTS.find((s) => s.id === it.slot);
    return sl ? sl.icon : '📦';
  }

  function renderEquipUI() {
    if (!WF.Equipment) return;
    const win = document.getElementById('win-equip');
    const run = () => _renderEquipUIInner();
    if (win && WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run);
    else run();
  }

  function _renderEquipUIInner() {
    const stage = document.getElementById('doll-stage');
    const bar   = document.getElementById('eq-stats-bar');
    const grid  = document.getElementById('bag-grid');
    const insp  = document.getElementById('item-inspector');
    if (!stage || !bar || !grid || !insp) return;

    // 1. Update anatomical 8 equipment slots (with Legendary/Mythic aura shimmer & active selection highlight!)
    for (const sl of WF.Equipment.SLOTS) {
      const btn = stage.querySelector(`.doll-slot[data-slot="${sl.id}"]`);
      if (!btn) continue;
      const eq = WF.Equipment.getEquipped(sl.id);
      const rar = eq ? (WF.Equipment.RARITIES[eq.rarity] || WF.Equipment.RARITIES.common) : null;
      btn.classList.toggle('rar-legendary', eq?.rarity === 'legendary');
      btn.classList.toggle('rar-mythic', eq?.rarity === 'mythic');
      btn.classList.toggle('selected', !!eq && _selectedSlot === sl.id);
      btn.style.borderColor = rar ? rar.color : 'rgba(155,145,125,0.34)';
      btn.style.boxShadow = rar ? `0 0 10px ${rar.color}44` : 'none';
      const ico = eq ? itemIcon(eq) : sl.icon;
      const star = eq?.rarity === 'mythic' ? '<span class="rar-star" style="color:#ff4f7b;">❖</span>' : eq?.rarity === 'legendary' ? '<span class="rar-star" style="color:#ff9c38;">★</span>' : '';
      btn.title = eq ? `${eq.name}\n(点击查看详情、重铸或显式卸下)` : `${sl.name} (空槽位)`;
      btn.innerHTML = `${star}<span class="ds-ico">${ico}</span><span class="ds-nm" style="color:${rar ? rar.color : '#8da2bd'}">${eq ? eq.name : sl.name}</span>`;
    }

    // 2. Render Live 3D Hero Preview Canvas!
    const previewCanvas = document.getElementById('hero-preview-canvas');
    if (previewCanvas) WF.PaperDoll?.renderPreview?.(previewCanvas, _previewYaw);

    // 3. Stats summary bar (including live Character Ability charge-penalty values, Materials & Active Set Bonuses!)
    const st = WF.Equipment.stats;
    const mats = WF.Equipment.materials || { scrap: 0, dust: 0 };
    const activeSets = WF.Equipment.getActiveSets ? WF.Equipment.getActiveSets() : [];
    const chEff = WF.Character?.effective;
    const mh = WF.Equipment.getEquipped('mainhand');
    const wpnName = mh && mh.weaponKey ? `${itemIcon(mh)} ${mh.name}` : '👊 空手拳击';
    const castPenPct = Math.round((chEff ? chEff.castMovePenalty : Math.max(0, 1 - (st.castMovePenaltyRed || 0))) * 100);
    const wpnPenPct  = Math.round((chEff ? chEff.weaponChargePenalty : Math.max(0, 0.5 - (st.weaponChargePenaltyRed || 0))) * 100);
    const setsHtml = activeSets.map((s) =>
      `<span style="color:${s.set.color};border-color:${s.set.color}88;background:${s.set.color}1c;" title="${s.set.bonus2.label}\n${s.set.bonus4.label}">${s.set.name} (${s.count}/4${s.has4 ? ' ★4件满' : s.has2 ? ' ✓2件' : ''})</span>`
    ).join('');
    bar.innerHTML = `
      <span style="color:#ffe49c;border-color:rgba(245,185,82,0.45);">${wpnName}</span>
      <span>⚔️ 伤害 ×${st.dmgMul.toFixed(2)}</span>
      <span>💥 冲击 ×${st.forceMul.toFixed(2)}</span>
      <span>🏃 移速 ×${st.moveSpeedMul.toFixed(2)}</span>
      <span>⚡ 蓄力 ×${st.chargeSpeedMul.toFixed(2)}</span>
      <span style="color:${castPenPct < 100 ? '#7df2b0' : '#f8b4b4'};border-color:${castPenPct < 100 ? 'rgba(92,230,155,0.45)' : 'rgba(248,113,113,0.40)'};">🔮 施法移速惩罚 ${castPenPct}%</span>
      <span style="color:${wpnPenPct < 50 ? '#7df2b0' : '#dbeaff'};border-color:${wpnPenPct < 50 ? 'rgba(92,230,155,0.45)' : 'rgba(86,194,255,0.35)'};">🗡️ 武器蓄力惩罚 ${wpnPenPct}%</span>
      <span>🎯 暴击 ${Math.round(st.critChance * 100)}%</span>
      <span style="color:#7df2b0;border-color:rgba(78,245,176,0.40);">🧲 拾取 ${(WF.Resources?.getPickupRadius ? WF.Resources.getPickupRadius() : 3.2 * (1 + (st.pickupRadiusMul || 0))).toFixed(1)}m</span>
      <span style="color:#ffd885;border-color:rgba(245,185,82,0.42);">⚙️碎片 ${mats.scrap} · ✨尘埃 ${mats.dust}</span>
      ${setsHtml}
    `;

    // 3b. Universal Equipment Workbench (ONLY for currently selected Gear — explicit socket inspection & unsocketing!)
    const selectedEqObj  = _selectedSlot ? WF.Equipment.getEquipped(_selectedSlot) : null;
    const selectedBagObj = _selectedBagUid ? WF.Equipment.inventory.find((x) => x.uid === _selectedBagUid) : null;
    const forgeGear = (selectedEqObj && selectedEqObj.kind === 'gear')
      ? selectedEqObj
      : (selectedBagObj && (selectedBagObj.kind === 'gear' || (!selectedBagObj.kind && selectedBagObj.slot)))
        ? selectedBagObj
        : null;
    const forgeIsEquipped = !!forgeGear && WF.Equipment.SLOTS.some((s) => WF.Equipment.getEquipped(s.id) === forgeGear);

    const forgeCard = document.getElementById('wpn-forge-card');
    if (forgeCard) {
      if (!forgeGear) {
        forgeCard.innerHTML = `<div style="font-size:10.5px;color:#8fa6c4;">⚒️ 单击左侧已穿戴装备或右侧背包任意装备，即可在此<b>打孔</b>、<b>附魔</b>与<b>显式管理宝石插槽</b>。</div>`;
      } else {
        const isWpn = !!forgeGear.weaponKey;
        const wCat = isWpn ? WF.Weapons?.catalog?.[forgeGear.weaponKey] : null;
        const mods = wCat?.mods || [];
        const enchList = WF.Weapons?.enchants || [];
        const curModObj = isWpn ? (forgeGear.implicitMode || mods.find((m) => m.id === forgeGear.modId) || mods[0]) : null;
        const canEnch = isWpn && forgeGear.rarity !== 'legendary' && forgeGear.rarity !== 'mythic';
        const curEnch = isWpn ? (enchList[forgeGear.enchantId || 0] || enchList[0]) : null;

        const enchHtml = canEnch
          ? enchList.map((e) =>
              `<button class="btn${(forgeGear.enchantId || 0) === e.id ? ' active' : ''}" data-wf-ench="${e.id}" style="padding:2px 4px;font-size:10px;border-color:${e.hex}66;">${e.icon}${e.name.slice(0, 2)}</button>`
            ).join('')
          : `<div style="font-size:10px;color:#ffad52;">${curEnch?.icon || '✨'} 橙/红品质固有附魔：${curEnch?.name || '无'}</div>`;

        const weaponOnlyHtml = isWpn ? `
          <div style="font-size:10.5px;padding:4px 6px;border-radius:6px;background:rgba(86,194,255,0.10);border:1px solid rgba(86,194,255,0.32);color:#d8f0ff;line-height:1.35;">
            ⚔️ <b>固有攻模词条：</b><span style="color:#ffe49c;">【${curModObj?.name || '标准'}】</span> · 蓄力技【${curModObj?.chargeName || '重击'}】
          </div>
          <div style="font-size:10px;color:#9bb4d4;">✨ 武器附魔 ${canEnch ? '(橙色以下可自由附魔)' : '(传奇/太古锁定)'}</div>
          ${canEnch ? `<div class="btn-grid-3">${enchHtml}</div>` : enchHtml}
        ` : '';

        const sockArr = Array.isArray(forgeGear.sockets) ? forgeGear.sockets : [];
        if (_selectedSocketIdx >= sockArr.length) _selectedSocketIdx = -1;
        const sockHtml = sockArr.length === 0
          ? `<div style="font-size:10px;color:#7e93b0;">此装备暂无宝石插槽（可点右上「🔨 打孔」开启最多 3 槽）</div>`
          : `<div class="gem-sock-row">${sockArr.map((g, si) => {
              const gRar = g ? (WF.Equipment.GEM_TIERS[g.rarity] || WF.Equipment.RARITIES[g.rarity]) : null;
              const isSelS = _selectedSocketIdx === si;
              return `<button class="gem-sock-btn${g ? ' filled' : ''}" data-wf-sock="${si}" style="${gRar ? `border-color:${gRar.color};color:${gRar.color};background:${gRar.color}1a;` : ''}${isSelS ? 'box-shadow:0 0 0 2px #fff;' : ''}" title="${g ? `${g.name} (点击选中以查看或显式卸下，也可拖入新宝石替换)` : '空槽位：点击选中，或直接将右侧宝石拖入此处镶嵌'}">${g ? `${g.icon} ${g.name.slice(2, 7)}` : `◇ 插槽${si + 1}`}</button>`;
            }).join('')}</div>`;

        // Explicit Selected Socket Action Row (Clicking a socket selects it; explicit button unsockets!)
        let sockDetailHtml = '';
        if (_selectedSocketIdx >= 0 && _selectedSocketIdx < sockArr.length) {
          const sg = sockArr[_selectedSocketIdx];
          if (sg) {
            const gRar = WF.Equipment.GEM_TIERS[sg.rarity] || WF.Equipment.RARITIES[sg.rarity] || WF.Equipment.RARITIES.common;
            sockDetailHtml = `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 6px;border-radius:6px;background:rgba(12,18,30,0.92);border:1px solid ${gRar.color}88;">
                <div style="font-size:10px;line-height:1.35;">
                  <b style="color:${gRar.color};">插槽${_selectedSocketIdx + 1} · ${sg.name}</b><br/>
                  <span style="color:#a8cef5;">${(sg.affixes || []).map((a) => a.text).join(' · ')}</span>
                </div>
                <button class="btn danger" id="btn-wf-unsocket-sel" style="padding:3px 8px;font-size:10px;white-space:nowrap;">⬇️ 卸下宝石</button>
              </div>
            `;
          } else {
            const firstGem = WF.Equipment.inventory.find((x) => x.kind === 'gem');
            sockDetailHtml = `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 6px;border-radius:6px;background:rgba(12,18,30,0.85);border:1px dashed rgba(148,178,218,0.4);">
                <span style="font-size:10px;color:#9bb4d4;">插槽${_selectedSocketIdx + 1} 为空（拖入宝石即可镶嵌）</span>
                ${firstGem ? `<button class="btn active" id="btn-wf-quick-sock" style="padding:2px 7px;font-size:10px;white-space:nowrap;">💠 嵌入首颗宝石</button>` : ''}
              </div>
            `;
          }
        }

        const punchBtn = sockArr.length < 3
          ? `<button class="btn fire" id="btn-wf-punch" style="padding:2px 7px;font-size:10px;" title="消耗 25⚙️碎片 + 20✨尘埃 为此装备打 1 个宝石插槽">🔨 打孔(+1槽)</button>`
          : `<span style="font-size:10px;color:#7df2b0;">已满 3 槽</span>`;
        const ownerTag = forgeIsEquipped
          ? `<span style="color:#7df2b0;font-size:9.5px;">[已装备]</span>`
          : `<span style="color:#ffd147;font-size:9.5px;">[背包中]</span>`;

        forgeCard.innerHTML = `
          <div class="ctrl-label"><span style="color:var(--gold);font-weight:700;">⚒️ 装备工坊 · ${forgeGear.name} ${ownerTag}</span>${punchBtn}</div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${weaponOnlyHtml}
            <div style="font-size:10px;color:#9bb4d4;">💠 宝石插槽 (${sockArr.filter(Boolean).length}/${sockArr.length} · 点击选中管理 / 支持拖入宝石)</div>
            ${sockHtml}
            ${sockDetailHtml}
          </div>
        `;

        forgeCard.querySelector('#btn-wf-punch')?.addEventListener('click', () => {
          const res = WF.Equipment.punchWeaponSocket(forgeGear);
          _host?.showToast?.(res.ok ? `🔨 打孔成功！【${forgeGear.name}】现有 ${res.sockets} 个宝石插槽！` : `⚠️ ${res.msg}`);
        });

        forgeCard.querySelectorAll('[data-wf-ench]').forEach((b) => {
          b.addEventListener('click', () => {
            const eid = +b.dataset.wfEnch;
            WF.Equipment.enchantWeapon(forgeGear, eid, _host);
            const en = enchList[eid];
            _host?.showToast?.(`✨ 已为【${forgeGear.name}】附魔：${en?.icon || ''} ${en?.name || ''}`);
          });
        });
        forgeCard.querySelector('#btn-wf-unsocket-sel')?.addEventListener('click', () => {
          const si = _selectedSocketIdx;
          const removed = forgeGear.sockets[si];
          if (!removed) return;
          WF.Equipment.unsocketWeaponGem(forgeGear, si, _host);
          _selectedSocketIdx = -1;
          renderEquipUI();
          _host?.showToast?.(`⬇️ 已显式从【${forgeGear.name}】卸下【${removed.name}】`);
        });
        forgeCard.querySelector('#btn-wf-quick-sock')?.addEventListener('click', () => {
          const si = _selectedSocketIdx;
          const firstGem = WF.Equipment.inventory.find((x) => x.kind === 'gem');
          if (!firstGem || si < 0) return;
          WF.Equipment.socketWeaponGem(forgeGear, si, firstGem.uid, _host);
          _selectedSocketIdx = -1;
          renderEquipUI();
          _host?.showToast?.(`💠 已将【${firstGem.name}】镶嵌至【${forgeGear.name}】插槽 ${si + 1}！`);
        });
        forgeCard.querySelectorAll('[data-wf-sock]').forEach((b) => {
          b.addEventListener('click', () => {
            const si = +b.dataset.wfSock;
            // Explicit select ONLY — never auto-unsockets on single click!
            _selectedSocketIdx = _selectedSocketIdx === si ? -1 : si;
            renderEquipUI();
          });
          // Drag-and-Drop Gem directly onto ANY gear socket!
          b.addEventListener('dragover', (e) => {
            const dragged = _draggedUid ? WF.Equipment.inventory.find((x) => x.uid === _draggedUid) : null;
            if (dragged && dragged.kind === 'gem') {
              e.preventDefault();
              b.classList.add('drop-target-hover');
            }
          });
          b.addEventListener('dragleave', () => b.classList.remove('drop-target-hover'));
          b.addEventListener('drop', (e) => {
            e.preventDefault();
            b.classList.remove('drop-target-hover');
            const uid = _draggedUid || +(e.dataTransfer?.getData('text/plain') || 0);
            const dragged = WF.Equipment.inventory.find((x) => x.uid === uid && x.kind === 'gem');
            _draggedUid = null;
            if (!dragged) return;
            const si = +b.dataset.wfSock;
            WF.Equipment.socketWeaponGem(forgeGear, si, dragged.uid, _host);
            _selectedSocketIdx = -1;
            _host?.showToast?.(`💠 拖放镶嵌【${dragged.name}】至【${forgeGear.name}】插槽 ${si + 1}！`);
          });
        });
      }
    }

    // 4. Dedicated Materials & Currency Vault Page OR Progressive Multi-Dimensional Bag Grid!
    const subBar = document.getElementById('bag-sub-bar');
    const vaultPanel = document.getElementById('bag-vault-panel');
    if (_bagFilter === 'vault') {
      if (subBar) subBar.style.display = 'none';
      grid.style.display = 'none';
      if (vaultPanel) {
        vaultPanel.style.display = 'block';
        const defs = WF.Equipment.RESOURCE_DEFS || [];
        const cats = [
          { id: 'currency', title: '🪙 货币资产' },
          { id: 'natural',  title: '🌲 物理生态采集资源（走近倒木/焦木自动拾取）' },
          { id: 'tech',     title: '⚙️ 战锤机械与奥术锻造材料' },
        ];
        vaultPanel.innerHTML = cats.map((cat) => {
          const items = defs.filter((d) => d.cat === cat.id);
          return `
            <div style="font-size:10.5px;font-weight:700;color:#ffe4a8;margin:4px 0 4px;">${cat.title}</div>
            <div class="vault-grid">${items.map((d) => `
              <div class="vault-card" style="border-color:${d.color}44;">
                <div class="vault-head">
                  <span style="color:${d.color}">${d.icon} ${d.name}</span>
                  <span style="font-family:monospace;font-size:13px;color:#fff;">${(mats[d.key] || 0).toLocaleString()}</span>
                </div>
                <div class="vault-src">${d.source}</div>
              </div>
            `).join('')}</div>
          `;
        }).join('');
      }
      const cntEl = document.getElementById('bag-count-lbl');
      if (cntEl) cntEl.textContent = `🪙 ${mats.gold || 0} · 💠 ${mats.marks || 0}`;
      const resetBtnV = document.getElementById('btn-bag-reset-filters');
      if (resetBtnV) resetBtnV.style.display = 'none';
      return;
    }
    if (subBar) subBar.style.display = 'flex';
    grid.style.display = 'grid';
    if (vaultPanel) vaultPanel.style.display = 'none';

    const affixSel = document.getElementById('sel-bag-affix');
    const slotPills = document.getElementById('bag-slot-pills');
    const elemPills = document.getElementById('bag-elem-pills');
    const resetBtn = document.getElementById('btn-bag-reset-filters');

    // Populate Affix Filter Select dynamically from WF.Affixes
    if (affixSel) {
      const showAffix = _bagFilter !== 'stone';
      affixSel.style.display = showAffix ? '' : 'none';
      const expectedOpts = (WF.Affixes?.list()?.length || 0) + 3;
      if (affixSel.options.length !== expectedOpts) {
        let html = '<option value="all">全部词条/特性</option>';
        html += '<option value="__special__">✨ 带传奇/太古特效</option>';
        html += '<option value="__socketed__">💠 带宝石插槽装备</option>';
        for (const af of (WF.Affixes?.list() || [])) {
          html += `<option value="${af.key}">◆ ${af.label}</option>`;
        }
        affixSel.innerHTML = html;
      }
      affixSel.value = _bagAffixFilter;
    }

    // Progressive Slot Sub-Pills (visible for Gear & All tabs!)
    if (slotPills) {
      const showSlots = _bagFilter === 'gear' || _bagFilter === 'all';
      slotPills.style.display = showSlots ? 'flex' : 'none';
      if (showSlots) {
        const slotDefs = [{ id: 'all', lbl: '全部位' }, ...WF.Equipment.SLOTS.map((s) => ({ id: s.id, lbl: `${s.icon}${s.name.slice(0, 1)}` }))];
        slotPills.innerHTML = '';
        for (const sd of slotDefs) {
          const p = document.createElement('button');
          p.className = 'bag-sub-pill' + (_bagSlotFilter === sd.id ? ' active' : '');
          p.textContent = sd.lbl;
          p.addEventListener('click', () => {
            _bagSlotFilter = sd.id;
            if (sd.id !== 'all' && _bagFilter === 'all') {
              _bagFilter = 'gear';
              document.querySelectorAll('[data-bag-tab]').forEach((x) => x.classList.toggle('active', x.dataset.bagTab === 'gear'));
            }
            renderEquipUI();
          });
          slotPills.appendChild(p);
        }
      }
    }

    // Progressive Element Sub-Pills (visible when Attribute Stone tab is selected!)
    if (elemPills) {
      const showElems = _bagFilter === 'stone';
      elemPills.style.display = showElems ? 'flex' : 'none';
      if (showElems) {
        const elems = [{ id: 'all', lbl: '全元素' }, ...(WF.Skills?.elements || []).map((e) => ({ id: e.id, lbl: `${e.icon}${e.name}` }))];
        elemPills.innerHTML = '';
        for (const ed of elems) {
          const p = document.createElement('button');
          p.className = 'bag-sub-pill' + (_bagElemFilter === ed.id ? ' active' : '');
          p.textContent = ed.lbl;
          p.addEventListener('click', () => {
            _bagElemFilter = ed.id;
            renderEquipUI();
          });
          elemPills.appendChild(p);
        }
      }
    }

    const hasSubFilter = _bagSlotFilter !== 'all' || _bagAffixFilter !== 'all' || _bagRarityFilter !== 'all' || _bagElemFilter !== 'all' || _bagSearch.length > 0;
    if (resetBtn) resetBtn.style.display = hasSubFilter ? '' : 'none';

    const inv = WF.Equipment.inventory;
    const itemHasAffixKey = (it, key) => {
      if (it.stats && key in it.stats) return true;
      if (Array.isArray(it.affixes) && it.affixes.some((a) => a.key === key)) return true;
      if (Array.isArray(it.sockets) && it.sockets.some((g) => g && Array.isArray(g.affixes) && g.affixes.some((a) => a.key === key))) return true;
      return false;
    };

    const filtered = inv.filter((it) => {
      // 1. Primary Category
      if (_bagFilter === 'stone' && it.kind !== 'stone') return false;
      if (_bagFilter === 'gem'   && it.kind !== 'gem') return false;
      if (_bagFilter === 'gear'  && (it.kind === 'stone' || it.kind === 'gem')) return false;
      // 2. Rarity
      if (_bagRarityFilter !== 'all' && it.rarity !== _bagRarityFilter) return false;
      // 3. Progressive Gear Slot
      if (_bagSlotFilter !== 'all' && it.slot !== _bagSlotFilter) return false;
      // 4. Progressive Element (for Attribute Stones)
      if (_bagElemFilter !== 'all' && it.elemId !== _bagElemFilter) return false;
      // 5. Progressive Affix / Special / Socketed
      if (_bagAffixFilter === '__special__') {
        if (!it.behaviors || it.behaviors.length === 0) return false;
      } else if (_bagAffixFilter === '__socketed__') {
        if (!Array.isArray(it.sockets) || it.sockets.length === 0) return false;
      } else if (_bagAffixFilter !== 'all') {
        if (!itemHasAffixKey(it, _bagAffixFilter)) return false;
      }
      // 6. Instant Keyword Search
      if (_bagSearch) {
        const hay = `${it.name || ''} ${it.desc || ''} ${(it.affixes || []).map((a) => a.text).join(' ')} ${(it.rolledStats || []).map((r) => r.text).join(' ')}`.toLowerCase();
        if (!hay.includes(_bagSearch)) return false;
      }
      return true;
    });

    _lastFilteredUids = filtered.map((x) => x.uid);
    const salvageBarNow = document.getElementById('salvage-bar');
    const fastBtnNow = document.getElementById('btn-fast-salvage');
    if (salvageBarNow) salvageBarNow.classList.toggle('armed', _fastSalvageMode);
    if (fastBtnNow) {
      fastBtnNow.classList.toggle('active', _fastSalvageMode);
      fastBtnNow.textContent = _fastSalvageMode ? '🔨 快速分解: 开 (点格即拆)' : '🔨 快速分解: 关';
    }
    grid.classList.toggle('fast-salvage', _fastSalvageMode);

    const cntEl = document.getElementById('bag-count-lbl');
    if (cntEl) cntEl.textContent = hasSubFilter ? `命中 ${filtered.length} / ${inv.length}` : `${inv.length} / 48`;
    grid.innerHTML = '';

    const SLOT_SHORT = { head: '头', shoulders: '肩', chest: '胸', cape: '披', gloves: '手', boots: '靴', mainhand: '武', offhand: '副' };

    if (filtered.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;font-size:11px;color:#8da2bd;text-align:center;padding:12px;">${hasSubFilter ? '当前筛选条件下无匹配物品 — 点击上方「↺ 清空筛选」恢复全部' : '暂无此类物品 — 击杀怪物/破坏宝箱残骸或点「🎁 爆战利品」获取'}</div>`;
    } else {
      for (let i = filtered.length - 1; i >= 0; i--) {
        const it = filtered[i];
        const rar = (it.kind === 'gem' ? WF.Equipment.GEM_TIERS[it.rarity] : null) || WF.Equipment.RARITIES[it.rarity] || WF.Equipment.RARITIES.common;
        const tile = document.createElement('button');
        const rarCls = it.rarity === 'mythic' ? ' rar-mythic' : it.rarity === 'legendary' ? ' rar-legendary' : '';
        tile.className = 'bag-tile' + rarCls + (it.uid === _selectedBagUid ? ' selected' : '');
        tile.style.borderColor = rar.color;
        tile.style.background = `radial-gradient(circle at center, ${rar.color}28, rgba(14,19,28,0.95))`;
        tile.title = `${it.name}（可拖拽至左侧装备槽、武器插槽或同类宝石上）`;
        tile.draggable = true;
        const star = it.rarity === 'mythic' ? '<span class="rar-star" style="color:#ff4f7b;">❖</span>' : it.rarity === 'legendary' ? '<span class="rar-star" style="color:#ff9c38;">★</span>' : '';
        const cornerTag = it.kind === 'stone' ? '石' : it.kind === 'gem' ? '晶' : (SLOT_SHORT[it.slot] || '');
        const sockDots = (Array.isArray(it.sockets) && it.sockets.length > 0)
          ? `<span class="bt-socks">${it.sockets.map((g) => g ? '●' : '○').join('')}</span>`
          : '';
        tile.innerHTML = `${cornerTag ? `<span class="bt-slot-tag">${cornerTag}</span>` : ''}${star}${sockDots}<span class="bt-ico">${itemIcon(it)}</span><span class="bt-tag" style="color:${rar.color}">${it.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 4)}</span>`;
        tile.addEventListener('click', () => {
          if (_fastSalvageMode) {
            const isHi = it.rarity === 'legendary' || it.rarity === 'mythic';
            if (isHi && _armedSpecialUid !== it.uid) {
              _armedSpecialUid = it.uid;
              _selectedBagUid = it.uid;
              _selectedSlot = null;
              renderEquipUI();
              _host?.showToast?.(`⚠️ 【${it.name}】为橙/红珍品！再次点击确认分解`);
              return;
            }
            _armedSpecialUid = null;
            const res = WF.Equipment.salvageItem(it.uid);
            clearSelection();
            if (res) _host?.showToast?.(`🔨 快速分解【${res.item.name}】→ +${res.scrap}⚙️碎片 +${res.dust}✨尘埃`);
            return;
          }
          _armedSpecialUid = null;
          _selectedBagUid = it.uid;
          _selectedSlot = null;
          _selectedSocketIdx = -1;
          _lockedAffixIdx = -1;
          renderEquipUI();
        });
        // Double-click Gear tile in Bag -> Quick Equip shortcut (and lose selection cleanly!)
        tile.addEventListener('dblclick', () => {
          if (_fastSalvageMode) return;
          if (it.kind === 'gear' || (!it.kind && it.slot)) {
            WF.Equipment.equipItem(it.uid, _host);
            clearSelection();
            renderEquipUI();
            _host?.showToast?.(`✅ 双击穿戴【${it.name}】！`);
          }
        });
        tile.addEventListener('dragstart', (e) => {
          _draggedUid = it.uid;
          e.dataTransfer?.setData('text/plain', String(it.uid));
          tile.style.opacity = '0.55';
        });
        tile.addEventListener('dragend', () => {
          _draggedUid = null;
          tile.style.opacity = '1';
        });
        tile.addEventListener('dragover', (e) => {
          const dragged = _draggedUid && _draggedUid !== it.uid ? WF.Equipment.inventory.find((x) => x.uid === _draggedUid) : null;
          if (!dragged) return;
          const canSocket = dragged.kind === 'gem' && it.kind === 'gear' && Array.isArray(it.sockets) && it.sockets.length > 0;
          const canFuse = dragged.kind === 'gem' && it.kind === 'gem' && dragged.gemTypeId === it.gemTypeId && dragged.rarity === it.rarity;
          if (canSocket || canFuse) {
            e.preventDefault();
            tile.classList.add('drop-target-hover');
          }
        });
        tile.addEventListener('dragleave', () => tile.classList.remove('drop-target-hover'));
        tile.addEventListener('drop', (e) => {
          e.preventDefault();
          tile.classList.remove('drop-target-hover');
          const uid = _draggedUid || +(e.dataTransfer?.getData('text/plain') || 0);
          const dragged = WF.Equipment.inventory.find((x) => x.uid === uid);
          _draggedUid = null;
          if (!dragged || dragged.uid === it.uid) return;
          if (dragged.kind === 'gem' && it.kind === 'gear' && Array.isArray(it.sockets) && it.sockets.length > 0) {
            let si = it.sockets.findIndex((s) => !s);
            if (si < 0) si = 0;
            WF.Equipment.socketWeaponGem(it, si, dragged.uid, _host);
            _selectedBagUid = it.uid;
            _selectedSlot = null;
            _host?.showToast?.(`💠 拖放镶嵌【${dragged.name}】至【${it.name}】插槽 ${si + 1}！`);
          } else if (dragged.kind === 'gem' && it.kind === 'gem' && dragged.gemTypeId === it.gemTypeId && dragged.rarity === it.rarity) {
            const res = WF.Equipment.fuseGems(it.gemTypeId, it.rarity);
            if (res.ok) _selectedBagUid = res.gem.uid;
            _host?.showToast?.(res.ok ? `⚗️ ${res.consumed}合1 宝石合成成功 →【${res.gem.name}】(-🪙${res.feeGold})！` : `⚠️ ${res.msg}`);
          }
        });
        grid.appendChild(tile);
      }
    }

    // 5. Item Inspector Card — NO Auto-Select Next Item! (Loses selection cleanly after Equip/Unequip/Salvage/Drop!)
    let isEquippedSel = false;
    let sel = null;
    if (_selectedSlot) {
      sel = WF.Equipment.getEquipped(_selectedSlot);
      if (sel) isEquippedSel = true;
      else _selectedSlot = null;
    }
    if (!sel && _selectedBagUid) {
      sel = inv.find((x) => x.uid === _selectedBagUid) || null;
      if (!sel) _selectedBagUid = null;
    }
    if (!sel) {
      insp.style.borderColor = 'rgba(190, 165, 118, 0.35)';
      insp.style.boxShadow = 'none';
      insp.innerHTML = '<div style="font-size:11.5px;color:#8fa6c4;line-height:1.5;">未选中物品 · 单击格子查看详情与装备对比；双击快捷装备/卸下；拖拽至对应槽位或 3D 角色直接穿戴；拖出窗口丢弃到地面。</div>';
      return;
    }
    const rar = (sel.kind === 'gem' ? WF.Equipment.GEM_TIERS[sel.rarity] : null) || WF.Equipment.RARITIES[sel.rarity] || WF.Equipment.RARITIES.common;
    const AURA_LABELS = {
      inferno_rings: '🔥 3D特效光环 · 末日熔炎双环',
      frost_orbit: '❄️ 3D特效光环 · 永冬晶霜星轨',
      thunder_crown: '⚡ 3D特效光环 · 苍穹高压雷环',
      void_singularity: '🌑 3D特效光环 · 虚空奇点双环',
      gale_tempest: '🌪️ 3D特效光环 · 碧风漩涡气环',
      solar_halo: '☀️ 3D特效光环 · 圣阳耀金神环',
    };

    // Helper: aggregate total effective stats (base + affixes + socketed gems) for Diablo Side-by-Side Comparison!
    const sumItemStats = (it) => {
      const m = {};
      if (!it) return m;
      if (it.stats) for (const k in it.stats) m[k] = (m[k] || 0) + it.stats[k];
      if (Array.isArray(it.affixes)) for (const af of it.affixes) m[af.key] = (m[af.key] || 0) + af.value;
      if (Array.isArray(it.sockets)) {
        for (const g of it.sockets) {
          if (g && Array.isArray(g.affixes)) for (const af of g.affixes) m[af.key] = (m[af.key] || 0) + af.value;
        }
      }
      return m;
    };

    const fmtRollLine = (r, isAffix = false, afIdx = -1) => {
      const loP = Math.round((r.min || 0) * 100);
      const hiP = Math.round((r.max || 0) * 100);
      const gCls = r.grade === '✦满值' ? 'insp-grade-max' : r.grade === '★极品' ? 'insp-grade-hi' : '';
      const gSpan = r.grade ? `<span class="${gCls}"> ${r.grade}</span>` : '';
      const lockBtn = (isAffix && afIdx >= 0 && sel.kind === 'gear')
        ? `<button class="bag-sub-pill${_lockedAffixIdx === afIdx ? ' active' : ''}" data-lock-af="${afIdx}" style="padding:0 4px;font-size:9px;margin-right:3px;" title="锁定此词条，重铸时保留">${_lockedAffixIdx === afIdx ? '🔒' : '🔓'}</button>`
        : '';
      return `<div class="insp-stat-line"><span style="color:${isAffix ? '#8fd3ff' : '#e2f1ff'};">${lockBtn}${isAffix ? '◆ ' : '• '}${r.text}${gSpan}</span><span class="insp-range">[${loP}%–${hiP}%]</span></div>`;
    };

    let statRowsHtml = '';
    if (sel.kind === 'stone') {
      const pr = sel.powerRoll;
      const rngTxt = pr ? ` [${pr.min.toFixed(2)}–${pr.max.toFixed(2)}]${pr.grade ? ` ${pr.grade}` : ''}` : '';
      statRowsHtml = `<div class="insp-stat-line"><span>元素属性：${sel.elemIcon} ${sel.elemName} · 威力倍率 ×${sel.powerMul.toFixed(2)}</span><span class="insp-range">${rngTxt}</span></div>`;
    } else if (sel.kind === 'gem') {
      if (Array.isArray(sel.affixes)) statRowsHtml = sel.affixes.map((af) => fmtRollLine(af, true, -1)).join('');
      const needN = WF.Equipment.getGemSynthesisNeed(sel.rarity);
      const nextT = WF.Equipment.getNextGemTier(sel.rarity);
      const haveN = inv.filter((x) => x.kind === 'gem' && x.gemTypeId === sel.gemTypeId && x.rarity === sel.rarity).length;
      if (nextT) {
        statRowsHtml += `<div class="insp-stat-line" style="margin-top:2px;"><span style="color:${haveN >= needN ? '#7df2b0' : '#ffd885'};">⚗️ 宝石合成 (${needN}合1 → ${nextT.name})：拥有 ${haveN} / ${needN} 颗 · 费用 🪙${needN * 35}</span></div>`;
      }
    } else {
      if (sel.weaponKey) {
        const wMods = WF.Weapons?.catalog?.[sel.weaponKey]?.mods || [];
        const im = sel.implicitMode || wMods.find((m) => m.id === sel.modId) || wMods[0];
        if (im) {
          statRowsHtml += `<div class="insp-stat-line"><span style="color:#ffe49c;font-weight:700;">⚔️ 固有攻模：【${im.name}】· 蓄力【${im.chargeName}】</span><span class="insp-range">[必有词条]</span></div>`;
        }
      }
      if (Array.isArray(sel.rolledStats) && sel.rolledStats.length > 0) {
        statRowsHtml += sel.rolledStats.map((r) => fmtRollLine(r, false, -1)).join('');
      } else if (sel.stats) {
        for (const k in sel.stats) {
          const afDef = WF.Equipment.AFFIX_POOL.find((a) => a.key === k);
          if (afDef) statRowsHtml += `<div class="insp-stat-line"><span>• ${afDef.fmt(sel.stats[k])}</span></div>`;
        }
      }
      if (Array.isArray(sel.affixes) && sel.affixes.length > 0) {
        statRowsHtml += sel.affixes.map((af, idx) => fmtRollLine(af, true, idx)).join('');
      }
      const sc = Array.isArray(sel.sockets) ? sel.sockets.length : 0;
      const filled = Array.isArray(sel.sockets) ? sel.sockets.filter(Boolean).length : 0;
      const gemListTxt = filled > 0 ? ` (${sel.sockets.filter(Boolean).map((g) => g.name).join(' / ')})` : '';
      statRowsHtml += `<div class="insp-stat-line"><span style="color:#ffd885;">💠 宝石插槽：${filled}/${sc} 槽${gemListTxt}${sel.canEnchant ? ' · ✨ 可自由附魔' : ''}</span></div>`;
      // Display Set Bonus Membership if part of a 4-Piece Theme Set!
      const sid = sel.setId || WF.Equipment.resolveSetId?.(sel.templateId);
      const setDef = sid ? WF.Equipment.SETS?.[sid] : null;
      if (setDef) {
        const curCnt = (WF.Equipment.getActiveSets?.().find((s) => s.id === sid)?.count) || 0;
        statRowsHtml += `<div style="margin-top:3px;padding:4px 6px;border-radius:6px;background:${setDef.color}16;border:1px solid ${setDef.color}55;font-size:10px;color:${setDef.color};line-height:1.4;">
          <b>${setDef.name} (${curCnt}/4)</b><br/>
          <span style="color:${curCnt >= 2 ? '#7df2b0' : '#9bb4d4'};">${setDef.bonus2.label}</span><br/>
          <span style="color:${curCnt >= 4 ? '#ffe07d' : '#7f93b0'};">${setDef.bonus4.label}</span>
        </div>`;
      }
    }

    // Build Universal Gem Target Gear Selector (allows socketing into ANY Equipped OR Bag Gear across all 8 slots!)
    let gemTargetSelectHtml = '';
    const socketableGears = [];
    if (sel.kind === 'gem') {
      for (const sl of WF.Equipment.SLOTS) {
        const eq = WF.Equipment.getEquipped(sl.id);
        if (eq && Array.isArray(eq.sockets) && eq.sockets.length > 0) {
          socketableGears.push({ gear: eq, eqSlot: sl.id, label: `[已穿戴·${sl.name}] ${eq.name} (${eq.sockets.filter(Boolean).length}/${eq.sockets.length}槽)` });
        }
      }
      for (const bi of inv) {
        if (bi.kind === 'gear' && Array.isArray(bi.sockets) && bi.sockets.length > 0) {
          const slDef = WF.Equipment.SLOTS.find((s) => s.id === bi.slot);
          socketableGears.push({ gear: bi, eqSlot: null, label: `[背包·${slDef?.name || '装备'}] ${bi.name} (${bi.sockets.filter(Boolean).length}/${bi.sockets.length}槽)` });
        }
      }
      if (socketableGears.length > 0) {
        gemTargetSelectHtml = `
          <div style="display:flex;gap:5px;align-items:center;margin-top:3px;">
            <span style="font-size:10.5px;color:#9bb4d4;white-space:nowrap;">镶嵌目标：</span>
            <select id="sel-gem-target-wpn" class="bag-sel-sm" style="flex:1;">
              ${socketableGears.map((sw, idx) => `<option value="${idx}">${sw.label}</option>`).join('')}
            </select>
          </div>
        `;
      }
    }

    // Build Side-by-Side Comparison Panel when inspecting an UNEQUIPPED Bag Gear Item!
    const eqSameSlot = (!isEquippedSel && sel.kind === 'gear' && sel.slot) ? WF.Equipment.getEquipped(sel.slot) : null;
    let compareHtml = '';
    if (eqSameSlot) {
      const eqRar = WF.Equipment.RARITIES[eqSameSlot.rarity] || WF.Equipment.RARITIES.common;
      const candStats = sumItemStats(sel);
      const currStats = sumItemStats(eqSameSlot);
      const allKeys = Array.from(new Set([...Object.keys(candStats), ...Object.keys(currStats)]));
      const deltaChips = [];
      for (const k of allKeys) {
        const d = +((candStats[k] || 0) - (currStats[k] || 0)).toFixed(2);
        if (Math.abs(d) < 0.005) continue;
        const afDef = WF.Affixes?.get?.(k) || WF.Equipment.AFFIX_POOL.find((a) => a.key === k);
        const lbl = afDef ? afDef.label : k;
        const pct = Math.round(Math.abs(d) * 100);
        const isPenaltyRed = k === 'castMovePenaltyRed' || k === 'weaponChargePenaltyRed';
        const signTxt = isPenaltyRed
          ? (d > 0 ? `惩罚再减 -${pct}%` : `惩罚增加 +${pct}%`)
          : (d > 0 ? `+${pct}%` : `-${pct}%`);
        deltaChips.push(`<span class="${d > 0 ? 'cmp-up' : 'cmp-down'}">${lbl} ${signTxt} ${d > 0 ? '▲' : '▼'}</span>`);
      }
      const sNew = Array.isArray(sel.sockets) ? sel.sockets.length : 0;
      const sOld = Array.isArray(eqSameSlot.sockets) ? eqSameSlot.sockets.length : 0;
      if (sNew !== sOld) {
        deltaChips.push(`<span class="${sNew > sOld ? 'cmp-up' : 'cmp-down'}">💠 宝石槽 ${sOld}→${sNew} ${sNew > sOld ? '▲' : '▼'}</span>`);
      }
      const eqLines = [];
      for (const k in currStats) {
        const afDef = WF.Affixes?.get?.(k) || WF.Equipment.AFFIX_POOL.find((a) => a.key === k);
        if (afDef) eqLines.push(afDef.fmt(currStats[k]));
      }
      compareHtml = `
        <div class="cmp-box" id="item-compare-box">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
            <span style="color:#b8d4f4;font-weight:700;">⚖️ 对比当前已穿戴：<b style="color:${eqRar.color}">[${eqRar.name}] ${eqSameSlot.name}</b></span>
            <span style="font-size:10px;color:#8fa6c4;">品相 ${eqSameSlot.rollScore ?? 50}% → ${sel.rollScore ?? 50}%</span>
          </div>
          <div class="cmp-deltas">${deltaChips.length > 0 ? deltaChips.join('') : '<span class="cmp-same">数值属性持平（可对比特效/套装/攻模）</span>'}</div>
          <div style="font-size:10px;color:#8fa6c4;line-height:1.35;">已穿戴总属性：${eqLines.join(' · ') || '无'}${eqSameSlot.desc ? `<br/>已穿戴说明：${eqSameSlot.desc.slice(0, 72)}${eqSameSlot.desc.length > 72 ? '…' : ''}` : ''}</div>
        </div>
      `;
    }

    const isSpecial = sel.rarity === 'legendary' || sel.rarity === 'mythic';
    const rollBadge = sel.kind !== 'stone' && sel.rollScore !== undefined
      ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,0.08);color:${sel.rollScore >= 80 ? '#ffd147' : '#9bb4d4'};">品相 ${sel.rollScore}%</span>`
      : '';
    const stateTag = isEquippedSel
      ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(74,222,128,0.18);color:#7df2b0;border:1px solid rgba(74,222,128,0.45);">已穿戴</span>`
      : '';
    const auraBadge = sel.vfxAura && AURA_LABELS[sel.vfxAura]
      ? `<div style="font-size:10.5px;font-weight:700;margin-bottom:2px;color:${sel.rarity === 'mythic' ? '#ff6f9c' : '#ffad52'};">${AURA_LABELS[sel.vfxAura]}</div>`
      : '';
    // Fixed 3-Column Action Dock (Column 1 = Primary Equip/Unequip/Socket, Column 2 = Forge/Fuse, Column 3 = Salvage!)
    // Exact same X/Y coordinates across ALL item types — ZERO jumping!
    const useLabel = isEquippedSel
      ? '⬇️ 卸下装备'
      : sel.kind === 'stone' ? '🔮 去法术镶嵌'
      : sel.kind === 'gem' ? '💠 镶嵌宝石'
      : eqSameSlot ? '🔄 装备并替换' : '✅ 装备';

    let col2Html = `<button class="btn" disabled>— 不可重铸 —</button>`;
    if (sel.kind === 'gear' && Array.isArray(sel.affixes) && sel.affixes.length > 0) {
      col2Html = `<button class="btn fire" id="insp-btn-reforge" title="消耗 15⚙️ + 10✨ 重铸未锁定的随机词条">🔥 锁1重铸</button>`;
    } else if (sel.kind === 'gem' && WF.Equipment.getNextGemTier(sel.rarity)) {
      const needN = WF.Equipment.getGemSynthesisNeed(sel.rarity);
      const haveN = inv.filter((x) => x.kind === 'gem' && x.gemTypeId === sel.gemTypeId && x.rarity === sel.rarity).length;
      col2Html = `<button class="btn ${haveN >= needN ? 'fire' : ''}" id="insp-btn-upgem" title="消耗 ${needN} 颗同类同品质宝石 + 🪙${needN * 35} 合成更高品级">⚗️ ${needN}合1 (${haveN}/${needN})</button>`;
    } else if (sel.kind === 'gem') {
      col2Html = `<button class="btn" disabled>已满品级</button>`;
    }

    const col3Html = !isEquippedSel
      ? `<button class="btn" id="insp-btn-salvage" style="border-color:rgba(245,185,82,0.55);color:#ffe08a;" title="分解为机魂碎片与奥术尘埃">♻️ 分解</button>`
      : `<button class="btn" disabled title="请先卸下装备后再分解">🔒 已穿戴</button>`;

    insp.style.borderColor = rar.color;
    insp.style.boxShadow = isSpecial ? `0 0 14px ${rar.color}38` : 'none';
    insp.innerHTML = `
      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
        <span style="font-size:12.5px;font-weight:700;color:${rar.color}">${itemIcon(sel)} [${rar.name}] ${sel.name}</span>
        ${stateTag}${rollBadge}
      </div>
      <div class="insp-action-dock" id="insp-action-dock">
        <button class="btn ${isEquippedSel ? 'danger' : 'active'}" id="insp-btn-use">${useLabel}</button>
        ${col2Html}
        ${col3Html}
      </div>
      <div style="display:flex;flex-direction:column;gap:2px;">${statRowsHtml || '<div style="font-size:11px;color:#8da2bd;">基础装备</div>'}</div>
      ${gemTargetSelectHtml}
      ${sel.desc ? (isSpecial
        ? `<div class="insp-power-box ${sel.rarity}">${auraBadge}${sel.desc}</div>`
        : `<div style="font-size:11px;color:#96acc7;line-height:1.4;">${sel.desc}</div>`) : ''}
      ${compareHtml}
    `;
    insp.querySelectorAll('[data-lock-af]').forEach((lb) => {
      lb.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = +lb.dataset.lockAf;
        _lockedAffixIdx = _lockedAffixIdx === idx ? -1 : idx;
        renderEquipUI();
      });
    });
    insp.querySelector('#insp-btn-reforge')?.addEventListener('click', () => {
      const res = WF.Equipment.reforgeItemAffixes(sel, _lockedAffixIdx);
      _host?.showToast?.(res.ok ? `🔥 重铸完成！【${sel.name}】词条品相 ${sel.rollScore}%` : `⚠️ ${res.msg}`);
    });
    insp.querySelector('#insp-btn-upgem')?.addEventListener('click', () => {
      const res = WF.Equipment.fuseGems(sel.gemTypeId, sel.rarity);
      if (res.ok) _selectedBagUid = res.gem.uid;
      _host?.showToast?.(res.ok ? `⚗️ ${res.consumed}合1 宝石合成成功 →【${res.gem.name}】(-🪙${res.feeGold})！` : `⚠️ ${res.msg}`);
    });
    insp.querySelector('#insp-btn-use').addEventListener('click', () => {
      if (isEquippedSel) {
        const sl = _selectedSlot;
        WF.Equipment.unequipSlot(sl, _host);
        clearSelection();
        renderEquipUI();
        _host?.showToast?.(`⬇️ 已显式卸下【${sel.name}】并放回背包`);
      } else if (sel.kind === 'stone') {
        _host?.openConsole?.('win-spells');
        renderSpellUI();
      } else if (sel.kind === 'gem') {
        if (socketableGears.length === 0) {
          _host?.showToast?.('暂无带宝石插槽的装备（可选中任意装备点击左侧「🔨 打孔」开槽）');
          return;
        }
        const tIdx = +(insp.querySelector('#sel-gem-target-wpn')?.value || 0);
        const targetEntry = socketableGears[tIdx] || socketableGears[0];
        const targetGear = targetEntry.gear;
        let sockIdx = targetGear.sockets.findIndex((s) => !s);
        if (sockIdx < 0) sockIdx = 0;
        WF.Equipment.socketWeaponGem(targetGear, sockIdx, sel.uid, _host);
        clearSelection();
        renderEquipUI();
        _host?.showToast?.(`💠 已将【${sel.name}】镶嵌至【${targetGear.name}】插槽 ${sockIdx + 1}！`);
      } else {
        WF.Equipment.equipItem(sel.uid, _host);
        clearSelection();
        renderEquipUI();
        _host?.showToast?.(`✅ 已装备【${sel.name}】`);
      }
    });
    insp.querySelector('#insp-btn-salvage')?.addEventListener('click', () => {
      const res = WF.Equipment.salvageItem(sel.uid);
      clearSelection();
      renderEquipUI();
      if (res) _host?.showToast?.(`♻️ 分解【${res.item.name}】→ +${res.scrap}⚙️碎片 +${res.dust}✨尘埃`);
    });
  }

  function renderSpellUI() {
    if (!WF.Equipment || !WF.Skills) return;
    const win = document.getElementById('win-spells');
    const run = () => _renderSpellUIInner();
    if (win && WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run);
    else run();
  }

  function _renderSpellUIInner() {
    const row = document.getElementById('spell-slots-row');
    const stoneGrid = document.getElementById('stone-bag-grid');
    const titleEl = document.getElementById('stone-bag-title');
    if (!row || !stoneGrid) return;

    row.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const ld = WF.Equipment.getSpellLoadout(i);
      const card = document.createElement('div');
      card.className = 'spell-slot-card' + (i === _selectedSpellSlot ? ' active' : '');
      const st = ld.stone;
      const stRar = st ? (WF.Equipment.RARITIES[st.rarity] || WF.Equipment.RARITIES.common) : null;

      let optsHtml = '<option value="">— 空栏位 —</option>';
      for (const sk of WF.Skills.list) {
        optsHtml += `<option value="${sk.type}" ${ld.skill?.type === sk.type ? 'selected' : ''}>${sk.icon} ${sk.name}</option>`;
      }

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:#dbeaff;">
          <span>法术槽 [${i + 1}]</span>
          <span style="color:${stRar ? stRar.color : '#8da2bd'};font-size:10px;">${st ? `×${st.powerMul.toFixed(2)}` : '无属性'}</span>
        </div>
        <select class="sp-sel" style="font-size:11.5px;padding:4px 5px;">${optsHtml}</select>
        <button class="stone-socket-btn ${st ? 'filled' : ''}" style="${stRar ? `border-color:${stRar.color};color:${stRar.color};background:${stRar.color}18;` : ''}">
          ${st ? `${st.elemIcon} ${st.rarityName}·${st.elemName}石 (卸)` : '💎 点击下方石块镶嵌'}
        </button>
      `;
      card.addEventListener('click', () => {
        _selectedSpellSlot = i;
        renderSpellUI();
      });
      card.querySelector('.sp-sel').addEventListener('change', (e) => {
        e.stopPropagation();
        _selectedSpellSlot = i;
        WF.Equipment.setSpellSlot(i, e.target.value || null);
      });
      card.querySelector('.stone-socket-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        _selectedSpellSlot = i;
        if (st) {
          WF.Equipment.unsocketStone(i);
          _host?.showToast?.(`已从法术槽 [${i + 1}] 卸下【${st.name}】`);
        } else {
          renderSpellUI();
        }
      });
      row.appendChild(card);
    }

    if (titleEl) {
      titleEl.textContent = `💎 属性石背包 (点击任意属性石 → 立即镶嵌至 法术槽 [${_selectedSpellSlot + 1}])`;
    }

    const stones = WF.Equipment.inventory.filter((it) => it.kind === 'stone');
    stoneGrid.innerHTML = '';
    if (stones.length === 0) {
      stoneGrid.innerHTML = '<div style="grid-column:1/-1;font-size:11px;color:#8da2bd;text-align:center;padding:10px;">背包暂无属性石 — 击杀怪物掉落，或点右上「💎 随机测试掉落3颗属性石」</div>';
      return;
    }
    for (let i = stones.length - 1; i >= 0; i--) {
      const st = stones[i];
      const rar = WF.Equipment.RARITIES[st.rarity] || WF.Equipment.RARITIES.common;
      const card = document.createElement('div');
      card.className = 'sub-card';
      card.style.borderColor = rar.color;
      card.style.cursor = 'pointer';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
          <span style="font-size:11.5px;font-weight:700;color:${rar.color}">${st.name}</span>
          <button class="btn active" style="padding:2px 8px;font-size:10.5px;">镶嵌到[${_selectedSpellSlot + 1}]</button>
        </div>
        <div style="font-size:10.5px;color:#a8cef5;line-height:1.35;">${st.desc}</div>
      `;
      card.addEventListener('click', () => {
        WF.Equipment.socketStone(_selectedSpellSlot, st.uid);
        _host?.showToast?.(`💎 已将【${st.name}】镶嵌至法术槽 [${_selectedSpellSlot + 1}]！`);
      });
      stoneGrid.appendChild(card);
    }
  }

  function init(host) {
    _host = host;
    WF.EventBus.on('entity:killed', (ev) => {
      if (!ev) return;
      WF.Equipment?.triggerHook('onKill', ev, host);
      // Spawn physical 3D Resource & Currency entities on the ground (magnetic pickup -> dedicated Vault!)
      const delta = { gold: ev.tier === 'boss' ? 180 : ev.tier === 'elite' ? 48 : 12 };
      if (ev.tier === 'boss') { delta.marks = 8; delta.marrow = 2; }
      else if (ev.tier === 'elite') { delta.marks = 2; }
      if (ev.spec?.isMecha || ev.isMecha) {
        delta.scrap = ev.tier === 'boss' ? 40 : ev.tier === 'elite' ? 16 : 6;
        delta.ceramite = ev.tier === 'boss' ? 6 : ev.tier === 'elite' ? 2 : 1;
      }
      if (WF.Resources?.spawnBundle) WF.Resources.spawnBundle(delta, ev.x, ev.z);
      else WF.Equipment?.addResources?.(delta);
      const chance = ev.tier === 'boss' ? 1.0 : ev.tier === 'elite' ? 1.0 : 0.45;
      if (Math.random() <= chance) {
        spawnLootFountain(ev.x, ev.z, ev.tier);
      }
    });
    WF.Services.physics.registerImpulseHandler((ox, oz, rad, force, lift, mode) => {
      // Never kick loot drops away from walking Mecha tree-plowing!
      if (mode === 'plow') return;
      const hp = _host?.getHeroPos?.();
      const pullNearHero = mode === 'pull' && hp && Math.hypot(ox - hp.x, oz - hp.z) < 4.5;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        if (d.vacuuming && mode !== 'pull') continue;
        const dx = d.x - ox, dz = d.z - oz;
        const dist = Math.hypot(dx, dz);
        if (dist > rad + 0.5) continue;
        const fall = Math.max(0, 1 - dist / Math.max(rad, 1));
        const inv = dist > 0.1 ? 1 / dist : 0;
        const dv = Math.min(8.0, force * fall * 0.0005);
        if (mode === 'pull') {
          if (pullNearHero && !d.playerDropped) d.vacuuming = true;
          d.vx -= dx * inv * dv; d.vz -= dz * inv * dv;
        } else {
          d.vx += dx * inv * dv; d.vz += dz * inv * dv; d.vy = Math.max(d.vy, Math.min(6.0, dv * lift));
        }
      }
    });
    injectUI(host);
  }

  WF.Loot = {
    drops,
    init,
    update,
    collectDraws,
    renderHudLabels,
    spawnLootDrop,
    spawnLootFountain,
    pickupNearby,
    vacuumNearby,
    renderEquipUI,
    renderSpellUI,
  };

  console.info('[HotPlug] plugins/loot.js loaded — Diablo Character Screen (360° 3D Preview + Anatomical Slots) & 5-Slot Spellbook active!');
})();
