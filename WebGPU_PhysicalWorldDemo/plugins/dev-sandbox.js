// ============================================================================
// plugins/dev-sandbox.js — Isolated Legacy Wind-Tunnel & Sandbox Debug Suite
// Moves all early-Demo developer/sandbox tools (Wind Grid, Skill Sliders,
// Character Raw Sliders, 3D Test Objects + Drag [T], Vegetation Brush [E/R],
// Legacy Skill-Studio) OUT of the clean core ARPG gameplay bar into an opt-in
// Dev Sandbox mode toggled via [F1], `?dev=1`, or the compact `🛠️ 沙盒` toggle.
// ============================================================================
(function () {
  const WF = (window.WF = window.WF || {});

  let enabled = false;
  let legacyLoaded = false;
  let _host = null;

  function applyState() {
    document.body.classList.toggle('dev-sandbox', enabled);
    const btn = document.getElementById('btn-dev-sandbox');
    if (btn) {
      btn.classList.toggle('active', enabled);
      btn.textContent = enabled ? '🛠️ 沙盒:开' : '🛠️ 沙盒';
    }
    if (!enabled) {
      // Close any open legacy dev popovers when leaving sandbox mode
      for (const id of ['win-wind', 'win-skill', 'win-hero', 'win-objects', 'win-veg', 'win-studio']) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
        document.querySelector(`[data-win-toggle="${id}"]`)?.classList.remove('active');
      }
      // Return from legacy brush/drag modes to normal skill combat mode
      const activeMode = document.querySelector('#mode-bar .mode-btn.active')?.dataset?.mode;
      if (activeMode === 'add' || activeMode === 'remove' || activeMode === 'drag') {
        document.querySelector('#mode-bar .mode-btn[data-mode="skill"]')?.click();
      }
    }
    WF.EventBus?.emit('devSandbox:changed', { enabled });
  }

  function setEnabled(val, silent = false) {
    enabled = !!val;
    applyState();
    if (!silent) {
      _host?.showToast?.(enabled
        ? '🛠️ 开发者沙盒模式已开启（已显示风场/调参/物件拖拽/种树笔刷，按 F1 关闭）'
        : '🎮 已返回纯净 ARPG 游玩界面（E/R/T 沙盒笔刷已隐藏，按 F1 可随时呼出）');
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled, false);
  }

  function loadLegacySkillStudio() {
    if (legacyLoaded || document.getElementById('win-studio')) {
      _host?.openConsole?.('win-studio');
      return;
    }
    legacyLoaded = true;
    const s = document.createElement('script');
    s.src = 'plugins/legacy/skill-studio.js';
    s.onload = () => {
      WF.SkillStudio?.init?.(_host);
      // Tag its dynamically registered button as dev-only
      document.querySelector('[data-win-toggle="win-studio"]')?.classList.add('dev-only');
      _host?.openConsole?.('win-studio');
    };
    document.head.appendChild(s);
  }

  function injectWorldWeatherShortcuts() {
    const worldBody = document.querySelector('#win-world .win-body');
    if (!worldBody || document.getElementById('world-weather-quick')) return;
    const box = document.createElement('div');
    box.id = 'world-weather-quick';
    box.className = 'sub-card';
    box.style.marginTop = '4px';
    box.innerHTML = `
      <div class="ctrl-label"><span>🌦️ 快捷天气切换</span><span style="font-size:10px;color:#8bb4e6;">雨雪可令机甲 1.8× 加速冷却</span></div>
      <div class="btn-grid-5">
        <button class="btn" data-q-weather="0">☀️晴朗</button>
        <button class="btn ice" data-q-weather="1">🌧️降雨</button>
        <button class="btn ice" data-q-weather="2">❄️暴雪</button>
        <button class="btn" data-q-weather="5" style="color:#d8b4fe;border-color:rgba(192,132,252,0.45);">⛈️雷暴</button>
        <button class="btn fire" data-q-weather="4">🏜️沙暴</button>
      </div>
    `;
    worldBody.appendChild(box);
    box.querySelectorAll('[data-q-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wId = btn.dataset.qWeather;
        // Delegate cleanly to existing weather selector button in #win-wind
        const target = document.querySelector(`#win-wind [data-weather="${wId}"]`);
        if (target) target.click();
      });
    });
  }

  function init(host) {
    _host = host;

    // Inject CSS hiding all .dev-only controls unless body.dev-sandbox is active
    if (!document.getElementById('dev-sandbox-style')) {
      const st = document.createElement('style');
      st.id = 'dev-sandbox-style';
      st.textContent = `
        body:not(.dev-sandbox) .dev-only { display: none !important; }
        body.dev-sandbox #btn-dev-sandbox {
          background: rgba(245, 185, 82, 0.24);
          border-color: rgba(245, 185, 82, 0.72);
          color: #ffe8a8;
        }
      `;
      document.head.appendChild(st);
    }

    // Add compact Dev Sandbox toggle button to mode bar
    const modeBar = document.getElementById('mode-bar');
    if (modeBar && !document.getElementById('btn-dev-sandbox')) {
      const btn = document.createElement('button');
      btn.id = 'btn-dev-sandbox';
      btn.className = 'toggle-chip';
      btn.title = '切换开发者沙盒调试工具（风场/法术微调/物件/种树笔刷，热键 F1）';
      btn.textContent = '🛠️ 沙盒';
      btn.addEventListener('click', toggle);
      modeBar.appendChild(btn);
    }

    // Add optional legacy skill-studio loader button inside #win-skill when in dev mode
    const skillBody = document.querySelector('#win-skill .win-body');
    if (skillBody && !document.getElementById('btn-load-legacy-studio')) {
      const b = document.createElement('button');
      b.id = 'btn-load-legacy-studio';
      b.className = 'btn';
      b.style.marginTop = '4px';
      b.textContent = '🎨 加载旧版技能工坊 (Legacy)';
      b.addEventListener('click', loadLegacySkillStudio);
      skillBody.appendChild(b);
    }

    injectWorldWeatherShortcuts();

    window.addEventListener('keydown', (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        toggle();
      }
    });

    // Respect ?dev=1 URL parameter for automated sandbox/Mod Studio previews
    const params = new URLSearchParams(window.location.search);
    setEnabled(params.get('dev') === '1', true);
  }

  const plugin = {
    id: 'dev-sandbox',
    isEnabled: () => enabled,
    setEnabled,
    toggle,
    loadLegacySkillStudio,
    init,
  };

  WF.DevSandbox = plugin;
  WF.Registry?.registerPlugin(plugin);
})();
