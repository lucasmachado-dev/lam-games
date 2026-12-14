'use strict';
/* Última Quarentena — sobrevivência zumbi solo, decidida nos dados.
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const embaralhar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CHAVE = 'ultima-quarentena-v1', CHAVE_REC = 'ultima-quarentena-recorde', CHAVE_SOM = 'ultima-quarentena-som';
const N = 7, C0 = 3, ACOES = 7;

/* ---------------- dados do jogo ---------------- */
const HABS = {
  medica: { nome: 'Médica', desc: 'Tratar cura 2 de vida em vez de 1. Com ela no abrigo, o remédio cura mordidas sem rolar dado.' },
  mecanico: { nome: 'Mecânico', desc: 'Reforçar dá +3 em vez de +2. Acha +1 material em postos e escolas.' },
  atiradora: { nome: 'Atiradora', desc: '+1 em todas as lutas. Com munição, derruba +1 zumbi à noite.' },
  crianca: { nome: 'Criança', desc: 'Entra em lugares apertados: +1 item ao revistar. −1 nas lutas, +1 para fugir.' },
  corredor: { nome: 'Corredor', desc: '+2 para fugir de hordas.' },
  cozinheira: { nome: 'Cozinheira', desc: 'O grupo gasta 1 comida a menos por noite.' },
  nenhuma: { nome: 'Sobrevivente', desc: 'Sem habilidade especial, mas é mais uma mão nas barricadas.' },
};
const INICIAIS = [{ nome: 'Ana', hab: 'medica' }, { nome: 'Beto', hab: 'mecanico' }, { nome: 'Rita', hab: 'atiradora' }];
const POOL = [{ nome: 'Téo', hab: 'crianca' }, { nome: 'Jorge', hab: 'corredor' }, { nome: 'Dona Cida', hab: 'cozinheira' }, { nome: 'Nina', hab: 'atiradora' }, { nome: 'Paulo', hab: 'mecanico' }, { nome: 'Sueli', hab: 'nenhuma' }, { nome: 'Davi', hab: 'nenhuma' }, { nome: 'Bia', hab: 'crianca' }];
const REC = [['comida', 'Comida'], ['agua', 'Água'], ['remedio', 'Remédio'], ['municao', 'Munição'], ['material', 'Material']];
const ENT = [{ k: 'porta', nome: 'Porta', max: 6 }, { k: 'janN', nome: 'Janela norte', max: 4 }, { k: 'garagem', nome: 'Garagem', max: 5 }, { k: 'janS', nome: 'Janela sul', max: 4 }];
const ENTK = Object.fromEntries(ENT.map(e => [e.k, e]));
const TIPOS = {
  abrigo: { nome: 'Abrigo', cor: '#efe2c4' },
  casa: { nome: 'Casas', est: 2, cor: '#ece1c8' },
  mercado: { nome: 'Mercado', est: 3, cor: '#ecdca6' },
  farmacia: { nome: 'Farmácia', est: 2, cor: '#d6e6d0' },
  hospital: { nome: 'Hospital', est: 3, cor: '#efd0ca', perigo: 2 },
  delegacia: { nome: 'Delegacia', est: 2, cor: '#d2d9e6', perigo: 1 },
  posto: { nome: 'Posto', est: 2, cor: '#e9d3bb' },
  escola: { nome: 'Escola', est: 2, cor: '#e0d6e8' },
  parque: { nome: 'Praça', est: 1, cor: '#d6e5c2', perigo: -1 },
};
// d6 ao revistar: objeto de itens, ou z = força do zumbi que aparece
const SAQUE = {
  casa: [{ z: 3 }, { material: 1 }, { comida: 1, agua: 1 }, { agua: 2 }, { material: 1, comida: 1 }, { comida: 2, agua: 1 }],
  mercado: [{ z: 3 }, { comida: 2 }, { comida: 2, agua: 1 }, { agua: 2, comida: 1 }, { comida: 3, agua: 1 }, { comida: 3, agua: 2 }],
  farmacia: [{ z: 3 }, { agua: 1 }, { remedio: 1 }, { remedio: 1, agua: 1 }, { remedio: 2 }, { remedio: 2, comida: 1 }],
  hospital: [{ z: 5 }, { z: 4 }, { remedio: 1 }, { remedio: 2 }, { remedio: 2, material: 1 }, { remedio: 3 }],
  delegacia: [{ z: 4 }, { municao: 1 }, { municao: 2 }, { municao: 2, material: 1 }, { municao: 3 }, { municao: 3, remedio: 1 }],
  posto: [{ z: 3 }, { material: 1 }, { material: 2 }, { comida: 1, material: 1 }, { material: 2, agua: 1 }, { material: 3 }],
  escola: [{ z: 3 }, { comida: 1, agua: 1 }, { material: 1, comida: 1 }, { agua: 2 }, { material: 2 }, { comida: 2, agua: 1 }],
  parque: [{ z: 3 }, { agua: 1 }, { agua: 2 }, { agua: 2 }, { agua: 2, comida: 1 }, { agua: 3 }],
};
const EVENTOS = ['radio', 'chuva', 'grupo', 'apagao', 'radio', 'chuva', 'apagao', 'grupo'];

/* ---------------- som ---------------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .15, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    passo: () => { ruido(.07, .12, 380, 'lowpass'); ruido(.07, .1, 380, 'lowpass', .22); },
    dado: () => { for (let i = 0; i < 5; i++) ruido(.03, .12, 2400, 'bandpass', i * .06); },
    evento: () => { tom(196, .5, 'triangle', .08); tom(147, .7, 'triangle', .06, .18); },
    gemido: () => { tom(110, 1.4, 'sawtooth', .035, 0, 72); tom(92, 1.6, 'sawtooth', .03, .35, 64); ruido(1.2, .03, 300, 'lowpass', .1); },
    tiro: () => { ruido(.28, .45, 900, 'lowpass'); ruido(.5, .08, 3000, 'highpass', .02); },
    golpe: () => { ruido(.14, .3, 180, 'lowpass'); },
    bom: () => { tom(523, .18, 'triangle', .09); tom(659, .22, 'triangle', .09, .12); tom(784, .3, 'triangle', .08, .24); },
    ruim: () => { tom(220, .5, 'sawtooth', .05, 0, 110); },
    papel: () => { ruido(.18, .07, 3500, 'highpass'); },
    heli: () => { for (let i = 0; i < 16; i++) ruido(.07, .22, 260, 'lowpass', i * .11); },
  };
  return {
    tocar(n) { try { sons[n] && sons[n](); } catch (e) { } },
    get mudo() { return mudo; },
    alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } },
  };
})();

/* ---------------- estado ---------------- */
let S = null;
const UI = { modal: null, sel: new Set(), novo: null, animando: false, timers: [], confirmarNovo: false };

function retratoAleatorio(hab) { return { pele: d(5) - 1, cabelo: d(5) - 1, estilo: hab === 'crianca' ? 4 : d(4) - 1, cor: d(6) - 1 }; }
function novoSob(base) { return { id: S.prox++, nome: base.nome, hab: base.hab, vida: 3, fome: 0, moral: 3, mordido: false, posto: 'porta', ret: retratoAleatorio(base.hab) }; }

function gerarMapa() {
  const lista = ['mercado', 'mercado', 'mercado', 'farmacia', 'farmacia', 'farmacia', 'hospital', 'delegacia', 'delegacia', 'posto', 'posto', 'posto', 'escola', 'escola', 'parque', 'parque', 'parque', 'parque', 'parque'];
  while (lista.length < N * N - 1) lista.push('casa');
  embaralhar(lista);
  const m = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (x === C0 && y === C0) { m.push({ tipo: 'abrigo', rev: true, est: 0 }); continue; }
    const t = lista.pop();
    m.push({ tipo: t, rev: false, est: TIPOS[t].est });
  }
  // o hospital nunca fica colado no abrigo
  const ih = m.findIndex(c => c.tipo === 'hospital'), hx = ih % N, hy = Math.floor(ih / N);
  if (Math.abs(hx - C0) + Math.abs(hy - C0) < 2) {
    const j = m.findIndex((c, i) => c.tipo === 'casa' && Math.abs(i % N - C0) + Math.abs(Math.floor(i / N) - C0) >= 3);
    [m[ih], m[j]] = [m[j], m[ih]];
  }
  return m;
}
const cel = (x, y) => S.mapa[y * N + x];

function novoJogo() {
  S = { v: 1, dia: 1, resgate: 10, fase: 'plano', rec: { comida: 5, agua: 5, remedio: 1, municao: 3, material: 2 }, barulho: 0, chuva: false, apagao: false,
    sob: [], bar: { porta: 6, janN: 4, garagem: 5, janS: 4 }, mapa: gerarMapa(), eq: null, timeHoje: [], pool: embaralhar(POOL.slice()), fila: [], apos: null,
    log: [], mortos: [], usarMun: false, prox: 1, ultNoite: null, eventos: embaralhar(EVENTOS.slice()), stats: { zumbis: 0, revistas: 0, noites: 0 }, fim: null };
  S.sob = INICIAIS.map(novoSob);
  UI.sel = new Set(S.sob.map(s => s.id).slice(0, 2));
  diario('A cidade caiu. Três de nós se trancaram no prédio da esquina. O rádio diz que o helicóptero vem no dia 10.');
  card({ t: 'info', arte: 'manha', titulo: 'Dia 1', texto: 'A cidade caiu. Você, Ana, Beto e Rita se trancaram num prédio no centro do bairro. O rádio promete um helicóptero de resgate no <b>dia 10</b>.<br><br>De dia, escolha quem sai para revistar os quarteirões. De noite, a horda vem até as quatro entradas do abrigo. Quanto mais barulho vocês fizerem lá fora, maior ela será.' });
}

function diario(txt) { S.log.push({ dia: S.dia, txt }); if (S.log.length > 200) S.log.shift(); }
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'evento'); }
function cardJa(c) { S.fila.unshift(c); SOM.tocar(c.som || 'evento'); } // resultado de uma escolha aparece na hora
const vivos = () => S.sob.filter(s => s.vida > 0);
const estaFora = s => !!(S.eq && !S.eq.dentro && S.eq.ids.includes(s.id));
const emCasa = () => S.sob.filter(s => !estaFora(s));
const equipe = () => S.eq ? S.sob.filter(s => S.eq.ids.includes(s.id)) : [];
const tem = (lista, hab) => lista.some(s => s.hab === hab);
function bonusLuta(s, tiro) { return (s.hab === 'atiradora' ? 1 : 0) + (s.hab === 'crianca' ? -1 : 0) + (s.moral >= 3 ? 1 : 0) + (tiro ? 2 : 0); }
function textoItens(o) { const p = REC.filter(([k]) => o[k]).map(([k, n]) => `${o[k]} ${n.toLowerCase()}`); return p.length ? p.join(', ') : 'nada'; }
function somar(dest, o) { REC.forEach(([k]) => { if (o[k]) dest[k] = (dest[k] || 0) + o[k]; }); }
function maisBarulho(n) { S.barulho = Math.max(0, Math.min(10, S.barulho + n)); }

/* ---------------- ferimentos ---------------- */
function morrer(s, causa) {
  S.sob = S.sob.filter(o => o !== s);
  S.mortos.push({ nome: s.nome, dia: S.dia, causa });
  if (S.eq) S.eq.ids = S.eq.ids.filter(i => i !== s.id);
  UI.sel.delete(s.id);
  if (S.fase !== 'anoitecer') S.sob.forEach(o => { o.moral = Math.max(0, o.moral - 1); });
  diario(`${s.nome} morreu (${causa}).`);
  SOM.tocar('ruim');
}
function ferir(s, n, causa) { s.vida -= n; if (s.vida <= 0) { morrer(s, causa); return true; } return false; }
// um zumbi alcança alguém: 1 = mordida, 2-3 = ferimento, 4-6 = escapou (se leve)
function atacar(s, leve) {
  const r = d(6);
  if (r === 1) { s.mordido = true; return ferir(s, 1, 'mordida') ? `${s.nome} foi mordido e não resistiu.` : `<b class="sangue">${s.nome} foi mordido!</b>`; }
  if (leve && r >= 4) return `${s.nome} se livrou sem um arranhão.`;
  return ferir(s, 1, 'ferimentos') ? `${s.nome} se feriu e não resistiu.` : `${s.nome} se feriu (−1 vida).`;
}

/* ---------------- dia: planejar e buscar ---------------- */
function sair() {
  const ids = [...UI.sel].filter(id => S.sob.some(s => s.id === id && !s.mordido));
  if (!ids.length) return ficar();
  S.timeHoje = ids;
  S.eq = { ids, pos: { x: C0, y: C0 }, ant: null, acoes: ACOES, carga: {}, achado: 'A equipe saiu pela garagem. Escolha uma quadra vizinha no mapa.', dentro: false };
  S.fase = 'busca';
  diario(`Saíram para a rua: ${equipe().map(s => s.nome).join(', ')}.`);
  SOM.tocar('papel');
}
function ficar() { S.timeHoje = []; S.eq = null; diario('Ninguém saiu hoje. O grupo ficou consertando o abrigo.'); anoitecer(); }

function mover(x, y) {
  const e = S.eq; if (!e || S.fase !== 'busca' || e.acoes < 1 || S.fila.length) return;
  if (Math.abs(x - e.pos.x) + Math.abs(y - e.pos.y) !== 1) return;
  e.ant = { ...e.pos }; e.pos = { x, y }; e.acoes--;
  SOM.tocar('passo');
  const c = cel(x, y);
  if (c.tipo === 'abrigo') { e.achado = 'De volta à porta do abrigo.'; return; }
  if (!c.rev) { c.rev = true; UI.novo = `${x},${y}`; chegada(c); }
  else if (d(6) === 1) { e.achado = 'Um morto errante virou a esquina.'; card({ t: 'luta', tipo: 'zumbi', F: 3, titulo: 'Morto errante', texto: 'Um zumbi sozinho cambaleia na direção de vocês.', onde: 'busca', som: 'gemido' }); }
  else e.achado = `Caminho conhecido: ${TIPOS[c.tipo].nome}.`;
}

function chegada(c) {
  const e = S.eq, T = TIPOS[c.tipo];
  const r = d(6) + d(6) - (T.perigo || 0);
  if (r <= 3) {
    e.achado = 'Uma horda!';
    card({ t: 'luta', tipo: 'horda', F: 10, titulo: 'Horda!', texto: `Dezenas de mortos enchem a rua em frente ao ${T.nome.toLowerCase()}. Dá para tentar fugir de volta, ou enfrentar todos de uma vez.`, fugir: true, onde: 'busca', som: 'gemido' });
  } else if (r <= 5) {
    const F = c.tipo === 'hospital' ? 5 : 4;
    e.achado = 'Um zumbi barra o caminho.';
    card({ t: 'luta', tipo: 'zumbi', F, titulo: 'Zumbi solitário', texto: `Um morto se levanta entre os carros abandonados${c.tipo === 'hospital' ? ', ainda de jaleco' : ''}.`, onde: 'busca', som: 'gemido' });
  } else if (r <= 8) {
    e.achado = `${T.nome}: a rua está em silêncio.`;
  } else if (r === 9) {
    if (d(2) === 1) { maisBarulho(2); e.achado = 'Um alarme de carro disparou! +2 barulho.'; card({ t: 'info', arte: 'alarme', titulo: 'Alarme de carro', texto: 'Alguém esbarrou num carro e o alarme berrou pela rua inteira. <b>+2 de barulho</b>: a horda desta noite vai ouvir.' }); }
    else {
      const alvo = pick(equipe()); const r2 = d(6);
      if (r2 <= 2) { const t = ferir(alvo, 1, 'armadilha') ? `${alvo.nome} não resistiu.` : `${alvo.nome} se cortou (−1 vida).`; e.achado = 'Uma armadilha de arame e vidro.'; card({ t: 'info', arte: 'armadilha', titulo: 'Armadilha', texto: `Outro grupo deixou arame farpado escondido no entulho. Dado: <b>${r2}</b>. ${t}`, dados: [r2] }); }
      else { e.achado = 'Vocês viram a armadilha a tempo.'; card({ t: 'info', arte: 'armadilha', titulo: 'Armadilha', texto: `Arame farpado e cacos de vidro escondidos no entulho. Dado: <b>${r2}</b>. Vocês viram a tempo e passaram por cima.`, dados: [r2] }); }
    }
  } else if (r === 10 || !S.pool.length || S.sob.length >= 7) {
    const k = pick(REC)[0]; somar(e.carga, { [k]: 1 }); e.achado = `Achado na calçada: 1 ${REC.find(x => x[0] === k)[1].toLowerCase()}.`;
  } else {
    const p = S.pool[0];
    e.achado = 'Alguém pede ajuda!';
    card({ t: 'escolha', arte: 'sobrevivente', titulo: 'Um sobrevivente', retrato: p, texto: `<b>${esc(p.nome)}</b> (${HABS[p.hab].nome.toLowerCase()}) acena de uma janela e pede para ir com vocês. ${HABS[p.hab].desc}<br><br>Mais uma pessoa é mais uma boca para alimentar. E ninguém sabe se foi mordida…`,
      ops: [{ a: 'aceitar', label: 'Aceitar no grupo', cls: 'prim' }, { a: 'recusar', label: 'Seguir sem ela' }] });
  }
}

function revistar() {
  const e = S.eq; if (!e || S.fase !== 'busca' || e.acoes < 1 || S.fila.length) return;
  const c = cel(e.pos.x, e.pos.y); if (c.tipo === 'abrigo' || c.est <= 0) return;
  e.acoes--; c.est--; S.stats.revistas++;
  const r = d(6), item = SAQUE[c.tipo][r - 1], eqp = equipe();
  SOM.tocar('papel');
  if (item.z) {
    e.achado = `Revistando: dado ${r}. Algo se mexe lá dentro…`;
    card({ t: 'luta', tipo: 'zumbi', F: item.z, titulo: 'Tinha alguém lá dentro', texto: `Dado da busca: <b>${r}</b>. Um morto estava preso no ${TIPOS[c.tipo].nome.toLowerCase()} e vem na direção de vocês.`, onde: 'busca', som: 'gemido' });
    return;
  }
  const achou = { ...item }, k1 = REC.find(([k]) => achou[k]);
  if (k1 && tem(eqp, 'crianca')) achou[k1[0]]++;
  if (tem(eqp, 'mecanico') && (c.tipo === 'posto' || c.tipo === 'escola')) achou.material = (achou.material || 0) + 1;
  somar(e.carga, achou);
  e.achado = `Revistando ${TIPOS[c.tipo].nome.toLowerCase()} (dado ${r}): ${textoItens(achou)}.`;
  if (c.est === 0) e.achado += ' Não sobrou mais nada aqui.';
}

function entrar() {
  const e = S.eq; if (!e || e.pos.x !== C0 || e.pos.y !== C0) return;
  somar(S.rec, e.carga);
  diario(`A equipe voltou com: ${textoItens(e.carga)}.`);
  if (REC.reduce((a, [k]) => a + (e.carga[k] || 0), 0) >= 5) { equipe().forEach(s => { s.moral = Math.min(3, s.moral + 1); }); diario('Boa busca: o moral da equipe subiu.'); }
  e.dentro = true; SOM.tocar('bom');
  anoitecer();
}

function checarDia() {
  if (S.fase !== 'busca' || S.fila.length) return;
  const e = S.eq;
  if (!equipe().length) { diario('Ninguém da equipe voltou.'); e.dentro = true; e.carga = {}; anoitecer(); return; }
  if (e.acoes > 0) return;
  if (e.pos.x === C0 && e.pos.y === C0) { entrar(); return; }
  diario('A equipe não voltou antes de escurecer.');
  card({ t: 'info', arte: 'noite', titulo: 'Escureceu lá fora', texto: `${equipe().map(s => esc(s.nome)).join(', ')} não chegaram ao abrigo antes do anoitecer. Vão passar a noite escondidos na rua, com o que carregam. Quem ficou no abrigo vai ter que segurar as entradas sozinho.` });
  anoitecer();
}

/* ---------------- lutas e escolhas ---------------- */
function resolverLuta(modo) {
  const c = S.fila[0]; if (!c || c.t !== 'luta') return;
  const nos = c.onde === 'busca' ? equipe() : emCasa();
  if (!nos.length) { S.fila.shift(); return; }
  S.fila.shift();
  SOM.tocar('dado');
  if (modo === 'fugir') {
    const b = Math.max(...nos.map(s => s.hab === 'corredor' ? 2 : s.hab === 'crianca' ? 1 : 0));
    const r = d(6), ok = r + b >= 4;
    let txt = `Dado ${r}${b ? ` +${b}` : ''} = <b>${r + b}</b> (precisa de 4). `;
    if (ok) txt += 'Vocês correram de volta pela rua de onde vieram, sem ninguém ferido.';
    else txt += 'Os mortos alcançaram o grupo na fuga. ' + atacar(pick(nos), false);
    if (S.eq && S.eq.ant) { S.eq.pos = { ...S.eq.ant }; if (S.eq.acoes > 0) S.eq.acoes--; }
    S.eq.achado = ok ? 'Fugiram da horda.' : 'Fugiram da horda, mas não sem ferimentos.';
    cardJa({ t: 'res', arte: 'horda', titulo: ok ? 'Escaparam!' : 'Fuga difícil', texto: txt, dados: [r], bom: ok, som: ok ? 'bom' : 'ruim' });
    return;
  }
  const tiro = modo === 'atirar' && S.rec.municao > 0;
  if (tiro) { S.rec.municao--; SOM.tocar('tiro'); }
  if (c.onde === 'busca') maisBarulho(tiro ? 2 : 1);
  const rol = nos.map(s => ({ nome: s.nome, n: d(6), b: bonusLuta(s, tiro) }));
  const total = rol.reduce((a, r) => a + r.n + r.b, 0), ok = total >= c.F;
  let txt = `${tiro ? 'Com tiros' : 'No corpo a corpo'}: total <b>${total}</b> contra força <b>${c.F}</b>. `;
  if (ok) {
    S.stats.zumbis += c.tipo === 'horda' ? 6 : c.tipo === 'grupo' ? 0 : 1;
    if (c.tipo === 'grupo') { S.rec.municao += 2; S.sob.forEach(s => { s.moral = Math.min(3, s.moral + 1); }); txt += 'O outro grupo recuou e largou <b>2 munições</b> na fuga. O moral de todos subiu.'; }
    else txt += c.tipo === 'horda' ? 'Vocês abriram caminho no meio da horda!' : 'O morto caiu de vez.';
    if (S.eq && c.onde === 'busca') S.eq.achado = c.tipo === 'horda' ? 'Venceram a horda!' : 'Zumbi derrubado.';
  } else {
    const golpes = c.tipo === 'horda' ? 2 : 1, alvos = embaralhar(nos.slice());
    const out = [];
    for (let i = 0; i < golpes && i < alvos.length; i++) out.push(atacar(alvos[i], false));
    if (c.tipo === 'grupo') {
      const perdas = {}; for (let i = 0; i < 3; i++) { const ks = REC.filter(([k]) => S.rec[k] > 0); if (!ks.length) break; const k = pick(ks)[0]; S.rec[k]--; perdas[k] = (perdas[k] || 0) + 1; }
      out.push(`Eles levaram ${textoItens(perdas)}.`);
    } else txt += c.tipo === 'horda' ? 'A horda era grande demais. ' : 'O morto caiu, mas não antes de alcançar alguém. ';
    if (c.tipo === 'horda' && S.eq && S.eq.ant) { S.eq.pos = { ...S.eq.ant }; txt += 'Vocês recuaram para a quadra anterior. '; }
    txt += out.join(' ');
    if (S.eq && c.onde === 'busca') S.eq.achado = 'A luta deixou marcas.';
  }
  cardJa({ t: 'res', arte: c.tipo === 'grupo' ? 'grupo' : c.tipo === 'horda' ? 'horda' : 'zumbi', titulo: ok ? 'Vitória' : 'Ferimentos', texto: txt, rol, F: c.F, bom: ok, som: ok ? 'bom' : 'ruim' });
}

function escolher(a, arg) {
  const c = S.fila[0]; if (!c) return;
  const s = arg !== undefined && arg !== '' ? S.sob.find(o => o.id === +arg) : null;
  if (['remedio', 'isolar', 'despedir'].includes(a) && !s) { S.fila.shift(); return; } // a pessoa já não está mais no grupo
  if (a === 'aceitar' || a === 'recusar') {
    S.fila.shift();
    const p = S.pool.shift();
    if (a === 'recusar') { S.eq.achado = `Deixaram ${p.nome} para trás.`; diario(`Deixamos ${p.nome} para trás.`); return; }
    const n = novoSob(p); n.moral = 2; if (d(6) === 1) n.oculto = true; if (d(3) === 1) n.vida = 2;
    S.sob.push(n); S.eq.ids.push(n.id);
    S.eq.achado = `${p.nome} entrou para o grupo.`; diario(`${p.nome} (${HABS[p.hab].nome.toLowerCase()}) entrou para o grupo.`);
    SOM.tocar('bom');
  } else if (a === 'remedio' && s) {
    if (S.rec.remedio < 1) return;
    S.fila.shift(); S.rec.remedio--;
    const medica = emCasa().some(o => o.hab === 'medica' && o !== s);
    const r = medica ? 6 : d(6), ok = r >= 3;
    if (ok) { s.mordido = false; diario(`${s.nome} tomou remédio e venceu a febre.`); cardJa({ t: 'res', arte: 'mordida', titulo: 'A febre passou', texto: medica ? `Com a médica cuidando, o remédio funcionou. ${esc(s.nome)} está fora de perigo.` : `Dado <b>${r}</b> (precisa de 3). O remédio funcionou: ${esc(s.nome)} está fora de perigo.`, dados: medica ? null : [r], bom: true, som: 'bom' }); }
    else virar(s, `Dado <b>${r}</b> (precisava de 3). O remédio não bastou.`, [r]);
  } else if (a === 'isolar' && s) {
    S.fila.shift();
    const r = d(6);
    if (r >= 3) { s.mordido = false; s.vida = 1; diario(`${s.nome} passou a noite isolado e sobreviveu à febre.`); cardJa({ t: 'res', arte: 'mordida', titulo: 'Sobreviveu à febre', texto: `Dado <b>${r}</b>. ${esc(s.nome)} passou a noite trancado no depósito, ardendo em febre. De manhã, abriu a porta: fraco, com 1 de vida, mas humano.`, dados: [r], bom: true, som: 'bom' }); }
    else virar(s, `Dado <b>${r}</b>. Durante a noite, os barulhos no depósito mudaram.`, [r]);
  } else if (a === 'despedir' && s) {
    S.fila.shift();
    morrer(s, 'mordida, antes de virar');
    cardJa({ t: 'res', arte: 'caveira', titulo: 'Despedida', texto: `O grupo se despediu de ${esc(s.nome)} antes que fosse tarde. Ninguém falou muito naquele dia.`, bom: false, som: 'ruim' });
  } else if (a === 'negociar') {
    S.fila.shift();
    const dado = {}; for (let i = 0; i < 2; i++) { const ks = REC.filter(([k]) => S.rec[k] > 0).sort((x, y) => S.rec[y[0]] - S.rec[x[0]]); if (!ks.length) break; S.rec[ks[0][0]]--; dado[ks[0][0]] = (dado[ks[0][0]] || 0) + 1; }
    diario(`Demos ${textoItens(dado)} para o outro grupo ir embora.`);
    cardJa({ t: 'res', arte: 'grupo', titulo: 'Acordo', texto: `Vocês entregaram ${textoItens(dado)} e o outro grupo foi embora sem confusão.`, bom: true });
  } else if (a === 'radio') {
    S.fila.shift();
    const r = d(6); let txt;
    if (r <= 2) { S.resgate = Math.min(12, S.resgate + 1); txt = `O piloto avisa: tempestade no litoral. <b>O resgate atrasou para o dia ${S.resgate}.</b>`; }
    else if (r <= 4) {
      const alvos = S.mapa.map((c, i) => ({ c, i })).filter(o => !o.c.rev && ['mercado', 'farmacia', 'delegacia', 'posto'].includes(o.c.tipo));
      if (alvos.length) { const o = pick(alvos); o.c.rev = true; o.c.est += 2; o.c.pista = true; UI.novo = `${o.i % N},${Math.floor(o.i / N)}`; txt = `Um radioamador fala de um estoque escondido: <b>${TIPOS[o.c.tipo].nome}</b> marcado no mapa, com 2 buscas extras.`; }
      else { S.sob.forEach(s => { s.moral = Math.min(3, s.moral + 1); }); txt = 'Só música antiga no rádio. Mas fez bem para todos: <b>+1 moral</b>.'; }
    } else { S.resgate = Math.max(S.dia + 1, S.resgate - 1); txt = `Boa notícia: o helicóptero conseguiu combustível. <b>O resgate adiantou para o dia ${S.resgate}!</b>`; S.sob.forEach(s => { s.moral = Math.min(3, s.moral + 1); }); }
    diario(txt.replace(/<[^>]+>/g, ''));
    cardJa({ t: 'res', arte: 'radio', titulo: 'No rádio', texto: `Dado <b>${r}</b>. ${txt}`, dados: [r], bom: r > 2, som: r > 2 ? 'bom' : 'ruim' });
  }
}
function virar(s, motivo, dados) {
  const outros = emCasa().filter(o => o !== s);
  morrer(s, 'virou zumbi');
  let txt = `${motivo} ${esc(s.nome)} virou um deles.`;
  if (outros.length) { const v = pick(outros); txt += ' ' + atacar(v, true); }
  cardJa({ t: 'res', arte: 'caveira', titulo: 'Tarde demais', texto: txt, dados, bom: false, som: 'gemido' });
}

/* ---------------- abrigo e noite ---------------- */
function anoitecer() {
  if (S.dia >= S.resgate) return resgate();
  S.fase = 'anoitecer';
  const ficaram = emCasa().filter(s => !S.timeHoje.includes(s.id));
  if (ficaram.length) {
    for (let i = 0; i < ficaram.length; i++) { const e = ENT.slice().sort((a, b) => (S.bar[a.k] - a.max) - (S.bar[b.k] - b.max))[0]; if (S.bar[e.k] < e.max) S.bar[e.k]++; }
    diario(`Quem ficou no abrigo pregou tábuas: +${ficaram.length} nas barricadas.`);
  }
  distribuir();
}
function distribuir() {
  const ordem = ENT.slice().sort((a, b) => S.bar[a.k] / a.max - S.bar[b.k] / b.max);
  emCasa().forEach((s, i) => { s.posto = ordem[i % ordem.length].k; });
}
function reforcar(k) {
  const e = ENTK[k]; if (!e || S.fase !== 'anoitecer' || S.rec.material < 1 || S.bar[k] >= e.max) return;
  S.rec.material--; S.bar[k] = Math.min(e.max, S.bar[k] + (tem(emCasa(), 'mecanico') ? 3 : 2)); SOM.tocar('golpe');
}
function tratar(id) {
  const s = S.sob.find(o => o.id === +id); if (!s || S.rec.remedio < 1 || s.vida >= 3 || estaFora(s)) return;
  S.rec.remedio--; s.vida = Math.min(3, s.vida + (emCasa().some(o => o.hab === 'medica') ? 2 : 1)); SOM.tocar('bom');
}

function noite() {
  if (S.fase !== 'anoitecer') return;
  const casa = emCasa(), dados = [d(6), d(6)], extra = Math.floor((S.dia - 1) / 2);
  const horda = Math.max(2, dados[0] + dados[1] + S.barulho + extra - (S.chuva ? 2 : 0));
  const R = { horda, dados, barulho: S.barulho, extra, chuva: S.chuva, apagao: S.apagao, antes: { ...S.bar }, dist: {}, mortos: {}, defs: {}, brechas: [], linhas: [], tiros: 0 };
  ENT.forEach(e => { R.dist[e.k] = 0; R.mortos[e.k] = 0; });
  for (let i = 0; i < horda; i++) R.dist[pick(ENT).k]++;
  const vidaAntes = S.sob.length;
  ENT.forEach(e => {
    const defs = casa.filter(s => s.posto === e.k);
    R.defs[e.k] = defs.map(s => s.id);
    let kills = 0;
    defs.forEach(s => {
      let b = bonusLuta(s, false);
      if (S.usarMun && S.rec.municao > 0 && R.dist[e.k] > kills) { S.rec.municao--; R.tiros++; b += 2; if (s.hab === 'atiradora') kills++; }
      const t = d(6) + b; kills += t >= 5 ? 2 : t >= 3 ? 1 : 0;
    });
    const z = R.dist[e.k], k = Math.min(kills, z), resto = z - k;
    R.mortos[e.k] = k; S.stats.zumbis += k;
    const ef = Math.max(0, S.bar[e.k] - (S.apagao ? 1 : 0));
    if (resto <= ef) S.bar[e.k] = Math.max(0, S.bar[e.k] - resto);
    else { S.bar[e.k] = 0; R.brechas.push({ k: e.k, inv: resto - ef }); }
    if (resto > 0) defs.forEach(s => { if (d(6) === 1 && S.sob.includes(s)) R.linhas.push(ferir(s, 1, 'na barricada') ? `${s.nome} caiu defendendo a ${e.nome.toLowerCase()}.` : `${s.nome} se feriu na ${e.nome.toLowerCase()}.`); });
  });
  if (R.brechas.length >= 3) {
    R.tomado = true; S.stats.noites++;
    S.ultNoite = R; S.fase = 'noite'; UI.anim = true;
    return;
  }
  R.brechas.forEach(b => {
    R.linhas.push(`<b class="sangue">A ${ENTK[b.k].nome.toLowerCase()} cedeu!</b> ${b.inv} zumbi${b.inv > 1 ? 's entraram' : ' entrou'}.`);
    for (let i = 0; i < b.inv; i++) { const alvos = emCasa(); if (!alvos.length) break; const daqui = alvos.filter(s => s.posto === b.k); R.linhas.push(atacar(pick(daqui.length ? daqui : alvos), true)); }
  });
  // quem passou a noite lá fora
  equipe().forEach(s => { if (!estaFora(s)) return; const r = d(6); R.linhas.push(r === 1 ? atacar(s, false) + ' (lá fora)' : r === 2 ? (ferir(s, 1, 'na rua, à noite') ? `${s.nome} não sobreviveu à noite na rua.` : `${s.nome} se machucou escondido na rua.`) : `${s.nome} passou a noite escondido na rua.`); });
  // consumo
  const comem = emCasa(), nC = Math.max(0, comem.length - (tem(comem, 'cozinheira') ? 1 : 0)), nA = comem.length;
  const usaC = Math.min(nC, S.rec.comida), usaA = Math.min(nA, S.rec.agua); S.rec.comida -= usaC; S.rec.agua -= usaA;
  const faltas = (nC - usaC) + (nA - usaA), famintos = new Set();
  R.consumo = { comida: usaC, agua: usaA, faltas };
  for (let i = 0; i < faltas; i++) { const s = pick(comem.filter(o => S.sob.includes(o))); if (!s) break; s.fome++; famintos.add(s); }
  comem.forEach(s => { if (!famintos.has(s)) s.fome = Math.max(0, s.fome - 1); });
  equipe().forEach(s => { if (estaFora(s)) { s.fome++; famintos.add(s); } });
  famintos.forEach(s => { if (s.fome >= 3 && S.sob.includes(s)) { s.fome = 2; R.linhas.push(ferir(s, 1, 'fome') ? `${s.nome} não resistiu à fome.` : `${s.nome} está fraco de fome (−1 vida).`); } });
  if (faltas) R.linhas.push(`Faltou comida ou água: ${faltas} ${faltas > 1 ? 'porções' : 'porção'}.`);
  // descanso
  emCasa().forEach(s => { if (s.posto === 'descanso' && !famintos.has(s) && s.vida < 3) { s.vida++; R.linhas.push(`${s.nome} descansou (+1 vida).`); } });
  const med = emCasa().find(s => s.hab === 'medica' && s.posto === 'descanso');
  if (med) { const f = emCasa().filter(s => s !== med && s.vida < 3).sort((a, b) => a.vida - b.vida)[0]; if (f) { f.vida++; R.linhas.push(`${med.nome} cuidou de ${f.nome} (+1 vida).`); } }
  // moral
  const perdas = S.sob.length < vidaAntes;
  famintos.forEach(s => { s.moral = Math.max(0, s.moral - 1); });
  if (R.brechas.length || perdas) S.sob.forEach(s => { s.moral = Math.max(0, s.moral - 1); });
  else if (!faltas) { S.sob.forEach(s => { s.moral = Math.min(3, s.moral + 1); }); R.linhas.push('Uma noite inteira sem brechas: <b>+1 moral</b> para todos.'); }
  S.stats.noites++;
  S.ultNoite = R; S.fase = 'noite'; UI.anim = true;
  diario(`Noite ${S.dia}: horda de ${horda}, ${ENT.reduce((a, e) => a + R.mortos[e.k], 0)} derrubados${R.brechas.length === 1 ? ', uma entrada cedeu' : R.brechas.length ? ', duas entradas cederam' : ''}.`);
}

function cardNoite() {
  const R = S.ultNoite;
  if (R.tomado) { fimJogo(false, `Três entradas cederam na noite ${S.dia}. A horda tomou o abrigo.`); return; }
  const mort = ENT.reduce((a, e) => a + R.mortos[e.k], 0);
  const tab = ENT.map(e => `<tr><td>${e.nome}</td><td>${R.dist[e.k]}</td><td>${R.mortos[e.k]}</td><td>${R.antes[e.k]} → <b>${S.bar[e.k]}</b></td></tr>`).join('');
  const texto = `Dados <b>${R.dados[0]} + ${R.dados[1]}</b>, barulho <b>${R.barulho}</b>${R.extra ? `, +${R.extra} pelos dias` : ''}${R.chuva ? ', −2 pela chuva' : ''}: uma horda de <b>${R.horda}</b>. Vocês derrubaram <b>${mort}</b>${R.tiros ? ` (${R.tiros} tiro${R.tiros > 1 ? 's' : ''})` : ''}.
    <table class="tab-noite"><tr><th>Entrada</th><th>Vieram</th><th>Caíram</th><th>Barricada</th></tr>${tab}</table>
    <p>Comeram ${R.consumo.comida} comida e beberam ${R.consumo.agua} água.</p>${R.linhas.length ? `<ul>${R.linhas.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}`;
  S.apos = 'amanhecer';
  card({ t: 'res', arte: 'noite', titulo: `Noite ${S.dia}`, texto, bom: !R.brechas.length, som: 'papel' });
}

function amanhecer() {
  if (!S.sob.length) return fimJogo(false, 'Não sobrou ninguém no abrigo.');
  S.dia++; S.barulho = 0; S.chuva = false; S.apagao = false; S.usarMun = false;
  const voltaram = S.eq && !S.eq.dentro ? equipe() : [];
  if (voltaram.length) { somar(S.rec, S.eq.carga); diario(`${voltaram.map(s => s.nome).join(', ')} voltaram de manhã com ${textoItens(S.eq.carga)}.`); }
  S.eq = null; S.timeHoje = []; S.fase = 'plano';
  if (S.dia >= S.resgate) card({ t: 'info', arte: 'heli', titulo: 'Dia do resgate', texto: `Hoje é o <b>dia ${S.resgate}</b>. O helicóptero pousa no telhado ao entardecer. Quem estiver lá fora nessa hora fica para trás.`, som: 'heli' });
  else card({ t: 'info', arte: 'manha', titulo: `Dia ${S.dia}`, texto: `Faltam <b>${S.resgate - S.dia}</b> dia${S.resgate - S.dia > 1 ? 's' : ''} para o resgate. Escolha quem sai para a rua hoje.` });
  if (voltaram.length) card({ t: 'info', arte: 'manha', titulo: 'Voltaram!', texto: `Com o dia claro, ${voltaram.map(s => esc(s.nome)).join(', ')} bateram na porta do abrigo, trazendo o que carregavam.` });
  // mordidas escondidas aparecem
  S.sob.forEach(s => { if (s.oculto) { s.oculto = false; s.mordido = true; } });
  // quem perdeu a esperança vai embora
  S.sob.slice().forEach(s => {
    if (s.moral > 0 || S.sob.length <= 1) return;
    if (d(6) > 2) { card({ t: 'info', arte: 'caveira', titulo: `${s.nome} está sem esperança`, texto: `${esc(s.nome)} passou a noite olhando para a porta. Se o moral não subir, vai embora. Noites tranquilas e boas notícias ajudam.` }); return; }
    S.sob = S.sob.filter(o => o !== s);
    S.mortos.push({ nome: s.nome, dia: S.dia, causa: 'foi embora', partiu: true });
    const lev = Math.min(1, S.rec.comida); S.rec.comida -= lev;
    diario(`${s.nome} perdeu a esperança e foi embora.`);
    card({ t: 'info', arte: 'caveira', titulo: `${s.nome} foi embora`, texto: `Sem esperança, ${esc(s.nome)} pegou ${lev ? 'uma lata de comida' : 'a mochila'} e saiu pela garagem antes de todos acordarem.` });
  });
  S.sob.filter(s => s.mordido).forEach(s => {
    card({ t: 'escolha', arte: 'mordida', titulo: `${s.nome} foi mordido`, retrato: s, quem: s.id, texto: `A mordida de ${esc(s.nome)} está escura e a febre começou. O que o grupo faz?`,
      ops: [{ a: 'remedio', arg: s.id, label: `Dar remédio (${S.rec.remedio})`, cls: 'prim', dis: S.rec.remedio < 1 }, { a: 'isolar', arg: s.id, label: 'Isolar no depósito' }, { a: 'despedir', arg: s.id, label: 'Despedir-se', cls: 'alerta' }] });
  });
  if (S.dia >= 2 && d(2) === 1 && S.dia < S.resgate) evento();
  UI.sel = new Set(S.sob.filter(s => !s.mordido && s.vida >= 2).map(s => s.id).slice(0, 2));
}

function evento() {
  if (!S.eventos.length) S.eventos = embaralhar(EVENTOS.slice());
  const ev = S.eventos.pop();
  if (ev === 'radio') card({ t: 'escolha', arte: 'radio', titulo: 'O rádio chiou', texto: 'No meio da estática, uma voz. Pode ser o piloto do resgate, ou um radioamador com notícias da cidade.', ops: [{ a: 'radio', label: 'Ouvir (rolar o dado)', cls: 'prim' }] });
  else if (ev === 'chuva') { S.chuva = true; S.rec.agua += 2; diario('Choveu: +2 água, menos barulho.'); card({ t: 'info', arte: 'chuva', titulo: 'Chuva', texto: 'Uma chuva forte cai sobre a cidade. Vocês encheram baldes no telhado: <b>+2 água</b>. O barulho da chuva abafa os passos: <b>a horda desta noite vem com −2</b>.' }); }
  else if (ev === 'apagao') { S.apagao = true; diario('Apagão: as barricadas valem menos esta noite.'); card({ t: 'info', arte: 'apagao', titulo: 'Apagão', texto: 'O gerador do quarteirão morreu de vez. Sem luz, vai ser difícil ver por onde os mortos entram: <b>esta noite, cada barricada aguenta 1 a menos</b>.' }); }
  else if (ev === 'grupo') card({ t: 'escolha', arte: 'grupo', titulo: 'Outro grupo', texto: 'Quatro estranhos armados param em frente ao abrigo. Querem o prédio, ou pelo menos parte do que vocês têm.', ops: [{ a: 'negociar', label: 'Negociar (dar 2 suprimentos)', cls: 'prim' }, { a: 'resistir', label: 'Resistir (luta força 8)', cls: 'alerta' }] });
}

function resgate() {
  const salvos = emCasa(), fora = equipe().filter(estaFora);
  if (!salvos.length) return fimJogo(false, 'O helicóptero pousou, mas não havia ninguém no telhado.');
  SOM.tocar('heli');
  fimJogo(true, `O helicóptero pousou no telhado ao entardecer do dia ${S.dia}.${fora.length ? ` ${fora.map(s => s.nome).join(', ')} ainda estava${fora.length > 1 ? 'm' : ''} na rua e ficou para trás.` : ''}`, salvos);
}

function fimJogo(vitoria, texto, salvos = []) {
  const itens = REC.reduce((a, [k]) => a + S.rec[k], 0);
  const pontos = vitoria ? salvos.length * 100 + S.dia * 10 + itens * 5 : (S.dia - 1) * 10 + S.stats.zumbis;
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  const novoRec = pontos > rec; if (novoRec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  S.fim = { vitoria, texto, salvos: salvos.map(s => s.nome), pontos, itens, novoRec, rec: Math.max(rec, pontos) };
  S.fase = 'fim'; S.fila = [];
  diario(vitoria ? `Resgatados: ${S.fim.salvos.join(', ')}.` : texto);
  UI.modal = 'fim';
  if (!vitoria) SOM.tocar('ruim'); else setTimeout(() => SOM.tocar('bom'), 900);
}

/* ---------------- desenho ---------------- */
function rnd(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - .5; }; }
function rough(x, y, w, h, seed, j = 3) {
  const r = rnd(seed), p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => [a + r() * j, b + r() * j]);
  return `M${p[0]} L${p[1]} L${p[2]} L${p[3]} Z`;
}
const ICONE = {
  abrigo: `<rect x="-26" y="-22" width="52" height="40" class="ink"/><path d="M-30 -22 L0 -40 L30 -22" class="ink"/><path d="M-20 -12 L20 12 M20 -12 L-20 12" class="ink fino"/><rect x="-6" y="4" width="12" height="14" class="ink"/>`,
  casa: `<path d="M-30 0 L-18 -12 L-6 0 V14 H-30Z M6 0 L18 -12 L30 0 V14 H6Z" class="ink"/><rect x="-21" y="4" width="6" height="10" class="ink fino"/><rect x="15" y="4" width="6" height="10" class="ink fino"/>`,
  mercado: `<path d="M-26 -12 H-18 L-12 8 H16 L22 -6 H-15" class="ink"/><circle cx="-8" cy="14" r="3.5" class="ink"/><circle cx="12" cy="14" r="3.5" class="ink"/>`,
  farmacia: `<circle r="18" class="ink"/><path d="M-4 -11 H4 V-4 H11 V4 H4 V11 H-4 V4 H-11 V-4 H-4Z" class="ink cheio-verde"/>`,
  hospital: `<rect x="-18" y="-18" width="36" height="36" class="ink"/><path d="M-8 -10 V10 M8 -10 V10 M-8 0 H8" class="ink grosso"/>`,
  delegacia: `<path d="M0 -20 L5 -7 L19 -7 L8 2 L12 16 L0 8 L-12 16 L-8 2 L-19 -7 L-5 -7Z" class="ink"/>`,
  posto: `<rect x="-14" y="-16" width="20" height="32" class="ink"/><rect x="-10" y="-11" width="12" height="9" class="ink fino"/><path d="M6 -8 L14 -2 V12 L18 12" class="ink"/>`,
  escola: `<path d="M-24 -6 L0 -18 L24 -6 L0 6Z" class="ink"/><path d="M-14 -1 V10 Q0 18 14 10 V-1" class="ink"/><path d="M24 -6 V8" class="ink fino"/>`,
  parque: `<circle cx="-12" cy="-6" r="10" class="ink"/><circle cx="12" cy="-2" r="8" class="ink"/><path d="M-12 4 V16 M12 6 V16" class="ink"/>`,
};

function renderMapa() {
  const svg = $('#mapa'), noiteSvg = $('#noite');
  const deNoite = S && (S.fase === 'anoitecer' || S.fase === 'noite' || (S.fase === 'fim' && S.ultNoite && S.ultNoite.tomado));
  svg.toggleAttribute("hidden", !!deNoite); noiteSvg.toggleAttribute("hidden", !deNoite);
  if (deNoite) { if (!UI.animando) renderNoite(); return; }
  if (!S) return;
  // ruas
  let ruas = '<rect width="700" height="700" class="papel"/>';
  for (let i = 1; i < N; i++) ruas += `<path d="M${i * 100} 0V700 M0 ${i * 100}H700" class="rua"/>`;
  $('#ruas').innerHTML = ruas;
  let q = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = cel(x, y), px = x * 100 + 10, py = y * 100 + 10, seed = y * N + x + 7, T = TIPOS[c.tipo];
    if (!c.rev) { q += `<path d="${rough(px, py, 80, 80, seed, 2)}" class="nevoa"/>`; continue; }
    const novo = UI.novo === `${x},${y}`;
    q += `<g class="quadra ${novo ? 'nova' : ''} ${c.tipo === 'abrigo' ? 'abrigo' : ''}">
      <path d="${rough(px, py, 80, 80, seed)}" fill="${T.cor}" class="preench"/>
      <path d="${rough(px, py, 80, 80, seed)}" pathLength="1" class="cont"/>
      <g transform="translate(${px + 40} ${py + 36})" class="ico">${ICONE[c.tipo]}</g>
      <text x="${px + 40}" y="${py + 74}" class="rot">${T.nome}</text>`;
    if (c.tipo !== 'abrigo') {
      if (c.est <= 0) q += `<path d="${rough(px, py, 80, 80, seed)}" fill="url(#vazio)"/><text x="${px + 40}" y="${py + 16}" class="vazio-t">vazio</text>`;
      else for (let i = 0; i < c.est; i++) q += `<circle cx="${px + 72 - i * 9}" cy="${py + 9}" r="3.4" class="pip"/>`;
      if (c.pista) q += `<text x="${px + 8}" y="${py + 18}" class="pista">★</text>`;
    }
    q += '</g>';
  }
  $('#quadras').innerHTML = q;
  UI.novo = null;
  // alcance
  let a = '';
  const e = S.eq;
  if (S.fase === 'busca' && e && e.acoes > 0 && !S.fila.length) {
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const x = e.pos.x + dx, y = e.pos.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) return;
      a += `<rect x="${x * 100 + 6}" y="${y * 100 + 6}" width="88" height="88" rx="6" class="alcance" data-act="mover" data-arg="${x},${y}"><title>Andar até aqui (2 horas)</title></rect>`;
    });
  }
  $('#alcances').innerHTML = a;
  const tok = $('#equipe'), pos = e && S.fase === 'busca' ? e.pos : { x: C0, y: C0 };
  tok.style.transform = `translate(${pos.x * 100 + 30}px, ${pos.y * 100 + 30}px)`;
  tok.classList.toggle('oculto', !(e && S.fase === 'busca'));
  tok.querySelector('.tok-n').textContent = equipe().length;
}

const PELE = ['#f3d2b3', '#e2b48c', '#c68d62', '#9a6440', '#6e4529'], CABELO = ['#2b211c', '#5a3a22', '#a8763e', '#d9c08a', '#8a8a8a'], CAMISA = ['#4f6d8f', '#8f4f4f', '#5d7a4b', '#8a6d3b', '#6b5a85', '#3f5f5f'];
function retrato(s, w = 46) {
  const r = s.ret || { pele: 1, cabelo: 0, estilo: 0, cor: 0 }, cr = r.estilo === 4, k = cr ? .82 : 1, cab = CABELO[r.cabelo];
  const hair = [`<path d="M-11 -6 Q-12 -19 0 -19 Q12 -19 11 -6 Q8 -13 0 -13 Q-8 -13 -11 -6Z" fill="${cab}"/>`,
    `<path d="M-12 8 Q-14 -20 0 -19 Q14 -20 12 8 L9 8 Q10 -10 0 -12 Q-10 -10 -9 8Z" fill="${cab}"/>`,
    `<circle cx="0" cy="-19" r="5" fill="${cab}"/><path d="M-11 -6 Q-11 -18 0 -17 Q11 -18 11 -6 Q6 -12 0 -12 Q-6 -12 -11 -6Z" fill="${cab}"/>`,
    `<path d="M-13 -8 Q-12 -20 0 -20 Q12 -20 13 -8Z" fill="${CAMISA[(r.cor + 2) % 6]}"/><path d="M-13 -8 H17" stroke="${CAMISA[(r.cor + 2) % 6]}" stroke-width="3"/>`,
    `<path d="M-11 -4 Q-12 -18 0 -18 Q12 -18 11 -4 Q9 -10 3 -12 Q-4 -9 -11 -4Z" fill="${cab}"/>`][r.estilo];
  return `<svg viewBox="-23 -27 46 54" width="${w}" height="${w * 54 / 46}" aria-hidden="true"><rect x="-23" y="-27" width="46" height="54" fill="#d8d2c2"/>
    <g transform="translate(0 ${cr ? 4 : 0}) scale(${k})"><path d="M-20 27 Q-20 10 0 10 Q20 10 20 27Z" fill="${CAMISA[r.cor]}"/><rect x="-4" y="2" width="8" height="10" fill="${PELE[r.pele]}"/>
    <ellipse cx="0" cy="-6" rx="11" ry="13" fill="${PELE[r.pele]}"/>${hair}<circle cx="-4" cy="-5" r="1.3" fill="#2a2622"/><circle cx="4" cy="-5" r="1.3" fill="#2a2622"/><path d="M-3 2 Q0 3.5 3 2" stroke="#2a2622" stroke-width="1.1" fill="none"/></g>
    ${s.mordido ? '<path d="M8 14 l9 -4 l1 6 z" fill="#a3261d"/><rect x="5" y="12" width="13" height="6" fill="#efe6d2" opacity=".85" transform="rotate(-20 11 15)"/>' : ''}</svg>`;
}

/* noite: o abrigo visto de cima */
const PORTAS = {
  porta: { x: 220, y: 350, dx: -1, dy: 0, larg: 70 }, janN: { x: 350, y: 220, dx: 0, dy: -1, larg: 60 },
  garagem: { x: 480, y: 350, dx: 1, dy: 0, larg: 100 }, janS: { x: 350, y: 480, dx: 0, dy: 1, larg: 60 },
};
function tabuas(k, hp) {
  const P = PORTAS[k], E = ENTK[k]; let s = '';
  const vert = P.dx !== 0;
  for (let i = 0; i < hp; i++) {
    const off = 6 + i * 8, r = rnd(i * 13 + k.length)();
    if (vert) { const x = P.x + P.dx * off; s += `<rect x="${x - 3}" y="${P.y - P.larg / 2 - 6}" width="6" height="${P.larg + 12}" rx="1.5" class="tabua" transform="rotate(${r * 8} ${x} ${P.y})"/>`; }
    else { const y = P.y + P.dy * off; s += `<rect x="${P.x - P.larg / 2 - 6}" y="${y - 3}" width="${P.larg + 12}" height="6" rx="1.5" class="tabua" transform="rotate(${r * 8} ${P.x} ${y})"/>`; }
  }
  if (hp <= 0) s += `<path d="M${P.x - 14} ${P.y - 14} L${P.x + 14} ${P.y + 14} M${P.x + 14} ${P.y - 14} L${P.x - 14} ${P.y + 14}" class="quebrada"/>`;
  const lx = P.x + P.dx * 172, ly = P.y + P.dy * 168;
  s += `<text x="${lx}" y="${ly - 6}" class="ent-nome">${E.nome}</text><text x="${lx}" y="${ly + 14}" class="ent-hp ${hp <= 1 ? 'critico' : ''}">${hp}/${E.max}</text>`;
  return s;
}
function renderNoite(etapa) {
  const svg = $('#noite'), R = S.ultNoite, animando = S.fase === 'noite' && etapa !== undefined;
  const vals = animando && etapa < 2 ? R.antes : S.bar;
  let s = `<defs><radialGradient id="luz" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#3a3423"/><stop offset=".6" stop-color="#171b1c"/><stop offset="1" stop-color="#0b0e0f"/></radialGradient>
    <pattern id="piso" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#2d2a24"/><path d="M0 0H20M0 0V20" stroke="#3a362e" stroke-width="1"/></pattern></defs>
    <rect width="700" height="700" fill="url(#luz)"/>
    <g class="ruido-chao">${Array.from({ length: 40 }, (_, i) => { const r = rnd(i + 3); return `<circle cx="${350 + r() * 680}" cy="${350 + r() * 680}" r="${2 + Math.abs(r()) * 5}" fill="#222826"/>`; }).join('')}</g>
    <rect x="220" y="220" width="260" height="260" fill="url(#piso)"/>
    <rect x="220" y="220" width="260" height="260" fill="none" class="parede"/>`;
  // aberturas
  ENT.forEach(e => { const P = PORTAS[e.k]; s += P.dx ? `<rect x="${P.x - 8}" y="${P.y - P.larg / 2}" width="16" height="${P.larg}" fill="#0b0e0f"/>` : `<rect x="${P.x - P.larg / 2}" y="${P.y - 8}" width="${P.larg}" height="16" fill="#0b0e0f"/>`; });
  s += `<circle cx="350" cy="350" r="9" fill="#f2c96b" class="lampiao"/><circle cx="350" cy="350" r="60" fill="#f2c96b" opacity=".08"/>`;
  ENT.forEach(e => { s += `<g class="barr" id="barr-${e.k}">${tabuas(e.k, vals[e.k])}</g>`; });
  // defensores
  const casa = emCasa();
  ENT.forEach(e => {
    const P = PORTAS[e.k], defs = casa.filter(o => o.posto === e.k);
    defs.forEach((o, i) => {
      const lat = (i - (defs.length - 1) / 2) * 30, x = P.x - P.dx * 34 + (P.dx ? 0 : lat), y = P.y - P.dy * 34 + (P.dy ? 0 : lat);
      s += `<g class="def" transform="translate(${x} ${y})"><circle r="13"/><text y="5">${esc(o.nome[0])}</text><title>${esc(o.nome)}</title></g>`;
    });
  });
  const desc = casa.filter(o => o.posto === 'descanso');
  desc.forEach((o, i) => { s += `<g class="def descansa" transform="translate(${325 + i * 26} 395)"><circle r="11"/><text y="4">${esc(o.nome[0])}</text><title>${esc(o.nome)} descansa</title></g>`; });
  s += '<g id="zumbis"></g>';
  if (S.fase === 'anoitecer') s += '<rect width="700" height="700" class="crepusculo"/>';
  if (S.apagao) s += '<rect width="700" height="700" fill="#000" opacity=".25"/>';
  svg.innerHTML = s;
}

function animarNoite() {
  const R = S.ultNoite; UI.animando = true; UI.anim = false;
  renderNoite(0);
  SOM.tocar('gemido');
  const g = $('#zumbis'); let html = '', lista = [];
  ENT.forEach(e => {
    const P = PORTAS[e.k];
    for (let i = 0; i < R.dist[e.k]; i++) {
      const r = rnd(i * 7 + e.k.length * 31 + S.dia), lat = r() * 110, prof = 42 + Math.abs(r()) * 110;
      const tx = P.x + P.dx * prof + (P.dx ? 0 : lat), ty = P.y + P.dy * prof + (P.dy ? 0 : lat);
      const sx = P.dx ? (P.dx < 0 ? -30 : 730) : tx + r() * 200, sy = P.dy ? (P.dy < 0 ? -30 : 730) : ty + r() * 200;
      const morto = i < R.mortos[e.k];
      lista.push({ sx, sy, tx, ty, morto, k: e.k });
    }
  });
  lista.forEach((z, i) => { html += `<g class="zumbi ${z.morto ? 'vai-morrer' : ''}" style="transform:translate(${z.sx}px,${z.sy}px);transition-delay:${(i % 12) * 60}ms"><circle r="10"/><circle cx="-3.5" cy="-2" r="1.8" class="olho"/><circle cx="3.5" cy="-2" r="1.8" class="olho"/><path d="M-9 0 L-15 -9 M9 0 L15 -9" class="braco"/></g>`; });
  g.innerHTML = html;
  const els = [...g.children];
  const t = (ms, f) => UI.timers.push(setTimeout(f, ms));
  g.getBoundingClientRect(); // força o navegador a desenhar a posição inicial antes de andar
  t(40, () => els.forEach((el, i) => { el.style.transform = `translate(${lista[i].tx}px,${lista[i].ty}px)`; }));
  t(2000, () => { if (R.tiros) SOM.tocar('tiro'); els.forEach(el => { if (el.classList.contains('vai-morrer')) el.classList.add('morto'); }); });
  t(2900, () => {
    SOM.tocar('golpe');
    ENT.forEach(e => { const b = $(`#barr-${e.k}`); if (!b) return; b.innerHTML = tabuas(e.k, S.bar[e.k]); if (S.bar[e.k] < R.antes[e.k]) b.classList.add('golpe'); });
    (R.brechas || []).forEach(br => { const P = PORTAS[br.k]; els.forEach((el, i) => { if (lista[i].k === br.k && !lista[i].morto) el.style.transform = `translate(${P.x - P.dx * 50 + (Math.random() - .5) * 40}px,${P.y - P.dy * 50 + (Math.random() - .5) * 40}px)`; }); });
  });
  t(4300, () => { UI.animando = false; UI.timers = []; cardNoite(); salvar(); render(); });
}

const ARTE = {
  manha: `<rect width="320" height="110" fill="#e9d9b6"/><circle cx="250" cy="80" r="34" fill="#f2b55a" opacity=".8"/><path d="M0 110 V70 H30 V50 H60 V75 H90 V40 H120 V65 H150 V55 H180 V80 H210 V60 H240 V85 H270 V45 H300 V70 H320 V110Z" fill="#3a332b"/><rect x="96" y="50" width="6" height="8" fill="#f2d27a"/>`,
  noite: `<rect width="320" height="110" fill="#151b22"/><circle cx="260" cy="26" r="14" fill="#e8e2c8"/><circle cx="266" cy="22" r="13" fill="#151b22"/><path d="M0 110 V70 H30 V50 H60 V75 H90 V40 H120 V65 H150 V55 H180 V80 H210 V60 H240 V85 H270 V45 H300 V70 H320 V110Z" fill="#05080b"/><rect x="104" y="52" width="6" height="8" fill="#f2c96b"/>${[40, 70, 150, 200, 250].map((x, i) => `<g transform="translate(${x} ${98 - i % 2 * 4})"><circle r="6" fill="#55603f"/><path d="M-5 2 L-10 -6 M5 2 L10 -6" stroke="#55603f" stroke-width="2.5"/></g>`).join('')}`,
  zumbi: `<rect width="320" height="110" fill="#2b2f2a"/><g transform="translate(160 62)"><path d="M-22 48 Q-26 0 0 0 Q26 0 22 48Z" fill="#4c5641"/><circle cy="-14" r="18" fill="#8c9a72"/><circle cx="-6" cy="-16" r="3" fill="#e9e1a0"/><circle cx="6" cy="-17" r="2.5" fill="#e9e1a0"/><path d="M-7 -4 L7 -5" stroke="#2a2622" stroke-width="2"/><path d="M-20 6 L-48 -4 M20 6 L48 -8" stroke="#8c9a72" stroke-width="7" stroke-linecap="round"/></g>`,
  horda: `<rect width="320" height="110" fill="#262a26"/>${Array.from({ length: 22 }, (_, i) => { const x = 10 + (i * 47) % 300, y = 50 + (i * 23) % 50, k = .5 + (y - 50) / 80; return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-12 40 Q-14 0 0 0 Q14 0 12 40Z" fill="#3d4536"/><circle cy="-8" r="10" fill="#7f8c68"/><path d="M-10 6 L-26 -4 M10 6 L26 -6" stroke="#7f8c68" stroke-width="5" stroke-linecap="round"/></g>`; }).join('')}`,
  radio: `<rect width="320" height="110" fill="#e4d6b8"/><g transform="translate(160 62)"><rect x="-60" y="-28" width="120" height="58" rx="8" fill="#5b4632" stroke="#2a2622" stroke-width="3"/><circle cx="-28" cy="2" r="18" fill="#2a2622"/><circle cx="-28" cy="2" r="12" fill="#3d3a34"/><rect x="0" y="-14" width="48" height="16" rx="3" fill="#f2d98a" stroke="#2a2622" stroke-width="2"/><path d="M8 -14 V2" stroke="#a3261d" stroke-width="2"/><path d="M40 -28 L64 -56" stroke="#2a2622" stroke-width="3"/></g><path d="M226 30 q8 -8 0 -16 M236 34 q14 -12 0 -24" stroke="#2a2622" stroke-width="2.5" fill="none"/>`,
  chuva: `<rect width="320" height="110" fill="#4a5966"/>${Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 37) % 330} ${(i * 19) % 90} l-6 16" stroke="#bfd2e2" stroke-width="2" opacity=".7"/>`).join('')}<path d="M0 110 V80 H40 V64 H80 V84 H140 V60 H190 V82 H250 V66 H320 V110Z" fill="#26303a"/>`,
  apagao: `<rect width="320" height="110" fill="#0a0c0e"/><g transform="translate(160 58)"><path d="M0 -40 Q-22 -40 -22 -16 Q-22 0 -10 10 V22 H10 V10 Q22 0 22 -16 Q22 -40 0 -40Z" fill="none" stroke="#5b6168" stroke-width="3"/><path d="M-8 30 H8 M-6 36 H6" stroke="#5b6168" stroke-width="3"/><path d="M-30 -48 L30 34" stroke="#a3261d" stroke-width="4"/></g>`,
  grupo: `<rect width="320" height="110" fill="#d9c9a6"/>${[90, 135, 185, 230].map((x, i) => `<g transform="translate(${x} 70)"><path d="M-16 40 Q-18 0 0 0 Q18 0 16 40Z" fill="#2a2622"/><circle cy="-12" r="13" fill="#2a2622"/>${i % 2 ? '<path d="M14 8 L40 0" stroke="#2a2622" stroke-width="5"/>' : ''}</g>`).join('')}`,
  sobrevivente: `<rect width="320" height="110" fill="#d9c9a6"/><rect x="120" y="14" width="80" height="70" fill="#3a332b"/><rect x="128" y="22" width="64" height="54" fill="#f2d98a"/><path d="M160 22 V76 M128 49 H192" stroke="#3a332b" stroke-width="4"/><g transform="translate(150 70)"><circle cy="-22" r="10" fill="#3a332b"/><path d="M-12 6 Q-12 -10 0 -10 Q12 -10 12 6Z" fill="#3a332b"/><path d="M10 -6 L28 -30" stroke="#3a332b" stroke-width="5" stroke-linecap="round"/></g>`,
  mordida: `<rect width="320" height="110" fill="#e9dcc0"/><g transform="translate(160 56)"><path d="M-70 10 Q0 -20 70 10 L70 30 Q0 4 -70 30Z" fill="#e2b48c" stroke="#2a2622" stroke-width="2.5"/>${[-24, -12, 0, 12, 24].map(x => `<path d="M${x - 4} ${2 + Math.abs(x) / 10} l4 6 l4 -6" fill="#a3261d"/>`).join('')}<ellipse cx="0" cy="8" rx="34" ry="10" fill="#a3261d" opacity=".25"/></g>`,
  caveira: `<rect width="320" height="110" fill="#2a2622"/><g transform="translate(160 56)"><path d="M-26 -10 Q-26 -40 0 -40 Q26 -40 26 -10 Q26 6 14 12 V24 H-14 V12 Q-26 6 -26 -10Z" fill="#e9e1cf"/><circle cx="-10" cy="-10" r="7" fill="#2a2622"/><circle cx="10" cy="-10" r="7" fill="#2a2622"/><path d="M-3 4 L0 -2 L3 4Z" fill="#2a2622"/><path d="M-8 18 V24 M0 18 V24 M8 18 V24" stroke="#2a2622" stroke-width="2"/></g>`,
  armadilha: `<rect width="320" height="110" fill="#d6c7a8"/><path d="M0 80 ${Array.from({ length: 16 }, (_, i) => `L${i * 21 + 10} ${i % 2 ? 70 : 88}`).join(' ')} L320 80" stroke="#2a2622" stroke-width="2.5" fill="none"/>${Array.from({ length: 15 }, (_, i) => `<path d="M${i * 21 + 16} 74 l4 -6 M${i * 21 + 16} 74 l-4 -6 M${i * 21 + 16} 74 l5 4" stroke="#2a2622" stroke-width="2"/>`).join('')}<path d="M120 100 l10 -14 l8 10z M200 102 l6 -12 l10 8z" fill="#9fcbea" stroke="#2a2622"/>`,
  alarme: `<rect width="320" height="110" fill="#d6c7a8"/><g transform="translate(160 74)"><path d="M-60 10 Q-56 -14 -30 -16 L-18 -32 H22 L36 -16 Q60 -12 60 10Z" fill="#8f4f4f" stroke="#2a2622" stroke-width="3"/><circle cx="-34" cy="12" r="11" fill="#2a2622"/><circle cx="34" cy="12" r="11" fill="#2a2622"/></g><path d="M80 40 l-14 -8 M80 52 h-18 M240 40 l14 -8 M240 52 h18" stroke="#a3261d" stroke-width="3" stroke-linecap="round"/>`,
  heli: `<rect width="320" height="110" fill="#e9b97a"/><circle cx="70" cy="90" r="40" fill="#f2d08a"/><g transform="translate(180 48)"><path d="M-40 0 Q-40 -18 -14 -18 H14 Q30 -18 30 0 Q30 12 10 12 H-24 Q-40 12 -40 0Z" fill="#2a2622"/><path d="M30 -6 H86 L92 -16" stroke="#2a2622" stroke-width="5" fill="none"/><path d="M-70 -28 H70" stroke="#2a2622" stroke-width="4"/><path d="M0 -18 V-28" stroke="#2a2622" stroke-width="4"/><path d="M-26 12 V20 M10 12 V20 M-34 20 H18" stroke="#2a2622" stroke-width="3"/><rect x="-28" y="-12" width="22" height="12" rx="3" fill="#9fcbea"/></g>`,
};

/* ---------------- interface ---------------- */
function b(act, label, arg = '', cls = '', dis = false) { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''}>${label}</button>`; }
const ICO = {
  comida: '<svg viewBox="0 0 20 20"><rect x="4" y="3" width="12" height="15" rx="2" fill="#c9a24a" stroke="#2a2622" stroke-width="1.6"/><path d="M4 7H16M4 14H16" stroke="#2a2622" stroke-width="1.3"/></svg>',
  agua: '<svg viewBox="0 0 20 20"><path d="M10 2 Q16 10 16 13 A6 6 0 0 1 4 13 Q4 10 10 2Z" fill="#7fb6dd" stroke="#2a2622" stroke-width="1.6"/></svg>',
  remedio: '<svg viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" rx="3" fill="#fff" stroke="#2a2622" stroke-width="1.6"/><path d="M8 5H12V8H15V12H12V15H8V12H5V8H8Z" fill="#a3261d"/></svg>',
  municao: '<svg viewBox="0 0 20 20"><path d="M7 18V8 Q7 3 10 2 Q13 3 13 8V18Z" fill="#d6a640" stroke="#2a2622" stroke-width="1.6"/><path d="M7 13H13" stroke="#2a2622" stroke-width="1.3"/></svg>',
  material: '<svg viewBox="0 0 20 20"><rect x="1" y="5" width="18" height="4" rx="1" fill="#a9783f" stroke="#2a2622" stroke-width="1.4" transform="rotate(-12 10 7)"/><rect x="1" y="11" width="18" height="4" rx="1" fill="#a9783f" stroke="#2a2622" stroke-width="1.4" transform="rotate(10 10 13)"/></svg>',
};
const recursos = (o, cls = '') => `<div class="recursos ${cls}">${REC.map(([k, n]) => `<span class="rec ${o[k] ? '' : 'zero'}" title="${n}">${ICO[k]}<b>${o[k] || 0}</b><small>${n}</small></span>`).join('')}</div>`;
const marcas = (n, max, cheio, vazio) => Array.from({ length: max }, (_, i) => i < n ? cheio : vazio).join('');

function ficha(s, extra = '') {
  const fora = estaFora(s);
  return `<div class="ficha ${s.mordido ? 'mordido' : ''} ${fora ? 'fora' : ''}">
    <div class="foto">${retrato(s)}</div>
    <div class="info"><div class="lin1"><b>${esc(s.nome)}</b><span class="hab" title="${esc(HABS[s.hab].desc)}">${HABS[s.hab].nome}</span>${s.mordido ? '<span class="tag sangue">MORDIDO</span>' : ''}${fora ? '<span class="tag">NA RUA</span>' : ''}</div>
    <div class="marcas"><span title="Vida ${s.vida}/3" class="vida">${marcas(s.vida, 3, '♥', '♡')}</span><span title="Fome ${s.fome}/3 (3 = perde vida)">fome ${marcas(s.fome, 3, '●', '○')}</span><span title="Moral ${s.moral}/3 (0 = vai embora; 3 = +1 nas lutas)">moral ${marcas(s.moral, 3, '▲', '△')}</span></div>${extra}</div></div>`;
}
const barras = () => `<div class="barricadas">${ENT.map(e => `<div class="bar-l"><span>${e.nome}</span><span class="bar-tr"><i style="width:${S.bar[e.k] / e.max * 100}%" class="${S.bar[e.k] <= 1 ? 'critico' : ''}"></i></span><b>${S.bar[e.k]}/${e.max}</b>${S.fase === 'anoitecer' ? b('reforcar', '+', e.k, 'mini', S.rec.material < 1 || S.bar[e.k] >= e.max) : ''}</div>`).join('')}</div>`;

function renderTopo() {
  const dias = $('#dias'), total = Math.max(10, S ? S.resgate : 10);
  dias.innerHTML = S ? Array.from({ length: total }, (_, i) => { const n = i + 1; return `<i class="${n < S.dia ? 'feito' : n === S.dia ? 'hoje' : ''} ${n === S.resgate ? 'resg' : ''}" title="Dia ${n}${n === S.resgate ? ': resgate' : ''}">${n === S.resgate ? '✈' : n}</i>`; }).join('') : '';
  $('#barulho').innerHTML = S ? `<span>Barulho</span><span class="bar-seg">${Array.from({ length: 10 }, (_, i) => `<i class="${i < S.barulho ? 'on' : ''}"></i>`).join('')}</span><b>${S.barulho}</b>` : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}

function renderPainel() {
  const p = $('#painel'); if (!S) { p.innerHTML = ''; return; }
  let h = '';
  if (S.fase === 'plano') {
    h += `<h2>Dia ${S.dia} · manhã</h2><p class="nota">Marque quem sai para a rua (até 3). Quem fica prega tábuas: +1 nas barricadas cada.</p>`;
    h += `<h3>Suprimentos</h3>${recursos(S.rec)}<h3>Barricadas</h3>${barras()}<h3>Grupo</h3>`;
    h += S.sob.map(s => { const on = UI.sel.has(s.id); return ficha(s, `<label class="vai ${s.mordido ? 'dis' : ''}"><input type="checkbox" data-act="sel" data-arg="${s.id}" ${on ? 'checked' : ''} ${s.mordido ? 'disabled' : ''}> ${s.mordido ? 'Mordido: não pode sair' : 'Vai para a rua'}</label>`); }).join('');
    const n = [...UI.sel].length;
    h += `<div class="acoes">${b('sair', n ? `Sair em busca (${n})` : 'Ninguém marcado', '', 'prim', !n || S.fila.length)}${b('ficar', 'Ficar no abrigo hoje', '', '', !!S.fila.length)}</div>`;
  } else if (S.fase === 'busca') {
    const e = S.eq, c = cel(e.pos.x, e.pos.y), dist = Math.abs(e.pos.x - C0) + Math.abs(e.pos.y - C0), hora = 7 + (ACOES - e.acoes) * 2;
    const noAbrigo = c.tipo === 'abrigo';
    h += `<h2>Dia ${S.dia} · ${hora}h</h2>
      <div class="relogio">${Array.from({ length: ACOES }, (_, i) => `<i class="${i < e.acoes ? 'on' : ''}"></i>`).join('')}<span>${e.acoes} turno${e.acoes !== 1 ? "s" : ""} até escurecer</span></div>
      <p class="aviso ${dist >= e.acoes && !noAbrigo ? 'perigo' : ''}">${noAbrigo ? 'Na porta do abrigo.' : `Voltar ao abrigo: <b>${dist}</b> turno${dist > 1 ? "s" : ""}.${dist >= e.acoes ? ' Volte agora ou passe a noite na rua!' : ''}`}</p>
      <div class="achado">${esc(e.achado || '')}</div>
      <div class="acoes">${noAbrigo ? b('entrar', 'Entrar no abrigo e encerrar o dia', '', 'prim', !!S.fila.length) : b('revistar', c.est > 0 ? `Revistar ${TIPOS[c.tipo].nome.toLowerCase()} (2 h)` : 'Nada para revistar aqui', '', 'prim', c.est <= 0 || e.acoes < 1 || !!S.fila.length)}</div>
      <p class="nota">Clique numa quadra vizinha para andar (2 h). Quadras novas podem esconder perigo.</p>
      <h3>Mochila</h3>${recursos(e.carga, 'mini')}<h3>Na rua</h3>${equipe().map(s => ficha(s)).join('')}
      <h3>No abrigo</h3>${recursos(S.rec, 'mini')}`;
  } else if (S.fase === 'anoitecer') {
    const casa = emCasa();
    h += `<h2>Dia ${S.dia} · anoitecer</h2><p class="nota">Coloque cada pessoa numa entrada, ou para descansar (+1 vida se estiver alimentada). Gaste material para reforçar as barricadas.</p>`;
    h += `<h3>Suprimentos</h3>${recursos(S.rec)}<h3>Barricadas <small>(material: +${tem(casa, 'mecanico') ? 3 : 2})</small></h3>${barras()}`;
    h += `<label class="mun"><input type="checkbox" data-act="mun" ${S.usarMun ? 'checked' : ''} ${S.rec.municao < 1 ? 'disabled' : ''}> Atirar esta noite (cada defensor gasta 1 munição: +2 no dado)</label>`;
    h += `<h3>No abrigo</h3>` + casa.map(s => ficha(s, `<div class="postos">${ENT.map(e => `<button class="pst ${s.posto === e.k ? 'on' : ''}" data-act="posto" data-arg="${s.id}:${e.k}">${e.nome.replace('Janela ', 'Jan. ')}</button>`).join('')}<button class="pst ${s.posto === 'descanso' ? 'on' : ''}" data-act="posto" data-arg="${s.id}:descanso">Descanso</button>${s.vida < 3 ? `<button class="pst tratar" data-act="tratar" data-arg="${s.id}" ${S.rec.remedio < 1 ? 'disabled' : ''}>Tratar (remédio)</button>` : ''}</div>`)).join('');
    const fora = equipe().filter(estaFora);
    if (fora.length) h += `<h3>Na rua esta noite</h3>${fora.map(s => ficha(s)).join('')}`;
    if (!casa.length) h += '<p class="aviso perigo">Não há ninguém no abrigo para segurar as entradas.</p>';
    h += `<div class="acoes">${b('noite', 'Enfrentar a noite', '', 'prim alerta-n', !!S.fila.length)}</div>`;
  } else if (S.fase === 'noite') {
    h += `<h2>Noite ${S.dia}</h2><p class="nota">${UI.animando ? 'Os mortos chegam pelas ruas… Segurem as entradas.' : 'A noite passou.'}</p>${UI.animando ? '' : recursos(S.rec) + barras()}`;
  } else if (S.fase === 'fim') {
    h += `<h2>${S.fim.vitoria ? 'Resgatados' : 'Fim'}</h2><p>${esc(S.fim.texto)}</p><div class="acoes">${b('verfim', 'Ver o resultado', '', 'prim')}${b('novo', 'Jogar de novo')}</div>`;
  }
  p.innerHTML = h;
}

function renderCard() {
  const el = $('#card'), c = S && S.fila[0];
  if (!c || UI.animando || UI.modal) { el.innerHTML = ''; el.className = ''; return; }
  const chave = JSON.stringify(c).length + c.titulo;
  if (el.dataset.k === chave && el.innerHTML) return;
  el.dataset.k = chave;
  const fechavel = c.t === 'info' || c.t === 'res';
  let corpo = '';
  if (c.t === 'luta') {
    const nos = c.onde === 'busca' ? equipe() : emCasa();
    corpo = `<div class="duelo"><div class="lado">${nos.map(s => `<div class="mini">${retrato(s, 40)}<small>${esc(s.nome)}${bonusLuta(s, false) ? ` ${bonusLuta(s, false) > 0 ? '+' : ''}${bonusLuta(s, false)}` : ''}</small></div>`).join('')}</div><div class="vs">×</div><div class="lado eles"><div class="forca">Força <b>${c.F}</b></div></div></div>
      <p class="regra">Cada um rola 1 dado; a soma precisa chegar a ${c.F}. Atirar gasta 1 munição e dá +2 em cada dado${c.onde === 'busca' ? ', mas faz +2 de barulho (lutar faz +1)' : ''}.${c.fugir ? ' Fugir: 1 dado ≥ 4 (corredor +2, criança +1).' : ''}</p>`;
  }
  if (c.rol) corpo += `<div class="dados-linha">${c.rol.map((r, i) => `<div class="dado-c" style="animation-delay:${i * 90}ms"><span class="dado">${r.n}</span><small>${esc(r.nome)}${r.b ? ` ${r.b > 0 ? '+' : ''}${r.b}` : ''}</small></div>`).join('')}<div class="soma">= ${c.rol.reduce((a, r) => a + r.n + r.b, 0)} <small>de ${c.F}</small></div></div>`;
  else if (c.dados) corpo += `<div class="dados-linha">${c.dados.map((n, i) => `<div class="dado-c" style="animation-delay:${i * 90}ms"><span class="dado">${n}</span></div>`).join('')}</div>`;
  let ops = '';
  if (c.t === 'luta') ops = b('lutar', 'Lutar', '', 'prim') + b('atirar', `Atirar (${S.rec.municao} mun.)`, '', '', S.rec.municao < 1) + (c.fugir ? b('fugir', 'Fugir') : '');
  else if (c.t === 'escolha') ops = c.ops.map(o => b('escolha', o.label, `${o.a}${o.arg !== undefined ? ':' + o.arg : ''}`, o.cls || '', !!o.dis)).join('');
  else ops = b('fechar', S.fila.length > 1 ? 'Continuar' : 'Fechar', '', 'prim');
  el.className = 'aberto';
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}">
    ${fechavel ? '<button class="x" data-act="fechar" aria-label="Fechar">×</button>' : ''}
    <div class="fita"></div>
    <svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte || (c.tipo === 'horda' ? 'horda' : c.tipo === 'grupo' ? 'grupo' : 'zumbi')] || ''}</svg>
    <div class="corpo-ev">${c.retrato && c.retrato.ret ? `<div class="foto-ev">${retrato(c.retrato, 54)}</div>` : ''}<h2>${esc(c.titulo)}</h2><div class="txt">${c.texto}</div>${corpo}<div class="ops">${ops}</div></div></div>`;
  const foco = el.querySelector('.ops .btn:not(:disabled)'); if (foco) foco.focus({ preventScroll: true });
}

function renderModal() {
  const m = $('#modal'); let h = '';
  if (!S && UI.modal !== 'regras') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.noite}</svg><h1>Última Quarentena</h1><p class="tag">Dez dias até o helicóptero. A cidade é deles à noite.</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar a partida', '', 'prim') : ''}${b('novo', 'Nova partida', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}</div>${rec ? `<p class="nota">Recorde: <b>${rec}</b> pontos</p>` : ''}</div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário do grupo')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('novo', 'Sim, apagar e começar de novo', '', 'alerta') : b('pedirNovo', 'Nova partida')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Objetivo.</b> Aguentar até o dia do resgate (dia 10, mas o rádio pode mudar isso). O helicóptero pousa ao entardecer; quem estiver no abrigo é salvo.</p>
      <p><b>Manhã.</b> Marque quem sai para a rua (mordidos não saem). Quem fica no abrigo prega tábuas: +1 em alguma barricada cada.</p>
      <p><b>A busca.</b> A equipe sai às 7h e tem 7 turnos de 2 horas até escurecer. Andar para uma quadra vizinha gasta 1 turno; revistar gasta 1 turno. Quadras novas rolam 2 dados: horda, zumbi, silêncio, armadilha, achados ou um sobrevivente. Hospital e delegacia são mais perigosos. O que acharem vai na mochila e só conta quando voltarem ao abrigo. Se a luz acabar fora do abrigo, a equipe passa a noite na rua.</p>
      <p><b>Lutas.</b> Cada um da equipe rola 1 dado; a soma precisa alcançar a força do inimigo. Atirar gasta 1 munição e dá +2 em cada dado. Perder significa ferimentos; um 1 no dado do ataque é mordida.</p>
      <p><b>Barulho.</b> Cada luta faz +1, cada tiro +2. À noite, a horda é 2 dados + barulho do dia + 1 a cada 2 dias passados.</p>
      <p><b>A noite.</b> Coloque cada um numa entrada. Cada defensor rola 1 dado: 3+ derruba um zumbi, 5+ derruba dois. Os que sobrarem batem na barricada e tiram pontos dela. Se a barricada zerar, os mortos entram e atacam. <b>Se três entradas cederem na mesma noite, o abrigo cai.</b></p>
      <p><b>Fome e moral.</b> Cada pessoa no abrigo come 1 comida e bebe 1 água por noite. Faltando, a fome sobe; com fome 3 perde vida. Noites ruins baixam o moral; noites tranquilas sobem. Com moral 0, a pessoa pode ir embora; com moral 3, ganha +1 nas lutas.</p>
      <p><b>Mordidas.</b> De manhã, quem foi mordido precisa de uma decisão: remédio, isolamento ou despedida.</p>
      <p><b>Pontos.</b> Vitória: 100 por sobrevivente resgatado, 10 por dia e 5 por suprimento que sobrou.</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário do grupo</h2><ol class="diario">${S.log.slice().reverse().map(l => `<li><b>Dia ${l.dia}.</b> ${esc(l.txt)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim;
    h = `<div class="janela fim ${f.vitoria ? 'vit' : 'der'}"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[f.vitoria ? 'heli' : 'caveira']}</svg>
      <h2>${f.vitoria ? 'Resgatados!' : 'O abrigo caiu'}</h2><p>${esc(f.texto)}</p>
      ${f.vitoria ? `<p>Salvos: <b>${f.salvos.map(esc).join(', ')}</b>.</p>` : ''}
      ${S.mortos.length ? `<p class="nota">Ficaram pelo caminho: ${S.mortos.map(m => `${esc(m.nome)} (dia ${m.dia}, ${esc(m.causa)})`).join('; ')}.</p>` : ''}
      <p class="nota">Zumbis derrubados: ${S.stats.zumbis} · Buscas: ${S.stats.revistas}${f.vitoria ? ` · Suprimentos sobrando: ${f.itens}` : ''}</p>
      <div class="pontos-fim">${f.pontos}<small>pontos</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota">Recorde: ${f.rec}</p>`}
      <div class="acoes">${b('novo', 'Jogar de novo', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}

function render() {
  const comecaNoite = UI.anim && S && S.fase === 'noite' && !UI.animando && !UI.rapido;
  if (comecaNoite) UI.animando = true;
  renderTopo(); renderMapa(); renderPainel(); renderCard(); renderModal();
  if (comecaNoite) animarNoite();
  else if (UI.anim && S && S.fase === 'noite' && !UI.animando) { if (UI.rapido) { UI.anim = false; cardNoite(); render(); } else animarNoite(); }
}

/* ---------------- salvar ---------------- */
function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && o.fase !== 'fim' ? o : null; } catch (e) { return null; } }

/* ---------------- ações ---------------- */
function aposFila() {
  if (!S || S.fila.length || S.fase === 'fim') return;
  if (!S.sob.length) { fimJogo(false, 'Não sobrou ninguém do grupo.'); return; }
  const a = S.apos; S.apos = null;
  if (a === 'amanhecer') amanhecer();
  checarDia();
}
function act(n, a) {
  switch (n) {
    case 'novo': UI.timers.forEach(clearTimeout); UI.timers = []; UI.animando = false; UI.anim = false; UI.confirmarNovo = false; UI.modal = null; novoJogo(); $('#card').dataset.k = ''; break;
    case 'continuar': S = carregar(); UI.modal = null; if (S) { UI.sel = new Set(S.sob.filter(s => !s.mordido).map(s => s.id).slice(0, 2)); if (S.fase === 'noite') { S.fase = 'noite'; if (!S.fila.length && S.apos !== 'amanhecer') cardNoite(); } } break;
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S ? null : 'inicio'; break;
    case 'verfim': UI.modal = 'fim'; break;
    case 'som': SOM.alternar(); break;
    case 'sel': { const id = +a; if (UI.sel.has(id)) UI.sel.delete(id); else if (UI.sel.size < 3) UI.sel.add(id); break; }
    case 'sair': sair(); break;
    case 'ficar': ficar(); break;
    case 'mover': { const [x, y] = a.split(',').map(Number); mover(x, y); break; }
    case 'revistar': revistar(); break;
    case 'entrar': entrar(); break;
    case 'lutar': case 'atirar': case 'fugir': resolverLuta(n); break;
    case 'escolha': { const [k, arg] = String(a).split(':'); if (k === 'resistir') { S.fila.shift(); cardJa({ t: 'luta', tipo: 'grupo', F: 8, titulo: 'Resistir', texto: 'Vocês pegam o que têm e enfrentam os estranhos na porta.', onde: 'abrigo' }); } else escolher(k, arg); break; }
    case 'fechar': if (S.fila.length) { const c = S.fila[0]; if (c.t === 'info' || c.t === 'res') S.fila.shift(); if (S.fila[0]) SOM.tocar(S.fila[0].som || 'evento'); } break;
    case 'posto': { const [id, k] = a.split(':'); const s = S.sob.find(o => o.id === +id); if (s && S.fase === 'anoitecer') s.posto = k; break; }
    case 'reforcar': reforcar(a); break;
    case 'tratar': tratar(a); break;
    case 'mun': S.usarMun = !S.usarMun; break;
    case 'noite': noite(); break;
  }
  if (S) { while (S.fila[0] && S.fila[0].quem && !S.sob.some(o => o.id === S.fila[0].quem)) S.fila.shift(); aposFila(); }
  salvar(); render();
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.tagName === 'INPUT') { act(el.dataset.act, el.dataset.arg); return; }
  ev.preventDefault(); act(el.dataset.act, el.dataset.arg);
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape') return;
  if (UI.modal && S) { act('fecharModal'); return; }
  const c = S && S.fila[0]; if (c && (c.t === 'info' || c.t === 'res') && !UI.animando) act('fechar');
});

// teste: window.quarentena
window.quarentena = { get S() { return S; }, act, UI, render };

render();
}
