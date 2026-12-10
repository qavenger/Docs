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
    back: [
      { id: 'wings',      name: '🪽 炽天使飞翼',   icon: '🪽', slots: 4, mass: 0.9, power: 26, spdBonus: 4.0, desc: '占4槽：低空喷射悬浮；[3]键俯冲喷射烈焰强风！' },
      { id: 'cathedral',  name: '⛪ 圣殿双塔炮',   icon: '⛪', slots: 4, mass: 1.8, power: 62, spdBonus: -0.8, desc: '占4槽：周期+主动 [3]键齐射双联攻城陨石炮！' },
      { id: 'silo',       name: '🎯 八联导弹井',   icon: '🎯', slots: 2, mass: 0.8, power: 44, spdBonus: 0,   desc: '占2槽：自动+[3]键垂直齐射 6 枚追踪爆破导弹！' },
      { id: 'railcannon', name: '💥 肩载轨道炮',   icon: '💥', slots: 2, mass: 0.9, power: 48, spdBonus: 0,   desc: '占2槽：[3]键/蓄力齐射 40m 超高速穿甲电磁炮！' },
      { id: 'voidshield', name: '🛡️ 虚空穹顶盾',   icon: '🛡️', slots: 2, mass: 0.6, power: 15, spdBonus: 0,   desc: '占2槽：常驻护盾气泡，[3]键引爆护盾反震冲击！' },
      { id: 'dronebay',   name: '📡 伺服无人机坞', icon: '📡', slots: 2, mass: 0.5, power: 30, spdBonus: 0,   desc: '占2槽：2 架 3D 伺服蜂环绕自动+[3]键集中电弧！' },
      { id: 'micromis',   name: '🚀 迷你蜂群巢',   icon: '🚀', slots: 1, mass: 0.3, power: 22, spdBonus: 0,   desc: '占1槽：高频自动+[3]键发射微型蜂群追踪飞弹！' },
      { id: 'pdlaser',    name: '🔦 点防激光塔',   icon: '🔦', slots: 1, mass: 0.2, power: 16, spdBonus: 0,   desc: '占1槽：自动链雷点射近身敌人！' },
      { id: 'magnet',     name: '🧲 磁吸采矿阵',   icon: '🧲', slots: 1, mass: 0.3, power: 6,  spdBonus: 0,   desc: '占1槽：拾取半径 +6.0m，[3]键脉冲聚拢 20m 资源！' },
      { id: 'radiator',   name: '💨 热风散热翼',   icon: '💨', slots: 1, mass: 0.2, power: 8,  spdBonus: 1.2, desc: '占1槽：散热+45%，[3]键吹出灼热飓风清热！' },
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
    back: ['wings', 'magnet', 'pdlaser'],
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
  let activeSlot = 0; // 0..5 on the Mecha Cockpit Hotbar
  let backCd = 0;
  let coreCd = 0;
  let torsoCd = 0;
  let torsoActiveId = null;
  let torsoActiveTimer = 0;
  let torsoPulseAcc = 0;
  let stealthAmbushReady = false;
  let sentinelDashBuff = 0;
  let autoFireCd = 1.4;
  let pdCd = 1.1;
  let walkPhase = 0;
  let lastStepHalf = 0;
  let wheelAngle = 0;
  let lArmAnim = 0;
  let rArmAnim = 0;
  // Independent Simultaneous Dual-Arm Channeling State (LMB + RMB can fire/channel at the SAME TIME!)
  const handChan = {
    left:  { acc: 0, dur: 0, active: false },
    right: { acc: 0, dur: 0, active: false },
    both:  { acc: 0, dur: 0, active: false },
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
      // Pivot at hip (0, 0, 0) hanging down to y = -1.24!
      b.addBox(0, -0.32, 0.02, 0.46, 0.56, 0.52, armorL); // Upper thigh armor
      b.addBox(0, -0.58, 0.28, 0.36, 0.24, 0.18, gold);   // Gold knee guard
      b.addBox(0, -0.86, 0.00, 0.50, 0.58, 0.58, steel);  // Heavy greave shin
      b.addBox(0, -1.14, 0.14, 0.58, 0.24, 0.86, dark);   // Stomping armored foot
      b.addBox(0, -1.14, 0.58, 0.48, 0.14, 0.12, gold);   // Toe bumper
      return b.build();
    });
    A.registerFactory('mecha:sent_leg', () => {
      const b = new MB();
      // Reverse-jointed AT-ST / Sentinel strider leg hanging from hip (0,0,0) -> y=-1.30
      b.addLimb([0, 0, 0], [0, -0.52, -0.36], 0.19, 0.15, 6, 0, 0, armorL, dark);
      b.addIcoBlob(0, -0.52, -0.36, 0.18, 0.18, 0.18, gold, 1.0, 0, 0.02, rng); // Reverse knee joint
      b.addLimb([0, -0.52, -0.36], [0, -1.16, 0.18], 0.15, 0.12, 6, 0, 0, steel, dark);
      b.addBox(0, -1.22, 0.22, 0.38, 0.16, 0.62, gold);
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

    // Detailed Arm Weapon Meshes (Origin at shoulder mount, extending along +Z!)
    A.registerFactory('mecha:arm_chainsword', () => {
      const b = new MB();
      b.addBox(0, 0, 0.28, 0.42, 0.46, 0.72, armorL);
      b.addBox(0, 0, 0.66, 0.46, 0.50, 0.12, gold);
      b.addBox(0, -0.02, 1.56, 0.18, 0.38, 1.92, red);
      b.addBox(0, -0.24, 1.56, 0.12, 0.12, 1.86, gold, 0, 0, 2.0); // Glowing saw-chain teeth!
      return b.build();
    });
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
    A.registerFactory('mecha:2h_chainaxe', () => {
      const b = new MB();
      b.addLimb([-1.35, 1.72, 0.95], [1.55, 1.92, 1.68], 0.13, 0.13, 6, 0, 0, gold, dark);
      b.addBox(1.32, 1.96, 1.68, 0.34, 1.28, 1.05, red);
      b.addBox(1.54, 1.96, 1.68, 0.14, 1.32, 1.08, gold, 0, 0, 2.0);
      return b.build();
    });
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
  function getLArm()    { return getTwoHand() || PARTS.arms.find((x) => x.id === loadout.larmId) || PARTS.arms[0]; }
  function getRArm()    { return getTwoHand() || PARTS.arms.find((x) => x.id === loadout.rarmId) || PARTS.arms[1]; }
  function getUsedSlots() {
    return loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.slots || 0), 0);
  }
  function getPickupBonus() {
    return (status === 'piloting' && loadout.back.includes('magnet')) ? 6.0 : 0.0;
  }

  function getTotalMassTons() {
    const L = getLeg(), T = getTorso(), C = getCore(), twoH = getTwoHand();
    const armM = twoH ? twoH.mass : (getLArm().mass + getRArm().mass);
    const backM = loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.mass || 0), 0);
    return L.mass + T.mass + C.mass + armM + backM;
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
      eff.locomotionMode = L.id;
      eff.turnRate  = Math.max(1.2, Math.min(8.5, (8.4 / Math.pow(Math.max(1.0, tons / 2.2), 0.56)) * turnSkillMul));
      if (L.id === 'wheeled') {
        eff.chassisTurnRate = Math.max(3.4, 6.2 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(2.6, 5.2 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(1.8, 3.4 / Math.pow(massFactor, 0.45));
      } else if (L.id === 'tracked') {
        eff.chassisTurnRate = Math.max(1.4, 2.8 / Math.pow(massFactor, 0.45));
        eff.accelRate = Math.max(1.9, 3.8 / Math.pow(massFactor, 0.55));
        eff.decelRate = Math.max(4.5, 7.5 / Math.pow(massFactor, 0.35));
      } else if (L.id === 'hover') {
        eff.chassisTurnRate = 4.6;
        eff.accelRate = Math.max(2.4, 4.8 / Math.pow(massFactor, 0.45));
        eff.decelRate = 1.45;
      } else if (L.id === 'hexapod') {
        eff.chassisTurnRate = 6.5;
        eff.accelRate = Math.max(5.0, 9.2 / Math.pow(massFactor, 0.45));
        eff.decelRate = Math.max(6.5, 11.0 / Math.pow(massFactor, 0.35));
      } else if (L.id === 'sentinel') {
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

    const slots = [
      {
        key: 'LMB', icon: overheated ? '🔥' : (twoH ? twoH.icon : LA.icon),
        name: overheated ? '过热锁定' : (twoH ? '双手轻/蓄' : `左:${LA.name.slice(0, 4)}`),
        col: overheated ? '#ff3b5c' : '#ff852b',
        desc: twoH ? `左键【${twoH.name}】轻击/长按蓄力【${twoH.chargeName}】${ovTag}` : `左键控制左臂【${LA.name}】轻击 / 长按蓄力【${LA.chargeName}】${ovTag}`,
      },
      {
        key: 'RMB', icon: overheated ? '🔥' : (twoH ? '💥' : RA.icon),
        name: overheated ? '过热锁定' : (twoH ? '双手过载' : `右:${RA.name.slice(0, 4)}`),
        col: overheated ? '#ff3b5c' : '#56c2ff',
        desc: twoH ? `右键直接过载释放【${twoH.chargeName}】${ovTag}` : `右键控制右臂【${RA.name}】轻击 / 长按蓄力【${RA.chargeName}】${ovTag}`,
      },
      {
        key: '3', icon: backInfo.icon, name: backInfo.name, col: overheated ? '#ff3b5c' : backInfo.col,
        desc: `按 [3] 立即释放 — ${backInfo.desc}${overheated ? ovTag : (backCd > 0 ? ` (冷却 ${backCd.toFixed(1)}s)` : ' (就绪)')}`,
      },
      {
        key: '4', icon: C.icon, name: overheated ? '急冷泄热!' : C.activeName.slice(0, 5), col: C.col,
        desc: `按 [4] 立即释放 — 核心技【${C.activeName}】(可瞬间打破过热锁死！)${coreCd > 0 ? ` (冷却 ${coreCd.toFixed(1)}s)` : ' (就绪)'}`,
      },
      {
        key: '5', icon: T.skillIcon || '✨', name: torsoActiveTimer > 0 ? `${T.skillName} ${torsoActiveTimer.toFixed(0)}s` : (T.skillName || '躯干技'), col: T.skillCol || '#56f0ff',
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
      skillDescEl.textContent = `🤖 ${T.tier}·${T.skillName}：左/右键并发开火 · [3]背部 · [4]核心 · [5]躯干技 · [6]弹射 ｜ ${cur.icon} ${cur.desc} ｜ ${heatTxt}`;
    }
    return true;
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
    const dx = tx - hero.x, dz = tz - hero.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist, dirZ = dz / dist;
    const aimYaw = Math.atan2(dirX, dirZ);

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

    const armSide = (T.armOff || 1.16) * sc;
    const sx = hero.x + Math.cos(hero.yaw) * sideSign * armSide + dirX * (1.55 * sc);
    const sz = hero.z - Math.sin(hero.yaw) * sideSign * armSide + dirZ * (1.55 * sc);
    const sy = WF.terrainHeight(sx, sz) + 1.88 * sc;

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
      // 🌋 Combat Effect Template #2 — Propagating Fluid Flamethrower Plume (travels outward & expands, NOT an instant laser!)
      const count = isCharged ? 9 : 4;
      for (let k = 0; k < count; k++) {
        const emitPlume = () => {
          const spAng = (Math.random() - 0.5) * (isCharged ? 0.36 : 0.22);
          const ca = Math.cos(spAng), sa = Math.sin(spAng);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          const spd = (isCharged ? 31.0 : 25.0) + Math.random() * 5.0;
          dynamicSkills.push({
            kind: 'flameJet', elemId: 'fire',
            x: sx, y: sy, z: sz,
            vx: bx * spd, vz: bz * spd, dirX: bx, dirZ: bz,
            startRad: 0.75, maxRadius: isCharged ? 4.4 : 3.2,
            drag: 2.25, heat: isCharged ? 10.5 : 8.2,
            dmgScale: dmg * 0.65, impactForce: isCharged ? 14000 : 6500,
            age: 0, maxAge: isCharged ? 0.85 : 0.65, hitTimer: 0, spin: Math.random() * 6.28,
          });
        };
        if (k === 0 || !delayedActions) emitPlume();
        else delayedActions.push({ delay: k * 0.05, fn: emitPlume });
      }
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.58, 0.14, 16, 5.0);
    } else if (wpn.id === 'laser' || wpn.id === '2h_railgun') {
      // 🔦 Arm Laser / ☄️ 2H Railgun — beam length & blast radius scale with Torso size (rangeMul / blastMul)!
      const isRail = wpn.id === '2h_railgun';
      const len = (isRail ? (isCharged ? 52.0 : 42.0) : (isCharged ? 38.0 : 30.0)) * rangeMul;
      const width = (isRail ? (isCharged ? 3.8 : 2.4) : (isCharged ? 1.45 : 0.92)) * Math.min(1.45, blastMul);
      const dur = isRail ? (isCharged ? 0.58 : 0.42) : (isCharged ? 0.38 : 0.26);
      const ex = sx + dirX * len, ez = sz + dirZ * len;
      const rgb = isRail ? [0.64, 0.44, 1.0] : [0.22, 0.96, 1.0];
      dynamicSkills.push({
        kind: isRail ? 'railBeam' : 'laserBeam',
        x: sx, y: sy, z: sz, yaw: aimYaw,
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
      // 🔫 High-RPM Rotary Gatling Minigun — spread tightened by Hexapod, range scaled by Torso!
      const rounds = isCharged ? 18 : 6;
      const gatRange = 32 * rangeMul;
      for (let r = 0; r < rounds; r++) {
        const fireRound = () => {
          const spread = (Math.random() - 0.5) * (isCharged ? 0.22 : 0.11) * spreadMul;
          const ca = Math.cos(spread), sa = Math.sin(spread);
          const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
          const ox = hero.x + Math.cos(hero.yaw) * sideSign * armSide + bx * (1.6 * sc);
          const oz = hero.z - Math.sin(hero.yaw) * sideSign * armSide + bz * (1.6 * sc);
          const oy = WF.terrainHeight(ox, oz) + 1.85 * sc;
          dynamicSkills.push({
            kind: 'wpnProj', projMesh: 'tracer', elemId: 'wind',
            x: ox, y: oy, z: oz,
            vx: bx * 66, vy: 0, vz: bz * 66, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz),
            targetX: ox + bx * gatRange, targetZ: oz + bz * gatRange,
            radius: 2.5 * blastMul, hitRadius: 1.15, strength: 22, dmgScale: dmg * 0.48, heat: 0, frost: 0,
            cKind: 0, enchantId: 0, isCharged, hitIds: new Set(), hitStepTimer: 0,
            age: 0, maxAge: gatRange / 66 + 0.06, spin: 0, rgb: [1.0, 0.92, 0.42],
          });
          _host?.emitBurst?.(ox, oy, oz, 1.0, 0.86, 0.28, 3, 5.0);
        };
        if (r === 0) fireRound();
        else if (delayedActions) delayedActions.push({ delay: r * 0.032, fn: fireRound });
      }
    } else {
      // 🚀 Quad/Octo Guided Missile Pod — blast radius scaled by Tracked & Torso size!
      const mobs = (WF.Monsters?.active || []).filter((m) => m.state !== 'ragdoll' && m.hp > 0 && Math.hypot(m.x - tx, m.z - tz) < 16.0 * rangeMul);
      const directShots = 4;
      for (let k = 0; k < directShots; k++) {
        const fireMissile = () => {
          const lat = ((k % 2 === 0 ? -1 : 1) * (0.45 + (k >= 2 ? 0.25 : 0)));
          const rx = -dirZ, rz = dirX;
          const lockMob = mobs.length > 0 ? mobs[k % mobs.length] : null;
          const tgtX = lockMob ? lockMob.x : (tx + (Math.random() - 0.5) * 3.8);
          const tgtZ = lockMob ? lockMob.z : (tz + (Math.random() - 0.5) * 3.8);
          dynamicSkills.push({
            kind: 'homingMissile', elemId: 'fire',
            x: sx + rx * lat * 0.5, y: sy + (k >= 2 ? 0.35 : -0.15), z: sz + rz * lat * 0.5,
            vx: dirX * 14.0 + rx * lat * 12.0,
            vy: 4.5 + (k % 2) * 2.5,
            vz: dirZ * 14.0 + rz * lat * 12.0,
            ejectDur: 0.11, curSpeed: 16.0, maxSpeed: 42.0 * Math.min(1.25, rangeMul), steerRate: 7.8,
            weavePhase: k * 1.57 + Math.random() * 0.5,
            targetX: tgtX, targetZ: tgtZ, lockMob,
            radius: (isCharged ? 6.2 : 5.2) * blastMul, hitRadius: 1.35, impactForce: 17500 * blastMul, dmgScale: dmg * 0.96,
            hitIds: new Set(), age: 0, maxAge: 2.2 * rangeMul, yaw: aimYaw, pitch: -0.25,
          });
          _host?.emitBurst?.(sx, sy, sz, 0.92, 0.88, 0.82, 6, 4.0);
        };
        if (k === 0 || !delayedActions) fireMissile();
        else delayedActions.push({ delay: k * 0.055, fn: fireMissile });
      }
      if (isCharged) {
        spawnVlsSalvo(4, sx, sy + 0.8 * sc, sz, tx, tz, 4.5, dmg * 1.15, 6.2 * blastMul, 22000 * blastMul, dynamicSkills, delayedActions);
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
    const dx = tx - hero.x, dz = tz - hero.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist, dirZ = dz / dist;
    const aimYaw = Math.atan2(dirX, dirZ);

    const armSide = (T.armOff || 1.16) * sc;
    const sx = hero.x + Math.cos(hero.yaw) * sideSign * armSide + dirX * (1.6 * sc);
    const sz = hero.z - Math.sin(hero.yaw) * sideSign * armSide + dirZ * (1.6 * sc);
    const sy = WF.terrainHeight(sx, sz) + 1.88 * sc;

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
      const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
      const spd = (27.0 + Math.random() * 5.0) * rangeMul;
      dynamicSkills.push({
        kind: 'flameJet', elemId: 'fire',
        x: sx, y: sy, z: sz,
        vx: bx * spd, vz: bz * spd, dirX: bx, dirZ: bz,
        startRad: 0.72 * Math.min(1.4, sc * 0.75), maxRadius: 3.7 * blastMul, drag: 2.20, heat: 9.2,
        dmgScale: tickDmg * 0.95, impactForce: 6200 * blastMul,
        age: 0, maxAge: 0.74 * Math.min(1.3, rangeMul), hitTimer: 0, spin: Math.random() * 6.28,
      });
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.58, 0.14, 6, 5.0);
      addCamShake?.(0.06);
    } else if (wpn.id === 'chainsword' || wpn.id === '2h_chainaxe') {
      const is2H = wpn.id === '2h_chainaxe';
      const rad = (is2H ? 11.2 : 8.4) * Math.min(1.65, 0.72 + sc * 0.28) * Math.min(1.3, rangeMul);
      const cosHalf = is2H ? -1.1 : 0.15;
      WF.DataChannel.pushAttack(hero.x, hero.z, rad, dirX, dirZ, cosHalf, tickDmg * 3.0, is2H ? 1 : 0);
      WF.Services.combat.onPlayerAttack({ x: hero.x, z: hero.z, dirX, dirZ, radius: rad, cosHalf, dmg: tickDmg * 1.35, attackType: is2H ? 'fire' : 'wind', enchantId: is2H ? 1 : 0, isCharged: false, impactForce: is2H ? 18000 : 10000 });
      WF.Services.physics.applyImpulse(hero.x + dirX * 3.0, hero.z + dirZ * 3.0, rad * 0.85, is2H ? 18000 : 9500, 0.35, 'radial');
      dynamicSkills.push({ kind: 'slash', x: hero.x, z: hero.z, baseYaw: aimYaw, arcRad: is2H ? Math.PI * 2 : 2.7, radius: rad * 0.92, swingSign: Math.random() < 0.5 ? 1 : -1, age: 0, maxAge: 0.16, rgb: is2H ? [1.0, 0.36, 0.10] : [1.0, 0.68, 0.22] });
      _host?.emitBurst?.(sx + dirX * 2.4, sy - 0.3, sz + dirZ * 2.4, 1.0, 0.72, 0.22, 10, 5.0);
      addCamShake?.(0.09);
    } else if (wpn.id === 'gatling') {
      const spread = (Math.random() - 0.5) * 0.15 * spreadMul;
      const ca = Math.cos(spread), sa = Math.sin(spread);
      const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
      const gLen = 34 * rangeMul;
      dynamicSkills.push({
        kind: 'wpnProj', projMesh: 'tracer', elemId: 'wind',
        x: sx, y: sy, z: sz, vx: bx * 68, vy: 0, vz: bz * 68, dirX: bx, dirZ: bz, yaw: Math.atan2(bx, bz),
        targetX: sx + bx * gLen, targetZ: sz + bz * gLen,
        radius: 2.4 * blastMul, hitRadius: 1.2, strength: 18, dmgScale: tickDmg * 0.68, heat: 0, frost: 0,
        cKind: 0, enchantId: 0, isCharged: false, hitIds: new Set(), hitStepTimer: 0,
        age: 0, maxAge: gLen / 68 + 0.05, spin: 0, rgb: [1.0, 0.94, 0.44],
      });
      _host?.emitBurst?.(sx, sy, sz, 1.0, 0.86, 0.30, 3, 5.0);
      addCamShake?.(0.05);
    } else if (wpn.id === 'laser') {
      const len = 35.0 * rangeMul, width = 1.12 * Math.min(1.4, blastMul);
      const ex = sx + dirX * len, ez = sz + dirZ * len;
      dynamicSkills.push({ kind: 'laserBeam', x: sx, y: sy, z: sz, yaw: aimYaw, length: len, width, age: 0, maxAge: 0.16, rgb: [0.22, 0.96, 1.0] });
      WF.Services.combat.checkProjectileSegment({ x0: sx, z0: sz, x1: ex, z1: ez, hitRadius: 1.5, dirX, dirZ, dmg: tickDmg * 1.45, attackType: 'fire', enchantId: 1, isCharged: false, piercing: true, hitIds: new Set() });
      for (let s = 1; s <= 3; s++) {
        const bx = sx + dirX * ((len / 3) * s), bz = sz + dirZ * ((len / 3) * s);
        WF.DataChannel.pushAttack(bx, bz, 2.4 * blastMul, dirX, dirZ, -1.1, tickDmg * 1.2, 1);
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

  // Dual-Trigger API: hand = 'left' (LMB) | 'right' (RMB), supports BOTH Light Tap & Hold-to-Charge!
  function fireHand(hand, tx, tz, isCharged, chargeRatio, actCtx) {
    if (status !== 'piloting') return false;
    const twoH = getTwoHand();
    if (twoH) {
      fireArmWeapon(twoH, 0, tx, tz, isCharged || hand === 'right', hand === 'right' ? Math.max(chargeRatio, 0.75) : chargeRatio, actCtx);
    } else if (hand === 'left') {
      fireArmWeapon(getLArm(), -1, tx, tz, isCharged, chargeRatio, actCtx);
    } else {
      fireArmWeapon(getRArm(),  1, tx, tz, isCharged, chargeRatio, actCtx);
    }
    if (isCharged && loadout.back.includes('railcannon')) {
      const { hero, dynamicSkills } = actCtx;
      const sc = getTorso().scaleMul || 1.44;
      const dx = tx - hero.x, dz = tz - hero.z, dl = Math.hypot(dx, dz) || 1;
      const dirX = dx / dl, dirZ = dz / dl;
      dynamicSkills.push({ kind: 'railBeam', x: hero.x + dirX * (1.2 * sc), y: WF.terrainHeight(hero.x, hero.z) + 2.65 * sc, z: hero.z + dirZ * (1.2 * sc), yaw: Math.atan2(dirX, dirZ), length: 44.0, width: 2.4, ringCount: 7, age: 0, maxAge: 0.44, rgb: [0.46, 0.94, 1.0] });
      WF.Services.combat.checkProjectileSegment({ x0: hero.x, z0: hero.z, x1: hero.x + dirX * 44, z1: hero.z + dirZ * 44, hitRadius: 1.5, dirX, dirZ, dmg: 3.4, attackType: 'lightning', enchantId: 5, isCharged: true, piercing: true, hitIds: new Set() });
    }
    return true;
  }

  function getChargeHudInfo(button) {
    const twoH = getTwoHand();
    const wpn = twoH || (button === 2 ? getRArm() : getLArm());
    const sideLbl = twoH ? '双手重器' : (button === 2 ? '右臂(RMB)' : '左臂(LMB)');
    return { sideLbl, wpn };
  }

  function fireBackHardpointsActive(tx, tz, actCtx) {
    if (rejectOverheated()) return;
    if (loadout.back.length === 0) {
      _host?.showToast?.('背部未装配附件，请打开 🤖机甲 安装背部组件！');
      return;
    }
    if (backCd > 0) {
      _host?.showToast?.(`背部武器装填中 (${backCd.toFixed(1)}s)`);
      return;
    }
    backCd = 2.6;
    const { hero, dynamicSkills, triggerChainLightning, addCamShake } = actCtx;
    const dx = tx - hero.x, dz = tz - hero.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist, dirZ = dz / dist;
    hero.yaw = Math.atan2(dirX, dirZ);

    // Activate EVERY single equipped Back Hardpoint!
    if (loadout.back.includes('wings')) {
      hero.dashDirX = dirX; hero.dashDirZ = dirZ; hero.dashTimer = 0.44;
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'fire', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 12.0, strength: 64, heat: 5.5, frost: 0, snow: 0,
        falloff: 0.72, cKind: 1, age: 0, maxAge: 0.55, rgb: [1.0, 0.62, 0.18],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 12.0, 22000, 0.6, 'radial');
    }
    if (loadout.back.includes('cathedral')) {
      // 🛰️ Combat Effect Template #4 — Orbital Strike Designator Beacon (0.62s lock -> 48kN Orbital Plasma Strike!)
      for (let k = -1; k <= 1; k += 2) {
        dynamicSkills.push({
          kind: 'orbitalBeacon', x: tx + k * 4.2, z: tz + (k > 0 ? 1.5 : -1.5),
          radius: 9.5, impactForce: 48000, dmgScale: 4.8,
          age: 0, maxAge: 0.62, rgb: [1.0, 0.68, 0.22],
        });
      }
    }
    if (loadout.back.includes('silo') || loadout.back.includes('micromis')) {
      // 🚀 Combat Effect Template #1 — VLS Vertical Launch System! Launches UP from back Silo -> apex pitch-over -> guided dive!
      const cnt = loadout.back.includes('silo') ? 8 : 3;
      const siloY = WF.terrainHeight(hero.x, hero.z) + 3.8;
      spawnVlsSalvo(cnt, hero.x, siloY, hero.z, tx, tz, 4.8, loadout.back.includes('silo') ? 2.2 : 1.5, 5.8, 19000, dynamicSkills, actCtx.delayedActions);
    }
    if (loadout.back.includes('railcannon')) {
      const sc = getTorso().scaleMul || 1.44;
      const ex = hero.x + dirX * 46.0, ez = hero.z + dirZ * 46.0;
      dynamicSkills.push({
        kind: 'railBeam', x: hero.x + dirX * (1.2 * sc), y: WF.terrainHeight(hero.x, hero.z) + 2.65 * sc, z: hero.z + dirZ * (1.2 * sc),
        yaw: Math.atan2(dirX, dirZ), length: 46.0, width: 2.8, ringCount: 8, age: 0, maxAge: 0.48, rgb: [0.46, 0.94, 1.0],
      });
      WF.Services.combat.checkProjectileSegment({ x0: hero.x, z0: hero.z, x1: ex, z1: ez, hitRadius: 1.8, dirX, dirZ, dmg: 3.6, attackType: 'lightning', enchantId: 5, isCharged: true, piercing: true, hitIds: new Set() });
    }
    if (loadout.back.includes('voidshield')) {
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'lightning', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.5, maxRadius: 12.5, strength: 46, heat: 0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 4, age: 0, maxAge: 0.55, rgb: [0.76, 0.42, 1.0],
      });
      WF.Services.physics.applyImpulse(hero.x, hero.z, 12.5, 26000, 0.55, 'radial');
    }
    if (loadout.back.includes('dronebay') || loadout.back.includes('pdlaser')) {
      triggerChainLightning?.(hero.x, hero.z, 16.0, 2.2, 5, true);
    }
    if (loadout.back.includes('magnet')) {
      WF.Services.physics.applyImpulse(hero.x, hero.z, 22.0, 28000, 0.25, 'pull');
      dynamicSkills.push({
        kind: 'gravityWell', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 18.0, impactForce: 20000, strength: -42, heat: 0, frost: 0, snow: 0,
        falloff: 0.75, cKind: 0, age: 0, maxAge: 1.1, rgb: [0.36, 1.0, 0.72],
      });
    }
    if (loadout.back.includes('radiator')) {
      heat = Math.max(0, heat - 55);
      dynamicSkills.push({
        kind: 'shockwave', elemId: 'wind', x: hero.x, z: hero.z, vx: 0, vz: 0,
        radius: 1.2, maxRadius: 11.0, strength: 58, heat: 2.0, frost: 0, snow: 0,
        falloff: 0.72, cKind: 0, age: 0, maxAge: 0.5, rgb: [0.85, 0.96, 1.0],
      });
    }
    addCamShake?.(0.22);
    _host?.showToast?.(`🎯 背部全挂件齐射触发！`);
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
    torsoActiveId = sk;
    torsoActiveTimer = T.skillDur || 5.0;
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

  function handleAttack(tx, tz, isCharged, chargeRatio, actCtx) {
    if (status !== 'piloting') return false;
    const twoH = getTwoHand();
    if (twoH) {
      fireArmWeapon(twoH, 0, tx, tz, isCharged, chargeRatio, actCtx);
    } else {
      fireArmWeapon(getLArm(), -1, tx, tz, isCharged, chargeRatio, actCtx);
      fireArmWeapon(getRArm(),  1, tx, tz, isCharged, chargeRatio, actCtx);
    }
    return true;
  }

  // ===================== Simulation Update (Orbital Drop, Meltdown Countdown, Back Auto-Fire, Animations) =====================
  function update(dt, ctx) {
    if (ejectBoostTimer > 0) {
      ejectBoostTimer = Math.max(0, ejectBoostTimer - dt);
      if (ejectBoostTimer === 0) syncCharacterModifier();
    }
    if (backCd > 0) backCd = Math.max(0, backCd - dt);
    if (coreCd > 0) coreCd = Math.max(0, coreCd - dt);
    if (torsoCd > 0) torsoCd = Math.max(0, torsoCd - dt);
    if (overheatWarnCd > 0) overheatWarnCd = Math.max(0, overheatWarnCd - dt);
    if (sentinelDashBuff > 0) sentinelDashBuff = Math.max(0, sentinelDashBuff - dt);
    if (lArmAnim > 0) lArmAnim = Math.max(0, lArmAnim - dt);
    if (rArmAnim > 0) rArmAnim = Math.max(0, rArmAnim - dt);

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
    if (hSpd > 0.35) {
      const strideRate = (2.8 + hSpd * 0.56) / Math.pow(sc / 1.35, 0.45);
      walkPhase += dt * Math.min(12.0, strideRate);
      // Signed wheel rotation: spins forward when driving forward, backward when reversing!
      const fwdSign = (hero.chassisFwdSpeed || 0) < -0.1 ? -1 : 1;
      wheelAngle += dt * fwdSign * (hSpd * 2.15 / Math.max(0.9, sc * 0.72));

      if (L.id === 'dread' || L.id === 'sentinel' || L.id === 'hexapod') {
        const halfIdx = Math.floor(walkPhase / Math.PI);
        if (halfIdx !== lastStepHalf) {
          lastStepHalf = halfIdx;
          const tons = getTotalMassTons();
          if (tons >= 3.0) {
            const stompShake = Math.min(0.20, (tons - 2.2) * 0.014 * Math.min(1.0, hSpd / 5.0));
            _host?.addCamShake?.(stompShake);
            const side = (halfIdx % 2 === 0 ? -1 : 1) * 0.65 * sc;
            const fx = hero.x + Math.cos(chYaw) * side;
            const fz = hero.z - Math.sin(chYaw) * side;
            _host?.emitBurst?.(fx, WF.terrainHeight(fx, fz) + 0.35, fz, 0.76, 0.68, 0.54, tons >= 9 ? 14 : 6, 4.0);
            if (tons >= 8.0) {
              WF.DataChannel.pushAttack(fx, fz, 2.2 * sc, Math.sin(chYaw), Math.cos(chYaw), -1.1, 1.8, 0);
            }
          }
        }
      } else if (L.id === 'wheeled') {
        // 🏎️ Wheeled 6x6 Drift Dust/Sparks + High-Speed Ramming Impact!
        if ((hero.driftSlip || 0) > 2.2 && Math.random() < 0.75) {
          const rx = hero.x - Math.sin(chYaw) * 0.9 * sc;
          const rz = hero.z - Math.cos(chYaw) * 0.9 * sc;
          _host?.emitBurst?.(rx, WF.terrainHeight(rx, rz) + 0.25, rz, 0.88, 0.76, 0.52, 4, 4.0);
        }
        if (hSpd > 11.5 && Math.random() < 0.35) {
          const ramX = hero.x + Math.sin(chYaw) * 1.45 * sc;
          const ramZ = hero.z + Math.cos(chYaw) * 1.45 * sc;
          WF.Services.physics.applyImpulse(ramX, ramZ, 2.6 * sc, 11000, 0.45, 'radial');
          WF.DataChannel.pushAttack(ramX, ramZ, 2.0 * sc, Math.sin(chYaw), Math.cos(chYaw), 0.3, 1.2, 0);
        }
      } else if (L.id === 'tracked') {
        // 🚜 Tracked Tank Twin-Tread Dust Plumes + Under-Tread Crushing!
        if (Math.random() < 0.55) {
          const side = (Math.random() < 0.5 ? -1 : 1) * 1.05 * sc;
          const txp = hero.x + Math.cos(chYaw) * side - Math.sin(chYaw) * 0.8 * sc;
          const tzp = hero.z - Math.sin(chYaw) * side - Math.cos(chYaw) * 0.8 * sc;
          _host?.emitBurst?.(txp, WF.terrainHeight(txp, tzp) + 0.22, tzp, 0.68, 0.60, 0.46, 3, 3.5);
        }
        if (Math.random() < 0.30) {
          WF.DataChannel.pushAttack(hero.x, hero.z, 2.1 * sc, Math.sin(chYaw), Math.cos(chYaw), -1.1, 1.6, 0);
        }
      } else if (L.id === 'hover') {
        // 🛸 Hover Anti-Grav Cyan Repulsor Plume Trail!
        if (Math.random() < 0.65) {
          _host?.emitBurst?.(hero.x, WF.terrainHeight(hero.x, hero.z) + 0.45, hero.z, 0.38, 0.92, 1.0, 2, 3.5);
        }
      }
    } else if (L.id === 'tracked' && hero.isPivoting && Math.random() < 0.55) {
      // Neutral-steer pivoting in place churns up twin-tread dirt clouds!
      const side = (Math.random() < 0.5 ? -1 : 1) * 1.05 * sc;
      const txp = hero.x + Math.cos(chYaw) * side;
      const tzp = hero.z - Math.sin(chYaw) * side;
      _host?.emitBurst?.(txp, WF.terrainHeight(txp, tzp) + 0.22, tzp, 0.66, 0.58, 0.44, 3, 3.5);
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

    // Autonomous Back Missile Silo / Micro-Missiles / Cathedral Mortars
    const hasHeavyAuto = loadout.back.includes('silo') || loadout.back.includes('cathedral') || loadout.back.includes('micromis');
    if (hasHeavyAuto && WF.Monsters?.active?.length > 0) {
      autoFireCd -= dt;
      if (autoFireCd <= 0) {
        autoFireCd = loadout.back.includes('micromis') ? 2.0 : 3.2;
        let nearest = null, bestD = 22.0;
        for (const m of WF.Monsters.active) {
          if (m.state === 'ragdoll') continue;
          const d = Math.hypot(m.x - hero.x, m.z - hero.z);
          if (d < bestD) { bestD = d; nearest = m; }
        }
        if (nearest) {
          const siloY = WF.terrainHeight(hero.x, hero.z) + 2.85 * sc;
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

    // Distinct Point-Defense Crimson Pulse Laser (pulseBeam) & Servo-Drone Beam Support!
    if ((loadout.back.includes('pdlaser') || loadout.back.includes('dronebay')) && WF.Monsters?.active?.length > 0) {
      pdCd -= dt;
      if (pdCd <= 0) {
        pdCd = loadout.back.includes('pdlaser') ? 0.85 : 1.35;
        const maxT = loadout.back.includes('dronebay') ? 2 : 1;
        const hits = WF.Monsters?.findChainTargets?.(hero.x, hero.z, 15.5, maxT) || [];
        const turY = WF.terrainHeight(hero.x, hero.z) + 2.85 * sc;
        for (const m of hits) {
          _host?.spawnDynamicVfx?.({
            kind: 'pulseBeam',
            ax: hero.x, ay: turY, az: hero.z,
            bx: m.x, by: m.y + m.scale * 1.0, bz: m.z,
            x: m.x, z: m.z, thickness: 0.24, age: 0, maxAge: 0.22, rgb: [1.0, 0.22, 0.44],
          });
          WF.Monsters?.shockMonsterDirect?.(m, loadout.back.includes('dronebay') ? 38 : 28, hero.x, hero.z, 0.4, 850);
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
    const hoverOff = (status === 'dropping') ? 0
      : (L.id === 'hover' || loadout.back.includes('wings')) ? ((0.36 + Math.sin(simTime * 4.2) * 0.14) * Math.min(1.5, sc * 0.72))
      : (L.id === 'wheeled' || L.id === 'tracked') ? 0
      : (Math.abs(Math.sin(walkPhase)) * 0.09 * sc * moveNorm);
    const isPilotRender = status === 'piloting' && !isMeltdown;
    const isStealthNow = isPilotRender && torsoActiveId === 'stealth' && torsoActiveTimer > 0;
    const isOvNow = isPilotRender && overheated;
    const heatFrac = isPilotRender ? Math.min(1.0, heat / Math.max(1, getMaxHeat())) : 0;
    const ovPulse = isOvNow ? (0.5 + 0.5 * Math.sin(simTime * 18.0)) : 0;
    const shudderAmt = isMeltdown ? 0.16 : isOvNow ? 0.055 : 0;
    const shudderX = shudderAmt > 0 ? Math.sin(simTime * 68) * shudderAmt * sc : 0;
    const shudderZ = shudderAmt > 0 ? Math.cos(simTime * 74) * shudderAmt * sc : 0;
    const px = mx + shudderX, py = my + hoverOff, pz = mz + shudderZ;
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
    // Combine true physical momentum leaning (pitchLean/rollLean from acceleration & turning!) with stride sway!
    const torsoPitch = pitchLean + (isMeltdown ? Math.sin(simTime * 35) * 0.08 : 0);
    const torsoRoll  = rollLean + (L.id === 'wheeled' || L.id === 'tracked' ? 0 : Math.sin(walkPhase) * 0.055 * moveNorm);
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

    // 1. Independent Split-Hull Articulated Locomotion Chassis (oriented by chYaw, independent of upper turret yaw!)
    if (L.id === 'dread' || L.id === 'sentinel') {
      const legM = A.get(L.id === 'dread' ? 'mecha:dread_leg' : 'mecha:sent_leg');
      addPropDraw(A.get('mecha:hip_pelvis'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc), flashCol, acc, wZero, true, false);
      const stride = Math.sin(walkPhase) * (L.id === 'sentinel' ? 0.68 : 0.46) * moveNorm;
      const lxOff = (L.id === 'dread' ? 0.56 : 0.48) * sc;
      const hipY = py + (L.id === 'dread' ? 1.24 : 1.30) * sc;
      addPropDraw(legM, makeModelMatrix(px - chCy * lxOff, hipY, pz + chSy * lxOff, chYaw, sc, sc, sc,  stride, 0), flashCol, acc, wZero, true, false);
      addPropDraw(legM, makeModelMatrix(px + chCy * lxOff, hipY, pz - chSy * lxOff, chYaw, sc, sc, sc, -stride, 0), flashCol, acc, wZero, true, false);
    } else if (L.id === 'hexapod') {
      addPropDraw(A.get('mecha:spider_hub'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc), flashCol, acc, wZero, true, false);
      const sLegM = A.get('mecha:spider_leg');
      const zOffs = [-0.54, 0.0, 0.54];
      for (let li = 0; li < 3; li++) {
        const zf = zOffs[li] * sc;
        const triL = Math.sin(walkPhase * 1.45 + (li % 2 === 0 ? 0 : Math.PI)) * moveNorm;
        const triR = -triL;
        const lx = px + chSy * zf, lz = pz + chCy * zf;
        const side = 0.72 * sc;
        addPropDraw(sLegM, makeModelMatrix(lx + chCy * side, py + 0.96 * sc, lz - chSy * side, chYaw + zOffs[li] * 0.5 + triR * 0.28, sc, sc, sc, 0, triR * 0.25), flashCol, acc, wZero, true, false);
        addPropDraw(sLegM, makeModelMatrix(lx - chCy * side, py + 0.96 * sc, lz + chSy * side, chYaw + Math.PI - zOffs[li] * 0.5 - triL * 0.28, sc, sc, sc, 0, -triL * 0.25), flashCol, acc, wZero, true, false);
      }
    } else if (L.id === 'wheeled') {
      // 🏎️ 6×6 Armored Buggy Hull oriented by chYaw + Front 2 Wheels visibly steer left/right by steerAngle!
      addPropDraw(A.get('mecha:wheeled_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.35, rollLean * 0.55), flashCol, acc, wZero, true, false);
      const wM = A.get('mecha:wheel');
      for (const sx of [-0.94, 0.94]) {
        for (const sz of [-0.82, 0.0, 0.82]) {
          const wx = px + chCy * (sx * sc) + chSy * (sz * sc);
          const wz = pz - chSy * (sx * sc) + chCy * (sz * sc);
          const wYaw = sz > 0.5 ? (chYaw + steerAngle) : chYaw;
          addPropDraw(wM, makeModelMatrix(wx, py + 0.48 * sc, wz, wYaw, sc, sc, sc, wheelAngle, 0), flashCol, acc, wZero, true, false);
        }
      }
    } else if (L.id === 'tracked') {
      // 🚜 Heavy Siege Tank Lower Hull completely decoupled from Upper Turret!
      addPropDraw(A.get('mecha:tracked_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.25, 0), flashCol, acc, wZero, true, false);
    } else {
      // 🛸 Anti-Grav Hover Skirt banks dramatically into turns & strafes!
      addPropDraw(A.get('mecha:hover_hull'), makeModelMatrix(px, py, pz, chYaw, sc, sc, sc, pitchLean * 0.85, rollLean * 0.95), flashCol, acc, wZero, true, false);
    }

    // 2. Layered Warhammer Torso Carapace (respects Stealth alpha transparency!)
    addPropDraw(A.get(`mecha:torso_${loadout.torso}`) || A.get('mecha:torso_standard'), baseMat, flashCol, acc, wZero, castShad, useAlphaPass);

    // 3. Back Hardpoint Attachments (Articulated Flapping Wings, Cathedral Spires, Silos, Railcannon, Shield Bubble, Drones!)
    if (loadout.back.includes('wings')) {
      const flap = Math.sin(simTime * (4.5 + moveNorm * 6.0)) * (0.14 + moveNorm * 0.18);
      const wy = py + 2.02 * sc;
      const bx = px - sy * (0.58 * sc), bz = pz - cy * (0.58 * sc);
      addPropDraw(A.get('mecha:wing_l'), makeModelMatrix(bx - cy * (0.45 * sc), wy, bz + sy * (0.45 * sc), yaw - flap, sc, sc, sc, 0,  flap * 0.6), flashCol, [1.0, 0.68, 0.22, 1], wZero, true, false);
      addPropDraw(A.get('mecha:wing_r'), makeModelMatrix(bx + cy * (0.45 * sc), wy, bz - sy * (0.45 * sc), yaw + flap, sc, sc, sc, 0, -flap * 0.6), flashCol, [1.0, 0.68, 0.22, 1], wZero, true, false);
    }
    if (loadout.back.includes('cathedral'))  addPropDraw(A.get('mecha:back_cathedral'), baseMat, flashCol, acc, wZero, true, false);
    if (loadout.back.includes('silo'))       addPropDraw(A.get('mecha:back_silo'), baseMat, flashCol, [1.0, 0.35, 0.20, 1], wZero, true, false);
    if (loadout.back.includes('railcannon')) addPropDraw(A.get('mecha:back_railcannon'), baseMat, flashCol, [0.46, 0.94, 1.0, 1], wZero, true, false);
    if (loadout.back.some((id) => id === 'magnet' || id === 'pdlaser' || id === 'micromis' || id === 'radiator')) {
      addPropDraw(A.get('mecha:back_pod'), baseMat, flashCol, [0.42, 1.0, 0.72, 1], wZero, true, false);
    }
    if (loadout.back.includes('voidshield') && vfxMeshes?.ring) {
      addPropDraw(vfxMeshes.ring, makeModelMatrix(px, my + 1.45, pz, simTime * 2.2, 2.75, 2.3, 2.75), [0.74, 0.38, 1.0, 0.32], [0.88, 0.56, 1.0, 1], wZero, false, true);
    }
    if (loadout.back.includes('dronebay')) {
      const drMesh = A.get('res:scrap');
      if (drMesh) {
        for (let k = 0; k < 2; k++) {
          const a = simTime * 2.6 + k * Math.PI;
          addPropDraw(drMesh, makeModelMatrix(px + Math.cos(a) * 2.8, py + 3.0 + Math.sin(simTime * 5 + k) * 0.22, pz + Math.sin(a) * 2.8, a * 2, 0.95, 0.95, 0.95), [0.85, 0.88, 0.94, 1], [1.0, 0.28, 0.22, 1], wZero, true, false);
        }
      }
    }

    // 4. Arm Weapons with Level Horizontal Chainsaw Grinding & Independent Recoil / Slash Animation!
    // NOTE: Positive rotX pitches +Z DOWN into ground, so Chainswords stay LEVEL (pitch ≈ -0.06) and sweep horizontally!
    const armMeshId = (id) => id === 'chainsword' ? 'mecha:arm_chainsword' : id === 'laser' ? 'mecha:arm_laser' : id === 'missile' ? 'mecha:arm_missile' : id === 'gatling' ? 'mecha:arm_gatling' : id === 'claw' ? 'mecha:arm_claw' : id === 'shield' ? 'mecha:arm_shield' : 'mecha:arm_cannon';
    if (twoH) {
      const sw = Math.max(lArmAnim, rArmAnim);
      const is2HChain = twoH.id === '2h_chainaxe';
      const is2HChan = handChan.both.active;
      const swYaw = is2HChain
        ? (is2HChan ? Math.sin(simTime * 11.5) * 0.68 : (sw > 0 ? Math.sin((sw / 0.34) * Math.PI) * 1.15 : 0))
        : 0;
      const swPitch = is2HChain ? -0.05 : (sw > 0 ? -Math.sin((sw / 0.34) * Math.PI) * 0.18 : 0);
      const swRoll = (is2HChain && is2HChan) ? Math.sin(simTime * 54.0) * 0.06 : 0;
      addPropDraw(A.get(`mecha:${twoH.id}`), makeModelMatrix(px, py, pz, yaw + swYaw, sc, sc, sc, swPitch, swRoll), flashCol, acc, wZero, true, false);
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
            return {
              aYaw: Math.sin(simTime * 12.5) * 0.52 * sideSign,
              aPitch: -0.06,
              aRoll: Math.sin(simTime * 58.0) * 0.055 + 0.18 * sideSign,
              fwdOff: (0.14 + Math.sin(simTime * 22.0) * 0.12) * sc,
            };
          }
          return {
            aYaw: (kick > 0 ? (-0.75 + kick * 1.50) * sideSign : 0),
            aPitch: -0.06 + walkSw * 0.5,
            aRoll: kick * 0.38 * sideSign,
            fwdOff: kick * 0.25 * sc,
          };
        }
        if (wpnId === 'claw') {
          return { aYaw: kick * 0.35 * sideSign, aPitch: -0.08 + kick * 0.28 + walkSw, aRoll: 0, fwdOff: kick * 0.32 * sc };
        }
        const revRoll = (wpnId === 'gatling' && (isChan || kick > 0)) ? (simTime * 48.0) : 0;
        return { aYaw: 0, aPitch: -kick * 0.22 + walkSw * 0.55, aRoll: revRoll, fwdOff: -kick * 0.16 * sc };
      };

      const lp = calcArmPose(LA.id, -1, lKick, handChan.left.active);
      const rp = calcArmPose(RA.id,  1, rKick, handChan.right.active);
      addPropDraw(A.get(armMeshId(LA.id)), makeModelMatrix(lx + sy * lp.fwdOff, armY, lz + cy * lp.fwdOff, yaw + lp.aYaw, sc, sc, sc, lp.aPitch, lp.aRoll), flashCol, acc, wZero, true, false);
      addPropDraw(A.get(armMeshId(RA.id)), makeModelMatrix(rx + sy * rp.fwdOff, armY, rz + cy * rp.fwdOff, yaw + rp.aYaw, sc, sc, sc, rp.aPitch, rp.aRoll), flashCol, acc, wZero, true, false);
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

  // ===================== Modular Mecha Assembly UI (#win-mecha, Top Menu: 🤖 机甲) =====================
  function injectUI(host) {
    if (document.getElementById('win-mecha')) return;
    const win = document.createElement('section');
    win.className = 'console-win hidden';
    win.id = 'win-mecha';
    win.style.cssText = 'position:fixed;top:calc(52px + env(safe-area-inset-top));right:12px;width:min(94vw,430px);z-index:42;';
    win.innerHTML = `
      <div class="win-head" data-win-head="win-mecha">
        <span class="win-title">🤖 玩家定制机甲装配与空投 (热键 M)</span>
        <div class="win-actions">
          <button class="win-btn close" data-win-hide="win-mecha" title="关闭">×</button>
        </div>
      </div>
      <div class="win-body" style="max-height:calc(100vh - 155px);overflow-y:auto;gap:7px;">
        <div class="btn-grid-3">
          <button class="btn fire" id="btn-mecha-drop" style="font-size:11px;padding:6px 4px;">🚀 呼叫空投</button>
          <button class="btn active" id="btn-mecha-board" style="font-size:11px;padding:6px 4px;">🤖 登机/脱机 (M)</button>
          <button class="btn danger" id="btn-mecha-eject" style="font-size:11px;padding:6px 4px;">☢️ 弹射(5s爆)</button>
        </div>
        <div id="mecha-live-summary" class="sub-card" style="font-size:11px;gap:4px;"></div>
        <div class="sub-card" style="gap:5px;">
          <div style="font-size:11px;font-weight:700;color:#ffe4a8;">1. 底盘下肢 (6种：含轮式/履带/悬浮)</div>
          <div id="mc-legs" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
          <div style="font-size:11px;font-weight:700;color:#ffe4a8;margin-top:2px;">2. 躯干构型 (决定背部挂点数 N)</div>
          <div id="mc-torso" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
          <div style="font-size:11px;font-weight:700;color:#ffe4a8;margin-top:2px;">3. 动力炉核心 (决定 [4] 槽主动核心技)</div>
          <div id="mc-core" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">
            <span style="font-size:11px;font-weight:700;color:#ffe4a8;">4. 背部多槽附件 ([3] 槽齐射 + 自动辅助)</span>
            <span id="mc-slot-lbl" style="font-size:10.5px;color:#7df2b0;font-weight:700;">0/4 槽</span>
          </div>
          <div id="mc-back" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
          <div style="font-size:11px;font-weight:700;color:#ffe4a8;margin-top:2px;">5. 左臂武装 ([1] 槽 · 通用可双持 / 仅左 / 双手)</div>
          <div id="mc-larm" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
          <div style="font-size:11px;font-weight:700;color:#ffe4a8;margin-top:2px;">6. 右臂武装 ([2] 槽 · 通用可双持 / 仅右 / 双手)</div>
          <div id="mc-rarm" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(win);
    host.registerConsoleWin?.('win-mecha', '🤖 机甲');

    win.querySelector('#btn-mecha-drop')?.addEventListener('click', () => callOrbitalDrop());
    win.querySelector('#btn-mecha-board')?.addEventListener('click', () => handleInteractOrSummon());
    win.querySelector('#btn-mecha-eject')?.addEventListener('click', () => ejectAndDetonate());
    WF.EventBus.on('stronghold:changed', renderUI);
    renderUI();
  }

  function renderUI() {
    const win = document.getElementById('win-mecha');
    if (!win) return;
    const bBtn = document.getElementById('btn-mecha-board');
    if (bBtn) {
      bBtn.textContent = status === 'piloting' ? '🚶 脱机停放 (M)' : status === 'parked' ? '🤖 靠近登机 (M)' : '🚀 呼叫空投 (M)';
    }

    const L = getLeg(), T = getTorso(), C = getCore(), twoH = getTwoHand(), LA = getLArm(), RA = getRArm();
    const used = getUsedSlots();
    const sumEl = document.getElementById('mecha-live-summary');
    if (sumEl) {
      const pwrMul = WF.Stronghold?.getMechaPowerMul ? WF.Stronghold.getMechaPowerMul() : 1.0;
      const armPwr = twoH ? twoH.power : (LA.power + RA.power);
      const backPwr = loadout.back.reduce((s, id) => s + (PARTS.back.find((b) => b.id === id)?.power || 0), 0);
      const totalPwr = Math.round((armPwr + backPwr) * C.dmgMul * pwrMul);
      const stTxt = status === 'piloting' ? '🟢 驾驶中' : status === 'parked' ? '🔵 已停放待登机' : status === 'dropping' ? '🟠 轨道空降中' : status === 'meltdown' ? '🔴 自爆倒计时中' : '⚪ 未呼叫空投';
      const tons = getTotalMassTons();
      const estTurn = Math.max(1.55, Math.min(7.2, 8.4 / Math.pow(Math.max(1.0, tons / 2.2), 0.56)));
      sumEl.innerHTML = `
        <div style="color:${status === 'piloting' ? '#7df2b0' : '#9cc2ea'};font-weight:700;">
          ${stTxt} · ${L.name} · ${T.name} · ${twoH ? `🤝 ${twoH.name}` : `${LA.name} + ${RA.name}`}
        </div>
        <div style="color:#b8d4f4;">
          ⚖️ ${tons.toFixed(1)}吨 (${T.tier} ${(T.scaleMul || 1.44).toFixed(2)}×) · 🔄 ${estTurn.toFixed(1)}rad/s · 💥 威力×${(T.dmgMul || 1).toFixed(2)} · 🎯 射程×${(T.rangeMul || 1).toFixed(2)} · 🔥热容 ${getMaxHeat()}
        </div>
        <div style="color:#ffd885;font-size:10.5px;">
          🦶 底盘被动：${L.passive}<br/>
          ${T.skillIcon} [5] 躯干技【${T.skillName}】：${T.skillDesc}
        </div>
      `;
    }

    const mkBtn = (txt, active, title, onClick, extraStyle = '') => {
      const b = document.createElement('button');
      b.className = 'btn' + (active ? ' active' : '');
      b.style.cssText = `padding:2px 6px;font-size:10px;${extraStyle}`;
      b.title = title || '';
      b.textContent = txt;
      b.addEventListener('click', onClick);
      return b;
    };

    const fillSingle = (elId, list, key) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.innerHTML = '';
      for (const p of list) {
        el.appendChild(mkBtn(p.name, loadout[key] === p.id, p.desc, () => {
          loadout[key] = p.id;
          if (key === 'torso') {
            while (getUsedSlots() > p.slots && loadout.back.length > 0) loadout.back.pop();
          }
          syncCharacterModifier();
          WF.EventBus?.emit('skills:updated');
          renderUI();
        }));
      }
    };
    fillSingle('mc-legs', PARTS.legs, 'legs');
    fillSingle('mc-torso', PARTS.torso, 'torso');
    fillSingle('mc-core', PARTS.core, 'core');

    const slotLbl = document.getElementById('mc-slot-lbl');
    if (slotLbl) slotLbl.textContent = `背部 ${used} / ${T.slots} 槽`;
    const backEl = document.getElementById('mc-back');
    if (backEl) {
      backEl.innerHTML = '';
      for (const bp of PARTS.back) {
        const on = loadout.back.includes(bp.id);
        const canFit = on || (used + bp.slots <= T.slots);
        backEl.appendChild(mkBtn(`${bp.name}[${bp.slots}槽]`, on, bp.desc, () => {
          if (on) loadout.back = loadout.back.filter((x) => x !== bp.id);
          else if (used + bp.slots <= T.slots) loadout.back.push(bp.id);
          else if (bp.slots <= T.slots) {
            while (getUsedSlots() + bp.slots > T.slots && loadout.back.length > 0) loadout.back.shift();
            if (getUsedSlots() + bp.slots <= T.slots) loadout.back.push(bp.id);
          }
          syncCharacterModifier();
          WF.EventBus?.emit('skills:updated');
          renderUI();
        }, canFit ? '' : 'opacity:0.42;'));
      }
    }

    const RULE = { universal: '通用', left_only: '仅左', right_only: '仅右', two_handed: '双手' };
    const fillArm = (elId, side) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.innerHTML = '';
      for (const a of PARTS.arms) {
        if (a.handRule === 'left_only' && side !== 'left') continue;
        if (a.handRule === 'right_only' && side !== 'right') continue;
        const on = loadout.twoHandId ? (loadout.twoHandId === a.id) : (side === 'left' ? loadout.larmId === a.id : loadout.rarmId === a.id);
        const style = a.handRule === 'two_handed' ? 'border-color:rgba(255,90,125,0.55);' : a.handRule !== 'universal' ? 'border-color:rgba(245,185,82,0.5);' : '';
        el.appendChild(mkBtn(`${a.icon}${a.name}[${RULE[a.handRule]}]`, on, a.desc, () => {
          if (a.handRule === 'two_handed') loadout.twoHandId = a.id;
          else {
            loadout.twoHandId = null;
            if (side === 'left') loadout.larmId = a.id;
            else loadout.rarmId = a.id;
          }
          WF.EventBus?.emit('skills:updated');
          renderUI();
        }, style));
      }
    };
    fillArm('mc-larm', 'left');
    fillArm('mc-rarm', 'right');
  }

  registerMechaMeshes();

  const plugin = {
    id: 'mecha',
    parts: PARTS,
    loadout,
    getStatus: () => status,
    getPos: () => mechPos,
    getMeltdownTimer: () => meltdownTimer,
    isPiloting: () => status === 'piloting',
    getActiveSlot: () => activeSlot,
    setActiveSlot: (idx) => {
      if (idx === 5 && status === 'piloting') { ejectAndDetonate(); return; }
      activeSlot = ((idx % 6) + 6) % 6;
      WF.EventBus?.emit('skills:updated');
    },
    getHeat: () => heat,
    getMaxHeat,
    getHeatPct,
    isOverheated,
    isStealthed,
    getTorsoActive: () => ({ id: torsoActiveId, timer: torsoActiveTimer }),
    onMechaDash: (dx, dz) => {
      if (status !== 'piloting') return;
      const L = getLeg();
      if (L.id === 'sentinel') {
        sentinelDashBuff = 2.5;
        const h = _host?.getHeroPos?.();
        if (h) _host?.spawnDynamicVfx?.({ kind: 'shockwave', elemId: 'wind', x: h.x, z: h.z, vx: 0, vz: 0, radius: 1.0, maxRadius: 7.5, strength: 28, heat: 0, frost: 0, snow: 0, falloff: 0.78, cKind: 0, age: 0, maxAge: 0.36, rgb: [0.55, 0.94, 1.0] });
      } else if (L.id === 'hover') {
        const h = _host?.getHeroPos?.();
        if (h) _host?.triggerChainLightning?.(h.x, h.z, 10.5, 1.2, 3, false);
      }
    },
    getScaleMul,
    getTotalMassTons,
    getPickupBonus,
    callOrbitalDrop,
    boardParkedMecha,
    dismountMecha,
    handleInteractOrSummon,
    togglePiloting: handleInteractOrSummon,
    ejectAndDetonate,
    renderHotbar,
    castSlot,
    fireHand,
    tickChannelHold,
    resetChannel,
    getChargeHudInfo,
    renderPilotedHero,
    handleAttack,
    init(host) {
      _host = host;
      syncCharacterModifier();
      injectUI(host);
    },
    update,
    collectDraws,
    renderHudLabels,
  };

  WF.Mecha = plugin;
  WF.Registry?.registerPlugin(plugin);

  console.info('[HotPlug] plugins/mecha.js loaded — Titanfall Orbital Drop, Physical Boarding, 5s Eject Meltdown & Articulated 3D Mecha Cockpit active!');
})();
