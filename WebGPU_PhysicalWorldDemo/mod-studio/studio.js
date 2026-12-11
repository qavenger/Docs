// mod-studio/studio.js — Standalone Visual Mod Forge Studio IDE Controller
// Works 100% offline (file:// + BroadcastChannel) AND online with mod-studio/bridge-server.mjs (REST + SSE)!
(function () {
  const ModAPI = window.WF?.ModAPI;
  if (!ModAPI) {
    document.body.innerHTML = '<pre style="color:#ff8ea3;padding:24px;">错误：未找到 core/mod-api.js</pre>';
    return;
  }

  const caps = ModAPI.getCapabilities();
  const bridge = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('wf-mod-bridge') : null;
  let gameConnected = false;
  let serverBridgeOnline = false;
  let diskMods = [];
  let activeTab = 'meta';

  // Live Working Mod Pack (Single Source of Truth)
  let pack = {
    protocol: ModAPI.PROTOCOL_VERSION,
    modId: 'my_custom_forge_mod',
    modName: '⚡ 我的自制工坊模组',
    version: '1.0.0',
    author: 'Pilot',
    description: '由 Mod Forge Studio 可视化生成，支持一键热推入 WebGPU 3D 沙盒或交给 Cindy 继续协同扩展！',
    ops: [
      {
        op: 'registerVfxChain',
        data: {
          id: 'mod:studio:solar_barrage',
          name: '日耀追踪导弹链',
          steps: [
            { kind: 'shockwave', delay: 0, radius: 8.5, dmgScale: 2.2, force: 22000, rgb: [1.0, 0.52, 0.14] },
            { kind: 'vlsMissile', delay: 0.16, radius: 6.0, dmgScale: 2.8, force: 24000, rgb: [1.0, 0.72, 0.22] },
          ],
        },
      },
      {
        op: 'registerMechaPart',
        slot: 'torso',
        data: {
          id: 'mod_studio_aegis_titan',
          name: '🛡️ 苍穹神盾重躯 (Studio自制·6槽)',
          tier: '重型',
          meshTorsoId: 'juggernaut',
          scaleMul: 2.15,
          slots: 6,
          mass: 4.0,
          shield: 1680,
          spdMul: 0.90,
          dmgMul: 1.46,
          rangeMul: 1.35,
          blastMul: 1.38,
          heatCapMul: 1.50,
          coolMul: 1.18,
          skillId: 'dome_barrier',
          skillIcon: '🛡️',
          skillName: '苍穹绝对穹顶',
          skillDur: 5.5,
          skillCd: 11.0,
          skillCol: '#56f0ff',
          desc: '[Mod Studio 作品] 高护盾重型龟甲躯干，自带绝对穹顶力场',
        },
      },
    ],
  };

  // Draft States for Visual Forms
  const drafts = {
    item: {
      id: 'mod_wpn_nova_blade', name: '🌟 新星裂空巨剑', slot: 'mainhand', rarity: 'legendary',
      weaponKey: 'sword', vfxAura: 'inferno_rings', sockets: 3, dmgMul: 0.36, forceMul: 0.25, moveSpeedMul: 0.08,
      desc: '可视化创建的传说巨剑，附带烈焰光环与高破甲冲击',
    },
    mecha: {
      slot: 'frame', id: 'mod_frame_phantom_l', name: '🦴 L·幻影突击骨架 (11.5m)',
      scaleClass: 'L', topology: 'humanoid', heightMeters: 11.5, scaleMul: 2.86, backSlots: 6,
      baseTon: 8.8, baseMW: 68, gantryReq: 3,
      massRatio: 0.45, spBase: 620, shellStyle: 'valkyrie',
      maxTons: 42, maxMW: 360, heatMax: 150, coolRate: 26,
      meshTorsoId: 'valkyrie', slots: 4, mass: 2.2, thrustTons: 45, shield: 760,
      spdMul: 1.05, dmgMul: 1.38, rangeMul: 1.26, blastMul: 1.24, heatCapMul: 1.25, coolMul: 1.18,
      skillId: 'afterburner', skillName: '极速音爆加力', skillDur: 4.0, skillCd: 10.0,
      handRule: 'universal', holdMode: 'channel', power: 68, heat: 12,
      desc: '[Mecha 2.0 Mod 部件] 可直接热推入 3D 机甲工厂台架即时试车！',
    },
    vfx: {
      id: 'mod:studio:custom_chain',
      name: '自定义多段复合特效链',
      steps: [
        { kind: 'shockwave', delay: 0.0, radius: 9.0, dmgScale: 2.2, force: 22000, hex: '#ff7828' },
        { kind: 'vlsMissile', delay: 0.15, radius: 6.2, dmgScale: 2.6, force: 20000, hex: '#ffd859' },
        { kind: 'orbitalBeacon', delay: 0.35, radius: 10.0, dmgScale: 4.0, force: 38000, hex: '#56f0ff' },
      ],
    },
    charBase: { moveSpeed: 10.5, castMovePenalty: 0.5, weaponChargePenalty: 0.35 },
  };

  const TABS = [
    { id: 'meta',  icon: '📦', label: '包元数据 & 磁盘库' },
    { id: 'item',  icon: '⚔️', label: '装备 & 词条工坊' },
    { id: 'mecha', icon: '🤖', label: '机甲部件工坊' },
    { id: 'vfx',   icon: '💥', label: 'VFX 特效链编排' },
    { id: 'char',  icon: '🏃', label: '角色物理调参' },
    { id: 'json',  icon: '🔬', label: 'AI Ops 源码终端' },
  ];

  let toastTimer = 0;
  function showToast(msg) {
    const el = document.getElementById('ms-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return [1.0, 0.55, 0.2];
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // ---- BroadcastChannel RPC Helper ----
  let reqSeq = 1;
  const pendingReqs = new Map();
  if (bridge) {
    bridge.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.replyTo && pendingReqs.has(msg.replyTo)) {
        const { resolve, timer } = pendingReqs.get(msg.replyTo);
        clearTimeout(timer);
        pendingReqs.delete(msg.replyTo);
        resolve(msg);
      }
    };
  }
  function sendBridge(type, payload = {}, timeoutMs = 900) {
    if (!bridge) return Promise.resolve({ ok: false, error: '浏览器不支持 BroadcastChannel' });
    return new Promise((resolve) => {
      const reqId = `ms_${Date.now()}_${reqSeq++}`;
      const timer = setTimeout(() => {
        pendingReqs.delete(reqId);
        resolve({ ok: false, timeout: true });
      }, timeoutMs);
      pendingReqs.set(reqId, { resolve, timer });
      bridge.postMessage({ type, reqId, ...payload });
    });
  }

  async function probeBridges() {
    const pingRes = await sendBridge('wf-mod:ping');
    gameConnected = !!pingRes.ok;

    serverBridgeOnline = false;
    diskMods = [];
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try {
        const r = await fetch('/api/bridge-ping', { cache: 'no-store' });
        if (r.ok) {
          serverBridgeOnline = true;
          const mr = await fetch('/api/mods', { cache: 'no-store' });
          if (mr.ok) {
            const md = await mr.json();
            diskMods = md.mods || [];
          }
        }
      } catch (_) {}
    }
    renderBridgeStatus();
    if (activeTab === 'meta') renderEditor();
  }

  function renderBridgeStatus() {
    const pill = document.getElementById('ms-bridge-pill');
    const info = document.getElementById('ms-bridge-info');
    if (gameConnected || serverBridgeOnline) {
      pill.textContent = gameConnected ? '🟢 已直连 3D 主游戏' : '🟡 已连 Bridge Server';
      pill.style.color = gameConnected ? '#4ef5b0' : '#ffd859';
    } else {
      pill.textContent = '⚪ 离线独立模式';
      pill.style.color = '#9eb7d8';
    }
    info.innerHTML = `
      • <b>BroadcastChannel</b>：${gameConnected ? '<span style="color:#4ef5b0;">已连接运行中的 WebGPU 3D 主游戏标签页！</span>' : '<span style="color:#9eb7d8;">未检测到同源游戏页（点右上「🎮 打开 3D 游戏」即可秒连）</span>'}<br/>
      • <b>本地 Bridge Server</b>：${serverBridgeOnline ? `<span style="color:#4ef5b0;">在线（发现 ${diskMods.length} 个磁盘 Mod · 支持 SSE 热推）</span>` : '<span style="color:#9eb7d8;">未启动（运行 <code>node mod-studio/bridge-server.mjs</code> 解锁自动落盘）</span>'}
    `;
  }

  // ---- Static Validation & 60 FPS Budget Audit ----
  function renderValidationAndPreview() {
    const ops = ModAPI.packToOps(pack);
    const val = ModAPI.validateOps(ops);
    const ev = ModAPI.evaluateMod(pack);

    const badge = document.getElementById('ms-val-badge');
    badge.textContent = val.ok ? '✅ PASS (60 FPS 安全)' : `❌ ${val.errors.length} 处错误`;
    badge.style.color = val.ok ? '#4ef5b0' : '#ff5f7a';

    const reportEl = document.getElementById('ms-val-report');
    const errHtml = val.errors.length
      ? `<div style="color:#ff8ea3;margin-top:4px;">${val.errors.map((e) => `• <code>${e.path}</code>: ${e.message}`).join('<br/>')}</div>`
      : `<div style="color:#7df2b0;margin-top:4px;">• 全部 ${ops.length} 条指令静态 Schema 校验通过，零非法字段、零 eval！</div>`;
    const warnHtml = val.warnings.length
      ? `<div style="color:#ffd885;margin-top:4px;">${val.warnings.map((w) => `⚠️ ${w.message}`).join('<br/>')}</div>`
      : '';
    reportEl.innerHTML = `
      <div>• 指令数：<b>${ops.length}</b> / ${ModAPI.SAFETY_BUDGETS.maxOpsPerPack} ｜ 粒子估算：<b>${val.budgetReport.estParticleBudget}</b></div>
      <div>• 预计伤害评分：<b>${ev.avgPowerScore}</b> ｜ 帧率预算：<b>${val.budgetReport.within60FpsBudget ? '✅ 60 FPS 充裕' : '⚠️ 偏高'}</b></div>
      ${errHtml}${warnHtml}
    `;

    // Render Context-Aware Live Visual Preview SVG
    const svg = document.getElementById('ms-preview-svg');
    if (activeTab === 'vfx') {
      const steps = drafts.vfx.steps || [];
      let nodes = `<line x1="24" y1="95" x2="286" y2="95" stroke="#364a6c" stroke-width="2" stroke-dasharray="5 4"/>`;
      steps.forEach((st, i) => {
        const x = 44 + i * Math.min(82, 220 / Math.max(1, steps.length));
        const r = Math.min(26, Math.max(10, (st.radius || 6) * 2.1));
        nodes += `
          <circle cx="${x}" cy="95" r="${r}" fill="${st.hex}33" stroke="${st.hex}" stroke-width="2"/>
          <circle cx="${x}" cy="95" r="4" fill="#fff"/>
          <text x="${x}" y="42" fill="${st.hex}" font-size="9.5" font-weight="700" text-anchor="middle">${st.kind}</text>
          <text x="${x}" y="138" fill="#cfe2fb" font-size="8.5" text-anchor="middle">+${Number(st.delay || 0).toFixed(2)}s · ${st.radius}m</text>
        `;
      });
      svg.innerHTML = `${nodes}<text x="155" y="160" fill="#8da2bd" font-size="9" text-anchor="middle">VFX 特效链时间轴实时预览 (${steps.length} 步)</text>`;
    } else if (activeTab === 'mecha') {
      const m = drafts.mecha;
      const sc = Number(m.scaleMul || 1.45);
      const h = Math.min(110, 32 + sc * 26);
      const w = Math.min(96, 30 + sc * 22);
      const col = m.slot === 'torso' ? '#56f0ff' : m.slot === 'shoulder' ? '#ffd859' : '#ff852b';
      svg.innerHTML = `
        <line x1="20" y1="145" x2="290" y2="145" stroke="#394e70" stroke-width="2.5"/>
        <rect x="${155 - w / 2}" y="${145 - h}" width="${w}" height="${h * 0.62}" rx="8" fill="rgba(26,38,60,0.85)" stroke="${col}" stroke-width="2.4"/>
        <rect x="${155 - w * 0.34}" y="${145 - h * 0.38}" width="${w * 0.24}" height="${h * 0.38}" rx="3" fill="#2d3e5a"/>
        <rect x="${155 + w * 0.10}" y="${145 - h * 0.38}" width="${w * 0.24}" height="${h * 0.38}" rx="3" fill="#2d3e5a"/>
        <text x="155" y="24" fill="${col}" font-size="10.5" font-weight="700" text-anchor="middle">${m.name}</text>
        <text x="155" y="162" fill="#9eb7d8" font-size="9" text-anchor="middle">部位: ${m.slot} · 缩放 ${sc.toFixed(2)}× · 质量 ${m.mass}t · 槽位 ${m.slots}</text>
      `;
    } else {
      const it = drafts.item;
      const rarCol = { common: '#cfd8e3', magic: '#56b4ff', rare: '#ffd147', legendary: '#ff852b', mythic: '#ff3b5c' }[it.rarity] || '#ffd147';
      svg.innerHTML = `
        <circle cx="155" cy="84" r="52" fill="${rarCol}1a" stroke="${rarCol}" stroke-width="2" stroke-dasharray="6 4"/>
        <polygon points="155,28 168,94 155,126 142,94" fill="${rarCol}" stroke="#fff" stroke-width="1.4"/>
        <rect x="135" y="92" width="40" height="8" rx="3" fill="#ffd859"/>
        <text x="155" y="150" fill="${rarCol}" font-size="10.5" font-weight="700" text-anchor="middle">${it.name} [${it.rarity.toUpperCase()}]</text>
        <text x="155" y="164" fill="#9eb7d8" font-size="8.5" text-anchor="middle">包内共 ${pack.ops.length} 条声明式 Ops · 安全热重载</text>
      `;
    }
  }

  function renderNavAndOps() {
    const nav = document.getElementById('ms-nav');
    nav.innerHTML = '';
    TABS.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-nav-btn' + (activeTab === t.id ? ' active' : '');
      b.innerHTML = `<span>${t.icon} ${t.label}</span>`;
      b.onclick = () => { activeTab = t.id; renderAll(); };
      nav.appendChild(b);
    });

    document.getElementById('ms-ops-count').textContent = `${pack.ops.length} 条`;
    const list = document.getElementById('ms-ops-list');
    list.innerHTML = '';
    if (pack.ops.length === 0) {
      list.innerHTML = '<div style="font-size:11px;color:#8da2bd;text-align:center;padding:12px;">暂无指令，请在中间工作台添加！</div>';
    } else {
      pack.ops.forEach((op, idx) => {
        const d = op.data || {};
        const row = document.createElement('div');
        row.className = 'ms-op-item';
        row.innerHTML = `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><b>${op.op}</b> · ${d.name || d.id || op.slot || '#' + (idx + 1)}</span><button type="button" title="移除此条指令">×</button>`;
        row.querySelector('button').onclick = () => {
          pack.ops.splice(idx, 1);
          renderAll();
        };
        list.appendChild(row);
      });
    }
  }

  function renderEditor() {
    const pane = document.getElementById('ms-editor-pane');
    if (activeTab === 'meta') {
      const diskHtml = diskMods.length
        ? diskMods.map((m, i) => `
            <div class="ms-op-item">
              <span style="min-width:0;"><b>${m.modName}</b> <code style="font-size:10px;">${m.file}</code> (${m.opsCount || 0} ops ${m.valid ? '✅' : '❌'})</span>
              <button type="button" data-load-disk="${i}" style="color:#4ef5b0;font-size:11px;">载入编辑</button>
            </div>
          `).join('')
        : '<div style="font-size:11px;color:#8da2bd;">未连 Bridge Server 或 <code>assets/custom/mods/</code> 为空。运行 <code>node mod-studio/bridge-server.mjs</code> 即可双向读写磁盘库。</div>';

      pane.innerHTML = `
        <div class="ms-col-title"><span>📦 Mod 包元数据 &amp; 单一真相磁盘库</span></div>
        <div class="ms-form-grid">
          <label class="ms-field"><span>Mod ID（文件名与卸载主键）</span><input type="text" id="f-mod-id" value="${pack.modId}" /></label>
          <label class="ms-field"><span>版本号</span><input type="text" id="f-mod-ver" value="${pack.version}" /></label>
          <label class="ms-field full"><span>Mod 显示名称</span><input type="text" id="f-mod-name" value="${pack.modName}" /></label>
          <label class="ms-field full"><span>描述说明</span><textarea id="f-mod-desc" style="min-height:66px;">${pack.description || ''}</textarea></label>
        </div>
        <div class="ms-col-title" style="margin-top:6px;"><span>💾 磁盘 Mod 库（assets/custom/mods/ · Cindy 与 IDE 共享同一份文件）</span></div>
        <div style="display:flex;flex-direction:column;gap:5px;">${diskHtml}</div>
      `;
      pane.querySelector('#f-mod-id').oninput = (e) => { pack.modId = e.target.value.trim(); renderValidationAndPreview(); };
      pane.querySelector('#f-mod-ver').oninput = (e) => { pack.version = e.target.value.trim(); };
      pane.querySelector('#f-mod-name').oninput = (e) => { pack.modName = e.target.value; };
      pane.querySelector('#f-mod-desc').oninput = (e) => { pack.description = e.target.value; };
      pane.querySelectorAll('[data-load-disk]').forEach((b) => {
        b.onclick = () => {
          const entry = diskMods[parseInt(b.dataset.loadDisk, 10)];
          if (entry?.pack) {
            pack = JSON.parse(JSON.stringify(entry.pack));
            if (!Array.isArray(pack.ops)) pack.ops = ModAPI.packToOps(pack);
            showToast(`📂 已载入磁盘 Mod：${entry.file}`);
            renderAll();
          }
        };
      });
    } else if (activeTab === 'item') {
      const it = drafts.item;
      const opt = (arr, cur) => arr.map((v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${v}</option>`).join('');
      pane.innerHTML = `
        <div class="ms-col-title"><span>⚔️ 装备 &amp; 词条可视化编辑器</span></div>
        <div class="ms-form-grid">
          <label class="ms-field"><span>装备 ID</span><input type="text" id="fi-id" value="${it.id}" /></label>
          <label class="ms-field"><span>装备名称</span><input type="text" id="fi-name" value="${it.name}" /></label>
          <label class="ms-field"><span>装备部位</span><select id="fi-slot">${opt(caps.equipment.slots, it.slot)}</select></label>
          <label class="ms-field"><span>品质稀有度</span><select id="fi-rar">${opt(caps.equipment.rarities, it.rarity)}</select></label>
          <label class="ms-field"><span>武器网格模型</span><select id="fi-wpn">${opt(caps.equipment.weaponKeys, it.weaponKey)}</select></label>
          <label class="ms-field"><span>3D 被动光环</span><select id="fi-aura">${opt(caps.equipment.vfxAuras, it.vfxAura)}</select></label>
          <label class="ms-field"><span>伤害倍率 (+${Math.round(it.dmgMul * 100)}%)</span><input type="range" id="fi-dmg" min="0" max="1.2" step="0.02" value="${it.dmgMul}" /></label>
          <label class="ms-field"><span>冲击力倍率 (+${Math.round(it.forceMul * 100)}%)</span><input type="range" id="fi-frc" min="0" max="1.2" step="0.02" value="${it.forceMul}" /></label>
          <label class="ms-field full"><span>装备描述</span><input type="text" id="fi-desc" value="${it.desc}" /></label>
        </div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button type="button" class="ms-btn primary" id="btn-add-item">➕ 添加至 Mod 指令栈 (upsertItem + grantItem)</button>
        </div>
      `;
      const bind = (id, key, num = false) => {
        pane.querySelector(id).oninput = (e) => { it[key] = num ? parseFloat(e.target.value) : e.target.value; renderValidationAndPreview(); };
      };
      bind('#fi-id', 'id'); bind('#fi-name', 'name'); bind('#fi-slot', 'slot'); bind('#fi-rar', 'rarity');
      bind('#fi-wpn', 'weaponKey'); bind('#fi-aura', 'vfxAura'); bind('#fi-dmg', 'dmgMul', true); bind('#fi-frc', 'forceMul', true); bind('#fi-desc', 'desc');
      pane.querySelector('#btn-add-item').onclick = () => {
        const cleanItem = {
          id: it.id, name: it.name, slot: it.slot, rarity: it.rarity,
          weaponKey: it.slot === 'mainhand' ? it.weaponKey : undefined,
          vfxAura: it.vfxAura === 'none' ? undefined : it.vfxAura,
          sockets: 3,
          stats: { dmgMul: it.dmgMul, forceMul: it.forceMul, moveSpeedMul: it.moveSpeedMul },
          desc: it.desc,
        };
        pack.ops.push({ op: 'upsertItem', data: cleanItem });
        pack.ops.push({ op: 'grantItem', data: { id: it.id } });
        showToast(`✅ 已添加装备【${it.name}】到当前 Mod！`);
        renderAll();
      };
    } else if (activeTab === 'mecha') {
      const m = drafts.mecha;
      const opt = (arr, cur) => (arr || []).map((v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${v}</option>`).join('');
      const topologies = caps.mecha.topologies || ['humanoid', 'tank', 'carrier'];
      const scales = caps.mecha.scaleClasses || ['S', 'M', 'L', 'XL'];
      pane.innerHTML = `
        <div class="ms-col-title"><span>🤖 机甲 2.0 四层部件工坊（骨架 / 装甲 / 引擎 / 底盘 / 肩部 / 臂载 / 背部）</span></div>
        <div class="ms-form-grid">
          <label class="ms-field"><span>机甲 2.0 部件层级 (Slot)</span><select id="fm-slot">${opt(caps.mecha.slots, m.slot)}</select></label>
          <label class="ms-field"><span>部件 ID</span><input type="text" id="fm-id" value="${m.id}" /></label>
          <label class="ms-field full"><span>部件名称</span><input type="text" id="fm-name" value="${m.name}" /></label>
          <label class="ms-field"><span>骨架规模 (S/M/L/XL)</span><select id="fm-scls">${opt(scales, m.scaleClass)}</select></label>
          <label class="ms-field"><span>骨架拓扑 (挂点规则)</span><select id="fm-topo">${opt(topologies, m.topology)}</select></label>
          <label class="ms-field"><span>装甲外观外壳 (Shell)</span><select id="fm-mesh">${opt(caps.mecha.torsoMeshIds, m.shellStyle || m.meshTorsoId)}</select></label>
          <label class="ms-field"><span>装甲战术技 [E]</span><select id="fm-skill">${opt(caps.mecha.torsoSkillIds, m.skillId)}</select></label>
          <label class="ms-field"><span>体型缩放 (${Number(m.scaleMul).toFixed(2)}× ≈ ${(Number(m.scaleMul) * 4.02).toFixed(1)}m)</span><input type="range" id="fm-sc" min="0.8" max="5.0" step="0.05" value="${m.scaleMul}" /></label>
          <label class="ms-field"><span>基准吨位 / 引擎载重 (${m.slot === 'engine' || m.slot === 'core' ? `${m.maxTons}t` : `${Number(m.baseTon || m.mass).toFixed(1)}t`})</span><input type="range" id="fm-mass" min="0.4" max="96" step="0.4" value="${m.slot === 'engine' || m.slot === 'core' ? m.maxTons : (m.baseTon || m.mass)}" /></label>
          <label class="ms-field"><span>威力倍率 (×${Number(m.dmgMul).toFixed(2)})</span><input type="range" id="fm-dmg" min="0.6" max="2.6" step="0.05" value="${m.dmgMul}" /></label>
          <label class="ms-field"><span>背部槽位数 / 飞翼推力 (${m.slot === 'back' ? `${m.thrustTons}t 推力` : `${m.backSlots || m.slots} 槽`})</span><input type="range" id="fm-slots" min="1" max="8" step="1" value="${m.backSlots || m.slots}" /></label>
          <label class="ms-field full"><span>部件描述</span><input type="text" id="fm-desc" value="${m.desc}" /></label>
        </div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button type="button" class="ms-btn primary" id="btn-add-mecha">➕ 添加至 Mod 指令栈 (Mecha 2.0 registerMechaPart)</button>
        </div>
      `;
      const bind = (id, key, num = false) => {
        pane.querySelector(id).oninput = (e) => { m[key] = num ? parseFloat(e.target.value) : e.target.value; renderEditor(); renderValidationAndPreview(); };
      };
      bind('#fm-slot', 'slot'); bind('#fm-id', 'id'); bind('#fm-name', 'name');
      bind('#fm-scls', 'scaleClass'); bind('#fm-topo', 'topology');
      bind('#fm-mesh', 'shellStyle'); bind('#fm-skill', 'skillId');
      bind('#fm-sc', 'scaleMul', true); bind('#fm-dmg', 'dmgMul', true); bind('#fm-desc', 'desc');
      pane.querySelector('#fm-mass').oninput = (e) => {
        const v = parseFloat(e.target.value);
        if (m.slot === 'engine' || m.slot === 'core') m.maxTons = v;
        else { m.baseTon = v; m.mass = v; }
        renderEditor(); renderValidationAndPreview();
      };
      pane.querySelector('#fm-slots').oninput = (e) => {
        const v = parseInt(e.target.value, 10);
        m.backSlots = v; m.slots = v; m.thrustTons = v * 12;
        renderEditor(); renderValidationAndPreview();
      };
      pane.querySelector('#btn-add-mecha').onclick = () => {
        const rank = { S: 1, M: 2, L: 3, XL: 4 }[m.scaleClass] || 2;
        const payload = m.slot === 'frame' ? {
          id: m.id, name: m.name, scaleClass: m.scaleClass, scaleRank: rank,
          topology: m.topology, topologyLabel: m.topology === 'tank' ? '战车炮塔' : m.topology === 'carrier' ? '母舰工程' : '类人型',
          heightMeters: +(m.scaleMul * 4.02).toFixed(1), scaleMul: m.scaleMul, armOff: 1.0 + rank * 0.12,
          baseTon: m.baseTon || 6.0, baseMW: rank * 32, baseHP: rank * 900, backSlots: m.backSlots || 4,
          dmgMul: m.dmgMul, rangeMul: m.rangeMul, blastMul: m.blastMul, heatCapMul: m.heatCapMul, spdMul: m.spdMul,
          gantryReq: rank, desc: m.desc,
        } : m.slot === 'armor' ? {
          id: m.id, name: m.name, tier: '定制甲', shellStyle: m.shellStyle || 'valkyrie',
          massRatio: +(Math.min(1.8, (m.mass || 1.0) * 0.15)).toFixed(2), mwCost: 22, spBase: m.shield || 760,
          spdMul: m.spdMul, coolMul: m.coolMul, heatCapMul: m.heatCapMul, allowSpell: true,
          skillId: m.skillId, skillIcon: '✨', skillName: m.skillName, skillDur: m.skillDur, skillCd: m.skillCd, skillCol: '#56f0ff',
          desc: m.desc,
        } : (m.slot === 'engine' || m.slot === 'core') ? {
          id: m.id, name: m.name, icon: '⚡', activeName: '定制引擎超载波',
          mass: 2.0, maxTons: m.maxTons || 42, maxMW: Math.round((m.maxTons || 42) * 8.5),
          heatMax: m.heatMax || 150, coolRate: m.coolRate || 26, dmgMul: m.dmgMul,
          rgb: [0.38, 0.92, 1.0], col: '#56f0ff', desc: m.desc,
        } : m.slot === 'arms' ? {
          id: m.id, name: m.name, mass: m.mass || 0.8, handRule: m.handRule, holdMode: m.holdMode,
          power: m.power, heat: m.heat, icon: '⚔️', desc: m.desc,
        } : {
          id: m.id, name: m.name, mass: m.mass || 1.0, power: m.power, cd: 3.0, icon: '🎯',
          slots: Math.min(3, m.slots || 2), thrustTons: m.slot === 'back' ? (m.thrustTons || 36) : undefined, desc: m.desc,
        };
        pack.ops.push({ op: 'registerMechaPart', slot: m.slot, data: payload });
        showToast(`✅ 已添加 Mecha 2.0 部件【${m.name}】到当前 Mod！`);
        renderAll();
      };
    } else if (activeTab === 'vfx') {
      const v = drafts.vfx;
      const kinds = caps.vfxKinds;
      const stepsHtml = v.steps.map((st, idx) => `
        <div class="ms-step-row" data-sidx="${idx}">
          <select data-k="kind">${kinds.map((k) => `<option value="${k}" ${k === st.kind ? 'selected' : ''}>${k}</option>`).join('')}</select>
          <input type="number" step="0.05" min="0" max="4" data-k="delay" value="${st.delay}" title="延迟(秒)" />
          <input type="number" step="0.5" min="1" max="24" data-k="radius" value="${st.radius}" title="半径(米)" />
          <input type="number" step="0.2" min="0.2" max="10" data-k="dmgScale" value="${st.dmgScale}" title="伤害倍率" />
          <input type="color" data-k="hex" value="${st.hex}" />
          <button type="button" data-del-step="${idx}" style="background:none;border:none;color:#ff7c94;cursor:pointer;font-weight:800;">×</button>
        </div>
      `).join('');

      pane.innerHTML = `
        <div class="ms-col-title"><span>💥 VFX 特效链可视化时间轴编排器（上限 5 步）</span></div>
        <div class="ms-form-grid">
          <label class="ms-field"><span>特效链 ID</span><input type="text" id="fv-id" value="${v.id}" /></label>
          <label class="ms-field"><span>特效链名称</span><input type="text" id="fv-name" value="${v.name}" /></label>
        </div>
        <div style="font-size:10.5px;color:#8da2bd;display:grid;grid-template-columns:115px 62px 62px 62px 72px 26px;gap:5px;padding:0 6px;">
          <span>原型 Kind</span><span>延迟s</span><span>半径m</span><span>伤害×</span><span>颜色</span><span></span>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">${stepsHtml}</div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button type="button" class="ms-btn" id="btn-add-step">➕ 追加时间轴节点</button>
          <button type="button" class="ms-btn primary" id="btn-commit-vfx">✅ 写入指令栈 (registerVfxChain)</button>
        </div>
      `;
      pane.querySelector('#fv-id').oninput = (e) => { v.id = e.target.value; };
      pane.querySelector('#fv-name').oninput = (e) => { v.name = e.target.value; };
      pane.querySelectorAll('.ms-step-row').forEach((row) => {
        const idx = parseInt(row.dataset.sidx, 10);
        row.querySelectorAll('[data-k]').forEach((inp) => {
          inp.oninput = (e) => {
            const k = inp.dataset.k;
            v.steps[idx][k] = (k === 'kind' || k === 'hex') ? e.target.value : parseFloat(e.target.value);
            renderValidationAndPreview();
          };
        });
      });
      pane.querySelectorAll('[data-del-step]').forEach((b) => {
        b.onclick = () => { v.steps.splice(parseInt(b.dataset.delStep, 10), 1); renderAll(); };
      });
      pane.querySelector('#btn-add-step').onclick = () => {
        if (v.steps.length >= ModAPI.SAFETY_BUDGETS.maxVfxSteps) { showToast(`🛡️ 防呆上限：单特效链最多 ${ModAPI.SAFETY_BUDGETS.maxVfxSteps} 步`); return; }
        v.steps.push({ kind: 'shockwave', delay: Number((v.steps.length * 0.18).toFixed(2)), radius: 8.0, dmgScale: 2.0, force: 18000, hex: '#56f0ff' });
        renderAll();
      };
      pane.querySelector('#btn-commit-vfx').onclick = () => {
        pack.ops.push({
          op: 'registerVfxChain',
          data: {
            id: v.id, name: v.name,
            steps: v.steps.map((s) => ({ kind: s.kind, delay: s.delay, radius: s.radius, dmgScale: s.dmgScale, force: s.force || 20000, rgb: hexToRgb(s.hex) })),
          },
        });
        showToast(`✅ 已添加 VFX 特效链【${v.name}】！`);
        renderAll();
      };
    } else if (activeTab === 'char') {
      const c = drafts.charBase;
      pane.innerHTML = `
        <div class="ms-col-title"><span>🏃 角色能力与物理移速基线覆写 (setCharacterBase)</span></div>
        <div class="ms-form-grid">
          <label class="ms-field full"><span>基础移速 (${c.moveSpeed.toFixed(1)} m/s)</span><input type="range" id="fc-spd" min="5" max="22" step="0.5" value="${c.moveSpeed}" /></label>
          <label class="ms-field full"><span>施法蓄力移速惩罚 (${Math.round(c.castMovePenalty * 100)}%)</span><input type="range" id="fc-cast" min="0" max="1" step="0.05" value="${c.castMovePenalty}" /></label>
          <label class="ms-field full"><span>武器蓄力移速惩罚 (${Math.round(c.weaponChargePenalty * 100)}%)</span><input type="range" id="fc-wpn" min="0" max="1" step="0.05" value="${c.weaponChargePenalty}" /></label>
        </div>
        <button type="button" class="ms-btn primary" id="btn-add-char">➕ 添加角色物理覆写 (setCharacterBase)</button>
      `;
      pane.querySelector('#fc-spd').oninput = (e) => { c.moveSpeed = parseFloat(e.target.value); renderEditor(); };
      pane.querySelector('#fc-cast').oninput = (e) => { c.castMovePenalty = parseFloat(e.target.value); renderEditor(); };
      pane.querySelector('#fc-wpn').oninput = (e) => { c.weaponChargePenalty = parseFloat(e.target.value); renderEditor(); };
      pane.querySelector('#btn-add-char').onclick = () => {
        pack.ops.push({ op: 'setCharacterBase', data: { ...c } });
        showToast('✅ 已写入角色物理覆写指令！');
        renderAll();
      };
    } else if (activeTab === 'json') {
      pane.innerHTML = `
        <div class="ms-col-title"><span>🔬 实时 .wfmod.json 源码与 Cindy Ops 终端</span></div>
        <label class="ms-field full">
          <span>可直接粘贴 Cindy 生成的 <code>.wfmod.json</code>，点击「应用源码」即刻静态校验并更新所有可视化面板</span>
          <textarea id="fj-raw" style="min-height:360px;">${JSON.stringify(pack, null, 2)}</textarea>
        </label>
        <div style="display:flex;gap:8px;">
          <button type="button" class="ms-btn ok" id="btn-apply-raw">✅ 解析并同步到工作台</button>
          <button type="button" class="ms-btn" id="btn-copy-raw">📋 复制 JSON</button>
        </div>
      `;
      pane.querySelector('#btn-apply-raw').onclick = () => {
        try {
          const parsed = JSON.parse(pane.querySelector('#fj-raw').value);
          if (!Array.isArray(parsed.ops)) parsed.ops = ModAPI.packToOps(parsed);
          pack = parsed;
          showToast('✅ JSON 解析并同步成功！');
          renderAll();
        } catch (err) {
          showToast(`❌ JSON 语法错误: ${err.message}`);
        }
      };
      pane.querySelector('#btn-copy-raw').onclick = () => {
        navigator.clipboard?.writeText(JSON.stringify(pack, null, 2));
        showToast('📋 已复制完整 .wfmod.json！');
      };
    }
  }

  function renderAll() {
    const opsList = document.getElementById('ms-ops-list');
    const prevOpsTop = opsList ? opsList.scrollTop : 0;
    const prevWinY = window.scrollY;
    renderNavAndOps();
    renderEditor();
    renderValidationAndPreview();
    if (opsList) opsList.scrollTop = prevOpsTop;
    if (prevWinY > 0) window.scrollTo(window.scrollX, prevWinY);
  }

  // ---- Top Bar & Right Panel Actions ----
  document.getElementById('btn-push-game').onclick = async () => {
    const val = ModAPI.validateOps(ModAPI.packToOps(pack));
    if (!val.ok) { showToast(`❌ 校验未通过：${val.errors[0]?.message}`); return; }
    const res = await sendBridge('wf-mod:apply-pack', { pack });
    if (res.ok) {
      gameConnected = true;
      renderBridgeStatus();
      showToast(`🚀 已毫秒级热推送至 3D 主游戏！（生效 ${res.applied || pack.ops.length} 条指令）`);
    } else {
      showToast('⚠️ 未检测到运行中的同源 3D 游戏页，请先点右上「🎮 打开 3D 游戏」再推送！');
    }
  };

  document.getElementById('btn-save-disk').onclick = async () => {
    const val = ModAPI.validateOps(ModAPI.packToOps(pack));
    if (!val.ok) { showToast(`❌ 校验未通过，禁止落盘：${val.errors[0]?.message}`); return; }
    try {
      const r = await fetch('/api/mods/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pack),
      });
      const data = await r.json();
      if (r.ok && data.ok) {
        showToast(`💾 已落盘 ${data.file} 并 SSE 热推送至 ${data.clientsNotified} 个客户端！`);
        probeBridges();
      } else {
        showToast(`❌ 保存失败: ${data.error || data.errors?.[0]?.message || r.status}`);
      }
    } catch (_) {
      showToast('⚠️ 请先运行 node mod-studio/bridge-server.mjs，或点击「⬇️ 导出 .wfmod.json」离线保存');
    }
  };

  document.getElementById('btn-export-json').onclick = () => {
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(pack.modId || 'custom_mod').replace(/[^a-zA-Z0-9_-]/g, '_')}.wfmod.json`;
    a.click();
    showToast(`⬇️ 已导出 ${a.download}`);
  };

  const fileInp = document.getElementById('inp-import-file');
  document.getElementById('btn-import-json').onclick = () => fileInp.click();
  fileInp.onchange = () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(parsed.ops)) parsed.ops = ModAPI.packToOps(parsed);
        pack = parsed;
        showToast(`📂 已导入 ${f.name}`);
        renderAll();
      } catch (err) { showToast(`❌ 导入失败: ${err.message}`); }
    };
    reader.readAsText(f);
    fileInp.value = '';
  };

  document.getElementById('btn-clear-ops').onclick = () => { pack.ops = []; renderAll(); showToast('🗑️ 已清空当前指令栈'); };
  document.getElementById('btn-ping-bridge').onclick = async () => { await probeBridges(); showToast(gameConnected ? '🟢 已成功连接 3D 主游戏！' : '⚪ 尚未检测到运行中的 3D 游戏页'); };
  document.getElementById('btn-undo-game').onclick = async () => {
    const res = await sendBridge('wf-mod:undo');
    showToast(res.ok ? '↩️ 已通知 3D 主游戏撤销上一步 Mod 热改！' : '⚠️ 未连接到主游戏或无可撤销记录');
  };
  document.getElementById('btn-unload-game').onclick = async () => {
    const res = await sendBridge('wf-mod:unload', { modId: pack.modId });
    showToast(res.ok ? `🧹 已从主游戏卸载 Mod：${pack.modId}` : '⚠️ 主游戏未加载此 Mod 或未连接');
  };
  document.getElementById('btn-copy-ai').onclick = () => {
    const promptTxt = `请使用 wf-mod-authoring 规范帮我扩展这份 WebGPU_PhysicalWorldDemo Mod 包（protocol: wf-mod-ops/v1）：\n\`\`\`json\n${JSON.stringify(pack, null, 2)}\n\`\`\``;
    navigator.clipboard?.writeText(promptTxt);
    showToast('🤖 已复制 Cindy 协同 Prompt 与当前 Mod 包，直接粘贴到 Cindy 即可！');
  };

  renderAll();
  probeBridges();
})();
