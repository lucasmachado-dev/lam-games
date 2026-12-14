'use strict';
/* Madrugada na Vila — aguente até o amanhecer.
   Jogo original da LamGames: mapa de hexágonos, zumbis que entram pelas ruas (2d6 escolhe a rua),
   casas para revistar, vizinhos para resgatar e barulho que atrai os mortos.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const embaralhar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CHAVE = 'madrugada-v1', CHAVE_REC = 'madrugada-recorde', CHAVE_SOM = 'madrugada-som';
const R = 4, HORAS = 12, PA = 4, VIDA = 4, PORTAS = 5, PORTAS_MAX = 8, MOCHILA = 4, SEGUIDORES = 2;

/* ---------------- hexágonos (coordenadas axiais, ponta para cima) ---------------- */
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const key = (q, r) => `${q},${r}`;
const parse = k => k.split(',').map(Number);
const dist = (a, b) => { const [q1, r1] = parse(a), [q2, r2] = parse(b); return (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 + r1 - q2 - r2)) / 2; };
const vizinhos = k => { const [q, r] = parse(k); return DIRS.map(([a, b]) => key(q + a, r + b)).filter(n => S.mapa[n]); };
const CENTRO = key(0, 0);
function anel(raio) {
  const out = []; let q = -raio, r = raio; // começa no canto sudoeste
  for (let lado = 0; lado < 6; lado++) for (let i = 0; i < raio; i++) { out.push(key(q, r)); q += DIRS[lado][0]; r += DIRS[lado][1]; }
  return out;
}

/* ---------------- o que há nas casas ---------------- */
const ITENS = {
  taco: { nome: 'Taco de beisebol', desc: 'Bater mata com 3+ no dado (em vez de 4+).', uso: false },
  pe: { nome: 'Pé de cabra', desc: 'Bater mata com 3+ e abrir uma casa não faz barulho.', uso: false },
  fogos: { nome: 'Fogos de artifício', desc: 'Lance até 2 hexágonos: derruba até 2 zumbis lá e faz barulho, atraindo os outros por uma hora.', uso: true },
  madeira: { nome: 'Tábuas e pregos', desc: 'No abrigo: +1 porta (máximo 8).', uso: true },
  kit: { nome: 'Kit de primeiros socorros', desc: 'Recupera 2 de vida.', uso: true },
  lanterna: { nome: 'Lanterna forte', desc: 'Ofusca os mortos: eles só acertam você com 6.', uso: false },
  radio: { nome: 'Rádio da defesa civil', desc: 'Um aviso a tempo: a próxima leva de zumbis não chega.', uso: true },
};
const NOMES_VIZ = ['Dona Zuleica', 'Seu Ademar', 'o pequeno Caio', 'a vó Neném', 'Juliana da padaria', 'o carteiro Valdir', 'Dona Marlene', 'o Tião do bar'];
function baralho() {
  const b = [];
  const add = (t, n) => { for (let i = 0; i < n; i++) b.push(t); };
  add('nada', 5); add('taco', 2); add('pe', 1); add('fogos', 4); add('madeira', 5); add('kit', 3); add('lanterna', 1); add('radio', 1); add('vizinho', 5); add('ninho', 2);
  return embaralhar(b);
}

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .12, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    passo: () => { ruido(.06, .1, 500, 'lowpass'); ruido(.06, .08, 500, 'lowpass', .16); },
    dado: () => { for (let i = 0; i < 5; i++) ruido(.03, .12, 2400, 'bandpass', i * .06); },
    golpe: () => { ruido(.12, .3, 260, 'lowpass'); },
    gemido: () => { tom(110, 1.2, 'sawtooth', .035, 0, 72); ruido(1, .03, 300, 'lowpass', .1); },
    fogos: () => { ruido(.3, .3, 3000, 'highpass'); [0, .15, .3, .45].forEach(t => ruido(.12, .2, 1200, 'bandpass', .3 + t)); },
    porta: () => { ruido(.25, .08, 600, 'lowpass'); },
    bom: () => { [523, 659, 784].forEach((f, i) => tom(f, .3, 'triangle', .08, i * .1)); },
    dor: () => tom(230, .4, 'sawtooth', .06, 0, 110),
    galo: () => { tom(700, .2, 'square', .05, 0, 900); tom(900, .5, 'square', .05, .2, 600); },
    sino: () => tom(660, 1.2, 'sine', .06),
  };
  return { tocar(n) { try { sons[n] && sons[n](); } catch (e) { } }, get mudo() { return mudo; }, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } } };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, mirando: false, confirmarNovo: false, rapido: false };

function novoJogo() {
  const mapa = {};
  for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) { if (Math.abs(q + r) > R) continue; mapa[key(q, r)] = { t: 'casa' }; }
  mapa[CENTRO] = { t: 'abrigo' };
  // a borda é rua; 11 entradas numeradas de 2 a 12
  const borda = anel(R); borda.forEach(k => { mapa[k] = { t: 'rua' }; });
  const entradas = {};
  for (let i = 0; i < 11; i++) { const k = borda[Math.round(i * borda.length / 11) % borda.length]; entradas[i + 2] = k; mapa[k].entrada = i + 2; }
  // algumas praças no meio das casas
  const internos = Object.keys(mapa).filter(k => mapa[k].t === 'casa');
  embaralhar(internos).slice(0, 8).forEach(k => { mapa[k] = { t: 'praca' }; });
  const cartas = baralho();
  Object.keys(mapa).filter(k => mapa[k].t === 'casa').forEach(k => { mapa[k].carta = cartas.pop() || 'nada'; mapa[k].aberta = false; });
  S = { v: 1, mapa, entradas, hora: 1, pa: PA, pos: CENTRO, ant: null, vida: VIDA, portas: PORTAS, mochila: [], seguidores: [], salvos: [], zumbis: [], ruido: [], radio: false, mortos: 0, fila: [], diario: [], prox: 1, fim: null, nomes: embaralhar(NOMES_VIZ.slice()) };
  // os primeiros mortos já estão na rua
  const ini = []; for (let i = 0; i < 2; i++) ini.push(nascer(d(6) + d(6)));
  card({ arte: 'noite', titulo: 'Anoitece na Vila', texto: `Às 18h a luz caiu e os mortos começaram a andar. Você está no <b>abrigo</b>, a casa de pedra no centro da vila.<br><br>Aguente <b>${HORAS} horas</b>, até o sol nascer às 6h, sem deixar as portas do abrigo caírem. Revista as casas atrás de tábuas, fogos e ferramentas, e traga os vizinhos para dentro.<br><br>A cada hora, <b>dois dados</b> escolhem a rua (de 2 a 12) por onde os zumbis entram. A rua 7 é a mais movimentada.<br><br>Os primeiros já entraram pelas ruas <b>${ini.join(' e ')}</b>.`, som: 'gemido' });
}
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'porta'); }
function diario(t) { S.diario.push({ h: S.hora, t }); if (S.diario.length > 150) S.diario.shift(); }
function nascer(soma) { const k = S.entradas[soma]; S.zumbis.push({ id: S.prox++, k }); return soma; }
const zumbisEm = k => S.zumbis.filter(z => z.k === k);
const tem = it => S.mochila.includes(it);

/* ---------------- ações do jogador ---------------- */
const podeAgir = () => S && !S.fim && !S.fila.length && S.pa > 0;
function ferirAlguem(motivo) {
  // um golpe acerta você ou um dos vizinhos que vêm junto
  const alvos = ['eu', ...S.seguidores.map((_, i) => i)], a = alvos[Math.floor(Math.random() * alvos.length)];
  SOM.tocar('dor');
  if (a === 'eu') { S.vida--; return `${motivo}: <b>−1 de vida</b>.`; }
  const v = S.seguidores.splice(a, 1)[0]; diario(`${v} foi pego pelos mortos.`);
  return `${motivo}: <b class="sangue">${esc(v)} foi pego</b>.`;
}
function mover(k) {
  if (!podeAgir() || UI.mirando || !vizinhos(S.pos).includes(k)) return;
  const linhas = [];
  // sair de um hexágono com zumbis é arriscado: cada um tenta agarrar (6 no dado)
  zumbisEm(S.pos).forEach(() => { if (d(6) === 6) linhas.push(ferirAlguem('Um zumbi agarrou na saída')); });
  S.ant = S.pos; S.pos = k; S.pa--; SOM.tocar('passo');
  if (k === CENTRO && S.seguidores.length) {
    const n = S.seguidores.length; S.salvos.push(...S.seguidores); S.portas = Math.min(PORTAS_MAX, S.portas + n);
    linhas.push(`${S.seguidores.map(esc).join(' e ')} ${n > 1 ? 'entraram' : 'entrou'} no abrigo e ${n > 1 ? 'ajudaram' : 'ajudou'} a pregar tábuas: <b>+${n} porta${n > 1 ? 's' : ''}</b>.`);
    diario(`Resgatados: ${S.seguidores.join(', ')}.`); S.seguidores = []; SOM.tocar('bom');
  }
  if (linhas.length) card({ arte: 'vizinho', titulo: k === CENTRO ? 'No abrigo' : 'Cuidado!', texto: linhas.join('<br>'), bom: k === CENTRO });
  checarFim();
}
function revistar() {
  const c = S.mapa[S.pos]; if (!podeAgir() || c.t !== 'casa' || c.aberta) return;
  if (zumbisEm(S.pos).length) return;
  c.aberta = true; S.pa--;
  const t = c.carta; let txt, arte = 'casa', bom = true;
  const alarme = !tem('pe') && d(6) === 1;
  if (t === 'nada') { txt = 'Gavetas reviradas, geladeira vazia. Alguém já passou por aqui.'; bom = false; }
  else if (t === 'vizinho') {
    const nome = S.nomes.pop() || 'um vizinho';
    if (S.seguidores.length < SEGUIDORES) { S.seguidores.push(nome); txt = `<b>${esc(nome)}</b> estava escondido no banheiro! Agora vem com você. Leve até o abrigo: cada vizinho resgatado prega <b>+1 porta</b>.`; }
    else { c.esperando = nome; txt = `<b>${esc(nome)}</b> está escondido aqui, mas você já leva ${SEGUIDORES} pessoas. Volte depois para buscar.`; }
    arte = 'vizinho';
  } else if (t === 'ninho') {
    S.zumbis.push({ id: S.prox++, k: S.pos }, { id: S.prox++, k: S.pos }); txt = '<b>Dois mortos</b> estavam trancados no quarto, e a porta cedeu!'; arte = 'zumbi'; bom = false; SOM.tocar('gemido');
  } else {
    const I = ITENS[t];
    if (S.mochila.length < MOCHILA) { S.mochila.push(t); txt = `Você encontrou: <b>${I.nome}</b>. ${I.desc}`; }
    else { c.item = t; txt = `Você encontrou <b>${I.nome}</b>, mas a mochila está cheia. Ficou aqui.`; }
  }
  if (alarme) { S.ruido.push({ k: S.pos }); txt += '<br><br><b class="sangue">Um alarme disparou!</b> Os mortos por perto vão vir para cá na próxima hora.'; SOM.tocar('sino'); }
  diario(`Revistou uma casa: ${t === 'nada' ? 'vazia' : t === 'vizinho' ? 'um vizinho' : t === 'ninho' ? 'um ninho' : ITENS[t].nome}.`);
  card({ arte, titulo: 'Revistando a casa', texto: txt, bom });
}
function pegar() {
  const c = S.mapa[S.pos]; if (!podeAgir()) return;
  if (c.item && S.mochila.length < MOCHILA) { S.mochila.push(c.item); delete c.item; S.pa--; }
  else if (c.esperando && S.seguidores.length < SEGUIDORES) { S.seguidores.push(c.esperando); delete c.esperando; S.pa--; }
}
function bater() {
  const z = zumbisEm(S.pos); if (!podeAgir() || !z.length) return;
  S.pa--; const r = d(6), precisa = tem('taco') || tem('pe') ? 3 : 4, ok = r >= precisa;
  SOM.tocar(ok ? 'golpe' : 'dado');
  if (ok) { S.zumbis = S.zumbis.filter(x => x !== z[0]); S.mortos++; }
  card({ arte: 'zumbi', titulo: ok ? 'Derrubou!' : 'Errou o golpe', texto: `Dado <b>${r}</b> (precisa de ${precisa} ou mais). ${ok ? 'O morto caiu de vez.' : 'O golpe passou de raspão.'}`, dados: [r], bom: ok });
}
function usar(i) {
  const t = S.mochila[+i]; if (!podeAgir() || !t || !ITENS[t].uso) return;
  if (t === 'fogos') { UI.mirando = true; return; }
  if (t === 'madeira') { if (S.pos !== CENTRO || S.portas >= PORTAS_MAX) return; S.portas++; SOM.tocar('golpe'); }
  if (t === 'kit') { if (S.vida >= VIDA) return; S.vida = Math.min(VIDA, S.vida + 2); SOM.tocar('bom'); }
  if (t === 'radio') { if (S.radio) return; S.radio = true; SOM.tocar('sino'); card({ arte: 'radio', titulo: 'Rádio da defesa civil', texto: 'Uma voz chiada avisa: a avenida foi bloqueada. <b>A próxima leva de zumbis não chega.</b>', bom: true }); }
  S.mochila.splice(+i, 1); S.pa--;
}
function lancar(k) {
  if (!UI.mirando || dist(S.pos, k) > 2 || !S.mapa[k]) return;
  const i = S.mochila.indexOf('fogos'); if (i < 0) { UI.mirando = false; return; }
  S.mochila.splice(i, 1); S.pa--; UI.mirando = false;
  const alvo = zumbisEm(k).slice(0, 2); S.zumbis = S.zumbis.filter(z => !alvo.includes(z)); S.mortos += alvo.length;
  S.ruido.push({ k }); SOM.tocar('fogos'); UI.explosao = k;
  card({ arte: 'fogos', titulo: 'Fogos!', texto: `Os fogos explodem ${alvo.length ? `e derrubam <b>${alvo.length} zumbi${alvo.length > 1 ? 's' : ''}</b>` : 'no meio da rua'}. O barulho vai atrair os mortos próximos para lá na próxima hora.`, bom: true });
}

/* ---------------- a hora passa ---------------- */
function passo(z) {
  // alvo: barulho a até 3 hexágonos; senão você, se estiver a até 2; senão o abrigo
  const ruidos = S.ruido.filter(r => dist(r.k, z.k) <= 3).sort((a, b) => dist(a.k, z.k) - dist(b.k, z.k));
  const alvo = ruidos.length ? ruidos[0].k : dist(S.pos, z.k) <= 2 ? S.pos : CENTRO;
  if (z.k === alvo) return;
  const op = vizinhos(z.k), m = Math.min(...op.map(n => dist(n, alvo))), melhores = op.filter(n => dist(n, alvo) === m);
  z.k = melhores[Math.floor(Math.random() * melhores.length)];
}
function passarHora() {
  if (!S || S.fim || S.fila.length || UI.mirando) return;
  const linhas = [];
  // 1. os mortos andam
  S.zumbis.forEach(passo);
  // 2. os que chegam ao abrigo batem nas portas
  const naPorta = zumbisEm(CENTRO);
  if (naPorta.length) {
    const comVoce = S.pos === CENTRO;
    naPorta.forEach(z => { S.portas--; });
    S.zumbis = S.zumbis.filter(z => z.k !== CENTRO);
    linhas.push(`<b class="sangue">${naPorta.length} zumbi${naPorta.length > 1 ? 's' : ''} ${naPorta.length > 1 ? 'arrombaram' : 'arrombou'} as portas do abrigo:</b> −${naPorta.length} porta${naPorta.length > 1 ? 's' : ''}.${comVoce ? ' Você os segurou na porta, mas o estrago ficou.' : ''}`);
    SOM.tocar('golpe');
  }
  // 3. quem divide o hexágono com você ataca (5+, ou só 6 com a lanterna)
  const aqui = zumbisEm(S.pos);
  if (aqui.length) { const precisa = tem('lanterna') ? 6 : 5; let golpes = 0; aqui.forEach(() => { if (d(6) >= precisa) { golpes++; linhas.push(ferirAlguem('Um zumbi mordeu')); } }); if (!golpes) linhas.push(`${aqui.length} zumbi${aqui.length > 1 ? 's' : ''} ao seu lado, mas nenhum acertou${tem('lanterna') ? ' (a lanterna ajudou)' : ''}.`); }
  // 4. novos mortos entram pelas ruas
  S.ruido = [];
  const n = S.hora <= 3 ? 1 : S.hora <= 7 ? 2 : 3, ruas = [];
  if (S.radio) { S.radio = false; linhas.push('O rádio tinha razão: <b>nenhum zumbi novo</b> entrou nesta hora.'); }
  else for (let i = 0; i < n; i++) { const a = d(6), b = d(6); ruas.push(`${a}+${b}=<b>${nascer(a + b)}</b>`); }
  if (ruas.length) linhas.push(`Novos mortos entram pelas ruas: ${ruas.join(', ')}.`);
  diario(`Hora ${S.hora}: ${naPorta.length ? `${naPorta.length} nas portas` : 'portas firmes'}, ${S.zumbis.length} zumbis na vila.`);
  S.hora++; S.pa = PA;
  SOM.tocar('gemido');
  if (S.vida <= 0 || S.portas <= 0) { checarFim(); return; }
  if (S.hora > HORAS) { fimJogo(true); return; }
  const prox = S.hora <= 3 ? 1 : S.hora <= 7 ? 2 : 3;
  card({ arte: 'noite', titulo: `${horaTxt(S.hora)}`, texto: `${linhas.join('<br>')}<br><br>Faltam <b>${HORAS - S.hora + 1}</b> hora${HORAS - S.hora + 1 > 1 ? 's' : ''} para o amanhecer. Na próxima, entram <b>${prox}</b> zumbi${prox > 1 ? 's' : ''}.`, bom: !naPorta.length });
}
const relogio = h => (17 + h) % 24; // hora 1 = 18h ... hora 12 = 5h; amanhece às 6h
const horaTxt = h => relogio(h) === 0 ? 'Meia-noite' : `${relogio(h)}h`;

function checarFim() {
  if (S.fim) return;
  if (S.vida <= 0) fimJogo(false, 'Os mortos alcançaram você na rua.');
  else if (S.portas <= 0) fimJogo(false, 'As portas do abrigo cederam.');
}
function fimJogo(venceu, motivo) {
  const pontos = venceu ? 100 + S.salvos.length * 25 + S.portas * 5 + S.mortos * 2 + S.vida * 5 : S.salvos.length * 10 + S.mortos;
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = pontos > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  S.fim = { venceu, motivo, pontos, novoRec, rec: Math.max(rec, pontos) }; S.fila = []; UI.modal = 'fim'; UI.mirando = false;
  SOM.tocar(venceu ? 'galo' : 'dor');
}

/* ---------------- desenho ---------------- */
const TAM = 34, SQ = Math.sqrt(3);
const px = k => { const [q, r] = parse(k); return [TAM * SQ * (q + r / 2), TAM * 1.5 * r]; };
const hexPts = (cx, cy, s = TAM - 1.5) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 30); return `${(cx + s * Math.cos(a)).toFixed(1)},${(cy + s * Math.sin(a)).toFixed(1)}`; }).join(' ');
const ICO = {
  abrigo: '<path d="M-14 8 V-4 L0 -14 L14 -4 V8 Z" class="i cheio-pedra"/><rect x="-4" y="-1" width="8" height="9" class="i"/><rect x="-11" y="-3" width="5" height="4" class="luz"/><rect x="6" y="-3" width="5" height="4" class="luz"/>',
  casa: '<path d="M-12 8 V-2 L0 -12 L12 -2 V8 Z" class="i cheio"/><rect x="-3" y="1" width="6" height="7" class="i"/><rect x="-9" y="-1" width="4" height="4" class="jan-casa"/><rect x="5" y="-1" width="4" height="4" class="jan-casa"/>',
  aberta: '<path d="M-12 8 V-2 L0 -12 L12 -2 V8 Z" class="i cheio-aberta"/><path d="M-3 8 V1 L3 2 V8" class="i"/>',
  praca: '<circle cx="-6" cy="-3" r="7" class="arvore"/><circle cx="7" cy="0" r="6" class="arvore"/><path d="M-6 4 V9 M7 6 V9" class="i"/>',
};
const ITEM_ICO = { taco: '🏏', pe: '🔧', fogos: '🎆', madeira: '🪵', kit: '➕', lanterna: '🔦', radio: '📻' };

function renderMapa() {
  const svg = $('#mapa'); if (!S) { svg.innerHTML = ''; return; }
  const ks = Object.keys(S.mapa), xs = ks.map(k => px(k));
  const minX = Math.min(...xs.map(p => p[0])) - TAM, maxX = Math.max(...xs.map(p => p[0])) + TAM, minY = Math.min(...xs.map(p => p[1])) - TAM, maxY = Math.max(...xs.map(p => p[1])) + TAM;
  svg.setAttribute('viewBox', `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);
  const alcance = podeAgir() && !UI.mirando ? vizinhos(S.pos) : [];
  const mira = UI.mirando ? ks.filter(k => dist(S.pos, k) <= 2) : [];
  let s = '';
  ks.forEach(k => {
    const c = S.mapa[k], [x, y] = px(k);
    const cls = `hex t-${c.t} ${c.aberta ? 'aberta' : ''} ${alcance.includes(k) ? 'alcance' : ''} ${mira.includes(k) ? 'mira' : ''} ${S.ruido.some(r => r.k === k) ? 'barulho' : ''}`;
    const act = mira.includes(k) ? `data-act="lancar" data-arg="${k}"` : alcance.includes(k) ? `data-act="mover" data-arg="${k}"` : '';
    s += `<g class="${cls}" ${act}><polygon points="${hexPts(x, y)}"/>`;
    if (c.t === 'abrigo') s += `<g transform="translate(${x} ${y - 2})">${ICO.abrigo}</g>`;
    else if (c.t === 'casa') s += `<g transform="translate(${x} ${y - 3})">${c.aberta ? ICO.aberta : ICO.casa}</g>${c.item ? `<text x="${x + 13}" y="${y - 12}" class="emoji">${ITEM_ICO[c.item]}</text>` : ''}${c.esperando ? `<text x="${x + 13}" y="${y - 12}" class="emoji">🙋</text>` : ''}`;
    else if (c.t === 'praca') s += `<g transform="translate(${x} ${y - 2})">${ICO.praca}</g>`;
    if (c.entrada) s += `<circle cx="${x}" cy="${y}" r="11" class="placa"/><text x="${x}" y="${y + 4.5}" class="placa-n">${c.entrada}</text>`;
    s += '</g>';
  });
  // zumbis
  const porHex = {}; S.zumbis.forEach(z => { (porHex[z.k] = porHex[z.k] || []).push(z); });
  Object.entries(porHex).forEach(([k, zs]) => {
    const [x, y] = px(k);
    zs.slice(0, 4).forEach((z, i) => { const ox = (i % 2 ? 9 : -9) * (zs.length > 1 ? 1 : 0), oy = (i > 1 ? 9 : -2) + (zs.length > 1 ? 0 : 6); s += `<g class="zumbi" transform="translate(${x + ox} ${y + oy})"><circle r="6.5"/><circle cx="-2.2" cy="-1.5" r="1.3" class="olho"/><circle cx="2.2" cy="-1.5" r="1.3" class="olho"/><path d="M-6 1 L-10 -4 M6 1 L10 -4" class="braco"/></g>`; });
    if (zs.length > 4) s += `<text x="${x}" y="${y + 22}" class="mais">+${zs.length - 4}</text>`;
  });
  // você e os vizinhos
  const [hx, hy] = px(S.pos);
  S.seguidores.forEach((_, i) => { s += `<circle cx="${hx - 14 + i * 7}" cy="${hy + 16}" r="4.5" class="seguidor"/>`; });
  s += `<g class="heroi" transform="translate(${hx} ${hy + (S.pos === CENTRO ? 14 : 8)})"><circle r="8.5"/><text y="3.5">EU</text></g>`;
  if (UI.explosao) { const [ex, ey] = px(UI.explosao); s += `<g class="explosao" transform="translate(${ex} ${ey})">${Array.from({ length: 10 }, (_, i) => `<path d="M0 0 L${(Math.cos(i * .63) * 26).toFixed(1)} ${(Math.sin(i * .63) * 26).toFixed(1)}"/>`).join('')}</g>`; UI.explosao = null; }
  svg.innerHTML = s;
  // o céu clareia conforme a madrugada passa
  const t = Math.min(1, (S.hora - 1) / (HORAS - 1));
  $('#cena').style.setProperty('--ceu', t.toFixed(2));
}

const ARTE = {
  noite: '<rect width="320" height="110" fill="#141a2e"/><circle cx="262" cy="26" r="13" fill="#e9e3c8"/><path d="M0 110 V74 L20 60 L40 74 V110Z M50 110 V66 L74 50 L98 66 V110Z M120 110 V78 L140 64 L160 78 V110Z M180 110 V70 L204 54 L228 70 V110Z M250 110 V76 L272 62 L294 76 V110Z" fill="#0a0d18"/>' + [30, 110, 170, 236, 300].map((x, i) => `<g transform="translate(${x} ${100 - i % 2 * 3})"><circle r="6" fill="#5d7a4a"/><path d="M-5 2 L-10 -6 M5 2 L10 -6" stroke="#5d7a4a" stroke-width="2.5"/></g>`).join(''),
  casa: '<rect width="320" height="110" fill="#2a2a38"/><rect x="100" y="20" width="120" height="80" fill="#3d3a4a"/><rect x="118" y="36" width="30" height="24" fill="#f2c96b" opacity=".85"/><rect x="172" y="36" width="30" height="24" fill="#1a1a24"/><rect x="146" y="64" width="28" height="36" fill="#5a4a3a"/>',
  vizinho: '<rect width="320" height="110" fill="#2e3a2a"/><circle cx="160" cy="58" r="40" fill="#f2c96b" opacity=".2"/><circle cx="160" cy="44" r="14" fill="#e2b48c"/><path d="M134 100 Q134 64 160 64 Q186 64 186 100Z" fill="#5b7a8f"/><path d="M184 40 L200 24" stroke="#e2b48c" stroke-width="6" stroke-linecap="round"/>',
  zumbi: '<rect width="320" height="110" fill="#1e2a1e"/><g transform="translate(160 60)"><path d="M-20 50 Q-24 0 0 0 Q24 0 20 50Z" fill="#3d4536"/><circle cy="-14" r="16" fill="#7f8c68"/><circle cx="-6" cy="-16" r="3" fill="#e9e1a0"/><circle cx="6" cy="-16" r="3" fill="#e9e1a0"/><path d="M-20 6 L-46 -6 M20 6 L46 -8" stroke="#7f8c68" stroke-width="7" stroke-linecap="round"/></g>',
  fogos: '<rect width="320" height="110" fill="#0e1224"/>' + [[90, 40, '#f25b4a'], [160, 30, '#f2c94c'], [230, 46, '#6fb8f2']].map(([x, y, c]) => Array.from({ length: 12 }, (_, i) => `<path d="M${x} ${y} l${(Math.cos(i * .52) * 26).toFixed(1)} ${(Math.sin(i * .52) * 26).toFixed(1)}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`).join('')).join(''),
  radio: '<rect width="320" height="110" fill="#2a2a38"/><rect x="110" y="36" width="100" height="56" rx="8" fill="#8a6a3f" stroke="#1a1a24" stroke-width="3"/><circle cx="138" cy="64" r="14" fill="#1a1a24"/><rect x="160" y="50" width="38" height="14" fill="#f2d98a"/><path d="M200 36 L222 10" stroke="#1a1a24" stroke-width="3"/>',
  aurora: '<rect width="320" height="110" fill="#f6b97a"/><circle cx="160" cy="104" r="40" fill="#fbe08a"/><path d="M0 110 V74 L20 60 L40 74 V110Z M50 110 V66 L74 50 L98 66 V110Z M220 110 V70 L244 54 L268 70 V110Z M280 110 V76 L300 62 L320 76 V110Z" fill="#5a3f4a"/>',
};

function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
function renderTopo() {
  $('#relogio').innerHTML = S ? Array.from({ length: HORAS }, (_, i) => `<i class="${i + 1 < S.hora ? 'feita' : i + 1 === S.hora ? 'agora' : ''}" title="${horaTxt(i + 1)}">${relogio(i + 1)}h</i>`).join('') + '<span class="sol" title="Amanhecer">☀</span>' : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}
function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  const c = S.mapa[S.pos], aqui = zumbisEm(S.pos).length;
  const marcas = (n, m, cls) => `<span class="marcas ${cls}">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const prox = S.hora <= 3 ? 1 : S.hora <= 7 ? 2 : 3;
  let h = `<div class="status">
    <div><span>Vida</span>${marcas(S.vida, VIDA, 'vida')}</div>
    <div><span>Portas do abrigo</span>${marcas(S.portas, PORTAS_MAX, 'portas')}</div>
    <div><span>Ações nesta hora</span>${marcas(S.pa, PA, 'pa')}</div>
  </div>
  <p class="nota">${S.zumbis.length} zumbi${S.zumbis.length === 1 ? '' : 's'} na vila · próxima hora entram <b>${S.radio ? 0 : prox}</b> · resgatados: <b>${S.salvos.length}</b></p>`;
  if (UI.mirando) h += `<div class="aviso">Escolha um hexágono a até 2 de distância para lançar os fogos. ${b('cancelar', 'Cancelar', '', 'mini')}</div>`;
  h += `<h3>${c.t === 'abrigo' ? 'No abrigo' : c.t === 'casa' ? (c.aberta ? 'Casa revistada' : 'Uma casa fechada') : c.t === 'praca' ? 'Praça' : `Rua${c.entrada ? ` ${c.entrada}` : ''}`}</h3>`;
  h += '<div class="acoes">';
  if (aqui) h += b('bater', `Bater num zumbi (${tem('taco') || tem('pe') ? '3+' : '4+'}) · ${aqui} aqui`, '', 'prim alerta', !podeAgir());
  if (c.t === 'casa' && !c.aberta) h += b('revistar', aqui ? 'Revistar (tire os zumbis primeiro)' : 'Revistar a casa', '', 'prim', !podeAgir() || !!aqui);
  if (c.item) h += b('pegar', `Pegar ${ITENS[c.item].nome}`, '', '', !podeAgir() || S.mochila.length >= MOCHILA);
  if (c.esperando) h += b('pegar', `Chamar ${esc(c.esperando)}`, '', '', !podeAgir() || S.seguidores.length >= SEGUIDORES);
  h += b('passar', S.pa > 0 ? `Passar a hora (sobram ${S.pa} ações)` : 'Passar a hora', '', S.pa ? '' : 'prim', !!S.fila.length || !!UI.mirando || !!S.fim);
  h += '</div><p class="nota">Clique num hexágono vizinho para andar (1 ação). Sair de um hexágono com zumbis é arriscado.</p>';
  h += `<h3>Mochila <small>${S.mochila.length}/${MOCHILA}</small></h3><ul class="mochila">${S.mochila.length ? S.mochila.map((t, i) => { const I = ITENS[t]; let pode = I.uso && podeAgir(); if (t === 'madeira') pode = pode && S.pos === CENTRO && S.portas < PORTAS_MAX; if (t === 'kit') pode = pode && S.vida < VIDA; if (t === 'radio') pode = pode && !S.radio; return `<li><span class="ico">${ITEM_ICO[t]}</span><div><b>${I.nome}</b><small>${I.desc}</small></div>${I.uso ? b('usar', t === 'fogos' ? 'Lançar' : 'Usar', i, 'mini', !pode) : '<span class="passivo">sempre ativo</span>'}</li>`; }).join('') : '<li class="vazio">Vazia.</li>'}</ul>`;
  if (S.seguidores.length) h += `<h3>Com você</h3><p class="nota">${S.seguidores.map(esc).join(', ')}. Leve até o abrigo!</p>`;
  p.innerHTML = h;
}
function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.modal) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  const chave = c.titulo + c.texto.length + S.fila.length; if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}"><button class="x" data-act="fechar" aria-label="Fechar">×</button>
    <svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte] || ARTE.noite}</svg>
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div>${c.dados ? `<div class="dados">${c.dados.map(n => `<span class="dado">${n}</span>`).join('')}</div>` : ''}<div class="ops">${b('fechar', S.fila.length > 1 ? 'Continuar' : 'Fechar', '', 'prim')}</div></div></div>`;
  const f = el.querySelector('.ops .btn'); if (f) f.focus({ preventScroll: true });
}
function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.noite}</svg><h1>Madrugada na Vila</h1><p class="tag">Doze horas até o sol nascer.</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar a noite', '', 'prim') : ''}${b('novo', 'Nova noite', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota" style="text-align:center">Recorde: <b>${rec}</b> pontos</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário da noite')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, começar outra noite', '', 'alerta') : b('pedirNovo', 'Nova noite')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Objetivo.</b> Aguentar ${HORAS} horas, das 18h ao amanhecer (6h), sem perder toda a vida e sem que as portas do abrigo cheguem a zero.</p>
      <p><b>Sua vez.</b> A cada hora você tem <b>${PA} ações</b>: andar para um hexágono vizinho, revistar uma casa fechada, bater num zumbi no mesmo hexágono (4+ no dado; 3+ com taco ou pé de cabra), pegar algo, ou usar um item.</p>
      <p><b>As casas.</b> Revistar revela o que tem dentro: nada, ferramentas, fogos, tábuas, kits, um vizinho escondido ou um ninho com dois zumbis. Às vezes dispara um alarme (1 no dado) que atrai os mortos.</p>
      <p><b>Vizinhos.</b> Até 2 andam com você. Quando chegam ao abrigo, cada um prega <b>+1 porta</b>. Mas um zumbi pode pegá-los no caminho.</p>
      <p><b>A hora passa.</b> Os zumbis andam 1 hexágono: atrás de barulho a até 3 hexágonos, ou de você se estiver a até 2, ou para o abrigo. Cada um que chega ao abrigo derruba <b>1 porta</b>. Quem está no seu hexágono tenta morder (5+; só 6 com a lanterna).</p>
      <p><b>Novos zumbis.</b> Role 2 dados por zumbi: a soma é a rua por onde ele entra (2 a 12). Entra 1 por hora até as 20h, 2 até a meia-noite e 3 na madrugada.</p>
      <p><b>Fugir.</b> Sair de um hexágono com zumbis: cada um agarra você com 6.</p>
      <p><b>Pontos.</b> Ao amanhecer: 100 + 25 por vizinho resgatado + 5 por porta + 5 por vida + 2 por zumbi derrubado.</p>
      <p class="credito">Jogo original da LamGames, inspirado no estilo dos microjogos de tabuleiro da Coisinha Verde.</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário da noite</h2><ol class="diario">${S.diario.slice().reverse().map(l => `<li><b>${l.h}ª hora.</b> ${esc(l.t)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim;
    h = `<div class="janela fim ${f.venceu ? 'vit' : 'der'}"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[f.venceu ? 'aurora' : 'zumbi']}</svg>
      <h2>${f.venceu ? 'Amanheceu!' : 'A noite venceu'}</h2><p>${f.venceu ? 'O sol nasce sobre a vila e os mortos se arrastam para as sombras. Você aguentou.' : esc(f.motivo)}</p>
      <p class="nota">Vizinhos resgatados: <b>${S.salvos.length}</b>${S.salvos.length ? ` (${S.salvos.map(esc).join(', ')})` : ''} · zumbis derrubados: <b>${S.mortos}</b> · portas: <b>${S.portas}</b></p>
      <div class="pontos-fim">${f.pontos}<small>pontos</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota" style="text-align:center">Recorde: ${f.rec}</p>`}
      <div class="acoes">${b('novo', 'Nova noite', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}
function render() { renderTopo(); renderMapa(); renderPainel(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && !o.fim ? o : null; } catch (e) { return null; } }

function act(n, a) {
  switch (n) {
    case 'novo': UI.confirmarNovo = false; UI.modal = null; UI.mirando = false; novoJogo(); break;
    case 'continuar': S = carregar(); UI.modal = null; break;
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'som': SOM.alternar(); break;
    case 'mover': mover(a); break;
    case 'revistar': revistar(); break;
    case 'pegar': pegar(); break;
    case 'bater': bater(); break;
    case 'usar': usar(a); break;
    case 'lancar': lancar(a); break;
    case 'cancelar': UI.mirando = false; break;
    case 'passar': passarHora(); break;
    case 'fechar': if (S && S.fila.length) S.fila.shift(); break;
  }
  if (S) checarFim();
  salvar(); render();
}
document.addEventListener('click', ev => { const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; ev.preventDefault(); act(el.dataset.act, el.dataset.arg); });
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (UI.mirando) act('cancelar'); else if (UI.modal && S) act('fecharModal'); else if (S && S.fila.length) act('fechar'); });

window.madrugada = { get S() { return S; }, act, UI, render, dist };
render();
}
