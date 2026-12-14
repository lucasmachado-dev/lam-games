'use strict';
/* Faroleiro — dez noites de tempestade num farol, decididas nos dados.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHAVE = 'faroleiro-v1', CHAVE_REC = 'faroleiro-recorde', CHAVE_SOM = 'faroleiro-som';
const NOITES = 10, VIG = 3, ALVO = 6, CX = 350, CY = 350;

/* ---------------- dados do jogo ---------------- */
const NAVIOS = {
  pesqueiro: { nome: 'Pesqueiro', vidas: 4, mod: 0, desc: 'Pequeno e comum.' },
  veleiro: { nome: 'Veleiro', vidas: 6, mod: 1, desc: 'Ágil: +1 na guia.' },
  cargueiro: { nome: 'Cargueiro', vidas: 14, mod: -1, desc: 'Pesado: −1 na guia.' },
  passageiros: { nome: 'Navio de passageiros', vidas: 40, mod: -2, desc: 'Muita gente a bordo, difícil de manobrar: −2 na guia.' },
  suprimentos: { nome: 'Barco de suprimentos', vidas: 3, mod: 0, desc: 'Traz 6 óleo e 2 peças se chegar ao porto.' },
};
const LUZ = {
  fraca: { nome: 'Fraca', oleo: 2, mod: -1, desc: 'Economiza óleo, mas os navios enxergam pior.' },
  normal: { nome: 'Normal', oleo: 3, mod: 0, desc: 'O padrão.' },
  forte: { nome: 'Forte', oleo: 5, mod: 2, desc: '+2 em todas as guias, mas gasta muito óleo e cansa mais.' },
};
const TEMPO = [
  { k: 'calma', nome: 'Mar calmo', mod: 0 },
  { k: 'vento', nome: 'Ventania', mod: -1 },
  { k: 'tempestade', nome: 'Tempestade', mod: -3 },
];
const SETORES = ['Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste', 'Norte', 'Nordeste'];

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'sine', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .15, f = 800, tipo = 'lowpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    onda: () => { ruido(1.6, .08, 500); },
    dado: () => { for (let i = 0; i < 5; i++) ruido(.04, .12, 2600, 'bandpass', i * .06); },
    sino: () => { tom(880, 1.4, 'sine', .08); tom(1320, 1, 'sine', .03, .02); },
    buzina: () => { tom(110, 1.1, 'sawtooth', .05); tom(138, 1.1, 'sawtooth', .035); },
    salvo: () => { tom(523, .25, 'triangle', .08); tom(659, .25, 'triangle', .08, .14); tom(784, .4, 'triangle', .08, .28); },
    naufragio: () => { ruido(.9, .25, 300); tom(180, .9, 'sawtooth', .04, .1, 70); },
    trovao: () => { ruido(2.2, .3, 160); },
    chama: () => { ruido(.5, .1, 1800, 'bandpass'); },
    papel: () => { ruido(.18, .07, 3500, 'highpass'); },
  };
  return {
    tocar(n) { try { sons[n] && sons[n](); } catch (e) { } },
    get mudo() { return mudo; },
    alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } },
  };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, confirmarNovo: false, angulo: 0, ultimo: 0, rapido: false };

function novoJogo() {
  S = { v: 1, noite: 1, fase: 'dia', oleo: 10, pecas: 2, cansaco: 0, integ: 4, luz: 'normal', feito: null, salvos: 0, vidas: 0, perdidos: 0, vidasPerdidas: 0,
    prox: 1, navios: [], tempo: 'calma', neblina: false, vig: 1, atencao: 0, avivar: false, apagado: false, naufOntem: 0, fila: [], diario: [], fim: null, hist: [] };
  prever();
  card({ arte: 'farol', titulo: 'A temporada de tempestades', texto: `Você é o faroleiro da Ilha do Corvo. Por <b>${NOITES} noites</b>, navios vão cruzar o recife e depender da sua luz para chegar ao porto.<br><br>De dia, escolha <b>uma</b> tarefa e a força da luz. De noite, em três vigílias, use a sua atenção para sinalizar os navios mais difíceis. Cuidado com o óleo, com o farol e com o seu cansaço.` });
}
function diario(t) { S.diario.push({ n: S.noite, t }); if (S.diario.length > 200) S.diario.shift(); }
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'papel'); }

// os "dados do mar" de cada noite: quantos navios, de onde e quão forte é o tempo
function prever() {
  const n = S.noite, r = d(6) + (n >= 7 ? 1 : 0);
  S.tempo = r <= 2 ? 'calma' : r <= 4 ? 'vento' : 'tempestade';
  S.neblina = false;
  const qtd = Math.min(6, 1 + d(3) + Math.floor((n - 1) / 3));
  S.navios = [];
  const usados = new Set();
  const novo = tipo => {
    let setor, vig, t = 0;
    do { setor = d(8) - 1; vig = d(VIG); t++; } while (usados.has(setor + ':' + vig) && t < 40);
    usados.add(setor + ':' + vig);
    S.navios.push({ id: S.prox++, tipo, setor, ang: setor * 45 + (Math.random() - .5) * 26, vig, sinal: 0, st: 'mar', dado: null });
  };
  for (let i = 0; i < qtd; i++) {
    const r2 = d(6);
    novo(n >= 5 && r2 === 6 && d(2) === 1 ? 'passageiros' : r2 >= 5 ? 'cargueiro' : r2 >= 3 ? 'pesqueiro' : 'veleiro');
  }
  if (n % 3 === 0) novo('suprimentos');
  S.navios.sort((a, b) => a.vig - b.vig);
}

/* ---------------- regras ---------------- */
const tempo = () => TEMPO.find(t => t.k === S.tempo);
const atencaoMax = () => S.cansaco >= 6 ? 0 : S.cansaco >= 4 ? 1 : 2;
// de dia, prevê o farol apagado se não houver óleo para a luz escolhida
const apagado = () => S.fase === 'dia' ? S.oleo < LUZ[S.luz].oleo : S.apagado;
function mods(nv) {
  const lst = [];
  const T = NAVIOS[nv.tipo];
  if (apagado()) lst.push(['Farol apagado', -4]); else if (LUZ[S.luz].mod) lst.push([`Luz ${LUZ[S.luz].nome.toLowerCase()}`, LUZ[S.luz].mod]);
  if (tempo().mod) lst.push([tempo().nome, tempo().mod]);
  if (S.neblina) lst.push(['Neblina', -1]);
  if (T.mod) lst.push([T.nome, T.mod]);
  if (S.integ <= 0 && !apagado()) lst.push(['Lente quebrada', -2]);
  if (S.cansaco >= 5) lst.push(['Olhos pesados', -1]);
  if (nv.sinal) lst.push([`Sinal${nv.sinal > 1 ? ' ×2' : ''}`, nv.sinal * 2]);
  if (S.avivar) lst.push(['Chama avivada', 1]);
  return lst;
}
const somaMods = nv => mods(nv).reduce((a, m) => a + m[1], 0);
function chance(nv) { const precisa = ALVO - somaMods(nv); let ok = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= precisa) ok++; return Math.round(ok / 36 * 100); }

function tarefa(k) {
  if (S.fase !== 'dia' || S.feito) return;
  if (k === 'descansar') { const antes = S.cansaco; S.cansaco = Math.max(0, S.cansaco - 2); S.feito = `Você dormiu a tarde inteira (cansaço ${antes} → ${S.cansaco}).`; }
  else if (k === 'consertar') { if (S.pecas < 1 || S.integ >= 4) return; S.pecas--; const a = S.integ; S.integ = Math.min(4, S.integ + 2); S.feito = `Você trocou vidros e parafusos da lente (farol ${a} → ${S.integ}).`; }
  else if (k === 'recolher') {
    const r = d(6), bonus = S.naufOntem, t = r + bonus; let ach;
    if (t <= 2) ach = 'nada que preste';
    else if (t <= 4) { S.pecas++; ach = '1 peça'; }
    else if (t <= 6) { S.oleo += 2; ach = '2 de óleo'; }
    else { S.oleo += 2; S.pecas++; ach = '2 de óleo e 1 peça'; }
    S.feito = `Você andou pela praia (dado ${r}${bonus ? ` +${bonus} pelos destroços` : ''}) e achou ${ach}.`;
    SOM.tocar('dado');
  } else return;
  diario(S.feito);
}

function acender() {
  if (S.fase !== 'dia' || S.fila.length) return;
  const L = LUZ[S.luz];
  if (S.oleo >= L.oleo) { S.oleo -= L.oleo; S.apagado = false; }
  else { S.apagado = true; S.oleo = 0; }
  S.fase = 'noite'; S.vig = 1; S.atencao = atencaoMax(); S.avivar = false; S.resNoite = { salvos: 0, perdidos: 0, vidas: 0, linhas: [] };
  SOM.tocar(S.apagado ? 'naufragio' : 'chama');
  diario(S.apagado ? 'Faltou óleo: o farol ficou apagado.' : `Farol aceso, luz ${L.nome.toLowerCase()}.`);
  if (S.apagado) card({ arte: 'apagado', titulo: 'Sem óleo', texto: 'O tanque está seco. O farol não acende, e os navios vão passar pelo recife no escuro: <b>−4 em todas as guias</b>. Se chegar óleo durante a noite, você pode reacender.', bom: false });
  if (!S.atencao) card({ arte: 'cansaco', titulo: 'Exausto', texto: 'Você está tão cansado que cochila na cadeira. Não vai conseguir sinalizar nenhum navio esta noite.', bom: false });
}
function sinalizar(id) {
  const nv = S.navios.find(n => n.id === +id);
  if (!nv || S.fase !== 'noite' || S.atencao < 1 || nv.vig !== S.vig || nv.st !== 'mar' || nv.sinal >= 2) return;
  S.atencao--; nv.sinal++; SOM.tocar('sino');
}
function avivar() { if (S.fase !== 'noite' || S.atencao < 1 || S.avivar || S.oleo < 1 || S.apagado) return; S.atencao--; S.oleo--; S.avivar = true; SOM.tocar('chama'); }
// reacende com a luz escolhida, ou com a mais forte que o óleo pagar
function luzPossivel() { const ordem = ['forte', 'normal', 'fraca']; return ordem.slice(ordem.indexOf(S.luz)).find(k => S.oleo >= LUZ[k].oleo) || null; }
function reacender() {
  if (S.fase !== 'noite' || !S.apagado) return;
  const k = luzPossivel(); if (!k) return;
  S.luz = k; S.oleo -= LUZ[k].oleo; S.apagado = false;
  diario(`Farol reaceso no meio da noite, luz ${LUZ[k].nome.toLowerCase()}.`);
  SOM.tocar('chama');
}
function remendar() { if (S.fase !== 'noite' || S.atencao < 1 || S.pecas < 1 || S.integ >= 4) return; S.atencao--; S.pecas--; S.integ++; SOM.tocar('papel'); }

function passarVigilia() {
  if (S.fase !== 'noite' || S.fila.length) return;
  const chegam = S.navios.filter(n => n.vig === S.vig && n.st === 'mar');
  const linhas = [], R = S.resNoite;
  chegam.forEach(nv => {
    const T = NAVIOS[nv.tipo], a = d(6), b = d(6), m = somaMods(nv), ok = a + b + m >= ALVO;
    nv.dado = [a, b, m]; nv.st = ok ? 'salvo' : 'naufragou';
    if (ok) {
      S.salvos++; S.vidas += T.vidas; R.salvos++; R.vidas += T.vidas;
      let extra = '';
      if (nv.tipo === 'suprimentos') { S.oleo += 6; S.pecas += 2; extra = ` Descarregaram <b>6 óleo e 2 peças</b>.${S.apagado && S.vig < VIG ? ' Agora dá para <b>reacender o farol</b>!' : ''}`; }
      linhas.push({ ok, txt: `<b>${T.nome}</b> (${SETORES[nv.setor].toLowerCase()}): ${a} + ${b} ${m >= 0 ? '+' : '−'} ${Math.abs(m)} = <b>${a + b + m}</b>. Chegou ao porto com ${T.vidas} pessoas.${extra}`, d: [a, b] });
    } else {
      S.perdidos++; S.vidasPerdidas += T.vidas; R.perdidos++;
      const resgate = nv.tipo !== 'passageiros' && d(6) >= 5;
      if (resgate) { S.vidas += Math.ceil(T.vidas / 2); R.vidas += Math.ceil(T.vidas / 2); }
      linhas.push({ ok, txt: `<b>${T.nome}</b> (${SETORES[nv.setor].toLowerCase()}): ${a} + ${b} ${m >= 0 ? '+' : '−'} ${Math.abs(m)} = <b>${a + b + m}</b>. Bateu nas pedras.${resgate ? ` Você puxou ${Math.ceil(T.vidas / 2)} náufragos para a praia.` : ''}`, d: [a, b] });
    }
    diario(`${T.nome} ${ok ? 'chegou ao porto' : 'naufragou'}.`);
  });
  // a tempestade castiga o farol
  let dano = '';
  const rd = d(6);
  if (!S.apagado && ((S.tempo === 'tempestade' && rd <= 2) || (S.tempo === 'vento' && rd === 1))) {
    S.integ = Math.max(0, S.integ - 1);
    dano = S.integ === 0 ? 'Uma rajada estilhaçou a lente! Até consertar, <b>−2 em todas as guias</b>.' : `Uma rajada rachou um vidro da lente (farol ${S.integ}/4).`;
    diario('A tempestade danificou a lente.');
  }
  const sv = linhas.filter(l => l.ok).length;
  SOM.tocar('dado');
  setTimeout(() => SOM.tocar(sv === linhas.length ? 'salvo' : 'naufragio'), 450);
  if (S.tempo === 'tempestade') setTimeout(() => { relampago(); }, 200);
  const titulo = `${S.vig}ª vigília`;
  S.vig++; S.avivar = false; S.atencao = atencaoMax();
  if (linhas.length || dano) card({ arte: linhas.length && sv < linhas.length ? 'naufragio' : 'porto', titulo, texto: (linhas.length ? `<ul class="res">${linhas.map(l => `<li class="${l.ok ? 'ok' : 'nok'}">${l.txt}</li>`).join('')}</ul>` : '<p>Nenhum navio nesta vigília.</p>') + (dano ? `<p class="dano">${dano}</p>` : ''), bom: !linhas.length || sv === linhas.length });
  if (S.vig > VIG) fimDaNoite();
}

function fimDaNoite() {
  const R = S.resNoite;
  S.cansaco = Math.min(6, S.cansaco + 1 + (S.luz === 'forte' && !S.apagado ? 1 : 0));
  S.naufOntem = R.perdidos;
  S.hist.push({ n: S.noite, salvos: R.salvos, perdidos: R.perdidos, vidas: R.vidas });
  card({ arte: 'amanhecer', titulo: `Fim da noite ${S.noite}`, texto: `O dia clareia sobre o mar. Navios salvos: <b>${R.salvos}</b>; perdidos: <b>${R.perdidos}</b>. Vidas salvas esta noite: <b>${R.vidas}</b>.<br>Seu cansaço agora é <b>${S.cansaco}</b>.` });
  S.fase = 'manha';
}

function amanhecer() {
  if (S.noite >= NOITES) return fimJogo();
  S.noite++; S.fase = 'dia'; S.feito = null; S.apagado = false;
  prever();
  if (S.noite >= 2 && d(3) === 1) evento();
}
function evento() {
  const e = pick(['neblina', 'pescador', 'trinca', 'gaivotas', 'carta']);
  if (e === 'neblina') { S.neblina = true; S.tempo = 'calma'; card({ arte: 'neblina', titulo: 'Neblina', texto: 'Uma neblina grossa cobre o mar. O vento parou, mas os navios mal vão enxergar a luz: <b>mar calmo e −1 em todas as guias</b> esta noite.' }); }
  else if (e === 'pescador') { S.oleo += 2; card({ arte: 'porto', titulo: 'Um velho pescador', texto: 'Um pescador que você salvou numa noite dessas rema até a ilha e deixa uma lata: <b>+2 de óleo</b>.', bom: true }); }
  else if (e === 'trinca') { S.integ = Math.max(0, S.integ - 1); card({ arte: 'farol', titulo: 'Vidro trincado', texto: `O frio da madrugada trincou um vidro da lente. <b>Farol ${S.integ}/4.</b>`, bom: false }); }
  else if (e === 'gaivotas') { S.cansaco = Math.max(0, S.cansaco - 1); card({ arte: 'amanhecer', titulo: 'Manhã bonita', texto: 'O sol saiu e as gaivotas voltaram. Você toma o café olhando o mar: <b>−1 de cansaço</b>.', bom: true }); }
  else { S.pecas++; card({ arte: 'porto', titulo: 'Carta da capitania', texto: 'O barco do correio deixou uma carta agradecendo pelo trabalho, e uma caixa de ferramentas: <b>+1 peça</b>.', bom: true }); }
}

function fimJogo() {
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = S.vidas > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(S.vidas)); } catch (e) { }
  const total = S.salvos + S.perdidos, taxa = total ? S.salvos / total : 0;
  const titulo = taxa >= .85 ? 'Lenda do recife' : taxa >= .7 ? 'Guardião da costa' : taxa >= .5 ? 'Faroleiro de confiança' : taxa >= .3 ? 'Aprendiz do farol' : 'Luz apagada';
  S.fim = { titulo, taxa, novoRec, rec: Math.max(rec, S.vidas) };
  S.fase = 'fim'; S.fila = []; UI.modal = 'fim';
  SOM.tocar('buzina');
}

/* ---------------- desenho ---------------- */
function rnd(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
const polar = (r, ang) => [CX + r * Math.cos(ang * Math.PI / 180), CY + r * Math.sin(ang * Math.PI / 180)];
const R_VIG = { 2: 318, 1: 252, 0: 196 }; // distância do navio conforme faltam 2, 1 ou 0 vigílias

function desenharFixos() {
  const r = rnd(11);
  let o = '';
  for (let i = 0; i < 46; i++) { const x = r() * 700, y = r() * 700, w = 14 + r() * 26; o += `<path d="M${x} ${y} q${w / 2} -6 ${w} 0" class="onda" style="animation-delay:${(r() * 4).toFixed(2)}s"/>`; }
  $('#ondas').innerHTML = o;
  let p = '';
  const r2 = rnd(5);
  for (let i = 0; i < 34; i++) {
    const ang = i * (360 / 34) + r2() * 6, rad = 150 + r2() * 26, [x, y] = polar(rad, ang), s = 7 + r2() * 9;
    const pts = Array.from({ length: 6 }, (_, k) => { const a = k / 6 * Math.PI * 2, rr = s * (.7 + r2() * .5); return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
    p += `<polygon points="${pts}" class="pedra"/><circle cx="${x}" cy="${y}" r="${s + 5}" class="espuma" style="animation-delay:${(r2() * 3).toFixed(2)}s"/>`;
  }
  $('#pedras').innerHTML = p;
  $('#ilha').innerHTML = `<path d="M285 330 Q290 275 345 272 Q405 268 418 320 Q432 372 395 408 Q350 440 305 410 Q270 385 285 330Z" class="areia"/>
    <path d="M298 335 Q302 290 346 288 Q396 285 404 326 Q414 368 386 394 Q350 420 314 398 Q290 378 298 335Z" class="grama"/>
    <path d="M352 418 L352 466 M342 466 H362" class="pier"/><rect x="340" y="426" width="24" height="44" class="pier-tab"/>
    <rect x="314" y="372" width="20" height="16" class="casa"/><path d="M311 373 L324 362 L337 373Z" class="telhado"/>`;
  $('#torre').innerHTML = `<circle cx="350" cy="350" r="22" class="torre-base"/><circle cx="350" cy="350" r="15" class="torre-topo"/><circle cx="350" cy="350" r="7" id="lampada"/>`;
  let c = '';
  const r3 = rnd(9);
  for (let i = 0; i < 70; i++) c += `<path d="M${(r3() * 760 - 30).toFixed(0)} ${(r3() * 700).toFixed(0)} l-10 22" style="animation-delay:${(r3()).toFixed(2)}s"/>`;
  $('#chuva').innerHTML = c;
}

function barco(tipo) {
  const cores = { pesqueiro: '#d98a3d', veleiro: '#e9e3d0', cargueiro: '#8f3b32', passageiros: '#f3f0e6', suprimentos: '#4f8a5b' };
  const cor = cores[tipo];
  if (tipo === 'veleiro') return `<path d="M-13 -4 L9 -4 L15 0 L9 4 L-13 4Z" fill="#6b4a2f"/><path d="M-6 0 L6 -12 L6 12Z" fill="${cor}" stroke="#2a2a2a" stroke-width="1"/>`;
  if (tipo === 'cargueiro') return `<path d="M-22 -7 L14 -7 L22 0 L14 7 L-22 7Z" fill="${cor}" stroke="#1a1a1a" stroke-width="1.2"/><rect x="-14" y="-5" width="7" height="10" fill="#c9a24a"/><rect x="-5" y="-5" width="7" height="10" fill="#4f6d8f"/><rect x="4" y="-5" width="6" height="10" fill="#c9a24a"/><rect x="-21" y="-4" width="5" height="8" fill="#e9e3d0"/>`;
  if (tipo === 'passageiros') return `<path d="M-26 -8 L16 -8 L26 0 L16 8 L-26 8Z" fill="${cor}" stroke="#1a1a1a" stroke-width="1.2"/><rect x="-18" y="-5" width="26" height="10" rx="2" fill="#4f6d8f"/>${[-14, -8, -2, 4].map(x => `<circle cx="${x}" cy="0" r="1.6" fill="#ffe9a8"/>`).join('')}<circle cx="-22" cy="0" r="3" fill="#b3402e"/>`;
  return `<path d="M-14 -5 L8 -5 L15 0 L8 5 L-14 5Z" fill="${cor}" stroke="#1a1a1a" stroke-width="1.2"/><rect x="-8" y="-3.5" width="8" height="7" fill="#efe6d2"/>${tipo === 'suprimentos' ? '<path d="M5 -3 V3 M2 0 H8" stroke="#fff" stroke-width="1.6"/>' : ''}`;
}

function posNavio(nv) {
  if (S.fase === 'dia' || S.fase === 'manha' && nv.st === 'mar') return polar(R_VIG[2] + 10, nv.ang);
  if (nv.st === 'salvo') return polar(112, nv.ang);
  if (nv.st === 'naufragou') return polar(166, nv.ang);
  const falta = Math.max(0, Math.min(2, nv.vig - S.vig));
  return polar(R_VIG[falta], nv.ang);
}

function renderMar() {
  const svg = $('#mar');
  svg.classList.toggle('de-dia', !S || S.fase === 'dia' || S.fase === 'fim');
  svg.classList.toggle('tempestade', !!S && S.tempo === 'tempestade' && S.fase === 'noite');
  svg.classList.toggle('vento', !!S && S.tempo === 'vento' && S.fase === 'noite');
  svg.classList.toggle('neblina', !!S && S.neblina);
  svg.classList.toggle('apagado', !!S && (S.apagado || S.fase !== 'noite'));
  svg.classList.toggle('luz-forte', !!S && S.luz === 'forte');
  svg.classList.toggle('luz-fraca', !!S && S.luz === 'fraca');
  svg.classList.toggle('lente-quebrada', !!S && S.integ <= 0);
  if (!S) { $('#navios').innerHTML = ''; $('#previsao').innerHTML = ''; return; }
  // de dia: setas da previsão
  let pv = '';
  if (S.fase === 'dia') S.navios.forEach(nv => {
    const [x, y] = polar(300, nv.ang), [x2, y2] = polar(255, nv.ang);
    pv += `<path d="M${x} ${y} L${x2} ${y2}" class="seta"/><text x="${polar(338, nv.ang)[0]}" y="${polar(338, nv.ang)[1] + 5}" class="vig-n">${nv.vig}</text>`;
  });
  $('#previsao').innerHTML = pv;
  // navios persistentes: andam com transição
  const g = $('#navios'), vistos = new Set();
  const visiveis = S.fase === 'manha' ? S.navios.filter(n => n.st !== 'mar') : S.navios;
  visiveis.forEach(nv => {
    vistos.add('nv' + nv.id);
    let el = g.querySelector('#nv' + nv.id);
    const [x, y] = posNavio(nv), rot = nv.ang + 180;
    if (!el) {
      el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      el.id = 'nv' + nv.id; el.dataset.ang = nv.ang;
      const [sx, sy] = polar(380, nv.ang);
      el.style.transform = `translate(${sx}px,${sy}px) rotate(${rot}deg)`;
      el.innerHTML = `<g class="casco">${barco(nv.tipo)}</g><circle r="30" class="alvo-clique"/>`;
      g.appendChild(el);
      el.getBoundingClientRect();
    }
    el.setAttribute('class', `navio st-${nv.st} ${S.fase === 'noite' && nv.vig === S.vig && nv.st === 'mar' ? 'agora' : ''} ${nv.sinal ? 'sinal' + nv.sinal : ''}`);
    if (S.fase === 'noite' && nv.vig === S.vig && nv.st === 'mar') { el.dataset.act = 'sinal'; el.dataset.arg = nv.id; } else { delete el.dataset.act; }
    el.style.transform = `translate(${x}px,${y}px) rotate(${nv.st === 'naufragou' ? rot + 70 : rot}deg)`;
  });
  [...g.children].forEach(el => { if (!vistos.has(el.id)) el.remove(); });
}

// a luz gira de verdade e revela os navios por onde passa
function loop(t) {
  const dt = UI.ultimo ? Math.min(.1, (t - UI.ultimo) / 1000) : 0; UI.ultimo = t;
  const acesa = S && S.fase === 'noite' && !S.apagado;
  const vel = !S ? 30 : S.luz === 'forte' ? 62 : S.luz === 'fraca' ? 34 : 46;
  UI.angulo = (UI.angulo + vel * dt) % 360;
  const f = $('#feixe'); if (f) f.setAttribute('transform', `rotate(${UI.angulo.toFixed(2)} ${CX} ${CY})`);
  const largura = S && S.luz === 'forte' ? 34 : S && S.luz === 'fraca' ? 18 : 26;
  $('#navios').querySelectorAll('.navio').forEach(el => {
    let luz = .2;
    if (!S || S.fase !== 'noite') luz = 1;
    else if (acesa) { const dif = Math.abs(((+el.dataset.ang - UI.angulo) % 360 + 540) % 360 - 180); const dif2 = Math.abs(((+el.dataset.ang - UI.angulo - 180) % 360 + 540) % 360 - 180); luz = .18 + .82 * Math.max(0, 1 - dif / largura, .45 * (1 - dif2 / largura)); }
    el.style.setProperty('--luz', luz.toFixed(3));
  });
  requestAnimationFrame(loop);
}
function relampago() { const r = $('#relampago'); r.classList.remove('flash'); r.getBoundingClientRect(); r.classList.add('flash'); setTimeout(() => SOM.tocar('trovao'), 300); }

const ARTE = {
  farol: `<rect width="320" height="110" fill="#14324a"/><circle cx="270" cy="24" r="10" fill="#efe6d2"/><path d="M150 30 L320 0 L320 60Z" fill="#ffe9a8" opacity=".35"/><path d="M140 100 L146 34 H162 L168 100Z" fill="#efe6d2"/><path d="M143 70 H165 M144 52 H164" stroke="#b3402e" stroke-width="7"/><rect x="144" y="22" width="20" height="13" fill="#ffe9a8"/><path d="M142 22 L154 12 L166 22Z" fill="#b3402e"/><path d="M0 110 Q60 92 120 100 Q170 108 200 98 Q260 88 320 104 V110Z" fill="#0a1a26"/>`,
  porto: `<rect width="320" height="110" fill="#e7cf9c"/><rect y="70" width="320" height="40" fill="#3f7c96"/><path d="M0 72 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#cfe3ea" stroke-width="2" fill="none"/><rect x="40" y="56" width="120" height="8" fill="#6b4a2f"/><path d="M50 64 V90 M150 64 V90" stroke="#6b4a2f" stroke-width="5"/><g transform="translate(220 74) scale(2.2)"><path d="M-14 -5 L8 -5 L15 0 L8 5 L-14 5Z" fill="#d98a3d" stroke="#1a1a1a"/><rect x="-8" y="-3.5" width="8" height="7" fill="#efe6d2"/></g>`,
  naufragio: `<rect width="320" height="110" fill="#0f2433"/><path d="M0 110 V84 Q40 70 80 84 T160 82 T240 84 T320 80 V110Z" fill="#081620"/>${[60, 120, 200, 250].map(x => `<path d="M${x} 92 l10 -22 l12 14 l8 -10 l10 18Z" fill="#2a2f33"/>`).join('')}<g transform="translate(160 70) rotate(28)"><path d="M-40 -10 L30 -10 L44 0 L30 10 L-40 10Z" fill="#8f3b32" stroke="#000" stroke-width="2"/><rect x="-20" y="-7" width="26" height="14" fill="#c9a24a"/></g><path d="M120 92 q12 -8 24 0 M180 96 q12 -8 24 0" stroke="#cfe3ea" stroke-width="2" fill="none"/>`,
  amanhecer: `<rect width="320" height="110" fill="#f0c98e"/><circle cx="160" cy="92" r="36" fill="#f6a65a"/><rect y="88" width="320" height="22" fill="#3f6d86"/><path d="M0 90 q20 -4 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#f6d6a0" stroke-width="2" fill="none"/><path d="M60 40 q6 -6 12 0 q6 -6 12 0 M230 30 q5 -5 10 0 q5 -5 10 0" stroke="#3a3a3a" stroke-width="2" fill="none"/>`,
  neblina: `<rect width="320" height="110" fill="#8fa2ad"/><path d="M140 100 L146 40 H162 L168 100Z" fill="#c7d1d6"/><rect x="144" y="28" width="20" height="13" fill="#fff3c2" opacity=".7"/>${[20, 45, 70, 92].map((y, i) => `<rect x="${-40 + i * 30}" y="${y}" width="380" height="16" rx="8" fill="#e6ecef" opacity=".45"/>`).join('')}`,
  apagado: `<rect width="320" height="110" fill="#05090d"/><path d="M140 100 L146 40 H162 L168 100Z" fill="#1f262c"/><rect x="144" y="28" width="20" height="13" fill="#2b3036"/><path d="M0 110 Q60 92 120 100 Q170 108 200 98 Q260 88 320 104 V110Z" fill="#0b141b"/>`,
  cansaco: `<rect width="320" height="110" fill="#1d2a36"/><g transform="translate(160 62)"><rect x="-40" y="10" width="80" height="30" rx="6" fill="#6b4a2f"/><circle cy="-10" r="20" fill="#e2b48c"/><path d="M-10 -10 q5 4 10 0 M2 -10 q5 4 10 0" stroke="#2a2622" stroke-width="2" fill="none"/><path d="M-22 -22 q22 -18 44 0" fill="#3a3a3a"/></g><text x="215" y="40" font-family="IM Fell English, serif" font-size="22" fill="#efe6d2">z z z</text>`,
};

/* ---------------- interface ---------------- */
function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
const marcas = (n, max, cls) => `<span class="marcas ${cls}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
function recursos() {
  return `<div class="recursos">
    <div class="r" title="Óleo da lâmpada"><span class="ic ic-oleo"></span><b>${S.oleo}</b><small>óleo</small></div>
    <div class="r" title="Peças de reparo"><span class="ic ic-peca"></span><b>${S.pecas}</b><small>peças</small></div>
    <div class="r" title="Estado da lente (0 = quebrada: −2 nas guias)"><span class="ic ic-farol"></span><b>${S.integ}/4</b><small>farol</small></div>
    <div class="r ${S.cansaco >= 4 ? 'alerta' : ''}" title="Cansaço (4+: 1 atenção por vigília; 5+: −1 nas guias; 6: sem atenção)"><span class="ic ic-cansaco"></span><b>${S.cansaco}/6</b><small>cansaço</small></div>
  </div>`;
}
function navioLinha(nv, acoes) {
  const T = NAVIOS[nv.tipo], ch = chance(nv);
  return `<li class="nv-l st-${nv.st}"><span class="nv-ico"><svg viewBox="-28 -14 56 28">${barco(nv.tipo)}</svg></span>
    <div><b>${T.nome}</b> <small>${SETORES[nv.setor]} · ${T.vidas} pessoas</small>${nv.tipo === 'suprimentos' ? '<small class="sup"> · traz suprimentos</small>' : ''}
    ${nv.st === 'mar' ? `<div class="chance"><span class="barra"><i style="width:${ch}%" class="${ch < 40 ? 'baixa' : ch < 70 ? 'media' : ''}"></i></span>${ch}%${nv.sinal ? ` <span class="sn">sinalizado${nv.sinal > 1 ? ' ×2' : ''}</span>` : ''}</div>` : `<div class="chance ${nv.st}">${nv.st === 'salvo' ? 'No porto' : 'Nas pedras'}</div>`}</div>${acoes || ''}</li>`;
}

function renderTopo() {
  $('#noites').innerHTML = S ? Array.from({ length: NOITES }, (_, i) => { const n = i + 1, h = S.hist[i]; return `<i class="${n < S.noite || (n === S.noite && S.fase === 'manha') ? 'feita' : n === S.noite ? 'hoje' : ''}" title="Noite ${n}${h ? `: ${h.salvos} salvos, ${h.perdidos} perdidos` : ''}">${h ? `<b>${h.salvos}</b>${h.perdidos ? `<em>${h.perdidos}</em>` : ''}` : n}</i>`; }).join('') : '';
  $('#placar').innerHTML = S ? `<span><b>${S.vidas}</b> vidas salvas</span><span class="sv">${S.salvos} navios · ${S.perdidos} perdidos</span>` : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}

function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  const T = tempo();
  let h = '';
  if (S.fase === 'dia') {
    const L = LUZ[S.luz];
    h += `<h2>Dia ${S.noite}</h2>${recursos()}
      <h3>Previsão para a noite</h3>
      <p class="prev"><span class="tempo t-${S.tempo}">${S.neblina ? 'Neblina' : T.nome}</span> ${T.mod || S.neblina ? `<small>${T.mod + (S.neblina ? -1 : 0)} nas guias</small>` : '<small>sem penalidade</small>'}</p>
      <ul class="navios">${S.navios.map(nv => navioLinha(nv, `<span class="vg" title="Chega na ${nv.vig}ª vigília">${nv.vig}ª</span>`)).join('')}</ul>
      <p class="nota">Os números no mapa dizem em qual vigília cada navio chega ao recife.</p>
      <h3>Tarefa do dia <small>(escolha uma)</small></h3>`;
    if (S.feito) h += `<p class="feito">${esc(S.feito)}</p>`;
    else h += `<div class="tarefas">${b('tarefa', '<b>Descansar</b><small>−2 cansaço</small>', 'descansar', '', S.cansaco === 0)}${b('tarefa', '<b>Consertar</b><small>1 peça: +2 farol</small>', 'consertar', '', S.pecas < 1 || S.integ >= 4)}${b('tarefa', `<b>Recolher destroços</b><small>óleo ou peças${S.naufOntem ? `, +${S.naufOntem} no dado` : ''}</small>`, 'recolher')}</div>`;
    h += `<h3>Força da luz</h3><div class="luzes">${Object.entries(LUZ).map(([k, l]) => `<button class="luz ${S.luz === k ? 'on' : ''}" data-act="luz" data-arg="${k}" title="${esc(l.desc)}"><b>${l.nome}</b><small>${l.oleo} óleo · ${l.mod > 0 ? '+' : ''}${l.mod || '±0'}</small></button>`).join('')}</div>
      <p class="nota">${esc(L.desc)}${S.oleo < L.oleo ? ' <b class="perigo">Óleo insuficiente: o farol vai ficar apagado!</b>' : ''}</p>
      <div class="acoes">${b('acender', 'Acender o farol', '', 'prim', !!S.fila.length)}</div>`;
  } else if (S.fase === 'noite') {
    const agora = S.navios.filter(n => n.vig === S.vig && n.st === 'mar'), depois = S.navios.filter(n => n.vig > S.vig && n.st === 'mar'), ja = S.navios.filter(n => n.st !== 'mar');
    h += `<h2>Noite ${S.noite} · ${S.vig}ª vigília</h2>${recursos()}
      <div class="atencao">Atenção nesta vigília: ${marcas(S.atencao, 2, 'at')} <small>${atencaoMax() < 2 ? '(o cansaço tira atenção)' : ''}</small></div>
      <p class="nota">${S.apagado ? 'O farol está apagado.' : `${T.nome}${S.neblina ? ' com neblina' : ''}, luz ${LUZ[S.luz].nome.toLowerCase()}.`} Cada navio precisa de <b>2 dados + bônus ≥ ${ALVO}</b> para passar pelo recife.</p>
      <h3>Chegando ao recife agora</h3>${agora.length ? `<ul class="navios">${agora.map(nv => navioLinha(nv, b('sinal', 'Sinalizar +2', nv.id, 'mini', S.atencao < 1 || nv.sinal >= 2, 'Gasta 1 atenção'))).join('')}</ul>` : '<p class="nota">Nenhum navio nesta vigília.</p>'}
      ${S.apagado && S.vig <= VIG ? `<div class="reacender">${luzPossivel() ? b('reacender', `Reacender o farol (luz ${LUZ[luzPossivel()].nome.toLowerCase()}, ${LUZ[luzPossivel()].oleo} óleo)`, '', 'prim') : `<p class="nota perigo">Farol apagado: −4 em todas as guias. Para reacender precisa de pelo menos ${LUZ.fraca.oleo} de óleo.</p>`}</div>` : ''}
      <div class="extras">${b('avivar', 'Avivar a chama (+1 em todos, 1 óleo)', '', 'small', S.atencao < 1 || S.avivar || S.oleo < 1 || S.apagado)}${b('remendar', 'Remendar a lente (1 peça)', '', 'small', S.atencao < 1 || S.pecas < 1 || S.integ >= 4)}</div>
      <div class="acoes">${b('vigilia', agora.length ? `Guiar os navios (${agora.length})` : 'Passar a vigília', '', 'prim', !!S.fila.length)}</div>
      ${depois.length ? `<h3>Ainda no mar</h3><ul class="navios">${depois.map(nv => navioLinha(nv, `<span class="vg">${nv.vig}ª</span>`)).join('')}</ul>` : ''}
      ${ja.length ? `<h3>Esta noite</h3><ul class="navios">${ja.map(nv => navioLinha(nv)).join('')}</ul>` : ''}`;
  } else if (S.fase === 'manha') {
    h += `<h2>Amanhecer</h2>${recursos()}<div class="acoes">${b('fechar', 'Começar o dia', '', 'prim')}</div>`;
  } else if (S.fase === 'fim') {
    h += `<h2>Fim da temporada</h2><p><b>${S.vidas}</b> vidas salvas.</p><div class="acoes">${b('verfim', 'Ver o resultado', '', 'prim')}${b('novo', 'Jogar de novo')}</div>`;
  }
  p.innerHTML = h;
}

function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.modal) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  const chave = c.titulo + c.texto.length + S.fila.length;
  if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}">
    <button class="x" data-act="fechar" aria-label="Fechar">×</button>
    <svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte] || ARTE.farol}</svg>
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div><div class="ops">${b('fechar', S.fila.length > 1 ? 'Continuar' : 'Fechar', '', 'prim')}</div></div></div>`;
  const f = el.querySelector('.ops .btn'); if (f) f.focus({ preventScroll: true });
}

function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.farol}</svg><h1>Faroleiro</h1><p class="tag">Dez noites de tempestade. Os navios dependem da sua luz.</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar a temporada', '', 'prim') : ''}${b('novo', 'Nova temporada', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota">Recorde: <b>${rec}</b> vidas salvas</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário de bordo')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, apagar e começar de novo', '', 'alerta') : b('pedirNovo', 'Nova temporada')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Objetivo.</b> Guiar o máximo de navios entre as pedras durante ${NOITES} noites. A pontuação é o número de vidas salvas.</p>
      <p><b>O dia.</b> Você vê a previsão: o tempo da noite e os navios que vêm, de onde e em qual vigília. Escolha <b>uma</b> tarefa: descansar (−2 cansaço), consertar a lente (1 peça: +2) ou recolher destroços na praia (óleo ou peças; cada naufrágio da noite anterior soma +1 no dado). Depois escolha a força da luz e acenda o farol.</p>
      <p><b>A luz.</b> Fraca gasta 2 óleo (−1 nas guias), normal 3, forte 5 (+2 nas guias, e +1 de cansaço). Sem óleo, o farol fica apagado: −4. Se chegar óleo no meio da noite (o barco de suprimentos, por exemplo), dá para reacender o farol antes da próxima vigília.</p>
      <p><b>A noite.</b> São 3 vigílias. Em cada uma você tem 2 de atenção para gastar: sinalizar um navio (+2 na guia dele, até duas vezes), avivar a chama (+1 em todos, 1 óleo) ou remendar a lente (1 peça: +1).</p>
      <p><b>A guia.</b> Cada navio que chega ao recife rola 2 dados + bônus e precisa de <b>${ALVO} ou mais</b>. Ventania dá −1, tempestade −3, neblina −1. Veleiros +1, cargueiros −1, navios de passageiros −2. Quem falha bate nas pedras; às vezes você consegue puxar metade da tripulação para a praia.</p>
      <p><b>O farol.</b> Tempestades e ventania podem rachar a lente. Com a lente em 0, −2 em todas as guias.</p>
      <p><b>Cansaço.</b> Sobe 1 por noite. Com 4 ou mais, só 1 de atenção por vigília; com 5, −1 nas guias; com 6, nenhuma atenção.</p>
      <p><b>Suprimentos.</b> Nas noites 3, 6 e 9 vem um barco de suprimentos. Se chegar, traz 6 óleo e 2 peças.</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário de bordo</h2><ol class="diario">${S.diario.slice().reverse().map(l => `<li><b>Noite ${l.n}.</b> ${esc(l.t)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim;
    h = `<div class="janela fim"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.amanhecer}</svg>
      <h2>${f.titulo}</h2><p>A temporada de tempestades acabou. Dos ${S.salvos + S.perdidos} navios que cruzaram o recife, <b>${S.salvos}</b> chegaram ao porto (${Math.round(f.taxa * 100)}%).</p>
      <div class="pontos-fim">${S.vidas}<small>vidas salvas</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota">Recorde: ${f.rec}</p>`}
      <table class="hist"><tr>${S.hist.map(x => `<th>${x.n}</th>`).join('')}</tr><tr>${S.hist.map(x => `<td><b>${x.salvos}</b>${x.perdidos ? `<em>−${x.perdidos}</em>` : ''}</td>`).join('')}</tr></table>
      <div class="acoes">${b('novo', 'Nova temporada', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}

function render() { renderTopo(); renderMar(); renderPainel(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && o.fase !== 'fim' ? o : null; } catch (e) { return null; } }

function act(n, a) {
  switch (n) {
    case 'novo': UI.confirmarNovo = false; UI.modal = null; $('#navios').innerHTML = ''; novoJogo(); break;
    case 'continuar': S = carregar(); UI.modal = null; break;
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'verfim': UI.modal = 'fim'; break;
    case 'som': SOM.alternar(); break;
    case 'tarefa': tarefa(a); break;
    case 'luz': if (S.fase === 'dia' && LUZ[a]) S.luz = a; break;
    case 'acender': acender(); break;
    case 'sinal': sinalizar(a); break;
    case 'avivar': avivar(); break;
    case 'remendar': remendar(); break;
    case 'reacender': reacender(); break;
    case 'vigilia': passarVigilia(); break;
    case 'fechar':
      if (S.fila.length) { S.fila.shift(); if (S.fila[0]) SOM.tocar(S.fila[0].som || 'papel'); }
      if (!S.fila.length && S.fase === 'manha') amanhecer();
      break;
  }
  salvar(); render();
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  ev.preventDefault(); act(el.dataset.act, el.dataset.arg);
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape') return;
  if (UI.modal && S) act('fecharModal');
  else if (S && S.fila.length) act('fechar');
});

window.faroleiro = { get S() { return S; }, act, UI, render, chance };

desenharFixos();
render();
requestAnimationFrame(loop);
setInterval(() => { if (S && S.fase === 'noite' && S.tempo === 'tempestade' && Math.random() < .35) relampago(); if (S && S.fase === 'noite' && Math.random() < .5) SOM.tocar('onda'); }, 6000);
}
