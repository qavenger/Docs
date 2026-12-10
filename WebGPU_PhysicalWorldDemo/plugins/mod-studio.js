// plugins/mod-studio.js — Phase 4: One-Click Visual Mod Packager, Exporter & Importer!
// Exports & hot-applies single-file .json Mod Packs covering:
//   - Custom Equipment Templates, Custom Affix Packs, Active Affix Mod Blocklist,
//   - Custom Gem Tiers (>5 tiers), Character Ability Profile & Custom Skills/Elements!
(function () {
  const WF = (window.WF = window.WF || {});

  let _host = null;

  const PRESET_MODS = {
    mecha_crusade: {
      modName: '战锤机甲远征 Mod',
      version: '1.0.0',
      characterBase: { weaponChargePenalty: 0.20, castMovePenalty: 0.85 },
      gemTiers: [
        { id: 'omnissiah_core', name: '神机核心', color: '#e879f9', rgb: [0.91, 0.47, 0.98], tierRank: 6, statMul: 2.65, beamH: 16.5 },
      ],
      items: [{
        id: 'mod_wpn_titan_hammer',
        name: '铸造霸主·泰坦战锤',
        slot: 'mainhand',
        rarity: 'mythic',
        vfxAura: 'thunder_crown',
        weaponKey: 'axe', modId: 'quake', enchantId: 5,
        stats: { dmgMul: 0.42, forceMul: 0.65, weaponChargePenaltyRed: 0.45 },
        desc: '【Mod 太古神兵】机械神教圣锤：蓄力重击召唤天雷与 45kN 陨石冲击！',
        behaviors: [
          { trigger: 'onAttack', interval: 0.9, action: 'sky_bolt_proc', params: { chance: 0.65, radius: 6.0, impactForce: 18000, dmg: 2.8 } },
          { trigger: 'onAttack', interval: 1.4, action: 'meteor_call', params: { chargedOnly: true, chance: 0.85, radius: 11.0, impactForce: 45000, dmg: 3.8 } },
        ],
      }],
      grantGems: [{ type: 'gold_omnissiah', tier: 'omnissiah_core' }],
    },
    arcane_mobility: {
      modName: '高魔移动施法 Mod',
      version: '1.0.0',
      characterBase: { castMovePenalty: 0.40, weaponChargePenalty: 0.30, castChargeTime: 1.00 },
      affixes: [
        { id: 'affix_arcane_surge', key: 'chargeSpeedMul', label: '奥术洪流(Mod)', tags: ['mod', 'magic'], min: 0.22, max: 0.48, weight: 1.2, fmt: (v) => `奥术洪流 +${Math.round(v * 100)}% 蓄力` },
      ],
      items: [{
        id: 'mod_head_archlich',
        name: '虚空大魔导冠冕',
        slot: 'head',
        rarity: 'mythic',
        vfxAura: 'frost_orbit',
        meshId: 'armor:head_crown',
        colors: { base: [0.14, 0.26, 0.56], accent: [0.46, 0.96, 1.0], glow: 1.0 },
        stats: { castMovePenaltyRed: 0.50, chargeSpeedMul: 0.35, radiusMul: 0.25 },
        desc: '【Mod 太古圣物】全速移动施法！每 2.0 秒释放极寒暴风雪冰环。',
        behaviors: [
          { trigger: 'onTick', interval: 2.0, action: 'frost_nova_pulse', params: { radius: 11.5, impactForce: 16000, dmg: 2.0 } },
        ],
      }],
    },
    pure_offense_filter: {
      modName: '极速刷宝·屏蔽风压词条 Mod',
      version: '1.0.0',
      characterBase: { moveSpeed: 12.0, castMovePenalty: 0.65, weaponChargePenalty: 0.15 },
      blockedAffixes: ['affix_wind'],
      items: [{
        id: 'mod_boots_warp',
        name: '曲速猎手神靴',
        slot: 'boots',
        rarity: 'legendary',
        vfxAura: 'gale_tempest',
        meshId: 'armor:boots_winged',
        colors: { base: [0.12, 0.38, 0.42], accent: [0.42, 1.0, 0.85], glow: 1.0 },
        stats: { moveSpeedMul: 0.30, dashSpeedMul: 0.35, castMovePenaltyRed: 0.40 },
        desc: '【Mod 传奇神靴】冲刺在原地留下虚空奇点聚怪并加速奔袭！',
        behaviors: [
          { trigger: 'onDash', action: 'void_echo_dash', params: { radius: 11.5, impactForce: 22000 } },
        ],
      }],
    },
  };

  function exportCurrentModPack() {
    const customGemTiers = Object.values(WF.Equipment?.GEM_TIERS || {}).filter((t) => t.tierRank > 5);
    return {
      modName: '自定义导出 Mod 包',
      exportedAt: new Date().toISOString().slice(0, 19),
      characterBase: WF.Character ? {
        moveSpeed: WF.Character.base.moveSpeed,
        castMovePenalty: WF.Character.base.castMovePenalty,
        weaponChargePenalty: WF.Character.base.weaponChargePenalty,
        castChargeTime: WF.Character.base.castChargeTime,
        castCancelAtFullPenalty: WF.Character.base.castCancelAtFullPenalty,
        dashInterruptsCast: WF.Character.base.dashInterruptsCast,
      } : {},
      blockedAffixes: WF.Affixes?.getBlockedIds?.() || [],
      blockedTags: WF.Affixes?.getBlockedTags?.() || [],
      gemTiers: customGemTiers,
      items: [],
      affixes: [],
    };
  }

  function applyModPack(pack) {
    if (!pack || typeof pack !== 'object') throw new Error('Mod JSON 必须是对象');
    const summary = { items: 0, affixes: 0, blocked: 0, gemTiers: 0, gems: 0 };

    if (pack.characterBase && WF.Character?.setBase) {
      WF.Character.setBase(pack.characterBase);
    }
    if (Array.isArray(pack.gemTiers) && WF.Equipment?.registerGemTier) {
      for (const gt of pack.gemTiers) { WF.Equipment.registerGemTier(gt); summary.gemTiers++; }
    }
    if (Array.isArray(pack.affixes) && WF.Affixes?.registerPack) {
      WF.Affixes.registerPack(pack.affixes);
      summary.affixes += pack.affixes.length;
    }
    if (Array.isArray(pack.blockedAffixes) && WF.Affixes?.blockAffix) {
      for (const id of pack.blockedAffixes) { WF.Affixes.blockAffix(id); summary.blocked++; }
    }
    if (Array.isArray(pack.blockedTags) && WF.Affixes?.blockTag) {
      for (const t of pack.blockedTags) WF.Affixes.blockTag(t);
    }
    if (WF.Manifest?.applyJsonPack) {
      WF.Manifest.applyJsonPack(pack, pack.modName || 'mod-studio');
    }
    if (Array.isArray(pack.items) && WF.Equipment) {
      for (const tpl of pack.items) {
        WF.Equipment.registerTemplate(tpl);
        WF.Equipment.addToInventory(WF.Equipment.instantiateItem(tpl));
        summary.items++;
      }
    }
    if (Array.isArray(pack.grantGems) && WF.Equipment) {
      for (const g of pack.grantGems) {
        WF.Equipment.addToInventory(WF.Equipment.createWeaponGem(g.type, g.tier));
        summary.gems++;
      }
    }
    return summary;
  }

  function injectUI(host) {
    if (document.getElementById('win-mod-studio')) return;
    const dock = document.getElementById('dock-left') || document.body;
    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-mod-studio';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-mod-studio">
        <span class="win-title">📦 可视化 Mod 打包与热加载 (Phase 4)</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-mod-studio" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body">
        <div class="sub-card">
          <div class="ctrl-label"><span style="color:var(--gold);font-weight:700;">⚡ 一键试玩内置 Mod 预设包</span></div>
          <button class="btn fire" data-mod-preset="mecha_crusade">🤖 纯战锤机甲远征 (6阶神机宝石+泰坦锤)</button>
          <button class="btn active" data-mod-preset="arcane_mobility">🔮 高魔移动施法 (解锁移动施法+奥术词条)</button>
          <button class="btn nature" data-mod-preset="pure_offense_filter">⚡ 极速刷宝无风压 (屏蔽风压+曲速靴)</button>
        </div>
        <div class="sub-card">
          <div class="ctrl-label"><span>📦 单文件 .json Mod 导出 / 导入</span></div>
          <div class="btn-grid-2">
            <button class="btn" id="btn-mod-export">📤 导出当前配置</button>
            <button class="btn" id="btn-mod-download">💾 下载 .json</button>
          </div>
          <textarea id="mod-studio-json" spellcheck="false" style="width:100%;height:120px;resize:vertical;background:rgba(8,12,18,0.95);color:#d8f2ff;border:1px solid rgba(86,194,255,0.4);border-radius:7px;padding:6px;font-family:monospace;font-size:10.5px;user-select:text;-webkit-user-select:text;"></textarea>
          <button class="btn active" id="btn-mod-apply">✅ 热加载此 Mod JSON</button>
        </div>
      </div>
    `;
    dock.appendChild(win);
    host.registerConsoleWin?.('win-mod-studio', '📦 Mod');

    const ta = win.querySelector('#mod-studio-json');
    ta.value = JSON.stringify(PRESET_MODS.mecha_crusade, null, 2);

    win.querySelectorAll('[data-mod-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pack = PRESET_MODS[b.dataset.modPreset];
        if (!pack) return;
        ta.value = JSON.stringify(pack, null, 2);
        const s = applyModPack(pack);
        host.showToast(`📦 已热加载【${pack.modName}】(+${s.items}装 +${s.gems}宝石 +${s.gemTiers}品级 屏蔽${s.blocked}词条)`);
      });
    });

    win.querySelector('#btn-mod-export').addEventListener('click', () => {
      ta.value = JSON.stringify(exportCurrentModPack(), null, 2);
      host.showToast('📤 已导出当前角色能力、词条黑名单与高阶宝石配置！');
    });

    win.querySelector('#btn-mod-download').addEventListener('click', () => {
      const txt = ta.value || JSON.stringify(exportCurrentModPack(), null, 2);
      const blob = new Blob([txt], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'warhammer-wind-mod.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      host.showToast('💾 已下载 Mod 包 warhammer-wind-mod.json');
    });

    win.querySelector('#btn-mod-apply').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(ta.value);
        const s = applyModPack(parsed);
        host.showToast(`✅ Mod 热加载成功！+${s.items} 装备 / +${s.affixes} 词条 / +${s.gemTiers} 宝石品级`);
      } catch (err) {
        host.showToast(`❌ Mod JSON 格式错误: ${err.message}`);
      }
    });
  }

  const plugin = {
    id: 'mod-studio',
    presets: PRESET_MODS,
    exportCurrentModPack,
    applyModPack,
    init(host) {
      _host = host;
      injectUI(host);
    },
  };

  WF.ModStudio = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/mod-studio.js loaded — Phase 4 Visual Mod Packager & 1-Click Presets active!');
})();
