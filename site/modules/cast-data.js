// Single source of truth for the 25 Meridian Universe characters, avatars & timeline.
export const ASSET_VER = 'f15f999a';

export const AVATAR_FILES = {
  Prof_Male: 'prof_male.webp',
  Prof_Female: 'prof_female.webp',
  Lin_CN_Student: 'lin_cn_student.webp',
  Alex_Intl: 'alex_intl.webp',
  Maya_Intl: 'maya_intl.webp',
  TA_Admin: 'ta_admin.webp',
  Narrator: 'narrator.webp',
  PI_Lindqvist: 'pi_lindqvist.webp',
  Peer_Sonia: 'peer_sonia.webp',
  Local_Callum: 'local_callum.webp',
  Mentee_Kenji: 'mentee_kenji.webp',
  Editor_Sterling: 'editor_sterling.webp',
  Exec_Rostova: 'exec_rostova.webp',
  Rival_Marcus: 'rival_marcus.webp',
  Fixer_Vargas: 'fixer_vargas.webp',
  Host_Thorne: 'host_thorne.webp',
  Chair_Moreau: 'chair_moreau.webp',
  Junior_Mateo: 'junior_mateo.webp',
  Field_Astrid: 'field_astrid.webp',
  Tech_Bjorn: 'tech_bjorn.webp',
  Chef_Frank: 'chef_frank.webp',
  Doc_Hannah: 'doc_hannah.webp',
  Curator_Selene: 'curator_selene.webp',
  Traveler_George: 'traveler_george.webp',
  Student_Naomi: 'student_naomi.webp',
};

export const DEFAULT_SPEAKER_CAST = [
  { id: 'Coach_ZH', role_zh: '晓彤 · 全讲精讲主理人', role_en: 'Bilingual Coach', tagline_zh: '拆透精读、词源家族、语音、三幕剧与盲盒的全能双语私教' },
  { id: 'Narrator', role_zh: 'Dr. Ethan Hale · 播客主理人', role_en: 'Podcast Host', tagline_zh: '温暖好奇的学术摆渡人，双声精读主讲' },
  { id: 'Prof_Male', role_zh: 'Dr. Julian Vance · 认知教授', role_en: 'Cognitive Science', tagline_zh: '黑咖啡重度依赖、温柔设逻辑陷阱的笑面狐狸' },
  { id: 'Prof_Female', role_zh: 'Dr. Nadia Okafor · 系主任 / 特别督察', role_en: 'Policy & Ethics Chair', tagline_zh: '惜字如金的冰山评审，以零瑕疵证据护航底线' },
  { id: 'Lin_CN_Student', role_zh: 'Claire Shen · 全季主角', role_en: 'Meridian Lead', tagline_zh: '从荧光笔捕手成长为宣誓席首席取证研究员' },
  { id: 'Alex_Intl', role_zh: 'Devon Brooks · 社会学拍档 / 风控主管', role_en: 'Sociology & AML Lead', tagline_zh: '语速飞快的数据守门人，死守原则底线' },
  { id: 'Maya_Intl', role_zh: 'Priya Nair · 辩论队长 / 立法顾问', role_en: 'Debate & Policy Counsel', tagline_zh: '言辞如刀的政策与立法谈判操盘手' },
  { id: 'TA_Admin', role_zh: 'Toby Cho · PhD 助教 / 青年 PI', role_en: 'TA & Junior PI', tagline_zh: '冰美式续命的组织良知，十年裂痕见证者' },
  { id: 'PI_Lindqvist', role_zh: 'Dr. Henrik Lindqvist · 北欧实验室 PI', role_en: 'Nordic Host PI', tagline_zh: '高礼貌下边界模糊，考验向上管理与署名博弈' },
  { id: 'Peer_Sonia', role_zh: 'Sonia Alvarez · 室友 & 实验搭档', role_en: 'Senior PhD Flatmate', tagline_zh: '延毕焦虑下动过删数念头，最终补交实验和解' },
  { id: 'Local_Callum', role_zh: 'Callum Reed · 老派英式房东', role_en: 'Private Landlord', tagline_zh: '满嘴客套却拖修克扣押金，仲裁庭被证据链击败' },
  { id: 'Mentee_Kenji', role_zh: 'Kenji Sato · 大二转学新生', role_en: 'Sophomore Mentee', tagline_zh: '过度道歉的新生，接过 Claire 递来的荧光笔' },
  { id: 'Editor_Sterling', role_zh: 'Dr. Victoria Sterling · 顶刊副主编', role_en: 'Associate Editor', tagline_zh: '冷峻公正的 Rebuttal 与 PhD 双向面试考官' },
  { id: 'Exec_Rostova', role_zh: 'Elena Rostova · 科技巨头法务 VP', role_en: 'VP & Corporate Counsel', tagline_zh: '冷血资本与 NDA 封口机器' },
  { id: 'Rival_Marcus', role_zh: 'Marcus Bell · 诉讼律师（S1 旧敌）', role_en: 'Defense Litigator', tagline_zh: '昔日校园竞争者黑化回归，持律师函设取证陷阱' },
  { id: 'Fixer_Vargas', role_zh: 'Victor Vargas · 政商清道夫', role_en: 'Lobbyist & Fixer', tagline_zh: '地下停车场递黑金、主导深伪勒索的操盘手' },
  { id: 'Host_Thorne', role_zh: 'Rachel Thorne · 黄金档调查主播', role_en: 'Primetime Anchor', tagline_zh: '八秒一打断的直播审讯官' },
  { id: 'Chair_Moreau', role_zh: 'Dr. Jean-Luc Moreau · 监管主席', role_en: 'Commission Chair', tagline_zh: '贵族派头却暗收离岸黑金的多边主席' },
  { id: 'Junior_Mateo', role_zh: 'Mateo Silva · 涉赌债泄密研究生', role_en: 'Compromised PhD Engineer', tagline_zh: '加密爆仓外泄训练密钥，拉开深水序幕' },
  { id: 'Field_Astrid', role_zh: 'Dr. Astrid Solberg · 极地冰川学家', role_en: 'Arctic Glaciologist', tagline_zh: '极夜观测站首席科学家，守护冰芯原始记录' },
  { id: 'Tech_Bjorn', role_zh: 'Captain Tor / Bjørn · 破冰船轮机长', role_en: 'Icebreaker Chief Engineer', tagline_zh: '话少可靠的北欧轮机老将，在暴风雪中保供电波' },
  { id: 'Chef_Frank', role_zh: 'Frank Moretti · 里昂/威尼斯主厨', role_en: 'Bistro Chef', tagline_zh: '固执守着老灶台与手写菜谱的风味修复师' },
  { id: 'Doc_Hannah', role_zh: 'Dr. Hannah Patel · 港口夜诊医生', role_en: 'Port Clinic Physician', tagline_zh: '在潮汐与急诊室之间斡旋的冷静内科医生' },
  { id: 'Curator_Selene', role_zh: 'Dr. Selene Vermeer · 馆藏文物修复总监', role_en: 'Senior Art Conservator', tagline_zh: '紫外灯下辨真伪、守住跨国失窃档案的策展人' },
  { id: 'Traveler_George', role_zh: 'George Lindholm · 退休海图绘制师', role_en: 'Retired Cartographer', tagline_zh: '携旧航海日志独行夜车，掌握关键历史经纬' },
  { id: 'Student_Naomi', role_zh: 'Naomi Bennett · 青年田野录音师', role_en: 'Field Sound Recordist', tagline_zh: '背着双耳麦穿行欧亚港口的敏感新生代记录者' },
];

export const SPEAKER_ROLE_MAP = Object.fromEntries(DEFAULT_SPEAKER_CAST.map(c => [c.id, c]));

export function normalizeSpeakerId(speakerId) {
  if (!speakerId) return '';
  if (AVATAR_FILES[speakerId]) return speakerId;
  const s = String(speakerId).toLowerCase();
  if (s.includes('lindqvist')) return 'PI_Lindqvist';
  if (s.includes('sonia')) return 'Peer_Sonia';
  if (s.includes('callum')) return 'Local_Callum';
  if (s.includes('kenji')) return 'Mentee_Kenji';
  if (s.includes('sterling')) return 'Editor_Sterling';
  if (s.includes('rostova')) return 'Exec_Rostova';
  if (s.includes('marcus')) return 'Rival_Marcus';
  if (s.includes('vargas')) return 'Fixer_Vargas';
  if (s.includes('thorne')) return 'Host_Thorne';
  if (s.includes('moreau')) return 'Chair_Moreau';
  if (s.includes('mateo')) return 'Junior_Mateo';
  if (s.includes('astrid') || s.includes('solberg')) return 'Field_Astrid';
  if (s.includes('bjorn') || s.includes('captain tor')) return 'Tech_Bjorn';
  if (s.includes('frank') || s.includes('moretti')) return 'Chef_Frank';
  if (s.includes('hannah') || s.includes('patel')) return 'Doc_Hannah';
  if (s.includes('selene') || s.includes('vermeer')) return 'Curator_Selene';
  if (s.includes('george') || s.includes('lindholm')) return 'Traveler_George';
  if (s.includes('naomi') || s.includes('bennett')) return 'Student_Naomi';
  if (s.includes('prof_female') || s.includes('female prof')) return 'Prof_Female';
  if (s.includes('prof') || s.includes('panel') || s.includes('chair')) return 'Prof_Male';
  if (s.includes('lin')) return 'Lin_CN_Student';
  if (s.includes('alex')) return 'Alex_Intl';
  if (s.includes('maya')) return 'Maya_Intl';
  if (s.includes('ta') || s.includes('admin') || s.includes('staff')) return 'TA_Admin';
  if (s.includes('coach_zh') || s.includes('xiaotong') || s.includes('晓彤')) return 'Coach_ZH';
  if (s.includes('narrator') || s.includes('host')) return 'Narrator';
  return '';
}

export function speakerDisplayName(speakerId) {
  const canon = normalizeSpeakerId(speakerId) || String(speakerId || 'Narrator');
  switch (canon) {
    case 'Coach_ZH': return '晓彤 · 全讲精讲';
    case 'Prof_Male': return 'Dr. Julian Vance';
    case 'Prof_Female': return 'Dr. Nadia Okafor';
    case 'Lin_CN_Student': return 'Claire Shen';
    case 'Alex_Intl': return 'Devon Brooks';
    case 'Maya_Intl': return 'Priya Nair';
    case 'TA_Admin': return 'Toby Cho';
    case 'Narrator': return 'Dr. Ethan Hale';
    case 'PI_Lindqvist': return 'Dr. Henrik Lindqvist';
    case 'Peer_Sonia': return 'Sonia Alvarez';
    case 'Local_Callum': return 'Callum Reed';
    case 'Mentee_Kenji': return 'Kenji Sato';
    case 'Editor_Sterling': return 'Dr. Victoria Sterling';
    case 'Exec_Rostova': return 'Elena Rostova';
    case 'Rival_Marcus': return 'Marcus Bell';
    case 'Fixer_Vargas': return 'Victor Vargas';
    case 'Host_Thorne': return 'Rachel Thorne';
    case 'Chair_Moreau': return 'Dr. Jean-Luc Moreau';
    case 'Junior_Mateo': return 'Mateo Silva';
    case 'Field_Astrid': return 'Dr. Astrid Solberg';
    case 'Tech_Bjorn': return 'Captain Tor / Bjørn';
    case 'Chef_Frank': return 'Frank Moretti';
    case 'Doc_Hannah': return 'Dr. Hannah Patel';
    case 'Curator_Selene': return 'Dr. Selene Vermeer';
    case 'Traveler_George': return 'George Lindholm';
    case 'Student_Naomi': return 'Naomi Bennett';
    default: return String(speakerId || 'Speaker').replace(/_/g, ' ');
  }
}

export function speakerRoleZh(speakerId) {
  const canon = normalizeSpeakerId(speakerId);
  return SPEAKER_ROLE_MAP[canon]?.role_zh || speakerId || '';
}

export function speakerClass(spk) {
  const s = String(spk || '').toLowerCase();
  if (
    s.includes('prof') || s.includes('panel') || s.includes('chair') ||
    s.includes('lindqvist') || s.includes('sterling') || s.includes('rostova') ||
    s.includes('moreau') || s.includes('thorne') ||
    s.includes('astrid') || s.includes('hannah') || s.includes('selene')
  ) return 'spk-prof';
  if (s.includes('lin')) return 'spk-lin';
  if (
    s.includes('alex') || s.includes('maya') || s.includes('sonia') ||
    s.includes('kenji') || s.includes('marcus') || s.includes('mateo') ||
    s.includes('bjorn') || s.includes('frank') || s.includes('george') || s.includes('naomi')
  ) return 'spk-peer';
  return '';
}

export function getAvatarUrl(speakerId, helpers) {
  const canon = normalizeSpeakerId(speakerId);
  const fname = AVATAR_FILES[canon];
  if (!fname) return '';
  return helpers.joinBase(helpers.CFG?.assetBase || '', `assets/english-36/avatars/${fname}?v=${ASSET_VER}`);
}

export const CAST_GRAPH = [
  { id: 'Lin_CN_Student', name: 'Claire Shen（沈清）', en: 'Claire Shen', faction: 'core', seasons: ['s1', 's2', 's3', 'fn', 'ah'],
    x: 490, y: 265, avatar: 'lin_cn_student.webp', role: '全剧主线主角 · 荣誉转学生 → 取证首席研究员',
    bio: '从凌晨四点用荧光笔救场的转学生，成长为北欧复现风暴中的严谨学者、第三季听证席上面对千万黑金与深伪勒索寸步不让的首席研究员，最终在京都与离岸团队汇合。',
    highlights: [
      { course: 'english-01-a98e41', ch: 'ch01', label: 'S1·01 凌晨荧光笔救场' },
      { course: 'english-02-e8c99c', ch: 'ch11', label: 'S2·11 离群点复现对峙' },
      { course: 'english-03-9feff8', ch: 'ch21', label: 'S3·21 议会宣誓作证' },
    ] },
  { id: 'Alex_Intl', name: 'Devon Brooks（德文）', en: 'Devon Brooks', faction: 'core', seasons: ['s1', 's2', 's3', 'fn', 'ah'],
    x: 345, y: 170, avatar: 'alex_intl.webp', role: '社会学拍档 → 科技巨头反洗钱风控 & 吹哨人',
    bio: '语速飞快的数据守门人。S1 与 Claire 从抢咖啡机吵到合写答辩；S3 潜入科技巨头风控室查获跨境黑彩导流日志并冒死实名吹哨，还为番外夜车案提供加密溯源。',
    highlights: [
      { course: 'english-01-a98e41', ch: 'ch12', label: 'S1·12 凌晨服务器宕机危机' },
      { course: 'english-03-9feff8', ch: 'ch02', label: 'S3·02 午夜风控反洗钱对峙' },
    ] },
  { id: 'Maya_Intl', name: 'Priya Nair（普莉亚）', en: 'Priya Nair', faction: 'core', seasons: ['s1', 's2', 's3', 'fn', 'ah'],
    x: 635, y: 170, avatar: 'maya_intl.webp', role: '校辩论队长 → 伦敦智库 → 跨国立法首席顾问',
    bio: '言辞如刀、极其护短的立法操盘手。S1 校际辩论夺冠；S3 持离岸审计链闭门逼宫主席 Moreau；番外第 8 集在威尼斯渡轮暴雨电话里打通两地空壳产权链。',
    highlights: [
      { course: 'english-01-a98e41', ch: 'ch28', label: 'S1·28 校际政策总决赛' },
      { course: 'english-03-9feff8', ch: 'ch20', label: 'S3·20 布鲁塞尔密室逼宫' },
    ] },
  { id: 'TA_Admin', name: 'Toby Cho（托比）', en: 'Toby Cho', faction: 'core', seasons: ['s1', 's2', 's3', 'ah'],
    x: 490, y: 115, avatar: 'ta_admin.webp', role: 'PhD 助教 → 博后统筹 → 独立青年 PI',
    bio: '冰美式续命的组织良知。十年见证实验室从零散小组到独立挂牌，S3 宁可顶住撤回 tenure 威胁也叫停涉赌泄密项目，亲自递交合规拒签备忘录。',
    highlights: [
      { course: 'english-01-a98e41', ch: 'ch02', label: 'S1·02 冰美式注册审计' },
      { course: 'english-03-9feff8', ch: 'ch04', label: 'S3·04 叫停泄密课题' },
    ] },
  { id: 'Narrator', name: 'Dr. Ethan Hale（伊桑）', en: 'Dr. Ethan Hale', faction: 'faculty', seasons: ['s1', 's2', 's3', 'fn', 'ah'],
    x: 490, y: 40, avatar: 'narrator.webp', role: '全系列纪实广播主播 · Deep Water & Field Notes 主理人',
    bio: '十年不熄的广播台声音。从校园播客起笔，S3 演播室顶住事先审查禁令发布暗网调查系列，并在番外篇把话筒背到斯瓦尔巴、里斯本、维也纳与博斯普鲁斯。',
    highlights: [
      { course: 'english-03-9feff8', ch: 'ch08', label: 'S3·08 顶住禁令开播' },
      { course: 'english-04-fn16', ch: 'ch16', label: '番外·16 所有经纬终将归位' },
    ] },
  { id: 'Prof_Male', name: 'Dr. Julian Vance（朱利安）', en: 'Dr. Julian Vance', faction: 'faculty', seasons: ['s1', 's2', 's3', 'ah'],
    x: 225, y: 95, avatar: 'prof_male.webp', role: '认知科学教授 · 联合国仲裁联合委员',
    bio: '黑咖啡重度依赖、温和设逻辑陷阱的笑面狐狸，直到 S3 听证会彻底收起私情、以零双标时间线拷问门生护航程序公正。',
    highlights: [
      { course: 'english-01-a98e41', ch: 'ch03', label: 'S1·03 办公室逻辑压力测试' },
      { course: 'english-03-9feff8', ch: 'ch15', label: 'S3·15 联合伦理听证拷问' },
    ] },
  { id: 'Prof_Female', name: 'Dr. Nadia Okafor（娜迪亚）', en: 'Dr. Nadia Okafor', faction: 'faculty', seasons: ['s1', 's2', 's3', 'ah'],
    x: 755, y: 95, avatar: 'prof_female.webp', role: '政策系主任 · 国家级特别伦理督察官',
    bio: '惜字如金的冰山评审与伯乐，专以零瑕疵取证规则护送吹哨人跨越生死线。',
    highlights: [
      { course: 'english-03-9feff8', ch: 'ch01', label: 'S3·01 审阅千万毒丸赞助' },
    ] },
  { id: 'Peer_Sonia', name: 'Sonia Alvarez（索尼娅）', en: 'Sonia Alvarez', faction: 's2', seasons: ['s2', 'ah'],
    x: 205, y: 245, avatar: 'peer_sonia.webp', role: '北欧室友 & 联合实验搭档（S2）',
    bio: '在延毕焦虑中差点删改离群实验数据，被 Claire 拦下后坦然补交对照复现并重拾友谊。',
    highlights: [{ course: 'english-02-e8c99c', ch: 'ch12', label: 'S2·12 复现争议和解' }] },
  { id: 'PI_Lindqvist', name: 'Dr. Henrik Lindqvist', en: 'Dr. Lindqvist', faction: 's2', seasons: ['s2'],
    x: 115, y: 175, avatar: 'pi_lindqvist.webp', role: '北欧合作实验室 PI（S2）',
    bio: '高礼貌高放养的资深教授，教会新人必须以书面确认署名顺序与实验权责边界。',
    highlights: [{ course: 'english-02-e8c99c', ch: 'ch04', label: 'S2·04 实验室署名暗战' }] },
  { id: 'Local_Callum', name: 'Callum Reed（卡勒姆）', en: 'Callum Reed', faction: 's2', seasons: ['s2', 'ah'],
    x: 105, y: 310, avatar: 'local_callum.webp', role: '老派英式私人房东（S2）',
    bio: '表面满口“Lovely, no rush at all”，实则拖修冬季暖气并试图克扣押金，最终在仲裁庭败于完整维修证据链。',
    highlights: [{ course: 'english-02-e8c99c', ch: 'ch08', label: 'S2·08 押金仲裁庭交锋' }] },
  { id: 'Editor_Sterling', name: 'Dr. Victoria Sterling', en: 'Dr. Sterling', faction: 's2', seasons: ['s2'],
    x: 230, y: 345, avatar: 'editor_sterling.webp', role: '顶刊副主编 & PhD 招生导师（S2）',
    bio: '冷静公正的学术守门人，主持 Rebuttal 审查与博士生双向深面。',
    highlights: [{ course: 'english-02-e8c99c', ch: 'ch19', label: 'S2·19 顶刊 Rebuttal 答辩' }] },
  { id: 'Mentee_Kenji', name: 'Kenji Sato（健司）', en: 'Kenji Sato', faction: 's2', seasons: ['s2', 'ah'],
    x: 345, y: 350, avatar: 'mentee_kenji.webp', role: '大二转学新生（S2）',
    bio: '习惯过度道歉的勤奋转学生，从 Claire 手里接过同款荧光笔与不卑不亢的方法论。',
    highlights: [{ course: 'english-02-e8c99c', ch: 'ch23', label: 'S2·23 荧光笔传承' }] },
  { id: 'Rival_Marcus', name: 'Marcus Bell（马库斯）', en: 'Marcus Bell', faction: 'antag', seasons: ['s1', 's3'],
    x: 685, y: 270, avatar: 'rival_marcus.webp', role: '前辩论宿敌 → 大律所诉讼代理（S3）',
    bio: 'S1 校际辩论赛惜败于 Claire 团队，十年后化身资本诉讼猎手，持律师函与取证陷阱正面对峙老同学。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch05', label: 'S3·05 律师函围堵取证' }] },
  { id: 'Exec_Rostova', name: 'Elena Rostova（罗斯托娃）', en: 'Elena Rostova', faction: 'antag', seasons: ['s3'],
    x: 840, y: 215, avatar: 'exec_rostova.webp', role: '科技巨头增长与法务 VP（S3）',
    bio: '冷酷精致的企业合规盾牌，惯用封口 NDA 与行业封杀围剿内部吹哨人。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch06', label: 'S3·06 NDA 封口攻防' }] },
  { id: 'Fixer_Vargas', name: 'Victor Vargas（巴尔加斯）', en: 'Victor Vargas', faction: 'antag', seasons: ['s3'],
    x: 865, y: 335, avatar: 'fixer_vargas.webp', role: '政商清道夫与灰产操盘手（S3）',
    bio: '地下停车场暗送离岸回报、操盘 AI 深伪勒索，却低估了跨国审计日志的穿透力。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch09', label: 'S3·09 深伪勒索反制' }] },
  { id: 'Chair_Moreau', name: 'Dr. Jean-Luc Moreau', en: 'Chair Moreau', faction: 'antag', seasons: ['s3'],
    x: 750, y: 385, avatar: 'chair_moreau.webp', role: '多边监管委员会主席（S3）',
    bio: '身着定制羊毛外套兜售“千万欧元日内瓦毒丸基金”，最终因离岸实益所有权败露在闭门会中体面辞任。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch01', label: 'S3·01 千万欧元封口条款' }] },
  { id: 'Host_Thorne', name: 'Rachel Thorne（索恩主播）', en: 'Rachel Thorne', faction: 'faculty', seasons: ['s3'],
    x: 615, y: 365, avatar: 'host_thorne.webp', role: '黄金档直播调查主播（S3）',
    bio: '每八秒打断一次的强硬媒体审讯官，专门测试受访者在二元逼问下的核心表达稳定性。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch12', label: 'S3·12 黄金档直播突围' }] },
  { id: 'Junior_Mateo', name: 'Mateo Silva（马特奥）', en: 'Mateo Silva', faction: 'antag', seasons: ['s3'],
    x: 525, y: 385, avatar: 'junior_mateo.webp', role: '涉赌泄密博士生工程师（S3）',
    bio: '被加密赌债裹挟外泄实验室密钥，撬动第三季深水多米诺骨牌的关键内鬼缺口。',
    highlights: [{ course: 'english-03-9feff8', ch: 'ch04', label: 'S3·04 内部泄密审问' }] },
  { id: 'Student_Naomi', name: 'Naomi Bennett（娜奥米）', en: 'Naomi Bennett', faction: 'fn', seasons: ['fn', 'ah'],
    x: 490, y: 495, avatar: 'student_naomi.webp', role: '青年田野录音师（番外篇全 16 讲视点主角）',
    bio: '背着双耳麦穿行欧亚港口与极地冰原，用真实录音带串联斯瓦尔巴、里斯本、威尼斯、维也纳、伊斯坦布尔与京都四卷离岸地图。',
    highlights: [
      { course: 'english-04-fn16', ch: 'ch01', label: '番外·01 极夜站首日' },
      { course: 'english-04-fn16', ch: 'ch16', label: '番外·16 端口大重聚' },
    ] },
  { id: 'Field_Astrid', name: 'Dr. Astrid Solberg', en: 'Dr. Astrid', faction: 'fn', seasons: ['fn'],
    x: 240, y: 485, avatar: 'field_astrid.webp', role: '斯瓦尔巴极地冰川学家（番外 Vol 1 / 4）',
    bio: '守护北纬 78 度极夜观测站多年冻土原始曲线，顶住矿业顾问施压拒绝篡改基线。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch01', label: '番外·01 冰芯校准日志' }] },
  { id: 'Tech_Bjorn', name: 'Captain Tor / Bjørn', en: 'Captain Tor', faction: 'fn', seasons: ['fn'],
    x: 115, y: 555, avatar: 'tech_bjorn.webp', role: '破冰船轮机长 & 站点工程主管（番外 Vol 1 / 4）',
    bio: '话少硬朗的北欧轮机长，二十年前因拒签航道暗约留下一只密封铜盒，暴风雪夜以生命护住短波天线。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch03', label: '番外·03 冻土封存盒' }] },
  { id: 'Chef_Frank', name: 'Frank Moretti（弗兰克）', en: 'Chef Frank', faction: 'fn', seasons: ['fn', 'ah'],
    x: 345, y: 585, avatar: 'chef_frank.webp', role: '阿尔法玛/威尼斯独立小馆主厨（番外 Vol 2 / 4）',
    bio: '固执守着酸面包老酵头与碳污手写菜谱，以完整手写营运史抗衡空壳旅企突击驱逐。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch05', label: '番外·05 炭黑菜谱账本' }] },
  { id: 'Doc_Hannah', name: 'Dr. Hannah Patel（汉娜）', en: 'Doc Hannah', faction: 'fn', seasons: ['fn', 'ah'],
    x: 490, y: 615, avatar: 'doc_hannah.webp', role: '威尼斯海港夜间急诊内科医生（番外 Vol 2 / 4）',
    bio: '在异常大潮断电夜急诊救下中毒老船夫，并与 Claire、Selene 在京都工坊对接古今潮汐手稿。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch06', label: '番外·06 水城夜间急诊室' }] },
  { id: 'Traveler_George', name: 'George Lindholm（乔治）', en: 'George', faction: 'fn', seasons: ['fn', 'ah'],
    x: 650, y: 585, avatar: 'traveler_george.webp', role: '退休英国海图绘制师（番外 Vol 2–4）',
    bio: '携带 1979 年老渔市通行地契与家族水深手稿独行东行夜车，是揭开离岸古海图伪造案的核心见证人。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch12', label: '番外·12 凌晨餐车摊牌' }] },
  { id: 'Curator_Selene', name: 'Dr. Selene Vermeer', en: 'Dr. Selene', faction: 'fn', seasons: ['fn'],
    x: 785, y: 500, avatar: 'curator_selene.webp', role: '维也纳文物保护与修复总监（番外 Vol 3 / 4）',
    bio: '用紫外荧光拆穿海图伪造暗线，与 George 跨欧护运原图穿越石教堂与边境夜车直抵博斯普鲁斯。',
    highlights: [{ course: 'english-04-fn16', ch: 'ch09', label: '番外·09 清漆下的紫外荧光' }] },
];

export const CAST_EDGES = [
  { from: 'Lin_CN_Student', to: 'Alex_Intl', label: '十年铁三角拍档' },
  { from: 'Lin_CN_Student', to: 'Maya_Intl', label: '十年战友 & 法律后盾' },
  { from: 'Alex_Intl', to: 'Maya_Intl', label: '风控 + 立法联动' },
  { from: 'Lin_CN_Student', to: 'TA_Admin', label: '助教 → 联合实验室' },
  { from: 'Narrator', to: 'Lin_CN_Student', label: '播客主理与双声精读' },
  { from: 'Prof_Male', to: 'Lin_CN_Student', label: 'S1 导师 / S3 委员' },
  { from: 'Prof_Female', to: 'Lin_CN_Student', label: '督察护航' },
  { from: 'Lin_CN_Student', to: 'Peer_Sonia', label: 'S2 合租与实验和解' },
  { from: 'Lin_CN_Student', to: 'PI_Lindqvist', label: '北欧实验室博弈' },
  { from: 'Lin_CN_Student', to: 'Local_Callum', label: '租房仲裁胜诉' },
  { from: 'Lin_CN_Student', to: 'Editor_Sterling', label: 'Rebuttal & PhD 面试' },
  { from: 'Lin_CN_Student', to: 'Mentee_Kenji', label: '荧光笔传承' },
  { from: 'Lin_CN_Student', to: 'Rival_Marcus', label: '十年宿敌正面对峙' },
  { from: 'Alex_Intl', to: 'Exec_Rostova', label: '反洗钱实名吹哨' },
  { from: 'Maya_Intl', to: 'Chair_Moreau', label: '离岸审计逼宫辞任' },
  { from: 'Fixer_Vargas', to: 'Chair_Moreau', label: '黑金与灰产同盟' },
  { from: 'Fixer_Vargas', to: 'Rival_Marcus', label: '诉讼与清道协同' },
  { from: 'Host_Thorne', to: 'Lin_CN_Student', label: '直播 60 秒突围' },
  { from: 'TA_Admin', to: 'Junior_Mateo', label: '查获赌债泄密' },
  { from: 'Narrator', to: 'Student_Naomi', label: '番外 Field Notes 电台' },
  { from: 'Lin_CN_Student', to: 'Student_Naomi', label: 'Vol 4 京都 & 港口汇流' },
  { from: 'Student_Naomi', to: 'Field_Astrid', label: 'Svalbard 极夜录音' },
  { from: 'Field_Astrid', to: 'Tech_Bjorn', label: '冰芯与短波守护' },
  { from: 'Student_Naomi', to: 'Chef_Frank', label: '阿尔法玛灶台证言' },
  { from: 'Chef_Frank', to: 'Doc_Hannah', label: '水城邻里互助' },
  { from: 'Doc_Hannah', to: 'Traveler_George', label: '夜诊救助与 1979 地契' },
  { from: 'Maya_Intl', to: 'Traveler_George', label: '渡轮越洋空壳核查' },
  { from: 'Traveler_George', to: 'Curator_Selene', label: '古海图鉴真护运' },
  { from: 'Student_Naomi', to: 'Curator_Selene', label: '夜车与石教堂声学测试' },
  { from: 'Alex_Intl', to: 'Curator_Selene', label: '餐车加密溯源连线' },
  { from: 'Lin_CN_Student', to: 'Curator_Selene', label: '京都手稿联合校验' },
];

export const TIMELINE_EVENTS = [
  { era: 'Year 1–2 · 第一季 S1', title: 'Campus Ignition · 从凌晨荧光笔到校际夺冠', cefr: 'B1 → B2',
    desc: 'Claire、Devon 与 Priya 在 Meridian 荣誉项目结盟，顶住 Julian Vance 逻辑考问与实验室停电危机，夺下校际政策辩论冠军。',
    docCourse: 'english-01-a98e41', docCh: 'ch01', color: 'var(--eng-teal)' },
  { era: 'Year 3 · 第二季 S2', title: 'Crossing the Sea · 北欧风雪、房东仲裁与和解', cefr: 'B2 → C1',
    desc: '跨海赴北欧与伦敦交换期间，直面实验数据复现危机、押金仲裁法庭、顶刊 Rebuttal 严审，最后把荧光笔递给新生 Kenji。',
    docCourse: 'english-02-e8c99c', docCh: 'ch08', color: 'var(--eng-green)' },
  { era: 'Year 6 · 第三季 S3', title: 'Deep Water · 千万欧元毒丸、深伪勒索与议会听证', cefr: 'C1 → C2',
    desc: '三年半后，Toby 担任独立实验室主任、Devon 实名揭发黑彩洗钱，三人组携手督察 Okafor 迎战 Moreau、Marcus 与 Vargas。',
    docCourse: 'english-03-9feff8', docCh: 'ch01', color: 'var(--eng-coral)' },
  { era: 'Offshore · 番外 16 讲', title: 'Meridian: Field Notes · 从北纬 78° 到博斯普鲁斯的真实坐标', cefr: 'B2 → C2',
    desc: '田野录音师 Naomi 沿着冰川站、小巷小馆、水城急诊、维也纳修复室与东行夜车，在京都与港口把所有普通守望者的实证连成离线地图。',
    docCourse: 'english-04-fn16', docCh: 'ch01', color: 'var(--amber)' },
  { era: 'After Hours · 番外 20 讲', title: 'Meridian: After Hours · 没有反派的真实闲聊与温柔沉默', cefr: 'B2 → C1',
    desc: '下班关灯后回归最普通的烟火人间：从电梯破冰、英式冷笑话、客厅雨天野餐、好友高升酸涩到午夜机场与街角最后一盏暖灯的温柔闲聊。',
    docCourse: 'english-05-ah08', docCh: 'ch01', color: '#8ab4f8' },
];

export const FACTION_META = {
  core: { label: '核心主角团', color: '#3ec4ae' },
  faculty: { label: '学者 · 主播 · 督察', color: '#f5ae48' },
  s2: { label: 'S2 海外生活圈', color: '#6fc988' },
  antag: { label: 'S3 资本 · 律政 · 暗线对手', color: '#e05c47' },
  fn: { label: '番外篇 · 离岸田野群像', color: '#7ea6e0' },
};
