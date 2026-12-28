"""Builds dict/en-defs.bin: short English definitions, for people learning English.

Usage: python3 tools/make-english.py path/to/wordnet/dict   (WordNet 3.1, Princeton University; its license is in dict/WordNet-LICENSE.txt)
Kept: words in dict/spell.bin and dict/common.bin, each with its commonest senses first.
"""
import collections, gzip, json, pathlib, re, sys
here, src = pathlib.Path(__file__).resolve().parent.parent / 'dict', pathlib.Path(sys.argv[1])
known = {w.lower() for w in json.loads(gzip.open(here / 'spell.bin').read()) + json.loads(gzip.open(here / 'common.bin').read())['en']}
LETTER = {'1': ('n', 'noun'), '2': ('v', 'verb'), '3': ('a', 'adj'), '4': ('r', 'adv'), '5': ('a', 'adj')}
gloss = {}
for _, name in set(LETTER.values()):
    for line in open(src / f'data.{name}', encoding='latin-1'):
        if line.startswith('  ') or '|' not in line: continue
        offset = line[:8]; text = line.split('|', 1)[1].strip()
        text = re.split(r';\s*"|\s*"', text)[0].strip(' ;:')
        gloss[(name, offset)] = text
senses = collections.defaultdict(list)
for line in open(src / 'index.sense', encoding='latin-1'):
    key, offset, number, count = line.split()
    word, rest = key.split('%'); kind, name = LETTER[rest[0]]
    if '_' in word or word.replace("'", '’') not in known and word not in known: continue
    senses[word].append((-int(count), int(number), 'nvar'.index(kind), kind, gloss.get((name, offset), '')))
words = {}
for word, list_ in senses.items():
    kept = []
    for _, _, _, kind, text in sorted(list_):
        if not text or any(text == t for _, t in kept): continue
        kept.append([kind, text if len(text) <= 120 else text[:118].rsplit(' ', 1)[0] + '…'])
        if len(kept) == 4: break
    if kept: words[word] = ['', kept]
data = json.dumps({'forms': {}, 'words': words}, ensure_ascii=False, separators=(',', ':')).encode()
packed = gzip.compress(data, 9, mtime=0); (here / 'en-defs.bin').write_bytes(packed)
print(len(words), 'words', round(len(packed) / 1e6, 2), 'MB')
