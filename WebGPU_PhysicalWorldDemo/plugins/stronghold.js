// plugins/stronghold.js — Warhammer × Arcane Stronghold Camp Buildings & Functional Unlock System (Top Menu: 🏛️ 领地)
// Non-modular camp upgrades spending real collected World Resources (Timber, Charcoal, Ceramite, Marrow, Gold, Marks...)
// to unlock permanent Character perks, Tier-6 Gem Synthesis, Heavy Mecha Parts & Alchemy Conversion Recipes!
(function () {
  const WF = (window.WF = window.WF || {});

  const BUILDINGS = [
    {
      id: 'academy', icon: '🔮', name: '大魔导学院', lv: 2, maxLv: 3, color: '#80d4ff',
      costs: [
        { timber: 10, gold: 100 },
        { marrow: 3, marks: 10 },
        { marrow: 6, dust: 50, marks: 18 },
      ],
      unlocks: [
        'Lv.1：解锁法术槽 1–3 与基础元素研习',
        'Lv.2：解锁全部 5 个法术槽 + 属性石共鸣',
        'Lv.3：永久激活「奥术行者」全角色施法蓄力移速惩罚 -15%！',
      ],
    },
    {
      id: 'forge', icon: '⚒️', name: '帝国铸造神殿', lv: 2, maxLv: 3, color: '#ff9c42',
      costs: [
        { charcoal: 6, scrap: 20 },
        { charcoal: 12, ceramite: 6 },
        { ceramite: 14, scrap: 60, gold: 300 },
      ],
      unlocks: [
        'Lv.1：解锁装备分解与 2合1 / 3合1 宝石合成',
        'Lv.2：解锁全装备「🔒 锁1重铸」与「🔨 打孔(至3槽)」',
        'Lv.3：解锁 6 阶「✴️ 神机核心」宝石品级与高阶合成！',
      ],
    },
    {
      id: 'manufactorum', icon: '🏭', name: '泰坦机甲装配厂', lv: 1, maxLv: 3, color: '#78b0e8',
      costs: [
        { ceramite: 6, scrap: 30, timber: 10 },
        { ceramite: 10, frostCrystal: 4, gold: 180 },
        { ceramite: 18, marrow: 4, gold: 360 },
      ],
      unlocks: [
        'Lv.1：解锁玩家机甲拼装与 3D 实时登机驾驶（热键 M）',
        'Lv.2：解锁 6槽重型堡垒躯干、履带/悬浮底盘与 4槽飞翼/圣殿双塔',
        'Lv.3：解锁泰坦双手重器超载 + 机甲护盾/火力永久 +25%！',
      ],
    },
    {
      id: 'refinery', icon: '⚗️', name: '炼金精炼塔', lv: 1, maxLv: 3, color: '#5effb8',
      costs: [
        { timber: 10, charcoal: 4 },
        { frostCrystal: 4, dust: 30, gold: 140 },
        { marrow: 4, charcoal: 16, gold: 260 },
      ],
      unlocks: [
        'Lv.1：解锁「🪵 原木炭化炉」(3原木→2焦炭) 与资源转化',
        'Lv.2：实体资源采集收益 +25%，磁吸拾取范围 +1.0m',
        'Lv.3：实体资源采集收益 +50%，磁吸拾取范围 +2.2m！',
      ],
    },
  ];

  let _host = null;

  function getLevel(id) {
    return BUILDINGS.find((b) => b.id === id)?.lv || 0;
  }

  function getYieldMul() {
    const lv = getLevel('refinery');
    return lv >= 3 ? 1.50 : lv >= 2 ? 1.25 : 1.00;
  }

  function getPickupBonus() {
    const lv = getLevel('refinery');
    return lv >= 3 ? 2.2 : lv >= 2 ? 1.0 : 0.0;
  }

  function getMechaPowerMul() {
    return getLevel('manufactorum') >= 3 ? 1.25 : 1.0;
  }

  function applyBuildingPerks() {
    // 1. Academy Lv.3 permanent -15% Cast Move Penalty modifier
    if (WF.Character?.addModifier) {
      WF.Character.addModifier('stronghold_academy', (eff) => {
        if (getLevel('academy') >= 3) {
          eff.castMovePenalty = Math.max(0, eff.castMovePenalty - 0.15);
        }
      });
    }
    // 2. Forge Lv.3 unlocks Tier-6 Omnissiah Core Gem Tier!
    if (getLevel('forge') >= 3 && WF.Equipment?.registerGemTier && !WF.Equipment.GEM_TIERS.omnissiah_core) {
      WF.Equipment.registerGemTier({
        id: 'omnissiah_core', name: '神机核心', color: '#e879f9', rgb: [0.91, 0.47, 0.98],
        tierRank: 6, statMul: 2.65, beamH: 16.5,
      });
    }
    WF.EventBus?.emit('stronghold:changed', { buildings: BUILDINGS });
  }

  function canAfford(costMap) {
    const mats = WF.Equipment?.materials;
    if (!mats || !costMap) return false;
    for (const k in costMap) {
      if ((mats[k] || 0) < costMap[k]) return false;
    }
    return true;
  }

  function upgradeBuilding(id, freeSandbox = false) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (!b || b.lv >= b.maxLv) return { ok: false, msg: '该建筑已满级' };
    const cost = b.costs[b.lv];
    if (!freeSandbox && !canAfford(cost)) {
      return { ok: false, msg: '领地资源不足，可通过砍树、击倒焦木、拆残骸或开采巨兽遗骸获取！' };
    }
    if (!freeSandbox && cost && WF.Equipment?.addResources) {
      const neg = {};
      for (const k in cost) neg[k] = -cost[k];
      WF.Equipment.addResources(neg);
    }
    b.lv++;
    applyBuildingPerks();
    renderUI();
    return { ok: true, building: b };
  }

  function maxAllSandbox() {
    for (const b of BUILDINGS) b.lv = b.maxLv;
    applyBuildingPerks();
    renderUI();
  }

  function formatCostHtml(costMap) {
    if (!costMap) return '已满级';
    const defs = WF.Equipment?.RESOURCE_DEFS || [];
    const mats = WF.Equipment?.materials || {};
    return Object.entries(costMap).map(([k, v]) => {
      const d = defs.find((x) => x.key === k);
      const have = mats[k] || 0;
      const ok = have >= v;
      return `<span style="color:${ok ? '#7df2b0' : '#ff9494'};">${d?.icon || ''}${d?.name || k} ${have}/${v}</span>`;
    }).join(' · ');
  }

  function injectUI(host) {
    if (document.getElementById('win-stronghold')) return;
    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-stronghold';
    win.style.cssText = 'position:fixed;top:calc(52px + env(safe-area-inset-top));left:12px;width:min(94vw,430px);z-index:42;';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-stronghold">
        <span class="win-title">🏛️ 帝国营地领地建筑 & 炼金炉</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-stronghold" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body" style="max-height:calc(100vh - 160px);overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11px;color:#9cc2ea;">消耗世界采集资源升级领地建筑，解锁高阶系统</span>
          <button class="btn" id="btn-camp-max-sandbox" style="padding:2px 8px;font-size:10.5px;">🛠️ 沙盒满级</button>
        </div>
        <div id="stronghold-list" style="display:flex;flex-direction:column;gap:7px;"></div>
        <div class="sub-card" style="gap:5px;">
          <div class="ctrl-label"><span style="color:#5effb8;font-weight:700;">⚗️ 炼金精炼转化炉</span></div>
          <div class="btn-grid-2">
            <button class="btn fire" id="btn-conv-charcoal" style="font-size:11px;">🪵3原木 → ⬛2焦炭</button>
            <button class="btn ice"  id="btn-conv-frost"    style="font-size:11px;">⬛2焦炭+✨2 → ❄️2冰晶</button>
          </div>
          <div class="btn-grid-2">
            <button class="btn"      id="btn-conv-ceramite" style="font-size:11px;">⚙️15碎片+⬛3 → 🔩3陶钢板</button>
            <button class="btn nature" id="btn-test-res-drop" style="font-size:11px;">🧲 爆散测试实体资源</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(win);
    host.registerConsoleWin?.('win-stronghold', '🏛️ 领地');

    win.querySelector('#btn-camp-max-sandbox')?.addEventListener('click', () => {
      maxAllSandbox();
      host.showToast('🏛️ 沙盒模式：全部 4 座领地建筑已升至 Lv.3 MAX！');
    });

    const doConvert = (cost, gain, msg) => {
      if (!canAfford(cost)) { host.showToast('⚠️ 材料不足，无法转化！'); return; }
      const neg = {}; for (const k in cost) neg[k] = -cost[k];
      WF.Equipment.addResources(neg);
      WF.Equipment.addResources(gain);
      host.showToast(msg);
      renderUI();
    };
    win.querySelector('#btn-conv-charcoal')?.addEventListener('click', () => doConvert({ timber: 3 }, { charcoal: 2 }, '🔥 炭化完成：🪵-3 原木 → ⬛+2 焦炭'));
    win.querySelector('#btn-conv-frost')?.addEventListener('click', () => doConvert({ charcoal: 2, dust: 2 }, { frostCrystal: 2 }, '❄️ 提纯完成：❄️+2 冰霜结晶'));
    win.querySelector('#btn-conv-ceramite')?.addEventListener('click', () => doConvert({ scrap: 15, charcoal: 3 }, { ceramite: 3 }, '🔩 锻造完成：🔩+3 陶钢装甲板'));
    win.querySelector('#btn-test-res-drop')?.addEventListener('click', () => {
      const h = host.getHeroPos();
      WF.Resources?.spawnBundle?.({ gold: 60, timber: 6, charcoal: 5, frostCrystal: 4, ceramite: 4, marrow: 3, scrap: 20, dust: 18, marks: 6 }, h.x + Math.sin(h.yaw || 0) * 8.5, h.z + Math.cos(h.yaw || 0) * 8.5);
      host.showToast('🧲 已在前方 8.5m 爆散 9 类 3D 实体资源！走近或放引力井聚拢拾取！');
    });

    WF.EventBus.on('inventory:changed', renderUI);
    renderUI();
  }

  function renderUI() {
    const list = document.getElementById('stronghold-list');
    if (!list) return;
    const win = document.getElementById('win-stronghold');
    const run = () => _renderStrongholdInner(list);
    if (win && WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run);
    else run();
  }

  function _renderStrongholdInner(list) {
    list.innerHTML = '';
    for (const b of BUILDINGS) {
      const nextCost = b.lv < b.maxLv ? b.costs[b.lv] : null;
      const affordable = nextCost ? canAfford(nextCost) : false;
      const card = document.createElement('div');
      card.className = 'sub-card';
      card.style.borderColor = b.color + '66';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="color:${b.color};font-size:12.5px;">${b.icon} ${b.name} · Lv.${b.lv}/${b.maxLv}</b>
          ${nextCost
            ? `<button class="btn ${affordable ? 'active' : ''}" data-up-bld="${b.id}" style="padding:2px 9px;font-size:10.5px;">⬆️ 升级至 Lv.${b.lv + 1}</button>`
            : `<span style="font-size:10.5px;color:#7df2b0;font-weight:700;">✅ MAX</span>`}
        </div>
        <div style="font-size:10.5px;line-height:1.45;color:#cbdcf5;">
          ${b.unlocks.map((u, idx) => `<div style="color:${idx < b.lv ? '#7df2b0' : '#7f93b0'};">${idx < b.lv ? '✅ ' : '🔒 '}${u}</div>`).join('')}
        </div>
        ${nextCost ? `<div style="font-size:10px;border-top:1px solid rgba(148,178,218,0.14);padding-top:3px;">升级需求：${formatCostHtml(nextCost)}</div>` : ''}
      `;
      card.querySelector('[data-up-bld]')?.addEventListener('click', () => {
        const res = upgradeBuilding(b.id, false);
        _host?.showToast?.(res.ok ? `🏛️ 【${b.name}】升级至 Lv.${b.lv}！` : `⚠️ ${res.msg}`);
      });
      list.appendChild(card);
    }
  }

  const plugin = {
    id: 'stronghold',
    buildings: BUILDINGS,
    getLevel,
    getYieldMul,
    getPickupBonus,
    getMechaPowerMul,
    upgradeBuilding,
    maxAllSandbox,
    init(host) {
      _host = host;
      applyBuildingPerks();
      injectUI(host);
    },
  };

  WF.Stronghold = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/stronghold.js loaded — 4 Warhammer Camp Buildings & Functional Unlock Tree active!');
})();
