#!/usr/bin/env python3
"""
Generate per-chapter level-calibrated rare/core vocabulary highlight lexicons
with synchronized Chinese stem matches for all English chapters.
"""

from __future__ import annotations

import csv
import json
import re
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from word_card_utils import sanitize_cognates, word_audio_rel_path, word_key

ROOT = SCRIPT_DIR.parent
SITE_DIR = ROOT / "site"
CATALOG_PATH = SITE_DIR / "data" / "catalog.json"
VOCAB_OUT_DIR = SITE_DIR / "data" / "vocab"
CACHE_DIR = ROOT / ".cache"
ECDICT_PATH = CACHE_DIR / "ecdict.csv"
COMPACT_CARDS_JSON = Path("/home/zhu/讲义/英语/word_deep_cards.json")

COURSE_DIR_BY_ID = {
    "english-01-a98e41": Path("/home/zhu/讲义/英语/学术英语听说36讲"),
    "english-02-e8c99c": Path("/home/zhu/讲义/英语/情景英语第二季-跨海之年24讲"),
    "english-03-9feff8": Path("/home/zhu/讲义/英语/情景英语第三季-暗流深水24讲"),
    "english-04-fn16": Path("/home/zhu/讲义/英语/情景英语番外篇-离岸地图16讲"),
    "english-05-ah08": Path("/home/zhu/讲义/英语/情景英语番外篇-打烊之后8讲"),
}
GLOBAL_ETYM_CACHE_PATH = Path("/home/zhu/讲义/英语/lexicon_etymology_cache.json")

ECDICT_URLS = [
    "https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv",
    "https://cdn.jsdelivr.net/gh/skywind3000/ECDICT@master/ecdict.csv",
]

EN_STOPWORDS = {
    "about", "above", "across", "after", "again", "against", "almost", "alone",
    "along", "already", "also", "although", "always", "among", "another", "answer",
    "anybody", "anyone", "anything", "anywhere", "around", "asked", "asking",
    "away", "back", "became", "because", "become", "becomes", "becoming", "been",
    "before", "began", "begin", "beginning", "begins", "begun", "behind", "being",
    "below", "beside", "besides", "best", "better", "between", "beyond", "both",
    "bring", "bringing", "brings", "brought", "build", "building", "built",
    "called", "calling", "calls", "came", "cannot", "careful", "case", "cases",
    "cause", "caused", "causes", "certain", "certainly", "change", "changed",
    "changes", "changing", "chapter", "chapters", "check", "checked", "checking",
    "clear", "clearly", "close", "closed", "closer", "come", "comes", "coming",
    "common", "commonly", "complete", "completely", "could", "couldn", "course",
    "courses", "cover", "covered", "create", "created", "creates", "current",
    "currently", "daily", "data", "date", "dates", "days", "deal", "dealing",
    "decided", "deep", "deeper", "deeply", "definitely", "degree", "despite",
    "detail", "details", "develop", "developed", "different", "difficult",
    "direct", "directly", "discussed", "discussion", "does", "doesn", "doing",
    "done", "down", "dozen", "dozens", "draw", "drew", "driven", "during",
    "each", "earlier", "early", "easier", "easily", "easy", "effect", "effects",
    "either", "else", "enough", "enter", "entire", "especially", "even",
    "evening", "ever", "every", "everybody", "everyone", "everything", "everywhere",
    "exact", "exactly", "exam", "exams", "example", "examples", "except",
    "exist", "expect", "expected", "explain", "explained", "explaining", "explains",
    "fact", "facts", "fail", "failed", "failing", "fails", "fair", "fairly",
    "fall", "falling", "falls", "familiar", "family", "far", "fast", "faster",
    "feel", "feeling", "feels", "felt", "fewer", "fifth", "figure", "figures",
    "fill", "filled", "final", "finally", "find", "finding", "finds", "fine",
    "finish", "finished", "first", "five", "focus", "focused", "follow",
    "followed", "following", "follows", "food", "force", "forced", "forces",
    "forget", "forgetting", "forgot", "form", "forms", "forty", "found", "four",
    "fourth", "free", "fresh", "friend", "friends", "from", "front", "full",
    "fully", "further", "future", "gain", "gave", "general", "generally",
    "getting", "give", "given", "gives", "giving", "goes", "going", "gone",
    "good", "gotten", "grade", "grades", "great", "greater", "greatly", "group",
    "groups", "grow", "growing", "grows", "guess", "half", "hand", "hands",
    "happen", "happened", "happening", "happens", "hard", "harder", "hardly",
    "have", "having", "head", "hear", "heard", "hearing", "heavy", "held", "help",
    "helped", "helpful", "helping", "helps", "here", "herself", "high", "higher",
    "highly", "himself", "history", "hold", "holding", "holds", "home", "honest",
    "honestly", "hope", "hoped", "hour", "hours", "house", "however", "human",
    "hundred", "hundreds", "idea", "ideas", "immediately", "important",
    "importantly", "improve", "improved", "include", "included", "includes",
    "including", "increase", "increased", "indeed", "information", "inside",
    "instead", "interest", "interested", "interesting", "into", "involved",
    "involves", "isn", "issue", "issues", "item", "items", "itself", "join",
    "joined", "just", "keep", "keeping", "keeps", "kept", "kind", "kinds",
    "knew", "know", "knowing", "known", "knows", "lack", "large", "largely",
    "larger", "last", "late", "later", "latest", "lead", "leader", "leading",
    "leads", "learn", "learned", "learner", "learners", "learning", "least",
    "leave", "leaves", "leaving", "lecture", "lectures", "left", "less",
    "lesson", "lessons", "letter", "level", "levels", "life", "like", "liked",
    "likely", "line", "lines", "link", "linked", "links", "list", "listed",
    "listen", "listening", "little", "live", "lived", "lives", "living", "local",
    "long", "longer", "look", "looked", "looking", "looks", "lose", "losing",
    "loss", "lost", "lots", "loud", "love", "lower", "made", "main", "mainly",
    "major", "make", "makes", "making", "manage", "managed", "many", "mark",
    "marked", "material", "materials", "matter", "matters", "maybe", "mean",
    "meaning", "means", "meant", "meanwhile", "meet", "meeting", "member",
    "members", "memory", "mention", "mentioned", "method", "methods", "middle",
    "might", "million", "millions", "mind", "minds", "minute", "minutes", "miss",
    "missed", "missing", "mistake", "mistakes", "model", "models", "modern",
    "moment", "moments", "monday", "tuesday", "wednesday", "thursday", "friday",
    "saturday", "sunday", "january", "february", "march", "april", "june", "july",
    "august", "september", "october", "november", "december", "month", "months",
    "more", "moreover", "morning", "most", "mostly", "move", "moved", "moves",
    "moving", "much", "multiple", "must", "myself", "name", "named", "names",
    "natural", "naturally", "near", "nearly", "necessary", "need", "needed",
    "needs", "neither", "never", "news", "next", "nice", "night", "nights",
    "nine", "nobody", "none", "normal", "normally", "north", "northern", "note",
    "notes", "nothing", "notice", "noticed", "number", "numbers", "obviously",
    "often", "okay", "once", "only", "open", "opened", "opening", "opens",
    "opinion", "option", "options", "order", "original", "other", "others",
    "otherwise", "ourselves", "outside", "over", "overall", "page", "pages",
    "pair", "paper", "papers", "part", "particular", "particularly", "parts",
    "party", "pass", "passed", "past", "pattern", "patterns", "people", "percent",
    "perfect", "perhaps", "period", "person", "personal", "phone", "phrase",
    "pick", "picked", "piece", "place", "places", "plan", "planned", "plans",
    "play", "played", "playing", "plays", "please", "plus", "point", "pointed",
    "pointing", "points", "policy", "poor", "popular", "position", "possible",
    "possibly", "post", "posted", "power", "powerful", "practical", "practice",
    "prefer", "prepare", "prepared", "present", "presented", "pressure", "pretty",
    "previous", "previously", "price", "primary", "private", "probably",
    "problem", "problems", "process", "processes", "produce", "produced",
    "product", "program", "programs", "progress", "project", "projects",
    "promise", "promised", "proper", "properly", "protect", "prove", "proved",
    "provide", "provided", "provides", "public", "pull", "pulled", "pulling",
    "purpose", "push", "pushed", "putting", "quality", "question", "questions",
    "quick", "quickly", "quiet", "quietly", "quite", "quiz", "raise", "raised",
    "range", "rare", "rarely", "rate", "rates", "rather", "reach", "reached",
    "read", "reader", "readers", "reading", "readings", "ready", "real",
    "realize", "realized", "really", "reason", "reasons", "receive", "received",
    "recent", "recently", "record", "recorded", "records", "reduce", "reduced",
    "refer", "regular", "regularly", "related", "remain", "remained", "remains",
    "remember", "repeat", "repeated", "replace", "report", "reported", "reports",
    "require", "required", "requires", "research", "researcher", "researchers",
    "response", "rest", "result", "results", "return", "returned", "review",
    "reviewed", "reviews", "right", "risk", "road", "role", "room", "rule",
    "rules", "running", "runs", "safe", "said", "same", "save", "saved",
    "saying", "says", "school", "science", "scientific", "scientist",
    "scientists", "score", "scored", "screen", "second", "section", "sections",
    "seeing", "seem", "seemed", "seems", "seen", "self", "send", "sending",
    "sense", "sent", "sentence", "sentences", "separate", "series", "serious",
    "seriously", "serve", "service", "session", "sessions", "sets", "setting",
    "seven", "several", "share", "shared", "sharing", "short", "shorter",
    "shortly", "should", "shouldn", "show", "showed", "showing", "shown",
    "shows", "side", "sides", "sign", "signed", "silent", "similar", "simple",
    "simply", "since", "single", "sitting", "situation", "sixty", "size",
    "skill", "skills", "sleep", "slightly", "slow", "slowly", "small", "smaller",
    "smart", "smile", "smiling", "smooth", "social", "society", "soft",
    "software", "solution", "somebody", "somehow", "someone", "something",
    "sometimes", "somewhat", "somewhere", "soon", "sorry", "sort", "sound",
    "sounded", "sounds", "source", "sources", "south", "space", "speak",
    "speaker", "speaking", "speaks", "special", "specific", "specifically",
    "speech", "speed", "spend", "spending", "spent", "spoke", "spoken", "spot",
    "spread", "stage", "stages", "stand", "standard", "standing", "stands",
    "start", "started", "starting", "starts", "state", "stated", "statement",
    "states", "stay", "stayed", "staying", "step", "steps", "stick", "still",
    "stood", "stop", "stopped", "stopping", "store", "stored", "story",
    "strategy", "street", "strength", "stress", "strong", "stronger", "strongly",
    "structure", "structured", "struggle", "stuck", "student", "students",
    "studied", "studies", "study", "studying", "stuff", "style", "subject",
    "subjects", "success", "such", "sudden", "suddenly", "suggest", "suggested",
    "suggests", "summary", "support", "supported", "supporting", "supports",
    "sure", "surely", "surface", "survey", "surveys", "system", "systems",
    "table", "take", "taken", "takes", "taking", "talk", "talked", "talking",
    "talks", "task", "tasks", "taught", "teach", "teacher", "team", "teams",
    "tell", "telling", "tells", "term", "terms", "test", "tested", "testing",
    "tests", "text", "than", "thank", "thanks", "that", "their", "theirs",
    "them", "themselves", "then", "theory", "there", "therefore", "these", "they",
    "thing", "things", "think", "thinking", "thinks", "third", "thirty", "this",
    "those", "though", "thought", "thoughts", "thousand", "thousands", "three",
    "through", "throughout", "throw", "thus", "time", "times", "tired", "title",
    "today", "together", "told", "tomorrow", "tone", "tonight", "took", "tool",
    "tools", "topic", "total", "touch", "toward", "towards", "track", "trained",
    "training", "treat", "treated", "tried", "tries", "true", "truly", "trust",
    "truth", "trying", "turn", "turned", "turning", "turns", "twelve", "twenty",
    "twice", "type", "types", "typical", "typically", "under", "understand",
    "understanding", "understood", "unit", "university", "unless", "until",
    "upon", "used", "useful", "user", "users", "uses", "using", "usual",
    "usually", "value", "various", "very", "video", "view", "views", "visit",
    "voice", "wait", "waiting", "walk", "walked", "walking", "want", "wanted",
    "wants", "warm", "watch", "watching", "water", "ways", "week", "weekend",
    "weeks", "weight", "welcome", "well", "went", "were", "weren", "what",
    "whatever", "when", "whenever", "where", "whereas", "whether", "which",
    "while", "white", "whole", "whom", "whose", "wide", "widely", "will",
    "willing", "window", "wish", "with", "within", "without", "woman", "women",
    "won", "wonder", "wondered", "word", "words", "work", "worked", "working",
    "works", "world", "worry", "worse", "worst", "worth", "would", "wouldn",
    "write", "writer", "writing", "written", "wrong", "wrote", "yeah", "year",
    "years", "yellow", "yesterday", "young", "your", "yours", "yourself", "zero",
}

PROPER_NOUN_DENYLIST = {
    "claire", "shen", "ethan", "hale", "devon", "brooks", "priya", "nair",
    "toby", "cho", "julian", "vance", "nadia", "okafor", "marcus", "bell", "elena",
    "rostova", "victor", "vargas", "rachel", "thorne", "moreau", "jean-luc",
    "mateo", "silva", "henrik", "lindqvist", "callum", "reed", "sonia",
    "alvarez", "astrid", "solberg", "bjorn", "frank", "moretti", "hannah",
    "patel", "selene", "vermeer", "george", "lindholm", "naomi", "bennett",
    "kenji", "sato", "tor", "falk", "martin", "krog",
    "ny-alesund", "longyearbyen", "alfama", "sharpe",
    "narrator", "prompt", "admin", "demo", "logue", "ficus", "parmesan", "burgundy",
    "svalbard", "bosphorus", "lisbon", "venice", "vienna", "istanbul", "kyoto",
    "meridian", "apex", "ebbinghaus", "stockholm", "brussels",
    "london", "dublin", "scandinavian", "scandinavia", "europe", "european",
    "america", "american", "nordic", "britain", "british", "english", "chinese",
    "china", "sweden", "swedish", "beijing", "shanghai", "oxford", "cambridge",
    "harvard", "stanford", "mit", "halloween", "parliament", "congress",
    "section", "clause", "schedule", "episode", "chapter", "stage",
}

ZH_STOPWORDS = {
    "可以", "进行", "没有", "一个", "一种", "这个", "那个", "这些", "那些",
    "这种", "那种", "因为", "所以", "但是", "然而", "而且", "并且", "如果",
    "虽然", "不过", "只是", "就是", "还是", "或者", "以及", "对于", "关于",
    "通过", "根据", "按照", "为了", "由于", "因此", "于是", "其实", "实际上",
    "非常", "十分", "特别", "比较", "更加", "越来越", "已经", "正在", "将要",
    "可能", "能够", "应该", "必须", "需要", "想要", "希望", "觉得", "认为",
    "知道", "明白", "了解", "发现", "看到", "听到", "感到", "成为", "作为",
    "出现", "发生", "存在", "具有", "包含", "包括", "属于", "处于", "带来",
    "导致", "引起", "造成", "产生", "形成", "提供", "给予", "获得", "得到",
    "使用", "利用", "采用", "应用", "开展", "开始", "结束", "完成", "继续",
    "保持", "维持", "改变", "提高", "增加", "减少", "降低", "问题", "方法",
    "方式", "办法", "过程", "阶段", "时间", "时候", "时期", "地方", "方面",
    "情况", "状态", "结果", "效果", "影响", "作用", "意义", "目的", "目标",
    "内容", "部分", "全部", "整体", "基本", "主要", "重要", "关键", "核心",
    "普通", "一般", "常见", "正常", "不同", "相同", "类似", "相关", "具体",
    "明确", "清楚", "简单", "复杂", "容易", "困难", "自己", "别人", "大家",
    "人们", "学生", "老师", "教授", "研究", "学习", "工作", "生活", "世界",
    "社会", "国家", "系统", "结构", "机制", "模式", "环境", "条件", "因素",
    "程度", "水平", "能力", "活动", "行为", "表现", "特征", "特点", "现象",
    "趋势", "关系", "联系", "区别", "差异", "之间", "之中", "之内", "之外",
    "以上", "以下", "以前", "以后", "之前", "之后", "同时", "首先", "其次",
    "最后", "另外", "此外", "例如", "比如", "甚至", "几乎", "完全", "根本",
    "直接", "间接", "自然", "真正", "明显", "显著", "实在", "确实", "当然",
    "东西", "事情", "人员", "成员", "单位", "部门", "机构", "组织", "地区",
    "城市", "学校", "大学", "课程", "科学", "技术", "数据", "信息", "文章",
    "报告", "材料", "文件", "记录", "项目", "任务", "计划", "安排", "要求",
    "规定", "标准", "规则", "原则", "观点", "意见", "态度", "想法", "意识",
    "感觉", "情绪", "心理", "大脑", "记忆", "知识", "经验", "习惯", "努力",
    "一次", "两次", "第一", "第二", "第三", "每天", "每周", "每月", "每年",
    "今天", "明天", "昨天", "现在", "过去", "未来", "这里", "那里", "哪里",
    "什么", "怎么", "怎样", "为什么", "多少", "一些", "许多", "很多", "大量",
    "各种", "所有", "全部", "任何", "每个", "各自", "相互", "彼此", "同样",
    "一定", "不断", "逐步", "逐渐", "慢慢", "很快", "立刻", "马上", "一直",
    "总是", "经常", "常常", "有时", "偶尔", "很少", "从不", "不再", "依然",
    "仍然", "还是", "也是", "都是", "不是", "只是", "只有", "只要", "无论",
    "即使", "就算", "哪怕", "既然", "除非", "以免", "以便", "从而", "进而",
}


def ensure_ecdict() -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if ECDICT_PATH.exists() and ECDICT_PATH.stat().st_size > 500_000:
        return ECDICT_PATH
    last_err = None
    for url in ECDICT_URLS:
        try:
            print(f"Downloading ECDICT mini from {url}...")
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read()
            if len(data) > 500_000:
                ECDICT_PATH.write_bytes(data)
                print(f"Saved {ECDICT_PATH} ({len(data):,} bytes)")
                return ECDICT_PATH
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Failed to download ecdict.mini.csv: {last_err}")


def load_ecdict(csv_path: Path):
    entries = {}
    lemma_map = {}
    forms_map = defaultdict(set)

    with csv_path.open("r", encoding="utf-8", errors="replace", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            word = (row.get("word") or "").strip()
            if not word:
                continue
            wl = word.lower()
            if wl in entries and entries[wl]["word"][0].islower() and word[0].isupper():
                continue
            collins = int(row["collins"]) if (row.get("collins") or "").isdigit() else 0
            oxford = int(row["oxford"]) if (row.get("oxford") or "").isdigit() else 0
            bnc = int(row["bnc"]) if (row.get("bnc") or "").isdigit() else 0
            frq = int(row["frq"]) if (row.get("frq") or "").isdigit() else 0
            tags = set((row.get("tag") or "").lower().split())
            entries[wl] = {
                "word": word,
                "phonetic": (row.get("phonetic") or "").strip(),
                "translation": (row.get("translation") or "").strip(),
                "pos": (row.get("pos") or "").strip(),
                "collins": collins,
                "oxford": oxford,
                "tags": tags,
                "bnc": bnc,
                "frq": frq,
                "exchange": (row.get("exchange") or "").strip(),
            }
            forms_map[wl].add(wl)

    # Parse exchange mappings (e.g. p:did/d:done/i:doing/3:does/0:do)
    for wl, info in entries.items():
        ex = info["exchange"]
        if not ex:
            continue
        lemma = wl
        pairs = []
        for part in ex.split("/"):
            if ":" not in part:
                continue
            k, v = part.split(":", 1)
            v = v.strip().lower()
            if not v:
                continue
            if k in ("0", "1"):
                if k == "0":
                    lemma = v
            else:
                pairs.append(v)
        if lemma != wl:
            lemma_map[wl] = lemma
            forms_map[lemma].add(wl)
            forms_map[lemma].add(lemma)
        for f in pairs:
            if f not in lemma_map:
                lemma_map[f] = lemma
            forms_map[lemma].add(f)

    return entries, lemma_map, forms_map


def clean_zh_gloss(raw_zh: str) -> str:
    if not raw_zh:
        return ""
    norm = raw_zh.replace("\\n", "\n").replace("\\r", "")
    lines = [ln.strip() for ln in re.split(r"[\r\n]+", norm) if ln.strip()]
    cleaned = []
    for ln in lines:
        # Skip domain/web-only annotations like [网络] ... or [计] ... when we already have normal lines
        if re.match(r"^\[(?:网络|人名|地名|电影|航空学)\]", ln):
            continue
        ln2 = re.sub(r"^(?:\[[^\]]+\]\s*)*", "", ln)
        # Remove leading POS markers like n., vt., adj., vi., adv., prep., conj.
        ln2 = re.sub(r"^(?:[a-z]+\.(?:/[a-z]+\.)*\s*)+", "", ln2, flags=re.I).strip()
        if ln2:
            cleaned.append(ln2)
    if not cleaned:
        cleaned = [ln.strip() for ln in re.split(r"[\r\n]+", norm) if ln.strip() and not ln.strip().startswith("[网络]")]
    text = "；".join(cleaned) if cleaned else ""
    parts = [p.strip() for p in re.split(r"[；;]", text) if p.strip()]
    return "；".join(parts[:3]).strip()


def extract_zh_stems(zh_text: str, is_curated: bool = False) -> list[str]:
    if not zh_text:
        return []
    s = zh_text.replace("\\n", "\n")
    # Drop [网络] ... lines from ECDICT
    s = "\n".join(ln for ln in s.splitlines() if not re.match(r"^\s*\[(?:网络|人名|地名)\]", ln))
    # Strip POS labels, bracketed notes, ASCII punctuation
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)|（[^）]*）", " ", s)
    s = re.sub(r"\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|phr|idiom|a|ad|pl)\b\.?", " ", s, flags=re.I)
    s = re.sub(r"[A-Za-z0-9\-_'\"/\\]+", " ", s)
    chunks = re.split(r"[,，、;；。！？!?\s]+", s)

    stems = []
    seen = set()

    def add_stem(cand: str):
        cand = cand.strip()
        if len(cand) < 2 or len(cand) > 10:
            return
        if cand[0] in "的地得着了" or cand[-1] in "的地得着了":
            return
        if not re.fullmatch(r"[\u4e00-\u9fff]+", cand):
            return
        if cand in ZH_STOPWORDS:
            return
        if cand not in seen:
            seen.add(cand)
            stems.append(cand)

    for ch in chunks:
        ch = ch.strip()
        if not ch:
            continue
        add_stem(ch)
        # Strip trailing structural particles like 的/地/得/了/着
        stripped = re.sub(r"[的地得了着]+$", "", ch)
        if stripped != ch:
            add_stem(stripped)
        # Strip leading/trailing common verbal prefixes like 被/使/让
        stripped2 = re.sub(r"^(?:被|使|令|让|加以|进行|予以)", "", stripped)
        if stripped2 != stripped:
            add_stem(stripped2)
        # For curated/compound terms, extract core before nominalizing suffixes
        if len(stripped) in (3, 4):
            m = re.match(r"^([\u4e00-\u9fff]{2,3})(?:性|感|率|度|化|者|式|法|论|权|力|链|款|案|件|词)$", stripped)
            if m:
                add_stem(m.group(1))
        # Split 4-char phrases into 2-char halves; for long curated glosses, also extract key 2/4-char suffix
        if len(stripped) == 4:
            if stripped[:2] not in ZH_STOPWORDS:
                add_stem(stripped[:2])
            if stripped[2:] not in ZH_STOPWORDS:
                add_stem(stripped[2:])
        elif is_curated and len(stripped) >= 5:
            add_stem(stripped[-4:])
            add_stem(stripped[-2:])
            add_stem(stripped[:2])

    return stems


def parse_md_curated_vocab(md_text: str) -> dict[str, dict]:
    items = {}
    # 1. Part 2 markdown table: | 1 | **word** (*pos*) | `/ipa/` | zh；en | ...
    for m in re.finditer(
        r"^\|\s*\d+\s*\|\s*\*\*([^*]+)\*\*\s*(?:\(([^)]*)\))?\s*\|\s*`?([^|`]*)`?\s*\|\s*([^|]+)\|",
        md_text,
        re.M,
    ):
        w = m.group(1).strip()
        pos = (m.group(2) or "").strip("* ")
        ipa = m.group(3).strip().strip("/")
        gloss = m.group(4).strip()
        zh_part = re.split(r"[;；]", gloss)[0].strip()
        items[w.lower()] = {
            "en": w,
            "pos": pos,
            "ipa": ipa,
            "zh": zh_part,
            "tier": "core",
        }

    # 2. Inline vocab lists strictly inside Reading A/B 随文词汇 sections
    inline_sections = re.findall(
        r"^####\s+Reading\s+[AB]\s+随文词汇[^\n]*\n(.*?)(?=\n#{2,4}\s|\Z)",
        md_text,
        re.M | re.S,
    )
    for sec in inline_sections:
        for m in re.finditer(
            r"^-\s+\*\*([A-Za-z][A-Za-z '-]+)\*\*\s*(?:\(([^)]*)\))?\s*(?:`?/([^/`]+)/`?)?\s*[：:]\s*([^\n]+)",
            sec,
            re.M,
        ):
            w = m.group(1).strip()
            pos = (m.group(2) or "").strip("* ")
            ipa = (m.group(3) or "").strip()
            gloss = m.group(4).strip()
            zh_part = re.split(r"[;；。]", gloss)[0].strip()
            key = w.lower()
            if key in {"narrator", "prompt"} or key in PROPER_NOUN_DENYLIST:
                continue
            if not re.search(r"[\u4e00-\u9fff]", zh_part):
                continue
            if key not in items:
                items[key] = {
                    "en": w,
                    "pos": pos,
                    "ipa": ipa,
                    "zh": zh_part,
                    "tier": "inline",
                }
    return items


def collect_bilingual_pairs(manifest: dict, md_text: str) -> list[tuple[str, str]]:
    pairs = []
    tr = manifest.get("tracks", {})

    for key in ("audio_00_episode_intro", "audio_03_scene_dialogue", "audio_06_episode_outro"):
        for tn in (tr.get(key) or {}).get("turns", []):
            en = tn.get("text") or ""
            zh = tn.get("text_zh") or ""
            if en:
                pairs.append((en, zh))

    for rkey, rval in (tr.get("audio_01_readings") or {}).items():
        if not isinstance(rval, dict):
            continue
        for tn in rval.get("turns", []):
            en = tn.get("text") or ""
            zh = tn.get("text_zh") or ""
            if en:
                pairs.append((en, zh))

    sh = tr.get("audio_02_shadowing") or {}
    for ck in (sh.get("slow_chunked") or {}).get("chunks", []):
        en = ck.get("text") or ""
        zh = ck.get("text_zh") or ""
        if en:
            pairs.append((en, zh))
    nat = sh.get("natural_flow") or {}
    if nat.get("text"):
        pairs.append((nat.get("text") or "", nat.get("text_zh") or ""))

    for it in (tr.get("audio_04_drills") or {}).get("items", []):
        if it.get("prompt_text"):
            pairs.append((it.get("prompt_text") or "", it.get("prompt_text_zh") or ""))
        if it.get("text"):
            pairs.append((it.get("text") or "", it.get("text_zh") or ""))

    qa_obj = tr.get("audio_05_qa_box")
    qa_items = qa_obj if isinstance(qa_obj, list) else (qa_obj or {}).get("items", [])
    for q in qa_items:
        if q.get("text"):
            pairs.append((q.get("text") or "", f"{q.get('text_zh') or ''} {q.get('hint_zh') or ''}".strip()))

    # Extract Reading A/B + 中文参考译文 from Markdown prose
    for tag in ("Reading A", "Reading B"):
        m_en = re.search(
            rf"^### {tag}:.*?\n\n>.*?\n\n(.*?)\n\n#### {tag} 参考中文译文",
            md_text,
            re.M | re.S,
        )
        m_zh = re.search(
            rf"#### {tag} 参考中文译文.*?<summary>.*?</summary>\s*(.*?)\s*</details>",
            md_text,
            re.M | re.S,
        )
        if m_en:
            en_paras = [p.strip() for p in m_en.group(1).split("\n\n") if p.strip()]
            zh_paras = []
            if m_zh:
                zh_raw = re.sub(r"^>\s?", "", m_zh.group(1), flags=re.M)
                zh_paras = [p.strip() for p in zh_raw.split("\n\n") if p.strip()]
            if len(en_paras) == len(zh_paras):
                for ep, zp in zip(en_paras, zh_paras):
                    pairs.append((ep, zp))
            else:
                pairs.append((m_en.group(1), m_zh.group(1) if m_zh else ""))

    # Extract prose English sentences outside Part 2 / Cloze to ensure all MD words are scanned
    prose_scan = re.sub(r"## Part 2.*?(?=## Part 3)", "", md_text, flags=re.S)
    prose_scan = re.sub(r"### A\. Listening Cloze.*?(?=### B\.)", "", prose_scan, flags=re.S)
    prose_scan = re.sub(r"\[[a-z][a-z0-9 ,/'-]{2,60}\]", " ", prose_scan)
    for line in prose_scan.splitlines():
        if re.search(r"[A-Za-z]{4,}", line) and not line.strip().startswith("#"):
            pairs.append((line, ""))

    return pairs


def expand_single_word_forms(word_lower: str, forms_map: dict[str, set[str]], lemma_map: dict[str, str]) -> set[str]:
    lemma = lemma_map.get(word_lower, word_lower)
    forms = {word_lower, lemma}
    forms.update(forms_map.get(lemma, ()))
    forms.update(forms_map.get(word_lower, ()))
    # Add basic regular inflections if missing
    if re.fullmatch(r"[a-z]{3,}", lemma):
        forms.add(lemma + "s")
        forms.add(lemma + "es")
        if lemma.endswith("y") and len(lemma) > 3 and lemma[-2] not in "aeiou":
            forms.add(lemma[:-1] + "ies")
            forms.add(lemma[:-1] + "ied")
        if lemma.endswith("e"):
            forms.add(lemma + "d")
            forms.add(lemma[:-1] + "ing")
        else:
            forms.add(lemma + "ed")
            forms.add(lemma + "ing")
    return {f for f in forms if len(f) >= 2}


def determine_difficulty_bucket(course_id: str, stage: int, cefr: str) -> str:
    if course_id == "english-01-a98e41":
        return "B1" if stage <= 2 else "B2"
    if course_id == "english-02-e8c99c":
        return "B2" if stage <= 2 else "C1"
    if course_id == "english-03-9feff8":
        return "C1"
    if course_id == "english-04-fn16":
        return "B2" if stage <= 1 else "C1"
    if course_id == "english-05-ah08":
        return "B2" if stage <= 1 else "C1"
    if "C1" in cefr or "C2" in cefr:
        return "C1"
    if "B2" in cefr:
        return "B2"
    return "B1"


def base_word_is_too_easy(word_lower: str, ecdict: dict, bucket: str) -> bool:
    """If a transparent adverb/quality form (e.g. accurately, awareness) comes from a very basic stem, treat it as basic."""
    candidates = []
    for suf in ("ingly", "edly", "fully", "ally", "ly", "ness", "less", "ful"):
        if word_lower.endswith(suf) and len(word_lower) - len(suf) >= 4:
            stem = word_lower[: -len(suf)]
            candidates.append(stem)
            if stem.endswith("i"):
                candidates.append(stem[:-1] + "y")
            candidates.append(stem + "e")
    for cand in candidates:
        b = ecdict.get(cand)
        if not b:
            continue
        b_rank = b["frq"] if b["frq"] > 0 else b["bnc"]
        if "zk" in b["tags"] or b["collins"] >= 4 or (1 <= b_rank <= 2000):
            return True
    return False


def is_level_rare_word(info: dict, bucket: str, ecdict: dict) -> bool:
    tags = info["tags"]
    collins = info["collins"]
    frq = info["frq"]
    bnc = info["bnc"]
    rank = frq if frq > 0 else bnc
    wl = info["word"].lower()

    # Reject non-dictionary noise / abbreviations (no corpus frequency & no exam tags)
    if rank == 0 and not (tags & {"cet4", "cet6", "ky", "toefl", "ielts", "gre"}):
        return False
    if "zk" in tags or collins >= 4 or (1 <= rank <= 2400):
        return False
    if base_word_is_too_easy(wl, ecdict, bucket):
        return False

    if bucket == "B1":
        if 1 <= rank <= 2800:
            return False
        if "gk" in tags and (1 <= rank <= 3400) and not (tags & {"cet6", "toefl", "ielts", "gre"}):
            return False
        return rank >= 3000 or rank == 0 or collins <= 2 or bool(tags & {"cet6", "ky", "toefl", "ielts", "gre"})

    if bucket == "B2":
        if 1 <= rank <= 3600:
            return False
        if collins >= 3 and (1 <= rank <= 4200) and not (tags & {"cet6", "toefl", "ielts", "gre"}):
            return False
        return (
            rank >= 4000
            or rank == 0
            or collins <= 2
            or (bool(tags & {"cet6", "toefl", "ielts", "gre"}) and (rank == 0 or rank >= 3600))
        )

    # C1 / C2
    if 1 <= rank <= 4600:
        return False
    if collins >= 3 and "gre" not in tags:
        return False
    return (
        rank >= 5000
        or rank == 0
        or collins <= 1
        or ("gre" in tags)
        or (bool(tags & {"toefl", "ielts"}) and (rank == 0 or rank >= 4600))
    )


def build_chapter_vocab(
    doc: dict,
    course_id: str,
    ecdict: dict,
    lemma_map: dict,
    forms_map: dict,
    global_etym: dict[str, dict],
    global_root_cues: dict[str, dict],
    deep_keys: set[str] | None = None,
) -> dict:
    cm = doc.get("chapterMeta") or {}
    ch_id = str(cm.get("chapterId") or "").strip()
    cdir = COURSE_DIR_BY_ID.get(course_id)
    src_ch_dir = (cdir / "chapters" / ch_id) if (cdir and ch_id) else None
    src_lecture = (src_ch_dir / "lecture.md") if src_ch_dir else None

    if src_lecture and src_lecture.is_file():
        md_text = src_lecture.read_text(encoding="utf-8")
    else:
        md_path = SITE_DIR / doc["file"]
        md_text = md_path.read_text(encoding="utf-8") if md_path.exists() else ""

    manifest_path = SITE_DIR / doc["audioManifest"]
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}

    etym_map: dict[str, dict] = {}
    etym_path = (src_ch_dir / "vocab_etymology.json") if src_ch_dir else None
    if etym_path and etym_path.is_file():
        try:
            raw_etym = json.loads(etym_path.read_text(encoding="utf-8"))
            if isinstance(raw_etym, list):
                for item in raw_etym:
                    w = str(item.get("word") or "").strip()
                    if w:
                        etym_map[w.lower()] = item
        except Exception:
            pass

    stage = int(cm.get("stage") or 1)
    cefr = str(cm.get("cefr") or "")
    bucket = determine_difficulty_bucket(course_id, stage, cefr)

    curated = parse_md_curated_vocab(md_text)
    for k_low, et in etym_map.items():
        if k_low not in curated:
            curated[k_low] = {
                "en": str(et.get("word") or k_low).strip(),
                "pos": str(et.get("pos") or "").strip(),
                "ipa": str(et.get("ipa") or "").strip().strip("/"),
                "zh": str(et.get("meaning_zh") or "").strip(),
                "tier": "core" if et.get("tier") == "core" else "inline",
            }
        else:
            if not curated[k_low]["ipa"] and et.get("ipa"):
                curated[k_low]["ipa"] = str(et.get("ipa")).strip().strip("/")
            if not curated[k_low]["pos"] and et.get("pos"):
                curated[k_low]["pos"] = str(et.get("pos")).strip()
            if not curated[k_low]["zh"] and et.get("meaning_zh"):
                curated[k_low]["zh"] = str(et.get("meaning_zh")).strip()
    pairs = collect_bilingual_pairs(manifest, md_text)

    # Track word casing & occurrence across pairs
    token_cases = defaultdict(lambda: {"lower": 0, "cap": 0, "mid_cap": 0})
    pair_word_sets = []
    for en, _zh in pairs:
        wset = set()
        for m in re.finditer(r"\b([A-Za-z][A-Za-z'-]{2,})\b", en):
            raw_w = m.group(1).strip("-'")
            if len(raw_w) < 3:
                continue
            wl = raw_w.lower()
            wset.add(wl)
            if raw_w[0].isupper():
                token_cases[wl]["cap"] += 1
                if m.start() > 0 and en[m.start() - 1] not in ".!?\"'“‘(\n":
                    token_cases[wl]["mid_cap"] += 1
            else:
                token_cases[wl]["lower"] += 1
        pair_word_sets.append(wset)

    # 1. Start with curated entries (Part 2 core + inline vocab)
    entries_by_lemma = {}
    covered_forms = set()

    for key, cinfo in curated.items():
        if "/" in key:
            parts = [p.strip() for p in key.split("/") if p.strip()]
            form_set = set()
            ec_info = None
            for p in parts:
                if " " in p or "-" in p:
                    form_set.add(p)
                    if " " in p and not p.endswith("s"):
                        form_set.add(p + "s")
                    if ec_info is None:
                        ec_info = ecdict.get(p)
                else:
                    lemma_p = lemma_map.get(p, p)
                    form_set.update(expand_single_word_forms(p, forms_map, lemma_map))
                    if ec_info is None:
                        ec_info = ecdict.get(lemma_p) or ecdict.get(p)
            forms = sorted(form_set)
        elif "(" in key and ")" in key:
            full_clean = re.sub(r"\s+", " ", re.sub(r"[()]", "", key)).strip()
            base_clean = re.sub(r"\s+", " ", re.sub(r"\([^)]*\)", "", key)).strip()
            form_set = {full_clean, base_clean}
            if " " not in base_clean and "-" not in base_clean and base_clean:
                base_forms = expand_single_word_forms(base_clean, forms_map, lemma_map)
                form_set.update(base_forms)
                # Expand inflected verb + particle if full_clean starts with base_clean + space
                if full_clean.startswith(base_clean + " "):
                    rest_part = full_clean[len(base_clean) + 1 :]
                    for bf in base_forms:
                        form_set.add(f"{bf} {rest_part}")
            forms = sorted(f for f in form_set if f)
            ec_info = ecdict.get(full_clean) or ecdict.get(base_clean)
        else:
            is_phrase = (" " in key or "-" in key)
            if is_phrase:
                forms = [key]
                # Also pluralize simple two-word noun phrases
                if " " in key and not key.endswith("s"):
                    forms.append(key + "s")
                ec_info = ecdict.get(key)
            else:
                lemma = lemma_map.get(key, key)
                forms = sorted(expand_single_word_forms(key, forms_map, lemma_map))
                ec_info = ecdict.get(lemma) or ecdict.get(key)

        covered_forms.update(forms)
        ipa = cinfo["ipa"] or (ec_info["phonetic"] if ec_info else "")
        zh_display = cinfo["zh"] or (clean_zh_gloss(ec_info["translation"]) if ec_info else "")
        zh_sources = [cinfo["zh"]]
        if ec_info and ec_info["translation"]:
            zh_sources.append(ec_info["translation"])
        stems = extract_zh_stems("；".join(zh_sources), is_curated=True)

        entries_by_lemma[key] = {
            "id": f"v_{len(entries_by_lemma) + 1}",
            "en": cinfo["en"],
            "forms": forms,
            "tier": cinfo["tier"],
            "level": cefr or bucket,
            "pos": cinfo["pos"] or (ec_info["pos"] if ec_info else ""),
            "ipa": ipa,
            "zh": zh_display,
            "stems": stems,
        }

    # 2. Discover level-calibrated rare/unfamiliar words in chapter texts
    candidate_lemmas = defaultdict(set)
    for wl, case_stats in token_cases.items():
        if wl in EN_STOPWORDS or wl in PROPER_NOUN_DENYLIST or wl in covered_forms:
            continue
        if len(wl) < 4:
            continue
        # Skip proper nouns that only appear capitalized mid-sentence
        if case_stats["lower"] == 0 and case_stats["mid_cap"] > 0 and wl not in ecdict:
            continue
        if case_stats["lower"] == 0 and case_stats["cap"] >= 1 and wl not in ecdict:
            continue

        # Handle hyphenated words (e.g., hands-off, self-repair)
        if "-" in wl:
            ec_hyph = ecdict.get(wl)
            if ec_hyph and is_level_rare_word(ec_hyph, bucket, ecdict):
                candidate_lemmas[wl].add(wl)
            continue

        lemma = lemma_map.get(wl, wl)
        if lemma in EN_STOPWORDS or lemma in PROPER_NOUN_DENYLIST or lemma in covered_forms:
            continue
        if len(lemma) < 4:
            continue
        # Skip if only capitalized mid-sentence and not lowercase in ECDICT
        if case_stats["lower"] == 0 and case_stats["mid_cap"] > 0:
            # Check if ECDICT only knows it capitalized or if it's a likely name
            ec_check = ecdict.get(lemma)
            if not ec_check or ec_check["word"][0].isupper():
                continue

        ec_info = ecdict.get(lemma) or ecdict.get(wl)
        if not ec_info:
            continue
        if ec_info["word"][0].isupper() and case_stats["lower"] == 0:
            continue
        if is_level_rare_word(ec_info, bucket, ecdict):
            candidate_lemmas[lemma].add(wl)

    for lemma in sorted(candidate_lemmas.keys()):
        if lemma in entries_by_lemma:
            continue
        ec_info = ecdict.get(lemma)
        if not ec_info or not ec_info["translation"]:
            continue
        forms = sorted(expand_single_word_forms(lemma, forms_map, lemma_map))
        if any(f in covered_forms for f in forms):
            # Already covered under another lemma
            continue
        zh_display = clean_zh_gloss(ec_info["translation"])
        if not zh_display:
            continue
        stems = extract_zh_stems(ec_info["translation"], is_curated=False)

        # Keep if we can sync at least one ZH stem in paired texts OR if genuinely advanced/rare
        form_set = set(forms)
        has_zh_sync = False
        for wset, (_en, zh) in zip(pair_word_sets, pairs):
            if not zh or not (wset & form_set):
                continue
            if any(st in zh for st in stems):
                has_zh_sync = True
                break

        tags = ec_info["tags"]
        collins = ec_info["collins"]
        rank = ec_info["frq"] if ec_info["frq"] > 0 else ec_info["bnc"]
        keep_by_level = (
            has_zh_sync
            or rank >= (4000 if bucket in ("B1", "B2") else 5000)
            or (bool(tags & {"cet6", "toefl", "ielts", "gre"}) and (rank == 0 or rank >= 3800))
            or (collins <= 1 and (rank > 0 or bool(tags & {"cet6", "ky", "toefl", "ielts", "gre"})))
        )
        if not keep_by_level:
            continue

        covered_forms.update(forms)
        entries_by_lemma[lemma] = {
            "id": f"v_{len(entries_by_lemma) + 1}",
            "en": ec_info["word"],
            "forms": forms,
            "tier": "level",
            "level": bucket,
            "pos": ec_info["pos"],
            "ipa": ec_info["phonetic"],
            "zh": zh_display,
            "stems": stems,
        }

    # 3. Prune zhMatches per entry to stems that actually appear alongside that EN entry in this chapter
    tracks_m = manifest.get("tracks", {}) or {}
    vb_bd = tracks_m.get("audio_01b_vocab_breakdown") or {}
    zh_bd = tracks_m.get("audio_03b_zh_breakdown") or {}

    def _collect_cues(track_obj: dict, tab_name: str) -> tuple[dict[str, dict], dict[str, dict], list[dict]]:
        w_cues: dict[str, dict] = {}
        r_cues: dict[str, dict] = {}
        for wk, wc in (track_obj.get("word_cues") or {}).items():
            if isinstance(wc, dict) and "start_s" in wc:
                w_cues[wk.strip().lower()] = {
                    "s": round(float(wc["start_s"]), 3),
                    "e": round(float(wc.get("end_s", wc["start_s"] + 15.0)), 3),
                    "tab": tab_name,
                    "kind": "word",
                }
        for rk, rc in (track_obj.get("root_cues") or {}).items():
            if isinstance(rc, dict) and "start_s" in rc:
                r_low = rk.strip().lower()
                r_cues[r_low] = {
                    "s": round(float(rc["start_s"]), 3),
                    "e": round(float(rc.get("end_s", rc["start_s"] + 15.0)), 3),
                    "tab": tab_name,
                    "kind": "root",
                    "root": r_low,
                }
        for tn in track_obj.get("turns", []) or []:
            if "start_s" not in tn:
                continue
            s_t = round(float(tn["start_s"]), 3)
            e_t = round(float(tn.get("end_s", tn["start_s"] + 15.0)), 3)
            for fw in tn.get("focus_words") or []:
                fw_low = str(fw).strip().lower()
                if fw_low and fw_low not in w_cues:
                    w_cues[fw_low] = {"s": s_t, "e": e_t, "tab": tab_name, "kind": "word"}
            for fr in tn.get("focus_roots") or []:
                fr_low = str(fr).strip().lower()
                if fr_low and fr_low not in r_cues:
                    r_cues[fr_low] = {"s": s_t, "e": e_t, "tab": tab_name, "kind": "root", "root": fr_low}
        c_turns = [
            tn for tn in (track_obj.get("turns") or [])
            if tn.get("speaker") == "Coach_ZH" and "start_s" in tn and tn.get("text")
        ]
        return w_cues, r_cues, c_turns

    vb_word_cues, vb_root_cues, vb_turns = _collect_cues(vb_bd, "vocab_breakdown")
    zh_word_cues, zh_root_cues, zh_turns = _collect_cues(zh_bd, "zh_breakdown")

    final_entries = []
    for entry in entries_by_lemma.values():
        form_set = set(entry["forms"])
        is_phrase = any(" " in f or "-" in f for f in form_set)
        matched_stems = []
        seen_s = set()
        for stem in entry["stems"]:
            if stem in seen_s:
                continue
            found_in_pair = False
            for wset, (en, zh) in zip(pair_word_sets, pairs):
                if not zh or stem not in zh:
                    continue
                if is_phrase:
                    en_low = en.lower()
                    if any(f in en_low for f in form_set):
                        found_in_pair = True
                        break
                else:
                    if wset & form_set:
                        found_in_pair = True
                        break
            if found_in_pair:
                seen_s.add(stem)
                matched_stems.append(stem)

        # Sort longest-first for greedy non-overlapping matching in JS
        matched_stems.sort(key=len, reverse=True)
        out_item = {
            "id": entry["id"],
            "en": entry["en"],
            "forms": entry["forms"],
            "tier": entry["tier"],
            "level": entry["level"],
            "pos": entry["pos"],
            "ipa": entry["ipa"],
            "zh": entry["zh"],
            "zhMatches": matched_stems[:12],
        }
        en_low = entry["en"].strip().lower()
        et = global_etym.get(en_low) or etym_map.get(en_low)
        if not et:
            for f in entry["forms"]:
                if f in global_etym or f in etym_map:
                    et = global_etym.get(f) or etym_map.get(f)
                    break
        proot = ""
        if et:
            proot = str(et.get("primary_root") or "").strip().lower()
            et_obj = {
                "brk": str(et.get("root_breakdown") or "").strip(),
                "note": str(et.get("etymology_zh") or "").strip(),
                "cog": sanitize_cognates(entry["en"], et.get("cognates") or [])[:5],
            }
            if proot:
                et_obj["root"] = proot
            if et.get("root_meaning"):
                et_obj["rmean"] = str(et["root_meaning"]).strip()
            out_item["etym"] = et_obj
        if deep_keys and word_key(entry["en"]) in deep_keys:
            out_item["hasDeep"] = 1
            out_item["deepAudio"] = word_audio_rel_path(entry["en"])

        # Priority: 1. local 01B word -> 2. local 01B root -> 3. local 03B word -> 4. global 01B root
        zc = vb_word_cues.get(en_low)
        if not zc:
            for f in entry["forms"]:
                if f in vb_word_cues:
                    zc = vb_word_cues[f]
                    break
        if not zc and proot and proot not in {"native-en", "proper-noun", "onomatopoeia"}:
            zc = vb_root_cues.get(proot)
        if not zc:
            zc = zh_word_cues.get(en_low)
            if not zc:
                for f in entry["forms"]:
                    if f in zh_word_cues:
                        zc = zh_word_cues[f]
                        break
        if not zc and (vb_turns or zh_turns):
            pat = re.compile(rf"\b{re.escape(en_low)}\b", re.I)
            for tn in vb_turns:
                if pat.search(tn["text"]):
                    zc = {"s": round(float(tn["start_s"]), 3), "e": round(float(tn.get("end_s", tn["start_s"] + 15.0)), 3), "tab": "vocab_breakdown", "kind": "word"}
                    break
            if not zc:
                for tn in zh_turns:
                    if pat.search(tn["text"]):
                        zc = {"s": round(float(tn["start_s"]), 3), "e": round(float(tn.get("end_s", tn["start_s"] + 15.0)), 3), "tab": "zh_breakdown", "kind": "word"}
                        break
        if not zc and proot and proot not in {"native-en", "proper-noun", "onomatopoeia"}:
            g_rc = global_root_cues.get(proot)
            if g_rc:
                zc = dict(g_rc)
        if zc:
            out_item["zhClip"] = zc

        final_entries.append(out_item)

    # Re-assign stable short IDs
    for idx, item in enumerate(final_entries, 1):
        item["id"] = f"v{idx}"

    return {
        "docId": doc["id"],
        "cefr": cefr or bucket,
        "bucket": bucket,
        "entries": final_entries,
    }


def main():
    ecdict_csv = ensure_ecdict()
    print("Loading ECDICT...")
    ecdict, lemma_map, forms_map = load_ecdict(ecdict_csv)
    print(f"Loaded {len(ecdict):,} ECDICT entries.")

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    VOCAB_OUT_DIR.mkdir(parents=True, exist_ok=True)

    global_etym: dict[str, dict] = {}
    if GLOBAL_ETYM_CACHE_PATH.is_file():
        try:
            raw_ge = json.loads(GLOBAL_ETYM_CACHE_PATH.read_text(encoding="utf-8"))
            if isinstance(raw_ge, dict):
                global_etym = {str(k).strip().lower(): v for k, v in raw_ge.items() if isinstance(v, dict)}
        except Exception:
            global_etym = {}
    print(f"Loaded {len(global_etym):,} global etymology entries.")

    deep_keys: set[str] = set()
    if COMPACT_CARDS_JSON.is_file():
        try:
            deep_keys = set(json.loads(COMPACT_CARDS_JSON.read_text(encoding="utf-8")).keys())
        except Exception:
            deep_keys = set()
    if not deep_keys and (SITE_DIR / "data" / "word_cards").is_dir():
        for sp in (SITE_DIR / "data" / "word_cards").glob("*.json"):
            try:
                deep_keys.update(json.loads(sp.read_text(encoding="utf-8")).keys())
            except Exception:
                pass
    print(f"Loaded {len(deep_keys):,} deep word card keys.")

    # Pre-scan all chapters' audio_01b_vocab_breakdown.root_cues for cross-chapter root linkage
    global_root_cues: dict[str, dict] = {}
    for subj in catalog.get("subjects", []):
        if subj.get("id") != "english":
            continue
        for course in subj.get("courses", []):
            for track in course.get("tracks", []):
                for doc in track.get("docs", []):
                    if doc.get("isAux") or doc.get("isOverview") or not doc.get("audioManifest"):
                        continue
                    mp = SITE_DIR / doc["audioManifest"]
                    if not mp.is_file():
                        continue
                    try:
                        am = json.loads(mp.read_text(encoding="utf-8"))
                        vb = (am.get("tracks") or {}).get("audio_01b_vocab_breakdown") or {}
                        if not vb.get("file"):
                            continue
                        base_u = str(doc["audioManifest"]).rsplit("/", 1)[0]
                        rel_u = f"{base_u}/{str(vb['file']).lstrip('./')}"
                        for rk, rc in (vb.get("root_cues") or {}).items():
                            r_low = rk.strip().lower()
                            if r_low and r_low not in global_root_cues and isinstance(rc, dict) and "start_s" in rc:
                                global_root_cues[r_low] = {
                                    "u": rel_u,
                                    "d": doc["id"],
                                    "s": round(float(rc["start_s"]), 3),
                                    "e": round(float(rc.get("end_s", rc["start_s"] + 15.0)), 3),
                                    "tab": "vocab_breakdown",
                                    "kind": "root",
                                    "root": r_low,
                                }
                    except Exception:
                        pass

    total_docs = 0
    tier_totals = defaultdict(int)
    zh_synced_entries = 0
    total_entries = 0
    expected_names: set[str] = set()

    for subj in catalog.get("subjects", []):
        if subj.get("id") != "english":
            continue
        for course in subj.get("courses", []):
            cid = course["id"]
            for track in course.get("tracks", []):
                for doc in track.get("docs", []):
                    if doc.get("isAux") or doc.get("isOverview") or not doc.get("audioManifest"):
                        continue
                    vocab_doc = build_chapter_vocab(doc, cid, ecdict, lemma_map, forms_map, global_etym, global_root_cues, deep_keys)
                    out_file = VOCAB_OUT_DIR / f"{doc['id']}.json"
                    out_file.write_text(
                        json.dumps(vocab_doc, ensure_ascii=False, separators=(",", ":")),
                        encoding="utf-8",
                    )
                    expected_names.add(out_file.name)
                    total_docs += 1
                    for e in vocab_doc["entries"]:
                        tier_totals[e["tier"]] += 1
                        total_entries += 1
                        if e["zhMatches"]:
                            zh_synced_entries += 1

    removed_stale = 0
    for fp in VOCAB_OUT_DIR.glob("*.json"):
        if fp.name not in expected_names:
            fp.unlink()
            removed_stale += 1
    for gz in VOCAB_OUT_DIR.glob("*.json.gz"):
        if gz.name[:-3] not in expected_names:
            gz.unlink()
            removed_stale += 1

    print(f"Generated {total_docs} vocab JSON files in {VOCAB_OUT_DIR} (pruned {removed_stale} stale files)")
    print(f"Total entries: {total_entries} (tiers={dict(tier_totals)}), with zhMatches: {zh_synced_entries} ({zh_synced_entries/max(1,total_entries)*100:.1f}%)")


if __name__ == "__main__":
    main()
