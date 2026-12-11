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
    // Mecha 2.0 Four-Layer Registries (Single Source of Truth from core/mecha-v2.js!)
    frames: WF.MechaV2 ? WF.MechaV2.FRAMES : [],
    armors: WF.MechaV2 ? WF.MechaV2.ARMORS : [],
    core: WF.MechaV2 ? WF.MechaV2.ENGINES : [
      { id: 'plasma',   name: '⚡ 等离子炉', icon: '⚡', activeName: '等离子超载波', mass: 1.4, maxTons: 28, maxMW: 260, heatMax: 120, coolRate: 21, dmgMul: 1.32, rgb: [1.0, 0.54, 0.16], col: '#ff9438', desc: '火力+32%，主动释放 14m 灼热等离子冲击波泄热！' },
      { id: 'cryo',     name: '❄️ 液氮冷炉', icon: '❄️', activeName: '液氮蒸汽冰环', mass: 1.2, maxTons: 26, maxMW: 240, heatMax: 190, coolRate: 34, dmgMul: 1.14, rgb: [0.38, 0.92, 1.0], col: '#56e6ff', desc: '主动急冷清空全部热量并冻结 13m 四周敌人！' },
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
    // Standardized Industrial Plug-Socket Dorsal Modules (Zero Slots! Matched by plugType!)
    back: [
      // P-STD / P-HEAVY: Rear Propulsion & Cooling Ports (Driven by [SPACE]!)
      { id: 'wings',        plugType: 'P-STD',    region: 'propulsion', name: '🪽 炽天使轻型飞翼',   icon: '🪽', mass: 0.9, mw: 36, thrustTons: 24.0, power: 24, spdBonus: 1.8, holdMode: 'flight', desc: '[插头 P-STD] 24t 升力·按住[SPACE]飞天：推重比 TWR≥1.0 稳定飞行，不足降级低空跃跳！' },
      { id: 'heavy_wings',  plugType: 'P-HEAVY',  region: 'propulsion', name: '🦅 泰坦四联矢量翼',   icon: '🦅', mass: 2.4, mw: 95, thrustTons: 68.0, power: 32, spdBonus: 1.6, holdMode: 'flight', desc: '[插头 P-HEAVY·L/XL专用] 68t 巨型升力四联矢量翼，下洗风压极强，专供重机/轻装泰坦起飞！' },
      { id: 'thruster',     plugType: 'P-STD',    region: 'propulsion', name: '🔥 矢量推进器',       icon: '🔥', mass: 0.6, mw: 26, thrustTons: 18.0, power: 18, spdBonus: 1.2, holdMode: 'boost',  desc: '[插头 P-STD] 按住[SPACE]超速推进：双矢量喷口点火，以远超 Shift 的极速贴地突进！' },
      { id: 'radiator',     plugType: 'P-STD',    region: 'propulsion', name: '🌀 涡轮散热风扇',     icon: '🌀', mass: 0.4, mw: 14, power: 10, spdBonus: 0.6, holdMode: 'cool',   desc: '[插头 P-STD] 按住[SPACE]强力散热：双涡轮高速旋转狂降热量并吹飞近身敌火！' },
      // T-LIGHT: Compact Tactical Rail Modules (Fits S/M/L/XL & F-MAGLEV!)
      { id: 'magnet',       plugType: 'T-LIGHT',  region: 'tactical',   name: '🧲 磁吸采矿阵',       icon: '🧲', mass: 0.3, mw: 14, power: 6,  spdBonus: 0,    desc: '[插头 T-LIGHT] 紧凑磁吸仪：拾取半径 +6.0m，主动触发 24m 全域资源与战利品断肢直收！' },
      { id: 'dronebay',     plugType: 'T-LIGHT',  region: 'tactical',   name: '📡 伺服无人机坞',     icon: '📡', mass: 0.5, mw: 32, power: 32, spdBonus: 0,    desc: '[插头 T-LIGHT] 2 架伺服蜂环绕待命，主动出击自主索敌猎杀 8.5 秒后自动返航！' },
      { id: 'chrono_pack',  plugType: 'T-LIGHT',  region: 'tactical',   name: '⏳ 亚空间跃迁核心',   icon: '⏳', mass: 0.6, mw: 32, power: 34, spdBonus: 0.8,  desc: '[插头 T-LIGHT] 陀螺环相位引擎：瞬移 15m 越障闪现，并在原地留下虚空坍缩奇点！' },
      { id: 'voidshield',   plugType: 'T-LIGHT',  region: 'tactical',   name: '🔮 虚空穹顶发生器',   icon: '🔮', mass: 0.6, mw: 28, power: 15, spdBonus: 0,    desc: '[插头 T-LIGHT] 常驻护盾气泡，主动引爆 13m 虚空护盾反震冲击！' },
      // T-HEAVY: Heavy Hardpoint Deck Modules (Fits M/L/XL — too heavy for tiny S Exo!)
      { id: 'turret_pod',   plugType: 'T-HEAVY',  region: 'tactical',   name: '🗼 自动哨戒炮塔舱',   icon: '🗼', mass: 1.2, mw: 38, power: 44, spdBonus: -0.1, desc: '[插头 T-HEAVY] 工程召唤舱：原地空投 3D 旋转自动机枪炮塔，自主索敌持续扫射 14 秒！' },
      { id: 'vls_bay',      plugType: 'T-HEAVY',  region: 'tactical',   name: '🚀 背部垂发导弹井',   icon: '🚀', mass: 1.1, mw: 42, power: 54, spdBonus: -0.2, desc: '[插头 T-HEAVY] 12 联垂直发射井：主动齐射 10 枚高空抛射饱和轰炸导弹！' },
      { id: 'tesla_coil',   plugType: 'T-HEAVY',  region: 'tactical',   name: '⚡ 雷暴特斯拉塔',     icon: '⚡', mass: 0.9, mw: 38, power: 48, spdBonus: 0,    desc: '[插头 T-HEAVY] 双环电弧塔：自动电击近敌 + 主动释放 7 连跳高压雷暴网！' },
      { id: 'grav_gen',     plugType: 'T-HEAVY',  region: 'tactical',   name: '🌌 重力奇点发生器',   icon: '🌌', mass: 1.0, mw: 36, power: 40, spdBonus: -0.3, desc: '[插头 T-HEAVY] 抛物面引力发生器：投射持续 4.5s 的强引力黑洞聚怪碾压！' },
      // T-TITAN: Colossal Superstructure Deck (L-Knight / XL-Titan Exclusive!)
      { id: 'cathedral',    plugType: 'T-TITAN',  region: 'tactical',   name: '⛪ 圣殿双塔轨道炮',   icon: '⛪', mass: 2.2, mw: 68, power: 72, spdBonus: -0.8, desc: '[插头 T-TITAN·巨机专用] 哥特双尖塔轨道桥台：周期+主动呼叫双联轨道光束轰击！' },
      // F-MAGLEV: Special Floating Mag-Lev Halo Tech Modules (Zero Physical Contact, Hovering Orbital Arc!)
      { id: 'maglev_bits',  plugType: 'F-MAGLEV', region: 'maglev',     name: '🛸 浮游光束炮阵',     icon: '🛸', mass: 0.7, mw: 42, power: 52, spdBonus: 0.2,  desc: '[悬浮科技 F-MAGLEV] 4 枚反重力棱晶浮游炮悬浮于肩背上空（0 穿模），主动齐射 4 道聚焦穿透激光！' },
      { id: 'maglev_aegis', plugType: 'F-MAGLEV', region: 'maglev',     name: '💠 磁浮偏转盾环',     icon: '💠', mass: 0.8, mw: 34, power: 28, spdBonus: 0.0,  desc: '[悬浮科技 F-MAGLEV] 3 面悬浮六棱力场盾（SP上限+260），主动爆发 15m 电磁反震波并急补 +280 SP！' },
      { id: 'maglev_cryo',  plugType: 'F-MAGLEV', region: 'maglev',     name: '❄️ 磁浮超导散热翼',   icon: '❄️', mass: 0.5, mw: 22, power: 24, spdBonus: 0.4,  desc: '[悬浮科技 F-MAGLEV] 双组悬浮冰晶超导散热片（被动散热+35%），主动释放极寒冰环并骤降 45 热量！' },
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
      // Mecha 2.0 Proposal 2 Industrial Auxiliary & Physical-Element Arm Modules
      { id: 'repair_beam',  handRule: 'universal', holdMode: 'channel', icon: '🛠️', name: '纳米焊接维修臂', chargeName: '持续焊补SP装甲', mass: 0.6, mw: 24, power: 28, elem: 'wind', heat: 5,  desc: '[工程维修·按住持续] 发射翠绿纳米焊束：持续修复自身 SP 装甲片(+140/s)及工厂友机靶标！' },
      { id: 'hydro_cannon', handRule: 'universal', holdMode: 'channel', icon: '🌊', name: '高压冲击水炮',   chargeName: '高压水柱击退挂湿', mass: 0.7, mw: 26, power: 44, elem: 'ice',  heat: 6,  desc: '[工业水压·按住持续] 强力击退敌人并附加「潮湿」状态，后续电系命中触发 2.5× 导电连锁！' },
      { id: 'cryo_spray',   handRule: 'universal', holdMode: 'channel', icon: '❄️', name: '液氮急冻枪',     chargeName: '液氮冰雾冻结降温', mass: 0.6, mw: 24, power: 38, elem: 'ice',  heat: 3,  desc: '[工业液氮·按住持续] 喷射极寒冻气强力减速冻结敌人，并自带机身辅助散热(-8/s)！' },
      // Proposal 4 Battlefield Limb-Break Salvage Boss Weapon (Unlocked by severing Prototype Automaton arm in Proving Ground!)
      { id: 'salvage_siege_plasma', handRule: 'universal', holdMode: 'charge', salvageReq: true, icon: '☢️', name: '试验型等离子攻城臂 [夺件]', chargeName: '三联过载等离子炮', mass: 1.3, mw: 48, power: 92, elem: 'fire', heat: 18, desc: '[方案4战场断肢夺件] 击毁测试场重装靶机后断肢掉落回收解锁！发射 3 联超高温等离子爆弹与 48kN 冲击波！' },
    ],
  };

  const loadout = {
    legs: 'dread',
    frame: 'm_tac_humanoid',
    armor: 'med_ceramic',
    torso: 'standard',
    customTorsoId: null, // Only set when an external Mod explicitly equips a legacy custom torso!
    core: 'plasma',
    larmId: 'chainsword',
    rarmId: 'laser',
    twoHandId: null,
    lshoulderId: 'silo',
    rshoulderId: 'railcannon',
    // Standardized Plug-Socket Map: socketId -> backPartId (auto-synced to loadout.back/propulsionId/tacticalIds!)
    socketMap: {
      prop_main: 'wings',
      tact_top: 'vls_bay',
      maglev_halo: 'maglev_bits',
    },
    propulsionId: 'wings',
    tacticalIds: ['vls_bay', 'maglev_bits'],
    back: ['wings', 'vls_bay', 'maglev_bits'],
  };

  // Mecha 2.0 Foundry Gantry, Proposal 4 SP/Hull Durability & Battlefield Salvage Unlocks
  let gantryLevel = 2;
  let sandboxUnlockAll = true; // Lets players freely test S/M/L/XL in Foundry, or toggle OFF for Lv.1->Lv.4 progression!
  let curSP = 880;
  let curHull = 1430;
  const salvagedParts = new Set(); // Unlocked via Proposal 4 Battlefield Limb-Break Salvage!
  let twrWarnCd = 0;
  let hopBurstTimer = 0;
  const activeTurrets = []; // [{ x, y, z, yaw, life, maxLife, fireCd, anim }]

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
    if (getTelemetry()?.loadState === 'overload') return false;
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
    const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0 && Math.hypot(m.x - tx, m.z - tz) < 24.0);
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
          diveSpeed: 42.0, steerRate: 9.5,
          targetX: tgtX, targetZ: tgtZ, lockMob,
          radius: blastRad, impactForce, dmgScale,
          age: 0, maxAge: 3.6, yaw: 0, pitch: -1.45, rgb: [1.0, 0.45, 0.12],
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

    // Articulated High-Craft Pelvis & Sculpted Dreadnought Legs (Multi-plate beveled armor + hydraulic pistons!)
    A.registerFactory('mecha:hip_pelvis', () => {
      const b = new MB();
      b.addBox(0, 1.26, 0, 1.30, 0.30, 0.82, dark);
      b.addFrustum(0, 1.06, 0.04, 0.34, 0.48, 0.42, 6, steel, armorL, 0, 0, 0); // Angled waist core
      b.addBox(0, 1.24, 0.42, 0.44, 0.48, 0.16, gold); // Front Imperial groin shield
      b.addBox(0, 1.24, 0.52, 0.22, 0.28, 0.06, [0.36, 0.94, 1.0], 0, 0, 2.0); // Waist gyro indicator
      for (const s of [-1, 1]) {
        b.addBox(s * 0.68, 1.22, 0.04, 0.20, 0.36, 0.68, armorL); // Hip armor skirts
        b.addBox(s * 0.78, 1.22, 0.04, 0.08, 0.28, 0.56, gold);
      }
      return b.build();
    });
    A.registerFactory('mecha:dread_leg', () => {
      const b = new MB();
      // Sculpted heroic Imperial Knight / Dreadnought leg hanging from hip (0,0,0) -> y = -1.72!
      b.addFrustum(0, -0.84, 0.02, 0.26, 0.34, 0.80, 6, steel, armorL, 0, 0, 0); // Faceted armored thigh
      b.addBox(0, -0.40, 0.26, 0.28, 0.56, 0.14, armorL); // Front thigh armor plate
      b.addLimb([0, -0.10, -0.26], [0, -0.82, -0.24], 0.09, 0.07, 6, 0, 0, dark, gold); // Rear hydraulic actuator
      b.addFrustum(0, -0.96, 0.28, 0.26, 0.20, 0.30, 6, gold, [1.0, 0.86, 0.44], 0, 0, 0); // Faceted knee pauldron
      b.addIcoBlob(0, -0.84, 0.00, 0.26, 0.22, 0.26, dark, 1.0, 0, 0.02, rng); // Inner mechanical knee drum
      b.addFrustum(0, -1.56, 0.02, 0.36, 0.28, 0.74, 6, steel, armorL, 0, 0, 0); // Flared armored greave
      b.addBox(0, -1.24, 0.32, 0.30, 0.58, 0.14, armorL); // Shin crest armor
      b.addBox(0, -1.24, 0.40, 0.12, 0.36, 0.05, gold);   // Vertical shin trim
      b.addBox(0, -1.52, 0.04, 0.56, 0.16, 0.62, gold);   // Ankle armor cuff
      b.addBox(0, -1.62, 0.16, 0.64, 0.24, 0.94, dark);   // Heavy armored foot chassis
      b.addBox(-0.18, -1.64, 0.56, 0.24, 0.16, 0.26, gold); // Split left toe claw
      b.addBox( 0.18, -1.64, 0.56, 0.24, 0.16, 0.26, gold); // Split right toe claw
      b.addBox(0, -1.62, -0.34, 0.44, 0.18, 0.22, steel); // Rear heel stabilizer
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
      // Sculpted faceted armored thigh + side hydraulic piston + beveled gold knee pauldron!
      b.addFrustum(0, -0.88, 0.00, 0.26, 0.34, 0.88, 6, steel, armorL, 0, 0, 0);
      b.addBox(0, -0.42, 0.28, 0.28, 0.56, 0.12, armorL);
      b.addLimb([0, -0.10, -0.24], [0, -0.84, -0.22], 0.09, 0.07, 6, 0, 0, dark, gold);
      b.addFrustum(0, -0.98, 0.28, 0.26, 0.20, 0.30, 6, gold, [1.0, 0.86, 0.44], 0, 0, 0);
      b.addIcoBlob(0, -0.88, 0.00, 0.25, 0.22, 0.25, dark, 1.0, 0, 0.02, rng);
      return b.build();
    });
    A.registerFactory('mecha:dread_shin', () => {
      const b = new MB();
      // Sculpted flared Imperial greave shin + golden crest trim + dual ankle pistons!
      b.addFrustum(0, -0.92, 0.02, 0.36, 0.28, 0.90, 6, steel, armorL, 0, 0, 0);
      b.addBox(0, -0.44, 0.32, 0.28, 0.64, 0.14, armorL);
      b.addBox(0, -0.44, 0.40, 0.12, 0.40, 0.05, gold);
      b.addBox(0, -0.86, 0.04, 0.56, 0.16, 0.60, gold);
      b.addLimb([0, -0.12, -0.28], [0, -0.86, -0.26], 0.08, 0.07, 6, 0, 0, dark, gold);
      return b.build();
    });
    A.registerFactory('mecha:dread_foot', () => {
      const b = new MB();
      // Ground-aligned armored stomping foot with split toe claws & heel stabilizer!
      b.addBox(0, 0.13, 0.14, 0.64, 0.24, 0.94, dark);
      b.addBox(-0.18, 0.10, 0.58, 0.24, 0.16, 0.26, gold);
      b.addBox( 0.18, 0.10, 0.58, 0.24, 0.16, 0.26, gold);
      b.addBox(0, 0.11, -0.34, 0.44, 0.18, 0.22, steel);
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

    // 3) Medium · Sculpted Templar Knight Cuirass (angled breastplate chevrons + layered pauldrons + crested helm + rear vents!)
    A.registerFactory('mecha:torso_standard', () => {
      const b = new MB();
      const y = 1.88;
      b.addFrustum(0, y - 0.52, 0, 0.66, 0.98, 1.12, 8, steel, armorL, 0, 0, 0); // Faceted core cuirass
      b.addBox(0, y + 0.12, 0.52, 1.16, 0.68, 0.52, armorL); // Sloped heavy pectoral armor block
      b.addBox(0, y + 0.48, 0.48, 1.24, 0.14, 0.58, gold);   // Upper collar armor bar
      b.addBox(0, y - 0.28, 0.44, 0.84, 0.34, 0.44, dark);   // Abdominal armored plates
      b.addFrustum(0, y + 0.56, 0, 0.98, 0.78, 0.18, 8, gold, gold, 0, 0, 0);
      // Side armored vents & rounded multi-plate knight pauldrons
      for (const s of [-1, 1]) {
        b.addBox(s * 0.40, y + 0.24, 0.78, 0.26, 0.16, 0.08, [0.36, 0.94, 1.0], 0, 0, 2.0); // Twin chest intake glow vents!
        b.addIcoBlob(s * 0.94, y + 0.28, 0, 0.44, 0.46, 0.56, armorL, 1.0, 0, 0.02, rng);
        b.addBox(s * 1.14, y + 0.34, 0, 0.18, 0.52, 0.66, steel); // Outer pauldron armor slab
        b.addFrustum(s * 0.94, y + 0.60, 0, 0.38, 0.14, 0.22, 6, gold, gold, 0, 0, 0);
        b.addBox(s * 0.48, y + 0.16, -0.82, 0.28, 0.54, 0.22, dark); // Rear heat-sink exhaust gills
      }
      // Armored Gorget & Crested Knight Helmet
      b.addFrustum(0, y + 0.64, 0.10, 0.40, 0.28, 0.46, 6, dark, steel, 0, 0, 0);
      b.addBox(0, y + 1.04, 0.06, 0.12, 0.24, 0.52, gold); // Helmet crest fin
      b.addBox(0, y + 0.84, 0.38, 0.36, 0.11, 0.08, [0.42, 0.96, 1.0], 0, 0, 2.0); // Glowing tactical visor slit
      b.addIcoBlob(0, y + 0.08, 0.82, 0.28, 0.28, 0.14, glow, 1.0, 2.0, 0.02, rng); // Central chest reactor emblem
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

    // Sculpted Articulated Seraphim Mechanical Jet Wings (Armored Wing-Root Binders + Mechanical Spars + Plasma Thruster Vanes!)
    const buildWing = (side) => {
      const b = new MB();
      // 1) Armored mechanical hinge binder & glowing intake core at root (0,0,0)
      b.addBox(side * 0.22, 0.06, -0.08, 0.48, 0.42, 0.36, dark);
      b.addBox(side * 0.34, 0.24, -0.14, 0.68, 0.14, 0.28, gold);
      b.addIcoBlob(side * 0.22, 0.04, -0.26, 0.16, 0.16, 0.14, [0.42, 0.96, 1.0], 1.0, 2.0, 0.02, rng);
      // 2) Swept primary steel leading-edge wing spar + secondary armored sub-spar
      b.addLimb([side * 0.24, 0.18, -0.06], [side * 1.48, 0.72, -0.34], 0.16, 0.11, 6, 0, 0, steel, armorL);
      b.addLimb([side * 1.44, 0.70, -0.34], [side * 2.48, 1.08, -0.62], 0.11, 0.04, 5, 0, 0, armorL, gold);
      b.addBox(side * 1.02, 0.42, -0.26, 0.76, 0.18, 0.26, dark); // Mid-wing actuator housing
      // 3) Four layered armored/plasma-edged thruster feather blades fanning cleanly backward
      const blades = [
        { p0: [0.45, 0.26, -0.12], p1: [2.42, 0.98, -0.64], r0: 0.16, r1: 0.045, col: [1.0, 0.84, 0.38] },
        { p0: [0.40, 0.10, -0.16], p1: [2.18, 0.38, -0.74], r0: 0.15, r1: 0.042, col: [1.0, 0.64, 0.18] },
        { p0: [0.34, -0.08, -0.16], p1: [1.82, -0.20, -0.70], r0: 0.14, r1: 0.038, col: [1.0, 0.48, 0.14] },
        { p0: [0.28, -0.22, -0.14], p1: [1.32, -0.72, -0.60], r0: 0.12, r1: 0.035, col: [0.96, 0.72, 0.24] },
      ];
      for (const bl of blades) {
        b.addLimb([side * bl.p0[0], bl.p0[1], bl.p0[2]], [side * bl.p1[0], bl.p1[1], bl.p1[2]], bl.r0, bl.r1, 4, 0, 0, gold, bl.col, 2.0);
        // Dark metallic feather spine along top half
        const mx = (bl.p0[0] + bl.p1[0]) * 0.5, my = (bl.p0[1] + bl.p1[1]) * 0.5, mz = (bl.p0[2] + bl.p1[2]) * 0.5;
        b.addLimb([side * bl.p0[0], bl.p0[1] + 0.04, bl.p0[2] + 0.03], [side * mx, my + 0.03, mz + 0.02], bl.r0 * 0.72, bl.r0 * 0.45, 4, 0, 0, dark, steel);
      }
      return b.build();
    };
    A.registerFactory('mecha:wing_l', () => buildWing(-1));
    A.registerFactory('mecha:wing_r', () => buildWing( 1));

    // ===================== Re-Centered Origin (0,0,0) Dorsal Module & Industrial Socket Meshes =====================
    // Convention:
    //   - Top/Deck tactical modules: base mounting flange at y = 0, geometry extends UPWARD (y >= 0), compact X/Z!
    //   - Rear propulsion modules:   front mounting flange at z = 0, geometry extends BACKWARD (z <= 0), compact Y!
    //   - Floating Mag-Lev modules:  centered at (0,0,0), hover cleanly in F-MAGLEV halo air space!

    // Industrial 3D Socket Port Collars (visible right on the Mecha back whether empty or plugged!)
    A.registerFactory('mecha:socket_p', () => {
      const b = new MB();
      b.addBox(0, 0, -0.04, 0.72, 0.44, 0.10, dark);
      b.addBox(0, 0, -0.09, 0.56, 0.28, 0.06, [0.96, 0.62, 0.16], 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:socket_t', () => {
      const b = new MB();
      b.addBox(0, 0.03, 0, 0.78, 0.08, 0.62, dark);
      b.addBox(0, 0.08, 0, 0.62, 0.04, 0.46, [0.34, 0.92, 0.72], 0, 0, 2.0);
      b.addBox(0, -0.06, 0.34, 0.42, 0.14, 0.56, steel); // Cantilever bridge strut into torso rear wall!
      return b.build();
    });
    A.registerFactory('mecha:socket_titan', () => {
      const b = new MB();
      b.addBox(0, 0.05, 0, 1.24, 0.12, 0.80, dark);
      b.addBox(0, 0.12, 0, 1.08, 0.05, 0.66, [1.0, 0.36, 0.48], 0, 0, 2.0);
      b.addBox(0, -0.08, 0.44, 0.72, 0.18, 0.74, steel); // Reinforced Titan bridge bracket!
      return b.build();
    });
    A.registerFactory('mecha:socket_maglev', () => {
      const b = new MB();
      // Glowing floating Mag-Lev emitter torus ring!
      for (let k = 0; k < 12; k++) {
        const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2;
        const r = 0.54;
        b.addLimb([Math.cos(a0) * r, 0, Math.sin(a0) * r], [Math.cos(a1) * r, 0, Math.sin(a1) * r], 0.045, 0.045, 4, 0, 0, [0.68, 0.42, 1.0], [0.42, 0.96, 1.0], 2.0);
      }
      b.addIcoBlob(0, 0, 0, 0.12, 0.12, 0.12, [0.56, 0.96, 1.0], 1.0, 2.0, 0.02, rng);
      return b.build();
    });
    A.registerFactory('mecha:naked_spine', () => {
      const b = new MB();
      // Sturdy industrial truss spine linking Naked Exo-Frame rollcage to rear/top sockets!
      b.addBox(0, 2.25, -0.52, 0.42, 0.86, 0.16, steel);
      b.addBox(0, 2.62, -0.56, 0.72, 0.14, 0.24, gold);
      return b.build();
    });

    // T-TITAN: Gothic Cathedral Twin Orbital Spires (Base at y=0, compact X [-0.66, 0.66], Z [-0.36, 0.36])
    A.registerFactory('mecha:back_cathedral', () => {
      const b = new MB();
      b.addBox(0, 0.10, 0, 1.32, 0.20, 0.62, dark);
      for (const s of [-1, 1]) {
        b.addBox(s * 0.44, 0.62, 0, 0.44, 0.86, 0.50, armorL);
        b.addBox(s * 0.44, 0.62, 0.26, 0.18, 0.46, 0.05, glow, 0, 0, 2.0);
        b.addFrustum(s * 0.44, 1.05, 0, 0.28, 0.03, 0.92, 4, gold, glow, 0, 0, 2.0);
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
    // T-LIGHT: Magnetic Mining Array Pod (Base at y=0)
    A.registerFactory('mecha:back_pod', () => {
      const b = new MB();
      b.addBox(0, 0.20, 0, 0.68, 0.36, 0.48, gold);
      b.addIcoBlob(0, 0.52, 0, 0.22, 0.22, 0.22, [0.42, 1.0, 0.74], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    // T-LIGHT: Compact Drone Bay Housing (Base at y=0)
    A.registerFactory('mecha:back_dronebay', () => {
      const b = new MB();
      b.addBox(0, 0.22, 0, 0.84, 0.40, 0.54, steel);
      b.addBox(-0.24, 0.45, 0, 0.26, 0.12, 0.36, [0.38, 0.94, 1.0], 0, 0, 2.0);
      b.addBox( 0.24, 0.45, 0, 0.26, 0.12, 0.36, [0.38, 0.94, 1.0], 0, 0, 2.0);
      return b.build();
    });
    // T-LIGHT: Compact Voidshield Emitter Spire (Base at y=0)
    A.registerFactory('mecha:back_voidshield', () => {
      const b = new MB();
      b.addFrustum(0, 0.02, 0, 0.34, 0.22, 0.42, 6, dark, [0.32, 0.20, 0.52], 0, 0, 0);
      b.addIcoBlob(0, 0.56, 0, 0.24, 0.24, 0.24, [0.78, 0.42, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });

    // P-STD: Vector Jet Thruster Pack (Flange at z=0, extends -Z to -0.82, compact Y [-0.46, +0.34])
    A.registerFactory('mecha:back_thruster', () => {
      const b = new MB();
      b.addBox(0, 0.04, -0.22, 0.88, 0.52, 0.44, dark);
      b.addBox(0, 0.32, -0.20, 0.72, 0.10, 0.38, gold);
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.48, 0.12, -0.14], [s * 0.68, -0.28, -0.68], 0.24, 0.30, 8, 0, 0, armorL, dark);
        b.addLimb([s * 0.66, -0.26, -0.64], [s * 0.74, -0.38, -0.84], 0.24, 0.16, 8, 0, 0, [0.36, 0.92, 1.0], [1.0, 0.58, 0.16], 2.0);
        b.addBox(s * 0.48, 0.34, -0.24, 0.20, 0.12, 0.40, red);
      }
      return b.build();
    });

    // P-STD: Twin-Turbine Cooling Fan Housing (Flange at z=0, extends -Z to -0.36, compact Y [-0.44, +0.44])
    A.registerFactory('mecha:back_fan', () => {
      const b = new MB();
      b.addBox(0, 0.0, -0.16, 1.32, 0.54, 0.30, steel);
      b.addBox(0, 0.30, -0.16, 1.38, 0.08, 0.34, gold);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
          const r = 0.38;
          b.addLimb(
            [s * 0.48 + Math.cos(a0) * r, Math.sin(a0) * r, -0.32],
            [s * 0.48 + Math.cos(a1) * r, Math.sin(a1) * r, -0.32],
            0.065, 0.065, 5, 0, 0, dark, gold
          );
        }
        b.addIcoBlob(s * 0.48, 0.0, -0.28, 0.11, 0.11, 0.12, [0.42, 0.96, 1.0], 1.0, 2.0, 0.01, rng);
      }
      return b.build();
    });
    A.registerFactory('mecha:back_fan_rotor', () => {
      const b = new MB();
      b.addIcoBlob(0, 0, 0, 0.09, 0.09, 0.08, gold, 1.0, 0, 0.01, rng);
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        b.addLimb([0, 0, 0], [Math.cos(a) * 0.33, Math.sin(a) * 0.33, -0.02], 0.068, 0.04, 4, 0, 0, [0.78, 0.92, 1.0], [0.42, 0.96, 1.0], 2.0);
      }
      return b.build();
    });

    // T-HEAVY: Sculpted 12-Cell Dorsal VLS Missile Bunker (Armored Twin-Bank Launch Pod + Visible Warhead Tips + Blast Baffles!)
    A.registerFactory('mecha:back_vls_bay', () => {
      const b = new MB();
      b.addBox(0, 0.14, 0, 1.28, 0.24, 0.72, steel); // Heavy mounting base
      for (const s of [-1, 1]) {
        b.addBox(s * 0.36, 0.40, 0, 0.56, 0.44, 0.66, dark);  // Left/right armored missile bank
        b.addBox(s * 0.36, 0.63, 0, 0.60, 0.07, 0.70, gold);  // Top hatch collar rim
        b.addBox(s * 0.66, 0.38, 0, 0.10, 0.34, 0.48, armorL); // Side blast shield plate
      }
      b.addBox(0, 0.42, 0, 0.18, 0.48, 0.62, armorL); // Central fire-control spine
      b.addIcoBlob(0, 0.70, 0.24, 0.10, 0.10, 0.10, [0.42, 0.96, 1.0], 1.0, 2.0, 0.01, rng); // Laser targeting eye
      for (const rx of [-0.48, -0.24, 0.24, 0.48]) {
        for (const rz of [-0.16, 0.16]) {
          b.addFrustum(rx, 0.64, rz, 0.09, 0.02, 0.18, 6, red, [1.0, 0.82, 0.32], 0, 0, 2.0); // Protruding missile warheads!
        }
      }
      b.addBox(0, 0.34, -0.36, 1.12, 0.22, 0.10, armorL); // Rear exhaust baffle
      return b.build();
    });

    // T-HEAVY: Dual-Ring Storm Tesla Spire (Base at y=0, rises cleanly upward to y=1.82!)
    A.registerFactory('mecha:back_tesla_coil', () => {
      const b = new MB();
      b.addFrustum(0, 0.02, 0, 0.44, 0.28, 0.48, 8, dark, steel, 0, 0, 0);
      b.addFrustum(0, 0.46, 0, 0.18, 0.10, 1.15, 8, gold, [0.85, 0.56, 0.22], 0, 0, 0);
      for (const ry of [0.88, 1.32]) {
        const rad = ry > 1.1 ? 0.36 : 0.50;
        for (let k = 0; k < 10; k++) {
          const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2;
          b.addLimb([Math.cos(a0) * rad, ry, Math.sin(a0) * rad], [Math.cos(a1) * rad, ry, Math.sin(a1) * rad], 0.055, 0.055, 5, 0, 0, [0.35, 0.92, 1.0], glow, 2.0);
        }
      }
      b.addIcoBlob(0, 1.72, 0, 0.22, 0.22, 0.22, [0.55, 0.96, 1.0], 1.0, 2.0, 0.04, rng);
      return b.build();
    });

    // T-LIGHT: Chrono Warp-Core Pylon + Counter-Rotating Gyro-Ring (Base at y=0)
    A.registerFactory('mecha:back_chrono_pack', () => {
      const b = new MB();
      b.addBox(0, 0.28, 0, 0.62, 0.54, 0.38, [0.18, 0.16, 0.32]);
      b.addLimb([-0.28, 0.38, 0], [-0.56, 0.78, -0.14], 0.07, 0.04, 5, 0, 0, gold, [0.68, 0.44, 1.0], 2.0);
      b.addLimb([ 0.28, 0.38, 0], [ 0.56, 0.78, -0.14], 0.07, 0.04, 5, 0, 0, gold, [0.68, 0.44, 1.0], 2.0);
      b.addIcoBlob(0, 0.62, -0.16, 0.20, 0.20, 0.20, [0.46, 0.96, 1.0], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    A.registerFactory('mecha:back_chrono_ring', () => {
      const b = new MB();
      for (let k = 0; k < 12; k++) {
        const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2;
        const r = 0.52;
        b.addLimb([Math.cos(a0) * r, Math.sin(a0) * r, 0], [Math.cos(a1) * r, Math.sin(a1) * r, 0], 0.052, 0.052, 5, 0, 0, [0.68, 0.42, 1.0], [0.42, 0.96, 1.0], 2.0);
      }
      return b.build();
    });

    // T-HEAVY: Parabolic Gravity Singularity Projector Dish (Base at y=0)
    A.registerFactory('mecha:back_grav_gen', () => {
      const b = new MB();
      b.addBox(0, 0.22, 0, 0.66, 0.42, 0.44, dark);
      b.addFrustum(0, 0.44, 0, 0.28, 0.62, 0.38, 6, [0.22, 0.16, 0.36], gold, 0, 0, 0);
      b.addIcoBlob(0, 0.72, 0, 0.26, 0.18, 0.26, [0.84, 0.34, 1.0], 1.0, 2.0, 0.03, rng);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        b.addLimb([Math.cos(a) * 0.56, 0.80, Math.sin(a) * 0.56], [0, 1.14, 0], 0.048, 0.026, 4, 0, 0, gold, [0.88, 0.48, 1.0], 2.0);
      }
      return b.build();
    });

    // ===================== Brand-New F-MAGLEV Floating Tech 3D Meshes (Hovering Halo!) =====================
    // 1) 🛸 Mag-Lev Prism Beam Bit Array (4 floating funnel cannons arranged in an aerial crescent!)
    A.registerFactory('mecha:maglev_bits', () => {
      const b = new MB();
      const arcPos = [[-1.35, 0.12, -0.15], [-0.52, 0.58, -0.25], [0.52, 0.58, -0.25], [1.35, 0.12, -0.15]];
      for (const [bx, by, bz] of arcPos) {
        b.addBox(bx, by, bz, 0.22, 0.22, 0.92, [0.20, 0.26, 0.38]);
        b.addBox(bx, by, bz + 0.48, 0.12, 0.12, 0.34, [0.36, 0.96, 1.0], 0, 0, 2.0);
        b.addBox(bx, by + 0.14, bz - 0.10, 0.28, 0.06, 0.52, gold);
      }
      return b.build();
    });
    // 2) 💠 Floating Mag-Lev Aegis Hex-Shield Discs (3 VERTICAL outward-facing energy shield plates — y >= 0, zero droop!)
    A.registerFactory('mecha:maglev_aegis', () => {
      const b = new MB();
      const plates = [
        { x: -1.32, y: 0.42, z: -0.14, w: 0.14, h: 0.86, d: 0.64 },
        { x:  0.00, y: 0.68, z: -0.44, w: 0.82, h: 0.86, d: 0.14 },
        { x:  1.32, y: 0.42, z: -0.14, w: 0.14, h: 0.86, d: 0.64 },
      ];
      for (const p of plates) {
        // Gold perimeter bevel frame slightly inset along normal so dark armor face reads crisply on BOTH sides!
        const isSide = p.w < p.d;
        b.addBox(p.x, p.y, p.z, isSide ? p.w + 0.06 : p.w, p.h, isSide ? p.d : p.d + 0.06, [0.18, 0.24, 0.38]);
        b.addBox(p.x, p.y, p.z, isSide ? p.w : p.w + 0.08, p.h + 0.08, isSide ? p.d + 0.08 : p.d, gold);
        b.addIcoBlob(p.x, p.y, p.z, p.w * 0.9 + 0.08, 0.24, p.d * 0.9 + 0.08, [0.46, 0.96, 1.0], 1.0, 2.0, 0.02, rng);
      }
      return b.build();
    });
    // 3) ❄️ Floating Mag-Lev Cryo-Crystal Radiator Fins (Twin levitating cryo wings!)
    A.registerFactory('mecha:maglev_cryo', () => {
      const b = new MB();
      for (const s of [-1, 1]) {
        b.addLimb([s * 0.52, 0.10, -0.12], [s * 1.62, 0.58, -0.34], 0.16, 0.05, 4, 0, 0, [0.28, 0.84, 1.0], [0.76, 0.98, 1.0], 2.0);
        b.addLimb([s * 0.46, -0.06, -0.18], [s * 1.42, 0.16, -0.38], 0.14, 0.04, 4, 0, 0, [0.22, 0.72, 0.96], [0.64, 0.96, 1.0], 2.0);
        b.addIcoBlob(s * 0.56, 0.08, -0.12, 0.14, 0.14, 0.14, [0.58, 0.98, 1.0], 1.0, 2.0, 0.02, rng);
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
    // Sculpted Twin-Rail Precision Laser Cannon Arm (Armored Shroud + 3 Accelerator Rings + Side Capacitor Drum!)
    A.registerFactory('mecha:arm_laser', () => {
      const b = new MB();
      b.addBox(0, 0.00, 0.32, 0.46, 0.48, 0.84, armorL); // Forearm armored gauntlet
      b.addBox(0, 0.00, 0.76, 0.50, 0.52, 0.12, gold);   // Wrist collar
      b.addBox(0, 0.08, 1.02, 0.38, 0.42, 0.54, dark);   // Main emitter breech
      b.addBox(0.24, 0.02, 0.98, 0.14, 0.26, 0.42, steel); // Side capacitor drum
      b.addBox(0, 0.16, 1.62, 0.20, 0.10, 0.96, armorL); // Upper focus rail
      b.addBox(0, -0.10, 1.62, 0.20, 0.10, 0.96, armorL); // Lower focus rail
      b.addBox(0, 0.03, 1.56, 0.12, 0.14, 0.88, [0.36, 0.96, 1.0], 0, 0, 2.0); // Exposed glowing plasma core channel!
      for (const rz of [1.34, 1.62, 1.90]) {
        b.addBox(0, 0.03, rz, 0.32, 0.32, 0.07, gold); // Triple golden focusing rings!
      }
      b.addIcoBlob(0, 0.03, 2.14, 0.18, 0.18, 0.18, [0.55, 0.98, 1.0], 1.0, 2.0, 0.03, rng); // Emitter lens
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
    A.registerFactory('mecha:weapon_link', () => {
      const b = new MB();
      b.addLimb([0,0,0],[0,-0.57,0],0.14,0.12,8,0,0,steel,armorL);
      b.addLimb([0,-0.48,0],[0,-1,0],0.095,0.08,8,0,0,gold,steel);
      b.addBox(0,-0.23,0.035,0.24,0.30,0.19,dark);
      return b.build();
    });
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

    // ===================== Mecha 2.0 New 3D Procedural Meshes =====================
    // 1) Naked Industrial Exo-Frame Steel Cage (exposes glowing reactor core drum!)
    A.registerFactory('mecha:torso_naked', () => {
      const b = new MB();
      const steel = [0.34, 0.39, 0.46];
      const warnY = [0.95, 0.74, 0.16];
      // Vertical steel corner posts & rollcage trusses
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.46, 0.46]) {
          b.addLimb([sx, 1.15, sz], [sx * 0.92, 2.55, sz * 0.92], 0.085, 0.085, 6, 0, 0, steel, steel, 0);
        }
      }
      // Cross braces & warning rollbar
      b.addBox(0, 1.24, 0, 1.32, 0.16, 1.02, dark);
      b.addBox(0, 2.54, 0, 1.24, 0.14, 0.94, warnY);
      b.addLimb([-0.62, 1.28, 0.44], [0.62, 2.48, 0.44], 0.06, 0.06, 5, 0, 0, steel, warnY, 0);
      b.addLimb([ 0.62, 1.28, 0.44], [-0.62, 2.48, 0.44], 0.06, 0.06, 5, 0, 0, steel, warnY, 0);
      // Exposed Glowing Reactor Drum in center!
      b.addFrustum(0, 1.48, 0, 0.44, 0.44, 0.88, 10, [0.16, 0.22, 0.30], [0.22, 0.28, 0.36], 0, 0, 0);
      b.addIcoBlob(0, 1.92, 0.04, 0.36, 0.36, 0.36, [0.36, 0.92, 1.0], 1.0, 2.0, 0.04, rng);
      b.addBox(0, 2.74, 0.12, 0.50, 0.30, 0.50, steel);
      b.addBox(0, 2.74, 0.38, 0.34, 0.12, 0.08, [0.42, 0.96, 1.0], 0, 0, 2.0);
      return b.build();
    });

    // 2) Tank-Topology 360-Degree Heavy Rotating Main Battle Turret + Long Recoil Barrel!
    A.registerFactory('mecha:tank_turret', () => {
      const b = new MB();
      const turretCol = [0.26, 0.34, 0.44];
      b.addFrustum(0, 2.28, 0, 1.18, 0.86, 0.66, 8, turretCol, armorL, 0, 0, 0);
      b.addBox(0, 2.66, -0.25, 1.24, 0.42, 1.42, dark);
      b.addBox(0, 2.94, -0.35, 0.56, 0.22, 0.56, gold); // Commander cupola
      // Twin coaxial mantlet + heavy long main cannon barrel
      b.addBox(0, 2.62, 0.82, 0.64, 0.42, 0.66, gold);
      return b.build();
    });
    A.registerFactory('mecha:tank_barrels', () => {
      const b = new MB();
      b.addLimb([0, 2.62, 0.96], [0, 2.62, 1.69], 0.16, 0.105, 10, 0, 0, dark, armorL);
      b.addLimb([0, 2.62, 1.48], [0, 2.62, 1.60], 0.145, 0.145, 10, 0, 0, gold, gold);
      b.addBox(0, 2.62, 1.71, 0.26, 0.23, 0.20, steel);
      b.addBox(0, 2.62, 1.815, 0.14, 0.12, 0.018, dark);
      b.addLimb([-0.24, 2.62, 1.02], [-0.24, 2.62, 1.48], 0.06, 0.05, 6, 0, 0, dark, dark);
      return b.build();
    });

    // 3) Titan Quad-Thruster Heavy Vector Wings (Left & Right — Solid Root Fairings + Flush Exhaust Nozzles!)
    for (const s of [-1, 1]) {
      A.registerFactory(s < 0 ? 'mecha:heavy_wing_l' : 'mecha:heavy_wing_r', () => {
        const b = new MB();
        // Reinforced wing root hinge block anchored directly at (0, 0, 0) flange!
        b.addBox(s * 0.22, 0.04, -0.10, 0.56, 0.34, 0.44, steel);
        b.addBox(s * 0.78, 0.12, -0.22, 1.32, 0.24, 0.78, dark);
        b.addBox(s * 1.54, 0.26, -0.40, 1.48, 0.18, 0.84, armorL);
        b.addBox(s * 2.18, 0.38, -0.56, 1.05, 0.14, 0.64, gold);
        // Twin solid vector turbofan pods bolted tightly beneath each wing (no detached exhaust!)
        for (const px of [0.82, 1.58]) {
          b.addFrustum(s * px, -0.26, -0.36, 0.30, 0.22, 0.42, 8, dark, gold, 0, 0, 0);
          b.addFrustum(s * px, -0.34, -0.36, 0.16, 0.24, 0.14, 8, [0.36, 0.94, 1.0], [1.0, 0.66, 0.18], 0, 0, 2.0);
        }
        return b.build();
      });
    }
    // Universal Heavy Steel Outrigger Support Strut (unit -Y limb from (0,0,0) -> (0,-1.0,0) matching FIK.makeBoneMatrix!)
    A.registerFactory('mecha:socket_strut', () => {
      const b = new MB();
      b.addLimb([0, 0, 0], [0, -1.0, 0], 0.22, 0.18, 6, 0, 0, dark, steel, 0);
      b.addBox(0, -0.50, 0, 0.34, 0.22, 0.34, gold);
      return b.build();
    });

    // 4) Dorsal Turret Pod (Origin-Centered Base at y=0!) & Deployed 3D Rotating Auto-Sentry Turret
    A.registerFactory('mecha:back_turret_pod', () => {
      const b = new MB();
      b.addBox(0, 0.30, 0, 0.92, 0.56, 0.66, dark);
      b.addBox(0, 0.62, 0, 0.72, 0.18, 0.52, [0.34, 0.96, 0.72], 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:sentry_turret', () => {
      const b = new MB();
      const legCol = [0.28, 0.34, 0.42];
      // Tripod legs
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        b.addLimb([0, 0.82, 0], [Math.cos(a) * 0.78, 0.02, Math.sin(a) * 0.78], 0.09, 0.07, 6, 0, 0, legCol, dark, 0);
      }
      b.addFrustum(0, 0.78, 0, 0.36, 0.42, 0.42, 8, dark, armorL, 0, 0, 0);
      b.addBox(0, 1.32, -0.05, 0.72, 0.46, 0.86, armorL);
      b.addLimb([-0.18, 1.34, 0.38], [-0.18, 1.34, 1.38], 0.075, 0.065, 6, 0, 0, dark, gold, 0);
      b.addLimb([ 0.18, 1.34, 0.38], [ 0.18, 1.34, 1.38], 0.075, 0.065, 6, 0, 0, dark, gold, 0);
      b.addBox(0, 1.62, 0.12, 0.28, 0.16, 0.22, [0.32, 1.0, 0.68], 0, 0, 2.0);
      return b.build();
    });

    // 5) Proposal 2 Industrial Arm Tools: Nano Repair Beam, Hydro Cannon, Cryo Sprayer
    A.registerFactory('mecha:arm_repair', () => {
      const b = new MB();
      b.addBox(0, 0, 0.35, 0.46, 0.44, 1.25, [0.22, 0.42, 0.34]);
      b.addLimb([-0.18, 0.04, 0.95], [-0.08, 0.04, 1.65], 0.07, 0.04, 5, 0, 0, gold, [0.34, 1.0, 0.68], 2.0);
      b.addLimb([ 0.18, 0.04, 0.95], [ 0.08, 0.04, 1.65], 0.07, 0.04, 5, 0, 0, gold, [0.34, 1.0, 0.68], 2.0);
      b.addIcoBlob(0, 0.02, 1.32, 0.18, 0.18, 0.18, [0.34, 1.0, 0.68], 1.0, 2.0, 0.03, rng);
      return b.build();
    });
    A.registerFactory('mecha:arm_hydro', () => {
      const b = new MB();
      b.addBox(0, 0, 0.38, 0.52, 0.50, 1.30, [0.16, 0.44, 0.72]);
      b.addFrustum(0, 0.02, 1.05, 0.24, 0.16, 0.76, 8, [0.24, 0.74, 1.0], [0.58, 0.96, 1.0], 1.57, 0, 2.0);
      b.addBox(0, 0.28, 0.22, 0.40, 0.24, 0.74, [0.32, 0.86, 1.0], 0, 0, 2.0);
      return b.build();
    });
    A.registerFactory('mecha:arm_cryo', () => {
      const b = new MB();
      b.addBox(0, 0, 0.36, 0.48, 0.46, 1.28, [0.28, 0.46, 0.62]);
      b.addFrustum(0, 0, 1.15, 0.18, 0.32, 0.62, 8, [0.42, 0.92, 1.0], [0.78, 0.98, 1.0], 1.57, 0, 2.0);
      b.addBox(0, 0.28, 0.18, 0.34, 0.26, 0.68, [0.58, 0.96, 1.0], 0, 0, 2.0);
      return b.build();
    });
  }

  function getLeg()     { return PARTS.legs.find((x) => x.id === loadout.legs)   || PARTS.legs[0]; }
  function getFrame()   { return PARTS.frames.find((x) => x.id === loadout.frame) || PARTS.frames[1] || PARTS.frames[0]; }
  function getArmor()   { return PARTS.armors.find((x) => x.id === loadout.armor) || PARTS.armors[3] || PARTS.armors[0]; }
  function getCore()    { return PARTS.core.find((x) => x.id === loadout.core)   || PARTS.core[0]; }
  function getTelemetry() {
    if (WF.MechaV2?.computeTelemetry) {
      return WF.MechaV2.computeTelemetry(loadout, {
        legs: PARTS.legs, frames: PARTS.frames, armors: PARTS.armors,
        engines: PARTS.core, arms: PARTS.arms, shoulder: PARTS.shoulder, back: PARTS.back,
      }, gantryLevel);
    }
    return null;
  }
  // Synthesized Mecha 2.0 Unified Torso View (100% backward-compatible with external Mods & all callers!)
  function getTorso() {
    if (loadout.customTorsoId) {
      const modT = PARTS.torso.find((x) => x.id === loadout.customTorsoId);
      if (modT) return modT;
    }
    const F = getFrame();
    const A = getArmor();
    if (!F || !A) return PARTS.torso.find((x) => x.id === loadout.torso) || PARTS.torso[1];
    return {
      id: `${F.id}__${A.id}`,
      name: `${F.scaleClass}·${F.topologyLabel} + ${A.name.split(' ')[1] || A.name}`,
      tier: F.scaleRank >= 4 ? 'Boss巨型' : F.scaleRank === 3 ? '重型' : F.scaleRank === 2 ? '中型' : '轻型',
      scaleClass: F.scaleClass,
      topology: F.topology,
      heightMeters: F.heightMeters,
      scaleMul: F.scaleMul,
      armOff: F.armOff || 1.16,
      slots: F.backSlots || 4,
      mass: +(F.baseTon * (1 + (A.massRatio ?? 0.68))).toFixed(2),
      shield: Math.round((A.spBase || 0) * (0.45 + F.scaleRank * 0.38)),
      spdMul: (F.spdMul || 1.0) * (A.spdMul || 1.0),
      allowSpell: !!A.allowSpell,
      dmgMul: (F.dmgMul || 1.0) * (F.topology === 'tank' ? (F.turretDmgMul || 1.35) : 1.0),
      rangeMul: F.rangeMul || 1.0,
      blastMul: F.blastMul || 1.0,
      heatCapMul: (F.heatCapMul || 1.0) * (A.heatCapMul || 1.0),
      coolMul: A.coolMul || 1.0,
      meshTorsoId: A.shellStyle || 'standard',
      meshId: A.meshId,
      skillId: A.skillId || 'aegis_field',
      skillIcon: A.skillIcon || '🛡️',
      skillName: A.skillName || '战术力场',
      skillDur: A.skillDur || 5.0,
      skillCd: A.skillCd || 11.0,
      skillCol: A.skillCol || '#56f0ff',
      skillDesc: A.skillDesc || A.desc,
      desc: `${F.desc} | ${A.desc}`,
    };
  }
  function getBodyMounts(T = getTorso()) {
    const style = T.meshTorsoId || loadout.torso;
    if (!T.meshId && WF.Services.assets.getLayer?.('mecha:torso_' + style) !== 'custom') {
      // V1 torso definitions own their size; many mods reference a stock shell by suffix.
      const frame = loadout.customTorsoId ? {
        topology: 'humanoid',
        scaleClass: T.scaleClass || (T.scaleMul < 1.25 ? 'S' : T.scaleMul < 1.85 ? 'M' : T.scaleMul < 2.7 ? 'L' : 'XL'),
      } : getFrame();
      const fitted = WF.MechaV2?.getShellLayout(frame, style);
      if (fitted) return fitted;
    }
    // Legacy and explicitly authored mod meshes retain their attachment datum.
    const env = WF.MechaV2.getArmorEnvelope(style);
    const armX = T.armOff || 1.16;
    return { ...env, style, armX, armY: 1.88, armZ: 0, shoulderX: Math.max(0.84, armX * 0.76),
      shoulderY: 2.48, shoulderZ: 0, twoHandZ: 0, turretLift: Math.max(0, env.topY-2.65) };
  }
  function getTwoHand() { return loadout.twoHandId ? (PARTS.arms.find((x) => x.id === loadout.twoHandId) || null) : null; }
  // Arms, Shoulders & Back Attachments are OPTIONAL! (Minimum viable Mecha 2.0 = Chassis + Frame + Engine!)
  function getLArm()      { return getTwoHand() || (loadout.larmId ? (PARTS.arms.find((x) => x.id === loadout.larmId) || null) : null); }
  function getRArm()      { return getTwoHand() || (loadout.rarmId ? (PARTS.arms.find((x) => x.id === loadout.rarmId) || null) : null); }
  function getLShoulder() { return loadout.lshoulderId ? (PARTS.shoulder.find((x) => x.id === loadout.lshoulderId) || null) : null; }
  function getRShoulder() { return loadout.rshoulderId ? (PARTS.shoulder.find((x) => x.id === loadout.rshoulderId) || null) : null; }
  function canDeploy()    { return !!(getLeg() && getFrame() && getCore()); }
  function getUsedSlots() {
    return loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.slots || 0), 0);
  }
  function getSockets() {
    return getFrame()?.sockets || [];
  }
  function getSocketPart(socketId) {
    const pid = loadout.socketMap?.[socketId];
    return pid ? (PARTS.back.find((b) => b.id === pid) || null) : null;
  }
  let _prevFrameSocketIds = new Set(['prop_main', 'tact_top', 'maglev_halo']);
  function reconcileSocketsToFrame(notifyDetach = false) {
    const F = getFrame();
    const sockets = F?.sockets || [];
    const oldMap = Object.assign({}, loadout.socketMap || {});
    const oldPlugs = Object.values(oldMap).filter(Boolean);
    const nextMap = {};
    const used = new Set();
    const detached = [];

    // 1) Preserve existing same-id sockets if plug is still compatible!
    for (const sk of sockets) {
      const pid = oldMap[sk.id];
      if (!pid || used.has(pid)) continue;
      const part = PARTS.back.find((b) => b.id === pid);
      if (part && WF.MechaV2?.canPlugFit?.(sk.type, part.plugType)) {
        nextMap[sk.id] = pid;
        used.add(pid);
      }
    }
    // 2) Re-home remaining old plugs into any empty compatible socket on the new frame!
    for (const pid of oldPlugs) {
      if (used.has(pid)) continue;
      const part = PARTS.back.find((b) => b.id === pid);
      if (!part) continue;
      const fitSk = sockets.find((sk) => !nextMap[sk.id] && WF.MechaV2?.canPlugFit?.(sk.type, part.plugType));
      if (fitSk) {
        nextMap[fitSk.id] = pid;
        used.add(pid);
      } else {
        detached.push(part);
      }
    }
    // 3) Only auto-populate genuinely NEW socket IDs that did NOT exist on previous frame (respects intentionally emptied sockets!)
    for (const sk of sockets) {
      if (!nextMap[sk.id] && !_prevFrameSocketIds.has(sk.id) && sk.defaultPlug && !used.has(sk.defaultPlug)) {
        const dp = PARTS.back.find((b) => b.id === sk.defaultPlug);
        if (dp && WF.MechaV2?.canPlugFit?.(sk.type, dp.plugType)) {
          nextMap[sk.id] = dp.id;
          used.add(dp.id);
        }
      }
    }
    _prevFrameSocketIds = new Set(sockets.map((s) => s.id));
    loadout.socketMap = nextMap;
    syncBackList();
    if (notifyDetach && detached.length > 0) {
      _host?.showToast?.(`🔌 接口规格不兼容，已自动卸下：${detached.map((d) => `${d.name}[${d.plugType}]`).join('、')}`);
    }
  }
  function syncBackList() {
    const sockets = getSockets();
    _prevFrameSocketIds = new Set(sockets.map((s) => s.id));
    const ordered = [];
    let propId = null;
    const tacts = [];
    for (const sk of sockets) {
      const pid = loadout.socketMap?.[sk.id];
      if (!pid) continue;
      ordered.push(pid);
      if (sk.type === 'P-STD' || sk.type === 'P-HEAVY') propId = pid;
      else tacts.push(pid);
    }
    loadout.propulsionId = propId;
    loadout.tacticalIds = tacts;
    loadout.back = ordered;
  }
  function getTacticalBayCount() {
    return getSockets().filter((s) => s.type !== 'P-STD' && s.type !== 'P-HEAVY').length;
  }
  function getPropulsion() {
    return loadout.propulsionId ? (PARTS.back.find((b) => b.id === loadout.propulsionId) || null) : null;
  }
  function getTacticals() {
    return loadout.tacticalIds.map((id) => PARTS.back.find((b) => b.id === id) || null).filter(Boolean);
  }
  function isPartUnlocked(part) {
    if (!part?.salvageReq) return true;
    return salvagedParts.has(part.id);
  }
  function unlockSalvagePart(partId, label) {
    if (!partId) return false;
    const isNew = !salvagedParts.has(partId);
    salvagedParts.add(partId);
    WF.EventBus?.emit('mecha:salvageUnlocked', { partId });
    WF.MechaUI?.render?.();
    if (isNew) {
      _host?.showToast?.(`🔧 方案4断肢回收成功！已解锁【${label || partId}】— 走上组装台架即可焊装！`);
    }
    return isNew;
  }
  function getSP() {
    const maxSP = getTelemetry()?.maxSP ?? (getTorso().shield || 0);
    if (curSP > maxSP) curSP = maxSP;
    return { cur: Math.round(curSP), max: maxSP, pct: maxSP > 0 ? Math.round((curSP / maxSP) * 100) : 0 };
  }
  function getHull() {
    const maxHull = getTelemetry()?.maxHull ?? 1200;
    if (curHull > maxHull) curHull = maxHull;
    return { cur: Math.round(curHull), max: maxHull, pct: maxHull > 0 ? Math.round((curHull / maxHull) * 100) : 0 };
  }
  function restoreSP(amt = 99999) {
    const tel = getTelemetry();
    const maxSP = tel?.maxSP ?? 0;
    const maxHull = tel?.maxHull ?? 1200;
    curSP = Math.min(maxSP, curSP + amt);
    if (amt >= 9999) curHull = maxHull;
    else curHull = Math.min(maxHull, curHull + amt * 0.45);
    WF.MechaUI?.render?.();
    return curSP;
  }
  function takeMechaDamage(rawDmg, hitPos) {
    if (status !== 'piloting' || rawDmg <= 0) return { spHit: 0, hullHit: 0 };
    const prevSP = curSP;
    let rem = rawDmg;
    let spHit = 0, hullHit = 0;
    if (curSP > 0) {
      spHit = Math.min(curSP, rem);
      curSP = Math.max(0, curSP - spHit);
      rem -= spHit;
    }
    if (rem > 0) {
      hullHit = rem;
      curHull = Math.max(100, curHull - hullHit); // Never kills player in sandbox; low hull triggers repair alert!
    }
    const h = hitPos || _host?.getHeroPos?.();
    if (h) {
      const sc = getScaleMul();
      // Golden metallic SP plate shatter sparks vs red hull warning sparks!
      if (spHit > 0) _host?.emitBurst?.(h.x, (h.y || 0) + 1.8 * sc, h.z, 1.0, 0.78, 0.24, prevSP > 0 && curSP <= 0 ? 34 : 12, 6.0);
      if (hullHit > 0) _host?.emitBurst?.(h.x, (h.y || 0) + 1.6 * sc, h.z, 1.0, 0.24, 0.16, 16, 6.0);
    }
    if (prevSP > 0 && curSP <= 0) {
      _host?.addCamShake?.(0.32);
      _host?.showToast?.('💥 外挂 SP 装甲片已击碎！请使用【🛠️ 纳米维修臂】或走回组装台架焊补！');
    }
    WF.EventBus?.emit('mecha:damageTaken', { sp: getSP(), hull: getHull() });
    return { spHit, hullHit };
  }
  function enterPilotingImmediate(x, z, yaw = 0) {
    status = 'piloting';
    const gy = WF.terrainHeight(x, z);
    mechPos.x = x; mechPos.z = z; mechPos.gndY = gy; mechPos.y = gy; mechPos.yaw = yaw;
    if (_host?.hero) {
      _host.hero.x = x; _host.hero.z = z; _host.hero.yaw = yaw; _host.hero.chassisYaw = yaw;
      _host.hero.vx = 0; _host.hero.vz = 0;
    }
    flightAlt = 0; peakFlightAlt = 0; overheated = false; heat = 0;
    _mechaFootRig?.reset?.();
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
  }
  function setParkedAt(x, z, yaw = 0) {
    status = 'parked';
    const gy = WF.terrainHeight(x, z);
    mechPos.x = x; mechPos.z = z; mechPos.gndY = gy; mechPos.y = gy; mechPos.yaw = yaw;
    flightAlt = 0; isFlightActive = false; isThrusterBoosting = false;
    resetChannel('all');
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
  }
  function getGantryLevel() { return gantryLevel; }
  function isSandboxUnlock() { return sandboxUnlockAll; }
  function setSandboxUnlock(flag) {
    sandboxUnlockAll = !!flag;
    WF.MechaUI?.render?.();
    WF.EventBus?.emit('mecha:gantryChanged', { level: gantryLevel, sandboxUnlockAll });
  }
  function upgradeGantry(freeTest = false) {
    if (gantryLevel >= 4) { _host?.showToast?.('👑 台架已达最高等级 Lv.4 帝国泰坦船坞！'); return false; }
    const next = WF.MechaV2?.getGantry(gantryLevel + 1);
    if (!freeTest && !sandboxUnlockAll && next?.cost && WF.Resources?.canAfford) {
      if (!WF.Resources.canAfford(next.cost)) {
        _host?.showToast?.(`资源不足！升级【${next.name}】需更多材料，或开启「🔓 沙盒试车全解锁」免费测试！`);
        return false;
      }
      WF.Resources.spend?.(next.cost);
    }
    gantryLevel++;
    const g = WF.MechaV2?.getGantry(gantryLevel);
    syncCharacterModifier();
    WF.EventBus?.emit('mecha:gantryChanged', { level: gantryLevel, sandboxUnlockAll });
    WF.MechaUI?.render?.();
    _host?.showToast?.(`🏗️ 台架升级完成：${g?.name || ('Lv.' + gantryLevel)}！`);
    return true;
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
    const tel = getTelemetry();
    if (tel) return tel.totalTons;
    const L = getLeg(), T = getTorso(), C = getCore(), twoH = getTwoHand();
    const la = getLArm(), ra = getRArm();
    const ls = getLShoulder(), rs = getRShoulder();
    const armM = twoH ? twoH.mass : ((la?.mass || 0) + (ra?.mass || 0));
    const shM = (ls?.mass || 0) + (rs?.mass || 0);
    const backM = loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.mass || 0), 0);
    return L.mass + T.mass + C.mass + armM + shM + backM;
  }

  // Unified Equipment Mutators (Mecha 2.0 4-Layer + Legacy Mod Torso Compat!)
  function equipPart(slot, partId, insertIndex = -1) {
    if (!partId) return false;
    if (slot === 'frame') {
      const f = PARTS.frames.find((x) => x.id === partId);
      if (!f) return false;
      if (!sandboxUnlockAll && (f.gantryReq || 1) > gantryLevel) {
        _host?.showToast?.(`🏗️ 【${f.name}】需要 Lv.${f.gantryReq} 组装台架（当前 Lv.${gantryLevel}）！请升级台架或开启沙盒全解锁。`);
        return false;
      }
      loadout.frame = f.id;
      loadout.customTorsoId = null;
      reconcileSocketsToFrame(true);
      curSP = getTelemetry()?.maxSP ?? curSP;
      curHull = getTelemetry()?.maxHull ?? curHull;
      WF.EventBus?.emit('mecha:foundryWeld', { partName: f.name });
    } else if (slot === 'armor') {
      const a = PARTS.armors.find((x) => x.id === partId);
      if (!a) return false;
      loadout.armor = a.id;
      loadout.customTorsoId = null;
      loadout.torso = a.shellStyle || 'standard';
      curSP = getTelemetry()?.maxSP ?? curSP;
      WF.EventBus?.emit('mecha:foundryWeld', { partName: a.name });
    } else if (slot === 'legs' || slot === 'core') {
      const p = PARTS[slot]?.find((x) => x.id === partId);
      if (!p) return false;
      loadout[slot] = partId;
      WF.EventBus?.emit('mecha:foundryWeld', { partName: p.name });
    } else if (slot === 'torso') {
      const p = PARTS.torso?.find((x) => x.id === partId);
      if (!p) return false;
      loadout.torso = partId;
      loadout.customTorsoId = partId;
      WF.EventBus?.emit('mecha:foundryWeld', { partName: p.name });
    } else if (slot === 'larm' || slot === 'rarm' || slot === 'arms') {
      const a = PARTS.arms.find((x) => x.id === partId);
      if (!a) return false;
      if (!isPartUnlocked(a)) {
        _host?.showToast?.(`🔒 【${a.name}】需在测试场击毁重装原型机断肢夺件后解锁！`);
        return false;
      }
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
    } else if (slot.startsWith('socket:') || slot === 'propulsion' || slot === 'tactical' || slot === 'tactical_0' || slot === 'tactical_1' || slot === 'back') {
      // Standardized Industrial Plug-Socket Compatibility Enforcement!
      const bp = PARTS.back.find((x) => x.id === partId);
      if (!bp) return false;
      const sockets = getSockets();
      const plugType = bp.plugType || 'T-LIGHT';

      let targetSk = null;
      if (slot.startsWith('socket:')) {
        const skId = slot.slice(7);
        targetSk = sockets.find((s) => s.id === skId) || null;
        if (!targetSk) return false;
        if (!WF.MechaV2?.canPlugFit?.(targetSk.type, plugType)) {
          _host?.showToast?.(`🔌 接口规格不匹配！【${bp.name}】插头为 [${plugType}]，无法插入 [${targetSk.type}] ${targetSk.label}！`);
          return false;
        }
      } else {
        // Smart auto-pick first empty compatible socket, else first compatible socket
        targetSk = sockets.find((s) => !loadout.socketMap[s.id] && WF.MechaV2?.canPlugFit?.(s.type, plugType))
          || sockets.find((s) => WF.MechaV2?.canPlugFit?.(s.type, plugType));
        if (!targetSk) {
          _host?.showToast?.(`🔌 当前骨架【${getFrame()?.name}】没有兼容 [${plugType}] 的接口，请升级更大骨架或带磁浮接口的骨架！`);
          return false;
        }
      }
      // Prevent duplicating same part across two sockets
      for (const k of Object.keys(loadout.socketMap)) {
        if (loadout.socketMap[k] === bp.id) delete loadout.socketMap[k];
      }
      const oldMaxSP = getTelemetry()?.maxSP || 0;
      loadout.socketMap[targetSk.id] = bp.id;
      syncBackList();
      const newMaxSP = getTelemetry()?.maxSP || 0;
      // Proportionally preserve SP ratio instead of granting free combat SP heals on toggle!
      if (oldMaxSP > 0 && newMaxSP > 0) {
        curSP = Math.min(newMaxSP, Math.round((curSP / oldMaxSP) * newMaxSP));
      } else {
        curSP = Math.min(newMaxSP, curSP);
      }
      WF.EventBus?.emit('mecha:foundryWeld', { partName: bp.name });
    } else {
      return false;
    }
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    WF.MechaUI?.render?.();
    return true;
  }

  function unequipPart(slot, backIndexOrId) {
    if (slot === 'legs' || slot === 'frame' || slot === 'torso' || slot === 'core') {
      _host?.showToast?.('⚠️ 底盘、骨架与动力源为机甲 2.0 最小运行必选三件套，仅可替换不可置空！');
      return false;
    }
    if (slot === 'armor') {
      loadout.armor = 'naked';
      loadout.customTorsoId = null;
      curSP = 0;
      syncCharacterModifier();
      WF.EventBus?.emit('skills:updated');
      WF.MechaUI?.render?.();
      _host?.showToast?.('🦴 已卸载躯干装甲，切换为「裸骨架试车」形态！');
      return true;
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
    } else if (slot.startsWith('socket:') || slot === 'propulsion' || slot === 'tactical' || slot === 'tactical_0' || slot === 'tactical_1' || slot === 'back') {
      const oldMaxSP = getTelemetry()?.maxSP || 0;
      if (slot.startsWith('socket:')) {
        delete loadout.socketMap[slot.slice(7)];
      } else if (slot === 'propulsion') {
        for (const sk of getSockets()) if (sk.type === 'P-STD' || sk.type === 'P-HEAVY') delete loadout.socketMap[sk.id];
      } else if (slot === 'tactical' || slot === 'tactical_0' || slot === 'tactical_1') {
        const tactSks = getSockets().filter((s) => s.type !== 'P-STD' && s.type !== 'P-HEAVY');
        const idx = slot === 'tactical_1' ? 1 : (typeof backIndexOrId === 'number' ? backIndexOrId : 0);
        if (tactSks[idx]) delete loadout.socketMap[tactSks[idx].id];
      } else if (slot === 'back') {
        const targetId = typeof backIndexOrId === 'number' ? loadout.back[backIndexOrId] : backIndexOrId;
        for (const k of Object.keys(loadout.socketMap)) if (loadout.socketMap[k] === targetId) delete loadout.socketMap[k];
      }
      syncBackList();
      const newMaxSP = getTelemetry()?.maxSP || 0;
      if (oldMaxSP > 0 && newMaxSP > 0) {
        curSP = Math.min(newMaxSP, Math.round((curSP / oldMaxSP) * newMaxSP));
      } else {
        curSP = Math.min(newMaxSP, curSP);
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
    const tel = getTelemetry();
    const powerHeatMul = tel ? tel.powerHeatMul : 1.0;
    const mult = ((torsoActiveId === 'arcane_surge' || torsoActiveId === 'siege_anchor' || torsoActiveId === 'aegis_field') ? 0.50 : 1.0) * powerHeatMul;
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
      _host?.showToast?.(`🔥 过热锁死 (${overheatDur.toFixed(1)}s)！武器暂时禁用且移速 -45% — 按 [${(keybinds.core || 'r').toUpperCase()}] 核心技可立即急冷！`);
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
      const tel = getTelemetry();
      const wingBonus = (loadout.back.includes('wings') || loadout.back.includes('heavy_wings')) ? 3.2 : 0;
      const radBonus  = loadout.back.includes('radiator') ? 1.2 : 0;
      const tons = getTotalMassTons();
      const massFactor = Math.pow(Math.max(1.0, tons / 4.2), 0.44);

      // Active Overheat, Torso Skill & Mecha 2.0 Real Load/Power Modifiers!
      let spdSkillMul = tel ? tel.loadSpdMul : 1.0;
      let turnSkillMul = tel ? tel.loadTurnMul : 1.0;
      if (overheated) { spdSkillMul *= 0.55; turnSkillMul *= 0.65; }
      if (torsoActiveTimer > 0) {
        if (torsoActiveId === 'stealth')      { spdSkillMul *= 1.35; turnSkillMul *= 1.25; }
        if (torsoActiveId === 'afterburner')  { spdSkillMul *= 1.65; }
        if (torsoActiveId === 'siege_anchor') { spdSkillMul *= 0.35; turnSkillMul *= 1.20; }
      }

      eff.moveSpeed = Math.max(2.6, (L.spd * T.spdMul + wingBonus + radBonus) * spdSkillMul);
      eff.massKg    = Math.round(tons * 1000);
      const locoKind = L.locomotionMode || L.id;
      eff.locomotionMode = locoKind;
      const isColossus = tons >= 100 || (T.scaleMul || 1.44) >= 5.0;
      const minTurn = isColossus ? 0.45 : 1.2;
      eff.turnRate  = Math.max(minTurn, Math.min(8.5, (8.4 / Math.pow(Math.max(1.0, tons / 2.2), 0.48)) * turnSkillMul));
      if (locoKind === 'wheeled') {
        eff.chassisTurnRate = Math.max(isColossus ? 0.85 : 3.4, 6.2 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(isColossus ? 0.95 : 2.6, 5.2 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(isColossus ? 0.85 : 1.8, 3.4 / Math.pow(massFactor, 0.45));
      } else if (locoKind === 'tracked') {
        eff.chassisTurnRate = Math.max(isColossus ? 0.45 : 1.4, 2.8 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(isColossus ? 0.85 : 1.9, 3.8 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(isColossus ? 1.4 : 4.5, 7.5 / Math.pow(massFactor, 0.35));
      } else if (locoKind === 'hover') {
        eff.chassisTurnRate = isColossus ? 1.1 : 4.6;
        eff.accelRate = Math.max(isColossus ? 0.9 : 2.4, 4.8 / Math.pow(massFactor, 0.45));
        eff.decelRate = isColossus ? 0.65 : 1.45;
      } else if (locoKind === 'hexapod') {
        eff.chassisTurnRate = isColossus ? 0.72 : 6.5;
        eff.accelRate = Math.max(isColossus ? 1.05 : 5.0, 9.2 / Math.pow(massFactor, 0.45));
        eff.decelRate = Math.max(isColossus ? 1.25 : 6.5, 11.0 / Math.pow(massFactor, 0.35));
      } else if (locoKind === 'sentinel') {
        eff.chassisTurnRate = isColossus ? 0.85 : 7.5;
        eff.accelRate = Math.max(isColossus ? 1.0 : 4.2, 7.8 / Math.pow(massFactor, 0.48));
        eff.decelRate = Math.max(isColossus ? 1.1 : 4.4, 7.6 / Math.pow(massFactor, 0.45));
        eff.dashSpeed = Math.max(eff.dashSpeed, 38.0);
        eff.dashDuration = 0.44;
      } else {
        eff.chassisTurnRate = Math.max(isColossus ? 0.55 : 2.6, 5.0 / Math.pow(massFactor, 0.5));
        eff.accelRate = Math.max(isColossus ? 0.85 : 2.2, 5.6 / massFactor);
        eff.decelRate = Math.max(isColossus ? 1.05 : 2.6, 6.2 / massFactor);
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
    const scDrop = getTorso().scaleMul || 1.44;
    const dropOff = Math.max(5.0, 2.2 * scDrop);
    const dx = targetX !== undefined ? targetX : (h.x + Math.sin(h.yaw || 0) * dropOff);
    const dz = targetZ !== undefined ? targetZ : (h.z + Math.cos(h.yaw || 0) * dropOff);
    const gnd = WF.terrainHeight(dx, dz);
    status = 'dropping';
    mechPos.x = dx;
    mechPos.z = dz;
    mechPos.gndY = gnd;
    mechPos.y = gnd + Math.max(44.0, 10.5 * scDrop);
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
    const boardRange = Math.max(6.2, 2.8 * (getTorso().scaleMul || 1.44));
    if (d > boardRange) {
      _host?.showToast?.(`🤖 请走近停放的机甲（距离 ${d.toFixed(1)}m，需 < ${boardRange.toFixed(0)}m）再按 M 登机！`);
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
    _host?.showToast?.(`🤖 已登机驾驶【${getLeg().name} · ${getTorso().name}】！[${(keybinds.torso || 'e').toUpperCase()}] 躯干技【${getTorso().skillName}】已就绪！`);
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
        name: overheated ? '过热锁定' : (twoH ? '双手轻/蓄' : (LA ? `左:${LA.name.slice(0, 4)}` : '左臂空')),
        col: overheated ? '#ff3b5c' : '#ff852b',
        desc: twoH ? `左键【${twoH.name}】轻击/长按蓄力【${twoH.chargeName}】${ovTag}` : (LA ? `左键控制左臂【${LA.name}】轻击 / 长按蓄力【${LA.chargeName}】${ovTag}` : '左臂未装配武器'),
      },
      {
        key: 'RMB', icon: overheated ? '🔥' : (twoH ? '💥' : fmtIcon(RA, 20)),
        name: overheated ? '过热锁定' : (twoH ? '双手过载' : (RA ? `右:${RA.name.slice(0, 4)}` : '右臂空')),
        col: overheated ? '#ff3b5c' : '#56c2ff',
        desc: twoH ? `右键直接过载释放【${twoH.chargeName}】${ovTag}` : (RA ? `右键控制右臂【${RA.name}】轻击 / 长按蓄力【${RA.chargeName}】${ovTag}` : '右臂未装配武器'),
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
      : id === 'repair_beam' ? 'arm_repair'
      : id === 'hydro_cannon' ? 'arm_hydro'
      : id === 'cryo_spray' ? 'arm_cryo'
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

    const mounts = getBodyMounts(T);
    if (getFrame()?.topology === 'tank' && !loadout.customTorsoId) {
      const isCoax = sideSign > 0;
      const lx = (isCoax ? -0.24 : 0.0) * sc;
      const ly = (2.62 + mounts.turretLift) * sc;
      const lz = (isCoax ? 1.48 : 1.824) * sc;
      return {
        x: hero.x + cy * lx + sy * lz,
        y: rootY + ly,
        z: hero.z - sy * lx + cy * lz,
      };
    }

    if (sideSign === 0 || wpn?.handRule === 'two_handed') {
      const sock = wpn?.muzzleSocket || TWO_HAND_MUZZLE_SOCKETS[wpn?.id] || [0, 1.72, 2.85];
      const lx = (sock[0] + (wpn?.id === '2h_flamer' ? nozzleSide * 0.24 : 0)) * sc;
      const ly = sock[1] * sc;
      const lz = (sock[2] + mounts.twoHandZ) * sc;
      return {
        x: hero.x + cy * lx + sy * lz,
        y: rootY + ly,
        z: hero.z - sy * lx + cy * lz,
      };
    }

    // Single-arm weapon: shoulder pivot + scaled weapon-local muzzle offset along Mecha turret orientation!
    const sideOff = mounts.armX * sc;
    const shoulderX = hero.x + cy * (sideSign * sideOff) + sy * mounts.armZ * sc;
    const shoulderY = rootY + mounts.armY * sc;
    const shoulderZ = hero.z - sy * (sideSign * sideOff) + cy * mounts.armZ * sc;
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
    const F = getFrame();
    const A = getArmor();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const legLift = getLegHeightOffset(L) * sc;
    const hoverOff = (L.id === 'hover') ? (0.36 * Math.min(1.5, sc * 0.72)) : 0;
    const rootY = WF.terrainHeight(hero.x, hero.z) + legLift + hoverOff + flightAlt;
    const yaw = F?.topology === 'tank' && !loadout.customTorsoId ? hero.chassisYaw ?? hero.yaw ?? 0 : hero.yaw || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const bp = PARTS.back.find((b) => b.id === backId);

    // Resolve exact 3D world position from Standardized Industrial Socket Transform!
    const sk = getSockets().find((s) => loadout.socketMap?.[s.id] === backId);
    if (sk && WF.MechaV2?.resolveSocketTransform) {
      const mounts = getBodyMounts(T);
      const tr = WF.MechaV2.resolveSocketTransform(sk, F, A, mounts.form ? mounts : null);
      const yBias = backId === 'tesla_coil' ? 1.72
        : backId === 'cathedral' ? 1.85
        : backId === 'vls_bay' ? 0.68
        : backId === 'grav_gen' ? 0.95
        : backId === 'maglev_bits' ? 0.45
        : (backId === 'wings' || backId === 'heavy_wings' || backId === 'thruster' || backId === 'radiator') ? 0.0
        : 0.45;
      const lx = tr.x * sc;
      const ly = (tr.y + yBias * (tr.scale || 1.0)) * sc;
      const lz = tr.z * sc;
      return {
        x: hero.x + cy * lx + sy * lz,
        y: rootY + ly,
        z: hero.z - sy * lx + cy * lz,
      };
    }

    const sock = bp?.muzzleSocket || BACK_MUZZLE_SOCKETS[backId] || [0, 2.90, -0.68];
    const lx = sock[0] * sc, ly = sock[1] * sc, lz = sock[2] * sc;
    return {
      x: hero.x + cy * lx + sy * lz,
      y: rootY + ly,
      z: hero.z - sy * lx + cy * lz,
    };
  }

  const SHOULDER_MUZZLES = {
    railcannon: [0,0.18,2.20], silo: [0,0.26,0.44], micromis: [0,0.20,0.40],
    pdlaser: [0,0.34,0.86], sh_mortar: [0,1.12,0.75], sh_flak: [0,0.45,0.74],
  };
  function getShoulderSocketWorld(hero, sideSign) {
    const L = getLeg();
    const T = getTorso();
    const sc = T.scaleMul || 1.44;
    const legLift = getLegHeightOffset(L) * sc;
    const hoverOff = (L.id === 'hover') ? (0.36 * Math.min(1.5, sc * 0.72)) : 0;
    const rootY = WF.terrainHeight(hero.x, hero.z) + legLift + hoverOff + flightAlt;
    const yaw = getFrame()?.topology === 'tank' && !loadout.customTorsoId ? hero.chassisYaw ?? hero.yaw ?? 0 : hero.yaw || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const mounts = getBodyMounts(T);
    const part = sideSign < 0 ? getLShoulder() : getRShoulder();
    const tip = part?.muzzleSocket || SHOULDER_MUZZLES[part?.id] || [0,0.18,0.65];
    const lx = (sideSign*mounts.shoulderX + tip[0])*sc;
    const ly = (mounts.shoulderY + tip[1])*sc;
    const lz = (mounts.shoulderZ + tip[2])*sc;
    return {
      x: hero.x + cy * lx + sy * lz,
      y: rootY + ly,
      z: hero.z - sy * lx + cy * lz,
      yaw,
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
      _host?.showToast?.(`🔥 反应炉过热锁死 (${overheatTimer.toFixed(1)}s)！强制散热中无法开火 — 按 [${(keybinds.core || 'r').toUpperCase()}] 核心技急冷！`);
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
    } else if (wpn.id === 'repair_beam') {
      const len = 18.0 * rangeMul;
      const healAmt = Math.round(95 * (getFrame()?.repairBonus || 1.0));
      restoreSP(healAmt);
      WF.MechaFoundry?.onRepairBeam?.(sx + mDirX * Math.min(len, dist), sz + mDirZ * Math.min(len, dist), healAmt);
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch, length: Math.min(len, Math.max(6, dist)), width: 0.72, age: 0, maxAge: 0.24, rgb: [0.28, 1.0, 0.64] });
      _host?.emitBurst?.(sx + mDirX * Math.min(len, dist), sy, sz + mDirZ * Math.min(len, dist), 0.34, 1.0, 0.68, 12, 5.0);
    } else if (wpn.id === 'hydro_cannon') {
      const len = 24.0 * rangeMul;
      const ex = sx + mDirX * len, ez = sz + mDirZ * len;
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch, length: len, width: 1.18, age: 0, maxAge: 0.24, rgb: [0.26, 0.78, 1.0] });
      WF.Services.physics.applyImpulse(sx + mDirX * 8, sz + mDirZ * 8, 9.5, 34000, 0.42, 'radial');
      WF.Services.combat.checkProjectileSegment({ x0: sx, z0: sz, x1: ex, z1: ez, hitRadius: 1.8, dirX: mDirX, dirZ: mDirZ, dmg: dmg * 0.9, attackType: 'ice', enchantId: 2, isCharged, piercing: true, hitIds: new Set() });
      for (const m of (WF.Monsters?.active || [])) {
        if (Math.hypot(m.x - (sx + mDirX * Math.min(len, dist)), m.z - (sz + mDirZ * Math.min(len, dist))) < 8.5) m._wetTimer = 6.0;
      }
      _host?.emitBurst?.(sx + mDirX * 4, sy, sz + mDirZ * 4, 0.38, 0.86, 1.0, 14, 7.0);
    } else if (wpn.id === 'salvage_siege_plasma') {
      const shots = isCharged ? 3 : 1;
      for (let k = 0; k < shots; k++) {
        const sp = (k - (shots - 1) * 0.5) * 0.14;
        const ca = Math.cos(sp), sa = Math.sin(sp);
        const bx = mDirX * ca - mDirZ * sa, bz = mDirX * sa + mDirZ * ca;
        const spd = 48.0 * rangeMul;
        const pLen = 44.0 * rangeMul;
        dynamicSkills.push({
          kind: 'wpnProj', projMesh: 'orb', elemId: 'fire', freeY: true,
          x: sx, y: sy, z: sz, vx: bx * spd, vy: aim3.uy * spd, vz: bz * spd, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz), pitch: mPitch,
          targetX: sx + bx * pLen, targetZ: sz + bz * pLen,
          radius: (isCharged ? 9.5 : 7.0) * blastMul, hitRadius: 1.7, strength: 48, dmgScale: dmg * 1.35, heat: 9.5, frost: 0,
          cKind: 1, enchantId: 1, isCharged, hitIds: new Set(), hitStepTimer: 0,
          age: 0, maxAge: pLen / spd + 0.1, spin: 0, rgb: [1.0, 0.42, 0.96],
        });
      }
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.44, 0.96, 18, 6.0);
    } else if (wpn.id === 'cryo_spray') {
      const rad = 12.5 * rangeMul;
      heat = Math.max(0, heat - 4.5);
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: mDirX, dirZ: mDirZ, radius: rad, cosHalf: 0.55, dmg: dmg * 0.85, attackType: 'ice', enchantId: 2, isCharged, impactForce: 9000 });
      dynamicSkills.push({ kind: 'shockwave', elemId: 'ice', x: sx + mDirX * 5.0, z: sz + mDirZ * 5.0, vx: 0, vz: 0, radius: 1.0, maxRadius: 7.5 * blastMul, strength: 18, heat: 0, frost: 8.5, snow: 2.0, falloff: 0.78, cKind: 2, age: 0, maxAge: 0.36, rgb: [0.46, 0.94, 1.0] });
      _host?.emitBurst?.(sx + mDirX * 3.5, sy, sz + mDirZ * 3.5, 0.52, 0.96, 1.0, 14, 6.0);
    } else {
      // 🚀 Quad/Octo Guided Missile Pod — spawns from EXACT 3D Missile Pod Socket scaled by Mecha size!
      const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0 && Math.hypot(m.x - tx, m.z - tz) < 22.0 * rangeMul);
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
            ejectDur: 0.11, curSpeed: 18.0, maxSpeed: 46.0 * Math.min(1.25, rangeMul), steerRate: 9.5,
            weavePhase: k * 1.57 + Math.random() * 0.5,
            targetX: tgtX, targetZ: tgtZ, lockMob,
            radius: (isCharged ? 6.2 : 5.2) * blastMul, hitRadius: 1.35, impactForce: 17500 * blastMul, dmgScale: dmg * 0.96,
            hitIds: new Set(), age: 0, maxAge: 3.4 * rangeMul, yaw: a3.yaw, pitch: -0.25,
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
    } else if (wpn.id === 'repair_beam') {
      const len = Math.min(20.0 * rangeMul, Math.max(5.5, Math.hypot(tx - sx, tz - sz)));
      const repairRate = Math.round(16 * (getFrame()?.repairBonus || 1.0) * (getArmor()?.id === 'eng_bastion' ? 1.35 : 1.0));
      restoreSP(repairRate);
      const ex = sx + mDirX * len, ez = sz + mDirZ * len;
      WF.MechaFoundry?.onRepairBeam?.(ex, ez, repairRate);
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch, length: len, width: 0.65, age: 0, maxAge: 0.14, rgb: [0.28, 1.0, 0.66] });
      _host?.emitBurst?.(ex, WF.terrainHeight(ex, ez) + 1.2, ez, 0.36, 1.0, 0.68, 5, 4.5);
    } else if (wpn.id === 'hydro_cannon') {
      const len = 25.0 * rangeMul;
      const ex = sx + mDirX * len, ez = sz + mDirZ * len;
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: mYaw, pitch: mPitch, length: len, width: 1.05, age: 0, maxAge: 0.14, rgb: [0.24, 0.82, 1.0] });
      WF.Services.combat.checkProjectileSegment({ x0: sx, z0: sz, x1: ex, z1: ez, hitRadius: 1.8, dirX: mDirX, dirZ: mDirZ, dmg: tickDmg * 1.15, attackType: 'ice', enchantId: 2, isCharged: false, piercing: true, hitIds: new Set() });
      WF.Services.physics.applyImpulse(sx + mDirX * 7.0, sz + mDirZ * 7.0, 8.5, 22000, 0.35, 'radial');
      for (const m of (WF.Monsters?.active || [])) {
        if (Math.hypot(m.x - (sx + mDirX * 10), m.z - (sz + mDirZ * 10)) < 10.0) m._wetTimer = 5.5;
      }
      _host?.emitBurst?.(sx + mDirX * 3.0, sy, sz + mDirZ * 3.0, 0.38, 0.88, 1.0, 6, 7.0);
    } else if (wpn.id === 'cryo_spray') {
      const rad = 11.5 * rangeMul;
      heat = Math.max(0, heat - 1.2);
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: mDirX, dirZ: mDirZ, radius: rad, cosHalf: 0.58, dmg: tickDmg * 1.0, attackType: 'ice', enchantId: 2, isCharged: false, impactForce: 6500 });
      dynamicSkills.push({ kind: 'shockwave', elemId: 'ice', x: sx + mDirX * 4.8, z: sz + mDirZ * 4.8, vx: 0, vz: 0, radius: 0.7, maxRadius: 5.5 * blastMul, strength: 12, heat: 0, frost: 7.5, snow: 1.6, falloff: 0.80, cKind: 2, age: 0, maxAge: 0.22, rgb: [0.46, 0.94, 1.0] });
      _host?.emitBurst?.(sx + mDirX * 2.8, sy, sz + mDirZ * 2.8, 0.58, 0.96, 1.0, 6, 5.5);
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
      const a3 = compute3DAim(sm.x, sm.y, sm.z, tx, tz, 1.1, sm.yaw);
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
          x: sm.x, y: sm.y, z: sm.z,
          vx: (ox - sm.x) * 0.45, vy: 28.0 + k * 4.0, vz: (oz - sm.z) * 0.45,
          boostDur: 0.42 + k * 0.12, diveSpeed: 44.0, steerRate: 6.5,
          targetX: ox, targetZ: oz, lockMob: null,
          radius: 8.2, impactForce: 34000, dmgScale: 3.4 * dmgMul,
          age: 0, maxAge: 2.8, yaw: 0, pitch: -1.45, rgb: [1.0, 0.36, 0.08],
        });
      }
      _host?.emitBurst?.(sm.x, sm.y, sm.z, 1.0, 0.48, 0.14, 16, 6.5);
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
    // Cooling Fan (radiator) & Mag-Lev Cryo Fins (maglev_cryo) are explicitly allowed while overheated to vent & break overheat lockout!
    if (bpId !== 'radiator' && bpId !== 'maglev_cryo' && rejectOverheated()) return false;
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

    if (bpId === 'wings' || bpId === 'heavy_wings') {
      const tel = getTelemetry();
      if (tel && tel.flightCapability === 'underpowered') {
        _host?.showToast?.(`⚠️ 推重比严重不足 (TWR ${tel.twr} < 0.50)：机甲过重无法离地，请换装【泰坦四联矢量翼】或换轻甲减重！`);
        return false;
      }
      if (tel && tel.flightCapability === 'hop') {
        hopBurstTimer = 0.55;
        flightAlt = Math.max(flightAlt, 1.6);
        peakFlightAlt = Math.max(peakFlightAlt, flightAlt);
        setBackCd(bpId, 2.2);
        addHeat(10);
        _host?.showToast?.(`🪽 推重比不足 (TWR ${tel.twr} < 1.0)：触发低空助推跃跳！减重或换重翼可持久飞行！`);
      } else {
        // Initial takeoff aerodynamic downwash (pure non-destructive wind gust!)
        flightAlt = Math.max(flightAlt, 0.9 * Math.min(1.3, sc * 0.65));
        peakFlightAlt = Math.max(peakFlightAlt, flightAlt);
        addHeat(6);
      }
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 7.5, strength: 24, heat: 0, frost: 0, snow: 0,
        falloff: 0.78, cKind: 0, age: 0, maxAge: 0.40, rgb: [1.0, 0.78, 0.34],
      });
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 1.4 * sc, hero.z, 1.0, 0.76, 0.30, 16, 5.5);
      _host?.showToast?.(`${bp.icon} ${bp.name} 点火起飞！（按住 [SPACE] 持续高空飞行，过热将自动降落）`);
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
    } else if (bpId === 'maglev_bits') {
      setBackCd(bpId, 4.2);
      addHeat(14);
      const bLen = 40.0 * (getTorso().rangeMul || 1.0);
      const sockW = getBackSocketWorld(hero, 'maglev_bits');
      for (let k = -1.5; k <= 1.5; k += 1.0) {
        const bx = sockW.x + Math.cos(hero.yaw) * k * 0.85 * sc;
        const bz = sockW.z - Math.sin(hero.yaw) * k * 0.85 * sc;
        const by = sockW.y + (Math.abs(k) < 1 ? 0.36 : 0.0) * sc;
        const a3 = compute3DAim(bx, by, bz, tx, tz, 1.1);
        dynamicSkills.push({
          kind: 'laserBeam', x: bx, y: by, z: bz, yaw: a3.yaw, pitch: a3.pitch,
          length: bLen, width: 0.72, age: 0, maxAge: 0.28, rgb: [0.36, 0.96, 1.0],
        });
        WF.Services.combat.checkProjectileSegment({
          x0: bx, z0: bz, x1: bx + a3.dirX * bLen, z1: bz + a3.dirZ * bLen,
          hitRadius: 1.5, dirX: a3.dirX, dirZ: a3.dirZ, dmg: 2.0 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: true, piercing: true, hitIds: new Set(),
        });
      }
      _host?.emitBurst?.(sockW.x, sockW.y, sockW.z, 0.42, 0.96, 1.0, 22, 6.0);
      _host?.showToast?.('🛸 浮游光束炮阵 4 联聚焦齐射！');
    } else if (bpId === 'maglev_aegis') {
      setBackCd(bpId, 6.0);
      restoreSP(280);
      const r = 15.0;
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.4, maxRadius: r, strength: 52, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 0.48, rgb: [0.46, 0.96, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, r, 32000, 0.55, 'radial');
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX: 0, dirZ: 1, radius: r, cosHalf: -1.1, dmg: 2.2 * dmgMul, attackType: 'lightning', enchantId: 5, isCharged: true, impactForce: 32000 });
      _host?.showToast?.('💠 磁浮偏转盾环爆发电磁反震波并急补 +280 SP！');
    } else if (bpId === 'maglev_cryo') {
      setBackCd(bpId, 5.0);
      heat = Math.max(0, heat - 45);
      if (overheated) clearOverheat(true);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'ice', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 13.0, strength: 30, heat: 0, frost: 9.0, snow: 2.0,
        falloff: 0.75, cKind: 2, age: 0, maxAge: 0.45, rgb: [0.48, 0.96, 1.0],
      });
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 3.4 * sc, hero.z, 0.56, 0.98, 1.0, 24, 5.5);
      _host?.showToast?.('❄️ 磁浮超导散热翼爆发极寒冰环并骤降 45 热量！');
    } else if (bpId === 'turret_pod') {
      setBackCd(bpId, 9.0);
      addHeat(12);
      const txDrop = hero.x + Math.sin(hero.yaw || 0) * Math.max(4.5, 2.0 * sc);
      const tzDrop = hero.z + Math.cos(hero.yaw || 0) * Math.max(4.5, 2.0 * sc);
      const tyDrop = WF.terrainHeight(txDrop, tzDrop);
      const maxTurrets = getFrame()?.topology === 'carrier' ? 3 : 2;
      while (activeTurrets.length >= maxTurrets) activeTurrets.shift();
      activeTurrets.push({
        x: txDrop, y: tyDrop, z: tzDrop, yaw: hero.yaw || 0,
        life: 14.0, maxLife: 14.0, fireCd: 0.25, anim: 0,
      });
      _host?.emitBurst?.(txDrop, tyDrop + 1.2, tzDrop, 0.36, 1.0, 0.72, 22, 5.5);
      _host?.showToast?.(`🗼 已空投自动哨戒机枪塔（当前 ${activeTurrets.length}/${maxTurrets} 座，自主索敌 14s）！`);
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
      const la = getLArm();
      if (la) fireArmWeapon(la, -1, tx, tz, chargeRatio > 0.2, chargeRatio, actCtx);
      else _host?.showToast?.('左臂空槽未装配武器！');
    } else {
      const ra = getRArm();
      if (ra) fireArmWeapon(ra,  1, tx, tz, chargeRatio > 0.2, chargeRatio, actCtx);
      else _host?.showToast?.('右臂空槽未装配武器！');
    }
    return true;
  }

  // ===================== Scale-Aware Autonomous Hunting Servo-Drones State Machine =====================
  function ensureActiveDrones(hero) {
    if (!loadout.back.includes('dronebay')) {
      activeDrones.length = 0;
      return;
    }
    const maxDrones = 2 + (getFrame()?.droneCapBonus || 0);
    if (activeDrones.length > maxDrones) activeDrones.length = maxDrones;
    const sc = getTorso().scaleMul || 1.44;
    const orbitR = 2.35 * sc + 1.0;
    const gnd = WF.terrainHeight(hero.x, hero.z);
    while (activeDrones.length < maxDrones) {
      const idx = activeDrones.length;
      const a = (idx / maxDrones) * Math.PI * 2;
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
    // Use STABLE socket index from getSockets() so empty prop_main NEVER lets a tactical module hijack [SPACE]!
    const socketsNow = getSockets();
    for (let i = 0; i < socketsNow.length; i++) {
      const bindK = keybinds[`back_${i}`];
      const bpId = loadout.socketMap?.[socketsNow[i].id];
      if (bindK && keyLower === bindK && bpId) {
        fireSingleBackAttachment(bpId, tx, tz, actCtx);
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
    if (twrWarnCd > 0) twrWarnCd = Math.max(0, twrWarnCd - dt);
    if (hopBurstTimer > 0) hopBurstTimer = Math.max(0, hopBurstTimer - dt);

    // Tick Deployed 3D Auto-Sentry Turrets (works whether piloting or dismounted!)
    for (let ti = activeTurrets.length - 1; ti >= 0; ti--) {
      const tr = activeTurrets[ti];
      tr.life -= dt;
      if (tr.anim > 0) tr.anim = Math.max(0, tr.anim - dt);
      if (tr.life <= 0) {
        _host?.emitBurst?.(tr.x, tr.y + 1.0, tr.z, 0.36, 0.94, 1.0, 12, 4.0);
        activeTurrets.splice(ti, 1);
        continue;
      }
      tr.fireCd -= dt;
      if (tr.fireCd <= 0) {
        let best = null, bestD = 32.0;
        for (const m of (WF.Monsters?.active || [])) {
          if (m.state === 'ragdoll' || m.hp <= 0) continue;
          const d = Math.hypot(m.x - tr.x, m.z - tr.z);
          if (d < bestD) { bestD = d; best = { x: m.x, z: m.z, y: WF.terrainHeight(m.x, m.z) + 1.1 }; }
        }
        if (!best && WF.MechaFoundry?.getNearestTarget) {
          const ft = WF.MechaFoundry.getNearestTarget(tr.x, tr.z, 32.0);
          if (ft) { best = ft; bestD = Math.hypot(ft.x - tr.x, ft.z - tr.z); }
        }
        if (best) {
          tr.fireCd = 0.28;
          tr.anim = 0.16;
          const dx = best.x - tr.x, dz = best.z - tr.z;
          const len = Math.hypot(dx, dz) || 1;
          tr.yaw = Math.atan2(dx, dz);
          const dirX = dx / len, dirZ = dz / len;
          _host?.spawnDynamicVfx?.({
            kind: 'laserBeam', x: tr.x + dirX * 0.9, y: tr.y + 1.38, z: tr.z + dirZ * 0.9,
            yaw: tr.yaw, pitch: 0, length: len, width: 0.42, age: 0, maxAge: 0.12, rgb: [0.34, 1.0, 0.68],
          });
          WF.Services.combat.checkProjectileSegment({
            x0: tr.x, z0: tr.z, x1: best.x, z1: best.z, hitRadius: 1.6, dirX, dirZ,
            dmg: 1.45 * (getTorso().dmgMul || 1.0), attackType: 'wind', enchantId: 0, isCharged: false, piercing: false, hitIds: new Set(),
          });
          _host?.emitBurst?.(tr.x + dirX * 1.1, tr.y + 1.38, tr.z + dirZ * 1.1, 0.42, 1.0, 0.72, 4, 4.5);
        } else {
          tr.yaw += dt * 1.1; // Idle radar sweep!
        }
      }
    }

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
      const scDr = getTorso().scaleMul || 1.44;
      mechPos.y -= Math.max(42.0, 12.0 * scDr) * dt;
      if (Math.random() < 0.75) {
        _host?.emitBurst?.(mechPos.x, mechPos.y + 0.8, mechPos.z, 1.0, 0.56, 0.16, 6, 5.0);
      }
      if (mechPos.y <= mechPos.gndY) {
        mechPos.y = mechPos.gndY;
        status = 'parked';
        const dropR = Math.max(11.5, 2.6 * scDr);
        _host?.addCamShake?.(Math.min(0.85, 0.42 + scDr * 0.04));
        _host?.smashEnvironment?.(mechPos.x, mechPos.z, Math.max(6.8, 1.8 * scDr), 0, 1, 5.5, 1);
        WF.Services.physics.applyImpulse(mechPos.x, mechPos.z, dropR, 38000, 0.68, 'radial');
        _host?.spawnDynamicVfx?.({
          kind: 'shockwave', elemId: 'fire', x: mechPos.x, z: mechPos.z, vx: 0, vz: 0,
          radius: 1.4, maxRadius: dropR, strength: 56, heat: 3.0, frost: 0, snow: 0,
          falloff: 0.72, cKind: 1, age: 0, maxAge: 0.68, rgb: [1.0, 0.62, 0.20],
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

    // ===================== Hold-Key Dorsal Back Propulsion & Cooling Mechanics (Stable Socket Index!) =====================
    const heldKeys = ctx?.keys || {};
    const socketsLive = getSockets();
    const isBindHeld = (bpId) => {
      const idx = socketsLive.findIndex((s) => loadout.socketMap?.[s.id] === bpId);
      if (idx < 0) return false;
      const bk = keybinds[`back_${idx}`];
      if (!bk) return false;
      return bk === 'space' ? !!(heldKeys['space'] || heldKeys[' ']) : !!heldKeys[bk];
    };

    // 1) 🪽 / 🦅 Real TWR Flight Law (TWR >= 1.0 -> Sustained Flight; 0.50 <= TWR < 1.0 -> Low-Alt Boost Hop; <0.50 -> Grounded!)
    const tel = getTelemetry();
    const holdingFlightWing = ((loadout.back.includes('wings') && isBindHeld('wings')) || (loadout.back.includes('heavy_wings') && isBindHeld('heavy_wings'))) && !overheated;
    const canSustainFly = !tel || tel.flightCapability === 'flight';
    const canHopFly = tel && tel.flightCapability === 'hop';
    const wantFly = holdingFlightWing && (canSustainFly || (canHopFly && hopBurstTimer > 0));
    if (holdingFlightWing && tel && tel.flightCapability === 'underpowered' && twrWarnCd <= 0) {
      twrWarnCd = 1.6;
      _host?.showToast?.(`⚠️ 推重比不足 (TWR ${tel.twr}) 无法升空！请减重（换轻甲/裸骨）或换装【🦅 泰坦四联矢量翼】！`);
      _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 1.2 * sc, hero.z, 1.0, 0.46, 0.14, 10, 5.0);
    }
    isFlightActive = wantFly;
    const maxFlightAlt = canSustainFly
      ? (6.4 * Math.min(1.85, 0.72 + sc * 0.24))
      : 2.6;
    if (wantFly) {
      const climbSpd = canSustainFly ? (9.2 * Math.min(1.5, Math.max(0.75, (tel?.twr || 1.2) * 0.8))) : 11.5;
      flightAlt = Math.min(maxFlightAlt, flightAlt + climbSpd * dt);
      if (flightAlt > peakFlightAlt) peakFlightAlt = flightAlt;
      addHeat((getArmor()?.id === 'valkyrie_aero' ? 17.5 : 22.0) * dt);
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
          const wingObj = PARTS.back.find((b) => b.id === loadout.propulsionId) || { name: '飞翼' };
          if (overheated) _host?.showToast?.(`🔥 反应炉过热！${wingObj.name} 紧急降落着陆！`);
        }
        peakFlightAlt = 0;
        vegPlowCd = Math.max(vegPlowCd, 0.35);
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
              const stompShake = Math.min(tons >= 100 ? 0.65 : 0.24, (tons >= 100 ? 0.42 : (tons - 2.0) * 0.016) * stepForce);
              _host?.addCamShake?.(stompShake);
              _host?.emitBurst?.(worldPos[0], worldPos[1] + 0.24 * Math.min(4, sc * 0.35), worldPos[2], 0.76, 0.68, 0.54, tons >= 100 ? 28 : tons >= 9 ? 16 : tons >= 5 ? 9 : 5, tons >= 100 ? 11.0 : tons >= 9 ? 4.8 : 3.6);
              if (tons >= 100 || sc >= 5.0) {
                // Colossal 50m Titan footstep unleashes a real macro-scale radial wind shockwave bending whole groves of trees!
                const wRad = Math.min(36.0, 3.2 * sc);
                _host?.spawnDynamicVfx?.({
                  kind: 'shockwave', elemId: 'wind', x: worldPos[0], z: worldPos[2], vx: 0, vz: 0,
                  radius: 1.5 * Math.min(3, sc * 0.25), maxRadius: wRad, strength: 46, heat: 0, frost: 0, snow: 0,
                  falloff: 0.72, cKind: 0, age: 0, maxAge: 0.62, rgb: [0.85, 0.78, 0.64],
                });
              }
            }
          },
        });
      }
    } else {
      _lastMechaIK = null;
    }

    const isAirborne = isFlightActive || flightAlt > 0.35;

    if (!isAirborne && hSpd > 0.35) {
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
    } else if (!isAirborne && locoKind === 'tracked' && hero.isPivoting && Math.random() < 0.55) {
      const side = (Math.random() < 0.5 ? -1 : 1) * 1.05 * sc;
      const txp = hero.x + Math.cos(chYaw) * side;
      const tzp = hero.z - Math.sin(chYaw) * side;
      _host?.emitBurst?.(txp, WF.terrainHeight(txp, tzp) + 0.22, tzp, 0.66, 0.58, 0.44, 3, 3.5);
    }

    // ===================== Universal Newtonian Mass-Ratio & Relative-Velocity Trampling / Plowing =====================
    // Ground-only! When airborne (taking off / flying overhead), Mecha smoothly clears treetops & ground units without breaking trees!
    const mechaMassKg = tons * 1000.0;
    const mvDirX = hSpd > 0.1 ? (hero.vx / hSpd) : Math.sin(chYaw);
    const mvDirZ = hSpd > 0.1 ? (hero.vz / hSpd) : Math.cos(chYaw);

    // A) Heavy Tree, Shrub & Prop Plowing (ground-only! Suppressed while taking off / flying!)
    if (!isAirborne && tons >= 3.0 && hSpd > 0.85 && vegPlowCd <= 0) {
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

    // B) Monster Mass-Ratio × Closing Relative-Velocity Collision & Trample Damage (ground-only!)
    const mobs = WF.Monsters?.active;
    if (!isAirborne && mobs && mobs.length > 0 && hSpd > 0.85) {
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
        hero, hSpd, chYaw, sc, walkPhase, wheelAngle, overheated, flightAlt, isAirborne,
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
    const telCool = getTelemetry();
    const powerCoolMul = telCool?.powerCoolMul ?? 1.0;
    const cryoOvMul = loadout.back.includes('maglev_cryo') ? 1.35 : 1.0;
    if (overheated) {
      overheatTimer -= dt * weatherCoolMul * cryoOvMul;
      const frac = Math.max(0, overheatTimer / Math.max(0.5, overheatDur));
      heat = getMaxHeat() * (0.20 + 0.80 * frac);
      if (Math.random() < 0.88) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const vx = hero.x + Math.cos(hero.yaw) * side * 0.55 * sc - Math.sin(hero.yaw) * 0.45 * sc;
        const vz = hero.z - Math.sin(hero.yaw) * side * 0.55 * sc - Math.cos(hero.yaw) * 0.45 * sc;
        const vy = WF.terrainHeight(hero.x, hero.z) + 2.45 * sc;
        _host?.emitBurst?.(vx, vy, vz, 0.86, 0.94, 1.0, 4, 4.5);
        if (Math.random() < 0.55) _host?.emitBurst?.(vx, vy, vz, 1.0, 0.36, 0.08, 2, 5.5);
      }
      if (overheatTimer <= 0) {
        clearOverheat(false);
      }
    } else if (heat > 0) {
      const coolRate = C.coolRate * radMul * (T.coolMul || 1.0) * (L.coolBonus || 1.0) * driftCoolMul * weatherCoolMul * powerCoolMul;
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
    const Fcur = getFrame(), Acur = getArmor(), mounts = getBodyMounts(T);
    const isTankTopo = Fcur?.topology === 'tank' && !loadout.customTorsoId;
    const bodyYaw = isTankTopo ? chYaw : yaw;
    const baseMat = makeModelMatrix(px, py, pz, bodyYaw, sc, sc, sc, torsoPitch, torsoRoll);
    const localPose = (x, y, z, turn = 0, size = 1, pitch = 0, roll = 0) =>
      WF.Math.mat4Mul(baseMat, makeModelMatrix(x, y, z, turn, size, size, size, pitch, roll));
    const toTorsoWorld = (x, y, z) => [
      baseMat[0]*x + baseMat[4]*y + baseMat[8]*z + px,
      baseMat[1]*x + baseMat[5]*y + baseMat[9]*z + py,
      baseMat[2]*x + baseMat[6]*y + baseMat[10]*z + pz,
    ];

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
    const tMeshKey = mounts.meshId || T.meshId || `mecha:torso_${T.meshTorsoId || loadout.torso}`;
    // AssetService uploads on first use. Switching back to a fitted shell reuses its GPU buffer.
    if (mounts.form && !A.has(tMeshKey)) A.registerFactory(tMeshKey, () => WF.buildMechaShell(mounts));
    const torsoMesh = A.get(A.has(tMeshKey) ? tMeshKey : 'mecha:torso_standard');
    addPropDraw(torsoMesh, baseMat, flashCol, acc, wZero, castShad, useAlphaPass);

    // 3. Independent Left & Right Shoulder Hardpoints (Mounted cleanly on upper torso shoulders with independent recoil!)
    const drawShoulderPart = (sh, sideSign, animT) => {
      if (!sh) return;
      const kick = animT > 0 ? Math.sin((animT / 0.28) * Math.PI) : 0;
      const shMat = localPose(sideSign*mounts.shoulderX, mounts.shoulderY, mounts.shoulderZ-kick*0.12, 0, 1, -kick*0.08);
      const shMeshKey = sh.meshId || `mecha:sh_${sh.id}`;
      const shMesh = A.get(shMeshKey) || A.get('mecha:sh_silo');
      const shAcc = sh.id === 'railcannon' ? [0.46, 0.94, 1.0, 1] : sh.id === 'pdlaser' ? [1.0, 0.22, 0.44, 1] : sh.id === 'sh_flak' ? [0.76, 0.48, 1.0, 1] : [1.0, 0.48, 0.16, 1];
      addPropDraw(shMesh, shMat, flashCol, shAcc, wZero, castShad, useAlphaPass);
    };
    drawShoulderPart(getLShoulder(), -1, lShAnim);
    drawShoulderPart(getRShoulder(),  1, rShAnim);

    // 3b. Standardized Industrial Socket Collars & Exact Envelope-Snapped Dorsal Modules (0 Clipping, 0 Floating!)
    // On Naked Exo-Frame, render the structural rear mounting truss spine bridging rollcage to sockets!
    if (mounts.needsSpine && A.has('mecha:naked_spine')) {
      addPropDraw(A.get('mecha:naked_spine'), baseMat, flashCol, acc, wZero, castShad, useAlphaPass);
    }

    const frameSockets = Fcur?.sockets || [];
    for (const sk of frameSockets) {
      const tr = WF.MechaV2.resolveSocketTransform(sk, Fcur, Acur, mounts.form ? mounts : null);
      const bobY = tr.isFloating ? Math.sin(simTime * 2.8 + tr.x) * 0.14 : 0;
      const [sx, syW, sz] = toTorsoWorld(tr.x, tr.y + bobY, tr.z);
      const sSc = sc * (tr.scale || 1.0);
      const skMat = localPose(tr.x,tr.y+bobY,tr.z,0,tr.scale);

      // Draw solid 3D Steel Support Strut connecting torso backplate directly to this physical socket (ZERO floating decks!)
      if (!tr.isFloating && tr.anchor && FIK?.makeBoneMatrix && A.has('mecha:socket_strut')) {
        const [ax, ay, az] = toTorsoWorld(tr.anchor[0], tr.anchor[1], tr.anchor[2]);
        const dStrut = Math.hypot(sx - ax, syW - ay, sz - az);
        if (dStrut > 0.18 * sc) {
          const strutMat = FIK.makeBoneMatrix(ax, ay, az, sx, syW, sz, sy, 0, cy, sSc, sSc, 1.0);
          addPropDraw(A.get('mecha:socket_strut'), strutMat, flashCol, acc, wZero, castShad, useAlphaPass);
        }
      }

      // Draw visible 3D Industrial Socket Collar / Glowing Mag-Lev Ring right on the Mecha!
      const colMeshKey = sk.type === 'F-MAGLEV' ? 'mecha:socket_maglev'
        : sk.type === 'T-TITAN' ? 'mecha:socket_titan'
        : (sk.type === 'P-STD' || sk.type === 'P-HEAVY') ? 'mecha:socket_p'
        : 'mecha:socket_t';
      const colM = A.get(colMeshKey);
      if (colM) {
        const colMat = sk.type === 'F-MAGLEV'
          ? localPose(tr.x,tr.y+bobY,tr.z,simTime*1.4,tr.scale)
          : skMat;
        const stdCol = sk.type === 'F-MAGLEV' ? [0.76, 0.48, 1.0, 1.1] : sk.type === 'T-TITAN' ? [1.0, 0.36, 0.48, 1.0] : [0.38, 0.94, 0.78, 0.95];
        addPropDraw(colM, colMat, flashCol, stdCol, wZero, sk.type !== 'F-MAGLEV' && castShad, useAlphaPass);
      }

      const bpId = loadout.socketMap?.[sk.id];
      if (!bpId) continue;
      const bp = PARTS.back.find((b) => b.id === bpId);
      if (!bp) continue;

      if (bpId === 'wings') {
        const flyBoost = isFlightActive ? 2.4 : 1.0;
        const flap = Math.sin(simTime * (4.5 + moveNorm * 5.0 + (isFlightActive ? 9.5 : 0))) * (0.14 + moveNorm * 0.14 + (isFlightActive ? 0.24 : 0));
        const wAcc = isFlightActive ? [1.0, 0.82, 0.28, 1.2] : [1.0, 0.62, 0.18, 1.0];
        for (const s of [-1,1]) {
          const mat = localPose(tr.x+s*0.36,tr.y+0.06,tr.z-0.04,s*flap,tr.scale,0,-s*flap*0.33*flyBoost);
          addPropDraw(A.get(s < 0 ? 'mecha:wing_l' : 'mecha:wing_r'),mat,flashCol,wAcc,wZero,castShad,useAlphaPass);
        }
      } else if (bpId === 'heavy_wings') {
        const sweep = isFlightActive ? 0.18 : 0.05;
        const wAcc = isFlightActive ? [0.36, 0.96, 1.0, 1.35] : [0.95, 0.72, 0.24, 1.0];
        for (const s of [-1,1]) {
          const mat = localPose(tr.x+s*0.42,tr.y+0.10,tr.z-0.04,s*sweep,tr.scale,0,-s*sweep*0.4);
          addPropDraw(A.get(s < 0 ? 'mecha:heavy_wing_l' : 'mecha:heavy_wing_r'),mat,flashCol,wAcc,wZero,castShad,useAlphaPass);
        }
      } else if (bpId === 'thruster') {
        const thAcc = isThrusterBoosting ? [0.36, 0.96, 1.0, 1.3] : [1.0, 0.56, 0.18, 0.9];
        addPropDraw(A.get('mecha:back_thruster'), skMat, flashCol, thAcc, wZero, castShad, useAlphaPass);
      } else if (bpId === 'radiator') {
        const fanAcc = isFanSpinningMax ? [0.46, 0.98, 1.0, 1.2] : [0.55, 0.85, 0.96, 0.8];
        addPropDraw(A.get('mecha:back_fan'), skMat, flashCol, fanAcc, wZero, castShad, useAlphaPass);
        const rotorM = A.get('mecha:back_fan_rotor');
        if (rotorM) {
          for (const s of [-1, 1]) {
            const rotorMat = localPose(tr.x+s*0.48*tr.scale,tr.y,tr.z-0.34*tr.scale,0,tr.scale,0,fanAngle*s);
            addPropDraw(rotorM,rotorMat,flashCol,fanAcc,wZero,castShad,useAlphaPass);
          }
        }
      } else if (bpId === 'turret_pod') {
        addPropDraw(A.get('mecha:back_turret_pod'), skMat, flashCol, [0.34, 1.0, 0.72, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'vls_bay') {
        addPropDraw(A.get('mecha:back_vls_bay'), skMat, flashCol, [1.0, 0.34, 0.18, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'tesla_coil') {
        addPropDraw(A.get('mecha:back_tesla_coil'), skMat, flashCol, [0.36, 0.94, 1.0, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'chrono_pack') {
        addPropDraw(A.get('mecha:back_chrono_pack'), skMat, flashCol, [0.68, 0.44, 1.0, 1.0], wZero, castShad, useAlphaPass);
        const ringM = A.get('mecha:back_chrono_ring');
        if (ringM) {
          const ringMat = localPose(tr.x,tr.y+bobY+0.62*tr.scale,tr.z-0.18*tr.scale,0,tr.scale,Math.sin(simTime*2.5)*0.25,simTime*3.2);
          addPropDraw(ringM,ringMat,flashCol,[0.46,0.96,1.0,1.0],wZero,castShad,useAlphaPass);
        }
      } else if (bpId === 'grav_gen') {
        addPropDraw(A.get('mecha:back_grav_gen'), skMat, flashCol, [0.84, 0.36, 1.0, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'cathedral') {
        addPropDraw(A.get('mecha:back_cathedral'), skMat, flashCol, acc, wZero, castShad, useAlphaPass);
      } else if (bpId === 'magnet') {
        addPropDraw(A.get('mecha:back_pod'), skMat, flashCol, [0.42, 1.0, 0.72, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'dronebay') {
        addPropDraw(A.get('mecha:back_dronebay'), skMat, flashCol, [0.38, 0.94, 1.0, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'voidshield') {
        addPropDraw(A.get('mecha:back_voidshield'), skMat, flashCol, [0.78, 0.42, 1.0, 1.0], wZero, castShad, useAlphaPass);
      } else if (bpId === 'maglev_bits') {
        const bitMat = localPose(tr.x,tr.y+bobY+0.12,tr.z,0,tr.scale,Math.sin(simTime*2.1)*0.06);
        addPropDraw(A.get('mecha:maglev_bits'), bitMat, flashCol, [0.36, 0.96, 1.0, 1.2], wZero, castShad, useAlphaPass);
      } else if (bpId === 'maglev_aegis') {
        const aegMat = localPose(tr.x,tr.y+bobY+0.16,tr.z,Math.sin(simTime*1.4)*0.18,tr.scale);
        addPropDraw(A.get('mecha:maglev_aegis'), aegMat, flashCol, [0.48, 0.96, 1.0, 1.2], wZero, castShad, useAlphaPass);
      } else if (bpId === 'maglev_cryo') {
        const cryMat = localPose(tr.x,tr.y+bobY+0.10,tr.z,0,tr.scale,0,Math.sin(simTime*3.0)*0.08);
        addPropDraw(A.get('mecha:maglev_cryo'), cryMat, flashCol, [0.56, 0.98, 1.0, 1.25], wZero, castShad, useAlphaPass);
      } else if (typeof bp.onRender === 'function') {
        bp.onRender({ A, baseMat: skMat, flashCol, acc, wZero, castShad, useAlphaPass, addPropDraw, makeModelMatrix, px: sx, py: syW, pz: sz, yaw: bodyYaw, sc: sSc, simTime });
      } else if (bp.meshId && A.has(bp.meshId)) {
        addPropDraw(A.get(bp.meshId), skMat, flashCol, acc, wZero, castShad, useAlphaPass);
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
          const maxDr = 2 + (getFrame()?.droneCapBonus || 0);
          for (let k = 0; k < maxDr; k++) {
            const a = simTime * 2.4 + (k / maxDr) * Math.PI * 2;
            addPropDraw(drMesh, makeModelMatrix(px + Math.cos(a) * orbitR, py + 2.75 * sc + Math.sin(simTime * 4.5 + k) * (0.22 * sc), pz + Math.sin(a) * orbitR, a * 2, drSc, drSc, drSc), [0.85, 0.88, 0.94, 1], [1.0, 0.28, 0.22, 1], wZero, true, false);
          }
        }
      }
    }

    // 4. Arm Weapons OR Tank-Topology 360-Degree Heavy Main Battle Turret!
    const armMeshId = (wpn) => {
      if (wpn?.meshId) return wpn.meshId;
      if (wpn?.meshArmId) return `mecha:${wpn.meshArmId}`;
      const id = typeof wpn === 'string' ? wpn : wpn?.id;
      return id === 'chainsword' ? 'mecha:arm_chainsword'
        : id === 'laser' ? 'mecha:arm_laser'
        : id === 'missile' ? 'mecha:arm_missile'
        : id === 'gatling' ? 'mecha:arm_gatling'
        : id === 'claw' ? 'mecha:arm_claw'
        : id === 'shield' ? 'mecha:arm_shield'
        : id === 'repair_beam' ? 'mecha:arm_repair'
        : id === 'hydro_cannon' ? 'mecha:arm_hydro'
        : id === 'cryo_spray' ? 'mecha:arm_cryo'
        : 'mecha:arm_cannon';
    };
    if (isTankTopo) {
      const tKick = Math.max(lArmAnim, rArmAnim) > 0 ? Math.sin((Math.max(lArmAnim, rArmAnim) / 0.34) * Math.PI) : 0;
      const relativeYaw = yaw-bodyYaw;
      const turMat = localPose(0,mounts.turretLift,0,relativeYaw);
      addPropDraw(A.get('mecha:tank_turret'), turMat, flashCol, [1.0, 0.72, 0.24, 1.0], wZero, castShad, useAlphaPass);
      const barrelMat = localPose(-Math.sin(relativeYaw)*tKick*0.12,mounts.turretLift,-Math.cos(relativeYaw)*tKick*0.12,relativeYaw);
      addPropDraw(A.get('mecha:tank_barrels'), barrelMat, flashCol, acc, wZero, castShad, useAlphaPass);
    } else if (twoH) {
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
      // Extend the articulated elbows as the transverse grip sweeps across the prow.
      const sweepReach = mounts.form ? Math.abs(Math.sin(swYaw))*1.30 : 0;
      const mat2H = localPose(0,0,mounts.twoHandZ + fwd2H/sc + sweepReach,swYaw,1,swPitch,swRoll);
      if (mounts.form && FIK) {
        const link = A.get('mecha:weapon_link');
        for (const side of [-1,1]) {
          const joint = toTorsoWorld(side*(mounts.armX-0.23),mounts.armY,mounts.armZ);
          const elbow = toTorsoWorld(side*(mounts.armX+0.04),1.53,mounts.frontZ+0.34);
          const gx = side*(is2HChain ? 1.06 : twoH.id === '2h_flamer' ? 0.39 : 0.31);
          const gy = is2HChain ? 1.74 : 1.68, gz = is2HChain ? 0.98 : side < 0 ? 0.44 : 0.90;
          const grip = [0,1,2].map(i => mat2H[12+i]+mat2H[i]*gx+mat2H[4+i]*gy+mat2H[8+i]*gz);
          for (const [a,b] of [[joint,elbow],[elbow,grip]]) {
            const mat = FIK.makeBoneMatrix(...a,...b,sy,0,cy,sc,sc,1);
            addPropDraw(link,mat,flashCol,acc,wZero,castShad,useAlphaPass);
          }
        }
      }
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
        const lMat = localPose(-mounts.armX,mounts.armY,mounts.armZ+lp.fwdOff/sc,lp.aYaw,1,lp.aPitch,lp.aRoll);
        addPropDraw(A.get(armMeshId(LA)), lMat, flashCol, acc, wZero, castShad, useAlphaPass);
        if (LA.id === 'chainsword') drawChainswordBelt(lMat, chainSpin.left, handChan.left.active);
      }
      if (RA) {
        const rp = calcArmPose(RA.id,  1, rKick, handChan.right.active);
        const rMat = localPose(mounts.armX,mounts.armY,mounts.armZ+rp.fwdOff/sc,rp.aYaw,1,rp.aPitch,rp.aRoll);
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

  // Draws Deployed Auto-Sentry Turrets + Parked / Orbital-Dropping / 5s-Meltdown Mecha in 3D world!
  function collectDraws(addPropDraw, makeModelMatrix, vfxMeshes, simTime) {
    // Always render deployed 3D Auto-Sentry Turrets!
    const A = WF.Services?.assets;
    const turM = A?.get?.('mecha:sentry_turret');
    if (turM && activeTurrets.length > 0) {
      for (const tr of activeTurrets) {
        const kick = tr.anim > 0 ? Math.sin((tr.anim / 0.16) * Math.PI) * 0.10 : 0;
        const tMat = makeModelMatrix(tr.x, tr.y, tr.z, tr.yaw, 1.15, 1.15, 1.15, -kick, 0);
        addPropDraw(turM, tMat, [1, 1, 1, 1], [0.34, 1.0, 0.72, 1], [0, 0, simTime, 0], true, false);
        if (vfxMeshes?.ring) {
          addPropDraw(vfxMeshes.ring, makeModelMatrix(tr.x, tr.y + 0.12, tr.z, simTime * 2.5, 1.45, 0.5, 1.45), [0.32, 1.0, 0.70, 0.36], [0.32, 1.0, 0.70, 1], [0, 0, simTime, 0], false, true);
        }
      }
    }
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
        label = `🔥 过热锁死 · 强制散热 ${Math.max(0, overheatTimer).toFixed(1)}s（按 [${(keybinds.core || 'r').toUpperCase()}] 急冷）`;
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

  function normalizePartSlot(slot) {
    if (slot === 'frame') return 'frames';
    if (slot === 'armor') return 'armors';
    if (slot === 'engine') return 'core';
    if (slot === 'chassis') return 'legs';
    return slot;
  }

  function registerPart(slot, partDef) {
    const key = normalizePartSlot(slot);
    if (!PARTS[key] || !partDef || !partDef.id) return false;
    const defCopy = Object.assign({}, partDef);
    if (key === 'back' && !defCopy.plugType) defCopy.plugType = 'T-LIGHT';
    const arr = PARTS[key];
    const idx = arr.findIndex((x) => x.id === defCopy.id);
    if (idx >= 0) arr[idx] = Object.assign({}, arr[idx], defCopy);
    else arr.push(defCopy);
    syncCharacterModifier();
    WF.EventBus?.emit('skills:updated');
    renderUI();
    return true;
  }

  function unregisterPart(slot, id) {
    const key = normalizePartSlot(slot);
    if (!PARTS[key] || !id) return false;
    const idx = PARTS[key].findIndex((x) => x.id === id);
    if (idx < 0) return false;
    PARTS[key].splice(idx, 1);
    if (key === 'legs' && loadout.legs === id) loadout.legs = PARTS.legs[0]?.id || 'dread';
    if (key === 'frames' && loadout.frame === id) {
      loadout.frame = PARTS.frames[1]?.id || PARTS.frames[0]?.id;
      reconcileSocketsToFrame(false);
    }
    if (key === 'armors' && loadout.armor === id) loadout.armor = PARTS.armors[0]?.id || 'naked';
    if (key === 'torso' && (loadout.torso === id || loadout.customTorsoId === id)) {
      loadout.torso = PARTS.torso[0]?.id || 'standard';
      loadout.customTorsoId = null;
    }
    if (key === 'core' && loadout.core === id) loadout.core = PARTS.core[0]?.id || 'plasma';
    if (key === 'back') {
      for (const k of Object.keys(loadout.socketMap || {})) {
        if (loadout.socketMap[k] === id) delete loadout.socketMap[k];
      }
      syncBackList();
    }
    if (key === 'shoulder') {
      if (loadout.lshoulderId === id) loadout.lshoulderId = null;
      if (loadout.rshoulderId === id) loadout.rshoulderId = null;
    }
    if (key === 'arms') {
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
    getFrame,
    getArmor,
    getTelemetry,
    getTorso,
    getBodyMounts,
    getLegHeightOffset,
    getCore,
    getSP,
    getHull,
    restoreSP,
    takeMechaDamage,
    getPropulsion,
    getTacticals,
    getTacticalBayCount,
    getSockets,
    getSocketPart,
    syncBackList,
    reconcileSocketsToFrame,
    isPartUnlocked,
    unlockSalvagePart,
    enterPilotingImmediate,
    setParkedAt,
    getGantryLevel,
    upgradeGantry,
    isSandboxUnlock,
    setSandboxUnlock,
    getActiveTurrets: () => activeTurrets,
    drawAssembledMecha,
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
