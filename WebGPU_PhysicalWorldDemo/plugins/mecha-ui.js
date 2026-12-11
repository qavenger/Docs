// ============================================================================
// plugins/mecha-ui.js — Modular Mecha Paperdoll UI, Per-Tier Tailored HUDs,
// Independent Mod UI Layout Registry, Assembly Mode (Drag/Double-Click) &
// Operate Mode (Per-Attachment Solo Fire + Live Custom Hotkey Binding)
// ============================================================================
(function () {
  const WF = (window.WF = window.WF || {});

  const layouts = new Map();
  let _host = null;
  let uiMode = 'assembly'; // 'assembly' | 'operate'
  let warehouseTab = 'frames'; // 'frames' | 'armors' | 'core' | 'legs' | 'shoulder' | 'arms' | 'back'
  let _lastWarehouseTab = 'frames';
  let selectedPart = null; // { slot, id } for single-click inspect in Assembly Mode
  let bindingAction = null; // e.g. 'back_0', 'torso', 'core', 'eject'
  let liveAcc = 0;
  const prevSlotOnCd = new Map(); // Track cd -> 0 transition for crisp Ready Flash!

  // ===================== 1. Independent UI Layout Registry (Per-Tier + Mod-Extensible!) =====================
  function registerLayout(id, def) {
    if (!id || !def) return false;
    layouts.set(id, Object.assign({
      id,
      title: '机甲控制台',
      badge: 'STANDARD',
      accent: '#56c2ff',
      border: 'rgba(86, 194, 255, 0.48)',
      bgGrad: 'linear-gradient(155deg, rgba(16,24,38,0.96), rgba(8,12,20,0.98))',
      backCols: 2,
      silhouetteSvg: '',
      customHeaderHtml: null,
    }, def));
    render();
    WF.EventBus?.emit('skills:updated');
    return true;
  }

  function unregisterLayout(id) {
    if (!id) return false;
    const ok = layouts.delete(id);
    if (ok) {
      render();
      WF.EventBus?.emit('skills:updated');
    }
    return ok;
  }

  function getActiveLayout() {
    const T = WF.Mecha?.getTorso?.();
    if (T?.uiLayout && layouts.has(T.uiLayout)) return layouts.get(T.uiLayout);
    const tier = T?.tier || '中型';
    if (tier === '轻型') return layouts.get('tier_light');
    if (tier === '重型') return layouts.get('tier_heavy');
    if (tier === 'Boss巨型') return layouts.get('tier_boss');
    return layouts.get('tier_medium');
  }

  // Register 4 Distinct Builtin Tier Layouts (Light / Medium / Heavy / Boss-Scale)
  registerLayout('tier_light', {
    title: '轻型侦察机甲 · 流线神经座舱',
    badge: 'S·外骨骼 · 推进+战术',
    accent: '#48f0ff',
    border: 'rgba(72, 240, 255, 0.55)',
    bgGrad: 'linear-gradient(155deg, rgba(10,30,42,0.96), rgba(6,13,22,0.98))',
    backCols: 3,
    silhouetteSvg: `<svg viewBox="0 0 180 200" width="100%" height="100%">
      <polygon points="90,18 118,54 112,110 68,110 62,54" fill="rgba(72,240,255,0.12)" stroke="#48f0ff" stroke-width="1.8"/>
      <polygon points="62,58 26,84 44,98 66,86" fill="rgba(72,240,255,0.08)" stroke="#48f0ff" stroke-width="1.4"/>
      <polygon points="118,58 154,84 136,98 114,86" fill="rgba(72,240,255,0.08)" stroke="#48f0ff" stroke-width="1.4"/>
      <circle cx="90" cy="68" r="14" fill="rgba(72,240,255,0.22)" stroke="#a8f8ff" stroke-width="1.5"/>
      <polyline points="74,112 62,150 76,184" fill="none" stroke="#48f0ff" stroke-width="4" stroke-linecap="round"/>
      <polyline points="106,112 118,150 104,184" fill="none" stroke="#48f0ff" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  });

  registerLayout('tier_medium', {
    title: '中型战术战躯 · 圣殿指挥仪',
    badge: 'M·战术主力 · 工业接口',
    accent: '#6bb8ff',
    border: 'rgba(107, 184, 255, 0.55)',
    bgGrad: 'linear-gradient(155deg, rgba(16,26,46,0.96), rgba(8,12,22,0.98))',
    backCols: 2,
    silhouetteSvg: `<svg viewBox="0 0 180 200" width="100%" height="100%">
      <polygon points="56,42 124,42 134,108 46,108" fill="rgba(107,184,255,0.14)" stroke="#6bb8ff" stroke-width="2"/>
      <rect x="74" y="20" width="32" height="22" rx="4" fill="rgba(245,185,82,0.18)" stroke="#ffd859" stroke-width="1.6"/>
      <rect x="26" y="48" width="26" height="58" rx="5" fill="rgba(107,184,255,0.1)" stroke="#6bb8ff" stroke-width="1.6"/>
      <rect x="128" y="48" width="26" height="58" rx="5" fill="rgba(107,184,255,0.1)" stroke="#6bb8ff" stroke-width="1.6"/>
      <circle cx="90" cy="76" r="16" fill="rgba(245,185,82,0.22)" stroke="#ffd859" stroke-width="1.8"/>
      <rect x="58" y="114" width="24" height="72" rx="4" fill="rgba(107,184,255,0.12)" stroke="#6bb8ff" stroke-width="1.8"/>
      <rect x="98" y="114" width="24" height="72" rx="4" fill="rgba(107,184,255,0.12)" stroke="#6bb8ff" stroke-width="1.8"/>
    </svg>`,
  });

  registerLayout('tier_heavy', {
    title: '重型攻城堡垒 · 陶钢重工火控台',
    badge: 'L·骑士/母舰 · 工业接口',
    accent: '#ffad42',
    border: 'rgba(255, 173, 66, 0.58)',
    bgGrad: 'linear-gradient(155deg, rgba(36,24,14,0.96), rgba(14,10,8,0.98))',
    backCols: 3,
    silhouetteSvg: `<svg viewBox="0 0 180 200" width="100%" height="100%">
      <polygon points="44,36 136,36 148,112 32,112" fill="rgba(255,173,66,0.14)" stroke="#ffad42" stroke-width="2.2"/>
      <rect x="68" y="14" width="44" height="22" rx="4" fill="rgba(255,173,66,0.22)" stroke="#ffd859" stroke-width="1.8"/>
      <rect x="14" y="44" width="28" height="66" rx="5" fill="rgba(255,173,66,0.12)" stroke="#ffad42" stroke-width="1.8"/>
      <rect x="138" y="44" width="28" height="66" rx="5" fill="rgba(255,173,66,0.12)" stroke="#ffad42" stroke-width="1.8"/>
      <circle cx="90" cy="76" r="19" fill="rgba(255,112,38,0.24)" stroke="#ff7a29" stroke-width="2"/>
      <rect x="34" y="122" width="112" height="62" rx="14" fill="rgba(255,173,66,0.10)" stroke="#ffad42" stroke-width="2.2"/>
    </svg>`,
  });

  registerLayout('tier_boss', {
    title: 'Boss 级战争泰坦 · 帝皇圣殿舰桥',
    badge: 'XL·战将泰坦 · 双战术坞',
    accent: '#ff5277',
    border: 'rgba(255, 82, 119, 0.62)',
    bgGrad: 'linear-gradient(155deg, rgba(42,16,24,0.96), rgba(12,8,14,0.98))',
    backCols: 4,
    silhouetteSvg: `<svg viewBox="0 0 180 200" width="100%" height="100%">
      <polygon points="36,38 52,8 68,38" fill="rgba(255,216,89,0.32)" stroke="#ffd859" stroke-width="1.6"/>
      <polygon points="112,38 128,8 144,38" fill="rgba(255,216,89,0.32)" stroke="#ffd859" stroke-width="1.6"/>
      <polygon points="34,38 146,38 156,118 24,118" fill="rgba(255,82,119,0.14)" stroke="#ff5277" stroke-width="2.4"/>
      <rect x="10" y="46" width="24" height="72" rx="4" fill="rgba(255,82,119,0.12)" stroke="#ffd859" stroke-width="1.8"/>
      <rect x="146" y="46" width="24" height="72" rx="4" fill="rgba(255,82,119,0.12)" stroke="#ffd859" stroke-width="1.8"/>
      <circle cx="90" cy="78" r="22" fill="rgba(255,180,48,0.28)" stroke="#ffd859" stroke-width="2.2"/>
      <rect x="46" y="124" width="34" height="68" rx="4" fill="rgba(255,82,119,0.14)" stroke="#ff5277" stroke-width="2"/>
      <rect x="100" y="124" width="34" height="68" rx="4" fill="rgba(255,82,119,0.14)" stroke="#ff5277" stroke-width="2"/>
    </svg>`,
  });

  // ===================== 2. Helper Utilities =====================
  function iconMarkup(obj, fallback = '✨', sz = 16) {
    if (obj?.iconId && WF.ModAPI?.getIconHtml) return WF.ModAPI.getIconHtml(obj.iconId, obj.icon || fallback, sz);
    return `<span>${obj?.icon || fallback}</span>`;
  }

  function makeOperateAimCtx() {
    const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
    const tx = h.x + Math.sin(h.yaw || 0) * 14.0;
    const tz = h.z + Math.cos(h.yaw || 0) * 14.0;
    return {
      tx, tz,
      actCtx: _host?.makePluginActionCtx ? _host.makePluginActionCtx() : {
        hero: _host?.hero || h,
        dynamicSkills: WF.VfxEffects?.list || [],
        delayedActions: [],
        triggerChainLightning: _host?.triggerChainLightning,
        spawnLightningBolt: _host?.spawnLightningBolt,
        addCamShake: _host?.addCamShake,
      },
    };
  }

  // ===================== 3. Inject Wide Dual-Mode Mecha Paperdoll Console (#win-mecha) =====================
  function injectStyles() {
    if (document.getElementById('mecha-ui-style')) return;
    const st = document.createElement('style');
    st.id = 'mecha-ui-style';
    st.textContent = `
      #win-mecha {
        position: fixed;
        top: calc(50px + env(safe-area-inset-top));
        right: max(12px, env(safe-area-inset-right));
        left: auto;
        transform: none;
        width: min(46vw, 610px);
        min-width: min(94vw, 395px);
        max-height: calc(100vh - 122px);
        z-index: 44;
      }
      #win-mecha .win-body {
        flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; gap: 8px;
      }
      .mc-top-strip {
        display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;
        padding: 7px 10px; border-radius: 9px;
        background: rgba(8, 12, 20, 0.72); border: 1px solid rgba(148, 178, 218, 0.24);
      }
      .mc-mode-tabs { display: flex; gap: 5px; }
      .mc-mode-btn {
        padding: 5px 11px; border-radius: 7px; font-size: 11.5px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(148, 178, 218, 0.34); background: rgba(14, 20, 32, 0.9); color: #b7cae4;
      }
      .mc-mode-btn.active {
        background: rgba(86, 194, 255, 0.24); border-color: var(--mc-accent, #56c2ff); color: #fff;
        box-shadow: 0 0 12px rgba(86, 194, 255, 0.25);
      }
      .mc-body-grid {
        display: grid; grid-template-columns: 1.08fr 1fr; gap: 8px; align-items: start;
      }
      @media (max-width: 1240px) { .mc-body-grid { grid-template-columns: 1fr; } }
      .mc-doll-pane {
        position: relative; border-radius: 11px; padding: 10px;
        background: rgba(8, 12, 22, 0.85); border: 1.5px solid var(--mc-border, rgba(86,194,255,0.4));
        display: flex; flex-direction: column; gap: 8px;
      }
      .mc-doll-stage {
        display: grid; grid-template-columns: 118px 1fr 118px; gap: 7px; align-items: center;
      }
      .mc-slot-card {
        position: relative; border-radius: 8px; padding: 6px 7px; min-height: 54px;
        background: rgba(16, 23, 38, 0.92); border: 1.5px solid rgba(148, 178, 218, 0.32);
        display: flex; flex-direction: column; gap: 2px; cursor: pointer; transition: all 0.14s;
      }
      .mc-slot-card:hover { border-color: var(--mc-accent, #56c2ff); background: rgba(24, 34, 54, 0.96); }
      .mc-slot-card.req { border-color: rgba(245, 185, 82, 0.55); }
      .mc-slot-card.empty { border-style: dashed; opacity: 0.72; }
      .mc-slot-card.drag-over {
        border-color: #4ef5b0 !important; background: rgba(78, 245, 176, 0.18) !important;
        box-shadow: 0 0 14px rgba(78, 245, 176, 0.35);
      }
      .mc-slot-card.op-ready { border-color: rgba(78, 245, 176, 0.62); }
      .mc-slot-card.op-cd { opacity: 0.65; border-color: rgba(255, 82, 119, 0.5); }
      .mc-slot-lbl { font-size: 9.5px; color: #8fa6c6; display: flex; justify-content: space-between; align-items: center; gap: 4px; }
      .mc-slot-val { font-size: 11px; font-weight: 700; color: #e8f2ff; display: flex; align-items: center; gap: 4px; line-height: 1.25; }
      .mc-unequip-x {
        position: absolute; top: 3px; right: 4px; width: 16px; height: 16px; border-radius: 4px;
        border: 1px solid rgba(255,90,115,0.45); background: rgba(40,12,18,0.85); color: #ff8fa3;
        font-size: 11px; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0;
      }
      .mc-unequip-x:hover { background: rgba(255,59,92,0.4); color: #fff; }
      .mc-key-chip {
        padding: 1px 6px; border-radius: 4px; font-size: 10px; font-family: monospace; font-weight: 800;
        background: rgba(245, 185, 82, 0.18); border: 1px solid rgba(245, 185, 82, 0.6); color: #ffe49c; cursor: pointer;
      }
      .mc-key-chip.binding { background: #ff3b5c; border-color: #fff; color: #fff; animation: pulse 0.6s infinite alternate; }
      .mc-back-grid { display: grid; gap: 5px; }
      .mc-wh-pane {
        border-radius: 11px; padding: 10px;
        background: rgba(11, 16, 28, 0.92); border: 1px solid rgba(148, 178, 218, 0.24);
        display: flex; flex-direction: column; gap: 7px;
      }
      .mc-wh-list {
        display: flex; flex-direction: column; gap: 4px; max-height: 295px; overflow-y: auto; padding-right: 2px;
      }
      .mc-wh-item {
        display: flex; justify-content: space-between; align-items: center; gap: 6px;
        padding: 6px 8px; border-radius: 7px; cursor: grab; text-align: left;
        background: rgba(18, 26, 42, 0.92); border: 1px solid rgba(148, 178, 218, 0.26); color: #dce9fc;
        font-size: 11px; transition: all 0.12s;
      }
      .mc-wh-item:hover { border-color: var(--mc-accent, #56c2ff); background: rgba(26, 38, 60, 0.95); }
      .mc-wh-item.sel { border-color: #ffd859; background: rgba(245, 185, 82, 0.14); }
      .mc-wh-item.equipped { border-color: rgba(78, 245, 176, 0.55); }

      /* ===== Radial Conic-Sweep Cooldown Overlay + Perimeter Edge Progress Ring (Hotbar) ===== */
      #skill-bar .skill-slot { position: relative; overflow: hidden; }
      .mc-cd-radial {
        position: absolute; inset: 0; pointer-events: none; border-radius: inherit; z-index: 3;
        background: conic-gradient(from 0deg, rgba(6, 10, 18, 0.78) var(--cd-deg, 0deg), transparent 0deg);
        opacity: 0; transition: opacity 0.10s;
      }
      .mc-cd-radial.on { opacity: 1; }
      .mc-cd-ring {
        position: absolute; inset: 0; pointer-events: none; border-radius: inherit; z-index: 4;
        padding: 2.5px;
        background: conic-gradient(from 0deg, var(--ring-col, #ff5277) var(--ring-deg, 0deg), transparent 0deg);
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        opacity: 0; transition: opacity 0.10s;
      }
      .mc-cd-ring.on { opacity: 1; }
      .mc-cd-num {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        font-size: 13px; font-weight: 900; font-variant-numeric: tabular-nums;
        color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.95), 0 0 8px rgba(255,82,119,0.7);
        pointer-events: none; z-index: 5; opacity: 0;
      }
      .mc-cd-num.on { opacity: 1; }
      @keyframes mcReadyPing {
        0%   { box-shadow: 0 0 0 0 rgba(78, 245, 176, 0.9), inset 0 0 18px rgba(78, 245, 176, 0.65); }
        100% { box-shadow: 0 0 0 8px rgba(78, 245, 176, 0), inset 0 0 0 rgba(78, 245, 176, 0); }
      }
      #skill-bar .skill-slot.mc-ready-flash { animation: mcReadyPing 0.48s ease-out; }

      /* ===== Linear Edge Progress Bar inside Operate Mode Paperdoll Cards ===== */
      .mc-op-bar {
        position: absolute; left: 0; right: 0; bottom: 0; height: 3.5px;
        background: rgba(8, 12, 20, 0.75); overflow: hidden; border-radius: 0 0 7px 7px; pointer-events: none;
      }
      .mc-op-bar-fill {
        height: 100%; width: 0%; transition: width 0.06s linear;
      }
    `;
    document.head.appendChild(st);
  }

  function injectUI(host) {
    _host = host;
    injectStyles();
    if (document.getElementById('win-mecha')) return;
    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-mecha';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-mecha" style="flex-shrink:0;">
        <span class="win-title" id="mc-win-title">🤖 机甲指挥台 & 纸娃娃装配 (热键 M)</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-mecha" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body" id="mc-win-body"></div>
    `;
    document.body.appendChild(win);
    host.registerConsoleWin?.('win-mecha', '🤖 机甲');

    // Global key-binding listener when user clicks a [key] badge in Operate Mode!
    window.addEventListener('keydown', (e) => {
      if (!bindingAction) return;
      e.preventDefault();
      e.stopPropagation();
      const k = e.code === 'Space' ? 'space' : e.key.toLowerCase();
      if (k === 'escape') {
        bindingAction = null;
        render();
        return;
      }
      const ok = WF.Mecha?.setKeybind?.(bindingAction, k);
      if (ok) {
        _host?.showToast?.(`⌨️ 已绑定快捷键 [${k.toUpperCase()}]`);
      } else {
        _host?.showToast?.(`⚠️ 按键 [${k.toUpperCase()}] 为系统保留键 (WASD/M/Shift)，请选择其他按键！`);
      }
      bindingAction = null;
      render();
    }, true);

    WF.EventBus?.on('skills:updated', () => {
      if (!document.getElementById('win-mecha')?.classList.contains('hidden')) render();
    });
    WF.EventBus?.on('modapi:modsChanged', render);

    render();
  }

  // ===================== 4. Main Dual-Mode Renderer (Assembly Paperdoll / Operate Tactical Board) =====================
  function render() {
    const win = document.getElementById('win-mecha');
    const body = document.getElementById('mc-win-body');
    const M = WF.Mecha;
    if (!win || !body || !M) return;
    const tabChanged = warehouseTab !== _lastWarehouseTab;
    _lastWarehouseTab = warehouseTab;
    const resetIds = tabChanged ? ['mc-wh-list'] : [];
    const run = () => _renderMechaUiInner(win, body, M);
    if (WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run, { resetIds });
    else run();
  }

  function _renderMechaUiInner(win, body, M) {
    const layout = getActiveLayout() || layouts.get('tier_medium');
    const L = M.getLeg(), T = M.getTorso(), C = M.getCore();
    const F = M.getFrame ? M.getFrame() : null;
    const A = M.getArmor ? M.getArmor() : null;
    const tel = M.getTelemetry ? M.getTelemetry() : null;
    const sp = M.getSP ? M.getSP() : { cur: T.shield || 0, max: T.shield || 0, pct: 100 };
    const gLv = M.getGantryLevel ? M.getGantryLevel() : 2;
    const gSpec = WF.MechaV2?.getGantry?.(gLv) || { name: `Lv.${gLv} 台架` };
    const sbUnlock = M.isSandboxUnlock ? M.isSandboxUnlock() : true;
    const twoH = M.getTwoHand(), LA = M.getLArm(), RA = M.getRArm();
    const LS = M.getLShoulder ? M.getLShoulder() : null;
    const RS = M.getRShoulder ? M.getRShoulder() : null;
    const status = M.getStatus();
    const tons = M.getTotalMassTons();
    const usedSlots = M.getUsedSlots();
    const cds = M.getCooldowns();
    const heatPct = M.getHeatPct();
    const ov = M.isOverheated();

    win.style.setProperty('--mc-accent', layout.accent);
    win.style.setProperty('--mc-border', layout.border);
    win.style.background = layout.bgGrad;
    win.style.borderColor = layout.border;

    const titleEl = document.getElementById('mc-win-title');
    if (titleEl) {
      titleEl.style.color = layout.accent;
      const roleTag = tel?.role ? `<span style="font-size:10px;padding:1px 6px;border-radius:4px;background:rgba(0,0,0,0.52);border:1px solid ${tel.role.col};color:${tel.role.col};">${tel.role.tag}</span>` : '';
      titleEl.innerHTML = `🤖 机甲 2.0 工程指挥台 ${roleTag} <span style="font-size:10px;padding:1px 6px;border-radius:4px;background:rgba(0,0,0,0.45);border:1px solid ${layout.border};color:#ffe4a8;">${F ? `${F.scaleClass}·${F.heightMeters}m` : layout.badge}</span>`;
    }

    const boardLabel = status === 'piloting' ? '🚶 脱机停放 (M)' : status === 'parked' ? '🤖 靠近登机 (M)' : '🚀 呼叫空投 (M)';
    const customBanner = typeof layout.customHeaderHtml === 'function' ? layout.customHeaderHtml({ M, L, T, C, tons, heatPct, ov }) : '';

    const loadPct = tel ? Math.min(130, Math.round(tel.loadRatio * 100)) : 50;
    const loadCol = !tel ? '#4ef5b0' : tel.loadState === 'overload' ? '#ff4f70' : tel.loadState === 'heavy' ? '#ffd859' : '#4ef5b0';
    const pwrPct  = tel ? Math.min(130, Math.round(tel.powerRatio * 100)) : 50;
    const pwrCol  = !tel ? '#56c2ff' : tel.powerRatio > 1.0 ? '#ff4f70' : tel.powerRatio > 0.8 ? '#ffd859' : '#56c2ff';
    const twrBadge = !tel || tel.flightCapability === 'none'
      ? '<span style="color:#8da2bd;">未装飞翼</span>'
      : tel.flightCapability === 'flight'
      ? `<span style="color:#4ef5b0;">TWR ${tel.twr} ✅ 持续飞行</span>`
      : tel.flightCapability === 'hop'
      ? `<span style="color:#ffd859;">TWR ${tel.twr} 🟡 仅低空跃跳</span>`
      : `<span style="color:#ff5277;">TWR ${tel.twr} 🔴 过重禁飞</span>`;
    const warnHtml = (tel?.warnings?.length)
      ? `<div style="padding:5px 8px;border-radius:7px;background:rgba(255,59,92,0.14);border:1px solid rgba(255,82,119,0.52);font-size:10.5px;color:#ffb4c2;line-height:1.45;">${tel.warnings.join('<br/>')}</div>`
      : '';

    body.innerHTML = `
      <div class="mc-top-strip">
        <div class="mc-mode-tabs">
          <button type="button" class="mc-mode-btn ${uiMode === 'assembly' ? 'active' : ''}" id="mc-tab-asm">🔧 2.0 四层组装</button>
          <button type="button" class="mc-mode-btn ${uiMode === 'operate' ? 'active' : ''}" id="mc-tab-op">🎮 操作 &amp; 改键</button>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn" id="mc-act-foundry" style="padding:4px 8px;font-size:11px;border-color:rgba(245,185,82,0.7);color:#ffe4a8;">🏭 去机甲工厂</button>
          <button type="button" class="btn fire" id="mc-act-drop" style="padding:4px 8px;font-size:11px;">🚀 空投</button>
          <button type="button" class="btn active" id="mc-act-board" style="padding:4px 8px;font-size:11px;">${boardLabel}</button>
          <button type="button" class="btn danger" id="mc-act-eject" style="padding:4px 8px;font-size:11px;">☢️ 弹射</button>
        </div>
      </div>
      ${customBanner}
      <!-- Phase 0 Gantry Bar -->
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding:5px 9px;border-radius:8px;background:rgba(14,22,36,0.82);border:1px solid rgba(245,185,82,0.34);font-size:11px;color:#dce9fc;">
        <span>🏗️ <b>${gSpec.name}</b> <span style="color:#9eb7d8;">(最高 ${gLv >= 4 ? 'XL泰坦' : gLv === 3 ? 'L大型' : gLv === 2 ? 'M中型' : 'S小型'}${gLv >= 3 ? ' · 引擎载重+15%' : ''})</span></span>
        <div style="display:flex;gap:6px;align-items:center;">
          ${gLv < 4 ? `<button type="button" class="btn" id="mc-act-upg-gantry" style="padding:2px 7px;font-size:10.5px;border-color:#ffd859;color:#ffe4a8;">⬆️ 升级台架至 Lv.${gLv + 1}</button>` : '<span style="color:#4ef5b0;font-weight:700;">👑 满级泰坦船坞</span>'}
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:10.5px;color:#9de2ff;" title="开启后可无视台架等级自由测试全部 S/M/L/XL 骨架">
            <input type="checkbox" id="mc-chk-sb" ${sbUnlock ? 'checked' : ''} /> 🔓 试车全解锁
          </label>
        </div>
      </div>
      <!-- Mecha 2.0 Real Physics Telemetry Gauges (Tonnage / MW / TWR / SP / Heat) -->
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:6px 8px;border-radius:8px;background:rgba(8,12,20,0.78);border:1px solid rgba(148,178,218,0.20);font-size:10.5px;color:#cfe2fb;">
        <div>
          <div style="display:flex;justify-content:space-between;"><span>⚖️ 载重</span><b style="color:${loadCol};">${tons.toFixed(1)}/${tel?.maxTons || 28}t</b></div>
          <div style="height:4px;border-radius:3px;background:#162033;margin-top:3px;overflow:hidden;"><div style="height:100%;width:${Math.min(100, loadPct)}%;background:${loadCol};"></div></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;"><span>⚡ 功率</span><b style="color:${pwrCol};">${tel?.usedMW || 0}/${tel?.maxMW || 240}MW</b></div>
          <div style="height:4px;border-radius:3px;background:#162033;margin-top:3px;overflow:hidden;"><div style="height:100%;width:${Math.min(100, pwrPct)}%;background:${pwrCol};"></div></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;"><span>🛡️ SP装甲</span><b style="color:#7df2b0;">${sp.cur}/${sp.max}</b></div>
          <div style="height:4px;border-radius:3px;background:#162033;margin-top:3px;overflow:hidden;"><div style="height:100%;width:${sp.pct}%;background:#4ef5b0;"></div></div>
        </div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>${twrBadge}</div>
          <div id="mc-top-heat" style="color:${ov ? '#ff4f70' : '#ffd885'};font-weight:700;">${ov ? `🔥 过热 ${M.getOverheatTimer().toFixed(1)}s` : `🔥 热量 ${heatPct}% · 📏${F?.heightMeters || 6.5}m`}</div>
        </div>
      </div>
      ${warnHtml}
      <div class="mc-body-grid">
        <div class="mc-doll-pane" id="mc-doll-pane"></div>
        <div class="mc-wh-pane" id="mc-right-pane"></div>
      </div>
    `;

    body.querySelector('#mc-tab-asm').onclick = () => { uiMode = 'assembly'; bindingAction = null; render(); };
    body.querySelector('#mc-tab-op').onclick  = () => { uiMode = 'operate';  bindingAction = null; render(); };
    body.querySelector('#mc-act-foundry').onclick = () => WF.MechaFoundry?.teleportToFoundry?.();
    body.querySelector('#mc-act-upg-gantry')?.addEventListener('click', () => M.upgradeGantry?.());
    body.querySelector('#mc-chk-sb')?.addEventListener('change', (e) => M.setSandboxUnlock?.(e.target.checked));
    body.querySelector('#mc-act-drop').onclick  = () => M.callOrbitalDrop();
    body.querySelector('#mc-act-board').onclick = () => M.handleInteractOrSummon();
    body.querySelector('#mc-act-eject').onclick = () => M.ejectAndDetonate();

    renderPaperdollPane(body.querySelector('#mc-doll-pane'), layout, M, { L, F, A, T, C, tel, twoH, LA, RA, LS, RS, cds });
    if (uiMode === 'assembly') {
      renderWarehousePane(body.querySelector('#mc-right-pane'), M, { L, F, A, T, C, tel, gLv, sbUnlock, twoH, LA, RA, LS, RS, usedSlots });
    } else {
      renderOperateSidePane(body.querySelector('#mc-right-pane'), M, { L, T, C, LS, RS, cds, heatPct, ov });
    }

    updateLive();
  }

  function bindDropZone(el, acceptSlot, insertIdx = -1) {
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      try {
        const raw = JSON.parse(e.dataTransfer.getData('application/json') || '{}');
        if (!raw.partId) return;
        const okMatch =
          acceptSlot === raw.slot ||
          (acceptSlot === 'frame' && raw.slot === 'frames') ||
          (acceptSlot === 'armor' && raw.slot === 'armors') ||
          ((acceptSlot.startsWith('socket:') || acceptSlot === 'propulsion' || acceptSlot === 'tactical_0' || acceptSlot === 'tactical_1') && raw.slot === 'back') ||
          ((acceptSlot === 'larm' || acceptSlot === 'rarm') && raw.slot === 'arms') ||
          ((acceptSlot === 'lshoulder' || acceptSlot === 'rshoulder') && raw.slot === 'shoulder');
        if (!okMatch) {
          _host?.showToast?.(`⚠️ 部件类型不匹配，无法拖入此槽位！`);
          return;
        }
        WF.Mecha.equipPart(acceptSlot, raw.partId, insertIdx);
      } catch (_) {}
    });
  }

  function renderPaperdollPane(pane, layout, M, ctx) {
    const { L, F, A, T, C, tel, twoH, LA, RA, LS, RS, cds } = ctx;
    const isOp = uiMode === 'operate';
    const isPilot = M.isPiloting();
    const isTank = F?.topology === 'tank';

    const mkSlot = (opts) => {
      const card = document.createElement('div');
      card.className = 'mc-slot-card'
        + (opts.req ? ' req' : '')
        + (opts.empty ? ' empty' : '')
        + (isOp && !opts.empty ? (opts.cd > 0 ? ' op-cd' : ' op-ready') : '');
      card.title = '';
      if (opts.title) {
        WF.UI?.bindTooltip?.(card, () => `<div class="tt-head"><span class="tt-title">${opts.label}</span></div><div class="tt-desc">${opts.title}</div>`);
      }

      const keyTag = (isOp && opts.bindKey)
        ? `<span class="mc-key-chip ${bindingAction === opts.bindAction ? 'binding' : ''}" data-bind-act="${opts.bindAction}" title="点击绑定自定义快捷键">${bindingAction === opts.bindAction ? '按键…' : `[${(M.keybinds[opts.bindAction] || '无').toUpperCase()}]`}</span>`
        : (opts.keyText ? `<span style="font-family:monospace;color:#ffe49c;">${opts.keyText}</span>` : (opts.req ? '<span style="color:#ffd859;">必需</span>' : '<span style="color:#7c94b5;">可空</span>'));

      const cdTag = isOp ? `<span class="mc-op-cd-txt" style="color:#ff7b94;font-size:10px;font-variant-numeric:tabular-nums;">${opts.cd > 0 ? `⏳ ${opts.cd.toFixed(1)}s` : ''}</span>` : '';
      const activeTag = isOp ? `<span class="mc-op-act-txt" style="color:#4ef5b0;font-size:10px;font-weight:700;font-variant-numeric:tabular-nums;">${opts.activeBadge || ''}</span>` : '';
      if (isOp && opts.opAction) card.dataset.opAction = opts.opAction;

      card.innerHTML = `
        <div class="mc-slot-lbl"><span>${opts.label}</span>${keyTag}</div>
        <div class="mc-slot-val">${opts.iconHtml || ''}<span>${opts.value}</span></div>
        ${isOp ? `<div style="display:flex;justify-content:space-between;min-height:13px;margin-top:2px;">${activeTag}${cdTag}</div><div class="mc-op-bar"><div class="mc-op-bar-fill"></div></div>` : ''}
      `;

      if (!isOp && opts.canUnequip && !opts.empty) {
        const xBtn = document.createElement('button');
        xBtn.type = 'button';
        xBtn.className = 'mc-unequip-x';
        xBtn.textContent = '×';
        xBtn.title = '卸下此部件';
        xBtn.onclick = (e) => { e.stopPropagation(); opts.onUnequip?.(); };
        card.appendChild(xBtn);
        card.addEventListener('dblclick', () => opts.onUnequip?.());
      }

      if (!isOp && opts.dropSlot) {
        bindDropZone(card, opts.dropSlot, opts.insertIdx ?? -1);
        card.addEventListener('click', () => {
          warehouseTab = (opts.dropSlot === 'larm' || opts.dropSlot === 'rarm') ? 'arms'
            : (opts.dropSlot === 'lshoulder' || opts.dropSlot === 'rshoulder') ? 'shoulder'
            : (opts.dropSlot.startsWith('socket:') || opts.dropSlot === 'propulsion' || opts.dropSlot === 'tactical_0' || opts.dropSlot === 'tactical_1') ? 'back'
            : opts.dropSlot === 'frame' ? 'frames'
            : opts.dropSlot === 'armor' ? 'armors'
            : opts.dropSlot;
          render();
        });
      }

      if (isOp) {
        card.querySelector('[data-bind-act]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          bindingAction = (bindingAction === opts.bindAction) ? null : opts.bindAction;
          render();
        });
        if (!opts.empty && opts.onFire) {
          card.addEventListener('click', () => {
            if (!isPilot) { _host?.showToast?.('🤖 请先按 [M] 登机后再在操作模式释放技能！'); return; }
            opts.onFire();
            render();
          });
        }
      }
      return card;
    };

    const headHint = isOp
      ? `<div style="font-size:11px;color:#7df2b0;font-weight:700;">🎮 操作模式：点击任意部件卡片直接发射 · 点击金色 [键位] 自定义快捷键</div>`
      : `<div style="font-size:11px;color:#ffe4a8;font-weight:700;">🔧 2.0 四层组装：必选【底盘+骨架+引擎】 · 正交【躯干装甲可卸成裸骨】 · 拓扑决定挂点</div>`;

    pane.innerHTML = headHint;

    const stage = document.createElement('div');
    stage.className = 'mc-doll-stage';

    const leftCol = document.createElement('div');
    leftCol.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
    const midCol = document.createElement('div');
    midCol.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;';
    const rightCol = document.createElement('div');
    rightCol.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

    // Left Column: Left Shoulder/Side + Layer 1B Frame (Mandatory) + Left Arm (or Tank Main Turret!)
    leftCol.appendChild(mkSlot({
      label: isTank ? '左侧翼副挂' : '左肩挂载', empty: !LS, canUnequip: true, dropSlot: 'lshoulder', opAction: 'lshoulder',
      iconHtml: LS ? iconMarkup(LS, LS.icon || '🎯', 15) : '',
      value: LS ? LS.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 7) : '空槽 (拖入)',
      title: LS ? `${LS.name} — ${LS.desc}` : '左侧未挂载副武器（可从肩部仓拖入）',
      bindKey: true, bindAction: 'lshoulder', cd: cds.lshoulder || 0,
      onUnequip: () => M.unequipPart('lshoulder'),
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('lshoulder', a.tx, a.tz, a.actCtx); },
    }));

    leftCol.appendChild(mkSlot({
      label: '①骨架(规模×形态)', req: true, dropSlot: 'frame',
      iconHtml: '<span>🦴</span>',
      value: F ? `${F.scaleClass}·${F.topologyLabel}(${F.heightMeters}m)` : T.name.slice(0, 9),
      title: F ? `${F.name} — ${F.desc}` : T.desc,
    }));

    leftCol.appendChild(mkSlot({
      label: isTank ? '🎯 360°主炮塔' : (twoH ? '双手重器' : '左臂武器'), empty: !LA, canUnequip: true, dropSlot: 'larm', opAction: 'larm',
      iconHtml: LA ? iconMarkup(LA, isTank ? '🎯' : '⚔️', 16) : '',
      value: LA ? (isTank ? `炮塔:${LA.name.slice(0, 6)}` : LA.name) : '空槽位 (拖入)',
      keyText: isOp ? '[LMB]' : '',
      title: isTank ? '战车拓扑：主武器装配至顶部 360° 重装甲炮塔，威力×1.35、后坐力减半！' : (LA ? LA.desc : '左臂未挂载武器（无武器也可裸骨试跑）'),
      onUnequip: () => M.unequipPart('larm'),
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('larm', a.tx, a.tz, a.actCtx); },
    }));

    // Center Column: Layer 2 Orthogonal Armor Shell + Silhouette + Layer 1A Chassis
    midCol.appendChild(mkSlot({
      label: '②躯干装甲[E技]', empty: A?.id === 'naked', canUnequip: A?.id !== 'naked', dropSlot: 'armor', opAction: 'torso',
      iconHtml: iconMarkup(T, T.skillIcon || '🛡️', 15),
      value: isOp ? `${T.skillName}` : (A ? A.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 8) : T.name.slice(0, 8)),
      title: A ? `${A.name}（独立于骨架大小，点 × 可卸为裸骨试车！）— ${A.skillDesc}` : T.skillDesc,
      bindKey: true, bindAction: 'torso', cd: cds.torso,
      activeBadge: M.getTorsoActive().timer > 0 ? `激活 ${M.getTorsoActive().timer.toFixed(1)}s` : '',
      onUnequip: () => M.unequipPart('armor'),
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('torso', a.tx, a.tz, a.actCtx); },
    }));

    const silBox = document.createElement('div');
    silBox.style.cssText = `width:100%;height:102px;border-radius:9px;background:radial-gradient(circle at 50% 48%, rgba(255,255,255,0.06), rgba(4,7,14,0.92));border:1px solid ${layout.border};display:flex;align-items:center;justify-content:center;padding:3px;`;
    silBox.innerHTML = layout.silhouetteSvg;
    midCol.appendChild(silBox);

    midCol.appendChild(mkSlot({
      label: '①底盘下肢', req: true, dropSlot: 'legs',
      iconHtml: iconMarkup(L, '🦶', 15),
      value: L.name.slice(0, 10),
      title: `${L.name} — ${L.passive}`,
    }));

    // Right Column: Right Shoulder/Side + Layer 1C Engine (Mandatory) + Right Arm
    rightCol.appendChild(mkSlot({
      label: isTank ? '右侧翼副挂' : '右肩挂载', empty: !RS, canUnequip: true, dropSlot: 'rshoulder', opAction: 'rshoulder',
      iconHtml: RS ? iconMarkup(RS, RS.icon || '⚡', 15) : '',
      value: RS ? RS.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 7) : '空槽 (拖入)',
      title: RS ? `${RS.name} — ${RS.desc}` : '右侧未挂载副武器（可从肩部仓拖入）',
      bindKey: true, bindAction: 'rshoulder', cd: cds.rshoulder || 0,
      onUnequip: () => M.unequipPart('rshoulder'),
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('rshoulder', a.tx, a.tz, a.actCtx); },
    }));

    rightCol.appendChild(mkSlot({
      label: '①动力引擎', req: true, dropSlot: 'core', opAction: 'core',
      iconHtml: iconMarkup(C, '⚡', 16),
      value: isOp ? C.activeName : `${C.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 7)}`,
      title: `${C.name} (额定 ${C.maxTons || 28}t / ${C.maxMW || 240}MW) — ${C.desc}`,
      bindKey: true, bindAction: 'core', cd: cds.core,
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('core', a.tx, a.tz, a.actCtx); },
    }));

    rightCol.appendChild(mkSlot({
      label: isTank ? '同轴副武器' : (twoH ? '双手联动' : '右臂武器'), empty: !RA, canUnequip: true, dropSlot: 'rarm', opAction: 'rarm',
      iconHtml: RA ? iconMarkup(RA, '🔫', 16) : '',
      value: twoH ? `🤝 ${twoH.name}` : (RA ? RA.name : '空槽位 (拖入)'),
      keyText: isOp ? '[RMB]' : '',
      title: RA ? RA.desc : '右臂未挂载武器（无武器也可正常驾驶）',
      onUnequip: () => M.unequipPart('rarm'),
      onFire: () => { const a = makeOperateAimCtx(); M.triggerAction('rarm', a.tx, a.tz, a.actCtx); },
    }));

    stage.append(leftCol, midCol, rightCol);
    pane.appendChild(stage);

    // Standardized Industrial Plug-Socket Dorsal Grid (P-STD / P-HEAVY / T-LIGHT / T-HEAVY / T-TITAN / F-MAGLEV!)
    const sockets = M.getSockets ? M.getSockets() : [];
    const backHeader = document.createElement('div');
    backHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#ffe4a8;font-weight:700;margin-top:2px;';
    backHeader.innerHTML = `<span>🔌 标准工业背部接口（按插头规格匹配 · 支持 ✨悬浮磁浮科技接口 · 零穿模）</span>`;
    pane.appendChild(backHeader);

    const backGrid = document.createElement('div');
    backGrid.className = 'mc-back-grid';
    backGrid.style.gridTemplateColumns = `repeat(${Math.min(4, Math.max(2, sockets.length))}, 1fr)`;

    sockets.forEach((sk, idx) => {
      const std = WF.MechaV2?.SOCKET_STANDARDS?.[sk.type] || { icon: '🔌', short: sk.type, color: '#56c2ff', accepts: [sk.type] };
      const bp = M.getSocketPart ? M.getSocketPart(sk.id) : null;
      const droneBadge = (bp?.id === 'dronebay' && cds.droneHunt > 0) ? `📡 猎杀 ${cds.droneHunt.toFixed(1)}s` : '';
      backGrid.appendChild(mkSlot({
        label: `<span style="color:${std.color};">${std.icon} ${sk.label.replace(/\s*\[.*\]/, '')} [${sk.type}]</span>`,
        empty: !bp, dropSlot: `socket:${sk.id}`, canUnequip: !!bp, opAction: bp ? `back:${bp.id}` : '',
        iconHtml: bp ? iconMarkup(bp, bp.icon || std.icon, 15) : '',
        value: bp ? bp.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 8) : `+ 兼容 ${std.accepts.join('/')}`,
        title: bp ? `${bp.name} [${bp.plugType}] — ${bp.desc}` : `${sk.label}：${std.desc}`,
        bindKey: !!bp, bindAction: `back_${idx}`, cd: bp ? M.getBackCooldown(bp.id) : 0,
        activeBadge: droneBadge,
        onUnequip: () => M.unequipPart(`socket:${sk.id}`),
        onFire: bp ? () => { const a = makeOperateAimCtx(); M.triggerAction(`back:${bp.id}`, a.tx, a.tz, a.actCtx); } : null,
      }));
    });
    pane.appendChild(backGrid);
  }

  function renderWarehousePane(pane, M, ctx) {
    const { L, F, A, T, C, gLv, sbUnlock, twoH, LA, RA, LS, RS } = ctx;
    const TABS = [
      { id: 'frames',   equipSlot: 'frame',    label: '🦴 骨架' },
      { id: 'armors',   equipSlot: 'armor',    label: '🛡️ 装甲' },
      { id: 'core',     equipSlot: 'core',     label: '⚡ 引擎' },
      { id: 'legs',     equipSlot: 'legs',     label: '🦶 底盘' },
      { id: 'shoulder', equipSlot: 'shoulder', label: '🎯 肩部' },
      { id: 'arms',     equipSlot: 'arms',     label: '⚔️ 臂载' },
      { id: 'back',     equipSlot: 'back',     label: '🪽 背部' },
    ];
    if (!TABS.some((t) => t.id === warehouseTab)) warehouseTab = 'frames';
    const curTab = TABS.find((t) => t.id === warehouseTab) || TABS[0];

    pane.innerHTML = `
      <div style="font-size:11.5px;font-weight:700;color:#ffe4a8;">📦 机甲 2.0 部件仓库（拖拽至纸娃娃 / 双击即刻焊装）</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;" id="mc-wh-tabs"></div>
      <div class="mc-wh-list" id="mc-wh-list"></div>
      <div id="mc-wh-inspect" style="padding:7px 8px;border-radius:7px;background:rgba(7,11,18,0.92);border:1px solid rgba(148,178,218,0.22);font-size:11px;color:#b8d4f4;line-height:1.45;"></div>
    `;

    const tabRow = pane.querySelector('#mc-wh-tabs');
    TABS.forEach((tb) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (warehouseTab === tb.id ? ' active' : '');
      b.style.cssText = 'padding:3px 6.5px;font-size:10.5px;';
      b.textContent = tb.label;
      b.onclick = () => { warehouseTab = tb.id; selectedPart = null; render(); };
      tabRow.appendChild(b);
    });

    const listEl = pane.querySelector('#mc-wh-list');
    const items = M.parts[warehouseTab] || [];
    const RULE = { universal: '通用', left_only: '仅左', right_only: '仅右', two_handed: '双手' };

    const insp = pane.querySelector('#mc-wh-inspect');
    const updateInspectBox = () => {
      const selObj = selectedPart ? (M.parts[selectedPart.slot] || []).find((x) => x.id === selectedPart.id) : null;
      if (!selObj) {
        insp.innerHTML = '👆 单击上方部件查看详情，或直接 <b>拖拽至左侧纸娃娃 / 双击即刻装配</b>。<br/><span style="color:#8da2bd;">💡 试试把 <b>XL 战将泰坦骨</b> 搭配 <b>🪶 轻型空心钛甲</b> 或 <b>🦴 裸骨架</b>，体验 19.5m 轻装高速泰坦！</span>';
        return;
      }
      const eqSlot = (TABS.find((t) => t.id === selectedPart.slot) || curTab).equipSlot;
      const curSks = M.getSockets ? M.getSockets() : [];
      const isPlugIncompat = selectedPart.slot === 'back' && curSks.length > 0 && !curSks.some((sk) => WF.MechaV2?.canPlugFit?.(sk.type, selObj.plugType));
      const isSalvageLocked = !!(selObj.salvageReq && !M.isPartUnlocked?.(selObj));
      let btns = `<button type="button" class="btn active" id="mc-insp-eq" style="padding:4px 9px;font-size:11px;">✅ 装配此部件</button>`;
      if (isPlugIncompat) {
        btns = `<span style="color:#ff849c;font-size:11px;font-weight:700;">🔌 当前骨架无兼容 [${selObj.plugType || 'T-LIGHT'}] 的接口 — 请更换更大骨架或带磁浮接口的骨架</span>`;
      } else if (isSalvageLocked) {
        btns = `<span style="color:#ff84e8;font-size:11px;font-weight:700;">🔒 需在 3D 试车场击毁重装原型机断肢夺件后解锁</span>`;
      } else if (eqSlot === 'arms' && selObj.handRule === 'universal') {
        btns = `
          <button type="button" class="btn active" id="mc-insp-eq-l" style="padding:4px 8px;font-size:11px;">⬅️ 装至左臂/主炮塔</button>
          <button type="button" class="btn active" id="mc-insp-eq-r" style="padding:4px 8px;font-size:11px;">➡️ 装至右臂/同轴</button>
        `;
      } else if (eqSlot === 'shoulder') {
        btns = `
          <button type="button" class="btn active" id="mc-insp-sh-l" style="padding:4px 8px;font-size:11px;">⬅️ 装至左肩</button>
          <button type="button" class="btn active" id="mc-insp-sh-r" style="padding:4px 8px;font-size:11px;">➡️ 装至右肩</button>
        `;
      }
      insp.innerHTML = `
        <div style="color:#ffe4a8;font-weight:700;margin-bottom:3px;">${selObj.name}</div>
        <div style="margin-bottom:6px;">${selObj.desc || selObj.passive || ''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">${btns}</div>
      `;
      insp.querySelector('#mc-insp-eq')?.addEventListener('click', () => { M.equipPart(eqSlot, selObj.id); selectedPart = null; });
      insp.querySelector('#mc-insp-eq-l')?.addEventListener('click', () => { M.equipPart('larm', selObj.id); selectedPart = null; });
      insp.querySelector('#mc-insp-eq-r')?.addEventListener('click', () => { M.equipPart('rarm', selObj.id); selectedPart = null; });
      insp.querySelector('#mc-insp-sh-l')?.addEventListener('click', () => { M.equipPart('lshoulder', selObj.id); selectedPart = null; });
      insp.querySelector('#mc-insp-sh-r')?.addEventListener('click', () => { M.equipPart('rshoulder', selObj.id); selectedPart = null; });
    };

    items.forEach((p) => {
      const isEq =
        (warehouseTab === 'frames' && F?.id === p.id) ||
        (warehouseTab === 'armors' && A?.id === p.id) ||
        (warehouseTab === 'legs' && L.id === p.id) ||
        (warehouseTab === 'core' && C.id === p.id) ||
        (warehouseTab === 'shoulder' && (LS?.id === p.id || RS?.id === p.id)) ||
        (warehouseTab === 'back' && M.loadout.back.includes(p.id)) ||
        (warehouseTab === 'arms' && (twoH?.id === p.id || LA?.id === p.id || RA?.id === p.id));
      const isSel = selectedPart && selectedPart.slot === warehouseTab && selectedPart.id === p.id;
      const curSockets = M.getSockets ? M.getSockets() : [];
      const plugIncompat = warehouseTab === 'back' && curSockets.length > 0 && !curSockets.some((sk) => WF.MechaV2?.canPlugFit?.(sk.type, p.plugType));
      const salvageLocked = !!(p.salvageReq && !M.isPartUnlocked?.(p));
      const locked = (warehouseTab === 'frames' && !sbUnlock && (p.gantryReq || 1) > gLv) || plugIncompat || salvageLocked;

      const row = document.createElement('div');
      row.className = 'mc-wh-item' + (isSel ? ' sel' : '') + (isEq ? ' equipped' : '');
      if (locked) row.style.opacity = '0.50';
      row.dataset.partId = p.id;
      row.draggable = !locked;
      row.title = salvageLocked ? '需在 3D 试车场击毁重装原型机断肢夺件后解锁'
        : plugIncompat ? `当前骨架无兼容 [${p.plugType || 'T-LIGHT'}] 的接口（请换装更大骨架或带悬浮接口的骨架）`
        : locked ? `需 Lv.${p.gantryReq} 组装台架（或勾选顶部「试车全解锁」）`
        : '单击查看属性 · 拖拽到左侧纸娃娃对应接口 · 双击自动装配';

      const subBadge = warehouseTab === 'frames' ? `${p.heightMeters}m · ${(p.sockets || []).length}接口`
        : warehouseTab === 'armors' ? `${p.tier} · ×${p.massRatio}重 · SP${p.spBase}`
        : warehouseTab === 'core' ? `${p.maxTons || 28}t / ${p.maxMW || 240}MW`
        : warehouseTab === 'back' ? `[${p.plugType || 'T-LIGHT'}] ${p.mass || 0.6}t`
        : warehouseTab === 'shoulder' ? `左/右肩·${p.cd || 3}s`
        : warehouseTab === 'arms' ? `${RULE[p.handRule] || '通用'}·${p.mass || 0.6}t`
        : `${p.spd}m/s`;

      row.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:5px;min-width:0;">
          ${iconMarkup(p, p.icon || '⚙️', 15)}
          <span style="font-weight:700;">${p.name}</span>
          ${salvageLocked ? '<span style="color:#ff84e8;font-size:10px;">🔒夺件</span>' : plugIncompat ? `<span style="color:#ff7b94;font-size:10px;">🔌需${p.plugType}</span>` : locked ? `<span style="color:#ff7b94;font-size:10px;">🔒Lv.${p.gantryReq}</span>` : isEq ? '<span style="color:#4ef5b0;font-size:10px;">[已装]</span>' : ''}
        </span>
        <span style="font-size:10px;color:#9cc2ea;flex-shrink:0;">${subBadge}</span>
      `;

      row.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/json', JSON.stringify({ slot: warehouseTab, partId: p.id }));
      });
      // Rich Floating Tooltip on every warehouse part row (zero truncated descriptions!)
      WF.UI?.bindTooltip?.(row, () => {
        const plugStd = p.plugType ? WF.MechaV2?.SOCKET_STANDARDS?.[p.plugType] : null;
        const pills = [];
        if (p.heightMeters) pills.push(`📏 ${p.heightMeters}m`);
        if (p.baseTon !== undefined) pills.push(`⚖️ 骨重 ${p.baseTon}t`);
        else if (p.mass !== undefined) pills.push(`⚖️ ${p.mass}t`);
        if (p.maxTons) pills.push(`🏋️ 额定 ${p.maxTons}t`);
        if (p.maxMW) pills.push(`⚡ ${p.maxMW} MW`);
        else if (p.mw) pills.push(`⚡ 耗电 ${p.mw} MW`);
        if (p.thrustTons) pills.push(`🪽 推力 ${p.thrustTons}t`);
        if (p.spBase !== undefined) pills.push(`🛡️ SP ${p.spBase}`);
        if (p.power) pills.push(`💥 威力 ${p.power}`);
        if (p.cd) pills.push(`⏳ ${p.cd}s`);
        const badge = plugStd ? `<span class="tt-badge" style="background:${plugStd.color}22;border:1px solid ${plugStd.color};color:${plugStd.color};">${plugStd.icon} ${plugStd.code}</span>` : '';
        const warn = plugIncompat ? `<div class="tt-warn">🔌 当前骨架无兼容 [${p.plugType}] 的接口！</div>` : salvageLocked ? `<div class="tt-warn">🔒 需在 3D 试车场断肢夺件解锁！</div>` : '';
        return `<div class="tt-head"><span class="tt-title">${p.name}</span>${badge}</div>${pills.length ? `<div class="tt-stats">${pills.map((x) => `<span class="tt-pill">${x}</span>`).join('')}</div>` : ''}<div class="tt-desc">${p.desc || p.passive || ''}</div>${p.skillDesc ? `<div style="margin-top:4px;color:#ffe4a8;font-size:11px;">✨ <b>${p.skillName}</b>：${p.skillDesc}</div>` : ''}${warn}`;
      });
      row.addEventListener('click', () => {
        selectedPart = { slot: warehouseTab, id: p.id };
        listEl.querySelectorAll('.mc-wh-item.sel').forEach((el) => el.classList.remove('sel'));
        row.classList.add('sel');
        updateInspectBox();
      });
      row.addEventListener('dblclick', (e) => {
        e.preventDefault();
        M.equipPart(curTab.equipSlot, p.id);
      });
      listEl.appendChild(row);
    });

    updateInspectBox();
  }

  function renderOperateSidePane(pane, M, ctx) {
    const { T, C, cds, heatPct, ov } = ctx;
    const ejKey = (M.keybinds.eject || 'x').toUpperCase();
    const drones = M.getActiveDrones();
    const huntDrones = drones.filter((d) => d.mode === 'hunt').length;

    pane.innerHTML = `
      <div style="font-size:11.5px;font-weight:700;color:#7df2b0;">⚡ 实时机甲火控遥测 & 快捷键管理</div>
      <div style="padding:8px;border-radius:8px;background:rgba(7,11,18,0.92);border:1px solid rgba(148,178,218,0.22);font-size:11px;display:flex;flex-direction:column;gap:6px;">
        <div>
          <div style="display:flex;justify-content:space-between;"><span>🔥 反应炉热量</span><b id="mc-op-heat-txt" style="color:${ov ? '#ff4f70' : '#ffd885'};">${heatPct}% (${Math.round(M.getHeat())}/${M.getMaxHeat()})</b></div>
          <div style="height:8px;border-radius:999px;background:#101828;overflow:hidden;margin-top:3px;">
            <div id="mc-op-heat-bar" style="height:100%;width:${heatPct}%;background:${ov ? 'linear-gradient(90deg,#ff3b5c,#ffad42)' : 'linear-gradient(90deg,#56c2ff,#ff852b)'};transition:width 0.10s linear;"></div>
          </div>
        </div>
        ${drones.length ? `<div id="mc-op-drone-status" style="color:#7ce8ff;">📡 伺服无人机状态：${huntDrones > 0 ? `<b style="color:#ff7846;">猎杀模式 (${cds.droneHunt.toFixed(1)}s 后返航)</b>` : '<b style="color:#7df2b0;">安全环绕待命 (点背槽出击)</b>'}</div>` : ''}
        <div style="color:#9eb7d8;line-height:1.5;">
          • <b>LMB / RMB</b>：独立双臂开火/并发引导<br/>
          • <b>[${(M.keybinds.torso || 'e').toUpperCase()}]</b>：躯干技【${T.skillName}】<span id="mc-op-torso-cd">${cds.torso > 0 ? ` (${cds.torso.toFixed(1)}s)` : ' (就绪)'}</span><br/>
          • <b>[${(M.keybinds.core || 'r').toUpperCase()}]</b>：核心技【${C.activeName}】<span id="mc-op-core-cd">${cds.core > 0 ? ` (${cds.core.toFixed(1)}s)` : ' (就绪)'}</span><br/>
          • <b>[${ejKey}]</b>：紧急弹射 + 5.0 秒核熔毁自爆
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:7px;background:rgba(40,12,18,0.65);border:1px solid rgba(255,59,92,0.45);font-size:11px;">
        <span style="color:#ffb0be;font-weight:700;">☢️ 紧急弹射快捷键</span>
        <span class="mc-key-chip ${bindingAction === 'eject' ? 'binding' : ''}" id="mc-bind-eject">${bindingAction === 'eject' ? '按键…' : `[${ejKey}]`}</span>
      </div>

      <div class="btn-grid-2">
        <button type="button" class="btn danger" id="mc-op-eject">☢️ 立即弹射自爆</button>
        <button type="button" class="btn" id="mc-op-reset-kb">↺ 恢复默认键位</button>
      </div>
      <div style="font-size:10.5px;color:#8da2bd;line-height:1.45;">
        💡 提示：点击左侧纸娃娃上的任何 <b>[金色键位]</b>，再按键盘任意键即可即时重绑该部件的释放快捷键（自动持久化保存）。
      </div>
    `;

    pane.querySelector('#mc-bind-eject').onclick = () => { bindingAction = bindingAction === 'eject' ? null : 'eject'; render(); };
    pane.querySelector('#mc-op-eject').onclick = () => M.ejectAndDetonate();
    pane.querySelector('#mc-op-reset-kb').onclick = () => { M.resetKeybinds(); _host?.showToast?.('↺ 机甲快捷键已恢复默认 (1-8背槽 / E躯干 / R核心 / X弹射)'); };
  }

  // ===================== 5. Dynamic Tier/Mod-Themed Bottom Cockpit Hotbar (Independent Per-Attachment Slots!) =====================
  function renderHotbar(skillBarEl, skillDescEl, onSelectSlot) {
    const M = WF.Mecha;
    if (!M || !M.isPiloting() || !skillBarEl) return false;

    const layout = getActiveLayout() || layouts.get('tier_medium');
    const twoH = M.getTwoHand(), LA = M.getLArm(), RA = M.getRArm();
    const LS = M.getLShoulder ? M.getLShoulder() : null;
    const RS = M.getRShoulder ? M.getRShoulder() : null;
    const C = M.getCore(), T = M.getTorso();
    const ov = M.isOverheated();
    const cds = M.getCooldowns();

    const slots = [
      {
        action: 'larm', key: 'LMB',
        icon: ov ? '🔥' : (LA ? iconMarkup(LA, LA.icon || '⚔️', 20) : '⚪'),
        name: ov ? '过热锁定' : (twoH ? '双手轻/蓄' : (LA ? `左:${LA.name.slice(0, 4)}` : '左:空手')),
        col: ov ? '#ff3b5c' : (LA ? '#ff852b' : '#64748b'),
        desc: LA ? `左键【${LA.name}】` : '左臂未挂载武器',
      },
      {
        action: 'rarm', key: 'RMB',
        icon: ov ? '🔥' : (twoH ? '💥' : (RA ? iconMarkup(RA, RA.icon || '🔫', 20) : '⚪')),
        name: ov ? '过热锁定' : (twoH ? '双手过载' : (RA ? `右:${RA.name.slice(0, 4)}` : '右:空手')),
        col: ov ? '#ff3b5c' : (RA ? '#56c2ff' : '#64748b'),
        desc: RA ? `右键【${RA.name}】` : '右臂未挂载武器',
      },
    ];

    // Add Independent Left & Right Shoulder Hardpoint Buttons ([1] / [2] by default!)
    if (LS) {
      const lk = (M.keybinds.lshoulder || '1').toUpperCase();
      slots.push({
        action: 'lshoulder', key: lk,
        icon: iconMarkup(LS, LS.icon || '🎯', 20),
        name: `左肩:${LS.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 3)}`,
        col: ov ? '#ff3b5c' : '#ffad42',
        desc: `按 [${lk}] 发射左肩【${LS.name}】`,
      });
    }
    if (RS) {
      const rk = (M.keybinds.rshoulder || '2').toUpperCase();
      slots.push({
        action: 'rshoulder', key: rk,
        icon: iconMarkup(RS, RS.icon || '⚡', 20),
        name: `右肩:${RS.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 3)}`,
        col: ov ? '#ff3b5c' : '#56f0ff',
        desc: `按 [${rk}] 发射右肩【${RS.name}】`,
      });
    }

    // Iterate STABLE Frame Sockets so empty prop_main NEVER lets a tactical module hijack [SPACE]!
    const socketsBar = M.getSockets ? M.getSockets() : [];
    socketsBar.forEach((sk, idx) => {
      const bp = M.getSocketPart ? M.getSocketPart(sk.id) : null;
      if (!bp) return;
      const bpId = bp.id;
      const bk = (M.keybinds[`back_${idx}`] || (idx === 0 ? 'SPACE' : `${idx + 2}`)).toUpperCase();
      slots.push({
        action: `back:${bpId}`,
        key: bk,
        icon: iconMarkup(bp, bp.icon || '🚀', 20),
        name: bp.name.replace(/^[^一-龥A-Za-z0-9]+/, '').slice(0, 4),
        col: (ov && bpId !== 'radiator' && bpId !== 'maglev_cryo') ? '#ff3b5c' : layout.accent,
        desc: `按${bp.holdMode ? '住' : ''} [${bk}] 激活 [${sk.type}]【${bp.name}】`,
      });
    });

    // Core Skill, Torso Skill, Emergency Eject, Dismount
    const coreK = (M.keybinds.core || 'r').toUpperCase();
    const torsoK = (M.keybinds.torso || 'e').toUpperCase();
    const ejectK = (M.keybinds.eject || 'x').toUpperCase();
    slots.push(
      {
        action: 'core', key: coreK,
        icon: iconMarkup(C, C.icon || '⚡', 20),
        name: ov ? '急冷泄热!' : C.activeName.slice(0, 4),
        col: C.col || '#ff9438',
        desc: `按 [${coreK}] 核心技【${C.activeName}】`,
      },
      {
        action: 'torso', key: torsoK,
        icon: (T.iconId && WF.ModAPI?.getIconHtml) ? WF.ModAPI.getIconHtml(T.iconId, T.skillIcon || '✨', 20) : (T.skillIcon || '✨'),
        name: T.skillName.slice(0, 4),
        col: T.skillCol || layout.accent,
        desc: `按 [${torsoK}] 躯干技【${T.skillName}】`,
      },
      {
        action: 'eject', key: ejectK,
        icon: '☢️', name: '紧急弹射', col: '#ff3b5c',
        desc: `按 [${ejectK}] 紧急弹射 + 5s 自爆`,
      }
    );

    skillBarEl.innerHTML = '';
    skillBarEl.style.borderColor = layout.border;
    slots.forEach((s) => {
      const el = document.createElement('div');
      el.className = 'skill-slot';
      el.dataset.mcAction = s.action;
      el.dataset.baseName = s.baseName || s.name;
      el.style.setProperty('--slot-color', s.col);
      el.style.setProperty('--slot-glow', s.col + '88');
      el.title = s.desc;
      el.innerHTML = `
        <span class="skill-key">${s.key}</span>
        <div class="skill-icon">${s.icon}</div>
        <div class="skill-name">${s.name}</div>
        <div class="mc-cd-radial"></div>
        <div class="mc-cd-ring"></div>
        <div class="mc-cd-num"></div>
      `;
      el.addEventListener('click', () => {
        const a = makeOperateAimCtx();
        M.triggerAction(s.action, a.tx, a.tz, a.actCtx);
        updateLive();
      });
      skillBarEl.appendChild(el);
    });

    const exitBtn = document.createElement('div');
    exitBtn.className = 'skill-slot';
    exitBtn.style.setProperty('--slot-color', '#7df2b0');
    exitBtn.style.setProperty('--slot-glow', '#7df2b066');
    exitBtn.innerHTML = `<span class="skill-key">M</span><div class="skill-icon">🚶</div><div class="skill-name">脱机</div>`;
    exitBtn.addEventListener('click', () => M.dismountMecha());
    skillBarEl.appendChild(exitBtn);

    updateLive();
    return true;
  }

  // ===================== 6. Zero-Rebuild Real-Time Cooldown & Radial Progress Updater (20Hz!) =====================
  function resolveActionTimer(action, M, cds) {
    if (action === 'core') {
      return { cd: cds.core, maxCd: cds.coreMax || 4.0, act: 0, maxAct: 1 };
    }
    if (action === 'torso') {
      return { cd: cds.torso, maxCd: cds.torsoMax || 11.0, act: cds.torsoActive, maxAct: cds.torsoActiveMax || 5.0 };
    }
    if (action === 'lshoulder') {
      return { cd: cds.lshoulder || 0, maxCd: cds.lshoulderMax || 3.0, act: 0, maxAct: 1 };
    }
    if (action === 'rshoulder') {
      return { cd: cds.rshoulder || 0, maxCd: cds.rshoulderMax || 3.0, act: 0, maxAct: 1 };
    }
    if (action && action.startsWith('back:')) {
      const bpId = action.slice(5);
      const cd = cds.back?.[bpId] || 0;
      const maxCd = cds.backMax?.[bpId] || 3.0;
      if ((bpId === 'wings' || bpId === 'heavy_wings') && (cds.isFlightActive || (cds.flightAlt || 0) > 0.15)) {
        return { cd: 0, maxCd: 1, act: cds.flightAlt || 0.5, maxAct: 5.0 };
      }
      if (bpId === 'thruster' && cds.isThrusterBoosting) {
        return { cd: 0, maxCd: 1, act: 1, maxAct: 1 };
      }
      if (bpId === 'radiator' && cds.isFanSpinningMax) {
        return { cd: 0, maxCd: 1, act: 1, maxAct: 1 };
      }
      const act = bpId === 'dronebay' ? cds.droneHunt : 0;
      const maxAct = bpId === 'dronebay' ? (cds.droneHuntMax || 8.5) : 1;
      return { cd, maxCd, act, maxAct };
    }
    if (action === 'larm' || action === 'rarm') {
      const ov = M.isOverheated();
      return { cd: ov ? cds.overheat : 0, maxCd: cds.overheatMax || 3.8, act: 0, maxAct: 1 };
    }
    return { cd: 0, maxCd: 1, act: 0, maxAct: 1 };
  }

  function updateLive() {
    const M = WF.Mecha;
    if (!M) return;
    const cds = M.getCooldowns();
    const ov = M.isOverheated();
    const heatPct = M.getHeatPct();

    // A) Update Bottom Cockpit Hotbar In-Place (Radial Clockwise Sweep + Glowing Edge Ring + Live Numeric Countdown!)
    if (M.isPiloting()) {
      const bar = document.getElementById('skill-bar');
      if (bar) {
        bar.querySelectorAll('.skill-slot[data-mc-action]').forEach((el) => {
          const act = el.dataset.mcAction;
          const info = resolveActionTimer(act, M, cds);
          const radEl = el.querySelector('.mc-cd-radial');
          const ringEl = el.querySelector('.mc-cd-ring');
          const numEl = el.querySelector('.mc-cd-num');

          const isCooling = info.cd > 0.04;
          const isActive  = info.act > 0.04;
          const wasCooling = !!prevSlotOnCd.get(act);

          if (wasCooling && !isCooling) {
            el.classList.remove('mc-ready-flash');
            void el.offsetWidth;
            el.classList.add('mc-ready-flash');
          }
          prevSlotOnCd.set(act, isCooling);

          if (isCooling) {
            const frac = Math.min(1, Math.max(0, info.cd / Math.max(0.1, info.maxCd)));
            const deg = `${(frac * 360).toFixed(1)}deg`;
            if (radEl)  { radEl.style.setProperty('--cd-deg', deg); radEl.classList.add('on'); }
            if (ringEl) {
              ringEl.style.setProperty('--ring-deg', deg);
              ringEl.style.setProperty('--ring-col', isActive ? '#4ef5b0' : '#ff5277');
              ringEl.classList.add('on');
            }
            if (numEl)  { numEl.textContent = info.cd >= 10 ? `${Math.ceil(info.cd)}` : `${info.cd.toFixed(1)}s`; numEl.classList.add('on'); }
          } else if (isActive) {
            const frac = Math.min(1, Math.max(0, info.act / Math.max(0.1, info.maxAct)));
            const deg = `${(frac * 360).toFixed(1)}deg`;
            if (radEl)  radEl.classList.remove('on');
            if (ringEl) {
              ringEl.style.setProperty('--ring-deg', deg);
              ringEl.style.setProperty('--ring-col', '#4ef5b0');
              ringEl.classList.add('on');
            }
            if (numEl)  { numEl.textContent = `${info.act.toFixed(1)}s`; numEl.classList.add('on'); }
          } else {
            if (radEl)  radEl.classList.remove('on');
            if (ringEl) ringEl.classList.remove('on');
            if (numEl)  { numEl.textContent = ''; numEl.classList.remove('on'); }
          }
        });
      }

      // Live status text line above hotbar
      const skillDescEl = document.getElementById('skill-desc');
      if (skillDescEl) {
        const layout = getActiveLayout() || layouts.get('tier_medium');
        const C = M.getCore(), T = M.getTorso();
        const coreK = (M.keybinds.core || 'r').toUpperCase();
        const torsoK = (M.keybinds.torso || 'e').toUpperCase();
        const ejectK = (M.keybinds.eject || 'x').toUpperCase();
        const bk0 = (M.keybinds.back_0 || 'space').toUpperCase();
        const lsK = (M.keybinds.lshoulder || '1').toUpperCase();
        const rsK = (M.keybinds.rshoulder || '2').toUpperCase();
        const heatTxt = ov
          ? `🔥 过热锁死 ${M.getOverheatTimer().toFixed(1)}s (按 [${coreK}] 急冷)`
          : `🔥热量 ${heatPct}% (${Math.round(M.getHeat())}/${M.getMaxHeat()})`;
        const mobTxt = (cds.flightAlt || 0) > 0.2 ? ` ｜ 🪽飞行高度 ${cds.flightAlt.toFixed(1)}m`
          : cds.isThrusterBoosting ? ` ｜ 🔥矢量超速推进中`
          : cds.isFanSpinningMax ? ` ｜ 🌀涡轮极速散热中`
          : '';
        const droneTxt = cds.droneHunt > 0 ? ` ｜ 📡无人机猎杀 ${cds.droneHunt.toFixed(1)}s` : '';
        skillDescEl.textContent = `🤖 [${layout.badge}] LMB/RMB双臂 · [${lsK}/${rsK}]左右肩 · [${bk0}]后背推进 · [${torsoK}]${T.skillName} · [${coreK}]${C.activeName} · [${ejectK}]弹射 ｜ ${heatTxt}${mobTxt}${droneTxt}`;
      }
    }

    // B) Update Mecha Window Heat Pill + Operate Mode Cards & Telemetry In-Place (ZERO DOM Rebuild!)
    const win = document.getElementById('win-mecha');
    if (win && !win.classList.contains('hidden')) {
      const topHeat = win.querySelector('#mc-top-heat');
      if (topHeat) {
        topHeat.style.color = ov ? '#ff4f70' : '#ffd885';
        topHeat.textContent = ov
          ? `🔥 过热锁死 ${M.getOverheatTimer().toFixed(1)}s`
          : `🔥 热量 ${heatPct}% (${Math.round(M.getHeat())}/${M.getMaxHeat()})`;
      }

      if (uiMode === 'operate') {
        const opHeatTxt = win.querySelector('#mc-op-heat-txt');
        if (opHeatTxt) {
          opHeatTxt.style.color = ov ? '#ff4f70' : '#ffd885';
          opHeatTxt.textContent = `${heatPct}% (${Math.round(M.getHeat())}/${M.getMaxHeat()})`;
        }
        const opHeatBar = win.querySelector('#mc-op-heat-bar');
        if (opHeatBar) {
          opHeatBar.style.width = `${heatPct}%`;
          opHeatBar.style.background = ov ? 'linear-gradient(90deg,#ff3b5c,#ffad42)' : 'linear-gradient(90deg,#56c2ff,#ff852b)';
        }
        const opDrone = win.querySelector('#mc-op-drone-status');
        if (opDrone) {
          const huntDrones = M.getActiveDrones().filter((d) => d.mode === 'hunt').length;
          opDrone.innerHTML = `📡 伺服无人机状态：${huntDrones > 0 ? `<b style="color:#ff7846;">猎杀模式 (${cds.droneHunt.toFixed(1)}s 后返航)</b>` : '<b style="color:#7df2b0;">安全环绕待命 (点背槽出击)</b>'}`;
        }
        const opTorsoCd = win.querySelector('#mc-op-torso-cd');
        if (opTorsoCd) {
          opTorsoCd.textContent = cds.torsoActive > 0.04
            ? ` (激活 ${cds.torsoActive.toFixed(1)}s · CD ${cds.torso.toFixed(1)}s)`
            : cds.torso > 0.04 ? ` (${cds.torso.toFixed(1)}s)` : ' (就绪)';
        }
        const opCoreCd = win.querySelector('#mc-op-core-cd');
        if (opCoreCd) {
          opCoreCd.textContent = cds.core > 0.04 ? ` (${cds.core.toFixed(1)}s)` : ' (就绪)';
        }

        win.querySelectorAll('.mc-slot-card[data-op-action]').forEach((card) => {
          const act = card.dataset.opAction;
          const info = resolveActionTimer(act, M, cds);
          const cdTxt = card.querySelector('.mc-op-cd-txt');
          const actTxt = card.querySelector('.mc-op-act-txt');
          const fill = card.querySelector('.mc-op-bar-fill');

          const isCooling = info.cd > 0.04;
          const isActive  = info.act > 0.04;
          card.classList.toggle('op-cd', isCooling);
          card.classList.toggle('op-ready', !isCooling && !card.classList.contains('empty'));

          if (cdTxt)  cdTxt.textContent  = isCooling ? `⏳ ${info.cd.toFixed(1)}s` : '';
          if (actTxt) actTxt.textContent = isActive  ? `⚡ 激活 ${info.act.toFixed(1)}s` : '';
          if (fill) {
            if (isActive) {
              const pct = Math.min(100, (info.act / Math.max(0.1, info.maxAct)) * 100);
              fill.style.width = `${pct.toFixed(1)}%`;
              fill.style.background = 'linear-gradient(90deg, #4ef5b0, #56f0ff)';
            } else if (isCooling) {
              const pct = Math.min(100, (info.cd / Math.max(0.1, info.maxCd)) * 100);
              fill.style.width = `${pct.toFixed(1)}%`;
              fill.style.background = 'linear-gradient(90deg, #ff3b5c, #ffad42)';
            } else {
              fill.style.width = '0%';
            }
          }
        });
      }
    }
  }

  function update(dt) {
    liveAcc += dt;
    if (liveAcc < 0.05) return; // Smooth 20Hz live radial/linear progress tick!
    liveAcc = 0;
    updateLive();
  }

  const plugin = {
    id: 'mecha-ui',
    layouts,
    registerLayout,
    unregisterLayout,
    getActiveLayout,
    getMode: () => uiMode,
    setMode: (m) => { uiMode = (m === 'operate') ? 'operate' : 'assembly'; bindingAction = null; render(); },
    isBindingKey: () => !!bindingAction,
    render,
    renderHotbar,
    updateLive,
    update,
    init: injectUI,
  };

  WF.MechaUI = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/mecha-ui.js loaded — Per-Tier & Mod-Extensible Mecha Paperdoll (Assembly + Operate Modes) active!');
})();
