'use strict';
/* Brigada — comande os bombeiros contra um incêndio florestal que se espalha sozinho.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHAVE = 'brigada-v1', CHAVE_REC = 'brigada-recorde', CHAVE_SOM = 'brigada-som';
const W = 12, H = 10, TANQUE = 4, CARGAS_HELI = 3;

/* terrenos: o que queima e quão fácil */
const TERRENO = {
  mata: { nome: 'Mata', queima: 4, dura: 5 },
  campo: { nome: 'Campo seco', queima: 3, dura: 2 },
  casa: { nome: 'Casa', queima: 4, dura: 3 },
  deposito: { nome: 'Depósito de gás', queima: 4, dura: 1 },
  rio: { nome: 'Rio' }, estrada: { nome: 'Estrada' }, rocha: { nome: 'Pedreira' }, quartel: { nome: 'Quartel' },
};
const VENTOS = [{ k: 'N', nome: 'norte', dx: 0, dy: -1 }, { k: 'L', nome: 'leste', dx: 1, dy: 0 }, { k: 'S', nome: 'sul', dx: 0, dy: 1 }, { k: 'O', nome: 'oeste', dx: -1, dy: 0 }];
const UNIDADES = {
  pipa: { nome: 'Caminhão-pipa', pa: 4, desc: 'Anda pelas estradas (1 ação por casa; fora da estrada, 2). Jateia água numa casa vizinha: −2 no fogo. Enche o tanque perto do rio.' },
  equipe: { nome: 'Brigadistas', pa: 3, desc: 'Anda 1 casa por ação, por qualquer terreno sem fogo. Abre aceiro (2 ações): a casa deixa de queimar. Abafa fogo fraco com abafadores.' },
};

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .12, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    fogo: () => { ruido(1, .12, 700, 'lowpass'); for (let i = 0; i < 6; i++) ruido(.04, .1, 2500, 'bandpass', Math.random() * .8); },
    agua: () => { ruido(.7, .18, 1800, 'highpass'); },
    motor: () => { tom(70, .5, 'sawtooth', .05, 0, 90); },
    pa: () => { ruido(.12, .2, 400, 'lowpass'); ruido(.12, .2, 400, 'lowpass', .2); },
    heli: () => { for (let i = 0; i < 12; i++) ruido(.06, .2, 220, 'lowpass', i * .09); },
    sirene: () => { tom(700, .4, 'square', .04, 0, 950); tom(950, .4, 'square', .04, .4, 700); },
    explosao: () => { ruido(1.2, .4, 200, 'lowpass'); },
    bom: () => { [523, 659, 784].forEach((f, i) => tom(f, .3, 'triangle', .08, i * .1)); },
    ruim: () => tom(220, .5, 'sawtooth', .05, 0, 110),
  };
  return { tocar(n) { try { sons[n] && sons[n](); } catch (e) { } }, get mudo() { return mudo; }, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } } };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, sel: 'pipa', modo: 'mover', confirmarNovo: false };
const idx = (x, y) => y * W + x;
const dentro = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const cel = (x, y) => S.mapa[idx(x, y)];
const viz4 = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => dentro(a, b));
const viz8 = (x, y) => { const o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && dentro(x + a, y + b)) o.push([x + a, y + b]); return o; };
const queimavel = c => !!TERRENO[c.t].queima && !c.aceiro && !c.queimado && !c.fogo;

function gerarMapa() {
  const m = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m.push({ t: Math.random() < .28 ? 'campo' : 'mata', fogo: 0, idade: 0, molhado: 0, aceiro: false, queimado: false });
  const at = (x, y) => m[idx(x, y)];
  // campos aparecem em manchas
  for (let k = 0; k < 2; k++) m.forEach((c, i) => { const x = i % W, y = Math.floor(i / W); const n = viz4(x, y).filter(([a, b]) => at(a, b).t === 'campo').length; if (n >= 3) c.t = 'campo'; else if (n === 0 && c.t === 'campo') c.t = 'mata'; });
  // o rio desce serpenteando
  let rx = 3 + d(3);
  for (let y = 0; y < H; y++) { at(rx, y).t = 'rio'; if (y < H - 1 && d(3) === 1) { const nx = Math.max(1, Math.min(W - 2, rx + (d(2) === 1 ? -1 : 1))); at(nx, y).t = 'rio'; rx = nx; } }
  // a estrada corta de oeste a leste
  const ry = 4 + d(3);
  for (let x = 0; x < W; x++) { const c = at(x, ry); c.t = c.t === 'rio' ? 'rio' : 'estrada'; if (c.t === 'rio') c.ponte = true; }
  // a vila, colada na estrada, do lado leste
  const vx = W - 4, casas = [];
  for (let y = ry - 2; y <= ry + 2; y++) for (let x = vx; x < W; x++) { if (y === ry || !dentro(x, y) || at(x, y).t === 'rio') continue; if (Math.random() < .62) { at(x, y).t = 'casa'; casas.push([x, y]); } }
  while (casas.length < 6) { const x = vx + d(3) - 1, y = ry + (d(2) === 1 ? -1 : 1); if (at(x, y).t !== 'casa' && at(x, y).t !== 'rio') { at(x, y).t = 'casa'; casas.push([x, y]); } }
  // um depósito de gás no meio da vila e o quartel na estrada
  const dp = pick(casas.filter(([x, y]) => Math.abs(y - ry) === 1)); at(dp[0], dp[1]).t = 'deposito';
  at(W - 1, ry).t = 'quartel';
  // algumas pedreiras
  for (let i = 0; i < 4; i++) { const x = d(W - 6) - 1, y = d(H) - 1; if (at(x, y).t === 'mata' || at(x, y).t === 'campo') at(x, y).t = 'rocha'; }
  return { m, ry };
}

function novoJogo() {
  const { m, ry } = gerarMapa();
  S = { v: 1, mapa: m, turno: 1, vento: VENTOS[1], unidades: { pipa: { x: W - 1, y: ry, pa: UNIDADES.pipa.pa, agua: TANQUE, ferida: 0 }, equipe: { x: W - 2, y: ry, pa: UNIDADES.equipe.pa, ferida: 0 } }, heli: { cargas: CARGAS_HELI, usouNoTurno: false }, extraPA: 0, fila: [], diario: [], fim: null, totalCasas: 0, totalMata: 0 };
  S.totalCasas = m.filter(c => c.t === 'casa' || c.t === 'deposito').length;
  S.totalMata = m.filter(c => c.t === 'mata' || c.t === 'campo').length;
  // o fogo começa no oeste, longe da vila
  const cand = m.map((c, i) => ({ c, x: i % W, y: Math.floor(i / W) })).filter(o => o.x <= 2 && (o.c.t === 'mata' || o.c.t === 'campo'));
  const f = pick(cand); f.c.fogo = 2;
  viz4(f.x, f.y).forEach(([a, b]) => { const c = cel(a, b); if (queimavel(c) && d(2) === 1) c.fogo = 1; });
  UI.sel = 'pipa'; UI.modo = 'mover';
  card({ arte: 'fogo', titulo: 'Fogo na serra!', texto: `Um raio caiu na mata do lado oeste e o fogo começou a se espalhar. O vento sopra para o <b>${S.vento.nome}</b>.<br><br>Você comanda o <b>caminhão-pipa</b>, a equipe de <b>brigadistas</b> e <b>${CARGAS_HELI} lançamentos de helicóptero</b>. Salve as casas da vila e o que puder da mata.<br><br>Selecione uma equipe, escolha o que ela faz e clique no mapa. Quando acabar, passe o turno: aí o fogo anda.`, som: 'sirene' });
}
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'fogo'); }
function diario(t) { S.diario.push({ t: S.turno, txt: t }); if (S.diario.length > 150) S.diario.shift(); }

/* ---------------- ações ---------------- */
const unidadeAt = (x, y) => Object.entries(S.unidades).find(([, u]) => u.x === x && u.y === y);
function custoMover(k, x, y) { const c = cel(x, y); if (c.fogo || c.t === 'rio' && !c.ponte) return Infinity; if (unidadeAt(x, y)) return Infinity; if (k === 'pipa') return c.t === 'estrada' || c.t === 'quartel' || c.ponte ? 1 : c.t === 'casa' || c.t === 'deposito' || c.t === 'rocha' ? Infinity : 2; return 1; }
function alcancaveis(k) {
  // casas que a unidade alcança com as ações que tem (busca pelo menor custo)
  const u = S.unidades[k], best = { [idx(u.x, u.y)]: 0 }, fila = [[u.x, u.y, 0]];
  while (fila.length) {
    fila.sort((a, b) => a[2] - b[2]); const [x, y, c0] = fila.shift();
    viz4(x, y).forEach(([a, b]) => { const c = c0 + custoMover(k, a, b); if (c <= u.pa && (best[idx(a, b)] === undefined || c < best[idx(a, b)])) { best[idx(a, b)] = c; fila.push([a, b, c]); } });
  }
  delete best[idx(u.x, u.y)];
  return best;
}
function alvosAcao(k, modo) {
  const u = S.unidades[k]; if (!u) return [];
  if (modo === 'jatear') return viz8(u.x, u.y).filter(([a, b]) => { const c = cel(a, b); return c.t !== 'rio' && !c.queimado; });
  if (modo === 'aceiro') return viz4(u.x, u.y).filter(([a, b]) => queimavel(cel(a, b)) && (cel(a, b).t === 'mata' || cel(a, b).t === 'campo'));
  if (modo === 'abafar') return viz8(u.x, u.y).filter(([a, b]) => cel(a, b).fogo > 0 && cel(a, b).fogo <= 2);
  if (modo === 'heli') { const o = []; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) o.push([x, y]); return o; }
  return [];
}
const pertoDoRio = u => viz8(u.x, u.y).some(([a, b]) => cel(a, b).t === 'rio') || cel(u.x, u.y).ponte;

function clicar(x, y) {
  if (!S || S.fim || S.fila.length) return;
  const k = UI.sel, u = S.unidades[k], modo = UI.modo;
  if (modo === 'mover' && u) {
    const a = alcancaveis(k), c = a[idx(x, y)];
    if (c === undefined) { const outro = unidadeAt(x, y); if (outro) { UI.sel = outro[0]; } return; }
    u.x = x; u.y = y; u.pa -= c; SOM.tocar(k === 'pipa' ? 'motor' : 'pa');
    return;
  }
  if (!alvosAcao(k, modo).some(([a, b]) => a === x && b === y)) return;
  const c = cel(x, y);
  if (modo === 'jatear') {
    if (u.pa < 1 || u.agua < 1) return;
    u.pa--; u.agua--; SOM.tocar('agua');
    if (c.fogo) { c.fogo = Math.max(0, c.fogo - 2); if (!c.fogo) { c.idade = 0; diario('O jato apagou um foco.'); } }
    c.molhado = 2;
  } else if (modo === 'aceiro') {
    if (u.pa < 2) return; u.pa -= 2; c.aceiro = true; SOM.tocar('pa'); diario('Os brigadistas abriram um aceiro.');
  } else if (modo === 'abafar') {
    if (u.pa < 1) return; u.pa--; const r = d(6), ok = r >= (c.fogo === 1 ? 3 : 5);
    if (ok) { c.fogo--; if (!c.fogo) c.idade = 0; }
    SOM.tocar('pa');
    UI.ultimoDado = { r, ok, precisa: c.fogo === 1 && !ok ? 3 : ok ? (c.fogo + 1 === 1 ? 3 : 5) : 5 };
  } else if (modo === 'heli') {
    if (S.heli.cargas < 1 || S.heli.usouNoTurno) return;
    S.heli.cargas--; S.heli.usouNoTurno = true; SOM.tocar('heli');
    let apagou = 0;
    [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].forEach(([a, b]) => { const cc = cel(a, b); if (cc.fogo) { cc.fogo = Math.max(0, cc.fogo - 2); if (!cc.fogo) { apagou++; cc.idade = 0; } } if (cc.t !== 'rio') cc.molhado = 3; });
    UI.chuvaHeli = [x, y]; diario(`O helicóptero lançou água${apagou ? ` e apagou ${apagou} foco${apagou > 1 ? 's' : ''}` : ''}.`);
    UI.modo = 'mover'; UI.sel = UI.selAnterior || 'pipa';
  }
}
function encher() { const u = S.unidades.pipa; if (!u || u.pa < 1 || !pertoDoRio(u) || u.agua >= TANQUE) return; u.pa--; u.agua = TANQUE; SOM.tocar('agua'); }

/* ---------------- o fogo anda ---------------- */
function passarTurno() {
  if (!S || S.fim || S.fila.length) return;
  const linhas = [], v = S.vento;
  const antesCasas = contarCasas();
  // 1. o fogo cresce e consome o combustível
  S.mapa.forEach(c => {
    if (!c.fogo) return;
    c.idade++;
    if (!c.molhado) c.fogo = Math.min(3, c.fogo + 1);
    if (c.idade >= TERRENO[c.t].dura + 1) { c.fogo = 0; c.queimado = true; }
  });
  // 2. espalha para os vizinhos, a favor do vento é mais fácil
  const novos = [];
  const espalhar = (soVento) => S.mapa.forEach((c, i) => {
    if (!c.fogo) return;
    const x = i % W, y = Math.floor(i / W);
    viz8(x, y).forEach(([a, b]) => {
      const alvo = cel(a, b); if (!queimavel(alvo)) return;
      const dx = a - x, dy = b - y, diag = dx && dy;
      const aFavor = (dx === v.dx && v.dx) || (dy === v.dy && v.dy), contra = (dx === -v.dx && v.dx) || (dy === -v.dy && v.dy);
      if (soVento && !aFavor) return;
      if (diag && !aFavor) return; // pelas diagonais o fogo só passa empurrado pelo vento
      let precisa = TERRENO[alvo.t].queima + (aFavor ? -2 : contra ? 2 : 0) + (c.fogo >= 3 ? -1 : 0) + (alvo.molhado ? 2 : 0) + (diag ? 1 : 0);
      if (precisa <= 6 && d(6) >= Math.max(2, precisa)) novos.push(alvo);
    });
  });
  espalhar(false);
  // fagulhas: o fogo forte salta 2 casas a favor do vento, por cima de rio e estrada
  let fagulhas = 0;
  S.mapa.forEach((c, i) => { if (c.fogo < 3) return; const x = i % W + v.dx * 2, y = Math.floor(i / W) + v.dy * 2; if (!dentro(x, y)) return; const alvo = cel(x, y); if (queimavel(alvo) && d(6) >= (alvo.molhado ? 7 : 5)) { novos.push(alvo); fagulhas++; } });
  if (fagulhas) linhas.push(`Fagulhas voaram com o vento e abriram <b>${fagulhas} foco${fagulhas > 1 ? 's' : ''} novo${fagulhas > 1 ? 's' : ''}</b>.`);
  novos.forEach(c => { if (!c.fogo && !c.queimado) { c.fogo = 1; c.idade = 0; } });
  // 3. o depósito de gás explode se pegar fogo
  S.mapa.forEach((c, i) => {
    if (c.t === 'deposito' && c.fogo && !c.explodiu) {
      c.explodiu = true; const x = i % W, y = Math.floor(i / W);
      viz8(x, y).forEach(([a, b]) => { const cc = cel(a, b); if (queimavel(cc)) { cc.fogo = 2; cc.idade = 0; } });
      linhas.push('<b class="perigo">O depósito de gás explodiu!</b> O fogo saltou para tudo em volta.'); SOM.tocar('explosao'); diario('O depósito de gás explodiu.');
    }
  });
  // 4. as equipes perto do fogo forte correm risco
  Object.entries(S.unidades).forEach(([k, u]) => {
    const quente = viz8(u.x, u.y).some(([a, b]) => cel(a, b).fogo >= 3) || cel(u.x, u.y).fogo;
    if (quente && d(6) === 1) { u.ferida = 1; linhas.push(`<b class="perigo">${UNIDADES[k].nome}: alguém passou mal com a fumaça.</b> A equipe perde o próximo turno.`); }
  });
  // 5. a água evapora
  S.mapa.forEach(c => { if (c.molhado) c.molhado--; });
  // 6. o tempo muda
  const r = d(6) + d(6); let ev = null;
  if (r === 2) { S.mapa.forEach(c => { if (c.fogo) { c.fogo = Math.max(0, c.fogo - 2); if (!c.fogo) c.idade = 0; c.molhado = 2; } }); ev = '<b>Chuva forte!</b> Todo o fogo perdeu força (−2).'; }
  else if (r === 3) { S.mapa.forEach(c => { if (c.fogo) c.fogo = Math.max(1, c.fogo - 1); }); ev = '<b>Garoa.</b> O fogo diminuiu um pouco (−1).'; }
  else if (r <= 5) { const novo = pick(VENTOS.filter(x => x.k !== v.k)); S.vento = novo; ev = `<b>O vento virou!</b> Agora sopra para o <b>${novo.nome}</b>.`; }
  else if (r >= 11) { if (r === 12) { S.vento = pick(VENTOS.filter(x => x.k !== v.k)); } novos.length = 0; espalhar(true); novos.forEach(c => { if (!c.fogo && !c.queimado) { c.fogo = 1; c.idade = 0; } }); ev = `<b>Rajada de vento!</b> O fogo avançou mais um pouco para o ${S.vento.nome}.`; }
  else if (r === 10) { S.extraPA = 1; ev = '<b>Voluntários chegaram!</b> As equipes têm +1 ação no próximo turno.'; }
  if (ev) linhas.push(ev);
  // 7. novo turno
  S.turno++; S.heli.usouNoTurno = false;
  Object.entries(S.unidades).forEach(([k, u]) => { u.pa = u.ferida ? 0 : UNIDADES[k].pa + S.extraPA; if (u.ferida) u.ferida = 0; });
  S.extraPA = 0;
  const perdidas = antesCasas - contarCasas();
  if (perdidas > 0) linhas.unshift(`<b class="perigo">${perdidas} casa${perdidas > 1 ? 's' : ''} pegou fogo.</b>`);
  const focos = S.mapa.filter(c => c.fogo).length;
  SOM.tocar(focos ? 'fogo' : 'bom');
  diario(`Turno ${S.turno - 1}: ${focos} focos ativos.`);
  if (!focos) return fimJogo();
  card({ arte: 'fogo', titulo: `Turno ${S.turno}`, texto: `${linhas.length ? linhas.join('<br>') + '<br><br>' : ''}Focos ativos: <b>${focos}</b>. Vento para o <b>${S.vento.nome}</b>.`, bom: !perdidas, som: 'fogo' });
}
const contarCasas = () => S.mapa.filter(c => (c.t === 'casa' || c.t === 'deposito') && !c.queimado && !c.fogo).length;

function fimJogo() {
  const casas = contarCasas(), mata = S.mapa.filter(c => (c.t === 'mata' || c.t === 'campo') && !c.queimado && !c.fogo).length;
  const pMata = Math.round(mata / S.totalMata * 100);
  const pontos = casas * 20 + pMata * 2 + Math.max(0, 40 - S.turno) * 2;
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = pontos > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  const titulo = casas === S.totalCasas && pMata >= 70 ? 'Heróis da serra' : casas === S.totalCasas ? 'A vila está salva' : casas >= S.totalCasas / 2 ? 'Salvamos o que deu' : 'A vila queimou';
  S.fim = { casas, pMata, pontos, titulo, novoRec, rec: Math.max(rec, pontos) }; S.fila = []; UI.modal = 'fim';
  SOM.tocar(casas === S.totalCasas ? 'bom' : 'ruim');
}

/* ---------------- desenho ---------------- */
const C = 50;
const ICO = {
  casa: '<path d="M-11 8 V-2 L0 -11 L11 -2 V8 Z" class="i casa-c"/><rect x="-3" y="1" width="6" height="7" class="i"/>',
  deposito: '<rect x="-10" y="-6" width="20" height="14" rx="6" class="i dep"/><path d="M-4 -6 V-10 H4 V-6" class="i"/><text y="5" class="dep-t">GÁS</text>',
  quartel: '<rect x="-13" y="-8" width="26" height="16" class="i quartel-c"/><path d="M-13 -8 L0 -14 L13 -8" class="i"/><rect x="-6" y="0" width="12" height="8" class="i"/>',
  rocha: '<path d="M-12 8 L-6 -4 L0 2 L5 -8 L12 8 Z" class="i rocha-c"/>',
};
function arvores(x, y, seed) { let s = ''; const r = n => ((seed * 9301 + 49297 + n * 233) % 233280) / 233280; for (let i = 0; i < 3; i++) s += `<circle cx="${x + 10 + r(i) * 30}" cy="${y + 10 + r(i + 5) * 30}" r="${6 + r(i + 9) * 4}" class="copa"/>`; return s; }
function chamas(x, y, n) { let s = ''; for (let i = 0; i < n + 1; i++) { const ox = x + 12 + i * 10 + (i % 2) * 3, oy = y + 38 - (i % 2) * 6, h = 14 + n * 5; s += `<path d="M${ox} ${oy} Q${ox - 7} ${oy - h / 2} ${ox} ${oy - h} Q${ox + 7} ${oy - h / 2} ${ox} ${oy}Z" class="chama" style="animation-delay:${(i * .17).toFixed(2)}s"/>`; } return s; }

function renderMapa() {
  const svg = $('#mapa'); if (!S) { svg.innerHTML = ''; return; }
  svg.setAttribute('viewBox', `0 0 ${W * C} ${H * C}`);
  const k = UI.sel, alc = UI.modo === 'mover' && S.unidades[k] && !S.fila.length ? alcancaveis(k) : {}, alvos = UI.modo !== 'mover' && !S.fila.length ? alvosAcao(k, UI.modo) : [];
  let s = '';
  S.mapa.forEach((c, i) => {
    const x = (i % W) * C, y = Math.floor(i / W) * C, gx = i % W, gy = Math.floor(i / W);
    let cls = `cel t-${c.t}${c.queimado ? ' queimado' : ''}${c.aceiro ? ' aceiro' : ''}${c.molhado ? ' molhado' : ''}${c.ponte ? ' ponte' : ''}`;
    const isAlc = alc[i] !== undefined, isAlvo = alvos.some(([a, b]) => a === gx && b === gy);
    s += `<g class="${cls}" data-act="cel" data-arg="${gx},${gy}"><rect x="${x}" y="${y}" width="${C}" height="${C}" class="chao"/>`;
    if ((c.t === 'mata') && !c.queimado && !c.aceiro) s += arvores(x, y, i);
    if (c.t === 'campo' && !c.queimado && !c.aceiro) s += `<path d="M${x + 8} ${y + 34} l4 -8 l4 8 M${x + 24} ${y + 20} l4 -8 l4 8 M${x + 34} ${y + 40} l4 -8 l4 8" class="capim"/>`;
    if (c.t === 'rio') s += `<path d="M${x} ${y + 18} q12 -6 25 0 t25 0 M${x} ${y + 34} q12 -6 25 0 t25 0" class="onda"/>`;
    if (c.t === 'estrada' || c.ponte) s += `<path d="M${x} ${y + C / 2} H${x + C}" class="faixa"/>`;
    if (ICO[c.t]) s += `<g transform="translate(${x + C / 2} ${y + C / 2})" class="${c.queimado ? 'ruina' : ''}">${ICO[c.t]}</g>`;
    if (c.aceiro) s += `<path d="M${x + 6} ${y + 6} L${x + C - 6} ${y + C - 6} M${x + C - 6} ${y + 6} L${x + 6} ${y + C - 6}" class="aceiro-x"/>`;
    if (c.fogo) s += `<g class="fogo f${c.fogo}">${chamas(x, y, c.fogo)}</g>`;
    if (isAlc) s += `<rect x="${x + 3}" y="${y + 3}" width="${C - 6}" height="${C - 6}" rx="6" class="alcance"/>`;
    if (isAlvo) s += `<rect x="${x + 3}" y="${y + 3}" width="${C - 6}" height="${C - 6}" rx="6" class="alvo m-${UI.modo}"/>`;
    s += '</g>';
  });
  // fumaça levada pelo vento
  const v = S.vento;
  S.mapa.forEach((c, i) => { if (c.fogo >= 2) { const x = (i % W) * C + C / 2, y = Math.floor(i / W) * C + C / 2; s += `<circle cx="${x + v.dx * 28}" cy="${y + v.dy * 28}" r="${10 + c.fogo * 4}" class="fumaca"/>`; } });
  // unidades
  Object.entries(S.unidades).forEach(([kk, u]) => {
    const x = u.x * C + C / 2, y = u.y * C + C / 2, sel = kk === UI.sel;
    s += `<g class="unid u-${kk} ${sel ? 'sel' : ''} ${u.ferida ? 'ferida' : ''}" data-act="selecionar" data-arg="${kk}" transform="translate(${x} ${y})"><circle r="17"/>${kk === 'pipa' ? '<rect x="-11" y="-6" width="15" height="11" rx="2" class="u-i"/><rect x="4" y="-3" width="7" height="8" class="u-i"/><circle cx="-6" cy="7" r="3" class="u-r"/><circle cx="6" cy="7" r="3" class="u-r"/>' : '<circle cy="-4" r="4" class="u-i"/><path d="M-8 9 Q-8 1 0 1 Q8 1 8 9Z" class="u-i"/><path d="M-6 -7 H6" class="u-cap"/>'}</g>`;
  });
  if (UI.chuvaHeli) { const [hx, hy] = UI.chuvaHeli; s += `<g class="heli-agua">${Array.from({ length: 16 }, (_, i) => `<path d="M${hx * C + (i % 4) * 25 + 6} ${hy * C + Math.floor(i / 4) * 25} l-4 14"/>`).join('')}</g>`; UI.chuvaHeli = null; }
  // rosa dos ventos
  s += `<g transform="translate(${W * C - 34} 34)" class="rosa"><circle r="24"/><path d="M0 0 L${v.dx * 18} ${v.dy * 18}" class="seta-v"/><circle cx="${v.dx * 18}" cy="${v.dy * 18}" r="4" class="ponta-v"/><text y="38">vento</text></g>`;
  svg.innerHTML = s;
}

const ARTE = {
  fogo: '<rect width="320" height="110" fill="#2b1a14"/><path d="M0 110 V70 L40 50 L80 66 L120 40 L170 62 L210 44 L260 64 L320 46 V110Z" fill="#1b120e"/>' + Array.from({ length: 9 }, (_, i) => { const x = 20 + i * 36, h = 30 + (i % 3) * 14; return `<path d="M${x} 100 Q${x - 14} ${100 - h / 2} ${x} ${100 - h} Q${x + 14} ${100 - h / 2} ${x} 100Z" fill="${i % 2 ? '#f2a03a' : '#e2562d'}"/>`; }).join(''),
  vila: '<rect width="320" height="110" fill="#f0c08a"/><path d="M0 110 V80 L30 60 L60 80 V110Z M80 110 V76 L110 56 L140 76 V110Z M200 110 V78 L230 58 L260 78 V110Z" fill="#7a4a2f"/><circle cx="270" cy="30" r="16" fill="#fbe08a"/>',
  cinza: '<rect width="320" height="110" fill="#5a5552"/>' + Array.from({ length: 12 }, (_, i) => `<path d="M${10 + i * 27} 110 V${70 + (i % 3) * 10}" stroke="#2a2624" stroke-width="5"/>`).join(''),
};
function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
function renderTopo() {
  if (!S) { $('#status').innerHTML = ''; return; }
  const focos = S.mapa.filter(c => c.fogo).length, casas = contarCasas(), mata = S.mapa.filter(c => (c.t === 'mata' || c.t === 'campo') && !c.queimado && !c.fogo).length;
  $('#status').innerHTML = `<span>Turno <b>${S.turno}</b></span><span class="st-fogo">Focos <b>${focos}</b></span><span>Casas <b>${casas}/${S.totalCasas}</b></span><span>Mata <b>${Math.round(mata / S.totalMata * 100)}%</b></span><span>Vento <b>${S.vento.nome}</b></span>`;
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}
function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  const pips = (n, m, cls) => `<span class="pips ${cls}">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const bloq = !!S.fila.length || !!S.fim;
  const ficha = (k) => {
    const u = S.unidades[k], U = UNIDADES[k], sel = UI.sel === k;
    let modos = '';
    if (sel) {
      if (k === 'pipa') modos = b('modo', 'Andar', 'mover', UI.modo === 'mover' ? 'on' : '', bloq) + b('modo', `Jatear água (1) · ${u.agua}/${TANQUE}`, 'jatear', UI.modo === 'jatear' ? 'on' : '', bloq || u.agua < 1 || u.pa < 1) + b('encher', 'Encher no rio (1)', '', '', bloq || !pertoDoRio(u) || u.agua >= TANQUE || u.pa < 1);
      else modos = b('modo', 'Andar', 'mover', UI.modo === 'mover' ? 'on' : '', bloq) + b('modo', 'Abrir aceiro (2)', 'aceiro', UI.modo === 'aceiro' ? 'on' : '', bloq || u.pa < 2) + b('modo', 'Abafar fogo (1)', 'abafar', UI.modo === 'abafar' ? 'on' : '', bloq || u.pa < 1);
    }
    return `<div class="unid-ficha ${sel ? 'sel' : ''}" data-act="selecionar" data-arg="${k}"><div class="uf-cab"><b>${U.nome}</b>${pips(u.pa, U.pa + 1, 'pa')}</div>${u.ferida ? '<p class="perigo">Recuperando da fumaça.</p>' : ''}${k === 'pipa' ? `<div class="tanque">Água ${pips(u.agua, TANQUE, 'agua')}</div>` : ''}${sel ? `<p class="nota">${U.desc}</p><div class="modos">${modos}</div>` : ''}</div>`;
  };
  let h = `<h2>Comando</h2>${ficha('pipa')}${ficha('equipe')}
    <div class="unid-ficha heli ${UI.modo === 'heli' ? 'sel' : ''}"><div class="uf-cab"><b>Helicóptero</b>${pips(S.heli.cargas, CARGAS_HELI, 'agua')}</div><p class="nota">Joga água num quadrado de 2×2 em qualquer lugar do mapa: −2 no fogo. Uma vez por turno.</p>${b('modo', UI.modo === 'heli' ? 'Escolha o lugar no mapa…' : 'Chamar o helicóptero', 'heli', UI.modo === 'heli' ? 'on' : '', bloq || S.heli.cargas < 1 || S.heli.usouNoTurno)}</div>`;
  if (UI.ultimoDado) { const u = UI.ultimoDado; h += `<p class="dado-linha"><span class="dado">${u.r}</span>${u.ok ? 'Abafado!' : 'O fogo resistiu.'}</p>`; UI.ultimoDado = null; }
  h += `<div class="acoes">${b('passar', 'Passar o turno (o fogo anda)', '', 'prim fogo-b', bloq)}</div>
    <p class="nota legenda"><span class="lg-alc"></span> onde pode andar · <span class="lg-alvo"></span> onde pode agir · aceiro = ✕ · azul = molhado</p>`;
  p.innerHTML = h;
}
function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.modal) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  const chave = c.titulo + c.texto.length + S.fila.length; if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}"><button class="x" data-act="fechar" aria-label="Fechar">×</button>
    <svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte] || ARTE.fogo}</svg>
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div><div class="ops">${b('fechar', S.fila.length > 1 ? 'Continuar' : 'Ao trabalho', '', 'prim')}</div></div></div>`;
  const f = el.querySelector('.ops .btn'); if (f) f.focus({ preventScroll: true });
}
function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.fogo}</svg><h1>Brigada</h1><p class="tag">O fogo não espera. Nem o vento.</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar o combate', '', 'prim') : ''}${b('novo', 'Novo incêndio', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota" style="text-align:center">Recorde: <b>${rec}</b> pontos</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário do combate')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, começar outro incêndio', '', 'alerta') : b('pedirNovo', 'Novo incêndio')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Objetivo.</b> Apagar o incêndio salvando o máximo de casas da vila e de mata. O jogo acaba quando não sobra nenhum foco.</p>
      <p><b>Sua vez.</b> Selecione uma equipe, escolha o que ela faz e clique no mapa. <b>Caminhão-pipa</b> (4 ações): anda bem nas estradas, jateia água numa casa vizinha (−2 no fogo, e a casa fica molhada) e enche o tanque perto do rio. <b>Brigadistas</b> (3 ações): andam por qualquer terreno sem fogo, abrem <b>aceiro</b> (2 ações: a casa nunca mais queima) e abafam fogo fraco (1 no fogo: 3+ no dado; 2 no fogo: 5+). <b>Helicóptero</b>: ${CARGAS_HELI} lançamentos na partida, um por turno, num quadrado 2×2.</p>
      <p><b>O fogo anda.</b> Ao passar o turno, cada foco cresce (até 3) e tenta passar para os vizinhos: mata e casas pegam com 4+, campo seco com 3+. <b>A favor do vento</b> fica 2 mais fácil, contra o vento 2 mais difícil, fogo forte 1 mais fácil, casa molhada 2 mais difícil. Na diagonal, só se o vento empurrar. Rio, estrada, pedreira e aceiro não queimam, mas o fogo forte (3) solta <b>fagulhas</b>: com 5+ no dado, abre um foco 2 casas adiante, a favor do vento, mesmo por cima do rio. Cada terreno queima por alguns turnos e vira cinza.</p>
      <p><b>Perigos.</b> O depósito de gás da vila explode se pegar fogo. Equipes ao lado de fogo forte podem passar mal com a fumaça e perder um turno.</p>
      <p><b>O tempo.</b> A cada turno, 2 dados: chuva (2), garoa (3), o vento vira (4–5), voluntários com +1 ação (10) ou rajada de vento (11–12).</p>
      <p><b>Pontos.</b> 20 por casa salva, 2 por ponto percentual de mata salva e um bônus por apagar rápido.</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário do combate</h2><ol class="diario">${S.diario.slice().reverse().map(l => `<li><b>Turno ${l.t}.</b> ${esc(l.txt)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim;
    h = `<div class="janela fim"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[f.casas === S.totalCasas ? 'vila' : 'cinza']}</svg>
      <h2>${f.titulo}</h2><p>O último foco foi apagado no turno ${S.turno - 1}.</p>
      <p class="nota">Casas salvas: <b>${f.casas}/${S.totalCasas}</b> · mata preservada: <b>${f.pMata}%</b></p>
      <div class="pontos-fim">${f.pontos}<small>pontos</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota" style="text-align:center">Recorde: ${f.rec}</p>`}
      <div class="acoes">${b('novo', 'Novo incêndio', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}
function render() { renderTopo(); renderMapa(); renderPainel(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && !o.fim ? o : null; } catch (e) { return null; } }

function act(n, a) {
  switch (n) {
    case 'novo': UI.confirmarNovo = false; UI.modal = null; novoJogo(); break;
    case 'continuar': S = carregar(); UI.modal = null; break;
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'som': SOM.alternar(); break;
    case 'selecionar': if (S && S.unidades[a] && UI.modo !== 'heli') { if (UI.sel !== a) UI.modo = 'mover'; UI.sel = a; } break;
    case 'modo': if (a === 'heli') { if (UI.modo === 'heli') { UI.modo = 'mover'; UI.sel = UI.selAnterior || 'pipa'; } else { UI.selAnterior = UI.sel; UI.modo = 'heli'; } } else UI.modo = a; break;
    case 'cel': { const [x, y] = a.split(',').map(Number); clicar(x, y); break; }
    case 'encher': encher(); break;
    case 'passar': UI.modo = 'mover'; passarTurno(); break;
    case 'fechar': if (S && S.fila.length) S.fila.shift(); break;
  }
  salvar(); render();
}
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  // clicar numa unidade no mapa seleciona; nos demais casos, a célula decide
  ev.preventDefault(); act(el.dataset.act, el.dataset.arg);
});
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (UI.modal && S) act('fecharModal'); else if (S && S.fila.length) act('fechar'); else if (UI.modo !== 'mover') act('modo', 'mover'); });

window.brigada = { get S() { return S; }, act, UI, render, alcancaveis, alvosAcao };
render();
}
