// "How far have you read?": the chapters of a title as books on a shelf. Slide along it, and everything up to there is read.
import { $, el } from './ui.js';
import { markOf, numberOf } from './shelves.js';

const volumeOf = (chapter) => { const m = (chapter.title || '').match(/\b(?:vol(?:ume)?|v)\.?\s*(\d+)/i) || (chapter.title || '').match(/(\d+)\s*[巻卷권]/); return m ? Number(m[1]) : null; };

/** Chapters in groups: by volume when the source says which, by tens when it does not. */
export function shelfFrom(list) {
  const known = list.filter((c) => volumeOf(c) !== null).length > list.length * 0.6;
  const groups = [];
  list.forEach((c, i) => {
    const volume = known ? volumeOf(c) ?? groups.at(-1)?.volume ?? 0 : Math.floor(i / 10);
    if (!groups.length || groups.at(-1).volume !== volume) groups.push({ volume, known, from: i, to: i });
    groups.at(-1).to = i;
  });
  return groups;
}
const short = (chapter, i) => String(numberOf(chapter) ?? i + 1);

/** `list` goes from first to last. `save(count)` is told how many are read. */
export function openFar({ list, read, latest = '', save }) {
  const groups = shelfFrom(list);
  let count = Math.max(0, list.findLastIndex((c) => read[markOf(c)]) + 1);
  const was = count;
  const spines = groups.map((g) => {
    const b = el('button', { type: 'button', className: `spine tint-${g.volume % 5}` }, el('b', { textContent: g.known ? g.volume || '·' : `${short(list[g.from], g.from)}` }), el('small', { textContent: g.from === g.to ? short(list[g.to], g.to) : `${short(list[g.from], g.from)}–${short(list[g.to], g.to)}` }));
    b.setAttribute('aria-label', `${g.known ? `Volume ${g.volume}, chapters` : 'Chapters'} ${short(list[g.from], g.from)} to ${short(list[g.to], g.to)}`);
    b.onclick = () => set(count === g.to + 1 ? g.from : g.to + 1);
    return b;
  });
  const draw = (follow = true) => {
    const chapter = list[count - 1];
    const group = groups.find((g) => count - 1 >= g.from && count - 1 <= g.to);
    $('far-number').textContent = chapter ? short(chapter, count - 1) : '0';
    $('far-where').textContent = !chapter ? 'Not started' : count === list.length ? 'All of it' : group.known && group.volume ? `${count - 1 === group.to ? 'End of volume' : 'In volume'} ${group.volume}` : `${list.length - count} still to read`;
    $('far-slide').value = count;
    $('far-slide').setAttribute('aria-valuetext', chapter ? chapter.title : 'Not started');
    spines.forEach((s, i) => { s.classList.toggle('read', count > groups[i].to); s.classList.toggle('part', groups[i] === group && count <= groups[i].to); });
    if (follow && group) { const s = spines[groups.indexOf(group)]; $('far-shelf').scrollTo({ left: s.offsetLeft - $('far-shelf').clientWidth / 2 + s.offsetWidth / 2, behavior: follow === 'now' ? 'auto' : 'smooth' }); }
    $('far-less').disabled = !count;
    $('far-extra').disabled = count === list.length;
    $('far-go').textContent = count > was || !was ? `Mark ${count} read` : count === was ? 'Nothing changed' : count ? `Go back to ${short(list[count - 1], count - 1)}` : 'Mark all unread';
    $('far-go').disabled = count === was;
  };
  const set = (n, follow) => { count = Math.min(list.length, Math.max(0, n)); draw(follow); };
  $('far-shelf').replaceChildren(...spines);
  $('far-slide').max = list.length;
  $('far-slide').oninput = () => set(Number($('far-slide').value));
  $('far-less').onclick = () => set(count - 1);
  $('far-extra').onclick = () => set(count + 1);
  $('far-none').onclick = () => set(0);
  $('far-all').textContent = `All ${list.length}`;
  $('far-all').onclick = () => set(list.length);
  $('far-note').textContent = latest;
  $('far-go').onclick = async () => { $('far-go').disabled = true; await save(count); $('far-sheet').close(); };
  $('far-sheet').showModal();
  draw('now');
}
