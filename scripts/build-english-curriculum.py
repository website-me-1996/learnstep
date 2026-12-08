"""Generate display-only English packs from the checked-in Arabic curriculum.

Use the M2M-100 418M CTranslate2 int8 model and install ctranslate2 and sentencepiece.
The generated data is static and does not change any lesson code or checks.
"""

import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path

import ctranslate2
import sentencepiece as spm


TRACKS = ("html", "css", "js", "database", "angular", "csharp")
DISPLAY_FIELDS = {
    "title", "skill", "description", "phase", "concept", "whyUse", "browserMechanics",
    "breakdown", "objective", "instruction", "task", "benefit", "explanation",
    "summary", "question", "options", "hints", "flow", "message", "text", "label",
    "commonMisconceptions", "learningOutcomes", "projectContext", "acceptanceCriteria",
}
PROGRAM_FIELDS = {
    "code", "expected", "expectedLine", "from", "to", "brokenCode", "fixedCode",
    "solution", "starterCode", "starterFiles", "edits", "patterns", "output", "stdin",
}
ARABIC = re.compile(r"[\u0621-\u064a\u066e-\u06d3]")
CODE = re.compile(
    r"(`[^`\n]{1,240}`|<[!/a-zA-Z][^<>\n]{0,180}>|"
    r"(?:\b[\w$.]+\([^()\n]{0,85}\))|https?://[^\s)]+|"
    r"\b[A-Za-z][A-Za-z0-9_$]*\.(?:[A-Za-z][A-Za-z0-9_$]*\b)+|"
    r"[\"“][^\"”\n]{1,75}[\"”]|'[^'\n]{1,75}')"
)
PROGRAM_LINE = re.compile(
    r"^\s*(?:<[/!a-zA-Z]|(?:(?:const|let|var|SELECT|UPDATE|INSERT INTO|CREATE|DELETE FROM|using|class)\s+)|"
    r"[\w.]+\s*\([^\n]*\)\s*;?\s*$)"
)


def normalize(source):
    return re.sub(r"\s+", " ", source.replace("`", "")).strip()


def lesson_key(source):
    first, second = 2166136261, 2246822507
    for char in normalize(source):
        value = ord(char)
        first = ((first ^ value) * 16777619) & 0xffffffff
        second = ((second ^ value) * 3266489917) & 0xffffffff
    return f"{first:08x}{second:08x}"


def collect(value, field=""):
    if field in PROGRAM_FIELDS:
        return
    if isinstance(value, dict):
        for key, child in value.items():
            yield from collect(child, key)
    elif isinstance(value, list):
        for child in value:
            yield from collect(child, field)
    elif isinstance(value, str) and field in DISPLAY_FIELDS:
        text = value.strip()
        if not text or len(text) > 3600 or not ARABIC.search(text):
            return
        if field not in {"title", "skill", "phase"} and PROGRAM_LINE.match(text):
            return
        yield text


def text_parts(source):
    spans = []

    def mark(match):
        spans.append(match.group(0))
        return f"[X{100 + len(spans)}]"

    protected = CODE.sub(mark, source)
    return [part.strip() for part in re.split(r"(?<=[.!؟؛])\s+(?=\S)", protected) if part.strip()], spans


MARKER = re.compile(r"\[\s*X\s*(\d+)\s*\]", re.IGNORECASE)
OVERRIDES = {
    "مقدمة في HTML وبنية صفحات الويب": "Introduction to HTML and page structure",
    "البنية الأساسية لمستند HTML": "Basic HTML document structure",
    "الفكرة الأساسية": "Core idea",
    "مقدمة في CSS وتنسيق الويب": "Introduction to CSS and web styling",
    "مقدمة في لغة JavaScript ودورها في صفحات الويب": "Introduction to JavaScript and its role on web pages",
    "المكررات (Iterators) ودالة الانتقال next()": "Iterators and the next() method",
    "SELECT وتحديد الأعمدة": "SELECT and choosing columns",
    "CREATE SCHEMA وCREATE TABLE": "CREATE SCHEMA and CREATE TABLE",
    "UPDATE الآمن وRETURNING": "Safe UPDATE statements and RETURNING",
    "بدل أن ترسم الصفحة بالمسافات، تحيط كل قطعة نص بوسم يصف وظيفتها: <h1> للعنوان الرئيسي، و<p> للفقرة، و<title> لاسم الصفحة في التبويب. المتصفح يقرأ الوسوم ويُخفيها ليظهر أثرها فقط.":
        "HTML tags describe each part of the page: <h1> marks the main heading, <p> a paragraph, and <title> the browser tab title. The browser gives each part its role without displaying the tags themselves.",
}


def template(source):
    if source.startswith(("بدّل", "استبدل", "غيّر")):
        tokens = MARKER.findall(source)
        if len(tokens) == 2 and (" إلى " in source or " بـ " in source) and ("شغّل" in source or "شاهد" in source):
            return f"Replace [X{tokens[0]}] with [X{tokens[1]}], then run the code and see what changes."
    if source.startswith("في هذه الخطوة سنستبدل"):
        tokens = MARKER.findall(source)
        if len(tokens) == 2:
            return f"Replace [X{tokens[0]}] with [X{tokens[1]}] and compare the result in the live preview."
    return None


def translate_phrases(translator, tokenizer, phrases, cache, beam_size, checkpoint):
    missing = sorted(set(phrases) - cache.keys(), key=len)
    for start in range(0, len(missing), 384):
        batch = missing[start:start + 384]
        tokens = [["__ar__", *sentence, "</s>"] for sentence in tokenizer.encode(batch, out_type=str)]
        results = translator.translate_batch(
            tokens, target_prefix=[["__en__"]] * len(tokens), beam_size=beam_size, max_batch_size=1800,
            batch_type="tokens", max_input_length=576, max_decoding_length=320, length_penalty=1.08,
        )
        for source, result in zip(batch, results):
            cache[source] = tokenizer.decode(result.hypotheses[0][1:]).strip()
        if checkpoint:
            temporary = checkpoint.with_suffix(".tmp")
            temporary.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            temporary.replace(checkpoint)
        print(f"  {min(start + len(batch), len(missing))}/{len(missing)} new phrases", flush=True)


def assemble(parts, spans, cache):
    result = []
    for part in parts:
        if not ARABIC.search(part):
            result.append(part)
            continue
        translated = template(part) or cache.get(part) or part
        if sorted(MARKER.findall(part)) != sorted(MARKER.findall(translated)):
            # Retain every graded literal if translation changes a marker.
            pieces = re.split(r"(\[X\d+\])", part)
            translated = " ".join(cache.get(piece.strip(), piece.strip()) for piece in pieces if piece.strip())
        result.append(translated)
    english = " ".join(result).strip()
    english = re.sub(r"\b(relative databases)\b", "relational databases", english, flags=re.IGNORECASE)
    english = re.sub(r"\bbasic and external keys\b", "primary and foreign keys", english, flags=re.IGNORECASE)
    return MARKER.sub(lambda match: spans[int(match[1]) - 101] if 0 <= int(match[1]) - 101 < len(spans) else match[0], english)


class InterfaceText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.strings = []
        self.ignored = set()

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "pre", "code", "textarea"}:
            self.ignored.add(tag)
        if not self.ignored:
            self.strings.extend(value for key, value in attrs if key in {"aria-label", "title", "placeholder", "alt"} and value)

    def handle_endtag(self, tag):
        self.ignored.discard(tag)

    def handle_data(self, data):
        if not self.ignored:
            self.strings.append(data)


def interface_sources():
    authored_files = ("index.html", "app.js", "angular-editor.js", "csharp-course.js", "learning-agent-ui.js", "lesson-data.js", "tutor-content.js")
    ui_labels = {normalize(line.split("|", 1)[0]) for line in Path("site-locale-en.js").read_text(encoding="utf-8").splitlines() if "|" in line}
    for file in authored_files:
        path = Path(file)
        if not path.exists():
            continue
        parser = InterfaceText()
        source = path.read_text(encoding="utf-8")
        if file.endswith(".html"):
            parser.feed(source)
        else:
            # Extract static labels and prose fragments. This dictionary is
            # only applied to site-owned display text, never to editor values.
            literals = re.finditer(r""""((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'""", source)
            for match in literals:
                value = match[1] if match[1] is not None else match[2]
                if not ARABIC.search(value):
                    continue
                value = value.replace(r"\'", "'").replace(r'\"', '"')
                if re.search(r"(?:^|<)(?:div|span|p|b|button|article|small|details|section|a|h[1-6])[\s>]", value):
                    parser.feed(value)
                else:
                    parser.strings.append(value)
        for text in parser.strings:
            clean = text.strip().strip("·").strip()
            if 4 <= len(clean) <= 520 and ARABIC.search(clean) and normalize(clean) not in ui_labels and not PROGRAM_LINE.match(clean):
                if not re.search(r"\\[nrt]|\$\{|^[\w.-]+\s*[={}]", clean):
                    yield clean


def write_pack(args, track, sources, lesson_count, translator, tokenizer, cache):
    print(f"{track}: {lesson_count} lessons, {len(sources)} display strings", flush=True)
    by_key = {key: text_parts(source) for key, source in sources.items()}
    prose = [part for parts, _ in by_key.values() for part in parts if ARABIC.search(part) and template(part) is None]
    translate_phrases(translator, tokenizer, prose, cache, args.beam_size, args.cache)
    fallback = [piece.strip() for part in set(prose) if sorted(MARKER.findall(part)) != sorted(MARKER.findall(cache[part]))
                for piece in re.split(r"\[X\d+\]", part) if ARABIC.search(piece)]
    translate_phrases(translator, tokenizer, fallback, cache, args.beam_size, args.cache)
    translated = {key: OVERRIDES.get(sources[key]) or assemble(parts, spans, cache) for key, (parts, spans) in sorted(by_key.items())}
    text = json.dumps({"version": 1, "lessons": lesson_count, "strings": translated}, ensure_ascii=False, separators=(",", ":"))
    destination = args.output / f"{track}.json"
    temporary = destination.with_suffix(".tmp")
    temporary.write_text(text + "\n", encoding="utf-8")
    temporary.replace(destination)
    print(f"{track}: wrote {len(translated)} translations ({len(text)} characters)", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path, help="M2M-100 CTranslate2 model directory")
    parser.add_argument("--output", type=Path, default=Path("public/i18n/en"))
    parser.add_argument("--tracks", nargs="+", choices=TRACKS, default=TRACKS)
    parser.add_argument("--interface-only", action="store_true", help="Generate display text defined in the application")
    parser.add_argument("--beam-size", type=int, choices=(1, 2), default=2)
    parser.add_argument("--cache", type=Path, help="Optional scratch checkpoint for the same model and beam size")
    args = parser.parse_args()
    tokenizer = spm.SentencePieceProcessor(model_file=str(args.model / "sentencepiece.bpe.model"))
    translator = ctranslate2.Translator(str(args.model), device="cpu", compute_type="int8", intra_threads=3, inter_threads=2)
    cache = json.loads(args.cache.read_text(encoding="utf-8")) if args.cache and args.cache.exists() else {}
    args.output.mkdir(parents=True, exist_ok=True)
    if args.interface_only:
        sources = {lesson_key(source): source for source in interface_sources()}
        write_pack(args, "interface", sources, 0, translator, tokenizer, cache)
        return
    for track in args.tracks:
        raw = json.loads(Path(f"public/{track}-lessons.json").read_text(encoding="utf-8"))
        sources = {}
        for source in collect(raw):
            key = lesson_key(source)
            if key in sources and normalize(sources[key]) != normalize(source):
                raise ValueError(f"A lesson key collides in {track}")
            sources.setdefault(key, source)
        write_pack(args, track, sources, len(raw["lessons"]), translator, tokenizer, cache)


if __name__ == "__main__":
    main()
