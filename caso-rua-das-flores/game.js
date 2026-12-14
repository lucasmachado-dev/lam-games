'use strict';
/* O Caso da Rua das Flores — investigação solo, decidida nos dados.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHAVE = 'caso-flores-v1', CHAVE_REC = 'caso-flores-recorde', CHAVE_SOM = 'caso-flores-som';
const DIAS = 7, ACOES = 3;

/* ---------------- os suspeitos, os esconderijos e as horas ----------------
   Cada traço divide os seis suspeitos ao meio (cabelo: 2 de cada cor),
   e a combinação dos quatro traços é diferente para cada um. */
const SUSP = [
  { nome: 'Dona Lurdes', prof: 'padeira', f: true, chapeu: true, alto: false, canhoto: false, cabelo: 'grisalho', pele: 1, roupa: '#c98a5a' },
  { nome: 'Seu Armando', prof: 'farmacêutico', f: false, chapeu: false, alto: true, canhoto: true, cabelo: 'grisalho', pele: 0, roupa: '#5b7a8f' },
  { nome: 'Marta', prof: 'professora', f: true, chapeu: true, alto: true, canhoto: false, cabelo: 'ruivo', pele: 0, roupa: '#6b5a85' },
  { nome: 'Zeca', prof: 'carteiro', f: false, chapeu: true, alto: false, canhoto: true, cabelo: 'castanho', pele: 2, roupa: '#c9a24a' },
  { nome: 'Dr. Olavo', prof: 'prefeito', f: false, chapeu: false, alto: true, canhoto: false, cabelo: 'castanho', pele: 3, roupa: '#3a3f4a' },
  { nome: 'Bia', prof: 'florista', f: true, chapeu: false, alto: false, canhoto: true, cabelo: 'ruivo', pele: 1, roupa: '#5d8a4b' },
];
const LUGARES = [
  { nome: 'Coreto da praça', curto: 'Coreto' },
  { nome: 'Torre da igreja', curto: 'Torre' },
  { nome: 'Estufa da florista', curto: 'Estufa' },
  { nome: 'Depósito da estação', curto: 'Depósito' },
  { nome: 'Barco no rio', curto: 'Barco' },
  { nome: 'Porão da prefeitura', curto: 'Porão' },
];
const HORAS = [0, 1, 2, 3, 4, 5].map(i => ({ de: 8 + i * 2, ate: 10 + i * 2 }));
const hTxt = i => `${HORAS[i].de}h–${HORAS[i].ate}h`;
const ONDE_ALIBI = ['na padaria', 'no mercado', 'na escola', 'no consultório', 'na barbearia', 'no correio', 'na casa da irmã', 'no ensaio da banda', 'na feira'];
const TRACOS = ['chapeu', 'alto', 'canhoto', 'cabelo'];

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .1, f = 3000, tipo = 'highpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    papel: () => ruido(.18, .07),
    dado: () => { for (let i = 0; i < 5; i++) ruido(.03, .12, 2400, 'bandpass', i * .06); },
    pista: () => { tom(587, .2, 'sine', .08); tom(880, .35, 'sine', .07, .12); },
    nada: () => tom(220, .3, 'triangle', .06),
    sino: () => { tom(660, 1.2, 'sine', .07); tom(990, .9, 'sine', .03); },
    vitoria: () => { [523, 659, 784, 1047].forEach((f, i) => tom(f, .4, 'triangle', .08, i * .12)); },
    derrota: () => { tom(330, .4, 'sawtooth', .05); tom(247, .6, 'sawtooth', .05, .3); },
    tecla: () => { for (let i = 0; i < 4; i++) ruido(.04, .09, 1800, 'bandpass', i * .09); },
  };
  return { tocar(n) { try { sons[n] && sons[n](); } catch (e) { } }, get mudo() { return mudo; }, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } } };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, confirmarNovo: false, acusar: { s: null, l: null, h: null } };

function novoJogo() {
  S = { v: 1, fase: 'jogo', sol: { s: d(6) - 1, l: d(6) - 1, h: d(6) - 1 }, dia: 1, acoes: ACOES, pistas: [], alibis: SUSP.map(() => []), revistado: LUGARES.map(() => ''),
    marcas: {}, chuva: false, feira: false, fila: [], erros: 0, fim: null, nPista: 0 };
  diaNovo(true);
}
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'papel'); }
function pista(txt, fonte, tipo, extra = {}) { S.nPista++; S.pistas.push({ n: S.nPista, dia: S.dia, txt, fonte, tipo, ...extra }); }

/* ---------------- pistas ---------------- */
function textoTraco(t, valor, s) {
  const f = s ? s.f : null; // concordância: as testemunhas dizem "a pessoa"
  if (t === 'chapeu') return valor ? 'a pessoa usava chapéu' : 'a pessoa estava sem chapéu';
  if (t === 'alto') return valor ? 'a pessoa era alta' : 'a pessoa era baixa';
  if (t === 'canhoto') return valor ? 'a pessoa carregava a sacola na mão esquerda (canhota)' : 'a pessoa carregava a sacola na mão direita (destra)';
  if (t === 'cabelo') return `a pessoa tinha cabelo ${valor}`;
  return f;
}
// uma afirmação sobre o culpado; mentirosa = falsa
function tracoDoCulpado(mentira) {
  const c = SUSP[S.sol.s], t = pick(TRACOS);
  let v = c[t];
  if (mentira) v = t === 'cabelo' ? pick(['grisalho', 'ruivo', 'castanho'].filter(x => x !== c.cabelo)) : !v;
  return { t, v, txt: textoTraco(t, v) };
}
// "o troféu ainda estava lá às X" (roubo depois) ou "já tinha sumido às Y" (roubo antes)
function pistaHora(forte) {
  const h = S.sol.h, op = [];
  for (let k = 1; k <= h; k++) op.push({ tipo: 'depois', k, txt: `às ${HORAS[k].de}h o troféu ainda estava na vitrine da prefeitura`, f: h - k });
  for (let k = h; k <= 4; k++) op.push({ tipo: 'antes', k, txt: `às ${HORAS[k].ate}h a vitrine já estava vazia`, f: k - h });
  if (!op.length) return null;
  if (forte) { const m = Math.min(...op.map(o => o.f)); return pick(op.filter(o => o.f === m)); }
  return pick(op);
}
function gerarAlibi(i) {
  const culpado = i === S.sol.s, h = S.sol.h, len = d(2) + 1; // 2 ou 3 faixas
  const faixas = [];
  for (let a = 0; a + len - 1 <= 5; a++) faixas.push([a, a + len - 1]);
  const cobre = ([a, b]) => a <= h && h <= b;
  let pool = culpado ? faixas.filter(f => !cobre(f)) : (Math.random() < .6 ? faixas.filter(cobre) : faixas.filter(f => !cobre(f)));
  if (!pool.length) pool = faixas.filter(f => !cobre(f));
  // não repetir um álibi que já foi dado
  const dados = S.alibis[i];
  const novos = pool.filter(([a, b]) => !dados.some(x => x.a === a && x.b === b));
  const [a, b] = pick(novos.length ? novos : pool);
  const onde = pick(ONDE_ALIBI);
  return { a, b, onde };
}

/* ---------------- ações ---------------- */
function gastar() { S.acoes--; }
function interrogar(i) {
  if (S.fase === 'fim' || S.fila.length || S.acoes < 1) return;
  i = +i; const s = SUSP[i], r = d(6), culpado = i === S.sol.s;
  gastar(); SOM.tocar('dado');
  let txt, bom = true;
  if (r === 1) { txt = `${s.nome} cruzou os braços e não quis conversar hoje.`; bom = false; }
  else if (r <= 3) {
    const p = tracoDoCulpado(culpado);
    txt = `“Eu vi alguém saindo da prefeitura com uma sacola… ${p.txt}.”`;
    pista(`Segundo ${s.nome}, ${p.txt}.`, i, 'traco', { traco: p.t, valor: p.v });
    S.marcas['s' + i] = S.marcas['s' + i] || '';
  } else {
    const al = gerarAlibi(i); S.alibis[i].push(al);
    txt = `“Das ${HORAS[al.a].de}h às ${HORAS[al.b].ate}h eu estava ${al.onde}. Tem gente que me viu lá.”`;
    pista(`Álibi de ${s.nome}: das ${HORAS[al.a].de}h às ${HORAS[al.b].ate}h estava ${al.onde}.`, i, 'alibi', { a: al.a, b: al.b });
  }
  card({ tipo: 'interrogatorio', s: i, titulo: `Interrogatório: ${s.nome}`, texto: txt, dado: r, bom, som: bom ? 'pista' : 'nada' });
}
function revistar(i) {
  if (S.fase === 'fim' || S.fila.length || S.acoes < 1) return;
  i = +i; if (S.revistado[i]) return;
  const L = LUGARES[i], r = d(6), dado = r - (S.chuva ? 1 : 0);
  gastar(); SOM.tocar('dado');
  let txt, bom = true;
  if (dado < 3) { txt = `Vocês procuraram no ${L.nome.toLowerCase()}, mas ${S.chuva ? 'a chuva atrapalhou e ' : ''}não deu para revistar direito. Dá para tentar de novo.`; bom = false; }
  else if (i === S.sol.l) {
    S.revistado[i] = 'v'; S.marcas['l' + i] = 'v';
    LUGARES.forEach((_, j) => { if (j !== i && !S.marcas['l' + j]) S.marcas['l' + j] = 'x'; });
    const p = tracoDoCulpado(false);
    const marca = { chapeu: p.v ? 'um fio de feltro de chapéu' : 'nenhum fio de chapéu, só cabelos soltos', alto: p.v ? 'a marca de uma mão numa viga alta' : 'pegadas curtas, de passos pequenos', canhoto: p.v ? 'o nó do pano amarrado por um canhoto' : 'o nó do pano amarrado por um destro', cabelo: `um fio de cabelo ${p.v}` }[p.t];
    txt = `<b>O troféu está aqui!</b> Embrulhado num pano velho, escondido no ${L.nome.toLowerCase()}. Perto dele: ${marca}.`;
    pista(`O troféu foi achado no ${L.nome.toLowerCase()}. Perto dele: ${marca}, ou seja, ${p.txt}.`, 'esconderijo', 'traco', { traco: p.t, valor: p.v, certa: true });
    SOM.tocar('sino');
  } else {
    S.revistado[i] = 'x'; S.marcas['l' + i] = 'x';
    txt = `Vocês reviraram o ${L.nome.toLowerCase()} de cima a baixo. O troféu não está aqui.`;
  }
  card({ tipo: 'revista', l: i, titulo: L.nome, texto: txt, dado: r, menos: S.chuva ? 1 : 0, bom, som: bom ? 'pista' : 'nada' });
}
function vizinhanca() {
  if (S.fase === 'fim' || S.fila.length || S.acoes < 1) return;
  const r = d(6), t = r + (S.feira ? 1 : 0);
  gastar(); SOM.tocar('dado');
  let txt, bom = true;
  if (t <= 2) { txt = pick(['A vizinhança só quer falar do preço do tomate.', 'Dona Cotinha jura que foi um disco voador. Não ajudou muito.', 'Todo mundo tem uma teoria, e nenhuma bate com a outra.']); bom = false; }
  else if (t <= 5) {
    const p = pistaHora(t === 5);
    if (p) { txt = `O sacristão lembrou: “${p.txt}.”`; pista(`Pela vizinhança: ${p.txt}.`, 'vizinhança', 'hora', { op: p.tipo, k: p.k }); }
    else { txt = 'Ninguém lembra de nada sobre o horário.'; bom = false; }
  } else {
    const p = tracoDoCulpado(false);
    txt = `O dono da banca de jornal viu tudo de longe: “${p.txt}.”`;
    pista(`Pela vizinhança (banca de jornal): ${p.txt}.`, 'vizinhança', 'traco', { traco: p.t, valor: p.v });
  }
  card({ tipo: 'vizinhanca', titulo: 'Ouvindo a vizinhança', texto: txt, dado: r, mais: S.feira ? 1 : 0, bom, som: bom ? 'pista' : 'nada' });
}

function acusar() {
  const A = UI.acusar; if (A.s === null || A.l === null || A.h === null || S.fila.length || S.fase === 'fim') return;
  const certos = (A.s === S.sol.s) + (A.l === S.sol.l) + (A.h === S.sol.h);
  UI.modal = null;
  if (certos === 3) return fimJogo(true);
  S.erros++;
  SOM.tocar('derrota');
  card({ tipo: 'acusacao', titulo: 'O delegado não se convenceu', texto: `“Tem coisa errada nessa história”, disse o delegado. <b>${certos} de 3</b> ${certos === 1 ? 'parte está certa' : 'partes estão certas'}, mas ele não diz quais.<br>Refazer a papelada custou <b>3 ações</b>.`, bom: false });
  for (let k = 0; k < 3; k++) { if (S.acoes > 0) S.acoes--; else if (S.dia < DIAS) { S.dia++; S.acoes = ACOES - 1; } }
  if (S.acoes <= 0 && S.dia >= DIAS) S.apos = 'fuga';
}

function fimDoDia() {
  if (S.fase === 'fim' || S.fila.length || S.acoes > 0) return;
  if (S.dia >= DIAS) { S.apos = null; return fimJogo(false); }
  S.dia++; S.acoes = ACOES; diaNovo(false);
}
function diaNovo(primeiro) {
  S.chuva = false; S.feira = false;
  if (primeiro) {
    card({ tipo: 'abertura', titulo: 'O troféu sumiu!', texto: `Na manhã depois da Festa das Flores, a vitrine da prefeitura amanheceu vazia: o troféu de prata da festa foi roubado.<br><br>O delegado lhe dá <b>${DIAS} dias</b> e <b>${ACOES} ações por dia</b> para descobrir <b>quem</b> levou, <b>onde</b> escondeu e <b>a que horas</b> foi o roubo. Depois disso, o culpado foge da cidade.<br><br>Cuidado: <b>o culpado mente</b> quando dá testemunho.`, som: 'sino' });
    return;
  }
  const r = d(6);
  if (r === 1) { S.chuva = true; card({ tipo: 'evento', arte: 'chuva', titulo: `Dia ${S.dia}: chuva`, texto: 'Choveu a manhã inteira. Revistar esconderijos fica mais difícil hoje: <b>−1 no dado</b>.' }); }
  else if (r === 2) { S.feira = true; card({ tipo: 'evento', arte: 'feira', titulo: `Dia ${S.dia}: dia de feira`, texto: 'A cidade inteira está na feira, e todo mundo quer conversar: <b>+1 para ouvir a vizinhança</b> hoje.' }); }
  else if (r === 3) {
    const p = tracoDoCulpado(false);
    pista(`Carta anônima: ${p.txt}.`, 'carta', 'traco', { traco: p.t, valor: p.v });
    card({ tipo: 'evento', arte: 'carta', titulo: `Dia ${S.dia}: uma carta anônima`, texto: `Alguém passou um bilhete por baixo da porta da delegacia: “${p.txt}.”` });
  } else card({ tipo: 'evento', arte: 'manha', titulo: `Dia ${S.dia}`, texto: `Faltam <b>${DIAS - S.dia + 1}</b> dia${DIAS - S.dia + 1 > 1 ? 's' : ''} para o culpado fugir.` });
}

function fimJogo(venceu) {
  const restantes = venceu ? S.acoes + (DIAS - S.dia) * ACOES : 0;
  const pontos = venceu ? 50 + restantes * 10 + (S.erros ? 0 : 30) : 0;
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = pontos > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  const titulo = !venceu ? 'O culpado fugiu' : pontos >= 220 ? 'Detetive lendário' : pontos >= 160 ? 'Faro de detetive' : pontos >= 110 ? 'Caso encerrado' : 'Resolvido por pouco';
  S.fim = { venceu, pontos, titulo, novoRec, rec: Math.max(rec, pontos), restantes };
  S.fase = 'fim'; S.fila = []; UI.modal = 'fim';
  SOM.tocar(venceu ? 'vitoria' : 'derrota');
}

/* ---------------- desenho ---------------- */
const PELE = ['#f3d2b3', '#e2b48c', '#c68d62', '#8a5a3a'];
const COR_CAB = { grisalho: '#b8b4ac', ruivo: '#c2562a', castanho: '#5a3a22' };
function retrato(s, w = 92) {
  const cab = COR_CAB[s.cabelo], y0 = s.alto ? 0 : 12; // os altos ficam mais para cima na régua
  const cabelo = s.f ? `<path d="M-17 ${4 + y0} Q-20 ${-26 + y0} 0 ${-27 + y0} Q20 ${-26 + y0} 17 ${4 + y0} L13 ${6 + y0} Q14 ${-14 + y0} 0 ${-16 + y0} Q-14 ${-14 + y0} -13 ${6 + y0}Z" fill="${cab}"/>`
    : `<path d="M-15 ${-8 + y0} Q-15 ${-26 + y0} 0 ${-26 + y0} Q15 ${-26 + y0} 15 ${-8 + y0} Q10 ${-17 + y0} 0 ${-17 + y0} Q-10 ${-17 + y0} -15 ${-8 + y0}Z" fill="${cab}"/>`;
  const chapeu = s.chapeu ? `<ellipse cx="0" cy="${-20 + y0}" rx="24" ry="5" fill="#2e2a26"/><path d="M-14 ${-20 + y0} Q-14 ${-36 + y0} 0 ${-36 + y0} Q14 ${-36 + y0} 14 ${-20 + y0}Z" fill="#2e2a26"/><path d="M-14 ${-24 + y0} H14" stroke="#a3261d" stroke-width="3"/>` : '';
  const regua = [0, 1, 2, 3].map(k => `<path d="M-40 ${-30 + k * 18} H40" stroke="#9aa3a8" stroke-width="1"/><text x="-38" y="${-32 + k * 18}" font-size="7" fill="#6e767b" font-family="monospace">1,${8 - k}0</text>`).join('');
  return `<svg viewBox="-40 -42 80 96" width="${w}" height="${w * 96 / 80}" aria-hidden="true"><rect x="-40" y="-42" width="80" height="96" fill="#dfe3e4"/>${regua}
    <g><path d="M-30 54 Q-30 ${22 + y0} 0 ${22 + y0} Q30 ${22 + y0} 30 54Z" fill="${s.roupa}"/><rect x="-5" y="${10 + y0}" width="10" height="14" fill="${PELE[s.pele]}"/>
    <ellipse cx="0" cy="${-4 + y0}" rx="14" ry="17" fill="${PELE[s.pele]}"/>${cabelo}<circle cx="-5" cy="${-5 + y0}" r="1.6" fill="#2a2622"/><circle cx="5" cy="${-5 + y0}" r="1.6" fill="#2a2622"/><path d="M-4 ${4 + y0} Q0 ${6 + y0} 4 ${4 + y0}" stroke="#2a2622" stroke-width="1.3" fill="none"/>${chapeu}</g>
    <rect x="-24" y="40" width="48" height="12" fill="#2a2622"/><text x="0" y="49" font-size="7.5" fill="#efe6d2" text-anchor="middle" font-family="monospace">${esc(s.nome.split(' ').pop().toUpperCase().slice(0, 9))}</text></svg>`;
}
const ICON_L = [
  '<path d="M8 40 H56 M12 40 V24 M52 40 V24 M8 24 L32 10 L56 24 Z M22 40 V30 H42 V40" class="tr"/>',
  '<path d="M24 56 V18 L32 6 L40 18 V56 Z M28 30 H36 M32 22 V38" class="tr"/><circle cx="32" cy="44" r="4" class="tr"/>',
  '<path d="M10 52 V26 Q32 6 54 26 V52 Z M10 36 H54 M32 14 V52" class="tr"/><path d="M20 50 q2 -8 6 0 M38 50 q2 -8 6 0" class="tr verde"/>',
  '<path d="M8 52 V24 H56 V52 Z M8 24 L16 14 H48 L56 24 M20 52 V34 H44 V52" class="tr"/>',
  '<path d="M6 40 H58 L50 50 H14 Z M30 40 V12 L46 34 H30" class="tr"/><path d="M4 56 q8 -4 16 0 t16 0 t16 0 t12 0" class="tr azul"/>',
  '<path d="M8 20 H56 V52 H8 Z M8 20 L32 8 L56 20 M18 52 V38 H28 V52 M38 30 H48 V40 H38 Z" class="tr"/>',
];
const ARTE = {
  vitrine: '<rect width="320" height="110" fill="#e9dcc0"/><rect x="110" y="16" width="100" height="80" fill="#cfe0e6" stroke="#3a2a18" stroke-width="4"/><path d="M130 86 H190" stroke="#3a2a18" stroke-width="3"/><path d="M150 30 l20 40 M180 24 l-30 56" stroke="#fff" stroke-width="2" opacity=".7"/><text x="160" y="62" text-anchor="middle" font-size="30" fill="#a3261d" font-family="Playfair Display, serif">?</text>',
  chuva: `<rect width="320" height="110" fill="#6f7f8c"/>${Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 37) % 330} ${(i * 19) % 90} l-6 16" stroke="#dbe6ee" stroke-width="2" opacity=".7"/>`).join('')}`,
  feira: `<rect width="320" height="110" fill="#f1d9a8"/>${[40, 130, 220].map((x, i) => `<path d="M${x} 50 L${x + 35} 30 L${x + 70} 50 Z" fill="${['#c2562a', '#5d8a4b', '#c9a24a'][i]}"/><rect x="${x + 5}" y="50" width="60" height="40" fill="#e9dcc0" stroke="#3a2a18" stroke-width="2"/>`).join('')}`,
  carta: '<rect width="320" height="110" fill="#5a4a3a"/><g transform="rotate(-6 160 55)"><rect x="100" y="24" width="120" height="66" fill="#f3ead2" stroke="#3a2a18" stroke-width="2"/><path d="M100 24 L160 64 L220 24" fill="none" stroke="#3a2a18" stroke-width="2"/><circle cx="160" cy="70" r="9" fill="#a3261d"/></g>',
  manha: '<rect width="320" height="110" fill="#f6dfb0"/><circle cx="250" cy="36" r="18" fill="#f2b65a"/><path d="M0 110 V70 H40 V58 L60 46 L80 58 V70 H120 V50 H150 V30 L160 18 L170 30 V50 H200 V66 H260 V54 H320 V110Z" fill="#7a6a58"/>',
};
function arteDe(c) {
  if (c.tipo === 'interrogatorio') return `<div class="foto-card">${retrato(SUSP[c.s], 96)}</div>`;
  if (c.tipo === 'revista') return `<svg class="arte" viewBox="0 0 320 110"><rect width="320" height="110" fill="#e9dcc0"/><g transform="translate(128 23)"><svg width="64" height="64" viewBox="0 0 64 64">${ICON_L[c.l]}</svg></g></svg>`;
  return `<svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte || 'vitrine']}</svg>`;
}

function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
const MARCA_TXT = { '': 'Sem marca', x: 'Descartado', '?': 'Suspeito', v: 'Certeza' };
const marcaBtn = k => { const m = S.marcas[k] || ''; return `<button class="marca m-${m === '?' ? 'q' : m || 'n'}" data-act="marcar" data-arg="${k}" title="Marcar: ${MARCA_TXT[m]} (clique para trocar)" aria-label="Marca: ${MARCA_TXT[m]}">${m === 'x' ? '✗' : m === 'v' ? '✓' : m === '?' ? '?' : '·'}</button>`; };
const podeAgir = () => S && S.fase !== 'fim' && !S.fila.length && S.acoes > 0;

function renderMural() {
  if (!S) { $('#suspeitos').innerHTML = $('#lugares').innerHTML = $('#horas').innerHTML = ''; $('#barbante').innerHTML = ''; return; }
  $('#suspeitos').innerHTML = SUSP.map((s, i) => {
    const m = S.marcas['s' + i] || '';
    const al = S.alibis[i].map(a => `<li>${HORAS[a.a].de}h–${HORAS[a.b].ate}h · ${esc(a.onde)}</li>`).join('');
    return `<article class="polaroid m-${m === '?' ? 'q' : m || 'n'}" id="pin-s${i}" style="--r:${[-2, 1.5, -1, 2, -1.5, 1][i]}deg">
      <span class="tacha"></span>${retrato(s)}
      <h3>${esc(s.nome)}</h3><p class="prof">${esc(s.prof)}</p>
      <p class="tracos">${s.chapeu ? 'chapéu' : 'sem chapéu'} · ${s.alto ? (s.f ? 'alta' : 'alto') : (s.f ? 'baixa' : 'baixo')} · ${s.canhoto ? (s.f ? 'canhota' : 'canhoto') : (s.f ? 'destra' : 'destro')} · ${s.cabelo === 'ruivo' && s.f ? 'ruiva' : s.cabelo}</p>
      ${al ? `<ul class="alibis" title="Álibis">${al}</ul>` : ''}
      <div class="linha">${b('interrogar', 'Interrogar', i, 'mini', !podeAgir())}${marcaBtn('s' + i)}</div></article>`;
  }).join('');
  $('#lugares').innerHTML = LUGARES.map((L, i) => {
    const m = S.marcas['l' + i] || '', rv = S.revistado[i];
    return `<article class="lugar m-${m === '?' ? 'q' : m || 'n'} ${rv ? 'rv-' + rv : ''}" id="pin-l${i}"><svg viewBox="0 0 64 64" aria-hidden="true">${ICON_L[i]}</svg><h3>${esc(L.nome)}</h3>
      <div class="linha">${rv ? `<span class="rv">${rv === 'v' ? 'Troféu aqui!' : 'Revistado'}</span>` : b('revistar', 'Revistar', i, 'mini', !podeAgir())}${marcaBtn('l' + i)}</div></article>`;
  }).join('');
  $('#horas').innerHTML = HORAS.map((h, i) => { const m = S.marcas['h' + i] || ''; return `<div class="hora m-${m === '?' ? 'q' : m || 'n'}" id="pin-h${i}"><span class="rel"><i style="transform:rotate(${(h.de % 12) * 30}deg)"></i></span><b>${hTxt(i)}</b>${marcaBtn('h' + i)}</div>`; }).join('');
  // barbante vermelho do troféu até o que você marcou como certeza ou suspeita
  requestAnimationFrame(desenharBarbante);
}
function desenharBarbante() {
  const mural = $('#mural'), svg = $('#barbante'); if (!S || !mural) return;
  const box = mural.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const t = $('#trofeu').getBoundingClientRect(), tx = t.left - box.left + t.width / 2, ty = t.top - box.top + 8;
  let h = '';
  Object.entries(S.marcas).forEach(([k, m]) => {
    if (m !== 'v' && m !== '?') return;
    const el = $('#pin-' + k); if (!el) return;
    const r = el.getBoundingClientRect(), x = r.left - box.left + r.width / 2, y = r.top - box.top + 8;
    const mx = (x + tx) / 2, my = Math.max(y, ty) + 30;
    h += `<path d="M${tx} ${ty} Q${mx} ${my} ${x} ${y}" class="fio ${m === '?' ? 'duvida' : ''}"/>`;
  });
  svg.innerHTML = h;
}

function renderTopo() {
  $('#dias').innerHTML = S ? Array.from({ length: DIAS }, (_, i) => `<i class="${i + 1 < S.dia || S.fase === 'fim' ? 'feito' : i + 1 === S.dia ? 'hoje' : ''}">${i + 1}</i>`).join('') : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}
function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  let h = '';
  if (S.fase === 'fim') {
    h = `<h2>${S.fim.venceu ? 'Caso encerrado' : 'Caso arquivado'}</h2><div class="acoes">${b('verfim', 'Ver o resultado', '', 'prim')}${b('novo', 'Novo caso')}</div>`;
  } else {
    h = `<h2>Dia ${S.dia} de ${DIAS}</h2>
      <div class="acoes-dia">Ações hoje: ${Array.from({ length: ACOES }, (_, i) => `<i class="${i < S.acoes ? 'on' : ''}"></i>`).join('')}${S.chuva ? '<span class="ev">chuva: −1 ao revistar</span>' : ''}${S.feira ? '<span class="ev">feira: +1 na vizinhança</span>' : ''}</div>
      ${S.acoes <= 0 && S.dia >= DIAS ? '<p class="aviso">Acabaram as ações. <b>Última chance: faça a acusação!</b></p>' : ''}
      <p class="nota">Clique em <b>Interrogar</b> num suspeito ou em <b>Revistar</b> num esconderijo, ou:</p>
      <div class="acoes">${b('vizinhanca', 'Ouvir a vizinhança', '', '', !podeAgir(), 'Pistas sobre o horário e, com sorte, sobre o culpado')}${S.acoes <= 0 && S.dia >= DIAS ? b('dormir', 'Desistir (o culpado foge)', '', '', !!S.fila.length) : S.acoes <= 0 ? b('dormir', 'Encerrar o dia', '', 'prim', !!S.fila.length) : ''}</div>
      <div class="acoes">${b('abrirAcusar', 'Fazer a acusação', '', 'acusar', !!S.fila.length)}</div>`;
  }
  h += `<h3>Caderno de pistas</h3>${S.pistas.length ? `<ol class="pistas">${S.pistas.slice().reverse().map(x => `<li class="p-${x.tipo}"><span class="n">${x.n}</span>${esc(x.txt)}</li>`).join('')}</ol>` : '<p class="nota">Nenhuma pista ainda.</p>'}
    <p class="nota dica">Dica: as marcas (· ✗ ? ✓) nos cartões são só suas, para organizar o raciocínio. O jogo marca sozinho apenas os esconderijos revistados.</p>`;
  p.innerHTML = h;
}
function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.modal) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  const chave = c.titulo + c.texto.length + S.fila.length;
  if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  const dado = c.dado ? `<div class="dados"><span class="dado">${c.dado}</span>${c.mais ? '<span class="mod">+1 feira</span>' : ''}${c.menos ? '<span class="mod">−1 chuva</span>' : ''}</div>` : '';
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}">
    <button class="x" data-act="fechar" aria-label="Fechar">×</button><span class="clipe"></span>${arteDe(c)}
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div>${dado}<div class="ops">${b('fechar', S.fila.length > 1 ? 'Continuar' : 'Anotar', '', 'prim')}</div></div></div>`;
  const f = el.querySelector('.ops .btn'); if (f) f.focus({ preventScroll: true });
}
function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.vitrine}</svg><h1>O Caso da Rua das Flores</h1><p class="tag">Quem levou o troféu? Onde escondeu? A que horas?</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar o caso', '', 'prim') : ''}${b('novo', 'Novo caso', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota">Recorde: <b>${rec}</b> pontos</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, abandonar e começar outro caso', '', 'alerta') : b('pedirNovo', 'Novo caso')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>O caso.</b> O troféu da Festa das Flores foi roubado. Descubra <b>quem</b> levou (6 suspeitos), <b>onde</b> escondeu (6 esconderijos) e <b>a que horas</b> (6 faixas de horário, das 8h às 20h). Você tem ${DIAS} dias com ${ACOES} ações cada.</p>
      <p><b>Interrogar</b> um suspeito (1 dado): 1, a pessoa não fala; 2–3, ela dá um testemunho sobre a aparência do ladrão; 4–6, ela dá um álibi, dizendo onde estava numa faixa de horário. <b>O culpado mente no testemunho</b>, e o álibi dele nunca cobre a hora do roubo.</p>
      <p><b>Revistar</b> um esconderijo (1 dado): 3 ou mais e você revista direito. Se o troféu estiver lá, você o encontra e acha uma pista certeira sobre o ladrão.</p>
      <p><b>Ouvir a vizinhança</b> (1 dado): pistas sobre o horário (“às 12h o troféu ainda estava lá”, “às 16h já tinha sumido”) e, com um 6, uma pista sobre o ladrão.</p>
      <p><b>Deduzir.</b> Cada suspeito tem 4 traços: chapéu, altura, mão (canhoto ou destro) e cor do cabelo. Testemunhos e pistas dizem traços do ladrão. Se dois testemunhos se contradizem, um deles veio do culpado. Quando souber a hora, todo suspeito com um álibi que cobre essa hora está inocente.</p>
      <p><b>Acusar.</b> A qualquer momento. Se errar, o delegado diz quantas das três partes estão certas, mas você perde 3 ações. Quando as ações do último dia acabam, ainda dá para fazer uma última acusação; se ela errar, o culpado foge.</p>
      <p><b>Pontos.</b> 50 por resolver, +10 por ação que sobrou, +30 se acertar de primeira.</p></div>`;
  } else if (UI.modal === 'acusar') {
    const A = UI.acusar, opt = (k, i, lab, sel) => `<button class="opc ${sel ? 'on' : ''}" data-act="escolherAcusar" data-arg="${k}:${i}">${lab}</button>`;
    h = `<div class="janela acusa"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>A acusação</h2>
      <h3>Quem levou o troféu?</h3><div class="opcs">${SUSP.map((s, i) => opt('s', i, esc(s.nome), A.s === i)).join('')}</div>
      <h3>Onde está escondido?</h3><div class="opcs">${LUGARES.map((L, i) => opt('l', i, esc(L.curto), A.l === i)).join('')}</div>
      <h3>A que horas foi o roubo?</h3><div class="opcs">${HORAS.map((_, i) => opt('h', i, hTxt(i), A.h === i)).join('')}</div>
      <p class="nota">Se errar, você perde 3 ações e descobre quantas partes acertou.</p>
      <div class="acoes">${b('acusar', 'Acusar!', '', 'acusar', A.s === null || A.l === null || A.h === null)}</div></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim, s = SUSP[S.sol.s];
    h = `<div class="janela fim ${f.venceu ? 'vit' : 'der'}"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button>
      <div class="jornal"><small>Gazeta da Rua das Flores</small><h2>${f.venceu ? `${esc(s.nome)} roubou o troféu!` : `${esc(s.nome)} fugiu com o troféu`}</h2>
      <div class="jornal-corpo">${retrato(s, 110)}<p>${f.venceu ? `A investigação descobriu que ${esc(s.nome)}, ${esc(s.prof)}, levou o troféu da vitrine entre <b>${hTxt(S.sol.h)}</b> e o escondeu no <b>${esc(LUGARES[S.sol.l].nome.toLowerCase())}</b>.${f.restantes ? ` O caso foi resolvido com ${f.restantes} ações de folga.` : ''}` : `O delegado ainda procura pistas. Foi ${esc(s.nome)}, ${esc(s.prof)}, entre ${hTxt(S.sol.h)}, e o troféu estava no ${esc(LUGARES[S.sol.l].nome.toLowerCase())}.`}</p></div></div>
      <h3 class="titulo-fim">${f.titulo}</h3><div class="pontos-fim">${f.pontos}<small>pontos</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota" style="text-align:center">Recorde: ${f.rec}</p>`}
      <div class="acoes">${b('novo', 'Novo caso', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}
function render() { renderTopo(); renderMural(); renderPainel(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && o.fase !== 'fim' ? o : null; } catch (e) { return null; } }

function act(n, a) {
  switch (n) {
    case 'novo': UI.confirmarNovo = false; UI.modal = null; UI.acusar = { s: null, l: null, h: null }; novoJogo(); break;
    case 'continuar': S = carregar(); UI.modal = null; break;
    case 'regras': UI.modal = 'regras'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'verfim': UI.modal = 'fim'; break;
    case 'som': SOM.alternar(); break;
    case 'interrogar': interrogar(a); break;
    case 'revistar': revistar(a); break;
    case 'vizinhanca': vizinhanca(); break;
    case 'dormir': fimDoDia(); break;
    case 'marcar': { if (!S || S.fase === 'fim') break; const ordem = ['', 'x', '?', 'v']; const m = S.marcas[a] || ''; S.marcas[a] = ordem[(ordem.indexOf(m) + 1) % 4]; SOM.tocar('tecla'); break; }
    case 'abrirAcusar': UI.modal = 'acusar'; break;
    case 'escolherAcusar': { const [k, i] = a.split(':'); UI.acusar[k] = +i; break; }
    case 'acusar': acusar(); break;
    case 'fechar':
      if (S && S.fila.length) { S.fila.shift(); if (S.fila[0]) SOM.tocar(S.fila[0].som || 'papel'); }
      if (S && !S.fila.length && S.apos === 'fuga') { S.apos = null; fimJogo(false); }
      else if (S && !S.fila.length && S.fase !== 'fim' && S.acoes <= 0 && S.dia < DIAS) fimDoDia();
      break;
  }
  salvar(); render();
}
document.addEventListener('click', ev => { const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; ev.preventDefault(); act(el.dataset.act, el.dataset.arg); });
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (UI.modal && S) act('fecharModal'); else if (S && S.fila.length) act('fechar'); });
window.addEventListener('resize', () => { if (S) desenharBarbante(); });

window.casoFlores = { get S() { return S; }, act, UI, render };
render();
}
