// plugins/skill-studio.js — Hot-Pluggable Configurable Skill / Element / VFX / Composable Effects Studio!
// Lets users customize skill VFX color, particle preset, impact force, range, attach multiple extra effects,
// add brand-new custom Elements live onto the skill bar, and export JSON for assets/custom/!
(function () {
  const WF = (window.WF = window.WF || {});

  function hexToRgb01(hex) {
    const c = (hex || '#ffffff').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16) || 0xffffff;
    return [+(((n >> 16) & 255) / 255).toFixed(3), +(((n >> 8) & 255) / 255).toFixed(3), +((n & 255) / 255).toFixed(3)];
  }

  function init(host) {
    if (!WF.Skills || document.getElementById('win-studio')) return;

    const style = document.createElement('style');
    style.textContent = `
      .fx-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:4px; }
      .fx-chip {
        display:flex; align-items:center; gap:5px; padding:4px 6px; border-radius:6px;
        background:rgba(20,26,38,0.85); border:1px solid rgba(148,176,214,0.25);
        font-size:11px; color:#d0dff2; cursor:pointer;
      }
      .fx-chip input { accent-color:#56c2ff; }
      #st-export-box { display:none; }
      #st-export-box.show { display:block; }
      #st-export-json {
        width:100%; height:84px; background:rgba(8,12,18,0.95); color:#c8f4ff;
        border:1px solid rgba(86,194,255,0.4); border-radius:7px; padding:6px;
        font-family:monospace; font-size:10.5px; user-select:text; -webkit-user-select:text;
      }
    `;
    document.head.appendChild(style);

    const dock = document.getElementById('dock-right');
    if (!dock) return;

    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-studio';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-studio">
        <span class="win-title">🎨 技能 / 属性 / 特效自定义工坊</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-studio" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body">
        <div class="sub-card">
          <div class="ctrl-label"><span>编辑当前属性特效</span><span id="st-el-name" style="color:var(--gold);">💨 风</span></div>
          <div class="btn-grid-2" style="align-items:center;">
            <label class="ctrl-label" style="margin:0;"><span>特效颜色</span><input type="color" id="st-el-color" value="#7be3ff" style="width:42px;height:22px;border:none;background:none;cursor:pointer;" /></label>
            <select id="st-el-vfx"></select>
          </div>
          <div class="ctrl-row">
            <div class="ctrl-label"><span>当前技能冲击力倍率</span><span id="st-sk-fmul">1.0×</span></div>
            <input type="range" id="st-rng-fmul" min="0.2" max="3.0" step="0.1" value="1.0" />
          </div>
          <div class="ctrl-row">
            <div class="ctrl-label"><span>当前技能基础射程</span><span id="st-sk-range">22 m</span></div>
            <input type="range" id="st-rng-range" min="10" max="42" step="1" value="22" />
          </div>
        </div>

        <div class="sub-card">
          <div class="ctrl-label"><span>附加组合效果 (实时附加到当前属性！)</span></div>
          <div class="fx-grid" id="st-fx-grid"></div>
        </div>

        <div class="sub-card">
          <div class="ctrl-label"><span>✨ 一键新增自定义属性到技能栏</span></div>
          <div class="btn-grid-3">
            <button class="btn" data-add-el="void">🌌 +虚空</button>
            <button class="btn nature" data-add-el="poison">☠️ +剧毒</button>
            <button class="btn" data-add-el="holy" style="color:#ffe484;border-color:rgba(255,228,132,0.45);">✨ +圣光</button>
          </div>
          <div class="btn-grid-2" style="margin-top:3px;">
            <button class="btn active" id="st-btn-export">📤 导出自定义 JSON</button>
            <button class="btn" id="st-btn-sync">🔄 同步当前选中</button>
          </div>
          <div id="st-export-box">
            <textarea id="st-export-json" readonly></textarea>
          </div>
        </div>
      </div>
    `;
    dock.appendChild(win);
    host.registerConsoleWin?.('win-studio', '🎨 工坊');

    const selVfx = win.querySelector('#st-el-vfx');
    for (const vp of WF.Skills.vfxPresets) {
      const o = document.createElement('option');
      o.value = vp.cKind;
      o.textContent = vp.name;
      selVfx.appendChild(o);
    }

    const fxGrid = win.querySelector('#st-fx-grid');
    for (const def of WF.Skills.extraEffectDefs) {
      const lbl = document.createElement('label');
      lbl.className = 'fx-chip';
      lbl.title = def.desc;
      lbl.innerHTML = `<input type="checkbox" data-fx-id="${def.id}" /><span>${def.name}</span>`;
      fxGrid.appendChild(lbl);
    }

    const getCur = () => {
      const sIdx = host.getActiveSkillIdx ? host.getActiveSkillIdx() : 0;
      const eIdx = host.getActiveElemIdx ? host.getActiveElemIdx() : 0;
      return {
        sk: WF.Skills.list[sIdx] || WF.Skills.list[0],
        el: WF.Skills.elements[eIdx] || WF.Skills.elements[0],
      };
    };

    const syncUI = () => {
      const { sk, el } = getCur();
      if (!sk || !el) return;
      win.querySelector('#st-el-name').textContent = `${el.icon} ${el.name} · ${sk.icon} ${sk.name}`;
      win.querySelector('#st-el-color').value = el.color || '#7be3ff';
      selVfx.value = String(el.cKind ?? 0);
      const fm = sk.forceMul || 1.0;
      win.querySelector('#st-rng-fmul').value = fm;
      win.querySelector('#st-sk-fmul').textContent = `${fm.toFixed(1)}×`;
      const br = sk.baseRange || 22;
      win.querySelector('#st-rng-range').value = br;
      win.querySelector('#st-sk-range').textContent = `${br} m`;
      const curFx = new Set(el.extraEffects || []);
      fxGrid.querySelectorAll('input[data-fx-id]').forEach((cb) => {
        cb.checked = curFx.has(cb.dataset.fxId);
      });
    };

    win.querySelector('#st-el-color').addEventListener('input', (e) => {
      const { el } = getCur();
      el.color = e.target.value;
      el.rgb = hexToRgb01(e.target.value);
      WF.EventBus.emit('skills:updated');
    });
    selVfx.addEventListener('change', () => {
      const { el } = getCur();
      el.cKind = +selVfx.value;
      WF.EventBus.emit('skills:updated');
    });
    win.querySelector('#st-rng-fmul').addEventListener('input', (e) => {
      const { sk } = getCur();
      sk.forceMul = +e.target.value;
      win.querySelector('#st-sk-fmul').textContent = `${sk.forceMul.toFixed(1)}×`;
    });
    win.querySelector('#st-rng-range').addEventListener('input', (e) => {
      const { sk } = getCur();
      sk.baseRange = +e.target.value;
      win.querySelector('#st-sk-range').textContent = `${sk.baseRange} m`;
    });
    fxGrid.addEventListener('change', () => {
      const { el } = getCur();
      const chosen = [];
      fxGrid.querySelectorAll('input[data-fx-id]:checked').forEach((cb) => chosen.push(cb.dataset.fxId));
      el.extraEffects = chosen;
      host.showToast(`${el.icon} ${el.name} 已挂载 ${chosen.length} 项附加效果`);
    });

    const PRESET_NEW_ELEMENTS = {
      void: {
        key: 'V', id: 'void', name: '虚空', icon: '🌌', color: '#a855f7', rgb: [0.66, 0.33, 0.97],
        windMul: 1.15, heat: 0, frost: 0, snow: 0, cKind: 4, forceMul: 1.35,
        extraEffects: ['gravity_pull', 'corpse_blast'],
        desc: '自定义属性：奇点牵引 + 尸爆震飞，配合任意技能卷飞敌群！',
        downpourName: { icon: '🌌', name: '虚空坍缩雨', desc: '降下虚空重力坍缩与尸爆冲击(无风力)' },
      },
      poison: {
        key: 'P', id: 'poison', name: '剧毒', icon: '☠️', color: '#4ade80', rgb: [0.29, 0.87, 0.50],
        windMul: 1.0, heat: 0, frost: 0, snow: 0, cKind: 3, forceMul: 1.1,
        extraEffects: ['corpse_blast', 'mini_tornado'],
        desc: '自定义属性：毒雾龙卷 + 剧毒尸爆！',
        downpourName: { icon: '☠️', name: '腐蚀酸雨', desc: '区域毒雾蔓延并伴随尸爆震击(无风力)' },
      },
      holy: {
        key: 'L', id: 'holy', name: '圣光', icon: '✨', color: '#fde047', rgb: [0.99, 0.88, 0.28],
        windMul: 1.2, heat: 2.5, frost: 0, snow: 0, cKind: 10, forceMul: 1.5,
        extraEffects: ['sky_bolt', 'nature_regrow'],
        desc: '自定义属性：天罚圣雷直劈 + 复苏焦土植被！',
        downpourName: { icon: '✨', name: '圣光天罚', desc: '降下裁决圣光与天雷，同时净化复苏焦土(无风力)' },
      },
    };

    win.querySelectorAll('[data-add-el]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const def = PRESET_NEW_ELEMENTS[btn.dataset.addEl];
        if (!def) return;
        WF.Skills.registerElement({ ...def, extraEffects: def.extraEffects.slice() });
        host.showToast(`✨ 已新增自定义属性【${def.icon} ${def.name}】至底部技能栏！`);
        syncUI();
      });
    });

    win.querySelector('#st-btn-sync').addEventListener('click', syncUI);
    win.querySelector('#st-btn-export').addEventListener('click', () => {
      const { sk, el } = getCur();
      const box = win.querySelector('#st-export-box');
      const ta = win.querySelector('#st-export-json');
      ta.value = JSON.stringify({ elements: [el], skills: [sk] }, null, 2);
      box.classList.add('show');
      ta.select();
      host.showToast('📤 已生成当前技能/属性配置 JSON，可直接放入 assets/custom/！');
    });

    WF.EventBus.on('skills:updated', syncUI);
    syncUI();
  }

  WF.SkillStudio = { init };
  console.info('[HotPlug] plugins/skill-studio.js loaded — Live Skill/Element/VFX/Effects Studio active!');
})();
