"""Builds dict/ja.bin (gzipped JSON) from the npm packages @langle/ja and @langle/ja-en (CC BY-SA 4.0).

Usage: python3 tools/make-dict.py path/to/node_modules/@langle
"""
import glob, gzip, json, pathlib, sys

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'dict'

def load(pattern):
    merged = {}
    for name in sorted(glob.glob(str(src / pattern))):
        merged.update(json.load(open(name, encoding='utf-8')))
    return merged

entries, meanings, spellings = load('ja/entries/*.json'), load('ja-en/dict-*.json'), load('ja/spellings/*.json')
rows, place = [], {}
for head, entry in entries.items():
    if not isinstance(entry, list) or not isinstance(meanings.get(head), list):
        continue
    senses = [s for s in meanings[head] if len(s) < 3 or s[2] != 'name'][:3]
    if not senses:
        continue
    place[head] = len(rows)
    # [headword, reading, parts of speech, meanings, other spellings]
    rows.append([head, entry[2][0] if entry[2] else '', ' '.join(entry[3]), [s[1][:140] for s in senses], entry[0][:6]])
# Kana and rare spellings, best match first
links = {k: [place[h] for h in v if isinstance(h, str) and h in place][:5] for k, v in spellings.items() if isinstance(v, list)}
links = {k: v for k, v in links.items() if v and v != [place.get(k)]}

data = json.dumps({'rows': rows, 'links': links}, ensure_ascii=False, separators=(',', ':')).encode()
(out / 'ja.bin').write_bytes(gzip.compress(data, 9, mtime=0))
print(len(rows), 'entries', len(links), 'links')
