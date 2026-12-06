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
from collections import Counter, defaultdict
from pathlib import Path

OUT_ROOT = Path("/home/zhu/Projects/junfeng-lectures/site")
CATALOG_PATH = OUT_ROOT / "data" / "catalog.json"
VOCAB_DIR = OUT_ROOT / "data" / "vocab"
LEXICON_OUT = OUT_ROOT / "data" / "vocab_lexicon.json"
THEME_CACHE_PATH = Path("/home/zhu/讲义/英语/lexicon_theme_cache.json")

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

    def add_turn(t: dict, rel_file: str, priority: int) -> None:
        txt = (t.get("text") or "").strip()
        if not txt or not rel_file:
            return
        st = t.get("start_s")
        ed = t.get("end_s")
        if st is None or ed is None or float(ed) <= float(st):
            return
        # Derive audio URL path relative to site root (same format as catalog.json doc.audioManifest)
        clips.append({
            "priority": priority,
            "d": doc_id,
            "lbl": ch_label,
            "f": rel_file,
            "s": round(float(st), 2),
            "e": round(float(ed), 2),
            "spk": str(t.get("speaker") or "Narrator"),
            "en": txt,
            "zh": (t.get("text_zh") or "").strip(),
        })

    dlg = tr.get("audio_03_scene_dialogue") or {}
    if dlg.get("file"):
        for tn in dlg.get("turns") or []:
            add_turn(tn, dlg["file"], 3)

    for rk in ("reading_a", "reading_b"):
        rd = (tr.get("audio_01_readings") or {}).get(rk) or {}
        if rd.get("file"):
            for tn in rd.get("turns") or []:
                add_turn(tn, rd["file"], 2)

    for gk in ("audio_00_episode_intro", "audio_06_episode_outro"):
        gr = tr.get(gk) or {}
        if gr.get("file"):
            for tn in gr.get("turns") or []:
                add_turn(tn, gr["file"], 1)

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
    if any(k in tl for k in ("alfama", "菜谱", "bistro", "kitchen", "热灶", "sleeper", "卧铺", "餐车", "bakery")):
        return "culinary"
    if any(k in tl for k in ("endowment", "gag", "law", "arbitrat", "deposition", "hearings", "听证", "封口", "证词", "作证")):
        return "legal"
    if any(k in tl for k in ("aml", "launder", "洗钱", "blackmail", "黑金", "bribe", "offshore", "赌债", "trust")):
        return "finance"
    if any(k in tl for k in ("deepfake", "telemetry", "ai", "algo", "algorithm", "加密", "server", "forensic")):
        return "tech"
    if any(k in tl for k in ("parliament", "policy", "lobby", "广播", "电视", "legislat", "法案")):
        return "policy"
    if course_id == "english-02-e8c99c":
        return "life_work" if stage <= 2 else "academic"
    if course_id == "english-03-9feff8":
        return "legal"
    return "academic"


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    tier_rank = {"core": 3, "inline": 2, "level": 1}
    cefr_rank = {"B1": 1, "B2": 2, "C1": 3, "C2": 4}

    merged: dict[str, dict] = {}
    all_clips_by_doc: dict[str, tuple[str, list[dict]]] = {}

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

                    # Read collocations from source lecture.md if present
                    cols_map: dict[str, str] = {}
                    if cdir and ch_id:
                        lpath = cdir / "chapters" / ch_id / "lecture.md"
                        if lpath.is_file():
                            cols_map = parse_part2_collocations(lpath.read_text(encoding="utf-8"))

                    # Preload audio clips for this chapter
                    am_path = OUT_ROOT / doc["audioManifest"]
                    base_url = str(doc["audioManifest"]).rsplit("/", 1)[0]
                    clips = extract_manifest_clips(am_path, doc["id"], f"{season_code.upper()} · 第{doc.get('num', '')}讲")
                    for cl in clips:
                        cl["u"] = f"{base_url}/{cl['f'].lstrip('./')}"
                    all_clips_by_doc[doc["id"]] = (prior, clips)

                    for e in vdata.get("entries", []):
                        key = e["en"].strip().lower()
                        if not key:
                            continue
                        tier = e.get("tier", "level")
                        lvl = e.get("level") or vdata.get("bucket") or "B2"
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
                            if cefr_rank.get(lvl, 0) > cefr_rank.get(cur["cefr"], 0) and tier == "level":
                                cur["cefr"] = lvl

    # Invert clip index by lowercase word token for fast exact matching
    token_clip_map: dict[str, dict] = {}
    for did, (_prior, clips) in all_clips_by_doc.items():
        for cl in clips:
            en_low = cl["en"].lower()
            words = set(re.findall(r"[a-z]+(?:['’-][a-z]+)*", en_low))
            for tok in words:
                prev = token_clip_map.get(tok)
                if prev is None or cl["priority"] > prev["priority"]:
                    token_clip_map[tok] = cl

    # Build final entries + compute theme counts (count every assigned theme so badge matches filter hit count!)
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

        # Find best audio clip
        best_clip = None
        if " " in key:
            # Exact phrase substring search inside member docs first
            for did in item["docs"][:4]:
                for cl in all_clips_by_doc.get(did, ("", []))[1]:
                    if key in cl["en"].lower():
                        best_clip = cl
                        break
                if best_clip:
                    break
        else:
            for form in item["forms"]:
                cand = token_clip_map.get(form)
                if cand and (best_clip is None or cand["priority"] > best_clip["priority"]):
                    best_clip = cand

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
                    if any(f in es_low for f in item["forms"]):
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
    print(f"[lexicon] Total={payload['totalEntries']} | Core+Inline={payload['coreEntries']} | WithAudioClip={clip_hits} ({clip_hits/max(1,len(entries_out))*100:.1f}%)")
    for t in themes_meta:
        print(f"  {t['icon']} {t['id']:10s} {t['label_zh']:16s}: core={t['coreCount']:4d} | total={t['totalCount']:4d}")


if __name__ == "__main__":
    main()
