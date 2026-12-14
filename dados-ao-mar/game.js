/* Dados ao Mar — motor do jogo */
{
const SAVE = 'dadosaomar-v1', RECORDE = 'dadosaomar-recorde';
const COLS = 15, ROWS = 11, RS = 30, RL = 44;
const DIR6 = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const SQ3 = Math.sqrt(3);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const key = (q, r) => `${q},${r}`;
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
const px = (q, r, R) => [R * SQ3 * (q + r / 2), R * 1.5 * r];
const poly = (cx, cy, R) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 30); return `${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)}`; }).join(' ');

let S = null;
const UI = { estab: null, qtd: {}, rolls: [], fresh: new Set(), hit: false, modal: null, aba: null };

/* ---------- dados ---------- */
function rolar(label, n = 1) {
  const vals = Array.from({ length: n }, () => rnd(6));
  const tot = vals.reduce((a, b) => a + b, 0);
  UI.rolls.push({ label, vals, tot });
  return tot;
}
function rolarV(label, n) { rolar(label, n); return UI.rolls[UI.rolls.length - 1].vals; }
function dado(expr, label) { const m = /^(\d*)d6$/.exec(expr); return rolar(label, m[1] ? +m[1] : 1); }
function teste(label, bonus = 0) {
  const r = rolar(`Teste de habilidade: ${label}`);
  const ok = r + H().hab + bonus >= 5;
  log(`Teste de habilidade (${r} + ${H().hab}${bonus ? ' + ' + bonus : ''}): ${ok ? 'sucesso' : 'falha'}.`, ok ? 'good' : 'bad');
  return ok;
}
/* o card do evento recebe o texto do diário da mesma ação (a lista vai enchendo até a ação terminar) */
const fx = (t, txt = '', o = {}) => { if (typeof FX !== 'undefined' && !UI.semFx) FX.play(t, txt, { linhas: UI.logAtual, ...o }); };
function log(h, c = '') { S.log.unshift({ h, c }); if (S.log.length > 90) S.log.length = 90; if (UI.logAtual) UI.logAtual.push({ h, c }); if (/big/.test(c) && S.marcos) { S.marcos.push({ h, v: (S.stats && S.stats.viagens) || 0 }); if (S.marcos.length > 80) S.marcos.shift(); } }

const H = () => S.hero, N = () => S.ship;
const ilhaAqui = () => S.ilhas.find(i => i.q === S.pos.q && i.r === S.pos.r);
const poder = () => N().canhoes * 2 + Math.floor(N().trip / 2) + ((N().moral ?? 6) >= 8 ? 2 : (N().moral ?? 6) <= 2 ? -2 : 0);
const custoMar = () => Math.ceil(N().trip / N().vel);
const arma = () => H().cinto[H().ativa] || { nome: 'Punhos', bonus: 1 };
const noMundo = (q, r) => { const c = q + Math.floor(r / 2); return r >= 0 && r < ROWS && c >= 0 && c < COLS; };

/* ---------- criação ---------- */
function novoPirata(nome, navio) {
  const pv = rolar('Pontos de vida (2d6+12)', 2) + 12;
  const ouro = rolar('Ouro (1d6×100)') * 100;
  return {
    hero: { nome, forca: 1, hab: 1, pv, maxPv: pv, mant: 20, ouro, cinto: [{ ...ARMAS[0] }], cintoMax: 1, ativa: 0, sacola: ['pocao', 'pocao'], veneno: false },
    ship: navioInicial(navio),
  };
}
function navioInicial(nome) { return { nome, vel: 2, casco: 12, maxCasco: 12, canhoes: 3, trip: 8, maxTrip: 12, cap: 20, carga: { madeira: 0, sal: 0, metal: 0 }, procurado: 0, moral: 6 }; }
function moral(d, motivo) {
  const n = N(); if (n.jangada) return;
  const antes = n.moral ?? 6;
  n.moral = Math.max(0, Math.min(10, antes + d));
  if (n.moral !== antes) log(`Moral da tripulação ${d > 0 ? '+' : ''}${n.moral - antes} (${motivo}): ${n.moral}/10.`, d > 0 ? 'good' : 'bad');
}
const humor = m => m >= 8 ? 'animada' : m <= 2 ? 'à beira do motim' : m <= 4 ? 'resmungando' : 'tranquila';

function gerarMundo() {
  const casa = { q: 7 - Math.floor(5 / 2), r: 5 };
  const nomes = [...NOMES_ILHAS].sort(() => Math.random() - .5);
  const ilhas = [novaIlha(0, 'Porto Seguro', casa.q, casa.r, true)];
  let tent = 0;
  while (ilhas.length < 9 && tent++ < 4000) {
    const r = 1 + Math.floor(Math.random() * (ROWS - 2));
    const c = 1 + Math.floor(Math.random() * (COLS - 2));
    const q = c - Math.floor(r / 2);
    const p = { q, r };
    if (ilhas.some(i => dist(i, p) < 3)) continue;
    if (dist(p, casa) > 7) continue;
    ilhas.push(novaIlha(ilhas.length, nomes.pop(), q, r, false));
  }
  return ilhas;
}
function novaIlha(id, nome, q, r, casa) {
  const precos = {};
  Object.keys(MERCADORIAS).forEach(k => precos[k] = +(0.8 + Math.random() * 0.45).toFixed(2));
  const il = { id, nome, q, r, casa, conhecida: casa, estab: casa ? ['mercado', 'taverna', 'estaleiro', 'ferreiro'] : [], tamanho: casa ? 7 : 0, hexes: {}, count: 0, dungeonFeita: false, precos, missoes: null, seed: rnd(9999) };
  if (casa) criarHex(il, 0, 0, 'porto');
  garantirRota(il);
  return il;
}
/* cada ilha produz um material (barato) e procura outro (caro) */
const MATS = ['madeira', 'sal', 'metal'];
function garantirRota(il) {
  if (il.produz) return;
  const ms = [...MATS].sort(() => Math.random() - .5);
  il.produz = ms[0]; il.procura = ms[1];
  il.precos[il.produz] = +(0.55 + Math.random() * 0.1).toFixed(2);
  il.precos[il.procura] = +(1.55 + Math.random() * 0.2).toFixed(2);
}
/* completa saves antigos com os campos novos */
function garantirEstado() {
  if (!S || !S.hero) return;
  (S.ilhas || []).forEach(garantirRota);
  if (S.ship && S.ship.moral == null) S.ship.moral = 6;
  if (S.vento == null) S.vento = rnd(6) - 1;
  if (!S.clima) S.clima = 'limpo';
  if (!S.rumores) S.rumores = {};
  if (!S.marcos) S.marcos = [];
  if (!S.rep) S.rep = {};
  if (!S.metas) S.metas = {};
}
const NOME_MAT = k => MERCADORIAS[k].nome.toLowerCase();
function boatos(il) {
  if (il.boatos) return il.boatos;
  const outras = S.ilhas.filter(i => i.id !== il.id).sort(() => Math.random() - .5).slice(0, 2);
  il.boatos = outras.map((o, i) => i % 2 ? { ilha: o.id, txt: `Em ${o.nome}, ${NOME_MAT(o.produz)} sai baratinho.` } : { ilha: o.id, txt: `Dizem que em ${o.nome} pagam muito bem por ${NOME_MAT(o.procura)}.` });
  return il.boatos;
}
function criarHex(il, q, r, terreno) {
  il.hexes[key(q, r)] = { q, r, terreno, visitado: false, cacado: false };
  il.count++;
  UI.fresh.add(`${il.id}:${key(q, r)}`);
}

/* ---------- mantimentos, dano ---------- */
function pagar(n, motivo) {
  const h = H();
  if (h.mant >= n) { h.mant -= n; log(`−${n} mantimento${n > 1 ? 's' : ''} (${motivo}).`, 'food'); return; }
  const falta = n - h.mant; h.mant = 0;
  if (S.view === 'sea') {
    const sai = Math.min(N().trip - 1, Math.ceil(falta / 2));
    if (sai > 0) { N().trip -= sai; log(`Faltou comida: ${sai} tripulante${sai > 1 ? 's abandonam' : ' abandona'} o navio.`, 'bad'); }
    moral(-2, 'fome');
    ferir(2, 'A fome');
  } else ferir(1, 'A fome');
}
function ferir(n, fonte) {
  const h = H();
  h.pv = Math.max(0, h.pv - n); UI.hit = true;
  log(`${esc(fonte)} tira <b>${n}</b> PV.`, 'bad');
  if (h.pv <= 0) fim(`${h.nome} caiu (${fonte.toLowerCase()}).`);
}
function curar(n) { const h = H(), a = h.pv; h.pv = Math.min(h.maxPv, h.pv + n); return h.pv - a; }
function veneno() { if (H().veneno && !S.over) { log('O veneno arde nas veias.', 'bad'); ferir(1, 'O veneno'); } }
function addItem(id, n = 1) {
  const h = H(); let ok = 0;
  for (let i = 0; i < n; i++) { if (h.sacola.length >= 10) break; h.sacola.push(id); ok++; }
  if (ok) log(`+${ok} ${ITENS[id].nome}${ok > 1 ? ' (x' + ok + ')' : ''} na sacola.`, 'good');
  if (ok < n) log('A sacola está cheia; o resto ficou para trás.');
}
function addCarga(mat, n) {
  const c = N().carga, livre = N().cap - c[mat];
  const q = Math.max(0, Math.min(n, livre));
  c[mat] += q;
  return q;
}
function fortuna() {
  if (!S || !S.hero) return 0;
  const c = N().carga;
  return H().ouro + c.madeira * MERCADORIAS.madeira.venda + c.sal * MERCADORIAS.sal.venda + c.metal * MERCADORIAS.metal.venda + H().sacola.reduce((a, i) => a + ITENS[i].valor, 0);
}
function fim(causa) {
  if (S.over) return;
  S.over = { causa, fortuna: fortuna() };
  S.combat = null; S.naval = null; S.enc = null;
  let rec = 0; try { rec = +localStorage.getItem(RECORDE) || 0; if (S.over.fortuna > rec) localStorage.setItem(RECORDE, S.over.fortuna); } catch (e) { }
  S.over.recorde = Math.max(rec, S.over.fortuna);
  log(`<b>Fim da linha.</b> ${esc(causa)}`, 'big bad');
  fx('fim', 'Fim da linha');
}

/* ---------- mar ---------- */
function velejar(q, r) {
  if (S.view !== 'sea' || S.enc || S.naval || S.combat || S.over) return;
  if (!noMundo(q, r) || dist(S.pos, { q, r }) !== 1) return;
  const ct = custoPara(q, r), rel = ventoRel(q, r);
  pagar(ct, `${N().trip} tripulantes ÷ velocidade ${N().vel}${rel === 'favor' ? ', vento a favor' : rel === 'contra' ? ', vento contra' : ''}`);
  if (S.over) return;
  veneno(); if (S.over) return;
  S.pos = { q, r }; S.trail.push({ q, r }); if (S.trail.length > 60) S.trail.shift();
  S.stats.viagens++;
  mudarVento();
  if ((N().moral ?? 6) <= 2 && N().trip > 1 && !N().jangada && rolar('Motim?') <= 2) { N().trip--; log('Um marujo descontente pula no mar e nada para longe. A tripulação está à beira do motim.', 'bad'); }
  const il = ilhaAqui();
  if (il) { atracar(il); return; }
  if (S.tesouroMar && S.tesouroMar.q === q && S.tesouroMar.r === r) { cavarTesouroMar(); return; }
  let ev = EVENTOS_MAR[rolar('Evento no mar')];
  if ((ev === 'nada' || ev === 'amigo') && N().procurado > 0 && rolar('Procurado?') <= N().procurado) { log('Sua bandeira é conhecida. Velas inimigas no horizonte!', 'bad'); ev = 'inimigo'; }
  if (ev === 'inimigo') {
    const t = NAVIOS_INIMIGOS[rolar('Navio inimigo')];
    S.enc = { tipo: 'naval', foe: { nome: t[0], hab: t[1], pv: t[2], maxPv: t[2], loot: t[3] } };
    log(`Um <b>${t[0]}</b> inimigo surge (ataque ${t[1]}, casco ${t[2]}).`, 'big');
    fx('navioInimigo', `${t[0]} inimigo!`);
  } else if (ev === 'monstro') {
    const m = MONSTROS_MAR[rolar('Monstro do mar')];
    if (m[3] === 'pessoal') { log(`Um <b>${m[0]}</b> salta para o convés!`, 'big bad'); iniciarCombate([inimigo(m[0], m[1], m[2])], 'mar'); }
    else { fx('monstro', m[0] + '!'); S.enc = { tipo: 'naval', foe: { nome: m[0], hab: m[1], pv: m[2], maxPv: m[2], monstro: true } }; log(`Das profundezas surge um <b>${m[0]}</b> (ataque ${m[1]}, vida ${m[2]})!`, 'big bad'); }
  } else if (ev === 'tempestade') {
    log('Tempestade! A viagem se arrasta.', 'bad');
    fx('tempestade', 'Tempestade!');
    pagar(custoMar(), 'tempestade');
    if (!S.over) moral(-1, 'tempestade');
  } else if (ev === 'amigo') {
    const a = NAVIOS_AMIGOS[rolar('Navio amigo')];
    S.enc = { tipo: 'amigo', nome: a[0], itens: a[1], precos: Object.fromEntries(Object.keys(MERCADORIAS).map(k => [k, +(0.9 + Math.random() * .4).toFixed(2)])) };
    log(`Um <b>${a[0]}</b> amigo acena. Dá para negociar.`, 'good');
    fx('amigo', `${a[0]} amigo à vista`);
  } else if (rolar('Algo no horizonte?') >= 5) {
    const id = pick(Object.keys(ESCOLHAS));
    S.enc = { tipo: 'escolha', id };
    log(ESCOLHAS[id].txt, 'big');
    fx(ESCOLHAS[id].fx, ESCOLHAS[id].titulo);
  } else { S.enc = { tipo: 'calmaria', pescou: false }; log('Mar calmo. Nada à vista.'); fx('calmaria', 'Mar calmo'); }
}

/* ---------- vento ---------- */
const VENTO_NOME = ['leste', 'nordeste', 'noroeste', 'oeste', 'sudoeste', 'sudeste'];
function ventoRel(q, r) {
  const i = DIR6.findIndex(([a, b]) => S.pos.q + a === q && S.pos.r + b === r);
  if (i < 0) return 'lado';
  return i === S.vento ? 'favor' : i === (S.vento + 3) % 6 ? 'contra' : 'lado';
}
function custoPara(q, r) {
  const base = custoMar(), rel = ventoRel(q, r);
  const agitado = S.clima === 'agitado' ? 1 : 0;
  return (rel === 'favor' ? Math.max(1, Math.ceil(base / 2)) : rel === 'contra' ? Math.ceil(base * 1.5) : base) + agitado;
}
const CLIMAS = {
  limpo: { nome: 'Céu limpo', efeito: 'Sem efeito', peso: 40 },
  nublado: { nome: 'Nublado', efeito: 'Sem efeito', peso: 30 },
  neblina: { nome: 'Neblina', efeito: '+1 na fuga e no ataque surpresa', peso: 15 },
  agitado: { nome: 'Mar agitado', efeito: '+1 mantimento por movimento no mar', peso: 15 },
};
function mudarVento() {
  if (Math.random() < 0.25) { S.vento = (S.vento + (Math.random() < .5 ? 1 : 5)) % 6; log(`O vento vira: agora sopra para ${VENTO_NOME[S.vento]}.`); }
  if (Math.random() < 0.2) {
    let r = Math.random() * 100, novo = 'limpo';
    for (const [k, c] of Object.entries(CLIMAS)) { if ((r -= c.peso) < 0) { novo = k; break; } }
    if (novo !== S.clima) { S.clima = novo; log(`O tempo muda: ${CLIMAS[novo].nome.toLowerCase()}.${CLIMAS[novo].efeito !== 'Sem efeito' ? ' ' + CLIMAS[novo].efeito + '.' : ''}`); }
  }
}
/* painel fixo de clima e vento no canto do mapa */
const ICONE_CLIMA = {
  limpo: '<circle cx="20" cy="20" r="8" fill="#ffe27a"/><g stroke="#ffe27a" stroke-width="2.5" stroke-linecap="round">' + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<path d="M${(20 + Math.cos(a) * 12).toFixed(1)} ${(20 + Math.sin(a) * 12).toFixed(1)} L${(20 + Math.cos(a) * 16).toFixed(1)} ${(20 + Math.sin(a) * 16).toFixed(1)}"/>`; }).join('') + '</g>',
  nublado: '<circle cx="27" cy="14" r="6" fill="#ffe27a"/><path d="M10 30 a7 7 0 0 1 2 -13.5 a9 9 0 0 1 17 3 a6 6 0 0 1 1 10.5z" fill="#dfe8ec"/>',
  neblina: '<g stroke="#cfe0e6" stroke-width="3" stroke-linecap="round" fill="none"><path d="M6 12 h22"/><path d="M12 19 h22"/><path d="M6 26 h20"/><path d="M14 33 h16"/></g>',
  agitado: '<g stroke="#9fd8e0" stroke-width="3" fill="none" stroke-linecap="round"><path d="M4 16 q6 -6 12 0 t12 0 t12 0"/><path d="M4 26 q6 -6 12 0 t12 0 t12 0"/><path d="M4 36 q6 -6 12 0 t12 0 t12 0"/></g>',
};
function renderClima() {
  const el = $('#clima'); if (!el) return;
  if (!S || S.screen !== 'game' || !S.hero || S.dungeon || S.clima == null) { el.innerHTML = ''; return; }
  const c = CLIMAS[S.clima], base = custoMar(), ag = S.clima === 'agitado' ? 1 : 0;
  el.innerHTML = `<div class="clima-card c-${S.clima}">
    <div class="cl-linha"><svg viewBox="0 0 40 40" aria-hidden="true">${ICONE_CLIMA[S.clima]}</svg><div><b>${c.nome}</b><small>${c.efeito}</small></div></div>
    <div class="cl-linha"><span class="seta" style="--rot:${[0, -60, -120, 180, 120, 60][S.vento]}deg">➜</span><div><b>Vento para ${VENTO_NOME[S.vento]}</b><small>a favor ${Math.max(1, Math.ceil(base / 2)) + ag} · de lado ${base + ag} · contra ${Math.ceil(base * 1.5) + ag}</small></div></div>
  </div>`;
}

/* ---------- eventos com escolha ---------- */
const ESCOLHAS = {
  naufrago: { titulo: 'Um náufrago!', fx: 'homemPeixe', txt: 'Um náufrago agarrado a um barril acena desesperado.',
    op: [['Resgatar (−2 mantimentos)', () => { pagar(2, 'comida para o náufrago'); if (S.over) return; if (N().trip < N().maxTrip && !N().jangada) { N().trip++; log('Ele jura lealdade e entra para a tripulação (+1 marujo).', 'good'); } else log('Não há vaga a bordo, mas ele agradece a comida e fica até o próximo porto.', 'good'); moral(1, 'boa ação'); }],
      ['Seguir viagem', () => { log('Os gritos somem atrás do navio.'); moral(-1, 'deixaram um homem no mar'); }]] },
  garrafa: { titulo: 'Uma garrafa', fx: 'pesca', txt: 'Uma garrafa boia ao lado do casco, com um papel enrolado dentro.',
    op: [['Abrir a garrafa', () => {
      const r = rolar('Garrafa');
      if (r <= 2) log('A tinta borrou. Só dá para ler "...não confie no cozinheiro".');
      else if (r <= 4) { const o = pick(S.ilhas.filter(i => !S.rumores[i.id])) || pick(S.ilhas); S.rumores[o.id] = true; log(`Uma carta de comerciante: em <b>${esc(o.nome)}</b> se compra ${NOME_MAT(o.produz)} barato e se vende ${NOME_MAT(o.procura)} caro.`, 'good'); }
      else { const alvo = pontoMarLonge(); S.tesouroMar = alvo; log('Um <b>mapa do tesouro</b>! Um X vermelho apareceu na sua carta náutica.', 'big good'); fx('tesouro', 'Mapa do tesouro!'); }
    }], ['Deixar boiar', () => log('A garrafa segue com a corrente.')]] },
  socorro: { titulo: 'Pedido de socorro', fx: 'amigo', txt: 'Um navio avariado iça bandeira de socorro.',
    op: [['Ajudar (1 madeira ou 15 ouro)', () => {
      if (N().carga.madeira > 0) N().carga.madeira--; else if (H().ouro >= 15) H().ouro -= 15; else { log('Você não tem nada para oferecer.'); return; }
      if (rolar('Socorro') <= 2) {
        log('<b>Emboscada!</b> Era tudo encenação: piratas saltam dos porões!', 'big bad');
        const t = NAVIOS_INIMIGOS[1];
        S.enc = { tipo: 'naval', foe: { nome: 'Navio Pirata', hab: t[1], pv: t[2], maxPv: t[2], loot: t[3] }, lutando: true };
        duelNovo('naval'); const c0 = N().casco; danoNavio(2); if (S.enc) duelRodada(c0, S.enc.foe.pv, 'Emboscado!', 'Ataque traiçoeiro', S.enc.foe);
        return 'manter';
      }
      const o = rolar('Gratidão', 2) * 5; H().ouro += o; log(`O capitão agradece com ${o} de ouro.`, 'good'); moral(1, 'boa ação');
    }], ['Ignorar', () => log('Você mantém o rumo. Melhor não arriscar.')]] },
  cardume: { titulo: 'Um cardume!', fx: 'pesca', txt: 'Um cardume enorme ferve ao redor do navio.',
    op: [['Lançar as redes', () => { const n = rolar('Cardume', 2); H().mant += n; log(`Redes cheias: +${n} mantimentos.`, 'good'); moral(1, 'barriga cheia'); }], ['Seguir viagem', () => log('Os peixes ficam para outro dia.')]] },
};
function escolher(i) {
  const e = S.enc; if (!e || e.tipo !== 'escolha') return;
  const op = ESCOLHAS[e.id].op[+i]; if (!op) return;
  S.enc = null;
  const r = op[1]();
  if (r === 'manter') return;
}
function pontoMarLonge() {
  for (let t = 0; t < 500; t++) {
    const r = rnd(ROWS) - 1, c = rnd(COLS) - 1, q = c - Math.floor(r / 2), p = { q, r };
    if (S.ilhas.some(i => i.q === q && i.r === r)) continue;
    if (dist(p, S.pos) >= 3) return p;
  }
  return { q: S.pos.q + 2, r: S.pos.r };
}
function cavarTesouroMar() {
  S.tesouroMar = null;
  const o = rolar('Tesouro afundado') * 40; H().ouro += o;
  log(`Mergulhadores descem no ponto do X e voltam com um baú: <b>${o} de ouro</b>!`, 'big good');
  fx('tesouro', `Tesouro do mapa: ${o} de ouro!`);
  if (rolar('Algo mais?') >= 4) addItem(pick(['joia', 'idolo', 'coroa']));
  moral(2, 'tesouro encontrado');
}

function atracar(il) {
  S.view = 'land'; S.land = { q: 0, r: 0 }; S.enc = null;
  if (!il.conhecida) {
    il.conhecida = true;
    il.estab = ESTABELECIMENTOS[rolar('Estabelecimentos')];
    il.tamanho = rolar('Tamanho da ilha (2d6+6)', 2) + 6;
    criarHex(il, 0, 0, 'porto');
    log(`Você descobre <b>${esc(il.nome)}</b>: ${il.tamanho} hexágonos, com ${il.estab.map(e => ESTAB_NOME[e].toLowerCase()).join(', ')} no porto.`, 'big');
    fx('descoberta', esc(il.nome));
  } else { log(`Você atraca em <b>${esc(il.nome)}</b>.`); fx('atracar', esc(il.nome)); }
  il.hexes[key(0, 0)].visitado = true;
  entregas(il);
}

function zarpar() {
  if (S.view !== 'land' || S.combat || S.enc || S.land.q || S.land.r) return;
  if (S.dungeon) return;
  S.view = 'sea'; log(`O ${esc(N().nome)} levanta âncora.`);
}

/* ---------- batalha naval ---------- */
function navalAtacar() {
  const e = S.enc; if (!e || e.tipo !== 'naval') return;
  if (!e.lutando) {
    e.lutando = true;
    duelNovo('naval');
    if (!e.foe.monstro && teste('ataque surpresa', S.clima === 'neblina' ? 1 : 0)) { e.foe.pv -= 1; log('Você surpreende o inimigo: −1 no casco dele!', 'good'); duelRodada(N().casco, e.foe.pv + 1, 'Ataque surpresa!', 'Pego de surpresa', e.foe); }
    if (e.foe.pv <= 0) { vitoriaNaval(); return; }
    log('Canhões prontos! Clique em Disparar.'); return;
  }
  if (!UI.duelo) duelNovo('naval');
  const cascoDe = N().casco, iniDe = e.foe.pv;
  const a = rolar('Seu navio') + poder(), b = rolar(e.foe.nome) + e.foe.hab;
  log(`Salva: você ${a} × ${b} ${esc(e.foe.nome)}.`);
  if (a > b) { e.foe.pv -= 2; log(`Acerto! O ${esc(e.foe.nome)} perde 2.`, 'good'); }
  else if (b > a) danoNavio(2);
  else { e.foe.pv -= 1; danoNavio(1); }
  if (S.enc) duelRodada(cascoDe, iniDe, `Salva: ${a}`, `Salva: ${b}`, e.foe);
  if (S.over || !S.enc) return;
  if (e.foe.pv <= 0) vitoriaNaval();
}
function danoNavio(n) {
  N().casco = Math.max(0, N().casco - n); UI.hit = true;
  log(`O ${esc(N().nome)} sofre ${n} de dano no casco.`, 'bad');
  if (N().casco <= 0) naufragio();
}
function fugirMar() {
  const e = S.enc; if (!e || e.tipo !== 'naval') return;
  const r = rolar('Fuga') + N().vel + (S.clima === 'neblina' ? 1 : 0);
  if (r >= 6) { UI.duelo = null; fx('fuga', 'Fuga!'); log(`Velas cheias! Você escapa (${r}).`, 'good'); S.enc = null; return; }
  log(`Não deu para escapar (${r}).`, 'bad');
  const cascoDe = N().casco;
  danoNavio(2);
  if (S.enc && e.lutando) duelRodada(cascoDe, e.foe.pv, `Fuga: ${r}`, 'Bloqueou a fuga', e.foe);
}
function abordar() {
  const e = S.enc; if (!e || e.tipo !== 'naval' || e.foe.monstro || S.combat) return;
  e.lutando = true; UI.duelo = null;
  const f = e.foe;
  log(`Ganchos! Sua tripulação salta para o convés do ${esc(f.nome)}. Você enfrenta o capitão!`, 'big');
  iniciarCombate([inimigo(`Capitão do ${f.nome}`, 5 + Math.floor(f.hab / 3), 6 + Math.ceil(f.pv / 2), 'capitao')], 'abordagem');
}
function vitoriaNaval(captura = false) {
  const e = S.enc, f = e.foe;
  N().procurado = Math.min(3, N().procurado + 1);
  S.stats.navios++;
  if (captura) S.stats.capturados = (S.stats.capturados || 0) + 1;
  if (f.nome === 'Elemental da Água') S.stats.elemental = true;
  if (!f.monstro) mudarRep(ilhaPerto(S.pos), -1, 'batalha perto do porto');
  if (captura) { log(`O ${esc(f.nome)} se rende! Você saqueia o navio inteiro antes de deixá-lo à deriva. Nível de procurado: ${N().procurado}.`, 'big good'); const o = rolar('Cofre do capitão', 2) * 10; H().ouro += o; log(`O cofre do capitão tinha ${o} de ouro.`, 'good'); moral(2, 'abordagem vitoriosa'); }
  else { log(`O ${esc(f.nome)} afunda! Nível de procurado: ${N().procurado}.`, 'big good'); moral(1, 'vitória no mar'); }
  duelFim(() => fx(captura ? 'tesouro' : 'afundar', captura ? `${esc(f.nome)} capturado!` : `O ${esc(f.nome)} afunda!`));
  if (f.loot) {
    const got = [];
    for (const [m, d] of Object.entries(f.loot)) { const q = addCarga(m, dado(d, `Saque: ${MERCADORIAS[m].nome}`) + (captura ? dado(d, `Porão inteiro: ${MERCADORIAS[m].nome}`) : 0)); if (q) got.push(`${q} ${MERCADORIAS[m].nome.toLowerCase()}`); }
    log(got.length ? `Você resgata ${got.join(', ')}.` : 'O porão está cheio; o saque afunda junto.', 'good');
  } else { const n = rolar('Carne de monstro'); H().mant += n; log(`Você salga a carne do monstro: +${n} mantimentos.`, 'good'); }
  S.enc = null;
}
function naufragio() {
  log(`<b>O ${esc(N().nome)} afundou!</b>`, 'big bad');
  UI.duelo = null;
  fx('naufragio', 'Naufrágio!', { interromper: true });
  S.enc = null;
  const alcance = rolar('Nadar (hexágonos)');
  const perto = [...S.ilhas].sort((a, b) => dist(a, S.pos) - dist(b, S.pos))[0];
  const d = dist(perto, S.pos);
  if (d > alcance) { fim(`Você nadou ${alcance} hexágonos, mas ${perto.nome} estava a ${d}. O mar levou ${H().nome}.`); return; }
  const h = H();
  h.pv = Math.max(1, Math.ceil(h.pv / 2)); h.mant = 0; h.ouro = 0; h.sacola = []; h.cinto = []; h.ativa = 0;
  S.ship = { nome: 'Jangada', vel: 1, casco: 4, maxCasco: 4, canhoes: 0, trip: 2, maxTrip: 2, cap: 5, carga: { madeira: 0, sal: 0, metal: 0 }, procurado: 0, jangada: true };
  S.pos = { q: perto.q, r: perto.r }; S.trail = [];
  log(`Você chega nadando a ${esc(perto.nome)}, sem nada além da roupa do corpo. Com destroços, monta uma jangada.`, 'big');
  atracar(perto);
}

/* ---------- card de duelo ---------- */
function snapIni(a) { const outros = S.combat ? S.combat.inimigos.filter(x => x !== a && x.pv > 0).length : 0; return { nome: a.nome, pv: a.pv, max: a.maxPv, outros }; }
function duelNovo(modo) {
  if (modo === 'naval') { const f = S.enc.foe; UI.duelo = { modo, rodada: 0, eu: { nome: N().nome, pv: N().casco, max: N().maxCasco }, ini: { nome: f.nome, pv: f.pv, max: f.maxPv }, ultimo: null, seq: 1 }; return; }
  const a = vivos()[0]; if (!a) return;
  UI.duelo = { modo: 'pessoal', rodada: S.combat.rodada, eu: { nome: H().nome, pv: H().pv, max: H().maxPv }, ini: snapIni(a), ultimo: null, seq: 1 };
}
function duelRodada(euDe, iniDe, meuTxt, seuTxt, alvo) {
  const d = UI.duelo; if (!d) return;
  const naval = d.modo === 'naval', euPv = naval ? N().casco : H().pv;
  d.rodada = naval ? (d.rodada || 0) + 1 : (S.combat ? S.combat.rodada : d.rodada);
  d.eu = { ...d.eu, pv: euPv, max: naval ? N().maxCasco : H().maxPv };
  d.ini = naval ? { nome: alvo.nome, pv: alvo.pv, max: alvo.maxPv } : snapIni(alvo);
  d.ultimo = { causei: Math.max(0, iniDe - alvo.pv), levei: Math.max(0, euDe - euPv), euDe, iniDe, meuTxt, seuTxt };
  d.seq++;
}
function duelFim(depois) {
  const d = UI.duelo;
  if (!d) { if (depois) depois(); return; }
  // a luta acabou: o card fica na tela com um X; ao fechar, vem o card do resultado
  d.fechando = true; d.depois = depois || null;
}
function fecharDuelo(mostrarResultado = true) {
  const d = UI.duelo; if (!d || !d.fechando) return;
  UI.duelo = null;
  if (mostrarResultado && d.depois) d.depois();
}
function renderDuelo() {
  const el = $('#duel'); if (!el) return;
  if (!S || S.screen !== 'game' || !S.hero) { el.innerHTML = ''; return; }
  if (!UI.duelo && S.combat && !S.over) duelNovo('pessoal');
  if (!UI.duelo && S.enc && S.enc.tipo === 'naval' && S.enc.lutando) duelNovo('naval');
  const d = UI.duelo;
  if (!d) { el.innerHTML = ''; return; }
  const animar = d.visto !== d.seq; d.visto = d.seq;
  if (!animar && !d.fechando) { d.ultimo = null; d.eu.pv = d.modo === 'naval' ? N().casco : H().pv; }
  if (animar && d.ultimo && typeof SOM !== 'undefined') { SOM.tocar(d.modo === 'naval' ? 'canhao' : 'espada'); if (d.ultimo.levei) setTimeout(() => SOM.tocar('dano'), 380); }
  el.innerHTML = DUEL.render(d, animar);
}

/* ---------- combate pessoal ---------- */
function inimigo(nome, hab, pv, esp) { return { nome, hab, pv, maxPv: pv, esp }; }
function inimigoTerreno(t) {
  const tab = INIMIGOS[t === 'dungeon' ? 'masmorra' : t];
  const e = tab[rolar(`Inimigo (${TERRENO_NOME[t]})`, 2)];
  if (e[3] === 'hidra') return [inimigo('Cabeça esquerda', 9, 5, 'hidra'), inimigo('Cabeça direita', 9, 5, 'hidra'), inimigo('Corpo da Hidra', 0, 9, 'hidraCorpo')];
  if (e[3] === 'sanguessuga') { const n = rolar('Quantas sanguessugas'); return Array.from({ length: n }, (_, i) => inimigo(`Sanguessuga ${i + 1}`, 1, 1, 'sanguessuga')); }
  return [inimigo(e[0], e[1], e[2], e[3])];
}
function iniciarCombate(lista, onde) {
  const c = { inimigos: lista, onde, mod: 0, rodada: 1, alvo: 0, venenoMordida: false };
  S.combat = c;
  const e = lista[0];
  log(`Combate contra <b>${esc(lista.length > 2 && e.esp === 'sanguessuga' ? lista.length + ' sanguessugas' : e.esp === 'hidra' ? 'a Hidra de Duas Cabeças' : e.nome)}</b>!`, 'big');
  if (e.esp === 'macaco' && rolar('Homem Macaco no galho?') % 2 === 0) { c.mod -= 2; log('Ele está num galho: −2 na sua habilidade.', 'bad'); }
  if (e.esp === 'enguia') { c.mod -= 2; log('Na água escura, você luta com −2 de habilidade.', 'bad'); }
  if (e.esp === 'caverna') { const r = rolar('Pedrada?'); if (r === 1 || r === 3) { log('Uma pedra voa na sua direção!', 'bad'); ferir(1, 'A pedrada'); } }
  if (e.esp === 'centopeia' && rolar('Mordida venenosa?') === 6) { c.venenoMordida = true; log('A centopeia tem mordida venenosa: dano 3.', 'bad'); }
  if (e.esp === 'lesma' && rolar('Cuspe da lesma?') === 6) { log('A lesma cospe saliva venenosa!'); if (!teste('desviar')) ferir(3, 'A saliva'); }
  if (e.esp === 'sapo') { log('O sapo prepara um cuspe...'); if (!teste('desviar')) ferir(2, 'O cuspe cegante'); }
  if (S.combat) duelNovo('pessoal');
}
function vivos() { return S.combat.inimigos.filter(i => i.pv > 0); }
function atacar(i) {
  const c = S.combat; if (!c || S.over) return;
  const v = vivos(); const alvo = c.inimigos[i] && c.inimigos[i].pv > 0 ? c.inimigos[i] : v[0];
  const h = H(), euDe = h.pv, iniDe = alvo.pv; let seuAlvo = 0;
  const meu = rolar('Seu ataque', 2) + h.forca + h.hab + arma().bonus + c.mod;
  let total = 0;
  for (const e of v) {
    if (e.esp === 'sanguessuga' && c.rodada > 1) e.hab = Math.min(3, 1 + c.rodada - 1);
    const dv = rolarV(e.nome, 2);
    let seu = dv[0] + dv[1] + e.hab;
    if (c.rodada === 1 && e.esp === 'coruja') seu += 4;
    if (c.rodada === 1 && e.esp === 'aguia') seu += 3;
    const dmg = e.esp === 'areia' ? 1 : (e.esp === 'cobra' || (e.esp === 'centopeia' && c.venenoMordida)) ? 3 : 2;
    if (e.esp === 'aranha' && dv[0] === dv[1]) { log('A aranha lança uma teia! Você está preso.', 'bad'); total += 2; }
    if (e.esp === 'troglodita') { const x = dv.filter(d => d === 1 || d === 5).length; if (x) { log(`O troglodita acerta golpes sujos (+${x}).`, 'bad'); total += x; } }
    if (e.esp === 'escorpiao' && dv[0] === 6 && dv[1] === 6 && !h.veneno) { h.veneno = true; log('O ferrão encontra sua veia: <b>envenenado</b>!', 'bad'); }
    if (e === alvo) {
      seuAlvo = seu;
      log(`Você ${meu} × ${seu} ${esc(e.nome)}.`);
      if (meu > seu) { e.pv = Math.max(0, e.pv - 2); log(`Você acerta ${esc(e.nome)} (−2${e.pv <= 0 ? ', caiu' : ''}).`, 'good'); }
      else if (seu > meu) total += dmg;
      else { e.pv = Math.max(0, e.pv - 1); log(`Empate: você leva vantagem e ${esc(e.nome)} perde 1.`, 'good'); }
    } else if (seu > meu) { total += dmg; log(`${esc(e.nome)} te acerta pelo flanco.`, 'bad'); }
  }
  if (h.veneno) total += 1;
  if (total) ferir(total, v.length > 1 ? 'Os inimigos' : alvo.nome);
  duelRodada(euDe, iniDe, `Ataque: ${meu}`, `Ataque: ${seuAlvo}`, alvo);
  if (S.over) return;
  c.rodada++;
  checarVitoria();
}
function checarVitoria() {
  const c = S.combat, l = c.inimigos;
  const hidra = l.some(e => e.esp === 'hidraCorpo');
  const venceu = hidra ? (l.find(e => e.esp === 'hidraCorpo').pv <= 0 || l.filter(e => e.esp === 'hidra').every(e => e.pv <= 0)) : !vivos().length;
  if (!venceu) return;
  S.combat = null; S.stats.vitorias++;
  log('Vitória!', 'big good');
  duelFim(() => fx('vitoria', 'Vitória!'));
  if (c.onde === 'abordagem') { if (S.enc && S.enc.tipo === 'naval') vitoriaNaval(true); return; }
  recompensas(l[0]);
  if (c.onde === 'dungeon') {
    S.dungeon.limpa = true;
    const m = dm();
    if (m.guardiao && m.tesouro === S.dungeon.atual && l[0].nome === m.guardiao.nome) { m.guardiao.vivo = false; m.guardiao.pv = 0; log('O guardião cai. O baú do tesouro está livre!', 'big good'); }
  }
}
function recompensas(e) {
  const h = H();
  const ouro = n => { h.ouro += n; log(`+${n} de ouro.`, 'good'); };
  switch (e.esp) {
    case 'javali': { const n = rolar('Carne de javali'); h.mant += n; log(`+${n} mantimentos.`, 'good'); break; }
    case 'urso2': addItem('pele', 2); break;
    case 'urso1': addItem('pele', 1); break;
    case 'gigante': case 'ouro1d6': ouro(rolar('Ouro')); break;
    case 'ouro1d6m1': ouro(Math.max(0, rolar('Ouro') - 1)); break;
    case 'anao': ouro(rolar('Ouro', 2)); break;
    case 'aguia': addItem('ovo', rolar('Ovos de águia')); break;
    case 'verme': { const n = rolar('Carne'); h.mant += n; log(`+${n} mantimentos.`, 'good'); const m = rolar('Marfim') - 1; if (m) addItem('marfim', m); break; }
    default: if (/Piratas|Ladrões/.test(e.nome)) ouro(rolar('Bolsos revirados', 2));
  }
}
function fugirTerra() {
  const c = S.combat; if (!c || c.onde === 'mar') return;
  if (c.onde === 'dungeon') {
    if (!S.dungeon.prev) return;
    if (teste('fugir')) { log('Você corre de volta para a sala anterior.', 'good'); S.combat = null; UI.duelo = null; S.dungeon.atual = S.dungeon.prev; S.dungeon.prev = null; return; }
  } else if (teste('fugir')) { log('Você foge correndo para o hexágono anterior.', 'good'); S.combat = null; UI.duelo = null; S.land = { ...S.landPrev }; return; }
  const euDe = H().pv;
  ferir(1, 'O golpe pelas costas');
  const a = vivos()[0]; if (a && S.combat) duelRodada(euDe, a.pv, 'Fuga falhou', 'Golpe pelas costas', a);
}

/* ---------- ilha ---------- */
function andar(q, r) {
  const il = ilhaAqui();
  if (S.view !== 'land' || S.combat || S.enc || S.over || S.dungeon) return;
  if (dist(S.land, { q, r }) !== 1) return;
  let hx = il.hexes[key(q, r)];
  if (!hx) {
    if (il.count >= il.tamanho) return;
    const ultimo = il.count + 1 === il.tamanho;
    criarHex(il, q, r, ultimo ? 'dungeon' : TERRENOS[rolar('Terreno', 2)]);
    hx = il.hexes[key(q, r)];
    log(ultimo ? 'No fim da trilha, a entrada de uma <b>dungeon</b>.' : `Você avança para ${TERRENO_NOME[hx.terreno].toLowerCase()}.`);
  }
  pagar(1, 'caminhada'); if (S.over) return;
  veneno(); if (S.over) return;
  S.landPrev = { ...S.land }; S.land = { q, r }; hx.visitado = true;
  const ev = EVENTOS_TERRA[hx.terreno];
  if (!ev) return;
  const e = ev[rolar(`Evento (${TERRENO_NOME[hx.terreno]})`) - 1];
  eventoTerra(e, hx.terreno, 'terra');
}
function eventoTerra(e, t, onde) {
  switch (e) {
    case 'inimigo': iniciarCombate(inimigoTerreno(t), onde); break;
    case 'inseto': fx('inseto', 'Picada de inseto!'); log('Picada de inseto!'); ferir(1, 'A picada'); break;
    case 'escorrega': fx('escorrega', 'Escorregou!'); log('O chão de pedra solta escorrega...'); if (!teste('equilíbrio')) ferir(2, 'A queda'); break;
    case 'armadilha': fx('armadilha', 'Armadilha!'); log('Uma armadilha!', 'bad'); if (!teste('reflexo')) ferir(3, 'A armadilha'); break;
    case 'desmaiou': fx('desmaiou', 'Você desmaiou'); log('O calor te derruba. Você desmaia.', 'bad'); ferir(1, 'O sol'); if (!S.over) pagar(2, 'água perdida'); break;
    case 'tempestadeAreia': fx('tempestadeAreia', 'Tempestade de areia!'); log('Tempestade de areia!', 'bad'); pagar(2, 'tempestade de areia'); if (!S.over && !teste('abrigo')) ferir(1, 'A areia'); break;
    case 'tesouro': { const o = rolar('Tesouro', 2) * 10; fx('tesouro', `Tesouro: ${o} de ouro!`); H().ouro += o; log(`Um baú escondido: <b>${o} de ouro</b>!`, 'big good'); if (rolar('Joia?') === 6) addItem('joia'); break; }
    default: log('Nada acontece.'); fx('passos', '');
  }
}
function cacar() {
  const il = ilhaAqui(), hx = il.hexes[key(S.land.q, S.land.r)];
  if (!hx || hx.cacado || !EVENTOS_TERRA[hx.terreno] || hx.terreno === 'masmorra') return;
  hx.cacado = true;
  if (teste('caçar')) { const n = rolar('Caça'); fx('caca', `+${n} mantimentos`); H().mant += n; log(`Você caça e defuma a carne: +${n} mantimentos.`, 'good'); }
  else log('A caça escapou.');
}
function pescar() {
  if (!S.enc || S.enc.tipo !== 'calmaria' || S.enc.pescou) return;
  S.enc.pescou = true;
  const r = rolar('Pesca');
  if (r <= 2) log('Nem um peixe mordeu a isca.');
  else { const n = rolar('Peixes'); fx('pesca', `+${n} mantimentos`); H().mant += n; log(`Rede cheia: +${n} mantimentos.`, 'good'); }
}

/* dungeon */
function entrarDungeon() {
  const il = ilhaAqui(), hx = il.hexes[key(S.land.q, S.land.r)];
  if (!hx || hx.terreno !== 'dungeon' || il.dungeonFeita) return;
  if (!il.dmap) { il.dmap = DG.novo(rolar('Tamanho da dungeon (1d6+3)') + 3); log(`A dungeon tem ${il.dmap.alvo} salas até o tesouro.`); }
  DG.ajustar(il.dmap);
  const ent = Object.values(il.dmap.segs).find(s => s.kind === 'entrada');
  S.dungeon = { ilha: il.id, atual: ent.id, prev: null };
  UI.camView = null;
  log(`Você acende uma tocha e desce na dungeon de ${esc(il.nome)}.`, 'big');
  fx('dungeon', 'A dungeon');
}
const dm = () => S.ilhas[S.dungeon.ilha].dmap;
function dPorta(id) {
  const d = S.dungeon; if (!d || S.combat || S.over) return;
  const m = dm(), p = m.portas[id];
  if (!p || (p.seg !== d.atual && p.to !== d.atual) || p.estado === 'bloqueada') return;
  if (p.to) { irSala(p.seg === d.atual ? p.to : p.seg); return; }
  const r = DG.abrir(m, id, rolar);
  if (!r) {
    log('Atrás da porta só há pedras: o túnel desabou.');
    const nova = DG.repor(m);
    if (nova) log(`Você sente uma corrente de ar: uma passagem se abre ${nova.id === d.atual ? 'aqui' : nova.kind === 'entrada' ? 'na escadaria' : 'na sala ' + (nova.id - 1)}.`);
    if (DG.semSaida(m) && !m.tesouro) { m.tesouro = d.atual; log('Sem mais caminhos... mas uma pedra solta esconde o <b>baú do tesouro</b>!', 'big good'); acordarGuardiao(m); }
    return;
  }
  if (!r.novo) { log('A porta dá para um lugar que você já conhece.'); irSala(r.seg.id); return; }
  d.prev = d.atual; d.atual = r.seg.id; r.seg.visitado = true;
  pagar(1, 'tempo na dungeon'); if (S.over) return;
  if (r.seg.kind === 'tesouro') { log('Uma câmara enorme. No centro, um baú coberto de pó: <b>o tesouro</b>!', 'big good'); acordarGuardiao(m); return; }
  log(`${esc(r.seg.nome)}.`);
  const e = EVENTOS_TERRA.masmorra[rolar('Evento (Masmorra)') - 1];
  r.seg.evento = e;
  eventoTerra(e, 'masmorra', 'dungeon');
  if (!S.over && !S.combat && DG.semSaida(m) && !m.tesouro) { m.tesouro = d.atual; log('Não há mais portas... e ali no canto está o <b>baú do tesouro</b>!', 'big good'); acordarGuardiao(m); }
}
/* o tesouro tem um guardião: um inimigo da masmorra mais forte */
function acordarGuardiao(m) {
  if (!m.guardiao) {
    const e = INIMIGOS.masmorra[rolar('Guardião do tesouro', 2)];
    m.guardiao = inimigo(`${e[0]}, o Guardião`, e[1] + 2, e[2] + 6, e[3] === 'centopeia' || e[3] === 'aranha' || e[3] === 'troglodita' ? e[3] : 'guardiao');
    m.guardiao.vivo = true;
  }
  if (!m.guardiao.vivo || S.ilhas[S.dungeon.ilha].dungeonFeita) return;
  log(`Algo se mexe ao lado do baú: <b>${esc(m.guardiao.nome)}</b> protege o tesouro!`, 'big bad');
  iniciarCombate([m.guardiao], 'dungeon');
}
function irSala(id) {
  const d = S.dungeon; if (!d || S.combat) return;
  if (!dm().segs[id] || !dm().segs[id].visitado || id === d.atual) return;
  const c = DG.caminho(dm(), d.atual, id); if (!c) return;
  d.prev = c[c.length - 2]; d.atual = id;
  if (dm().tesouro === id && dm().guardiao && dm().guardiao.vivo) acordarGuardiao(dm());
}
function abrirTesouro() {
  const il = S.dungeon && S.ilhas[S.dungeon.ilha];
  if (!il || il.dungeonFeita || il.dmap.tesouro !== S.dungeon.atual || S.combat) return;
  if (il.dmap.guardiao && il.dmap.guardiao.vivo) { acordarGuardiao(il.dmap); return; }
  tesouroDungeon();
}
function tesouroDungeon() {
  const il = S.ilhas[S.dungeon.ilha], h = H();
  il.dungeonFeita = true; S.stats.dungeons++;
  const o = rolar('Tesouro da dungeon') * 50; h.ouro += o;
  const item = ['joia', 'joia', 'mapa', 'idolo', 'idolo', 'coroa'][rolar('Item valioso') - 1];
  fx('tesouro', `${o} de ouro e ${ITENS[item].nome}!`);
  log(`No fundo da dungeon: <b>${o} de ouro</b> e um(a) <b>${ITENS[item].nome}</b>!`, 'big good');
  addItem(item);
  h.forca++; log(`A aventura te endureceu: Força ${h.forca}.`, 'good');
  moral(1, 'o capitão voltou rico');
  S.missoes.filter(m => m.tipo === 'dungeon' && m.ilha === il.id).forEach(m => { h.ouro += m.recompensa; log(`Missão cumprida: <b>+${m.recompensa} de ouro</b>.`, 'big good'); mudarRep(S.ilhas[m.origem], 1, 'missão cumprida'); });
  mudarRep(il, 1, 'a dungeon foi limpa');
  S.missoes = S.missoes.filter(m => !(m.tipo === 'dungeon' && m.ilha === il.id));
}
function sairDungeon() {
  const d = S.dungeon; if (!d || S.combat) return;
  if (dm().segs[d.atual].kind !== 'entrada') return;
  const feita = S.ilhas[d.ilha].dungeonFeita;
  S.dungeon = null; UI.camView = null;
  log(feita ? 'Você sobe a escadaria carregando o tesouro.' : 'Você volta à luz do dia. A dungeon continua lá.');
}

/* ---------- porto ---------- */
const preco = (k, onde) => Math.max(1, Math.round(MERCADORIAS[k].compra * (onde ? onde.precos[k] : 1) * fatorRep(onde, false)));
const precoVenda = (k, onde) => Math.max(1, Math.round(MERCADORIAS[k].venda * (onde ? onde.precos[k] : 1) * fatorRep(onde, true)));
function comprar(k, qtd, onde) {
  const h = H(), p = preco(k, onde);
  let feito = 0;
  for (let i = 0; i < qtd; i++) {
    if (h.ouro < p) break;
    if (k === 'mant') h.mant++;
    else if (k === 'pocao' || k === 'antidoto') { if (h.sacola.length >= 10) break; h.sacola.push(k); }
    else if (!addCarga(k, 1)) break;
    h.ouro -= p; feito++;
  }
  return feito;
}
function vender(k, qtd, onde) {
  const h = H(), p = precoVenda(k, onde);
  let feito = 0;
  for (let i = 0; i < qtd; i++) {
    if (k === 'mant') { if (h.mant <= 0) break; h.mant--; }
    else if (N().carga[k] > 0) N().carga[k]--;
    else break;
    h.ouro += p; feito++;
  }
  return feito;
}
function venderItem(i) { const h = H(), id = h.sacola[i]; if (!id) return; fx('ouro', `+${ITENS[id].valor} de ouro`); h.sacola.splice(i, 1); h.ouro += ITENS[id].valor; log(`Vendeu ${ITENS[id].nome} por ${ITENS[id].valor}.`); }
function usarItem(i) {
  const h = H(), id = h.sacola[i];
  if (id === 'pocao') { h.sacola.splice(i, 1); fx('cura', 'Poção de cura'); log(`Poção de cura: +${curar(8)} PV.`, 'good'); }
  if (id === 'antidoto') { h.sacola.splice(i, 1); fx('cura', 'Antídoto'); h.veneno = false; log('O antídoto limpa o veneno.', 'good'); }
  if (id === 'mapa') {
    if (S.tesouroMar) { log('Você já está seguindo um mapa. Encontre o X primeiro.'); return; }
    h.sacola.splice(i, 1); S.tesouroMar = pontoMarLonge();
    log('Você decifra o <b>Mapa Antigo</b>: um X vermelho aparece na carta náutica. Navegue até ele para desenterrar o tesouro.', 'big good');
    fx('tesouro', 'Mapa decifrado!');
  }
}
function gerarMissoes(il) {
  const outras = S.ilhas.filter(i => i.id !== il.id);
  const mats = ['madeira', 'sal', 'metal'];
  const ms = [];
  const dest = pick(outras), mat = pick(mats), q = 4 + rnd(6);
  ms.push({ id: rnd(1e6), tipo: 'entrega', ilha: dest.id, mat, qtd: q, recompensa: q * MERCADORIAS[mat].compra * 2 + 40, origem: il.id });
  const alvo = outras.filter(i => !i.dungeonFeita);
  if (alvo.length) { const a = pick(alvo); ms.push({ id: rnd(1e6), tipo: 'dungeon', ilha: a.id, recompensa: 150 + rnd(6) * 50, origem: il.id }); }
  il.missoes = ms;
}
function aceitarMissao(id) {
  const il = ilhaAqui(), m = (il.missoes || []).find(x => x.id === id);
  if (!m || S.missoes.length >= 3) return;
  S.missoes.push(m); il.missoes = il.missoes.filter(x => x.id !== id);
  log(`Missão aceita: ${descMissao(m)}.`);
}
function descMissao(m) {
  const il = S.ilhas[m.ilha];
  return m.tipo === 'entrega' ? `levar ${m.qtd} de ${MERCADORIAS[m.mat].nome.toLowerCase()} para ${il.nome} (${m.recompensa} de ouro)` : `saquear a dungeon de ${il.nome} (${m.recompensa} de ouro)`;
}
function entregas(il) {
  for (const m of [...S.missoes]) {
    if (m.tipo !== 'entrega' || m.ilha !== il.id) continue;
    if (N().carga[m.mat] >= m.qtd) {
      N().carga[m.mat] -= m.qtd; H().ouro += m.recompensa;
      S.missoes = S.missoes.filter(x => x !== m);
      fx('ouro', `Entrega: +${m.recompensa} de ouro`);
      moral(1, 'missão cumprida');
      mudarRep(il, 1, 'entrega feita');
      log(`Entrega feita em ${esc(il.nome)}: <b>+${m.recompensa} de ouro</b>.`, 'big good');
    } else log(`Faltam ${m.qtd - N().carga[m.mat]} de ${MERCADORIAS[m.mat].nome.toLowerCase()} para a entrega aqui.`);
  }
}
function custoMelhoria(tipo) {
  const n = N();
  return {
    casco: { madeira: 4, metal: 2, ouro: 40, ok: true, txt: '+2 de casco máximo' },
    canhao: { metal: 3, ouro: 60, ok: n.canhoes < 10, txt: '+1 canhão (+2 de ataque)' },
    vela: { madeira: 6, sal: 2, ouro: 80, ok: n.vel < 5, txt: '+1 de velocidade' },
    porao: { madeira: 6, ouro: 40, ok: true, txt: '+10 de carga' },
    beliche: { madeira: 4, ouro: 30, ok: n.maxTrip < 24, txt: '+2 vagas de tripulação' },
  }[tipo];
}
function podePagar(c) { const n = N(), h = H(); return c.ok && h.ouro >= (c.ouro || 0) && ['madeira', 'sal', 'metal'].every(m => n.carga[m] >= (c[m] || 0)); }
function melhorar(tipo) {
  const c = custoMelhoria(tipo), n = N();
  if (!podePagar(c)) return;
  H().ouro -= c.ouro || 0; ['madeira', 'sal', 'metal'].forEach(m => n.carga[m] -= c[m] || 0);
  if (tipo === 'casco') { n.maxCasco += 2; n.casco += 2; }
  if (tipo === 'canhao') n.canhoes++;
  if (tipo === 'vela') n.vel++;
  if (tipo === 'porao') n.cap += 10;
  if (tipo === 'beliche') n.maxTrip += 2;
  log(`Estaleiro: ${c.txt}.`, 'good');
}
function reparar() {
  const n = N(), h = H();
  while (n.casco < n.maxCasco) {
    if (n.carga.madeira > 0) n.carga.madeira--;
    else if (h.ouro >= 15) h.ouro -= 15;
    else break;
    n.casco++;
  }
  log('O estaleiro calafeta o casco.');
}
function comprarNavio() { const h = H(); if (h.ouro < 300 || !N().jangada) return; h.ouro -= 300; const nome = pick(NOMES_NAVIOS); S.ship = navioInicial(nome); S.ship.trip = 4; log(`Você compra uma chalupa usada: o <b>${esc(nome)}</b>. Contrate tripulação na taverna.`, 'big good'); }
function comprarArma(id) {
  const h = H(), a = ARMAS.find(x => x.id === id);
  if (!a || h.ouro < a.preco || h.cinto.length >= h.cintoMax) return;
  h.ouro -= a.preco; h.cinto.push({ ...a }); h.ativa = h.cinto.length - 1;
  log(`Você compra um(a) ${a.nome}.`, 'good');
}
function venderArma(i) { const h = H(), a = h.cinto[i]; if (!a) return; h.cinto.splice(i, 1); h.ouro += Math.floor(a.preco / 2); h.ativa = Math.max(0, Math.min(h.ativa, h.cinto.length - 1)); log(`Vendeu ${a.nome}.`); }

/* ---------- estado ---------- */
function estadoNovo() { return { screen: 'title', log: [], missoes: [], stats: { viagens: 0, navios: 0, vitorias: 0, dungeons: 0 } }; }
/* ---------- saves: 3 espaços neste aparelho (+ cópia na nuvem quando nuvem.js estiver carregado) ---------- */
// A nuvem (Supabase, projeto MeusJogos) está desligada por enquanto: para religar, volte a incluir
// a biblioteca do Supabase e o nuvem.js no index.html. Sem eles, nenhum botão de conta aparece.
const NUVEM_ATIVA = typeof NUVEM !== 'undefined';
const ESPACOS = [1, 2, 3];
const chaveEspaco = n => `${SAVE}-e${n}`;
const CHAVE_ULTIMO = 'dadosaomar-ultimo';
(function migrarSaveAntigo() {
  try {
    const v = localStorage.getItem(SAVE);
    if (v && !localStorage.getItem(chaveEspaco(1))) { const o = JSON.parse(v); o.espaco = 1; o.salvoEm = o.salvoEm || Date.now(); localStorage.setItem(chaveEspaco(1), JSON.stringify(o)); localStorage.setItem(CHAVE_ULTIMO, '1'); }
    if (v) localStorage.removeItem(SAVE);
  } catch (e) { }
})();
function lerLocal(n) { try { const t = localStorage.getItem(chaveEspaco(n)); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function resumoDe() {
  const il = ilhaAqui();
  return { pirata: S.hero.nome, navio: S.ship.nome, fortuna: fortuna(), onde: S.over ? 'fim de jogo' : S.dungeon ? 'numa dungeon' : il ? il.nome : 'em alto-mar', capitao: !!S.titulo, fim: !!S.over, salvoEm: S.salvoEm };
}
function salvar() {
  if (!S.hero || !S.espaco || S.screen !== 'game') return;
  S.salvoEm = Date.now();
  S.resumo = resumoDe();
  try { localStorage.setItem(chaveEspaco(S.espaco), JSON.stringify(S)); localStorage.setItem(CHAVE_ULTIMO, String(S.espaco)); } catch (e) { }
  if (typeof NUVEM !== 'undefined') NUVEM.agendar(S.espaco, S.resumo, S);
}
function carregar() { let n = 1; try { n = +localStorage.getItem(CHAVE_ULTIMO) || 1; } catch (e) { } return lerLocal(n); }
/* junta o que há no aparelho com o que há na nuvem; vence a versão mais recente */
function infoEspacos() {
  return ESPACOS.map(n => {
    const l = lerLocal(n), nu = (UI.nuvemLista || []).find(x => x.espaco === n);
    const tl = l && l.hero ? (l.salvoEm || 1) : 0, tn = nu ? Date.parse(nu.atualizado_em) : 0;
    const daNuvem = tn > tl + 3000;
    const resumo = daNuvem ? nu.resumo : tl ? (l.resumo || { pirata: l.hero.nome, navio: l.ship.nome, fortuna: l.hero.ouro, onde: l.over ? 'fim de jogo' : 'partida salva' }) : null;
    return { n, vazio: !resumo, resumo, daNuvem, naNuvem: !!tn, quando: Math.max(tl, tn) };
  });
}
async function atualizarNuvemLista() {
  if (typeof NUVEM === 'undefined' || !NUVEM.usuario()) { UI.nuvemLista = []; return; }
  UI.nuvemCarregando = true; render();
  UI.nuvemLista = await NUVEM.listar();
  UI.nuvemCarregando = false; render();
}
async function carregarEspaco(n) {
  const info = infoEspacos().find(x => x.n === n);
  if (!info || info.vazio) return;
  let o = lerLocal(n);
  if (info.daNuvem) { const d = await NUVEM.baixar(n); if (d && d.dados) { o = d.dados; o.salvoEm = Date.parse(d.atualizado_em); } }
  if (!o || !o.hero) return;
  if (typeof FX !== 'undefined') FX.limpar();
  S = o; S.espaco = n;
  UI.camView = null; UI.modal = null; UI.duelo = null; UI.estab = null; UI.confirmar = null;
  if (S.dungeon && !('ilha' in S.dungeon)) S.dungeon = null;
  if (S.dungeon && S.ilhas[S.dungeon.ilha].dmap) DG.ajustar(S.ilhas[S.dungeon.ilha].dmap);
  S.screen = 'game';
  if (info.daNuvem) log('Partida carregada da nuvem (era a versão mais recente).');
}
function apagarEspaco(n) {
  if (UI.confirmar !== 'apagar:' + n) { UI.confirmar = 'apagar:' + n; return; }
  UI.confirmar = null;
  try { localStorage.removeItem(chaveEspaco(n)); } catch (e) { }
  UI.nuvemLista = (UI.nuvemLista || []).filter(x => x.espaco !== n);
  if (typeof NUVEM !== 'undefined') NUVEM.apagar(n);
  if (S.espaco === n) { S = estadoNovo(); UI.modal = 'partidas'; }
}
const dataCurta = t => { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
function htmlPartidas() {
  const logado = typeof NUVEM !== 'undefined' && NUVEM.usuario();
  return `<div class="sheet partidas"><h2>Partidas salvas</h2>
    <p class="hint">${!NUVEM_ATIVA ? 'As partidas ficam salvas neste navegador, neste aparelho.' : logado ? `Conectado como <b>${esc(NUVEM.usuario().email)}</b>: as partidas também ficam na nuvem.` : 'As partidas ficam salvas neste aparelho. Entre com uma conta para guardá-las na nuvem e jogar em outros aparelhos.'}${UI.nuvemCarregando ? ' Buscando partidas na nuvem…' : ''}</p>
    ${UI.msgPartidas ? `<div class="warn">${UI.msgPartidas}</div>` : ''}
    <ul class="slots">${infoEspacos().map(x => {
      const r = x.resumo;
      if (x.vazio) return `<li class="slot vazio"><div><b>Espaço ${x.n}</b><small>vazio</small></div><div class="acts">${b('novoEm', 'Novo jogo aqui', x.n, 'mini primary')}</div></li>`;
      const conf = UI.confirmar;
      return `<li class="slot${S.espaco === x.n && S.hero ? ' atual' : ''}"><div><b>Espaço ${x.n} · ${esc(r.pirata)}</b><small>${esc(r.navio)} · ${r.fim ? 'fim de jogo' : esc(r.onde || '')} · fortuna ${r.fortuna || 0}${r.capitao ? ' · Capitão da Coroa' : ''}</small><small class="quando">${dataCurta(x.quando)}${NUVEM_ATIVA ? ' · ' + (x.daNuvem ? 'versão da nuvem' : x.naNuvem ? 'neste aparelho e na nuvem' : 'só neste aparelho') : ''}</small></div>
        <div class="acts">${b('carregar', S.espaco === x.n && S.hero ? 'Voltar' : 'Carregar', x.n, 'mini primary')}${conf === 'novo:' + x.n ? b('novoEm', 'Confirmar: apagar e recomeçar', x.n, 'mini red') : b('novoEm', 'Recomeçar', x.n, 'mini ghost')}${ARQ_ATIVO ? b('exportar', 'Salvar em arquivo', x.n, 'mini ghost') : ''}${conf === 'apagar:' + x.n ? b('apagarEspaco', 'Confirmar: apagar', x.n, 'mini red') : b('apagarEspaco', 'Apagar', x.n, 'mini ghost')}</div></li>`;
    }).join('')}</ul>
    <div class="acts center">${ARQ_ATIVO ? b('importar', 'Carregar de arquivo (.lam)') : ''}${NUVEM_ATIVA ? b('conta', logado ? 'Conta e nuvem' : 'Entrar para salvar na nuvem') : ''}${b('fecharPartidas', 'Fechar', '', 'ghost')}</div>
    ${ARQ_ATIVO ? '<p class="hint">"Salvar em arquivo" baixa a partida num arquivo <b>.lam</b> criptografado. Guarde-o onde quiser e use "Carregar de arquivo" para continuar, neste ou em outro aparelho.</p>' : ''}</div>`;
}
/* arquivos .lam: salvar e carregar a partida em arquivo criptografado.
   Desligado por enquanto (os saves ficam só no navegador): para religar, volte a incluir
   o arquivo.js e o <input id="arquivoLam"> no index.html. Sem eles, nenhum botão aparece. */
const ARQ_ATIVO = typeof ARQ !== 'undefined';
const slugNome = t => (String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'pirata');
function dataArquivo() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}`; }
function htmlImportar() {
  const im = UI.importado, o = im.dados, r = o.resumo || {};
  return `<div class="sheet partidas"><h2>Carregar arquivo</h2>
    <p>Arquivo <b>${esc(im.nome)}</b>: <b>${esc(o.hero.nome)}</b> no ${esc(o.ship.nome)} · fortuna ${r.fortuna ?? o.hero.ouro}${o.titulo ? ' · Capitão da Coroa' : ''}${im.criadoEm ? ' · salvo em ' + dataCurta(Date.parse(im.criadoEm)) : ''}.</p>
    <p class="hint">Escolha em qual espaço colocar esta partida.</p>
    <ul class="slots">${infoEspacos().map(x => `<li class="slot${x.vazio ? ' vazio' : ''}"><div><b>Espaço ${x.n}${x.vazio ? '' : ' · ' + esc(x.resumo.pirata)}</b><small>${x.vazio ? 'vazio' : 'a partida atual deste espaço será substituída'}</small></div><div class="acts">${UI.confirmar === 'imp:' + x.n ? b('importarEm', 'Confirmar: substituir', x.n, 'mini red') : b('importarEm', 'Colocar aqui', x.n, 'mini primary')}</div></li>`).join('')}</ul>
    <div class="acts center">${b('cancelarImport', 'Cancelar', '', 'ghost')}</div></div>`;
}
function htmlConta() {
  const u = typeof NUVEM !== 'undefined' && NUVEM.usuario();
  if (typeof NUVEM === 'undefined' || !NUVEM.disponivel()) return `<div class="sheet conta"><h2>Conta e nuvem</h2><p>A nuvem não está disponível agora (sem internet ou biblioteca bloqueada). O jogo continua salvando neste aparelho.</p><div class="acts center">${b('fecharConta', 'Fechar', '', 'primary')}</div></div>`;
  if (u) return `<div class="sheet conta"><h2>Conta e nuvem</h2><p>Conectado como <b>${esc(u.email)}</b>.</p><p class="hint">Situação: ${textoNuvem()}${NUVEM.erro() ? ' — ' + esc(NUVEM.erro()) : ''}</p>
    <p>Suas partidas são enviadas para a nuvem alguns segundos depois de cada mudança e quando você fecha a página. Em outro aparelho, entre com o mesmo e-mail e abra "Partidas salvas".</p>
    ${UI.contaMsg ? `<div class="warn">${esc(UI.contaMsg)}</div>` : ''}
    <div class="acts center">${b('enviarJa', 'Enviar agora')}${b('partidas', 'Partidas salvas')}${b('sairConta', 'Sair da conta', '', 'ghost')}${b('fecharConta', 'Fechar', '', 'primary')}</div></div>`;
  return `<div class="sheet conta"><h2>Conta e nuvem</h2><p>Com uma conta, suas partidas ficam guardadas na nuvem e você continua de qualquer aparelho.</p>
    <form id="formConta" class="fields col" autocomplete="on" onsubmit="return false"><label>E-mail<input id="cEmail" type="email" autocomplete="email" maxlength="120" required></label><label>Senha<input id="cSenha" type="password" autocomplete="current-password" minlength="6" maxlength="72" required></label></form>
    ${UI.contaMsg ? `<div class="warn">${esc(UI.contaMsg)}</div>` : ''}
    <div class="acts center">${b('entrarConta', 'Entrar', '', 'primary')}${b('criarConta', 'Criar conta')}${b('fecharConta', 'Agora não', '', 'ghost')}</div>
    <p class="hint">Ao criar a conta você recebe um e-mail de confirmação. Confirme e depois entre aqui.</p></div>`;
}
function textoNuvem() {
  if (typeof NUVEM === 'undefined' || !NUVEM.disponivel()) return 'nuvem indisponível';
  if (!NUVEM.usuario()) return 'sem conta (salvo só neste aparelho)';
  return { ok: 'salvo na nuvem', pendente: 'alterações a enviar', salvando: 'salvando…', offline: 'sem conexão: salvo neste aparelho', erro: 'erro ao enviar' }[NUVEM.estado()] || 'conectado';
}
function renderNuvem() {
  const el = $('#nuvem'); if (!el) return;
  const u = typeof NUVEM !== 'undefined' && NUVEM.disponivel() && NUVEM.usuario();
  el.textContent = !u ? '☁ Entrar' : NUVEM.estado() === 'ok' ? '☁ Salvo' : NUVEM.estado() === 'salvando' ? '☁ Salvando…' : NUVEM.estado() === 'erro' ? '☁ Erro' : NUVEM.estado() === 'offline' ? '☁ Offline' : '☁ Pendente';
  el.className = `btn ghost small nuvem n-${u ? NUVEM.estado() : 'fora'}`;
  el.title = textoNuvem();
}

const A = {
  novo() {
    const livre = infoEspacos().find(x => x.vazio);
    if (!livre) { UI.modal = 'partidas'; UI.msgPartidas = 'Os três espaços estão ocupados. Escolha um para recomeçar ou apague uma partida.'; atualizarNuvemLista(); return; }
    A.novoEm(livre.n, true);
  },
  novoEm(n, direto) {
    n = +n;
    const info = infoEspacos().find(x => x.n === n);
    if (!direto && info && !info.vazio && UI.confirmar !== 'novo:' + n) { UI.confirmar = 'novo:' + n; return; }
    if (typeof FX !== 'undefined') FX.limpar();
    UI.duelo = null; UI.modal = null; UI.estab = null; UI.confirmar = null; UI.msgPartidas = null;
    S = estadoNovo(); S.espaco = n; S.screen = 'create'; A.rolar();
  },
  continuar() { const n = +(localStorage.getItem(CHAVE_ULTIMO) || 0); const info = infoEspacos().find(x => x.n === n && !x.vazio) || infoEspacos().find(x => !x.vazio); if (info) return carregarEspaco(info.n); },
  carregar: n => carregarEspaco(+n),
  apagarEspaco: n => apagarEspaco(+n),
  recomecar() { A.novoEm(S.espaco || 1, true); },
  async exportar(n) {
    n = +(n || S.espaco || 0);
    if (S.hero && S.espaco === n) salvar();
    const o = lerLocal(n);
    UI.modal = 'partidas';
    if (!o || !o.hero) { UI.msgPartidas = 'Não há partida neste espaço.'; return; }
    try {
      const nome = `${slugNome(o.hero.nome)}_${dataArquivo()}.lam`;
      ARQ.baixar(await ARQ.criar(o), nome);
      UI.msgPartidas = `Partida de <b>${esc(o.hero.nome)}</b> salva no arquivo <b>${esc(nome)}</b> (veja a pasta de downloads).`;
    } catch (e) { UI.msgPartidas = esc(e.message); }
  },
  importar() { const inp = $('#arquivoLam'); if (inp) { inp.value = ''; inp.click(); } },
  importarEm(n) {
    n = +n; const im = UI.importado; if (!im) return;
    const info = infoEspacos().find(x => x.n === n);
    if (info && !info.vazio && UI.confirmar !== 'imp:' + n) { UI.confirmar = 'imp:' + n; return; }
    const o = im.dados; o.espaco = n; o.salvoEm = Date.now(); o.screen = 'game';
    try { localStorage.setItem(chaveEspaco(n), JSON.stringify(o)); }
    catch (e) { UI.modal = 'partidas'; UI.msgPartidas = 'Não foi possível gravar a partida neste navegador.'; return; }
    UI.importado = null; UI.confirmar = null;
    return carregarEspaco(n).then(() => log(`Partida carregada do arquivo ${esc(im.nome)}.`, 'big good'));
  },
  cancelarImport() { UI.importado = null; UI.confirmar = null; UI.modal = 'partidas'; },
  partidas() { UI.modal = 'partidas'; UI.msgPartidas = null; UI.confirmar = null; atualizarNuvemLista(); },
  fecharPartidas() { UI.modal = null; UI.confirmar = null; UI.msgPartidas = null; },
  conta() { UI.modal = 'conta'; UI.contaMsg = null; },
  fecharConta() { UI.modal = null; UI.contaMsg = null; },
  async entrarConta() {
    const e = ($('#cEmail') || {}).value, p = ($('#cSenha') || {}).value;
    if (!e || !p) { UI.contaMsg = 'Preencha e-mail e senha.'; return; }
    UI.contaMsg = 'Entrando…'; render();
    try { await NUVEM.entrar(e.trim(), p); UI.contaMsg = null; await atualizarNuvemLista(); UI.modal = 'partidas'; }
    catch (err) { UI.contaMsg = err.message; }
  },
  async criarConta() {
    const e = ($('#cEmail') || {}).value, p = ($('#cSenha') || {}).value;
    if (!e || !p) { UI.contaMsg = 'Preencha e-mail e senha.'; return; }
    UI.contaMsg = 'Criando conta…'; render();
    try { const confirmar = await NUVEM.criarConta(e.trim(), p); UI.contaMsg = confirmar ? 'Conta criada! Abra o e-mail de confirmação, clique no link e depois volte aqui e toque em Entrar.' : null; if (!confirmar) await atualizarNuvemLista(); }
    catch (err) { UI.contaMsg = err.message; }
  },
  async sairConta() { await NUVEM.sair(); UI.nuvemLista = []; UI.contaMsg = 'Você saiu. As partidas continuam salvas neste aparelho.'; },
  async enviarJa() { salvar(); await NUVEM.enviarAgora(); },
  rolar() { UI.rolls = []; const nome = $('#pnome')?.value?.trim() || pick(NOMES_PIRATAS); const navio = $('#nnome')?.value?.trim() || pick(NOMES_NAVIOS); S.draft = { ...novoPirata(nome, navio), rolls: UI.rolls.slice() }; },
  comecar() {
    const d = S.draft; d.hero.nome = $('#pnome').value.trim() || d.hero.nome; d.ship.nome = $('#nnome').value.trim() || d.ship.nome;
    Object.assign(S, { hero: d.hero, ship: d.ship, draft: null, screen: 'game', ilhas: gerarMundo(), view: 'land', land: { q: 0, r: 0 }, landPrev: { q: 0, r: 0 }, trail: [], over: null, combat: null, enc: null, dungeon: null });
    S.pos = { q: S.ilhas[0].q, r: S.ilhas[0].r }; S.trail = [{ ...S.pos }];
    UI.aba = null;
    log(`<b>${esc(S.hero.nome)}</b> e a tripulação do <b>${esc(S.ship.nome)}</b> estão em Porto Seguro. O objetivo: ficar rico.`, 'big');
  },
  velejar: a => { const [q, r] = a.split(',').map(Number); velejar(q, r); },
  andar: a => { const [q, r] = a.split(',').map(Number); andar(q, r); },
  zarpar, navalAtacar, fugirMar, abordar, comprarTitulo,
  diario() { UI.modal = 'diario'; },
  fecharDuelo() { fecharDuelo(true); },
  som() { if (typeof SOM !== 'undefined') SOM.alternar(); },
  dica: k => marcarDica(k),
  semDicas() { const d = dicasVistas(); d.off = true; try { localStorage.setItem(CHAVE_DICAS, JSON.stringify(d)); } catch (e) { } }, escolha: i => escolher(i),
  rum() { const n = N(), h = H(), c = 2 * n.trip; if (h.ouro < c || n.jangada) return; h.ouro -= c; log(`Rodada de rum para ${n.trip} marujos (${c} de ouro).`); moral(3, 'rum na taverna'); }, pescar, cacar, seguir() { S.enc = null; },
  atacar: i => atacar(+i), fugirTerra,
  dungeon: entrarDungeon, sairDungeon, dporta: id => dPorta(+id), dsala: id => irSala(+id), tesouro: abrirTesouro,
  aba: a => { UI.aba = UI.aba === a ? null : a; },
  abrirEstab: a => { const [tipo, ctx] = a.split(":"); UI.estab = { tipo, ctx, item: null, novo: true, fb: null }; },
  fecharEstab: () => { UI.estab = null; },
  estabItem: k => { if (UI.estab) { UI.estab.item = k || null; UI.estab.novoItem = !!k; UI.estab.fb = null; } },
  qtdPasso: a => { const [m, k, d] = a.split(":"); const ch = m + ":" + k; UI.qtd[ch] = Math.max(1, (UI.qtd[ch] || 1) + (+d)); },
  qtdSet: a => { const [m, k, n] = a.split(":"); UI.qtd[m + ":" + k] = Math.max(1, +n); },
  qtdAcao: a => {
    const [modo, k] = a.split(':');
    const inp = document.querySelector(`[data-qtd="${k}"][data-modo="${modo}"]`);
    const q = Math.max(1, Math.min(999, parseInt(inp && inp.value, 10) || 1));
    UI.qtd[`${modo}:${k}`] = q;
    const onde = S.enc && S.enc.tipo === 'amigo' ? S.enc : ilhaAqui();
    const nome = MERCADORIAS[k].nome.toLowerCase(), antes = H().ouro;
    if (modo === 'c') {
      const feito = comprar(k, q, onde);
      if (feito) { log(`Comprou ${feito} de ${nome} por ${antes - H().ouro} de ouro.`); if (UI.estab) UI.estab.fb = { modo, n: feito, ouro: antes - H().ouro, seq: (UI.estab.fb ? UI.estab.fb.seq : 0) + 1 }; }
      if (feito < q) log(feito ? `Só deu para levar ${feito}: ${H().ouro < preco(k, onde) ? 'acabou o ouro' : 'não cabe mais'}.` : 'Não foi possível comprar: falta ouro ou espaço.', 'bad');
    } else {
      const feito = vender(k, q, onde);
      if (feito) { log(`Vendeu ${feito} de ${nome} por ${H().ouro - antes} de ouro.`); if (UI.estab) UI.estab.fb = { modo, n: feito, ouro: H().ouro - antes, seq: (UI.estab.fb ? UI.estab.fb.seq : 0) + 1 }; }
      if (feito < q) log(feito ? `Você só tinha ${feito} para vender.` : `Você não tem ${nome} para vender.`, 'bad');
    }
  },
  comprar: a => { const [k, q] = a.split(':'); comprar(k, +q, S.enc && S.enc.tipo === 'amigo' ? S.enc : ilhaAqui()); },
  vender: a => { const [k, q] = a.split(':'); vender(k, +q, S.enc && S.enc.tipo === 'amigo' ? S.enc : ilhaAqui()); },
  venderItem: i => venderItem(+i), usar: i => usarItem(+i),
  recrutar() { const h = H(), n = N(); if (h.ouro >= 20 && n.trip < n.maxTrip) { h.ouro -= 20; n.trip++; log('Um novo marujo assina o rol.'); } },
  descansar() { const h = H(); if (h.ouro >= 10) { h.ouro -= 10; h.pv = h.maxPv; log('Uma noite numa cama de verdade: PV recuperados.', 'good'); fx('cura', 'Bem descansado'); } },
  aula() { const h = H(), c = 120 * h.hab; if (h.ouro >= c) { h.ouro -= c; h.hab++; log(`Você aprende truques novos: Habilidade ${h.hab}.`, 'good'); } },
  treino() { const h = H(), c = 150 * h.forca; if (h.ouro >= c) { h.ouro -= c; h.forca++; log(`Treino pesado: Força ${h.forca}.`, 'good'); } },
  cinto() { const h = H(), c = 100 * h.cintoMax; if (h.ouro >= c && h.cintoMax < 5) { h.ouro -= c; h.cintoMax++; log('Cinto novo, com mais uma bainha.'); } },
  armaCompra: id => comprarArma(id), armaVenda: i => venderArma(+i), empunhar: i => { H().ativa = +i; },
  missao: id => aceitarMissao(+id), reparar, melhorar, comprarNavio,
  regras() { UI.modal = 'regras'; }, menu() { UI.modal = 'menu'; }, fechar() { UI.modal = null; }, inicio() { UI.modal = null; S.screen = 'title'; },
};

function act(n, a) {
  if (!A[n]) return;
  UI.rolls = [];
  UI.logAtual = [];
  const acaoDeTela = ['zoomMais', 'zoomMenos', 'enquadrar', 'qtdPasso', 'qtdSet', 'estabItem', 'abrirEstab', 'fecharEstab', 'aba', 'menu', 'regras', 'fechar', 'empunhar', 'fecharDuelo', 'diario', 'som'].includes(n);
  if (typeof FX !== 'undefined' && !acaoDeTela) FX.novoAto();
  // uma nova ação do jogo tira da tela o card de uma luta que já acabou
  if (!acaoDeTela && UI.duelo && UI.duelo.fechando) fecharDuelo(false);
  const ouroAntes = S && S.hero ? S.hero.ouro : 0;
  const r = A[n](a);
  if (r && typeof r.then === 'function') { r.then(() => finalizarAcao(n, ouroAntes), e => { UI.contaMsg = e.message; render(); }); return; }
  finalizarAcao(n, ouroAntes);
}
const ACOES_SEM_JOGO = ['exportar', 'importar', 'importarEm', 'cancelarImport', 'novo', 'novoEm', 'comecar', 'continuar', 'carregar', 'apagarEspaco', 'partidas', 'fecharPartidas', 'conta', 'fecharConta', 'entrarConta', 'criarConta', 'sairConta', 'enviarJa'];
function finalizarAcao(n, ouroAntes) {
  if (S && S.hero && S.screen === 'game' && !ACOES_SEM_JOGO.includes(n)) aposAcao(ouroAntes);
  if (S && !['apagarEspaco', 'sairConta'].includes(n)) salvar();
  render();
}

/* ================= RENDER ================= */
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function blob(cx, cy, R, seed, pts = 11) {
  const r = seeded(seed + 7);
  const p = Array.from({ length: pts }, (_, i) => { const a = i / pts * Math.PI * 2, k = R * (0.72 + r() * 0.38); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.85]; });
  let d = `M${((p[0][0] + p[pts - 1][0]) / 2).toFixed(1)},${((p[0][1] + p[pts - 1][1]) / 2).toFixed(1)}`;
  for (let i = 0; i < pts; i++) { const a = p[i], b = p[(i + 1) % pts]; d += ` Q${a[0].toFixed(1)},${a[1].toFixed(1)} ${((a[0] + b[0]) / 2).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)}`; }
  return d + 'Z';
}
const NAVIO_SVG = `<g class="ship"><path class="hull" d="M-16 2 L16 2 L11 10 L-12 10 Z"/><path class="mast" d="M-2 2 V-20 M7 2 V-13"/><path class="sail" d="M-2 -18 Q8 -12 -2 -2 Z"/><path class="sail" d="M7 -12 Q14 -8 7 -1 Z"/><path class="sail2" d="M-4 -18 Q-14 -10 -4 -2 Z"/><path class="flag" d="M-2 -20 l-7 2 l7 2 z"/></g>`;

function renderMar() {
  let custos = '';
  const svg = $('#map');
  let s = '', minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  const vizinhos = new Set(DIR6.map(([dq, dr]) => key(S.pos.q + dq, S.pos.r + dr)));
  const livre = !S.enc && !S.naval && !S.combat && !S.over;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const q = c - Math.floor(r / 2), [x, y] = px(q, r, RS);
    minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
    const go = livre && vizinhos.has(key(q, r));
    s += `<polygon class="hx${go ? ' go' : ''}" points="${poly(x, y, RS)}" ${go ? `data-act="velejar" data-arg="${q},${r}"` : ''}/>`;
    if (go && !S.ilhas.some(i => i.q === q && i.r === r)) { const rel = ventoRel(q, r), [ox, oy] = px(S.pos.q, S.pos.r, RS), dl = Math.hypot(x - ox, y - oy) || 1, bx = x + (x - ox) / dl * RS * .55, by = y + (y - oy) / dl * RS * .55; custos += `<g class="custo ${rel}" data-act="velejar" data-arg="${q},${r}"><circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="7"/><text x="${bx.toFixed(1)}" y="${(by + 3.3).toFixed(1)}">${custoPara(q, r)}</text></g>`; }
  }
  const trail = S.trail.map(p => px(p.q, p.r, RS).map(v => v.toFixed(1)).join(',')).join(' ');
  s += `<polyline class="trail" points="${trail}"/>`;
  for (const il of S.ilhas) {
    const [x, y] = px(il.q, il.r, RS);
    const go = livre && vizinhos.has(key(il.q, il.r));
    s += `<g class="ilha${il.conhecida ? ' known' : ''}${go ? ' go' : ''}" ${go ? `data-act="velejar" data-arg="${il.q},${il.r}"` : ''}>
      <path class="shoal" d="${blob(x, y, RS * 1.05, il.seed)}"/><path class="sand" d="${blob(x, y, RS * 0.82, il.seed)}"/><path class="green" d="${blob(x + 2, y - 1, RS * 0.5, il.seed + 3, 8)}"/>
      ${il.casa ? `<path class="flagpole" d="M${x} ${y} v-18"/><path class="flagc" d="M${x} ${y - 18} l12 4 l-12 4z"/>` : ''}
      ${il.dungeonFeita ? `<text class="x" x="${x + 9}" y="${y + 6}">✕</text>` : ''}
      ${!il.conhecida ? `<text class="unk" x="${x}" y="${y + 6}">?</text>` : ''}
      <text class="nm" x="${x}" y="${y + RS + 6}">${esc(il.conhecida || S.rumores[il.id] ? il.nome : 'Ilha desconhecida')}</text>
      ${il.conhecida || S.rumores[il.id] ? `<text class="rota" x="${x}" y="${y + RS + 19}">barato: ${NOME_MAT(il.produz)} · caro: ${NOME_MAT(il.procura)}</text>` : ''}</g>`;
  }
  // rosa dos ventos
  s += `<g class="rose" transform="translate(${maxx - 6} ${miny + 26})"><circle r="22"/><path d="M0 -26 L5 0 L0 26 L-5 0Z M-26 0 L0 5 L26 0 L0 -5Z"/><text y="-30">N</text></g>`;
  const [sx, sy] = px(S.pos.q, S.pos.r, RS);
  s += custos;
  if (S.tesouroMar) { const [tx, ty] = px(S.tesouroMar.q, S.tesouroMar.r, RS); s += `<g class="xmarca"><path d="M${tx - 9} ${ty - 9} L${tx + 9} ${ty + 9} M${tx + 9} ${ty - 9} L${tx - 9} ${ty + 9}"/></g>`; }
  const naIlha = !!ilhaAqui();
  s += `<g class="boat" style="transform:translate(${sx + (naIlha ? 18 : 0)}px,${sy + (naIlha ? 8 : 2)}px)">${S.enc && S.enc.tipo === 'naval' ? '<circle class="danger" r="26"/>' : ''}${NAVIO_SVG}</g>`;
  $('#layer').innerHTML = s;
  const pad = RS * 1.6;
  const W0 = maxx - minx + pad * 2, H0 = maxy - miny + pad * 2 + 10;
  const ar = (svg.clientWidth || 800) / (svg.clientHeight || 600);
  let w = Math.min(W0, RS * SQ3 * 10), h = w / ar;
  if (h > H0) { h = H0; w = Math.min(W0, h * ar); }
  const clamp = (v, a, b) => b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v));
  const x0 = clamp(sx - w / 2, minx - pad, minx - pad + W0 - w), y0 = clamp(sy - h / 2, miny - pad, miny - pad + H0 - h);
  camera(x0, y0, w, h);
}

const TERRENO_ICON = {
  porto: (x, y) => `<path class="ic" d="M${x} ${y - 13} v24 M${x - 8} ${y - 5} h16 M${x - 11} ${y + 4} q11 13 22 0"/><circle class="ic" cx="${x}" cy="${y - 15}" r="3"/>`,
  vila: (x, y) => `<path class="icf" d="M${x - 10} ${y + 8} v-10 l10 -8 l10 8 v10z"/><rect class="door" x="${x - 3}" y="${y + 1}" width="6" height="7"/>`,
  cidade: (x, y) => `<path class="icf" d="M${x - 16} ${y + 9} v-9 l7 -6 l7 6 v9z M${x} ${y + 9} v-18 h8 v18z M${x + 9} ${y + 9} v-8 l5 -4 l5 4 v8z"/>`,
  floresta: (x, y) => [[-11, 4], [0, -5], [11, 5], [-2, 9]].map(([a, b]) => `<path class="trunk" d="M${x + a} ${y + b + 2} v6"/><circle class="tree" cx="${x + a}" cy="${y + b - 2}" r="7"/>`).join(''),
  montanha: (x, y) => `<path class="mtn" d="M${x - 20} ${y + 10} L${x - 7} ${y - 12} L${x + 2} ${y + 2} L${x + 9} ${y - 7} L${x + 20} ${y + 10}Z"/><path class="snow" d="M${x - 11} ${y - 5} L${x - 7} ${y - 12} L${x - 3} ${y - 5}"/>`,
  pantano: (x, y) => `<path class="ic" d="M${x - 16} ${y + 6} q4 -4 8 0 t8 0 t8 0 t8 0 M${x - 12} ${y - 3} q4 -4 8 0 t8 0 t8 0"/><path class="reed" d="M${x + 8} ${y - 2} v-12 M${x + 12} ${y - 1} v-9 M${x - 8} ${y + 2} v-9"/>`,
  planicie: (x, y) => [[-12, 0], [-2, -8], [8, 2], [0, 9], [14, -7]].map(([a, b]) => `<path class="grass" d="M${x + a - 3} ${y + b} l3 -6 l3 6"/>`).join(''),
  deserto: (x, y) => `<path class="dune" d="M${x - 18} ${y + 8} q10 -12 20 0 q8 -8 16 0"/><circle class="dot" cx="${x - 6}" cy="${y - 6}" r="1.5"/><circle class="dot" cx="${x + 6}" cy="${y - 2}" r="1.5"/><circle class="dot" cx="${x + 2}" cy="${y - 10}" r="1.5"/><path class="cactus" d="M${x + 12} ${y + 4} v-14 M${x + 12} ${y - 4} h-4 v-4"/>`,
  masmorra: (x, y) => `<path class="cave" d="M${x - 14} ${y + 10} v-8 a14 14 0 0 1 28 0 v8z"/><path class="caveIn" d="M${x - 7} ${y + 10} v-5 a7 7 0 0 1 14 0 v5z"/>`,
  dungeon: (x, y) => `<path class="skull" d="M${x} ${y - 14} a11 11 0 0 0 -11 11 c0 4 2 6 4 7 v6 h14 v-6 c2 -1 4 -3 4 -7 a11 11 0 0 0 -11 -11z"/><circle class="eye" cx="${x - 4.5}" cy="${y - 3}" r="3"/><circle class="eye" cx="${x + 4.5}" cy="${y - 3}" r="3"/>`,
};

function renderTerra() {
  const il = ilhaAqui();
  let s = '', minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  const hexes = Object.values(il.hexes);
  const livre = !S.combat && !S.enc && !S.over && !S.dungeon;
  const viz = DIR6.map(([dq, dr]) => ({ q: S.land.q + dq, r: S.land.r + dr }));
  const novos = il.count < il.tamanho ? viz.filter(p => !il.hexes[key(p.q, p.r)]) : [];
  const bound = (x, y) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); };
  hexes.forEach(h => { const [x, y] = px(h.q, h.r, RL); bound(x, y); s += `<polygon class="coast" points="${poly(x, y, RL * 1.18)}"/>`; });
  hexes.forEach(h => { const [x, y] = px(h.q, h.r, RL); s += `<polygon class="beach" points="${poly(x, y, RL * 1.04)}"/>`; });
  for (const h of hexes) {
    const [x, y] = px(h.q, h.r, RL);
    const go = livre && viz.some(p => p.q === h.q && p.r === h.r);
    const fresh = UI.fresh.has(`${il.id}:${key(h.q, h.r)}`);
    s += `<g class="th t-${h.terreno}${go ? ' go' : ''}${fresh ? ' fresh' : ''}" style="transform-origin:${x}px ${y}px" ${go ? `data-act="andar" data-arg="${h.q},${h.r}"` : ''}><polygon class="tile" points="${poly(x, y, RL - 1.5)}"/>${(TERRENO_ICON[h.terreno] || (() => ''))(x, y)}<text class="tn" x="${x}" y="${y + RL * 0.72}">${h.terreno === 'dungeon' && il.dungeonFeita ? 'Saqueada' : TERRENO_NOME[h.terreno]}</text></g>`;
    if (fresh) setTimeout(() => UI.fresh.delete(`${il.id}:${key(h.q, h.r)}`), 60);
  }
  if (livre) for (const p of novos) {
    const [x, y] = px(p.q, p.r, RL); bound(x, y);
    s += `<g class="nv" data-act="andar" data-arg="${p.q},${p.r}"><polygon points="${poly(x, y, RL - 4)}"/><text x="${x}" y="${y + 7}">?</text></g>`;
  }
  // navio ancorado
  const [px0, py0] = px(0, 0, RL);
  s += `<g class="boat anch" style="transform:translate(${px0 - RL * 1.55}px,${py0 + RL * 0.4}px) scale(1.4)">${NAVIO_SVG}</g>`;
  bound(px0 - RL * 1.6, py0);
  const [hx, hy] = px(S.land.q, S.land.r, RL);
  s += `<g class="hero" style="transform:translate(${hx}px,${hy - 4}px)"><circle class="hb" r="11"/><path class="hhat" d="M-12 -7 q12 -14 24 0 q-12 -5 -24 0z"/><circle class="hs" cx="-3" cy="-1" r="1.3"/><circle class="hs" cx="3" cy="-1" r="1.3"/></g>`;
  $('#layer').innerHTML = s;
  const pad = RL * 1.9;
  const w = Math.max(maxx - minx + pad * 2, RL * 9), h = Math.max(maxy - miny + pad * 2, RL * 7);
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
  camera(cx - w / 2, cy - h / 2, w, h);
}

function renderDungeon() {
  const il = S.ilhas[S.dungeon.ilha], m = il.dmap;
  $('#layer').innerHTML = DG.render(m, S.dungeon.atual, { livre: !S.combat && !S.over, tesouroAberto: il.dungeonFeita });
  const b = DG.bounds(m), pad = DG.C * 2.5;
  const svg = $('#map'), ar = (svg.clientWidth || 800) / (svg.clientHeight || 600);
  let w = Math.max(b.w + pad * 2, DG.C * 13), h = Math.max(b.h + pad * 2, DG.C * 10);
  if (w / h < ar) w = h * ar; else h = w / ar;
  camera(b.x + b.w / 2 - w / 2, b.y + b.h / 2 - h / 2, w, h);
}

/* câmera: enquadramento base + zoom e deslocamento do jogador */
function camera(x, y, w, h) {
  const vista = S.dungeon ? 'dungeon' : S.view;
  if (UI.camView !== vista) { UI.camView = vista; UI.zoom = 1; UI.pan = { x: 0, y: 0 }; }
  UI.base = { x, y, w, h };
  aplicarCam();
}
function aplicarCam() {
  const b = UI.base; if (!b) return;
  const z = UI.zoom || 1, p = UI.pan || { x: 0, y: 0 };
  const w = b.w / z, h = b.h / z;
  const cx = b.x + b.w / 2 + p.x, cy = b.y + b.h / 2 + p.y;
  $('#map').setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
}
function zoom(f, ux, uy) {
  const b = UI.base; if (!b) return;
  const z0 = UI.zoom || 1, z1 = Math.max(0.5, Math.min(4, z0 * f));
  if (ux != null) {
    // mantém o ponto sob o cursor parado
    const p = UI.pan, cx = b.x + b.w / 2 + p.x, cy = b.y + b.h / 2 + p.y;
    const k = 1 - z0 / z1;
    p.x += (ux - cx) * k; p.y += (uy - cy) * k;
  }
  UI.zoom = z1; aplicarCam();
}

function bar(v, m, cls = '') { return `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v / m * 100))}%"></i><span>${v}/${m}</span></div>`; }
function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }

function renderFicha() {
  const h = H(), n = N();
  const ativos = !S.combat || true;
  $('#sheet').innerHTML = `
    <section class="card pirate">
      <h2>${esc(h.nome)}</h2>
      <div class="stats3"><div><small>Força</small><b>${h.forca}</b></div><div><small>Habilidade</small><b>${h.hab}</b></div><div><small>Arma</small><b>+${arma().bonus}</b></div></div>
      <label>Vida${h.veneno ? ' · <span class="poison">envenenado</span>' : ''}</label>${bar(h.pv, h.maxPv, h.pv <= h.maxPv / 3 ? 'low' : '')}
      <div class="row2"><div><small>Mantimentos</small><b class="big">${h.mant}</b></div><div><small>Ouro</small><b class="big gold">${h.ouro}</b></div></div>
      <h3>Cinto <small>${h.cinto.length}/${h.cintoMax}</small></h3>
      <ul class="list">${h.cinto.map((a, i) => `<li class="${i === h.ativa ? 'on' : ''}"><span>${esc(a.nome)} <small>+${a.bonus}</small></span>${i !== h.ativa && !S.combat ? b('empunhar', 'Usar', i, 'mini') : i === h.ativa ? '<small>em mãos</small>' : ''}</li>`).join('') || '<li class="empty">Só os punhos (+1).</li>'}</ul>
      <h3>Sacola <small>${h.sacola.length}/10</small></h3>
      <ul class="list">${h.sacola.map((id, i) => `<li><span>${ITENS[id].nome} <small>${ITENS[id].valor} de ouro</small></span>${ITENS[id].uso && ativos ? b('usar', 'Usar', i, 'mini', id === 'antidoto' && !h.veneno, ITENS[id].uso) : ''}</li>`).join('') || '<li class="empty">Vazia.</li>'}</ul>
    </section>
    <section class="card shipc">
      <h2>${esc(n.nome)}</h2>
      <label>Casco</label>${bar(n.casco, n.maxCasco, 'wood')}
      <ul class="kv">
        <li><span>Velocidade</span><b>${n.vel}</b></li><li><span>Poder de ataque</span><b>${poder()}</b></li>
        <li><span>Canhões</span><b>${n.canhoes}</b></li><li><span>Tripulação</span><b>${n.trip}/${n.maxTrip}</b></li>
        <li><span>Consumo por hexágono</span><b>${custoMar()}</b></li><li><span>Moral</span><b class="moral m${Math.round((n.moral ?? 6) / 3)}">${n.jangada ? '—' : `${n.moral ?? 6}/10`}</b></li><li class="wide"><span>Tripulação ${n.jangada ? '' : humor(n.moral ?? 6)}</span><b>${(n.moral ?? 6) >= 8 ? '+2 no ataque' : (n.moral ?? 6) <= 2 ? '−2 no ataque, deserções' : ''}</b></li><li><span>Procurado</span><b class="wanted">${'☠'.repeat(n.procurado) || '—'}</b></li>
      </ul>
      <h3>Porão <small>máx. ${n.cap} de cada</small></h3>
      <ul class="kv cargo"><li><span>Madeira</span><b>${n.carga.madeira}</b></li><li><span>Sal</span><b>${n.carga.sal}</b></li><li><span>Metal</span><b>${n.carga.metal}</b></li></ul>
    </section>
    <section class="card metas-card"><h3>Metas</h3><ul class="metas mini">${METAS.map(m => `<li class="${S.metas && S.metas[m.id] ? 'ok' : ''}${m.principal ? ' principal' : ''}"><span>${S.metas && S.metas[m.id] ? '✔' : '○'}</span><div><b>${esc(m.nome)}</b></div><em>${S.metas && S.metas[m.id] ? '' : m.prog()}</em></li>`).join('')}</ul></section>
    ${S.missoes.length ? `<section class="card"><h3>Missões</h3><ul class="list">${S.missoes.map(m => `<li><span>${esc(descMissao(m))}</span></li>`).join('')}</ul></section>` : ''}`;
}

/* ---------- estabelecimentos: card com cena desenhada ---------- */
const ARTE_ITEM = {
  mant: '<ellipse cx="50" cy="90" rx="34" ry="5" class="sh"/><path d="M26 34 q24 -8 48 0 v48 q-24 8 -48 0z" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/><path d="M26 46 q24 6 48 0 M26 70 q24 6 48 0" stroke="#3b2410" stroke-width="3" fill="none"/><ellipse cx="50" cy="34" rx="24" ry="6" fill="#b07a40" stroke="#3b2410" stroke-width="2"/><path d="M30 30 q8 -16 26 -10 q10 4 6 12z" fill="#e0a85a" stroke="#8a5a2b" stroke-width="1.5"/><path d="M58 26 q14 -8 22 2 q-8 10 -22 2z M80 28 l7 -5 v10z" fill="#9fc4cc" stroke="#4a6f78" stroke-width="1.5"/>',
  madeira: '<ellipse cx="50" cy="88" rx="38" ry="5" class="sh"/>' + [[30, 70], [62, 70], [46, 46]].map(([x, y]) => `<rect x="${x - 24}" y="${y - 10}" width="48" height="20" rx="10" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/><circle cx="${x + 22}" cy="${y}" r="10" fill="#d9a86a" stroke="#3b2410" stroke-width="2"/><circle cx="${x + 22}" cy="${y}" r="5" fill="none" stroke="#8a5a2b" stroke-width="1.5"/>`).join(''),
  sal: '<ellipse cx="50" cy="90" rx="30" ry="5" class="sh"/><path d="M28 88 q-8 -40 8 -56 l-4 -8 h36 l-4 8 q16 16 8 56z" fill="#d9c9a3" stroke="#6b5530" stroke-width="2"/><path d="M36 30 q14 6 28 0" stroke="#6b5530" stroke-width="3" fill="none"/><text x="50" y="68" text-anchor="middle" font-size="16" font-weight="700" fill="#6b5530">SAL</text>' + [[30, 22], [44, 14], [60, 18], [70, 26]].map(([x, y]) => `<path d="M${x} ${y - 5} l5 5 l-5 5 l-5 -5z" fill="#fff" stroke="#9fb8c4"/>`).join(''),
  metal: '<ellipse cx="50" cy="88" rx="38" ry="5" class="sh"/>' + [[16, 70], [50, 70], [33, 50]].map(([x, y]) => `<path d="M${x} ${y + 12} l6 -18 h24 l6 18z" fill="#9aa3ad" stroke="#3c434b" stroke-width="2"/><path d="M${x + 6} ${y - 6} h24 l-3 6 h-18z" fill="#c9d0d6"/>`).join(''),
  pocao: '<ellipse cx="50" cy="90" rx="24" ry="5" class="sh"/><path d="M42 14 h16 v20 q24 10 24 32 a32 32 0 0 1 -64 0 q0 -22 24 -32z" fill="rgba(220,240,255,.25)" stroke="#cde" stroke-width="3"/><path d="M22 64 q28 -10 56 0 a28 28 0 0 1 -56 0z" fill="#e0453a"/><rect x="40" y="8" width="20" height="8" rx="2" fill="#8a5a2b"/><circle cx="38" cy="62" r="4" fill="#fff" opacity=".6"/>',
  antidoto: '<ellipse cx="50" cy="90" rx="18" ry="4" class="sh"/><rect x="36" y="28" width="28" height="58" rx="10" fill="rgba(220,255,230,.25)" stroke="#cde" stroke-width="3"/><rect x="38" y="52" width="24" height="32" rx="8" fill="#4fbf6a"/><rect x="40" y="16" width="20" height="12" rx="2" fill="#3b2410"/><path d="M44 66 h12 M50 60 v12" stroke="#fff" stroke-width="3"/>',
};
const arteItem = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${ARTE_ITEM[k] || ''}</svg>`;

/* cenas 400×150, com partes animadas */
const listras = (x, y, w, h, n, c1, c2) => Array.from({ length: n }, (_, i) => `<rect x="${(x + i * w / n).toFixed(1)}" y="${y}" width="${(w / n + .5).toFixed(1)}" height="${h}" fill="${i % 2 ? c2 : c1}"/>`).join('') + Array.from({ length: n }, (_, i) => `<circle cx="${(x + (i + .5) * w / n).toFixed(1)}" cy="${y + h}" r="${(w / n / 2).toFixed(1)}" fill="${i % 2 ? c2 : c1}"/>`).join('');
const banca = (x, c1, c2, frutas) => `<g><path d="M${x} 128 V70 M${x + 90} 128 V70" stroke="#5a3a1e" stroke-width="5"/>${listras(x - 6, 58, 102, 16, 6, c1, c2)}<rect x="${x - 4}" y="100" width="98" height="28" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/>${frutas.map((f, i) => `<circle cx="${x + 12 + i * 15}" cy="${96 - (i % 2) * 4}" r="7" fill="${f}" stroke="rgba(0,0,0,.3)"/>`).join('')}</g>`;
const CENAS_ESTAB = {
  taverna: () => `<rect width="400" height="150" fill="#1c1b33"/>${[[30, 20], [70, 40], [340, 18], [372, 50], [150, 10], [250, 8]].map(([x, y], i) => `<circle class="pisca" style="animation-delay:${i * .4}s" cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('')}<circle cx="350" cy="32" r="14" fill="#f3ecdc"/><circle cx="356" cy="28" r="12" fill="#1c1b33"/>
    <rect y="128" width="400" height="22" fill="#2a1d14"/>
    <rect x="252" y="20" width="18" height="34" fill="#4a3a30"/>${[0, 1, 2].map(i => `<circle class="fumaca" style="animation-delay:${i * .9}s" cx="261" cy="16" r="8" fill="#9a93a8"/>`).join('')}
    <path d="M92 128 V62 L200 22 L308 62 V128Z" fill="#6b4226" stroke="#2a160a" stroke-width="3"/><path d="M80 66 L200 14 L320 66 L308 72 L200 26 L92 72Z" fill="#3a2418"/>
    ${[0, 1, 2, 3].map(i => `<path d="M92 ${82 + i * 12} H308" stroke="#4a2c18" stroke-width="1.5"/>`).join('')}
    <rect class="janela" x="116" y="80" width="38" height="28" rx="3" fill="#ffc861"/><rect class="janela" style="animation-delay:.7s" x="246" y="80" width="38" height="28" rx="3" fill="#ffc861"/><path d="M135 80 v28 M116 94 h38 M265 80 v28 M246 94 h38" stroke="#3a2418" stroke-width="3"/>
    <path d="M184 128 V96 a16 16 0 0 1 32 0 V128Z" fill="#2a160a"/><path d="M188 128 V97 a12 12 0 0 1 24 0 V128Z" fill="#ffb347" opacity=".55"/>
    <g transform="translate(146 112)"><rect x="-12" y="-14" width="24" height="30" rx="6" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/><path d="M-12 -4 h24 M-12 8 h24" stroke="#3b2410" stroke-width="2"/></g>
    <path d="M308 70 h44" stroke="#2a160a" stroke-width="4"/><g class="placa"><path d="M322 70 v10 M346 70 v10" stroke="#2a160a" stroke-width="2"/><rect x="310" y="80" width="50" height="24" rx="3" fill="#a06a30" stroke="#3b2410" stroke-width="2"/><path d="M324 88 h10 v10 h-10z M334 90 q6 0 6 4 q0 4 -6 4" fill="#f2c14e" stroke="#3b2410" stroke-width="1.2"/><circle cx="347" cy="92" r="5" fill="#f3ecdc"/></g>`,
  mercado: () => `<rect width="400" height="150" fill="#a8dde3"/><circle class="sol" cx="350" cy="28" r="16" fill="#ffe27a"/><path class="gaivota" d="M0 0 q7 -7 14 0 q7 -7 14 0" stroke="#24363b" stroke-width="2.5" fill="none"/>
    <rect y="124" width="400" height="26" fill="#d8c08a"/><path d="M0 124 H400" stroke="#b89a5e" stroke-width="2"/>
    ${banca(24, '#d9463a', '#f3ecdc', ['#e0453a', '#f29a2e', '#e0453a', '#8fbf4a', '#f29a2e'])}${banca(150, '#2f6fa8', '#f3ecdc', ['#7a3fa0', '#7a3fa0', '#8fbf4a', '#f2c14e', '#7a3fa0'])}${banca(276, '#3f9a5a', '#f3ecdc', ['#c9b06a', '#e8d6a8', '#c9b06a', '#e8d6a8', '#c9b06a'])}
    <path d="M200 124 V20" stroke="#5a3a1e" stroke-width="3"/><path class="bandeira" d="M200 22 q14 -6 28 0 q-14 6 -28 12z" fill="#ff6b4a"/>
    <g transform="translate(130 116)"><rect x="-10" y="-12" width="20" height="16" fill="#a06a30" stroke="#3b2410"/><circle cx="-4" cy="-14" r="4" fill="#e0453a"/><circle cx="4" cy="-14" r="4" fill="#8fbf4a"/></g>`,
  estaleiro: () => `<rect width="400" height="150" fill="#f3c08a"/><rect y="0" width="400" height="60" fill="#f6d3a6"/><circle cx="60" cy="40" r="18" fill="#ffe9b0"/>
    <g class="mar"><path d="M-40 118 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V150 H-40z" fill="#2a8a96"/></g>
    <path d="M60 136 L300 112 L300 118 L60 142Z" fill="#7a5a3a"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${90 + i * 30} ${133 - i * 3} v-8" stroke="#5a3a1e" stroke-width="4"/>`).join('')}
    <path d="M110 112 Q200 140 290 98" stroke="#6b4226" stroke-width="6" fill="none"/>${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = 124 + i * 24; return `<path d="M${x} ${118 - i * 2} q-6 -26 4 -46" stroke="#8a5a2b" stroke-width="4" fill="none"/>`; }).join('')}
    <path d="M300 128 V30 H352" stroke="#4a3a2a" stroke-width="5" fill="none"/><g class="corda"><path d="M346 30 v44" stroke="#2a1a0b" stroke-width="1.5"/><rect x="334" y="74" width="24" height="18" fill="#a06a30" stroke="#3b2410" stroke-width="2"/></g>
    <g transform="translate(200 82)"><circle cx="0" cy="-22" r="6" fill="#f1c9a0"/><path d="M-6 -16 h12 v18 h-12z" fill="#3f6f9e"/><path d="M-4 2 v12 M4 2 v12" stroke="#2a2a33" stroke-width="4"/><g class="braco"><path d="M4 -12 l12 -6" stroke="#f1c9a0" stroke-width="4" stroke-linecap="round"/><rect x="14" y="-24" width="6" height="12" fill="#555" transform="rotate(-20 17 -18)"/></g></g>`,
  ferreiro: () => `<rect width="400" height="150" fill="#241a14"/>${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 46 + (r % 2) * 23 - 10}" y="${r * 22}" width="44" height="20" fill="none" stroke="#33261d" stroke-width="2"/>`).join('')).join('')}
    <rect y="126" width="400" height="24" fill="#1a120d"/>
    <path d="M30 126 V80 H130 V126Z" fill="#4a3a30" stroke="#1a120d" stroke-width="3"/><path d="M40 20 H120 L110 64 H50Z" fill="#3a2e26"/><rect x="44" y="70" width="72" height="14" fill="#1a120d"/>
    ${[0, 1, 2].map(i => `<path class="fogo" style="animation-delay:${i * .15}s" d="M${56 + i * 22} 82 C${66 + i * 22} 64 ${54 + i * 22} 56 ${62 + i * 22} 44 C${72 + i * 22} 58 ${80 + i * 22} 66 ${70 + i * 22} 82Z" fill="${['#ff6b1a', '#ffb347', '#ff8a1f'][i]}"/>`).join('')}
    <rect x="44" y="70" width="72" height="14" fill="#ff8a1f" opacity=".35" class="brasa"/>
    <path d="M180 126 L190 110 H250 L262 126Z" fill="#2e2e33"/><path d="M168 96 H262 Q276 96 282 90 L262 106 H184Z" fill="#4a4a52" stroke="#1a1a1e" stroke-width="2"/><rect x="200" y="106" width="34" height="8" fill="#2e2e33"/>
    <rect x="200" y="92" width="44" height="5" rx="2" fill="#ff8a1f" class="brasa"/>
    <g class="martelo"><path d="M250 50 L224 88" stroke="#6b4226" stroke-width="6" stroke-linecap="round"/><rect x="238" y="36" width="30" height="16" rx="3" fill="#5a5a62" transform="rotate(-34 253 44)"/></g>
    ${Array.from({ length: 7 }, (_, i) => `<circle class="faisca2" style="--a:${-160 + i * 22}deg" cx="222" cy="92" r="2.2" fill="#ffe27a"/>`).join('')}
    <path d="M310 40 H384" stroke="#6b4226" stroke-width="5"/>${[0, 1, 2, 3].map(i => `<path d="M${322 + i * 18} 42 V112" stroke="#cfd6da" stroke-width="4"/><path d="M${316 + i * 18} 50 h12" stroke="#a06a30" stroke-width="4"/>`).join('')}`,
  amigo: () => `<rect width="400" height="150" fill="#9fd8e0"/><path class="gaivota" d="M0 0 q7 -7 14 0 q7 -7 14 0" stroke="#24363b" stroke-width="2.5" fill="none"/>
    <g class="mar"><path d="M-40 112 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V150 H-40z" fill="#2a8a96"/></g>
    <g class="balanco"><path d="M40 92 H360 L336 128 H64Z" fill="#6b4226" stroke="#2a160a" stroke-width="3"/><path d="M60 104 h12 M100 104 h12 M140 104 h12 M180 104 h12 M220 104 h12 M260 104 h12 M300 104 h12" stroke="#f2c14e" stroke-width="5"/>
      <path d="M140 92 V10 M260 92 V24" stroke="#2a160a" stroke-width="5"/><path d="M140 14 Q196 46 140 84Z M260 28 Q300 54 260 86Z" fill="#f3ecdc" stroke="#9b917c"/><path d="M136 14 Q90 48 136 84Z" fill="#f3ecdc" stroke="#9b917c"/><path class="bandeira" d="M140 10 l-22 6 l22 6z" fill="#3fae5a"/>
      ${[[70, 80], [92, 80], [80, 66]].map(([x, y]) => `<rect x="${x}" y="${y}" width="20" height="14" fill="#a06a30" stroke="#3b2410" stroke-width="2"/>`).join('')}<g transform="translate(300 80)"><rect x="-10" y="-14" width="20" height="26" rx="6" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/></g></g>`,
};
CENAS_ESTAB.comercio = CENAS_ESTAB.mercado;
const ESTAB_TXT = {
  mercado: 'Barracas apertadas, gritos de preço e cheiro de peixe.',
  comercio: 'Comerciantes locais com o que dá para encontrar por aqui.',
  amigo: 'A tripulação amiga abre o porão para negociar.',
  taverna: 'Rum, histórias exageradas e marujos procurando trabalho.',
  estaleiro: 'Martelos, serragem e cascos esperando reforma.',
  ferreiro: 'O fogo da forja nunca apaga. Nem o mau humor do ferreiro.',
};

const ondeLoja = () => UI.estab && UI.estab.ctx === 'amigo' ? S.enc : ilhaAqui();
function temItem(k) { const h = H(), n = N(); return k === 'mant' ? h.mant : (k === 'pocao' || k === 'antidoto') ? h.sacola.filter(x => x === k).length : n.carga[k]; }
function espacoItem(k) { const h = H(), n = N(); return k === 'mant' ? 999 : (k === 'pocao' || k === 'antidoto') ? 10 - h.sacola.length : n.cap - n.carga[k]; }
function maxCompra(k) { const p = preco(k, ondeLoja()); return Math.max(0, Math.min(Math.floor(H().ouro / p), espacoItem(k), 999)); }
function itensEstab(E) {
  if (E.ctx === 'amigo') return S.enc ? S.enc.itens : [];
  if (E.ctx === 'vila') return ['mant'];
  if (E.ctx === 'cidade') return ['mant', 'pocao', 'antidoto'];
  return ['mant', 'madeira', 'sal', 'metal', 'pocao', 'antidoto'];
}
function estabValido(E) {
  if (!E || S.over || S.combat || S.dungeon) return false;
  if (E.ctx === 'amigo') return S.view === 'sea' && S.enc && S.enc.tipo === 'amigo';
  if (S.view !== 'land') return false;
  const il = ilhaAqui(), hx = il && il.hexes[key(S.land.q, S.land.r)];
  if (!hx) return false;
  if (E.ctx === 'porto') return hx.terreno === 'porto' && il.estab.includes(E.tipo);
  return hx.terreno === E.ctx;
}

function secaoQtd(modo, k, preco, max) {
  const q = Math.max(1, Math.min(UI.qtd[`${modo}:${k}`] || 1, Math.max(1, max))), verbo = modo === 'c' ? 'Comprar' : 'Vender';
  return `<section class="tsec ${modo}"><div class="tlabel"><b>${verbo}</b><small>${preco} ouro cada · até ${max}</small></div>
    <div class="stepper">${b('qtdPasso', '−', `${modo}:${k}:-1`, 'step', q <= 1 || max < 1)}<input type="number" inputmode="numeric" min="1" max="${Math.max(1, max)}" value="${q}" data-qtd="${k}" data-modo="${modo}" data-preco="${preco}" aria-label="Quantidade para ${verbo.toLowerCase()}" ${max < 1 ? 'disabled' : ''}>${b('qtdPasso', '+', `${modo}:${k}:1`, 'step', q >= max)}</div>
    <div class="quick">${[1, 5, 10].map(n => b('qtdSet', String(n), `${modo}:${k}:${n}`, 'mini ghost', n > max)).join('')}${b('qtdSet', modo === 'c' ? 'Máx' : 'Tudo', `${modo}:${k}:${max}`, 'mini ghost', max < 1)}</div>
    ${b('qtdAcao', `${verbo} ${q} · ${preco * q} ouro`, `${modo}:${k}`, modo === 'c' ? 'primary big' : 'gold big', max < 1)}</section>`;
}
function corpoMercado(E) {
  const h = H(), onde = ondeLoja(), itens = itensEstab(E);
  if (E.item && itens.includes(E.item)) {
    const k = E.item, pc = preco(k, onde), pv = precoVenda(k, onde), vende = !['pocao', 'antidoto'].includes(k), esp = espacoItem(k);
    const fb = E.fb && E.fb.seq !== E.fb.visto ? E.fb : null; if (fb) fb.visto = fb.seq;
    return `<div class="edet${fb ? ' fb-' + fb.modo : ''}${E.novoItem ? ' slide' : ''}">${b('estabItem', '‹ Todos os itens', '', 'mini ghost voltar')}
      <div class="thead"><div class="tart">${arteItem(k)}${fb ? `<div class="tpop item">${fb.modo === 'c' ? '+' : '−'}${fb.n}</div><div class="tpop ouro">${fb.modo === 'c' ? '−' : '+'}${fb.ouro} ouro</div>${Array.from({ length: 6 }, (_, i) => `<i class="tcoin" style="--i:${i}"></i>`).join('')}` : ''}</div>
      <div class="tinfo"><h3>${MERCADORIAS[k].nome}${tagRota(onde, k)}</h3><ul class="kv"><li><span>Você tem</span><b>${temItem(k)}</b></li><li><span>Seu ouro</span><b class="gold">${h.ouro}</b></li>${esp < 999 ? `<li><span>Espaço livre</span><b>${esp}</b></li>` : ''}</ul></div></div>
      ${secaoQtd('c', k, pc, maxCompra(k))}${vende ? secaoQtd('v', k, pv, temItem(k)) : '<p class="hint">Para vender poções e antídotos, use "Vender da sacola".</p>'}</div>`;
  }
  return `<p class="hint">Você tem <b class="gold">${h.ouro} de ouro</b>. Escolha um item para negociar.</p><ul class="merc">${itens.map(k => {
    const vende = !['pocao', 'antidoto'].includes(k);
    return `<li><button class="mrow" data-act="estabItem" data-arg="${k}">${arteItem(k, 'mi')}<span class="mn"><b>${MERCADORIAS[k].nome}${tagRota(onde, k)}</b><small>você tem ${temItem(k)}</small></span><span class="mp"><small>compra</small><b>${preco(k, onde)}</b><small>venda</small><b>${vende ? precoVenda(k, onde) : '—'}</b></span><span class="chev">›</span></button></li>`;
  }).join('')}</ul>
  ${h.sacola.length ? `<h4>Vender da sacola</h4><div class="chips">${h.sacola.map((id, i) => b('venderItem', `${ITENS[id].nome} · ${ITENS[id].valor} ouro`, i, 'mini ghost')).join('')}</div>` : ''}`;
}
function tagRota(onde, k) {
  if (!onde || !onde.produz) return '';
  return k === onde.produz ? ' <em class="tag barato">barato aqui</em>' : k === onde.procura ? ' <em class="tag caro">procurado aqui</em>' : '';
}
function corpoTaverna(il) {
  const h = H(), n = N(), rp = repDe(il);
  if (!il.missoes) gerarMissoes(il);
  const titulo = il.casa ? (S.titulo ? '<div class="card won">Você é Capitão da Coroa. O taverneiro serve por conta da casa.</div>' : `<div class="coroa">${b('comprarTitulo', `Comprar o título de Capitão da Coroa · ${TITULO_PRECO} ouro`, '', 'gold big', h.ouro < TITULO_PRECO)}<small>${h.ouro >= TITULO_PRECO ? 'Você tem ouro suficiente!' : `Faltam ${TITULO_PRECO - h.ouro} de ouro.`}</small></div>`) : '';
  return `${titulo}<div class="acts col">${b('recrutar', `Recrutar marujo · 20 ouro <small>(${n.trip}/${n.maxTrip})</small>`, '', '', h.ouro < 20 || n.trip >= n.maxTrip)}
    ${b('descansar', `Dormir e curar · 10 ouro <small>(${h.pv}/${h.maxPv} PV)</small>`, '', '', h.ouro < 10 || h.pv >= h.maxPv)}
    ${b('aula', `Ouvir um velho lobo do mar: +1 Habilidade · ${120 * h.hab} ouro`, '', '', h.ouro < 120 * h.hab)}
    ${n.jangada ? '' : b('rum', `Pagar uma rodada de rum: +3 moral · ${2 * n.trip} ouro <small>(moral ${n.moral ?? 6}/10)</small>`, '', '', h.ouro < 2 * n.trip || (n.moral ?? 6) >= 10)}</div>
    <h4>Boatos no balcão</h4><ul class="list boatos">${boatos(il).map(x => { S.rumores[x.ilha] = true; return `<li><span>“${esc(x.txt)}”</span></li>`; }).join('')}<li><span>Aqui em ${esc(il.nome)} se compra ${NOME_MAT(il.produz)} barato e se vende ${NOME_MAT(il.procura)} caro.</span></li></ul>
    <h4>Missões no mural</h4>${rp <= -2 ? '<p class="hint">O taverneiro cruza os braços: "Aqui não tem trabalho pra gente como você."</p>' : ''}<ul class="list">${rp <= -2 ? '' : (il.missoes || []).map(m => `<li><span>${esc(descMissao(m))}</span>${b('missao', 'Aceitar', m.id, 'mini', S.missoes.length >= 3)}</li>`).join('') || '<li class="empty">Nenhuma missão nova.</li>'}</ul>`;
}
function corpoEstaleiro() {
  const h = H(), n = N(), falta = n.maxCasco - n.casco;
  return `<div class="acts col">${b('reparar', falta ? `Reparar casco: ${falta} pontos · 1 madeira ou 15 ouro cada` : 'Casco em perfeito estado', '', '', !falta)}${n.jangada ? b('comprarNavio', 'Comprar chalupa usada · 300 ouro', '', 'gold', h.ouro < 300) : ''}</div>
    ${n.jangada ? '' : `<h4>Melhorias</h4><ul class="list up">${['casco', 'canhao', 'vela', 'porao', 'beliche'].map(t => { const c = custoMelhoria(t); const custo = ['ouro', 'madeira', 'sal', 'metal'].filter(k => c[k]).map(k => `${c[k]} ${k}`).join(' · '); return `<li><span>${c.txt}<small>${custo}</small></span>${b('melhorar', 'Fazer', t, 'mini', !podePagar(c))}</li>`; }).join('')}</ul>`}`;
}
function corpoFerreiro() {
  const h = H();
  return `<h4>Armas <small>cinto ${h.cinto.length}/${h.cintoMax}</small></h4><ul class="list">${ARMAS.slice(1).map(x => `<li><span>${x.nome} <small>+${x.bonus} no ataque</small></span>${b('armaCompra', `${x.preco} ouro`, x.id, 'mini', h.ouro < x.preco || h.cinto.length >= h.cintoMax)}</li>`).join('')}</ul>
    <div class="acts col">${b('cinto', `Cinto maior (+1 arma) · ${100 * h.cintoMax} ouro`, '', '', h.cintoMax >= 5 || h.ouro < 100 * h.cintoMax)}${b('treino', `Treinar: +1 Força · ${150 * h.forca} ouro`, '', '', h.ouro < 150 * h.forca)}</div>
    ${h.cinto.length ? `<h4>Vender arma (metade do preço)</h4><div class="chips">${h.cinto.map((x, i) => b('armaVenda', `${x.nome} · ${Math.floor(x.preco / 2)} ouro`, i, 'mini ghost')).join('')}</div>` : ''}`;
}
function renderEstab() {
  const el = $('#trade'); if (!el) return;
  const E = UI.estab;
  if (!E || !S || !S.hero || S.screen !== 'game') { el.innerHTML = ''; return; }
  const cena = E.ctx === 'amigo' ? 'amigo' : (E.ctx === 'vila' || E.ctx === 'cidade') ? 'comercio' : E.tipo;
  const titulo = E.ctx === 'amigo' ? `Negociar com o ${esc(S.enc.nome)}` : (E.ctx === 'vila' || E.ctx === 'cidade') ? `Comércio da ${E.ctx}` : ESTAB_NOME[E.tipo];
  const onde = E.ctx === 'amigo' ? 'Em alto-mar' : esc(ilhaAqui().nome);
  const corpo = E.tipo === 'mercado' ? corpoMercado(E) : E.tipo === 'taverna' ? corpoTaverna(ilhaAqui()) : E.tipo === 'estaleiro' ? corpoEstaleiro() : corpoFerreiro();
  const entra = E.novo; E.novo = false; E.novoItem = false;
  el.innerHTML = `<div class="ecard e-${cena}${entra ? ' enter' : ''}" role="dialog" aria-label="${titulo}">
    <div class="escene"><svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${CENAS_ESTAB[cena]()}</svg>
      <div class="etitle"><b>${titulo}</b><small>${onde}</small></div>${b('fecharEstab', '×', '', 'tclose', false, 'Fechar')}</div>
    <div class="ebody"><p class="efrase">${ESTAB_TXT[cena]}</p>${corpo}</div></div>`;
}

function renderPorto(il) {
  return `<h3 class="sub">Estabelecimentos</h3><div class="estabs">${il.estab.map(a => `<button class="estab" data-act="abrirEstab" data-arg="${a}:porto"><svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${CENAS_ESTAB[a]()}</svg><span>${ESTAB_NOME[a]}</span></button>`).join('')}</div>`;
}

function renderCena() {
  const el = $('#scene'), h = H();
  $('#fortuna').textContent = fortuna();
  if (S.over) { el.innerHTML = `<h2>Fim da linha</h2><p>${esc(S.over.causa)}</p>`; return; }
  let html = '';
  if (S.combat) {
    const c = S.combat;
    html += `<h2>Combate <small>rodada ${c.rodada}</small></h2><p class="hint">Você: 2d6 + Força ${h.forca} + Habilidade ${h.hab} + ${esc(arma().nome)} ${arma().bonus}${c.mod ? ` ${c.mod}` : ''}. Quem tirar mais causa 2 de dano; no empate, o inimigo perde 1.</p>
      <ul class="foes">${c.inimigos.map((e, i) => `<li class="foe${e.pv <= 0 ? ' dead' : ''}"><div class="fh"><b>${esc(e.nome)}</b><small>habilidade ${e.hab}</small></div>${bar(e.pv, e.maxPv, 'red')}${e.esp && ESPECIAIS[e.esp] ? `<em>${ESPECIAIS[e.esp]}</em>` : ''}${e.pv > 0 ? b('atacar', 'Atacar', i, 'red') : ''}</li>`).join('')}</ul>
      <div class="acts">${c.onde === 'terra' || (c.onde === 'dungeon' && S.dungeon && S.dungeon.prev) ? b('fugirTerra', 'Fugir (teste de habilidade)', '', 'ghost') : ''}</div><p class="hint">Poções e antídotos ficam na sacola, ao lado.</p>`;
    el.innerHTML = html; return;
  }
  if (S.view === 'sea') {
    $('#where').textContent = 'Em alto-mar';
    const e = S.enc;
    if (e && e.tipo === 'naval') {
      const f = e.foe;
      html += `<h2>${esc(f.nome)}</h2><div class="foe big"><div class="fh"><b>${f.monstro ? 'Monstro' : 'Navio inimigo'}</b><small>ataque ${f.hab}</small></div>${bar(f.pv, f.maxPv, 'red')}</div>
        <p class="hint">Cada salva: 1d6 + seu poder ${poder()} contra 1d6 + ${f.hab}. Quem tirar mais causa 2 de dano no casco. Fugir: 1d6 + velocidade ${N().vel}, precisa de 6.</p>
        <div class="acts">${b('navalAtacar', e.lutando ? 'Disparar!' : (f.monstro ? 'Lutar' : 'Atacar (tentar surpresa)'), '', 'red')}${f.monstro ? '' : b('abordar', 'Abordar!', '', 'gold', false, 'Você luta contra o capitão. Vencendo, captura o porão inteiro e o cofre.')}${b('fugirMar', 'Fugir', '', 'ghost')}</div>
        ${f.monstro ? '' : '<p class="hint"><b>Abordar:</b> você enfrenta o capitão no braço. Vencendo, leva o porão inteiro (saque em dobro) e o cofre de ouro. Perdendo, é o fim.</p>'}`;
    } else if (e && e.tipo === 'amigo') {
      html += `<h2>${esc(e.nome)} amigo</h2><p>Eles têm ${e.itens.map(k => MERCADORIAS[k].nome.toLowerCase()).join(', ')} para negociar.</p><div class="acts">${b('abrirEstab', 'Subir a bordo e negociar', 'mercado:amigo', 'primary')}${b('seguir', 'Seguir viagem', '', 'ghost')}</div>`;
    } else if (e && e.tipo === 'escolha') {
      const ev = ESCOLHAS[e.id];
      html += `<h2>${ev.titulo}</h2><p>${ev.txt}</p><div class="acts col">${ev.op.map((o, i) => b('escolha', o[0], i, i ? 'ghost' : 'primary')).join('')}</div>`;
    } else if (e && e.tipo === 'calmaria') {
      html += `<h2>Mar calmo</h2><p>Nada à vista além de gaivotas.</p><div class="acts">${b('pescar', 'Pescar', '', '', e.pescou)}${b('seguir', 'Seguir viagem', '', 'primary')}</div>`;
    } else {
      html += `<h2>Em alto-mar</h2><p>Clique num hexágono vizinho para velejar. O número em cada um é quanto de mantimento a viagem gasta, já contando o vento e o clima (no canto do mapa). Atracar numa ilha é seguro.</p>`;
      if (S.tesouroMar) html += `<p class="hint">O <b style="color:#ff6b4a">X</b> no mapa marca o tesouro da garrafa. Navegue até ele.</p>`;
      if (h.mant < custoMar() * 2) html += `<div class="warn">Mantimentos para menos de dois movimentos. Pesque ou volte a terra.</div>`;
    }
    el.innerHTML = html; return;
  }
  const il = ilhaAqui();
  const hx = il.hexes[key(S.land.q, S.land.r)];
  $('#where').textContent = il.nome;
  if (S.dungeon) {
    const d = S.dungeon, m = dm(), s = m.segs[d.atual];
    const EVT = { inimigo: 'Restos de uma luta.', armadilha: 'Uma armadilha disparada.', tesouro: 'Um esconderijo já saqueado.', nada: 'Silêncio e poeira.' };
    html += `<h2>${esc(s.nome)} <small>Dungeon de ${esc(il.nome)} · ${m.criadas}/${m.alvo} salas descobertas</small></h2>`;
    if (s.evento && EVT[s.evento]) html += `<p class="hint">${EVT[s.evento]}</p>`;
    if (m.tesouro === s.id) html += il.dungeonFeita ? '<p>O baú está vazio: o tesouro já é seu.</p>' : (m.guardiao && m.guardiao.vivo) ? `<div class="warn"><b>${esc(m.guardiao.nome)}</b> protege o baú (${m.guardiao.pv}/${m.guardiao.maxPv} PV).</div><div class="acts">${b('tesouro', 'Enfrentar o guardião', '', 'red')}</div>` : `<div class="acts">${b('tesouro', 'Abrir o baú do tesouro', '', 'gold')}</div>`;
    const ps = DG.portasDe(m, s.id);
    html += `<h3 class="sub">Portas</h3><ul class="list">${ps.map(({ p, l }) => {
      const destino = p.to ? (p.to === s.id ? p.seg : p.to) : null;
      const bt = p.estado === 'bloqueada' ? '<small>desabou</small>' : destino ? b('dporta', m.segs[destino].kind === 'entrada' ? 'Ir à entrada' : `Ir para ${destino - 1}`, p.id, 'mini') : b('dporta', 'Abrir · 1 mantimento', p.id, 'mini primary');
      return `<li><span>Porta ${DG.DIR_NOME[l.dir]}<small>${p.estado === 'bloqueada' ? 'desabada' : destino ? 'aberta' : 'fechada'}</small></span>${bt}</li>`;
    }).join('') || '<li class="empty">Nenhuma porta.</li>'}</ul>`;
    html += `<div class="acts">${s.kind === 'entrada' ? b('sairDungeon', 'Subir e sair da dungeon', '', il.dungeonFeita ? 'primary' : 'ghost') : '<p class="hint">Volte à escadaria de entrada (E) para sair. Clique numa sala já visitada no mapa para andar até ela.</p>'}</div>`;
    el.innerHTML = html; return;
  }
  html += `<h2>${TERRENO_NOME[hx.terreno]} <small>${esc(il.nome)} · ${il.count}/${il.tamanho} explorados</small></h2>`;
  if (hx.terreno === 'porto') {
    html += `<p>${il.casa ? 'Seu porto de origem.' : 'O porto da ilha.'} Daqui você pode zarpar ou explorar o interior a pé (1 mantimento por hexágono).</p><p class="rep r${repDe(il)}">Reputação aqui: <b>${NOME_REP(repDe(il))}</b> <small>(${efeitoRep(repDe(il))})</small></p><div class="acts">${b('zarpar', `Zarpar no ${esc(N().nome)}`, '', 'primary')}</div>` + renderPorto(il);
  } else if (hx.terreno === 'vila' || hx.terreno === 'cidade') {
    html += `<p>${hx.terreno === 'vila' ? 'Uma vila de pescadores.' : 'Uma cidade movimentada no interior.'}</p><div class="acts">${b('abrirEstab', 'Ir ao comércio', `mercado:${hx.terreno}`, 'primary')}${b('descansar', 'Dormir e curar · 10', '', '', h.ouro < 10 || h.pv >= h.maxPv)}</div>`;
  } else if (hx.terreno === 'dungeon') {
    html += il.dungeonFeita ? '<p>A dungeon já foi saqueada.</p>' : `<p>Uma escadaria desce para a escuridão. Lá no fundo há algo valioso.</p><div class="acts">${b('dungeon', 'Entrar na dungeon', '', 'red')}</div>`;
  } else {
    html += `<p>Clique num hexágono vizinho para andar${il.count < il.tamanho ? ', ou num <b>?</b> para descobrir terra nova' : ''}.</p><div class="acts">${b('cacar', 'Caçar', '', '', hx.cacado || hx.terreno === 'masmorra')}</div>`;
  }
  el.innerHTML = html;
}

function renderLog() { $('#log').innerHTML = S.log.slice(0, 40).map((l, i) => `<li class="${l.c}${i === 0 ? ' new' : ''}">${l.h}</li>`).join(''); }
function renderBandeja() {
  const t = $('#tray');
  if (!UI.rolls.length) { t.classList.remove('show'); return; }
  t.innerHTML = UI.rolls.slice(-4).map((r, i) => `<div class="roll" style="animation-delay:${i * 80}ms"><span>${esc(r.label)}</span>${r.vals.map(v => `<i class="die">${v}</i>`).join('')}${r.vals.length > 1 ? `<b>${r.tot}</b>` : ''}</div>`).join('');
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

function renderModal() {
  const m = $('#modal'); let html = '';
  if (S.screen === 'title' && !['regras', 'partidas', 'conta', 'importar'].includes(UI.modal)) {
    let rec = 0; try { rec = +localStorage.getItem(RECORDE) || 0; } catch (e) { }
    const tem = infoEspacos().some(x => !x.vazio) ? { hero: true } : null;
    html = `<div class="sheet title"><h1>Dados<br>ao Mar</h1><p class="by">um RPG de piratas de Lucas A. Machado</p>
      <p>Navegue entre ilhas, enfrente navios e monstros, explore terra adentro e saqueie dungeons. Junte ${TITULO_PRECO} de ouro e torne-se Capitão da Coroa, ou só fique o mais rico possível.</p>
      ${rec ? `<p class="rec">Maior fortuna: <b>${rec}</b> de ouro</p>` : ''}
      <div class="acts center">${tem && tem.hero ? b('continuar', 'Continuar', '', 'primary') : ''}${b('novo', 'Novo jogo', '', tem && tem.hero ? '' : 'primary')}${tem ? b('partidas', 'Partidas salvas') : ''}${ARQ_ATIVO ? b('importar', 'Carregar arquivo (.lam)') : ''}${b('regras', 'Como jogar', '', 'ghost')}</div>
      ${!NUVEM_ATIVA ? '' : `<p class="hint nuvem-titulo">${typeof NUVEM !== 'undefined' && NUVEM.usuario() ? `☁ Conectado como ${esc(NUVEM.usuario().email)}` : ''}${b('conta', typeof NUVEM !== 'undefined' && NUVEM.usuario() ? 'Conta' : '☁ Entrar para salvar na nuvem', '', 'mini ghost')}</p>`}</div>`;
  } else if (S.screen === 'create' && S.draft && !['partidas', 'conta', 'importar'].includes(UI.modal)) {
    const d = S.draft, f = l => (d.rolls.find(r => r.label.startsWith(l)) || { vals: [] }).vals.map(v => `<i class="die">${v}</i>`).join('');
    html = `<div class="sheet create"><h2>Ficha do pirata</h2>
      <div class="fields"><label>Pirata<input id="pnome" maxlength="22" value="${esc(d.hero.nome)}"></label><label>Navio<input id="nnome" maxlength="22" value="${esc(d.ship.nome)}"></label></div>
      <ul class="kv big2"><li><span>Pontos de vida ${f('Pontos')} +12</span><b>${d.hero.pv}</b></li><li><span>Ouro ${f('Ouro')} ×100</span><b>${d.hero.ouro}</b></li>
      <li><span>Força / Habilidade</span><b>1 / 1</b></li><li><span>Mantimentos</span><b>20</b></li><li><span>Arma</span><b>Faca +${ARMAS[0].bonus}</b></li><li><span>Sacola</span><b>2 Poções de Cura</b></li><li><span>Navio</span><b>vel. 2 · casco 12 · 8 marujos</b></li></ul>
      <div class="acts center">${b('rolar', 'Rolar de novo')}${b('comecar', 'Içar velas', '', 'primary')}</div></div>`;
  } else if (S.screen === 'game' && S.over) {
    html = `<div class="sheet over"><h2>Fim de jogo</h2><p>${esc(S.over.causa)}</p>
      <ul class="kv big2"><li><span>Fortuna final</span><b>${S.over.fortuna}</b></li><li><span>Recorde</span><b>${S.over.recorde}</b></li><li><span>Navios afundados</span><b>${S.stats.navios}</b></li><li><span>Dungeons saqueadas</span><b>${S.stats.dungeons}</b></li></ul>
      <div class="acts center">${b('recomecar', 'Jogar de novo neste espaço', '', 'primary')}${b('partidas', 'Partidas salvas')}</div></div>`;
  } else if (UI.modal === 'regras') {
    html = `<div class="sheet rules"><h2>Como jogar</h2>
      <p><b>No mar</b>, clique num hexágono vizinho. Cada movimento gasta mantimentos (tripulação ÷ velocidade, para cima) e rola um evento: navio inimigo, monstro, tempestade, navio amigo ou calmaria (dá para pescar).</p>
      <p><b>Batalha naval:</b> antes, um teste de habilidade pode surpreender o inimigo (−1 no casco dele). Depois, 1d6 + poder de ataque de cada lado; o maior causa 2 de dano, empate causa 1 em cada. Vencer rende madeira, sal e metal, mas aumenta seu nível de procurado.</p>
      <p><b>Nas ilhas</b> você anda a pé: 1 mantimento por hexágono, terreno e evento rolados na hora. O último hexágono de cada ilha é uma dungeon com tesouro.</p>
      <p><b>Combate pessoal:</b> 2d6 + Força + Habilidade + arma contra 2d6 + habilidade do inimigo. O maior causa 2 de dano; no empate, só o inimigo perde 1. Fugir em terra é um teste de habilidade; se falhar, você leva 1 de dano.</p>
      <p><b>Mapa:</b> use a roda do mouse ou os botões + e − para dar zoom, e arraste para mover.</p>
      <p><b>Teste de habilidade:</b> 1d6 + Habilidade, precisa de 5 ou mais.</p>
      <p><b>Portos</b> têm mercado, taverna, estaleiro e ferreiro (nem todos). Venda a carga, melhore o navio e aceite missões.</p>
      <p><b>Vento:</b> navegar a favor do vento gasta metade dos mantimentos; contra, 50% a mais. O custo aparece em cada hexágono vizinho.</p><p><b>Clima:</b> muda de tempos em tempos e aparece no canto do mapa, junto com o vento. Neblina ajuda a fugir e a surpreender (+1); mar agitado custa +1 mantimento por movimento.</p><p><b>Comércio:</b> cada ilha produz um material (barato) e procura outro (caro). Ouça os boatos na taverna e compre barato para vender caro.</p><p><b>Moral:</b> vitórias, boas ações e rum na taverna animam a tripulação (+2 no ataque com 8 ou mais); fome e tempestades desanimam (com 2 ou menos, marujos desertam).</p><p><b>Abordagem:</b> contra navios, você pode abordar e lutar com o capitão. Vencendo, leva o porão inteiro e o cofre.</p><p><b>Dungeons:</b> o baú do tesouro tem um guardião que precisa ser derrotado antes.</p><p><b>Objetivo:</b> junte ${TITULO_PRECO} de ouro e compre o título de Capitão da Coroa na taverna de Porto Seguro. No caminho, cumpra as metas da ficha. O Diário (no topo) mostra suas estatísticas e a linha do tempo.</p><p><b>Reputação:</b> cada ilha lembra de você. Entregas e dungeons limpas melhoram a reputação (preços melhores); batalhas perto do porto pioram (preços piores e sem missões).</p><p><b>Mapa Antigo:</b> use-o na sacola para marcar um tesouro no mar.</p><p>Se o navio afundar, você nada 1d6 hexágonos. Chegando a uma ilha, perde tudo e começa de novo numa jangada.</p>
      <div class="acts center">${b('fechar', 'Entendi', '', 'primary')}</div></div>`;
  } else if (UI.modal === 'importar' && UI.importado) {
    html = htmlImportar();
  } else if (UI.modal === 'partidas') {
    html = htmlPartidas();
  } else if (UI.modal === 'conta') {
    html = htmlConta();
  } else if (UI.modal === 'diario' && S.hero) {
    html = htmlDiario();
  } else if (UI.modal === 'coroa' && S.hero) {
    html = `<div class="sheet win coroa-final"><div class="selo">♛</div><h2>Capitão da Coroa!</h2><p>${esc(H().nome)} subiu ao cais de Porto Seguro como um pirata qualquer e desceu como Capitão da Coroa. O ${esc(N().nome)} agora navega com bandeira oficial.</p>
      <ul class="kv big2"><li><span>Fortuna ao comprar o título</span><b>${S.titulo.fortuna}</b></li><li><span>Hexágonos navegados</span><b>${S.stats.viagens}</b></li><li><span>Navios vencidos</span><b>${S.stats.navios}</b></li><li><span>Dungeons saqueadas</span><b>${S.stats.dungeons}</b></li></ul>
      <div class="acts center">${b('fechar', 'Continuar navegando', '', 'primary')}${b('diario', 'Ver o diário')}${b('novo', 'Novo jogo', '', 'ghost')}</div></div>`;
  } else if (UI.modal === 'menu') {
    html = `<div class="sheet"><h2>Menu</h2><div class="acts col">${b('regras', 'Como jogar')}${b('diario', 'Diário do capitão')}${ARQ_ATIVO ? b('exportar', 'Salvar em arquivo (.lam)') + b('importar', 'Carregar arquivo (.lam)') : ''}${b('partidas', 'Partidas salvas')}${NUVEM_ATIVA ? b('conta', 'Conta e nuvem') : ''}${b('inicio', 'Tela inicial (o jogo fica salvo)')}${b('novo', 'Novo jogo do zero', '', 'ghost')}${b('fechar', 'Voltar', '', 'primary')}</div></div>`;
  }
  m.innerHTML = html; m.classList.toggle('open', !!html);
}

/* ================= progressão, reputação, diário e dicas ================= */
const TITULO_PRECO = 5000;
const METAS = [
  { id: 'fortuna1', nome: 'Juntar 1.000 de fortuna', feito: () => fortuna() >= 1000, prog: () => `${Math.min(fortuna(), 1000)}/1000` },
  { id: 'dungeons3', nome: 'Saquear 3 dungeons', feito: () => S.stats.dungeons >= 3, prog: () => `${Math.min(S.stats.dungeons, 3)}/3` },
  { id: 'navios5', nome: 'Vencer 5 navios no mar', feito: () => S.stats.navios >= 5, prog: () => `${Math.min(S.stats.navios, 5)}/5` },
  { id: 'ilhas', nome: 'Descobrir todas as ilhas', feito: () => S.ilhas.every(i => i.conhecida), prog: () => `${S.ilhas.filter(i => i.conhecida).length}/${S.ilhas.length}` },
  { id: 'elemental', nome: 'Derrotar o Elemental da Água', feito: () => !!S.stats.elemental, prog: () => S.stats.elemental ? '1/1' : '0/1' },
  { id: 'titulo', nome: 'Tornar-se Capitão da Coroa', desc: `Compre o título por ${TITULO_PRECO} de ouro na taverna de Porto Seguro.`, feito: () => !!S.titulo, prog: () => `${Math.min(H().ouro, TITULO_PRECO)}/${TITULO_PRECO} ouro`, principal: true },
];
function checarMetas() {
  if (!S || !S.hero || S.over) return;
  S.metas = S.metas || {};
  for (const m of METAS) if (!S.metas[m.id] && m.feito()) {
    S.metas[m.id] = S.stats.viagens + 1;
    log(`<b>Meta cumprida:</b> ${esc(m.nome)}!`, 'big good');
    fx('vitoria', 'Meta cumprida!', { linhas: [{ h: esc(m.nome), c: 'good' }] });
  }
}
function comprarTitulo() {
  const il = ilhaAqui(), h = H();
  if (!il || !il.casa || S.titulo || h.ouro < TITULO_PRECO) return;
  const antes = fortuna();
  h.ouro -= TITULO_PRECO; S.titulo = { viagens: S.stats.viagens, fortuna: antes };
  try { const rec = +localStorage.getItem(RECORDE) || 0; if (antes > rec) localStorage.setItem(RECORDE, antes); } catch (e) { }
  log(`<b>${esc(h.nome)} agora é Capitão da Coroa!</b> O governador entrega o selo diante do porto inteiro.`, 'big good');
  checarMetas();
  UI.modal = 'coroa';
}

/* reputação por ilha: de −3 a +3 */
const repDe = il => (S.rep && il && S.rep[il.id]) || 0;
const NOME_REP = n => n >= 3 ? 'herói local' : n === 2 ? 'respeitado' : n === 1 ? 'bem-visto' : n === 0 ? 'desconhecido' : n === -1 ? 'malvisto' : n === -2 ? 'mal-afamado' : 'inimigo do porto';
function mudarRep(il, d, motivo) {
  if (!il) return;
  S.rep = S.rep || {};
  const a = repDe(il), n = Math.max(-3, Math.min(3, a + d));
  if (n === a) return;
  S.rep[il.id] = n;
  log(`Reputação em ${esc(il.nome)} ${d > 0 ? 'sobe' : 'cai'} (${motivo}): ${NOME_REP(n)}.`, d > 0 ? 'good' : 'bad');
}
function fatorRep(onde, venda) {
  if (!onde || onde.id == null || onde.tipo === 'amigo') return 1;
  const r = repDe(onde);
  return venda ? (r >= 2 ? 1.1 : r <= -2 ? .85 : 1) : (r >= 2 ? .9 : r <= -2 ? 1.15 : 1);
}
const efeitoRep = r => r >= 2 ? 'compra 10% mais barata e venda 10% mais cara' : r <= -2 ? 'preços 15% piores e sem missões na taverna' : 'sem efeito nos preços';
function ilhaPerto(p, max = 3) { const o = [...S.ilhas].sort((a, b) => dist(a, p) - dist(b, p))[0]; return o && dist(o, p) <= max ? o : null; }

/* diário do capitão */
function htmlDiario() {
  const st = S.stats, h = H();
  const linhas = [
    ['Hexágonos navegados', st.viagens], ['Ilhas descobertas', `${S.ilhas.filter(i => i.conhecida).length}/${S.ilhas.length}`],
    ['Navios vencidos', `${st.navios}${st.capturados ? ` (${st.capturados} capturados)` : ''}`], ['Dungeons saqueadas', st.dungeons],
    ['Inimigos vencidos em terra', st.vitorias], ['Ouro ganho no total', st.ouroGanho || 0],
    ['Maior fortuna', Math.max(st.maiorFortuna || 0, fortuna())], ['Maior ganho de uma vez', st.melhorSaque ? `${st.melhorSaque.valor} ouro` : '—'],
  ];
  return `<div class="sheet diario"><h2>Diário do capitão</h2><p class="by">${esc(h.nome)} · ${esc(N().nome)}${S.titulo ? ' · <b>Capitão da Coroa</b>' : ''}</p>
    <ul class="kv big2">${linhas.map(([a, v]) => `<li><span>${a}</span><b>${v}</b></li>`).join('')}</ul>
    ${st.melhorSaque && st.melhorSaque.txt ? `<p class="hint">Maior ganho: ${st.melhorSaque.txt}</p>` : ''}
    <h3>Metas</h3><ul class="metas">${METAS.map(m => `<li class="${S.metas && S.metas[m.id] ? 'ok' : ''}${m.principal ? ' principal' : ''}"><span>${S.metas && S.metas[m.id] ? '✔' : '○'}</span><div><b>${esc(m.nome)}</b>${m.desc ? `<small>${esc(m.desc)}</small>` : ''}</div><em>${S.metas && S.metas[m.id] ? 'cumprida' : m.prog()}</em></li>`).join('')}</ul>
    <h3>Linha do tempo</h3><ol class="marcos">${(S.marcos || []).slice(-25).reverse().map(x => `<li><small>hex ${x.v}</small><span>${x.h}</span></li>`).join('') || '<li><span>Nada digno de nota... ainda.</span></li>'}</ol>
    <div class="acts center">${b('fechar', 'Fechar', '', 'primary')}</div></div>`;
}

/* dicas na primeira vez */
const DICAS = {
  inicio: ['Seu objetivo', `Junte ${TITULO_PRECO} de ouro e compre o título de Capitão da Coroa na taverna de Porto Seguro. As metas ficam na ficha, à esquerda; o Diário, no topo, guarda sua história.`],
  combate: ['Combate', 'Você e o inimigo rolam 2d6 + bônus; quem tirar mais causa 2 de dano. Use poções da sacola, à esquerda. Em terra dá para tentar fugir.'],
  naval: ['Batalha naval', 'Dispare os canhões, aborde o navio (luta contra o capitão, saque em dobro) ou tente fugir usando a velocidade do navio.'],
  mercado: ['Comércio', 'Cada ilha tem um material barato e um procurado. Compre onde está barato e venda onde é procurado. A sua reputação na ilha também muda os preços.'],
  dungeon: ['Na dungeon', 'Cada porta custa 1 mantimento e revela uma sala. A última guarda o tesouro e o seu guardião. Para sair, volte à escadaria (E).'],
  mar: ['No mar', 'Clique num hexágono vizinho para velejar. O número é o custo em mantimentos, já com vento e clima (no canto do mapa). Sem comida, a tripulação passa fome.'],
  ilha: ['Em terra', 'Clique nos hexágonos com ? para explorar (1 mantimento cada). O último hexágono da ilha é uma dungeon. No porto ficam os estabelecimentos e o botão de zarpar.'],
};
const CHAVE_DICAS = 'dadosaomar-dicas';
function dicasVistas() { try { return JSON.parse(localStorage.getItem(CHAVE_DICAS)) || {}; } catch (e) { return {}; } }
function marcarDica(k) { const d = dicasVistas(); d[k] = true; try { localStorage.setItem(CHAVE_DICAS, JSON.stringify(d)); } catch (e) { } }
function dicaAtual() {
  if (!S || S.screen !== 'game' || !S.hero || S.over || UI.modal) return null;
  const v = dicasVistas(); if (v.off) return null;
  const ctx = S.combat ? 'combate' : (S.enc && S.enc.tipo === 'naval') ? 'naval' : (UI.estab && UI.estab.tipo === 'mercado') ? 'mercado' : S.dungeon ? 'dungeon' : !v.inicio ? 'inicio' : S.view === 'sea' ? 'mar' : 'ilha';
  return v[ctx] ? null : ctx;
}
function renderDica() {
  const el = $('#dica'); if (!el) return;
  const k = dicaAtual();
  if (!k) { el.innerHTML = ''; return; }
  if (el.dataset.k === k && el.innerHTML) return;
  el.dataset.k = k;
  el.innerHTML = `<div class="dica-card" role="note"><b>Dica · ${DICAS[k][0]}</b><p>${DICAS[k][1]}</p><div class="acts">${b('dica', 'Entendi', k, 'mini primary')}${b('semDicas', 'Não mostrar mais dicas', '', 'mini ghost')}</div></div>`;
}

/* registra marcos, ganhos e metas depois de cada ação */
function aposAcao(ouroAntes) {
  if (!S || !S.hero || S.screen !== 'game') return;
  const st = S.stats, d = H().ouro - ouroAntes;
  if (d > 0) {
    st.ouroGanho = (st.ouroGanho || 0) + d;
    if (!st.melhorSaque || d > st.melhorSaque.valor) {
      const l = (UI.logAtual || []).find(x => /big|good/.test(x.c)) || (UI.logAtual || [])[0];
      st.melhorSaque = { valor: d, txt: l ? l.h : '' };
    }
  }
  st.maiorFortuna = Math.max(st.maiorFortuna || 0, fortuna());
  checarMetas();
}

function render() {
  const jogando = S.screen === 'game' && S.hero;
  if (jogando) garantirEstado();
  document.body.classList.toggle('playing', !!jogando);
  if (jogando) {
    document.body.dataset.view = S.dungeon ? 'dungeon' : S.view;
    if (S.dungeon) renderDungeon(); else if (S.view === 'sea') renderMar(); else renderTerra();
    renderFicha(); renderCena(); renderLog(); renderBandeja();
  }
  renderDuelo();
  renderClima();
  if (UI.estab && !estabValido(UI.estab)) UI.estab = null;
  renderEstab();
  renderModal();
  renderDica();
  renderNuvem();
  const bs = $('#btnSom'); if (bs && typeof SOM !== 'undefined') { bs.textContent = SOM.mudo() ? 'Som: desligado' : 'Som: ligado'; bs.setAttribute('aria-pressed', String(!SOM.mudo())); }
  if (UI.hit) { document.body.classList.remove('hit'); void document.body.offsetWidth; document.body.classList.add('hit'); UI.hit = false; }
}

document.addEventListener('click', e => {
  if (UI.arrastou) { UI.arrastou = false; return; }
  const t = e.target.closest('[data-act]'); if (t && !t.disabled) act(t.dataset.act, t.dataset.arg);
});
A.zoomMais = () => zoom(1.3); A.zoomMenos = () => zoom(1 / 1.3); A.enquadrar = () => { UI.zoom = 1; UI.pan = { x: 0, y: 0 }; };
{
  const svg = $('#map');
  let drag = null;
  const ponto = e => { const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, s = Math.max(vb.width / r.width, vb.height / r.height); return { s, x: vb.x + vb.width / 2 + (e.clientX - r.left - r.width / 2) * s, y: vb.y + vb.height / 2 + (e.clientY - r.top - r.height / 2) * s }; };
  svg.addEventListener('wheel', e => { if (!UI.base) return; e.preventDefault(); const p = ponto(e); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  svg.addEventListener('pointerdown', e => { if (!UI.base || e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, pan: { ...UI.pan }, s: ponto(e).s, id: e.pointerId, moveu: false }; });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moveu && Math.hypot(dx, dy) < 6) return;
    if (!drag.moveu) { drag.moveu = true; svg.classList.add('dragging'); try { svg.setPointerCapture(drag.id); } catch (_) { } }
    UI.pan = { x: drag.pan.x - dx * drag.s, y: drag.pan.y - dy * drag.s };
    aplicarCam();
  });
  const solta = () => { if (drag && drag.moveu) { UI.arrastou = true; setTimeout(() => UI.arrastou = false, 0); } drag = null; svg.classList.remove('dragging'); };
  svg.addEventListener('pointerup', solta);
  svg.addEventListener('pointercancel', solta);
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.qtd) return;
  const q = Math.max(1, Math.min(999, parseInt(t.value, 10) || 1)), modo = t.dataset.modo;
  UI.qtd[`${modo}:${t.dataset.qtd}`] = q;
  const bt = t.parentElement.querySelector('[data-act=qtdAcao]');
  if (bt) bt.textContent = `${modo === 'c' ? 'Comprar' : 'Vender'} ${q} · ${q * +t.dataset.preco} ouro`;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.qtd) { act('qtdAcao', `${e.target.dataset.modo}:${e.target.dataset.qtd}`); return; } if (e.key === 'Escape' && !UI.modal && typeof FX !== 'undefined' && FX.fecharAtual()) return; if (e.key === 'Escape' && !UI.modal && UI.duelo && UI.duelo.fechando) { act('fecharDuelo'); return; } if (e.key === 'Escape' && UI.estab && !UI.modal) { act('fecharEstab'); return; } if (e.key === 'Escape' && UI.modal) act('fechar'); });

new ResizeObserver(() => { if (S && S.screen === 'game' && S.hero && !S.dungeon && S.view === 'sea') renderMar(); }).observe($('#map'));
S = estadoNovo();
render();
if (typeof NUVEM !== 'undefined') {
  let antes = null;
  NUVEM.iniciar(() => {
    const agora = !!NUVEM.usuario();
    if (agora !== antes) { antes = agora; if (agora) { atualizarNuvemLista(); if (S && S.hero && S.espaco) salvar(); } else UI.nuvemLista = []; }
    renderNuvem();
    if (UI.modal === 'conta' || S.screen === 'title') renderModal();
  });
}

/* atalho de teste: abra a página com #dungeon para cair direto numa dungeon */
function dungeonDeTeste() {
  S.combat = null; S.enc = null; S.over = null;
  let il = ilhaAqui();
  if (!il) { il = S.ilhas[0]; S.pos = { q: il.q, r: il.r }; S.trail.push({ ...S.pos }); }
  S.view = 'land';
  if (il.dungeonFeita) { il.dungeonFeita = false; il.dmap = null; }
  let hx = Object.values(il.hexes).find(h => h.terreno === 'dungeon');
  if (!hx) {
    const [dq, dr] = DIR6.find(([a, b]) => !il.hexes[key(a, b)]) || [1, 0];
    criarHex(il, dq, dr, 'dungeon');
    il.tamanho = Math.max(il.tamanho, il.count);
    hx = il.hexes[key(dq, dr)];
  }
  hx.visitado = true; S.land = { q: hx.q, r: hx.r }; S.landPrev = { ...S.land };
  if (H().mant < 10) H().mant = 10;
  entrarDungeon();
}
function atalhoDungeon() {
  if (location.hash !== '#dungeon') return;
  history.replaceState(null, '', location.pathname);
  if (typeof FX !== 'undefined') FX.limpar();
  const s = carregar();
  if (s && s.hero && !s.over) { S = s; S.screen = 'game'; S.espaco = S.espaco || 1; if (S.dungeon && !('ilha' in S.dungeon)) S.dungeon = null; }
  else { A.novo(); render(); A.comecar(); }
  UI.camView = null; UI.rolls = [];
  if (!S.dungeon) dungeonDeTeste();
  salvar(); render();
}
atalhoDungeon();
window.addEventListener('hashchange', atalhoDungeon);
{
  const inp = $('#arquivoLam');
  if (inp) inp.addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try {
      if (!/\.lam$/i.test(f.name)) throw new Error('Escolha um arquivo com a extensão .lam.');
      if (f.size > 5e6) throw new Error('Esse arquivo é grande demais para ser uma partida.');
      const p = await ARQ.ler(await f.arrayBuffer());
      UI.importado = { dados: p.dados, nome: f.name, criadoEm: p.criadoEm };
      UI.modal = 'importar'; UI.confirmar = null; UI.msgPartidas = null;
    } catch (err) { UI.modal = 'partidas'; UI.msgPartidas = esc(err.message); }
    render();
  });
}
window.dadosAoMar = { estado: () => S, act };
}
