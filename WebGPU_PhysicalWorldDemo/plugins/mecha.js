// plugins/mecha.js — Titanfall × Warhammer 40K Modular 3D Mecha:
//   - Orbital Sky-Drop Summoning -> Physical Parked Mecha -> Walk Up & Press [M] to Board!
//   - Long-Range Emergency Eject (~28m) + 5.0-Second Meltdown Countdown -> 85kN Titan Blast!
//   - Dedicated 5-Slot Mecha Cockpit Hotbar (Left Arm / Right Arm / Back Hardpoints Active / Core Skill / Eject)
//   - Articulated High-Craft 3D WebGPU Meshes & Procedural Skeletal Animations (Striding Legs, Spinning 6x6 Wheels,
//     Tripod Spider Gait, Flapping Seraphim Wings, Independent Left/Right Arm Recoil & Slash)!
(function () {
  const WF = (window.WF = window.WF || {});

  const PARTS = {
    legs: [
      { id: 'dread',    name: '🛡️ 双足无畏',   mass: 2.2, spd: 9.2,  shield: 1200, wpnPen: 0.35, meleeMul: 1.20, rangeMul: 1.00, blastMul: 1.06, spreadMul: 1.00, coolBonus: 1.00, passive: '泰坦重踏：近战臂载威力+20%，重踏震地并碾断林木', desc: '[重型双足] 近战+20% · 下盘独立迈步+重踏震地，高防抗击飞' },
      { id: 'sentinel', name: '🦿 反关节哨戒', mass: 1.1, spd: 14.8, shield: 760,  wpnPen: 0.25, meleeMul: 1.05, rangeMul: 1.04, blastMul: 1.00, spreadMul: 0.90, coolBonus: 1.08, passive: '猎手跃迁：超长冲刺(38m/s)，冲刺后2.5s火力+25%', desc: '[高速跃进] 冲刺距+32% · 冲刺后2.5s火力+25%并触发气浪' },
      { id: 'hexapod',  name: '🕷️ 六足毒蛛',   mass: 1.6, spd: 11.4, shield: 980,  wpnPen: 0.12, meleeMul: 1.00, rangeMul: 1.15, blastMul: 1.00, spreadMul: 0.50, coolBonus: 1.05, passive: '稳态炮台：360°零侧滑，弹道散射-50%且射程+15%', desc: '[全向稳态] 零侧滑 · 弹道散射-50% & 远程射程+15%' },
      { id: 'wheeled',  name: '🏎️ 六轮突击',   mass: 1.3, spd: 18.6, shield: 820,  wpnPen: 0.20, meleeMul: 1.00, rangeMul: 1.00, blastMul: 1.00, spreadMul: 1.10, coolBonus: 1.05, passive: '漂移撞角：高速冲撞1.8×伤击飞，漂移气流风冷散热+35%', desc: '[阿克曼轮式] 汽车转向/倒车 · 高速撞飞1.8×伤 · 漂移散热+35%' },
      { id: 'tracked',  name: '🚜 重型履带',   mass: 3.4, spd: 8.6,  shield: 1750, wpnPen: 0.00, meleeMul: 1.00, rangeMul: 1.08, blastMul: 1.22, spreadMul: 0.75, coolBonus: 0.95, passive: '移动堡垒：0%蓄力惩罚 · 爆炸溅射范围+22% · 履带碾压', desc: '[双履带坦克] 原地差速转向 · 0%蓄力惩罚 · 爆炸范围+22%' },
      { id: 'hover',    name: '🛸 灵能悬浮',   mass: 1.0, spd: 16.0, shield: 900,  wpnPen: 0.10, meleeMul: 1.00, rangeMul: 1.06, blastMul: 1.05, spreadMul: 0.95, coolBonus: 1.22, passive: '灵能滑翔：低摩擦漂移 · 散热+22% · 冲刺遗留电浆尾迹', desc: '[反重力滑行] 低摩擦漂移压弯 · 散热+22% · 冲刺电浆尾迹' },
    ],
    torso: [
      // 🪶 Light Tier (Scale 1.04–1.08× · 2–3 Slots · Fast Turn, Fast Cooling, Recon Utility!)
      { id: 'scout',           name: '🪶 锐翼轻躯 (轻·2槽)',      tier: '轻型', scaleMul: 1.04, armOff: 1.02, slots: 2, mass: 0.7, shield: 240,  spdMul: 1.16, allowSpell: false,
        dmgMul: 0.92, rangeMul: 0.92, blastMul: 0.90, heatCapMul: 0.85, coolMul: 1.32,
        skillId: 'stealth', skillIcon: '👻', skillName: '光学隐身', skillDur: 4.5, skillCd: 10.0, skillCol: '#56f0ff',
        skillDesc: '光学迷彩隐身 4.5s：怪物丢失仇恨、移速+35%，破隐首击触发 2.2× 伏击暴击！',
        desc: '[轻型 1.04×·散热+32%] 极速转向 · 专属技：👻光学隐身(脱战+2.2×伏击)' },
      { id: 'scout_orb',       name: '🔮 球形侦察核 (轻·3槽)',    tier: '轻型', scaleMul: 1.08, armOff: 1.06, slots: 3, mass: 0.9, shield: 320,  spdMul: 1.12, allowSpell: false,
        dmgMul: 0.96, rangeMul: 1.04, blastMul: 0.95, heatCapMul: 0.92, coolMul: 1.26,
        skillId: 'scan_pulse', skillIcon: '📡', skillName: '战术扫描', skillDur: 5.0, skillCd: 9.0, skillCol: '#4ef5b0',
        skillDesc: '释放 28m 雷达扫描波：标记增伤 +35%、减速敌人并磁吸周遭资源！',
        desc: '[轻型 1.08×·散热+26%] 球形陀螺3槽 · 专属技：📡战术扫描(增伤+35%+聚资源)' },
      // ⚙️ Medium Tier (Scale 1.44–1.48× · 4 Slots · Balanced Firepower & Range!)
      { id: 'standard',        name: '⚙️ 圣殿斜甲 (中·4槽)',      tier: '中型', scaleMul: 1.44, armOff: 1.16, slots: 4, mass: 1.6, shield: 560,  spdMul: 1.00, allowSpell: false,
        dmgMul: 1.12, rangeMul: 1.10, blastMul: 1.06, heatCapMul: 1.05, coolMul: 1.05,
        skillId: 'aegis_field', skillIcon: '🛡️', skillName: '圣殿力场', skillDur: 5.0, skillCd: 11.0, skillCol: '#ffd859',
        skillDesc: '展开 5.0s 金蓝圣殿偏转力场：每 1.2s 脉冲震飞近身敌人并降低热量累积！',
        desc: '[中型 1.44×·威力+12%/射程+10%] 圣殿重胸甲 · 专属技：🛡️圣殿力场' },
      { id: 'arcane',          name: '💎 魔导双棱晶 (中·4槽)',    tier: '中型', scaleMul: 1.46, armOff: 1.18, slots: 4, mass: 1.5, shield: 500,  spdMul: 1.04, allowSpell: true,
        dmgMul: 1.16, rangeMul: 1.14, blastMul: 1.10, heatCapMul: 1.12, coolMul: 1.10,
        skillId: 'arcane_surge', skillIcon: '✨', skillName: '灵脉超导', skillDur: 5.5, skillCd: 11.0, skillCol: '#c084fc',
        skillDesc: '灵脉超导 5.5s：热量消耗减半、施法无惩罚并爆发 6 跳奥术连锁电弧！',
        desc: '[中型 1.46×·威力+16%/射程+14%] 同步施法 · 专属技：✨灵脉超导(热耗减半+链雷)' },
      { id: 'valkyrie',        name: '🦅 女武神V躯 (中·4槽)',     tier: '中型', scaleMul: 1.48, armOff: 1.22, slots: 4, mass: 1.7, shield: 580,  spdMul: 1.07, allowSpell: false,
        dmgMul: 1.18, rangeMul: 1.12, blastMul: 1.08, heatCapMul: 1.06, coolMul: 1.15,
        skillId: 'afterburner', skillIcon: '🚀', skillName: '音爆加力', skillDur: 3.5, skillCd: 9.0, skillCol: '#ff9438',
        skillDesc: '点燃双涡轮音爆加力 3.5s：移速暴涨 +65%，身后留下烈焰飓风灼烧尾迹！',
        desc: '[中型 1.48×·威力+18%/射程+12%] V型强袭 · 专属技：🚀音爆加力(+65%移速火尾)' },
      // 🏰 Heavy Tier (Scale 2.02–2.06× · 5–6 Slots · Heavy Long-Range Siege Firepower!)
      { id: 'bastion',         name: '🏰 六棱重堡 (重·6槽)',      tier: '重型', scaleMul: 2.02, armOff: 1.34, slots: 6, mass: 3.4, shield: 1180, spdMul: 0.88, allowSpell: false,
        dmgMul: 1.38, rangeMul: 1.28, blastMul: 1.25, heatCapMul: 1.30, coolMul: 0.95,
        skillId: 'siege_anchor', skillIcon: '🏰', skillName: '攻城锚定', skillDur: 6.0, skillCd: 12.0, skillCol: '#ffad42',
        skillDesc: '打入重型地锚 6.0s：移速降低但武器威力 +55%、射程 +30%、热量累积减半！',
        desc: '[重型 2.02×·威力+38%/射程+28%/热容+30%] 6槽重堡 · 专属技：🏰攻城锚定' },
      { id: 'juggernaut',      name: '🛡️ 穹顶龟甲 (重·5槽)',      tier: '重型', scaleMul: 2.06, armOff: 1.38, slots: 5, mass: 3.8, shield: 1420, spdMul: 0.85, allowSpell: false,
        dmgMul: 1.42, rangeMul: 1.26, blastMul: 1.30, heatCapMul: 1.38, coolMul: 0.92,
        skillId: 'dome_barrier', skillIcon: '🔰', skillName: '绝对穹顶', skillDur: 5.5, skillCd: 12.0, skillCol: '#ff5277',
        skillDesc: '展开 7.5m 猩金绝对能量穹顶 5.5s：持续强力弹开并震伤一切试图靠近的敌人！',
        desc: '[重型 2.06×·威力+42%/溅射+30%/热容+38%] 龟甲穹顶 · 专属技：🔰绝对穹顶力场' },
      // ⛪ Boss Colossal Tier (Scale 2.85–2.88× · 8 Slots · Colossal Boss-Grade Power & Reach!)
      { id: 'titan_cathedral', name: '⛪ 铸造泰坦圣躯 (Boss·8槽)', tier: 'Boss巨型', scaleMul: 2.88, armOff: 1.50, slots: 8, mass: 9.5, shield: 2800, spdMul: 0.72, allowSpell: false,
        dmgMul: 1.85, rangeMul: 1.55, blastMul: 1.55, heatCapMul: 1.65, coolMul: 0.85,
        skillId: 'imperator_wrath', skillIcon: '🔔', skillName: '圣钟天罚', skillDur: 5.0, skillCd: 15.0, skillCol: '#ffe066',
        skillDesc: '敲响帝国战争圣钟：22m 42kN 震荡清场、瞬间泄热 45% 并呼唤 4 道轨道等离子轰击！',
        desc: '[Boss 2.88×·威力+85%/射程+55%/热容+65%] 8槽神机 · 专属技：🔔圣钟天罚' },
      { id: 'titan_leviathan', name: '🐉 利维坦巨躯 (Boss·8槽)',   tier: 'Boss巨型', scaleMul: 2.85, armOff: 1.48, slots: 8, mass: 8.8, shield: 2550, spdMul: 0.75, allowSpell: true,
        dmgMul: 1.80, rangeMul: 1.52, blastMul: 1.50, heatCapMul: 1.60, coolMul: 0.88,
        skillId: 'leviathan_rift', skillIcon: '🌌', skillName: '星穹裂域', skillDur: 5.5, skillCd: 14.0, skillCol: '#5effb8',
        skillDesc: '撕开 18m 星穹虚空裂域 5.5s：巨型引力井聚怪并降下双联翡翠紫雷轰击！',
        desc: '[Boss 2.85×·威力+80%/射程+52%/热容+60%] 同步施法 · 专属技：🌌星穹裂域' },
    ],
    core: [
      { id: 'plasma',   name: '⚡ 等离子炉', icon: '⚡', activeName: '等离子超载波', mass: 0.6, heatMax: 100, coolRate: 18, dmgMul: 1.35, rgb: [1.0, 0.54, 0.16], col: '#ff9438', desc: '火力+35%，主动释放 13m 灼热等离子冲击波泄热！' },
      { id: 'arcane',   name: '🔮 灵脉核心', icon: '🔮', activeName: '奥术脉冲新星', mass: 0.4, heatMax: 125, coolRate: 22, dmgMul: 1.22, rgb: [0.76, 0.48, 1.0], col: '#c084fc', desc: '主动引爆奥术雷暴并触发 5 跳连锁闪电！' },
      { id: 'cryo',     name: '❄️ 液氮冷炉', icon: '❄️', activeName: '液氮蒸汽冰环', mass: 0.5, heatMax: 185, coolRate: 30, dmgMul: 1.12, rgb: [0.38, 0.92, 1.0], col: '#56e6ff', desc: '主动急冷清空全部热量并冻结 13m 四周敌人！' },
      { id: 'void',     name: '🌑 奇点暗核', icon: '🌑', activeName: '奇点引力坍缩', mass: 0.7, heatMax: 140, coolRate: 24, dmgMul: 1.28, rgb: [0.88, 0.28, 1.0], col: '#e042ff', desc: '主动在目标点撕开 15m 虚空引力井聚怪吸资源！' },
    ],
    // Independent Left & Right Shoulder Hardpoints (strictly 2 slots: Left Shoulder + Right Shoulder, optional!)
    shoulder: [
      { id: 'railcannon', name: '⚡ 电磁轨道炮',   icon: '⚡', mass: 0.9, power: 50, cd: 2.8, desc: '肩扛超高速穿甲电磁炮：发射 46m 贯通电弧光束！' },
      { id: 'silo',       name: '🎯 八联导弹井',   icon: '🎯', mass: 0.8, power: 46, cd: 3.2, desc: '肩部八联垂发巢：自动索敌+主动齐射 6 枚追踪爆破导弹！' },
      { id: 'pdlaser',    name: '🔦 点防激光塔',   icon: '🔦', mass: 0.25, power: 20, cd: 1.6, desc: '肩部近防激光炮塔：周期点射近身敌人+主动三连激光脉冲！' },
      { id: 'micromis',   name: '🚀 蜂群微导巢',   icon: '🚀', mass: 0.35, power: 26, cd: 1.8, desc: '肩部蜂群微导发射巢：高频自动+主动齐射 4 发微型追踪火箭！' },
      { id: 'sh_mortar',  name: '💣 攻城重迫击炮', icon: '💣', mass: 1.1, power: 58, cd: 3.6, desc: '肩部大口径曲射迫击炮：高抛轰出 2 发炽热熔岩重炮弹！' },
      { id: 'sh_flak',    name: '🛡️ 电弧拦截荚',   icon: '🛡️', mass: 0.5, power: 28, cd: 3.0, desc: '肩部近防 EMP 干扰弹：引爆 16m 电磁震荡幕击退并麻痹敌群！' },
    ],
    // Dorsal Back Hardpoint Matrix (uses Torso slot capacity; primary back_0 driven by [SPACE] by default!)
    back: [
      // Mobility & Thermal Back Modules (Hold [SPACE]!)
      { id: 'wings',       name: '🪽 炽天使飞翼',     icon: '🪽', slots: 2, mass: 0.8, power: 24, spdBonus: 1.8, holdMode: 'flight', desc: '占2槽·按住[SPACE]离地飞行：喷射升空越过障碍，持续升温，过热后自动降落！' },
      { id: 'thruster',    name: '🔥 矢量推进器',     icon: '🔥', slots: 1, mass: 0.5, power: 18, spdBonus: 1.2, holdMode: 'boost',  desc: '占1槽·按住[SPACE]超速推进：双矢量喷口点火，以远超 Shift 的极速贴地突进！' },
      { id: 'radiator',    name: '🌀 涡轮散热风扇',   icon: '🌀', slots: 1, mass: 0.3, power: 10, spdBonus: 0.6, holdMode: 'cool',   desc: '占1槽·按住[SPACE]强力散热：双涡轮高速旋转狂降热量/加速解热并吹飞近身敌火！' },
      // Brand-New Heavy Offensive & Tactical Dorsal Modules (Each with bespoke 3D model + unique mechanic!)
      { id: 'vls_bay',     name: '🚀 背部垂发导弹井', icon: '🚀', slots: 2, mass: 1.1, power: 54, spdBonus: -0.2, desc: '占2槽·12联背部垂直发射井：主动齐射 10 枚高空抛射饱和轰炸导弹！' },
      { id: 'tesla_coil',  name: '⚡ 雷暴特斯拉塔',   icon: '⚡', slots: 2, mass: 0.9, power: 48, spdBonus: 0,    desc: '占2槽·双环背载电弧塔：自动电击近敌 + 主动释放 7 连跳高压雷暴网！' },
      { id: 'chrono_pack', name: '⏳ 亚空间跃迁核心', icon: '⏳', slots: 2, mass: 0.6, power: 34, spdBonus: 0.8,  desc: '占2槽·陀螺环相位引擎：瞬移 15m 越障闪现，并在原地留下虚空坍缩奇点！' },
      { id: 'grav_gen',    name: '🌌 重力奇点发生器', icon: '🌌', slots: 2, mass: 1.0, power: 40, spdBonus: -0.3, desc: '占2槽·抛物面引力发生器：向目标投射持续 4.5s 的强引力黑洞聚怪碾压！' },
      // Classic Strategic Back Modules
      { id: 'voidshield',  name: '🔮 虚空穹顶发生器', icon: '🔮', slots: 2, mass: 0.6, power: 15, spdBonus: 0,    desc: '占2槽·常驻缩放护盾气泡，主动引爆 13m 虚空护盾反震冲击！' },
      { id: 'dronebay',    name: '📡 伺服无人机坞',   icon: '📡', slots: 2, mass: 0.5, power: 32, spdBonus: 0,    desc: '占2槽·2 架伺服蜂环绕待命，主动出击自主索敌猎杀 8.5 秒后自动返航！' },
      { id: 'cathedral',   name: '⛪ 圣殿双塔轨道炮', icon: '⛪', slots: 3, mass: 1.8, power: 66, spdBonus: -0.8, desc: '占3槽·哥特尖塔双炮：周期+主动呼叫双联轨道光束轰击！' },
      { id: 'magnet',      name: '🧲 磁吸采矿阵',     icon: '🧲', slots: 1, mass: 0.3, power: 6,  spdBonus: 0,    desc: '占1槽·拾取半径 +6.0m，主动触发 24m 全域资源与装备磁吸直收！' },
    ],
    arms: [
      { id: 'chainsword',  handRule: 'universal',  holdMode: 'channel', icon: '⛓️', name: '链锯巨剑',     chargeName: '高速锯切引导', mass: 0.5, power: 52, elem: 'wind',      heat: 8,  desc: '[通用·按住持续] 轻击165°撕裂斩｜按住不放：高转速持续锯切绞碎护甲与巨树！' },
      { id: 'laser',       handRule: 'universal',  holdMode: 'channel', icon: '🔦', name: '持续激光炮',   chargeName: '持续扫射光束', mass: 0.5, power: 58, elem: 'fire',      heat: 14, desc: '[通用·按住持续] 轻击28m脉冲光束｜按住不放：持续34m炽白激光随准星扫射切林！' },
      { id: 'gatling',     handRule: 'universal',  holdMode: 'channel', icon: '🔫', name: '旋转加特林',   chargeName: '枪管预热连射', mass: 0.6, power: 48, elem: 'wind',      heat: 10, desc: '[通用·按住持续] 轻击3发短点射｜按住不放：枪管加速预热倾泻全自动火神弹雨！' },
      { id: 'missile',     handRule: 'universal',  holdMode: 'charge',  icon: '🚀', name: '四联导弹',     chargeName: '八联地毯轰炸', mass: 0.6, power: 56, elem: 'fire',      heat: 12, desc: '[通用·蓄力齐射] 轻击4发追踪高爆火箭｜长按蓄力：8发地毯式追踪导弹齐射！' },
      { id: 'claw',        handRule: 'universal',  holdMode: 'charge',  icon: '✊', name: '动力巨爪',     chargeName: '泰坦裂地重锤', mass: 0.5, power: 46, elem: 'wind',      heat: 7,  desc: '[通用·蓄力重击] 轻击30kN冲击拍击｜长按蓄力：52kN裂地震波击飞Boss！' },
      { id: 'tesla',       handRule: 'universal',  holdMode: 'charge',  icon: '⚡', name: '雷弧加农',     chargeName: '天穹三雷暴',   mass: 0.5, power: 54, elem: 'lightning', heat: 12, desc: '[通用·蓄力超载] 轻击直连电弧+5跳链雷｜长按蓄力：3道天雷+7跳导电过载！' },
      { id: 'shield',      handRule: 'left_only',  holdMode: 'charge',  icon: '🔰', name: '引力盾臂',     chargeName: '虚空引力黑洞', mass: 0.6, power: 26, elem: 'lightning', heat: 6,  shieldBonus: 450, desc: '[仅左·蓄力黑洞] 轻击引力拍击聚怪｜长按蓄力：14.5m持久黑洞引力井！' },
      { id: 'volcano',     handRule: 'right_only', holdMode: 'charge',  icon: '🔥', name: '火山重炮',     chargeName: '双联末日陨星', mass: 0.8, power: 72, elem: 'fire',      heat: 20, desc: '[仅右·蓄力重炮] 轻击45kN高爆火山炮｜长按蓄力：2发58kN熔岩陨石！' },
      { id: '2h_chainaxe', handRule: 'two_handed', holdMode: 'channel', icon: '🪓', name: '双手链锯巨斧', chargeName: '狂暴电锯冲锋', mass: 1.5, power: 138, elem: 'fire',     heat: 18, desc: '[双手·按住持续] 轻击240°巨斧斩｜按住不放：360°狂暴链锯持续高速绞杀！' },
      { id: '2h_flamer',   handRule: 'two_handed', holdMode: 'channel', icon: '🌋', name: '双联炼狱喷火', chargeName: '持续炼狱喷火', mass: 1.4, power: 132, elem: 'fire',     heat: 22, desc: '[双手·按住持续] 轻击16m火爆｜按住不放：持续喷射炽烈烈焰洪流随准星扫荡林海！' },
      { id: '2h_railgun',  handRule: 'two_handed', holdMode: 'charge',  icon: '☄️', name: '双持轨道炮',   chargeName: '轨道天罚电磁炮', mass: 1.7, power: 146, elem: 'lightning', heat: 24, desc: '[双手·蓄力贯通] 轻击40m电磁光束｜长按蓄力：50m天罚光束+3道天雷(68kN)！' },
    ],
  };

  const loadout = {
    legs: 'dread',
    torso: 'bastion',
    core: 'plasma',
    larmId: 'chainsword',
    rarmId: 'laser',
    twoHandId: null,
    lshoulderId: 'silo',
    rshoulderId: 'railcannon',
    back: ['wings', 'magnet'],
  };

  // Titanfall World State Machine: 'none' | 'dropping' | 'parked' | 'piloting' | 'meltdown'
  let status = 'none';
  const mechPos = { x: 0, y: 0, z: 0, yaw: 0, gndY: 0 };
  let meltdownTimer = 0;
  let ejectBoostTimer = 0;

  let heat = 0;
  let overheated = false;
  let overheatTimer = 0;
  let overheatDur = 3.8;
  let overheatWarnCd = 0;
  let activeSlot = 0;
  let backCd = 0;
  const backSlotCds = new Map();    // Per-attachment remaining cooldown: backId -> seconds
  const backSlotMaxCds = new Map(); // Per-attachment max cooldown: backId -> seconds (for exact radial progress!)
  let lShCd = 0, lShMaxCd = 3.2, lShAnim = 0;
  let rShCd = 0, rShMaxCd = 2.8, rShAnim = 0;
  let flightAlt = 0, peakFlightAlt = 0;
  let isFlightActive = false;
  let isThrusterBoosting = false;
  let isFanSpinningMax = false;
  let fanAngle = 0, fanWindCd = 0;
  let thrusterFxCd = 0, teslaAutoCd = 1.6;
  let coreCd = 0;
  let coreMaxCd = 4.0;
  let torsoCd = 0;
  let torsoMaxCd = 11.0;
  const customTorsoSkills = new Map();
  let torsoActiveId = null;
  let torsoActiveTimer = 0;
  let torsoActiveMax = 5.0;
  let torsoPulseAcc = 0;
  let stealthAmbushReady = false;
  let sentinelDashBuff = 0;
  let autoFireCd = 1.4;
  let pdCd = 1.1;
  let vegPlowCd = 0;

  // Stateful Autonomous Servo-Drones (scale-aware orbit + active 8.5s hunting mode + return to orbit!)
  const activeDrones = [];
  let droneHuntTimer = 0;
  const DRONE_HUNT_MAX = 8.5;

  function setBackCd(bpId, sec) {
    backSlotCds.set(bpId, sec);
    backSlotMaxCds.set(bpId, Math.max(0.1, sec));
  }

  // Per-Component Customizable Hotkey Bindings (persisted in localStorage v2!)
  // Primary Back Hardpoint (back_0: Wings / Thruster / Fan / etc.) defaults to [SPACE]; Left/Right Shoulders default to [1] / [2]!
  const DEFAULT_KEYBINDS = {
    back_0: 'space',
    lshoulder: '1',
    rshoulder: '2',
    back_1: '3', back_2: '4', back_3: '5', back_4: '6',
    back_5: '7', back_6: '8', back_7: '9',
    torso: 'e',
    core: 'r',
    eject: 'x',
  };
  const keybinds = Object.assign({}, DEFAULT_KEYBINDS);
  try {
    const savedKb = JSON.parse(localStorage.getItem('wf_mecha_keybinds_v2') || 'null');
    if (savedKb && typeof savedKb === 'object') Object.assign(keybinds, savedKb);
  } catch (_) {}

  function setKeybind(actionKey, keyStr) {
    let k = String(keyStr || '').toLowerCase();
    if (k === ' ' || k === 'spacebar') k = 'space';
    // Space is freely bindable as a Mecha hotkey slot (default bound to back_0)! Only WASD / M / Shift / Escape are reserved.
    if (!k || k === 'escape' || k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'm' || k === 'shift') return false;
    // Clear duplicate key from other actions
    for (const ak of Object.keys(keybinds)) {
      if (keybinds[ak] === k) keybinds[ak] = '';
    }
    keybinds[actionKey] = k;
    try { localStorage.setItem('wf_mecha_keybinds_v2', JSON.stringify(keybinds)); } catch (_) {}
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
    return true;
  }
  function hasChassisDash() {
    if (status !== 'piloting') return false;
    const L = getLeg();
    return L.id === 'hover' || typeof L.onDash === 'function';
  }
  function hasThrusterDash() {
    if (status !== 'piloting') return false;
    return isFlightActive || isThrusterBoosting || hasChassisDash() || (torsoActiveId === 'afterburner' && torsoActiveTimer > 0);
  }
  function resetKeybinds() {
    Object.assign(keybinds, DEFAULT_KEYBINDS);
    try { localStorage.setItem('wf_mecha_keybinds_v2', JSON.stringify(keybinds)); } catch (_) {}
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
  }
  let walkPhase = 0;
  let lastStepHalf = 0;
  let wheelAngle = 0;
  let lArmAnim = 0;
  let rArmAnim = 0;
  // Live Procedural 2-Bone Foot IK Rig for Bipedal (Dreadnought / Sentinel) & Hexapod Mecha!
  let _mechaFootRig = null;
  let _mechaFootRigKind = null;
  let _lastMechaIK = null;
  let _prevChYaw = null;
  let _lastChYawVel = 0;

  function ensureMechaFootRig(kind) {
    if (!WF.FootIK) return null;
    if (_mechaFootRig && _mechaFootRigKind === kind) return _mechaFootRig;
    _mechaFootRigKind = kind;
    if (kind === 'dread') {
      _mechaFootRig = WF.FootIK.createRig({
        feet: [
          { id: 'L', group: 0, restX:  0.60, restZ:  0.04, yawOffset:  0.06 },
          { id: 'R', group: 1, restX: -0.60, restZ: -0.04, yawOffset: -0.06 },
        ],
        stepDist: 0.78,     // Biomechanically balanced with 1.72-tall armored legs (stride/legHeight ~0.95!)
        stepYaw: 0.34,
        settleDist: 0.16,
        settleYaw: 0.15,
        stepDuration: 0.40, // Slow, deliberate heavy mech march (~0.62s-0.85s per stride on Heavy/Boss!)
        stepHeight: 0.42,
        velLead: 0.19,
        maxLead: 0.74,
        angLead: 0.20,
        maxPelvisDrop: 0.56,
        syncGroup: false,
      });
    } else if (kind === 'sentinel') {
      _mechaFootRig = WF.FootIK.createRig({
        feet: [
          { id: 'L', group: 0, restX:  0.54, restZ:  0.06, yawOffset:  0.08 },
          { id: 'R', group: 1, restX: -0.54, restZ: -0.06, yawOffset: -0.08 },
        ],
        stepDist: 0.88,     // Balanced with towering 1.92-tall reverse-jointed AT-ST legs!
        stepYaw: 0.32,
        settleDist: 0.16,
        settleYaw: 0.15,
        stepDuration: 0.34,
        stepHeight: 0.50,
        velLead: 0.21,
        maxLead: 0.84,
        angLead: 0.20,
        maxPelvisDrop: 0.62,
        syncGroup: false,
      });
    } else if (kind === 'hexapod') {
      // 6-Legged Tripod Gait: Group 0 = {L0, R1, L2}, Group 1 = {R0, L1, R2}
      _mechaFootRig = WF.FootIK.createRig({
        feet: [
          { id: 'L0', group: 0, restX:  1.72, restZ: -0.96, yawOffset:  0 },
          { id: 'R0', group: 1, restX: -1.72, restZ: -0.96, yawOffset:  0 },
          { id: 'L1', group: 1, restX:  1.92, restZ:  0.00, yawOffset:  0 },
          { id: 'R1', group: 0, restX: -1.92, restZ:  0.00, yawOffset:  0 },
          { id: 'L2', group: 0, restX:  1.72, restZ:  0.96, yawOffset:  0 },
          { id: 'R2', group: 1, restX: -1.72, restZ:  0.96, yawOffset:  0 },
        ],
        stepDist: 1.12,
        stepYaw: 0.30,
        settleDist: 0.20,
        settleYaw: 0.15,
        stepDuration: 0.34,
        stepHeight: 0.50,
        velLead: 0.28,
        maxLead: 1.24,
        angLead: 0.20,
        maxPelvisDrop: 0.58,
        syncGroup: true,
      });
    } else {
      _mechaFootRig = null;
    }
    return _mechaFootRig;
  }
  // Independent Simultaneous Dual-Arm Channeling State (LMB + RMB can fire/channel at the SAME TIME!)
  const handChan = {
    left:  { acc: 0, dur: 0, active: false },
    right: { acc: 0, dur: 0, active: false },
    both:  { acc: 0, dur: 0, active: false },
  };
  // Variable-RPM Chainsaw Drive Simulation (idle chug -> high-RPM sawing roar with spin-down inertia!)
  const chainSpin = {
    left:  { rpm: 1.4, phase: 0 },
    right: { rpm: 1.4, phase: 0 },
    both:  { rpm: 1.4, phase: 0 },
  };
  let _host = null;

  // Reusable Combat Effect Template #1: Vertical Launch System (VLS) Curved Lofted Missile Barrage!
  function spawnVlsSalvo(count, ox, oy, oz, tx, tz, spreadRad, dmgScale, blastRad, impactForce, dynamicSkills, delayedActions) {
    const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0 && Math.hypot(m.x - tx, m.z - tz) < 16.0);
    for (let k = 0; k < count; k++) {
      const fireOne = () => {
        const ang = (k / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.45;
        const lockMob = mobs.length > 0 ? mobs[k % mobs.length] : null;
        const tgtX = lockMob ? lockMob.x : (tx + Math.cos(ang) * (1.2 + Math.random() * spreadRad));
        const tgtZ = lockMob ? lockMob.z : (tz + Math.sin(ang) * (1.2 + Math.random() * spreadRad));
        dynamicSkills.push({
          kind: 'vlsMissile', elemId: 'fire',
          x: ox + Math.cos(ang) * 0.45, y: oy, z: oz + Math.sin(ang) * 0.45,
          vx: Math.cos(ang) * (4.5 + Math.random() * 3.5),
          vy: 23.0 + Math.random() * 5.0,
          vz: Math.sin(ang) * (4.5 + Math.random() * 3.5),
          boostDur: 0.34 + (k % 3) * 0.06,
          diveSpeed: 38.0, steerRate: 9.0,
          targetX: tgtX, targetZ: tgtZ, lockMob,
          radius: blastRad, impactForce, dmgScale,
          age: 0, maxAge: 2.6, yaw: 0, pitch: -1.45, rgb: [1.0, 0.45, 0.12],
        });
        _host?.emitBurst?.(ox, oy + 0.3, oz, 1.0, 0.72, 0.28, 6, 5.0);
      };
      if (k === 0 || !delayedActions) fireOne();
      else delayedActions.push({ delay: k * 0.065, fn: fireOne });
    }
  }
  let _hudCanvas = null, _hudCtx = null;

  // ===================== High-Craft Articulated Warhammer 40K 3D WebGPU Meshes =====================
  function registerMechaMeshes() {
    const MB = WF.MeshBuilder;
    const A = WF.Services?.assets;
    if (!MB || !A) return;
    const rng = WF.mulberry32(8040);
    const steel  = [0.30, 0.37, 0.49];
    const armorL = [0.44, 0.52, 0.64];
    const dark   = [0.14, 0.17, 0.22];
    const gold   = [0.95, 0.78, 0.28];
    const red    = [0.78, 0.16, 0.14];
    const glow   = [1.00, 1.00, 1.00];

    // Articulated Separate Leg / Wheel / Chassis Sub-Meshes!
    A.registerFactory('mecha:hip_pelvis', () => {
      const b = new MB();
      b.addBox(0, 1.24, 0, 1.26, 0.34, 0.78, dark);
      b.addBox(0, 1.24, 0.40, 0.48, 0.42, 0.18, gold); // Front Imperial groin plate
      return b.build();
    });
    A.registerFactory('mecha:dread_leg', () => {
      const b = new MB();
      // Elongated heroic Imperial Knight / Dreadnought leg hanging from hip (0,0,0) -> y = -1.72!
      b.addBox(0, -0.44, 0.02, 0.48, 0.82, 0.54, armorL); // Upper armored thigh
      b.addBox(0, -0.84, 0.30, 0.40, 0.32, 0.22, gold);   // Prominent gold knee guard
      b.addBox(0, -1.24, 0.00, 0.54, 0.84, 0.60, steel);  // Tall heavy greave shin
      b.addBox(0, -1.58, 0.14, 0.64, 0.28, 0.94, dark);   // Massive stomping armored foot
      b.addBox(0, -1.60, 0.60, 0.54, 0.16, 0.14, gold);   // Toe bumper
      return b.build();
    });
    A.registerFactory('mecha:sent_leg', () => {
      const b = new MB();
      // Towering Reverse-jointed AT-ST / Sentinel strider leg hanging from hip (0,0,0) -> y = -1.92!
      b.addLimb([0, 0, 0], [0, -0.80, -0.52], 0.21, 0.16, 6, 0, 0, armorL, dark);
      b.addIcoBlob(0, -0.80, -0.52, 0.22, 0.22, 0.22, gold, 1.0, 0, 0.02, rng); // Reverse knee joint
      b.addLimb([0, -0.80, -0.52], [0, -1.78, 0.20], 0.16, 0.12, 6, 0, 0, steel, dark);
      b.addBox(0, -1.84, 0.24, 0.42, 0.18, 0.68, gold);
      return b.build();
    });
    A.registerFactory('mecha:spider_hub', () => {
      const b = new MB();
      b.addFrustum(0, 0.86, 0, 1.05, 0.88, 0.48, 8, dark, steel, 0, 0, 0);
      b.addFrustum(0, 1.24, 0, 0.84, 0.72, 0.16, 8, gold, gold, 0, 0, 0);
      return b.build();
    });
    A.registerFactory('mecha:spider_leg', () => {
      const b = new MB();
      // Extending out along +X from hub pivot (0,0,0)!
      b.addLimb([0, 0, 0], [0.85, 0.28, 0], 0.14, 0.11, 5, 0, 0, armorL, gold);
      b.addLimb([0.85, 0.28, 0], [1.18, -0.96, 0], 0.11, 0.05, 5, 0, 0, dark, steel);
      return b.build();
    });

    // ===================== 2-Bone Analytical Foot-IK Sub-Meshes (Elongated Heroic Dreadnought / Sentinel / Hexapod!) =====================
    // All bone meshes extend from (0,0,0) down to (0,-unitLen,0), with local +Z facing knee-front / toe-front!
    A.registerFactory('mecha:dread_thigh', () => {
      const b = new MB();
      // Elongated 0.94-unit armored thigh + side hydraulic piston + gold knee shield!
      b.addBox(0, -0.45, 0.00, 0.48, 0.90, 0.52, armorL);
      b.addBox(0, -0.42, 0.28, 0.24, 0.54, 0.10, steel);   // Front thigh armor ridge
      b.addLimb([0, -0.10, -0.24], [0, -0.84, -0.22], 0.09, 0.07, 6, 0, 0, dark, gold); // Rear hydraulic actuator
      b.addBox(0, -0.88, 0.28, 0.42, 0.32, 0.22, gold);    // Imperial gold knee guard facing +Z
      return b.build();
    });
    A.registerFactory('mecha:dread_shin', () => {
      const b = new MB();
      // Elongated 0.94-unit heavy flared Imperial greave shin + ankle piston!
      b.addBox(0, -0.46, 0.02, 0.52, 0.92, 0.58, steel);
      b.addBox(0, -0.44, 0.31, 0.28, 0.68, 0.12, armorL);  // Front greave crest
      b.addBox(0, -0.86, 0.04, 0.58, 0.18, 0.62, gold);    // Heavy ankle armor cuff
      b.addLimb([0, -0.12, -0.28], [0, -0.86, -0.26], 0.08, 0.07, 6, 0, 0, dark, gold);
      return b.build();
    });
    A.registerFactory('mecha:dread_foot', () => {
      const b = new MB();
      // Ground-aligned sole at y=0, toe pointing +Z (wider & stronger stance for taller legs!)
      b.addBox(0, 0.14, 0.14, 0.66, 0.28, 0.96, dark);     // Heavy stomping armored foot
      b.addBox(0, 0.11, 0.62, 0.56, 0.18, 0.16, gold);     // Gold toe bumper
      b.addBox(0, 0.11, -0.34, 0.48, 0.18, 0.20, steel);   // Heel stabilizer spur
      return b.build();
    });
    A.registerFactory('mecha:sent_thigh', () => {
      const b = new MB();
      // Towering 1.08-unit strider femur + glowing gold reverse knee drum!
      b.addLimb([0, 0, 0], [0, -1.08, 0], 0.21, 0.16, 6, 0, 0, armorL, dark);
      b.addBox(0, -0.42, 0.16, 0.24, 0.52, 0.16, steel);   // Thigh armor cowl
      b.addIcoBlob(0, -1.05, 0, 0.24, 0.24, 0.24, gold, 1.0, 0, 0.02, rng); // Reverse knee joint sphere
      return b.build();
    });
    A.registerFactory('mecha:sent_shin', () => {
      const b = new MB();
      // Towering 1.08-unit reverse-joint lower tibia + dual hydraulic damper rod!
      b.addLimb([0, 0, 0], [0, -1.08, 0], 0.16, 0.12, 6, 0, 0, steel, dark);
      b.addBox(0, -0.48, -0.12, 0.16, 0.72, 0.12, gold);   // Hydraulic piston rod
      b.addBox(0, -0.96, 0.02, 0.28, 0.16, 0.28, armorL);  // Ankle collar
      return b.build();
    });
    A.registerFactory('mecha:sent_foot', () => {
      const b = new MB();
      b.addBox(0, 0.10, 0.18, 0.46, 0.20, 0.72, gold);     // Strider foot base
      b.addBox(-0.16, 0.07, 0.54, 0.15, 0.12, 0.28, dark); // Left talon
      b.addBox( 0.16, 0.07, 0.54, 0.15, 0.12, 0.28, dark); // Right talon
      b.addBox(0, 0.08, -0.26, 0.18, 0.12, 0.28, steel);   // Rear dewclaw
      return b.build();
    });
    A.registerFactory('mecha:spider_femur', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, -1.0, 0], 0.16, 0.12, 6, 0, 0, armorL, gold);
      b.addIcoBlob(0, -0.98, 0, 0.16, 0.16, 0.16, gold, 1.0, 0, 0.02, rng);
      return b.build();
    });
    A.registerFactory('mecha:spider_tibia', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, -1.0, 0], 0.13, 0.045, 5, 0, 0, dark, steel);
      return b.build();
    });
    A.registerFactory('mecha:wheeled_hull', () => {
      const b = new MB();
      b.addBox(0, 0.86, 0, 1.62, 0.48, 2.52, steel);
      b.addBox(0, 1.12, 0, 1.38, 0.24, 2.15, armorL);
      b.addBox(0, 0.86, 1.30, 1.56, 0.32, 0.26, gold); // Front armored ram bumper
      b.addBox(0, 0.92, 1.44, 0.44, 0.12, 0.08, glow, 0, 0, 2.0); // Headlight bar!
      return b.build();
    });
    A.registerFactory('mecha:wheel', () => {
      const b = new MB();
      // Wheel centered at (0,0,0), axis along X (rotates around local X via rotX!)
      b.addLimb([-0.22, 0, 0], [0.22, 0, 0], 0.50, 0.50, 10, 0, 0, dark, dark);
      b.addLimb([-0.25, 0, 0], [0.25, 0, 0], 0.24, 0.24, 6, 0, 0, gold, gold);
      b.addBox(0, 0.46, 0, 0.40, 0.10, 0.14, armorL); // Visible lug notch so wheel spin is unmistakable!
      b.addBox(0, -0.46, 0, 0.40, 0.10, 0.14, armorL);
      return b.build();
    });
    A.registerFactory('mecha:tracked_hull', () => {
      const b = new MB();
      // Heavy Warhammer Leman-Russ / Land-Raider style Siege Tracked Chassis!
      b.addBox(0, 0.90, 0, 1.72, 0.62, 2.64, steel);
      b.addBox(0, 1.24, -0.08, 1.46, 0.22, 2.10, armorL);
      // Twin massive armored tread housings with gold mudguards & 4 road-wheel hubs each
      for (const sx of [-1.08, 1.08]) {
        b.addBox(sx, 0.48, 0, 0.66, 0.88, 2.86, dark);
        b.addBox(sx, 0.96, 0, 0.72, 0.14, 2.74, gold);
        for (const sz of [-0.95, -0.32, 0.32, 0.95]) {
          b.addLimb([sx - 0.36, 0.32, sz], [sx + 0.36, 0.32, sz], 0.22, 0.22, 6, 0, 0, armorL, gold);
        }
      }
      // Front angled siege dozer blade
      b.addBox(0, 0.56, 1.46, 2.15, 0.48, 0.24, gold);
      return b.build();
    });
    A.registerFactory('mecha:hover_hull', () => {
      const b = new MB();
      b.addFrustum(0, 0.76, 0, 1.52, 1.05, 0.58, 8, dark, armorL, 0, 0, 0);
      b.addFrustum(0, 0.64, 0, 1.60, 1.50, 0.14, 8, [0.36, 0.92, 1.0], glow, 0, 0, 2.0);
      b.addBox(0, 0.98, 1.18, 0.86, 0.24, 0.42, gold);
      for (const sx of [-0.74, 0.74]) {
        b.addIcoBlob(sx, 0.62, -0.68, 0.32, 0.24, 0.38, [0.42, 0.94, 1.0], 1.0, 2.0, 0.04, rng);
      }
      return b.build();
    });

    // ===================== 9 Sculpted Non-Boxy Torso Carapaces (Light -> Medium -> Heavy -> Boss-Scale War-Titan!) =====================
    // 1) Light · Aero-Wedge Recon Pod (slept fighter nose + angled side fins!)
    A.registerFactory('mecha:torso_scout', () => {
      const b = new MB();
      const y = 1.84;
      b.addFrustum(0, y - 0.35, 0.15, 0.78, 0.42, 0.88, 6, steel, armorL, 0, 0, 0);
      b.addLimb([0, y + 0.05, -0.55], [0, y + 0.02, 0.96], 0.56, 0.12, 6, 0, 0, armorL, gold); // Sharp aerodynamic fighter prow!
      b.addLimb([0, y + 0.32, -0.15], [0, y + 0.18, 0.68], 0.36, 0.08, 6, 0, 0, [0.18, 0.24, 0.36], glow, 2.0); // Sleek fighter visor canopy!
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.44, y + 0.10, -0.10], [s * 0.98, y + 0.42, -0.68], 0.16, 0.04, 4, 0, 0, armorL, gold); // Swept aero fins
      }
      b.addIcoBlob(0, y - 0.04, 0.72, 0.20, 0.18, 0.16, glow, 1.0, 2.0, 0.02, rng);
      return b.build();
    });

    // 2) Light · Geodesic Spherical Gyro-Pod (non-boxy orb cockpit + golden equatorial gyro ring!)
    A.registerFactory('mecha:torso_scout_orb', () => {
      const b = new MB();
      const y = 1.92;
      b.addIcoBlob(0, y, 0, 0.74, 0.68, 0.74, armorL, 1.0, 0, 0.02, rng);
      b.addFrustum(0, y - 0.08, 0, 0.88, 0.88, 0.14, 12, gold, gold, 0, 0, 0); // Equatorial gyro ring!
      b.addIcoBlob(0, y + 0.06, 0.68, 0.34, 0.22, 0.18, glow, 1.0, 2.0, 0.02, rng); // Cyclops sensor eye!
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.55, y + 0.22, -0.45], [s * 0.78, y + 0.68, -0.82], 0.14, 0.06, 6, 0, 0, dark, gold);
      }
      return b.build();
    });

    // 3) Medium · Octagonal Templar Knight Cuirass (tapered faceted torso + arched pauldrons + crested helm!)
    A.registerFactory('mecha:torso_standard', () => {
      const b = new MB();
      const y = 1.88;
      b.addFrustum(0, y - 0.52, 0, 0.68, 0.96, 1.12, 8, steel, armorL, 0, 0, 0); // Inverted octagonal armored chest!
      b.addFrustum(0, y + 0.56, 0, 0.98, 0.76, 0.18, 8, gold, gold, 0, 0, 0);
      for (const s of [-1, 1]) {
        b.addIcoBlob(s * 0.92, y + 0.28, 0, 0.44, 0.48, 0.56, armorL, 1.0, 0, 0.02, rng); // Rounded knightly pauldrons!
        b.addFrustum(s * 0.92, y + 0.62, 0, 0.36, 0.12, 0.20, 6, gold, gold, 0, 0, 0);
      }
      b.addFrustum(0, y + 0.64, 0.12, 0.36, 0.26, 0.46, 6, dark, steel, 0, 0, 0);
      b.addBox(0, y + 0.84, 0.36, 0.34, 0.11, 0.08, glow, 0, 0, 2.0);
      b.addIcoBlob(0, y + 0.08, 0.82, 0.30, 0.30, 0.16, glow, 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // 4) Medium · Arcane Twin-Crystal Spire Carapace (faceted chalice + floating crystal pylons!)
    A.registerFactory('mecha:torso_arcane', () => {
      const b = new MB();
      const y = 1.90;
      b.addFrustum(0, y - 0.52, 0, 0.58, 0.88, 1.08, 6, [0.28, 0.22, 0.44], armorL, 0, 0, 0);
      b.addFrustum(0, y + 0.52, 0, 0.92, 0.42, 0.32, 6, gold, [0.76, 0.48, 1.0], 0, 0, 0);
      for (const s of [-1, 1]) {
        b.addFrustum(s * 0.92, y + 0.20, 0, 0.24, 0.04, 0.96, 5, glow, glow, 0, 0, 2.0);
        b.addFrustum(s * 0.92, y - 0.32, 0, 0.04, 0.24, 0.52, 5, [0.56, 0.38, 0.92], glow, 0, 0, 2.0);
      }
      b.addIcoBlob(0, y + 0.14, 0.76, 0.34, 0.38, 0.20, glow, 1.0, 2.0, 0.04, rng);
      b.addFrustum(0, y + 0.78, 0.08, 0.32, 0.05, 0.54, 5, gold, glow, 0, 0, 2.0);
      return b.build();
    });

    // 5) Medium · Valkyrie Forward-Swept V-Chevron Assault Hull!
    A.registerFactory('mecha:torso_valkyrie', () => {
      const b = new MB();
      const y = 1.90;
      b.addLimb([0, y - 0.10, -0.58], [0, y + 0.06, 1.12], 0.76, 0.18, 6, 0, 0, steel, armorL); // Swept V-prow!
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.38, y + 0.18, 0.45], [s * 1.12, y + 0.48, -0.58], 0.36, 0.16, 5, 0, 0, armorL, gold);
        b.addLimb([s * 0.72, y + 0.05, -0.32], [s * 0.82, y + 0.05, 0.62], 0.20, 0.24, 6, 0, 0, dark, [0.38, 0.94, 1.0]);
      }
      b.addLimb([0, y + 0.52, -0.25], [0, y + 0.62, 0.62], 0.28, 0.08, 5, 0, 0, dark, gold);
      b.addIcoBlob(0, y + 0.10, 0.92, 0.26, 0.22, 0.20, glow, 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // 6) Heavy · Hexagonal Siege Bastion (sloped fortress citadel + angled glacis + twin exhaust stacks!)
    A.registerFactory('mecha:torso_bastion', () => {
      const b = new MB();
      const y = 1.92;
      b.addFrustum(0, y - 0.58, 0, 1.14, 1.02, 1.24, 6, steel, armorL, 0, 0, 0);
      b.addFrustum(0, y + 0.62, 0, 1.08, 0.82, 0.26, 6, gold, gold, 0, 0, 0);
      b.addLimb([0, y - 0.05, 0.45], [0, y + 0.18, 1.18], 0.76, 0.42, 6, 0, 0, armorL, gold); // Angled front glacis prow!
      for (const s of [-1, 1]) {
        b.addFrustum(s * 1.14, y - 0.06, 0, 0.54, 0.42, 0.92, 6, armorL, gold, 0, 0, 0);
        b.addLimb([s * 0.58, y + 0.42, -0.62], [s * 0.68, y + 1.18, -0.84], 0.16, 0.12, 6, 0, 0, dark, gold);
      }
      b.addFrustum(0, y + 0.78, 0.18, 0.44, 0.34, 0.44, 6, dark, gold, 0, 0, 0);
      b.addBox(0, y + 0.96, 0.52, 0.42, 0.12, 0.08, glow, 0, 0, 2.0);
      b.addIcoBlob(0, y + 0.12, 1.08, 0.36, 0.34, 0.18, glow, 1.0, 2.0, 0.04, rng);
      return b.build();
    });

    // 7) Heavy · Juggernaut Hemispherical Armored Dome (curved Saturnine turtle-dome hull!)
    A.registerFactory('mecha:torso_juggernaut', () => {
      const b = new MB();
      const y = 1.94;
      b.addIcoBlob(0, y + 0.08, 0, 1.22, 0.96, 1.14, steel, 1.0, 0, 0.02, rng); // Massive domed turtle carapace!
      b.addFrustum(0, y - 0.45, 0, 1.18, 1.26, 0.32, 10, dark, gold, 0, 0, 0);
      for (const s of [-1, 1]) {
        b.addIcoBlob(s * 1.16, y + 0.26, 0, 0.62, 0.66, 0.72, armorL, 1.0, 0, 0.02, rng); // Giant Saturnine shoulder domes!
        b.addFrustum(s * 1.16, y - 0.02, 0, 0.64, 0.64, 0.12, 10, gold, gold, 0, 0, 0);
      }
      b.addBox(0, y + 0.38, 1.08, 0.58, 0.16, 0.10, [1.0, 0.22, 0.16], 0, 0, 2.0); // Menacing recessed crimson visor slit!
      b.addIcoBlob(0, y - 0.06, 1.06, 0.34, 0.34, 0.18, glow, 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // 8) Boss-Scale · Imperator War-Titan Gothic Cathedral Superstructure (matches War-Titan Boss height!)
    A.registerFactory('mecha:torso_titan_cathedral', () => {
      const b = new MB();
      const y = 1.96;
      // Wide vaulted cathedral nave & angled bastion prow
      b.addFrustum(0, y - 0.60, 0, 1.26, 1.14, 1.28, 8, [0.34, 0.22, 0.26], armorL, 0, 0, 0);
      b.addFrustum(0, y + 0.64, 0, 1.28, 1.04, 0.22, 8, gold, gold, 0, 0, 0);
      // Grand arched cathedral bastions & twin golden spires on shoulders!
      for (const s of [-1, 1]) {
        b.addFrustum(s * 1.18, y + 0.10, 0, 0.66, 0.54, 1.06, 6, armorL, gold, 0, 0, 0);
        b.addFrustum(s * 1.18, y + 1.12, -0.05, 0.42, 0.04, 1.15, 4, gold, glow, 0, 0, 2.0); // Towering cathedral spire!
        b.addBox(s * 1.18, y + 0.58, 0.48, 0.24, 0.44, 0.08, glow, 0, 0, 2.0); // Glowing gothic lancet window
      }
      // Crowned Titan War-Head + blazing plasma furnace sun-core
      b.addFrustum(0, y + 0.80, 0.22, 0.50, 0.32, 0.54, 6, dark, gold, 0, 0, 0);
      b.addFrustum(0, y + 1.32, 0.15, 0.28, 0.03, 0.62, 4, gold, glow, 0, 0, 2.0); // Central imperial crown spire!
      b.addBox(0, y + 0.98, 0.64, 0.44, 0.14, 0.08, [1.0, 0.24, 0.14], 0, 0, 2.0);
      b.addIcoBlob(0, y + 0.12, 1.08, 0.46, 0.46, 0.24, glow, 1.0, 2.0, 0.05, rng);
      return b.build();
    });

    // 9) Boss-Scale · Leviathan Hex-Arcane Ribbed Colossus (curved alien-arcane ribs + triple dorsal crystal pylons!)
    A.registerFactory('mecha:torso_titan_leviathan', () => {
      const b = new MB();
      const y = 1.96;
      b.addIcoBlob(0, y + 0.04, 0, 1.18, 0.92, 1.05, [0.22, 0.26, 0.42], 1.0, 0, 0.03, rng);
      // 3 Sculpted Curved Rib-Armor Arches wrapping the chest core!
      for (let r = -1; r <= 1; r++) {
        b.addLimb([-1.28, y + r * 0.34, 0.18], [0, y + r * 0.38 + 0.12, 1.18], 0.15, 0.11, 5, 0, 0, armorL, gold);
        b.addLimb([ 1.28, y + r * 0.34, 0.18], [0, y + r * 0.38 + 0.12, 1.18], 0.15, 0.11, 5, 0, 0, armorL, gold);
      }
      // Triple Towering Crystalline Dorsal Pylons
      b.addFrustum(0, y + 0.96, -0.10, 0.34, 0.04, 1.35, 5, glow, glow, 0, 0, 2.0);
      for (const s of [-1, 1]) {
        b.addFrustum(s * 0.96, y + 0.72, -0.18, 0.28, 0.03, 1.12, 5, [0.58, 0.42, 1.0], glow, 0, 0, 2.0);
        b.addIcoBlob(s * 1.24, y + 0.28, 0.08, 0.56, 0.42, 0.62, armorL, 1.0, 0, 0.02, rng);
      }
      b.addIcoBlob(0, y + 0.14, 1.02, 0.44, 0.48, 0.24, glow, 1.0, 2.0, 0.04, rng);
      return b.build();
    });

    // Separate Articulated Flapping Seraphim Jet Wings (Left & Right!)
    const buildWing = (side) => {
      const b = new MB();
      // Pivot at back shoulder (0,0,0), fanning out along side*X and backward -Z
      b.addLimb([0, 0.12, 0], [side * 2.45, 1.05, -0.62], 0.24, 0.06, 4, 0, 0, gold, [1.0, 0.86, 0.42], 2.0);
      b.addLimb([0, 0.00, 0], [side * 2.20, 0.42, -0.72], 0.22, 0.05, 4, 0, 0, [1.0, 0.62, 0.18], glow, 2.0);
      b.addLimb([0, -0.14, 0], [side * 1.85, -0.22, -0.68], 0.20, 0.04, 4, 0, 0, [1.0, 0.46, 0.12], glow, 2.0);
      b.addLimb([0, -0.28, 0], [side * 1.35, -0.78, -0.58], 0.16, 0.04, 4, 0, 0, gold, [1.0, 0.68, 0.24], 2.0);
      return b.build();
    };
    A.registerFactory('mecha:wing_l', () => buildWing(-1));
    A.registerFactory('mecha:wing_r', () => buildWing( 1));

    // Towering Warhammer Gothic Cathedral Shoulder Spires + Siege Mortars
    A.registerFactory('mecha:back_cathedral', () => {
      const b = new MB();
      for (const s of [-1, 1]) {
        b.addBox(s * 0.96, 2.86, -0.22, 0.68, 1.02, 0.72, armorL);
        b.addBox(s * 0.96, 2.86,  0.16, 0.26, 0.54, 0.06, glow, 0, 0, 2.0); // Glowing stained-glass lancet!
        b.addFrustum(s * 0.96, 3.38, -0.22, 0.42, 0.03, 1.18, 4, gold, glow, 0, 0, 2.0);
      }
      return b.build();
    });
    A.registerFactory('mecha:back_silo', () => {
      const b = new MB();
      b.addBox(-0.78, 2.68, -0.22, 0.74, 0.72, 0.78, dark);
      b.addBox(-0.78, 3.06, -0.22, 0.64, 0.12, 0.68, red, 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:back_railcannon', () => {
      const b = new MB();
      b.addBox(0.78, 2.66, 0.15, 0.48, 0.48, 1.05, dark);
      b.addBox(0.78, 2.74, 1.35, 0.16, 0.10, 1.85, armorL);
      b.addBox(0.78, 2.58, 1.35, 0.16, 0.10, 1.85, armorL);
      b.addBox(0.78, 2.66, 2.28, 0.16, 0.16, 0.18, [0.42, 0.94, 1.0], 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:back_pod', () => {
      const b = new MB();
      b.addBox(0, 2.62, -0.66, 0.78, 0.46, 0.52, gold);
      b.addIcoBlob(0, 2.92, -0.66, 0.24, 0.24, 0.24, [0.42, 1.0, 0.74], 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // ===================== NEW Sculpted Dorsal Back Module Meshes (Independent Distinct Models!) =====================
    // 1) Vector Jet Thruster Pack (Twin Angled Rocket Nacelles + Blazing Vector Exhaust Cones!)
    A.registerFactory('mecha:back_thruster', () => {
      const b = new MB();
      b.addBox(0, 2.26, -0.78, 0.92, 0.62, 0.54, dark);
      b.addBox(0, 2.58, -0.76, 0.72, 0.14, 0.48, gold);
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.56, 2.38, -0.62], [s * 0.76, 1.92, -1.28], 0.28, 0.34, 8, 0, 0, armorL, dark);
        b.addLimb([s * 0.74, 1.94, -1.24], [s * 0.82, 1.82, -1.46], 0.28, 0.20, 8, 0, 0, [0.36, 0.92, 1.0], [1.0, 0.58, 0.16], 2.0);
        b.addBox(s * 0.56, 2.62, -0.82, 0.22, 0.16, 0.48, red); // Intake cowl
      }
      return b.build();
    });

    // 2) Twin-Turbine Dorsal Cooling Fan Housing + Separately Rotating 5-Blade Turbine Rotors!
    A.registerFactory('mecha:back_fan', () => {
      const b = new MB();
      b.addBox(0, 2.26, -0.72, 1.38, 0.58, 0.34, steel);
      b.addBox(0, 2.58, -0.72, 1.44, 0.10, 0.38, gold);
      for (const s of [-1, 1]) {
        // Outer circular fan duct shroud (8-sided ring frame)
        for (let k = 0; k < 8; k++) {
          const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
          const r = 0.44;
          b.addLimb(
            [s * 0.52 + Math.cos(a0) * r, 2.28 + Math.sin(a0) * r, -0.88],
            [s * 0.52 + Math.cos(a1) * r, 2.28 + Math.sin(a1) * r, -0.88],
            0.075, 0.075, 5, 0, 0, dark, gold
          );
        }
        b.addIcoBlob(s * 0.52, 2.28, -0.84, 0.13, 0.13, 0.14, [0.42, 0.96, 1.0], 1.0, 2.0, 0.01, rng);
      }
      return b.build();
    });
    A.registerFactory('mecha:back_fan_rotor', () => {
      const b = new MB();
      // Centered at (0,0,0), rotates around local Z axis!
      b.addIcoBlob(0, 0, 0, 0.11, 0.11, 0.10, gold, 1.0, 0, 0.01, rng);
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        b.addLimb([0, 0, 0], [Math.cos(a) * 0.38, Math.sin(a) * 0.38, -0.02], 0.075, 0.045, 4, 0, 0, [0.78, 0.92, 1.0], [0.42, 0.96, 1.0], 2.0);
      }
      return b.build();
    });

    // 3) 12-Cell Dorsal Vertical Launch Missile Bay (Wide Twin-Bank Armored VLS Bunker!)
    A.registerFactory('mecha:back_vls_bay', () => {
      const b = new MB();
      b.addBox(0, 2.52, -0.68, 1.66, 0.72, 0.88, dark);
      b.addBox(0, 2.88, -0.68, 1.72, 0.10, 0.94, gold);
      for (let rx = -1.5; rx <= 1.5; rx += 1.0) {
        for (const rz of [-0.46, -0.90]) {
          b.addBox(rx * 0.36, 2.94, rz, 0.24, 0.10, 0.24, red, 0, 0, 2.0); // Glowing red launch hatch cells!
        }
      }
      b.addBox(0, 2.52, -1.16, 1.44, 0.24, 0.12, armorL);
      return b.build();
    });

    // 4) Dual-Ring Storm Tesla Spire (Tall Insulated Copper/Brass Tower + Glowing Cyan Arc Rings!)
    A.registerFactory('mecha:back_tesla_coil', () => {
      const b = new MB();
      b.addFrustum(0, 2.15, -0.72, 0.56, 0.36, 0.65, 8, dark, steel, 0, 0, 0);
      b.addFrustum(0, 2.75, -0.72, 0.22, 0.12, 1.38, 8, gold, [0.85, 0.56, 0.22], 0, 0, 0);
      // Twin glowing plasma torus rings encircling the dorsal spire
      for (const ry of [3.18, 3.68]) {
        const rad = ry > 3.4 ? 0.44 : 0.62;
        for (let k = 0; k < 10; k++) {
          const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2;
          b.addLimb([Math.cos(a0) * rad, ry, -0.72 + Math.sin(a0) * rad], [Math.cos(a1) * rad, ry, -0.72 + Math.sin(a1) * rad], 0.065, 0.065, 5, 0, 0, [0.35, 0.92, 1.0], glow, 2.0);
        }
      }
      b.addIcoBlob(0, 4.18, -0.72, 0.28, 0.28, 0.28, [0.55, 0.96, 1.0], 1.0, 2.0, 0.04, rng);
      return b.build();
    });

    // 5) Chrono Warp-Core Pylon + Separately Counter-Rotating Arcane Gyro-Ring!
    A.registerFactory('mecha:back_chrono_pack', () => {
      const b = new MB();
      b.addBox(0, 2.28, -0.72, 0.72, 0.76, 0.42, [0.18, 0.16, 0.32]);
      b.addLimb([-0.34, 2.38, -0.82], [-0.72, 2.86, -1.04], 0.08, 0.04, 5, 0, 0, gold, [0.68, 0.44, 1.0], 2.0);
      b.addLimb([ 0.34, 2.38, -0.82], [ 0.72, 2.86, -1.04], 0.08, 0.04, 5, 0, 0, gold, [0.68, 0.44, 1.0], 2.0);
      b.addIcoBlob(0, 2.66, -1.04, 0.22, 0.22, 0.22, [0.46, 0.96, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    A.registerFactory('mecha:back_chrono_ring', () => {
      const b = new MB();
      // Centered at (0,0,0), spins smoothly around Z/Y!
      for (let k = 0; k < 12; k++) {
        const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2;
        const r = 0.66;
        b.addLimb([Math.cos(a0) * r, Math.sin(a0) * r, 0], [Math.cos(a1) * r, Math.sin(a1) * r, 0], 0.06, 0.06, 5, 0, 0, [0.68, 0.42, 1.0], [0.42, 0.96, 1.0], 2.0);
      }
      return b.build();
    });

    // 6) Parabolic Gravity Singularity Projector Dish
    A.registerFactory('mecha:back_grav_gen', () => {
      const b = new MB();
      b.addBox(0, 2.28, -0.68, 0.74, 0.56, 0.46, dark);
      b.addFrustum(0, 2.74, -0.68, 0.34, 0.76, 0.44, 6, [0.22, 0.16, 0.36], gold, 0, 0, 0);
      b.addIcoBlob(0, 3.04, -0.68, 0.32, 0.22, 0.32, [0.84, 0.34, 1.0], 1.0, 2.0, 0.03, rng);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        b.addLimb([Math.cos(a) * 0.68, 3.12, -0.68 + Math.sin(a) * 0.68], [0, 3.52, -0.68], 0.055, 0.03, 4, 0, 0, gold, [0.88, 0.48, 1.0], 2.0);
      }
      return b.build();
    });

    // ===================== Independent Left & Right Shoulder Weapon Meshes (Origin at mount (0,0,0), pointing +Z!) =====================
    A.registerFactory('mecha:sh_railcannon', () => {
      const b = new MB();
      b.addBox(0, 0.18, 0.04, 0.46, 0.44, 0.96, dark);
      b.addBox(0, 0.42, 0.02, 0.48, 0.08, 0.88, gold);
      b.addBox(0, 0.26, 1.18, 0.16, 0.10, 1.72, armorL);
      b.addBox(0, 0.10, 1.18, 0.16, 0.10, 1.72, armorL);
      b.addBox(0, 0.18, 1.24, 0.08, 0.08, 1.56, [0.42, 0.94, 1.0], 0, 0, 2.0);
      b.addIcoBlob(0, 0.18, 2.08, 0.16, 0.16, 0.18, [0.55, 0.98, 1.0], 1.0, 2.0, 0.02, rng);
      return b.build();
    });
    A.registerFactory('mecha:sh_silo', () => {
      const b = new MB();
      b.addBox(0, 0.26, -0.02, 0.64, 0.56, 0.72, dark);
      b.addBox(0, 0.56, -0.02, 0.68, 0.08, 0.76, gold);
      for (const sx of [-0.18, 0.18]) {
        for (const sy of [0.14, 0.38]) {
          b.addIcoBlob(sx, sy, 0.36, 0.11, 0.11, 0.10, red, 1.0, 2.0, 0.01, rng);
        }
      }
      return b.build();
    });
    A.registerFactory('mecha:sh_pdlaser', () => {
      const b = new MB();
      b.addFrustum(0, 0.00, 0, 0.36, 0.30, 0.24, 8, dark, gold, 0, 0, 0);
      b.addIcoBlob(0, 0.32, 0, 0.28, 0.24, 0.28, armorL, 1.0, 0, 0.01, rng);
      b.addLimb([-0.10, 0.34, 0.16], [-0.10, 0.34, 0.86], 0.06, 0.045, 5, 0, 0, dark, [1.0, 0.22, 0.44], 2.0);
      b.addLimb([ 0.10, 0.34, 0.16], [ 0.10, 0.34, 0.86], 0.06, 0.045, 5, 0, 0, dark, [1.0, 0.22, 0.44], 2.0);
      return b.build();
    });
    A.registerFactory('mecha:sh_micromis', () => {
      const b = new MB();
      b.addBox(0, 0.20, 0.04, 0.52, 0.40, 0.62, steel);
      b.addBox(0, 0.42, 0.04, 0.56, 0.06, 0.64, gold);
      for (const sx of [-0.15, 0, 0.15]) {
        for (const sy of [0.12, 0.28]) {
          b.addBox(sx, sy, 0.36, 0.09, 0.09, 0.08, [1.0, 0.62, 0.18], 0, 0, 2.0);
        }
      }
      return b.build();
    });
    A.registerFactory('mecha:sh_mortar', () => {
      const b = new MB();
      b.addBox(0, 0.16, -0.08, 0.54, 0.38, 0.72, dark);
      b.addLimb([0, 0.22, -0.18], [0, 1.05, 0.68], 0.24, 0.20, 8, 0, 0, steel, armorL);
      b.addLimb([0, 0.96, 0.58], [0, 1.12, 0.75], 0.24, 0.24, 8, 0, 0, gold, [1.0, 0.46, 0.12], 2.0);
      return b.build();
    });
    A.registerFactory('mecha:sh_flak', () => {
      const b = new MB();
      b.addBox(0, 0.18, 0.00, 0.56, 0.36, 0.58, [0.22, 0.18, 0.38]);
      for (const ang of [-0.42, 0, 0.42]) {
        b.addLimb([Math.sin(ang) * 0.12, 0.26, 0.18], [Math.sin(ang) * 0.38, 0.52, 0.76], 0.09, 0.075, 6, 0, 0, gold, [0.74, 0.46, 1.0], 2.0);
      }
      return b.build();
    });

    // Detailed Arm Weapon Meshes (Origin at shoulder mount, extending along +Z!)
    // Sculpted Warhammer 40K Eviscerator Chainsword (Motor Block + Twin Exhausts + Shroud + Exposed Steel Guide Bar!)
    A.registerFactory('mecha:arm_chainsword', () => {
      const b = new MB();
      const chrome = [0.76, 0.80, 0.88];
      const hotTip = [1.00, 0.52, 0.14];
      // 1) Armored gauntlet forearm & wrist collar
      b.addBox(0, 0.00, 0.24, 0.44, 0.46, 0.62, armorL);
      b.addBox(0, 0.00, 0.58, 0.48, 0.50, 0.12, gold);
      // 2) Chunky promethium chainsaw engine housing + rotary starter drum + top grab bar
      b.addBox(0, 0.08, 0.84, 0.40, 0.50, 0.56, dark);
      b.addBox(0, 0.34, 0.82, 0.30, 0.08, 0.44, red);
      b.addLimb([-0.24, 0.04, 0.84], [0.24, 0.04, 0.84], 0.20, 0.20, 8, 0, 0, steel, gold); // Side drive drum
      b.addLimb([-0.14, 0.28, 0.72], [-0.28, 0.60, 0.54], 0.07, 0.055, 6, 0, 0, dark, hotTip, 2.0); // Left exhaust stack
      b.addLimb([ 0.14, 0.28, 0.72], [ 0.28, 0.60, 0.54], 0.07, 0.055, 6, 0, 0, dark, hotTip, 2.0); // Right exhaust stack
      b.addLimb([-0.18, 0.26, 0.98], [-0.18, 0.46, 1.18], 0.045, 0.045, 5, 0, 0, gold, gold); // Top guard rail L
      b.addLimb([ 0.18, 0.26, 0.98], [ 0.18, 0.46, 1.18], 0.045, 0.045, 5, 0, 0, gold, gold); // Top guard rail R
      b.addLimb([-0.18, 0.46, 1.18], [ 0.18, 0.46, 1.18], 0.045, 0.045, 5, 0, 0, gold, gold); // Top handle crossbar
      // 3) Rear armored crimson/gold shroud with cooling louver ribs (leaves front/top/bottom chain visibly exposed!)
      b.addBox(0, 0.10, 1.38, 0.24, 0.28, 0.78, red);
      b.addBox(0, 0.25, 1.38, 0.26, 0.07, 0.74, gold);
      for (const rz of [1.14, 1.38, 1.62]) {
        b.addBox(0, 0.10, rz, 0.27, 0.20, 0.06, dark);
      }
      // 4) Recessed central steel guide-bar + rounded nose axle hub
      b.addBox(0, 0.00, 1.78, 0.11, 0.32, 1.56, chrome);
      b.addBox(0, 0.00, 1.98, 0.14, 0.10, 1.05, dark); // Guide-bar recessed tension slot
      b.addLimb([-0.08, 0.00, 2.52], [0.08, 0.00, 2.52], 0.17, 0.17, 8, 0, 0, steel, gold); // Rounded nose tip core
      return b.build();
    });

    // 8-Frame Phase-Baked Rotating Saw-Chain Belt + Spinning Nose/Rear Sprockets (1 single draw call, zero drift!)
    const CHAIN_FRAMES = 8;
    const sampleStadiumLoop = (u, zRear, zNose, r) => {
      const straight = zNose - zRear;
      const arcLen = Math.PI * r;
      const perim = 2 * straight + 2 * arcLen;
      let s = ((u % 1) + 1) % 1 * perim;
      // Direction of chain travel: TOP runs forward (+Z), NOSE curves down, BOTTOM cuts backward (-Z), REAR curves up!
      if (s < straight) {
        return { z: zRear + s, y: r, tz: 1, ty: 0, nz: 0, ny: 1 };
      }
      s -= straight;
      if (s < arcLen) {
        const a = (s / arcLen) * Math.PI; // 0 (top) -> PI (bottom)
        return { z: zNose + Math.sin(a) * r, y: Math.cos(a) * r, tz: Math.cos(a), ty: -Math.sin(a), nz: Math.sin(a), ny: Math.cos(a) };
      }
      s -= arcLen;
      if (s < straight) {
        return { z: zNose - s, y: -r, tz: -1, ty: 0, nz: 0, ny: -1 };
      }
      s -= straight;
      const a = (s / arcLen) * Math.PI; // 0 (bottom) -> PI (top)
      return { z: zRear - Math.sin(a) * r, y: -Math.cos(a) * r, tz: -Math.cos(a), ty: Math.sin(a), nz: -Math.sin(a), ny: -Math.cos(a) };
    };

    for (let fr = 0; fr < CHAIN_FRAMES; fr++) {
      const phaseFrac = fr / CHAIN_FRAMES;
      A.registerFactory(`mecha:chainsword_belt_${fr}`, () => {
        const b = new MB();
        const toothBase = [0.84, 0.88, 0.96];
        const toothEdge = [1.00, 0.96, 0.85];
        const N = 22;
        const zRear = 1.00, zNose = 2.52, r = 0.19;
        for (let i = 0; i < N; i++) {
          const pt = sampleStadiumLoop((i + phaseFrac) / N, zRear, zNose, r);
          // Skip rear teeth tucked deep inside engine casing
          if (pt.z < 1.04 && pt.ny > -0.1) continue;
          // Chain link plate + razor raked shark-tooth leaning in direction of chain travel!
          const bx = 0;
          const by = pt.y;
          const bz = pt.z;
          const tipY = by + pt.ny * 0.17 + pt.ty * 0.11;
          const tipZ = bz + pt.nz * 0.17 + pt.tz * 0.11;
          b.addBox(bx, by, bz, 0.16, 0.06, 0.08, dark);
          b.addLimb([bx, by, bz], [bx, tipY, tipZ], 0.072, 0.012, 4, 0, 0, toothBase, toothEdge, 2.0);
        }
        // Spinning 6-cog front nose sprocket & rear drive gear rotating in exact sync with chain teeth!
        const gearAng = phaseFrac * ((Math.PI * 2) / 6);
        for (let c = 0; c < 6; c++) {
          const a = gearAng + (c * Math.PI * 2) / 6;
          const ca = Math.cos(a), sa = Math.sin(a);
          b.addLimb([0, ca * 0.07, zNose + sa * 0.07], [0, ca * 0.21, zNose + sa * 0.21], 0.065, 0.035, 4, 0, 0, gold, toothEdge, 2.0);
        }
        return b.build();
      });
    }
    A.registerFactory('mecha:arm_laser', () => {
      const b = new MB();
      b.addBox(0, 0, 0.36, 0.44, 0.44, 0.92, armorL);
      b.addBox(0, 0, 1.36, 0.24, 0.24, 1.36, dark);
      b.addBox(0, 0, 1.48, 0.30, 0.10, 0.88, [0.42, 0.96, 1.0], 0, 0, 2.0); // Glowing cooling coils!
      b.addIcoBlob(0, 0, 2.08, 0.20, 0.20, 0.20, [0.55, 0.98, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    A.registerFactory('mecha:arm_missile', () => {
      const b = new MB();
      b.addBox(0, 0.06, 0.44, 0.64, 0.62, 0.98, dark);
      b.addBox(0, 0.06, 0.95, 0.54, 0.52, 0.08, red, 0, 0, 2.0);
      b.addBox(0, 0.38, 0.44, 0.68, 0.08, 0.96, gold);
      return b.build();
    });
    A.registerFactory('mecha:arm_gatling', () => {
      const b = new MB();
      b.addBox(0, 0, 0.30, 0.44, 0.46, 0.78, dark);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        b.addLimb([Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.68], [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 2.05], 0.075, 0.075, 5, 0, 0, armorL, gold);
      }
      return b.build();
    });
    A.registerFactory('mecha:arm_claw', () => {
      const b = new MB();
      b.addBox(0, 0, 0.36, 0.48, 0.50, 0.84, armorL);
      b.addLimb([-0.18, 0, 0.76], [-0.26, -0.06, 1.62], 0.12, 0.02, 4, 0, 0, gold, glow, 2.0);
      b.addLimb([ 0.18, 0, 0.76], [ 0.26, -0.06, 1.62], 0.12, 0.02, 4, 0, 0, gold, glow, 2.0);
      b.addLimb([ 0.00, 0.20, 0.76], [ 0.00, 0.10, 1.62], 0.12, 0.02, 4, 0, 0, gold, glow, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:arm_shield', () => {
      const b = new MB();
      b.addBox(0, 0, 0.50, 0.26, 1.42, 1.28, [0.22, 0.16, 0.42]);
      b.addBox(0, 0, 0.50, 0.30, 1.48, 0.16, gold);
      b.addIcoBlob(0.16, 0, 0.50, 0.16, 0.52, 0.44, [0.78, 0.42, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    A.registerFactory('mecha:arm_cannon', () => {
      const b = new MB();
      b.addBox(0, 0, 0.38, 0.50, 0.52, 0.94, dark);
      b.addLimb([0, 0, 0.80], [0, 0, 2.15], 0.20, 0.16, 6, 0, 0, armorL, gold);
      b.addIcoBlob(0, 0, 2.22, 0.18, 0.18, 0.18, glow, 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    // Sculpted Warhammer Two-Handed Chain-Greataxe (Horizontal Crescent Saw-Head visible clearly from top-down!)
    A.registerFactory('mecha:2h_chainaxe', () => {
      const b = new MB();
      const chrome = [0.76, 0.80, 0.88];
      const hotTip = [1.00, 0.50, 0.14];
      // Twin-grip reinforced heavy axe haft extending forward to giant bearded saw-head
      b.addLimb([-1.20, 1.72, 0.92], [1.20, 1.76, 1.04], 0.12, 0.12, 6, 0, 0, dark, gold);   // Cross-grip brace
      b.addLimb([0.00, 1.74, 0.72],  [0.00, 1.78, 2.55], 0.15, 0.13, 6, 0, 0, dark, steel);  // Central forward haft
      // Heavy Promethium Motor Housing + Twin Glowing Exhaust Pipes on the axe collar!
      b.addBox(0.00, 1.86, 1.68, 0.58, 0.46, 0.64, dark);
      b.addBox(0.00, 2.12, 1.68, 0.44, 0.10, 0.52, gold);
      b.addLimb([-0.26, 2.04, 1.58], [-0.46, 2.42, 1.36], 0.08, 0.06, 6, 0, 0, dark, hotTip, 2.0);
      b.addLimb([ 0.26, 2.04, 1.58], [ 0.46, 2.42, 1.36], 0.08, 0.06, 6, 0, 0, dark, hotTip, 2.0);
      // Giant Crimson & Gold Armored Axe Cheek + Wide Horizontal Steel Guide Bar (XZ plane!)
      b.addBox(0.00, 1.82, 2.26, 1.62, 0.26, 0.62, red);
      b.addBox(0.00, 1.98, 2.24, 1.36, 0.09, 0.42, gold);
      b.addBox(0.00, 1.80, 2.52, 2.02, 0.14, 0.52, chrome); // Wide exposed crescent steel guide bar!
      // Exposed Left & Right Sprocket Axle Hubs
      b.addLimb([-1.00, 1.70, 2.54], [-1.00, 1.92, 2.54], 0.22, 0.22, 8, 0, 0, steel, gold);
      b.addLimb([ 1.00, 1.70, 2.54], [ 1.00, 1.92, 2.54], 0.22, 0.22, 8, 0, 0, steel, gold);
      return b.build();
    });
    for (let fr = 0; fr < CHAIN_FRAMES; fr++) {
      const phaseFrac = fr / CHAIN_FRAMES;
      A.registerFactory(`mecha:2h_chainaxe_belt_${fr}`, () => {
        const b = new MB();
        const toothBase = [0.86, 0.90, 0.98];
        const toothEdge = [1.00, 0.88, 0.62];
        // Horizontal closed stadium loop in XZ plane around (-1.00..+1.00, z = 2.54, r = 0.28)
        const N = 26;
        const xL = -1.00, xR = 1.00, zC = 2.54, r = 0.28, yH = 1.80;
        const straight = xR - xL;
        const arcLen = Math.PI * r;
        const perim = 2 * straight + 2 * arcLen;
        for (let i = 0; i < N; i++) {
          let s = (((i + phaseFrac) / N) % 1) * perim;
          let px, pz, tx, tz, nx, nz;
          if (s < straight) {
            px = xL + s; pz = zC + r; tx = 1; tz = 0; nx = 0; nz = 1; // Front cutting edge racing left -> right!
          } else if ((s -= straight) < arcLen) {
            const a = (s / arcLen) * Math.PI;
            px = xR + Math.sin(a) * r; pz = zC + Math.cos(a) * r;
            tx = Math.cos(a); tz = -Math.sin(a); nx = Math.sin(a); nz = Math.cos(a);
          } else if ((s -= arcLen) < straight) {
            px = xR - s; pz = zC - r; tx = -1; tz = 0; nx = 0; nz = -1;
          } else {
            s -= straight;
            const a = (s / arcLen) * Math.PI;
            px = xL - Math.sin(a) * r; pz = zC - Math.cos(a) * r;
            tx = -Math.cos(a); tz = Math.sin(a); nx = -Math.sin(a); nz = -Math.cos(a);
          }
          // Skip rear teeth inside armor cheek
          if (nz < -0.3 && Math.abs(px) < 0.72) continue;
          const tipX = px + nx * 0.22 + tx * 0.13;
          const tipZ = pz + nz * 0.22 + tz * 0.13;
          b.addBox(px, yH, pz, 0.10, 0.18, 0.10, dark);
          b.addLimb([px, yH, pz], [tipX, yH, tipZ], 0.088, 0.014, 4, 0, 0, toothBase, toothEdge, 2.0);
        }
        // Spinning 6-cog left & right axe-head drive gears
        const gearAng = phaseFrac * ((Math.PI * 2) / 6);
        for (const gx of [xL, xR]) {
          for (let c = 0; c < 6; c++) {
            const a = gearAng + (c * Math.PI * 2) / 6;
            const ca = Math.cos(a), sa = Math.sin(a);
            b.addLimb([gx + ca * 0.08, yH + 0.06, zC + sa * 0.08], [gx + ca * 0.27, yH + 0.06, zC + sa * 0.27], 0.07, 0.035, 4, 0, 0, gold, toothEdge, 2.0);
          }
        }
        return b.build();
      });
    }
    A.registerFactory('mecha:2h_railgun', () => {
      const b = new MB();
      b.addBox(0, 1.72, 1.22, 0.68, 0.52, 2.28, dark);
      b.addBox(0, 1.82, 2.88, 0.28, 0.14, 1.88, armorL);
      b.addBox(0, 1.62, 2.88, 0.28, 0.14, 1.88, armorL);
      b.addIcoBlob(0, 1.72, 3.88, 0.26, 0.26, 0.26, [0.42, 0.94, 1.0], 1.0, 2.0, 0.04, rng);
      return b.build();
    });
    A.registerFactory('mecha:2h_flamer', () => {
      const b = new MB();
      b.addBox(0, 1.70, 1.18, 0.84, 0.60, 1.95, red);
      b.addLimb([-0.24, 1.70, 2.05], [-0.24, 1.70, 2.88], 0.20, 0.26, 6, 0, 0, gold, [1.0, 0.48, 0.12], 2.0);
      b.addLimb([ 0.24, 1.70, 2.05], [ 0.24, 1.70, 2.88], 0.20, 0.26, 6, 0, 0, gold, [1.0, 0.48, 0.12], 2.0);
      return b.build();
    });
  }

  function getLeg()     { return PARTS.legs.find((x) => x.id === loadout.legs)   || PARTS.legs[0]; }
  function getTorso()   { return PARTS.torso.find((x) => x.id === loadout.torso) || PARTS.torso[1]; }
  function getCore()    { return PARTS.core.find((x) => x.id === loadout.core)   || PARTS.core[0]; }
  function getTwoHand() { return loadout.twoHandId ? (PARTS.arms.find((x) => x.id === loadout.twoHandId) || null) : null; }
  // Arms, Shoulders & Back Attachments are OPTIONAL! (Minimum viable Mecha = Legs + Torso + Core!)
  function getLArm()      { return getTwoHand() || (loadout.larmId ? (PARTS.arms.find((x) => x.id === loadout.larmId) || null) : null); }
  function getRArm()      { return getTwoHand() || (loadout.rarmId ? (PARTS.arms.find((x) => x.id === loadout.rarmId) || null) : null); }
  function getLShoulder() { return loadout.lshoulderId ? (PARTS.shoulder.find((x) => x.id === loadout.lshoulderId) || null) : null; }
  function getRShoulder() { return loadout.rshoulderId ? (PARTS.shoulder.find((x) => x.id === loadout.rshoulderId) || null) : null; }
  function canDeploy()    { return !!(getLeg() && getTorso() && getCore()); }
  function getUsedSlots() {
    return loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.slots || 0), 0);
  }
  function getPickupBonus() {
    if (status !== 'piloting') return 0.0;
    const scBonus = Math.max(0.6, (getScaleMul() - 0.85) * 1.75);
    return scBonus + (loadout.back.includes('magnet') ? 6.0 : 0.0);
  }
  function isFlying() { return status === 'piloting' && flightAlt > 0.65; }
  function getFlightAlt() { return status === 'piloting' ? flightAlt : 0; }
  function getLiveSpeedMult() {
    if (status !== 'piloting') return 1.0;
    if (isThrusterBoosting) return 2.18;
    if (isFlightActive || flightAlt > 0.35) return 1.58;
    return 1.0;
  }

  function getTotalMassTons() {
    const L = getLeg(), T = getTorso(), C = getCore(), twoH = getTwoHand();
    const la = getLArm(), ra = getRArm();
    const ls = getLShoulder(), rs = getRShoulder();
    const armM = twoH ? twoH.mass : ((la?.mass || 0) + (ra?.mass || 0));
    const shM = (ls?.mass || 0) + (rs?.mass || 0);
    const backM = loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.mass || 0), 0);
    return L.mass + T.mass + C.mass + armM + shM + backM;
  }

  // Unified Equipment Mutators (used by Paperdoll Drag-and-Drop & Double-Click!)
  function equipPart(slot, partId, insertIndex = -1) {
    if (!partId) return false;
    if (slot === 'legs' || slot === 'torso' || slot === 'core') {
      const p = PARTS[slot]?.find((x) => x.id === partId);
      if (!p) return false;
      loadout[slot] = partId;
      if (slot === 'torso') {
        while (getUsedSlots() > p.slots && loadout.back.length > 0) loadout.back.pop();
      }
    } else if (slot === 'larm' || slot === 'rarm' || slot === 'arms') {
      const a = PARTS.arms.find((x) => x.id === partId);
      if (!a) return false;
      if (a.handRule === 'two_handed') {
        loadout.twoHandId = a.id;
      } else if (a.handRule === 'left_only' || slot === 'larm') {
        if (a.handRule === 'right_only') { _host?.showToast?.('该武器仅可挂载于右臂！'); return false; }
        loadout.twoHandId = null;
        loadout.larmId = a.id;
      } else if (a.handRule === 'right_only' || slot === 'rarm') {
        if (a.handRule === 'left_only') { _host?.showToast?.('该武器仅可挂载于左臂！'); return false; }
        loadout.twoHandId = null;
        loadout.rarmId = a.id;
      } else {
        // Auto-pick empty arm first, otherwise left arm
        loadout.twoHandId = null;
        if (!loadout.larmId) loadout.larmId = a.id;
        else if (!loadout.rarmId) loadout.rarmId = a.id;
        else loadout.larmId = a.id;
      }
    } else if (slot === 'lshoulder' || slot === 'rshoulder' || slot === 'shoulder') {
      const sh = PARTS.shoulder.find((x) => x.id === partId);
      if (!sh) return false;
      if (slot === 'lshoulder') loadout.lshoulderId = sh.id;
      else if (slot === 'rshoulder') loadout.rshoulderId = sh.id;
      else {
        if (!loadout.lshoulderId) loadout.lshoulderId = sh.id;
        else if (!loadout.rshoulderId) loadout.rshoulderId = sh.id;
        else loadout.lshoulderId = sh.id;
      }
    } else if (slot === 'back') {
      const bp = PARTS.back.find((x) => x.id === partId);
      if (!bp) return false;
      const T = getTorso();
      if (bp.slots > T.slots) {
        _host?.showToast?.(`当前躯干仅 ${T.slots} 个背部槽位，无法挂载占 ${bp.slots} 槽的【${bp.name}】！`);
        return false;
      }
      // If already equipped and dragged to reorder, move it cleanly; otherwise insert/replace to fit budget
      const existIdx = loadout.back.indexOf(partId);
      if (existIdx >= 0) {
        if (insertIndex >= 0 && insertIndex !== existIdx) {
          loadout.back.splice(existIdx, 1);
          loadout.back.splice(Math.min(loadout.back.length, insertIndex), 0, partId);
        } else {
          return true;
        }
      } else {
        while (getUsedSlots() + bp.slots > T.slots && loadout.back.length > 0) {
          loadout.back.pop();
        }
        if (insertIndex >= 0 && insertIndex <= loadout.back.length) {
          loadout.back.splice(insertIndex, 0, partId);
        } else {
          loadout.back.push(partId);
        }
      }
    } else {
      return false;
    }
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
    return true;
  }

  function unequipPart(slot, backIndexOrId) {
    if (slot === 'legs' || slot === 'torso' || slot === 'core') {
      _host?.showToast?.('⚠️ 底盘、躯干与动力核心为机甲最小运行必需部件，仅可替换不可置空！');
      return false;
    }
    if (slot === 'larm') {
      if (loadout.twoHandId) loadout.twoHandId = null;
      else loadout.larmId = null;
    } else if (slot === 'rarm') {
      if (loadout.twoHandId) loadout.twoHandId = null;
      else loadout.rarmId = null;
    } else if (slot === 'twohand') {
      loadout.twoHandId = null;
    } else if (slot === 'lshoulder') {
      loadout.lshoulderId = null;
    } else if (slot === 'rshoulder') {
      loadout.rshoulderId = null;
    } else if (slot === 'back') {
      if (typeof backIndexOrId === 'number') {
        loadout.back.splice(backIndexOrId, 1);
      } else if (typeof backIndexOrId === 'string') {
        loadout.back = loadout.back.filter((id) => id !== backIndexOrId);
      }
    }
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
    return true;
  }
  function getScaleMul() {
    return status === 'piloting' ? (getTorso().scaleMul || 1.44) : 1.0;
  }

  function getMaxHeat() {
    return Math.round(getCore().heatMax * (getTorso().heatCapMul || 1.0));
  }
  function getHeatPct() {
    return Math.min(100, Math.round((heat / Math.max(1, getMaxHeat())) * 100));
  }
  function isOverheated() { return status === 'piloting' && overheated; }
  function isStealthed()  { return status === 'piloting' && torsoActiveId === 'stealth' && torsoActiveTimer > 0; }

  function addHeat(rawAmt) {
    if (status !== 'piloting' || overheated) return;
    const mult = (torsoActiveId === 'arcane_surge' || torsoActiveId === 'siege_anchor' || torsoActiveId === 'aegis_field') ? 0.50 : 1.0;
    const maxH = getMaxHeat();
    heat = Math.min(maxH, heat + rawAmt * mult);
    if (heat >= maxH) {
      heat = maxH;
      overheated = true;
      overheatDur = (getCore().id === 'cryo' || loadout.back.includes('radiator')) ? 2.6 : 3.8;
      overheatTimer = overheatDur;
      resetChannel('all');
      syncCharacterModifier();
      const h = _host?.getHeroPos?.();
      if (h) {
        _host?.emitBurst?.(h.x, h.y + 2.4 * getScaleMul(), h.z, 1.0, 0.34, 0.08, 36, 5.0);
        _host?.spawnDynamicVfx?.({
          kind: 'shockwave', elemId: 'fire', x: h.x, z: h.z, vx: 0, vz: 0,
          radius: 1.0, maxRadius: 7.5, strength: 18, heat: 3.0, frost: 0, snow: 0,
          falloff: 0.8, cKind: 1, age: 0, maxAge: 0.45, rgb: [1.0, 0.28, 0.12],
        });
      }
      _host?.addCamShake?.(0.28);
      WF.EventBus?.emit('skills:updated');
      _host?.showToast?.(`🔥 过热锁死 (${overheatDur.toFixed(1)}s)！武器暂时禁用且移速 -45% — 按 [4] 核心技可立即急冷！`);
    }
  }

  function clearOverheat(silent = false) {
    if (!overheated) return;
    overheated = false;
    overheatTimer = 0;
    heat = Math.min(heat, getMaxHeat() * 0.22);
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    if (!silent) {
      const h = _host?.getHeroPos?.();
      if (h) _host?.emitBurst?.(h.x, h.y + 2.0 * getScaleMul(), h.z, 0.78, 0.96, 1.0, 26, 4.0);
      _host?.showToast?.('❄️ 散热完毕！反应炉压力恢复正常，武器已重新上线！');
    }
  }

  function syncCharacterModifier() {
    if (!WF.Character?.addModifier) return;
    WF.Character.addModifier('mecha_pilot', (eff) => {
      if (ejectBoostTimer > 0) {
        eff.dashSpeed = Math.max(eff.dashSpeed, 44.0);
        return;
      }
      if (status !== 'piloting') return;
      const L = getLeg(), T = getTorso();
      const wingBonus = loadout.back.includes('wings') ? 4.0 : 0;
      const radBonus  = loadout.back.includes('radiator') ? 1.2 : 0;
      const tons = getTotalMassTons();
      const massFactor = Math.pow(Math.max(1.0, tons / 2.3), 0.52);

      // Active Overheat & Torso Tactical Skill Speed/Turn Modifiers!
      let spdSkillMul = 1.0;
      let turnSkillMul = 1.0;
      if (overheated) { spdSkillMul *= 0.55; turnSkillMul *= 0.65; }
      if (torsoActiveTimer > 0) {
        if (torsoActiveId === 'stealth')      { spdSkillMul *= 1.35; turnSkillMul *= 1.25; }
        if (torsoActiveId === 'afterburner')  { spdSkillMul *= 1.65; }
        if (torsoActiveId === 'siege_anchor') { spdSkillMul *= 0.35; turnSkillMul *= 1.20; }
      }

      eff.moveSpeed = Math.max(3.2, (L.spd * T.spdMul + wingBonus + radBonus) * spdSkillMul);
      eff.massKg    = Math.round(tons * 1000);
      const locoKind = L.locomotionMode || L.id;
      eff.locomotionMode = locoKind;
      eff.turnRate  = Math.max(1.2, Math.min(8.5, (8.4 / Math.pow(Math.max(1.0, tons / 2.2), 0.56)) * turnSkillMul));
      if (locoKind === 'wheeled') {
        eff.chassisTurnRate = Math.max(3.4, 6.2 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(2.6, 5.2 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(1.8, 3.4 / Math.pow(massFactor, 0.45));
      } else if (locoKind === 'tracked') {
        eff.chassisTurnRate = Math.max(1.4, 2.8 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(1.9, 3.8 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(4.5, 7.5 / Math.pow(massFactor, 0.35));
      } else if (locoKind === 'hover') {
        eff.chassisTurnRate = 4.6;
        eff.accelRate = Math.max(2.4, 4.8 / Math.pow(massFactor, 0.45));
        eff.decelRate = 1.45;
      } else if (locoKind === 'hexapod') {
        eff.chassisTurnRate = 6.5;
        eff.accelRate = Math.max(5.0, 9.2 / Math.pow(massFactor, 0.45));
        eff.decelRate = Math.max(6.5, 11.0 / Math.pow(massFactor, 0.35));
      } else if (locoKind === 'sentinel') {
        eff.chassisTurnRate = 7.5;
        eff.accelRate = Math.max(4.2, 7.8 / Math.pow(massFactor, 0.48));
        eff.decelRate = Math.max(4.4, 7.6 / Math.pow(massFactor, 0.45));
        eff.dashSpeed = Math.max(eff.dashSpeed, 38.0);
        eff.dashDuration = 0.44;
      } else {
        eff.chassisTurnRate = Math.max(2.6, 5.0 / Math.pow(massFactor, 0.5));
        eff.accelRate = Math.max(2.2, 5.6 / massFactor);
        eff.decelRate = Math.max(2.6, 6.2 / massFactor);
      }
      eff.weaponChargePenalty = L.wpnPen;
      if (T.allowSpell) eff.castMovePenalty = Math.max(0, eff.castMovePenalty - 0.40);
      if (torsoActiveId === 'arcane_surge' && torsoActiveTimer > 0) eff.castMovePenalty = 0;
    });
  }

  // ===================== Titanfall Orbital Drop -> Parked -> Walk Up & Board! =====================
  function callOrbitalDrop(targetX, targetZ) {
    if (status === 'meltdown') {
      _host?.showToast?.(`☢️ 原机甲自爆倒计时中 (${meltdownTimer.toFixed(1)}s)，爆破后即可重新呼叫！`);
      return false;
    }
    const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
    const dx = targetX !== undefined ? targetX : (h.x + Math.sin(h.yaw || 0) * 5.0);
    const dz = targetZ !== undefined ? targetZ : (h.z + Math.cos(h.yaw || 0) * 5.0);
    const gnd = WF.terrainHeight(dx, dz);
    status = 'dropping';
    mechPos.x = dx;
    mechPos.z = dz;
    mechPos.gndY = gnd;
    mechPos.y = gnd + 44.0;
    mechPos.yaw = h.yaw || 0;
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    _host?.showToast?.('🚀 呼叫成功！定制机甲正在从轨道高速空降，请准备登机！');
    return true;
  }

  function boardParkedMecha() {
    if (status !== 'parked') return false;
    const h = _host?.getHeroPos?.() || { x: 0, z: 0 };
    const d = Math.hypot(h.x - mechPos.x, h.z - mechPos.z);
    if (d > 6.2) {
      _host?.showToast?.(`🤖 请走近停放的机甲（距离 ${d.toFixed(1)}m，需 < 6.0m）再按 M 登机！`);
      return false;
    }
    if (_host?.hero) {
      _host.hero.x = mechPos.x;
      _host.hero.z = mechPos.z;
      _host.hero.yaw = mechPos.yaw;
    }
    status = 'piloting';
    heat = 0;
    overheated = false;
    overheatTimer = 0;
    torsoActiveId = null;
    torsoActiveTimer = 0;
    stealthAmbushReady = false;
    activeSlot = 0;
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    _host?.spawnDynamicVfx?.({
      kind: 'shockwave', elemId: 'wind', x: mechPos.x, z: mechPos.z, vx: 0, vz: 0,
      radius: 1.0, maxRadius: 6.5, strength: 18, heat: 0, frost: 0, snow: 0,
      falloff: 0.78, cKind: -1, age: 0, maxAge: 0.38, rgb: getCore().rgb,
    });
    _host?.showToast?.(`🤖 已登机驾驶【${getLeg().name} · ${getTorso().name}】！[5] 躯干技【${getTorso().skillName}】已就绪！`);
    return true;
  }

  function dismountMecha() {
    if (status !== 'piloting') return false;
    const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
    mechPos.x = h.x;
    mechPos.z = h.z;
    mechPos.gndY = WF.terrainHeight(h.x, h.z);
    mechPos.y = mechPos.gndY;
    mechPos.yaw = h.yaw || 0;
    // Step pilot 2.8m beside the parked Mecha so they see it standing right next to them!
    if (_host?.hero) {
      _host.hero.x = mechPos.x + Math.cos(mechPos.yaw) * 2.8;
      _host.hero.z = mechPos.z - Math.sin(mechPos.yaw) * 2.8;
    }
    status = 'parked';
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    _host?.showToast?.('🚶 已脱离机甲！机甲已停放原地（靠近按 M 重新登机）');
    return true;
  }

  function handleInteractOrSummon() {
    if (status === 'piloting') return dismountMecha();
    if (status === 'dropping') {
      _host?.showToast?.('🚀 机甲正在从天而降，请稍候着陆！');
      return false;
    }
    if (status === 'meltdown') {
      _host?.showToast?.(`☢️ 机甲反应炉将于 ${meltdownTimer.toFixed(1)}s 后自爆！`);
      return false;
    }
    if (status === 'parked') {
      const h = _host?.getHeroPos?.() || { x: 0, z: 0 };
      if (Math.hypot(h.x - mechPos.x, h.z - mechPos.z) <= 6.2) {
        return boardParkedMecha();
      }
      // If parked very far away, re-drop orbital replacement right in front of hero!
      return callOrbitalDrop();
    }
    return callOrbitalDrop();
  }

  // ===================== High-Distance Emergency Eject (~28m) + 5.0-Second Meltdown Countdown! =====================
  function ejectAndDetonate() {
    if (status !== 'piloting') {
      _host?.showToast?.('当前未驾驶机甲，无法紧急弹射');
      return false;
    }
    const h = _host?.getHeroPos?.() || { x: 0, z: 0, yaw: 0 };
    mechPos.x = h.x;
    mechPos.z = h.z;
    mechPos.gndY = WF.terrainHeight(h.x, h.z);
    mechPos.y = mechPos.gndY;
    mechPos.yaw = h.yaw || 0;

    status = 'meltdown';
    meltdownTimer = 5.0;
    ejectBoostTimer = 0.72;
    syncCharacterModifier();

    // Launch pilot FAR away (~28m ballistic leap backward!) safely outside the 20m nuclear meltdown zone!
    if (_host?.hero) {
      const ejDirX = -Math.sin(mechPos.yaw);
      const ejDirZ = -Math.cos(mechPos.yaw);
      _host.hero.x += ejDirX * 1.6;
      _host.hero.z += ejDirZ * 1.6;
      _host.hero.dashDirX = ejDirX;
      _host.hero.dashDirZ = ejDirZ;
      _host.hero.dashTimer = 0.68; // 0.68s * 44 m/s ≈ 28-30m escape distance!
    }
    _host?.spawnDynamicVfx?.({
      kind: 'shockwave', elemId: 'wind', x: mechPos.x, z: mechPos.z, vx: 0, vz: 0,
      radius: 1.0, maxRadius: 8.0, strength: 28, heat: 0, frost: 0, snow: 0,
      falloff: 0.75, cKind: -1, age: 0, maxAge: 0.42, rgb: [1.0, 0.78, 0.24],
    });
    _host?.addCamShake?.(0.24);
    WF.EventBus?.emit('skills:updated');
    renderUI();
    _host?.showToast?.('🚀 紧急弹射成功！机甲反应炉过载，将于 5.0 秒后自爆！');
    return true;
  }

  function finishMeltdownBlast() {
    const ex = mechPos.x, ez = mechPos.z, ey = mechPos.gndY;
    status = 'none';
    meltdownTimer = 0;
    heat = 0;
    _host?.spawnDynamicVfx?.({
      kind: 'shockwave', elemId: 'fire', x: ex, z: ez, vx: 0, vz: 0,
      radius: 2.0, maxRadius: 21.0, strength: 88, heat: 9.0, frost: 0, snow: 0,
      falloff: 0.62, cKind: 1, age: 0, maxAge: 0.85, rgb: [1.0, 0.34, 0.08],
    });
    _host?.emitBurst?.(ex, ey + 2.2, ez, 1.0, 0.42, 0.08, 96, 5.0);
    _host?.smashEnvironment?.(ex, ez, 16.5, 0, 1, 8.0, 1);
    WF.Services.physics.applyImpulse(ex, ez, 21.0, 85000, 0.95, 'radial');
    WF.Services.combat.onPlayerAttack({
      x: ex, z: ez, dirX: 0, dirZ: 1, radius: 19.5, cosHalf: -1.1,
      dmg: 12.5, attackType: 'fire', enchantId: 1, isCharged: true, impactForce: 85000, liftRatio: 0.95,
    });
    _host?.addCamShake?.(0.75);
    renderUI();
    _host?.showToast?.('☢️ 轰隆！！机甲反应炉熔毁自爆（85kN / 20m）！可按 M 呼叫新机甲空投！');
  }

  // ===================== Dedicated Mecha Cockpit Hotbar (Replaces Spell Bar while Piloting!) =====================
  function getBackActiveInfo() {
    if (loadout.back.length === 0) return { icon: '📦', name: '无背部挂件', desc: '当前背部未安装附件（可在顶部 🤖机甲 装配）', col: '#64748b' };
    const first = PARTS.back.find((b) => b.id === loadout.back[0]);
    const names = loadout.back.map((id) => PARTS.back.find((b) => b.id === id)?.name.slice(2)).filter(Boolean);
    return {
      icon: first?.icon || '🎯',
      name: loadout.back.length === 1 ? first.name.slice(2, 6) : '背部齐射',
      desc: `主动激活全部已装背部挂件：${names.join(' + ')}`,
      col: '#ff9c42',
    };
  }

  function renderHotbar(skillBarEl, skillDescEl, onSelectSlot) {
    if (status !== 'piloting' || !skillBarEl) return false;
    const twoH = getTwoHand();
    const LA = getLArm(), RA = getRArm(), C = getCore(), T = getTorso();
    const backInfo = getBackActiveInfo();
    const ovTag = overheated ? ` (🔥过热锁死 ${overheatTimer.toFixed(1)}s)` : '';

    const fmtIcon = (obj, sz = 18) => (obj?.iconId && WF.ModAPI?.getIconHtml) ? WF.ModAPI.getIconHtml(obj.iconId, obj.icon || '✨', sz) : (obj?.icon || '✨');
    const slots = [
      {
        key: 'LMB', icon: overheated ? '🔥' : fmtIcon(twoH || LA, 20),
        name: overheated ? '过热锁定' : (twoH ? '双手轻/蓄' : `左:${LA.name.slice(0, 4)}`),
        col: overheated ? '#ff3b5c' : '#ff852b',
        desc: twoH ? `左键【${twoH.name}】轻击/长按蓄力【${twoH.chargeName}】${ovTag}` : `左键控制左臂【${LA.name}】轻击 / 长按蓄力【${LA.chargeName}】${ovTag}`,
      },
      {
        key: 'RMB', icon: overheated ? '🔥' : (twoH ? '💥' : fmtIcon(RA, 20)),
        name: overheated ? '过热锁定' : (twoH ? '双手过载' : `右:${RA.name.slice(0, 4)}`),
        col: overheated ? '#ff3b5c' : '#56c2ff',
        desc: twoH ? `右键直接过载释放【${twoH.chargeName}】${ovTag}` : `右键控制右臂【${RA.name}】轻击 / 长按蓄力【${RA.chargeName}】${ovTag}`,
      },
      {
        key: '3', icon: backInfo.icon, name: backInfo.name, col: overheated ? '#ff3b5c' : backInfo.col,
        desc: `按 [3] 立即释放 — ${backInfo.desc}${overheated ? ovTag : (backCd > 0 ? ` (冷却 ${backCd.toFixed(1)}s)` : ' (就绪)')}`,
      },
      {
        key: '4', icon: fmtIcon(C, 20), name: overheated ? '急冷泄热!' : C.activeName.slice(0, 5), col: C.col,
        desc: `按 [4] 立即释放 — 核心技【${C.activeName}】(可瞬间打破过热锁死！)${coreCd > 0 ? ` (冷却 ${coreCd.toFixed(1)}s)` : ' (就绪)'}`,
      },
      {
        key: '5', icon: (T.iconId && WF.ModAPI?.getIconHtml) ? WF.ModAPI.getIconHtml(T.iconId, T.skillIcon || '✨', 20) : (T.skillIcon || '✨'), name: torsoActiveTimer > 0 ? `${T.skillName} ${torsoActiveTimer.toFixed(0)}s` : (T.skillName || '躯干技'), col: T.skillCol || '#56f0ff',
        desc: `按 [5] 躯干专属技【${T.skillName}】— ${T.skillDesc}${torsoCd > 0 ? ` (冷却 ${torsoCd.toFixed(1)}s)` : ' (就绪)'}`,
      },
      {
        key: '6', icon: '☢️', name: '紧急弹射', col: '#ff3b5c',
        desc: '按 [6] 立即向后弹射 ~35m，原机甲 5.0 秒后反应炉熔毁自爆（85kN / 20m）！',
      },
    ];

    skillBarEl.innerHTML = '';
    slots.forEach((s, idx) => {
      const el = document.createElement('div');
      el.className = 'skill-slot' + (activeSlot === idx ? ' active' : '');
      el.style.setProperty('--slot-color', s.col);
      el.style.setProperty('--slot-glow', s.col + '88');
      el.innerHTML = `<span class="skill-key">${s.key}</span><div class="skill-icon">${s.icon}</div><div class="skill-name">${s.name}</div>`;
      el.addEventListener('click', () => {
        activeSlot = idx;
        onSelectSlot?.(idx);
      });
      skillBarEl.appendChild(el);
    });

    const exitBtn = document.createElement('div');
    exitBtn.className = 'skill-slot';
    exitBtn.style.setProperty('--slot-color', '#7df2b0');
    exitBtn.style.setProperty('--slot-glow', '#7df2b066');
    exitBtn.innerHTML = `<span class="skill-key">M</span><div class="skill-icon">🚶</div><div class="skill-name">脱机</div>`;
    exitBtn.addEventListener('click', () => dismountMecha());
    skillBarEl.appendChild(exitBtn);

    const cur = slots[activeSlot] || slots[0];
    if (skillDescEl) {
      const heatPct = getHeatPct();
      const heatTxt = overheated
        ? `🔥 过热锁死强制散热中 ${overheatTimer.toFixed(1)}s (按 [4] 立即急冷)`
        : `🔥热量 ${heatPct}% (${Math.round(heat)}/${getMaxHeat()})`;
      const curIconLabel = (typeof cur.icon === 'string' && cur.icon.includes('<svg')) ? (T.skillIcon || '✨') : cur.icon;
      skillDescEl.textContent = `🤖 ${T.tier}·${T.skillName}：左/右键并发开火 · [3]背部 · [4]核心 · [5]躯干技 · [6]弹射 ｜ ${curIconLabel} ${cur.desc} ｜ ${heatTxt}`;
    }
    return true;
  }

  // ===================== 3D Weapon & Back Hardpoint Muzzle Socket System =====================
  // Exact local socket coordinates [x, y, z] matching each weapon's 3D mesh geometry (scaled automatically by T.scaleMul!)
  const ARM_MUZZLE_SOCKETS = {
    arm_gatling:    [0.00, 0.00, 2.08],
    arm_laser:      [0.00, 0.00, 2.16],
    arm_missile:    [0.00, 0.06, 1.02],
    arm_cannon:     [0.00, 0.00, 2.26],
    arm_chainsword: [0.00, 0.00, 2.42],
    arm_claw:       [0.00, 0.00, 1.62],
    arm_shield:     [0.16, 0.00, 0.80],
  };
  const TWO_HAND_MUZZLE_SOCKETS = {
    '2h_flamer':   [0.00, 1.70, 2.92],
    '2h_railgun':  [0.00, 1.72, 3.92],
    '2h_chainaxe': [0.00, 1.80, 2.72],
  };
  const BACK_MUZZLE_SOCKETS = {
    railcannon: [ 0.78, 2.66,  2.34],
    silo:       [-0.78, 3.12, -0.22],
    micromis:   [ 0.00, 2.98, -0.66],
    pdlaser:    [ 0.00, 2.98, -0.66],
    dronebay:   [ 0.00, 3.10, -0.45],
    cathedral:  [ 0.00, 3.45, -0.22],
  };
  let _flamerNozzleToggle = 1;

  function resolveArmMeshKey(wpn) {
    if (wpn?.meshArmId) return wpn.meshArmId;
    const id = typeof wpn === 'string' ? wpn : wpn?.id;
    return id === 'chainsword' ? 'arm_chainsword'
      : id === 'laser' ? 'arm_laser'
      : id === 'missile' ? 'arm_missile'
      : id === 'gatling' ? 'arm_gatling'
      : id === 'claw' ? 'arm_claw'
      : id === 'shield' ? 'arm_shield'
      : 'arm_cannon';
  }

  function getLegHeightOffset(L) {
    const leg = L || getLeg();
    if (!leg || typeof leg.onRender === 'function') return 0;
    const k = leg.locomotionMode || leg.id;
    return k === 'dread' ? 0.48 : k === 'sentinel' ? 0.62 : 0;
  }

  // Transforms a weapon's local muzzle socket into exact 3D world space (honoring Mecha scale, elongated leg height, flight altitude, hover offset & live turret yaw!)
  function getWeaponMuzzleWorld(hero, wpn, sideSign, nozzleSide = 0) {
    const L = getLeg();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const legLift = getLegHeightOffset(L) * sc;
    const hoverOff = (L.id === 'hover') ? (0.36 * Math.min(1.5, sc * 0.72)) : 0;
    const rootY = WF.terrainHeight(hero.x, hero.z) + legLift + hoverOff + flightAlt;
    const yaw = hero.yaw || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    // World right = (cy, 0, -sy), World forward = (sy, 0, cy)

    if (sideSign === 0 || wpn?.handRule === 'two_handed') {
      const sock = wpn?.muzzleSocket || TWO_HAND_MUZZLE_SOCKETS[wpn?.id] || [0, 1.72, 2.85];
      const lx = (sock[0] + (wpn?.id === '2h_flamer' ? nozzleSide * 0.24 : 0)) * sc;
      const ly = sock[1] * sc;
      const lz = sock[2] * sc;
      return {
        x: hero.x + cy * lx + sy * lz,
        y: rootY + ly,
        z: hero.z - sy * lx + cy * lz,
      };
    }

    // Single-arm weapon: shoulder pivot + scaled weapon-local muzzle offset along Mecha turret orientation!
    const sideOff = (T.armOff || 1.16) * sc;
    const shoulderX = hero.x + cy * (sideSign * sideOff);
    const shoulderY = rootY + 1.88 * sc;
    const shoulderZ = hero.z - sy * (sideSign * sideOff);
    const sock = wpn?.muzzleSocket || ARM_MUZZLE_SOCKETS[resolveArmMeshKey(wpn)] || [0, 0, 2.0];
    const lx = sock[0] * sc;
    const ly = sock[1] * sc;
    const lz = sock[2] * sc;
    return {
      x: shoulderX + cy * lx + sy * lz,
      y: shoulderY + ly,
      z: shoulderZ - sy * lx + cy * lz,
    };
  }

  function getBackSocketWorld(hero, backId) {
    const L = getLeg();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const legLift = getLegHeightOffset(L) * sc;
    const hoverOff = (L.id === 'hover') ? (0.36 * Math.min(1.5, sc * 0.72)) : 0;
    const rootY = WF.terrainHeight(hero.x, hero.z) + legLift + hoverOff + flightAlt;
    const yaw = hero.yaw || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const bp = PARTS.back.find((b) => b.id === backId);
    const sock = bp?.muzzleSocket || BACK_MUZZLE_SOCKETS[backId] || [0, 2.90, -0.68];
    const lx = sock[0] * sc, ly = sock[1] * sc, lz = sock[2] * sc;
    return {
      x: hero.x + cy * lx + sy * lz,
      y: rootY + ly,
      z: hero.z - sy * lx + cy * lz,
    };
  }

  function getShoulderSocketWorld(hero, sideSign) {
    const L = getLeg();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const legLift = getLegHeightOffset(L) * sc;
    const hoverOff = (L.id === 'hover') ? (0.36 * Math.min(1.5, sc * 0.72)) : 0;
    const rootY = WF.terrainHeight(hero.x, hero.z) + legLift + hoverOff + flightAlt;
    const yaw = hero.yaw || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const shOff = Math.max(0.84, (T.armOff || 1.12) * 0.76) * sc;
    const lx = sideSign * shOff;
    const ly = 2.66 * sc;
    const lz = 0.65 * sc;
    return {
      x: hero.x + cy * lx + sy * lz,
      y: rootY + ly,
      z: hero.z - sy * lx + cy * lz,
    };
  }

  // Computes exact 3D ballistic direction & beam pitch ALONG THE WEAPON HARDPOINT'S PHYSICAL FORWARD AXIS!
  // Horizontal firing direction strictly obeys the Mecha turret/weapon forward `yaw` (NEVER shoots sideways out of a barrel toward a fast-whipped cursor!),
  // while vertical elevation (`pitch` / `uy`) slopes naturally from the elevated muzzle socket to ground at cursor distance!
  function compute3DAim(sx, sy, sz, tx, tz, targetHeightOffset = 1.1, forwardYaw) {
    const yaw = forwardYaw !== undefined ? forwardYaw : (mechPos.yaw || 0);
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const rawDist = Math.hypot(tx - sx, tz - sz);
    const hDist = Math.max(8.0, Math.min(48.0, Number.isFinite(rawDist) ? rawDist : 18.0));
    const gx = sx + dirX * hDist;
    const gz = sz + dirZ * hDist;
    const ty = WF.terrainHeight(gx, gz) + targetHeightOffset;
    const dy = ty - sy;
    const d3 = Math.hypot(hDist, dy) || 1;
    return {
      dirX,
      dirZ,
      ux: dirX * (hDist / d3),
      uy: dy / d3,
      uz: dirZ * (hDist / d3),
      hDist,
      gx,
      gz,
      ty,
      yaw,
      pitch: -Math.atan2(dy, hDist),
    };
  }

  // ===================== Bespoke Light + Charged 3D Combat for ALL 11 Mecha Arm Weapons! =====================
  function getCombatScalars(isMelee) {
    const L = getLeg(), T = getTorso(), C = getCore();
    const shMul = WF.Stronghold?.getMechaPowerMul ? WF.Stronghold.getMechaPowerMul() : 1.0;
    let dmgMul   = C.dmgMul * (T.dmgMul || 1.0) * shMul * (isMelee ? (L.meleeMul || 1.0) : 1.0);
    let rangeMul = (T.rangeMul || 1.0) * (L.rangeMul || 1.0);
    let blastMul = (T.blastMul || 1.0) * (L.blastMul || 1.0);
    const spreadMul = L.spreadMul || 1.0;
    if (sentinelDashBuff > 0) dmgMul *= 1.25;
    if (torsoActiveTimer > 0) {
      if (torsoActiveId === 'siege_anchor') { dmgMul *= 1.55; rangeMul *= 1.30; }
      if (torsoActiveId === 'scan_pulse')   { dmgMul *= 1.35; }
    }
    return { dmgMul, rangeMul, blastMul, spreadMul };
  }

  function rejectOverheated() {
    if (!overheated) return false;
    if (overheatWarnCd <= 0) {
      overheatWarnCd = 0.75;
      _host?.showToast?.(`🔥 反应炉过热锁死 (${overheatTimer.toFixed(1)}s)！强制散热中无法开火 — 按 [4] 核心技急冷！`);
    }
    return true;
  }

  function fireArmWeapon(wpn, sideSign, tx, tz, isCharged, chargeRatio, actCtx) {
    if (rejectOverheated()) return;
    const { hero, dynamicSkills, delayedActions, spawnLightningBolt, triggerChainLightning, addCamShake } = actCtx;
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const dist = Math.hypot(tx - hero.x, tz - hero.z) || 1;
    // All direct-fire & melee weapon directions obey the weapon hardpoint's actual physical forward (hero.yaw)!
    const aimYaw = hero.yaw || 0;
    const dirX = Math.sin(aimYaw), dirZ = Math.cos(aimYaw);

    if (sideSign <= 0) lArmAnim = 0.34;
    if (sideSign >= 0) rArmAnim = 0.34;

    const isMeleeWpn = wpn.id === 'chainsword' || wpn.id === '2h_chainaxe' || wpn.id === 'claw';
    const { dmgMul, rangeMul, blastMul, spreadMul } = getCombatScalars(isMeleeWpn);
    let ambushMul = 1.0;
    if (stealthAmbushReady) {
      stealthAmbushReady = false;
      if (torsoActiveId === 'stealth') { torsoActiveTimer = 0; torsoActiveId = null; syncCharacterModifier(); }
      ambushMul = 2.20;
      _host?.showToast?.('👻 破隐伏击暴击 ×220%！');
    }

    const pwrMul = dmgMul * ambushMul * (isCharged ? (1.60 + chargeRatio * 1.15) : 1.0);
    const dmg = (wpn.power / 22.0) * pwrMul;
    addHeat(wpn.heat * (isCharged ? 1.4 : 0.85));

    // Exact 3D Weapon Muzzle Socket scaled automatically by Mecha size & barrel length!
    const muzzle = getWeaponMuzzleWorld(hero, wpn, sideSign, _flamerNozzleToggle);
    _flamerNozzleToggle *= -1;
    const sx = muzzle.x, sy = muzzle.y, sz = muzzle.z;
    const aim3 = compute3DAim(sx, sy, sz, tx, tz, 1.1);
    const mDirX = aim3.dirX, mDirZ = aim3.dirZ;
    const mYaw = aim3.yaw, mPitch = aim3.pitch;

    // Generic Open Mod Weapon Hook: Mods implement their OWN firing logic inside their own folder!
    if (typeof wpn.onFire === 'function') {
      wpn.onFire({
        wpn, sideSign, hero, tx, tz, muzzle, aim3,
        dmg, rangeMul, blastMul, spreadMul, isCharged, chargeRatio, sc,
        actCtx, host: _host, getWeaponMuzzleWorld, compute3DAim,
      });
      return;
    }

    if (wpn.id === 'chainsword' || wpn.id === '2h_chainaxe') {
      const is2H = wpn.id === '2h_chainaxe';
      const rad = isCharged ? (is2H ? 14.5 : 11.2) : (is2H ? 10.5 : 8.2);
      const arcDeg = isCharged ? 360 : (is2H ? 240 : 165);
      const cosHalf = arcDeg >= 350 ? -1.1 : Math.cos(((arcDeg * 0.5) * Math.PI) / 180);
      const force = isCharged ? (is2H ? 62000 : 34000) : (is2H ? 38000 : 20000);
      WF.DataChannel.pushAttack(hero.x, hero.z, rad, dirX, dirZ, cosHalf, dmg * 2.6, is2H || isCharged ? 1 : 0);
      WF.Services.physics.applyImpulse(hero.x + dirX * (isCharged ? 0.5 : 3.5), hero.z + dirZ * (isCharged ? 0.5 : 3.5), rad, force, 0.58, 'radial');
      WF.Services.combat.onPlayerAttack({
        x: hero.x, z: hero.z, dirX, dirZ, radius: rad, cosHalf,
        dmg, attackType: is2H || isCharged ? 'fire' : 'wind', enchantId: is2H || isCharged ? 1 : 0, isCharged, impactForce: force, liftRatio: 0.58,
      });
      // Crisp 3D Glowing Saw-Slash Arc VFX (kind: 'slash' matches app.js renderer!)
      dynamicSkills.push({
        kind: 'slash', x: hero.x, z: hero.z, yaw: hero.yaw, radius: rad * 0.94,
        arcDeg, swingSign: sideSign <= 0 ? 1 : -1, age: 0, maxAge: isCharged ? 0.42 : 0.28,
        rgb: is2H ? [1.0, 0.36, 0.12] : [1.0, 0.62, 0.18],
      });
      if (isCharged) {
        dynamicSkills.push({
          kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0,
          radius: 1.4, maxRadius: rad, strength: 58, heat: is2H ? 6.5 : 3.2, frost: 0, snow: 0,
          falloff: 0.72, cKind: 1, age: 0, maxAge: 0.52, rgb: [1.0, 0.42, 0.12],
        });
      }
      _host?.emitBurst?.(sx + dirX * 2.2, sy, sz + dirZ * 2.2, 1.0, 0.56, 0.18, isCharged ? 36 : 16, 5.0);
    } else if (wpn.id === 'claw') {
      const rad = isCharged ? 13.5 : 8.2;
      const force = isCharged ? 52000 : 30000;
      const cosHalf = isCharged ? -1.1 : 0.0;
      WF.DataChannel.pushAttack(hero.x, hero.z, rad, dirX, dirZ, cosHalf, dmg * 2.4, 0);
      WF.Services.physics.applyImpulse(hero.x + dirX * (isCharged ? 1.0 : 3.5), hero.z + dirZ * (isCharged ? 1.0 : 3.5), rad, force, isCharged ? 0.85 : 0.52, 'radial');
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX, dirZ, radius: rad, cosHalf, dmg, attackType: 'wind', enchantId: 0, isCharged, impactForce: force, liftRatio: isCharged ? 0.85 : 0.52 });
      dynamicSkills.push({ kind: 'slash', x: hero.x, z: hero.z, yaw: hero.yaw, radius: rad * 0.9, arcDeg: isCharged ? 360 : 140, swingSign: sideSign <= 0 ? 1 : -1, age: 0, maxAge: 0.30, rgb: [1.0, 0.82, 0.30] });
      dynamicSkills.push({ kind: 'shockwave', elemId: 'wind', x: hero.x + dirX * (isCharged ? 1.0 : 3.2), z: hero.z + dirZ * (isCharged ? 1.0 : 3.2), vx: 0, vz: 0, radius: 1.2, maxRadius: rad, strength: isCharged ? 64 : 36, heat: 0, frost: 0, snow: 0, falloff: 0.72, cKind: 0, age: 0, maxAge: 0.48, rgb: [1.0, 0.84, 0.36] });
    } else if (wpn.id === 'shield') {
      if (isCharged) {
        dynamicSkills.push({ kind: 'gravityWell', elemId: 'lightning', x: tx, z: tz, vx: 0, vz: 0, radius: 14.5, impactForce: 28000, strength: -62, heat: 0, frost: 0, snow: 0, falloff: 0.70, cKind: 4, age: 0, maxAge: 2.6, rgb: [0.76, 0.34, 1.0] });
        WF.Services.physics.applyImpulse(tx, tz, 15.5, 28000, 0.28, 'pull');
      } else {
        const cx = hero.x + dirX * 5.0, cz = hero.z + dirZ * 5.0;
        WF.Services.physics.applyImpulse(cx, cz, 11.5, 22000, 0.25, 'pull');
        WF.Services.combat.onPlayerAttack({ x: cx, z: cz, dirX, dirZ, radius: 7.5, cosHalf: -1.1, dmg, attackType: 'lightning', enchantId: 5, isCharged: false, impactForce: 16000 });
        dynamicSkills.push({ kind: 'shockwave', elemId: 'lightning', x: cx, z: cz, vx: 0, vz: 0, radius: 1.2, maxRadius: 9.5, strength: -36, heat: 0, frost: 0, snow: 0, falloff: 0.76, cKind: 4, age: 0, maxAge: 0.45, rgb: [0.76, 0.40, 1.0] });
      }
    } else if (wpn.id === '2h_flamer') {
      // 🌋 Combat Effect Template #2 — Propagating Fluid Flamethrower Plume from Exact 3D Twin Nozzle Socket!
      const count = isCharged ? 9 : 4;
      for (let k = 0; k < count; k++) {
        const emitPlume = () => {
          const mNow = getWeaponMuzzleWorld(hero, wpn, 0, k % 2 === 0 ? -1 : 1);
          const a3 = compute3DAim(mNow.x, mNow.y, mNow.z, tx, tz, 1.0);
          const spAng = (Math.random() - 0.5) * (isCharged ? 0.36 : 0.22);
          const ca = Math.cos(spAng), sa = Math.sin(spAng);
          const bx = a3.dirX * ca - a3.dirZ * sa, bz = a3.dirX * sa + a3.dirZ * ca;
          const spd = (isCharged ? 31.0 : 25.0) + Math.random() * 5.0;
          dynamicSkills.push({
            kind: 'flameJet', elemId: 'fire',
            x: mNow.x, y: mNow.y, z: mNow.z,
            vx: bx * spd, vy: a3.uy * spd, vz: bz * spd, dirX: bx, dirZ: bz,
            startRad: 0.75 * Math.min(1.4, sc * 0.75), maxRadius: (isCharged ? 4.4 : 3.2) * blastMul,
            drag: 2.25, heat: isCharged ? 10.5 : 8.2,
            dmgScale: dmg * 0.65, impactForce: isCharged ? 14000 : 6500,
            age: 0, maxAge: isCharged ? 0.85 : 0.65, hitTimer: 0, spin: Math.random() * 6.28,
          });
          _host?.emitBurst?.(mNow.x, mNow.y, mNow.z, 1.0, 0.58, 0.14, 5, 5.0);
        };
        if (k === 0 || !delayedActions) emitPlume();
        else delayedActions.push({ delay: k * 0.05, fn: emitPlume });
      }
    } else if (wpn.id === 'laser' || wpn.id === '2h_railgun') {
      // 🔦 Arm Laser / ☄️ 2H Railgun — fired from exact 3D muzzle socket with true downward 3D pitch toward target!
      const isRail = wpn.id === '2h_railgun';
      const len = (isRail ? (isCharged ? 52.0 : 42.0) : (isCharged ? 38.0 : 30.0)) * rangeMul;
      const width = (isRail ? (isCharged ? 3.8 : 2.4) : (isCharged ? 1.45 : 0.92)) * Math.min(1.45, blastMul);
      const dur = isRail ? (isCharged ? 0.58 : 0.42) : (isCharged ? 0.38 : 0.26);
      const ex = sx + mDirX * len, ez = sz + mDirZ * len;
      const rgb = isRail ? [0.64, 0.44, 1.0] : [0.22, 0.96, 1.0];
      dynamicSkills.push({
        kind: isRail ? 'railBeam' : 'laserBeam',
        x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch,
        length: len, width, ringCount: isCharged ? 9 : 6,
        age: 0, maxAge: dur, rgb,
      });
      WF.Services.combat.checkProjectileSegment({
        x0: sx, z0: sz, x1: ex, z1: ez, hitRadius: isRail ? width * 0.72 : 1.5,
        dirX, dirZ, dmg: dmg * 1.75, attackType: isRail ? 'lightning' : 'fire',
        enchantId: isRail ? 5 : 1, isCharged, piercing: true, hitIds: new Set(),
      });
      const segs = isCharged ? 5 : 3;
      for (let s = 1; s <= segs; s++) {
        const bx = sx + dirX * ((len / segs) * s), bz = sz + dirZ * ((len / segs) * s);
        WF.DataChannel.pushAttack(bx, bz, isRail ? width * 1.15 : 2.6, dirX, dirZ, -1.1, dmg * 1.4, isRail ? 5 : 1);
        WF.Services.physics.applyImpulse(bx, bz, isRail ? width * 1.6 : 3.2, isRail ? (isCharged ? 68000 : 38000) : (isCharged ? 24000 : 12000), 0.55, 'radial');
        dynamicSkills.push({
          kind: 'shockwave', elemId: isRail ? 'lightning' : 'fire', x: bx, z: bz, vx: 0, vz: 0,
          radius: 0.8, maxRadius: isCharged ? 5.8 : 3.4, strength: 34,
          heat: isRail ? 0 : 6.0, frost: 0, snow: 0, falloff: 0.78, cKind: isRail ? 10 : 1,
          age: 0, maxAge: 0.36, rgb,
        });
        _host?.emitBurst?.(bx, WF.terrainHeight(bx, bz) + 1.2, bz, rgb[0], rgb[1], rgb[2], 12, isRail ? 7.0 : 5.0);
        if (isRail && isCharged && s <= 3) {
          spawnLightningBolt?.(bx, bz, { radius: 6.0, impactForce: 45000, dmg: dmg * 1.2, chainRange: 12.0, chainJumps: 4, flash: 0.55, shake: 0.22, noWind: true });
        }
      }
    } else if (wpn.id === 'tesla') {
      // ⚡ Tesla Arc Cannon: ALWAYS fires a vivid direct 3D Lightning Arc from cannon muzzle -> aim point + radial shock + chain!
      const maxR = isCharged ? 26.0 : 20.0;
      const clampedD = Math.min(dist, maxR);
      const ax = sx + dirX * clampedD, az = sz + dirZ * clampedD;
      const ay = WF.terrainHeight(ax, az) + 1.25;
      // Direct visible 3D arc from muzzle to cursor point (so it NEVER looks invisible in empty air!)
      dynamicSkills.push({
        kind: 'lightningArc', ax: sx, ay: sy, az: sz, bx: ax, by: ay, bz: az,
        x: (sx + ax) * 0.5, z: (sz + az) * 0.5, age: 0, maxAge: 0.28, rgb: [0.80, 0.56, 1.0],
      });
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: ax, z: az, vx: 0, vz: 0,
        radius: 0.9, maxRadius: isCharged ? 8.5 : 5.5, strength: isCharged ? 36 : 20,
        heat: 0, frost: 0, snow: 0, falloff: 0.78, cKind: 10, age: 0, maxAge: 0.36, rgb: [0.78, 0.54, 1.0],
      });
      WF.DataChannel.pushAttack(ax, az, isCharged ? 7.5 : 4.5, dirX, dirZ, -1.1, dmg * 1.4, 5);
      WF.Services.combat.onPlayerAttack({ x: ax, z: az, dirX, dirZ, radius: isCharged ? 7.5 : 4.8, cosHalf: -1.1, dmg: dmg * 1.45, attackType: 'lightning', enchantId: 5, isCharged, impactForce: isCharged ? 24000 : 12000 });
      WF.Services.physics.applyImpulse(ax, az, isCharged ? 8.0 : 5.0, isCharged ? 24000 : 12000, 0.45, 'radial');
      _host?.emitBurst?.(ax, ay, az, 0.78, 0.56, 1.0, isCharged ? 24 : 14, 7.0);
      if (isCharged) {
        for (let k = -1; k <= 1; k++) {
          const lx = ax + k * 4.2, lz = az + (k === 0 ? 0 : 2.6);
          spawnLightningBolt?.(lx, lz, { radius: 6.2, impactForce: 28000, dmg: dmg * 1.4, chainRange: 14.5, chainJumps: 6, flash: 0.55, shake: 0.20, noWind: true });
        }
      } else {
        triggerChainLightning?.(ax, az, 16.0, dmg * 1.45, 5, false);
      }
    } else if (wpn.id === 'volcano') {
      // 🔥 Volcano Cannon + Combat Effect Template #5 (Cluster Submunition Split on Charged!)
      const cnt = isCharged ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        const mx = tx + (cnt === 2 ? (k === 0 ? -3.0 : 3.0) : 0), mz = tz + (cnt === 2 ? (k === 0 ? -1.5 : 1.5) : 0);
        dynamicSkills.push({
          kind: 'meteor', elemId: 'fire', x: mx - dirX * 4, y: WF.terrainHeight(mx, mz) + 20, z: mz - dirZ * 4,
          targetX: mx, targetZ: mz, vx: dirX * 7, vy: -36, vz: dirZ * 7,
          radius: isCharged ? 11.0 : 8.5, strength: 58, visualScale: isCharged ? 1.85 : 1.45,
          impactForce: isCharged ? 58000 : 45000, liftRatio: 0.82, dmgScale: dmg * 1.65,
          heat: 7.5, frost: 0, snow: 0, falloff: 0.72, cKind: 1, age: 0, maxAge: 1.8, spin: 0, rgb: [1.0, 0.38, 0.08],
        });
      }
      if (isCharged && delayedActions) {
        delayedActions.push({
          delay: 0.56,
          fn: () => {
            // Cluster Submunition Split: 4 bouncing incendiary bomblets scatter outward from impact!
            for (let b = 0; b < 4; b++) {
              const a = (b / 4) * Math.PI * 2 + 0.4;
              const bx = Math.cos(a), bz = Math.sin(a);
              dynamicSkills.push({
                kind: 'wpnProj', projMesh: 'orb', elemId: 'fire',
                x: tx, y: WF.terrainHeight(tx, tz) + 1.8, z: tz,
                vx: bx * 11.5, vy: 9.5, vz: bz * 11.5, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz),
                targetX: tx + bx * 9, targetZ: tz + bz * 9,
                radius: 5.5, hitRadius: 1.2, strength: 36, dmgScale: dmg * 0.85, heat: 6.5, frost: 0,
                cKind: 1, enchantId: 1, grenade: true, isCharged: true, hitIds: new Set(), hitStepTimer: 0,
                age: 0, maxAge: 0.72, spin: 0, rgb: [1.0, 0.48, 0.12],
              });
            }
          },
        });
      }
    } else if (wpn.id === 'gatling') {
      // 🔫 High-RPM Rotary Gatling Minigun — spawns from EXACT 3D barrel socket & flies along true 3D ballistic ray (freeY: true)!
      const rounds = isCharged ? 18 : 6;
      const gatRange = 32 * rangeMul;
      for (let r = 0; r < rounds; r++) {
        const fireRound = () => {
          const mNow = getWeaponMuzzleWorld(hero, wpn, sideSign);
          const a3 = compute3DAim(mNow.x, mNow.y, mNow.z, tx, tz, 1.1);
          const spread = (Math.random() - 0.5) * (isCharged ? 0.20 : 0.10) * spreadMul;
          const ca = Math.cos(spread), sa = Math.sin(spread);
          const bx = a3.dirX * ca - a3.dirZ * sa, bz = a3.dirX * sa + a3.dirZ * ca;
          const spd = 66;
          dynamicSkills.push({
            kind: 'wpnProj', projMesh: 'tracer', elemId: 'wind', freeY: true,
            x: mNow.x, y: mNow.y, z: mNow.z,
            vx: bx * spd, vy: a3.uy * spd, vz: bz * spd, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz), pitch: a3.pitch,
            targetX: mNow.x + bx * gatRange, targetZ: mNow.z + bz * gatRange,
            radius: 2.5 * blastMul, hitRadius: 1.15, strength: 22, dmgScale: dmg * 0.48, heat: 0, frost: 0,
            cKind: 0, enchantId: 0, isCharged, hitIds: new Set(), hitStepTimer: 0,
            age: 0, maxAge: gatRange / spd + 0.06, spin: 0, rgb: [1.0, 0.92, 0.42],
          });
          _host?.emitBurst?.(mNow.x, mNow.y, mNow.z, 1.0, 0.86, 0.28, 3, 5.0);
        };
        if (r === 0) fireRound();
        else if (delayedActions) delayedActions.push({ delay: r * 0.032, fn: fireRound });
      }
    } else {
      // 🚀 Quad/Octo Guided Missile Pod — spawns from EXACT 3D Missile Pod Socket scaled by Mecha size!
      const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0 && Math.hypot(m.x - tx, m.z - tz) < 16.0 * rangeMul);
      const directShots = 4;
      for (let k = 0; k < directShots; k++) {
        const fireMissile = () => {
          const mNow = getWeaponMuzzleWorld(hero, wpn, sideSign);
          const a3 = compute3DAim(mNow.x, mNow.y, mNow.z, tx, tz, 1.1);
          const lat = ((k % 2 === 0 ? -1 : 1) * (0.45 + (k >= 2 ? 0.25 : 0)));
          const rx = -a3.dirZ, rz = a3.dirX;
          const lockMob = mobs.length > 0 ? mobs[k % mobs.length] : null;
          const tgtX = lockMob ? lockMob.x : (tx + (Math.random() - 0.5) * 3.8);
          const tgtZ = lockMob ? lockMob.z : (tz + (Math.random() - 0.5) * 3.8);
          dynamicSkills.push({
            kind: 'homingMissile', elemId: 'fire',
            x: mNow.x + rx * lat * 0.35 * sc, y: mNow.y + (k >= 2 ? 0.22 : -0.10) * sc, z: mNow.z + rz * lat * 0.35 * sc,
            vx: a3.dirX * 14.0 + rx * lat * 12.0,
            vy: 3.5 + (k % 2) * 2.2,
            vz: a3.dirZ * 14.0 + rz * lat * 12.0,
            ejectDur: 0.11, curSpeed: 16.0, maxSpeed: 42.0 * Math.min(1.25, rangeMul), steerRate: 7.8,
            weavePhase: k * 1.57 + Math.random() * 0.5,
            targetX: tgtX, targetZ: tgtZ, lockMob,
            radius: (isCharged ? 6.2 : 5.2) * blastMul, hitRadius: 1.35, impactForce: 17500 * blastMul, dmgScale: dmg * 0.96,
            hitIds: new Set(), age: 0, maxAge: 2.2 * rangeMul, yaw: a3.yaw, pitch: -0.25,
          });
          _host?.emitBurst?.(mNow.x, mNow.y, mNow.z, 0.92, 0.88, 0.82, 6, 4.0);
        };
        if (k === 0 || !delayedActions) fireMissile();
        else delayedActions.push({ delay: k * 0.055, fn: fireMissile });
      }
      if (isCharged) {
        spawnVlsSalvo(4, sx, sy + 0.4 * sc, sz, tx, tz, 4.5, dmg * 1.15, 6.2 * blastMul, 22000 * blastMul, dynamicSkills, delayedActions);
      }
    }
    addCamShake?.(isCharged ? 0.26 : 0.14);
  }

  // ===================== Independent Simultaneous Dual-Arm Continuous Channeling Tick! =====================
  // Left Arm (button 0) & Right Arm (button 2) can channel/fire SIMULTANEOUSLY at the exact same time!
  function tickChannelHold(dt, button, tx, tz, holdElapsed, actCtx) {
    if (status !== 'piloting') return false;
    if (rejectOverheated()) return false;
    const twoH = getTwoHand();
    const wpn = twoH || (button === 2 ? getRArm() : getLArm());
    if (!wpn || wpn.holdMode !== 'channel') return false;
    if (holdElapsed < 0.14) return false;

    const sideSign = twoH ? 0 : (button === 2 ? 1 : -1);
    const chanKey = twoH ? 'both' : (button === 2 ? 'right' : 'left');
    const ch = handChan[chanKey];
    const { hero, dynamicSkills, addCamShake } = actCtx;
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const aimYaw = hero.yaw || 0;
    const dirX = Math.sin(aimYaw), dirZ = Math.cos(aimYaw);

    const muzzle = getWeaponMuzzleWorld(hero, wpn, sideSign, _flamerNozzleToggle);
    _flamerNozzleToggle *= -1;
    const sx = muzzle.x, sy = muzzle.y, sz = muzzle.z;
    const aim3 = compute3DAim(sx, sy, sz, tx, tz, 1.1, aimYaw);
    const mDirX = aim3.dirX, mDirZ = aim3.dirZ;
    const mYaw = aim3.yaw, mPitch = aim3.pitch;

    ch.dur = holdElapsed;
    ch.active = true;
    ch.acc -= dt;

    const baseTick = wpn.id === 'gatling'
      ? Math.max(0.030, 0.072 - holdElapsed * 0.045)
      : wpn.id === '2h_flamer'
      ? 0.068
      : wpn.id === 'chainsword' || wpn.id === '2h_chainaxe'
      ? 0.105
      : 0.10;

    if (ch.acc > 0) return true;
    ch.acc = baseTick;

    if (sideSign <= 0) lArmAnim = 0.22;
    if (sideSign >= 0) rArmAnim = 0.22;
    const isMeleeWpn = wpn.id === 'chainsword' || wpn.id === '2h_chainaxe';
    const { dmgMul, rangeMul, blastMul, spreadMul } = getCombatScalars(isMeleeWpn);
    const tickDmg = (wpn.power / 42.0) * dmgMul;
    addHeat(wpn.heat * (wpn.id === 'gatling' ? 0.14 : 0.24));
    if (overheated) return false;

    if (wpn.id === '2h_flamer') {
      const spAng = (Math.random() - 0.5) * 0.24 * spreadMul;
      const ca = Math.cos(spAng), sa = Math.sin(spAng);
      const bx = mDirX * ca - mDirZ * sa, bz = mDirX * sa + mDirZ * ca;
      const spd = (27.0 + Math.random() * 5.0) * rangeMul;
      dynamicSkills.push({
        kind: 'flameJet', elemId: 'fire',
        x: sx, y: sy, z: sz,
        vx: bx * spd, vy: aim3.uy * spd, vz: bz * spd, dirX: bx, dirZ: bz,
        startRad: 0.72 * Math.min(1.4, sc * 0.75), maxRadius: 3.7 * blastMul, drag: 2.20, heat: 9.2,
        dmgScale: tickDmg * 0.95, impactForce: 6200 * blastMul,
        age: 0, maxAge: 0.74 * Math.min(1.3, rangeMul), hitTimer: 0, spin: Math.random() * 6.28,
      });
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.58, 0.14, 6, 5.0);
      addCamShake?.(0.06);
    } else if (wpn.id === 'chainsword' || wpn.id === '2h_chainaxe') {
      // Authentic Continuous SAWING (focused forward biting cone + intense grinding sparks along blade, NOT fake wide sword slashing!)
      const is2H = wpn.id === '2h_chainaxe';
      const rad = (is2H ? 9.8 : 7.8) * Math.min(1.65, 0.72 + sc * 0.28) * Math.min(1.3, rangeMul);
      const cosHalf = is2H ? 0.28 : 0.48;
      const sawX = sx + mDirX * (0.9 * sc), sawZ = sz + mDirZ * (0.9 * sc);
      WF.DataChannel.pushAttack(hero.x, hero.z, rad, mDirX, mDirZ, cosHalf, tickDmg * 3.4, is2H ? 1 : 0);
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: mDirX, dirZ: mDirZ, radius: rad, cosHalf, dmg: tickDmg * 1.45, attackType: is2H ? 'fire' : 'wind', enchantId: is2H ? 1 : 0, isCharged: false, impactForce: is2H ? 14000 : 8200 });
      WF.Services.physics.applyImpulse(sawX, sawZ, rad * 0.55, is2H ? 12000 : 7000, 0.28, 'radial');
      // Continuous directional grinding spark showers flying off the spinning chain blade!
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.78, 0.24, is2H ? 14 : 10, 7.5);
      _host?.emitBurst?.(sawX, sy - 0.15 * sc, sawZ, 1.0, 0.48, 0.12, is2H ? 12 : 8, 9.0);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'fire', x: sawX, z: sawZ, vx: 0, vz: 0,
        radius: 0.35 * sc, maxRadius: (is2H ? 2.4 : 1.7) * sc, strength: 10, heat: is2H ? 3.5 : 1.5, frost: 0, snow: 0,
        falloff: 0.85, cKind: 1, age: 0, maxAge: 0.14, rgb: is2H ? [1.0, 0.46, 0.14] : [1.0, 0.78, 0.28],
      });
      addCamShake?.(0.065);
    } else if (wpn.id === 'gatling') {
      const spread = (Math.random() - 0.5) * 0.14 * spreadMul;
      const ca = Math.cos(spread), sa = Math.sin(spread);
      const bx = mDirX * ca - mDirZ * sa, bz = mDirX * sa + mDirZ * ca;
      const gLen = 34 * rangeMul;
      const spd = 68;
      dynamicSkills.push({
        kind: 'wpnProj', projMesh: 'tracer', elemId: 'wind', freeY: true,
        x: sx, y: sy, z: sz, vx: bx * spd, vy: aim3.uy * spd, vz: bz * spd, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz), pitch: mPitch,
        targetX: sx + bx * gLen, targetZ: sz + bz * gLen,
        radius: 2.4 * blastMul, hitRadius: 1.2, strength: 18, dmgScale: tickDmg * 0.68, heat: 0, frost: 0,
        cKind: 0, enchantId: 0, isCharged: false, hitIds: new Set(), hitStepTimer: 0,
        age: 0, maxAge: gLen / spd + 0.05, spin: 0, rgb: [1.0, 0.94, 0.44],
      });
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.86, 0.30, 3, 5.0);
      addCamShake?.(0.05);
    } else if (wpn.id === 'laser') {
      const len = 35.0 * rangeMul, width = 1.12 * Math.min(1.4, blastMul);
      const ex = sx + mDirX * len, ez = sz + mDirZ * len;
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch, length: len, width, age: 0, maxAge: 0.16, rgb: [0.22, 0.96, 1.0] });
      WF.Services.combat.checkProjectileSegment({ x0: sx, z0: sz, x1: ex, z1: ez, hitRadius: 1.5, dirX: mDirX, dirZ: mDirZ, dmg: tickDmg * 1.45, attackType: 'fire', enchantId: 1, isCharged: false, piercing: true, hitIds: new Set() });
      for (let s = 1; s <= 3; s++) {
        const bx = sx + mDirX * ((len / 3) * s), bz = sz + mDirZ * ((len / 3) * s);
        WF.DataChannel.pushAttack(bx, bz, 2.4 * blastMul, mDirX, mDirZ, -1.1, tickDmg * 1.2, 1);
        dynamicSkills.push({ kind: 'shockwave', elemId: 'fire', x: bx, z: bz, vx: 0, vz: 0, radius: 0.6, maxRadius: 2.6 * blastMul, strength: 12, heat: 5.5, frost: 0, snow: 0, falloff: 0.8, cKind: 1, age: 0, maxAge: 0.20, rgb: [0.32, 0.96, 1.0] });
      }
      addCamShake?.(0.05);
    }
    return true;
  }

  function resetChannel(side) {
    if (!side || side === 'all') {
      handChan.left.acc = handChan.left.dur = 0; handChan.left.active = false;
      handChan.right.acc = handChan.right.dur = 0; handChan.right.active = false;
      handChan.both.acc = handChan.both.dur = 0; handChan.both.active = false;
    } else if (handChan[side]) {
      handChan[side].acc = handChan[side].dur = 0;
      handChan[side].active = false;
    }
  }

  // Dual-Trigger API: hand = 'left' (LMB) | 'right' (RMB), cleanly supports EMPTY arms!
  function fireHand(hand, tx, tz, isCharged, chargeRatio, actCtx) {
    if (status !== 'piloting') return false;
    const twoH = getTwoHand();
    if (twoH) {
      fireArmWeapon(twoH, 0, tx, tz, isCharged || hand === 'right', hand === 'right' ? Math.max(chargeRatio, 0.75) : chargeRatio, actCtx);
    } else if (hand === 'left') {
      const la = getLArm();
      if (!la) { _host?.showToast?.('⚪ 左臂未挂载武器（可在 🤖机甲 组装模式中拖入武器）'); return false; }
      fireArmWeapon(la, -1, tx, tz, isCharged, chargeRatio, actCtx);
    } else {
      const ra = getRArm();
      if (!ra) { _host?.showToast?.('⚪ 右臂未挂载武器（可在 🤖机甲 组装模式中拖入武器）'); return false; }
      fireArmWeapon(ra,  1, tx, tz, isCharged, chargeRatio, actCtx);
    }
    return true;
  }

  function getChargeHudInfo(button) {
    const twoH = getTwoHand();
    const wpn = twoH || (button === 2 ? getRArm() : getLArm());
    if (!wpn) return null;
    const sideLbl = twoH ? '双手重器' : (button === 2 ? '右臂(RMB)' : '左臂(LMB)');
    return { sideLbl, wpn };
  }

  // ===================== Independent Left & Right Shoulder Weapon Firing =====================
  function fireShoulder(side, tx, tz, actCtx) {
    if (status !== 'piloting') return false;
    if (rejectOverheated()) return false;
    const isLeft = side === 'left' || side === 'lshoulder';
    const sh = isLeft ? getLShoulder() : getRShoulder();
    if (!sh) {
      _host?.showToast?.(isLeft ? '⚪ 左肩未挂载肩部武器！' : '⚪ 右肩未挂载肩部武器！');
      return false;
    }
    const cd = isLeft ? lShCd : rShCd;
    if (cd > 0) {
      _host?.showToast?.(`${sh.icon} 【${sh.name}】装填冷却中 (${cd.toFixed(1)}s)`);
      return false;
    }

    const sideSign = isLeft ? -1 : 1;
    const { hero, dynamicSkills, triggerChainLightning, addCamShake } = actCtx;
    const sm = getShoulderSocketWorld(hero, sideSign);
    const sc = getTorso().scaleMul || 1.44;
    const rangeMul = getTorso().rangeMul || 1.0;
    const dmgMul = getTorso().dmgMul || 1.0;
    const setShCd = (sec) => {
      if (isLeft) { lShCd = sec; lShMaxCd = sec; lShAnim = 0.28; }
      else { rShCd = sec; rShMaxCd = sec; rShAnim = 0.28; }
    };

    if (typeof sh.onActive === 'function') {
      setShCd(sh.cd || 3.0);
      sh.onActive({ sh, sideSign, hero, tx, tz, socket: sm, compute3DAim, actCtx, host: _host, sc, rangeMul, dmgMul });
      addCamShake?.(0.18);
      WF.EventBus?.emit('skills:updated');
      return true;
    }

    if (sh.id === 'railcannon') {
      setShCd(2.8);
      addHeat(14);
      const a3 = compute3DAim(sm.x, sm.y, sm.z, tx, tz, 1.1, hero.yaw);
      const len = 46.0 * rangeMul;
      dynamicSkills.push({
        kind: 'railBeam', x: sm.x, y: sm.y, z: sm.z,
        yaw: a3.yaw, pitch: a3.pitch, length: len, width: 2.8, ringCount: 8, age: 0, maxAge: 0.48, rgb: [0.46, 0.94, 1.0],
      });
      WF.Services.combat.checkProjectileSegment({ x0: sm.x, z0: sm.z, x1: sm.x + a3.dirX * len, z1: sm.z + a3.dirZ * len, hitRadius: 1.8, dirX: a3.dirX, dirZ: a3.dirZ, dmg: 3.6 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: true, piercing: true, hitIds: new Set() });
      _host?.emitBurst?.(sm.x, sm.y, sm.z, 0.46, 0.94, 1.0, 14, 6.0);
      _host?.showToast?.(`⚡ ${isLeft ? '左肩' : '右肩'}电磁轨道炮贯通齐射！`);
    } else if (sh.id === 'silo' || sh.id === 'micromis') {
      const isSilo = sh.id === 'silo';
      setShCd(isSilo ? 3.2 : 1.8);
      addHeat(isSilo ? 11 : 6);
      const cnt = isSilo ? 6 : 4;
      spawnVlsSalvo(cnt, sm.x, sm.y, sm.z, tx, tz, 4.8, (isSilo ? 2.2 : 1.5) * dmgMul, 5.8, 19000, dynamicSkills, actCtx.delayedActions);
      _host?.showToast?.(`${sh.icon} ${isLeft ? '左肩' : '右肩'}${isSilo ? '八联导弹井' : '蜂群微导巢'}发射！`);
    } else if (sh.id === 'pdlaser') {
      setShCd(1.6);
      addHeat(5);
      const hits = WF.Monsters?.findChainTargets?.(hero.x, hero.z, 19.0, 3) || [];
      for (const m of hits) {
        dynamicSkills.push({ kind: 'pulseBeam', ax: sm.x, ay: sm.y, az: sm.z, bx: m.x, by: m.y + m.scale, bz: m.z, x: m.x, z: m.z, thickness: 0.28, age: 0, maxAge: 0.24, rgb: [1.0, 0.22, 0.44] });
        WF.Monsters?.shockMonsterDirect?.(m, 44 * dmgMul, hero.x, hero.z, 0.6, 1200);
      }
      if (!hits.length) triggerChainLightning?.(hero.x, hero.z, 16.0, 1.8 * dmgMul, 3, false);
      _host?.showToast?.(`🔦 ${isLeft ? '左肩' : '右肩'}点防激光塔三连齐射！`);
    } else if (sh.id === 'sh_mortar') {
      setShCd(3.6);
      addHeat(15);
      for (let k = 0; k < 2; k++) {
        const ox = tx + (k === 0 ? -2.2 : 2.2), oz = tz + (k === 0 ? 1.4 : -1.4);
        dynamicSkills.push({
          kind: 'vlsMissile', elemId: 'fire',
          x: sm.x, y: sm.y + 0.5 * sc, z: sm.z,
          vx: (ox - sm.x) * 0.45, vy: 28.0 + k * 4.0, vz: (oz - sm.z) * 0.45,
          boostDur: 0.42 + k * 0.12, diveSpeed: 44.0, steerRate: 6.5,
          targetX: ox, targetZ: oz, lockMob: null,
          radius: 8.2, impactForce: 34000, dmgScale: 3.4 * dmgMul,
          age: 0, maxAge: 2.8, yaw: 0, pitch: -1.45, rgb: [1.0, 0.36, 0.08],
        });
      }
      _host?.emitBurst?.(sm.x, sm.y + 0.4 * sc, sm.z, 1.0, 0.48, 0.14, 16, 6.5);
      _host?.showToast?.(`💣 ${isLeft ? '左肩' : '右肩'}攻城重迫击炮双发曲射！`);
    } else if (sh.id === 'sh_flak') {
      setShCd(3.0);
      addHeat(8);
      const r = 16.0 * Math.min(1.4, 0.75 + sc * 0.25);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.4, maxRadius: r, strength: 48, heat: 0, frost: 0, snow: 0,
        falloff: 0.70, cKind: 4, age: 0, maxAge: 0.48, rgb: [0.76, 0.48, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, r, 32000, 0.58, 'radial');
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: r, cosHalf: -1.1, dmg: 2.2 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: false, impactForce: 32000 });
      _host?.showToast?.(`🛡️ ${isLeft ? '左肩' : '右肩'}近防电弧拦截弹引爆！`);
    }
    addCamShake?.(0.18);
    WF.EventBus?.emit('skills:updated');
    return true;
  }

  // ===================== Independent Per-Attachment Activation (Each Back Hardpoint Fires Solo!) =====================
  function getBackCooldown(bpId) {
    return backSlotCds.get(bpId) || 0;
  }

  function fireSingleBackAttachment(bpId, tx, tz, actCtx) {
    if (status !== 'piloting') return false;
    // Cooling Fan (radiator) is explicitly allowed even while overheated to vent & break overheat lockout!
    if (bpId !== 'radiator' && rejectOverheated()) return false;
    if (!loadout.back.includes(bpId)) return false;
    const bp = PARTS.back.find((b) => b.id === bpId);
    if (!bp) return false;
    const cdLeft = backSlotCds.get(bpId) || 0;
    if (cdLeft > 0) {
      _host?.showToast?.(`${bp.icon} 【${bp.name}】装填冷却中 (${cdLeft.toFixed(1)}s)`);
      return false;
    }

    const { hero, dynamicSkills, triggerChainLightning, addCamShake } = actCtx;
    const dx = tx - hero.x, dz = tz - hero.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist, dirZ = dz / dist;
    const sc = getTorso().scaleMul || 1.44;
    const dmgMul = getTorso().dmgMul || 1.0;

    if (typeof bp.onActive === 'function') {
      setBackCd(bpId, bp.cooldown || 3.0);
      bp.onActive({
        bp, hero, tx, tz, socket: getBackSocketWorld(hero, bpId),
        compute3DAim, actCtx, host: _host, sc,
        rangeMul: getTorso().rangeMul || 1.0,
      });
      addCamShake?.(0.20);
      WF.EventBus?.emit('skills:updated');
      return true;
    }

    if (bpId === 'wings') {
      // Initial takeoff ignition burst (holding [SPACE] sustains full 3D flight up to ~4.8m until released or overheated!)
      flightAlt = Math.max(flightAlt, 0.9 * Math.min(1.3, sc * 0.65));
      peakFlightAlt = Math.max(peakFlightAlt, flightAlt);
      addHeat(6);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 8.5, strength: 42, heat: 3.0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 1, age: 0, maxAge: 0.42, rgb: [1.0, 0.64, 0.20],
      });
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 1.4 * sc, hero.z, 1.0, 0.66, 0.22, 18, 6.0);
      _host?.showToast?.('🪽 炽天使飞翼点火起飞！（按住 [SPACE] 持续高空飞行，过热将自动降落）');
      return true;
    } else if (bpId === 'thruster') {
      // Initial vector jet surge (holding [SPACE] sustains continuous 2.18x high-speed boost!)
      const bDirX = Math.hypot(hero.vx || 0, hero.vz || 0) > 0.5 ? (hero.vx / Math.hypot(hero.vx, hero.vz)) : Math.sin(hero.yaw || 0);
      const bDirZ = Math.hypot(hero.vx || 0, hero.vz || 0) > 0.5 ? (hero.vz / Math.hypot(hero.vx, hero.vz)) : Math.cos(hero.yaw || 0);
      hero.vx = bDirX * Math.max(22.0, (WF.Character?.effective?.moveSpeed || 10) * 2.25);
      hero.vz = bDirZ * Math.max(22.0, (WF.Character?.effective?.moveSpeed || 10) * 2.25);
      addHeat(6);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.0, maxRadius: 8.0, strength: 46, heat: 2.0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 0, age: 0, maxAge: 0.36, rgb: [0.36, 0.92, 1.0],
      });
      _host?.showToast?.('🔥 矢量推进器点火超速突进！（按住 [SPACE] 持续高速喷射）');
      return true;
    } else if (bpId === 'radiator') {
      setBackCd(bpId, 2.2);
      heat = Math.max(0, heat - getMaxHeat() * 0.42);
      if (overheated) clearOverheat(true);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 11.5, strength: 58, heat: -4.0, frost: 1.5, snow: 0,
        falloff: 0.72, cKind: 0, age: 0, maxAge: 0.48, rgb: [0.68, 0.96, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 11.5, 22000, 0.45, 'radial');
      _host?.showToast?.('🌀 涡轮散热风扇全速排热 -42%！（按住 [SPACE] 持续极速降温）');
    } else if (bpId === 'vls_bay') {
      setBackCd(bpId, 4.5);
      addHeat(16);
      const sm = getBackSocketWorld(hero, 'vls_bay');
      spawnVlsSalvo(10, sm.x, sm.y, sm.z, tx, tz, 6.2, 2.4 * dmgMul, 6.2, 21000, dynamicSkills, actCtx.delayedActions);
      _host?.showToast?.('🚀 背部 12 联垂发导弹井 10 枚饱和轰炸升空！');
    } else if (bpId === 'tesla_coil') {
      setBackCd(bpId, 4.0);
      addHeat(14);
      const tm = getBackSocketWorld(hero, 'tesla_coil');
      triggerChainLightning?.(hero.x, hero.z, 22.0, 3.2 * dmgMul, 7, true);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 14.5, strength: 44, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 0.52, rgb: [0.36, 0.92, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 14.5, 24000, 0.45, 'radial');
      _host?.emitBurst?.(tm.x, tm.y + 0.5 * sc, tm.z, 0.42, 0.96, 1.0, 24, 6.5);
      _host?.showToast?.('⚡ 雷暴特斯拉塔释放 7 连跳高压雷暴网！');
    } else if (bpId === 'chrono_pack') {
      setBackCd(bpId, 4.8);
      addHeat(12);
      const oldX = hero.x, oldZ = hero.z;
      const blinkDist = Math.min(15.5, Math.max(6.0, dist));
      const nx = oldX + dirX * blinkDist, nz = oldZ + dirZ * blinkDist;
      // Departure void implosion singularity!
      dynamicSkills.push({
        kind: 'gravityWell', elemId: 'lightning', x: oldX, z: oldZ, vx: 0, vz: 0,
        radius: 11.0, impactForce: 28000, strength: -48, heat: 0, frost: 0, snow: 0,
        falloff: 0.75, cKind: 4, age: 0, maxAge: 1.4, rgb: [0.68, 0.36, 1.0],
      });
      WF.Services.physics.applyImpulse(oldX, oldZ, 11.5, 26000, 0.35, 'pull');
      WF.Services.combat.onPlayerAttack({ x: oldX, z: oldZ, dirX: 0, dirZ: 1, radius: 10.5, cosHalf: -1.1, dmg: 2.6 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: true, impactForce: 26000 });
      _host?.emitBurst?.(oldX, WF.terrainHeight(oldX, oldZ) + 1.8 * sc, oldZ, 0.68, 0.38, 1.0, 26, 6.0);
      // Instant spatial blink!
      hero.x = nx; hero.z = nz;
      _mechaFootRig?.reset?.();
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: nx, z: nz, vx: 0, vz: 0,
        radius: 1.0, maxRadius: 9.0, strength: 36, heat: 0, frost: 0, snow: 0,
        falloff: 0.75, cKind: 4, age: 0, maxAge: 0.44, rgb: [0.42, 0.96, 1.0],
      });
      _host?.emitBurst?.(nx, WF.terrainHeight(nx, nz) + 1.8 * sc, nz, 0.42, 0.96, 1.0, 26, 6.0);
      _host?.showToast?.('⏳ 亚空间跃迁核心闪现 15m，原地留下虚空坍缩奇点！');
    } else if (bpId === 'grav_gen') {
      setBackCd(bpId, 5.5);
      addHeat(14);
      const gx = hero.x + dirX * Math.min(20.0, dist);
      const gz = hero.z + dirZ * Math.min(20.0, dist);
      dynamicSkills.push({
        kind: 'gravityWell', elemId: 'lightning', x: gx, z: gz, vx: 0, vz: 0,
        radius: 15.0, impactForce: 34000, strength: -56, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 4.5, rgb: [0.78, 0.32, 1.0],
      });
      WF.Services.physics.applyImpulse(gx, gz, 16.0, 32000, 0.25, 'pull');
      WF.Services.combat.onPlayerAttack({ x: gx, z: gz, dirX: 0, dirZ: 1, radius: 13.0, cosHalf: -1.1, dmg: 2.8 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: true, impactForce: 32000 });
      _host?.showToast?.('🌌 重力奇点发生器在目标区域展开 4.5s 黑洞奇点！');
    } else if (bpId === 'cathedral') {
      setBackCd(bpId, 4.5);
      addHeat(18);
      for (let k = -1; k <= 1; k += 2) {
        dynamicSkills.push({
          kind: 'orbitalBeacon', x: tx + k * 4.2, z: tz + (k > 0 ? 1.5 : -1.5),
          radius: 9.5, impactForce: 48000, dmgScale: 4.8 * dmgMul,
          age: 0, maxAge: 0.62, rgb: [1.0, 0.68, 0.22],
        });
      }
      _host?.showToast?.('⛪ 圣殿双塔轨道炮发射轨道激光信标！');
    } else if (bpId === 'voidshield') {
      setBackCd(bpId, 4.0);
      const r = 13.0 * Math.min(1.5, 0.7 + sc * 0.3);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: r, strength: 46, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 0.55, rgb: [0.76, 0.42, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, r, 26000, 0.55, 'radial');
      _host?.showToast?.('🔮 虚空穹顶发生器引爆护盾震荡脉冲！');
    } else if (bpId === 'dronebay') {
      setBackCd(bpId, 11.0);
      droneHuntTimer = DRONE_HUNT_MAX;
      ensureActiveDrones(hero);
      for (const dr of activeDrones) {
        dr.mode = 'hunt';
        dr.huntTimer = DRONE_HUNT_MAX;
        dr.fireCd = 0.08;
      }
      _host?.showToast?.('📡 伺服无人机蜂群出击！主动索敌追击 8.5 秒后自动返航环绕！');
    } else if (bpId === 'magnet') {
      setBackCd(bpId, 3.0);
      WF.Services.physics.applyImpulse(hero.x, hero.z, 24.0, 28000, 0.25, 'pull');
      WF.Resources?.vacuumNearby?.(hero.x, hero.z, 24.0);
      WF.Loot?.vacuumNearby?.(hero.x, hero.z, 24.0);
      dynamicSkills.push({
        kind: 'gravityWell', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 20.0, impactForce: 20000, strength: -42, heat: 0, frost: 0, snow: 0,
        falloff: 0.75, cKind: 0, age: 0, maxAge: 1.2, rgb: [0.36, 1.0, 0.72],
      });
      _host?.showToast?.('🧲 磁吸采矿脉冲聚拢并吸取 24m 资源与掉落物！');
    }
    addCamShake?.(0.18);
    WF.EventBus?.emit('skills:updated');
    return true;
  }

  function fireBackHardpointsActive(tx, tz, actCtx) {
    if (loadout.back.length === 0) {
      _host?.showToast?.('背部未装配附件，请打开 🤖机甲 安装背部组件！');
      return;
    }
    for (const bpId of loadout.back) {
      fireSingleBackAttachment(bpId, tx, tz, actCtx);
    }
  }

  function fireCoreAbility(tx, tz, actCtx) {
    if (coreCd > 0) {
      _host?.showToast?.(`反应炉核心技能冷却中 (${coreCd.toFixed(1)}s)`);
      return;
    }
    coreCd = 4.0;
    const { hero, dynamicSkills, triggerChainLightning, addCamShake } = actCtx;
    const C = getCore();
    const wasOv = overheated;
    heat = Math.max(0, heat * 0.20);
    if (overheated) clearOverheat(true); // Core active breaks Overheat Lockout immediately!

    if (C.id === 'plasma') {
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 14.0, strength: 64, heat: 7.0, frost: 0, snow: 0,
        falloff: 0.68, cKind: 1, age: 0, maxAge: 0.65, rgb: [1.0, 0.48, 0.14],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 14.0, 32000, 0.65, 'radial');
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: 13.5, cosHalf: -1.1, dmg: 4.2, attackType: 'fire', enchantId: 1, isCharged: true, impactForce: 32000 });
    } else if (C.id === 'cryo') {
      heat = 0;
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'ice', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 14.0, strength: 36, heat: 0, frost: 8.0, snow: 3.5,
        falloff: 0.68, cKind: 2, age: 0, maxAge: 0.70, rgb: [0.48, 0.94, 1.0],
      });
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: 13.5, cosHalf: -1.1, dmg: 3.2, attackType: 'ice', enchantId: 2, isCharged: true, impactForce: 18000 });
    } else if (C.id === 'void') {
      dynamicSkills.push({
        kind: 'gravityWell', elemId: 'lightning', x: tx, z: tz, vx: 0, vz: 0,
        radius: 15.5, impactForce: 30000, strength: -66, heat: 0, frost: 0, snow: 0,
        falloff: 0.68, cKind: 4, age: 0, maxAge: 3.2, rgb: [0.78, 0.30, 1.0],
      });
      WF.Services.physics.applyImpulse(tx, tz, 16.5, 30000, 0.25, 'pull');
    } else {
      triggerChainLightning?.(tx, tz, 17.0, 3.6, 6, true);
    }
    addCamShake?.(0.24);
    _host?.showToast?.(`${C.icon} 释放反应炉核心技【${C.activeName}】${wasOv ? '并瞬间解除过热锁死！' : '并排空热量！'}`);
  }

  // ===================== 9 Unique Torso Tactical Active Skills (Slot [5]!) =====================
  function fireTorsoAbility(tx, tz, actCtx) {
    if (torsoCd > 0) {
      _host?.showToast?.(`躯干战术技冷却中 (${torsoCd.toFixed(1)}s)`);
      return;
    }
    const T = getTorso();
    const { hero, dynamicSkills, delayedActions, triggerChainLightning, addCamShake } = actCtx;
    const sk = T.skillId || 'aegis_field';
    torsoCd = T.skillCd || 11.0;
    torsoMaxCd = torsoCd;
    torsoActiveId = sk;
    torsoActiveTimer = T.skillDur || 5.0;
    torsoActiveMax = torsoActiveTimer;
    torsoPulseAcc = 0;

    if (sk === 'stealth') {
      stealthAmbushReady = true;
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 1.8, hero.z, 0.38, 0.96, 1.0, 28, 4.0);
    } else if (sk === 'scan_pulse') {
      dynamicSkills.push({ kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 1.5, maxRadius: 26.0, strength: 12, heat: 0, frost: 0, snow: 0, falloff: 0.85, cKind: 0, age: 0, maxAge: 0.72, rgb: [0.30, 0.96, 0.72] });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 24.0, 18000, 0.18, 'pull');
    } else if (sk === 'aegis_field' || sk === 'dome_barrier') {
      const r = sk === 'dome_barrier' ? 11.5 : 8.5;
      dynamicSkills.push({ kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 1.2, maxRadius: r, strength: 42, heat: 0, frost: 0, snow: 0, falloff: 0.75, cKind: 4, age: 0, maxAge: 0.55, rgb: sk === 'dome_barrier' ? [1.0, 0.36, 0.48] : [1.0, 0.84, 0.35] });
      WF.Services.physics.applyImpulse(hero.x, hero.z, r, sk === 'dome_barrier' ? 32000 : 20000, 0.55, 'radial');
    } else if (sk === 'arcane_surge') {
      triggerChainLightning?.(hero.x, hero.z, 18.0, 2.8, 6, true);
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 2.4, hero.z, 0.78, 0.48, 1.0, 32, 5.0);
    } else if (sk === 'afterburner') {
      dynamicSkills.push({ kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 1.0, maxRadius: 10.5, strength: 52, heat: 4.5, frost: 0, snow: 0, falloff: 0.72, cKind: 1, age: 0, maxAge: 0.48, rgb: [1.0, 0.56, 0.18] });
    } else if (sk === 'siege_anchor') {
      dynamicSkills.push({ kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 1.5, maxRadius: 10.0, strength: 38, heat: 0, frost: 0, snow: 0, falloff: 0.75, cKind: 0, age: 0, maxAge: 0.50, rgb: [1.0, 0.72, 0.24] });
      addCamShake?.(0.28);
    } else if (sk === 'imperator_wrath') {
      // Boss-Grade War-Titan Cathedral War-Horn + 45% Heat Vent + 4 Staggered Orbital Strike Beacons!
      heat = Math.max(0, heat - getMaxHeat() * 0.45);
      if (overheated) clearOverheat(true);
      dynamicSkills.push({ kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 2.0, maxRadius: 22.0, strength: 72, heat: 5.0, frost: 0, snow: 0, falloff: 0.65, cKind: 1, age: 0, maxAge: 0.75, rgb: [1.0, 0.84, 0.32] });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 22.0, 42000, 0.72, 'radial');
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + hero.yaw;
        const ox = tx + Math.cos(a) * 6.5, oz = tz + Math.sin(a) * 6.5;
        const callStrike = () => dynamicSkills.push({ kind: 'orbitalBeacon', x: ox, z: oz, radius: 9.5, impactForce: 48000, dmgScale: 4.6, age: 0, maxAge: 0.62, rgb: [1.0, 0.76, 0.24] });
        if (k === 0 || !delayedActions) callStrike();
        else delayedActions.push({ delay: k * 0.22, fn: callStrike });
      }
      addCamShake?.(0.45);
    } else if (sk === 'leviathan_rift') {
      // Boss-Grade Leviathan Colossal 18m Singularity Rift + Twin Storm Bolts!
      dynamicSkills.push({ kind: 'gravityWell', elemId: 'lightning', x: tx, z: tz, vx: 0, vz: 0, radius: 18.0, impactForce: 34000, strength: -72, heat: 0, frost: 0, snow: 0, falloff: 0.68, cKind: 4, age: 0, maxAge: 4.2, rgb: [0.38, 1.0, 0.72] });
      WF.Services.physics.applyImpulse(tx, tz, 18.5, 34000, 0.25, 'pull');
      triggerChainLightning?.(tx, tz, 19.0, 3.8, 6, true);
      addCamShake?.(0.32);
    } else if (customTorsoSkills.has(sk)) {
      try { customTorsoSkills.get(sk)({ hero, tx, tz, T, dynamicSkills, delayedActions, triggerChainLightning, addCamShake, host: _host }); } catch (e) { console.warn('[Mecha] custom torso skill err:', e); }
    }

    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    _host?.showToast?.(`${T.skillIcon} 激活躯干专属技【${T.skillName}】(${T.skillDur}s)！`);
  }

  function castSlot(slotIdx, tx, tz, chargeRatio, actCtx) {
    if (status !== 'piloting') return false;
    if (slotIdx === 5) { ejectAndDetonate(); return true; }
    if (slotIdx === 4) { fireTorsoAbility(tx, tz, actCtx); return true; }
    if (slotIdx === 2) { fireBackHardpointsActive(tx, tz, actCtx); return true; }
    if (slotIdx === 3) { fireCoreAbility(tx, tz, actCtx); return true; }
    const twoH = getTwoHand();
    if (twoH) {
      fireArmWeapon(twoH, 0, tx, tz, slotIdx === 1 || chargeRatio > 0.2, Math.max(chargeRatio, slotIdx === 1 ? 0.85 : 0.2), actCtx);
    } else if (slotIdx === 0) {
      fireArmWeapon(getLArm(), -1, tx, tz, chargeRatio > 0.2, chargeRatio, actCtx);
    } else {
      fireArmWeapon(getRArm(),  1, tx, tz, chargeRatio > 0.2, chargeRatio, actCtx);
    }
    return true;
  }

  // ===================== Scale-Aware Autonomous Hunting Servo-Drones State Machine =====================
  function ensureActiveDrones(hero) {
    if (!loadout.back.includes('dronebay')) {
      activeDrones.length = 0;
      return;
    }
    const sc = getTorso().scaleMul || 1.44;
    const orbitR = 2.35 * sc + 1.0;
    const gnd = WF.terrainHeight(hero.x, hero.z);
    while (activeDrones.length < 2) {
      const idx = activeDrones.length;
      const a = idx * Math.PI;
      activeDrones.push({
        idx,
        x: hero.x + Math.cos(a) * orbitR,
        y: gnd + 2.75 * sc,
        z: hero.z + Math.sin(a) * orbitR,
        mode: 'orbit', // 'orbit' | 'hunt' | 'return'
        huntTimer: 0,
        fireCd: 0.4,
        orbitAng: a,
        targetMob: null,
      });
    }
  }

  function updateActiveDrones(dt, hero, simTime, sc) {
    if (!loadout.back.includes('dronebay')) {
      activeDrones.length = 0;
      droneHuntTimer = 0;
      return;
    }
    ensureActiveDrones(hero);
    if (droneHuntTimer > 0) droneHuntTimer = Math.max(0, droneHuntTimer - dt);
    const orbitR = 2.35 * sc + 1.0;
    const baseY = WF.terrainHeight(hero.x, hero.z) + 2.75 * sc;
    const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0);

    for (let i = 0; i < activeDrones.length; i++) {
      const dr = activeDrones[i];
      dr.orbitAng += dt * (dr.mode === 'hunt' ? 4.2 : 2.3);
      dr.fireCd = Math.max(0, dr.fireCd - dt);
      const homeX = hero.x + Math.cos(dr.orbitAng + i * Math.PI) * orbitR;
      const homeZ = hero.z + Math.sin(dr.orbitAng + i * Math.PI) * orbitR;
      const homeY = baseY + Math.sin(simTime * 4.5 + i * 2.1) * (0.22 * sc);

      if (dr.mode === 'hunt') {
        dr.huntTimer -= dt;
        if (dr.huntTimer <= 0) {
          dr.mode = 'return';
          dr.targetMob = null;
        } else {
          // Acquire or keep a living target within 28m (prefer distinct targets per drone!)
          if (!dr.targetMob || dr.targetMob.state === 'ragdoll' || dr.targetMob.hp <= 0 || Math.hypot(dr.targetMob.x - hero.x, dr.targetMob.z - hero.z) > 32) {
            const sorted = mobs
              .map((m) => ({ m, d: Math.hypot(m.x - dr.x, m.z - dr.z) }))
              .filter((x) => x.d <= 28.0)
              .sort((a, b) => a.d - b.d);
            dr.targetMob = sorted.length > 0 ? sorted[Math.min(i, sorted.length - 1)].m : null;
          }
          if (dr.targetMob) {
            const tm = dr.targetMob;
            const hoverR = 3.2 + (tm.scale || 1.0) * 0.85;
            const gx = tm.x + Math.cos(dr.orbitAng) * hoverR;
            const gz = tm.z + Math.sin(dr.orbitAng) * hoverR;
            const gy = WF.terrainHeight(gx, gz) + 2.2 + (tm.scale || 1.0) * 0.7;
            const lerpF = Math.min(1.0, dt * 6.5);
            dr.x += (gx - dr.x) * lerpF;
            dr.y += (gy - dr.y) * lerpF;
            dr.z += (gz - dr.z) * lerpF;
            // Rapid hunter laser fire!
            if (dr.fireCd <= 0) {
              dr.fireCd = 0.55;
              _host?.spawnDynamicVfx?.({
                kind: 'pulseBeam',
                ax: dr.x, ay: dr.y, az: dr.z,
                bx: tm.x, by: tm.y + (tm.scale || 1.0) * 1.0, bz: tm.z,
                x: tm.x, z: tm.z, thickness: 0.24, age: 0, maxAge: 0.20, rgb: [1.0, 0.28, 0.42],
              });
              WF.Monsters?.shockMonsterDirect?.(tm, 42 * (getCore().dmgMul || 1.0), dr.x, dr.z, 0.35, 1100);
              _host?.emitBurst?.(tm.x, tm.y + (tm.scale || 1.0), tm.z, 1.0, 0.32, 0.46, 6, 5.0);
            }
          } else {
            // No enemy in range yet -> patrol wider scouting orbit waiting for prey!
            const patrolR = orbitR + 2.8;
            const px = hero.x + Math.cos(dr.orbitAng + i * Math.PI) * patrolR;
            const pz = hero.z + Math.sin(dr.orbitAng + i * Math.PI) * patrolR;
            dr.x += (px - dr.x) * Math.min(1, dt * 5.0);
            dr.y += (homeY - dr.y) * Math.min(1, dt * 5.0);
            dr.z += (pz - dr.z) * Math.min(1, dt * 5.0);
          }
        }
      } else if (dr.mode === 'return') {
        dr.x += (homeX - dr.x) * Math.min(1, dt * 7.5);
        dr.y += (homeY - dr.y) * Math.min(1, dt * 7.5);
        dr.z += (homeZ - dr.z) * Math.min(1, dt * 7.5);
        if (Math.hypot(homeX - dr.x, homeZ - dr.z) < 0.75) {
          dr.mode = 'orbit';
        }
      } else {
        // Scale-aware smooth orbit around Mecha!
        dr.x += (homeX - dr.x) * Math.min(1, dt * 10.0);
        dr.y += (homeY - dr.y) * Math.min(1, dt * 10.0);
        dr.z += (homeZ - dr.z) * Math.min(1, dt * 10.0);
      }
    }
  }

  // Trigger ANY Mecha action by custom bound keyboard key (called from app.js keydown while piloting!)
  function handleKeydown(keyLower, tx, tz, actCtx) {
    if (status !== 'piloting' || !keyLower) return false;
    if (WF.MechaUI?.isBindingKey?.()) return false;
    if (keyLower === ' ' || keyLower === 'spacebar') keyLower = 'space';
    if (keybinds.eject && keyLower === keybinds.eject) {
      ejectAndDetonate();
      return true;
    }
    if (keybinds.lshoulder && keyLower === keybinds.lshoulder) {
      fireShoulder('lshoulder', tx, tz, actCtx);
      return true;
    }
    if (keybinds.rshoulder && keyLower === keybinds.rshoulder) {
      fireShoulder('rshoulder', tx, tz, actCtx);
      return true;
    }
    if (keybinds.torso && keyLower === keybinds.torso) {
      fireTorsoAbility(tx, tz, actCtx);
      WF.EventBus?.emit('skills:updated');
      return true;
    }
    if (keybinds.core && keyLower === keybinds.core) {
      fireCoreAbility(tx, tz, actCtx);
      WF.EventBus?.emit('skills:updated');
      return true;
    }
    for (let i = 0; i < loadout.back.length; i++) {
      const bindK = keybinds[`back_${i}`];
      if (bindK && keyLower === bindK) {
        fireSingleBackAttachment(loadout.back[i], tx, tz, actCtx);
        return true;
      }
    }
    return false;
  }

  function triggerAction(actionId, tx, tz, actCtx) {
    if (status !== 'piloting') return false;
    if (actionId === 'larm') return fireHand('left', tx, tz, false, 0, actCtx);
    if (actionId === 'rarm') return fireHand('right', tx, tz, false, 0, actCtx);
    if (actionId === 'lshoulder') return fireShoulder('lshoulder', tx, tz, actCtx);
    if (actionId === 'rshoulder') return fireShoulder('rshoulder', tx, tz, actCtx);
    if (actionId === 'core') { fireCoreAbility(tx, tz, actCtx); return true; }
    if (actionId === 'torso') { fireTorsoAbility(tx, tz, actCtx); return true; }
    if (actionId === 'eject') { ejectAndDetonate(); return true; }
    if (actionId.startsWith('back:')) {
      return fireSingleBackAttachment(actionId.slice(5), tx, tz, actCtx);
    }
    return false;
  }

  // ===================== Simulation Update (Orbital Drop, Meltdown Countdown, Back Auto-Fire, Animations) =====================
  function update(dt, ctx) {
    if (ejectBoostTimer > 0) {
      ejectBoostTimer = Math.max(0, ejectBoostTimer - dt);
      if (ejectBoostTimer === 0) syncCharacterModifier();
    }
    if (backCd > 0) backCd = Math.max(0, backCd - dt);
    for (const [k, v] of backSlotCds.entries()) {
      if (v <= dt) backSlotCds.delete(k);
      else backSlotCds.set(k, v - dt);
    }
    if (coreCd > 0) coreCd = Math.max(0, coreCd - dt);
    if (torsoCd > 0) torsoCd = Math.max(0, torsoCd - dt);
    if (overheatWarnCd > 0) overheatWarnCd = Math.max(0, overheatWarnCd - dt);
    if (sentinelDashBuff > 0) sentinelDashBuff = Math.max(0, sentinelDashBuff - dt);
    if (vegPlowCd > 0) vegPlowCd = Math.max(0, vegPlowCd - dt);
    if (lArmAnim > 0) lArmAnim = Math.max(0, lArmAnim - dt);
    if (rArmAnim > 0) rArmAnim = Math.max(0, rArmAnim - dt);
    if (lShCd > 0) lShCd = Math.max(0, lShCd - dt);
    if (rShCd > 0) rShCd = Math.max(0, rShCd - dt);
    if (lShAnim > 0) lShAnim = Math.max(0, lShAnim - dt);
    if (rShAnim > 0) rShAnim = Math.max(0, rShAnim - dt);

    // Advance smooth variable-RPM chainsaw tooth-chain phases (idle chug -> blistering sawing RPM with spin-down inertia!)
    const tickChainSpin = (cs, isRevving, isKick) => {
      const targetRpm = isRevving ? 8.8 : isKick ? 5.6 : 1.45;
      const rate = targetRpm > cs.rpm ? 14.0 : 4.5; // Fast throttle rev-up, mechanical flywheel spin-down!
      cs.rpm += (targetRpm - cs.rpm) * Math.min(1, dt * rate);
      cs.phase = (cs.phase + dt * cs.rpm) % 1024;
    };
    tickChainSpin(chainSpin.left,  handChan.left.active,  lArmAnim > 0);
    tickChainSpin(chainSpin.right, handChan.right.active, rArmAnim > 0);
    tickChainSpin(chainSpin.both,  handChan.both.active,  lArmAnim > 0 || rArmAnim > 0);

    if (status === 'dropping') {
      mechPos.y -= 42.0 * dt;
      if (Math.random() < 0.75) {
        _host?.emitBurst?.(mechPos.x, mechPos.y + 0.8, mechPos.z, 1.0, 0.56, 0.16, 6, 5.0);
      }
      if (mechPos.y <= mechPos.gndY) {
        mechPos.y = mechPos.gndY;
        status = 'parked';
        _host?.addCamShake?.(0.42);
        _host?.smashEnvironment?.(mechPos.x, mechPos.z, 6.8, 0, 1, 4.5, 1);
        WF.Services.physics.applyImpulse(mechPos.x, mechPos.z, 11.5, 32000, 0.68, 'radial');
        _host?.spawnDynamicVfx?.({
          kind: 'shockwave', elemId: 'fire', x: mechPos.x, z: mechPos.z, vx: 0, vz: 0,
          radius: 1.4, maxRadius: 11.5, strength: 52, heat: 3.0, frost: 0, snow: 0,
          falloff: 0.72, cKind: 1, age: 0, maxAge: 0.60, rgb: [1.0, 0.62, 0.20],
        });
        _host?.emitBurst?.(mechPos.x, mechPos.gndY + 1.2, mechPos.z, 0.88, 0.76, 0.58, 42, 5.0);
        renderUI();
        _host?.showToast?.('🤖 机甲空投着陆完成！走近机甲按 [M] 登机驾驶！');
      }
      return;
    }

    if (status === 'meltdown') {
      meltdownTimer -= dt;
      if (Math.random() < 0.65) {
        _host?.emitBurst?.(mechPos.x, mechPos.gndY + 2.2, mechPos.z, 1.0, 0.34, 0.08, 8, 5.0);
      }
      if (meltdownTimer <= 0) {
        finishMeltdownBlast();
      }
      return;
    }

    if (status !== 'piloting') return;
    const hero = ctx?.hero;
    if (!hero) return;
    mechPos.x = hero.x;
    mechPos.z = hero.z;
    mechPos.gndY = WF.terrainHeight(hero.x, hero.z);
    mechPos.y = mechPos.gndY;
    mechPos.yaw = hero.yaw;

    const hSpd = Math.hypot(hero.vx || 0, hero.vz || 0);
    const L = getLeg();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const chYaw = hero.chassisYaw !== undefined ? hero.chassisYaw : hero.yaw;
    const locoKind = L.locomotionMode || L.id;
    const tons = getTotalMassTons();

    // ===================== Hold-Key Dorsal Back Propulsion & Cooling Mechanics (Default [SPACE]!) =====================
    const heldKeys = ctx?.keys || {};
    const isBindHeld = (bpId) => {
      const idx = loadout.back.indexOf(bpId);
      if (idx < 0) return false;
      const bk = keybinds[`back_${idx}`];
      if (!bk) return false;
      return bk === 'space' ? !!(heldKeys['space'] || heldKeys[' ']) : !!heldKeys[bk];
    };

    // 1) 🪽 Seraphim Flight Wings: HOLD [SPACE] to lift off ground & FLY over obstacles, builds heat, auto-lands on overheat/release!
    const wantFly = loadout.back.includes('wings') && isBindHeld('wings') && !overheated;
    isFlightActive = wantFly;
    const maxFlightAlt = 4.6 * Math.min(1.38, 0.72 + sc * 0.28);
    if (wantFly) {
      flightAlt = Math.min(maxFlightAlt, flightAlt + 7.8 * dt);
      if (flightAlt > peakFlightAlt) peakFlightAlt = flightAlt;
      addHeat(22.0 * dt);
      if (Math.random() < 0.75) {
        const wy = WF.terrainHeight(hero.x, hero.z) + getLegHeightOffset(L) * sc + flightAlt + 1.5 * sc;
        const side = Math.random() < 0.5 ? -1 : 1;
        const fx = hero.x + Math.cos(hero.yaw) * side * 1.15 * sc - Math.sin(hero.yaw) * 0.75 * sc;
        const fz = hero.z - Math.sin(hero.yaw) * side * 1.15 * sc - Math.cos(hero.yaw) * 0.75 * sc;
        _host?.emitBurst?.(fx, wy, fz, 1.0, 0.62, 0.16, 4, 6.5);
      }
    } else if (flightAlt > 0) {
      flightAlt = Math.max(0, flightAlt - 9.8 * dt);
      if (flightAlt <= 0.01) {
        flightAlt = 0;
        if (peakFlightAlt >= 1.8) {
          // Satisfying heavy landing shockwave & dust burst when touching down from flight!
          const impactR = Math.min(12.0, 5.5 + peakFlightAlt * 1.1);
          _host?.addCamShake?.(Math.min(0.32, 0.10 + tons * 0.018));
          _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 0.4, hero.z, 0.84, 0.74, 0.56, 26, 6.0);
          _host?.spawnDynamicVfx?.({
            kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
            radius: 1.2, maxRadius: impactR, strength: 36, heat: 0, frost: 0, snow: 0,
            falloff: 0.75, cKind: 0, age: 0, maxAge: 0.42, rgb: [1.0, 0.76, 0.34],
          });
          WF.Services.physics.applyImpulse(hero.x, hero.z, impactR, 20000, 0.45, 'radial');
          if (overheated) _host?.showToast?.('🔥 反应炉过热！炽天使飞翼紧急降落着陆！');
        }
        peakFlightAlt = 0;
        _mechaFootRig?.reset?.();
      }
    }

    // 2) 🔥 Vector Jet Thruster: HOLD [SPACE] to surge far faster than Shift sprint (2.18x speed + blazing exhaust!)
    const wantBoost = loadout.back.includes('thruster') && isBindHeld('thruster') && !overheated;
    isThrusterBoosting = wantBoost;
    if (thrusterFxCd > 0) thrusterFxCd -= dt;
    if (wantBoost) {
      addHeat(19.0 * dt);
      // If standing still with no WASD input, push smoothly along forward facing!
      if (hSpd < 2.0) {
        const bSpd = (WF.Character?.effective?.moveSpeed || L.spd) * 2.15;
        hero.vx += (Math.sin(hero.yaw) * bSpd - hero.vx) * Math.min(1, dt * 8.0);
        hero.vz += (Math.cos(hero.yaw) * bSpd - hero.vz) * Math.min(1, dt * 8.0);
      }
      if (thrusterFxCd <= 0) {
        thrusterFxCd = 0.09;
        const bx = hero.x - Math.sin(hero.yaw) * 1.15 * sc;
        const bz = hero.z - Math.cos(hero.yaw) * 1.15 * sc;
        const by = WF.terrainHeight(hero.x, hero.z) + getLegHeightOffset(L) * sc + 1.9 * sc;
        _host?.emitBurst?.(bx, by, bz, 0.36, 0.92, 1.0, 8, 9.0);
        _host?.emitBurst?.(bx, by, bz, 1.0, 0.56, 0.16, 6, 7.5);
      }
    }

    // 3) 🌀 Twin-Turbine Dorsal Cooling Fan: HOLD [SPACE] to spin blades at max RPM, dump heat & blow back enemies!
    const wantFan = loadout.back.includes('radiator') && isBindHeld('radiator');
    isFanSpinningMax = wantFan;
    if (loadout.back.includes('radiator')) {
      fanAngle = (fanAngle + dt * (wantFan ? 34.0 : 7.5)) % (Math.PI * 2);
    }
    if (fanWindCd > 0) fanWindCd -= dt;
    if (wantFan) {
      if (overheated) {
        overheatTimer = Math.max(0, overheatTimer - dt * 1.65);
      } else if (heat > 0) {
        heat = Math.max(0, heat - 50.0 * dt);
      }
      if (fanWindCd <= 0) {
        fanWindCd = 0.38;
        _host?.emitBurst?.(hero.x - Math.sin(hero.yaw) * 0.9 * sc, WF.terrainHeight(hero.x, hero.z) + getLegHeightOffset(L) * sc + 2.2 * sc, hero.z - Math.cos(hero.yaw) * 0.9 * sc, 0.68, 0.96, 1.0, 10, 7.0);
        _host?.spawnDynamicVfx?.({
          kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
          radius: 1.0, maxRadius: 8.5, strength: 34, heat: -3.0, frost: 1.0, snow: 0,
          falloff: 0.78, cKind: 0, age: 0, maxAge: 0.32, rgb: [0.68, 0.96, 1.0],
        });
        WF.Services.physics.applyImpulse(hero.x, hero.z, 8.5, 14000, 0.30, 'radial');
      }
    }

    // Track chassis rotational speed & drive Procedural 2-Bone Foot IK for bipedal/hexapod Mecha!
    if (_prevChYaw === null) _prevChYaw = chYaw;
    const dChYaw = WF.FootIK ? WF.FootIK.wrapAngle(chYaw - _prevChYaw) : 0;
    _prevChYaw = chYaw;
    _lastChYawVel = _lastChYawVel + ((dChYaw / Math.max(0.001, dt)) - _lastChYawVel) * Math.min(1, dt * 10.0);

    const useLiveMechaIK = !!(WF.FootIK && (locoKind === 'dread' || locoKind === 'sentinel' || locoKind === 'hexapod') && typeof L.onRender !== 'function');
    if (useLiveMechaIK) {
      const rig = ensureMechaFootRig(locoKind);
      if (rig) {
        _lastMechaIK = rig.update(dt, {
          x: hero.x,
          z: hero.z,
          yaw: chYaw,
          vx: hero.vx || 0,
          vz: hero.vz || 0,
          yawVel: _lastChYawVel,
          scale: sc,
          massKg: tons * 1000,
          walkSpeed: WF.Character?.effective?.moveSpeed || L.spd,
          flightAlt,
          isThrusterGlide: ((hero.dashTimer || 0) > 0 && hasChassisDash()) || isThrusterBoosting || flightAlt > 0.15,
          onPlant: (foot, worldPos) => {
            if (tons >= 2.8) {
              const stepForce = Math.min(1.0, Math.max(0.45, hSpd / 5.0 + Math.abs(_lastChYawVel) * 0.25));
              const stompShake = Math.min(0.24, (tons - 2.0) * 0.016 * stepForce);
              _host?.addCamShake?.(stompShake);
              _host?.emitBurst?.(worldPos[0], worldPos[1] + 0.24, worldPos[2], 0.76, 0.68, 0.54, tons >= 9 ? 16 : tons >= 5 ? 9 : 5, tons >= 9 ? 4.8 : 3.6);
            }
          },
        });
      }
    } else {
      _lastMechaIK = null;
    }

    if (hSpd > 0.35) {
      const strideRate = (2.8 + hSpd * 0.56) / Math.pow(sc / 1.35, 0.45);
      walkPhase += dt * Math.min(12.0, strideRate);
      const fwdSign = (hero.chassisFwdSpeed || 0) < -0.1 ? -1 : 1;
      wheelAngle += dt * fwdSign * (hSpd * 2.15 / Math.max(0.9, sc * 0.72));

      if (!useLiveMechaIK && (locoKind === 'dread' || locoKind === 'sentinel' || locoKind === 'hexapod')) {
        const halfIdx = Math.floor(walkPhase / Math.PI);
        if (halfIdx !== lastStepHalf) {
          lastStepHalf = halfIdx;
          if (tons >= 3.0) {
            const stompShake = Math.min(0.20, (tons - 2.2) * 0.014 * Math.min(1.0, hSpd / 5.0));
            _host?.addCamShake?.(stompShake);
            const side = (halfIdx % 2 === 0 ? -1 : 1) * 0.65 * sc;
            const fx = hero.x + Math.cos(chYaw) * side;
            const fz = hero.z - Math.sin(chYaw) * side;
            _host?.emitBurst?.(fx, WF.terrainHeight(fx, fz) + 0.35, fz, 0.76, 0.68, 0.54, tons >= 9 ? 14 : 6, 4.0);
          }
        }
      } else if (locoKind === 'wheeled') {
        if ((hero.driftSlip || 0) > 2.2 && Math.random() < 0.75) {
          const rx = hero.x - Math.sin(chYaw) * 0.9 * sc;
          const rz = hero.z - Math.cos(chYaw) * 0.9 * sc;
          _host?.emitBurst?.(rx, WF.terrainHeight(rx, rz) + 0.25, rz, 0.88, 0.76, 0.52, 4, 4.0);
        }
      } else if (locoKind === 'tracked') {
        if (Math.random() < 0.55) {
          const side = (Math.random() < 0.5 ? -1 : 1) * 1.05 * sc;
          const txp = hero.x + Math.cos(chYaw) * side - Math.sin(chYaw) * 0.8 * sc;
          const tzp = hero.z - Math.sin(chYaw) * side - Math.cos(chYaw) * 0.8 * sc;
          _host?.emitBurst?.(txp, WF.terrainHeight(txp, tzp) + 0.22, tzp, 0.68, 0.60, 0.46, 3, 3.5);
        }
      } else if (locoKind === 'hover') {
        if (Math.random() < 0.65) {
          _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 0.45, hero.z, 0.38, 0.92, 1.0, 2, 3.5);
        }
      }
    } else if (locoKind === 'tracked' && hero.isPivoting && Math.random() < 0.55) {
      const side = (Math.random() < 0.5 ? -1 : 1) * 1.05 * sc;
      const txp = hero.x + Math.cos(chYaw) * side;
      const tzp = hero.z - Math.sin(chYaw) * side;
      _host?.emitBurst?.(txp, WF.terrainHeight(txp, tzp) + 0.22, tzp, 0.66, 0.58, 0.44, 3, 3.5);
    }

    // ===================== Universal Newtonian Mass-Ratio & Relative-Velocity Trampling / Plowing =====================
    // Applies cleanly to EVERY piloted Mecha (builtin OR Mod!) based purely on Tonnage, Footprint Scale & Relative Speed!
    const mechaMassKg = tons * 1000.0;
    const mvDirX = hSpd > 0.1 ? (hero.vx / hSpd) : Math.sin(chYaw);
    const mvDirZ = hSpd > 0.1 ? (hero.vz / hSpd) : Math.cos(chYaw);

    // A) Heavy Tree, Shrub & Prop Plowing (non-elemental enchantId=0 physical crush: Boss Titans fell full-grown oaks in 1 pass!)
    if (tons >= 3.0 && hSpd > 0.85 && vegPlowCd <= 0) {
      vegPlowCd = 0.14;
      const plowRad = Math.max(1.9, 1.32 * sc);
      const plowX = hero.x + mvDirX * (0.65 * sc);
      const plowZ = hero.z + mvDirZ * (0.65 * sc);
      // Oak tree falls at dmgScale >= 4.8; 13.6t Boss Titan walking at 8 m/s yields ~7.2 -> instant tree felling!
      const vegDmg = Math.min(9.0, 0.95 + (tons / 3.0) * (0.55 + hSpd / 7.2));
      const plowForce = Math.round(Math.min(48000, tons * hSpd * 340));
      WF.DataChannel.pushAttack(plowX, plowZ, plowRad, mvDirX, mvDirZ, -1.1, vegDmg, 0, plowForce);
      WF.Services.physics.applyImpulse(plowX, plowZ, plowRad * 1.15, plowForce, 0.35, 'plow');
    }

    // B) Monster Mass-Ratio × Closing Relative-Velocity Collision & Trample Damage!
    const mobs = WF.Monsters?.active;
    if (mobs && mobs.length > 0 && hSpd > 0.85) {
      const mechaRad = 1.18 * sc;
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m || m.state === 'ragdoll' || m.hp <= 0) continue;
        if (m._trampleCd > 0) { m._trampleCd = Math.max(0, m._trampleCd - dt); continue; }
        const dx = m.x - hero.x;
        const dz = m.z - hero.z;
        const contactR = mechaRad + 0.62 * (m.scale || 1.0);
        const distSq = dx * dx + dz * dz;
        if (distSq >= contactR * contactR) continue;

        const dist = Math.sqrt(distSq) || 0.01;
        const nx = dx / dist, nz = dz / dist;
        // True closing relative velocity along collision normal (Mecha -> Monster)
        const relVx = (hero.vx || 0) - (m.vx || 0);
        const relVz = (hero.vz || 0) - (m.vz || 0);
        const vRel = relVx * nx + relVz * nz;
        if (vRel < 1.1) continue;

        const mobMassKg = Math.max(40, m.mass || 80);
        const massRatio = mechaMassKg / mobMassKg;

        if (massRatio >= 2.2) {
          // Heavy Mecha Trampling / Ramming Lighter Unit!
          m._trampleCd = 0.34;
          const isTitanCrush = massRatio >= 8.0;
          const ratioFactor = Math.min(18.0, Math.pow(massRatio, 0.72));
          const speedFactor = Math.pow(vRel / 5.0, 1.35);
          const crushDmg = Math.max(12, Math.round(14.0 * ratioFactor * speedFactor * (isTitanCrush ? 1.65 : 1.0)));
          const impactForce = Math.round(Math.min(48000, 2800 * Math.min(12.0, Math.pow(massRatio, 0.65)) * Math.max(1.0, vRel / 4.0)));
          const lift = isTitanCrush ? 0.62 : 0.44;
          const label = isTitanCrush ? '💥 碾压 ' : '💥 撞击 ';

          WF.Monsters.applyCollisionImpact?.(m, crushDmg, hero.x, hero.z, nx, nz, impactForce, lift, label);
          // Push monster cleanly out of overlap so it flies off the hull
          const overlap = contactR - dist;
          m.x += nx * overlap * 0.85;
          m.z += nz * overlap * 0.85;
          _host?.addCamShake?.(Math.min(0.20, 0.05 + (vRel / 22.0) * (isTitanCrush ? 0.14 : 0.08)));
        } else if (vRel >= 3.6) {
          // Equal-Weight Titan / Heavy Elite Clash: shoulder-check scrape + mutual elastic recoil!
          m._trampleCd = 0.45;
          const clashDmg = Math.max(10, Math.round(16.0 * Math.pow(vRel / 5.0, 1.25) * Math.max(0.4, massRatio)));
          const clashForce = Math.round(Math.min(28000, 3200 * vRel));
          WF.Monsters.applyCollisionImpact?.(m, clashDmg, hero.x, hero.z, nx, nz, clashForce, 0.25, '💥 猛撞 ');
          // Elastic recoil on mecha proportional to opposing mass
          const recoil = Math.min(4.5, (vRel * 0.35) / Math.max(0.5, massRatio));
          hero.vx -= nx * recoil;
          hero.vz -= nz * recoil;
          _host?.addCamShake?.(0.18);
        }
      }
    }

    // Generic Open Mod Chassis Frame Hook: Mods write their OWN custom movement/environment logic!
    if (typeof L.onUpdate === 'function') {
      L.onUpdate(dt, {
        hero, hSpd, chYaw, sc, walkPhase, wheelAngle, overheated,
        coolHeat: (amt) => { if (!overheated && heat > 0) heat = Math.max(0, heat - amt); },
        host: _host, ctx,
      });
    }

    const C = getCore();
    const radMul = loadout.back.includes('radiator') ? 1.45 : 1.0;
    const driftCoolMul = (L.id === 'wheeled' && (hero.driftSlip || 0) > 2.0) ? 1.35 : 1.0;
    const weatherSt = ctx?.state;
    const isCoolWeather = weatherSt && (weatherSt.weatherMode === 1 || weatherSt.weatherMode === 2 || weatherSt.weatherMode === 5 || (weatherSt.weatherWeights && (weatherSt.weatherWeights[0] > 0.3 || weatherSt.weatherWeights[1] > 0.3)));
    const weatherCoolMul = isCoolWeather ? 1.80 : 1.0;

    // 1) Overheat Lockout Countdown + Dramatic Pressurized Steam & Ember Vent VFX!
    if (overheated) {
      overheatTimer -= dt * weatherCoolMul;
      const frac = Math.max(0, overheatTimer / Math.max(0.5, overheatDur));
      heat = getMaxHeat() * (0.20 + 0.80 * frac);
      // Continuous pressurized white-cyan steam clouds + crimson slag sparks from dorsal exhaust vents!
      if (Math.random() < 0.88) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const vx = hero.x + Math.cos(hero.yaw) * side * 0.55 * sc - Math.sin(hero.yaw) * 0.45 * sc;
        const vz = hero.z - Math.sin(hero.yaw) * side * 0.55 * sc - Math.cos(hero.yaw) * 0.45 * sc;
        const vy = WF.terrainHeight(hero.x, hero.z) + 2.45 * sc;
        _host?.emitBurst?.(vx, vy, vz, 0.86, 0.94, 1.0, 4, 4.5); // Pressurized white steam!
        if (Math.random() < 0.55) _host?.emitBurst?.(vx, vy, vz, 1.0, 0.36, 0.08, 2, 5.5); // Glowing red embers!
      }
      if (overheatTimer <= 0) {
        clearOverheat(false);
      }
    } else if (heat > 0) {
      const coolRate = C.coolRate * radMul * (T.coolMul || 1.0) * (L.coolBonus || 1.0) * driftCoolMul * weatherCoolMul;
      heat = Math.max(0, heat - coolRate * dt);
      // High-heat (>=75%) warning ember wisps rising from exhaust!
      if (heat >= getMaxHeat() * 0.75 && Math.random() < 0.38) {
        _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 2.4 * sc, hero.z, 1.0, 0.54, 0.14, 2, 4.0);
      }
    }

    // 2) Active Torso Tactical Skill Ongoing Ticks!
    if (torsoActiveTimer > 0) {
      torsoActiveTimer -= dt;
      torsoPulseAcc += dt;
      if (torsoActiveId === 'aegis_field' && torsoPulseAcc >= 1.25) {
        torsoPulseAcc = 0;
        WF.Services.physics.applyImpulse(hero.x, hero.z, 8.5, 22000, 0.48, 'radial');
        WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: 8.0, cosHalf: -1.1, dmg: 1.8, attackType: 'lightning', enchantId: 5, isCharged: false, impactForce: 22000 });
        _host?.spawnDynamicVfx?.({ kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0, radius: 1.4, maxRadius: 8.5, strength: 28, heat: 0, frost: 0, snow: 0, falloff: 0.75, cKind: 4, age: 0, maxAge: 0.40, rgb: [1.0, 0.84, 0.35] });
      } else if (torsoActiveId === 'dome_barrier' && torsoPulseAcc >= 0.45) {
        torsoPulseAcc = 0;
        WF.Services.physics.applyImpulse(hero.x, hero.z, 8.2, 26000, 0.52, 'radial');
        WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: 7.8, cosHalf: -1.1, dmg: 1.4, attackType: 'fire', enchantId: 1, isCharged: false, impactForce: 26000 });
      } else if (torsoActiveId === 'afterburner' && hSpd > 2.5 && Math.random() < 0.72) {
        const bx = hero.x - Math.sin(chYaw) * 1.4 * sc;
        const bz = hero.z - Math.cos(chYaw) * 1.4 * sc;
        _host?.spawnDynamicVfx?.({
          kind: 'flameJet', elemId: 'fire', x: bx, y: WF.terrainHeight(bx, bz) + 1.0, z: bz,
          vx: -Math.sin(chYaw) * 8.0, vz: -Math.cos(chYaw) * 8.0, dirX: -Math.sin(chYaw), dirZ: -Math.cos(chYaw),
          startRad: 0.9, maxRadius: 3.2, drag: 2.5, heat: 7.5, dmgScale: 1.2, impactForce: 8500,
          age: 0, maxAge: 0.55, hitTimer: 0, spin: Math.random() * 6.28,
        });
      }
      if (torsoActiveTimer <= 0) {
        torsoActiveTimer = 0;
        torsoActiveId = null;
        stealthAmbushReady = false;
        syncCharacterModifier();
        WF.EventBus?.emit('skills:updated');
      }
    }

    // Autonomous Shoulder & Dorsal Ordnance (Shoulder Silo / Micro-Missiles + Dorsal VLS / Cathedral / Tesla Coil!)
    const shIds = [loadout.lshoulderId, loadout.rshoulderId];
    const hasHeavyAuto = shIds.includes('silo') || shIds.includes('micromis') || loadout.back.includes('cathedral') || loadout.back.includes('vls_bay');
    if (hasHeavyAuto && WF.Monsters?.active?.length > 0) {
      autoFireCd -= dt;
      if (autoFireCd <= 0) {
        autoFireCd = shIds.includes('micromis') ? 2.0 : 3.2;
        let nearest = null, bestD = 22.0;
        for (const m of WF.Monsters.active) {
          if (m.state === 'ragdoll') continue;
          const d = Math.hypot(m.x - hero.x, m.z - hero.z);
          if (d < bestD) { bestD = d; nearest = m; }
        }
        if (nearest) {
          const siloY = WF.terrainHeight(hero.x, hero.z) + getLegHeightOffset(L) * sc + flightAlt + 2.85 * sc;
          if (loadout.back.includes('cathedral')) {
            _host?.spawnDynamicVfx?.({
              kind: 'orbitalBeacon', x: nearest.x, z: nearest.z,
              radius: 8.5, impactForce: 36000, dmgScale: 3.6, age: 0, maxAge: 0.62, rgb: [1.0, 0.68, 0.22],
            });
          } else {
            const a = Math.random() * Math.PI * 2;
            _host?.spawnDynamicVfx?.({
              kind: 'vlsMissile', elemId: 'fire',
              x: hero.x + Math.cos(a) * 0.4 * sc, y: siloY, z: hero.z + Math.sin(a) * 0.4 * sc,
              vx: Math.cos(a) * 5.0, vy: 24.0, vz: Math.sin(a) * 5.0,
              boostDur: 0.36, diveSpeed: 38.0, steerRate: 9.0,
              targetX: nearest.x, targetZ: nearest.z, lockMob: nearest,
              radius: 5.4, impactForce: 16500, dmgScale: 1.9,
              age: 0, maxAge: 2.5, yaw: 0, pitch: -1.45, rgb: [1.0, 0.46, 0.12],
            });
          }
        }
      }
    }

    // Passive Storm Tesla Coil Auto-Arc on close attackers!
    if (loadout.back.includes('tesla_coil') && WF.Monsters?.active?.length > 0) {
      teslaAutoCd -= dt;
      if (teslaAutoCd <= 0) {
        teslaAutoCd = 1.65;
        const hits = WF.Monsters?.findChainTargets?.(hero.x, hero.z, 12.5, 2) || [];
        if (hits.length > 0) {
          const ts = getBackSocketWorld(hero, 'tesla_coil');
          for (const m of hits) {
            _host?.spawnDynamicVfx?.({
              kind: 'pulseBeam', ax: ts.x, ay: ts.y + 0.5 * sc, az: ts.z,
              bx: m.x, by: m.y + m.scale, bz: m.z, x: m.x, z: m.z,
              thickness: 0.22, age: 0, maxAge: 0.20, rgb: [0.36, 0.94, 1.0],
            });
            WF.Monsters?.shockMonsterDirect?.(m, 34, hero.x, hero.z, 0.45, 950);
          }
        }
      }
    }

    // Update Scale-Aware Autonomous Servo-Drones (Orbit -> Active 8.5s Hunt -> Smooth Return!)
    updateActiveDrones(dt, hero, ctx?.simTime || 0, sc);

    // Distinct Point-Defense Crimson Pulse Laser (Shoulder PD Laser passive auto-defense!)
    const pdSide = loadout.lshoulderId === 'pdlaser' ? -1 : loadout.rshoulderId === 'pdlaser' ? 1 : 0;
    if (pdSide !== 0 && WF.Monsters?.active?.length > 0) {
      pdCd -= dt;
      if (pdCd <= 0) {
        pdCd = 0.95;
        const hits = WF.Monsters?.findChainTargets?.(hero.x, hero.z, 15.5, 1) || [];
        const tur = getShoulderSocketWorld(hero, pdSide);
        for (const m of hits) {
          _host?.spawnDynamicVfx?.({
            kind: 'pulseBeam',
            ax: tur.x, ay: tur.y, az: tur.z,
            bx: m.x, by: m.y + m.scale * 1.0, bz: m.z,
            x: m.x, z: m.z, thickness: 0.24, age: 0, maxAge: 0.22, rgb: [1.0, 0.22, 0.44],
          });
          WF.Monsters?.shockMonsterDirect?.(m, 28, hero.x, hero.z, 0.4, 850);
          _host?.emitBurst?.(m.x, m.y + m.scale, m.z, 1.0, 0.28, 0.48, 7, 5.0);
        }
      }
    }
  }

  // ===================== Unified Articulated 3D Mecha Renderer (Split Lower Chassis Heading + Upper Turret Aim!) =====================
  function drawAssembledMecha(mx, my, mz, yaw, hSpd, tint, simTime, addPropDraw, makeModelMatrix, vfxMeshes, isMeltdown, pitchLean = 0, rollLean = 0, chassisYawArg, steerAngle = 0) {
    const A = WF.Services?.assets;
    if (!A || !A.has('mecha:torso_standard')) return;
    const C = getCore();
    const L = getLeg();
    const T = getTorso();
    const twoH = getTwoHand();
    const LA = getLArm(), RA = getRArm();
    const sc = T.scaleMul || 1.44;
    const wZero = [0, 0, simTime, 0];
    const chYaw = chassisYawArg !== undefined ? chassisYawArg : yaw;

    const moveNorm = Math.min(1.0, hSpd / Math.max(4.0, L.spd));
    const breath = Math.sin(simTime * 2.2) * 0.018;
    const isPilotRender = status === 'piloting' && !isMeltdown;
    const legKind = L.locomotionMode || L.id;
    const useIKRender = !!(isPilotRender && WF.FootIK && _lastMechaIK && (legKind === 'dread' || legKind === 'sentinel' || legKind === 'hexapod') && typeof L.onRender !== 'function');
    const hoverOff = (status === 'dropping') ? 0
      : (L.id === 'hover') ? ((0.36 + Math.sin(simTime * 4.2) * 0.14) * Math.min(1.5, sc * 0.72))
      : (L.id === 'wheeled' || L.id === 'tracked') ? 0
      : useIKRender ? (_lastMechaIK.bobY - _lastMechaIK.pelvisDrop)
      : (Math.abs(Math.sin(walkPhase)) * 0.09 * sc * moveNorm);
    const liveFlightOff = isPilotRender ? flightAlt : 0;
    const isStealthNow = isPilotRender && torsoActiveId === 'stealth' && torsoActiveTimer > 0;
    const isOvNow = isPilotRender && overheated;
    const heatFrac = isPilotRender ? Math.min(1.0, heat / Math.max(1, getMaxHeat())) : 0;
    const ovPulse = isOvNow ? (0.5 + 0.5 * Math.sin(simTime * 18.0)) : 0;
    const shudderAmt = isMeltdown ? 0.16 : isOvNow ? 0.055 : 0;
    const shudderX = shudderAmt > 0 ? Math.sin(simTime * 68) * shudderAmt * sc : 0;
    const shudderZ = shudderAmt > 0 ? Math.cos(simTime * 74) * shudderAmt * sc : 0;
    const legLift = getLegHeightOffset(L) * sc;
    const px = mx + shudderX, py = my + legLift + hoverOff + liveFlightOff, pz = mz + shudderZ;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const chCy = Math.cos(chYaw), chSy = Math.sin(chYaw);

    const flashCol = isMeltdown
      ? ((Math.sin(simTime * 22) > 0) ? [2.0, 0.38, 0.24, 1] : [1.3, 0.65, 0.35, 1])
      : isStealthNow
      ? [0.35, 0.85, 1.0, 0.24]
      : isOvNow
      ? [1.45 + ovPulse * 0.65, 0.36 + (1 - ovPulse) * 0.25, 0.22, 1.0]
      : heatFrac >= 0.75
      ? [1.0 + (heatFrac - 0.75) * 1.6, 1.0 - (heatFrac - 0.75) * 0.9, 1.0 - (heatFrac - 0.75) * 1.4, 1.0]
      : tint;
    const acc = (isMeltdown || isOvNow)
      ? [1.0, 0.28, 0.10, 1.0]
      : isStealthNow
      ? [0.42, 0.96, 1.0, 0.35]
      : [C.rgb[0], C.rgb[1], C.rgb[2], 1.0];
    const useAlphaPass = isStealthNow;
    const castShad = !isStealthNow;
    // Combine true physical momentum leaning (pitchLean/rollLean) with weight-shifted IK support roll!
    const torsoPitch = pitchLean + (isMeltdown ? Math.sin(simTime * 35) * 0.08 : 0);
    const ikSwayRoll = useIKRender ? (_lastMechaIK.supportRoll || 0) : (L.id === 'wheeled' || L.id === 'tracked' ? 0 : Math.sin(walkPhase) * 0.055 * moveNorm);
    const torsoRoll  = rollLean + ikSwayRoll;
    const baseMat = makeModelMatrix(px, py, pz, yaw, sc * (1 + breath * 0.4), sc * (1 + breath), sc * (1 + breath * 0.4), torsoPitch, torsoRoll);

    // 0. Active Overheat Cooling Ring & Torso Tactical Skill 3D Barrier / Forcefield Visuals!
    if (isPilotRender && vfxMeshes?.ring) {
      if (isOvNow) {
        const rOv = (2.8 + ovPulse * 1.4) * Math.max(1.0, sc * 0.7);
        addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 0.22, pz, simTime * 6.5, rOv, 1.6, rOv), [1.0, 0.26, 0.12, 0.65], [1.0, 0.48, 0.18, 1], wZero, false, true);
      }
      if (torsoActiveTimer > 0) {
        if (torsoActiveId === 'aegis_field') {
          const rA = 2.6 * Math.max(1.1, sc * 0.85);
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 1.4 * sc, pz, simTime * 3.5, rA, 2.8 * sc, rA), [1.0, 0.84, 0.35, 0.42], [0.42, 0.92, 1.0, 1], wZero, false, true);
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 0.25, pz, -simTime * 4.5, rA * 1.25, 1.2, rA * 1.25), [0.42, 0.92, 1.0, 0.55], [1, 0.9, 0.4, 1], wZero, false, true);
        } else if (torsoActiveId === 'dome_barrier') {
          const pulseD = 0.94 + 0.06 * Math.sin(simTime * 14.0);
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 1.8 * sc, pz, simTime * 2.8, 6.2 * pulseD, 4.2 * sc, 6.2 * pulseD), [1.0, 0.32, 0.44, 0.38], [1.0, 0.78, 0.32, 1], wZero, false, true);
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 0.22, pz, -simTime * 3.8, 7.5 * pulseD, 1.5, 7.5 * pulseD), [1.0, 0.78, 0.32, 0.65], [1.0, 0.35, 0.48, 1], wZero, false, true);
        } else if (torsoActiveId === 'siege_anchor') {
          const rS = 3.2 * Math.max(1.0, sc * 0.75);
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 0.18, pz, simTime * 1.4, rS, 1.4, rS), [1.0, 0.74, 0.22, 0.70], [1, 0.85, 0.35, 1], wZero, false, true);
        } else if (torsoActiveId === 'stealth') {
          addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 0.20, pz, simTime * 5.0, 2.2 * sc, 0.9, 2.2 * sc), [0.35, 0.96, 1.0, 0.35], [0.55, 1, 1, 1], wZero, false, true);
        }
      }
    }

    // 1. Independent Split-Hull Locomotion Chassis — Mods can supply their OWN `L.onRender(...)` skeletal renderer!
    const customRendered = typeof L.onRender === 'function' && L.onRender({
      A, px, py, pz, my, yaw, chYaw, sc, walkPhase, wheelAngle, moveNorm,
      pitchLean, rollLean, steerAngle, simTime, flashCol, acc, wZero,
      castShad, useAlphaPass, addPropDraw, makeModelMatrix,
      isPiloting: isPilotRender, yawVel: _lastChYawVel,
      vx: _host?.hero?.vx || 0, vz: _host?.hero?.vz || 0,
      walkSpeed: WF.Character?.effective?.moveSpeed || L.spd,
      flightAlt: liveFlightOff,
      isThrusterGlide: ((_host?.hero?.dashTimer || 0) > 0 && hasChassisDash()) || isThrusterBoosting || liveFlightOff > 0.15,
      host: _host, tons: getTotalMassTons(),
    });

    const FIK = WF.FootIK;
    if (customRendered) {
      // Rendered completely by Mod's own logic!
    } else if ((legKind === 'dread' || legKind === 'sentinel') && useIKRender && FIK && A.has('mecha:dread_thigh') && A.has('mecha:sent_thigh')) {
      const ik = _lastMechaIK;
      const rawHipErr = FIK.wrapAngle(ik.hipYaw - chYaw);
      const pelvisYaw = chYaw + Math.max(-0.52, Math.min(0.52, rawHipErr));
      const pCy = Math.cos(pelvisYaw), pSy = Math.sin(pelvisYaw);
      addPropDraw(A.get('mecha:hip_pelvis'), makeModelMatrix(px, py, pz, pelvisYaw, sc, sc, sc), flashCol, acc, wZero, castShad, useAlphaPass);

      const isSent = legKind === 'sentinel';
      const thighM = A.get(isSent ? 'mecha:sent_thigh' : 'mecha:dread_thigh');
      const shinM  = A.get(isSent ? 'mecha:sent_shin'  : 'mecha:dread_shin');
      const footM  = A.get(isSent ? 'mecha:sent_foot'  : 'mecha:dread_foot');
      const hipY   = py + (isSent ? 1.30 : 1.24) * sc;
      const ankleH = (isSent ? 0.14 : 0.18) * sc;
      const uLen   = isSent ? 1.08 : 0.94;
      const reachLen = isSent ? 1.12 : 0.98; // Matches elongated heroic legs: knees stay naturally bent through full heavy strides!
      const L1 = reachLen * sc, L2 = reachLen * sc;
      const kneeSign = isSent ? -1 : 1; // Sentinel bends knee BACKWARD (reverse-joint AT-ST), Dreadnought bends FORWARD!

      for (let fi = 0; fi < ik.feet.length; fi++) {
        const f = ik.feet[fi];
        const hipX = px + pCy * (f.restX * sc);
        const hipZ = pz - pSy * (f.restX * sc);
        const fCy = Math.cos(f.worldYaw), fSy = Math.sin(f.worldYaw);
        const outSign = f.restX >= 0 ? 1 : -1;
        const poleX = fSy * kneeSign + fCy * (0.18 * outSign);
        const poleZ = fCy * kneeSign - fSy * (0.18 * outSign);
        const ankleTarget = [f.worldPos[0], f.worldPos[1] + ankleH, f.worldPos[2]];

        const sol = FIK.solveTwoBoneIK([hipX, hipY, hipZ], ankleTarget, L1, L2, [poleX, 0.12, poleZ]);
        const thighMat = FIK.makeBoneMatrix(hipX, hipY, hipZ, sol.knee[0], sol.knee[1], sol.knee[2], fSy, 0, fCy, sc, sc, uLen);
        const shinMat  = FIK.makeBoneMatrix(sol.knee[0], sol.knee[1], sol.knee[2], sol.foot[0], sol.foot[1], sol.foot[2], fSy, 0, fCy, sc, sc, uLen);
        const gn = f.groundNormal;
        const toePitch = f.stepping ? (Math.sin(f.stepT * Math.PI) * (isSent ? 0.34 : 0.24)) : 0;
        const footMat  = FIK.makeFootMatrix(sol.foot[0], sol.foot[1] - ankleH, sol.foot[2], f.worldYaw, toePitch, sc, sc, sc, gn[0], gn[1], gn[2]);

        addPropDraw(thighM, thighMat, flashCol, acc, wZero, castShad, useAlphaPass);
        addPropDraw(shinM,  shinMat,  flashCol, acc, wZero, castShad, useAlphaPass);
        addPropDraw(footM,  footMat,  flashCol, acc, wZero, castShad, useAlphaPass);
      }
    } else if (legKind === 'dread' || legKind === 'sentinel') {
      const legM = A.get(legKind === 'dread' ? 'mecha:dread_leg' : 'mecha:sent_leg');
      addPropDraw(A.get('mecha:hip_pelvis'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc), flashCol, acc, wZero, castShad, useAlphaPass);
      const stride = Math.sin(walkPhase) * (legKind === 'sentinel' ? 0.68 : 0.46) * moveNorm;
      const lxOff = (legKind === 'dread' ? 0.56 : 0.48) * sc;
      const hipY = py + (legKind === 'dread' ? 1.24 : 1.30) * sc;
      addPropDraw(legM, makeModelMatrix(px - chCy * lxOff, hipY, pz + chSy * lxOff, chYaw, sc, sc, sc,  stride, 0), flashCol, acc, wZero, castShad, useAlphaPass);
      addPropDraw(legM, makeModelMatrix(px + chCy * lxOff, hipY, pz - chSy * lxOff, chYaw, sc, sc, sc, -stride, 0), flashCol, acc, wZero, castShad, useAlphaPass);
    } else if (legKind === 'hexapod' && useIKRender && FIK && A.has('mecha:spider_femur') && A.has('mecha:spider_tibia')) {
      const ik = _lastMechaIK;
      addPropDraw(A.get('mecha:spider_hub'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc), flashCol, acc, wZero, castShad, useAlphaPass);
      const femM = A.get('mecha:spider_femur');
      const tibM = A.get('mecha:spider_tibia');
      const hipSockets = [
        [ 0.72, -0.54], [-0.72, -0.54],
        [ 0.76,  0.00], [-0.76,  0.00],
        [ 0.72,  0.54], [-0.72,  0.54],
      ];
      const L1 = 1.08 * sc, L2 = 1.50 * sc;
      for (let fi = 0; fi < ik.feet.length && fi < hipSockets.length; fi++) {
        const f = ik.feet[fi];
        const [sxOff, szOff] = hipSockets[fi];
        const hipX = px + chCy * (sxOff * sc) + chSy * (szOff * sc);
        const hipY = py + 0.96 * sc;
        const hipZ = pz - chSy * (sxOff * sc) + chCy * (szOff * sc);
        const dx = f.worldPos[0] - hipX, dz = f.worldPos[2] - hipZ;
        const dH = Math.hypot(dx, dz) || 1.0;
        const poleDir = [(dx / dH) * 0.42, 1.0, (dz / dH) * 0.42]; // Arched spider knee!
        const sol = FIK.solveTwoBoneIK([hipX, hipY, hipZ], f.worldPos, L1, L2, poleDir);
        const femMat = FIK.makeBoneMatrix(hipX, hipY, hipZ, sol.knee[0], sol.knee[1], sol.knee[2], dx / dH, 0.5, dz / dH, sc, sc, 1.0);
        const tibMat = FIK.makeBoneMatrix(sol.knee[0], sol.knee[1], sol.knee[2], sol.foot[0], sol.foot[1], sol.foot[2], dx / dH, 0.2, dz / dH, sc, sc, 1.0);
        addPropDraw(femM, femMat, flashCol, acc, wZero, castShad, useAlphaPass);
        addPropDraw(tibM, tibMat, flashCol, acc, wZero, castShad, useAlphaPass);
      }
    } else if (legKind === 'hexapod') {
      addPropDraw(A.get('mecha:spider_hub'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc), flashCol, acc, wZero, castShad, useAlphaPass);
      const sLegM = A.get('mecha:spider_leg');
      const zOffs = [-0.54, 0.0, 0.54];
      for (let li = 0; li < 3; li++) {
        const zf = zOffs[li] * sc;
        const triL = Math.sin(walkPhase * 1.45 + (li % 2 === 0 ? 0 : Math.PI)) * moveNorm;
        const triR = -triL;
        const lx = px + chSy * zf, lz = pz + chCy * zf;
        const side = 0.72 * sc;
        addPropDraw(sLegM, makeModelMatrix(lx + chCy * side, py + 0.96 * sc, lz - chSy * side, chYaw + zOffs[li] * 0.5 + triR * 0.28, sc, sc, sc, 0, triR * 0.25), flashCol, acc, wZero, castShad, useAlphaPass);
        addPropDraw(sLegM, makeModelMatrix(lx - chCy * side, py + 0.96 * sc, lz + chSy * side, chYaw + Math.PI - zOffs[li] * 0.5 - triL * 0.28, sc, sc, sc, 0, -triL * 0.25), flashCol, acc, wZero, castShad, useAlphaPass);
      }
    } else if (legKind === 'wheeled') {
      addPropDraw(A.get('mecha:wheeled_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.35, rollLean * 0.55), flashCol, acc, wZero, castShad, useAlphaPass);
      const wM = A.get('mecha:wheel');
      for (const sx of [-0.94, 0.94]) {
        for (const sz of [-0.82, 0.0, 0.82]) {
          const wx = px + chCy * (sx * sc) + chSy * (sz * sc);
          const wz = pz - chSy * (sx * sc) + chCy * (sz * sc);
          const wYaw = sz > 0.5 ? (chYaw + steerAngle) : chYaw;
          addPropDraw(wM, makeModelMatrix(wx, py + 0.48 * sc, wz, wYaw, sc, sc, sc, wheelAngle, 0), flashCol, acc, wZero, castShad, useAlphaPass);
        }
      }
    } else if (legKind === 'tracked') {
      addPropDraw(A.get('mecha:tracked_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.25, 0), flashCol, acc, wZero, castShad, useAlphaPass);
    } else {
      addPropDraw(A.get('mecha:hover_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.85, rollLean * 0.95), flashCol, acc, wZero, castShad, useAlphaPass);
    }

    // 2. Layered Warhammer Torso Carapace (supports full custom Mod GPU mesh IDs `mecha:...` or torso suffix!)
    const tMeshKey = T.meshId || `mecha:torso_${T.meshTorsoId || loadout.torso}`;
    const torsoMesh = A.get(tMeshKey) || A.get('mecha:torso_standard');
    addPropDraw(torsoMesh, baseMat, flashCol, acc, wZero, castShad, useAlphaPass);

    // 3. Independent Left & Right Shoulder Hardpoints (Mounted cleanly on upper torso shoulders with independent recoil!)
    const drawShoulderPart = (sh, sideSign, animT) => {
      if (!sh) return;
      const shOff = Math.max(0.84, (T.armOff || 1.12) * 0.76) * sc;
      const kick = animT > 0 ? Math.sin((animT / 0.28) * Math.PI) : 0;
      const shX = px + cy * (sideSign * shOff) - sy * (kick * 0.22 * sc);
      const shY = py + 2.48 * sc;
      const shZ = pz - sy * (sideSign * shOff) - cy * (kick * 0.22 * sc);
      const shMat = makeModelMatrix(shX, shY, shZ, yaw, sc, sc, sc, torsoPitch - kick * 0.14, torsoRoll);
      const shMeshKey = sh.meshId || `mecha:sh_${sh.id}`;
      const shMesh = A.get(shMeshKey) || A.get('mecha:sh_silo');
      const shAcc = sh.id === 'railcannon' ? [0.46, 0.94, 1.0, 1] : sh.id === 'pdlaser' ? [1.0, 0.22, 0.44, 1] : sh.id === 'sh_flak' ? [0.76, 0.48, 1.0, 1] : [1.0, 0.48, 0.16, 1];
      addPropDraw(shMesh, shMat, flashCol, shAcc, wZero, castShad, useAlphaPass);
    };
    drawShoulderPart(getLShoulder(), -1, lShAnim);
    drawShoulderPart(getRShoulder(),  1, rShAnim);

    // 3b. Dorsal Back Hardpoint Attachments (Wings, Thrusters, Spinning Cooling Fans, VLS Bay, Tesla Spire, Chrono Gyro, Gravity Dish, Cathedral!)
    if (loadout.back.includes('wings')) {
      const flyBoost = isFlightActive ? 2.4 : 1.0;
      const flap = Math.sin(simTime * (4.5 + moveNorm * 5.0 + (isFlightActive ? 9.5 : 0))) * (0.14 + moveNorm * 0.14 + (isFlightActive ? 0.24 : 0));
      const wy = py + 2.04 * sc;
      const bx = px - sy * (0.60 * sc), bz = pz - cy * (0.60 * sc);
      const wAcc = isFlightActive ? [1.0, 0.82, 0.28, 1.2] : [1.0, 0.62, 0.18, 1.0];
      addPropDraw(A.get('mecha:wing_l'), makeModelMatrix(bx - cy * (0.45 * sc), wy, bz + sy * (0.45 * sc), yaw - flap, sc, sc, sc, 0,  flap * 0.55 * flyBoost * 0.6), flashCol, wAcc, wZero, castShad, useAlphaPass);
      addPropDraw(A.get('mecha:wing_r'), makeModelMatrix(bx + cy * (0.45 * sc), wy, bz - sy * (0.45 * sc), yaw + flap, sc, sc, sc, 0, -flap * 0.55 * flyBoost * 0.6), flashCol, wAcc, wZero, castShad, useAlphaPass);
    }
    if (loadout.back.includes('thruster')) {
      const thAcc = isThrusterBoosting ? [0.36, 0.96, 1.0, 1.3] : [1.0, 0.56, 0.18, 0.9];
      addPropDraw(A.get('mecha:back_thruster'), baseMat, flashCol, thAcc, wZero, castShad, useAlphaPass);
    }
    if (loadout.back.includes('radiator')) {
      const fanAcc = isFanSpinningMax ? [0.46, 0.98, 1.0, 1.2] : [0.55, 0.85, 0.96, 0.8];
      addPropDraw(A.get('mecha:back_fan'), baseMat, flashCol, fanAcc, wZero, castShad, useAlphaPass);
      const rotorM = A.get('mecha:back_fan_rotor');
      if (rotorM) {
        const fy = py + 2.28 * sc;
        for (const s of [-1, 1]) {
          const rx = px + cy * (s * 0.52 * sc) - sy * (0.90 * sc);
          const rz = pz - sy * (s * 0.52 * sc) - cy * (0.90 * sc);
          addPropDraw(rotorM, makeModelMatrix(rx, fy, rz, yaw, sc, sc, sc, 0, fanAngle * s), flashCol, fanAcc, wZero, castShad, useAlphaPass);
        }
      }
    }
    if (loadout.back.includes('vls_bay'))    addPropDraw(A.get('mecha:back_vls_bay'), baseMat, flashCol, [1.0, 0.34, 0.18, 1], wZero, castShad, useAlphaPass);
    if (loadout.back.includes('tesla_coil')) addPropDraw(A.get('mecha:back_tesla_coil'), baseMat, flashCol, [0.36, 0.94, 1.0, 1], wZero, castShad, useAlphaPass);
    if (loadout.back.includes('chrono_pack')) {
      addPropDraw(A.get('mecha:back_chrono_pack'), baseMat, flashCol, [0.68, 0.44, 1.0, 1], wZero, castShad, useAlphaPass);
      const ringM = A.get('mecha:back_chrono_ring');
      if (ringM) {
        const cx = px - sy * (1.04 * sc), cz = pz - cy * (1.04 * sc), cyY = py + 2.66 * sc;
        addPropDraw(ringM, makeModelMatrix(cx, cyY, cz, yaw, sc, sc, sc, Math.sin(simTime * 2.5) * 0.25, simTime * 3.2), flashCol, [0.46, 0.96, 1.0, 1], wZero, castShad, useAlphaPass);
      }
    }
    if (loadout.back.includes('grav_gen'))   addPropDraw(A.get('mecha:back_grav_gen'), baseMat, flashCol, [0.84, 0.36, 1.0, 1], wZero, castShad, useAlphaPass);
    if (loadout.back.includes('cathedral'))  addPropDraw(A.get('mecha:back_cathedral'), baseMat, flashCol, acc, wZero, castShad, useAlphaPass);
    if (loadout.back.includes('magnet'))     addPropDraw(A.get('mecha:back_pod'), baseMat, flashCol, [0.42, 1.0, 0.72, 1], wZero, castShad, useAlphaPass);
    // Render any Mod Back Hardpoint custom mesh or `bp.onRender(...)` hook!
    for (const bpId of loadout.back) {
      const bp = PARTS.back.find((b) => b.id === bpId);
      if (typeof bp?.onRender === 'function') {
        bp.onRender({ A, baseMat, flashCol, acc, wZero, castShad, useAlphaPass, addPropDraw, makeModelMatrix, px, py, pz, yaw, sc, simTime });
      } else if (bp?.meshId && A.has(bp.meshId)) {
        addPropDraw(A.get(bp.meshId), baseMat, flashCol, acc, wZero, castShad, useAlphaPass);
      }
    }
    // Scale-Aware Voidshield Bubble & Scale-Aware Autonomous Hunting Servo-Drones!
    if (loadout.back.includes('voidshield') && vfxMeshes?.ring) {
      const vsR = 2.15 * sc + 0.55;
      addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 1.45 * sc, pz, simTime * 2.2, vsR, 2.0 * sc, vsR), [0.74, 0.38, 1.0, 0.32], [0.88, 0.56, 1.0, 1], wZero, false, true);
    }
    if (loadout.back.includes('dronebay')) {
      const drMesh = A.get('res:scrap');
      if (drMesh) {
        const drSc = Math.max(0.95, 0.72 * sc);
        if (isPilotRender && activeDrones.length > 0) {
          for (const dr of activeDrones) {
            const isHunting = dr.mode === 'hunt';
            const drCol = isHunting ? [1.0, 0.35, 0.28, 1] : [0.86, 0.90, 0.96, 1];
            const drAcc = isHunting ? [1.0, 0.18, 0.22, 1] : [0.38, 0.94, 1.0, 1];
            addPropDraw(drMesh, makeModelMatrix(dr.x, dr.y, dr.z, dr.orbitAng * 2.0, drSc, drSc, drSc), drCol, drAcc, wZero, true, false);
          }
        } else {
          // Parked/Dropping scale-aware orbit outside the Mecha silhouette!
          const orbitR = 2.35 * sc + 1.0;
          for (let k = 0; k < 2; k++) {
            const a = simTime * 2.4 + k * Math.PI;
            addPropDraw(drMesh, makeModelMatrix(px + Math.cos(a) * orbitR, py + 2.75 * sc + Math.sin(simTime * 4.5 + k) * (0.22 * sc), pz + Math.sin(a) * orbitR, a * 2, drSc, drSc, drSc), [0.85, 0.88, 0.94, 1], [1.0, 0.28, 0.22, 1], wZero, true, false);
          }
        }
      }
    }

    // 4. Arm Weapons (cleanly handles NULL / unequipped arms!)
    const armMeshId = (wpn) => {
      if (wpn?.meshId) return wpn.meshId;
      if (wpn?.meshArmId) return `mecha:${wpn.meshArmId}`;
      const id = typeof wpn === 'string' ? wpn : wpn?.id;
      return id === 'chainsword' ? 'mecha:arm_chainsword' : id === 'laser' ? 'mecha:arm_laser' : id === 'missile' ? 'mecha:arm_missile' : id === 'gatling' ? 'mecha:arm_gatling' : id === 'claw' ? 'mecha:arm_claw' : id === 'shield' ? 'mecha:arm_shield' : 'mecha:arm_cannon';
    };
    if (twoH) {
      const sw = Math.max(lArmAnim, rArmAnim);
      const is2HChain = twoH.id === '2h_chainaxe';
      const is2HChan = handChan.both.active;
      // Channeling 2H Chain-Greataxe = braced forward SAWING thrust & grind (NOT wild spinning slash!)
      const swYaw = is2HChain
        ? (is2HChan ? Math.sin(simTime * 15.0) * 0.14 : (sw > 0 ? Math.sin((sw / 0.34) * Math.PI) * 1.15 : 0))
        : 0;
      const swPitch = is2HChain
        ? (is2HChan ? (0.06 + Math.sin(simTime * 21.0) * 0.05) : -0.04)
        : (sw > 0 ? -Math.sin((sw / 0.34) * Math.PI) * 0.18 : 0);
      const swRoll = (is2HChain && is2HChan) ? Math.sin(simTime * 68.0) * 0.048 : 0;
      const fwd2H = (is2HChain && is2HChan) ? (0.36 + Math.sin(simTime * 24.0) * 0.14) * sc : 0;
      const mat2H = makeModelMatrix(px + sy * fwd2H, py, pz + cy * fwd2H, yaw + swYaw, sc, sc, sc, swPitch, swRoll);
      addPropDraw(A.get(`mecha:${twoH.id}`), mat2H, flashCol, acc, wZero, castShad, useAlphaPass);
      if (is2HChain) {
        const bFr = Math.floor(chainSpin.both.phase * 8) & 7;
        const beltM = A.get(`mecha:2h_chainaxe_belt_${bFr}`);
        if (beltM) {
          const revAcc = is2HChan ? [1.0, 0.48, 0.12, 1.0] : [0.85, 0.88, 0.96, 0.45];
          addPropDraw(beltM, mat2H, is2HChan ? [1.18, 0.96, 0.82, 1.0] : flashCol, revAcc, wZero, castShad, useAlphaPass);
        }
      }
    } else {
      const sideOff = (T.armOff || 1.16) * sc;
      const armY = py + 1.88 * sc;
      const lx = px - cy * sideOff, lz = pz + sy * sideOff;
      const rx = px + cy * sideOff, rz = pz - sy * sideOff;
      const lKick = lArmAnim > 0 ? Math.sin((lArmAnim / 0.34) * Math.PI) : 0;
      const rKick = rArmAnim > 0 ? Math.sin((rArmAnim / 0.34) * Math.PI) : 0;

      const calcArmPose = (wpnId, sideSign, kick, isChan) => {
        const walkSw = Math.sin(walkPhase) * 0.14 * moveNorm * sideSign;
        if (wpnId === 'chainsword') {
          if (isChan) {
            // Authentic SAWING pose: thrust firmly forward & inward toward target, rapid reciprocating push-pull + diesel motor rumble!
            return {
              aYaw: -0.22 * sideSign + Math.sin(simTime * 19.0) * 0.045,
              aPitch: 0.06 + Math.sin(simTime * 21.0) * 0.065,
              aRoll: 0.48 * sideSign + Math.sin(simTime * 74.0) * 0.05,
              fwdOff: (0.46 + Math.sin(simTime * 26.0) * 0.14) * sc,
            };
          }
          return {
            aYaw: (kick > 0 ? (-0.75 + kick * 1.50) * sideSign : 0),
            aPitch: -0.04 + walkSw * 0.5,
            aRoll: (0.28 + kick * 0.32) * sideSign, // Slight tactical roll so top-down view always sees the spinning teeth!
            fwdOff: kick * 0.25 * sc,
          };
        }
        if (wpnId === 'claw') {
          return { aYaw: kick * 0.35 * sideSign, aPitch: -0.08 + kick * 0.28 + walkSw, aRoll: 0, fwdOff: kick * 0.32 * sc };
        }
        const revRoll = (wpnId === 'gatling' && (isChan || kick > 0)) ? (simTime * 48.0) : 0;
        return { aYaw: 0, aPitch: -kick * 0.22 + walkSw * 0.55, aRoll: revRoll, fwdOff: -kick * 0.16 * sc };
      };

      const drawChainswordBelt = (mat, cs, isRev) => {
        const bFr = Math.floor(cs.phase * 8) & 7;
        const beltM = A.get(`mecha:chainsword_belt_${bFr}`);
        if (!beltM) return;
        const revAcc = isRev ? [1.0, 0.52, 0.14, 1.0] : [0.85, 0.90, 0.98, 0.45];
        addPropDraw(beltM, mat, isRev ? [1.18, 0.98, 0.84, 1.0] : flashCol, revAcc, wZero, castShad, useAlphaPass);
      };

      if (LA) {
        const lp = calcArmPose(LA.id, -1, lKick, handChan.left.active);
        const lMat = makeModelMatrix(lx + sy * lp.fwdOff, armY, lz + cy * lp.fwdOff, yaw + lp.aYaw, sc, sc, sc, lp.aPitch, lp.aRoll);
        addPropDraw(A.get(armMeshId(LA)), lMat, flashCol, acc, wZero, castShad, useAlphaPass);
        if (LA.id === 'chainsword') drawChainswordBelt(lMat, chainSpin.left, handChan.left.active);
      }
      if (RA) {
        const rp = calcArmPose(RA.id,  1, rKick, handChan.right.active);
        const rMat = makeModelMatrix(rx + sy * rp.fwdOff, armY, rz + cy * rp.fwdOff, yaw + rp.aYaw, sc, sc, sc, rp.aPitch, rp.aRoll);
        addPropDraw(A.get(armMeshId(RA)), rMat, flashCol, acc, wZero, castShad, useAlphaPass);
        if (RA.id === 'chainsword') drawChainswordBelt(rMat, chainSpin.right, handChan.right.active);
      }
    }
  }

  function renderPilotedHero(ctx) {
    if (status !== 'piloting') return false;
    drawAssembledMecha(
      ctx.hero.x + ctx.tremorX, ctx.heroY, ctx.hero.z + ctx.tremorZ,
      ctx.heroRenderYaw, ctx.heroSpeed || 0, ctx.heroTint, ctx.simTime,
      ctx.addPropDraw, ctx.makeModelMatrix, ctx.vfxMeshes, false,
      ctx.hero.pitchTilt || 0, ctx.hero.rollTilt || 0,
      ctx.hero.chassisYaw, ctx.hero.steerAngle || 0
    );
    return true;
  }

  // Draws Parked / Orbital-Dropping / 5s-Meltdown Mecha standing physically in the 3D world!
  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    if (status === 'none' || status === 'piloting') return;
    const isMelt = status === 'meltdown';
    drawAssembledMecha(mechPos.x, mechPos.y, mechPos.z, mechPos.yaw, 0, [1, 1, 1, 1], simTime, addPropDraw, makeModelMatrix, vfxMeshes, isMelt);

    const ring = vfxMeshes?.ring;
    if (!ring) return;
    if (status === 'dropping') {
      const pulse = 0.75 + 0.25 * Math.sin(simTime * 14);
      addPropDraw(ring, makeModelMatrix(mechPos.x, mechPos.gndY + 0.18, mechPos.z, simTime * 4, 5.5 * pulse, 1.2, 5.5 * pulse), [1.0, 0.56, 0.14, 0.72], [1, 0.8, 0.3, 1], [0, 0, simTime, 0], false, true);
    } else if (status === 'parked') {
      const pulse = 0.82 + 0.18 * Math.sin(simTime * 3.5);
      addPropDraw(ring, makeModelMatrix(mechPos.x, mechPos.gndY + 0.16, mechPos.z, simTime * 1.1, 3.4 * pulse, 0.9, 3.4 * pulse), [0.38, 0.94, 1.0, 0.42], [0.55, 0.96, 1.0, 1], [0, 0, simTime, 0], false, true);
    } else if (isMelt) {
      const urgency = 1.0 + (5.0 - meltdownTimer) * 1.4;
      const pulse = 0.7 + 0.3 * Math.sin(simTime * 8 * urgency);
      addPropDraw(ring, makeModelMatrix(mechPos.x, mechPos.gndY + 0.20, mechPos.z, simTime * 5, 19.5, 1.4, 19.5), [1.0, 0.22, 0.12, 0.55 * pulse], [1, 0.3, 0.15, 1], [0, 0, simTime, 0], false, true);
      addPropDraw(ring, makeModelMatrix(mechPos.x, mechPos.gndY + 0.24, mechPos.z, -simTime * 6, 4.5 + (5.0 - meltdownTimer) * 3.0, 1.6, 4.5 + (5.0 - meltdownTimer) * 3.0), [1.0, 0.48, 0.12, 0.75], [1, 0.7, 0.2, 1], [0, 0, simTime, 0], false, true);
    }
  }

  // World-Space Floating Prompts for Parked / Meltdown / Dropping + Piloting Overheat & Active Torso Skills!
  function renderHudLabels(cam) {
    if (!cam?.viewProj) return;
    const showPilotStatus = status === 'piloting' && (overheated || torsoActiveTimer > 0);
    if (status !== 'parked' && status !== 'meltdown' && status !== 'dropping' && !showPilotStatus) return;
    if (!_hudCanvas) {
      _hudCanvas = document.getElementById('hud-overlay');
      _hudCtx = _hudCanvas ? _hudCanvas.getContext('2d') : null;
    }
    if (!_hudCtx) return;
    const ctx = _hudCtx;
    const w = _hudCanvas.width, h = _hudCanvas.height;
    const vp = cam.viewProj;
    const sc = getTorso().scaleMul || 1.44;
    const wy = mechPos.y + 3.2 * sc + 0.6;
    const cx = vp[0] * mechPos.x + vp[4] * wy + vp[8] * mechPos.z + vp[12];
    const cy = vp[1] * mechPos.x + vp[5] * wy + vp[9] * mechPos.z + vp[13];
    const cw = vp[3] * mechPos.x + vp[7] * wy + vp[11] * mechPos.z + vp[15];
    if (cw <= 0.1) return;
    const sx = (cx / cw * 0.5 + 0.5) * w;
    const sy = (0.5 - cy / cw * 0.5) * h;

    let label = '', col = '#7ce8ff';
    if (showPilotStatus) {
      if (overheated) {
        label = `🔥 过热锁死 · 强制散热 ${Math.max(0, overheatTimer).toFixed(1)}s（按 [4] 急冷）`;
        col = '#ff425e';
      } else {
        const T = getTorso();
        label = `${T.skillIcon} 【${T.skillName}】激活中 ${Math.max(0, torsoActiveTimer).toFixed(1)}s`;
        col = T.skillCol || '#56f0ff';
      }
    } else if (status === 'dropping') { label = '🚀 机甲轨道空降中...'; col = '#ffad42'; }
    else if (status === 'meltdown') { label = `☢️ 反应炉熔毁自爆倒计时 ${Math.max(0, meltdownTimer).toFixed(1)}s`; col = '#ff425e'; }
    else {
      const hp = _host?.getHeroPos?.();
      const d = hp ? Math.hypot(hp.x - mechPos.x, hp.z - mechPos.z) : 99;
      label = d <= 6.2 ? '🤖 定制机甲已就绪 · 按 [M] 登机驾驶' : `🤖 停放中的机甲 (${d.toFixed(0)}m · 靠近按 M 登机)`;
      col = d <= 6.2 ? '#7df2b0' : '#7ce8ff';
    }
    ctx.save();
    ctx.font = '700 12px "Segoe UI","PingFang SC",sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(sx - tw * 0.5, sy - 11, tw, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillText(label, sx, sy + 4);
    ctx.restore();
  }

  function renderUI() {
    WF.MechaUI?.render?.();
  }

  function registerPart(slot, partDef) {
    if (!PARTS[slot] || !partDef || !partDef.id) return false;
    const arr = PARTS[slot];
    const idx = arr.findIndex((x) => x.id === partDef.id);
    if (idx >= 0) arr[idx] = Object.assign({}, arr[idx], partDef);
    else arr.push(Object.assign({}, partDef));
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    return true;
  }

  function unregisterPart(slot, id) {
    if (!PARTS[slot] || !id) return false;
    const idx = PARTS[slot].findIndex((x) => x.id === id);
    if (idx < 0) return false;
    PARTS[slot].splice(idx, 1);
    if (slot === 'legs' && loadout.legs === id) loadout.legs = PARTS.legs[0]?.id || 'dread';
    if (slot === 'torso' && loadout.torso === id) loadout.torso = PARTS.torso[0]?.id || 'standard';
    if (slot === 'core' && loadout.core === id) loadout.core = PARTS.core[0]?.id || 'plasma';
    if (slot === 'back') loadout.back = loadout.back.filter((x) => x !== id);
    if (slot === 'shoulder') {
      if (loadout.lshoulderId === id) loadout.lshoulderId = null;
      if (loadout.rshoulderId === id) loadout.rshoulderId = null;
    }
    if (slot === 'arms') {
      if (loadout.larmId === id) loadout.larmId = null;
      if (loadout.rarmId === id) loadout.rarmId = null;
      if (loadout.twoHandId === id) loadout.twoHandId = null;
    }
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    return true;
  }

  function registerTorsoSkill(skillId, fn) {
    if (!skillId || typeof fn !== 'function') return false;
    customTorsoSkills.set(skillId, fn);
    return true;
  }

  registerMechaMeshes();

  const plugin = {
    id: 'mecha',
    parts: PARTS,
    loadout,
    keybinds,
    setKeybind,
    resetKeybinds,
    hasChassisDash,
    hasThrusterDash,
    isFlying,
    getFlightAlt,
    getLiveSpeedMult,
    equipPart,
    unequipPart,
    canDeploy,
    getLeg,
    getTorso,
    getCore,
    getTwoHand,
    getLArm,
    getRArm,
    getLShoulder,
    getRShoulder,
    getUsedSlots,
    registerPart,
    unregisterPart,
    registerTorsoSkill,
    getTorsoSkillIds: () => ['stealth', 'scan_pulse', 'aegis_field', 'arcane_surge', 'afterburner', 'siege_anchor', 'dome_barrier', 'imperator_wrath', 'leviathan_rift', ...customTorsoSkills.keys()],
    getStatus: () => status,
    getPos: () => mechPos,
    getMeltdownTimer: () => meltdownTimer,
    isPiloting: () => status === 'piloting',
    getActiveSlot: () => activeSlot,
    setActiveSlot: (idx) => {
      activeSlot = idx;
      WF.EventBus?.emit('skills:updated');
    },
    getHeat: () => heat,
    getMaxHeat,
    getHeatPct,
    isOverheated,
    getOverheatTimer: () => overheatTimer,
    isStealthed,
    getTorsoActive: () => ({ id: torsoActiveId, timer: torsoActiveTimer }),
    getCooldowns: () => ({
      core: coreCd,
      coreMax: coreMaxCd,
      torso: torsoCd,
      torsoMax: torsoMaxCd,
      torsoActive: torsoActiveTimer,
      torsoActiveMax,
      lshoulder: lShCd,
      lshoulderMax: lShMaxCd,
      rshoulder: rShCd,
      rshoulderMax: rShMaxCd,
      flightAlt,
      isFlightActive,
      isThrusterBoosting,
      isFanSpinningMax,
      droneHunt: droneHuntTimer,
      droneHuntMax: DRONE_HUNT_MAX,
      overheat: overheatTimer,
      overheatMax: overheatDur,
      back: Object.fromEntries(backSlotCds.entries()),
      backMax: Object.fromEntries(backSlotMaxCds.entries()),
    }),
    getBackCooldown,
    getActiveDrones: () => activeDrones,
    onMechaDash: (dx, dz) => {
      if (status !== 'piloting') return;
      const L = getLeg();
      const h = _host?.getHeroPos?.();
      if (typeof L.onDash === 'function' && h) {
        L.onDash(dx, dz, { hero: _host?.hero, pos: h, sc: getTorso().scaleMul || 1.44, host: _host });
      } else if (L.id === 'sentinel' && h) {
        sentinelDashBuff = 2.5;
        _host?.spawnDynamicVfx?.({ kind: 'shockwave', elemId: 'wind', x: h.x, z: h.z, vx: 0, vz: 0, radius: 1.0, maxRadius: 7.5, strength: 28, heat: 0, frost: 0, snow: 0, falloff: 0.78, cKind: 0, age: 0, maxAge: 0.36, rgb: [0.55, 0.94, 1.0] });
      } else if (L.id === 'hover' && h) {
        _host?.triggerChainLightning?.(h.x, h.z, 10.5, 1.2, 3, false);
      }
    },
    getWeaponMuzzleWorld,
    getBackSocketWorld,
    getShoulderSocketWorld,
    compute3DAim,
    getScaleMul,
    getFootIKState: () => _lastMechaIK,
    resetFootIK: () => { _mechaFootRig?.reset?.(); _lastMechaIK = null; },
    getTotalMassTons,
    getPickupBonus,
    callOrbitalDrop,
    boardParkedMecha,
    dismountMecha,
    handleInteractOrSummon,
    togglePiloting: handleInteractOrSummon,
    ejectAndDetonate,
    renderHotbar: (skillBarEl, skillDescEl, onSelectSlot) => {
      if (WF.MechaUI?.renderHotbar) return WF.MechaUI.renderHotbar(skillBarEl, skillDescEl, onSelectSlot);
      return renderHotbar(skillBarEl, skillDescEl, onSelectSlot);
    },
    castSlot,
    fireHand,
    fireShoulder,
    fireSingleBackAttachment,
    fireBackHardpointsActive,
    fireCoreAbility,
    fireTorsoAbility,
    handleKeydown,
    triggerAction,
    tickChannelHold,
    resetChannel,
    getChargeHudInfo,
    renderPilotedHero,
    init(host) {
      _host = host;
      syncCharacterModifier();
      WF.EventBus.on('stronghold:changed', renderUI);
    },
    update,
    collectDraws,
    renderHudLabels,
  };

  WF.Mecha = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/mecha.js loaded — Titanfall Orbital Drop, Physical Boarding, 5s Eject Meltdown & Articulated 3D Mecha Cockpit active!');
})();
