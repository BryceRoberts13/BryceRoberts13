// Draws the pictures in the profile README. Run: node art/build.mjs
// ascii.ts is copied from the website, where the same objects are carved live.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { draw, O, TILT } from './ascii.ts';

const here = new URL('.', import.meta.url);
const font = (f) => readFileSync(new URL(`fonts/${f}.woff2`, here)).toString('base64');
const { abs, max, min, hypot, sin, cos, PI, round, floor } = Math;

const themes = {
  dark: { bg: '#15130f', ink: '#efe8d9', soft: '#a79d89', line: '#38332a', wood: '#dfb56b', code: '#98be8d', film: '#8fb0d1' },
  light: { bg: '#e9e7df', ink: '#1c1a15', soft: '#645d4f', line: '#c6c1b3', wood: '#80560c', code: '#33652a', film: '#2b5682' },
};
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---- objects that only exist here: each returns [main surface, accent surface] ---- */
const box = (x, y, z, a, b, c, r = 0) => { const p = abs(x) - a + r, q = abs(y) - b + r, s = abs(z) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
const seg = (x, y, z, a, b, r) => { const p = b[0] - a[0], q = b[1] - a[1], h = max(0, min(1, ((x - a[0]) * p + (y - a[1]) * q) / (p * p + q * q))); return hypot(x - a[0] - p * h, y - a[1] - q * h, z) - r; };
const PAIRS = [[0, 11], [1, 6], [2, 3], [4, 5], [7, 10], [8, 9]];
const DOTS = Array.from({ length: 12 }, (_, i) => [0.92 * sin(((i + 0.5) * PI) / 6), 0.92 * cos(((i + 0.5) * PI) / 6)]);
const two = {
  calendar(x, y, z) {
    const i = max(-1.5, min(1.5, round(x / 0.4 - 0.5) + 0.5)), j = max(-1, min(1, round((y + 0.2) / 0.4)));
    const day = box(x - i * 0.4, y + 0.2 - j * 0.4, abs(z) - 0.13, 0.14, 0.14, 0.09, 0.03), on = i === 0.5 && j === 0;
    const pins = max(hypot(abs(x) - 0.45, y - 0.86) - 0.1, abs(z) - 0.2);
    const page = box(x, y, z, 0.92, 0.84, 0.1, 0.05), head = box(x, y - 0.63, z, 0.92, 0.2, 0.17, 0.05);
    return [min(page, on ? 9 : day), min(head, pins, on ? day : 9)];
  },
  folder(x, y, z) {
    const body = box(x, y + 0.08, z, 0.95, 0.62, 0.16, 0.06), tab = box(x + 0.52, y - 0.56, z, 0.4, 0.16, 0.12, 0.06);
    const u = x + 0.03, v = y + 0.08, play = max(-u - 0.22, u * 0.5 + abs(v) * 0.866 - 0.17, abs(z) - 0.27);
    return [min(body, tab), play];
  },
  hourglass(x, y, z) {
    const r = hypot(x, z), a = abs(y), glass = max((r - (0.09 + 0.5 * min(1, a / 0.8) ** 0.8)) * 0.7, a - 0.8);
    const cap = max(r - 0.72, abs(a - 0.88) - 0.09), posts = max(min(hypot(abs(x) - 0.6, z), hypot(x, abs(z) - 0.6)) - 0.05, a - 0.86);
    const sand = (y > -0.8 && y < -0.36) || (y > 0.05 && y < 0.42);
    return [min(cap, posts, sand ? 9 : glass), sand ? glass : 9];
  },
  matching(x, y, z) {
    let chords = 9, dots = 9;
    for (const [a, b] of PAIRS) chords = min(chords, seg(x, y, z, DOTS[a], DOTS[b], 0.05));
    for (const p of DOTS) dots = min(dots, hypot(x - p[0], y - p[1], z) - 0.13);
    return [dots, chords];
  },
};

/* ---- frames of text to svg ---- */
const n1 = (v) => +v.toFixed(1);
function glyphs(layers, size) {
  return layers.map((layer, k) => {
    // long gaps split a row into separate runs, so the files stay small
    const rows = layer.split('\n').flatMap((row, j) =>
      [...row.matchAll(/\S+(?: {1,6}\S+)*/g)].map((m) => `<text x="${n1(m.index * size * 0.6)}" y="${n1((j + 0.8) * size)}">${esc(m[0])}</text>`));
    return rows.length ? `<g class="r${k}">${rows.join('')}</g>` : '';
  }).join('');
}
/* Every frame is in the file; css shows one at a time. `still` is the one for reduced motion. */
function film(frames, fps, still) {
  const n = frames.length;
  const css = `.f{visibility:hidden;animation:f ${n / fps}s step-end infinite}.k{visibility:visible}@keyframes f{0%{visibility:visible}${(100 / n).toFixed(4)}%,100%{visibility:hidden}}@media(prefers-reduced-motion:reduce){.f{animation:none}}`;
  const body = frames.map((g, i) => `<g class="f${i === still ? ' k' : ''}" style="animation-delay:${((i - n) / fps).toFixed(3)}s">${g}</g>`).join('\n');
  return { css, body };
}
function svg(w, h, c, label, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">
<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${font('garamond')})}@font-face{font-family:P;src:url(data:font/woff2;base64,${font('plexmono')})}
text{white-space:pre;font-family:P,ui-monospace,Menlo,Consolas,monospace}.s{font-family:G,Garamond,Georgia,serif}.ink{fill:${c.ink}}.soft{fill:${c.soft}}.code{fill:${c.code}}.wood{fill:${c.wood}}${css}</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="8" fill="${c.bg}" stroke="${c.line}"/>
${body}
</svg>
`;
}

/* ---- banner ---- */
const carvings = [
  { shape: 'whale', cmd: 'carve whale', topic: 'film', block: [1.3, 0.62, 0.8], deep: 0.75, yaw: -0.35 },
  { shape: 'cage', cmd: 'carve ball-in-cage', topic: 'wood', block: [0.5, 1.15, 0.5], deep: 0.42, yaw: 0.3 },
  { shape: 'lobbying', cmd: 'carve network', topic: 'code', block: [1, 1.02, 0.72], deep: 0.6, yaw: 0.1 },
];
const fit = ([a, b, c]) => max(hypot(a, c) / 1.02, b * 0.95 + hypot(a, c) * 0.36) * 1.03;

function banner(name, c) {
  const W = 846, H = 400, C = 76, R = 43, size = 8.4, fps = 10, CUT = 58, HOLD = 34, END = 1400;
  const ax = W - C * size * 0.6 - 22, frames = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const o of carvings) {
    let chips = [];
    for (let i = 0; i < CUT + HOLD; i++) {
      const p = min(1, i / CUT), done = p >= 1, at = new Map();
      if (!done && i > 3) for (let q = 0; q < 2; q++) chips.push({ x: C * (0.3 + rnd() * 0.4), y: R * (0.35 + rnd() * 0.3), v: 0, h: (rnd() - 0.5) * 16, c: ",'~`-"[floor(rnd() * 5)] });
      for (const s of chips) if (s.y < R - 1.2) { s.v += 4.6; s.y = min(R - 1, s.y + s.v / fps); s.x += s.h / fps; }
      chips = chips.filter((s) => s.x > 0 && s.x < C).slice(-90);
      chips.forEach((s) => at.set(floor(s.y) * C + floor(s.x), s.c));
      const art = draw(O[o.shape], C, R, o.yaw + i * 0.05, TILT[o.shape] ?? 0.36, fit(o.block), name === 'light', done ? 0 : o.deep * (1 - p) ** 2.1 + 0.004, done ? null : o.block, at);
      const typed = o.cmd.slice(0, 2 * i + 2), cursor = typed === o.cmd && floor(i / 5) % 2 ? '' : '_';
      frames.push(
        `<g class="${o.topic}" transform="translate(${n1(ax)} 14)" font-size="${size}">${glyphs(art, size)}</g>` +
        `<text x="72" y="318" font-size="15" class="ink">${typed}<tspan class="wood">${cursor}</tspan></text>` +
        `<text x="36" y="342" font-size="12.5" class="soft">frame ${String(round(p * END)).padStart(4, '0')} of ${END}</text>`,
      );
    }
  }
  // open partway through the first carving, so the first thing seen isn't a plain block
  const lead = 30, f = film([...frames.slice(lead), ...frames.slice(0, lead)], fps, CUT - lead + 6);
  const tint = carvings.map(({ topic: t }) => `.${t} .r0{fill:${mix(c.wood, c.bg, 0.72)}}.${t} .r2{fill:${c[t]}}`).join('');
  const prompt = (y, t = '') => `<text x="36" y="${y}" font-size="15" class="soft"><tspan class="code">~</tspan> $ ${t}</text>`;
  return svg(W, H, c, 'Bryce Roberts. MIT student building things from wood, leather and code.', `.r1{fill:${c.ink}}${tint}${f.css}`,
    `${f.body}
${prompt(98, 'whoami')}
<text x="33" y="166" font-size="66" letter-spacing="-1.6" class="s ink">Bryce Roberts</text>
<text x="36" y="212" font-size="23" class="s ink">MIT student building things</text>
<text x="36" y="241" font-size="23" class="s ink">from wood, leather and code.</text>
${prompt(318)}`);
}

/* ---- cards ---- */
const cards = [
  { file: 'calendar', title: 'Calendar templates', text: ['Search and fill event templates', 'inside Google Calendar.'], topic: 'code', tilt: 0.25, zoom: 1.2 },
  { file: 'folder', title: 'Playlist folders', text: ['Sort YouTube playlists into', 'folders, with fuzzy search.'], topic: 'code', tilt: 0.25, zoom: 1.15 },
  { file: 'hourglass', title: 'Site time limits', text: ['Daily limits on sites, then a', 'redirect when time is up.'], topic: 'code', tilt: 0.3, zoom: 1.25 },
  { file: 'lobbying', title: 'Lobbying a network', text: ['Who should a lobbyist talk to', 'first? A paper and code.'], topic: 'code', tilt: 0.36, zoom: 1.2 },
  { file: 'matching', title: 'Non-crossing matchings', text: ['Generate and draw every way to', 'pair points without crossing.'], topic: 'code', tilt: 0.2, zoom: 1.2 },
  { file: 'whale', title: 'Carving films', text: ['Stop-motion, each film carved', 'from one block of wood.'], topic: 'film', tilt: 0.3, zoom: 1.08 },
];
/* draw() only knows its own objects' accents, so draw the shape whole and once more without the accent. */
function split(f, ...view) {
  const flat = (map) => { const [a, b, c] = draw(map, ...view); return [...a].map((ch, i) => (ch !== ' ' ? ch : b[i] !== ' ' ? b[i] : c[i])); };
  const whole = flat((...p) => min(...f(...p)) * 0.85), mask = accent(f, ...view);
  return ['', whole.map((ch, i) => (mask[i] ? ' ' : ch)).join(''), whole.map((ch, i) => (ch === '\n' || mask[i] ? ch : ' ')).join('')];
}
/* Same camera as draw(). True where the accent surface is in front; false at line ends. */
function accent(f, C, R, yaw, pitch, zoom) {
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), r = [cy, 0, -sy], u = [-sy * sp, cp, -cy * sp], d = [-sy * cp, -sp, -cy * cp], out = [];
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      const v = (-(j + 0.5 - R / 2) / (R / 2)) * zoom, h = (((i + 0.5 - C / 2) * 0.6) / (R / 2)) * zoom;
      let t = 1, hit = false;
      for (let q = 0; q < 56 && t < 5; q++) {
        const [a, b] = f(...[0, 1, 2].map((k) => r[k] * h + u[k] * v + d[k] * (t - 3))), m = min(a, b) * 0.85;
        if (m < 0.012) { hit = b < a; break; }
        t += max(m * 0.8, 0.012);
      }
      out.push(hit);
    }
    out.push(false);
  }
  return out;
}
function card(o, name, c) {
  const W = 274, H = 272, C = 50, R = 27, size = 6.4, n = 64, light = name === 'light';
  const f = film(Array.from({ length: n }, (_, i) => {
    const view = [C, R, 0.45 + (i * 2 * PI) / n, o.tilt, o.zoom, light];
    return glyphs(two[o.file] ? split(two[o.file], ...view) : draw(O[o.file], ...view), size);
  }), 10, 0);
  return svg(W, H, c, `${o.title}. ${o.text.join(' ')}`, `.r1{fill:${c.ink}}.r2{fill:${c[o.topic]}}${f.css}`,
    `<g transform="translate(${n1((W - C * size * 0.6) / 2)} 12)" font-size="${size}">${f.body}</g>
<text x="18" y="212" font-size="22" class="s ink">${o.title}</text>
<text x="18" y="233" font-size="12.5" class="soft">${o.text[0]}</text>
<text x="18" y="250" font-size="12.5" class="soft">${o.text[1]}</text>`);
}

mkdirSync(new URL('out/', here), { recursive: true });
for (const [name, c] of Object.entries(themes)) {
  const save = (f, s) => { writeFileSync(new URL(`out/${f}-${name}.svg`, here), s); console.log(f, name, round(s.length / 1024) + ' KB'); };
  save('banner', banner(name, c));
  for (const o of cards) save(o.file, card(o, name, c));
}
