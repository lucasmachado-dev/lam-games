/* BREU — motor do jogo */
{
const C = 32;
const SAVE_KEY = 'breu-save-v1';
const DIRS = { N: [0, -1], S: [0, 1], L: [1, 0], O: [-1, 0] };
const OPP = { N: 'S', S: 'N', L: 'O', O: 'L' };
const DIR_NOME = { N: 'norte', S: 'sul', L: 'leste', O: 'oeste' };
const NOMES = ['Bartolo', 'Ione', 'Grimaldo', 'Tereza Fina', 'Otto', 'Zuleica', 'Bento Torto', 'Mirela', 'Cosme', 'Dália', 'Frei Nuno', 'Jandira', 'Ulisses', 'Vânia', 'Tobias'];

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let S = null;     // estado do jogo
let UI = { rolls: [], cam: null, auto: true, mode: null, tele: null, target: 0, hit: false, fresh: new Set(), drawnDungeon: null, drawn: new Set() };

/* ---------- dados ---------- */
function rolar(label, n = 1, faces = 6) {
  const vals = []; for (let i = 0; i < n; i++) vals.push(rnd(faces));
  const tot = vals.reduce((a, b) => a + b, 0);
  UI.rolls.push({ label, vals, tot, faces });
  return tot;
}
function dado(expr, label) {
  if (typeof expr === 'number') return expr;
  const m = /^(\d*)d(\d+)$/.exec(expr);
  return rolar(label || expr, m[1] ? +m[1] : 1, +m[2]);
}

/* ---------- log ---------- */
function log(html, cls = '') { S.log.unshift({ h: html, c: cls }); if (S.log.length > 90) S.log.length = 90; }

/* ---------- herói ---------- */
const H = () => S.hero;
const D = () => S.dungeon;
const cur = () => (S.pos === 'town' || S.pos == null) ? null : D().segs[S.pos];
let nextUid = 1;
const uid = () => (S ? ++S.uid : nextUid++);

function arma(nome, mod, extra = {}) { return { uid: uid(), tipo: 'arma', nome, mod, ...extra }; }
function armadura(nome, slot, pv, extra = {}) { return { uid: uid(), tipo: 'armadura', nome, slot, pv, maxPv: pv, ...extra }; }

function tesouro() {
  const r = rolar('Tesouro');
  if (r === 1) { const v = rolar('Gema', 2) * 5; return { uid: uid(), tipo: 'joia', nome: `Gema (${v} moedas)`, valor: v }; }
  if (r === 2) return { uid: uid(), tipo: 'pocao', nome: 'Elixir Vital', ef: 'vida', desc: 'Recupera todos os PV.' };
  if (r === 3) { const m = MARAVILHAS[rolar('Maravilha')]; return { uid: uid(), tipo: 'maravilha', nome: m.nome, ef: m.ef, desc: m.desc, cargas: m.ef === 'lanterna' ? 6 : undefined }; }
  if (r === 4) { const a = ARMADURAS[rolar('Armadura')]; return armadura(a[0], a[1], a[2]); }
  if (r === 5) { const a = ARMAS[rolar('Arma')]; return arma(a[0], a[1]); }
  return itemMagico();
}
function itemMagico() {
  const r = rolar('Item mágico');
  if (r === 1) { const m = MAGIAS[rolar('Magia')]; return { uid: uid(), tipo: 'pergaminho', nome: `Pergaminho: ${m.nome}`, magia: m.id, magico: true, desc: m.desc }; }
  if (r === 2) return armadura('Manoplas do Ogro', 'bracos', 2, { magico: true, forca: 1, desc: '+1 de dano.' });
  if (r === 3) return armadura('Capuz das Sombras', 'elmo', 2, { magico: true, sombra: true, desc: 'Ignora uma falha ao se esgueirar.' });
  const b = ARMAS[rolar('Arma')];
  if (r === 4) return arma(`${b[0]} rúnico`, b[1] + 2, { magico: true, desc: '+2 de dano.' });
  if (r === 5) return arma(`${b[0]} sanguessuga`, b[1], { magico: true, vamp: true, desc: 'Cura 1 PV a cada golpe.' });
  return arma(`${b[0]} ceifador`, b[1], { magico: true, ceifa: true, desc: 'Um 6 no dado triplica o dano.' });
}

function criarHeroi(nome) {
  const ro = rolar('Origem', 2), rf = rolar('Ofício', 2);
  const o = ORIGENS[ro], f = OFICIOS[rf];
  const h = {
    nome, origem: o.id, origemNome: o.nome, origemDesc: o.desc, oficio: f.id, oficioNome: f.nome, oficioDesc: f.desc,
    maxPv: o.pv + f.pv, pv: o.pv + f.pv, tochas: o.id === 'humano' ? 11 : 10, maxTochas: o.id === 'humano' ? 11 : 10,
    moedas: o.id === 'corvo' ? 6 : 0, arma: arma(f.arma[0], f.arma[1]), armadura: {}, magias: [], mochila: [], rolls: [ro, rf],
  };
  let nMag = (o.magias || 0) + (f.id === 'aprendiz' ? 3 : 0);
  for (let i = 0; i < nMag; i++) h.magias.push({ id: MAGIAS[rolar('Magia')].id, usada: false });
  if (o.id === 'dragao') h.magias.push({ id: 'chama', usada: false }, { id: 'chama', usada: false });
  if (f.id === 'sacerdote') h.magias.push({ id: 'balsamo', usada: false });
  if (f.id === 'piro') for (let i = 0; i < 2; i++) h.mochila.push({ uid: uid(), tipo: 'maravilha', nome: 'Bomba de Piche', ef: 'bomba', desc: MARAVILHAS[4].desc });
  if (f.id === 'armeiro') h.armadura.elmo = armadura('Elmo', 'elmo', 4);
  if (o.tesouros) for (let i = 0; i < o.tesouros; i++) h.mochila.push(tesouro());
  return h;
}

/* ---------- masmorra ---------- */
function novaMasmorra() {
  const t = rolar('Tipo de masmorra'), tipo = TIPOS[t], fam = FAMILIAS[tipo.fam];
  const b = rolar('Chefe'), chefe = fam.chefes[b];
  const d = {
    id: Date.now(), tipo: t, fam: tipo.fam, chefe: b, nome: `${tipo.art} ${tipo.nome} ${chefe.art} ${chefe.nome}`,
    desc: tipo.desc, segs: {}, portas: {}, occ: {}, next: 1, nextDoor: 1, bossSpawned: false, bossDefeated: false, celebrated: false, chave: false, corpo: null,
  };
  S.dungeon = d;
  const e = tipo.entrada;
  const seg = novoSeg({ kind: 'entrance', col: e.col, nome: 'Entrada', x: 0, y: 0, w: e.wid, h: e.len, dir: 'S', nivel: 1, stairs: e.kind === 'stairs' });
  // célula da saída fica reservada
  for (let i = 0; i < e.wid; i++) d.occ[`${i},-1`] = -1;
  colocarPortas(seg, e.portas, null);
  seg.visitado = true;
  S.pos = 'town';
  log(`Na taverna, alguém sussurra um nome: <b>${esc(d.nome)}</b>.`, 'big');
}

function novoSeg(p) {
  const d = D();
  const seg = Object.assign({ id: d.next++, portas: [], baus: [], chao: [], moedas: 0, monstros: [], alerta: false, visitado: false, fonte: false, tocha: 0, secreta: false, buscado: false, armadilha: false, conteudo: null, reabastecer: false, pilares: false }, p);
  d.segs[seg.id] = seg;
  for (let i = seg.x; i < seg.x + seg.w; i++) for (let j = seg.y; j < seg.y + seg.h; j++) d.occ[`${i},${j}`] = seg.id;
  UI.fresh.add(seg.id);
  return seg;
}

function livre(x, y, w, h, parentId) {
  const occ = D().occ;
  for (let i = x - 1; i <= x + w; i++) for (let j = y - 1; j <= y + h; j++) {
    const id = occ[`${i},${j}`];
    if (id === undefined) continue;
    const dentro = i >= x && i < x + w && j >= y && j < y + h;
    if (dentro || id !== parentId) return false;
  }
  return true;
}

function tentarEncaixe(porta, len, wid) {
  const [dx, dy] = DIRS[porta.dir];
  const ox = porta.x + dx, oy = porta.y + dy;
  const horiz = dx !== 0;
  const w = horiz ? len : wid, h = horiz ? wid : len;
  const span = horiz ? h : w;
  const offs = [];
  for (let o = 0; o < span; o++) offs.push(o);
  offs.sort((a, b) => Math.abs(a - (span - 1) / 2) + Math.random() * 1.2 - Math.abs(b - (span - 1) / 2) - Math.random() * 1.2);
  for (const o of offs) {
    let x, y;
    if (porta.dir === 'L') { x = ox; y = oy - o; }
    if (porta.dir === 'O') { x = ox - w + 1; y = oy - o; }
    if (porta.dir === 'S') { y = oy; x = ox - o; }
    if (porta.dir === 'N') { y = oy - h + 1; x = ox - o; }
    if (livre(x, y, w, h, porta.seg)) return { x, y, w, h };
  }
  return null;
}

function posicoesParede(seg) {
  const out = [];
  for (let i = seg.x; i < seg.x + seg.w; i++) for (let j = seg.y; j < seg.y + seg.h; j++) {
    for (const dir of ['N', 'S', 'L', 'O']) {
      const [dx, dy] = DIRS[dir];
      const nx = i + dx, ny = j + dy;
      if (nx >= seg.x && nx < seg.x + seg.w && ny >= seg.y && ny < seg.y + seg.h) continue;
      out.push({ x: i, y: j, dir });
    }
  }
  return out;
}
// posição de uma porta vista do lado de um segmento
function ladoDaPorta(porta, segId) {
  if (porta.seg === segId) return { x: porta.x, y: porta.y, dir: porta.dir };
  const [dx, dy] = DIRS[porta.dir];
  return { x: porta.x + dx, y: porta.y + dy, dir: OPP[porta.dir] };
}

function colocarPortas(seg, n, entrada, secreta = false) {
  const d = D();
  const existentes = seg.portas.map(id => ladoDaPorta(d.portas[id], seg.id));
  const cands = posicoesParede(seg).filter(p => {
    const [dx, dy] = DIRS[p.dir];
    if (d.occ[`${p.x + dx},${p.y + dy}`] !== undefined) return false;
    return !existentes.some(e => e.dir === p.dir && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 1);
  });
  const fundo = seg.dir;
  cands.forEach(p => {
    const [dx, dy] = DIRS[p.dir];
    let livres = 0;
    for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) {
      const px = p.x + dx * k + (dy !== 0 ? s : 0), py = p.y + dy * k + (dx !== 0 ? s : 0);
      if (d.occ[`${px},${py}`] === undefined) livres++;
    }
    p.score = livres + Math.random() * 3;
    if ((seg.kind === 'corridor' || seg.stairs || seg.kind === 'stairs') && p.dir === fundo) {
      // fundo do corredor/escadaria: célula mais distante
      const [fx, fy] = DIRS[fundo];
      const fim = (fx === 1 && p.x === seg.x + seg.w - 1) || (fx === -1 && p.x === seg.x) || (fy === 1 && p.y === seg.y + seg.h - 1) || (fy === -1 && p.y === seg.y);
      if (fim) p.score += 20;
    }
    if (seg.kind === 'stairs' && p.dir !== fundo) p.score -= 40;
    if (entrada && p.dir === OPP[fundo]) p.score -= 6;
  });
  cands.sort((a, b) => b.score - a.score);
  const novas = [];
  for (const p of cands) {
    if (novas.length >= n) break;
    if (seg.kind === 'stairs' && p.dir !== fundo) continue;
    if ([...existentes, ...novas].some(e => e.dir === p.dir && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 1)) continue;
    novas.push(p);
  }
  for (const p of novas) {
    const porta = { id: d.nextDoor++, seg: seg.id, x: p.x, y: p.y, dir: p.dir, estado: 'nova', to: null, secreta };
    d.portas[porta.id] = porta;
    seg.portas.push(porta.id);
  }
  return novas.length;
}

function gerarAlem(porta) {
  const d = D();
  const pai = d.segs[porta.seg];
  const [ddx, ddy] = DIRS[porta.dir];
  const vizinho = d.occ[`${porta.x + ddx},${porta.y + ddy}`];
  if (vizinho > 0) {
    porta.to = vizinho; d.segs[vizinho].portas.push(porta.id);
    log('A porta dá para um lugar que você já conhece.');
    return d.segs[vizinho];
  }
  const nivel = (pai.kind === 'stairs') ? pai.nivel + 1 : pai.nivel;
  let spec;
  if (nivel >= 3) spec = { kind: 'final', nome: 'Câmara do Chefe', len: 7, wid: 7, portas: 0 };
  else {
    const r = rolar(`Segmento (${pai.col === 'stairs' ? 'escadaria' : pai.col === 'corridor' ? 'corredor' : 'sala'})`);
    spec = SEGMENTOS[pai.col][r];
  }
  let len = spec.len, wid = spec.wid, r = null;
  for (let t = 0; t < 8 && !r; t++) {
    r = tentarEncaixe(porta, len, wid);
    if (!r) { if (len >= wid && len > 2) len--; else if (wid > 1 && !(spec.kind !== 'corridor' && wid <= 2)) wid--; else if (len > 2) len--; else break; }
  }
  if (!r) return null;
  const kind = spec.kind;
  const seg = novoSeg({
    kind, col: kind === 'final' ? 'room' : kind, nome: spec.nome, x: r.x, y: r.y, w: r.w, h: r.h, dir: porta.dir, nivel,
    pilares: !!spec.pilares && Math.min(r.w, r.h) >= 4, secreta: !!spec.secreta, armadilha: !!spec.armadilha,
  });
  seg.portas.push(porta.id);
  porta.to = seg.id;
  if (kind === 'room' || kind === 'final') {
    conteudo(seg);
    if (kind === 'room') rolarMonstros(seg);
  }
  if (kind === 'final') {
    spawnChefe(seg);
    log(`Os degraus terminam numa câmara enorme. Algo respira no escuro...`, 'big');
  } else {
    const n = colocarPortas(seg, spec.portas || 0, porta);
    log(`${esc(seg.nome)}${n ? ` com ${n} porta${n > 1 ? 's' : ''}` : ' sem outras saídas'}.`);
  }
  return seg;
}

function conteudo(seg) {
  const tab = FAMILIAS[D().fam].conteudo;
  const c = tab[rolar('Conteúdo', 2)];
  seg.conteudo = c.t;
  if (c.moedas) seg.moedas += dado(c.moedas, 'Moedas');
  if (c.tesouro) for (let i = 0; i < c.tesouro; i++) seg.chao.push(tesouro());
  if (c.bau) for (let i = 0; i < c.bau; i++) seg.baus.push({ aberto: false });
  if (c.arma) { const a = ARMAS[rolar('Arma')]; seg.chao.push(arma(a[0], a[1])); }
  if (c.pergaminho) { const m = MAGIAS[rolar('Magia')]; seg.chao.push({ uid: uid(), tipo: 'pergaminho', nome: `Pergaminho: ${m.nome}`, magia: m.id, magico: true, desc: m.desc }); }
  if (c.tocha) seg.tocha = c.tocha;
  if (c.fonte) seg.fonte = true;
  if (c.armadilha) seg.armadilha = true;
}

function inimigo(nome, pv, dano, tr, extra = {}) { return { uid: uid(), nome, pv, maxPv: pv, dano, tr: [...tr], congelado: false, ...extra }; }

function rolarMonstros(seg) {
  const tab = FAMILIAS[D().fam].monstros;
  const r = rolar('Monstros', 2);
  const m = tab[r];
  if (!m) return;
  const [nome, qt, pv, dano, tr] = m;
  const n = dado(qt, 'Quantos');
  for (let i = 0; i < n; i++) seg.monstros.push(inimigo(n > 1 ? `${nome} ${i + 1}` : nome, pv, dano, tr));
}

function spawnChefe(seg) {
  const d = D();
  const c = FAMILIAS[d.fam].chefes[d.chefe];
  seg.monstros.push(inimigo(c.nome, c.pv, c.dano, [...c.tr, 'chefe'], { chefe: true }));
  if (c.horda) {
    const n = rolar('Horda');
    for (let i = 0; i < n; i++) seg.monstros.push(inimigo(`${c.horda[0]} ${i + 1}`, c.horda[1], c.horda[2], c.horda[3]));
  }
  const nb = rolar('Baús do chefe', 1, 3);
  for (let i = 0; i < nb; i++) seg.baus.push({ aberto: false });
  seg.chefe = true;
  d.bossSpawned = true;
}

function checarChefe() {
  const d = D();
  if (!d || d.bossSpawned || S.pos === 'town' || S.dead) return;
  const abertas = Object.values(d.portas).some(p => !p.to && p.estado !== 'bloqueada');
  if (abertas) return;
  const seg = cur();
  log(`Não há mais portas. O chão treme: <b>${esc(FAMILIAS[d.fam].chefes[d.chefe].nome)}</b> sai das sombras!`, 'big');
  spawnChefe(seg);
  seg.alerta = true;
  iniciarCombate(true);
}

/* ---------- tochas, dano, morte ---------- */
function lanterna() { return H().mochila.find(i => i.ef === 'lanterna' && i.cargas > 0); }
function gastarTocha(motivo) {
  const h = H(), l = lanterna();
  if (l) { l.cargas--; log(`A lanterna queima uma carga (${motivo}).`, 'torch'); return; }
  h.tochas = Math.max(0, h.tochas - 1);
  log(`Uma tocha se apaga (${motivo}). Restam <b>${h.tochas}</b>.`, 'torch');
  if (h.tochas === 0 && S.pos !== 'town') {
    const seg = cur();
    if (seg && seg.kind === 'entrance') { log('Às cegas, você tateia os degraus de volta à superfície.', 'big'); irCidade(true); }
    else morrer('A última tocha se apagou. A escuridão te devorou.');
  }
}
function curar(n) { const h = H(); const antes = h.pv; h.pv = Math.min(h.maxPv, h.pv + n); return h.pv - antes; }
function ferir(n, fonte) {
  const h = H();
  if (n <= 0) return;
  let resto = n;
  for (const slot of ['peito', 'elmo', 'ombros', 'bracos', 'botas']) {
    const a = h.armadura[slot];
    if (!a || resto <= 0) continue;
    const abs = Math.min(a.pv, resto);
    a.pv -= abs; resto -= abs;
    if (a.pv <= 0) { log(`Sua peça <b>${esc(a.nome)}</b> se partiu.`, 'bad'); delete h.armadura[slot]; }
  }
  h.pv -= resto;
  UI.hit = true;
  log(`${esc(fonte)} causa <b>${n}</b> de dano${resto < n ? ` (${n - resto} na armadura)` : ''}.`, 'bad');
  if (h.pv <= 0) { h.pv = 0; morrer(`Derrubado em combate (${fonte.toLowerCase()}).`); }
}
function morrer(causa) {
  if (S.dead) return;
  const h = H(), d = D();
  S.dead = { causa };
  S.combat = null; S.pending = null; UI.mode = null;
  if (S.pos !== 'town' && d) {
    const itens = [h.arma, ...Object.values(h.armadura), ...h.mochila].filter(Boolean);
    d.corpo = { seg: S.pos, nome: h.nome, moedas: h.moedas, itens, chave: d.chave };
    d.chave = false;
  }
  log(`<b>${esc(h.nome)}</b> morreu. ${esc(causa)}`, 'big bad');
}

function addItem(item, seg = cur()) {
  const h = H();
  if (h.mochila.length >= 10) {
    if (seg) seg.chao.push(item);
    log(`Mochila cheia: <b>${esc(item.nome)}</b> ficou no chão.`);
    return false;
  }
  h.mochila.push(item);
  log(`Você guarda <b>${esc(item.nome)}</b>.`, 'good');
  return true;
}

/* ---------- armadilhas ---------- */
function efeitoArmadilha() {
  const h = H();
  const amu = h.mochila.findIndex(i => i.ef === 'amuleto');
  if (amu >= 0) { h.mochila.splice(amu, 1); log('O Amuleto da Sorte esquenta e se desfaz. A armadilha falha.', 'good'); return false; }
  const r = rolar('Armadilha');
  const anao = h.origem === 'anao';
  const meio = n => anao ? Math.ceil(n / 2) : n;
  if (r <= 3) { log('Um clique... e nada acontece.'); return false; }
  if (r === 4) { log('Um dardo sai da parede!', 'bad'); ferir(meio(1), 'O dardo'); return true; }
  if (r === 5) { log('O piso cede e você cai num fosso!', 'bad'); ferir(meio(rolar('Queda')), 'A queda'); if (!S.dead) gastarTocha('a tocha caiu no fosso'); return true; }
  log('Uma lâmina desce do teto!', 'bad');
  const l = rolar('Lâmina');
  if (l === 1) ferir(meio(8), 'A lâmina');
  else if (l === 2) ferir(meio(4), 'A lâmina');
  else log('Você se joga no chão a tempo.', 'good');
  return true;
}

/* ---------- movimento ---------- */
function vivos(seg) { return seg ? seg.monstros.filter(m => m.pv > 0) : []; }

function entrar(seg, quiet = true, from = null) {
  if (from != null) S.prev = from;
  S.pos = seg.id; S.hidden = false; S.pending = null;
  if (!seg.visitado) { seg.visitado = true; S.stats.salas++; }
  if (seg.reabastecer) {
    seg.reabastecer = false;
    if (seg.kind === 'room' && !vivos(seg).length) { rolarMonstros(seg); if (seg.monstros.length) log('Algo novo fez morada aqui enquanto você esteve fora.'); }
  }
  if (seg.armadilha) { S.pending = { type: 'trap', ctx: { kind: 'sala', seg: seg.id, quiet } }; log('Algo neste lugar parece errado...'); return; }
  encontro(seg, quiet);
}

function encontro(seg, quiet) {
  const v = vivos(seg);
  if (!v.length) { checarChefe(); return; }
  if (seg.alerta || !quiet) { seg.alerta = true; log('Os monstros avançam sobre você!', 'bad'); iniciarCombate(true); return; }
  S.pending = { type: 'encontro' };
  log(`Você vê <b>${v.length}</b> criatura${v.length > 1 ? 's' : ''} que ainda não te notou.`);
}

function vizinhos(segId) {
  const d = D(), seg = d.segs[segId];
  return seg.portas.map(id => d.portas[id]).filter(p => p.to && (p.estado === 'aberta' || p.estado === 'quebrada')).map(p => p.seg === segId ? p.to : p.seg);
}

function caminho(de, ate, livreFn) {
  const prev = { [de]: null }, fila = [de];
  while (fila.length) {
    const a = fila.shift();
    if (a == ate) break;
    for (const b of vizinhos(a)) {
      if (b in prev) continue;
      if (b != ate && !livreFn(b)) continue;
      prev[b] = a; fila.push(b);
    }
  }
  if (!(ate in prev)) return null;
  const p = []; let x = ate; while (x != null) { p.unshift(+x); x = prev[x]; }
  return p;
}

function viajar(id) {
  const seg = D().segs[id];
  if (!seg || id === S.pos) return;
  const p = caminho(S.pos, id, b => !vivos(D().segs[b]).length);
  if (!p) { log('Não há caminho livre até lá.'); return; }
  entrar(seg, true, p[p.length - 2]);
}

function podeSair() {
  const seg = cur();
  if (!seg || S.combat || S.pending) return false;
  if (vivos(seg).length && !S.hidden) return false;
  const ent = Object.values(D().segs).find(s => s.kind === 'entrance');
  if (seg.id === ent.id) return true;
  return !!caminho(seg.id, ent.id, b => !vivos(D().segs[b]).length);
}

function irCidade(forcado = false) {
  const d = D();
  S.pos = 'town'; S.combat = null; S.pending = null; S.hidden = false; UI.mode = null;
  Object.values(d.segs).forEach(s => { if (s.kind === 'room') s.reabastecer = true; });
  if (!forcado) log('Você volta à cidade, cheirando a fumaça e mofo.', 'big');
}

/* ---------- portas ---------- */
function portaAcao(id, modo) {
  const d = D(), porta = d.portas[id], h = H();
  if (!porta) return;
  const seg = cur();
  if (porta.to && (porta.estado === 'aberta' || porta.estado === 'quebrada')) {
    const destino = porta.seg === S.pos ? porta.to : porta.seg;
    entrar(d.segs[destino], true, S.pos);
    return;
  }
  if (porta.estado === 'bloqueada') return;
  if (porta.estado === 'nova') {
    const r = rolar('Porta');
    if (r <= 2) { porta.estado = 'trancada'; log(`A porta ${DIR_NOME[ladoDaPorta(porta, S.pos).dir]} está trancada.`); return; }
    if (r === 3) { porta.estado = 'fechada'; S.pending = { type: 'trap', ctx: { kind: 'porta', porta: id } }; log('A maçaneta tem marcas estranhas. Pode ser uma armadilha.'); return; }
    porta.estado = 'fechada';
    atravessar(porta, true);
    return;
  }
  if (porta.estado === 'trancada') {
    if (modo === 'chave') { log(d.chave ? 'A chave da masmorra gira na fechadura.' : 'A Gazua Mestra abre a fechadura.'); porta.estado = 'fechada'; atravessar(porta, true); return; }
    if (modo === 'arrombar') {
      if (h.oficio === 'ladrao') log('Seus dedos de ladrão abrem a fechadura num instante.');
      else { log('Você trabalha a fechadura com paciência.'); gastarTocha('arrombar fechadura'); if (S.dead || S.pos === 'town') return; }
      porta.estado = 'fechada'; atravessar(porta, true); return;
    }
    if (modo === 'magia') {
      const i = h.magias.findIndex(m => m.id === 'chave' && !m.usada);
      if (i < 0) return;
      h.magias[i].usada = true;
      log('Runas brilham e a fechadura se abre sem som.', 'good');
      porta.estado = 'fechada'; atravessar(porta, true); return;
    }
    if (modo === 'quebrar') {
      porta.estado = 'quebrada';
      log('<b>CRAC!</b> Você põe a porta abaixo. Todo mundo ouviu.', 'bad');
      if (seg && vivos(seg).length) { seg.alerta = true; iniciarCombate(true); return; }
      atravessar(porta, false);
    }
    return;
  }
  if (porta.estado === 'fechada') atravessar(porta, true);
}

function atravessar(porta, quiet) {
  const d = D(), de = S.pos;
  if (!porta.to) {
    const seg = gerarAlem(porta);
    if (!seg) { porta.estado = 'bloqueada'; log('Atrás da porta só há pedras: o túnel desabou.'); checarChefe(); return; }
  }
  if (porta.estado !== 'quebrada') porta.estado = 'aberta';
  if (S.hidden) { /* ao sair, os monstros daqui continuam sem te notar */ }
  const destino = porta.seg === de ? porta.to : porta.seg;
  entrar(d.segs[destino], quiet, de);
}

/* ---------- combate ---------- */
function iniciarCombate(monstrosPrimeiro) {
  const seg = cur();
  S.pending = null; S.hidden = false;
  seg.alerta = true;
  S.combat = { veneno: false, preso: 0, furia: false, rodada: 1 };
  UI.target = 0;
  log(monstrosPrimeiro ? 'Combate! Eles atacam primeiro.' : 'Combate! Você ataca primeiro.', 'big');
  if (monstrosPrimeiro) turnoInimigo();
}

function bonusDano(alvo) {
  const h = H();
  let b = h.arma.mod;
  if (h.origem === 'minotauro') b += 1;
  Object.values(h.armadura).forEach(a => { if (a.forca) b += a.forca; });
  if (S.combat && S.combat.furia) b += 2;
  if (h.oficio === 'cacador' && alvo.tr.includes('fera')) b += 2;
  return b;
}

function danoEm(alvo, dmg, { magia = false, die = 0 } = {}) {
  if (!magia) {
    if (alvo.tr.includes('etereo') && die < 4) { log(`O golpe atravessa ${esc(alvo.nome)} como fumaça.`); return 0; }
    if (alvo.tr.includes('pontofraco') && die === 6) { dmg *= 2; log('Ponto fraco! Dano dobrado.', 'good'); }
  }
  if (alvo.tr.includes('blindado')) dmg = Math.max(0, dmg - 2);
  alvo.pv = Math.max(0, alvo.pv - dmg);
  log(`${esc(alvo.nome)} sofre <b>${dmg}</b> de dano${alvo.pv <= 0 ? ' e cai' : ` (${alvo.pv} PV)`}.`, 'hit');
  return dmg;
}

function alvoAtual() {
  const v = vivos(cur());
  return v[Math.min(UI.target, v.length - 1)] || v[0];
}

function atacar(euid) {
  const h = H(), seg = cur();
  const alvo = vivos(seg).find(m => m.uid === euid) || alvoAtual();
  if (!alvo) return;
  const die = rolar(`Ataque: ${h.arma.nome}`);
  let dmg = Math.max(0, die + bonusDano(alvo));
  if (h.arma.ceifa && die === 6) { dmg *= 3; log('O golpe ceifador encontra a carne!', 'good'); }
  log(`Você ataca ${esc(alvo.nome)} com ${esc(h.arma.nome)}.`);
  const feito = danoEm(alvo, dmg, { die });
  if (h.arma.vamp && feito > 0 && curar(1)) log('A arma sanguessuga devolve 1 PV.', 'good');
  posAcao();
}

function mortes() {
  const seg = cur();
  for (const m of seg.monstros) {
    if (m.pv > 0 || m.morto) continue;
    if (m.tr.includes('ressurge') && rolar(`Ressurge? ${m.nome}`) === 1) { m.pv = 2; log(`${esc(m.nome)} se recompõe e levanta de novo!`, 'bad'); continue; }
    m.morto = true;
    S.stats.monstros++;
    if (m.tr.includes('saque')) saque(m);
  }
}

function saque(m) {
  const r = rolar(`Saque de ${m.nome}`);
  if (r === 6) { log(`${esc(m.nome)} deixa algo valioso.`); addItem(tesouro()); }
  else if (r === 5) { if (!D().chave) { D().chave = true; log(`${esc(m.nome)} levava a <b>chave da masmorra</b>!`, 'good'); } else { H().moedas += 2; log('Você acha 2 moedas.', 'good'); } }
  else { const n = rolar('Moedas', 1, 3); H().moedas += n; log(`Você acha ${n} moeda${n > 1 ? 's' : ''}.`, 'good'); }
}

function posAcao() {
  if (S.dead || !S.combat) return;
  mortes();
  if (!vivos(cur()).length) { fimCombate(); return; }
  turnoInimigo();
  while (S.combat && S.combat.preso > 0 && !S.dead) {
    S.combat.preso--;
    log('Você está preso na teia e perde o turno!', 'bad');
    turnoInimigo();
  }
  if (S.combat) S.combat.rodada++;
}

function turnoInimigo() {
  const seg = cur(), c = S.combat;
  if (c.veneno) { log('O veneno queima em suas veias.', 'bad'); H().pv -= 1; UI.hit = true; if (H().pv <= 0) { H().pv = 0; morrer('Envenenado.'); return; } }
  let total = 0; const fontes = [];
  for (const m of vivos(seg)) {
    if (m.congelado) { m.congelado = false; log(`${esc(m.nome)} está congelado e não ataca.`); continue; }
    let dmg = m.dano;
    const temFuria = m.tr.some(t => ['teia', 'regenera', 'conjurador', 'sopro', 'ceifa', 'explosivo'].includes(t));
    const f = temFuria ? rolar(`Fúria: ${m.nome}`) : 0;
    if (f === 1) {
      if (m.tr.includes('explosivo')) { dmg = m.pv; m.pv = 0; m.morto = true; log(`${esc(m.nome)} explode!`, 'bad'); }
      if (m.tr.includes('regenera')) { m.pv = Math.min(m.maxPv, m.pv + 5); log(`${esc(m.nome)} se regenera.`, 'bad'); }
      if (m.tr.includes('conjurador')) { seg.monstros.push(inimigo('Esqueleto erguido', 4, 1, ['ressurge'])); log(`${esc(m.nome)} ergue um esqueleto do chão!`, 'bad'); }
      if (m.tr.includes('sopro')) { dmg += 6; log(`${esc(m.nome)} solta um sopro de fogo!`, 'bad'); }
      if (m.tr.includes('ceifa')) { dmg *= 2; log(`A foice de ${esc(m.nome)} brilha.`, 'bad'); }
      if (m.tr.includes('teia')) { c.preso = 1; dmg = 0; log(`${esc(m.nome)} te envolve em teia!`, 'bad'); }
    }
    if (dmg > 0) {
      total += dmg; fontes.push(m.nome);
      if (m.tr.includes('dreno') && m.pv > 0) m.pv = Math.min(m.maxPv, m.pv + dmg);
      if (m.tr.includes('veneno') && !c.veneno) { c.veneno = true; log('Você foi envenenado!', 'bad'); }
    }
  }
  if (total > 0) ferir(total, fontes.length > 1 ? 'Os monstros' : fontes[0]);
  if (!S.dead) mortes();
  if (S.combat && !vivos(seg).length && !S.dead) fimCombate();
}

function fimCombate() {
  const seg = cur(), h = H(), d = D();
  const eraChefe = seg.monstros.some(m => m.chefe);
  seg.monstros = []; seg.alerta = false;
  S.combat = null;
  log('O combate terminou.', 'good');
  if (h.origem === 'lodo') { const n = curar(3); if (n) log(`Seu corpo de lodo se recompõe (+${n} PV).`, 'good'); }
  if (eraChefe) {
    d.bossDefeated = true; h.vitorias = (h.vitorias || 0) + 1;
    log(`<b>${esc(FAMILIAS[d.fam].chefes[d.chefe].nome)}</b> caiu! A masmorra é sua. Abra os baús e volte à cidade.`, 'big good');
  }
  gastarTocha('o combate levou tempo');
}

function recuar() {
  const seg = cur();
  if (!S.prev || !vizinhos(seg.id).includes(S.prev)) { log('Não há por onde recuar.'); return; }
  log('Você recua! Os monstros golpeiam suas costas.', 'bad');
  let total = 0;
  vivos(seg).forEach(m => total += m.dano);
  ferir(total, 'O ataque pelas costas');
  if (S.dead) return;
  S.combat = null; seg.alerta = true;
  const volta = S.prev;
  entrar(D().segs[volta], true, null);
}

/* ---------- magias e itens ---------- */
function lancar(id, fonte) {
  const h = H();
  const consumir = () => {
    if (fonte.tipo === 'magia') h.magias[fonte.i].usada = true;
    else h.mochila = h.mochila.filter(i => i.uid !== fonte.uid);
  };
  const nome = MAGIA_POR_ID[id].nome;
  if (id === 'balsamo') { consumir(); const n = curar(7); log(`Bálsamo: +${n} PV.`, 'good'); if (S.combat) posAcao(); return; }
  if (id === 'passo') { UI.mode = 'tele'; UI.tele = fonte; log('Passo Sombrio: clique num lugar já visitado do mapa.'); return; }
  if (id === 'chave') { log('Use a Chave Arcana numa porta trancada.'); return; }
  if (!S.combat) { log(`${nome} só serve em combate.`); return; }
  consumir();
  if (id === 'chama') { log('Chamas varrem a sala!', 'good'); vivos(cur()).forEach(m => danoEm(m, 4, { magia: true })); }
  else {
    const alvo = alvoAtual();
    if (id === 'raio') { log(`Um raio atinge ${esc(alvo.nome)}!`, 'good'); danoEm(alvo, 6, { magia: true }); }
    if (id === 'gelo') { log(`Uma lança de gelo atinge ${esc(alvo.nome)}!`, 'good'); danoEm(alvo, 4, { magia: true }); if (alvo.pv > 0) alvo.congelado = true; }
  }
  posAcao();
}

function teleportar(id) {
  const seg = D().segs[id];
  if (!seg || !seg.visitado) return;
  const f = UI.tele, h = H();
  if (f.tipo === 'magia') h.magias[f.i].usada = true; else h.mochila = h.mochila.filter(i => i.uid !== f.uid);
  UI.mode = null; UI.tele = null;
  if (S.combat) { cur().alerta = true; S.combat = null; log('Você some numa nuvem de sombra, fugindo do combate.', 'good'); }
  else log('Você atravessa as sombras.', 'good');
  entrar(seg, true, null);
}

function usarItem(iuid) {
  const h = H();
  const it = h.mochila.find(i => i.uid === iuid);
  if (!it) return;
  const tirar = () => { h.mochila = h.mochila.filter(i => i.uid !== iuid); };
  if (it.tipo === 'arma') { tirar(); h.mochila.push(h.arma); h.arma = it; log(`Você empunha <b>${esc(it.nome)}</b>.`); if (S.combat) posAcao(); return; }
  if (it.tipo === 'armadura') { tirar(); if (h.armadura[it.slot]) h.mochila.push(h.armadura[it.slot]); h.armadura[it.slot] = it; log(`Você veste <b>${esc(it.nome)}</b>.`); if (S.combat) posAcao(); return; }
  if (it.tipo === 'pocao') { tirar(); const n = curar(h.maxPv); log(`Elixir Vital: +${n} PV.`, 'good'); if (S.combat) posAcao(); return; }
  if (it.tipo === 'pergaminho') { lancar(it.magia, { tipo: 'item', uid: it.uid }); return; }
  if (it.ef === 'furia' && S.combat) { tirar(); S.combat.furia = true; log('Tônico de Fúria: +2 de dano neste combate!', 'good'); posAcao(); return; }
  if (it.ef === 'bomba' && S.combat) { tirar(); log('A bomba de piche explode!', 'good'); vivos(cur()).forEach(m => danoEm(m, 5, { magia: true })); posAcao(); return; }
  if (it.ef === 'sino' && S.combat) {
    tirar();
    const gob = vivos(cur()).filter(m => /goblin|kobold/i.test(m.nome) && !m.chefe);
    gob.forEach(m => { m.pv = 0; m.morto = true; });
    log(gob.length ? `O sino toca e ${gob.length} criatura${gob.length > 1 ? 's fogem' : ' foge'} em pânico!` : 'O sino toca. Ninguém aqui se importa.');
    posAcao(); return;
  }
}
function largar(iuid) {
  const h = H(), it = h.mochila.find(i => i.uid === iuid);
  if (!it) return;
  h.mochila = h.mochila.filter(i => i.uid !== iuid);
  if (cur()) cur().chao.push(it);
  log(`Você larga ${esc(it.nome)}.`);
}
function despir(slot) {
  const h = H(), a = h.armadura[slot];
  if (!a) return;
  if (h.mochila.length >= 10) { log('A mochila está cheia.'); return; }
  delete h.armadura[slot]; h.mochila.push(a);
}
function valorVenda(it) {
  let v = it.tipo === 'joia' ? it.valor : it.magico ? 3 : 1;
  if (H().origem === 'corvo') v += 1;
  return v;
}

/* ---------- ações no segmento ---------- */
function abrirBau(i) {
  const seg = cur(), h = H();
  const b = seg.baus[i];
  if (!b || b.aberto) return;
  b.aberto = true;
  let r = rolar('Baú');
  let barulho = false;
  while (r === 1) { log('O baú tinha uma armadilha!', 'bad'); barulho = efeitoArmadilha() || barulho; if (S.dead) return; r = rolar('Baú'); }
  if (h.oficio === 'reliquias' && r < 6) r++;
  const tab = { 2: [0, 0], 3: ['1d6', 0], 4: ['2d6', 1], 5: ['3d6', 1], 6: ['3d6', 2] }[r];
  if (!tab[0]) log('O baú está vazio. Só poeira.');
  else {
    const m = dado(tab[0], 'Moedas'); h.moedas += m;
    log(`O baú tem <b>${m} moedas</b>${tab[1] ? ' e mais...' : '.'}`, 'good');
    for (let k = 0; k < tab[1]; k++) addItem(tesouro());
  }
  if (barulho && S.hidden && vivos(seg).length) { log('O barulho denunciou você!', 'bad'); iniciarCombate(true); }
}

function procurar() {
  const seg = cur(), h = H();
  if (!seg.secreta || seg.buscado) return;
  seg.buscado = true;
  if (h.oficio === 'explorador') log('Você conhece os truques dos construtores de masmorras.');
  else { gastarTocha('procurando passagens'); if (S.dead || S.pos === 'town') return; }
  const r = rolar('Passagem secreta');
  if (r === 1) { log('Você aperta a pedra errada...', 'bad'); const b = efeitoArmadilha(); if (b && S.hidden && vivos(seg).length) iniciarCombate(true); return; }
  if (r <= 4) { log('Nenhuma passagem secreta aqui.'); return; }
  if (r === 5) { seg.baus.push({ aberto: false }); log('Uma pedra solta esconde um <b>baú</b>!', 'good'); return; }
  const n = colocarPortas(seg, 1, null, true);
  log(n ? 'Uma parede gira e revela uma <b>porta secreta</b>!' : 'Você sente uma corrente de ar, mas a passagem está soterrada.', n ? 'good' : '');
}

function pegar(iuid) {
  const seg = cur();
  const it = seg.chao.find(i => i.uid === iuid);
  if (!it || H().mochila.length >= 10) { if (it) log('A mochila está cheia.'); return; }
  seg.chao = seg.chao.filter(i => i.uid !== iuid);
  addItem(it);
}
function pegarTudo() {
  const seg = cur(), h = H();
  if (seg.moedas) { h.moedas += seg.moedas; log(`Você recolhe <b>${seg.moedas} moedas</b>.`, 'good'); seg.moedas = 0; }
  if (seg.tocha) { const add = Math.min(seg.tocha, h.maxTochas - h.tochas); h.tochas += add; seg.tocha = 0; log(add ? 'Você pega uma vela grossa: +1 tocha.' : 'Suas mãos já estão cheias de tochas.', 'good'); }
  for (const it of [...seg.chao]) { if (h.mochila.length >= 10) { log('A mochila encheu.'); break; } seg.chao = seg.chao.filter(i => i !== it); addItem(it); }
}
function beber() {
  const seg = cur(); if (!seg.fonte) return;
  seg.fonte = false;
  const n = curar(rolar('Fonte'));
  log(`A água é amarga, mas restaura ${n} PV.`, 'good');
}
function recuperarCorpo() {
  const d = D(), c = d.corpo, h = H();
  if (!c || c.seg !== S.pos) return;
  h.moedas += c.moedas;
  if (c.chave) d.chave = true;
  log(`Você encontra a mochila de <b>${esc(c.nome)}</b>: ${c.moedas} moedas${c.chave ? ' e a chave' : ''}.`, 'good');
  c.itens.forEach(it => addItem(it));
  d.corpo = null;
}

/* ---------- cidade ---------- */
function comprarTocha(n) {
  const h = H();
  const q = Math.min(n, h.maxTochas - h.tochas, h.moedas);
  if (q <= 0) return;
  h.tochas += q; h.moedas -= q;
  log(`Você compra ${q} tocha${q > 1 ? 's' : ''}.`);
}
function templo() {
  const h = H(); if (h.moedas < 2) return;
  h.moedas -= 2; h.pv = h.maxPv; h.magias.forEach(m => m.usada = false);
  log('As sacerdotisas cuidam das suas feridas e renovam suas magias.', 'good');
}
function ferreiro() {
  const h = H();
  const pecas = Object.values(h.armadura).filter(a => a.pv < a.maxPv);
  const q = Math.min(pecas.length, h.moedas);
  for (let i = 0; i < q; i++) { pecas[i].pv = pecas[i].maxPv; h.moedas--; }
  if (q) log(`O ferreiro martela ${q} peça${q > 1 ? 's' : ''} de volta ao lugar.`);
}
function vender(iuid) {
  const h = H(), it = h.mochila.find(i => i.uid === iuid);
  if (!it) return;
  const v = valorVenda(it);
  h.mochila = h.mochila.filter(i => i.uid !== iuid);
  h.moedas += v;
  log(`Vendeu ${esc(it.nome)} por ${v} moeda${v > 1 ? 's' : ''}.`);
}
function entrarMasmorra() {
  const h = H();
  if (h.tochas + (lanterna() ? 1 : 0) < 2) { log('Você precisa de pelo menos 2 tochas para descer.'); return; }
  const ent = Object.values(D().segs).find(s => s.kind === 'entrance');
  S.pos = ent.id; S.prev = null;
  log(`Você acende uma tocha e entra n${D().nome.startsWith('A ') ? 'a' : 'o'} ${esc(D().nome.slice(2))}.`, 'big');
  gastarTocha('entrar na masmorra');
  if (!S.dead) entrar(ent, true, null);
}

/* ---------- jogo novo / salvar ---------- */
function estadoNovo() {
  return { uid: 1000, hero: null, dungeon: null, pos: 'town', prev: null, combat: null, pending: null, hidden: false, dead: null, log: [], stats: { salas: 0, monstros: 0 }, screen: 'title', draft: null };
}
function salvar() { if (!S.hero) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(SAVE_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }

/* ---------- ações (UI) ---------- */
const A = {
  novoJogo() { S = estadoNovo(); S.screen = 'create'; A.rolarHeroi(); },
  continuar() {
    const s = carregar(); if (!s) return;
    S = s; UI.drawnDungeon = null; UI.auto = true; UI.modal = null;
    if (S.hero && S.dungeon) S.screen = 'game'; else { S.screen = 'create'; A.rolarHeroi(); }
  },
  rolarHeroi() { UI.rolls = []; S.draft = criarHeroi($('#nome')?.value?.trim() || pick(NOMES)); S.draftRolls = UI.rolls.slice(); },
  comecar() {
    const nome = ($('#nome')?.value || '').trim() || S.draft.nome;
    S.hero = S.draft; S.hero.nome = nome; S.draft = null; S.screen = 'game'; S.dead = null;
    S.stats = { salas: 0, monstros: 0 };
    log(`<b>${esc(nome)}</b>, ${esc(S.hero.origemNome)} ${esc(S.hero.oficioNome.toLowerCase())}, chega à cidade.`, 'big');
    if (!S.dungeon) novaMasmorra();
    else { S.pos = 'town'; Object.values(D().segs).forEach(s => { if (s.kind === 'room') s.reabastecer = true; }); log(`Dizem que ${esc(D().nome)} ainda guarda o corpo de alguém.`); }
  },
  outroHeroi() { S.screen = 'create'; A.rolarHeroi(); },
  outraMasmorraMorto() { S.dungeon = null; S.screen = 'create'; A.rolarHeroi(); },
  novaMasmorra() { UI.modal = null; novaMasmorra(); UI.auto = true; },
  entrarMasmorra, comprarTocha: n => comprarTocha(+n), templo, ferreiro, vender: id => vender(+id),
  porta: arg => { const [id, modo] = String(arg).split(':'); portaAcao(+id, modo); },
  desarmar() { resolverArmadilha(true); }, arriscar() { resolverArmadilha(false); },
  atacarPrimeiro() { iniciarCombate(false); },
  esgueirar,
  voltar() { if (S.prev) { const p = S.prev; S.pending = null; entrar(D().segs[p], true, null); } },
  atacar: id => atacar(+id), alvo: id => { const v = vivos(cur()); UI.target = Math.max(0, v.findIndex(m => m.uid === +id)); },
  recuar, magia: i => { const m = H().magias[+i]; if (m && !m.usada) lancar(m.id, { tipo: 'magia', i: +i }); },
  usar: id => usarItem(+id), largar: id => largar(+id), despir,
  bau: i => abrirBau(+i), procurar, pegar: id => pegar(+id), pegarTudo, beber, corpo: recuperarCorpo,
  surpresa() { iniciarCombate(false); },
  cidade() { if (podeSair()) irCidade(); },
  cancelarTele() { UI.mode = null; UI.tele = null; },
  centralizar() { UI.auto = true; },
  zoom: f => { zoomCam(+f); },
  regras() { UI.modal = 'regras'; }, fecharModal() { UI.modal = null; if (D()) D().celebrated = true; },
  menu() { UI.modal = 'menu'; }, sair() { UI.modal = null; S.screen = 'title'; },
};

function resolverArmadilha(desarmar) {
  const p = S.pending; if (!p || p.type !== 'trap') return;
  S.pending = null;
  let disparou = false;
  if (desarmar) { log('Você desarma o mecanismo com cuidado.', 'good'); gastarTocha('desarmar armadilha'); }
  else disparou = efeitoArmadilha();
  if (S.dead || S.pos === 'town') return;
  if (p.ctx.kind === 'porta') atravessar(D().portas[p.ctx.porta], !disparou);
  else { const seg = D().segs[p.ctx.seg]; seg.armadilha = false; encontro(seg, p.ctx.quiet && !disparou); }
}

function esgueirar() {
  const seg = cur(), h = H();
  const v = vivos(seg);
  if (v.some(m => m.chefe)) return;
  const n = h.origem === 'peleve' ? 1 : v.length;
  let falhas = 0;
  for (let i = 0; i < n; i++) if (rolar('Esgueirar') === 1) falhas++;
  let ign = (h.origem === 'sombrio' ? 1 : 0) + (Object.values(h.armadura).some(a => a.sombra) ? 1 : 0);
  if (falhas && ign) { log('Quase... mas você se recompõe nas sombras.'); falhas = Math.max(0, falhas - ign); }
  S.pending = null;
  if (falhas) { log('Um deles te vê!', 'bad'); seg.alerta = true; iniciarCombate(true); }
  else { S.hidden = true; log('Você desliza pelas sombras sem ser notado.', 'good'); }
}

function act(nome, arg) {
  if (!A[nome]) return;
  UI.rolls = [];
  A[nome](arg);
  if (S && S.screen === 'game' && S.hero && !S.dead) checarCelebracao();
  if (S) salvar();
  render();
}
function checarCelebracao() {
  const d = D();
  if (d && d.bossDefeated && !d.celebrated && S.pos === 'town') UI.modal = 'vitoria';
}

/* ================= RENDER ================= */
const icon = (id, x, y, s = 1, cls = '') => `<use href="#i-${id}" x="${x}" y="${y}" width="${22 * s}" height="${22 * s}" class="${cls}"/>`;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function roughRect(x, y, w, h, seed, j = 1.3) {
  const r = mulberry(seed);
  const pts = [];
  const lado = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1), k = Math.max(1, Math.round(len / (C * 0.7)));
    const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    for (let i = 0; i < k; i++) {
      const t = i / k, o = i === 0 ? (r() - .5) * j * .6 : (r() - .5) * j * 2;
      pts.push(`${(x1 + (x2 - x1) * t + nx * o).toFixed(1)},${(y1 + (y2 - y1) * t + ny * o).toFixed(1)}`);
    }
  };
  lado(x, y, x + w, y); lado(x + w, y, x + w, y + h); lado(x + w, y + h, x, y + h); lado(x, y + h, x, y);
  return 'M' + pts.join(' L') + ' Z';
}

function desenharSegEstatico(seg) {
  const fresh = UI.fresh.has(seg.id) ? ' fresh' : '';
  const X = seg.x * C, Y = seg.y * C, W = seg.w * C, Hh = seg.h * C;
  const m = C * 0.42;
  $('#l-hatch').insertAdjacentHTML('beforeend', `<rect class="hatchr${fresh}" x="${X - m}" y="${Y - m}" width="${W + 2 * m}" height="${Hh + 2 * m}" rx="7"/>`);
  $('#l-floor').insertAdjacentHTML('beforeend', `<rect class="floor nv${Math.min(seg.nivel, 3)}${seg.kind === 'final' ? ' final' : ''}${fresh}" data-seg="${seg.id}" x="${X}" y="${Y}" width="${W}" height="${Hh}"/>`);
  let det = '';
  if (seg.kind === 'stairs' || seg.stairs) {
    const [dx, dy] = DIRS[seg.dir];
    const passos = (dx ? seg.w : seg.h) * 2;
    for (let i = 1; i < passos; i++) {
      const t = i / passos;
      if (dx) { const lx = dx > 0 ? X + W * t : X + W * (1 - t); det += `<line x1="${lx}" y1="${Y + 3}" x2="${lx}" y2="${Y + Hh - 3}"/>`; }
      else { const ly = dy > 0 ? Y + Hh * t : Y + Hh * (1 - t); det += `<line x1="${X + 3}" y1="${ly}" x2="${X + W - 3}" y2="${ly}"/>`; }
    }
  }
  if (seg.pilares) {
    for (let i = 1; i < seg.w; i += 2) for (let j = 1; j < seg.h; j += 2) {
      if (i >= seg.w - 0 || j >= seg.h - 0) continue;
      det += `<circle class="pilar" cx="${X + i * C}" cy="${Y + j * C}" r="${C * 0.2}"/>`;
    }
  }
  const walls = `<path class="wall" pathLength="1" d="${roughRect(X, Y, W, Hh, seg.id * 97 + 3)}"/><path class="wall2" d="${roughRect(X, Y, W, Hh, seg.id * 131 + 7, 2)}"/>`;
  const dupla = seg.kind === 'final' ? `<path class="wall" pathLength="1" d="${roughRect(X - 4, Y - 4, W + 8, Hh + 8, seg.id * 7 + 1)}"/>` : '';
  const label = `<text class="seglabel" x="${X + 4}" y="${Y + 12}">${seg.kind === 'entrance' ? 'E' : seg.id}</text>`;
  $('#l-walls').insertAdjacentHTML('beforeend', `<g class="segw${fresh}">${dupla}${walls}<g class="det">${det}</g>${label}</g>`);
  if (seg.kind === 'entrance') {
    $('#l-walls').insertAdjacentHTML('beforeend', `<g class="saida"><path d="M${X + W / 2} ${Y - 6} l0 -26 m-7 8 l7 -8 l7 8"/><text x="${X + W / 2}" y="${Y - 38}" text-anchor="middle">saída</text></g>`);
  }
  if (fresh) setTimeout(() => UI.fresh.delete(seg.id), 50);
}

function geoPorta(p) {
  const [dx, dy] = DIRS[p.dir];
  let x1, y1, x2, y2;
  if (dx === 1) { x1 = x2 = (p.x + 1) * C; y1 = p.y * C; y2 = y1 + C; }
  if (dx === -1) { x1 = x2 = p.x * C; y1 = p.y * C; y2 = y1 + C; }
  if (dy === 1) { y1 = y2 = (p.y + 1) * C; x1 = p.x * C; x2 = x1 + C; }
  if (dy === -1) { y1 = y2 = p.y * C; x1 = p.x * C; x2 = x1 + C; }
  return { mx: (x1 + x2) / 2, my: (y1 + y2) / 2, horiz: dy !== 0 };
}

function desenharPortas() {
  const d = D();
  let s = '';
  const aqui = S.pos !== 'town' && cur();
  const ativa = aqui && !S.combat && !S.pending && !S.dead;
  for (const p of Object.values(d.portas)) {
    const g = geoPorta(p);
    const a = g.horiz ? C * 0.62 : C * 0.26, b = g.horiz ? C * 0.26 : C * 0.62;
    const ea = g.horiz ? C * 0.74 : C * 0.5, eb = g.horiz ? C * 0.5 : C * 0.74;
    const minha = ativa && (p.seg === S.pos || p.to === S.pos);
    let inner = '';
    const erase = `<rect class="erase" x="${g.mx - ea / 2}" y="${g.my - eb / 2}" width="${ea}" height="${eb}"/>`;
    if (p.estado === 'aberta') inner = erase + (g.horiz ? `<path class="leaf" d="M${g.mx - a / 2} ${g.my} l${a * 0.35} ${-a * 0.45}"/>` : `<path class="leaf" d="M${g.mx} ${g.my - b / 2} l${b * 0.45} ${b * 0.35}"/>`);
    else if (p.estado === 'quebrada') inner = erase + `<path class="broken" d="M${g.mx - 6} ${g.my - 5} l4 4 l-3 3 l5 2 M${g.mx + 6} ${g.my + 5} l-4 -3 l3 -4"/>`;
    else if (p.estado === 'bloqueada') inner = erase + `<path class="rubble" d="M${g.mx - 7} ${g.my - 7} L${g.mx + 7} ${g.my + 7} M${g.mx + 7} ${g.my - 7} L${g.mx - 7} ${g.my + 7}"/>`;
    else {
      const cls = p.estado === 'trancada' ? 'door locked' : 'door';
      inner = `<rect class="${cls}${p.secreta ? ' secret' : ''}" x="${g.mx - a / 2}" y="${g.my - b / 2}" width="${a}" height="${b}" rx="1.5"/>`;
      if (p.estado === 'trancada') inner += `<circle class="keyhole" cx="${g.mx}" cy="${g.my}" r="2"/>`;
      if (p.secreta) inner += `<text class="sec" x="${g.mx}" y="${g.my + (g.horiz ? -9 : 4)}" text-anchor="middle">S</text>`;
    }
    const pulse = minha && p.estado !== 'bloqueada' ? `<circle class="pulse" cx="${g.mx}" cy="${g.my}" r="${C * 0.45}"/>` : '';
    s += `<g class="porta${minha ? ' minha' : ''}" data-door="${p.id}"><rect class="hit" x="${g.mx - C * 0.5}" y="${g.my - C * 0.5}" width="${C}" height="${C}"/>${pulse}${inner}</g>`;
  }
  $('#l-doors').innerHTML = s;
}

function slotsDe(seg) {
  const cx = seg.x + (seg.w - 1) / 2, cy = seg.y + (seg.h - 1) / 2;
  const cells = [];
  for (let i = seg.x; i < seg.x + seg.w; i++) for (let j = seg.y; j < seg.y + seg.h; j++) cells.push([i, j, Math.hypot(i - cx, j - cy) + (i === seg.x && j === seg.y ? 9 : 0)]);
  cells.sort((a, b) => a[2] - b[2]);
  return cells;
}

function desenharMarcas() {
  const d = D();
  let s = '';
  for (const seg of Object.values(d.segs)) {
    const sl = slotsDe(seg);
    let k = 1; // 0 = centro (herói)
    const at = () => { const c = sl[Math.min(k++, sl.length - 1)]; return [c[0] * C + C / 2, c[1] * C + C / 2]; };
    const v = vivos(seg);
    if (v.length) {
      const [x, y] = at();
      const chefe = v.some(m => m.chefe);
      s += `<g class="mk mon${seg.alerta ? ' alert' : ''}">${icon(chefe ? 'crown' : 'skull', x - 11, y - 11)}${v.length > 1 ? `<text x="${x + 10}" y="${y + 12}">${v.length}</text>` : ''}</g>`;
    }
    seg.baus.forEach(b => { const [x, y] = at(); s += `<g class="mk">${icon(b.aberto ? 'chest-open' : 'chest', x - 11, y - 11)}</g>`; });
    if (seg.chao.length || seg.moedas || seg.tocha) { const [x, y] = at(); s += `<g class="mk">${icon('loot', x - 11, y - 11)}</g>`; }
    if (seg.fonte) { const [x, y] = at(); s += `<g class="mk">${icon('drop', x - 11, y - 11)}</g>`; }
    if (d.corpo && d.corpo.seg === seg.id) { const [x, y] = at(); s += `<g class="mk">${icon('grave', x - 11, y - 11)}</g>`; }
    if (seg.armadilha && seg.visitado) { const [x, y] = at(); s += `<g class="mk">${icon('trap', x - 11, y - 11)}</g>`; }
  }
  $('#l-marks').innerHTML = s;
}

function desenharHeroi() {
  const seg = cur();
  const tok = $('#l-hero');
  if (!seg) { tok.innerHTML = ''; return null; }
  const c = slotsDe(seg)[0];
  const x = c[0] * C + C / 2, y = c[1] * C + C / 2;
  tok.innerHTML = `<g class="token${S.hidden ? ' hidden' : ''}" style="transform:translate(${x}px,${y}px)"><circle class="glow" r="${C * 0.9}"/><circle class="body" r="${C * 0.27}"/><path class="flame" d="M0 -16 C5 -10 6 -6 3 -2 C2 -5 0 -6 -1 -8 C-2 -5 -5 -4 -3 -1 C-7 -4 -6 -10 0 -16Z" transform="translate(7 -2) scale(.8)"/></g>`;
  return [x, y];
}

function limites() {
  const segs = Object.values(D().segs);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  segs.forEach(s => { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y - 2); x1 = Math.max(x1, s.x + s.w); y1 = Math.max(y1, s.y + s.h); });
  return { x0, y0, x1, y1 };
}
function camAuto() {
  const b = limites();
  const svg = $('#map');
  const ar = (svg.clientWidth || 800) / (svg.clientHeight || 600);
  let w = Math.max(b.x1 - b.x0 + 4, 13) * C, h = Math.max(b.y1 - b.y0 + 4, 10) * C;
  if (w / h < ar) w = h * ar; else h = w / ar;
  const cx = (b.x0 + b.x1) / 2 * C, cy = (b.y0 + b.y1) / 2 * C;
  UI.cam = { x: cx - w / 2, y: cy - h / 2, w, h };
}
function aplicarCam() {
  const c = UI.cam;
  $('#map').setAttribute('viewBox', `${c.x} ${c.y} ${c.w} ${c.h}`);
  const bg = $('#paper');
  bg.setAttribute('x', c.x - 2000); bg.setAttribute('y', c.y - 2000); bg.setAttribute('width', c.w + 4000); bg.setAttribute('height', c.h + 4000);
}
function zoomCam(f, px, py) {
  if (!UI.cam) return;
  const c = UI.cam;
  const nw = Math.min(Math.max(c.w * f, 8 * C), 120 * C), k = nw / c.w;
  const ax = px ?? c.x + c.w / 2, ay = py ?? c.y + c.h / 2;
  UI.cam = { x: ax - (ax - c.x) * k, y: ay - (ay - c.y) * k, w: c.w * k, h: c.h * k };
  UI.auto = false;
  aplicarCam();
}

function renderMapa() {
  const d = D();
  if (!d) return;
  if (UI.drawnDungeon !== d.id) {
    ['#l-hatch', '#l-floor', '#l-walls'].forEach(s => $(s).innerHTML = '');
    UI.drawn = new Set(); UI.drawnDungeon = d.id;
    if (!UI.freshAll) UI.fresh.clear();
  }
  for (const seg of Object.values(d.segs)) if (!UI.drawn.has(seg.id)) { desenharSegEstatico(seg); UI.drawn.add(seg.id); }
  document.querySelectorAll('#l-floor .floor').forEach(f => {
    f.classList.toggle('here', +f.dataset.seg === S.pos);
    f.classList.toggle('tele', UI.mode === 'tele' && d.segs[f.dataset.seg].visitado);
  });
  desenharPortas();
  desenharMarcas();
  const hp = desenharHeroi();
  if (UI.auto || !UI.cam) camAuto();
  aplicarCam();
  const dark = $('#dark'), g = $('#lightGrad');
  const h = H();
  const luz = h ? h.tochas + (lanterna() ? 3 : 0) : 10;
  if (hp && !S.dead) {
    g.setAttribute('cx', hp[0]); g.setAttribute('cy', hp[1]); g.setAttribute('r', (3.5 + luz * 0.9) * C);
    dark.style.display = '';
    const c = UI.cam; dark.setAttribute('x', c.x - 50); dark.setAttribute('y', c.y - 50); dark.setAttribute('width', c.w + 100); dark.setAttribute('height', c.h + 100);
  } else dark.style.display = 'none';
  $('#mapwrap').classList.toggle('away', S.pos === 'town' || !!S.dead);
  $('#mapwrap').classList.toggle('tele', UI.mode === 'tele');
}

function dieFace(v, faces) {
  return `<span class="die${faces !== 6 ? ' d' + faces : ''}">${v}</span>`;
}
function renderBandeja() {
  const t = $('#tray');
  if (!UI.rolls.length) { t.classList.remove('show'); return; }
  t.innerHTML = UI.rolls.slice(-4).map((r, i) => `<div class="roll" style="animation-delay:${i * 90}ms"><span class="rl">${esc(r.label)}</span>${r.vals.map(v => dieFace(v, r.faces)).join('')}${r.vals.length > 1 ? `<b>= ${r.tot}</b>` : ''}</div>`).join('');
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

function pvBar(pv, max, cls = '') {
  const p = Math.max(0, Math.min(100, pv / max * 100));
  return `<div class="bar ${cls}"><i style="width:${p}%"></i><span>${pv}/${max}</span></div>`;
}

function itemLinha(it, ctx) {
  const tipo = it.tipo === 'arma' ? `1d6${it.mod ? (it.mod > 0 ? '+' : '') + it.mod : ''}` : it.tipo === 'armadura' ? `${SLOTS[it.slot]} · ${it.pv}/${it.maxPv}` : it.ef === 'lanterna' ? `${it.cargas} cargas` : '';
  let btns = '';
  if (ctx === 'town') btns = `<button class="mini" data-act="vender" data-arg="${it.uid}">Vender · ${valorVenda(it)}</button>`;
  else if (ctx === 'equip') btns = '';
  else if (ctx === 'chao') btns = `<button class="mini" data-act="pegar" data-arg="${it.uid}">Pegar</button>`;
  else {
    const bloqueado = S.dead || S.pending || UI.mode;
    const uso = it.tipo === 'arma' ? 'Empunhar' : it.tipo === 'armadura' ? 'Vestir' : it.tipo === 'pocao' ? 'Beber' : it.tipo === 'pergaminho' ? 'Ler' : (['furia', 'bomba', 'sino'].includes(it.ef) && S.combat) ? 'Usar' : '';
    if (uso && !bloqueado) btns += `<button class="mini" data-act="usar" data-arg="${it.uid}">${uso}</button>`;
    if (!S.combat && !bloqueado && cur()) btns += `<button class="mini ghost" data-act="largar" data-arg="${it.uid}" title="Largar">×</button>`;
  }
  return `<li class="item${it.magico ? ' magic' : ''}"><div><b>${esc(it.nome)}</b>${tipo ? `<small>${tipo}</small>` : ''}${it.desc ? `<em>${esc(it.desc)}</em>` : ''}</div><div class="btns">${btns}</div></li>`;
}

function renderFicha() {
  const h = H(), el = $('#sheet');
  if (!h) { el.innerHTML = ''; return; }
  const town = S.pos === 'town' && !S.dead;
  const tochas = Array.from({ length: h.maxTochas }, (_, i) => `<i class="t${i < h.tochas ? ' on' : ''}"></i>`).join('');
  const lan = lanterna();
  const arm = Object.keys(SLOTS).map(k => {
    const a = h.armadura[k];
    return a ? `<li class="arm"><span>${SLOTS[k]}</span><b>${esc(a.nome)}</b>${pvBar(a.pv, a.maxPv, 'thin steel')}${!S.combat && !S.dead ? `<button class="mini ghost" data-act="despir" data-arg="${k}" title="Tirar">×</button>` : ''}</li>` : '';
  }).join('');
  const podeMagia = !S.dead && !S.pending && !UI.mode;
  const mags = h.magias.map((m, i) => {
    const mg = MAGIA_POR_ID[m.id];
    const usavel = podeMagia && !m.usada && m.id !== 'chave' && (S.combat || ['balsamo', 'passo'].includes(m.id)) && (S.pos !== 'town' || m.id === 'balsamo');
    return `<li class="mag${m.usada ? ' used' : ''}"><div><b>${mg.nome}</b><em>${mg.desc}</em></div>${usavel ? `<button class="mini" data-act="magia" data-arg="${i}">Lançar</button>` : m.usada ? '<small>gasta</small>' : ''}</li>`;
  }).join('');
  el.innerHTML = `
    <header class="who"><h2>${esc(h.nome)}</h2><p>${esc(h.origemNome)} · ${esc(h.oficioNome)}</p></header>
    <div class="stat"><label>Vida</label>${pvBar(h.pv, h.maxPv, h.pv <= h.maxPv / 3 ? 'low' : '')}</div>
    <div class="stat"><label>Tochas</label><div class="torches${h.tochas <= 2 ? ' warn' : ''}">${tochas}</div>${lan ? `<small class="lan">Lanterna: ${lan.cargas}</small>` : ''}</div>
    <div class="row2"><div class="stat"><label>Moedas</label><b class="big">${h.moedas}</b></div><div class="stat"><label>Chave</label><b class="big">${D() && D().chave ? 'sim' : '—'}</b></div></div>
    <section><h3>Arma</h3><ul class="list">${itemLinha(h.arma, 'equip')}</ul></section>
    ${arm ? `<section><h3>Armadura</h3><ul class="list">${arm}</ul></section>` : ''}
    ${mags ? `<section><h3>Magias</h3><ul class="list">${mags}</ul></section>` : ''}
    <section><h3>Mochila <small>${h.mochila.length}/10</small></h3><ul class="list">${h.mochila.map(it => itemLinha(it, town ? 'town' : 'bag')).join('') || '<li class="empty">Vazia.</li>'}</ul></section>
    <section class="perks"><h3>Vantagens</h3><p><b>${esc(h.origemNome)}:</b> ${esc(h.origemDesc)}</p><p><b>${esc(h.oficioNome)}:</b> ${esc(h.oficioDesc)}</p></section>`;
}

function btn(act, label, arg = '', cls = '', dis = false, title = '') {
  return `<button class="act ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${arg}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`;
}

function renderCena() {
  const el = $('#scene'), d = D(), h = H();
  if (!d || !h) { el.innerHTML = ''; return; }
  $('#dname').textContent = d.nome;
  const seg = cur();
  $('#dlevel').textContent = seg ? (seg.kind === 'final' ? 'Nível 3 · câmara final' : `Nível ${seg.nivel}`) : 'Cidade';

  if (S.dead) { el.innerHTML = `<h2>Fim da linha</h2><p>${esc(S.dead.causa)}</p>`; return; }

  if (S.pos === 'town') {
    const ch = FAMILIAS[d.fam].chefes[d.chefe];
    const danif = Object.values(h.armadura).filter(a => a.pv < a.maxPv).length;
    el.innerHTML = `
      <h2>A cidade</h2>
      <div class="card dungeon"><small>Masmorra</small><b>${esc(d.nome)}</b><p>${esc(d.desc)}</p>
        <p class="boss">Chefe: <b>${esc(ch.nome)}</b> · ${ch.pv} PV · dano ${ch.dano}${ch.tr.length ? ' · ' + ch.tr.map(t => TRACOS[t][0]).join(', ') : ''}</p>
        ${d.bossDefeated ? '<p class="won">Masmorra conquistada.</p>' : ''}</div>
      <div class="acts">
        ${btn('entrarMasmorra', d.bossDefeated ? 'Voltar à masmorra' : 'Entrar na masmorra', '', 'primary', h.tochas < 2, 'Gasta 1 tocha')}
        ${btn('comprarTocha', 'Comprar tocha · 1 moeda', 1, '', h.moedas < 1 || h.tochas >= h.maxTochas)}
        ${btn('comprarTocha', 'Encher tochas', 99, '', h.moedas < 1 || h.tochas >= h.maxTochas)}
        ${btn('templo', 'Templo: curar e renovar magias · 2', '', '', h.moedas < 2 || (h.pv === h.maxPv && !h.magias.some(m => m.usada)))}
        ${btn('ferreiro', `Ferreiro: reparar armadura · ${danif || 1}`, '', '', !danif || h.moedas < 1)}
        ${btn('novaMasmorra', d.bossDefeated ? 'Procurar nova masmorra' : 'Abandonar e procurar outra', '', 'ghost')}
      </div>
      <p class="hint">Venda itens pela mochila, na ficha ao lado.</p>`;
    return;
  }

  const v = vivos(seg);
  let html = `<h2>${esc(seg.kind === 'entrance' ? 'Entrada' : seg.nome)} <small>#${seg.kind === 'entrance' ? 'E' : seg.id}</small></h2>`;
  if (seg.conteudo) html += `<p class="desc">${esc(seg.conteudo)}</p>`;

  if (UI.mode === 'tele') {
    el.innerHTML = html + `<div class="card alert">Clique num lugar já visitado do mapa para onde as sombras devem te levar.</div><div class="acts">${btn('cancelarTele', 'Cancelar', '', 'ghost')}</div>`;
    return;
  }

  if (S.pending && S.pending.type === 'trap') {
    html += `<div class="card alert"><b>Armadilha?</b><p>Você pode gastar uma tocha para desarmar com calma, ou arriscar.</p></div><div class="acts">${btn('desarmar', 'Desarmar · 1 tocha', '', 'primary')}${btn('arriscar', 'Arriscar')}</div>`;
    el.innerHTML = html; return;
  }

  if (S.combat || (S.pending && S.pending.type === 'encontro') || S.hidden) {
    const alvo = alvoAtual();
    html += `<ul class="foes">${v.map(m => `
      <li class="foe${S.combat && alvo === m ? ' target' : ''}${m.chefe ? ' boss' : ''}" ${S.combat ? `data-act="alvo" data-arg="${m.uid}"` : ''}>
        <div class="fh">${m.chefe ? '<span class="crown">♛</span>' : ''}<b>${esc(m.nome)}</b><small>dano ${m.dano}${m.congelado ? ' · congelado' : ''}</small></div>
        ${pvBar(m.pv, m.maxPv, 'red')}
        ${m.tr.filter(t => t !== 'chefe').length ? `<div class="traits">${m.tr.filter(t => t !== 'chefe').map(t => `<span title="${esc(TRACOS[t][1])}">${TRACOS[t][0]}</span>`).join('')}</div>` : ''}
        ${S.combat ? `<button class="act hitbtn" data-act="atacar" data-arg="${m.uid}">Atacar · 1d6${bonusDano(m) >= 0 ? '+' : ''}${bonusDano(m)}</button>` : ''}
      </li>`).join('')}</ul>`;
    if (S.combat) {
      const c = S.combat;
      html += `<p class="hint">Rodada ${c.rodada}${c.veneno ? ' · <b class="poison">envenenado</b>' : ''}${c.furia ? ' · fúria' : ''}. Magias e itens estão na ficha.</p><div class="acts">${btn('recuar', 'Recuar (eles te golpeiam)', '', 'ghost', !S.prev)}</div>`;
      el.innerHTML = html; return;
    }
    if (S.pending) {
      const chefe = v.some(m => m.chefe);
      html += `<div class="acts">${btn('atacarPrimeiro', 'Atacar primeiro', '', 'primary')}${btn('esgueirar', `Esgueirar-se · ${H().origem === 'peleve' ? '1 dado' : v.length + ' dado' + (v.length > 1 ? 's' : '')}`, '', '', chefe, chefe ? 'Impossível na frente do chefe' : 'Cada dado que tirar 1 te denuncia')}${btn('voltar', 'Voltar por onde veio', '', 'ghost', !S.prev)}</div>`;
      el.innerHTML = html; return;
    }
    html += `<div class="card"><b>Escondido.</b> Eles ainda não te viram. Você pode abrir portas e baús, mas barulho te denuncia.</div><div class="acts">${btn('surpresa', 'Atacar de surpresa', '', 'primary')}</div>`;
  }

  // exploração
  const acts = [];
  const portas = seg.portas.map(id => d.portas[id]);
  const portaHtml = portas.map(p => {
    const l = ladoDaPorta(p, seg.id);
    const nome = `Porta ${DIR_NOME[l.dir]}${p.secreta ? ' (secreta)' : ''}`;
    const destino = p.to ? (p.to === seg.id ? p.seg : p.to) : null;
    const nd = destino ? d.segs[destino] : null;
    let b = '';
    if (p.estado === 'bloqueada') b = '<small>desabada</small>';
    else if (destino && (p.estado === 'aberta' || p.estado === 'quebrada')) b = btn('porta', `Ir para ${nd.kind === 'entrance' ? 'a entrada' : '#' + nd.id}`, p.id, 'mini2');
    else if (p.estado === 'trancada') {
      const temChave = d.chave || h.mochila.some(i => i.ef === 'gazua');
      const temMagia = h.magias.some(m => m.id === 'chave' && !m.usada);
      b = (temChave ? btn('porta', 'Chave', `${p.id}:chave`, 'mini2') : '') + (temMagia ? btn('porta', 'Chave Arcana', `${p.id}:magia`, 'mini2') : '') +
        btn('porta', h.oficio === 'ladrao' ? 'Arrombar' : 'Arrombar · 1 tocha', `${p.id}:arrombar`, 'mini2') + btn('porta', 'Derrubar', `${p.id}:quebrar`, 'mini2 ghost', false, 'Sem custo, mas faz barulho');
    } else b = btn('porta', 'Abrir', p.id, 'mini2 primary');
    const st = { nova: 'fechada', fechada: 'fechada', trancada: 'trancada', aberta: 'aberta', quebrada: 'arrombada', bloqueada: '' }[p.estado];
    return `<li><div><b>${nome}</b><small>${st}</small></div><div class="btns">${b}</div></li>`;
  }).join('');
  if (seg.baus.some(b => !b.aberto)) seg.baus.forEach((b, i) => { if (!b.aberto) acts.push(btn('bau', 'Abrir baú', i, 'primary')); });
  if (seg.moedas || seg.tocha || seg.chao.length) acts.push(btn('pegarTudo', `Pegar tudo${seg.moedas ? ` · ${seg.moedas} moedas` : ''}`));
  if (seg.fonte) acts.push(btn('beber', 'Beber da fonte'));
  if (d.corpo && d.corpo.seg === seg.id) acts.push(btn('corpo', `Revirar o corpo de ${esc(d.corpo.nome)}`, '', 'primary'));
  if (seg.secreta && !seg.buscado) acts.push(btn('procurar', h.oficio === 'explorador' ? 'Procurar passagem secreta' : 'Procurar passagem · 1 tocha'));
  if (seg.chefe && d.bossDefeated && !seg.baus.some(b => !b.aberto)) html += `<div class="card won">A câmara é sua. Volte à cidade para celebrar.</div>`;
  html += `<h3>Portas</h3><ul class="doors">${portaHtml || '<li class="empty">Nenhuma porta.</li>'}</ul>`;
  if (seg.chao.length) html += `<h3>No chão</h3><ul class="list">${seg.chao.map(it => itemLinha(it, 'chao')).join('')}</ul>`;
  const sair = podeSair();
  html += `<div class="acts">${acts.join('')}${btn('cidade', 'Voltar à cidade', '', 'ghost', !sair, sair ? 'O caminho até a saída está livre' : 'Há monstros no caminho')}</div>`;
  el.innerHTML = html;
}

function renderLog() {
  $('#log').innerHTML = S.log.slice(0, 40).map((l, i) => `<li class="${l.c}${i === 0 ? ' new' : ''}">${l.h}</li>`).join('');
}

function renderModal() {
  const m = $('#modal');
  let html = '';
  if (S.screen === 'title' && UI.modal !== 'regras') {
    const tem = !!carregar();
    html = `<div class="sheet title">
      <h1 class="logo">Breu</h1>
      <p class="tag">Um dungeon crawl solo à luz de tochas.</p>
      <p class="credito">Inspirado nas regras do <b>NoteQuest</b>, microjogo solo de exploração de masmorra de <b>Tiago Junges</b> (<a href="https://www.coisinhaverde.com.br" target="_blank" rel="noopener">Coisinha Verde</a>). Esta é uma versão própria, com tabelas e nomes diferentes; o NoteQuest original é dele.</p>
      <p>Role um aventureiro fracote, abra porta por porta e veja a masmorra se desenhar no seu caderno. Desça três níveis, derrote o chefe e volte antes que a última tocha se apague.</p>
      <div class="acts center">${tem ? btn('continuar', 'Continuar', '', 'primary') : ''}${btn('novoJogo', 'Novo jogo', '', tem ? '' : 'primary')}${btn('regras', 'Como jogar', '', 'ghost')}</div></div>`;
  } else if (S.screen === 'create' && S.draft) {
    const h = S.draft, r = S.draftRolls || [];
    const face = l => { const x = r.find(q => q.label === l); return x ? x.vals.map(v => dieFace(v, 6)).join('') : ''; };
    html = `<div class="sheet create">
      <h2>Novo aventureiro</h2>
      <label class="field">Nome<input id="nome" maxlength="24" value="${esc(h.nome)}" autocomplete="off"></label>
      <div class="rolls2">
        <div class="pickc"><small>Origem ${face('Origem')}</small><b>${esc(h.origemNome)}</b><p>${esc(h.origemDesc)}</p></div>
        <div class="pickc"><small>Ofício ${face('Ofício')}</small><b>${esc(h.oficioNome)}</b><p>${esc(h.oficioDesc)}</p></div>
      </div>
      <ul class="summary">
        <li><span>Vida</span><b>${h.maxPv} PV</b></li><li><span>Arma</span><b>${esc(h.arma.nome)} · 1d6${h.arma.mod ? (h.arma.mod > 0 ? '+' : '') + h.arma.mod : ''}</b></li>
        <li><span>Tochas</span><b>${h.tochas}</b></li><li><span>Moedas</span><b>${h.moedas}</b></li>
        ${h.magias.length ? `<li class="wide"><span>Magias</span><b>${h.magias.map(m => MAGIA_POR_ID[m.id].nome).join(', ')}</b></li>` : ''}
        ${h.mochila.length || Object.keys(h.armadura).length ? `<li class="wide"><span>Itens</span><b>${[...Object.values(h.armadura), ...h.mochila].map(i => esc(i.nome)).join(', ')}</b></li>` : ''}
      </ul>
      ${S.dungeon ? `<p class="hint">Você seguirá para ${esc(S.dungeon.nome)}, onde seu antecessor caiu.</p>` : ''}
      <div class="acts center">${btn('rolarHeroi', 'Rolar de novo')}${btn('comecar', 'Começar', '', 'primary')}</div></div>`;
  } else if (S.dead && S.screen === 'game') {
    html = `<div class="sheet dead"><h2>${esc(H().nome)} morreu</h2><p>${esc(S.dead.causa)}</p>
      <ul class="summary"><li><span>Lugares explorados</span><b>${S.stats.salas}</b></li><li><span>Monstros vencidos</span><b>${S.stats.monstros}</b></li></ul>
      <p>A mochila ficou para trás. Um novo aventureiro pode encontrá-la nesta mesma masmorra.</p>
      <div class="acts center">${btn('outroHeroi', 'Novo aventureiro, mesma masmorra', '', 'primary')}${btn('outraMasmorraMorto', 'Começar do zero', '', 'ghost')}</div></div>`;
  } else if (UI.modal === 'vitoria') {
    html = `<div class="sheet win"><h2>Vitória!</h2><p>Você voltou vivo d${D().nome.startsWith('A ') ? 'a' : 'o'} ${esc(D().nome.slice(2))}. A taverna inteira já conhece o seu nome.</p>
      <div class="acts center">${btn('novaMasmorra', 'Procurar nova masmorra', '', 'primary')}${btn('fecharModal', 'Ficar na cidade', '', 'ghost')}</div></div>`;
  } else if (UI.modal === 'regras') {
    html = `<div class="sheet rules"><h2>Como jogar</h2>
      <p><b>Tochas são a sua vida.</b> Entrar na masmorra, terminar um combate, arrombar fechaduras, desarmar armadilhas e procurar passagens gastam uma tocha. Se ela acabar lá dentro, a escuridão te devora.</p>
      <p><b>Portas.</b> Clique numa porta da sala onde você está (no mapa ou na lista). Ela pode estar trancada ou ter armadilha. O que há atrás é rolado e desenhado na hora.</p>
      <p><b>Monstros.</b> Se você entrou em silêncio, pode atacar primeiro ou se esgueirar: cada monstro rola um dado, e um 1 te denuncia. Derrubar portas e disparar armadilhas faz barulho.</p>
      <p><b>Combate.</b> Você ataca com 1d6 mais o bônus da arma; todos os monstros vivos revidam ao mesmo tempo. A armadura absorve o dano antes da sua vida.</p>
      <p><b>Descer.</b> Cada escadaria leva a um nível abaixo. No terceiro nível fica a câmara do chefe. Se as portas acabarem antes, o chefe vem até você.</p>
      <p><b>Cidade.</b> Com o caminho até a saída livre, volte para comprar tochas, curar-se no templo e vender itens. Ao voltar, salas antigas podem ter novos moradores.</p>
      <p><b>Mapa.</b> Arraste para mover, use a roda para zoom, clique num lugar visitado para andar até ele.</p>
      <p class="credito">Inspirado nas regras do <b>NoteQuest</b>, microjogo solo de exploração de masmorra de <b>Tiago Junges</b> (<a href="https://www.coisinhaverde.com.br" target="_blank" rel="noopener">Coisinha Verde</a>). Esta é uma versão própria, com tabelas e nomes diferentes; o NoteQuest original é dele.</p>
      <div class="acts center">${btn('fecharModal', 'Entendi', '', 'primary')}</div></div>`;
  } else if (UI.modal === 'menu') {
    html = `<div class="sheet"><h2>Menu</h2><div class="acts center col">${btn('regras', 'Como jogar')}${btn('sair', 'Tela inicial (o jogo fica salvo)')}${btn('novoJogo', 'Novo jogo do zero', '', 'ghost')}${btn('fecharModal', 'Voltar', '', 'primary')}</div></div>`;
  }
  m.innerHTML = html;
  m.classList.toggle('open', !!html);
  if (html && S.screen === 'create') { const n = $('#nome'); if (n && document.activeElement !== n) { /* não roubar foco em celular */ } }
}

function render() {
  if (!S) return;
  const jogando = S.screen === 'game' && S.hero && S.dungeon;
  document.body.classList.toggle('playing', !!jogando);
  if (jogando) {
    renderMapa(); renderFicha(); renderCena(); renderLog(); renderBandeja();
  }
  renderModal();
  if (UI.hit) { document.body.classList.remove('hit'); void document.body.offsetWidth; document.body.classList.add('hit'); UI.hit = false; }
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) {
    if (b.dataset.act === 'rolarHeroi' || b.dataset.act === 'comecar') { /* nome lido do input */ }
    act(b.dataset.act, b.dataset.arg);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (UI.modal === 'regras' || UI.modal === 'menu')) act('fecharModal');
  if (e.key === 'Enter' && e.target.id === 'nome') act('comecar');
});

const svg = document.getElementById('map');
let drag = null;
function svgPt(e) { const r = svg.getBoundingClientRect(), c = UI.cam; return [c.x + (e.clientX - r.left) / r.width * c.w, c.y + (e.clientY - r.top) / r.height * c.h]; }
svg.addEventListener('pointerdown', e => { if (!UI.cam) return; drag = { x: e.clientX, y: e.clientY, cam: { ...UI.cam }, moved: false, id: e.pointerId }; });
svg.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(drag.id); } catch (_) { } }
  const r = svg.getBoundingClientRect();
  const k = Math.max(drag.cam.w / r.width, drag.cam.h / r.height);
  UI.cam = { ...drag.cam, x: drag.cam.x - dx * k, y: drag.cam.y - dy * k };
  UI.auto = false; aplicarCam();
});
svg.addEventListener('pointerup', e => {
  const d = drag; drag = null;
  if (!d || d.moved) return;
  if (!S || S.dead || S.pos === 'town') return;
  const porta = e.target.closest('[data-door]');
  const piso = e.target.closest('[data-seg]');
  if (UI.mode === 'tele') { const id = piso ? +piso.dataset.seg : null; if (id) { UI.rolls = []; teleportar(id); salvar(); render(); } return; }
  if (S.combat || S.pending) return;
  if (porta) {
    const p = D().portas[porta.dataset.door];
    if (p.seg === S.pos || p.to === S.pos) {
      if (p.estado === 'trancada') { log('A porta está trancada: escolha como abrir no painel.'); render(); return; }
      if (vivos(cur()).length && !S.hidden) return;
      act('porta', p.id); return;
    }
    act('viajarPara', p.seg); return;
  }
  if (piso) act('viajarPara', +piso.dataset.seg);
});
svg.addEventListener('wheel', e => { if (!UI.cam) return; e.preventDefault(); const [x, y] = svgPt(e); zoomCam(e.deltaY > 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
A.viajarPara = id => { if (!S.combat && !S.pending && !(vivos(cur()).length && !S.hidden)) viajar(+id); };
new ResizeObserver(() => { if (S && S.dungeon && UI.auto) { camAuto(); aplicarCam(); } }).observe(svg);

/* ---------- início ---------- */
S = estadoNovo();
render();
window.breu = { estado: () => S, act };
}
