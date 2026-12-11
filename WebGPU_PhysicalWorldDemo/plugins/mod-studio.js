// plugins/mod-studio.js — 100% Generic Mod Loader & Cindy Live Bridge UI
// Contains ZERO hardcoded Mod definitions, assets, items, or folder names!
// Discovers external Mods dynamically from `mods/index.js`, manual folder path input, or local `.wfmod.json` import.
// Interaction Rules:
//   - Single-click a Mod entry -> Preview ONLY (never auto-loads!)
//   - Double-click OR click explicit "✅ 显式加载选中 Mod" -> Hot-loads via WF.ModAPI
//   - Single-click a Loaded Mod -> Select & Inspect; Double-click OR click "🗑️ 显式卸载选中 Mod" -> Independent per-Mod unload
(function () {
  const WF = (window.WF = window.WF || {});

  let _host = null;
  let selectedAvailId = null;
  let selectedLoadedId = null;
  const localImports = new Map(); // id -> { id, name, badge, desc, source: 'local', packCache }

  function exportCurrentModPack() {
    const customGemTiers = Object.values(WF.Equipment?.GEM_TIERS || {}).filter((t) => t.tierRank > 5);
    return {
      protocol: 'wf-mod-ops/v1',
      modId: `exported_mod_${Date.now().toString(36)}`,
      modName: '自定义导出 Mod 包',
      version: '1.0.0',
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
    if (WF.ModAPI?.applyModPack) {
      const res = WF.ModAPI.applyModPack(pack);
      if (!res.ok) {
        const firstErr = res.errors?.[0];
        throw new Error(firstErr ? `${firstErr.path}: ${firstErr.message}` : 'Mod 校验失败');
      }
      if (WF.Manifest?.applyJsonPack) {
        WF.Manifest.applyJsonPack(pack, pack.modName || 'mod-loader');
      }
      return { applied: res.applied, modId: res.modId, budget: res.budgetReport };
    }
    throw new Error('WF.ModAPI 未加载');
  }

  function getCombinedCatalog() {
    const discovered = WF.ModAPI?.getAvailableMods?.() || [];
    return [...localImports.values(), ...discovered];
  }

  function injectUI(host) {
    if (document.getElementById('win-mod-studio')) return;
    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-mod-studio';
    win.style.cssText = 'position:fixed;top:calc(52px + env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));width:min(94vw,472px);max-height:calc(100vh - 140px);z-index:44;';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-mod-studio" style="flex-shrink:0;">
        <span class="win-title">📦 通用 Mod 加载器 & Cindy 实时桥接</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-mod-studio" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body" style="flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;gap:7px;">
        <div class="sub-card" style="gap:5px;">
          <div class="ctrl-label">
            <span style="color:#7df2b0;font-weight:700;">🟢 通用加载内核 (零硬编码) · 单击预览 / 双击或确认生效</span>
          </div>
          <div class="btn-grid-3">
            <button class="btn" id="btn-mod-rescan" title="重新扫描 mods/index.js 发现新安装的 Mod 目录">🔄 扫描 mods/</button>
            <button class="btn fire" id="btn-mod-open-ide" title="在新标签页打开独立可视化 Mod Forge Studio IDE（实时热推送至当前游戏！）">🛠️ 可视化 IDE</button>
            <button class="btn" id="btn-mod-copy-caps" title="复制完整合法 Schema 给 Cindy/AI">🤖 AI Schema</button>
          </div>
          <div class="btn-grid-2" style="margin-top:2px;">
            <button class="btn" id="btn-mod-toggle-dev" title="切换 F1 沙盒调试工具">🛠️ 开发者沙盒 (F1)</button>
            <span id="mod-bridge-badge" style="font-size:10.5px;color:#7df2b0;display:flex;align-items:center;justify-content:center;background:rgba(10,18,28,0.85);border:1px solid rgba(78,245,176,0.28);border-radius:6px;">🟢 BroadcastChannel 就绪</span>
          </div>
          <div id="mod-status-banner" style="display:none;padding:6px 8px;border-radius:6px;font-size:11px;line-height:1.45;word-break:break-word;"></div>
        </div>

        <!-- 1. Loaded Mods (Independent Select & Unload) -->
        <div class="sub-card" style="gap:5px;">
          <div class="ctrl-label">
            <span style="color:#7df2b0;font-weight:700;">✅ 已加载 Mod（单击查看 / 双击或按钮单独卸载）</span>
            <span id="mod-loaded-count" style="font-size:10.5px;color:#8da2bd;">0 个</span>
          </div>
          <div id="mod-loaded-list" style="display:flex;flex-direction:column;gap:4px;"></div>
          <button class="btn danger" id="btn-mod-unload-sel" disabled style="opacity:0.45;">🗑️ 显式卸载选中 Mod</button>
        </div>

        <!-- 2. Discovered External Mods (from mods/index.js or Local Import) -->
        <div class="sub-card" style="gap:5px;">
          <div class="ctrl-label">
            <span style="color:var(--gold);font-weight:700;">📚 发现的外部 Mod（单击预览 · 双击或显式按钮加载）</span>
          </div>
          <div id="mod-avail-list" style="display:flex;flex-direction:column;gap:4px;"></div>
          <div id="mod-preview-box" style="padding:7px 9px;border-radius:6px;background:rgba(8,12,20,0.88);border:1px solid rgba(148,178,218,0.22);font-size:11px;color:#9eb7d8;line-height:1.45;word-break:break-word;">
            👆 单击上方任意发现的 Mod 预览目录与文件清单（不会自动加载）；确认后点击「✅ 显式加载选中 Mod」或双击。
          </div>
          <div class="btn-grid-2">
            <button class="btn fire" id="btn-mod-load-sel" disabled style="opacity:0.45;font-weight:700;">✅ 显式加载选中 Mod</button>
            <button class="btn" id="btn-mod-pick-file">📂 导入本地 .wfmod.json</button>
          </div>
          <div style="display:flex;gap:5px;margin-top:2px;">
            <input type="text" id="inp-mod-folder" placeholder="手动输入任意目录，如 mods/my-custom-mod" style="flex:1;min-width:0;background:rgba(8,12,18,0.92);color:#e6eefc;border:1px solid rgba(148,178,218,0.35);border-radius:6px;padding:4px 7px;font-size:11px;font-family:monospace;" />
            <button class="btn" id="btn-mod-load-folder" style="flex-shrink:0;">📁 加载目录</button>
          </div>
          <input type="file" id="inp-mod-file" accept=".json,.wfmod.json" style="display:none;" />
        </div>

        <!-- 3. Generic JSON Inspector & Dry-Run Validator -->
        <div class="sub-card" style="gap:5px;">
          <div class="ctrl-label"><span>📝 Mod 清单 / JSON 检视器</span></div>
          <div class="btn-grid-2">
            <button class="btn" id="btn-mod-export">📤 导出当前状态</button>
            <button class="btn" id="btn-mod-download">💾 下载 .wfmod.json</button>
          </div>
          <textarea id="mod-studio-json" spellcheck="false" style="width:100%;height:105px;resize:vertical;background:rgba(8,12,18,0.95);color:#d8f2ff;border:1px solid rgba(86,194,255,0.4);border-radius:7px;padding:6px;font-family:monospace;font-size:10.5px;user-select:text;-webkit-user-select:text;"></textarea>
          <div class="btn-grid-2">
            <button class="btn" id="btn-mod-dryrun">🔍 预检校验 (Dry-Run)</button>
            <button class="btn active" id="btn-mod-apply">⚡ 热加载编辑器 JSON</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(win);
    host.registerConsoleWin?.('win-mod-studio', '📦 Mod');

    const ta = win.querySelector('#mod-studio-json');
    const previewBox = win.querySelector('#mod-preview-box');
    const btnLoadSel = win.querySelector('#btn-mod-load-sel');
    const btnUnloadSel = win.querySelector('#btn-mod-unload-sel');
    const folderInp = win.querySelector('#inp-mod-folder');

    const setBanner = (ok, msg) => {
      const b = win.querySelector('#mod-status-banner');
      if (!b) return;
      b.style.display = 'block';
      b.style.background = ok ? 'rgba(78,245,176,0.12)' : 'rgba(255,59,92,0.16)';
      b.style.border = ok ? '1px solid rgba(78,245,176,0.5)' : '1px solid rgba(255,59,92,0.6)';
      b.style.color = ok ? '#a7f3d0' : '#ffb4c2';
      b.textContent = msg;
    };

    const summarizePack = (pack) => {
      const ops = WF.ModAPI?.packToOps ? WF.ModAPI.packToOps(pack) : [];
      const c = { mesh: 0, icon: 0, vfx: 0, mecha: 0, item: 0 };
      for (const e of ops) {
        if (e.op === 'registerMesh') c.mesh++;
        else if (e.op === 'registerIcon') c.icon++;
        else if (e.op === 'registerVfxChain') c.vfx++;
        else if (e.op === 'registerMechaPart') c.mecha++;
        else if (e.op === 'upsertItem') c.item++;
      }
      const tags = [];
      if (c.mesh)  tags.push(`🧊 ${c.mesh} 网格`);
      if (c.icon)  tags.push(`🎨 ${c.icon} 图标`);
      if (c.vfx)   tags.push(`✨ ${c.vfx} 特效`);
      if (c.mecha) tags.push(`🤖 ${c.mecha} 机甲部件`);
      if (c.item)  tags.push(`⚔️ ${c.item} 装备`);
      return tags.join(' · ') || `${ops.length} 条指令`;
    };

    function inspectAvailEntry(entry) {
      selectedAvailId = entry.id;
      selectedLoadedId = null;
      renderAllLists();
      if (entry.source === 'folder') {
        const mf = { id: entry.id, name: entry.name, version: entry.version || '1.0.0', folder: entry.folder, files: entry.files || ['entry.js'] };
        ta.value = JSON.stringify(mf, null, 2);
        folderInp.value = entry.folder;
        previewBox.innerHTML = `
          <b style="color:#ffe4a8;">📁 外部 Mod 目录预览（未加载）：${entry.name}</b><br/>
          <span style="color:#c5d8f2;">${entry.desc || ''}</span><br/>
          <div style="margin-top:4px;font-family:monospace;font-size:10.5px;color:#7df2b0;">
            ${(mf.files || []).map((f) => `• ${entry.folder}/${f}`).join('<br/>')}
          </div>
        `;
      } else if (entry.packCache) {
        ta.value = JSON.stringify(entry.packCache, null, 2);
        previewBox.innerHTML = `
          <b style="color:#ffe4a8;">🔎 本地 JSON 预览（未加载）：${entry.packCache.modName || entry.name}</b><br/>
          <span style="color:#c5d8f2;">${entry.packCache.description || entry.desc || ''}</span><br/>
          <span style="color:#7df2b0;font-weight:700;">包含：${summarizePack(entry.packCache)}</span>
        `;
      }
    }

    async function confirmLoadEntry(entry) {
      if (!entry) return;
      try {
        if (entry.source === 'folder') {
          const res = await WF.ModAPI.loadModDirectory(entry.folder, entry.id);
          selectedAvailId = null;
          renderAllLists();
          const c = res.counts || {};
          const msg = `📁 已从目录 ${res.folder} 热加载【${res.modName}】（${c.meshes} Mesh · ${c.icons} 图标 · ${c.vfx} VFX · ${c.mechaParts} 机甲部件）！`;
          setBanner(true, msg);
          host.showToast(msg);
          return;
        }
        const s = applyModPack(entry.packCache);
        selectedAvailId = null;
        renderAllLists();
        const msg = `✅ 已显式热加载【${entry.packCache.modName || entry.name}】(${s.applied} 条指令)`;
        setBanner(true, msg);
        host.showToast(msg);
      } catch (err) {
        const msg = `❌ 加载失败: ${err.message}`;
        setBanner(false, msg);
        host.showToast(msg);
      }
    }

    function confirmUnloadMod(modId) {
      if (!modId) return;
      const res = WF.ModAPI?.unloadMod?.(modId);
      selectedLoadedId = null;
      renderAllLists();
      if (res?.ok) {
        const msg = `🗑️ 已独立卸载【${res.modName}】（已清理 ${res.undone} 项 Mod 资产与逻辑钩子）`;
        setBanner(true, msg);
        host.showToast(msg);
      } else {
        setBanner(false, res?.message || '卸载失败');
      }
    }

    function renderAllLists() {
      const run = () => _renderAllListsInner();
      if (WF.UI?.preserveScroll) WF.UI.preserveScroll(win, run);
      else run();
    }

    function _renderAllListsInner() {
      const loadedEl = win.querySelector('#mod-loaded-list');
      const loadedMods = WF.ModAPI?.getLoadedMods?.() || [];
      win.querySelector('#mod-loaded-count').textContent = `${loadedMods.length} 个`;
      if (selectedLoadedId && !loadedMods.some((m) => m.modId === selectedLoadedId)) selectedLoadedId = null;

      loadedEl.innerHTML = '';
      if (!loadedMods.length) {
        loadedEl.innerHTML = '<div style="font-size:11px;color:#8da2bd;">尚未加载任何 Mod</div>';
      } else {
        loadedMods.forEach((m) => {
          const isSel = selectedLoadedId === m.modId;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'btn' + (isSel ? ' active' : '');
          row.style.cssText = `text-align:left;justify-content:space-between;display:flex;align-items:center;padding:5px 8px;font-size:11px;border-color:${isSel ? '#ff5277' : 'rgba(78,245,176,0.38)'};`;
          row.title = '单击选中查看详情 · 双击立即卸载此 Mod';
          const c = m.counts || {};
          const detail = [c.meshes ? `${c.meshes}Mesh` : '', c.icons ? `${c.icons}图标` : '', c.vfx ? `${c.vfx}VFX` : '', c.mechaParts ? `${c.mechaParts}机甲` : ''].filter(Boolean).join('·') || `${m.opsCount}ops`;
          row.innerHTML = `<span style="color:#a7f3d0;font-weight:700;">✅ ${m.modName}</span><span style="color:#8da2bd;font-size:10px;">${detail}</span>`;
          row.addEventListener('click', () => {
            selectedLoadedId = isSel ? null : m.modId;
            selectedAvailId = null;
            if (selectedLoadedId) {
              ta.value = JSON.stringify(m.pack || { modId: m.modId, folder: m.folder, files: m.files, counts: m.counts }, null, 2);
              previewBox.innerHTML = `<b style="color:#a7f3d0;">✅ 已加载 Mod：${m.modName}</b><br/>${m.description || '点击「🗑️ 显式卸载选中 Mod」或双击该行即可单独卸载并清理其全部资产。'}`;
            }
            renderAllLists();
          });
          row.addEventListener('dblclick', (e) => { e.preventDefault(); confirmUnloadMod(m.modId); });
          loadedEl.appendChild(row);
        });
      }
      btnUnloadSel.disabled = !selectedLoadedId;
      btnUnloadSel.style.opacity = selectedLoadedId ? '1' : '0.45';

      const availEl = win.querySelector('#mod-avail-list');
      const catalog = getCombinedCatalog();
      availEl.innerHTML = '';
      if (!catalog.length) {
        availEl.innerHTML = '<div style="font-size:11px;color:#8da2bd;">暂未扫描到外部 Mod（可将 Mod 目录加入 <code>mods/index.js</code>、输入目录路径或导入本地 JSON）</div>';
      } else {
        catalog.forEach((entry) => {
          const isSel = selectedAvailId === entry.id;
          const isLoaded = loadedMods.some((m) => m.modId === entry.id || m.modId === entry.packCache?.modId);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'btn' + (isSel ? ' active' : '');
          row.style.cssText = `text-align:left;justify-content:space-between;display:flex;align-items:center;padding:5px 8px;font-size:11px;border-color:${isSel ? '#ffd859' : 'rgba(148,178,218,0.28)'};`;
          row.title = '单击仅预览 · 双击或点「显式加载」应用此 Mod';
          row.innerHTML = `<span>${entry.name}${isLoaded ? ' <b style="color:#7df2b0;">[已载]</b>' : ''}</span><span style="font-size:10px;color:#9cc2ea;">${entry.badge || entry.folder || ''}</span>`;
          row.addEventListener('click', () => inspectAvailEntry(entry));
          row.addEventListener('dblclick', (e) => { e.preventDefault(); confirmLoadEntry(entry); });
          availEl.appendChild(row);
        });
      }
      btnLoadSel.disabled = !selectedAvailId;
      btnLoadSel.style.opacity = selectedAvailId ? '1' : '0.45';
    }

    renderAllLists();
    WF.EventBus?.on('modapi:modsChanged', renderAllLists);
    WF.EventBus?.on('modapi:catalogChanged', renderAllLists);

    // Auto-discover external Mods from `mods/index.js` cleanly (zero hardcoded Mod names in engine!)
    WF.ModAPI?.discoverMods?.('mods/index.js');

    win.querySelector('#btn-mod-rescan').addEventListener('click', async () => {
      const list = await WF.ModAPI?.discoverMods?.('mods/index.js');
      setBanner(true, `🔄 已扫描 mods/index.js，发现 ${list?.length || 0} 个外部 Mod 目录！`);
    });

    btnLoadSel.addEventListener('click', () => {
      const entry = getCombinedCatalog().find((e) => e.id === selectedAvailId);
      if (entry) confirmLoadEntry(entry);
    });

    btnUnloadSel.addEventListener('click', () => {
      if (selectedLoadedId) confirmUnloadMod(selectedLoadedId);
    });

    win.querySelector('#btn-mod-load-folder').addEventListener('click', async () => {
      const dir = (folderInp.value || '').trim();
      if (!dir) { setBanner(false, '请先输入 Mod 目录路径（例如 mods/my-mod）'); return; }
      try {
        const res = await WF.ModAPI.loadModDirectory(dir);
        renderAllLists();
        const msg = `📁 已直接从目录 ${res.folder} 热加载【${res.modName}】！`;
        setBanner(true, msg);
        host.showToast(msg);
      } catch (err) {
        setBanner(false, `❌ 目录加载失败: ${err.message}`);
      }
    });

    win.querySelector('#btn-mod-open-ide')?.addEventListener('click', () => {
      window.open('mod-studio/index.html', '_blank', 'noopener');
      setBanner(true, '🛠️ 已在新标签页启动独立 Mod Forge Studio IDE（与当前游戏通过 BroadcastChannel 实时热连接）！');
    });

    WF.EventBus?.on('modapi:sseApplied', (ev) => {
      if (ev?.ok) {
        setBanner(true, `⚡ Bridge Server 热重载 Mod 成功：${ev.modId || 'mod'}`);
        host.showToast?.(`⚡ Cindy/IDE 热推送 Mod 已生效：${ev.modId || 'mod'}`);
      }
    });

    win.querySelector('#btn-mod-copy-caps').addEventListener('click', () => {
      const capsJson = JSON.stringify(WF.ModAPI?.getCapabilities?.() || {}, null, 2);
      ta.value = capsJson;
      try { navigator.clipboard?.writeText(capsJson); } catch (_) {}
      setBanner(true, '🤖 已导出并复制 WF.ModAPI 完整能力 Schema！');
    });

    win.querySelector('#btn-mod-toggle-dev').addEventListener('click', () => WF.DevSandbox?.toggle?.());

    const fileInp = win.querySelector('#inp-mod-file');
    win.querySelector('#btn-mod-pick-file').addEventListener('click', () => fileInp.click());
    fileInp.addEventListener('change', () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const pack = JSON.parse(String(reader.result || ''));
          const id = pack.modId || `local_${f.name.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
          const entry = {
            id,
            name: `📂 ${pack.modName || f.name}`,
            badge: '本地导入',
            desc: pack.description || `来自本地文件 ${f.name}`,
            source: 'local',
            packCache: pack,
          };
          localImports.set(id, entry);
          inspectAvailEntry(entry);
          setBanner(true, `📂 已导入【${f.name}】到预览区（尚未加载），确认后点「✅ 显式加载选中 Mod」或双击应用！`);
        } catch (err) {
          setBanner(false, `❌ 本地文件 JSON 解析失败: ${err.message}`);
        }
        fileInp.value = '';
      };
      reader.readAsText(f, 'utf-8');
    });

    win.querySelector('#btn-mod-export').addEventListener('click', () => {
      ta.value = JSON.stringify(exportCurrentModPack(), null, 2);
      setBanner(true, '📤 已导出当前角色能力、词条黑名单与高阶宝石配置到检视器！');
    });

    win.querySelector('#btn-mod-download').addEventListener('click', () => {
      const txt = ta.value || JSON.stringify(exportCurrentModPack(), null, 2);
      const blob = new Blob([txt], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'custom-pack.wfmod.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBanner(true, '💾 已下载 custom-pack.wfmod.json');
    });

    win.querySelector('#btn-mod-dryrun').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(ta.value);
        const ev = WF.ModAPI.evaluateMod(parsed);
        setBanner(ev.valid, ev.valid
          ? `✅ 预检通过！${ev.budgetReport.opsCount} 条指令 · 60 FPS 粒子预算 ${ev.budgetReport.estParticleBudget}/240`
          : `❌ 发现 ${ev.errors.length} 处错误：${ev.errors[0].path} — ${ev.errors[0].message}`);
      } catch (err) {
        setBanner(false, `❌ JSON 语法错误: ${err.message}`);
      }
    });

    win.querySelector('#btn-mod-apply').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(ta.value);
        const s = applyModPack(parsed);
        selectedAvailId = null;
        renderAllLists();
        setBanner(true, `✅ 已热加载编辑器 Mod（执行 ${s.applied} 条指令）`);
      } catch (err) {
        setBanner(false, `❌ Mod 校验/加载失败: ${err.message}`);
      }
    });
  }

  const plugin = {
    id: 'mod-studio',
    exportCurrentModPack,
    applyModPack,
    init(host) {
      _host = host;
      injectUI(host);
    },
  };

  WF.ModStudio = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/mod-studio.js loaded — Pure Generic Mod Loader (zero hardcoded mods) active!');
})();
