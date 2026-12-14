/* Vila de Papel — jogo solo de rolar e desenhar */
{
const N = 10, C = 44, M = 6;                 // tamanho da folha, célula e margem (unidades do SVG)
const CHAVE = 'vila-de-papel-v1', CHAVE_REC = 'vila-de-papel-recorde', CHAVE_SOM = 'vila-de-papel-som';
const TURNOS = 5, ESTACOES = ['Primavera', 'Verão', 'Outono', 'Inverno'];

const TIPOS = {
  casa: { nome: 'Casa', cor: '#f4c7b8', tinta: '#9a3b2a', regra: '1 ponto; +1 se encostar numa praça; +1 se encostar num poço.' },
  fazenda: { nome: 'Fazenda', cor: '#cfe5b0', tinta: '#4c7a2a', regra: '1 ponto; +2 se encostar no rio; +1 se encostar num poço.' },
  oficina: { nome: 'Oficina', cor: '#d9d5cc', tinta: '#4a4a52', regra: '2 pontos; 0 se encostar numa casa (barulho).' },
  praca: { nome: 'Praça', cor: '#f6e3a1', tinta: '#9a7a12', regra: '1 ponto por tipo diferente de construção encostado nela.' },
  poco: { nome: 'Poço', cor: '#bfe0f0', tinta: '#2c6f95', regra: '1 ponto; valoriza casas e fazendas encostadas.' },
  torre: { nome: 'Torre', cor: '#cdc6e2', tinta: '#3e3470', regra: '1 ponto; protege os quadrados em volta de enchentes e pragas.' },
};
const FACE_TIPO = [null, 'casa', 'fazenda', 'oficina', 'praca', 'poco', 'torre'];
const FORMAS = {
  1: { nome: 'Ponto', c: [[0, 0]] },
  2: { nome: 'Dupla', c: [[0, 0], [1, 0]] },
  3: { nome: 'Trio reto', c: [[0, 0], [1, 0], [2, 0]] },
  4: { nome: 'Trio em L', c: [[0, 0], [0, 1], [1, 1]] },
  5: { nome: 'Bloco', c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  6: { nome: 'Tê', c: [[0, 0], [1, 0], [2, 0], [1, 1]] },
};
const VIZ4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d6 = () => 1 + Math.floor(Math.random() * 6);
const embaralha = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dentro = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

let S = null;
const UI = { rot: 0, flip: false, pos: null, modo: 'peca', fresca: null, rolou: false, modal: null, card: null };

/* ---------- sons sintetizados ---------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === 'mudo'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, d, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); }
  function ruido(d, v = .15, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + d + .02); }
  const S2 = {
    dados: () => [0, 1, 2, 3, 4].forEach(i => ruido(.05, .18, 900 + i * 200, 'bandpass', i * .07)),
    caneta: () => { ruido(.5, .06, 3500, 'highpass'); ruido(.3, .05, 2800, 'highpass', .45); },
    selo: () => tom(660, .15, 'square', .05),
    evento: () => { tom(523, .2); tom(392, .3, 'triangle', .1, .18); },
    ruim: () => tom(220, .35, 'triangle', .12, 0, 130),
    fim: () => [523, 659, 784, 1046].forEach((f, i) => tom(f, .3, 'triangle', .12, i * .14)),
    clique: () => tom(900, .04, 'triangle', .03),
  };
  return { tocar: n => { if (!mudo && S2[n]) try { S2[n](); } catch (e) { } }, mudo: () => mudo, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? 'mudo' : 'som'); } catch (e) { } if (!mudo) S2.clique(); } };
})();

/* ---------- peças ---------- */
function transformar(c, rot, flip) {
  let p = c.map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 0; i < rot; i++) p = p.map(([x, y]) => [-y, x]);
  const mx = Math.min(...p.map(q => q[0])), my = Math.min(...p.map(q => q[1]));
  return p.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const formaAtual = () => transformar(FORMAS[S.dados.forma].c, UI.rot, UI.flip);
const tipoAtual = () => FACE_TIPO[S.dados.tipo];
/* a primeira célula da forma fica sob o cursor */
function celulasEm(forma, pos) { const [ax, ay] = forma[0]; return forma.map(([x, y]) => [pos.x + x - ax, pos.y + y - ay]); }
const ehConstrucao = v => v && TIPOS[v.t];
function valida(cels) {
  if (!cels.every(([x, y]) => dentro(x, y) && !S.grade[y][x])) return false;
  return cels.some(([x, y]) => VIZ4.some(([dx, dy]) => { const a = x + dx, b = y + dy; return dentro(a, b) && S.grade[b][a] && (S.grade[b][a].t === 'rio' || ehConstrucao(S.grade[b][a])); }));
}
function existeJogada() {
  const base = FORMAS[S.dados.forma].c;
  for (let r = 0; r < 4; r++) for (const f of [false, true]) {
    const forma = transformar(base, r, f);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (valida(celulasEm(forma, { x, y }))) return true;
  }
  return false;
}
function podeRuina(x, y) {
  if (!dentro(x, y) || S.grade[y][x]) return false;
  const temAlgo = S.grade.some(l => l.some(ehConstrucao));
  if (!temAlgo) return true;
  return VIZ4.some(([dx, dy]) => { const a = x + dx, b = y + dy; return dentro(a, b) && S.grade[b][a] && S.grade[b][a].t !== 'perdido'; });
}

/* ---------- jogo ---------- */
function novoRio(grade) {
  let x = 2 + Math.floor(Math.random() * 6);
  for (let y = 0; y < N; y++) {
    grade[y][x] = { t: 'rio' };
    if (y < N - 1 && Math.random() < .5) {
      const nx = Math.max(1, Math.min(N - 2, x + (Math.random() < .5 ? -1 : 1)));
      if (nx !== x) { x = nx; grade[y][x] = { t: 'rio' }; }
    }
  }
}
function novoJogo() {
  const grade = Array.from({ length: N }, () => Array(N).fill(null));
  novoRio(grade);
  S = { grade, pecas: [], prox: 1, estacao: 0, turno: 1, selos: 3, dados: null, coringaUsado: false, bonus: [], meta: null, tiposEstacao: [], coringaEstacao: false, fim: null, iniciado: Date.now() };
  UI.modal = null; UI.modo = 'peca'; UI.rot = 0; UI.flip = false; UI.pos = null;
  iniciarEstacao();
  rolar();
}
function rolar() {
  S.dados = { forma: d6(), tipo: d6(), coringa: d6() };
  S.coringaUsado = false; UI.rot = 0; UI.flip = false; UI.modo = 'peca'; UI.rolou = true;
  SOM.tocar('dados');
}
function usarCoringa(qual) {
  if (S.coringaUsado || S.selos < 1 || S.fim) return;
  S.dados[qual] = S.dados.coringa; S.coringaUsado = true; S.coringaEstacao = true; S.selos--;
  UI.rot = 0; UI.flip = false; SOM.tocar('selo');
}
function desenhar(pos) {
  const cels = celulasEm(formaAtual(), pos);
  if (!valida(cels)) { SOM.tocar('ruim'); return; }
  const id = S.prox++, t = tipoAtual();
  cels.forEach(([x, y]) => { S.grade[y][x] = { t, p: id }; });
  S.pecas.push({ id, t, cels });
  S.tiposEstacao.push(t);
  UI.fresca = id; UI.pos = null;
  SOM.tocar('caneta');
  avancar();
}
function ruina(pos) {
  if (!podeRuina(pos.x, pos.y)) { SOM.tocar('ruim'); return; }
  S.grade[pos.y][pos.x] = { t: 'ruina' };
  SOM.tocar('ruim');
  UI.pos = null;
  avancar();
}
function avancar() {
  S.turno++;
  if (S.turno > TURNOS) fimEstacao(); else rolar();
}
function protegido(x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (dentro(a, b) && S.grade[b][a] && S.grade[b][a].t === 'torre') return true; }
  return false;
}
const celulas = filtro => { const r = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (filtro(S.grade[y][x], x, y)) r.push([x, y]); return r; };
const vizinhoDe = (x, y, t) => VIZ4.some(([dx, dy]) => { const a = x + dx, b = y + dy; return dentro(a, b) && S.grade[b][a] && S.grade[b][a].t === t; });

const METAS = [
  { txt: 'Construa uma praça nesta estação.', pts: 5, ok: () => S.tiposEstacao.includes('praca') },
  { txt: 'Construa duas fazendas nesta estação.', pts: 5, ok: () => S.tiposEstacao.filter(t => t === 'fazenda').length >= 2 },
  { txt: 'Não use o coringa nesta estação.', pts: 4, ok: () => !S.coringaEstacao },
  { txt: 'Construa uma torre nesta estação.', pts: 5, ok: () => S.tiposEstacao.includes('torre') },
  { txt: 'Construa três tipos diferentes nesta estação.', pts: 4, ok: () => new Set(S.tiposEstacao).size >= 3 },
];
const EVENTOS = {
  1: { id: 'enchente', titulo: 'Enchente!', txt: 'As chuvas fazem o rio transbordar.' },
  2: { id: 'praga', titulo: 'Praga nas lavouras', txt: 'Gafanhotos atacam as fazendas.' },
  3: { id: 'feira', titulo: 'Dia de feira', txt: 'Mercadores chegam: cada oficina rende 1 ponto agora.' },
  4: { id: 'rei', titulo: 'Visita do rei', txt: 'O rei vai passar pela vila e quer ver algo especial.' },
  5: { id: 'colheita', titulo: 'Colheita farta', txt: 'Cada fazenda rende 1 ponto agora.' },
  6: { id: 'calmaria', titulo: 'Tempo bom', txt: 'Nada de especial nesta estação.' },
};
function iniciarEstacao(antes = []) {
  S.turno = 1; S.tiposEstacao = []; S.coringaEstacao = false; S.meta = null;
  const nome = ESTACOES[S.estacao];
  if (S.estacao === 0) { mostrarCard({ cena: 'primavera', titulo: 'Primavera', txt: 'Desenhe a primeira construção encostada no rio. Depois, cada nova construção precisa encostar no rio ou em algo já construído.', linhas: [] }); return; }
  const ev = EVENTOS[d6()], linhas = [...antes];
  if (ev.id === 'enchente') {
    const alvo = embaralha(celulas((v, x, y) => ehConstrucao(v) && vizinhoDe(x, y, 'rio')));
    let perdidas = 0, salvas = 0;
    for (const [x, y] of alvo) { if (perdidas >= 3) break; if (protegido(x, y)) { salvas++; continue; } S.grade[y][x] = { t: 'perdido', era: S.grade[y][x].t }; perdidas++; }
    linhas.push(perdidas ? `${perdidas} quadrado${perdidas > 1 ? 's' : ''} perto do rio ${perdidas > 1 ? 'foram levados' : 'foi levado'} pela água.` : 'Nada estava perto o bastante do rio para ser levado.');
    if (salvas) linhas.push(`${salvas} ${salvas > 1 ? 'foram protegidos' : 'foi protegido'} por torres.`);
  } else if (ev.id === 'praga') {
    const alvo = embaralha(celulas(v => v && v.t === 'fazenda'));
    let perdidas = 0, salvas = 0;
    for (const [x, y] of alvo) { if (perdidas >= 2) break; if (protegido(x, y)) { salvas++; continue; } S.grade[y][x] = { t: 'perdido', era: 'fazenda' }; perdidas++; }
    linhas.push(perdidas ? `${perdidas} quadrado${perdidas > 1 ? 's' : ''} de fazenda ${perdidas > 1 ? 'foram perdidos' : 'foi perdido'}.` : 'Nenhuma fazenda foi atingida.');
    if (salvas) linhas.push(`${salvas} ${salvas > 1 ? 'foram protegidos' : 'foi protegido'} por torres.`);
  } else if (ev.id === 'feira') {
    const n = celulas(v => v && v.t === 'oficina').length;
    if (n) S.bonus.push({ txt: `Feira (${nome})`, pts: n });
    linhas.push(n ? `+${n} pontos pelas oficinas.` : 'Ainda não há oficinas para aproveitar a feira.');
  } else if (ev.id === 'colheita') {
    const n = celulas(v => v && v.t === 'fazenda').length;
    if (n) S.bonus.push({ txt: `Colheita (${nome})`, pts: n });
    linhas.push(n ? `+${n} pontos pelas fazendas.` : 'Ainda não há fazendas para colher.');
  } else if (ev.id === 'rei') {
    S.meta = METAS[Math.floor(Math.random() * METAS.length)];
    linhas.push(`Meta da estação: ${S.meta.txt} Vale ${S.meta.pts} pontos.`);
  }
  mostrarCard({ cena: ev.id, titulo: `${nome}: ${ev.titulo}`, txt: ev.txt, linhas });
}
function fimEstacao() {
  const antes = [];
  if (S.meta) {
    const ok = S.meta.ok();
    if (ok) S.bonus.push({ txt: `Meta do rei (${ESTACOES[S.estacao]})`, pts: S.meta.pts });
    antes.push(ok ? `O rei ficou contente: meta cumprida, +${S.meta.pts} pontos.` : 'O rei foi embora decepcionado: a meta não foi cumprida.');
  }
  S.estacao++;
  if (S.estacao >= ESTACOES.length) { fimJogo(); return; }
  iniciarEstacao(antes);
  rolar();
}
function fimJogo() {
  const p = pontuar();
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  S.fim = { total: p.total, recorde: p.total > rec, recAnterior: rec };
  try { if (p.total > rec) localStorage.setItem(CHAVE_REC, p.total); } catch (e) { }
  S.dados = null; UI.modal = 'fim';
  SOM.tocar('fim');
}

/* ---------- pontuação ---------- */
function pontosCelula(v, x, y) {
  if (!v) return 0;
  switch (v.t) {
    case 'casa': return 1 + (vizinhoDe(x, y, 'praca') ? 1 : 0) + (vizinhoDe(x, y, 'poco') ? 1 : 0);
    case 'fazenda': return 1 + (vizinhoDe(x, y, 'rio') ? 2 : 0) + (vizinhoDe(x, y, 'poco') ? 1 : 0);
    case 'oficina': return vizinhoDe(x, y, 'casa') ? 0 : 2;
    case 'praca': return new Set(VIZ4.map(([dx, dy]) => { const a = x + dx, b = y + dy; const w = dentro(a, b) && S.grade[b][a]; return w && TIPOS[w.t] && w.t !== 'praca' ? w.t : null; }).filter(Boolean)).size;
    case 'poco': case 'torre': return 1;
    case 'ruina': return -1;
    default: return 0;
  }
}
function maiorBairro() {
  const visto = new Set(); let maior = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = S.grade[y][x]; if (!v || v.t !== 'casa' || visto.has(x + ',' + y)) continue;
    let tam = 0; const fila = [[x, y]]; visto.add(x + ',' + y);
    while (fila.length) { const [a, b] = fila.pop(); tam++; for (const [dx, dy] of VIZ4) { const c = a + dx, d = b + dy, k = c + ',' + d; if (dentro(c, d) && !visto.has(k) && S.grade[d][c] && S.grade[d][c].t === 'casa') { visto.add(k); fila.push([c, d]); } } }
    maior = Math.max(maior, tam);
  }
  return maior;
}
function pontuar() {
  const por = Object.fromEntries(Object.keys(TIPOS).map(k => [k, 0]));
  let ruinas = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = S.grade[y][x]; if (!v) continue; if (TIPOS[v.t]) por[v.t] += pontosCelula(v, x, y); if (v.t === 'ruina') ruinas++; }
  const bairro = maiorBairro(), selos = S.selos * 2, bonus = S.bonus.reduce((a, b) => a + b.pts, 0);
  const total = Object.values(por).reduce((a, b) => a + b, 0) + bairro + selos + bonus - ruinas;
  return { por, bairro, selos, bonus, ruinas, total };
}

/* ---------- salvar ---------- */
function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); return t ? JSON.parse(t) : null; } catch (e) { return null; } }

/* ---------- desenho ---------- */
const ICONES = {
  casa: (x, y, c) => `<path class="ic" stroke="${c}" stroke-width="2" d="M${x + 12} ${y + 31}v-10l10 -8l10 8v10z M${x + 19} ${y + 31}v-6h6v6"/>`,
  fazenda: (x, y, c) => `<path class="ic" stroke="${c}" stroke-width="2" d="M${x + 10} ${y + 32}q2 -10 0 -18 M${x + 17} ${y + 32}q2 -10 0 -18 M${x + 24} ${y + 32}q2 -10 0 -18 M${x + 31} ${y + 32}q2 -10 0 -18"/>`,
  oficina: (x, y, c) => `<g class="ic" stroke="${c}" stroke-width="2"><circle cx="${x + 22}" cy="${y + 22}" r="6"/>${[0, 60, 120, 180, 240, 300].map(a => { const r = a * Math.PI / 180; return `<path d="M${(x + 22 + Math.cos(r) * 8).toFixed(1)} ${(y + 22 + Math.sin(r) * 8).toFixed(1)}L${(x + 22 + Math.cos(r) * 11).toFixed(1)} ${(y + 22 + Math.sin(r) * 11).toFixed(1)}"/>`; }).join('')}</g>`,
  praca: (x, y, c) => `<g fill="${c}">${[[14, 14], [30, 14], [22, 22], [14, 30], [30, 30]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="2.4"/>`).join('')}</g>`,
  poco: (x, y, c) => `<g class="ic" stroke="${c}" stroke-width="2"><ellipse cx="${x + 22}" cy="${y + 27}" rx="9" ry="4"/><path d="M${x + 13} ${y + 27}v-9 M${x + 31} ${y + 27}v-9 M${x + 11} ${y + 18}h22"/></g>`,
  torre: (x, y, c) => `<path class="ic" stroke="${c}" stroke-width="2" d="M${x + 14} ${y + 33}v-16h3v-4h3v4h4v-4h3v4h3v16z"/>`,
};
function jitter(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - .5; }; }
function contorno(cels, id) {
  const tem = new Set(cels.map(([x, y]) => x + ',' + y)), r = jitter(id), seg = [];
  const j = () => (r() * 2.2).toFixed(1);
  for (const [x, y] of cels) {
    const X = M + x * C, Y = M + y * C;
    if (!tem.has(x + ',' + (y - 1))) seg.push(`M${X} ${Y} L${+X + C / 2} ${+Y + +j()} L${X + C} ${Y}`);
    if (!tem.has(x + ',' + (y + 1))) seg.push(`M${X} ${Y + C} L${X + C / 2} ${Y + C + +j()} L${X + C} ${Y + C}`);
    if (!tem.has((x - 1) + ',' + y)) seg.push(`M${X} ${Y} L${X + +j()} ${Y + C / 2} L${X} ${Y + C}`);
    if (!tem.has((x + 1) + ',' + y)) seg.push(`M${X + C} ${Y} L${X + C + +j()} ${Y + C / 2} L${X + C} ${Y + C}`);
  }
  return seg.join(' ');
}
function svgCelulaTipo(t, x, y, extra = '') {
  const T = TIPOS[t], X = M + x * C, Y = M + y * C;
  return `<rect class="preench ${extra}" x="${X + 1}" y="${Y + 1}" width="${C - 2}" height="${C - 2}" fill="${T.cor}"/>${ICONES[t](X, Y, T.tinta)}`;
}
function renderMapa() {
  const W = N * C + M * 2;
  const svg = $('#mapa');
  svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
  let s = '';
  // quadriculado
  for (let i = 0; i <= N; i++) s += `<path d="M${M + i * C} ${M}V${M + N * C} M${M} ${M + i * C}H${M + N * C}" stroke="#b9c9e3" stroke-width="1"/>`;
  // rio
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = S.grade[y][x]; if (!v || v.t !== 'rio') continue;
    const X = M + x * C, Y = M + y * C;
    s += `<rect class="rio" x="${X}" y="${Y}" width="${C}" height="${C}"/><path class="onda" d="M${X + 7} ${Y + 16}q5 -5 10 0t10 0t10 0 M${X + 7} ${Y + 30}q5 -5 10 0t10 0t10 0"/>`;
  }
  const rioCels = celulas(v => v && v.t === 'rio');
  s += `<path class="borda-rio" d="${contorno(rioCels, 999)}"/>`;
  // peças
  for (const p of S.pecas) {
    const vivas = p.cels.filter(([x, y]) => S.grade[y][x] && S.grade[y][x].p === p.id);
    if (!vivas.length) continue;
    s += `<g class="peca${UI.fresca === p.id ? ' nova' : ''}">${vivas.map(([x, y]) => svgCelulaTipo(p.t, x, y)).join('')}<path class="cont" pathLength="1" d="${contorno(vivas, p.id)}"/></g>`;
  }
  // perdidos e ruínas
  for (const [x, y] of celulas(v => v && (v.t === 'perdido' || v.t === 'ruina'))) {
    const X = M + x * C, Y = M + y * C, v = S.grade[y][x];
    s += `${v.t === 'perdido' ? `<rect class="perdido" x="${X + 1}" y="${Y + 1}" width="${C - 2}" height="${C - 2}"/>` : ''}<path class="x" d="M${X + 11} ${Y + 11}L${X + C - 11} ${Y + C - 11}M${X + C - 11} ${Y + 11}L${X + 11} ${Y + C - 11}"/>`;
  }
  // pontos de cada quadrado (anotados a lápis)
  if (UI.mostrarPts) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = S.grade[y][x]; if (!v || !(TIPOS[v.t] || v.t === 'ruina')) continue;
    const p = pontosCelula(v, x, y);
    s += `<text class="pts" x="${M + x * C + C - 8}" y="${M + y * C + 13}" fill="${p < 0 ? '#c8463a' : '#22305a'}">${p > 0 ? '+' + p : p}</text>`;
  }
  // fantasma da peça / alvo da ruína
  if (S.dados && !S.fim && UI.pos) {
    if (UI.modo === 'ruina') {
      const ok = podeRuina(UI.pos.x, UI.pos.y);
      s += `<rect class="alvo-ruina" x="${M + UI.pos.x * C}" y="${M + UI.pos.y * C}" width="${C}" height="${C}" ${ok ? '' : 'fill="rgba(0,0,0,.08)"'}/>`;
    } else {
      const cels = celulasEm(formaAtual(), UI.pos), ok = valida(cels), T = TIPOS[tipoAtual()];
      s += `<g class="fantasma${ok ? '' : ' ruim'}">${cels.filter(([x, y]) => dentro(x, y)).map(([x, y]) => `<rect class="gf" x="${M + x * C + 1}" y="${M + y * C + 1}" width="${C - 2}" height="${C - 2}" fill="${T.cor}" stroke="${T.tinta}" stroke-width="2"/>`).join('')}</g>`;
    }
  }
  // camada de cliques
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s += `<rect class="cel" data-x="${x}" data-y="${y}" x="${M + x * C}" y="${M + y * C}" width="${C}" height="${C}"/>`;
  svg.innerHTML = s;
  if (UI.fresca) setTimeout(() => { UI.fresca = null; }, 50);
}

const miniForma = (forma, t, tam = 110) => {
  const T = TIPOS[t] || { cor: '#eee', tinta: '#22305a' };
  const w = Math.max(...forma.map(c => c[0])) + 1, h = Math.max(...forma.map(c => c[1])) + 1, u = 22;
  const ox = (5 - w) / 2 * u, oy = (5 - h) / 2 * u;
  return `<svg viewBox="0 0 110 110" width="${tam}" height="${tam}" aria-hidden="true">${forma.map(([x, y]) => `<rect x="${ox + x * u + 1}" y="${oy + y * u + 1}" width="${u - 2}" height="${u - 2}" fill="${T.cor}" stroke="${T.tinta}" stroke-width="2" rx="2"/>`).join('')}</svg>`;
};
const iconeTipo = (t, tam = 40) => `<svg viewBox="0 0 44 44" width="${tam}" height="${tam}" aria-hidden="true"><rect x="1" y="1" width="42" height="42" fill="${TIPOS[t].cor}"/>${ICONES[t](0, 0, TIPOS[t].tinta)}</svg>`;
const pips = n => { const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[n]; return `<svg viewBox="0 0 60 60" aria-hidden="true">${P.map(([a, b]) => `<circle cx="${12 + a * 18}" cy="${12 + b * 18}" r="6" fill="#22305a"/>`).join('')}</svg>`; };

function renderTopo() {
  $('#estacoes').innerHTML = ESTACOES.map((e, i) => `<span class="est${S && i === S.estacao && !S.fim ? ' atual' : ''}${S && (i < S.estacao || S.fim) ? ' feita' : ''}">${e}${S && i === S.estacao && !S.fim ? ` <span class="turnos">${Array.from({ length: TURNOS }, (_, k) => `<i class="${k < S.turno - 1 ? 'on' : ''}"></i>`).join('')}</span>` : ''}</span>`).join('');
  $('#total').textContent = S ? pontuar().total : 0;
  $('#btnSom').textContent = SOM.mudo() ? 'Som: desligado' : 'Som: ligado';
}
function renderPainel() {
  const el = $('#painel');
  if (!S || S.fim || !S.dados) { el.innerHTML = S && S.fim ? `<div class="cartao"><h2>Vila concluída</h2><p>Total: <b>${S.fim.total}</b> pontos.</p><div class="acts">${b('novo', 'Nova vila', '', 'prim')}${b('verFim', 'Ver contagem')}</div></div>` : ''; return; }
  const d = S.dados, forma = formaAtual(), t = tipoAtual(), p = pontuar(), jogada = existeJogada();
  const rola = UI.rolou ? ' rola' : ''; UI.rolou = false;
  el.innerHTML = `
    <div class="cartao">
      <h2>Dados <small>rodada ${S.turno} de ${TURNOS}</small></h2>
      <div class="dados">
        <div><div class="dado${rola}" title="Forma: ${FORMAS[d.forma].nome}">${miniForma(FORMAS[d.forma].c, t, 70)}</div><span class="dado-rot">Forma</span></div>
        <div><div class="dado${rola}" title="Tipo: ${TIPOS[t].nome}">${iconeTipo(t, 56)}</div><span class="dado-rot">Tipo</span></div>
        <div><div class="dado coringa${rola}${S.coringaUsado ? ' usado' : ''}" title="Coringa: ${d.coringa}">${pips(d.coringa)}</div><span class="dado-rot">Coringa</span></div>
      </div>
      <div class="coringa-acoes">${b('coringa', `Forma vira: ${FORMAS[d.coringa].nome}`, 'forma', 'mini', S.coringaUsado || S.selos < 1 || d.forma === d.coringa)}${b('coringa', `Tipo vira: ${TIPOS[FACE_TIPO[d.coringa]].nome}`, 'tipo', 'mini', S.coringaUsado || S.selos < 1 || d.tipo === d.coringa)}</div>
      <div class="selos">Selos do coringa: ${Array.from({ length: 3 }, (_, i) => `<i class="${i < S.selos ? '' : 'off'}"></i>`).join('')} <span>(cada selo guardado vale 2 pontos no fim)</span></div>
    </div>
    <div class="cartao">
      <h2>Sua construção</h2>
      <div class="peca-atual">${miniForma(forma, t)}<div><b>${TIPOS[t].nome}</b><p>${FORMAS[d.forma].nome} · ${TIPOS[t].regra}</p>
        <div class="giro">${b('girar', '↻ Girar', '', 'mini')}${b('espelhar', '⇋ Espelhar', '', 'mini')}</div></div></div>
      ${UI.modo === 'ruina' ? '<p class="dica">Toque num quadrado vazio, encostado em algo, para marcar a ruína (−1 ponto).</p>' : '<p class="dica">Passe o mouse ou toque na folha para posicionar; clique (ou toque de novo) para desenhar. Teclas: R gira, E espelha.</p>'}
      ${!jogada && UI.modo !== 'ruina' ? '<div class="aviso">Não há lugar para esta peça. Use o coringa ou marque uma ruína.</div>' : ''}
      <div class="acts">${UI.modo === 'ruina' ? b('modoPeca', 'Voltar para a peça', '', '', !jogada) : b('modoRuina', 'Desistir da peça: ruína (−1)', '', jogada ? 'ghost' : 'alerta')}</div>
    </div>
    ${S.meta ? `<div class="meta"><b>Meta do rei nesta estação</b>${esc(S.meta.txt)} (+${S.meta.pts}) ${S.meta.ok() ? '✔' : ''}</div>` : ''}
    <div class="cartao">
      <h2>Pontos</h2>
      <ul class="placar">${Object.keys(TIPOS).map(k => `<li><span>${TIPOS[k].nome}s</span><b>${p.por[k]}</b></li>`).join('')}
        <li><span>Maior bairro de casas</span><b>${p.bairro}</b></li><li><span>Selos guardados</span><b>${p.selos}</b></li>
        ${S.bonus.map(x => `<li><span>${esc(x.txt)}</span><b>${x.pts}</b></li>`).join('')}
        ${p.ruinas ? `<li><span>Ruínas</span><b class="neg">−${p.ruinas}</b></li>` : ''}
        <li class="tot"><span>Total</span><b>${p.total}</b></li></ul>
      <div class="acts">${b('verPts', UI.mostrarPts ? 'Esconder pontos no mapa' : 'Mostrar pontos no mapa', '', 'mini ghost')}</div>
    </div>
    <details class="cartao"><summary>Como cada construção pontua</summary>${legenda()}</details>`;
}
const legenda = () => `<ul class="legenda">${Object.keys(TIPOS).map(k => `<li>${iconeTipo(k, 26)}<span><b>${TIPOS[k].nome}:</b> ${TIPOS[k].regra}</span></li>`).join('')}</ul>`;
function b(act, label, arg = '', cls = '', dis = false) { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''}>${label}</button>`; }

/* cards de evento (com cena animada) */
const CENAS = {
  primavera: () => `<rect width="400" height="150" fill="#dff1c9"/><circle cx="340" cy="40" r="22" fill="#f6d55c"/>${[60, 120, 180, 240].map((x, i) => `<g class="sobe" style="animation-delay:${i * .2}s"><path d="M${x} 130 v-24" stroke="#4c7a2a" stroke-width="3"/><circle cx="${x}" cy="102" r="9" fill="${['#f4a3b3', '#f6e3a1', '#c9b6f0', '#f4c7b8'][i]}"/></g>`).join('')}<path d="M0 140 q100 -14 200 0 t200 0 V150 H0z" fill="#9fcbea"/>`,
  enchente: () => `<rect width="400" height="150" fill="#cfd9e6"/><g class="chuva">${Array.from({ length: 30 }, (_, i) => `<line x1="${(i * 37) % 400}" y1="${(i * 23) % 120}" x2="${(i * 37) % 400 - 6}" y2="${(i * 23) % 120 + 16}" style="animation-delay:-${(i % 5) * .1}s"/>`).join('')}</g><path class="sobe" d="M0 110 q50 -12 100 0 t100 0 t100 0 t100 0 V150 H0z" fill="#6fa6d6"/>`,
  praga: () => `<rect width="400" height="150" fill="#efe3b8"/>${[40, 100, 160, 220, 280, 340].map(x => `<path d="M${x} 140 q4 -30 0 -60" stroke="#8a7a2a" stroke-width="4" fill="none"/>`).join('')}${Array.from({ length: 9 }, (_, i) => `<g class="sobe" style="animation-delay:${i * .15}s"><ellipse cx="${40 + i * 40}" cy="${50 + (i % 3) * 18}" rx="9" ry="4" fill="#5a6a1e"/><path d="M${34 + i * 40} ${46 + (i % 3) * 18} l-6 -6 M${46 + i * 40} ${46 + (i % 3) * 18} l6 -6" stroke="#5a6a1e" stroke-width="2"/></g>`).join('')}`,
  feira: () => `<rect width="400" height="150" fill="#fde7c9"/>${[60, 180, 300].map((x, i) => `<g><path d="M${x - 40} 70 h80 l-10 18 h-60z" fill="${['#c8463a', '#2f6fa8', '#3f7d3a'][i]}"/><rect x="${x - 34}" y="88" width="68" height="40" fill="#a06a30"/></g>`).join('')}<g class="balanca"><path d="M200 10 v20" stroke="#22305a" stroke-width="2"/><rect x="170" y="30" width="60" height="22" rx="4" fill="#f2b632" stroke="#22305a" stroke-width="2"/></g>`,
  colheita: () => `<rect width="400" height="150" fill="#fbe8b0"/><circle cx="60" cy="40" r="20" fill="#f6b23a"/>${Array.from({ length: 8 }, (_, i) => `<g class="sobe" style="animation-delay:${i * .12}s"><path d="M${40 + i * 45} 140 v-50" stroke="#b8862a" stroke-width="4"/><ellipse cx="${40 + i * 45}" cy="86" rx="7" ry="14" fill="#e0a83a"/></g>`).join('')}`,
  rei: () => `<rect width="400" height="150" fill="#e6dff5"/><g class="sobe"><path d="M150 110 L160 50 L180 80 L200 40 L220 80 L240 50 L250 110z" fill="#f2b632" stroke="#7a5a08" stroke-width="3"/><circle cx="200" cy="40" r="6" fill="#c8463a"/><circle cx="160" cy="50" r="5" fill="#2f6fa8"/><circle cx="240" cy="50" r="5" fill="#3f7d3a"/></g>`,
  calmaria: () => `<rect width="400" height="150" fill="#d9eef7"/><circle class="sobe" cx="200" cy="70" r="30" fill="#f6d55c"/><path d="M0 130 q100 -10 200 0 t200 0 V150 H0z" fill="#cfe5b0"/>`,
};
/* o card fica na tela até o jogador fechar no X (ou com Esc) */
function mostrarCard(c) { UI.card = c; SOM.tocar('evento'); }
function fecharCard() { const el = $('#card .ev'); if (el) { el.classList.add('sai'); setTimeout(() => { UI.card = null; renderCard(); }, 240); } else { UI.card = null; renderCard(); } }
function renderCard() {
  const el = $('#card'), c = UI.card;
  if (!c || UI.modal) { el.innerHTML = ''; return; }
  if (el.dataset.k === c.titulo && el.innerHTML) return;
  el.dataset.k = c.titulo;
  el.innerHTML = `<div class="ev" role="status"><svg viewBox="0 0 400 150" aria-hidden="true">${(CENAS[c.cena] || CENAS.calmaria)()}</svg><button class="x-fechar" data-act="fecharCard" aria-label="Fechar">×</button><h3>${esc(c.titulo)}</h3><p>${esc(c.txt)}</p>${c.linhas.length ? `<ul>${c.linhas.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}</div>`;
}

/* janelas */
function renderModal() {
  const m = $('#modal'); let h = '';
  if (UI.modal === 'titulo') {
    const salvo = carregar(); let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="folha-modal"><h1>Vila de Papel</h1><p class="sub">Role os dados, desenhe a vila.</p>
      <p>Durante quatro estações, você rola três dados e desenha construções numa folha quadriculada cortada por um rio. Casas, fazendas, oficinas, praças, poços e torres pontuam conforme os vizinhos. Enchentes, pragas, feiras e o rei mudam tudo a cada estação.</p>
      ${rec ? `<p style="text-align:center">Recorde: <b>${rec}</b> pontos</p>` : ''}
      <div class="acts centro">${salvo && !salvo.fim ? b('continuar', 'Continuar a vila', '', 'prim') : ''}${b('novo', 'Nova vila', '', salvo && !salvo.fim ? '' : 'prim')}${b('regras', 'Como jogar', '', 'ghost')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="folha-modal regras"><h2>Como jogar</h2>
      <p><b>Cada rodada</b> você rola três dados: <b>forma</b> (o desenho da peça), <b>tipo</b> (o que ela é) e <b>coringa</b>.</p>
      <p><b>Desenhe</b> a peça na folha, girando ou espelhando como quiser. A primeira precisa encostar no rio; as outras, no rio ou em algo já construído. Não dá para desenhar por cima de nada.</p>
      <p><b>Coringa:</b> troque a forma ou o tipo pelo número do coringa, gastando 1 selo. Você tem 3 selos na partida; cada selo guardado vale 2 pontos no fim.</p>
      <p><b>Sem lugar?</b> Desista da peça e marque uma ruína (−1 ponto).</p>
      <p><b>Estações:</b> são 4, com 5 rodadas cada. A partir do verão, cada estação começa com um evento: enchente, praga, feira, colheita, visita do rei (com uma meta) ou tempo bom. Torres protegem tudo em volta de enchentes e pragas.</p>
      <p><b>Pontos:</b></p>${legenda()}<p>Mais: <b>+1 por casa do maior bairro</b> (casas encostadas umas nas outras), selos guardados, bônus dos eventos e −1 por ruína.</p>
      <div class="acts centro">${b('fecharModal', 'Entendi', '', 'prim')}</div></div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="folha-modal"><h2>Menu</h2><div class="acts col">${b('regras', 'Como jogar')}${b('som', SOM.mudo() ? 'Ligar o som' : 'Desligar o som')}${b('novo', 'Recomeçar com uma vila nova')}${b('inicio', 'Tela inicial (a vila fica salva)')}${b('fecharModal', 'Voltar', '', 'prim')}</div></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const p = pontuar();
    const linhas = [...Object.keys(TIPOS).map(k => [`${TIPOS[k].nome}s`, p.por[k]]), ['Maior bairro de casas', p.bairro], ['Selos guardados', p.selos], ...S.bonus.map(x => [x.txt, x.pts]), ...(p.ruinas ? [['Ruínas', -p.ruinas]] : [])];
    h = `<div class="folha-modal"><h2>A vila está pronta!</h2><p>O inverno chegou. Hora de contar.</p>
      <ul class="contagem">${linhas.map(([a, v], i) => `<li class="${v < 0 ? 'neg' : ''}" style="animation-delay:${i * .12}s"><span>${esc(a)}</span><b>${v}</b></li>`).join('')}</ul>
      <p class="total-final"><span id="contaTotal">0</span><small>pontos</small></p>
      ${S.fim.recorde ? '<p class="recorde">Novo recorde!</p>' : S.fim.recAnterior ? `<p style="text-align:center">Recorde: ${S.fim.recAnterior}</p>` : ''}
      <div class="acts centro">${b('novo', 'Nova vila', '', 'prim')}${b('fecharModal', 'Ver a vila')}<a class="btn ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.classList.toggle('aberto', !!h);
  if (UI.modal === 'fim' && S && S.fim) contarTotal(S.fim.total, 400 + 120 * 12);
}
function contarTotal(alvo, atraso) {
  const el = $('#contaTotal'); if (!el) return;
  const t0 = performance.now() + atraso, dur = 900;
  const passo = t => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); el.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3))); if (k < 1 && document.body.contains(el)) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}

function render() {
  if (S) { renderMapa(); renderPainel(); }
  renderTopo(); renderCard(); renderModal();
}

/* ---------- ações ---------- */
const A = {
  novo() { novoJogo(); },
  continuar() { const s = carregar(); if (s) { S = s; S.meta = s.metaIdx != null ? METAS[s.metaIdx] : null; UI.modal = null; if (!S.dados && !S.fim) rolar(); } },
  regras() { UI.modal = 'regras'; }, menu() { UI.modal = 'menu'; },
  fecharModal() { UI.modal = S ? null : 'titulo'; }, inicio() { UI.modal = 'titulo'; },
  verFim() { UI.modal = 'fim'; },
  som() { SOM.alternar(); },
  girar() { UI.rot = (UI.rot + 1) % 4; }, espelhar() { UI.flip = !UI.flip; },
  coringa: q => usarCoringa(q),
  modoRuina() { UI.modo = 'ruina'; }, modoPeca() { UI.modo = 'peca'; },
  verPts() { UI.mostrarPts = !UI.mostrarPts; },
  fecharCard() { fecharCard(); },
};
function act(n, a) {
  if (!A[n]) return;
  A[n](a);
  if (S) { S.metaIdx = S.meta ? METAS.indexOf(S.meta) : null; salvar(); }
  render();
}
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t && !t.disabled) act(t.dataset.act, t.dataset.arg); });
document.addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input, textarea')) return;
  if (e.key === 'Escape') { if (UI.card) fecharCard(); else if (UI.modal === 'regras' || UI.modal === 'menu') act('fecharModal'); return; }
  if (!S || S.fim || UI.modal) return;
  if (e.key === 'r' || e.key === 'R') act('girar');
  if (e.key === 'e' || e.key === 'E') act('espelhar');
});
/* folha: passar o mouse posiciona; clicar desenha (no toque, o primeiro toque posiciona e o segundo desenha) */
const mapa = $('#mapa');
const celDe = e => { const t = e.target.closest && e.target.closest('.cel'); return t ? { x: +t.dataset.x, y: +t.dataset.y } : null; };
mapa.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !S || S.fim || !S.dados || UI.modal) return;
  const c = celDe(e); if (!c || (UI.pos && UI.pos.x === c.x && UI.pos.y === c.y)) return;
  UI.pos = c; renderMapa();
});
mapa.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && UI.pos) { UI.pos = null; if (S) renderMapa(); } });
mapa.addEventListener('click', e => {
  if (!S || S.fim || !S.dados || UI.modal) return;
  const c = celDe(e); if (!c) return;
  const mesmo = UI.pos && UI.pos.x === c.x && UI.pos.y === c.y;
  if (!mesmo && e.pointerType !== 'mouse') { UI.pos = c; renderMapa(); return; }
  UI.pos = c;
  if (UI.modo === 'ruina') ruina(c); else desenhar(c);
  if (S) { S.metaIdx = S.meta ? METAS.indexOf(S.meta) : null; salvar(); }
  render();
});

/* ---------- início ---------- */
UI.modal = 'titulo';
render();
window.vilaDePapel = { estado: () => S, act, ui: UI };
}
