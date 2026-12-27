"""Builds dict/<language>.bin (gzipped JSON) from the @langle word-data packages (CC BY-SA 4.0).

Usage: python3 tools/make-words.py path/to/node_modules/@langle
Each file: {"forms": {form: base or [bases]}, "words": {base: [reading, [[kind, meaning], ...]]}}
"""
import glob, gzip, json, pathlib, sys

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'dict'

def load(pattern):
    merged = {}
    for name in sorted(glob.glob(str(src / pattern))):
        data = json.load(open(name, encoding='utf-8'))
        if isinstance(data, dict):
            merged.update(data)
    return merged

KIND = {'verb': 'v', 'noun': 'n', 'adjective': 'a', 'adverb': 'r', 'proper noun': 'p'}

for lang in ['ar', 'es', 'fr', 'pt', 'de', 'ko', 'zh', 'en']:
    meanings = load(f'{lang}-en/dict-*.json')
    lemmas = load(f'{lang}/lemmas/dict-*.json') or load(f'{lang}/lemmas.json')
    readings = load(f'{lang}/vocalized.json')
    if lang == 'zh':
        entries = load('zh/entries/dict-*.json')
        readings = {w: e[1][:1] for w, e in entries.items() if isinstance(e, list)}
        lemmas = {old: w for w, e in entries.items() if isinstance(e, list) for old in e[0]}
        # The full list is mostly names and rare terms: keep what people use.
        common = set(json.load(open(src / 'zh/freq.json', encoding='utf-8'))[:70000])
        meanings = {w: m for w, m in meanings.items() if w in common or len(w) == 1}
    words = {}
    for word, senses in meanings.items():
        kept = []
        for sense in senses:
            if len(sense) > 2 and sense[2] == 'name':
                continue
            text = sense[1].strip().rstrip('.')
            if lang == 'zh' and ': ' in text[:24]:
                text = text.split(': ', 1)[1]
            if text.startswith(('see ', 'alternative ', 'misspelling')) and kept:
                continue
            kept.append([KIND.get(sense[0], 'x'), text if len(text) <= 90 else text[:88].rsplit(' ', 1)[0] + '…'])
            if len(kept) == 4:
                break
        if kept:
            reading = readings.get(word, '')
            if isinstance(reading, list):
                reading = reading[0] if reading else ''
            words[word] = [str(reading).split('، ')[0].split(', ')[0], kept]
    forms = {}
    for form, bases in lemmas.items():
        bases = bases if isinstance(bases, list) else [bases]
        if lang != 'en':
            bases = [b for b in bases if b in words]
        bases = [b for b in bases if b != form][:4]
        if bases:
            forms[form] = bases[0] if len(bases) == 1 else bases
    data = json.dumps({'forms': forms, 'words': words}, ensure_ascii=False, separators=(',', ':')).encode()
    packed = gzip.compress(data, 9, mtime=0)
    (out / f'{lang}.bin').write_bytes(packed)
    print(lang, len(forms), 'forms', len(words), 'words', round(len(data) / 1e6, 1), 'MB', round(len(packed) / 1e6, 2), 'MB packed')
