/* TorchLight UE4 → UE5 宏迁移计划 · 交互脚本（无外部依赖） */
(function () {
  var root = document.documentElement;
  try { var t = localStorage.getItem('tl-mig-theme'); if (t) root.setAttribute('data-theme', t); } catch (e) {}
  var tb = document.getElementById('themeBtn');
  if (tb) tb.addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', cur);
    try { localStorage.setItem('tl-mig-theme', cur); } catch (e) {}
  });

  // 复制按钮
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button.copy');
    if (!b) return;
    var el = document.getElementById(b.getAttribute('data-target'));
    if (!el) return;
    var txt = el.innerText;
    var done = function () { var o = b.textContent; b.textContent = '已复制 ✓'; setTimeout(function () { b.textContent = o; }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallback(txt); done(); });
    else { fallback(txt); done(); }
  });
  function fallback(txt) {
    var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
  }

  // 顶部搜索 → 矩阵页
  var ts = document.getElementById('topSearch');
  if (ts) ts.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      var base = ts.getAttribute('data-base') || '';
      location.href = base + 'matrix.html#q=' + encodeURIComponent(ts.value.trim());
    }
  });

  // ---------------------------------------------------------------- 矩阵
  var host = document.getElementById('matrix');
  if (!host || !window.TL_INDEX) return;
  var DATA = window.TL_INDEX, E = window.TL_ENUM;
  var FILTERS = [
    ['f', '功能域', E.func], ['a', '作者', null], ['c', '配置类', null], ['rt', '根因归类', E.root],
    ['us', 'UE5 现状', E.ue5], ['d', '处置', E.disp], ['e', '工作量', E.effort], ['mf', '宏去留', E.fate], ['rv', '审核', E.review]
  ];
  var GROUPS = [['', '不分组'], ['f', '按功能域分组'], ['a', '按作者分组'], ['d', '按处置分组'], ['c', '按配置类分组'], ['rt', '按根因分组'], ['us', '按UE5现状分组']];
  var COLS = [
    ['n', '宏名', 'mn'], ['t', '一句话说明', ''], ['f', '功能域', ''], ['a', '作者', ''], ['rt', '根因归类', ''],
    ['us', 'UE5 现状', ''], ['d', '处置', ''], ['e', '工作量', ''], ['mf', '宏去留', ''], ['nb', '#if 块', 'num'], ['ng', '游戏引用', 'num'], ['rv', '审核', '']
  ];
  var state = { q: '', g: '', sort: 'o', dir: 1 };
  FILTERS.forEach(function (f) { state[f[0]] = ''; });

  function label(key, v) {
    if (key === 'f') return (E.func[v] || v);
    if (key === 'rt') return (E.root[v] || v);
    if (key === 'us') return (E.ue5[v] || v);
    if (key === 'd') return (E.disp[v] || v);
    if (key === 'e') return (E.effort[v] || v);
    if (key === 'mf') return (E.fate[v] || v);
    if (key === 'rv') return (E.review[v] || v);
    return v;
  }
  function chipClass(key, v) {
    if (key === 'd') return 'chip d-' + v;
    if (key === 'us') return 'chip u-' + v;
    if (key === 'mf') return 'chip f-' + v;
    if (key === 'rv') return 'chip ' + (v === 'r1' || v === 'r2' ? 'rv-ok' : v === 'pending' ? 'rv-none' : 'rv-fix');
    return 'chip';
  }

  // 工具栏
  var tb2 = document.createElement('div'); tb2.className = 'toolbar';
  var qi = document.createElement('input'); qi.type = 'search'; qi.placeholder = '搜索：宏名 / 说明 / 根因 / 文件路径 / CL（空格分隔多个关键字）'; tb2.appendChild(qi);
  var sels = {};
  FILTERS.forEach(function (f) {
    var s = document.createElement('select'); s.setAttribute('data-k', f[0]);
    var counts = {}; DATA.forEach(function (r) { var v = r[f[0]]; counts[v] = (counts[v] || 0) + 1; });
    var keys = f[2] ? Object.keys(f[2]).filter(function (k) { return counts[k]; }) : Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    s.innerHTML = '<option value="">' + f[1] + '：全部</option>' + keys.map(function (k) {
      return '<option value="' + k + '">' + label(f[0], k) + '（' + counts[k] + '）</option>';
    }).join('');
    tb2.appendChild(s); sels[f[0]] = s;
  });
  var gs = document.createElement('select');
  gs.innerHTML = GROUPS.map(function (g) { return '<option value="' + g[0] + '">' + g[1] + '</option>'; }).join('');
  tb2.appendChild(gs);
  var rb = document.createElement('button'); rb.textContent = '重置'; tb2.appendChild(rb);
  var cb = document.createElement('button'); cb.textContent = '导出 CSV'; tb2.appendChild(cb);
  var cnt = document.createElement('span'); cnt.className = 'count'; tb2.appendChild(cnt);
  host.appendChild(tb2);
  var tbl = document.createElement('table'); host.appendChild(tbl);

  function readHash() {
    var h = location.hash.replace(/^#/, ''); if (!h) return;
    h.split('&').forEach(function (kv) {
      var p = kv.split('='); if (p.length < 2) return;
      var k = decodeURIComponent(p[0]), v = decodeURIComponent(p.slice(1).join('='));
      if (k in state) state[k] = (k === 'dir') ? (+v || 1) : v;
    });
  }
  function writeHash() {
    var parts = [];
    Object.keys(state).forEach(function (k) {
      if (k === 'sort' && state[k] === 'o') return; if (k === 'dir' && state[k] === 1) return;
      if (state[k] !== '' && state[k] != null) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(state[k]));
    });
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  }
  function syncUI() {
    qi.value = state.q; gs.value = state.g;
    FILTERS.forEach(function (f) { sels[f[0]].value = state[f[0]]; });
  }
  function rows() {
    var toks = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var out = DATA.filter(function (r) {
      for (var i = 0; i < FILTERS.length; i++) { var k = FILTERS[i][0]; if (state[k] && r[k] !== state[k]) return false; }
      for (var j = 0; j < toks.length; j++) if (r.s.indexOf(toks[j]) < 0) return false;
      return true;
    });
    var key = state.sort, dir = state.dir;
    out.sort(function (a, b) {
      var x = a[key], y = b[key];
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir || (a.o - b.o);
      x = label(key, x) + ''; y = label(key, y) + '';
      return x.localeCompare(y, 'zh-CN') * dir || (a.o - b.o);
    });
    if (state.g) {
      var gk = state.g;
      out.sort(function (a, b) { return (label(gk, a[gk]) + '').localeCompare(label(gk, b[gk]) + '', 'zh-CN'); });
    }
    return out;
  }
  function cell(r, c) {
    var k = c[0], v = r[k];
    if (k === 'n') return '<td class="mn"><a href="macros/' + v + '.html">' + v.replace(/_/g, '_<wbr>') + '</a><div class="count">' + r.c + ' = ' + r.v + '</div></td>';
    if (k === 't') return '<td>' + (r.t || '') + '</td>';
    if (k === 'nb' || k === 'ng') return '<td class="num">' + (v || 0) + '</td>';
    if (k === 'f' || k === 'a' || k === 'rt' || k === 'e') return '<td><span class="chip">' + label(k, v) + '</span></td>';
    return '<td><span class="' + chipClass(k, v) + '">' + label(k, v) + '</span></td>';
  }
  function render() {
    var rs = rows();
    var head = '<thead><tr>' + COLS.map(function (c) {
      var cls = 'sortable' + (state.sort === c[0] ? (state.dir > 0 ? ' asc' : ' desc') : '');
      return '<th class="' + cls + '" data-k="' + c[0] + '">' + c[1] + '</th>';
    }).join('') + '</tr></thead>';
    var body = [], lastG = null;
    rs.forEach(function (r) {
      if (state.g) {
        var gv = label(state.g, r[state.g]);
        if (gv !== lastG) {
          var n = rs.filter(function (x) { return label(state.g, x[state.g]) === gv; }).length;
          body.push('<tr class="grp"><td colspan="' + COLS.length + '">' + gv + '　<span class="count">' + n + ' 条</span></td></tr>');
          lastG = gv;
        }
      }
      body.push('<tr>' + COLS.map(function (c) { return cell(r, c); }).join('') + '</tr>');
    });
    tbl.innerHTML = head + '<tbody>' + body.join('') + '</tbody>';
    cnt.textContent = '共 ' + rs.length + ' / ' + DATA.length + ' 条';
    writeHash();
  }
  tbl.addEventListener('click', function (ev) {
    var th = ev.target.closest('th.sortable'); if (!th) return;
    var k = th.getAttribute('data-k');
    if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = 1; }
    render();
  });
  qi.addEventListener('input', function () { state.q = qi.value.trim(); render(); });
  FILTERS.forEach(function (f) { sels[f[0]].addEventListener('change', function () { state[f[0]] = sels[f[0]].value; render(); }); });
  gs.addEventListener('change', function () { state.g = gs.value; render(); });
  rb.addEventListener('click', function () { Object.keys(state).forEach(function (k) { state[k] = ''; }); state.sort = 'o'; state.dir = 1; syncUI(); render(); });
  cb.addEventListener('click', function () {
    var rs = rows();
    var hdr = ['宏名', '配置类', '值', '说明', '功能域', '作者', '根因归类', 'UE5现状', '处置', '工作量', '宏去留', '#if块', '游戏引用', '审核'];
    var lines = [hdr.join(',')].concat(rs.map(function (r) {
      return [r.n, r.c, r.v, r.t, label('f', r.f), r.a, label('rt', r.rt), label('us', r.us), label('d', r.d), r.e, label('mf', r.mf), r.nb, r.ng, label('rv', r.rv)]
        .map(function (x) { x = (x == null ? '' : x + ''); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',');
    }));
    var blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tl-macro-migration.csv'; a.click();
  });
  window.addEventListener('hashchange', function () { readHash(); syncUI(); render(); });
  readHash(); syncUI(); render();
})();
