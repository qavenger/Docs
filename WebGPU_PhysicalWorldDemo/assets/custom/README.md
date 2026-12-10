# 用户自定义资产与内容包目录 (`assets/custom/`)

本目录专为用户自定义扩展设计，**无需修改或重新发布主引擎代码**即可新增或替换内容：

## 1. 目录加载优先级
- 游戏先加载公共默认资产 `assets/builtin/`；
- 再加载本目录 `assets/custom/`；
- **同 ID 自动覆写**（替换默认模型/装备/技能外观），**新 ID 自动追加**进装备掉落池、换装衣柜和技能栏；
- 清空或删除本目录中的文件，游戏自动无缝回退至公共默认资产运行。

## 2. 如何免整体更新添加新内容
- **方式 A（推荐，纯数据 JSON）**：在 `assets/custom/manifest.json` 的 `"packs"` 数组中加入你的 `.json` 文件路径（支持新增装备、词缀、技能元素、特效预设）。
- **方式 B（自定义 3D 模型或高级 JS 行为钩子）**：在 `assets/custom/manifest.json` 的 `"scripts"` 数组中加入 `.js` 脚本，调用：
  - `WF.Services.assets.registerFactory('armor:my_helm', () => ..., 'custom')`
  - `WF.Behaviors.register('my_custom_behavior', (ctx, params) => { ... })`
  - `WF.Registry.registerItem({ ... })`
- **方式 C（网页内免刷新热导入）**：打开顶部菜单 `🎒 装备/背包` → 点击 `📥 导入自定义JSON`，直接粘贴或上传 JSON 立即生效！
