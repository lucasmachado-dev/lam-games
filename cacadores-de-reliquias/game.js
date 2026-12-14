'use strict';
/* Caçadores de Relíquias — exploração com risco, decidida nos dados.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHAVE = 'cacadores-v1', CHAVE_REC = 'cacadores-recorde', CHAVE_SOM = 'cacadores-som';
const W = 7, H = 6, EXPEDICOES = 3, SUP_BASE = 8;

/* ---------------- dados do jogo ---------------- */
const MEMBROS = [
  { k: 'guia', nome: 'Tomás', papel: 'Guia', desc: '+1 em rios e com as tribos. Conhece atalhos: a volta ao acampamento custa 1 suprimento a menos.' },
  { k: 'carregador', nome: 'Bento', papel: 'Carregador', desc: '+3 suprimentos por expedição e +2 vagas na mochila.' },
  { k: 'medica', nome: 'Iara', papel: 'Médica', desc: 'Uma vez por expedição, cura 1 de vida de alguém na trilha. No acampamento, todos recuperam 2 em vez de 1.' },
  { k: 'exploradora', nome: 'Clara', papel: 'Exploradora', desc: '+1 para vasculhar ruínas e desarmar armadilhas. Uma vez por expedição, espia as cartas em volta.' },
];
const CARTAS = {
  trilha: { nome: 'Trilha', cor: '#d9cfa4', desc: 'Um caminho aberto no mato.' },
  rio: { nome: 'Rio', cor: '#9cc7d6', desc: 'Travessia: 2 dados (+1 guia) ≥ 7.' },
  pantano: { nome: 'Pântano', cor: '#a7b48a', desc: 'Atravessar custa 2 suprimentos.' },
  armadilha: { nome: 'Armadilha', cor: '#d8a98c', desc: '1 dado (+1 exploradora) ≥ 4 para desarmar.' },
  ruina: { nome: 'Ruína', cor: '#c9bfae', desc: 'Pode ser vasculhada uma vez.' },
  altar: { nome: 'Altar', cor: '#e6c873', desc: 'Uma relíquia guardada por uma maldição.' },
  tribo: { nome: 'Aldeia', cor: '#d6b48a', desc: 'Pode ajudar ou atrapalhar.' },
  fera: { nome: 'Onça', cor: '#d9b36a', desc: 'Uma fera na mata: 2 dados (+1 com 3 ou mais de pé) contra a força dela.' },
  fonte: { nome: 'Fonte', cor: '#a9d4c0', desc: 'Água limpa: todos recuperam 1 de vida.' },
  abandonado: { nome: 'Acampamento abandonado', cor: '#cdbd98', desc: 'Outra expedição deixou suprimentos.' },
  templo: { nome: 'Templo perdido', cor: '#f0d27a', desc: 'A maior relíquia da selva, e a pior maldição.' },
};
const NOMES_REL = ['Ídolo de jade', 'Máscara de obsidiana', 'Coroa de penas', 'Disco do sol', 'Cálice de ouro', 'Olho da serpente', 'Colar de dentes', 'Tabuleta de pedra', 'Adaga cerimonial', 'Estatueta do jaguar', 'Pulseira de prata', 'Flauta de osso', 'Espelho negro', 'Urna pintada', 'Cetro de cobre'];
const NOMES_TEMPLO = ['Coração de esmeralda', 'Coroa do Rei Jaguar', 'Sol de ouro maciço'];

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .15, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    passo: () => { ruido(.08, .1, 600, 'lowpass'); ruido(.08, .08, 700, 'lowpass', .18); },
    virar: () => { ruido(.22, .08, 3200, 'highpass'); },
    dado: () => { for (let i = 0; i < 5; i++) ruido(.03, .12, 2400, 'bandpass', i * .06); },
    reliquia: () => { [523, 659, 784, 1047].forEach((f, i) => tom(f, .5, 'sine', .07, i * .09)); },
    ruim: () => { tom(196, .5, 'sawtooth', .05, 0, 98); },
    bom: () => { tom(440, .18, 'triangle', .08); tom(587, .3, 'triangle', .08, .12); },
    tambor: () => { [0, .18, .36].forEach(t => tom(90, .25, 'sine', .2, t, 60)); },
    agua: () => { ruido(.6, .1, 900, 'bandpass'); },
  };
  return { tocar(n) { try { sons[n] && sons[n](); } catch (e) { } }, get mudo() { return mudo; }, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } } };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, confirmarNovo: false, andando: false, rapido: false, timers: [] };
const idx = (x, y) => y * W + x;
const prof = y => H - y; // 1 = perto do acampamento, 6 = coração da selva

function sortear(p) {
  const pesos = { trilha: 5 - p * .5, rio: 2, pantano: 1.4, armadilha: .8 + p * .45, ruina: 2.2, altar: .8 + p * .45, fera: .5 + p * .4, tribo: 1.1, fonte: .8, abandonado: .7 };
  const tot = Object.values(pesos).reduce((a, b) => a + b, 0); let r = Math.random() * tot;
  for (const [k, v] of Object.entries(pesos)) { r -= v; if (r <= 0) return k; }
  return 'trilha';
}
function gerarSelva() {
  const g = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.push({ t: sortear(prof(y)), rev: false, vis: false, feito: false, rel: null });
  // dois templos no fundo da selva, longe um do outro
  const t1 = d(3) - 1, t2 = W - d(3);
  [t1, t2].forEach(x => { g[idx(x, 0)].t = 'templo'; });
  // a entrada da selva é sempre uma trilha
  g[idx(3, H - 1)].t = 'trilha';
  const usados = new Set();
  g.forEach((c, i) => {
    const p = prof(Math.floor(i / W));
    if (c.t === 'altar') { let n; do { n = pick(NOMES_REL); } while (usados.has(n) && usados.size < NOMES_REL.length); usados.add(n); c.rel = { nome: n, valor: Math.max(1, p + d(3) - 1) }; }
    if (c.t === 'templo') { const n = NOMES_TEMPLO.find(x => !usados.has(x)); usados.add(n); c.rel = { nome: n, valor: 10 + d(3) }; }
  });
  return g;
}

function novoJogo() {
  S = { v: 1, exp: 1, fase: 'acampamento', grade: gerarSelva(), pos: null, rota: [], sup: 0, mochila: [], entregues: [], perdidas: [],
    grupo: MEMBROS.map(m => ({ k: m.k, vida: 3 })), curou: false, espiou: false, fila: [], diario: [], fim: null, stats: { passos: 0 } };
  card({ arte: 'selva', titulo: 'A expedição', texto: `Quatro caçadores, uma selva cheia de ruínas e <b>${EXPEDICOES} expedições</b> antes da chuva fechar as trilhas.<br><br>Cada passo vira uma carta do mapa. Quanto mais fundo, melhores as relíquias e piores os perigos. <b>Volte ao acampamento a tempo</b>: quem não volta perde tudo o que carrega.` });
}
function diario(t) { S.diario.push({ e: S.exp, t }); if (S.diario.length > 200) S.diario.shift(); }
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'virar'); }
function cardJa(c) { S.fila.unshift(c); SOM.tocar(c.som || 'virar'); }
const membro = k => S.grupo.find(m => m.k === k);
const vivo = k => { const m = membro(k); return !!m && m.vida > 0; };
const vivos = () => S.grupo.filter(m => m.vida > 0);
const info = k => MEMBROS.find(m => m.k === k);
const capacidade = () => 3 + (vivo('carregador') ? 2 : 0);
const valorMochila = () => S.mochila.reduce((a, r) => a + r.valor, 0);

function ferir(n = 1, motivo = '') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const vs = vivos(); if (!vs.length) break;
    const m = pick(vs); m.vida--;
    out.push(m.vida <= 0 ? `<b class="perigo">${info(m.k).nome} caiu${motivo ? ` (${motivo})` : ''} e não pode mais seguir.</b>` : `${info(m.k).nome} se feriu${motivo ? ` (${motivo})` : ''}.`);
    diario(`${info(m.k).nome} ${m.vida <= 0 ? 'caiu' : 'se feriu'}${motivo ? ` (${motivo})` : ''}.`);
  }
  SOM.tocar('ruim');
  return out.join(' ');
}

/* ---------------- movimento ---------------- */
function vizinhos(x, y) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < H); }
function podeIr(x, y) {
  if (S.fase !== 'trilha' || S.fila.length || UI.andando) return false;
  if (!S.pos) return y === H - 1 && Math.abs(x - 3) <= 1;
  return Math.abs(x - S.pos.x) + Math.abs(y - S.pos.y) === 1;
}
function partir() {
  if (S.fase !== 'acampamento' || S.fila.length || !vivos().length) return;
  S.fase = 'trilha'; S.pos = null; S.rota = []; S.mochila = []; S.curou = false; S.espiou = false;
  S.sup = SUP_BASE + (vivo('carregador') ? 3 : 0);
  diario(`Expedição ${S.exp}: partimos com ${S.sup} suprimentos.`);
  SOM.tocar('passo');
}
function mover(x, y) {
  if (!podeIr(x, y)) return;
  const c = S.grade[idx(x, y)];
  const custo = c.t === 'pantano' ? 2 : 1;
  let fome = '';
  if (S.sup >= custo) S.sup -= custo;
  else { const falta = custo - S.sup; S.sup = 0; fome = ferir(falta, 'fome'); }
  S.pos = { x, y }; S.rota.push({ x, y }); S.stats.passos++;
  SOM.tocar('passo');
  const nova = !c.vis;
  c.rev = true; c.vis = true;
  if (fome) card({ arte: 'selva', titulo: 'Sem suprimentos', texto: `Acabou a comida. ${fome}`, bom: false });
  if (nova) UI.virou = idx(x, y);
  // cartas novas trazem o evento; altares, templos e ruínas deixados para depois oferecem a escolha de novo
  if (nova || (!c.feito && ['altar', 'templo', 'ruina'].includes(c.t) && (c.rel || c.t === 'ruina'))) chegar(c, x, y);
  checarQueda();
}

function chegar(c, x, y) {
  const p = prof(y), T = CARTAS[c.t];
  if (c.t === 'trilha') return;
  if (c.t === 'rio') {
    const a = d(6), b = d(6), bon = vivo('guia') ? 1 : 0, ok = a + b + bon >= 7; c.feito = true;
    SOM.tocar('agua');
    let txt = `Dados <b>${a} + ${b}${bon ? ' + 1 (guia)' : ''} = ${a + b + bon}</b> (precisa de 7). `;
    if (ok) txt += 'Vocês esticaram uma corda e atravessaram sem problemas. A corda fica para as próximas vezes.';
    else { const perdeu = Math.min(1, S.sup); S.sup -= perdeu; txt += `A correnteza arrastou alguém. ${ferir(1, 'correnteza')}${perdeu ? ' Um saco de suprimentos foi rio abaixo.' : ''}`; }
    card({ arte: 'rio', titulo: 'Travessia', texto: txt, dados: [a, b], bom: ok });
  } else if (c.t === 'pantano') {
    const r = d(6); c.feito = true;
    card({ arte: 'pantano', titulo: 'Pântano', texto: `A lama vai até a cintura (atravessar o pântano sempre custa 2 suprimentos). Dado <b>${r}</b>: ${r <= 2 ? 'sanguessugas! ' + ferir(1, 'sanguessugas') : 'passaram sem mais problemas.'}`, dados: [r], bom: r > 2 });
  } else if (c.t === 'armadilha') {
    const r = d(6), bon = vivo('exploradora') ? 1 : 0, ok = r + bon >= 4, dano = p >= 4 ? 2 : 1; c.feito = true;
    card({ arte: 'armadilha', titulo: 'Armadilha', texto: `Um fio esticado entre as raízes. Dado <b>${r}${bon ? ' + 1 (exploradora)' : ''}</b> (precisa de 4). ${ok ? 'Desarmada a tempo.' : `Lanças saltaram do chão! ${ferir(dano, 'armadilha')}`}`, dados: [r], bom: ok });
  } else if (c.t === 'ruina') {
    card({ arte: 'ruina', titulo: 'Ruína', texto: 'Colunas caídas e escadas cobertas de raízes. Pode haver algo escondido… ou o teto pode desabar.', ops: [{ a: 'vasculhar', label: `Vasculhar (1 dado${vivo('exploradora') ? ' +1' : ''})`, cls: 'prim' }, { a: 'seguir', label: 'Deixar para lá' }] });
  } else if (c.t === 'altar' || c.t === 'templo') {
    const alvo = c.t === 'templo' ? 10 : 3 + p;
    card({ arte: c.t, titulo: T.nome, texto: `Sobre a pedra: <b>${esc(c.rel.nome)}</b>, valor <b>${c.rel.valor}</b>. Pegar desperta a maldição: <b>2 dados ≥ ${alvo}</b> ou alguém se fere${c.t === 'templo' ? ' (2 feridos no templo)' : p >= 4 ? ' (2 feridos aqui no fundo)' : ''}, e a relíquia pode se perder.`, ops: [{ a: 'pegar', label: 'Pegar a relíquia', cls: 'prim' }, { a: 'seguir', label: 'Não mexer agora' }], alvo });
  } else if (c.t === 'tribo') {
    card({ arte: 'tribo', titulo: 'Aldeia', texto: 'Uma aldeia escondida na mata. Os moradores observam vocês em silêncio.', ops: [{ a: 'presentear', label: 'Dar 2 suprimentos (eles mostram o caminho)', cls: 'prim', dis: S.sup < 2 }, { a: 'silencio', label: `Passar em silêncio (1 dado${vivo('guia') ? ' +1' : ''} ≥ 4)` }] });
  } else if (c.t === 'fera') {
    const a = d(6), b2 = d(6), bon = vivos().length >= 3 ? 1 : 0, forca = 4 + Math.ceil(p / 2), ok = a + b2 + bon >= forca; c.feito = true;
    SOM.tocar('tambor');
    card({ arte: 'fera', titulo: 'Onça!', texto: `Olhos amarelos no meio das folhas. Força da onça: <b>${forca}</b>. Dados <b>${a} + ${b2}${bon ? ' + 1 (grupo unido)' : ''} = ${a + b2 + bon}</b>. ${ok ? 'Com gritos e tochas, vocês espantaram a fera.' : `A onça atacou antes de fugir. ${ferir(p >= 4 ? 2 : 1, 'onça')}`}`, dados: [a, b2], bom: ok });
  } else if (c.t === 'fonte') {
    c.feito = true; const cur = vivos().filter(m => m.vida < 3); cur.forEach(m => { m.vida++; });
    SOM.tocar('agua');
    card({ arte: 'fonte', titulo: 'Fonte', texto: cur.length ? `Água limpa e sombra. ${cur.map(m => info(m.k).nome).join(', ')} recupera${cur.length > 1 ? 'm' : ''} 1 de vida.` : 'Água limpa e sombra. Todos já estão bem, mas a pausa fez bem.', bom: true });
  } else if (c.t === 'abandonado') {
    c.feito = true; const n = 2 + d(2); S.sup += n;
    card({ arte: 'abandonado', titulo: 'Acampamento abandonado', texto: `Barracas rasgadas e um diário que termina no meio de uma frase. Vocês recolhem <b>${n} suprimentos</b>.`, bom: true });
  }
}

function escolher(a) {
  const c0 = S.fila[0]; if (!c0 || !c0.ops) return;
  const c = S.pos && S.grade[idx(S.pos.x, S.pos.y)], p = S.pos ? prof(S.pos.y) : 1;
  S.fila.shift();
  if (a === 'seguir') return;
  if (a === 'vasculhar') {
    const r = d(6), bon = vivo('exploradora') ? 1 : 0, t = r + bon; c.feito = true;
    let txt = `Dado <b>${r}${bon ? ' + 1' : ''} = ${t}</b>. `, bom = true;
    if (t >= 5) { const rel = { nome: pick(NOMES_REL.filter(n => !S.mochila.some(m => m.nome === n))), valor: Math.max(1, Math.ceil(p / 2) + d(2)) }; txt += `Atrás de uma pedra solta: <b>${esc(rel.nome)}</b> (valor ${rel.valor})! ` + guardar(rel); SOM.tocar('reliquia'); }
    else if (t >= 3) { S.sup += 2; txt += 'Um depósito antigo: <b>+2 suprimentos</b>.'; }
    else if (t >= 2) txt += 'Só poeira e morcegos.';
    else { txt += 'O teto desabou! ' + ferir(1, 'desabamento'); bom = false; }
    cardJa({ arte: 'ruina', titulo: 'Vasculhando a ruína', texto: txt, dados: [r], bom });
  } else if (a === 'pegar') {
    const alvo = c0.alvo, x = d(6), y = d(6), ok = x + y >= alvo;
    let txt = `Dados <b>${x} + ${y} = ${x + y}</b> (precisa de ${alvo}). `;
    if (ok) { txt += 'A maldição dorme. ' + guardar(c.rel); c.rel = null; c.feito = true; SOM.tocar('reliquia'); }
    else {
      txt += `O chão treme e sai uma nuvem de pó do altar. ${ferir(c.t === 'templo' || p >= 4 ? 2 : 1, 'maldição')} `;
      if (d(6) <= 2) { txt += `<b>${esc(c.rel.nome)}</b> rolou para dentro de uma fenda e se perdeu.`; S.perdidas.push(c.rel); c.rel = null; c.feito = true; }
      else { txt += 'Mas vocês seguraram a relíquia! ' + guardar(c.rel); c.rel = null; c.feito = true; }
    }
    cardJa({ arte: c.t, titulo: ok ? 'Relíquia!' : 'A maldição', texto: txt, dados: [x, y], bom: ok });
  } else if (a === 'presentear') {
    S.sup -= 2; c.feito = true;
    const [px, py] = [S.pos.x, S.pos.y]; let n = 0;
    for (let yy = py - 1; yy <= py + 1; yy++) for (let xx = px - 1; xx <= px + 1; xx++) { if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const k = S.grade[idx(xx, yy)]; if (!k.rev) { k.rev = true; n++; } }
    SOM.tocar('tambor');
    cardJa({ arte: 'tribo', titulo: 'Presentes', texto: `Em troca dos suprimentos, os moradores desenham no seu mapa o que há em volta: <b>${n} carta${n === 1 ? '' : 's'} revelada${n === 1 ? '' : 's'}</b>.`, bom: true });
  } else if (a === 'silencio') {
    const r = d(6), bon = vivo('guia') ? 1 : 0, ok = r + bon >= 4; c.feito = true;
    let txt = `Dado <b>${r}${bon ? ' + 1 (guia)' : ''}</b>. `;
    if (ok) txt += 'Vocês contornaram a aldeia sem serem vistos.';
    else { const perde = Math.min(S.sup, 2); S.sup -= perde; txt += `Foram vistos! Na confusão, sumiram <b>${perde} suprimentos</b>.`; }
    cardJa({ arte: 'tribo', titulo: 'Em silêncio', texto: txt, dados: [r], bom: ok });
  }
  checarQueda();
}
function guardar(rel) {
  if (S.mochila.length < capacidade()) { S.mochila.push(rel); diario(`Encontramos: ${rel.nome} (${rel.valor}).`); return `Foi para a mochila.`; }
  const menor = S.mochila.reduce((a, r) => r.valor < a.valor ? r : a, S.mochila[0]);
  if (menor.valor < rel.valor) { S.mochila = S.mochila.filter(r => r !== menor); S.mochila.push(rel); diario(`Trocamos ${menor.nome} por ${rel.nome}.`); return `A mochila estava cheia: vocês deixaram <b>${esc(menor.nome)}</b> para trás.`; }
  return 'A mochila está cheia, e ela vale menos do que o que vocês já carregam. Ficou para trás.';
}

function curar(k) {
  const m = membro(k); if (S.fase !== 'trilha' || S.curou || !vivo('medica') || !m || m.vida <= 0 || m.vida >= 3) return;
  S.curou = true; m.vida++; SOM.tocar('bom'); diario(`Iara cuidou de ${info(k).nome}.`);
}
function espiar() {
  if (S.fase !== 'trilha' || S.espiou || !vivo('exploradora') || !S.pos) return;
  S.espiou = true; let n = 0;
  vizinhos(S.pos.x, S.pos.y).forEach(([x, y]) => { const c = S.grade[idx(x, y)]; if (!c.rev) { c.rev = true; n++; } });
  SOM.tocar('virar'); diario(`Clara subiu numa árvore e espiou ${n} carta${n === 1 ? '' : 's'}.`);
}

// caminho mais curto de volta, só por cartas já visitadas
function caminhoDeVolta() {
  if (!S.pos) return [];
  const ini = idx(S.pos.x, S.pos.y), ant = new Map([[ini, null]]), fila = [ini];
  let fim = null;
  while (fila.length) {
    const i = fila.shift(), x = i % W, y = Math.floor(i / W);
    if (y === H - 1 && Math.abs(x - 3) <= 1) { fim = i; break; }
    vizinhos(x, y).forEach(([a, b]) => { const j = idx(a, b); if (!ant.has(j) && S.grade[j].vis) { ant.set(j, i); fila.push(j); } });
  }
  const cam = []; for (let i = fim; i !== null && i !== undefined; i = ant.get(i)) cam.unshift(i);
  return cam;
}
function custoVolta() {
  const cam = caminhoDeVolta(); if (!cam.length) return 0;
  const passos = cam.slice(1).reduce((a, i) => a + (S.grade[i].t === 'pantano' ? 2 : 1), 0) + 1; // +1 para sair da selva
  return Math.max(1, passos - (vivo('guia') ? 1 : 0));
}
function voltar() {
  if (S.fase !== 'trilha' || S.fila.length || UI.andando) return;
  const cam = caminhoDeVolta().slice(1), custo = S.pos ? custoVolta() : 0;
  let txt = '';
  if (S.sup >= custo) S.sup -= custo;
  else { const falta = custo - S.sup; S.sup = 0; txt = `A comida acabou no caminho de volta. ${ferir(falta, 'fome')} `; }
  const animar = cam.map(i => ({ x: i % W, y: Math.floor(i / W) }));
  UI.caminho = animar;
  chegarAoAcampamento(txt);
}
function chegarAoAcampamento(txt) {
  S.pos = null; S.rota = [];
  if (!vivos().length) { S.perdidas.push(...S.mochila); S.mochila = []; return fimJogo('A expedição inteira caiu na selva.'); }
  const val = valorMochila();
  S.entregues.push(...S.mochila);
  const nomes = S.mochila.map(r => `${esc(r.nome)} (${r.valor})`).join(', ');
  diario(S.mochila.length ? `De volta ao acampamento com ${S.mochila.map(r => r.nome).join(', ')}.` : 'De volta ao acampamento de mãos vazias.');
  S.mochila = [];
  // descanso no acampamento
  const cura = vivo('medica') ? 2 : 1;
  vivos().forEach(m => { m.vida = Math.min(3, m.vida + cura); });
  const ultima = S.exp >= EXPEDICOES;
  S.fase = 'acampamento';
  card({ arte: 'acampamento', titulo: `Fim da ${S.exp}ª expedição`, texto: `${txt}${nomes ? `Relíquias guardadas no baú: <b>${nomes}</b>, valendo <b>${val}</b>.` : 'Ninguém trouxe relíquias desta vez.'}<br>No acampamento, todos recuperam ${cura} de vida.${ultima ? '' : `<br><br>Faltam <b>${EXPEDICOES - S.exp}</b> expedição${EXPEDICOES - S.exp > 1 ? 'ões' : ''}. O mapa continua como vocês deixaram.`}`, bom: val > 0, som: val ? 'reliquia' : 'virar' });
  if (ultima) S.apos = 'fim'; else S.exp++;
}
function checarQueda() {
  if (S.fase === 'trilha' && !vivos().length) {
    S.perdidas.push(...S.mochila);
    const perdeu = S.mochila.length; S.mochila = [];
    card({ arte: 'selva', titulo: 'A selva venceu', texto: `Ninguém mais consegue andar. ${perdeu ? `As relíquias da mochila ficaram na selva.` : ''}`, bom: false });
    S.apos = 'fimQueda';
  }
}

function fimJogo(texto) {
  const pontos = S.entregues.reduce((a, r) => a + r.valor, 0);
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = pontos > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  const titulo = pontos >= 40 ? 'Lenda da selva' : pontos >= 28 ? 'Caçadores famosos' : pontos >= 18 ? 'Expedição de sucesso' : pontos >= 8 ? 'Aventureiros de primeira viagem' : 'Turistas perdidos';
  S.fim = { texto, pontos, titulo, novoRec, rec: Math.max(rec, pontos) };
  S.fase = 'fim'; S.fila = []; UI.modal = 'fim';
  SOM.tocar(pontos >= 18 ? 'reliquia' : 'ruim');
}

/* ---------------- desenho ---------------- */
const ICONE = {
  trilha: '<path d="M14 54 C22 40 40 44 34 30 C30 20 44 16 50 8" class="i-traco tracejado"/><path d="M8 46 l6 -6 M50 50 l6 -6 M52 22 l6 4" class="i-traco"/>',
  rio: '<path d="M4 20 Q16 12 32 20 T60 20 M4 34 Q16 26 32 34 T60 34 M4 48 Q16 40 32 48 T60 48" class="i-traco agua"/>',
  pantano: '<path d="M6 40 Q20 34 32 40 T58 40" class="i-traco"/><path d="M14 40 V22 M14 22 q-4 -6 0 -10 q4 4 0 10 M30 40 V18 M30 18 q-4 -6 0 -10 q4 4 0 10 M46 40 V24 M46 24 q-4 -6 0 -10 q4 4 0 10" class="i-traco"/><circle cx="22" cy="48" r="2" class="i-cheio"/><circle cx="40" cy="50" r="2" class="i-cheio"/>',
  armadilha: '<path d="M8 50 H56" class="i-traco"/><path d="M14 50 L18 30 L22 50 M28 50 L32 24 L36 50 M42 50 L46 30 L50 50" class="i-traco"/><path d="M6 16 L58 16" class="i-traco tracejado"/>',
  ruina: '<path d="M10 54 H54 M14 54 V22 H24 V54 M40 54 V30 H50 V54 M10 22 H28 M36 30 H54" class="i-traco"/><path d="M26 54 l6 -8 l6 8" class="i-traco"/><path d="M18 28 q4 6 0 12 M44 36 q4 6 0 10" class="i-traco verde"/>',
  altar: '<path d="M12 54 H52 L46 40 H18 Z" class="i-traco"/><path d="M24 40 V32 H40 V40" class="i-traco"/><path d="M32 30 L26 22 L32 12 L38 22 Z" class="i-traco ouro"/><path d="M20 12 l3 3 M44 12 l-3 3 M32 6 v3" class="i-traco ouro"/>',
  templo: '<path d="M6 56 H58 M10 56 V48 H54 V56 M14 48 V40 H50 V48 M18 40 V32 H46 V40 M22 32 V24 H42 V32" class="i-traco"/><rect x="28" y="12" width="8" height="12" class="i-traco"/><circle cx="32" cy="8" r="3" class="i-traco ouro"/>',
  tribo: '<path d="M8 52 L20 30 L32 52 Z M32 52 L44 26 L56 52 Z" class="i-traco"/><path d="M20 30 l-4 -6 M20 30 l4 -6 M44 26 l-4 -6 M44 26 l4 -6" class="i-traco"/><path d="M28 18 q4 -8 8 0" class="i-traco tracejado"/>',
  fera: '<path d="M12 40 Q14 22 32 22 Q50 22 52 40 Q50 54 32 54 Q14 54 12 40Z" class="i-traco"/><path d="M16 26 L14 14 L24 22 M48 26 L50 14 L40 22" class="i-traco"/><path d="M22 36 l6 2 M42 36 l-6 2" class="i-traco ouro"/><path d="M28 46 q4 4 8 0" class="i-traco"/><circle cx="20" cy="46" r="1.6" class="i-cheio"/><circle cx="44" cy="46" r="1.6" class="i-cheio"/>',
  fonte: '<path d="M12 46 Q32 58 52 46 Q32 38 12 46Z" class="i-traco agua"/><path d="M32 40 V18 M32 18 q-8 4 -10 12 M32 18 q8 4 10 12" class="i-traco agua"/>',
  abandonado: '<path d="M8 52 L28 22 L48 52 Z" class="i-traco"/><path d="M28 22 V52 M36 40 L44 34" class="i-traco"/><rect x="44" y="44" width="12" height="8" class="i-traco"/>',
};
function iconeCarta(t) { return `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONE[t]}</svg>`; }

function montarMapa() {
  const el = $('#cartas'); if (el.children.length) return;
  let h = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h += `<button class="carta" id="c${idx(x, y)}" data-act="mover" data-arg="${x},${y}" style="--p:${prof(y)}"><span class="inner"><span class="verso"></span><span class="frente"></span></span></button>`;
  el.innerHTML = h;
}
function renderMapa() {
  montarMapa();
  if (!S) return;
  S.grade.forEach((c, i) => {
    const el = $('#c' + i), x = i % W, y = Math.floor(i / W), T = CARTAS[c.t];
    const chave = `${c.t}|${c.rev}|${c.vis}|${c.feito}|${c.rel ? c.rel.nome : ''}`;
    if (el.dataset.k !== chave) {
      el.dataset.k = chave;
      el.querySelector('.frente').innerHTML = c.rev ? `${iconeCarta(c.t)}<b>${T.nome}</b>${c.rel ? `<small class="val">${c.rel.valor}</small>` : ''}${c.feito && (c.t === 'altar' || c.t === 'templo' || c.t === 'ruina') ? '<i class="feito">✓</i>' : ''}` : '';
      el.querySelector('.frente').style.background = c.rev ? T.cor : '';
    }
    el.classList.toggle('virada', c.rev);
    el.classList.toggle('visitada', c.vis);
    el.classList.toggle('vazia', c.feito && (c.t === 'altar' || c.t === 'templo') && !c.rel);
    const pode = podeIr(x, y);
    el.classList.toggle('alcance', pode);
    el.disabled = !pode;
    el.setAttribute('aria-label', c.rev ? `${T.nome}${c.rel ? `, relíquia valor ${c.rel.valor}` : ''}` : 'Carta virada para baixo');
  });
  // ficha do grupo e rota
  const mapa = $('#mapa'), box = mapa.getBoundingClientRect();
  const centro = p => { if (!p) { const b = $('#base').getBoundingClientRect(); return [b.left - box.left + b.width / 2, b.top - box.top + b.height / 2]; } const r = $('#c' + idx(p.x, p.y)).getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]; };
  const rota = $('#rota'); rota.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const pts = [null, ...S.rota].map(centro);
  rota.innerHTML = S.fase === 'trilha' && S.rota.length ? `<polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" class="linha-rota"/>` : '';
  const tok = $('#token');
  if (!UI.andando) { const [tx, ty] = centro(S.fase === 'trilha' ? S.pos : null); tok.style.transform = `translate(${tx}px, ${ty}px)`; }
  tok.querySelector('span').textContent = vivos().length;
  tok.classList.toggle('oculto', S.fase === 'fim');
  $('#base').classList.toggle('alcance', S.fase === 'trilha' && !!S.pos && false);
  if (UI.virou !== undefined) { const el = $('#c' + UI.virou); el.classList.remove('vira-agora'); el.getBoundingClientRect(); el.classList.add('vira-agora'); UI.virou = undefined; }
  // caminho de volta animado
  if (UI.caminho && !UI.andando) {
    const cam = UI.caminho; UI.caminho = null;
    if (UI.rapido || !cam.length) return;
    UI.andando = true;
    const seq = [...cam, null];
    seq.forEach((p, i) => UI.timers.push(setTimeout(() => {
      const [tx, ty] = centro(p); tok.style.transform = `translate(${tx}px, ${ty}px)`; SOM.tocar('passo');
      if (i === seq.length - 1) UI.timers.push(setTimeout(() => { UI.andando = false; render(); }, 400));
    }, i * 280)));
  }
}

const ARTE = {
  selva: `<rect width="320" height="110" fill="#2f5a3a"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 24} 110 Q${i * 24 + 10} ${50 + (i % 3) * 10} ${i * 24 + 26} ${20 + (i % 4) * 8}" stroke="#1d3d27" stroke-width="6" fill="none"/><ellipse cx="${i * 24 + 26}" cy="${20 + (i % 4) * 8}" rx="18" ry="7" fill="#3f7a4a" transform="rotate(${-30 + i * 9} ${i * 24 + 26} ${20 + (i % 4) * 8})"/>`).join('')}`,
  rio: `<rect width="320" height="110" fill="#3f6d4a"/><path d="M0 40 Q80 20 160 50 T320 40 V90 Q240 100 160 80 T0 90Z" fill="#5f9fb5"/><path d="M20 60 q20 -8 40 0 M140 66 q20 -8 40 0 M240 58 q20 -8 40 0" stroke="#d6ecf2" stroke-width="2" fill="none"/><path d="M60 20 L260 30" stroke="#8a6a3f" stroke-width="3"/>`,
  pantano: `<rect width="320" height="110" fill="#55613f"/><ellipse cx="160" cy="80" rx="190" ry="34" fill="#6d7a4c"/>${[40, 90, 150, 210, 270].map(x => `<path d="M${x} 80 V40" stroke="#2f3a22" stroke-width="3"/><ellipse cx="${x}" cy="36" rx="4" ry="10" fill="#6b4a2f"/>`).join('')}`,
  armadilha: `<rect width="320" height="110" fill="#5a4a32"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${20 + i * 26} 100 L${28 + i * 26} 40 L${36 + i * 26} 100Z" fill="#c9b48a" stroke="#2a2015" stroke-width="2"/>`).join('')}<path d="M0 30 L320 26" stroke="#e9e1cf" stroke-width="1.5" stroke-dasharray="4 4"/>`,
  ruina: `<rect width="320" height="110" fill="#7c8f6a"/><rect x="70" y="30" width="34" height="80" fill="#b8ad98"/><rect x="200" y="44" width="34" height="66" fill="#b8ad98"/><rect x="60" y="22" width="190" height="14" fill="#a89d88" transform="rotate(4 160 30)"/><path d="M110 110 l30 -40 l30 40" fill="#4a4436"/><path d="M80 40 q10 20 0 40 M215 50 q10 20 0 30" stroke="#3f7a4a" stroke-width="5" fill="none"/>`,
  altar: `<rect width="320" height="110" fill="#3a2f22"/><circle cx="160" cy="40" r="50" fill="#e6c873" opacity=".18"/><path d="M110 110 L120 80 H200 L210 110Z" fill="#8a7d66"/><path d="M160 76 L148 58 L160 36 L172 58Z" fill="#e6c873" stroke="#6e5414" stroke-width="2"/>`,
  templo: `<rect width="320" height="110" fill="#2f4a33"/><path d="M60 110 V96 H260 V110 M80 96 V80 H240 V96 M100 80 V64 H220 V80 M120 64 V48 H200 V64" fill="#9a8f78" stroke="#3a352a" stroke-width="2"/><rect x="146" y="26" width="28" height="22" fill="#9a8f78" stroke="#3a352a" stroke-width="2"/><circle cx="160" cy="18" r="8" fill="#f0d27a"/>`,
  tribo: `<rect width="320" height="110" fill="#6e8a4f"/>${[70, 160, 250].map(x => `<path d="M${x - 34} 100 L${x} 44 L${x + 34} 100Z" fill="#b9935a" stroke="#4a3520" stroke-width="2"/><rect x="${x - 8}" y="80" width="16" height="20" fill="#4a3520"/>`).join('')}<path d="M110 20 q6 -8 12 0 M200 16 q6 -8 12 0" stroke="#e9e1cf" stroke-width="2" fill="none"/>`,
  fera: `<rect width="320" height="110" fill="#1f3a26"/>${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${i * 40}" cy="${20 + (i % 3) * 30}" rx="30" ry="10" fill="#2f5a3a" transform="rotate(${i * 25} ${i * 40} ${20 + (i % 3) * 30})"/>`).join('')}<ellipse cx="142" cy="58" rx="9" ry="6" fill="#f2d24a"/><ellipse cx="178" cy="58" rx="9" ry="6" fill="#f2d24a"/><ellipse cx="142" cy="58" rx="2" ry="5" fill="#111"/><ellipse cx="178" cy="58" rx="2" ry="5" fill="#111"/>`,
  fonte: `<rect width="320" height="110" fill="#3f7a5a"/><ellipse cx="160" cy="86" rx="110" ry="20" fill="#8fd0d6"/><path d="M160 80 V40 M160 40 q-20 8 -26 30 M160 40 q20 8 26 30" stroke="#d6f2f4" stroke-width="4" fill="none"/>`,
  abandonado: `<rect width="320" height="110" fill="#5f6e45"/><path d="M90 100 L140 40 L190 100Z" fill="#c9b48a" stroke="#4a3520" stroke-width="2"/><path d="M140 40 V100" stroke="#4a3520" stroke-width="2"/><path d="M150 60 l30 30" stroke="#5f6e45" stroke-width="6"/><rect x="210" y="84" width="40" height="18" fill="#8a6a3f"/>`,
  acampamento: `<rect width="320" height="110" fill="#e3c98f"/><circle cx="260" cy="30" r="16" fill="#f6a65a"/><path d="M60 100 L110 40 L160 100Z" fill="#7a8f4a" stroke="#3a4a22" stroke-width="2"/><path d="M110 40 V100" stroke="#3a4a22" stroke-width="2"/><path d="M200 100 l10 -16 l10 16 Z" fill="#d9572b"/><path d="M196 100 H224" stroke="#4a3520" stroke-width="3"/><rect x="236" y="86" width="40" height="16" fill="#8a6a3f" stroke="#4a3520"/><rect x="236" y="80" width="40" height="8" fill="#a5844f" stroke="#4a3520"/>`,
};

function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
const COR_M = { guia: '#3f6d8f', carregador: '#8f5a2f', medica: '#a33b3b', exploradora: '#5d7a3b' };
function fichas() {
  return `<div class="grupo">${S.grupo.map(m => { const I = info(m.k); return `<div class="membro ${m.vida <= 0 ? 'caido' : ''}" title="${esc(I.desc)}">
    <span class="av" style="background:${COR_M[m.k]}">${I.nome[0]}</span><div><b>${I.nome}</b> <small>${I.papel}</small><span class="vida">${'♥'.repeat(Math.max(0, m.vida))}${'♡'.repeat(3 - Math.max(0, m.vida))}</span></div>
    ${S.fase === 'trilha' && m.k !== undefined && vivo('medica') && !S.curou && m.vida > 0 && m.vida < 3 ? b('curar', 'Curar', m.k, 'mini', false, 'A médica cura 1 de vida (uma vez por expedição)') : ''}</div>`; }).join('')}</div>`;
}
function renderTopo() {
  $('#expedicoes').innerHTML = S ? Array.from({ length: EXPEDICOES }, (_, i) => `<i class="${i + 1 < S.exp || (S.fase === 'fim') ? 'feita' : i + 1 === S.exp ? 'hoje' : ''}">${i + 1}ª</i>`).join('') : '';
  $('#placar').innerHTML = S ? `<b>${S.entregues.reduce((a, r) => a + r.valor, 0)}</b><small>no baú</small>` : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}
function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  let h = '';
  const mochila = `<h3>Mochila <small>${S.mochila.length}/${capacidade()} · valor ${valorMochila()}</small></h3>${S.mochila.length ? `<ul class="rels">${S.mochila.map(r => `<li><span class="gema"></span>${esc(r.nome)}<b>${r.valor}</b></li>`).join('')}</ul>` : '<p class="nota">Vazia.</p>'}`;
  if (S.fase === 'acampamento') {
    h += `<h2>Acampamento · ${S.exp}ª expedição</h2><p class="nota">Ao partir, o grupo leva <b>${SUP_BASE + (vivo('carregador') ? 3 : 0)} suprimentos</b>. Cada passo gasta 1 (pântano gasta 2). A volta também custa suprimentos.</p>
      <h3>O grupo</h3>${fichas()}
      <h3>Baú do acampamento <small>valor ${S.entregues.reduce((a, r) => a + r.valor, 0)}</small></h3>${S.entregues.length ? `<ul class="rels">${S.entregues.map(r => `<li><span class="gema"></span>${esc(r.nome)}<b>${r.valor}</b></li>`).join('')}</ul>` : '<p class="nota">Nenhuma relíquia ainda.</p>'}
      <div class="acoes">${b('partir', 'Partir para a selva', '', 'prim', !!S.fila.length)}</div>`;
  } else if (S.fase === 'trilha') {
    const custo = S.pos ? custoVolta() : 0, apertado = S.pos && S.sup <= custo + 1;
    h += `<h2>${S.exp}ª expedição</h2>
      <div class="sup ${apertado ? 'alerta' : ''}"><span class="saco"></span><div><b>${S.sup}</b> suprimentos<small>${S.pos ? `A volta custa <b>${custo}</b>.${S.sup < custo ? ' <b>Já não dá para voltar sem passar fome!</b>' : apertado ? ' Está na hora de pensar em voltar.' : ''}` : 'Escolha uma das 3 cartas da beira da selva.'}</small></div></div>
      <p class="nota">${S.pos ? `Profundidade <b>${prof(S.pos.y)}</b> de ${H}. ` : ''}Clique numa carta vizinha para andar. Quanto mais fundo, maiores as relíquias.</p>
      <div class="acoes">${b('voltar', S.pos ? `Voltar ao acampamento (${custo} suprimento${custo > 1 ? 's' : ''})` : 'Voltar ao acampamento', '', 'volta', !!S.fila.length || UI.andando)}</div>
      ${vivo('exploradora') && S.pos && !S.espiou ? `<div class="acoes">${b('espiar', 'Clara espia as cartas em volta (1 vez)', '', 'small')}</div>` : ''}
      ${mochila}<h3>O grupo</h3>${fichas()}`;
  } else if (S.fase === 'fim') {
    h += `<h2>Fim da temporada</h2><p>${esc(S.fim.texto)}</p><div class="acoes">${b('verfim', 'Ver o resultado', '', 'prim')}${b('novo', 'Jogar de novo')}</div>`;
  }
  p.innerHTML = h;
}
function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.modal || UI.andando) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; } // o card de chegada espera o grupo terminar de andar
  const chave = c.titulo + c.texto.length + S.fila.length;
  if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  const ops = c.ops ? c.ops.map(o => b('escolha', o.label, o.a, o.cls || '', !!o.dis)).join('') : b('fechar', S.fila.length > 1 ? 'Continuar' : 'Fechar', '', 'prim');
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}">
    ${c.ops ? '' : '<button class="x" data-act="fechar" aria-label="Fechar">×</button>'}
    <div class="fita"></div><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte] || ARTE.selva}</svg>
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div>${c.dados ? `<div class="dados">${c.dados.map((n, i) => `<span class="dado" style="animation-delay:${i * 90}ms">${n}</span>`).join('')}</div>` : ''}<div class="ops">${ops}</div></div></div>`;
  const f = el.querySelector('.ops .btn:not(:disabled)'); if (f) f.focus({ preventScroll: true });
}
function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.templo}</svg><h1>Caçadores de Relíquias</h1><p class="tag">Mais um passo atrás do ouro… ou voltar enquanto dá?</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar a expedição', '', 'prim') : ''}${b('novo', 'Nova temporada', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota">Recorde: <b>${rec}</b> em relíquias</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário da expedição')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, apagar e começar de novo', '', 'alerta') : b('pedirNovo', 'Nova temporada')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Objetivo.</b> Em ${EXPEDICOES} expedições, levar o maior valor em relíquias para o baú do acampamento.</p>
      <p><b>O grupo.</b> ${MEMBROS.map(m => `<b>${m.nome}</b>, ${m.papel.toLowerCase()}: ${m.desc}`).join(' ')} Cada um tem 3 de vida; quem chega a 0 cai e não volta mais a explorar.</p>
      <p><b>Andar.</b> Comece por uma das 3 cartas da beira da selva e ande para cartas vizinhas. Cada passo gasta 1 suprimento (pântano gasta 2). Sem suprimentos, cada passo fere alguém. Uma carta virada pela primeira vez traz o seu evento.</p>
      <p><b>As cartas.</b> ${Object.values(CARTAS).map(c => `<b>${c.nome}</b>: ${c.desc}`).join(' ')}</p>
      <p><b>Relíquias.</b> Altares e templos guardam relíquias; ruínas às vezes escondem uma. Quanto mais fundo, mais valem e mais difícil é a maldição. A mochila leva 3 (5 com o carregador).</p>
      <p><b>Voltar.</b> A qualquer momento, o grupo volta pelo caminho conhecido mais curto. Custa 1 suprimento por carta (menos 1 com o guia). Faltando suprimentos, cada um que falta fere alguém. Se o grupo inteiro cair, a mochila se perde.</p>
      <p><b>O acampamento.</b> Entre as expedições, todos recuperam 1 de vida (2 com a médica). O mapa continua como ficou.</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário da expedição</h2><ol class="diario">${S.diario.slice().reverse().map(l => `<li><b>${l.e}ª exp.</b> ${esc(l.t)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim;
    h = `<div class="janela fim"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.acampamento}</svg>
      <h2>${f.titulo}</h2><p>${esc(f.texto)}</p>
      <div class="pontos-fim">${f.pontos}<small>em relíquias</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota">Recorde: ${f.rec}</p>`}
      ${S.entregues.length ? `<ul class="rels">${S.entregues.map(r => `<li><span class="gema"></span>${esc(r.nome)}<b>${r.valor}</b></li>`).join('')}</ul>` : ''}
      ${S.perdidas.length ? `<p class="nota">Perdidas na selva: ${S.perdidas.map(r => esc(r.nome)).join(', ')}.</p>` : ''}
      <div class="acoes">${b('novo', 'Nova temporada', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}
function render() { renderTopo(); renderMapa(); renderPainel(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && o.fase !== 'fim' ? o : null; } catch (e) { return null; } }

function aposFila() {
  if (!S || S.fila.length || !S.apos) return;
  const a = S.apos; S.apos = null;
  if (a === 'fim') fimJogo(`A temporada acabou depois de ${EXPEDICOES} expedições.`);
  else if (a === 'fimQueda') fimJogo('O grupo inteiro caiu na selva.');
}
function act(n, a) {
  if (UI.andando && !['som', 'menu', 'regras', 'diario', 'fecharModal'].includes(n)) return;
  switch (n) {
    case 'novo': UI.timers.forEach(clearTimeout); UI.timers = []; UI.andando = false; UI.confirmarNovo = false; UI.modal = null; [...document.querySelectorAll('.carta')].forEach(e => { e.dataset.k = ''; }); novoJogo(); break;
    case 'continuar': S = carregar(); UI.modal = null; break;
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'verfim': UI.modal = 'fim'; break;
    case 'som': SOM.alternar(); break;
    case 'partir': partir(); break;
    case 'mover': { const [x, y] = String(a).split(',').map(Number); mover(x, y); break; }
    case 'escolha': escolher(a); break;
    case 'voltar': voltar(); break;
    case 'curar': curar(a); break;
    case 'espiar': espiar(); break;
    case 'fechar': if (S.fila.length && !S.fila[0].ops) { S.fila.shift(); if (S.fila[0]) SOM.tocar(S.fila[0].som || 'virar'); } break;
  }
  aposFila();
  salvar(); render();
}
document.addEventListener('click', ev => { const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; ev.preventDefault(); act(el.dataset.act, el.dataset.arg); });
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (UI.modal && S) act('fecharModal'); else if (S && S.fila.length && !S.fila[0].ops) act('fechar'); });
window.addEventListener('resize', () => { if (S) renderMapa(); });

window.cacadores = { get S() { return S; }, act, UI, render, custoVolta };
render();
}
