// monsters.js — Hot-Pluggable Standalone Monster Ecosystem (20 Species: 5 Minions, 5 Elites, 10 Bosses!)
// True Scale Hierarchy (Minion >=1x, Elite 1.7-3.5x, Boss 5.2-6.2x), Environment-Smashing Bosses,
// Multi-Phase Mechanics (Charge / Leap-Slam / Elemental Barrage), 5-Part 3D Ragdoll & Bestiary!
// Removing this file cleanly disables all monster spawning & monster UI with zero errors!
(function () {
  const WF = (window.WF = window.WF || {});

  // ===================== 20 Monster Species (5 Minions + 5 Elites + 10 Bosses [2 per Biome]) =====================
  const MONSTER_CATALOG = [
    // ---------- TIER 1: MINIONS (Scale 1.05 - 1.25 [>= Hero Size], Swarms 5-7, Melee/Ranged Basic Attacks) ----------
    {
      id: 'forest_goblin', tier: 'minion', tierName: '小怪', biome: 0, biomeName: '普通丛林',
      name: '林地哥布林掠夺者', en: 'Woodland Goblin Raider', icon: '👺',
      hp: 85, scale: 1.08, speed: 5.5, attackMode: 'melee', attackRange: 2.8, attackCd: 1.45,
      bodyCol: [0.34, 0.56, 0.24], accentCol: [0.85, 0.72, 0.28], armorCol: [0.38, 0.26, 0.16],
      skillsText: '近战木棒扑击（对物理环境影响小）',
      lore: '成群栖息在橡树林阴影中的狡黠掠夺者，身形与旅人相仿。它们用枯枝与苔藓绑成简陋棒槌，只有在猎物踏入十米之内时才会蜂拥围攻。',
    },
    {
      id: 'desert_imp', tier: 'minion', tierName: '小怪', biome: 1, biomeName: '黄金沙漠',
      name: '沙丘毒刺蝎魔', en: 'Dune Stinger Imp', icon: '🦂',
      hp: 80, scale: 1.06, speed: 5.9, attackMode: 'ranged', attackRange: 11.5, attackCd: 1.85,
      bodyCol: [0.84, 0.62, 0.28], accentCol: [1.0, 0.80, 0.22], armorCol: [0.56, 0.36, 0.18],
      skillsText: '远程炙热沙砾毒刺射击',
      lore: '诞生于烈日沙丘下的蝎魔族群，常埋伏在风滚草滚动的沙脊背面，以尾针弹射凝结的沙刺驱赶闯入领地的旅人。',
    },
    {
      id: 'snow_sprite', tier: 'minion', tierName: '小怪', biome: 2, biomeName: '极寒积雪',
      name: '霜爪雪地猎手', en: 'Frostclaw Snow Hunter', icon: '🧊',
      hp: 92, scale: 1.12, speed: 5.2, attackMode: 'ranged', attackRange: 11.0, attackCd: 1.95,
      bodyCol: [0.68, 0.88, 0.98], accentCol: [0.45, 0.92, 1.0], armorCol: [0.32, 0.52, 0.68],
      skillsText: '远程锋利冰砾投掷',
      lore: '由凛冬积雪与寒风凝成的雪原猎手，成群在雪松林间徘徊。被惊动时会齐声尖啸并投掷尖锐冰砾。',
    },
    {
      id: 'lava_imp', tier: 'minion', tierName: '小怪', biome: 3, biomeName: '炽热熔岩',
      name: '灰烬熔岩恶魔', en: 'Cinder Ash Fiend', icon: '🔥',
      hp: 88, scale: 1.10, speed: 5.7, attackMode: 'ranged', attackRange: 11.5, attackCd: 1.80,
      bodyCol: [0.24, 0.16, 0.16], accentCol: [1.0, 0.44, 0.10], armorCol: [0.36, 0.18, 0.14],
      skillsText: '远程炙热火星弹投掷',
      lore: '从熔岩河冷却气泡中跃出的躁动小恶魔，浑身覆盖龟裂黑曜石薄壳，以焦木炭屑为食。',
    },
    {
      id: 'rain_crawler', tier: 'minion', tierName: '小怪', biome: 4, biomeName: '热带雨林',
      name: '雨林荧光猎手', en: 'Jungle Spore Stalker', icon: '🦎',
      hp: 96, scale: 1.16, speed: 6.1, attackMode: 'melee', attackRange: 2.9, attackCd: 1.35,
      bodyCol: [0.16, 0.66, 0.44], accentCol: [0.36, 1.0, 0.78], armorCol: [0.12, 0.36, 0.28],
      skillsText: '敏捷近战利爪突袭',
      lore: '寄生在巨型发光蘑菇与热带棕榈树冠下的荧光掠食者，成群结队在潮湿苔原上穿梭潜行。',
    },

    // ---------- TIER 2: ELITES (Scale 1.8 - 3.4 [1.8x - 3.4x Hero], Squads 2-3, Affect Environment!) ----------
    {
      id: 'forest_treant', tier: 'elite', tierName: '精英怪', biome: 0, biomeName: '普通丛林',
      name: '荆棘树人守卫', en: 'Briar Treant Sentinel', icon: '🌳',
      hp: 480, scale: 2.85, speed: 4.1, attackMode: 'melee', attackRange: 4.5, attackCd: 1.8,
      bodyCol: [0.36, 0.25, 0.15], accentCol: [0.42, 0.88, 0.32], armorCol: [0.22, 0.48, 0.18],
      skillKind: 'shockwave', skillElem: 'wind', skillCd: 5.5,
      skillsText: '【森罗震荡波】重踏大地砸断近处草木并掀起强力风浪吹飞木桩；行进自带风尾流',
      lore: '由古老橡树灵脉苏醒而成的三倍巨躯林地守护者，常成队巡视林海。其沉重步伐能拨开林木，双拳轰地可掀起毁灭气浪。',
    },
    {
      id: 'desert_warden', tier: 'elite', tierName: '精英怪', biome: 1, biomeName: '黄金沙漠',
      name: '沙暴阿努比斯卫士', en: 'Sandstorm Jackal Warden', icon: '🐺',
      hp: 420, scale: 1.95, speed: 5.1, attackMode: 'melee', attackRange: 4.0, attackCd: 1.55,
      bodyCol: [0.76, 0.56, 0.24], accentCol: [1.0, 0.84, 0.36], armorCol: [0.28, 0.22, 0.18],
      skillKind: 'vortex', skillElem: 'wind', skillCd: 5.8,
      skillsText: '【沙尘旋风】召唤局部沙暴漩涡，剧烈卷起风滚草、沙尘与草木',
      lore: '失落沙漠王朝的胡狼面甲精英卫士，步伐迅捷矫健，擅长挥舞黄金弯刃唤起吞噬沙丘的局部沙尘暴。',
    },
    {
      id: 'snow_troll', tier: 'elite', tierName: '精英怪', biome: 2, biomeName: '极寒积雪',
      name: '极地霜巨魔', en: 'Glacial Frost Troll', icon: '❄️',
      hp: 520, scale: 3.15, speed: 4.0, attackMode: 'melee', attackRange: 4.8, attackCd: 1.85,
      bodyCol: [0.56, 0.78, 0.92], accentCol: [0.55, 0.94, 1.0], armorCol: [0.26, 0.42, 0.58],
      skillKind: 'frostnova', skillElem: 'ice', skillCd: 5.6,
      skillsText: '【寒霜吐息】喷吐极寒冰环冻结四周松树，重拳砸击可击碎树木与冰晶',
      lore: '栖息在永冻冰川裂谷中的三倍巨人巨魔，结伴狩猎。其咆哮喷涌的冻气能在瞬间将整片针叶林冻成坚冰。',
    },
    {
      id: 'lava_golem', tier: 'elite', tierName: '精英怪', biome: 3, biomeName: '炽热熔岩',
      name: '熔岩黑曜石魔像', en: 'Magma Obsidian Golem', icon: '🗿',
      hp: 560, scale: 3.40, speed: 3.7, attackMode: 'melee', attackRange: 5.0, attackCd: 1.95,
      bodyCol: [0.16, 0.13, 0.14], accentCol: [1.0, 0.38, 0.06], armorCol: [0.28, 0.18, 0.16],
      skillKind: 'fireslam', skillElem: 'fire', skillCd: 5.6,
      skillsText: '【烈焰震击】引爆炽热火浪，砸碎周围枯木并释放强烈上升热气流',
      lore: '由火山地脉熔岩与黑曜石岩块拼合的巨像守卫，体格魁梧如移动岩山，每次重锤都能掀起滚滚烈火与上升热流。',
    },
    {
      id: 'rain_shaman', tier: 'elite', tierName: '精英怪', biome: 4, biomeName: '热带雨林',
      name: '雨林飓风萨满', en: 'Rainforest Tempest Shaman', icon: '🌿',
      hp: 410, scale: 2.25, speed: 4.7, attackMode: 'ranged', attackRange: 13.0, attackCd: 1.8,
      bodyCol: [0.14, 0.52, 0.38], accentCol: [0.35, 1.0, 0.72], armorCol: [0.24, 0.34, 0.20],
      skillKind: 'gustcone', skillElem: 'wind', skillCd: 5.0,
      skillsText: '【狂风孢子浪】吹出猛烈定向季风通道，压弯巨型棕榈并吹飞孢子囊',
      lore: '与雨林古菌共生的神秘萨满小队，挥动荧光图腾即可唤来横扫热带林冠的定向狂风。',
    },

    // ---------- TIER 3: 10 COLOSSAL BOSSES (2 Distinct Bosses per Biome! Scale 5.2 - 6.2x Hero!) ----------
    // 🌿 FOREST BOSSES (2)
    {
      id: 'boss_oakheart', tier: 'boss', tierName: '首领 Boss', biome: 0, biomeName: '普通丛林',
      name: '远古森王·橡心巨像', en: 'Elder Oakheart Titan', icon: '👑',
      hp: 4600, scale: 5.6, speed: 4.3, attackMode: 'melee', attackRange: 7.5, attackCd: 1.9,
      bodyCol: [0.28, 0.20, 0.12], accentCol: [0.46, 0.96, 0.42], armorCol: [0.18, 0.46, 0.18],
      bossElem: 'wind', bossArchetype: 'juggernaut',
      skillsText: '【移动碾压树木】【毁灭冲锋】踏碎整排森林变木桩｜【泰坦跃击】高空砸地清林｜【三阶段狂暴】护盾+双生龙卷+哥布林援军',
      lore: '纪元之初便扎根无尽林海的巨型森王，身高逾主角五倍。行走间巨足可将整片树林碾为滚木，愤怒时会发动毁天灭地的泰坦冲锋与跃地重击。',
    },
    {
      id: 'boss_windqueen', tier: 'boss', tierName: '首领 Boss', biome: 0, biomeName: '普通丛林',
      name: '翡翠风灵·古树女皇', en: 'Sylvan Tempest Empress', icon: '🍃',
      hp: 4300, scale: 5.2, speed: 4.8, attackMode: 'ranged', attackRange: 16.0, attackCd: 1.8,
      bodyCol: [0.18, 0.48, 0.32], accentCol: [0.55, 1.0, 0.78], armorCol: [0.68, 0.88, 0.42],
      bossElem: 'wind', bossArchetype: 'caster',
      skillsText: '【飓风扫射】360°横扫定向狂风通道｜【双生林地龙卷】卷飞木桩与树冠｜【三阶段狂暴】翡翠风盾+树人精英援军',
      lore: '统御森林气流的风之女皇，周身永远环绕着咆哮的青色旋风。与蛮力冲撞的橡心巨像不同，她擅长远程释放漫天风刃与双生龙卷撕碎战场。',
    },

    // 🏜️ DESERT BOSSES (2)
    {
      id: 'boss_pharaoh', tier: 'boss', tierName: '首领 Boss', biome: 1, biomeName: '黄金沙漠',
      name: '黄金沙皇·风沙法老', en: 'Sovereign of the Dunes', icon: '☀️',
      hp: 4400, scale: 5.4, speed: 4.5, attackMode: 'ranged', attackRange: 16.5, attackCd: 1.9,
      bodyCol: [0.84, 0.66, 0.26], accentCol: [1.0, 0.88, 0.32], armorCol: [0.24, 0.20, 0.30],
      bossElem: 'sand', bossArchetype: 'caster',
      skillsText: '【漫天沙尘暴】席卷整片沙漠的狂风黄沙｜【流沙引力漩涡】强力内吸拉扯一切｜【三阶段狂暴】黄金日轮护盾+双龙卷+沙蝎群',
      lore: '统御黄金沙海的不朽法老巨灵，权杖一挥便能唤出遮天蔽日的沙尘暴与吞噬万物的流沙引力场。',
    },
    {
      id: 'boss_sandscorpion', tier: 'boss', tierName: '首领 Boss', biome: 1, biomeName: '黄金沙漠',
      name: '沙海巨蝎·赤甲领主', en: 'Crimson Dune Colossus', icon: '🦂',
      hp: 4800, scale: 5.8, speed: 5.0, attackMode: 'melee', attackRange: 7.5, attackCd: 1.75,
      bodyCol: [0.68, 0.28, 0.16], accentCol: [1.0, 0.66, 0.18], armorCol: [0.38, 0.18, 0.12],
      bossElem: 'sand', bossArchetype: 'juggernaut',
      skillsText: '【赤甲狂暴冲锋】极速横冲直撞碾碎仙人掌与沙丘｜【泰坦跃击震波】重砸掀起沙浪｜【扇形毒刺齐射】五发连射',
      lore: '深潜于炽热沙海之下的远古巨型赤甲蝎王。一旦被惊动便会破沙而出，凭借惊人速度发动连环重装冲锋与剧烈震地跃击。',
    },

    // ❄️ SNOW BOSSES (2)
    {
      id: 'boss_behemoth', tier: 'boss', tierName: '首领 Boss', biome: 2, biomeName: '极寒积雪',
      name: '永冬巨兽·凛冬暴君', en: 'Winterborn Frost Behemoth', icon: '🏔️',
      hp: 5000, scale: 6.0, speed: 4.0, attackMode: 'melee', attackRange: 8.0, attackCd: 2.0,
      bodyCol: [0.58, 0.82, 0.96], accentCol: [0.55, 0.96, 1.0], armorCol: [0.22, 0.36, 0.56],
      bossElem: 'ice', bossArchetype: 'juggernaut',
      skillsText: '【移动踩断雪松】【冰川跃击】跃起15米轰砸并冻结林地｜【绝对零度冰爆】超大范围冰冻｜【暴风雪覆雪】覆盖厚雪+冰霜护盾',
      lore: '自极北冰原深处苏醒的六倍巨躯太古寒冰泰坦。它每踏出一步便踩碎参天雪松，纵身跃击更是能瞬间冰封整片雪原。',
    },
    {
      id: 'boss_frostwyrm', tier: 'boss', tierName: '首领 Boss', biome: 2, biomeName: '极寒积雪',
      name: '极光冰巫·霜翼古尊', en: 'Aurora Frost Archon', icon: '❄️',
      hp: 4400, scale: 5.3, speed: 4.6, attackMode: 'ranged', attackRange: 17.0, attackCd: 1.75,
      bodyCol: [0.34, 0.58, 0.86], accentCol: [0.72, 0.98, 1.0], armorCol: [0.85, 0.94, 1.0],
      bossElem: 'snow', bossArchetype: 'caster',
      skillsText: '【极光暴风雪】大范围降雪覆白森林｜【天降冰雹雨】连降冰陨石砸断树林｜【寒霜吐息扇】冻结沿途目标',
      lore: '驾驭极光与永冬暴雪的古冰巫尊，偏好保持距离召唤覆盖整片战场的漫天飞雪与致命冰雹。',
    },

    // 🌋 LAVA BOSSES (2)
    {
      id: 'boss_magmalord', tier: 'boss', tierName: '首领 Boss', biome: 3, biomeName: '炽热熔岩',
      name: '熔核领主·焚世魔神', en: 'Cataclysm Magma Overlord', icon: '🌋',
      hp: 5200, scale: 6.2, speed: 4.0, attackMode: 'melee', attackRange: 8.2, attackCd: 2.0,
      bodyCol: [0.14, 0.11, 0.12], accentCol: [1.0, 0.34, 0.05], armorCol: [0.32, 0.12, 0.10],
      bossElem: 'fire', bossArchetype: 'caster',
      skillsText: '【焚世流星雨】连降5颗巨型火流星烧秃树林｜【熔核烈焰爆】引爆强烈热升力吹飞木桩｜【火焰龙卷+恶魔援军】',
      lore: '地心熔岩裂隙孕育的六倍巨型毁灭魔神，举手投足便能召唤天火流星雨与烈焰龙卷，将森林瞬间化为焦黑秃木焦土。',
    },
    {
      id: 'boss_obsidianbeast', tier: 'boss', tierName: '首领 Boss', biome: 3, biomeName: '炽热熔岩',
      name: '黑曜灾兽·地心炎魔', en: 'Obsidian Inferno Juggernaut', icon: '🔥',
      hp: 4900, scale: 5.7, speed: 5.1, attackMode: 'melee', attackRange: 7.5, attackCd: 1.7,
      bodyCol: [0.22, 0.14, 0.14], accentCol: [1.0, 0.58, 0.10], armorCol: [0.10, 0.08, 0.09],
      bossElem: 'fire', bossArchetype: 'juggernaut',
      skillsText: '【烈焰狂暴冲锋】化作火球高速冲撞碾碎一切枯木｜【火山跃击】砸地引爆焦土火环｜【狂暴连冲】三阶段连续冲锋',
      lore: '全身覆盖炽热黑曜石甲胄的地心狂兽。它从不畏惧任何攻击，只会以焚天烈焰裹挟巨躯反复发动毁灭性狂暴冲锋。',
    },

    // 🌴 RAINFOREST BOSSES (2)
    {
      id: 'boss_leviathan', tier: 'boss', tierName: '首领 Boss', biome: 4, biomeName: '热带雨林',
      name: '翡翠古神·深渊巨藤', en: 'Emerald Canopy Leviathan', icon: '🐉',
      hp: 4700, scale: 5.8, speed: 4.1, attackMode: 'ranged', attackRange: 16.0, attackCd: 1.9,
      bodyCol: [0.10, 0.44, 0.30], accentCol: [0.32, 1.0, 0.78], armorCol: [0.18, 0.30, 0.22],
      bossElem: 'rain', bossArchetype: 'caster',
      skillsText: '【季风大潮冲击】吹倒巨型棕榈与孢子囊｜【翡翠飓风漩涡】强力引力+旋风｜【雨林孢子护盾】召唤荧光猎手群',
      lore: '沉眠于热带雨林最深处荧光树冠下的远古自然巨灵，能够操控整个雨林的季风与荧光孢子海。',
    },
    {
      id: 'boss_junglerex', tier: 'boss', tierName: '首领 Boss', biome: 4, biomeName: '热带雨林',
      name: '剧毒巨蜥·雨林霸主', en: 'Venomscale Jungle Tyrant', icon: '🦖',
      hp: 4800, scale: 5.6, speed: 5.2, attackMode: 'melee', attackRange: 7.5, attackCd: 1.65,
      bodyCol: [0.14, 0.58, 0.26], accentCol: [0.76, 1.0, 0.28], armorCol: [0.12, 0.32, 0.16],
      bossElem: 'wind', bossArchetype: 'juggernaut',
      skillsText: '【移动踏碎棕榈林】【巨蜥飞扑跃击】高空扑杀砸断周围巨木｜【暴风尾扫冲锋】狂暴横扫战场',
      lore: '热带雨林食物链顶端的巨型霸主巨蜥，身形庞大却爆发力惊人，捕猎时能纵跃十余米直接压垮整片热带棕榈林。',
    },

    // ---------- WARHAMMER 40K × FANTASY: MECHA & MULTI-TOPOLOGY UNITS (5 Distinct Skeletal Topologies!) ----------
    {
      id: 'servo_drone', tier: 'minion', tierName: '机械·小怪', biome: 0, biomes: [0, 1, 3], biomeName: '全境巡逻',
      topology: 'drone', isMecha: true, massMul: 1.25,
      name: '伺服浮游侦察蜂', en: 'Imperial Servo-Drone', icon: '🤖',
      hp: 95, scale: 1.12, speed: 6.4, attackMode: 'ranged', attackRange: 13.0, attackCd: 1.55,
      bodyCol: [0.58, 0.56, 0.52], accentCol: [1.0, 0.24, 0.18], armorCol: [0.32, 0.34, 0.38],
      skillsText: '【悬浮多旋翼拓扑】高速离地巡航与远程激光脉冲射击；金属外壳易受雷电传导',
      lore: '帝国机械神教遗留在魔法林海的浮游侦察单位，采用双共轴旋翼悬浮构型，赤红扫描透镜可锁定十三米外的目标并倾泻高能光束。',
    },
    {
      id: 'crawler_automaton', tier: 'minion', tierName: '机械·小怪', biome: 0, biomes: [0, 2, 4], biomeName: '全境巡逻',
      topology: 'hexapod', isMecha: true, massMul: 1.85,
      name: '六足蒸汽毒蛛机甲', en: 'Hexapod Brass Automaton', icon: '🕷️',
      hp: 135, scale: 1.24, speed: 5.6, attackMode: 'melee', attackRange: 3.1, attackCd: 1.35,
      bodyCol: [0.54, 0.42, 0.26], accentCol: [0.36, 1.0, 0.62], armorCol: [0.24, 0.22, 0.20],
      skillsText: '【六足蛛型步态拓扑】低重心六腿交替爬行扑击，背部搭载魔导炼金蒸汽炉',
      lore: '结合矮人符文锅炉与星际发条齿轮的六足蜘蛛自动机，六条液压节肢能敏捷翻越林地碎石与障碍物围剿入侵者。',
    },
    {
      id: 'iron_dreadnought', tier: 'elite', tierName: '机械·精英', biome: 0, biomes: [0, 3], biomeName: '林海/熔岩',
      topology: 'dreadnought', isMecha: true, massMul: 2.6,
      name: '星际无畏重装机甲', en: 'Venerable Iron Dreadnought', icon: '🛡️',
      hp: 680, scale: 2.55, speed: 3.8, attackMode: 'ranged', attackRange: 14.5, attackCd: 1.75,
      bodyCol: [0.24, 0.34, 0.52], accentCol: [1.0, 0.78, 0.24], armorCol: [0.18, 0.22, 0.30],
      skillKind: 'fireslam', skillElem: 'fire', skillCd: 5.2,
      skillsText: '【石棺方舱无畏拓扑】重型装甲躯干(2.4吨) + 左动力巨爪 + 右旋转机炮；重踏引爆高爆火浪砸断林木',
      lore: '参考战锤 40K 无畏机甲锻造的钢铁步行石棺，内部铭刻魔导护符与重型反应炉。其厚重陶钢装甲难以击飞，旋转机炮与动力爪足以撕碎森林。',
    },
    {
      id: 'arcane_sentinel', tier: 'elite', tierName: '机械·精英', biome: 1, biomes: [1, 2, 4], biomeName: '沙漠/雪原',
      topology: 'chicken_walker', isMecha: true, massMul: 1.9,
      name: '魔导哨戒步战车', en: 'Arcane Plasma Sentinel', icon: '🦿',
      hp: 540, scale: 2.35, speed: 5.0, attackMode: 'ranged', attackRange: 16.0, attackCd: 1.65,
      bodyCol: [0.44, 0.48, 0.42], accentCol: [0.42, 0.94, 1.0], armorCol: [0.24, 0.26, 0.28],
      skillKind: 'gustcone', skillElem: 'wind', skillCd: 4.8,
      skillsText: '【反关节双足炮塔拓扑】高机动反曲机械腿 + 独立瞄准魔导等离子炮舱，发射高能冲击束',
      lore: '专为远征荒漠与永冻冰原设计的轻型反关节双足步战车，顶部封闭式符文炮塔可独立追踪目标，兼顾极高机动与远程压制力。',
    },
    {
      id: 'titan_forge_colossus', tier: 'boss', tierName: '机械·首领 Boss', biome: 0, biomes: [0, 3], biomeName: '林海/熔岩',
      topology: 'war_titan', isMecha: true, massMul: 2.2,
      name: '帝国铸造泰坦·圣殿巨像', en: 'Imperator Forge War-Titan', icon: '🏰',
      hp: 5800, scale: 5.8, speed: 3.9, attackMode: 'ranged', attackRange: 18.5, attackCd: 1.85,
      bodyCol: [0.30, 0.22, 0.24], accentCol: [1.0, 0.72, 0.20], armorCol: [0.68, 0.56, 0.26],
      bossElem: 'fire', bossArchetype: 'juggernaut',
      skillsText: '【教堂双塔泰坦拓扑 · ~18吨】肩载哥特圣殿尖塔与双联火山攻城炮｜移动碾平森林｜三阶段过载虚空盾+召唤机甲群',
      lore: '魔导与钢铁融合的终极战争神机，双肩耸立铭刻圣印的哥特尖塔，胸腔反应炉吞吐足以融化岩石的等离子洪流，每一步都令大地颤抖。',
    },
  ];

  const CATALOG_BY_ID = {};
  for (const m of MONSTER_CATALOG) CATALOG_BY_ID[m.id] = m;

  // ===================== Procedural Multi-Part LowPoly 3D Monster Limb Meshes =====================
  function buildMonsterPartMeshes(tier) {
    const MB = WF.MeshBuilder;
    const rng = WF.mulberry32(tier === 'boss' ? 9301 : tier === 'elite' ? 9201 : 9101);
    const w = [0.92, 0.92, 0.92];
    const dark = [0.58, 0.58, 0.62];
    const glow = [1.0, 1.0, 1.0];

    const mTorso = new MB();
    if (tier === 'minion') {
      mTorso.addIcoBlob(0, 0, 0, 0.38, 0.42, 0.34, w, 1, 0, 0.18, rng);
      mTorso.addBox(0, 0.05, 0.22, 0.36, 0.28, 0.16, dark);
    } else if (tier === 'elite') {
      mTorso.addFrustum(0, -0.45, 0, 0.42, 0.58, 0.95, 6, dark, w, 0, 0, 0, 0.10, rng);
      mTorso.addIcoBlob(0, 0.12, 0.30, 0.28, 0.26, 0.20, glow, 1, 2.0, 0.08, rng);
    } else {
      mTorso.addFrustum(0, -0.55, 0, 0.54, 0.76, 1.18, 7, dark, w, 0, 0, 0, 0.12, rng);
      mTorso.addIcoBlob(0, 0.18, 0.48, 0.36, 0.36, 0.28, glow, 1, 2.0, 0.08, rng);
      mTorso.addFrustum(-0.38, 0.48, -0.44, 0.20, 0.0, 0.82, 5, dark, glow, 0, 0, 2.0);
      mTorso.addFrustum( 0.38, 0.48, -0.44, 0.20, 0.0, 0.82, 5, dark, glow, 0, 0, 2.0);
      mTorso.addFrustum( 0.0,  0.54, -0.48, 0.18, 0.0, 0.95, 5, dark, glow, 0, 0, 2.0);
    }

    const mHead = new MB();
    mHead.addIcoBlob(0, 0, 0, 0.32, 0.30, 0.32, w, 1, 0, 0.14, rng);
    mHead.addBox(-0.12, 0.06, 0.26, 0.10, 0.07, 0.08, glow, 0, 0, 2.0);
    mHead.addBox( 0.12, 0.06, 0.26, 0.10, 0.07, 0.08, glow, 0, 0, 2.0);
    if (tier === 'minion') {
      mHead.addFrustum(-0.30, 0.05, 0, 0.10, 0.0, 0.32, 4, w, dark, 0, 0, 0);
      mHead.addFrustum( 0.30, 0.05, 0, 0.10, 0.0, 0.32, 4, w, dark, 0, 0, 0);
    } else if (tier === 'elite') {
      mHead.addFrustum(-0.26, 0.18, 0, 0.11, 0.0, 0.52, 5, dark, glow, 0, 0, 2.0);
      mHead.addFrustum( 0.26, 0.18, 0, 0.11, 0.0, 0.52, 5, dark, glow, 0, 0, 2.0);
    } else {
      mHead.addFrustum(-0.36, 0.16, 0, 0.16, 0.0, 0.88, 5, dark, glow, 0, 0, 2.0);
      mHead.addFrustum( 0.36, 0.16, 0, 0.16, 0.0, 0.88, 5, dark, glow, 0, 0, 2.0);
      mHead.addFrustum( 0.0,  0.26, 0, 0.18, 0.0, 0.72, 5, glow, glow, 0, 0, 2.0);
    }

    const mArm = new MB();
    mArm.addBox(0, -0.25, 0, 0.23, 0.64, 0.23, w);
    mArm.addIcoBlob(0, -0.58, 0.08, 0.19, 0.19, 0.19, dark, 1, 0, 0.12, rng);
    if (tier !== 'minion') {
      mArm.addIcoBlob(0, 0.08, 0, 0.26, 0.24, 0.26, dark, 1, 0, 0.10, rng);
    }
    if (tier === 'boss') {
      mArm.addFrustum(0, -0.70, 0.30, 0.20, 0.0, 0.85, 5, dark, glow, 0, 0, 2.0);
    }

    const mLegs = new MB();
    mLegs.addBox(-0.18, -0.26, 0, 0.21, 0.56, 0.23, dark);
    mLegs.addBox( 0.18, -0.26, 0, 0.21, 0.56, 0.23, dark);

    const mBolt = new MB();
    mBolt.addIcoBlob(0, 0, 0, 0.38, 0.38, 0.46, glow, 1, 2.0, 0.12, rng);

    return {
      torso: mTorso.build(), head: mHead.build(), arm: mArm.build(), legs: mLegs.build(), bolt: mBolt.build(),
    };
  }

  // ===================== Multi-Topology Procedural Mecha Rig Builder (5 Distinct Non-Humanoid Topologies!) =====================
  function buildTopologyPartMeshes(topology) {
    const MB = WF.MeshBuilder;
    const rng = WF.mulberry32(topology.length * 733 + 4219);
    const w = [0.92, 0.92, 0.94];
    const dark = [0.42, 0.44, 0.48];
    const gold = [0.94, 0.78, 0.34];
    const glow = [1.0, 1.0, 1.0];

    const mTorso = new MB(), mHead = new MB(), mArm = new MB(), mLegs = new MB(), mBolt = new MB();
    mBolt.addIcoBlob(0, 0, 0, 0.32, 0.32, 0.52, glow, 1, 2.0, 0.06, rng);

    if (topology === 'drone') {
      // 🤖 Hovering Multi-Rotor Servo-Drone: spherical armored chassis + glowing cyclops eye + top coaxial rotor blades!
      mTorso.addIcoBlob(0, 0, 0, 0.44, 0.36, 0.44, w, 1, 0, 0.06, rng);
      mTorso.addBox(0, 0, 0.40, 0.24, 0.20, 0.14, dark);
      mTorso.addIcoBlob(0, 0.02, 0.48, 0.14, 0.14, 0.08, glow, 1, 2.0, 0.02, rng); // Cyclops scanner lens
      // Head slot = Top spinning coaxial rotor assembly!
      mHead.addFrustum(0, -0.05, 0, 0.10, 0.08, 0.26, 6, dark, gold, 0, 0, 0);
      mHead.addBox(0, 0.14, 0, 1.35, 0.04, 0.14, dark);
      mHead.addBox(0, 0.14, 0, 0.14, 0.04, 1.35, dark);
      // Arm slot = Side plasma blaster pods
      mArm.addBox(0, 0, 0.18, 0.14, 0.14, 0.56, dark);
      mArm.addBox(0, 0, 0.48, 0.09, 0.09, 0.16, glow, 0, 0, 2.0);
      // Legs slot = Bottom stabilizer thruster ring
      mLegs.addFrustum(0, -0.10, 0, 0.22, 0.14, 0.18, 6, dark, glow, 0, 0, 2.0);
    } else if (topology === 'hexapod') {
      // 🕷️ Hexapod Brass Spider Automaton: low flat armored carapace + rear glowing alchemy boiler + articulated spider leg!
      mTorso.addFrustum(0, -0.18, 0.05, 0.62, 0.50, 0.42, 6, dark, w, 0, 0, 0, 0.04, rng);
      mTorso.addIcoBlob(0, 0.16, -0.42, 0.34, 0.30, 0.38, glow, 1, 2.0, 0.06, rng); // Rear alchemy plasma tank
      mTorso.addBox(-0.22, 0.06, 0.52, 0.12, 0.10, 0.32, dark);
      mTorso.addBox( 0.22, 0.06, 0.52, 0.12, 0.10, 0.32, dark);
      // Head slot = Multi-lens spider sensor dome
      mHead.addBox(0, 0, 0, 0.42, 0.22, 0.30, dark);
      mHead.addBox(-0.14, 0.03, 0.16, 0.08, 0.07, 0.06, glow, 0, 0, 2.0);
      mHead.addBox( 0.00, 0.05, 0.18, 0.09, 0.08, 0.06, glow, 0, 0, 2.0);
      mHead.addBox( 0.14, 0.03, 0.16, 0.08, 0.07, 0.06, glow, 0, 0, 2.0);
      // Arm slot = Articulated spider leg (drawn 6 times in alternating tripod gait!)
      mArm.addBox(0.28, 0.18, 0, 0.52, 0.10, 0.10, w);
      mArm.addBox(0.56, -0.22, 0, 0.10, 0.72, 0.10, dark);
      // Legs slot = Underside central piston hub
      mLegs.addFrustum(0, -0.18, 0, 0.28, 0.22, 0.24, 6, dark, dark, 0, 0, 0);
    } else if (topology === 'dreadnought') {
      // 🛡️ Warhammer 40K Box-Walker Dreadnought: hulking rectangular sarcophagus torso + twin smokestacks + cannon/claw arms!
      mTorso.addBox(0, 0.08, 0, 1.18, 0.96, 0.86, w);
      mTorso.addBox(0, 0.12, 0.46, 0.52, 0.54, 0.18, dark); // Recessed armored sarcophagus front
      mTorso.addBox(0, 0.20, 0.56, 0.32, 0.08, 0.08, glow, 0, 0, 2.0); // Glowing horizontal visor slit
      mTorso.addBox(-0.46, 0.48, -0.40, 0.16, 0.76, 0.16, dark); // Left exhaust stack
      mTorso.addBox( 0.46, 0.48, -0.40, 0.16, 0.76, 0.16, dark); // Right exhaust stack
      // Head slot = Top armored Aquila cowl / sensor beacon
      mHead.addBox(0, 0.02, 0, 0.62, 0.22, 0.48, gold);
      mHead.addBox(0, 0.18, 0.10, 0.20, 0.14, 0.20, glow, 0, 0, 2.0);
      // Arm slot = Heavy rotary autocannon / power-fist weapon pod
      mArm.addBox(0, -0.12, 0.08, 0.36, 0.54, 0.44, dark);
      mArm.addBox(0, -0.14, 0.56, 0.18, 0.18, 0.72, w);
      mArm.addBox(0, -0.14, 0.94, 0.14, 0.14, 0.12, glow, 0, 0, 2.0);
      // Legs slot = Heavy twin hydraulic Dreadnought box-legs
      mLegs.addBox(-0.36, -0.32, 0.02, 0.34, 0.68, 0.44, dark);
      mLegs.addBox( 0.36, -0.32, 0.02, 0.34, 0.68, 0.44, dark);
      mLegs.addBox(-0.36, -0.62, 0.12, 0.42, 0.16, 0.58, w);
      mLegs.addBox( 0.36, -0.62, 0.12, 0.42, 0.16, 0.58, w);
    } else if (topology === 'chicken_walker') {
      // 🦿 AT-ST / Warhammer Sentinel Reverse-Jointed Chicken-Walker: tall hip axle + swiveling armored plasma turret!
      mTorso.addBox(0, -0.05, 0, 0.62, 0.30, 0.48, dark); // Pelvis gyro mount
      // Head slot = Swiveling armored cockpit turret + twin plasma lances!
      mHead.addBox(0, 0.12, 0.06, 0.76, 0.62, 0.84, w);
      mHead.addBox(0, 0.16, 0.50, 0.44, 0.16, 0.10, glow, 0, 0, 2.0); // Armored viewport
      mHead.addBox(-0.46, 0.06, 0.44, 0.14, 0.14, 0.96, dark);
      mHead.addBox( 0.46, 0.06, 0.44, 0.14, 0.14, 0.96, dark);
      mHead.addBox(-0.46, 0.06, 0.94, 0.11, 0.11, 0.16, glow, 0, 0, 2.0);
      mHead.addBox( 0.46, 0.06, 0.94, 0.11, 0.11, 0.16, glow, 0, 0, 2.0);
      // Arm slot = Reverse-jointed articulated strider leg (drawn left & right!)
      mArm.addBox(0, -0.22, -0.12, 0.16, 0.52, 0.18, w);
      mArm.addBox(0, -0.62,  0.04, 0.14, 0.56, 0.16, dark);
      mArm.addBox(0, -0.92,  0.14, 0.28, 0.12, 0.44, w);
      // Legs slot = Rear thruster counter-weight
      mLegs.addBox(0, 0.02, -0.34, 0.34, 0.26, 0.28, dark);
    } else {
      // 🏰 war_titan: Colossal Warhammer 40K Imperator-Style Cathedral-Shouldered War Titan!
      mTorso.addBox(0, 0.12, 0, 1.48, 1.24, 1.02, w);
      mTorso.addIcoBlob(0, 0.15, 0.56, 0.38, 0.38, 0.24, glow, 1, 2.0, 0.05, rng); // Blazing chest plasma furnace
      // Twin Gothic Cathedral Fortress Towers mounted on shoulders!
      mTorso.addBox(-0.68, 0.96, -0.08, 0.48, 0.68, 0.52, gold);
      mTorso.addBox( 0.68, 0.96, -0.08, 0.48, 0.68, 0.52, gold);
      mTorso.addFrustum(-0.68, 1.30, -0.08, 0.26, 0.0, 0.72, 4, gold, glow, 0, 0, 2.0);
      mTorso.addFrustum( 0.68, 1.30, -0.08, 0.26, 0.0, 0.72, 4, gold, glow, 0, 0, 2.0);
      // Head slot = Armored War-Titan command bridge head
      mHead.addBox(0, 0, 0.16, 0.58, 0.46, 0.64, dark);
      mHead.addBox(0, 0.04, 0.50, 0.42, 0.12, 0.08, glow, 0, 0, 2.0);
      // Arm slot = Colossal Volcano Siege Cannon Arm
      mArm.addBox(0, -0.22, 0.14, 0.44, 0.68, 0.52, dark);
      mArm.addBox(0, -0.34, 0.78, 0.26, 0.26, 1.15, w);
      mArm.addBox(0, -0.34, 1.38, 0.22, 0.22, 0.18, glow, 0, 0, 2.0);
      // Legs slot = Bastion fortress titan legs
      mLegs.addBox(-0.44, -0.38, 0, 0.46, 0.86, 0.56, dark);
      mLegs.addBox( 0.44, -0.38, 0, 0.46, 0.86, 0.56, dark);
      mLegs.addBox(-0.44, -0.78, 0.10, 0.56, 0.22, 0.74, gold);
      mLegs.addBox( 0.44, -0.78, 0.10, 0.56, 0.22, 0.74, gold);
    }

    return {
      torso: mTorso.build(), head: mHead.build(), arm: mArm.build(), legs: mLegs.build(), bolt: mBolt.build(),
    };
  }

  // ⚖️ Realistic Physical Mass (kg) by Monster Tier, Biome Density, Mecha Armor & Individual Volume (scale^3)!
  function computeMonsterMassKg(spec, scale) {
    const s = scale || spec.scale || 1.0;
    const biomeDensity = spec.biome === 3 ? 1.32 : spec.biome === 2 ? 1.22 : spec.biome === 1 ? 1.10 : spec.biome === 4 ? 0.90 : 1.02;
    const base = spec.tier === 'boss' ? 9200 : spec.tier === 'elite' ? 560 : 72;
    const refS = spec.tier === 'boss' ? 5.6 : spec.tier === 'elite' ? 2.6 : 1.1;
    const volRatio = Math.pow(s / refS, 3.0);
    return Math.round(base * volRatio * biomeDensity * (spec.massMul || 1.0));
  }
  function formatMassLabel(kg) {
    return kg >= 1000 ? `${(kg / 1000).toFixed(1)} 吨` : `${Math.round(kg)} kg`;
  }

  // ===================== Runtime Monster Manager =====================
  const MGR = {
    catalog: MONSTER_CATALOG,
    active: [],
    projectiles: [],
    telegraphs: [],
    floatTexts: [],
    killCounts: {},
    nextId: 1,
    meshes: {},
    host: null,
    hudCanvas: null,
    hudCtx: null,
    bestiaryEl: null,
    filterTier: 'all',
    filterBiome: 'all',

    init(hostAPI) {
      this.host = hostAPI;
      for (const tier of ['minion', 'elite', 'boss']) {
        const raw = buildMonsterPartMeshes(tier);
        this.meshes[tier] = {
          torso: hostAPI.uploadMesh(raw.torso, `mob_${tier}_torso`),
          head:  hostAPI.uploadMesh(raw.head,  `mob_${tier}_head`),
          arm:   hostAPI.uploadMesh(raw.arm,   `mob_${tier}_arm`),
          legs:  hostAPI.uploadMesh(raw.legs,  `mob_${tier}_legs`),
          bolt:  hostAPI.uploadMesh(raw.bolt,  `mob_${tier}_bolt`),
        };
      }
      // Upload 5 distinct Warhammer Mecha / Multi-Topology skeletal mesh rigs!
      for (const topo of ['drone', 'hexapod', 'dreadnought', 'chicken_walker', 'war_titan']) {
        const raw = buildTopologyPartMeshes(topo);
        this.meshes[topo] = {
          torso: hostAPI.uploadMesh(raw.torso, `mob_topo_${topo}_torso`),
          head:  hostAPI.uploadMesh(raw.head,  `mob_topo_${topo}_head`),
          arm:   hostAPI.uploadMesh(raw.arm,   `mob_topo_${topo}_arm`),
          legs:  hostAPI.uploadMesh(raw.legs,  `mob_topo_${topo}_legs`),
          bolt:  hostAPI.uploadMesh(raw.bolt,  `mob_topo_${topo}_bolt`),
        };
      }

      this.hudCanvas = document.getElementById('hud-overlay');
      if (this.hudCanvas) {
        this.hudCtx = this.hudCanvas.getContext('2d');
        const syncSize = () => {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          this.hudCanvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
          this.hudCanvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
          this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        syncSize();
        window.addEventListener('resize', syncSize);
      }

      this._injectHotPlugUI();
      console.info(`[HotPlug] monsters.js loaded — ${MONSTER_CATALOG.length} species (incl. 5 Warhammer Mecha / Multi-Topology Rigs), Environment Destruction & Bestiary active!`);
    },

    onChunkLoaded(slotId, cx, cz, seed) {
      this.onChunkUnloaded(slotId);
      const centerX = (cx + 0.5) * WF.CONST.CHUNK_SIZE;
      const centerZ = (cz + 0.5) * WF.CONST.CHUNK_SIZE;
      if (Math.hypot(centerX, centerZ) < 22) return;

      const cSeed = (Math.imul(cx, 53471161) ^ Math.imul(cz, 289133645) ^ Math.imul(seed, 918273)) >>> 0;
      const rng = WF.mulberry32(cSeed);
      const roll = rng();

      const bw = WF.evalBiomeWeights(centerX, centerZ);
      const biome = bw.dominant;

      let tier = null, count = 0;
      if (roll < 0.048) {
        tier = 'boss'; count = 1;
      } else if (roll < 0.265) {
        tier = 'elite'; count = 2 + (rng() < 0.45 ? 1 : 0);
      } else if (roll < 0.845) {
        tier = 'minion'; count = 5 + Math.floor(rng() * 3);
      } else {
        return;
      }

      const pool = MONSTER_CATALOG.filter((m) => m.tier === tier && (m.biome === biome || (Array.isArray(m.biomes) && m.biomes.includes(biome))));
      const spec = pool.length > 0 ? pool[Math.floor(rng() * pool.length)] : MONSTER_CATALOG[0];
      const baseX = cx * WF.CONST.CHUNK_SIZE + 6 + rng() * (WF.CONST.CHUNK_SIZE - 12);
      const baseZ = cz * WF.CONST.CHUNK_SIZE + 6 + rng() * (WF.CONST.CHUNK_SIZE - 12);
      if (Math.hypot(baseX, baseZ) < 16) return;

      this._spawnGroup(spec, baseX, baseZ, count, slotId, rng);
    },

    onChunkUnloaded(slotId) {
      for (let i = this.active.length - 1; i >= 0; i--) {
        if (this.active[i].chunkSlot === slotId && this.active[i].chunkSlot >= 0) {
          this.active.splice(i, 1);
        }
      }
    },

    onWorldReset() {
      this.active.length = 0;
      this.projectiles.length = 0;
      this.telegraphs.length = 0;
    },

    spawnNearHero(specOrTier, heroX, heroZ) {
      const bw = WF.evalBiomeWeights(heroX, heroZ);
      let spec = null;
      if (typeof specOrTier === 'string') {
        if (CATALOG_BY_ID[specOrTier]) {
          spec = CATALOG_BY_ID[specOrTier];
        } else {
          const pool = MONSTER_CATALOG.filter((m) => m.tier === specOrTier && m.biome === bw.dominant);
          spec = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : MONSTER_CATALOG[0];
        }
      } else {
        spec = specOrTier;
      }
      if (!spec) spec = MONSTER_CATALOG[0];
      const count = spec.tier === 'boss' ? 1 : spec.tier === 'elite' ? 2 : 5;
      const ang = Math.random() * Math.PI * 2;
      const dist = spec.tier === 'boss' ? 16.0 : 11.0;
      this._spawnGroup(spec, heroX + Math.cos(ang) * dist, heroZ + Math.sin(ang) * dist, count, -1, Math.random);
      this.host?.showToast(`${spec.icon} 已在附近生成 ${count > 1 ? count + ' 只 ' : ''}【${spec.name}】(${spec.scale.toFixed(1)}×体型)！`);
    },

    _spawnGroup(spec, cx, cz, count, chunkSlot, rng) {
      const spread = spec.tier === 'minion' ? 4.2 : spec.tier === 'elite' ? 4.5 : 0.0;
      for (let i = 0; i < count; i++) {
        if (this.active.length >= 90) break;
        const a = (i / Math.max(1, count)) * Math.PI * 2 + rng() * 0.8;
        const r = count === 1 ? 0 : (1.8 + rng() * spread);
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const y = WF.terrainHeight(x, z);
        // Subtle natural per-instance size, proportion & color variation (never blurs tier hierarchy!)
        const sizeJitter = spec.tier === 'boss' ? 0.06 : spec.tier === 'elite' ? 0.10 : 0.12;
        const propJitter = spec.tier === 'boss' ? 0.03 : spec.tier === 'elite' ? 0.04 : 0.05;
        const instScale = spec.scale * (1.0 + (rng() * 2 - 1) * sizeJitter);
        const aspect = 1.0 + (rng() * 2 - 1) * propJitter; // >1 taller/slender, <1 stockier/wider
        const tintVar = 0.94 + rng() * 0.12;
        const spawnRad = Math.max(0.8, instScale * 0.65);
        let sx = x, sz = z;
        if (this.host?.resolveObstacleCircle) {
          const sp = this.host.resolveObstacleCircle(sx, sz, spawnRad + 0.6, 0, 0, 0);
          sx = sp.x; sz = sp.z;
        }
        const sy = WF.terrainHeight(sx, sz);
        const uid = this.nextId++;
        const massKg = computeMonsterMassKg(spec, instScale);
        this.active.push({
          uid,
          spec,
          scale: instScale,
          scaleXZ: instScale / Math.sqrt(aspect),
          scaleY: instScale * aspect,
          mass: massKg,
          tintVar,
          chunkSlot,
          homeX: sx, homeZ: sz,
          x: sx, y: sy, z: sz,
          vx: 0, vy: 0, vz: 0,
          yaw: rng() * Math.PI * 2,
          avoidSide: (uid & 1) ? 1 : -1,
          avoidTimer: 0,
          hp: spec.hp,
          maxHp: spec.hp,
          state: 'idle', // 'idle' | 'aggro' | 'return' | 'ragdoll'
          aggro: false,
          combatTimer: 0,
          offScreenTimer: 0,
          walkPhase: rng() * 6.28,
          attackTimer: 0.7 + rng() * 0.8,
          skillTimer: 2.2 + rng() * 2.0,
          trampleTimer: 0,
          swingAnim: 0,
          hitFlash: 0,
          burnTimer: 0,
          frostTimer: 0,
          shockTimer: 0,
          bossPhase: 1, // 1 -> 2 (<70%) -> 3 (<35%)
          bossShield: 0,
          // Active Boss special action state ('none' | 'chargePrep' | 'charging' | 'leaping' | 'breath')
          bossAct: 'none',
          bossActTimer: 0,
          bossActDirX: 0, bossActDirZ: 1,
          bossTargetX: x, bossTargetZ: z,
          leapStartX: x, leapStartZ: z, leapDur: 1.0,
          ragdollLife: 0,
          ragdollParts: null,
          deathStyle: 'slash',
          charAmount: 0,
          frozenStatue: false,
        });
      }
    },

    // ===================== Top-Down 2D XZ Ranged Aiming & Swept-Segment Hit Detection =====================
    // Eliminates 3D perspective parallax miss when clicking on small monsters in top-down view!
    pickCursorMonsterXZ(ndcX, ndcY, vp) {
      if (!vp || this.active.length === 0) return null;
      let best = null, bestScore = Infinity;
      for (const m of this.active) {
        if (m.state === 'ragdoll') continue;
        const my = m.y + m.scale * 0.85;
        const cw = vp[3] * m.x + vp[7] * my + vp[11] * m.z + vp[15];
        if (cw <= 0.2) continue;
        const sx = (vp[0] * m.x + vp[4] * my + vp[8] * m.z + vp[12]) / cw;
        const sy = (vp[1] * m.x + vp[5] * my + vp[9] * m.z + vp[13]) / cw;
        if (Math.abs(sx) > 1.1 || Math.abs(sy) > 1.1) continue;
        // Screen-space visual footprint (with generous minimum pick radius for small minions!)
        const topY = m.y + m.scale * 1.9;
        const cwT = vp[3] * m.x + vp[7] * topY + vp[11] * m.z + vp[15];
        const syT = cwT > 0.2 ? (vp[1] * m.x + vp[5] * topY + vp[9] * m.z + vp[13]) / cwT : sy + 0.06;
        const pickR = Math.max(0.052, Math.abs(syT - sy) * 0.95);
        const dx = ndcX - sx, dy = ndcY - sy;
        const d = Math.hypot(dx, dy);
        if (d <= pickR && d < bestScore) {
          bestScore = d;
          best = { x: m.x, z: m.z };
        }
      }
      return best;
    },

    // Pure 2D XZ continuous swept line-segment vs circle hit check (completely ignores Y height & prevents tunneling!)
    checkProjectileSegment(seg) {
      const { x0, z0, x1, z1, hitRadius = 0.8, dirX = 0, dirZ = 1, dmg = 1.0, attackType = 'slash', enchantId = 0, isCharged = false, piercing = false, hitIds = null } = seg;
      const sdx = x1 - x0, sdz = z1 - z0;
      const lenSq = sdx * sdx + sdz * sdz;
      const projRad = Math.max(0.68, hitRadius);
      const baseDmg = dmg * (isCharged ? 55 : 38);
      const hits = [];

      for (const m of this.active) {
        if (hitIds && hitIds.has(m.uid)) continue;
        let t = 0;
        if (lenSq > 1e-8) {
          t = ((m.x - x0) * sdx + (m.z - z0) * sdz) / lenSq;
          t = Math.max(0, Math.min(1, t));
        }
        const cx = x0 + sdx * t, cz = z0 + sdz * t;
        const dx = m.x - cx, dz = m.z - cz;
        const dist2D = Math.hypot(dx, dz);

        if (m.state === 'ragdoll') {
          if (dist2D <= projRad + Math.max(0.95, m.scale * 0.72) && m.ragdollParts) {
            const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
            const kMul = Math.min(1.2, 70.0 / mKg);
            const dLen = Math.hypot(dirX, dirZ) || 1;
            const nx = dirX / dLen, nz = dirZ / dLen;
            for (const part of m.ragdollParts) {
              part.vx += nx * (9.0 * kMul) + (Math.random() - 0.5) * 3.0 * kMul;
              part.vz += nz * (9.0 * kMul) + (Math.random() - 0.5) * 3.0 * kMul;
              part.vy += (4.5 + Math.random() * 2.5) * kMul;
            }
            if (hitIds) hitIds.add(m.uid);
          }
          continue;
        }

        // Generous 2D XZ footprint radius so even the smallest minions are reliably struck from every angle!
        const monRad = Math.max(1.25, m.scale * 0.88);
        if (dist2D <= monRad + projRad) {
          hits.push({ t, hitX: cx, hitZ: cz, m });
        }
      }

      if (hits.length === 0) return { hit: false, count: 0 };
      hits.sort((a, b) => a.t - b.t);

      const dLen = Math.hypot(dirX, dirZ) || 1;
      const ndx = dirX / dLen, ndz = dirZ / dLen;
      const applyTo = piercing ? hits : [hits[0]];
      for (const h of applyTo) {
        const m = h.m;
        if (hitIds) hitIds.add(m.uid);
        let style = attackType || 'slash';
        if (enchantId === 1) { m.burnTimer = Math.max(m.burnTimer, 4.5); style = 'fire'; }
        else if (enchantId === 2) { m.frostTimer = Math.max(m.frostTimer, 4.2); style = 'ice'; }
        else if (enchantId === 5 || style === 'lightning') { m.shockTimer = Math.max(m.shockTimer, 2.2); style = 'lightning'; }
        const finalDmg = Math.round(baseDmg * (0.9 + Math.random() * 0.25) * (m.bossShield > 0 ? 0.50 : 1.0));
        const projForce = seg.impactForce !== undefined ? seg.impactForce : Math.round((isCharged ? 1600 : 480) * Math.max(0.5, dmg));
        this._damageMonster(m, finalDmg, h.hitX - ndx * 0.5, h.hitZ - ndz * 0.5, ndx, ndz, style, projForce, seg.liftRatio || 0.30);
      }

      return { hit: true, count: applyTo.length, hitX: hits[0].hitX, hitZ: hits[0].hitZ, monster: hits[0].m };
    },

    // Find nearest living monster chain-lightning jump targets in sequence!
    findChainTargets(originX, originZ, jumpRange = 11.0, maxJumps = 4) {
      const visited = new Set();
      const chain = [];
      let cx = originX, cz = originZ;
      for (let step = 0; step < maxJumps; step++) {
        let best = null, bestD = jumpRange;
        for (const m of this.active) {
          if (m.state === 'ragdoll' || visited.has(m.uid)) continue;
          const d = Math.hypot(m.x - cx, m.z - cz);
          if (d <= bestD) { bestD = d; best = m; }
        }
        if (!best) break;
        visited.add(best.uid);
        chain.push(best);
        cx = best.x; cz = best.z;
      }
      return chain;
    },

    shockMonsterDirect(m, dmg, srcX, srcZ, shockDur = 2.4, impactForce = 1200) {
      if (!m || m.state === 'ragdoll') return;
      m.shockTimer = Math.max(m.shockTimer || 0, shockDur);
      this._damageMonster(m, Math.round(dmg), srcX, srcZ, m.x - srcX, m.z - srcZ, 'lightning', impactForce, 0.25);
    },

    // Newtonian Mass-Ratio & Relative-Velocity Collision / Trample Impact (used by Heavy Mechas & Bosses!)
    applyCollisionImpact(m, dmg, srcX, srcZ, dirX, dirZ, impactForce = 12000, liftRatio = 0.45, customPrefix = '💥 碾压 ') {
      if (!m || m.state === 'ragdoll') return;
      const finalDmg = Math.max(1, Math.round(dmg * (m.bossShield > 0 ? 0.55 : 1.0)));
      m.hp -= finalDmg;
      m.hitFlash = 0.22;
      m.aggro = true;
      m.state = 'aggro';
      m.combatTimer = 9.0;
      m.offScreenTimer = 0;

      const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
      const maxLiveKb = m.spec.tier === 'boss' ? 5.2 : m.spec.tier === 'elite' ? 11.5 : 16.5;
      const dv = Math.min(maxLiveKb, (impactForce * 0.48) / mKg);
      const dx = m.x - srcX, dz = m.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      m.vx += (dx / d) * dv;
      m.vz += (dz / d) * dv;

      const color = customPrefix.includes('碾压') ? '#ff7b3b' : '#ffe066';
      this._pushFloatText(m.x, m.y + m.scale * 2.15, m.z, `${customPrefix}-${finalDmg}`, color);
      const [pr, pg, pb] = m.spec.accentCol;
      this.host?.emitBurst(m.x, m.y + m.scale * 1.0, m.z, pr, pg, pb, finalDmg >= 120 ? 14 : 8, 5.0);

      if (m.hp <= 0) {
        m.hp = 0;
        this._enterRagdoll(m, srcX, srcZ, dirX, dirZ, 'blast', impactForce, liftRatio);
      }
    },

    // ===================== Player Attack & Ragdoll Handling =====================
    onPlayerAttack(atk) {
      const baseDmg = (atk.dmg || 1.0) * (atk.isCharged ? 55 : 38);
      const impactForce = atk.impactForce !== undefined ? atk.impactForce : Math.round((atk.dmg || 1.0) * (atk.isCharged ? 1600 : 450));
      const liftRatio = atk.liftRatio !== undefined ? atk.liftRatio : 0.35;

      for (const m of this.active) {
        if (atk.excludeIds && atk.excludeIds.has(m.uid)) continue;
        if (m.state === 'ragdoll') {
          const dx = m.x - atk.x, dz = m.z - atk.z;
          const d = Math.hypot(dx, dz);
          const effR = atk.radius + Math.max(0.95, m.scale * 0.72);
          if (d <= effR && m.ragdollParts && impactForce > 1) {
            const inv = d > 0.1 ? 1 / d : 1;
            const outX = d > 0.1 ? dx * inv : (atk.dirX || 0);
            const outZ = d > 0.1 ? dz * inv : (atk.dirZ || 1);
            const fall = Math.pow(Math.max(0.15, 1.0 - d / Math.max(effR, 0.5)), 0.55);
            const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
            // True Newtonian Impulse on Corpses: Meteor (78kN) launches 9.5t Boss corpses airborne; sword (450N) barely twitches them!
            const J = impactForce * fall;
            const dvH = Math.min(20.0, J / mKg);
            const dvV = Math.min(14.5, (J * liftRatio) / mKg);
            for (const part of m.ragdollParts) {
              if (atk.pullInward) {
                if (d > 1.2) {
                  part.vx -= outX * dvH;
                  part.vz -= outZ * dvH;
                  if (dvV > 0.25) part.vy = Math.min(8.0, part.vy + dvV * 0.5);
                }
              } else if (atk.vortexSwirl) {
                const tangX = -outZ, tangZ = outX;
                part.vx += (tangX * 0.90 - outX * 0.26) * dvH;
                part.vz += (tangZ * 0.90 - outZ * 0.26) * dvH;
                if (dvV > 0.25) part.vy = Math.min(12.0, part.vy + dvV);
                part.spinV += Math.min(8.0, dvH * 0.6);
              } else {
                const jit = Math.min(3.5, dvH * 0.25);
                part.vx += outX * dvH + (Math.random() - 0.5) * jit;
                part.vz += outZ * dvH + (Math.random() - 0.5) * jit;
                if (dvV > 0.25) part.vy = Math.max(part.vy, Math.min(14.5, part.vy * 0.35 + dvV * (0.85 + Math.random() * 0.3)));
                part.spinV += Math.min(12.0, dvH * 0.9);
              }
            }
          }
          continue;
        }

        const dx = m.x - atk.x, dz = m.z - atk.z;
        const d = Math.hypot(dx, dz);
        const hitRad = atk.radius + Math.max(1.10, m.scale * 0.82);
        if (d > hitRad) continue;
        if (atk.cosHalf > -0.95 && d > 1.8 + m.scale * 0.4) {
          const cosA = (dx * atk.dirX + dz * atk.dirZ) / d;
          if (cosA < atk.cosHalf) continue;
        }

        // Pure force ticks (Gravity Well pull / Tornado swirl on living monsters)
        if (atk.corpseAndPullOnly) {
          const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
          const inv = d > 0.15 ? 1 / d : 0;
          const outX = dx * inv, outZ = dz * inv;
          const fall = Math.pow(Math.max(0.15, 1.0 - d / Math.max(hitRad, 0.5)), 0.6);
          const dv = Math.min(9.0, (impactForce * fall * 0.45) / mKg);
          if (atk.pullInward && d > 1.4) {
            m.vx -= outX * dv; m.vz -= outZ * dv;
          } else if (atk.vortexSwirl) {
            m.vx += (-outZ * 0.85 - outX * 0.25) * dv;
            m.vz += ( outX * 0.85 - outZ * 0.25) * dv;
          }
          continue;
        }

        let style = atk.attackType || 'slash';
        if (atk.enchantId === 1) { m.burnTimer = Math.max(m.burnTimer, 4.5); style = 'fire'; }
        else if (atk.enchantId === 2) { m.frostTimer = Math.max(m.frostTimer, 4.2); style = 'ice'; }
        else if (atk.enchantId === 5 || style === 'lightning') { m.shockTimer = Math.max(m.shockTimer || 0, 2.4); style = 'lightning'; }

        const dmg = Math.round(baseDmg * (0.9 + Math.random() * 0.25) * (m.bossShield > 0 ? 0.50 : 1.0));
        const fall = Math.pow(Math.max(0.25, 1.0 - d / Math.max(hitRad, 0.5)), 0.45);
        this._damageMonster(m, dmg, atk.x, atk.z, atk.dirX, atk.dirZ, style, impactForce * fall, liftRatio);
      }
    },

    _damageMonster(m, dmg, srcX, srcZ, dirX, dirZ, style, impactForce = 420, liftRatio = 0.35, isDot = false) {
      if (m.state === 'ragdoll') return;
      m.hp -= dmg;
      m.hitFlash = 0.20;
      m.aggro = true;
      m.state = 'aggro';
      m.combatTimer = Math.max(m.combatTimer || 0, isDot ? 3.5 : 9.0);
      m.offScreenTimer = 0;

      // ⚖️ Skill-Power & Mass-Driven Living Knockback:
      // Weak slash (~420 N·s) barely scratches a Boss (<0.02 m/s), while a 78kN Meteor visibly jolts Elites & staggers Bosses!
      const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
      const maxLiveKb = m.spec.tier === 'boss' ? 4.8 : m.spec.tier === 'elite' ? 9.5 : 13.0;
      const dv = Math.min(maxLiveKb, (impactForce * 0.42) / mKg);
      const dx = m.x - srcX, dz = m.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      m.vx += (dx / d) * dv;
      m.vz += (dz / d) * dv;
      if (m.spec.tier === 'boss') {
        const bSpd = Math.hypot(m.vx, m.vz);
        const cap = Math.max(m.spec.speed * 1.6, 7.0);
        if (bSpd > cap) { m.vx *= cap / bSpd; m.vz *= cap / bSpd; }
      }

      const color = style === 'lightning' ? '#d49cff' : style === 'fire' ? '#ff8b47' : style === 'ice' ? '#7ceeff' : dmg >= 140 ? '#ffe066' : '#ffffff';
      const prefix = style === 'lightning' ? '⚡ ' : (dmg >= 140 ? '💥 ' : '');
      this._pushFloatText(m.x, m.y + m.scale * 2.1, m.z, `${prefix}-${dmg}`, color);

      const [pr, pg, pb] = m.spec.accentCol;
      this.host?.emitBurst(m.x, m.y + m.scale * 1.1, m.z, pr, pg, pb, m.spec.tier === 'boss' ? 14 : 7, 5.0);

      if (m.hp <= 0) {
        m.hp = 0;
        this._enterRagdoll(m, srcX, srcZ, dirX, dirZ, style, impactForce, liftRatio);
      }
    },

    _enterRagdoll(m, srcX, srcZ, dirX, dirZ, style, impactForce = 450, liftRatio = 0.35) {
      m.state = 'ragdoll';
      m.bossAct = 'none';
      m.ragdollLife = m.spec.tier === 'boss' ? 15.0 : 10.5;
      m.deathStyle = style;
      this.killCounts[m.spec.id] = (this.killCounts[m.spec.id] || 0) + 1;
      m.frozenStatue = (style === 'ice' || m.frostTimer > 0.5);
      m.charAmount = (style === 'fire' || m.burnTimer > 0.5) ? 0.85 : 0.0;

      // Notify EventBus so LootSystem & Equipment onKill behaviors (e.g. Corpse Explosion) fire cleanly!
      WF.EventBus?.emit('entity:killed', {
        monster: m, x: m.x, y: m.y, z: m.z,
        tier: m.spec.tier, biome: m.spec.biome, style, impactForce,
      });

      if (WF.Ragdoll?.createParts) {
        m.ragdollParts = WF.Ragdoll.createParts(m, srcX, srcZ, dirX, dirZ, style, impactForce, liftRatio);
        return;
      }

      const s = m.scale;
      const dx = m.x - srcX, dz = m.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      const outX = dx / d, outZ = dz / d;
      const fDirX = dirX || outX, fDirZ = dirZ || outZ;

      const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);
      const offsets = [
        { key: 'torso', ox: 0,         oy: 1.05 * s, oz: 0, rad: 0.36 * s },
        { key: 'head',  ox: 0,         oy: 1.72 * s, oz: 0, rad: 0.28 * s },
        { key: 'arm',   ox: -0.54 * s, oy: 1.15 * s, oz: 0, rad: 0.22 * s },
        { key: 'arm',   ox:  0.54 * s, oy: 1.15 * s, oz: 0, rad: 0.22 * s },
        { key: 'legs',  ox: 0,         oy: 0.42 * s, oz: 0, rad: 0.28 * s },
      ];

      const isMinion = m.spec.tier === 'minion';
      m.frozenStatue = (style === 'ice' || m.frostTimer > 0.5);
      m.charAmount = (style === 'fire' || m.burnTimer > 0.5) ? 0.85 : 0.0;

      const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
      // Newtonian death-blow launch: scales strictly with killing blow's impactForce / m.mass!
      const forceDvH = Math.min(20.0, impactForce / mKg);
      const forceDvV = Math.min(14.0, (impactForce * liftRatio) / mKg);

      m.ragdollParts = offsets.map((o, idx) => {
        const wx = m.x + o.ox * cy - o.oz * sy;
        const wy = m.y + o.oy;
        const wz = m.z + o.ox * sy + o.oz * cy;
        let vx = 0, vy = 1.0, vz = 0, spinV = 2.5;

        if (isMinion) {
          const baseH = Math.max(4.5, forceDvH);
          const baseV = Math.max(3.2, forceDvV);
          if (style === 'vortex') {
            const tangX = -outZ, tangZ = outX;
            vx = tangX * baseH + outX * 2.5 + (Math.random() - 0.5) * 3.0;
            vz = tangZ * baseH + outZ * 2.5 + (Math.random() - 0.5) * 3.0;
            vy = baseV + Math.random() * 2.5;
            spinV = 12;
          } else if (style === 'ice') {
            vx = outX * baseH; vz = outZ * baseH; vy = Math.min(4.0, baseV * 0.45); spinV = 2.0;
          } else {
            const perpX = -fDirZ, perpZ = fDirX;
            const side = (idx % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.0);
            vx = outX * baseH + perpX * side;
            vz = outZ * baseH + perpZ * side;
            vy = baseV + Math.random() * 2.2;
            spinV = Math.min(16, 4 + baseH * 0.7);
          }
        } else if (m.spec.tier === 'elite') {
          // Elite corpse: collapses heavily on weak blows, launches flying on Shockwave/Meteor!
          vx = outX * Math.max(1.8, forceDvH) + (Math.random() - 0.5) * Math.min(3.0, 1.2 + forceDvH * 0.2);
          vz = outZ * Math.max(1.8, forceDvH) + (Math.random() - 0.5) * Math.min(3.0, 1.2 + forceDvH * 0.2);
          vy = Math.max(1.5, forceDvV) + Math.random() * 1.0;
          spinV = Math.min(11, 2.0 + forceDvH * 0.45);
        } else {
          // 7–16 Ton Boss corpse: collapses in place on ordinary blows; blasted airborne by colossal Meteor slams!
          vx = outX * Math.max(0.9, forceDvH) + (Math.random() - 0.5) * Math.min(2.4, 0.8 + forceDvH * 0.2);
          vz = outZ * Math.max(0.9, forceDvH) + (Math.random() - 0.5) * Math.min(2.4, 0.8 + forceDvH * 0.2);
          vy = Math.max(0.6, forceDvV) + Math.random() * 0.6;
          spinV = Math.min(8.5, 1.0 + forceDvH * 0.45);
        }

        return {
          key: o.key, x: wx, y: wy, z: wz, vx, vy, vz, rad: o.rad,
          yaw: m.yaw, pitch: (Math.random() - 0.5) * 0.5, roll: (Math.random() - 0.5) * 0.5, spinV,
          restDist: Math.hypot(o.ox, o.oy - 1.05 * s, o.oz),
        };
      });

      if (m.spec.tier === 'boss') {
        // Colossal Boss death crash smashes nearby trees into logs!
        this.host?.smashEnvironment?.(m.x, m.z, s * 1.4, outX, outZ, 4.5, 0);
        this.host?.showToast(`🏆 击败巨型首领【${m.spec.name}】！已记录入怪物图鉴`);
        this.host?.emitBurst(m.x, m.y + 5.5, m.z, 1.0, 0.85, 0.30, 36, 5.0);
      }
      this._refreshBestiaryKillCounts();
    },

    // ===================== Per-Frame AI, Environment Destruction, Boss Mechanics & Ragdolls =====================
    update(ctx) {
      const { dt, simTime, frameCounter, hero, heroY, cam, gwDirX, gwDirZ, windSpeed, weatherMode,
              emitterArray, emitterCount, pushEmitter } = ctx;

      const sampleEmitters = (x, z) => {
        let wx = 0, wz = 0, heat = weatherMode === 4 ? 0.75 : 0, frost = weatherMode === 3 ? 0.75 : 0;
        let snowHit = 0, skillHitDmg = 0, hitStyle = 'blast', srcX = x, srcZ = z;
        for (let i = 0; i < emitterCount; i++) {
          const b = i * 16;
          const ex = emitterArray[b + 0], ez = emitterArray[b + 2], rad = emitterArray[b + 3];
          const dx = x - ex, dz = z - ez;
          const dist = Math.hypot(dx, dz);
          if (dist > rad) continue;
          const fall = Math.pow(Math.max(0, 1 - dist / Math.max(rad, 0.5)), Math.max(0.5, emitterArray[b + 11]));
          const eType = Math.round(emitterArray[b + 7]);
          const str = emitterArray[b + 6];
          const cKind = emitterArray[b + 13];
          const snowR = emitterArray[b + 14] || 0;
          let inf = fall;
          if (eType === 0) {
            const dX = emitterArray[b + 4], dZ = emitterArray[b + 5];
            const along = dx * dX + dz * dZ;
            const perp = Math.abs(dx * -dZ + dz * dX);
            const hw = 2.2 + Math.max(0, along) * emitterArray[b + 10];
            if (along < -1.2 || perp > hw) continue;
            inf = Math.max(0, 1 - perp / hw) * Math.max(0, 1 - Math.max(0, along) / rad);
            wx += dX * str * inf; wz += dZ * str * inf;
          } else if (eType === 1) {
            const inv = dist > 0.05 ? 1 / dist : 0;
            const sw = emitterArray[b + 10] || 1.25;
            wx += (-dz * inv * sw - dx * inv * 0.35) * str * fall;
            wz += ( dx * inv * sw - dz * inv * 0.35) * str * fall;
            if (Math.abs(str) > 22 && cKind !== 9.0) { skillHitDmg += Math.abs(str) * fall * 1.4; hitStyle = 'vortex'; srcX = ex; srcZ = ez; }
          } else if (eType === 2) {
            const inv = dist > 0.05 ? 1 / dist : 0;
            wx += dx * inv * str * fall * 1.15;
            wz += dz * inv * str * fall * 1.15;
            if (Math.abs(str) > 20 && cKind !== 9.0) {
              skillHitDmg += Math.abs(str) * fall * 1.2;
              hitStyle = str < 0 ? 'vortex' : 'blast';
              srcX = ex; srcZ = ez;
            }
          }
          if (emitterArray[b + 8] > 0) {
            heat += emitterArray[b + 8] * inf;
            if (cKind !== 9.0) { skillHitDmg += emitterArray[b + 8] * inf * 7.5; hitStyle = 'fire'; srcX = ex; srcZ = ez; }
          }
          if (emitterArray[b + 9] > 0) {
            frost += emitterArray[b + 9] * inf;
            if (cKind !== 9.0) { skillHitDmg += emitterArray[b + 9] * inf * 6.0; hitStyle = 'ice'; srcX = ex; srcZ = ez; }
          }
          // Snow skills freeze MONSTERS when hitting them (while only blanketing trees in snow)!
          if (snowR > 0 && cKind !== 9.0) {
            snowHit += snowR * inf;
            skillHitDmg += snowR * inf * 4.5;
            hitStyle = 'ice'; srcX = ex; srcZ = ez;
          }
        }
        return { wx, wz, heat, frost: frost + snowHit * 1.2, skillHitDmg, hitStyle, srcX, srcZ };
      };

      // 1. Update Telegraphed Warning Rings (Boss/Elite AoE slams — PHYSICALLY SMASH TREES & ALTER ENVIRONMENT!)
      for (let i = this.telegraphs.length - 1; i >= 0; i--) {
        const tg = this.telegraphs[i];
        tg.age += dt;
        if (tg.age >= tg.duration) {
          const gnd = WF.terrainHeight(tg.x, tg.z);
          pushEmitter(tg.x, gnd + 1.0, tg.z, tg.radius, 0, 0, tg.strength, tg.eType, tg.heat, tg.frost, tg.swirl || 0, 0.72, 9.0, tg.snow || 0);
          this.host?.emitBurst(tg.x, gnd + 1.2, tg.z, tg.rgb[0], tg.rgb[1], tg.rgb[2], tg.isBoss ? 30 : 18, 5.0);
          // Physically smash trees into rolling wood logs & mow grass at impact!
          if (tg.smashTrees) {
            this.host?.smashEnvironment?.(tg.x, tg.z, tg.radius * 0.72, 0, 1, tg.isBoss ? 4.5 : 2.2, tg.heat > 0 ? 1 : tg.frost > 0 ? 2 : 0);
          }
          if (Math.hypot(hero.x - tg.x, hero.z - tg.z) <= tg.radius * 0.92) {
            this.host?.triggerHeroHit(tg.isBoss ? 1.0 : 0.65);
          }
          this.telegraphs.splice(i, 1);
        }
      }

      // 2. Update Monster Projectiles & Boss Meteors
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        const prevX = pr.x, prevZ = pr.z;
        pr.age += dt;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
        if (pr.isMeteor) pr.vy -= 24.0 * dt;

        // Indestructible obstacles block monster projectiles (allowing tactical cover behind monoliths & pillars!)
        let hitObs = false;
        if (!pr.isMeteor && this.host?.raycastObstacleSegment) {
          const oh = this.host.raycastObstacleSegment(prevX, prevZ, pr.x, pr.z, 0.32);
          if (oh) {
            pr.x = oh.x; pr.z = oh.z; hitObs = true;
            this.host?.emitBurst(oh.x, WF.terrainHeight(oh.x, oh.z) + 1.2, oh.z, 0.78, 0.76, 0.72, 10, 5.0);
          }
        }

        const gnd = WF.terrainHeight(pr.x, pr.z) + 0.5;
        const dHero = Math.hypot(pr.x - hero.x, pr.z - hero.z);
        const hitHero = !hitObs && !pr.isMeteor && dHero < 1.45;
        const hitGnd = pr.y <= gnd;

        if (hitObs || hitHero || hitGnd || pr.age >= pr.maxAge) {
          if (hitHero || (pr.isMeteor && dHero < pr.radius * 0.85)) {
            this.host?.triggerHeroHit(pr.isMeteor ? 0.95 : 0.45);
          }
          if (pr.isMeteor || pr.envImpact) {
            pushEmitter(pr.x, gnd + 0.6, pr.z, pr.radius, 0, 0, pr.strength, 2.0, pr.heat, pr.frost, 0, 0.75, 9.0, pr.snow || 0);
            this.host?.emitBurst(pr.x, gnd + 0.8, pr.z, pr.rgb[0], pr.rgb[1], pr.rgb[2], 20, 5.0);
            if (pr.isMeteor) {
              this.host?.smashEnvironment?.(pr.x, pr.z, pr.radius * 0.65, 0, 1, 4.5, pr.heat > 0 ? 1 : pr.frost > 0 ? 2 : 0);
            }
          }
          this.projectiles.splice(i, 1);
        }
      }

      // 3. Update All Active Monsters & Multi-Part 3D Ragdolls
      for (let i = this.active.length - 1; i >= 0; i--) {
        const m = this.active[i];
        const s = m.scale;
        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
        if (m.swingAnim > 0) m.swingAnim = Math.max(0, m.swingAnim - dt);
        if (m.bossShield > 0) m.bossShield = Math.max(0, m.bossShield - dt);

        // --- RAGDOLL MODE (delegates to independent WF.Ragdoll service when loaded!) ---
        if (m.state === 'ragdoll') {
          m.ragdollLife -= dt;
          if (m.ragdollLife <= 0) { this.active.splice(i, 1); continue; }
          const parts = m.ragdollParts;
          const torso = parts[0];
          const env = sampleEmitters(torso.x, torso.z);
          if (WF.Ragdoll?.stepMonsterRagdoll) {
            WF.Ragdoll.stepMonsterRagdoll(m, dt, env, gwDirX, gwDirZ, windSpeed, weatherMode, this.host?.resolveObstacleCircle);
            continue;
          }
          const localSpd = Math.hypot(env.wx, env.wz);
          const massKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
          const invMass = 1.0 / massKg;
          const liftThresh = 14.0 + Math.sqrt(massKg) * 1.45;
          const maxLiftVy = Math.max(0.0, 10.5 - Math.sqrt(massKg) * 0.62);
          // Allow massive impulse blasts (e.g. full-charged Meteor!) to launch even Boss corpses cleanly, while wind stays mass-limited!
          const maxRagSpd = 24.0;

          if (env.heat > 0.35) m.charAmount = Math.min(1.0, m.charAmount + env.heat * dt * 0.4);
          if (env.frost > 0.35) m.frozenStatue = true;
          else if (weatherMode === 4) m.frozenStatue = false;

          for (let pi = 0; pi < parts.length; pi++) {
            const pt = parts[pi];
            const gnd = WF.terrainHeight(pt.x, pt.z) + pt.rad;
            const onGnd = pt.y <= gnd + 0.08;

            const agl = Math.max(0, pt.y - gnd);
            const maxAirH = Math.max(0.0, Math.min(3.5, 42.0 / Math.pow(massKg, 0.75) - 0.15));
            pt.vy -= 22.5 * dt;
            const gThresh = Math.min(28.0, 5.0 + Math.sqrt(massKg) * 1.25);
            const gForce = Math.max(0, windSpeed - gThresh) * 18.0;
            pt.vx += (gwDirX * gForce + env.wx * 38.0) * invMass * dt;
            pt.vz += (gwDirZ * gForce + env.wz * 38.0) * invMass * dt;
            if (localSpd > liftThresh && maxLiftVy > 0.25 && agl < maxAirH && pt.vy < maxLiftVy) {
              const hFade = Math.max(0, 1.0 - agl / Math.max(0.2, maxAirH));
              pt.vy = Math.min(maxLiftVy, pt.vy + Math.min(26.0, (localSpd - liftThresh) * 32.0 * invMass) * hFade * dt);
              pt.spinV += (localSpd - liftThresh) * 6.0 * invMass * dt;
            }
            if (env.heat > 0.35 && massKg < 110 && agl < maxAirH && pt.vy < 3.0) {
              pt.vy = Math.min(3.0, pt.vy + env.heat * 80.0 * invMass * dt);
            }

            const fric = (m.frozenStatue || weatherMode === 3) ? 0.45 : (onGnd ? (m.spec.tier === 'boss' ? 6.5 : m.spec.tier === 'elite' ? 4.8 : 3.4) : 0.48);
            const dmp = Math.exp(-dt * fric);
            pt.vx *= dmp; pt.vz *= dmp;
            const sp = Math.hypot(pt.vx, pt.vy, pt.vz);
            if (sp > maxRagSpd) { const k = maxRagSpd / sp; pt.vx *= k; pt.vy *= k; pt.vz *= k; }

            pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
            if (this.host?.resolveObstacleCircle) {
              const ro = this.host.resolveObstacleCircle(pt.x, pt.z, pt.rad, pt.vx, pt.vz, 0.30);
              if (ro.hit) { pt.x = ro.x; pt.z = ro.z; pt.vx = ro.vx; pt.vz = ro.vz; }
            }
            const ng = WF.terrainHeight(pt.x, pt.z) + pt.rad;
            if (pt.y < ng) {
              pt.y = ng;
              const bnc = m.spec.tier === 'boss' ? 0.08 : m.spec.tier === 'elite' ? 0.16 : (m.frozenStatue ? 0.14 : 0.28);
              if (pt.vy < -1.6) pt.vy = -pt.vy * bnc;
              else pt.vy = 0;
              pt.spinV *= Math.exp(-dt * 5.5);
            }
            const hSpd = Math.hypot(pt.vx, pt.vz);
            pt.pitch += (pt.spinV * 0.55 + hSpd * 0.25) * dt;
            pt.roll  += (pt.spinV * 0.40) * dt;
            pt.yaw   += (pt.spinV * 0.30) * dt;
          }

          const maxStretch = m.deathStyle === 'slash' && m.spec.tier === 'minion' ? 2.2 : 1.15;
          for (let pi = 1; pi < parts.length; pi++) {
            const pt = parts[pi];
            const dx = pt.x - torso.x, dy = pt.y - torso.y, dz = pt.z - torso.z;
            const dist = Math.hypot(dx, dy, dz) || 0.01;
            const target = Math.max(0.35 * s, pt.restDist * maxStretch);
            if (dist > target) {
              const pull = (dist - target) * 0.45;
              const nx = dx / dist, ny = dy / dist, nz = dz / dist;
              pt.x -= nx * pull; pt.y -= ny * pull; pt.z -= nz * pull;
              torso.x += nx * pull * 0.2; torso.y += ny * pull * 0.2; torso.z += nz * pull * 0.2;
            }
          }
          m.x = torso.x; m.y = torso.y; m.z = torso.z;
          continue;
        }

        // --- LIVING MONSTER AI & ENVIRONMENT INTERACTION ---
        const env = sampleEmitters(m.x, m.z);
        if (env.heat > 0.45) m.burnTimer = Math.max(m.burnTimer, 3.0);
        if (env.frost > 0.45) m.frostTimer = Math.max(m.frostTimer, 3.8);
        if (weatherMode === 1 || weatherMode === 5) m.burnTimer = Math.max(0, m.burnTimer - dt * 2.5);

        if (env.skillHitDmg > 1.0 && frameCounter % 8 === (m.uid % 8)) {
          this._damageMonster(m, Math.max(8, Math.round(env.skillHitDmg * 0.32)), env.srcX, env.srcZ, 0, 0, env.hitStyle);
          if (m.state === 'ragdoll') continue;
        }
        if (m.burnTimer > 0) {
          m.burnTimer -= dt;
          if (frameCounter % 20 === (m.uid % 20)) {
            this._damageMonster(m, 16, m.x, m.z, 0, 0, 'fire', 0, 0, true);
            if (m.state === 'ragdoll') continue;
          }
        }
        if (m.frostTimer > 0) m.frostTimer -= dt;
        if (m.shockTimer > 0) {
          m.shockTimer -= dt;
          if (frameCounter % 10 === (m.uid % 10)) {
            this.host?.emitBurst(m.x, m.y + s * 1.05, m.z, 0.78, 0.56, 1.0, 2, 5.0);
          }
        }
        const speedMul = m.shockTimer > 0 ? 0.24 : m.frostTimer > 0 ? 0.32 : (m.bossPhase === 3 ? 1.38 : m.bossPhase === 2 ? 1.18 : 1.0);

        // Boss 3-Phase Progression (70% Phase 2, 35% Phase 3 Final Overdrive!)
        if (m.spec.tier === 'boss') {
          if (m.bossPhase === 1 && m.hp < m.maxHp * 0.70) {
            m.bossPhase = 2;
            m.bossShield = 4.5;
            this.host?.showToast(`⚠️ 【${m.spec.name}】进入二阶段！释放元素震荡并召唤守卫！`);
            this._pushFloatText(m.x, m.y + s * 2.3, m.z, '⚡ PHASE 2 觉醒!', '#ffdb58');
            pushEmitter(m.x, m.y + 2.0, m.z, 18.0, 0, 0, 58, 2.0, m.spec.bossElem === 'fire' ? 5 : 0, m.spec.bossElem === 'ice' ? 5 : 0, 0, 0.7, 9.0, m.spec.bossElem === 'snow' ? 2 : 0);
            const minSpec = MONSTER_CATALOG.find((x) => x.tier === 'minion' && x.biome === m.spec.biome);
            if (minSpec) this._spawnGroup(minSpec, m.x, m.z, 3, m.chunkSlot, Math.random);
          } else if (m.bossPhase === 2 && m.hp < m.maxHp * 0.35) {
            m.bossPhase = 3;
            m.bossShield = 5.5;
            this.host?.showToast(`🔥 【${m.spec.name}】进入终极狂暴三阶段！精英援军降临！`);
            this._pushFloatText(m.x, m.y + s * 2.3, m.z, '🔥 PHASE 3 终极狂暴!', '#ff4655');
            this.host?.smashEnvironment?.(m.x, m.z, 12.0, 0, 1, 5.0, m.spec.bossElem === 'fire' ? 1 : 0);
            const elSpec = MONSTER_CATALOG.find((x) => x.tier === 'elite' && x.biome === m.spec.biome);
            if (elSpec) this._spawnGroup(elSpec, m.x, m.z, 1, m.chunkSlot, Math.random);
          }
        }

        // Combat-Aware Aggro & Long-Range Leash Rules (supports 40-75m missile & railgun engagements without false heal-reset!)
        if ((m.combatTimer || 0) > 0) m.combatTimer = Math.max(0, m.combatTimer - dt);
        const dHero = Math.hypot(hero.x - m.x, hero.z - m.z);
        const vp = cam.viewProj;
        const cx_ = vp[0] * m.x + vp[4] * m.y + vp[8] * m.z + vp[12];
        const cy_ = vp[1] * m.x + vp[5] * m.y + vp[9] * m.z + vp[13];
        const cw_ = vp[3] * m.x + vp[7] * m.y + vp[11] * m.z + vp[15];
        const onScreen = cw_ > 0.1 && Math.abs(cx_ / cw_) <= 1.15 && Math.abs(cy_ / cw_) <= 1.15;

        const heroStealthed = !!(WF.Mecha?.isStealthed?.());
        if (heroStealthed) {
          if (m.aggro) { m.aggro = false; m.state = 'idle'; m.bossAct = 'none'; m.offScreenTimer = 0; }
        } else if (!m.aggro) {
          if (dHero <= 12.0) { m.aggro = true; m.state = 'aggro'; m.offScreenTimer = 0; }
        } else if (m.bossAct === 'none') {
          const inActiveCombat = (m.combatTimer || 0) > 0;
          const leashDist = inActiveCombat ? 78.0 : 48.0;
          const offLimit  = inActiveCombat ? 8.0  : 4.5;
          if (dHero > leashDist) {
            m.aggro = false; m.state = 'return'; m.combatTimer = 0; m.offScreenTimer = 0;
          } else if (!onScreen && !inActiveCombat && dHero > 34.0) {
            m.offScreenTimer += dt;
            if (m.offScreenTimer > offLimit) {
              m.aggro = false; m.state = 'return'; m.offScreenTimer = 0;
            }
          } else {
            m.offScreenTimer = 0;
          }
        }

        // --- Special Colossal Boss Active Actions (Bull-Charge, Colossal Leap-Slam, Sweeping Breath!) ---
        if (m.spec.tier === 'boss' && m.bossAct !== 'none') {
          m.bossActTimer -= dt;
          if (m.bossAct === 'chargePrep') {
            // Telegraphing Bull-Charge: lock onto Hero briefly then unleash!
            const dirX = (hero.x - m.x) / Math.max(dHero, 0.01);
            const dirZ = (hero.z - m.z) / Math.max(dHero, 0.01);
            m.bossActDirX = dirX; m.bossActDirZ = dirZ;
            m.yaw = Math.atan2(dirX, dirZ);
            if (m.bossActTimer <= 0) {
              m.bossAct = 'charging';
              m.bossActTimer = 1.05;
              this._pushFloatText(m.x, m.y + s * 2.2, m.z, '🐂 毁灭冲锋!', '#ff6b4a');
            }
            continue;
          } else if (m.bossAct === 'charging') {
            // Violent 21 m/s Juggernaut Bull-Charge trampling trees — slams/halts cleanly against indestructible monoliths!
            const chgSpd = 21.0 * speedMul;
            const bossColRad = s * 0.48;
            m.vx = m.bossActDirX * chgSpd;
            m.vz = m.bossActDirZ * chgSpd;
            m.x += m.vx * dt; m.z += m.vz * dt;
            if (this.host?.resolveObstacleCircle) {
              const co = this.host.resolveObstacleCircle(m.x, m.z, bossColRad, m.vx, m.vz, 0.15);
              if (co.hit) {
                m.x = co.x; m.z = co.z; m.vx = co.vx * 0.25; m.vz = co.vz * 0.25;
                m.bossAct = 'none';
                m.bossActTimer = 0;
                this._pushFloatText(m.x, m.y + s * 2.2, m.z, '💥 撞岩震停!', '#ffdb58');
                this.host?.emitBurst(m.x - co.nx * bossColRad, m.y + 2.5, m.z - co.nz * bossColRad, 0.85, 0.82, 0.75, 22, 5.0);
                m.y = WF.terrainHeight(m.x, m.z);
                continue;
              }
            }
            m.y = WF.terrainHeight(m.x, m.z);
            m.walkPhase += dt * 18.0;
            pushEmitter(m.x, m.y + 2.0, m.z, 10.5, m.vx, m.vz, 42.0, 3.0, m.spec.bossElem === 'fire' ? 4.5 : 0, m.spec.bossElem === 'ice' ? 4.0 : 0, 0, 0.9, 9.0, m.spec.bossElem === 'snow' ? 1.8 : 0);
            if (frameCounter % 4 === 0) {
              this.host?.smashEnvironment?.(m.x + m.bossActDirX * 2.5, m.z + m.bossActDirZ * 2.5, s * 0.95, m.bossActDirX, m.bossActDirZ, 5.0, m.spec.bossElem === 'fire' ? 1 : 0);
            }
            if (Math.hypot(hero.x - m.x, hero.z - m.z) < s * 0.85) {
              this.host?.triggerHeroHit(1.0);
            }
            if (m.bossActTimer <= 0) { m.bossAct = 'none'; m.vx *= 0.2; m.vz *= 0.2; }
            continue;
          } else if (m.bossAct === 'leaping') {
            // Colossal Boss leaps 15m high into the air and slams down destroying an entire grove!
            const progress = Math.min(1.0, 1.0 - m.bossActTimer / Math.max(0.1, m.leapDur));
            m.x = m.leapStartX + (m.bossTargetX - m.leapStartX) * progress;
            m.z = m.leapStartZ + (m.bossTargetZ - m.leapStartZ) * progress;
            const gnd = WF.terrainHeight(m.x, m.z);
            m.y = gnd + Math.sin(progress * Math.PI) * 16.0;
            if (m.bossActTimer <= 0) {
              m.y = gnd;
              m.bossAct = 'none';
              const heat = m.spec.bossElem === 'fire' ? 6.5 : 0;
              const frost = m.spec.bossElem === 'ice' ? 6.8 : 0;
              const snow = m.spec.bossElem === 'snow' ? 2.5 : 0;
              pushEmitter(m.x, m.y + 1.5, m.z, 18.0, 0, 0, 72.0, 2.0, heat, frost, 0, 0.68, 9.0, snow);
              this.host?.smashEnvironment?.(m.x, m.z, 11.5, 0, 1, 5.0, heat > 0 ? 1 : frost > 0 ? 2 : 0);
              this.host?.emitBurst(m.x, m.y + 1.5, m.z, m.spec.accentCol[0], m.spec.accentCol[1], m.spec.accentCol[2], 32, 5.0);
              if (Math.hypot(hero.x - m.x, hero.z - m.z) <= 13.0) this.host?.triggerHeroHit(1.0);
            }
            continue;
          } else if (m.bossAct === 'breath') {
            // Sustained 2.0s Sweeping Elemental Breath Cone bending whole forests!
            m.yaw += dt * 1.15;
            const bx = Math.sin(m.yaw), bz = Math.cos(m.yaw);
            const heat = m.spec.bossElem === 'fire' ? 5.5 : 0;
            const frost = m.spec.bossElem === 'ice' ? 5.5 : 0;
            const snow = m.spec.bossElem === 'snow' ? 2.0 : 0;
            pushEmitter(m.x, m.y + 3.0, m.z, 24.0, bx, bz, 56.0, 0.0, heat, frost, 0.42, 0.72, 9.0, snow);
            if (frameCounter % 8 === 0) {
              this.host?.smashEnvironment?.(m.x + bx * 9.0, m.z + bz * 9.0, 5.0, bx, bz, 1.5, heat > 0 ? 1 : frost > 0 ? 2 : 0);
            }
            if (m.bossActTimer <= 0) m.bossAct = 'none';
            continue;
          }
        }

        // Standard Movement & Combat AI
        let moveX = 0, moveZ = 0;
        if (m.state === 'idle') {
          const wa = Math.sin(simTime * 0.45 + m.uid * 1.7);
          const dHome = Math.hypot(m.homeX - m.x, m.homeZ - m.z);
          if (dHome > 4.0) { moveX = (m.homeX - m.x) / dHome * 0.45; moveZ = (m.homeZ - m.z) / dHome * 0.45; }
          else if (Math.abs(wa) > 0.85) { moveX = Math.cos(m.uid + simTime * 0.3) * 0.3; moveZ = Math.sin(m.uid + simTime * 0.3) * 0.3; }
          // Gentle out-of-combat passive regeneration ONLY when completely disengaged for >9s & far from hero!
          if ((m.combatTimer || 0) <= 0 && (m.burnTimer || 0) <= 0 && dHero > 24.0 && m.hp < m.maxHp) {
            m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.03 * dt);
          }
        } else if (m.state === 'return') {
          const dHome = Math.hypot(m.homeX - m.x, m.homeZ - m.z);
          if (dHome < 2.0) { m.state = 'idle'; }
          else { moveX = (m.homeX - m.x) / dHome; moveZ = (m.homeZ - m.z) / dHome; }
        } else if (m.state === 'aggro') {
          const dirX = (hero.x - m.x) / Math.max(dHero, 0.01);
          const dirZ = (hero.z - m.z) / Math.max(dHero, 0.01);
          m.yaw = Math.atan2(dirX, dirZ);

          if (dHero > m.spec.attackRange * 0.85) { moveX = dirX; moveZ = dirZ; }

          m.attackTimer -= dt * (m.bossPhase === 3 ? 1.45 : m.bossPhase === 2 ? 1.2 : 1.0);
          if (m.attackTimer <= 0 && dHero <= m.spec.attackRange + 0.8) {
            m.attackTimer = m.spec.attackCd;
            m.swingAnim = 0.34;
            if (m.spec.attackMode === 'melee') {
              if (dHero <= m.spec.attackRange + 1.0) {
                this.host?.triggerHeroHit(m.spec.tier === 'boss' ? 0.90 : m.spec.tier === 'elite' ? 0.55 : 0.32);
              }
              if (m.spec.tier !== 'minion') {
                const hitX = m.x + dirX * (s * 0.95), hitZ = m.z + dirZ * (s * 0.95);
                pushEmitter(hitX, m.y + 1.5, hitZ, m.spec.tier === 'boss' ? 12.0 : 6.5, dirX, dirZ, m.spec.tier === 'boss' ? 40 : 22, 0.0, m.spec.bossElem === 'fire' ? 3 : 0, m.spec.bossElem === 'ice' ? 3 : 0, 0.55, 0.85, 9.0, 0);
                this.host?.smashEnvironment?.(hitX, hitZ, m.spec.tier === 'boss' ? 6.5 : 3.8, dirX, dirZ, m.spec.tier === 'boss' ? 3.5 : 1.5, 0);
              }
            } else {
              const spd = m.spec.tier === 'boss' ? 20.0 : 15.0;
              const fan = m.spec.tier === 'boss' && m.bossPhase >= 2 ? [-0.22, 0, 0.22] : [0];
              for (const af of fan) {
                const ca = Math.cos(af), sa = Math.sin(af);
                const bx = dirX * ca - dirZ * sa, bz = dirX * sa + dirZ * ca;
                this.projectiles.push({
                  x: m.x + bx * (s * 0.7), y: m.y + 1.1 * s, z: m.z + bz * (s * 0.7),
                  vx: bx * spd, vy: 0, vz: bz * spd,
                  radius: m.spec.tier === 'boss' ? 8.5 : 3.5,
                  strength: m.spec.tier === 'boss' ? 32 : 8,
                  heat: m.spec.biome === 3 ? 4.0 : 0,
                  frost: m.spec.biome === 2 && m.spec.bossElem !== 'snow' ? 4.0 : 0,
                  snow: m.spec.bossElem === 'snow' ? 1.8 : 0,
                  envImpact: m.spec.tier !== 'minion', isMeteor: false,
                  rgb: m.spec.accentCol, age: 0, maxAge: 2.2,
                });
              }
            }
          }

          if (m.spec.tier === 'elite') {
            m.skillTimer -= dt;
            if (m.skillTimer <= 0 && dHero < 16.0) {
              m.skillTimer = m.spec.skillCd;
              m.swingAnim = 0.45;
              this._castEliteSkill(m, hero, dirX, dirZ, pushEmitter);
            }
          } else if (m.spec.tier === 'boss') {
            m.skillTimer -= dt * (m.bossPhase === 3 ? 1.55 : m.bossPhase === 2 ? 1.25 : 1.0);
            if (m.skillTimer <= 0 && dHero < 24.0) {
              m.skillTimer = 4.6;
              m.swingAnim = 0.55;
              this._castBossMechanic(m, hero, dirX, dirZ);
            }
          }
        }

        // Intelligent 2D XZ Predictive Obstacle Avoidance (Monsters smoothly walk around indestructible pillars!)
        const colRad = m.spec.tier === 'boss' ? s * 0.48 : m.spec.tier === 'elite' ? s * 0.54 : Math.max(0.65, s * 0.58);
        if (m.avoidTimer > 0) m.avoidTimer = Math.max(0, m.avoidTimer - dt);
        let steeringAround = false;
        if ((moveX !== 0 || moveZ !== 0) && this.host?.steerAroundObstacles) {
          const tgtX = m.state === 'aggro' ? hero.x : m.state === 'return' ? m.homeX : null;
          const tgtZ = m.state === 'aggro' ? hero.z : m.state === 'return' ? m.homeZ : null;
          const st = this.host.steerAroundObstacles(m.x, m.z, moveX, moveZ, colRad, m.avoidSide || 1, tgtX, tgtZ);
          if (st.avoiding) {
            moveX = st.moveX;
            moveZ = st.moveZ;
            m.avoidSide = st.side;
            m.avoidTimer = 0.65;
            steeringAround = true;
          }
        }

        // Living Monster Wind Resistance driven by real physical mass (kg)!
        const mKg = Math.max(40, m.mass || computeMonsterMassKg(m.spec, m.scale));
        const windAcc = 280.0 / mKg; // ~3.9 for 72kg Minion, ~0.48 for 580kg Elite, ~0.03 for 9,500kg Boss!
        const spd = m.spec.speed * speedMul;
        m.vx = m.vx * Math.exp(-dt * 6.5) + (moveX * spd * 6.5 + env.wx * windAcc) * dt;
        m.vz = m.vz * Math.exp(-dt * 6.5) + (moveZ * spd * 6.5 + env.wz * windAcc) * dt;
        m.x += m.vx * dt; m.z += m.vz * dt;
        if (this.host?.resolveObstacleCircle) {
          const mo = this.host.resolveObstacleCircle(m.x, m.z, colRad, m.vx, m.vz, 0.0);
          if (mo.hit) { m.x = mo.x; m.z = mo.z; m.vx = mo.vx; m.vz = mo.vz; }
        }
        m.y = WF.terrainHeight(m.x, m.z);

        const hSpd = Math.hypot(m.vx, m.vz);
        if (hSpd > 0.4) {
          m.walkPhase += dt * hSpd * (m.spec.tier === 'boss' ? 0.7 : 1.6);
          if (m.state !== 'aggro' || steeringAround) m.yaw = Math.atan2(m.vx, m.vz);

          // 🌪️ Elites & Colossal Bosses physically part grass & bend trees as they stride!
          if (m.spec.tier === 'elite' || m.spec.tier === 'boss') {
            pushEmitter(m.x, m.y + 1.5, m.z, s * 1.4, m.vx, m.vz, m.spec.tier === 'boss' ? 32 : 16, 3.0, 0, 0, 0, 1.0, 9.0, 0);
          }
          // 🌳 Colossal 5x+ Bosses PHYSICALLY TRAMPLE & SMASH TREES under their giant footsteps!
          if (m.spec.tier === 'boss') {
            m.trampleTimer -= dt;
            if (m.trampleTimer <= 0) {
              m.trampleTimer = 0.22;
              this.host?.smashEnvironment?.(m.x, m.z, s * 0.72, m.vx / hSpd, m.vz / hSpd, 4.5, 0);
            }
          }
        }
      }

      this._renderHudOverlay(cam, dt);
    },

    _castEliteSkill(m, hero, dirX, dirZ, pushEmitter) {
      const sk = m.spec.skillKind;
      if (sk === 'shockwave') {
        this.telegraphs.push({ x: m.x, z: m.z, radius: 12.5, strength: 48, eType: 2, heat: 0, frost: 0, snow: 0, smashTrees: true, rgb: m.spec.accentCol, duration: 0.75, age: 0, isBoss: false });
      } else if (sk === 'vortex') {
        this.telegraphs.push({ x: hero.x, z: hero.z, radius: 12.0, strength: 42, eType: 1, swirl: 1.3, heat: 0, frost: 0, snow: 0, smashTrees: false, rgb: m.spec.accentCol, duration: 0.85, age: 0, isBoss: false });
      } else if (sk === 'frostnova') {
        this.telegraphs.push({ x: m.x, z: m.z, radius: 13.0, strength: 34, eType: 2, heat: 0, frost: 5.8, snow: 1.0, smashTrees: true, rgb: [0.48, 0.92, 1.0], duration: 0.80, age: 0, isBoss: false });
      } else if (sk === 'fireslam') {
        this.telegraphs.push({ x: m.x, z: m.z, radius: 12.5, strength: 38, eType: 2, heat: 5.8, frost: 0, snow: 0, smashTrees: true, rgb: [1.0, 0.42, 0.08], duration: 0.80, age: 0, isBoss: false });
      } else if (sk === 'gustcone') {
        pushEmitter(m.x, m.y + 1.8, m.z, 19.0, dirX, dirZ, 48.0, 0.0, 0, 0, 0.44, 0.75, 9.0, 0);
        this.host?.smashEnvironment?.(m.x + dirX * 5.0, m.z + dirZ * 5.0, 4.5, dirX, dirZ, 1.5, 0);
        this.host?.emitBurst(m.x + dirX * 3.0, m.y + 2.0, m.z + dirZ * 3.0, 0.36, 1.0, 0.78, 16, 5.0);
      }
    },

    _castBossMechanic(m, hero, dirX, dirZ) {
      const roll = Math.random();
      const elem = m.spec.bossElem;
      const arch = m.spec.bossArchetype || 'juggernaut';
      const heat = elem === 'fire' ? 6.5 : 0;
      const frost = elem === 'ice' ? 6.8 : 0;
      const snow = elem === 'snow' ? 2.4 : 0;

      if (arch === 'juggernaut') {
        // Juggernaut Bosses: 1) Bull-Charge Trampling Trees, 2) Colossal Leap-Slam, 3) Seismic Nova!
        if (roll < 0.38) {
          m.bossAct = 'chargePrep';
          m.bossActTimer = 0.85;
          m.bossActDirX = dirX; m.bossActDirZ = dirZ;
          this._pushFloatText(m.x, m.y + m.scale * 2.2, m.z, '⚠️ 蓄力冲锋!', '#ffdb58');
        } else if (roll < 0.74) {
          m.bossAct = 'leaping';
          m.leapStartX = m.x; m.leapStartZ = m.z;
          let lx = hero.x, lz = hero.z;
          if (this.host?.resolveObstacleCircle) {
            const lo = this.host.resolveObstacleCircle(lx, lz, m.scale * 0.55, 0, 0, 0);
            lx = lo.x; lz = lo.z;
          }
          m.bossTargetX = lx; m.bossTargetZ = lz;
          m.leapDur = 1.05; m.bossActTimer = 1.05;
          this._pushFloatText(m.x, m.y + m.scale * 2.2, m.z, '🦘 泰坦跃击!', '#ff8552');
          // Ground landing danger ring
          this.telegraphs.push({ x: lx, z: lz, radius: 12.0, strength: 10, eType: 2, heat: 0, frost: 0, snow: 0, smashTrees: false, rgb: [1.0, 0.35, 0.25], duration: 1.05, age: 0, isBoss: true });
        } else {
          this.telegraphs.push({ x: m.x, z: m.z, radius: 18.0, strength: 68, eType: 2, heat, frost, snow, smashTrees: true, rgb: m.spec.accentCol, duration: 1.1, age: 0, isBoss: true });
          this._pushFloatText(m.x, m.y + m.scale * 2.2, m.z, '💥 泰坦震地波!', '#ffdb58');
        }
      } else {
        // Elemental Caster Bosses: 1) Sweeping Elemental Breath Cone, 2) Meteor/Hail Barrage, 3) Twin Cyclones / Nova!
        if (roll < 0.36) {
          m.bossAct = 'breath';
          m.bossActTimer = 2.0;
          this._pushFloatText(m.x, m.y + m.scale * 2.2, m.z, '🌪️ 元素风暴扫射!', '#7ceeff');
        } else if (roll < 0.72) {
          const drops = m.bossPhase >= 3 ? 5 : m.bossPhase === 2 ? 4 : 3;
          this._pushFloatText(m.x, m.y + m.scale * 2.2, m.z, elem === 'fire' ? '☄️ 焚世流星雨!' : '🧊 极寒陨冰雨!', '#ffdb58');
          for (let k = 0; k < drops; k++) {
            const ang = (k / drops) * Math.PI * 2 + Math.random();
            const tx = hero.x + Math.cos(ang) * (k === 0 ? 1.5 : 7.5);
            const tz = hero.z + Math.sin(ang) * (k === 0 ? 1.5 : 7.5);
            this.projectiles.push({
              x: tx, y: WF.terrainHeight(tx, tz) + 22.0 + k * 4.5, z: tz,
              vx: 0, vy: -25.0, vz: 0,
              radius: 12.0, strength: 52, heat, frost, snow,
              envImpact: true, isMeteor: true, rgb: m.spec.accentCol, age: 0, maxAge: 3.2,
            });
          }
        } else {
          for (let k = 0; k < 2; k++) {
            const ang = Math.random() * Math.PI * 2;
            const tx = hero.x + Math.cos(ang) * 7.0, tz = hero.z + Math.sin(ang) * 7.0;
            this.telegraphs.push({ x: tx, z: tz, radius: 13.5, strength: 56, eType: 1, swirl: 1.4, heat, frost, snow, smashTrees: true, rgb: m.spec.accentCol, duration: 1.0 + k * 0.3, age: 0, isBoss: true });
          }
        }
      }
    },

    // ===================== Submit 3D Draw Calls =====================
    collectDraws(addPropDraw, makeModelMatrix, shockRingMesh, meteorMesh, simTime) {
      for (const tg of this.telegraphs) {
        const t = Math.min(1, tg.age / tg.duration);
        const y = WF.terrainHeight(tg.x, tg.z) + 0.16;
        addPropDraw(shockRingMesh, makeModelMatrix(tg.x, y, tg.z, simTime * 2, tg.radius, 1.0, tg.radius),
          [tg.rgb[0], tg.rgb[1], tg.rgb[2], 0.55], [tg.rgb[0], tg.rgb[1], tg.rgb[2], 1.0], [0, 0, simTime, 0], false, true);
        const inR = Math.max(0.5, tg.radius * t);
        addPropDraw(shockRingMesh, makeModelMatrix(tg.x, y + 0.08, tg.z, -simTime * 3, inR, 1.5, inR),
          [1.0, 0.35, 0.25, 0.65], [1, 0.4, 0.2, 1], [0, 0, simTime, 0], false, true);
      }

      for (const pr of this.projectiles) {
        const mesh = pr.isMeteor ? meteorMesh : this.meshes.minion.bolt;
        const sc = pr.isMeteor ? 2.1 : 1.0;
        addPropDraw(mesh, makeModelMatrix(pr.x, pr.y, pr.z, simTime * 6, sc, sc, sc, simTime * 4, 0),
          [pr.rgb[0], pr.rgb[1], pr.rgb[2], 1], [pr.rgb[0], pr.rgb[1], pr.rgb[2], 1], [0, 0, simTime, 0], true, false);
      }

      for (const m of this.active) {
        const topo = m.spec.topology || null;
        const tm = (topo && this.meshes[topo]) ? this.meshes[topo] : this.meshes[m.spec.tier];
        if (!tm) continue;
        const s = m.scale;
        const sxz = m.scaleXZ || s;
        const sy_ = m.scaleY || s;
        const tv = m.tintVar || 1.0;
        const bc = m.spec.bodyCol;
        const ac = m.spec.accentCol;

        if (m.state === 'ragdoll' && m.ragdollParts) {
          const fade = Math.min(1.0, m.ragdollLife / 1.5);
          const scXZ = sxz * fade, scY = sy_ * fade;
          if (scXZ <= 0.05) continue;
          let tint = [bc[0] * 0.75 * tv, bc[1] * 0.75 * tv, bc[2] * 0.75 * tv, 1];
          let accent = [ac[0], ac[1], ac[2], 0.2];
          if (m.frozenStatue) { tint = [0.58, 0.88, 1.0, 1]; accent = [0.65, 0.96, 1.0, 0.9]; }
          else if (m.charAmount > 0.2) { tint = [0.22, 0.18, 0.16, 1]; accent = [1.0, 0.42, 0.08, m.charAmount]; }
          for (const pt of m.ragdollParts) {
            addPropDraw(tm[pt.key], makeModelMatrix(pt.x, pt.y, pt.z, pt.yaw, scXZ, scY, scXZ, pt.pitch, pt.roll),
              tint, accent, [0, 0, simTime, 0], true, false);
          }
          continue;
        }

        // Rich Procedural Monster Animation: Idle Breathing + Velocity Chase Lean + Hit Stagger + Two-Phase Attack Lunge!
        const mSpd = Math.hypot(m.vx || 0, m.vz || 0);
        const moveRatio = Math.min(1.0, mSpd / Math.max(2.0, m.spec.speed || 4.0));
        const breath = Math.sin(simTime * (m.spec.tier === 'boss' ? 1.8 : 3.2) + m.uid * 1.7) * 0.032;
        const bob = Math.abs(Math.sin(m.walkPhase)) * 0.14 * sy_ * (0.35 + 0.65 * moveRatio);
        const chaseLean = moveRatio * 0.16 + (m.bossAct === 'charging' ? 0.24 : 0);
        const staggerPitch = m.hitFlash > 0 ? -0.26 * (m.hitFlash / 0.18) : 0;
        const atkPhase = m.swingAnim > 0 ? Math.min(1.0, m.swingAnim / 0.34) : 0;
        const atkLunge = atkPhase > 0 ? (atkPhase > 0.55 ? -0.30 * ((atkPhase - 0.55) / 0.45) : 0.34 * Math.sin((atkPhase / 0.55) * Math.PI)) : 0;
        const bodyPitch = chaseLean + staggerPitch + atkLunge;
        const armSwing = m.bossAct === 'chargePrep' ? -1.15
          : Math.sin(m.walkPhase) * 0.72 * moveRatio + (atkPhase > 0 ? (atkPhase > 0.55 ? -1.35 : 1.55 * Math.sin((atkPhase / 0.55) * Math.PI)) : 0);
        const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);
        const bSxz = sxz * (1.0 + breath * 0.6), bSy = sy_ * (1.0 + breath);

        let tint = [bc[0] * tv, bc[1] * tv, bc[2] * tv, 1];
        let accent = [ac[0], ac[1], ac[2], m.spec.tier === 'boss' ? 1.0 : 0.75];
        if (m.hitFlash > 0) { tint = [1.55, 0.55, 0.45, 1]; accent = [1.0, 0.9, 0.7, 1.0]; }
        else if (m.shockTimer > 0) {
          const fl = Math.sin(simTime * 48 + m.uid) > 0 ? 1.35 : 0.85;
          tint = [0.72 * fl, 0.62 * fl, 1.25 * fl, 1];
          accent = [0.85, 0.65, 1.0, 1.0];
        }
        else if (m.bossAct === 'chargePrep' || m.bossAct === 'charging') { tint = [bc[0] + 0.45, bc[1] * 0.6, bc[2] * 0.4, 1]; accent = [1.0, 0.35, 0.15, 1.0]; }
        else if (m.frostTimer > 0) { tint = [0.55, 0.88, 1.0, 1]; accent = [0.65, 0.96, 1.0, 0.95]; }
        else if (m.burnTimer > 0) { tint = [bc[0] * 0.55 + 0.45, bc[1] * 0.35 + 0.12, bc[2] * 0.2, 1]; accent = [1.0, 0.45, 0.08, 1.0]; }

        if (topo === 'drone') {
          // 🤖 Hovering Multi-Rotor Servo-Drone Kinematics
          const hoverY = m.y + 1.68 * sy_ + Math.sin(simTime * 4.2 + m.uid) * 0.22 * sy_;
          const tiltP = Math.min(0.28, Math.hypot(m.vx || 0, m.vz || 0) * 0.04);
          addPropDraw(tm.torso, makeModelMatrix(m.x, hoverY, m.z, m.yaw, sxz, sy_, sxz, tiltP, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head,  makeModelMatrix(m.x, hoverY + 0.34 * sy_, m.z, simTime * 18.0, sxz, sy_, sxz), tint, accent, [0, 0, simTime, 0], true, false);
          const ax = 0.44 * sxz;
          addPropDraw(tm.arm,   makeModelMatrix(m.x - ax * cy, hoverY - 0.05 * sy_, m.z + ax * sy, m.yaw, sxz, sy_, sxz, tiltP, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.arm,   makeModelMatrix(m.x + ax * cy, hoverY - 0.05 * sy_, m.z - ax * sy, m.yaw, sxz, sy_, sxz, tiltP, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.legs,  makeModelMatrix(m.x, hoverY - 0.30 * sy_, m.z, -simTime * 4.0, sxz, sy_, sxz), tint, accent, [0, 0, simTime, 0], false, false);
        } else if (topo === 'hexapod') {
          // 🕷️ Hexapod Spider Automaton: Low Chassis + 6 Articulated Legs in Alternating Tripod Gait!
          const chY = m.y + 0.78 * sy_ + Math.abs(Math.sin(m.walkPhase)) * 0.07 * sy_;
          addPropDraw(tm.torso, makeModelMatrix(m.x, chY, m.z, m.yaw, sxz, sy_, sxz), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head,  makeModelMatrix(m.x + sy * 0.52 * sxz, chY + 0.14 * sy_, m.z + cy * 0.52 * sxz, m.yaw, s, s, s), tint, accent, [0, 0, simTime, 0], true, false);
          const zOffs = [-0.36, 0.0, 0.36];
          for (let li = 0; li < 3; li++) {
            const zf = zOffs[li] * sxz;
            const tripodL = Math.sin(m.walkPhase * 1.4 + (li % 2 === 0 ? 0 : Math.PI));
            const tripodR = -tripodL;
            const lx = m.x + sy * zf, lz = m.z + cy * zf;
            const side = 0.42 * sxz;
            // Right leg (+side)
            addPropDraw(tm.arm, makeModelMatrix(lx + cy * side, chY, lz - sy * side, m.yaw + zOffs[li] * 0.55 + tripodR * 0.28, sxz, sy_, sxz, 0, tripodR * 0.26), tint, accent, [0, 0, simTime, 0], true, false);
            // Left leg (-side, mirrored yaw + PI)
            addPropDraw(tm.arm, makeModelMatrix(lx - cy * side, chY, lz + sy * side, m.yaw + Math.PI - zOffs[li] * 0.55 - tripodL * 0.28, sxz, sy_, sxz, 0, -tripodL * 0.26), tint, accent, [0, 0, simTime, 0], true, false);
          }
        } else if (topo === 'dreadnought') {
          // 🛡️ Warhammer 40K Box-Walker Dreadnought: Heavy Stomping Box Hull + Recoil + Stagger!
          const stomp = Math.abs(Math.sin(m.walkPhase)) * 0.10 * sy_ * (0.3 + 0.7 * moveRatio);
          const swayR = Math.sin(m.walkPhase) * 0.08 * moveRatio;
          addPropDraw(tm.torso, makeModelMatrix(m.x, m.y + 1.18 * sy_ + stomp, m.z, m.yaw, bSxz, bSy, bSxz, bodyPitch * 0.65, swayR), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head,  makeModelMatrix(m.x, m.y + 1.72 * sy_ + stomp, m.z, m.yaw, s, s, s, bodyPitch * 0.5, swayR), tint, accent, [0, 0, simTime, 0], true, false);
          const ax = 0.78 * sxz;
          const recoil = m.swingAnim > 0 ? -Math.sin(m.swingAnim * 10) * 0.42 : 0;
          addPropDraw(tm.arm,   makeModelMatrix(m.x - ax * cy, m.y + 1.24 * sy_ + stomp, m.z + ax * sy, m.yaw, sxz, sy_, sxz, recoil + armSwing * 0.40, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.arm,   makeModelMatrix(m.x + ax * cy, m.y + 1.24 * sy_ + stomp, m.z - ax * sy, m.yaw, sxz, sy_, sxz, recoil - armSwing * 0.40, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.legs,  makeModelMatrix(m.x, m.y + 0.72 * sy_, m.z, m.yaw, sxz, sy_, sxz, Math.sin(m.walkPhase) * 0.28 * moveRatio, 0), tint, accent, [0, 0, simTime, 0], true, false);
        } else if (topo === 'chicken_walker') {
          // 🦿 AT-ST / Sentinel Reverse-Jointed Chicken-Walker: Striding Mechanical Legs + Swiveling Turret Cockpit!
          const stride = Math.sin(m.walkPhase) * moveRatio;
          const hipY = m.y + 1.05 * sy_ + Math.abs(stride) * 0.14 * sy_;
          addPropDraw(tm.torso, makeModelMatrix(m.x, hipY, m.z, m.yaw, bSxz, bSy, bSxz, bodyPitch * 0.5, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head,  makeModelMatrix(m.x, hipY + 0.42 * sy_, m.z, m.yaw + Math.sin(simTime * 1.4 + m.uid) * 0.14, sxz, sy_, sxz, (m.swingAnim > 0 ? -0.24 : 0) + staggerPitch * 0.5, 0), tint, accent, [0, 0, simTime, 0], true, false);
          const lx = 0.38 * sxz;
          addPropDraw(tm.arm,   makeModelMatrix(m.x - lx * cy, hipY, m.z + lx * sy, m.yaw, sxz, sy_, sxz,  stride * 0.62, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.arm,   makeModelMatrix(m.x + lx * cy, hipY, m.z - lx * sy, m.yaw, sxz, sy_, sxz, -stride * 0.62, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.legs,  makeModelMatrix(m.x, hipY, m.z, m.yaw, sxz, sy_, sxz), tint, accent, [0, 0, simTime, 0], true, false);
        } else if (topo === 'war_titan') {
          // 🏰 Imperator Cathedral-Shouldered War Titan Boss: Towering Bastion Stride + Twin Volcano Siege Cannons!
          const stomp = Math.abs(Math.sin(m.walkPhase)) * 0.12 * sy_ * (0.3 + 0.7 * moveRatio);
          const swayR = Math.sin(m.walkPhase) * 0.06 * moveRatio;
          addPropDraw(tm.torso, makeModelMatrix(m.x, m.y + 1.32 * sy_ + stomp, m.z, m.yaw, bSxz, bSy, bSxz, bodyPitch * 0.45, swayR), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head,  makeModelMatrix(m.x + sy * 0.38 * sxz, m.y + 1.56 * sy_ + stomp, m.z + cy * 0.38 * sxz, m.yaw + Math.sin(simTime * 1.2) * 0.08, s, s, s, bodyPitch * 0.4, 0), tint, accent, [0, 0, simTime, 0], true, false);
          const ax = 0.96 * sxz;
          const recoil = m.swingAnim > 0 ? -Math.sin(m.swingAnim * 9) * 0.38 : 0;
          addPropDraw(tm.arm,   makeModelMatrix(m.x - ax * cy, m.y + 1.32 * sy_ + stomp, m.z + ax * sy, m.yaw, sxz, sy_, sxz, recoil + armSwing * 0.28, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.arm,   makeModelMatrix(m.x + ax * cy, m.y + 1.32 * sy_ + stomp, m.z - ax * sy, m.yaw, sxz, sy_, sxz, recoil - armSwing * 0.28, 0), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.legs,  makeModelMatrix(m.x, m.y + 0.85 * sy_, m.z, m.yaw, sxz, sy_, sxz, Math.sin(m.walkPhase) * 0.22 * moveRatio, 0), tint, accent, [0, 0, simTime, 0], true, false);
        } else {
          // Classic Bipedal Humanoid / Monster Rig with Breathing, Chase Lean, Attack Lunge & Hit Recoil!
          const swayR = Math.sin(m.walkPhase) * 0.07 * moveRatio;
          addPropDraw(tm.torso, makeModelMatrix(m.x, m.y + 1.05 * sy_ + bob, m.z, m.yaw, bSxz, bSy, bSxz, bodyPitch, swayR), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.head, makeModelMatrix(m.x, m.y + 1.72 * sy_ + bob * 1.15, m.z, m.yaw + Math.sin(simTime * 2.2 + m.uid) * 0.08, s, s, s, bodyPitch * 0.85, swayR * 0.5), tint, accent, [0, 0, simTime, 0], true, false);
          const ax = 0.54 * sxz;
          addPropDraw(tm.arm, makeModelMatrix(m.x - ax * cy, m.y + 1.18 * sy_ + bob, m.z + ax * sy, m.yaw, sxz, sy_, sxz,  armSwing, 0.14), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.arm, makeModelMatrix(m.x + ax * cy, m.y + 1.18 * sy_ + bob, m.z - ax * sy, m.yaw, sxz, sy_, sxz, -armSwing, -0.14), tint, accent, [0, 0, simTime, 0], true, false);
          addPropDraw(tm.legs, makeModelMatrix(m.x, m.y + 0.54 * sy_, m.z, m.yaw, sxz, sy_, sxz, Math.sin(m.walkPhase) * 0.36 * moveRatio, 0), tint, accent, [0, 0, simTime, 0], true, false);
        }

        if (m.bossShield > 0) {
          addPropDraw(shockRingMesh, makeModelMatrix(m.x, m.y + 2.5, m.z, simTime * 3.5, s * 1.15, 3.0, s * 1.15),
            [ac[0], ac[1], ac[2], 0.65], [1, 1, 1, 1], [0, 0, simTime, 0], false, true);
        }
        // Red directional warning lane during Boss Bull-Charge Prep!
        if (m.bossAct === 'chargePrep') {
          for (let step = 1; step <= 3; step++) {
            const lx = m.x + m.bossActDirX * (step * 5.5);
            const lz = m.z + m.bossActDirZ * (step * 5.5);
            addPropDraw(shockRingMesh, makeModelMatrix(lx, WF.terrainHeight(lx, lz) + 0.2, lz, simTime * 5, 3.2, 1.0, 3.2),
              [1.0, 0.25, 0.18, 0.72], [1, 0.3, 0.2, 1], [0, 0, simTime, 0], false, true);
          }
        }
      }
    },

    // ===================== 2D World-Space HP Bars, Boss Bar & Floating Numbers =====================
    _pushFloatText(x, y, z, text, color) {
      if (this.floatTexts.length > 60) this.floatTexts.shift();
      this.floatTexts.push({ x, y, z, text, color, age: 0, maxAge: 0.95 });
    },

    _project(vp, x, y, z, w, h) {
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.1 || cz < 0 || cz > cw) return null;
      return {
        sx: ((cx / cw) * 0.5 + 0.5) * w,
        sy: (0.5 - (cy / cw) * 0.5) * h,
      };
    },

    _renderHudOverlay(cam, dt) {
      const ctx = this.hudCtx;
      if (!ctx) return;
      const W = window.innerWidth, H = window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      const vp = cam.viewProj;

      let activeBoss = null, aliveCount = 0;

      for (const m of this.active) {
        if (m.state === 'ragdoll') continue;
        aliveCount++;
        if (m.spec.tier === 'boss' && (m.aggro || m.hp < m.maxHp)) activeBoss = m;
        if (!m.aggro && m.hp >= m.maxHp && m.spec.tier === 'minion') continue;

        const p = this._project(vp, m.x, m.y + m.scale * 2.25, m.z, W, H);
        if (!p || p.sx < -80 || p.sx > W + 80 || p.sy < 0 || p.sy > H) continue;

        const barW = m.spec.tier === 'boss' ? 130 : m.spec.tier === 'elite' ? 76 : 46;
        const barH = m.spec.tier === 'boss' ? 8 : 5;
        const ratio = Math.max(0, m.hp / m.maxHp);

        ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
        ctx.fillRect(p.sx - barW / 2 - 1, p.sy - 1, barW + 2, barH + 2);
        ctx.fillStyle = m.spec.tier === 'boss' ? '#ff4655' : m.spec.tier === 'elite' ? '#c57aff' : '#5ee389';
        ctx.fillRect(p.sx - barW / 2, p.sy, barW * ratio, barH);

        if (m.spec.tier !== 'minion') {
          ctx.font = 'bold 11px "Segoe UI","Microsoft YaHei",sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#000';
          ctx.fillText(m.spec.name, p.sx + 1, p.sy - 4);
          ctx.fillStyle = m.spec.tier === 'boss' ? '#ffe07d' : '#e6ccff';
          ctx.fillText(m.spec.name, p.sx, p.sy - 5);
        }
      }

      if (activeBoss) {
        const bw = Math.min(460, W - 360);
        const bx = (W - bw) / 2, by = 84;
        const r = Math.max(0, activeBoss.hp / activeBoss.maxHp);
        ctx.fillStyle = 'rgba(12, 14, 22, 0.88)';
        ctx.strokeStyle = 'rgba(255, 196, 77, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - 10, by - 22, bw + 20, 44, 10);
        ctx.fill(); ctx.stroke();

        ctx.font = 'bold 13px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffe599';
        const phaseTxt = activeBoss.bossPhase === 3 ? ' [终极狂暴三阶段]' : activeBoss.bossPhase === 2 ? ' [二阶段觉醒]' : '';
        ctx.fillText(`${activeBoss.spec.icon} ${activeBoss.spec.name}${phaseTxt}`, bx, by - 6);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffd1d6';
        ctx.fillText(`${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`, bx + bw, by - 6);

        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx, by + 2, bw, 11);
        const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        grad.addColorStop(0, '#c81d25');
        grad.addColorStop(1, '#ff6b4a');
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by + 2, bw * r, 11);
      }

      ctx.font = 'bold 14px "Segoe UI",monospace';
      ctx.textAlign = 'center';
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.age += dt; ft.y += dt * 2.2;
        if (ft.age >= ft.maxAge) { this.floatTexts.splice(i, 1); continue; }
        const p = this._project(vp, ft.x, ft.y, ft.z, W, H);
        if (!p) continue;
        ctx.globalAlpha = Math.max(0, 1 - ft.age / ft.maxAge);
        ctx.fillStyle = '#000'; ctx.fillText(ft.text, p.sx + 1, p.sy + 1);
        ctx.fillStyle = ft.color; ctx.fillText(ft.text, p.sx, p.sy);
      }
      ctx.globalAlpha = 1;

      const cntEl = document.getElementById('mob-alive-lbl');
      if (cntEl) cntEl.textContent = `${aliveCount} 只活跃`;
    },

    // ===================== Self-Injected Hot-Pluggable Bestiary & Monster Console UI =====================
    _injectHotPlugUI() {
      const st = document.createElement('style');
      st.textContent = `
        #bestiary-modal {
          position: fixed; inset: 0; z-index: 90; display: none; align-items: center; justify-content: center;
          background: rgba(6, 9, 15, 0.76); backdrop-filter: blur(8px); padding: 24px;
        }
        #bestiary-modal.show { display: flex; }
        .bestiary-box {
          width: min(980px, 95vw); max-height: 86vh; display: flex; flex-direction: column;
          background: rgba(14, 18, 28, 0.96); border: 1px solid rgba(180, 210, 255, 0.34);
          border-radius: 14px; overflow: hidden; box-shadow: 0 24px 64px rgba(0,0,0,0.75);
        }
        .bestiary-head {
          padding: 13px 18px; border-bottom: 1px solid rgba(148,176,214,0.22);
          display: flex; align-items: center; justify-content: space-between; background: rgba(255,255,255,0.03);
        }
        .bestiary-head h2 { margin: 0; font-size: 16px; color: #f5d88a; display: flex; align-items: center; gap: 8px; }
        .bestiary-filters {
          padding: 10px 18px; border-bottom: 1px solid rgba(148,176,214,0.16);
          display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
        }
        .bestiary-grid {
          padding: 14px 18px 20px; overflow-y: auto;
          display: grid; grid-template-columns: repeat(auto-fill, minmax(275px, 1fr)); gap: 11px;
        }
        .mob-card {
          background: rgba(24, 30, 44, 0.85); border: 1px solid rgba(148,176,214,0.24);
          border-radius: 10px; padding: 11px 12px; display: flex; flex-direction: column; gap: 6px;
        }
        .mob-card.tier-elite { border-color: rgba(196, 122, 255, 0.45); }
        .mob-card.tier-boss  { border-color: rgba(255, 196, 77, 0.62); background: rgba(36, 26, 22, 0.88); }
        .mob-card-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
        .mob-card-name { font-size: 13.5px; font-weight: 700; color: #f2f7ff; }
        .mob-tag { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
        .mob-tag.minion { background: rgba(94,227,137,0.18); color: #7ef0a6; }
        .mob-tag.elite  { background: rgba(196,122,255,0.22); color: #dfb3ff; }
        .mob-tag.boss   { background: rgba(255,95,86,0.24); color: #ffad87; }
        .mob-meta { font-size: 11px; color: #9ab0cc; display: flex; gap: 8px; flex-wrap: wrap; }
        .mob-skills { font-size: 11.5px; color: #9ce0ff; line-height: 1.45; }
        .mob-lore { font-size: 11.5px; color: #c7d4e6; line-height: 1.55; flex: 1; }
        .mob-card-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
      `;
      document.head.appendChild(st);

      const modeBar = document.getElementById('mode-bar');
      if (modeBar) {
        const btn = document.createElement('button');
        btn.className = 'toggle-chip';
        btn.id = 'btn-bestiary';
        btn.title = '打开怪物图鉴与背景故事 (G)';
        btn.innerHTML = '📖 图鉴 <span class="kbd">G</span>';
        btn.addEventListener('click', () => this.toggleBestiary());
        modeBar.appendChild(btn);
      }

      const dockLeft = document.getElementById('dock-left');
      if (dockLeft) {
        const win = document.createElement('section');
        win.className = 'console-win minimized';
        win.id = 'win-monsters';
        win.innerHTML = `
          <div class="win-head" data-win-head="win-monsters">
            <span class="win-title">👹 怪物生态 (热插拔) <span style="font-size:10.5px;color:var(--muted);font-weight:500;" id="mob-alive-lbl">0 只活跃</span></span>
            <div class="win-actions">
              <button class="win-btn" data-win-min="win-monsters" title="最小化 / 展开">+</button>
              <button class="win-btn close" data-win-hide="win-monsters" title="隐藏控制台">×</button>
            </div>
          </div>
          <div class="win-body">
            <div class="btn-grid-3">
              <button class="btn nature" id="btn-mob-minion">+ 🟢小怪群</button>
              <button class="btn" id="btn-mob-elite">+ 🟣精英队</button>
              <button class="btn fire" id="btn-mob-boss">+ 🔴地貌Boss</button>
            </div>
            <div class="btn-grid-2">
              <button class="btn active" id="btn-mob-open-book">📖 打开怪物图鉴(20种)</button>
              <button class="btn danger" id="btn-mob-clear">🧹 清空怪物</button>
            </div>
            <div style="font-size:11px;color:var(--muted);line-height:1.45;">
              • 体型分级：小怪 1.1× · 精英 2–3.4× · <b>巨型 Boss 5.2–6.2×</b><br>
              • Boss 行走/冲锋/跃击会<b>直接踩断碾碎树木</b>变成滚木桩！
            </div>
          </div>
        `;
        dockLeft.appendChild(win);
        this.host?.registerConsoleWin?.('win-monsters', '👹 怪物');
        win.querySelector('#btn-mob-minion').addEventListener('click', () => { const h = this.host?.getHeroPos(); if (h) this.spawnNearHero('minion', h.x, h.z); });
        win.querySelector('#btn-mob-elite').addEventListener('click', () => { const h = this.host?.getHeroPos(); if (h) this.spawnNearHero('elite', h.x, h.z); });
        win.querySelector('#btn-mob-boss').addEventListener('click', () => { const h = this.host?.getHeroPos(); if (h) this.spawnNearHero('boss', h.x, h.z); });
        win.querySelector('#btn-mob-open-book').addEventListener('click', () => this.toggleBestiary(true));
        win.querySelector('#btn-mob-clear').addEventListener('click', () => { this.onWorldReset(); this.host?.showToast('🧹 已清空当前所有怪物与布娃娃'); });
      }

      const modal = document.createElement('div');
      modal.id = 'bestiary-modal';
      modal.innerHTML = `
        <div class="bestiary-box">
          <div class="bestiary-head">
            <h2>📖 无尽世界怪物图鉴 (共 20 种 · 含 10 尊地貌巨型 Boss · 热插拔模块)</h2>
            <button class="btn danger" id="btn-bestiary-close" style="padding:4px 12px;">关闭 (Esc)</button>
          </div>
          <div class="bestiary-filters" id="bestiary-filters">
            <button class="btn active" data-bf-tier="all">全部体型</button>
            <button class="btn nature" data-bf-tier="minion">🟢 小怪 (1.1×)</button>
            <button class="btn" data-bf-tier="elite">🟣 精英 (2–3.4×)</button>
            <button class="btn fire" data-bf-tier="boss">🔴 Boss (5–6.2× · 10尊)</button>
            <div class="v-sep" style="height:18px;margin:0 4px;"></div>
            <button class="btn active" data-bf-biome="all">全部地貌</button>
            <button class="btn" data-bf-biome="0">🌿丛林</button>
            <button class="btn" data-bf-biome="1">🏜️沙漠</button>
            <button class="btn" data-bf-biome="2">❄️积雪</button>
            <button class="btn" data-bf-biome="3">🌋熔岩</button>
            <button class="btn" data-bf-biome="4">🌴雨林</button>
          </div>
          <div class="bestiary-grid" id="bestiary-grid"></div>
        </div>
      `;
      document.body.appendChild(modal);
      this.bestiaryEl = modal;

      modal.addEventListener('click', (e) => { if (e.target === modal) this.toggleBestiary(false); });
      modal.querySelector('#btn-bestiary-close').addEventListener('click', () => this.toggleBestiary(false));
      modal.querySelectorAll('[data-bf-tier]').forEach((b) => {
        b.addEventListener('click', () => {
          this.filterTier = b.dataset.bfTier;
          modal.querySelectorAll('[data-bf-tier]').forEach((x) => x.classList.toggle('active', x === b));
          this._renderBestiaryGrid();
        });
      });
      modal.querySelectorAll('[data-bf-biome]').forEach((b) => {
        b.addEventListener('click', () => {
          this.filterBiome = b.dataset.bfBiome;
          modal.querySelectorAll('[data-bf-biome]').forEach((x) => x.classList.toggle('active', x === b));
          this._renderBestiaryGrid();
        });
      });

      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.key.toLowerCase() === 'g') this.toggleBestiary();
        else if (e.key === 'Escape' && modal.classList.contains('show')) this.toggleBestiary(false);
      });

      this._renderBestiaryGrid();
    },

    toggleBestiary(force) {
      if (!this.bestiaryEl) return;
      const show = force !== undefined ? force : !this.bestiaryEl.classList.contains('show');
      this.bestiaryEl.classList.toggle('show', show);
      if (show) this._renderBestiaryGrid();
    },

    _refreshBestiaryKillCounts() {
      if (this.bestiaryEl && this.bestiaryEl.classList.contains('show')) this._renderBestiaryGrid();
    },

    _renderBestiaryGrid() {
      const grid = document.getElementById('bestiary-grid');
      if (!grid) return;
      grid.innerHTML = '';
      for (const m of MONSTER_CATALOG) {
        if (this.filterTier !== 'all' && m.tier !== this.filterTier) continue;
        if (this.filterBiome !== 'all' && String(m.biome) !== this.filterBiome) continue;
        const kills = this.killCounts[m.id] || 0;
        const card = document.createElement('div');
        card.className = `mob-card tier-${m.tier}`;
        card.innerHTML = `
          <div class="mob-card-top">
            <span class="mob-card-name">${m.icon} ${m.name}</span>
            <span class="mob-tag ${m.tier}">${m.tierName} ${m.scale.toFixed(1)}×</span>
          </div>
          <div class="mob-meta">
            <span>地貌: ${m.biomeName}</span>
            <span>❤️ HP ${m.hp}</span>
            <span>⚖️ ${formatMassLabel(computeMonsterMassKg(m, m.scale))}</span>
            <span>⚔️ ${m.attackMode === 'melee' ? '近战' : '远程'}</span>
          </div>
          <div class="mob-skills">${m.skillsText}</div>
          <div class="mob-lore">${m.lore}</div>
          <div class="mob-card-foot">
            <span style="font-size:11px;color:#8fa6c4;">已击败: <b style="color:#fff;">${kills}</b></span>
            <button class="btn" style="padding:3px 9px;font-size:11px;" data-summon-id="${m.id}">⚡ 召唤测试</button>
          </div>
        `;
        card.querySelector('[data-summon-id]').addEventListener('click', () => {
          const h = this.host?.getHeroPos();
          if (h) { this.spawnNearHero(m.id, h.x, h.z); this.toggleBestiary(false); }
        });
        grid.appendChild(card);
      }
    },
  };

  WF.Monsters = MGR;
})();
