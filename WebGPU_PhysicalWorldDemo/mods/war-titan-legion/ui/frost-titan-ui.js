// mods/war-titan-legion/ui/frost-titan-ui.js
// 100% Mod-owned Independent Mecha UI Layout — lives completely inside mods/war-titan-legion/!
// Registered via ctx.registerMechaUiLayout(...) and automatically cleaned up when this Mod is unloaded.
(function () {
  const ModNS = (window.__WF_MOD_WAR_TITAN__ = window.__WF_MOD_WAR_TITAN__ || {});

  ModNS.registerUi = function registerUi(ctx) {
    ctx.registerMechaUiLayout('mod:wtl:frost_titan_ui', {
      title: '极寒冰冕巨蝎泰坦 · 独立冰晶舰桥 (Mod UI)',
      badge: 'MOD CRYO-TITAN · 8 槽',
      accent: '#48f0ff',
      border: 'rgba(72, 240, 255, 0.72)',
      bgGrad: 'linear-gradient(155deg, rgba(8,26,44,0.97), rgba(6,12,24,0.99))',
      backCols: 4,
      customHeaderHtml({ M, tons, heatPct, ov }) {
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 9px;border-radius:7px;background:linear-gradient(90deg, rgba(72,240,255,0.16), rgba(245,185,82,0.12));border:1px solid rgba(72,240,255,0.45);font-size:11px;color:#d6f8ff;">
            <span>❄️ <b>冰晶神经链接激活</b> · 6足巨蝎冰霜履迹在线 · 质量碾压阈值 <b>${tons.toFixed(1)}t</b></span>
            <span style="color:${ov ? '#ff5277' : '#7df2b0'};font-weight:700;">${ov ? '⚠️ 零点炉过热' : `💠 冰核稳定 ${100 - heatPct}%`}</span>
          </div>
        `;
      },
      silhouetteSvg: `<svg viewBox="0 0 180 200" width="100%" height="100%">
        <!-- Triple Glacial Crown Spires -->
        <polygon points="90,8 102,42 78,42" fill="rgba(72,240,255,0.42)" stroke="#e6fbff" stroke-width="1.5"/>
        <polygon points="52,18 64,46 42,46" fill="rgba(72,240,255,0.32)" stroke="#48f0ff" stroke-width="1.4"/>
        <polygon points="128,18 138,46 116,46" fill="rgba(72,240,255,0.32)" stroke="#48f0ff" stroke-width="1.4"/>
        <!-- Hex Frost-Crown Citadel Torso -->
        <polygon points="42,44 138,44 148,108 32,108" fill="rgba(26,74,116,0.48)" stroke="#48f0ff" stroke-width="2.2"/>
        <polygon points="42,44 138,44 130,52 50,52" fill="rgba(245,185,82,0.45)"/>
        <circle cx="90" cy="76" r="19" fill="rgba(72,240,255,0.32)" stroke="#ffffff" stroke-width="2"/>
        <!-- Cryo Scorpion 6 Articulated Legs + Twin Mandibles -->
        <polyline points="48,116 18,136 10,178" fill="none" stroke="#48f0ff" stroke-width="4" stroke-linecap="round"/>
        <polyline points="58,124 34,152 28,186" fill="none" stroke="#6bb8ff" stroke-width="4" stroke-linecap="round"/>
        <polyline points="132,116 162,136 170,178" fill="none" stroke="#48f0ff" stroke-width="4" stroke-linecap="round"/>
        <polyline points="122,124 146,152 152,186" fill="none" stroke="#6bb8ff" stroke-width="4" stroke-linecap="round"/>
        <path d="M68,118 Q54,146 74,162" fill="none" stroke="#ffd859" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M112,118 Q126,146 106,162" fill="none" stroke="#ffd859" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`,
    });
  };
})();
