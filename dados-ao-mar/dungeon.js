/* Dados ao Mar — dungeon desenhada à caneta, sala por sala */
const DG = (() => {
  const C = 32;
  const DIRS = { N: [0, -1], S: [0, 1], L: [1, 0], O: [-1, 0] };
  const OPP = { N: 'S', S: 'N', L: 'O', O: 'L' };
  const DIR_NOME = { N: 'norte', S: 'sul', L: 'leste', O: 'oeste' };
  const TAB = {
    1: { kind: 'corredor', nome: 'Corredor', len: 5, wid: 1, portas: 2 },
    2: { kind: 'sala', nome: 'Sala pequena', len: 3, wid: 3, portas: 1 },
    3: { kind: 'sala', nome: 'Sala mediana', len: 4, wid: 4, portas: 2 },
    4: { kind: 'sala', nome: 'Sala comprida', len: 6, wid: 3, portas: 1 },
    5: { kind: 'corredor', nome: 'Corredor longo', len: 6, wid: 1, portas: 3 },
    6: { kind: 'sala', nome: 'Salão de pilares', len: 5, wid: 5, portas: 2, pilares: true },
  };

  function novo(alvo) {
    const m = { segs: {}, portas: {}, occ: {}, next: 1, nextDoor: 1, alvo, criadas: 0, tesouro: null, fresh: [] };
    const e = add(m, { kind: 'entrada', nome: 'Escadaria de entrada', x: 0, y: 0, w: 2, h: 3, dir: 'S' });
    for (let i = 0; i < 2; i++) m.occ[`${i},-1`] = -1;
    portas(m, e, 2, null);
    e.visitado = true;
    return m;
  }
  function add(m, p) {
    const s = Object.assign({ id: m.next++, portas: [], visitado: false, evento: null, pilares: false }, p);
    m.segs[s.id] = s;
    for (let i = s.x; i < s.x + s.w; i++) for (let j = s.y; j < s.y + s.h; j++) m.occ[`${i},${j}`] = s.id;
    m.fresh.push(s.id);
    return s;
  }
  function livre(m, x, y, w, h, pai) {
    for (let i = x - 1; i <= x + w; i++) for (let j = y - 1; j <= y + h; j++) {
      const id = m.occ[`${i},${j}`];
      if (id === undefined) continue;
      if ((i >= x && i < x + w && j >= y && j < y + h) || id !== pai) return false;
    }
    return true;
  }
  function encaixe(m, p, len, wid) {
    const [dx, dy] = DIRS[p.dir], ox = p.x + dx, oy = p.y + dy, hor = dx !== 0;
    const w = hor ? len : wid, h = hor ? wid : len, span = hor ? h : w;
    const offs = Array.from({ length: span }, (_, o) => o).sort((a, b) => Math.abs(a - (span - 1) / 2) - Math.abs(b - (span - 1) / 2) + (Math.random() - .5) * 1.5);
    for (const o of offs) {
      let x, y;
      if (p.dir === 'L') { x = ox; y = oy - o; } if (p.dir === 'O') { x = ox - w + 1; y = oy - o; }
      if (p.dir === 'S') { y = oy; x = ox - o; } if (p.dir === 'N') { y = oy - h + 1; x = ox - o; }
      if (livre(m, x, y, w, h, p.seg)) return { x, y, w, h };
    }
    return null;
  }
  function lado(p, segId) {
    if (p.seg === segId) return { x: p.x, y: p.y, dir: p.dir };
    const [dx, dy] = DIRS[p.dir];
    return { x: p.x + dx, y: p.y + dy, dir: OPP[p.dir] };
  }
  /* portas ainda fechadas que podem gerar sala */
  const abertas = m => Object.values(m.portas).filter(p => !p.to && p.estado !== 'bloqueada').length;
  /* salas que ainda faltam criar (contando a do tesouro) */
  const faltam = m => m.tesouro ? 0 : Math.max(0, m.alvo - m.criadas);
  function portas(m, s, n, entrada) {
    // nunca deixa existir mais portas fechadas do que salas que ainda faltam
    n = Math.min(n, Math.max(0, faltam(m) - abertas(m)));
    if (n <= 0) return 0;
    const exist = s.portas.map(id => lado(m.portas[id], s.id));
    const perto = (a, b) => a.dir === b.dir && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
    const cands = [];
    for (let i = s.x; i < s.x + s.w; i++) for (let j = s.y; j < s.y + s.h; j++) for (const dir of 'NSLO') {
      const [dx, dy] = DIRS[dir], nx = i + dx, ny = j + dy;
      if (nx >= s.x && nx < s.x + s.w && ny >= s.y && ny < s.y + s.h) continue;
      if (m.occ[`${nx},${ny}`] !== undefined || exist.some(e => perto(e, { x: i, y: j, dir }))) continue;
      let livres = 0;
      for (let k = 1; k <= 3; k++) for (let t = -1; t <= 1; t++) if (m.occ[`${i + dx * k + (dy ? t : 0)},${j + dy * k + (dx ? t : 0)}`] === undefined) livres++;
      let score = livres + Math.random() * 3;
      if (s.kind === 'corredor' && dir === s.dir) score += 12;
      if (entrada && dir === OPP[s.dir]) score -= 6;
      cands.push({ x: i, y: j, dir, score });
    }
    cands.sort((a, b) => b.score - a.score);
    const novas = [];
    for (const c of cands) { if (novas.length >= n) break; if ([...exist, ...novas].some(e => perto(e, c))) continue; novas.push(c); }
    for (const c of novas) { const p = { id: m.nextDoor++, seg: s.id, x: c.x, y: c.y, dir: c.dir, to: null, estado: 'nova' }; m.portas[p.id] = p; s.portas.push(p.id); }
    return novas.length;
  }

  /* abre uma porta: devolve { seg, novo } ou null se desabou */
  function abrir(m, portaId, rolar) {
    const p = m.portas[portaId];
    if (p.to) return { seg: m.segs[p.to], novo: false };
    const [dx, dy] = DIRS[p.dir];
    const viz = m.occ[`${p.x + dx},${p.y + dy}`];
    if (viz > 0) { p.to = viz; p.estado = 'aberta'; m.segs[viz].portas.push(p.id); return { seg: m.segs[viz], novo: false, atalho: true }; }
    if (!faltam(m)) { p.estado = 'bloqueada'; return null; } // limite de salas já atingido
    const tesouro = m.criadas + 1 >= m.alvo;
    const spec = tesouro ? { kind: 'tesouro', nome: 'Câmara do Tesouro', len: 5, wid: 5, portas: 0 } : TAB[rolar('Sala da dungeon')];
    let len = spec.len, wid = spec.wid, r = null;
    for (let t = 0; t < 8 && !r; t++) {
      r = encaixe(m, p, len, wid);
      if (!r) { if (len >= wid && len > 2) len--; else if (wid > 2 || (spec.kind === 'corredor' && wid > 1)) wid--; else if (len > 2) len--; else break; }
    }
    if (!r) { p.estado = 'bloqueada'; return null; }
    const s = add(m, { kind: spec.kind, nome: spec.nome, x: r.x, y: r.y, w: r.w, h: r.h, dir: p.dir, pilares: !!spec.pilares && Math.min(r.w, r.h) >= 4 });
    s.portas.push(p.id); p.to = s.id; p.estado = 'aberta';
    m.criadas++;
    if (tesouro) m.tesouro = s.id; else portas(m, s, spec.portas, p);
    return { seg: s, novo: true };
  }
  const semSaida = m => !Object.values(m.portas).some(p => !p.to && p.estado !== 'bloqueada');
  /* uma porta desabou e ainda faltam salas: tenta abrir uma porta nova em algum lugar já visitado */
  function repor(m) {
    if (!faltam(m) || abertas(m) >= faltam(m)) return false;
    const segs = Object.values(m.segs).filter(s => s.kind !== 'tesouro').sort(() => Math.random() - .5);
    for (const s of segs) if (portas(m, s, 1, null)) return s;
    return false;
  }
  /* saves antigos: fecha portas que passam do limite */
  function ajustar(m) {
    let sobra = abertas(m) - faltam(m);
    if (sobra <= 0) return;
    for (const p of Object.values(m.portas).reverse()) { if (sobra <= 0) break; if (!p.to && p.estado !== 'bloqueada') { p.estado = 'bloqueada'; sobra--; } }
  }
  function vizinhos(m, id) {
    return m.segs[id].portas.map(i => m.portas[i]).filter(p => p.to).map(p => p.seg === id ? p.to : p.seg);
  }
  function caminho(m, de, ate) {
    const prev = { [de]: null }, fila = [de];
    while (fila.length) { const a = fila.shift(); if (a == ate) break; for (const b of vizinhos(m, a)) if (!(b in prev)) { prev[b] = a; fila.push(b); } }
    if (!(ate in prev)) return null;
    const out = []; let x = ate; while (x != null) { out.unshift(+x); x = prev[x]; } return out;
  }
  function portasDe(m, id) { return m.segs[id].portas.map(i => ({ p: m.portas[i], l: lado(m.portas[i], id) })); }

  /* ---------- desenho ---------- */
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rough(x, y, w, h, seed, j = 1.3) {
    const r = rng(seed), pts = [];
    const ladoR = (x1, y1, x2, y2) => {
      const len = Math.hypot(x2 - x1, y2 - y1), k = Math.max(1, Math.round(len / (C * .7))), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      for (let i = 0; i < k; i++) { const t = i / k, o = (r() - .5) * j * (i ? 2 : .6); pts.push(`${(x1 + (x2 - x1) * t + nx * o).toFixed(1)},${(y1 + (y2 - y1) * t + ny * o).toFixed(1)}`); }
    };
    ladoR(x, y, x + w, y); ladoR(x + w, y, x + w, y + h); ladoR(x + w, y + h, x, y + h); ladoR(x, y + h, x, y);
    return 'M' + pts.join(' L') + ' Z';
  }
  function geoPorta(p) {
    const [dx, dy] = DIRS[p.dir];
    let x1, y1, x2, y2;
    if (dx === 1) { x1 = x2 = (p.x + 1) * C; y1 = p.y * C; y2 = y1 + C; }
    if (dx === -1) { x1 = x2 = p.x * C; y1 = p.y * C; y2 = y1 + C; }
    if (dy === 1) { y1 = y2 = (p.y + 1) * C; x1 = p.x * C; x2 = x1 + C; }
    if (dy === -1) { y1 = y2 = p.y * C; x1 = p.x * C; x2 = x1 + C; }
    return { mx: (x1 + x2) / 2, my: (y1 + y2) / 2, hor: dy !== 0 };
  }
  const ICON = {
    inimigo: (x, y) => `<g class="dg-ic" transform="translate(${x} ${y})"><path class="ink" d="M0 -9a8 8 0 0 0-8 8c0 3 1.5 4.5 3 5.2V8h10V4.2C6.5 3.5 8 2 8 -1a8 8 0 0 0-8-8z"/><circle class="paper" cx="-3" cy="-1" r="2.1"/><circle class="paper" cx="3" cy="-1" r="2.1"/></g>`,
    armadilha: (x, y) => `<g class="dg-ic" transform="translate(${x} ${y})"><path class="ink" d="M0 -9 L9 7 H-9Z"/><path class="paperl" d="M0 -3 v5 M0 4.5 v.5"/></g>`,
    tesouro: (x, y) => `<g class="dg-ic" transform="translate(${x} ${y})"><ellipse class="ink" cx="-2" cy="4" rx="7" ry="3"/><ellipse class="ink" cx="2" cy="-1" rx="7" ry="3"/></g>`,
    bau: (x, y, aberto) => aberto ? `<g class="dg-ic" transform="translate(${x} ${y})"><path class="line" d="M-9 -1h18v9h-18zM-9 -1 -7 -8h14l2 7"/></g>` : `<g class="dg-ic big" transform="translate(${x} ${y})"><path class="ink" d="M-10 -1h20v10h-20z"/><path class="ink" d="M-10 -1c0-4 4-7 10-7s10 3 10 7z"/><rect class="paper" x="-2" y="-1" width="4" height="5"/></g>`,
  };

  function render(m, atual, opts) {
    const fresh = new Set(m.fresh); m.fresh = [];
    let hatch = '', floor = '', walls = '', doors = '', marks = '';
    for (const s of Object.values(m.segs)) {
      const X = s.x * C, Y = s.y * C, W = s.w * C, Hh = s.h * C, f = fresh.has(s.id) ? ' fresh' : '', mg = C * .42;
      hatch += `<rect class="dg-hatch${f}" x="${X - mg}" y="${Y - mg}" width="${W + 2 * mg}" height="${Hh + 2 * mg}" rx="7"/>`;
      floor += `<rect class="dg-floor ${s.kind}${s.id === atual ? ' here' : ''}${f}${opts.livre && s.visitado && s.id !== atual ? ' go' : ''}" ${opts.livre && s.visitado ? `data-act="dsala" data-arg="${s.id}"` : ''} x="${X}" y="${Y}" width="${W}" height="${Hh}"/>`;
      let det = '';
      if (s.kind === 'entrada') for (let i = 1; i < s.h * 2; i++) det += `<line x1="${X + 3}" y1="${Y + Hh * i / (s.h * 2)}" x2="${X + W - 3}" y2="${Y + Hh * i / (s.h * 2)}"/>`;
      if (s.pilares) for (let i = 1; i < s.w; i += 2) for (let j = 1; j < s.h; j += 2) det += `<circle class="pilar" cx="${X + i * C}" cy="${Y + j * C}" r="${C * .2}"/>`;
      const dupla = s.kind === 'tesouro' ? `<path class="dg-wall" pathLength="1" d="${rough(X - 4, Y - 4, W + 8, Hh + 8, s.id * 7 + 1)}"/>` : '';
      walls += `<g class="dg-seg${f}">${dupla}<path class="dg-wall" pathLength="1" d="${rough(X, Y, W, Hh, s.id * 97 + 3)}"/><path class="dg-wall2" d="${rough(X, Y, W, Hh, s.id * 131 + 7, 2)}"/><g class="dg-det">${det}</g><text class="dg-label" x="${X + 4}" y="${Y + 12}">${s.kind === 'entrada' ? 'E' : s.id - 1}</text></g>`;
      const cx = X + W / 2, cy = Y + Hh / 2, ox = s.w > 1 ? C * .9 : 0, oy = s.w > 1 ? 0 : C * .9;
      if (s.id === m.tesouro) marks += ICON.bau(cx + ox, cy + oy, opts.tesouroAberto);
      else if (s.evento && ICON[s.evento]) marks += ICON[s.evento](cx + ox, cy + oy);
    }
    walls += `<g class="dg-saida"><path d="M${C} -6 v-24 m-7 8 l7 -8 l7 8"/><text x="${C}" y="-36">saída</text></g>`;
    for (const p of Object.values(m.portas)) {
      const g = geoPorta(p);
      const a = g.hor ? C * .62 : C * .26, b = g.hor ? C * .26 : C * .62, ea = g.hor ? C * .74 : C * .5, eb = g.hor ? C * .5 : C * .74;
      const minha = opts.livre && (p.seg === atual || p.to === atual) && p.estado !== 'bloqueada';
      const erase = `<rect class="erase" x="${g.mx - ea / 2}" y="${g.my - eb / 2}" width="${ea}" height="${eb}"/>`;
      let inner;
      if (p.estado === 'aberta') inner = erase + (g.hor ? `<path class="leaf" d="M${g.mx - a / 2} ${g.my} l${a * .35} ${-a * .45}"/>` : `<path class="leaf" d="M${g.mx} ${g.my - b / 2} l${b * .45} ${b * .35}"/>`);
      else if (p.estado === 'bloqueada') inner = erase + `<path class="rubble" d="M${g.mx - 7} ${g.my - 7} L${g.mx + 7} ${g.my + 7} M${g.mx + 7} ${g.my - 7} L${g.mx - 7} ${g.my + 7}"/>`;
      else inner = `<rect class="door" x="${g.mx - a / 2}" y="${g.my - b / 2}" width="${a}" height="${b}" rx="1.5"/>`;
      doors += `<g class="dg-porta${minha ? ' minha' : ''}" ${minha ? `data-act="dporta" data-arg="${p.id}"` : ''}><rect class="hit" x="${g.mx - C / 2}" y="${g.my - C / 2}" width="${C}" height="${C}"/>${minha && !p.to ? `<circle class="pulse" cx="${g.mx}" cy="${g.my}" r="14"/>` : ''}${inner}</g>`;
    }
    const s = m.segs[atual], hx = (s.x + s.w / 2) * C, hy = (s.y + s.h / 2) * C;
    const b = bounds(m);
    const luz = `<defs><radialGradient id="dgLuz" gradientUnits="userSpaceOnUse" cx="${hx}" cy="${hy}" r="${C * 7}"><stop offset="0" stop-color="#0d0b0a" stop-opacity="0"/><stop offset=".55" stop-color="#0d0b0a" stop-opacity="0"/><stop offset="1" stop-color="#0d0b0a" stop-opacity=".6"/></radialGradient></defs>`;
    const hero = `<g class="dg-hero" style="transform:translate(${hx}px,${hy}px)"><circle class="glow" r="${C * .9}"/><circle class="body" r="${C * .3}"/><path class="hat" d="M-11 -6 q11 -13 22 0 q-11 -5 -22 0z"/><path class="flame" d="M10 -22 C14 -16 14 -12 11 -9 C10 -12 9 -13 8 -14 C7 -12 5 -11 6 -9 C3 -12 5 -17 10 -22Z"/></g>`;
    return `${luz}<rect class="dg-paper" x="${b.x - 3000}" y="${b.y - 3000}" width="${b.w + 6000}" height="${b.h + 6000}"/><g>${hatch}</g><g>${floor}</g><g>${walls}</g><g>${doors}</g><g>${marks}</g><rect x="${b.x - 3000}" y="${b.y - 3000}" width="${b.w + 6000}" height="${b.h + 6000}" fill="url(#dgLuz)" pointer-events="none"/>${hero}`;
  }
  function bounds(m) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    Object.values(m.segs).forEach(s => { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y - 2); x1 = Math.max(x1, s.x + s.w); y1 = Math.max(y1, s.y + s.h); });
    return { x: x0 * C, y: y0 * C, w: (x1 - x0) * C, h: (y1 - y0) * C };
  }
  return { novo, abrir, semSaida, repor, ajustar, faltam, caminho, portasDe, render, bounds, DIR_NOME, C };
})();
