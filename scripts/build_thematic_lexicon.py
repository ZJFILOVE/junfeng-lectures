#!/usr/bin/env python3
"""
Builds `/home/zhu/Projects/junfeng-lectures/site/data/vocab_lexicon.json` for the
12-Theme Interactive Vocabulary Lexicon (`#english/lexicon`).

Combines:
- All per-chapter `site/data/vocab/*.json` entries (core + inline + level-calibrated)
- `Part 2` collocations from chapter `lecture.md` files
- Real audio clip timestamps (`start_s`, `end_s`, `speaker`, `en`, `zh`, MP3 url) from
  `audio_manifest.json` so every word card can play the exact dramatic voice snippet
- 12 thematic domain classifiers using lexical + bilingual gloss + chapter/volume priors
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from word_card_utils import sanitize_cognates, word_audio_rel_path, word_key

OUT_ROOT = Path("/home/zhu/Projects/junfeng-lectures/site")
CATALOG_PATH = OUT_ROOT / "data" / "catalog.json"
VOCAB_DIR = OUT_ROOT / "data" / "vocab"
LEXICON_OUT = OUT_ROOT / "data" / "vocab_lexicon.json"
THEME_CACHE_PATH = Path("/home/zhu/讲义/英语/lexicon_theme_cache.json")
GLOBAL_ETYM_CACHE_PATH = Path("/home/zhu/讲义/英语/lexicon_etymology_cache.json")
COMPACT_CARDS_JSON = Path("/home/zhu/讲义/英语/word_deep_cards.json")

COURSE_DIR_BY_ID = {
    "english-01-a98e41": Path("/home/zhu/讲义/英语/学术英语听说36讲"),
    "english-02-e8c99c": Path("/home/zhu/讲义/英语/情景英语第二季-跨海之年24讲"),
    "english-03-9feff8": Path("/home/zhu/讲义/英语/情景英语第三季-暗流深水24讲"),
    "english-04-fn16": Path("/home/zhu/讲义/英语/情景英语番外篇-离岸地图16讲"),
    "english-05-ah08": Path("/home/zhu/讲义/英语/情景英语番外篇-打烊之后8讲"),
}

SEASON_SHORT = {
    "english-01-a98e41": "s1",
    "english-02-e8c99c": "s2",
    "english-03-9feff8": "s3",
    "english-04-fn16": "fn",
    "english-05-ah08": "ah",
}

THEMES = [
    ("academic", "学术科研与实证方法", "Research & Empirics", "🔬"),
    ("legal", "法律合规、合同与听证", "Law, Contracts & Hearings", "⚖️"),
    ("finance", "商业金融与风险审计", "Finance, Trusts & Audit", "🏦"),
    ("policy", "公共政策、治理与媒体", "Policy, Governance & Media", "🏛️"),
    ("psychology", "心理认知与人际博弈", "Psychology & Negotiation", "🧠"),
    ("tech", "科技、AI 伦理与数据安全", "AI Ethics & Cybersecurity", "🛰️"),
    ("life_work", "海外生活、租房与职场", "Overseas Life & Career", "🏠"),
    ("medical", "医疗急救与公共卫生", "Medical Triage & Health", "🩺"),
    ("maritime", "极地气候、航海与地理", "Arctic, Maritime & Charts", "🧭"),
    ("heritage", "艺术修复、历史与建筑", "Conservation & Heritage", "🎨"),
    ("culinary", "饮食风味、街区与旅行", "Culinary, Rails & Street", "☕"),
    ("rhetoric", "高阶逻辑、修辞与外交表达", "Rhetoric & Diplomacy", "🎙️"),
]

# Multi-signal domain keyword rules matched against (en + " " + zh + " " + col)
THEME_KEYWORDS: dict[str, tuple[list[str], list[str]]] = {
    "academic": (
        [
            "hypothesis", "empirical", "methodology", "peer review", "citation", "abstract",
            "thesis", "dissertation", "symposium", "colloquium", "cohort", "variable",
            "control group", "outlier", "sample", "statistical", "correlation", "regression",
            "replicat", "literature review", "scholar", "faculty", "postdoc", "undergrad",
            "seminar", "curriculum", "experiment", "plagiarism", "authorship",
            "rebuttal", "manuscript", "preprint", "tenure", "rubric", "syllabus", "monograph",
            "inference", "taxonomy", "epistem", "paradigm", "longitudinal", "falsifiab",
        ],
        [
            "实验", "假设", "实证", "论文", "期刊", "同行评审", "引用", "样本", "对照",
            "统计", "相关", "回归", "复现", "学术", "导师", "博士", "研讨", "答辩",
            "抄袭", "署名", "预印", "教职", "定量", "定性", "学科", "综述", "研究",
            "推论", "科学", "方法论", "偏差", "阈值",
        ],
    ),
    "legal": (
        [
            "clause", "statut", "fiduciary", "arbitration", "subpoena", "deposition",
            "affidavit", "injunction", "defamation", "liability", "recusal", "non-disparagement",
            "gag clause", "clawback", "indemnif", "warrant", "compliance", "perjury",
            "contempt", "tribunal", "jurisdiction", "plaintiff", "litigat", "counsel",
            "contract", "covenant", "waiver", "nda", "whistleblow", "spoliation",
            "retainer", "eviction", "lease", "tenancy", "landlord", "deed", "notariz",
            "prosecut", "testimony", "sworn", "redline", "precedent", "tort",
        ],
        [
            "条款", "仲裁", "传票", "证词", "禁令", "诽谤", "赔偿责任", "回避",
            "封口", "追回", "合规", "作伪证", "法庭", "听证", "管辖", "诉讼", "律师",
            "契约", "合同", "豁免", "保密协议", "吹哨", "租约", "房东", "驱逐",
            "宣誓", "判决", "判例", "违法", "证人", "检方", "抗辩", "侵权", "法律",
        ],
    ),
    "finance": (
        [
            "endowment", "offshore", "donor-advised", "beneficial ownership", "shell entity",
            "tranche", "solvency", "escrow", "audit", "ledger", "launder", "aml",
            "overhead", "stipend", "tuition", "bursary", "mortgage", "bankrupt", "equity",
            "dividend", "bribe", "kickback", "slush", "nominee", "trustee", "capital",
            "budget", "deficit", "disburse", "reimburse", "invoice", "deposit", "auction",
            "apprais", "syndicate", "asset", "portfolio", "fiscal", "tax-exempt",
        ],
        [
            "基金", "捐赠", "离岸", "实益", "空壳", "拨款", "偿付", "托管", "审计",
            "账本", "洗钱", "预算", "补贴", "押金", "租金", "赤字", "贿赂", "回扣",
            "黑金", "受托", "资本", "资产", "财政", "免税", "银行", "电汇", "财务",
            "收买", "拍卖", "估值", "账目", "赔付", "费用",
        ],
    ),
    "policy": (
        [
            "parliament", "regulation", "regulatory", "legislation", "commission", "inspector",
            "oversight", "public interest", "governance", "institutional capture", "lobby",
            "civic", "diplomacy", "multilateral", "sanction", "mandate", "directive",
            "senate", "hearing", "press scrum", "headline", "tabloid", "broadcast",
            "journalist", "editorial", "censorship", "accountability", "transparency",
            "bureaucrac", "policy", "regulator", "customs", "border", "treaty", "sovereign",
        ],
        [
            "议会", "监管", "立法", "委员会", "督察", "公共利益", "治理", "制度俘获",
            "游说", "公民", "外交", "多边", "制裁", "指令", "媒体", "新闻", "头条",
            "记者", "审查", "问责", "透明", "官僚", "政策", "政府", "海关", "边境",
            "条约", "主权", "市政", "公众", "政商",
        ],
    ),
    "psychology": (
        [
            "anxiet", "empath", "resilien", "burnout", "gaslight", "coercion", "manipulat",
            "boundary", "conflict", "apolog", "compuls", "addict", "impulse", "bias",
            "perception", "cognition", "introspect", "vulnerab", "composure", "temper",
            "distrust", "reconcil", "betray", "guilt", "shame", "pride", "skeptic",
            "reluctan", "hesitat", "candid", "intimidat", "hostil", "diplomatic",
            "flatter", "passive-aggressive", "self-censorship", "morale", "dilemma",
        ],
        [
            "焦虑", "共情", "韧性", "倦怠", "煤气灯", "胁迫", "操纵", "边界", "冲突",
            "道歉", "成瘾", "冲动", "偏见", "认知", "脆弱", "镇定", "脾气", "信任",
            "和解", "背叛", "愧疚", "怀疑", "犹豫", "坦诚", "威慑", "敌意", "两难",
            "情绪", "心理", "压抑", "自责", "冷静", "恐吓",
        ],
    ),
    "tech": (
        [
            "algorithm", "deepfake", "synthetic", "telemetry", "encrypted", "encrypt",
            "checksum", "hash", "server", "firewall", "metadata", "forensic", "dataset",
            "compute cluster", "pipeline", "model", "automation", "software",
            "hardware", "sensor", "probe", "calibration", "digital", "cyber",
            "signal", "frequency", "bandwidth", "latency", "crypto", "blockchain",
            "backup", "database", "open-source", "proprietary",
        ],
        [
            "算法", "深伪", "合成", "遥测", "加密", "哈希", "服务器", "防火墙", "元数据",
            "取证", "数据集", "算力", "人工智能", "自动", "软件", "硬件", "传感器",
            "校准", "数字", "网络", "泄漏", "信号", "延迟", "日志", "备份", "数据库",
            "代码", "隐私", "监测",
        ],
    ),
    "life_work": (
        [
            "apartment", "flatmate", "roommate", "landlord", "radiator", "thermostat",
            "commute", "subway", "mentor", "intern", "interview", "resume", "tenure",
            "career", "promotion", "onboarding", "workplace", "colleague", "supervisor",
            "deadline", "schedule", "visa", "dorm", "cafeteria", "orientat",
            "tuition", "stipend", "passport", "baggage", "departure", "itinerary", "severance",
        ],
        [
            "公寓", "室友", "房东", "暖气", "通勤", "地铁", "学弟", "实习", "面试",
            "职场", "同事", "主管", "截止", "签证", "宿舍", "食堂", "护照", "行李",
            "行程", "离职", "租房", "生活", "日常", "向上管理", "合租",
        ],
    ),
    "medical": (
        [
            "triage", "clinic", "hospital", "emergency", "symptom", "diagnos", "carbon monoxide",
            "hypothermia", "pulse", "oximeter", "respirat", "consent", "patient", "physician",
            "nurse", "toxic", "poison", "dose", "medication", "prescription", "pharmacy",
            "vital", "chronic", "acute", "trauma", "ward", "ambulance", "health", "clinical",
            "insur", "therapy", "pathology",
        ],
        [
            "分诊", "诊所", "医院", "急诊", "症状", "诊断", "一氧化碳", "失温", "脉搏",
            "呼吸", "知情同意", "患者", "医生", "护士", "中毒", "剂量", "处方", "药物",
            "体征", "慢性", "急性", "创伤", "病房", "救护车", "卫生", "临床", "医学",
        ],
    ),
    "maritime": (
        [
            "glacier", "permafrost", "arctic", "blizzard", "whiteout", "icebreaker", "barometer",
            "latitude", "longitude", "meridian", "coordinate", "compass", "shortwave", "radio",
            "vhf", "antenna", "lagoon", "tide", "bosphorus", "ferry", "vaporetto", "harbor",
            "pier", "vessel", "hydrograph", "sounding", "nautical", "cartograph", "maritime",
            "swell", "foghorn", "hull", "anchorage", "coastal", "sea level", "ice core",
        ],
        [
            "冰川", "冻土", "极地", "暴风雪", "破冰", "气压", "纬度", "经度", "子午",
            "坐标", "罗盘", "短波", "无线电", "天线", "潟湖", "潮汐", "潮位", "海峡",
            "渡轮", "港口", "码头", "船只", "水深", "海图", "航海", "海洋", "冰芯",
            "气象", "海岸", "航道", "雪原",
        ],
    ),
    "heritage": (
        [
            "conservation", "conservator", "varnish", "pigment", "ultraviolet", "stratigraphy",
            "manuscript", "scroll", "archive", "archival", "cathedral", "belfry", "vault",
            "gallery", "museum", "curator", "provenance", "forgery", "forged", "authentic",
            "restoration", "restore", "parchment", "ink", "triangulation", "acoustic",
            "reverberation", "heritage", "artifact", "chronicle", "historic", "timber", "ceramic",
        ],
        [
            "修复", "清漆", "颜料", "紫外", "手稿", "古卷", "档案", "教堂", "穹顶",
            "画廊", "博物馆", "策展", "溯源", "伪造", "真伪", "羊皮纸", "文物", "遗迹",
            "历史", "木作", "回响", "声学", "馆藏", "文献",
        ],
    ),
    "culinary": (
        [
            "bistro", "kitchen", "chef", "sourdough", "skillet", "simmer", "espresso", "oven",
            "hearth", "recipe", "ferment", "dough", "bread", "coffee", "tea", "wine", "vintage",
            "sleeper car", "dining car", "compartment", "train", "locomotive", "railway", "ticket",
            "alley", "cobblestone", "bakery", "flavor", "roast", "broth", "seasoning", "tableware",
        ],
        [
            "小馆", "厨房", "主厨", "酸面包", "酵头", "煎锅", "咖啡", "烤炉", "灶台",
            "菜谱", "发酵", "葡萄酒", "餐车", "卧铺", "列车", "火车", "铁轨", "小巷",
            "面包房", "风味", "烘焙", "美食", "旅途", "街区",
        ],
    ),
    "rhetoric": (
        [
            "rhetoric", "caveat", "nuance", "qualifier", "hedg", "concess", "counterargument",
            "strawman", "pivot", "reframe", "distinction", "assertion", "premise", "inference",
            "paradox", "irony", "candor", "eloquen", "concise", "synthes", "articulate",
            "unequivocal", "ostensibly", "conversely", "moreover", "nevertheless", "crucially",
            "arguably", "namely", "procedural", "dispassionate", "incisive", "tactful", "diplomatic",
        ],
        [
            "修辞", "限定", "让步", "反驳", "逻辑", "前提", "论据", "转折", "区分",
            "概括", "升华", "表达", "措辞", "语域", "外交辞令", "精准", "地道", "委婉",
            "克制", "明确", "表面上", "反观", "论证", "陈述",
        ],
    ),
}


def parse_part2_collocations(md_text: str) -> dict[str, str]:
    cols: dict[str, str] = {}
    for line in md_text.splitlines():
        s = line.strip()
        if not s.startswith("|") or not re.match(r"^\|\s*\d+\s*\|", s):
            continue
        cells = [c.strip() for c in s.strip("|").split("|")]
        if len(cells) >= 5:
            raw_word = re.sub(r"\*\*([^*]+)\*\*", r"\1", cells[1])
            raw_word = re.sub(r"\([^)]*\)", "", raw_word).strip().lower()
            col_txt = re.sub(r"[*`]", "", cells[4]).strip()
            if raw_word and col_txt and len(col_txt) > 2:
                cols[raw_word] = col_txt
    return cols


def extract_manifest_clips(audio_manifest_path: Path, doc_id: str, ch_label: str) -> list[dict]:
    if not audio_manifest_path.is_file():
        return []
    try:
        am = json.loads(audio_manifest_path.read_text(encoding="utf-8"))
    except Exception:
        return []
    tr = am.get("tracks") or am
    clips = []

    def add_span(
        rel_file: str,
        st: float | int | None,
        ed: float | int | None,
        spk: str,
        en_txt: str,
        zh_txt: str,
        priority: int,
    ) -> None:
        txt = (en_txt or "").strip()
        if not txt or not rel_file:
            return
        if st is None or ed is None or float(ed) <= float(st):
            return
        clips.append({
            "priority": priority,
            "d": doc_id,
            "lbl": ch_label,
            "f": rel_file,
            "s": round(float(st), 2),
            "e": round(float(ed), 2),
            "spk": str(spk or "Narrator"),
            "en": txt,
            "zh": (zh_txt or "").strip(),
        })

    def add_turn(t: dict, rel_file: str, priority: int) -> None:
        add_span(
            rel_file,
            t.get("start_s"),
            t.get("end_s"),
            t.get("speaker") or "Narrator",
            t.get("text") or "",
            t.get("text_zh") or "",
            priority,
        )

    dlg = tr.get("audio_03_scene_dialogue") or {}
    if dlg.get("file"):
        for tn in dlg.get("turns") or []:
            add_turn(tn, dlg["file"], 4)

    for rk in ("reading_a", "reading_b"):
        rd = (tr.get("audio_01_readings") or {}).get(rk) or {}
        if rd.get("file"):
            for tn in rd.get("turns") or []:
                add_turn(tn, rd["file"], 3)

    qa_obj = tr.get("audio_05_qa_box")
    qa_items = qa_obj if isinstance(qa_obj, list) else (qa_obj or {}).get("items", [])
    for q in qa_items or []:
        dur = float(q.get("duration_s") or 0)
        if q.get("file") and q.get("text") and dur > 0:
            add_span(
                q["file"],
                0.0,
                dur,
                q.get("speaker") or "Narrator",
                q.get("text") or "",
                q.get("text_zh") or q.get("hint_zh") or "",
                2,
            )

    dr = tr.get("audio_04_drills") or {}
    if dr.get("file"):
        dr_file = dr["file"]
        dr_spk = dr.get("speaker") or "Narrator"
        for it in dr.get("items") or []:
            has_prompt = bool((it.get("prompt_text") or "").strip())
            if has_prompt:
                add_span(
                    dr_file,
                    it.get("play1_start_s"),
                    it.get("play1_end_s"),
                    it.get("prompt_speaker") or dr_spk,
                    it.get("prompt_text") or "",
                    it.get("prompt_text_zh") or "",
                    2,
                )
            if (it.get("text") or "").strip():
                st = it.get("play2_start_s") if has_prompt else it.get("play1_start_s")
                ed = it.get("play2_end_s") if has_prompt else it.get("play1_end_s")
                add_span(
                    dr_file,
                    st,
                    ed,
                    it.get("response_speaker") or dr_spk,
                    it.get("text") or "",
                    it.get("text_zh") or "",
                    2,
                )

    for gk in ("audio_00_episode_intro", "audio_06_episode_outro"):
        gr = tr.get(gk) or {}
        if gr.get("file"):
            for tn in gr.get("turns") or []:
                add_turn(tn, gr["file"], 1)

    sh = tr.get("audio_02_shadowing") or {}
    sc = sh.get("slow_chunked") or {}
    if sc.get("file"):
        sc_spk = sc.get("speaker") or "Lin_CN_Student"
        for ck in sc.get("chunks") or []:
            add_span(
                sc["file"],
                ck.get("start_s"),
                ck.get("end_s"),
                ck.get("speaker") or sc_spk,
                ck.get("text") or "",
                ck.get("text_zh") or "",
                1,
            )

    return clips


VALID_THEME_IDS = {t[0] for t in THEMES}


def classify_themes(en: str, zh: str, col: str, seasons: set[str], ch_themes_hint: Counter, cache: dict[str, list[str]]) -> list[str]:
    cached = cache.get(en.strip().lower())
    if isinstance(cached, list):
        clean = [t for t in cached if t in VALID_THEME_IDS][:2]
        if clean:
            return clean

    text_en = f"{en} {col}".lower()
    text_zh = zh
    scores: dict[str, float] = defaultdict(float)

    for tid, (en_kws, zh_kws) in THEME_KEYWORDS.items():
        for kw in en_kws:
            if re.search(rf"\b{re.escape(kw)}", text_en):
                scores[tid] += 3.2 if kw in en.lower() else 1.8
        for zkw in zh_kws:
            if zkw in text_zh:
                scores[tid] += 2.6

    if ch_themes_hint:
        top_hint, _ = ch_themes_hint.most_common(1)[0]
        scores[top_hint] += 0.9

    ranked = sorted(scores.items(), key=lambda x: (-x[1], x[0]))
    if not ranked or ranked[0][1] < 0.8:
        return ["rhetoric"]

    out = [ranked[0][0]]
    if len(ranked) > 1 and ranked[1][1] >= 2.6 and ranked[1][1] >= ranked[0][1] * 0.58:
        out.append(ranked[1][0])
    return out


def infer_chapter_prior(course_id: str, title: str, stage: int) -> str:
    tl = title.lower()
    if any(k in tl for k in ("arctic", "svalbard", "冰川", "短波", "冻土", "朗伊尔", "bosphorus", "博斯普鲁斯", "lagoon", "潟湖")):
        return "maritime"
    if any(k in tl for k in ("clinic", "急诊", "triage", "潮位表", "医院", "medical", "pharmacy")):
        return "medical"
    if any(k in tl for k in ("varnish", "紫外", "cathedral", "教堂", "conserv", "京都", "kyoto", "修复", "archive")):
        return "heritage"
    if any(k in tl for k in ("alfama", "菜谱", "bistro", "kitchen", "热灶", "sleeper", "卧铺", "餐车", "bakery", "pub", "酒吧", "café", "cafe", "咖啡", "cooking", "加菜", "餐", "dining", "dinner")):
        return "culinary"
    if any(k in tl for k in ("endowment", "gag", "law", "arbitrat", "deposition", "hearings", "听证", "封口", "证词", "作证")):
        return "legal"
    if any(k in tl for k in ("aml", "launder", "洗钱", "blackmail", "黑金", "bribe", "offshore", "赌债", "trust")):
        return "finance"
    if any(k in tl for k in ("deepfake", "telemetry", "ai", "algo", "algorithm", "加密", "server", "forensic")):
        return "tech"
    if any(k in tl for k in ("parliament", "policy", "lobby", "广播", "电视", "legislat", "法案")):
        return "policy"
    if any(k in tl for k in ("joke", "冷笑话", "panic", "综合征", "尴尬", "awkward", "offer", "落选", "envy", "boundary", "边界", "apolog")):
        return "psychology"
    if any(k in tl for k in ("lift", "电梯", "barber", "寒暄", "luggage", "机场", "bill", "聚餐", "aa", "name", "叫错", "roommate", "small talk")):
        return "life_work"
    if course_id == "english-02-e8c99c":
        return "life_work" if stage <= 2 else "academic"
    if course_id == "english-03-9feff8":
        return "legal"
    if course_id == "english-04-fn16":
        return {1: "maritime", 2: "culinary", 3: "heritage", 4: "maritime"}.get(stage, "maritime")
    if course_id == "english-05-ah08":
        return "psychology" if stage >= 4 else "life_work"
    return "academic"


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    tier_rank = {"core": 3, "inline": 2, "level": 1}
    cefr_rank = {"B1": 1, "B2": 2, "C1": 3, "C2": 4}

    merged: dict[str, dict] = {}
    all_clips_by_doc: dict[str, tuple[str, list[dict]]] = {}
    global_etym: dict[str, dict] = {}
    if GLOBAL_ETYM_CACHE_PATH.is_file():
        try:
            raw_ge = json.loads(GLOBAL_ETYM_CACHE_PATH.read_text(encoding="utf-8"))
            if isinstance(raw_ge, dict):
                global_etym = {str(k).strip().lower(): v for k, v in raw_ge.items() if isinstance(v, dict)}
        except Exception:
            global_etym = {}
    global_word_zh_clips: dict[str, dict] = {}
    global_root_zh_clips: dict[str, dict] = {}

    for subj in catalog.get("subjects", []):
        if subj.get("id") != "english":
            continue
        for course in subj.get("courses", []):
            cid = course["id"]
            season_code = SEASON_SHORT.get(cid, "s1")
            cdir = COURSE_DIR_BY_ID.get(cid)
            for track in course.get("tracks", []):
                for doc in track.get("docs", []):
                    if doc.get("isAux") or doc.get("isOverview") or not doc.get("audioManifest"):
                        continue
                    vpath = VOCAB_DIR / f"{doc['id']}.json"
                    if not vpath.is_file():
                        continue
                    vdata = json.loads(vpath.read_text(encoding="utf-8"))
                    cm = doc.get("chapterMeta") or {}
                    ch_id = cm.get("chapterId") or ""
                    st_num = int(cm.get("stage") or 1)
                    prior = infer_chapter_prior(cid, f"{doc.get('title', '')} {cm.get('themeEn', '')}", st_num)

                    # Read collocations + etymology from source lecture.md & vocab_etymology.json if present
                    cols_map: dict[str, str] = {}
                    etym_src_map: dict[str, dict] = {}
                    if cdir and ch_id:
                        lpath = cdir / "chapters" / ch_id / "lecture.md"
                        if lpath.is_file():
                            cols_map = parse_part2_collocations(lpath.read_text(encoding="utf-8"))
                        epath = cdir / "chapters" / ch_id / "vocab_etymology.json"
                        if epath.is_file():
                            try:
                                raw_e = json.loads(epath.read_text(encoding="utf-8"))
                                if isinstance(raw_e, list):
                                    for item in raw_e:
                                        w_low = str(item.get("word") or "").strip().lower()
                                        if w_low:
                                            etym_src_map[w_low] = item
                                            if w_low not in cols_map and item.get("collocations"):
                                                cols_map[w_low] = str(item["collocations"]).strip()
                            except Exception:
                                pass

                    # Preload audio clips for this chapter
                    am_path = OUT_ROOT / doc["audioManifest"]
                    base_url = str(doc["audioManifest"]).rsplit("/", 1)[0]
                    ch_lbl = f"{season_code.upper()} · 第{doc.get('num', '')}讲"
                    clips = extract_manifest_clips(am_path, doc["id"], ch_lbl)
                    for cl in clips:
                        cl["u"] = f"{base_url}/{cl['f'].lstrip('./')}"
                    all_clips_by_doc[doc["id"]] = (prior, clips)

                    zh_bd_file = ""
                    if am_path.is_file():
                        try:
                            am_raw = json.loads(am_path.read_text(encoding="utf-8"))
                            tracks_raw = am_raw.get("tracks") or {}
                            vb_raw = tracks_raw.get("audio_01b_vocab_breakdown") or {}
                            if vb_raw.get("file"):
                                vb_u = f"{base_url}/{str(vb_raw['file']).lstrip('./')}"
                                for wk, wc in (vb_raw.get("word_cues") or {}).items():
                                    w_low = wk.strip().lower()
                                    if w_low and w_low not in global_word_zh_clips and isinstance(wc, dict) and "start_s" in wc:
                                        global_word_zh_clips[w_low] = {
                                            "d": doc["id"],
                                            "lbl": ch_lbl,
                                            "u": vb_u,
                                            "s": round(float(wc["start_s"]), 3),
                                            "e": round(float(wc.get("end_s", wc["start_s"] + 15.0)), 3),
                                            "kind": "word",
                                        }
                                for rk, rc in (vb_raw.get("root_cues") or {}).items():
                                    r_low = rk.strip().lower()
                                    if r_low and r_low not in global_root_zh_clips and isinstance(rc, dict) and "start_s" in rc:
                                        global_root_zh_clips[r_low] = {
                                            "d": doc["id"],
                                            "lbl": ch_lbl,
                                            "u": vb_u,
                                            "s": round(float(rc["start_s"]), 3),
                                            "e": round(float(rc.get("end_s", rc["start_s"] + 15.0)), 3),
                                            "kind": "root",
                                            "root": r_low,
                                        }
                            zh_bd_raw = tracks_raw.get("audio_03b_zh_breakdown") or {}
                            if zh_bd_raw.get("file"):
                                zh_bd_file = f"{base_url}/{str(zh_bd_raw['file']).lstrip('./')}"
                                for wk, wc in (zh_bd_raw.get("word_cues") or {}).items():
                                    w_low = wk.strip().lower()
                                    if w_low and w_low not in global_word_zh_clips and isinstance(wc, dict) and "start_s" in wc:
                                        global_word_zh_clips[w_low] = {
                                            "d": doc["id"],
                                            "lbl": ch_lbl,
                                            "u": zh_bd_file,
                                            "s": round(float(wc["start_s"]), 3),
                                            "e": round(float(wc.get("end_s", wc["start_s"] + 15.0)), 3),
                                            "kind": "word",
                                        }
                        except Exception:
                            zh_bd_file = ""

                    for e in vdata.get("entries", []):
                        key = e["en"].strip().lower()
                        if not key:
                            continue
                        tier = e.get("tier", "level")
                        lvl = e.get("level") or vdata.get("bucket") or "B2"
                        e_etym = None
                        if key in global_etym:
                            ge = global_etym[key]
                            e_etym = {
                                "brk": str(ge.get("root_breakdown") or "").strip(),
                                "note": str(ge.get("etymology_zh") or "").strip(),
                                "cog": sanitize_cognates(e["en"], ge.get("cognates") or [])[:5],
                            }
                            if ge.get("primary_root"):
                                e_etym["root"] = str(ge["primary_root"]).strip().lower()
                            if ge.get("root_meaning"):
                                e_etym["rmean"] = str(ge["root_meaning"]).strip()
                        elif isinstance(e.get("etym"), dict):
                            e_etym = dict(e["etym"])
                            if e_etym.get("cog"):
                                e_etym["cog"] = sanitize_cognates(e["en"], e_etym["cog"])[:5]
                        if not e_etym and key in etym_src_map:
                            src_e = etym_src_map[key]
                            e_etym = {
                                "brk": str(src_e.get("root_breakdown") or "").strip(),
                                "note": str(src_e.get("etymology_zh") or "").strip(),
                                "cog": sanitize_cognates(e["en"], src_e.get("cognates") or [])[:5],
                            }
                            if src_e.get("primary_root"):
                                e_etym["root"] = str(src_e["primary_root"]).strip().lower()
                            if src_e.get("root_meaning"):
                                e_etym["rmean"] = str(src_e["root_meaning"]).strip()

                        e_zh_clip = None
                        if isinstance(e.get("zhClip"), dict):
                            zc_obj = e["zhClip"]
                            if zc_obj.get("u"):
                                e_zh_clip = dict(zc_obj)
                            else:
                                fallback_u = (
                                    global_word_zh_clips.get(key, {}).get("u")
                                    or f"{base_url}/{'zh_breakdown.webm' if zc_obj.get('tab') == 'zh_breakdown' else 'vocab_breakdown.webm'}"
                                )
                                e_zh_clip = {
                                    "d": doc["id"],
                                    "lbl": ch_lbl,
                                    "u": fallback_u,
                                    "s": zc_obj["s"],
                                    "e": zc_obj["e"],
                                    "kind": zc_obj.get("kind", "word"),
                                }
                                if zc_obj.get("root"):
                                    e_zh_clip["root"] = zc_obj["root"]

                        if key not in merged:
                            merged[key] = {
                                "w": e["en"].strip(),
                                "ipa": e.get("ipa", ""),
                                "pos": e.get("pos", ""),
                                "zh": e.get("zh", ""),
                                "tier": tier,
                                "cefr": lvl,
                                "forms": set(e.get("forms") or [key]),
                                "ss": {season_code},
                                "docs": [doc["id"]],
                                "priors": Counter([prior]),
                                "col": cols_map.get(key, ""),
                                "etym": e_etym,
                                "zhClip": e_zh_clip,
                            }
                        else:
                            cur = merged[key]
                            cur["ss"].add(season_code)
                            cur["docs"].append(doc["id"])
                            cur["priors"][prior] += 1
                            cur["forms"].update(e.get("forms") or [key])
                            if tier_rank.get(tier, 0) > tier_rank.get(cur["tier"], 0):
                                cur["tier"] = tier
                                if e.get("zh"):
                                    cur["zh"] = e["zh"]
                            if not cur["ipa"] and e.get("ipa"):
                                cur["ipa"] = e["ipa"]
                            if not cur["pos"] and e.get("pos"):
                                cur["pos"] = e["pos"]
                            if not cur["col"] and key in cols_map:
                                cur["col"] = cols_map[key]
                            if not cur.get("etym") and e_etym:
                                cur["etym"] = e_etym
                            if not cur.get("zhClip") and e_zh_clip:
                                cur["zhClip"] = e_zh_clip
                            if cefr_rank.get(lvl, 0) > cefr_rank.get(cur["cefr"], 0) and tier == "level":
                                cur["cefr"] = lvl

    # Invert clip index by lowercase word token (and hyphenated sub-tokens) for fast exact matching
    token_clip_map: dict[str, tuple[float, dict]] = {}
    all_clips_ranked: list[dict] = []
    for _did, (_prior, clips) in all_clips_by_doc.items():
        for cl in clips:
            all_clips_ranked.append(cl)
            en_low = cl["en"].lower()
            words = set(re.findall(r"[a-z]+(?:['’-][a-z]+)*", en_low))
            for tok in words:
                tok_norm = tok.replace("’", "'")
                for cand_tok, eff_prio in [(tok_norm, float(cl["priority"]))] + (
                    [(part, cl["priority"] - 0.5) for part in tok_norm.split("-") if len(part) >= 3]
                    if "-" in tok_norm
                    else []
                ):
                    prev = token_clip_map.get(cand_tok)
                    if prev is None or eff_prio > prev[0]:
                        token_clip_map[cand_tok] = (eff_prio, cl)

    all_clips_ranked.sort(key=lambda c: -c["priority"])
    irreg_first_stems = {
        "freeze": "(?:freeze|freezes|freezing|froze|frozen)",
        "break": "(?:break|breaks|breaking|broke|broken)",
        "speak": "(?:speak|speaks|speaking|spoke|spoken)",
        "write": "(?:write|writes|writing|wrote|written)",
        "take": "(?:take|takes|taking|took|taken)",
        "give": "(?:give|gives|giving|gave|given)",
        "hold": "(?:hold|holds|holding|held)",
        "keep": "(?:keep|keeps|keeping|kept)",
        "draw": "(?:draw|draws|drawing|drew|drawn)",
        "fall": "(?:fall|falls|falling|fell|fallen)",
        "run": "(?:run|runs|running|ran)",
    }

    def _part_pat(raw_part: str, is_first: bool = False) -> str:
        low_p = raw_part.lower()
        if low_p == "256":
            return r"(?:256|two[\s-]+fifty[\s-]+six)"
        if low_p in ("a", "an", "the") and not is_first:
            return r"(?:a|an|the)"
        if raw_part.isupper() and 2 <= len(raw_part) <= 4 and raw_part.isalpha():
            spelled = r"[\s-]*".join(re.escape(ch.lower()) for ch in raw_part)
            return rf"(?:{re.escape(low_p)}|{spelled})"
        if is_first:
            if low_p in irreg_first_stems:
                return irreg_first_stems[low_p]
            stem0 = low_p[:-1] if len(low_p) >= 4 and low_p.endswith("e") else low_p
            return rf"{re.escape(stem0)}[a-z]*"
        return re.escape(low_p)

    def _compile_phrase_pats(phrase_forms: list[str], orig_word: str) -> tuple[list[str], list[re.Pattern], list[re.Pattern]]:
        lit_variants = []
        seen_lit = set()
        for pf in phrase_forms:
            for v in (pf, pf.replace("-", " "), pf.replace(" ", "-")):
                v = re.sub(r"\s+", " ", v).strip()
                if v and v not in seen_lit:
                    seen_lit.add(v)
                    lit_variants.append(v)
        flex_pats = []
        loose_pats = []
        orig_parts_hint = re.split(r"[\s-]+", orig_word.strip())
        for pf in phrase_forms:
            parts = re.split(r"[\s-]+", pf.strip())
            if len(parts) >= 2 and all(parts):
                p0 = parts[0]
                if p0 in irreg_first_stems:
                    first_re = irreg_first_stems[p0]
                else:
                    stem0 = p0[:-1] if len(p0) >= 4 and p0.endswith("e") else p0
                    first_re = rf"{re.escape(stem0)}[a-z]*"
                rest_re = r"[\s-]+".join(re.escape(x) for x in parts[1:])
                flex_pats.append(re.compile(rf"\b{first_re}[\s-]+{rest_re}\b"))

                # Loose pass: allow spelled acronyms (ATA -> A-T-A, SHA-256 -> S-H-A two-fifty-six),
                # article substitution (a/the), and up to 2 intervening words after verb/head
                l_parts = []
                for idx, lp in enumerate(parts):
                    hint = orig_parts_hint[idx] if idx < len(orig_parts_hint) and orig_parts_hint[idx].lower() == lp else lp
                    l_parts.append(_part_pat(hint, is_first=(idx == 0)))
                gap0 = r"[\s-]+(?:[a-z]+[\s-]+){0,2}"
                tail = r"[\s-]+".join(l_parts[1:])
                loose_pats.append(re.compile(rf"\b{l_parts[0]}{gap0}{tail}\b"))
        return lit_variants, flex_pats, loose_pats

    def find_phrase_clip(phrase_forms: list[str], member_docs: list[str], orig_word: str) -> tuple[float, dict] | None:
        if not phrase_forms:
            return None
        lit_variants, flex_pats, loose_pats = _compile_phrase_pats(phrase_forms, orig_word)
        member_clips = []
        for did in member_docs:
            member_clips.extend(all_clips_by_doc.get(did, ("", []))[1])
        member_clips.sort(key=lambda c: -c["priority"])

        for pool in (member_clips, all_clips_ranked):
            # Pass 1: exact literal substring in pool (already sorted by priority desc)
            for cl in pool:
                en_low = cl["en"].lower()
                if any(lv in en_low for lv in lit_variants):
                    return (float(cl["priority"]), cl)
            # Pass 2: flexible inflection/hyphen regex
            for cl in pool:
                en_low = cl["en"].lower()
                if any(pat.search(en_low) for pat in flex_pats):
                    return (cl["priority"] - 0.25, cl)
            # Pass 3: spoken acronym / article swap / 1-2 intervening words
            for cl in pool:
                en_low = cl["en"].lower()
                if any(pat.search(en_low) for pat in loose_pats):
                    return (cl["priority"] - 0.5, cl)
        return None

    # Build final entries + compute theme counts (count every assigned theme so badge matches filter hit count!)
    deep_keys: set[str] = set()
    if COMPACT_CARDS_JSON.is_file():
        try:
            deep_keys = set(json.loads(COMPACT_CARDS_JSON.read_text(encoding="utf-8")).keys())
        except Exception:
            deep_keys = set()
    if not deep_keys and (OUT_ROOT / "data" / "word_cards").is_dir():
        for sp in (OUT_ROOT / "data" / "word_cards").glob("*.json"):
            try:
                deep_keys.update(json.loads(sp.read_text(encoding="utf-8")).keys())
            except Exception:
                pass

    theme_cache: dict[str, list[str]] = {}
    if THEME_CACHE_PATH.is_file():
        try:
            theme_cache = json.loads(THEME_CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            theme_cache = {}
    theme_core = Counter()
    theme_total = Counter()
    entries_out = []
    clip_hits = 0

    for key in sorted(merged.keys()):
        item = merged[key]
        is_phrase = 1 if (" " in item["w"] or "-" in item["w"]) else 0
        th_list = classify_themes(item["w"], item["zh"], item["col"], item["ss"], item["priors"], theme_cache)

        # Find best audio clip across phrase forms and single-word forms
        best_prio = -1.0
        best_clip = None
        phrase_forms = [f for f in item["forms"] if " " in f or "-" in f]
        single_forms = [f for f in item["forms"] if " " not in f and "-" not in f]

        if phrase_forms:
            ph_hit = find_phrase_clip(phrase_forms, item["docs"], item["w"])
            if ph_hit and ph_hit[0] > best_prio:
                best_prio, best_clip = ph_hit

        for form in single_forms:
            cand = token_clip_map.get(form)
            if cand and cand[0] > best_prio:
                best_prio, best_clip = cand

        for tid in th_list:
            theme_total[tid] += 1
            if item["tier"] in ("core", "inline"):
                theme_core[tid] += 1

        rec = {
            "w": item["w"],
            "ipa": item["ipa"],
            "pos": item["pos"],
            "zh": item["zh"],
            "tier": item["tier"],
            "cefr": item["cefr"],
            "th": th_list,
            "ss": sorted(item["ss"], key=lambda s: {"s1": 0, "s2": 1, "s3": 2, "fn": 3, "ah": 4}.get(s, 9)),
            "ph": is_phrase,
        }
        if item["col"]:
            rec["col"] = item["col"]
        et = item.get("etym")
        if key in global_etym:
            ge = global_etym[key]
            et = {
                "brk": str(ge.get("root_breakdown") or "").strip(),
                "note": str(ge.get("etymology_zh") or "").strip(),
                "cog": sanitize_cognates(item["w"], ge.get("cognates") or [])[:5],
            }
            if ge.get("primary_root"):
                et["root"] = str(ge["primary_root"]).strip().lower()
            if ge.get("root_meaning"):
                et["rmean"] = str(ge["root_meaning"]).strip()
        elif et and et.get("cog"):
            et = {**et, "cog": sanitize_cognates(item["w"], et["cog"])[:5]}
        if et and (et.get("brk") or et.get("note")):
            rec["etym"] = et
        if word_key(item["w"]) in deep_keys:
            rec["hasDeep"] = 1
            rec["deepAudio"] = word_audio_rel_path(item["w"])
        zc = global_word_zh_clips.get(key) or item.get("zhClip")
        if not zc and et and et.get("root") and et["root"] not in {"native-en", "proper-noun", "onomatopoeia"}:
            zc = global_root_zh_clips.get(et["root"])
        if zc:
            rec["zhClip"] = zc
        if best_clip:
            clip_hits += 1
            cen = best_clip["en"]
            czh = best_clip["zh"]
            if len(cen) > 220:
                en_sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cen) if s.strip()]
                zh_sents = [s.strip() for s in re.findall(r"[^。！？]+[。！？]*", czh) if s.strip()]
                pick_idx = 0
                for si, es in enumerate(en_sents):
                    es_low = es.lower()
                    es_norm = es_low.replace("-", " ")
                    if any(f in es_low or f.replace("-", " ") in es_norm for f in item["forms"]):
                        pick_idx = si
                        break
                cen = en_sents[pick_idx] if en_sents else cen[:220]
                if len(en_sents) == len(zh_sents) and pick_idx < len(zh_sents):
                    czh = zh_sents[pick_idx]
                elif len(czh) > 160:
                    czh = (zh_sents[min(pick_idx, len(zh_sents) - 1)] if zh_sents else czh[:160])
            rec["clip"] = {
                "d": best_clip["d"],
                "lbl": best_clip["lbl"],
                "u": best_clip["u"],
                "s": best_clip["s"],
                "e": best_clip["e"],
                "spk": best_clip["spk"],
                "en": cen,
                "zh": czh,
            }
        elif item["docs"]:
            rec["d"] = item["docs"][0]

        entries_out.append(rec)

    # Sort: core first, then inline, then level, alphabetical within
    entries_out.sort(key=lambda r: (-tier_rank.get(r["tier"], 0), r["w"].lower()))

    themes_meta = [
        {
            "id": tid,
            "label_zh": lzh,
            "label_en": len_,
            "icon": ic,
            "coreCount": theme_core[tid],
            "totalCount": theme_total[tid],
        }
        for tid, lzh, len_, ic in THEMES
    ]

    payload = {
        "totalEntries": len(entries_out),
        "coreEntries": sum(1 for r in entries_out if r["tier"] in ("core", "inline")),
        "clipEntries": clip_hits,
        "deepEntries": sum(1 for r in entries_out if r.get("hasDeep")),
        "themes": themes_meta,
        "entries": entries_out,
    }
    LEXICON_OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[lexicon] Wrote {LEXICON_OUT} ({LEXICON_OUT.stat().st_size / 1024:.1f} KB)")

    # Emit split lexicon files for lazy loading
    lex_dir = OUT_ROOT / "data" / "lexicon"
    lex_dir.mkdir(parents=True, exist_ok=True)
    expected_lex_files = {"index.json", "core.json"} | {f"{t['id']}.json" for t in themes_meta}
    for old_fp in lex_dir.glob("*.json"):
        if old_fp.name not in expected_lex_files:
            old_fp.unlink()
    lex_index = {
        "totalEntries": payload["totalEntries"],
        "coreEntries": payload["coreEntries"],
        "clipEntries": clip_hits,
        "deepEntries": payload["deepEntries"],
        "themes": themes_meta,
    }
    (lex_dir / "index.json").write_text(
        json.dumps(lex_index, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    core_entries_list = [r for r in entries_out if r.get("tier") in ("core", "inline")]
    (lex_dir / "core.json").write_text(
        json.dumps({"entries": core_entries_list}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    for t in themes_meta:
        tid = t["id"]
        t_entries = [r for r in entries_out if tid in r.get("th", ())]
        (lex_dir / f"{tid}.json").write_text(
            json.dumps({"theme": tid, "entries": t_entries}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    print(f"[lexicon] Wrote split files to {lex_dir} (index + core + {len(themes_meta)} themes)")
    etym_hits = sum(1 for r in entries_out if r.get("etym"))
    zh_clip_hits = sum(1 for r in entries_out if r.get("zhClip"))
    unique_roots = {r["etym"]["root"] for r in entries_out if r.get("etym", {}).get("root") not in {None, "", "native-en", "proper-noun", "onomatopoeia"}}
    covered_roots = {r["zhClip"]["root"] for r in entries_out if r.get("zhClip", {}).get("root")} | {r["etym"]["root"] for r in entries_out if r.get("zhClip", {}).get("kind") == "word" and r.get("etym", {}).get("root") not in {None, "", "native-en", "proper-noun", "onomatopoeia"}}
    print(f"[lexicon] Total={payload['totalEntries']} | Core+Inline={payload['coreEntries']} | WithAudioClip={clip_hits} | WithEtymology={etym_hits}/{len(entries_out)} | WithZhClip={zh_clip_hits}/{len(entries_out)} | RootsCovered={len(covered_roots)}/{len(unique_roots)}")
    for t in themes_meta:
        print(f"  {t['icon']} {t['id']:10s} {t['label_zh']:16s}: core={t['coreCount']:4d} | total={t['totalCount']:4d}")


if __name__ == "__main__":
    main()
