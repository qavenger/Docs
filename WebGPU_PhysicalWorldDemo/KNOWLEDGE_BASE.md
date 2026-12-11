# WebGPU_PhysicalWorldDemo · 工程知识库与避坑规范（Knowledge Base）

> **每次修改代码、UI、Shader 或架构前，必须先查阅本知识库**，避免重复踩坑！

---

## 1. UI 与滚动条铁律（高频易复发！）

### 1.1 严禁在可滚动容器内裸写 `.innerHTML = ''` / `.innerHTML = ...` 重建 DOM
- **现象**：用户把带滚动条的列表/面板（垂直 `overflow-y: auto` 或横向 `overflow-x: auto`）滚到后面后，点击其中某一项触发重绘，滚动条瞬间跳回起点 `0`，操作极度痛苦。
- **根因**：
  1. `el.innerHTML = ''` 会瞬间将内容高度/宽度坍缩为 `0`，浏览器立刻把 `scrollTop`/`scrollLeft` 钳回 `0`；
  2. 点击动作触发 `EventBus` 事件（如 `skills:updated` / `mecha:foundryWeld`）时往往导致**同帧二次重绘**——第一次重绘已经把滚动条归零，第二次重绘再读 `scrollTop` 就永远是 `0`。
- **强制规范**：
  1. **所有面板重绘函数**必须包裹在通用引擎服务 **`WF.UI.preserveScroll(rootEl, renderFn, { resetIds })`**（定义于 `core/registry.js`）中执行！它自带嵌套深度持锁（解决同帧双次重绘覆盖），自动抓取并同步+rAF 恢复 `root`、全部可滚动子元素与最近可滚动祖先的 `scrollTop` 和 `scrollLeft`。
  2. 只有在用户**主动切换不同分类标签页 / 不同 3D 挂点**时，才通过 `resetIds: ['mc-wh-list']` 或 `resetIds: ['hg-part-cards']` 显式重置内层列表滚动条。
  3. 横向滚动条（如 `.hg-strip`）必须调用 **`WF.UI.enableHorizontalWheel(el)`**，让 PC 鼠标滚轮悬停时直接横向滚动。
  4. **纯选中高亮切换**优先原地 `classList.toggle` 更新，不要整块销毁重建。

### 1.2 严禁弹窗居中遮挡中央 3D 主视角
- 所有功能大面板（`#win-mecha`、`#win-equip`、`#win-spells`、`#win-stronghold`、`#win-mod-studio`）必须默认**侧边停靠**，支持标题栏拖拽与 `⇄` 左右切换；
- 桌面端开启侧边面板时，`app.js` 的 `uiCamOffsetX` 自动把 3D 角色/机甲平移至未遮挡半屏正中央；
- 独立 3D 场景（如机甲工厂台架）采用全 3D 锚点 + 底部细条交互，不遮挡中央主体。

### 1.3 策划案 `iframe` 高度防无限增长法则
- `design-plan/shared/plan-embed.js` 上报高度时**严禁**读取 `document.documentElement.scrollHeight`（会与父页加 padding 形成正反馈无限拉长滚动条）；必须只测量 `.mod-wrap` 的真实固有高度 `getBoundingClientRect().height`。

---

## 2. WebGPU 渲染与性能铁律

### 2.1 严禁双重 `requestAnimationFrame(frame)` 调度
- `app.js` 主循环 `frame(now)` 顶部已统一调度一次 `requestAnimationFrame(frame)`；
- **任何提前 `return` 的分支绝对禁止再写 `requestAnimationFrame(frame)`**，否则每帧回调数按 $2^N$ 指数爆炸，半秒内直接把主线程与 GPU 队列卡死！

### 2.2 WebGPU Core 规范：单 Compute Stage 最多 8 个 Storage Buffer
- 任意 Compute Shader BindGroupLayout 中的 `storage` / `read-only-storage` 绑定数必须 **≤ 8**；超出会触发校验错误导致全屏黑屏（MacCormack 必须拆分为独立 `WIND_MC_WGSL` 4/6 绑定）。

### 2.3 3D 流体 Shader 邻域读取带宽优化
- 3D 风场 6 邻域扩散/散度/压力投影/BFECC 钳制必须直接按一维体素索引读取 6 次，禁止调用 8-load 三线性采样辅助函数（会放大 7× 显存带宽导致掉帧）。

### 2.4 3D 场景内高频投影标签优化
- 随相机每帧更新位置的 3D 锚点标签（`.hg-pin`）禁止使用 `backdrop-filter: blur(...)` 和频繁写 `left/top`；统一改用 `transform: translate3d(x, y, 0)` + 整数坐标脏检查。

### 2.5 工厂帧耗与风场降档
- 当前只有室外地形、植被和倒木采样方向光阴影图。修改渲染路径后，分别检查台架、试车场和返回大世界时的阴影绘制次数，同时验证室外阴影开关。
- 比较配装性能时，固定机位、视口、风场算法和网格，采样前后核对档位。工厂帧率徽章复用主循环的实测读数，首次采样前显示占位。
- 切到策划案时，宿主有时仍报告游戏处于前台，却只按约 1 Hz 调用绘制。风场降档计时需排除这种空等。复测时同时覆盖切页返回和前台持续重载两种情况。

---

## 3. 机甲 2.0 架构与玩法铁律

- **四层工业物理架构（`core/mecha-v2.js`）**：
  - 必选核心三件套：`底盘 (legs)` + `骨架 (frames: S/M/L/XL × humanoid/tank/carrier)` + `动力引擎 (core: maxTons & maxMW)`；
  - 正交外壳：`躯干装甲 (armors: 裸骨/轻/中/重/工程/泰坦甲 + SP外挂装甲片)`，与骨架尺寸彻底解耦；
  - **标准工业接口/插头体系（`SOCKET_STANDARDS` · 彻底废除抽象背部槽点数）**：
    - `P-STD`（标准推进）、`P-HEAVY`（重型高推，向下兼容 `P-STD`，L/XL 专用）、`T-LIGHT`（轻型导轨）、`T-HEAVY`（重型硬点，向下兼容 `T-LIGHT`）、`T-TITAN`（泰坦超重基座，独占圣殿双塔）、**`F-MAGLEV`（悬浮磁浮科技接口，空域悬浮零穿模）**；
    - 内置装甲由 `getShellLayout(frame, shellStyle)` 选定壳体剖面、甲板与安装座，`meshes/mecha-shells.js` 用同一份尺寸建模。各尺寸应在统一画幅下能凭轮廓辨认。显式指定自有网格的 Mod 保留其安装基准，旧式外形可回退到 `ARMOR_ENVELOPES`。
    - 背挂以法兰为原点，`mecha:socket_strut` 支架沿 `FIK.makeBoneMatrix` 的 `-Y` 轴连接舱壁。肩座、活动臂、双手武器、工厂标注和发射口均从实际安装基准取坐标。磁浮件须留出上方塔顶空间。
    - 改重甲后用实际绘制矩阵及网格三角形复查。覆盖空挂点、同侧肩炮与盾臂、双手链斧横握杆的最大回扫、双甲板与机翼，以及战车炮塔相对车体整圈回转。承力轴与插座的接触需与外甲干涉分别计数。
    - 键位绑定与快捷栏必须使用 `getSockets()` 稳定索引，严禁使用压缩后的 `loadout.back` 索引（防止空推进口被战术件抢占 `[SPACE]`）；
    - `equipPart`/`unequipPart` 变更 `maxSP` 时必须按比例同步 `curSP` 防止拔插白嫖回盾；`ModAPI.equipMechaLoadout` 与 `unregisterPart` 必须同步更新 `loadout.socketMap` 与 `syncBackList()`。
  - 真实 TWR 飞行法则：`TWR ≥ 1.0` 稳定飞行、`0.50 ≤ TWR < 1.0` 降级低空跃跳、`< 0.50` 过重禁飞；
  - 方案 4 实战循环：独立 SP 外挂装甲片 + 骨架结构耐久 + 击毁测试场重装原型机触发断肢掉落与回收解锁。
- **S/M/L/XL 缩放与奇观边界**：
  - 玩家可驾驶 4 阶：`S 3.6m (0.90×)` / `M 5.8–6.5m (1.48–1.62×)` / `L 10.5–11.5m (2.62–2.86×)` / `XL 19.5m (4.85×)`；
  - 50m 奇观级保留定制能力但**不可玩家直接驾驶**，定位为移动中转站/据点。

---

## 4. 工程工作流与 Git 规范

- **Git 分支铁律**：用户明确要求提交与推送**一律直接在 `main` 主干进行**，禁止另建 feature 分支；仅在用户明确要求提交/推送时才执行 `git commit / git push`。
- **代码修改验证清单**：
  1. `node --check` 全部改动文件；
  2. 浏览器实机打开验证 0 控制台报错 + 60 FPS；
  3. 凡改动带滚动条的 UI，必测「滚动到中后段 → 点击内部项 → 验证 `scrollTop`/`scrollLeft` 不回弹为 0」。
