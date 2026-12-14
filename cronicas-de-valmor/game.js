'use strict';
/* Crônicas de Valmor — RPG solo de fantasia.
   Sistema próprio: poças de d6 (5 e 6 = sucesso), Ameaça, manhas nos 1, Fôlego para insistir,
   marcas ganhas nas falhas. Inspirado no "3 Dados uma Vida um RPG", de Tiago Alves (Jogador Solo).
   Estado global S (salvo no navegador) e UI (só da tela). Ações via data-act. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d = n => 1 + Math.floor(Math.random() * n);
const dd = (q, n = 6) => { let t = 0; for (let i = 0; i < q; i++) t += d(n); return t; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHAVE = 'valmor-v1', CHAVE_MORTOS = 'valmor-cemiterio', CHAVE_REC = 'valmor-recorde', CHAVE_SOM = 'valmor-som';
const MOCHILA = 6, CONTRATOS_FINAL = 4;

/* ================= o sistema ================= */
const ATR = { aco: 'Aço', eng: 'Engenho', lume: 'Lume' };
const ATR_DESC = { aco: 'força, armas e resistência', eng: 'astúcia, armadilhas e fugas', lume: 'magia, fé e intuição' };
const ORIGENS = {
  guerreira: { nome: 'Guerreira', aco: 3, eng: 1, lume: 1, talento: 'golpeLargo', desc: 'Lutadora de linha de frente.' },
  ladino: { nome: 'Ladino', aco: 1, eng: 3, lume: 1, talento: 'maosLeves', desc: 'Mãos rápidas, olhos atentos.' },
  arcanista: { nome: 'Arcanista', aco: 1, eng: 1, lume: 3, talento: 'faisca', desc: 'Lança faíscas de pura magia.' },
  cleriga: { nome: 'Clériga', aco: 2, eng: 1, lume: 2, talento: 'prece', desc: 'Luta e cura com a mesma fé.' },
  andarilho: { nome: 'Andarilho', aco: 2, eng: 2, lume: 1, talento: 'faro', desc: 'Conhece o perigo pelo cheiro.' },
};
const TALENTOS = {
  golpeLargo: { nome: 'Golpe Largo', desc: 'Em combate, cada 6 que você tirar causa 2 de dano.' },
  maosLeves: { nome: 'Mãos Leves', desc: '+1 dado para desarmar armadilhas e revistar.' },
  faisca: { nome: 'Faísca', desc: 'Magia: gaste 1 de Lume e ataque com os dados de Lume. Cada 6 causa 2 de dano.' },
  prece: { nome: 'Prece', desc: 'Magia: gaste 1 de Lume, role os dados de Lume e recupere 1 + sucessos de Vigor.' },
  faro: { nome: 'Faro', desc: 'Antes de entrar numa sala nova, gaste 1 de Fôlego para espiar o que há nela.' },
  robusto: { nome: 'Robusto', desc: '+3 de Vigor máximo.' },
  segundoFolego: { nome: 'Segundo Fôlego', desc: '+1 de Fôlego máximo.' },
  sorte: { nome: 'Sorte do Viajante', desc: 'Uma vez por andar, o primeiro 1 que você tirar vira 6.' },
  olhar: { nome: 'Olhar Atento', desc: '+1 dado para decifrar runas e revistar.' },
  escudoLuz: { nome: 'Escudo de Luz', desc: 'Magia: gaste 1 de Lume; o próximo golpe que você levaria é anulado.' },
  furia: { nome: 'Fúria', desc: 'Com 3 de Vigor ou menos, +1 dado de Aço.' },
  curandeiro: { nome: 'Curandeiro', desc: 'Acampar recupera +2 de Vigor.' },
};
const MANHAS = {
  nenhuma: '', veneno: 'Veneno: você perde 1 de Vigor.', enxame: 'Enxame: chama mais um da mesma espécie.',
  furia: 'Fúria: o próximo golpe dele causa +1 de dano.', remontar: 'Remontar: ele recupera 1 de vida.',
  roubo: 'Roubo: leva 1d6 de ouro (você recupera se vencer).', medo: 'Medo: você perde 1 de Fôlego.',
};
// fichas de monstros: vida, dano, ameaça (quantos sucessos você precisa para não ser atingido), manha
const MONSTROS = {
  goblin: { nome: 'Goblin', vida: 3, dano: 1, ameaca: 1, manha: 'roubo' },
  rato: { nome: 'Rato gigante', vida: 2, dano: 1, ameaca: 1, manha: 'veneno' },
  morcegos: { nome: 'Nuvem de morcegos', vida: 2, dano: 1, ameaca: 1, manha: 'medo' },
  esqueleto: { nome: 'Esqueleto', vida: 3, dano: 1, ameaca: 1, manha: 'remontar' },
  bandido: { nome: 'Bandido', vida: 3, dano: 1, ameaca: 1, manha: 'roubo' },
  lobo: { nome: 'Lobo cinzento', vida: 3, dano: 1, ameaca: 1, manha: 'enxame' },
  aranha: { nome: 'Aranha das sombras', vida: 3, dano: 1, ameaca: 1, manha: 'veneno' },
  sapo: { nome: 'Sapo do brejo', vida: 3, dano: 1, ameaca: 1, manha: 'veneno' },
  ogro: { nome: 'Ogro', vida: 6, dano: 2, ameaca: 2, manha: 'furia', elite: true },
  cavaleiro: { nome: 'Cavaleiro ossudo', vida: 5, dano: 2, ameaca: 2, manha: 'remontar', elite: true },
  rainha: { nome: 'Aranha rainha', vida: 5, dano: 2, ameaca: 2, manha: 'veneno', elite: true },
  capitao: { nome: 'Capitão dos saqueadores', vida: 5, dano: 2, ameaca: 2, manha: 'enxame', elite: true },
  bruxa: { nome: 'Bruxa do brejo', vida: 4, dano: 2, ameaca: 2, manha: 'medo', elite: true },
  salamandra: { nome: 'Salamandra de brasa', vida: 5, dano: 2, ameaca: 2, manha: 'furia', elite: true },
};
const LUGARES = [
  { nome: 'Mina Abandonada', lacaios: ['goblin', 'rato', 'morcegos'], elite: 'ogro', chefe: { nome: 'Rei Goblin Dentuço', vida: 9, dano: 2, ameaca: 2, manha: 'enxame', lacaio: 'goblin' } },
  { nome: 'Cripta dos Esquecidos', lacaios: ['esqueleto', 'morcegos', 'rato'], elite: 'cavaleiro', chefe: { nome: 'Senhor da Cripta', vida: 10, dano: 2, ameaca: 2, manha: 'remontar', lacaio: 'esqueleto' } },
  { nome: 'Bosque das Teias', lacaios: ['aranha', 'lobo', 'morcegos'], elite: 'rainha', chefe: { nome: 'Mãe-Teia', vida: 10, dano: 2, ameaca: 2, manha: 'veneno', lacaio: 'aranha' } },
  { nome: 'Forte do Corvo', lacaios: ['bandido', 'lobo', 'bandido'], elite: 'capitao', chefe: { nome: 'Barão Corvo', vida: 10, dano: 2, ameaca: 2, manha: 'roubo', lacaio: 'bandido' } },
  { nome: 'Brejo de Lodo', lacaios: ['sapo', 'rato', 'aranha'], elite: 'bruxa', chefe: { nome: 'Bruxa Anciã do Lodo', vida: 9, dano: 3, ameaca: 2, manha: 'medo', lacaio: 'sapo' } },
  { nome: 'Caverna da Brasa', lacaios: ['goblin', 'morcegos', 'lobo'], elite: 'salamandra', chefe: { nome: 'Dragão Jovem', vida: 12, dano: 3, ameaca: 2, manha: 'furia', lacaio: 'goblin' } },
];
const FINAL = { nome: 'Cripta do Rei Sem Nome', lacaios: ['esqueleto', 'morcegos', 'cavaleiro'], elite: 'cavaleiro', chefe: { nome: 'O Rei Sem Nome', vida: 14, dano: 3, ameaca: 2, manha: 'remontar', lacaio: 'esqueleto' } };
const OBJETIVOS = {
  chefe: { nome: 'Derrotar', desc: l => `Derrote ${l.chefe.nome} na câmara do último andar.` },
  reliquia: { nome: 'Recuperar', desc: () => 'Recupere a relíquia roubada da câmara do último andar.' },
  resgate: { nome: 'Resgatar', desc: () => 'Resgate o prisioneiro guardado na câmara do último andar.' },
  cacada: { nome: 'Caçar', desc: (l, c) => `Derrote ${c.alvo} criaturas em qualquer andar.` },
};
const NOMES_PRESO = ['o filho do moleiro', 'a aprendiz do ferreiro', 'o mensageiro do conde', 'a irmã Clarissa', 'o velho mapeiro'];
const NOMES_RELIQUIA = ['o Cálice de Valmor', 'o Sino de Prata', 'a Coroa de Espinhos', 'o Livro das Marés', 'o Estandarte Antigo'];
const COMPANHEIROS = {
  escudeiro: { nome: 'Bruno, o escudeiro', preco: 20, desc: 'Leva o primeiro golpe de cada combate por você.' },
  batedora: { nome: 'Íris, a batedora', preco: 15, desc: '+1 dado para desarmar armadilhas e revistar.' },
  aprendiz: { nome: 'Teodoro, o aprendiz', preco: 20, desc: '+1 dado em todas as suas magias.' },
};

/* ================= itens ================= */
const NOMES_ARMA = ['Espada curta', 'Machado de mão', 'Lança', 'Maça de ferro', 'Espada longa', 'Martelo de guerra', 'Alfange'];
const NOMES_AMULETO = ['Amuleto de prata', 'Talismã de osso', 'Pingente de âmbar', 'Anel de runas'];
const NOMES_FERR = ['Gazua de mestre', 'Lanterna de óleo', 'Corda e gancho', 'Lupa de cristal'];
let proxItem = 1;
function item(tipo, extra = {}) {
  const base = {
    arma: () => { const boa = extra.boa; return { slot: 'arma', nome: (boa ? 'Fina ' : '') + pick(NOMES_ARMA).toLowerCase().replace(/^./, c => boa ? c : c.toUpperCase()), b: boa ? 2 : 1, valor: boa ? 60 : 30 }; },
    leve: () => ({ slot: 'armadura', nome: pick(['Gibão de couro', 'Cota leve']), tipo: 'leve', valor: 30 }),
    pesada: () => ({ slot: 'armadura', nome: pick(['Cota de malha', 'Armadura de placas']), tipo: 'pesada', valor: 50 }),
    amuleto: () => ({ slot: 'amuleto', nome: pick(NOMES_AMULETO), b: 1, valor: 40 }),
    ferramenta: () => ({ slot: 'ferramenta', nome: pick(NOMES_FERR), b: 1, valor: 30 }),
    pocao: () => ({ slot: 'uso', nome: 'Poção de cura', efeito: 'cura', valor: 10 }),
    tonico: () => ({ slot: 'uso', nome: 'Tônico de Lume', efeito: 'lume', valor: 10 }),
    pergaminho: () => ({ slot: 'uso', nome: 'Pergaminho de fogo', efeito: 'fogo', valor: 20 }),
    racao: () => ({ slot: 'uso', nome: 'Ração de viagem', efeito: 'folego', valor: 5 }),
  }[tipo]();
  return { id: proxItem++, ...base };
}
const SLOT_TXT = { arma: 'Arma', armadura: 'Armadura', amuleto: 'Amuleto', ferramenta: 'Ferramenta' };
function descItem(it) {
  if (it.slot === 'arma') return `+${it.b} dado${it.b > 1 ? 's' : ''} de Aço`;
  if (it.slot === 'amuleto') return '+1 dado de Lume';
  if (it.slot === 'ferramenta') return '+1 dado de Engenho';
  if (it.slot === 'armadura') return it.tipo === 'leve' ? 'anula o 1º golpe de cada combate' : 'anula os 2 primeiros golpes; −1 dado de Engenho';
  return { cura: 'recupera 3 de Vigor', lume: 'recupera 2 de Lume', fogo: 'causa 3 de dano num inimigo', folego: 'recupera 1 de Fôlego' }[it.efeito];
}

/* ================= som ================= */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === '0'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, dur, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); }
  function ruido(dur, v = .12, f = 2400, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02); }
  const sons = {
    dado: () => { for (let i = 0; i < 6; i++) ruido(.03, .13, 2400, 'bandpass', i * .055); },
    golpe: () => { ruido(.12, .3, 300, 'lowpass'); tom(150, .15, 'square', .05, 0, 70); },
    dor: () => { tom(240, .35, 'sawtooth', .06, 0, 110); },
    magia: () => { [660, 880, 1320].forEach((f, i) => tom(f, .3, 'sine', .06, i * .06)); },
    cura: () => { [523, 659, 784].forEach((f, i) => tom(f, .4, 'sine', .06, i * .1)); },
    moeda: () => { tom(1320, .08, 'square', .04); tom(1760, .12, 'square', .04, .07); },
    porta: () => { ruido(.3, .08, 500, 'lowpass'); tom(90, .3, 'triangle', .06); },
    vitoria: () => { [523, 659, 784, 1047].forEach((f, i) => tom(f, .35, 'triangle', .08, i * .12)); },
    morte: () => { [392, 330, 262, 196].forEach((f, i) => tom(f, .6, 'triangle', .07, i * .25)); },
    papel: () => ruido(.18, .06, 3500, 'highpass'),
  };
  return { tocar(n) { try { sons[n] && sons[n](); } catch (e) { } }, get mudo() { return mudo; }, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? '0' : '1'); } catch (e) { } } };
})();

/* ================= estado ================= */
let S = null;
const UI = { modal: null, criar: null, confirmarNovo: false, rapido: false, aba: 'contratos' };
const H = () => S.heroi;
const tem = t => S && S.heroi && S.heroi.talentos.includes(t);
const comp = c => S.companheiro === c;
function card(c) { S.fila.push(c); if (S.fila.length === 1) SOM.tocar(c.som || 'papel'); }
function cardJa(c) { S.fila.unshift(c); SOM.tocar(c.som || 'papel'); }
function diario(t) { S.diario.push(t); if (S.diario.length > 150) S.diario.shift(); }

function novoHeroi(nome, origem, livre) {
  const O = ORIGENS[origem], h = { nome, origem, aco: O.aco, eng: O.eng, lume: O.lume, nivel: 1, marcas: 0, talentos: [O.talento], equip: { arma: null, armadura: null, amuleto: null, ferramenta: null }, mochila: [], ouro: 0 };
  h[livre] = Math.min(3, h[livre] + 1);
  h.vigorMax = 6 + h.aco; h.vigor = h.vigorMax; h.folegoMax = 3; h.folego = 3; h.lumeMax = h.lume * 2; h.lumePts = h.lumeMax;
  return h;
}
function novoJogo(nome, origem, livre, destino) {
  S = { v: 1, heroi: novoHeroi(nome, origem, livre), local: 'cidade', contratos: [], feitos: 0, contrato: null, dg: null, comb: null, fila: [], diario: [], companheiro: null, venceu: false, proxItem: 1, destino };
  const h = H();
  h.ouro = destino.reduce((a, b) => a + b, 0) * 2;
  h.equip.arma = item('arma'); h.mochila.push(item('pocao'));
  gerarContratos();
  diario(`${h.nome}, ${ORIGENS[origem].nome.toLowerCase()}, chegou a Valmor com ${h.ouro} de ouro.`);
  card({ arte: 'cidade', titulo: 'Valmor', texto: `A cidade de Valmor vive cercada de ruínas e masmorras. No quadro de contratos da praça, sempre há trabalho para quem tem coragem.<br><br>Cumpra <b>${CONTRATOS_FINAL} contratos</b> para ganhar fama suficiente e enfrentar o perigo que assombra o reino: <b>a Cripta do Rei Sem Nome</b>.<br><br>Você tem <b>uma única vida</b>.` });
}

/* ================= dados ================= */
function bonusDados(atr, contexto) {
  const h = H(); let b = 0;
  if (atr === 'aco') { if (h.equip.arma) b += h.equip.arma.b; if (tem('furia') && h.vigor <= 3) b++; }
  if (atr === 'lume') { if (h.equip.amuleto) b++; if (contexto === 'magia' && comp('aprendiz')) b++; }
  if (atr === 'eng') { if (h.equip.ferramenta) b++; if (h.equip.armadura && h.equip.armadura.tipo === 'pesada') b--; }
  if (contexto === 'armadilha' || contexto === 'revistar') { if (tem('maosLeves')) b++; if (comp('batedora')) b++; }
  if ((contexto === 'runa' || contexto === 'revistar') && tem('olhar')) b++;
  return b;
}
const pocaDe = (atr, ctx) => Math.max(1, Math.min(6, H()[atr] + bonusDados(atr, ctx)));
function rolar(n) {
  const r = Array.from({ length: n }, () => d(6));
  if (tem('sorte') && S.dg && !S.dg.sorteUsada) { const i = r.indexOf(1); if (i >= 0) { r[i] = 6; S.dg.sorteUsada = true; UI.sorteAgora = true; } }
  return r;
}
const sucessos = r => r.filter(x => x >= 5).length;

/* Testes fora do combate: o card mostra os dados e deixa insistir com Fôlego. */
function teste(atr, ctx, precisa, aoResolver, titulo, texto, arte) {
  const n = pocaDe(atr, ctx), r = rolar(n);
  SOM.tocar('dado');
  S.teste = { atr, ctx, precisa, r, aoResolver, insistiu: false };
  card({ tipo: 'teste', titulo, texto, arte });
}
function insistir() {
  const t = S.teste, h = H(); if (!t || h.folego < 1 || t.insistiu || sucessos(t.r) >= t.precisa) return;
  h.folego--; t.insistiu = true; t.r = t.r.map(x => x >= 5 ? x : d(6)); SOM.tocar('dado');
}
function concluirTeste() {
  const t = S.teste; if (!t) return;
  S.teste = null; S.fila.shift();
  const s = sucessos(t.r), ok = s >= t.precisa;
  if (s === 0) ganharMarca();
  RESOLVE[t.aoResolver](ok, s, t);
}
function ganharMarca() { H().marcas++; }
const marcasParaNivel = () => 3 + H().nivel * 2;

/* ================= cidade ================= */
function gerarContratos() {
  const f = S.feitos, out = [];
  if (f >= CONTRATOS_FINAL) out.push({ final: true, lugar: -1, obj: 'chefe', andares: 3, ouro: 200, marcas: 6 });
  while (out.length < 3) {
    const lugar = d(LUGARES.length) - 1, obj = pick(['chefe', 'reliquia', 'resgate', 'cacada']);
    const andares = Math.min(3, 1 + Math.floor((f + d(3) - 1) / 2));
    const c = { lugar, obj, andares, ouro: 15 + andares * 15 + d(6) * 2, marcas: andares + 1 };
    if (obj === 'cacada') { c.andares = Math.min(2, andares); c.alvo = 3 + c.andares * 2; }
    if (obj === 'resgate') c.quem = pick(NOMES_PRESO);
    if (obj === 'reliquia') c.oque = pick(NOMES_RELIQUIA);
    if (out.some(o => o.lugar === lugar)) continue;
    out.push(c);
  }
  S.contratos = out;
}
const lugarDe = c => c.final ? FINAL : LUGARES[c.lugar];
function descContrato(c) {
  const L = lugarDe(c);
  if (c.final) return `Desça os 3 andares da ${L.nome} e derrote ${L.chefe.nome}.`;
  if (c.obj === 'chefe') return `Derrote ${L.chefe.nome}, no ${c.andares}º andar.`;
  if (c.obj === 'reliquia') return `Recupere ${c.oque}, escondido no ${c.andares}º andar.`;
  if (c.obj === 'resgate') return `Resgate ${c.quem}, preso no ${c.andares}º andar.`;
  return `Derrote ${c.alvo} criaturas.`;
}
function aceitar(i) {
  const c = S.contratos[+i]; if (!c || S.local !== 'cidade' || S.fila.length) return;
  S.contrato = { ...c, prog: 0, concluido: false };
  S.local = 'estrada';
  diario(`Contrato aceito: ${descContrato(c)}`);
  eventoEstrada('ida');
}
function eventoEstrada(sentido) {
  const r = d(6), L = lugarDe(S.contrato);
  S.aposEstrada = sentido;
  if (r === 1) {
    card({ arte: 'estrada', titulo: 'Emboscada na estrada!', texto: 'Bandidos saltam de trás das pedras.', som: 'golpe' });
    iniciarCombate([criar('bandido'), ...(S.contrato.andares >= 2 ? [criar('bandido')] : [])], { estrada: true });
    return;
  }
  if (r === 2) { card({ arte: 'estrada', titulo: 'Mercador ambulante', texto: 'Um mercador de carroça oferece uma poção de cura por 8 de ouro.', ops: [{ a: 'comprarEstrada', label: 'Comprar (8 ouro)', dis: H().ouro < 8 }, { a: 'seguirEstrada', label: 'Seguir viagem' }] }); return; }
  if (r === 3) { H().folego = Math.max(0, H().folego - 1); card({ arte: 'estrada', titulo: 'Chuva fria', texto: 'Uma chuva gelada a viagem inteira. Você chega cansado: <b>−1 de Fôlego</b>.' }); }
  else if (r === 4) { H().vigor = Math.min(H().vigorMax, H().vigor + 1); card({ arte: 'estrada', titulo: 'Uma fonte no caminho', texto: 'Água limpa e uma sombra boa: <b>+1 de Vigor</b>.' }); }
  else card({ arte: 'estrada', titulo: sentido === 'ida' ? `A caminho: ${L.nome}` : 'De volta a Valmor', texto: 'A viagem foi tranquila.' });
  S.apos = sentido === 'ida' ? 'entrar' : 'cidade';
}
function voltarCidade() {
  const c = S.contrato, h = H();
  S.local = 'cidade'; S.dg = null;
  if (c && c.concluido) {
    h.ouro += c.ouro; h.marcas += c.marcas; S.feitos++;
    if (c.final) { S.venceu = true; diario(`${h.nome} derrotou o Rei Sem Nome!`); fimJogo(true); return; }
    diario(`Contrato cumprido: +${c.ouro} de ouro, +${c.marcas} marcas.`);
    card({ arte: 'cidade', titulo: 'Contrato cumprido!', texto: `O povo de Valmor comemora. Você recebe <b>${c.ouro} de ouro</b> e <b>${c.marcas} marcas</b> de experiência.${S.feitos === CONTRATOS_FINAL ? '<br><br><b>Sua fama chegou ao castelo. Um novo contrato apareceu no quadro: a Cripta do Rei Sem Nome.</b>' : ''}`, bom: true, som: 'moeda' });
  } else if (c) {
    diario('Voltamos a Valmor sem cumprir o contrato.');
    card({ arte: 'cidade', titulo: 'De volta a Valmor', texto: 'Você voltou sem cumprir o contrato. Pelo menos está vivo.' });
  }
  S.contrato = null; S.companheiro = null;
  gerarContratos();
}

/* ================= masmorra ================= */
function entrarMasmorra() {
  S.local = 'masmorra';
  S.dg = { andar: 1, mapa: {}, pos: '0,0', ant: null, salas: 0, acampou: false, sorteUsada: false, esp: {} };
  S.dg.mapa['0,0'] = { t: 'entrada', feito: true };
  SOM.tocar('porta');
  const L = lugarDe(S.contrato);
  card({ arte: 'masmorra', titulo: L.nome, texto: `${descContrato(S.contrato)}<br><br>Clique numa porta do mapa para avançar. Cada sala nova é revelada quando você entra.` });
}
function gerarSala() {
  const g = S.dg, c = S.contrato, ultimo = g.andar >= c.andares, r = dd(2);
  // cada andar tem uma única saída: a escada, ou a câmara do contrato no último andar (a caçada não tem câmara)
  const saida = ultimo ? (c.obj !== 'cacada' ? 'camara' : null) : 'escada';
  if (saida && !g.saida && g.salas >= 4 && (r >= 11 || g.salas >= 9)) { g.saida = true; return { t: saida }; }
  if (r === 2) return { t: 'emboscada' };
  if (r <= 4) return { t: 'monstro' };
  if (r === 5) return { t: 'armadilha' };
  if (r <= 7) return { t: g.andar >= 2 && r === 6 && d(2) === 1 ? 'monstro' : 'vazia' };
  if (r === 8) return { t: 'runa' };
  if (r === 9) return { t: 'tesouro' };
  if (r === 10) return { t: 'elite' };
  if (r === 11) return { t: 'santuario' };
  return { t: 'vazia' };
}
const viz = k => { const [x, y] = k.split(',').map(Number); return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(p => p.join(',')); };
function espiar(k) {
  const g = S.dg; if (!tem('faro') || H().folego < 1 || g.mapa[k] || S.fila.length || (g.esp && g.esp[k])) return;
  H().folego--; g.esp = g.esp || {}; g.esp[k] = gerarSala();
}
function mover(k) {
  const g = S.dg; if (!g || S.fila.length || S.comb || !viz(g.pos).includes(k)) return;
  if (g.mapa[g.pos].bloqueio) return;
  g.ant = g.pos; g.pos = k;
  if (g.mapa[k]) { SOM.tocar('porta'); const v = g.mapa[k]; if (!v.feito && ['monstro', 'elite', 'emboscada', 'camara'].includes(v.t)) chegarSala(v, true); return; }
  const sala = g.esp && g.esp[k] ? g.esp[k] : gerarSala();
  if (g.esp) delete g.esp[k]; g.salas++; g.mapa[k] = { ...sala, feito: ['vazia', 'escada'].includes(sala.t) }; UI.nova = k;
  SOM.tocar('porta');
  chegarSala(g.mapa[k]);
}
function criar(chave, extra = {}) { const M = MONSTROS[chave]; return { ...M, max: M.vida, ...extra }; }
function chegarSala(s, revisita) {
  const L = lugarDe(S.contrato), a = S.dg.andar;
  const mais = m => ({ ...m, vida: m.vida + (a - 1), max: m.vida + (a - 1), ameaca: a === 1 ? 1 : m.ameaca });
  if (s.t === 'monstro') { const n = a >= 3 && d(2) === 1 ? 2 : 1; iniciarCombate(Array.from({ length: n }, () => mais(criar(pick(L.lacaios))))); }
  else if (s.t === 'elite') iniciarCombate([mais(criar(L.elite))]);
  else if (s.t === 'emboscada') { const m = mais(criar(pick(L.lacaios))); if (!revisita) card({ arte: 'masmorra', titulo: 'Emboscada!', texto: levarGolpe(m.dano, `${m.nome} atacou de surpresa`), bom: false, som: 'golpe' }); iniciarCombate([m]); }
  else if (s.t === 'armadilha') teste('eng', 'armadilha', 1, 'armadilha', 'Armadilha!', `Um clique sob o seu pé. Role Engenho para escapar (precisa de 1 sucesso). Se falhar: <b>${1 + a} de dano</b>.`, 'armadilha');
  else if (s.t === 'escada') card({ arte: 'escada', titulo: 'Uma escada para baixo', texto: `A escada desce para o ${a + 1}º andar. Você pode descer agora ou explorar mais este andar.` });
  else if (s.t === 'camara') {
    const c = S.contrato;
    if (c.obj === 'chefe' || c.final) { const menos = c.final ? 0 : (3 - c.andares) * 2, ch = { ...L.chefe, vida: L.chefe.vida - menos, dano: c.final || c.andares >= 2 ? L.chefe.dano : 2, chefe: true }; ch.max = ch.vida; card({ arte: 'chefe', titulo: L.chefe.nome, texto: `No fundo da câmara, ${L.chefe.nome} se levanta.`, som: 'golpe' }); iniciarCombate([ch], { camara: true }); }
    else { const guarda = mais(criar(L.elite)); card({ arte: 'chefe', titulo: 'A câmara', texto: `${c.obj === 'resgate' ? `${esc(c.quem)} está amarrado num canto.` : `${esc(c.oque)} brilha sobre um pedestal.`} Mas ${guarda.nome} guarda a câmara.`, som: 'golpe' }); iniciarCombate([guarda], { camara: true }); }
  }
}

/* ================= combate ================= */
function iniciarCombate(inimigos, extra = {}) {
  S.comb = { inimigos, fase: 'escolher', r: null, log: [], furia: 0, armadura: 0, escudo: false, escudeiro: comp('escudeiro'), roubado: 0, ...extra };
  const a = H().equip.armadura; if (a) S.comb.armadura = a.tipo === 'pesada' ? 2 : 1;
  S.comb.log.push(inimigos.length > 1 ? `${inimigos.length} inimigos!` : `${inimigos[0].nome} (vida ${inimigos[0].vida}, ameaça ${inimigos[0].ameaca}).`);
}
const vivosC = () => S.comb.inimigos.filter(m => m.vida > 0);
const ameacaAtual = () => Math.max(...vivosC().map(m => m.ameaca));
function levarGolpe(dano, porque) {
  const c = S.comb, h = H();
  if (c && c.escudo) { c.escudo = false; return `${porque}, mas o Escudo de Luz anulou o golpe.`; }
  if (c && c.escudeiro) { c.escudeiro = false; return `${porque}, mas Bruno entrou na frente com o escudo.`; }
  if (c && c.armadura > 0) { c.armadura--; return `${porque}, mas a armadura segurou o golpe.`; }
  h.vigor = Math.max(0, h.vigor - dano); SOM.tocar('dor');
  return `${porque}: <b>−${dano} de Vigor</b>.`;
}
function acaoCombate(tipo) {
  const c = S.comb, h = H(); if (!c || c.fase !== 'escolher') return;
  let atr = 'aco', ctx = 'luta';
  if (tipo === 'faisca' || tipo === 'prece' || tipo === 'escudo') { if (h.lumePts < 1) return; h.lumePts--; atr = 'lume'; ctx = 'magia'; SOM.tocar('magia'); }
  if (tipo === 'escudo') { c.escudo = true; c.log.push('Uma luz dourada envolve você: o próximo golpe será anulado.'); return; }
  if (tipo === 'fugir') { atr = 'eng'; ctx = 'fuga'; }
  const n = pocaDe(atr, ctx);
  c.r = rolar(n); c.tipo = tipo; c.insistiu = false; c.fase = 'rolado'; c.sorte = UI.sorteAgora; UI.sorteAgora = false;
  SOM.tocar('dado');
}
function insistirComb() {
  const c = S.comb, h = H(); if (!c || c.fase !== 'rolado' || c.insistiu || h.folego < 1) return;
  h.folego--; c.insistiu = true; c.r = c.r.map(x => x >= 5 ? x : d(6)); SOM.tocar('dado');
}
function resolverRodada() {
  const c = S.comb, h = H(); if (!c || c.fase !== 'rolado') return;
  const r = c.r, s = sucessos(r), seis = r.filter(x => x === 6).length, uns = r.filter(x => x === 1).length;
  const log = [];
  if (s === 0) ganharMarca();
  const alvo = vivosC()[0];
  if (c.tipo === 'fugir') {
    if (s >= 1) { log.push('Você escapou para a sala anterior!'); c.fugiu = true; }
    else log.push(levarGolpe(alvo.dano + c.furia, `${alvo.nome} acertou você na fuga`));
  } else if (c.tipo === 'prece') {
    const cura = 1 + s; h.vigor = Math.min(h.vigorMax, h.vigor + cura); log.push(`Sua prece fecha as feridas: <b>+${cura} de Vigor</b>.`); SOM.tocar('cura');
  } else {
    const dobra = c.tipo === 'faisca' || tem('golpeLargo') && c.tipo === 'atacar';
    let dano = s + (dobra ? seis : 0);
    while (dano > 0 && vivosC().length) { const m = vivosC()[0], tira = Math.min(dano, m.vida); m.vida -= tira; dano -= tira; log.push(`${c.tipo === 'faisca' ? 'A faísca' : 'Seu golpe'} acerta ${m.nome}: −${tira}.`); if (m.vida <= 0) log.push(`<b>${m.nome} caiu!</b>`); }
    if (s === 0) log.push('Você errou.');
    if (s) SOM.tocar('golpe');
  }
  // os 1 despertam a manha do inimigo da frente
  const frente = vivosC()[0];
  if (uns && frente && !c.fugiu && frente.manha !== 'nenhuma') {
    const m = frente.manha;
    if (m === 'veneno') { h.vigor = Math.max(0, h.vigor - 1); log.push(`<span class="manha">Veneno de ${frente.nome}: −1 de Vigor.</span>`); }
    else if (m === 'enxame' && c.inimigos.length < 4) { const base = frente.lacaio ? MONSTROS[frente.lacaio] : frente; c.inimigos.push({ ...base, vida: base.max || base.vida, max: base.max || base.vida, elite: false, chefe: false, manha: base.manha === 'enxame' ? 'nenhuma' : base.manha }); log.push(`<span class="manha">${frente.nome} chamou reforço!</span>`); }
    else if (m === 'furia') { c.furia++; log.push(`<span class="manha">${frente.nome} ficou furioso: +1 de dano.</span>`); }
    else if (m === 'remontar' && frente.vida < frente.max) { frente.vida++; log.push(`<span class="manha">${frente.nome} se recompõe: +1 de vida.</span>`); }
    else if (m === 'roubo' && h.ouro > 0) { const q = Math.min(h.ouro, d(6)); h.ouro -= q; c.roubado += q; log.push(`<span class="manha">${frente.nome} roubou ${q} de ouro!</span>`); }
    else if (m === 'medo' && h.folego > 0) { h.folego--; log.push(`<span class="manha">Medo: −1 de Fôlego.</span>`); }
  }
  // o contra-ataque: se você não atingiu a Ameaça
  if (!c.fugiu && vivosC().length && c.tipo !== 'fugir') {
    if (s < ameacaAtual()) {
      const f = vivosC()[0], extra = vivosC().length - 1;
      log.push(levarGolpe(f.dano + c.furia + extra, `${f.nome}${extra ? ' e os outros' : ''} revidou`));
      if (c.furia) c.furia = 0;
    } else log.push('Você se defendeu bem: nenhum golpe passou.');
  }
  c.log = log; c.fase = 'escolher'; c.r = null;
  if (h.vigor <= 0) return morrer(`caiu em combate contra ${(frente || alvo).nome}`);
  if (c.fugiu) { S.comb = null; if (c.estrada) S.apos = S.aposEstrada === 'ida' ? 'entrar' : 'cidade'; else if (S.dg) S.dg.pos = S.dg.ant || S.dg.pos; return; }
  if (!vivosC().length) vencerCombate();
}
function usarItemComb(id) {
  const c = S.comb, h = H(); if (!c || c.fase !== 'escolher') return;
  const it = h.mochila.find(x => x.id === +id); if (!it || it.slot !== 'uso') return;
  usarItem(it.id);
  if (it.efeito === 'fogo') { const m = vivosC()[0]; m.vida = Math.max(0, m.vida - 3); c.log = [`O pergaminho explode em chamas: ${m.nome} −3.`]; if (!vivosC().length) vencerCombate(); }
  else c.log = [`Você usou ${it.nome}.`];
}
function vencerCombate() {
  const c = S.comb, h = H();
  let ouro = c.roubado;
  c.inimigos.forEach(m => { ouro += m.chefe ? 20 + dd(2) : m.elite ? dd(2) + 3 : d(6); });
  h.ouro += ouro; SOM.tocar('moeda');
  const ct = S.contrato;
  let txt = `Vitória! Você recolhe <b>${ouro} de ouro</b>.`;
  if (ct && ct.obj === 'cacada' && !ct.concluido) { ct.prog += c.inimigos.length; if (ct.prog >= ct.alvo) { ct.concluido = true; txt += `<br><b>Caçada completa (${ct.alvo} criaturas)!</b> Volte a Valmor para receber.`; } else txt += `<br>Caçada: ${ct.prog}/${ct.alvo}.`; }
  if (c.inimigos.some(m => m.chefe)) h.marcas += 2;
  if (c.camara && ct) {
    ct.concluido = true;
    if (ct.obj === 'reliquia') txt += `<br><b>Você recuperou ${esc(ct.oque)}!</b>`;
    else if (ct.obj === 'resgate') txt += `<br><b>Você libertou ${esc(ct.quem)}!</b>`;
    else txt += '<br><b>O chefe foi derrotado!</b>';
    txt += ' Agora é só voltar a Valmor.';
  }
  const estrada = c.estrada;
  S.comb = null;
  if (S.dg && S.dg.mapa[S.dg.pos]) S.dg.mapa[S.dg.pos].feito = true;
  diario(`Vencemos: ${c.inimigos.map(m => m.nome).join(', ')}.`);
  card({ arte: 'vitoria', titulo: 'Vitória', texto: txt, bom: true, som: 'vitoria' });
  if (estrada) S.apos = S.aposEstrada === 'ida' ? 'entrar' : 'cidade';
}
function morrer(causa) {
  const h = H();
  S.comb = null; S.fila = []; S.teste = null;
  let lista = []; try { lista = JSON.parse(localStorage.getItem(CHAVE_MORTOS)) || []; } catch (e) { }
  lista.unshift({ nome: h.nome, origem: ORIGENS[h.origem].nome, nivel: h.nivel, feitos: S.feitos, causa, ouro: h.ouro });
  try { localStorage.setItem(CHAVE_MORTOS, JSON.stringify(lista.slice(0, 20))); } catch (e) { }
  S.morte = causa;
  fimJogo(false);
}
function fimJogo(venceu) {
  const h = H(), pontos = S.feitos * 50 + h.nivel * 20 + h.ouro + (venceu ? 300 : 0);
  let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
  if (pontos > rec) try { localStorage.setItem(CHAVE_REC, String(pontos)); } catch (e) { }
  S.fim = { venceu, pontos, novoRec: pontos > rec, rec: Math.max(rec, pontos) };
  S.local = 'fim'; S.fila = []; UI.modal = 'fim';
  SOM.tocar(venceu ? 'vitoria' : 'morte');
}

/* ================= salas: ações ================= */
const RESOLVE = {
  armadilha(ok) {
    const s = S.dg.mapa[S.dg.pos], a = S.dg.andar; s.feito = true;
    if (ok) cardJa({ arte: 'armadilha', titulo: 'Escapou!', texto: 'Você travou o mecanismo a tempo. A armadilha está desarmada.', bom: true });
    else { const t = levarGolpe(1 + a, 'Lâminas saltaram da parede'); cardJa({ arte: 'armadilha', titulo: 'A armadilha disparou', texto: t, bom: false }); if (H().vigor <= 0) morrer('caiu numa armadilha'); }
  },
  revistar(ok) {
    const s = S.dg.mapa[S.dg.pos]; s.revistada = true;
    if (ok) achado('Revistando a sala');
    else cardJa({ arte: 'masmorra', titulo: 'Nada aqui', texto: 'Só poeira e ossos velhos.' });
  },
  runa(ok, n) {
    const s = S.dg.mapa[S.dg.pos], h = H(); s.feito = true;
    if (ok) { h.lumePts = h.lumeMax; h.marcas += 1; cardJa({ arte: 'runa', titulo: 'A runa se acende', texto: `Você decifra a inscrição antiga. Seu Lume se renova (<b>Lume cheio</b>) e você aprende algo: <b>+1 marca</b>.`, bom: true, som: 'magia' }); }
    else { h.vigor = Math.max(0, h.vigor - 1); cardJa({ arte: 'runa', titulo: 'Um choque!', texto: 'A runa rejeita você com uma descarga: <b>−1 de Vigor</b>.', bom: false }); if (h.vigor <= 0) morrer('foi fulminado por uma runa'); }
    void n;
  },
  bau(ok) {
    const s = S.dg.mapa[S.dg.pos]; s.feito = true;
    if (!ok) { const t = levarGolpe(2, 'Uma agulha envenenada saltou do baú'); if (H().vigor <= 0) return morrer('abriu o baú errado'); cardJa({ arte: 'tesouro', titulo: 'Baú armadilhado', texto: t + ' Mas o baú está aberto.', bom: false }); }
    achado('Dentro do baú');
  },
};
function achado(onde) {
  const r = dd(2), h = H(), a = S.dg ? S.dg.andar : 1;
  let it = null, txt;
  if (r <= 4) { const o = dd(2) + a * 2; h.ouro += o; txt = `${o} de ouro`; SOM.tocar('moeda'); }
  else if (r <= 6) it = item('pocao');
  else if (r === 7) { const o = dd(3) + 5; h.ouro += o; txt = `${o} de ouro`; SOM.tocar('moeda'); }
  else if (r === 8) it = item(d(2) === 1 ? 'tonico' : 'racao');
  else if (r === 9) it = item('arma', { boa: a >= 2 && d(6) >= 4 });
  else if (r === 10) it = item(d(3) === 3 ? 'pesada' : 'leve');
  else if (r === 11) it = item(d(2) === 1 ? 'amuleto' : 'ferramenta');
  else { it = item('pergaminho'); h.ouro += 10; }
  if (it) txt = guardar(it);
  cardJa({ arte: 'tesouro', titulo: onde, texto: `Você encontrou: <b>${txt}</b>.`, bom: true });
}
function guardar(it) {
  const h = H();
  if (it.slot !== 'uso' && !h.equip[it.slot]) { h.equip[it.slot] = it; return `${it.nome} (${descItem(it)}), já equipado`; }
  if (h.mochila.length < MOCHILA) { h.mochila.push(it); return `${it.nome} (${descItem(it)}), guardado na mochila`; }
  return `${it.nome}, mas a mochila está cheia e ficou para trás`;
}
const podeRevistar = s => !s.revistada && !['escada', 'camara', 'tesouro', 'runa', 'santuario'].includes(s.t) && (!['monstro', 'elite', 'emboscada', 'armadilha'].includes(s.t) || s.feito);
function acaoSala(a) {
  const g = S.dg, s = g && g.mapa[g.pos], h = H(); if (!s || S.fila.length || S.comb) return;
  if (a === 'revistar' && podeRevistar(s)) teste('eng', 'revistar', 1, 'revistar', 'Revistando a sala', 'Role Engenho (precisa de 1 sucesso).', 'masmorra');
  else if (a === 'acampar' && s.t === 'vazia' && !g.acampou) {
    g.acampou = true; const cura = 2 + (tem('curandeiro') ? 2 : 0);
    h.vigor = Math.min(h.vigorMax, h.vigor + cura); h.folego = Math.min(h.folegoMax, h.folego + 1); h.lumePts = Math.min(h.lumeMax, h.lumePts + 1); SOM.tocar('cura');
    if (d(6) === 1) { card({ arte: 'masmorra', titulo: 'Acordou com barulho', texto: `Você descansou (+${cura} de Vigor, +1 de Fôlego e de Lume), mas algo farejou a fogueira…`, som: 'golpe' }); iniciarCombate([criar(pick(lugarDe(S.contrato).lacaios))]); }
    else card({ arte: 'masmorra', titulo: 'Acampamento', texto: `Uma pequena fogueira e algumas horas de sono: <b>+${cura} de Vigor</b>, <b>+1 de Fôlego</b> e <b>+1 de Lume</b>.`, bom: true });
  }
  else if (a === 'runa' && s.t === 'runa' && !s.feito) teste(h.lume >= h.eng ? 'lume' : 'eng', 'runa', 2, 'runa', 'A runa antiga', `Você tenta decifrar a runa com ${h.lume >= h.eng ? 'Lume' : 'Engenho'} (precisa de <b>2 sucessos</b>). Se errar, leva um choque.`, 'runa');
  else if (a === 'bau' && s.t === 'tesouro' && !s.feito) { if (d(6) <= 2) teste('eng', 'armadilha', 1, 'bau', 'O baú tem uma trava estranha', 'Role Engenho para abrir com cuidado (precisa de 1 sucesso).', 'tesouro'); else { s.feito = true; achado('Dentro do baú'); } }
  else if (a === 'rezar' && s.t === 'santuario' && !s.feito) { s.feito = true; h.vigor = Math.min(h.vigorMax, h.vigor + 2); h.lumePts = Math.min(h.lumeMax, h.lumePts + 1); SOM.tocar('cura'); card({ arte: 'runa', titulo: 'Santuário', texto: 'Uma estátua antiga, ainda com velas acesas. Você reza um pouco: <b>+2 de Vigor, +1 de Lume</b>.', bom: true }); }
  else if (a === 'descer' && s.t === 'escada') { g.andar++; g.mapa = { '0,0': { t: 'entrada', feito: true } }; g.pos = '0,0'; g.ant = null; g.salas = 0; g.acampou = false; g.sorteUsada = false; g.saida = false; g.esp = {}; SOM.tocar('porta'); card({ arte: 'escada', titulo: `${g.andar}º andar`, texto: `Você desce para o ${g.andar}º andar. Os inimigos aqui são mais duros (+${g.andar - 1} de vida).` }); }
  else if (a === 'sair') {
    if (!S.contrato.concluido && !UI.confirmarSaida) { UI.confirmarSaida = true; return; }
    UI.confirmarSaida = false; S.local = 'estrada'; S.dg = null; eventoEstrada('volta');
  }
}
function usarItem(id) {
  const h = H(), i = h.mochila.findIndex(x => x.id === +id); if (i < 0) return;
  const it = h.mochila[i];
  if (it.slot !== 'uso') { const velho = h.equip[it.slot]; h.equip[it.slot] = it; h.mochila.splice(i, 1); if (velho) h.mochila.push(velho); SOM.tocar('papel'); return; }
  if (it.efeito === 'cura') { h.vigor = Math.min(h.vigorMax, h.vigor + 3); SOM.tocar('cura'); }
  else if (it.efeito === 'lume') { h.lumePts = Math.min(h.lumeMax, h.lumePts + 2); SOM.tocar('magia'); }
  else if (it.efeito === 'folego') { h.folego = Math.min(h.folegoMax, h.folego + 1); SOM.tocar('cura'); }
  else if (it.efeito === 'fogo' && !S.comb) return;
  h.mochila.splice(i, 1);
}
function largar(id) { const h = H(), i = h.mochila.findIndex(x => x.id === +id); if (i >= 0) h.mochila.splice(i, 1); }

/* ================= cidade: lojas ================= */
const LOJA = [
  { k: 'pocao', preco: 10 }, { k: 'tonico', preco: 10 }, { k: 'racao', preco: 5 }, { k: 'pergaminho', preco: 25 },
  { k: 'arma', preco: 30 }, { k: 'armaBoa', preco: 80 }, { k: 'leve', preco: 30 }, { k: 'pesada', preco: 55 }, { k: 'amuleto', preco: 45 }, { k: 'ferramenta', preco: 35 },
];
const NOME_LOJA = { pocao: 'Poção de cura', tonico: 'Tônico de Lume', racao: 'Ração de viagem', pergaminho: 'Pergaminho de fogo', arma: 'Arma comum', armaBoa: 'Arma fina', leve: 'Armadura leve', pesada: 'Armadura pesada', amuleto: 'Amuleto', ferramenta: 'Ferramenta' };
function comprar(k) {
  const L = LOJA.find(x => x.k === k), h = H(); if (!L || h.ouro < L.preco || S.local !== 'cidade') return;
  const it = k === 'armaBoa' ? item('arma', { boa: true }) : item(k);
  if (it.slot === 'uso' && h.mochila.length >= MOCHILA) return;
  h.ouro -= L.preco; SOM.tocar('moeda');
  const txt = guardar(it); UI.msg = `Comprado: ${txt}.`;
}
function vender(id) {
  const h = H(), i = h.mochila.findIndex(x => x.id === +id); if (i < 0 || S.local !== 'cidade') return;
  const v = Math.max(1, Math.floor(h.mochila[i].valor / 2)); h.ouro += v; UI.msg = `Vendido: ${h.mochila[i].nome} por ${v} de ouro.`; h.mochila.splice(i, 1); SOM.tocar('moeda');
}
function estalagem() { const h = H(); if (h.ouro < 5) return; h.ouro -= 5; h.vigor = h.vigorMax; h.folego = h.folegoMax; h.lumePts = h.lumeMax; SOM.tocar('cura'); UI.msg = 'Uma cama de verdade e uma sopa quente: tudo recuperado.'; }
function contratar(k) { const C = COMPANHEIROS[k], h = H(); if (!C || h.ouro < C.preco || S.companheiro) return; h.ouro -= C.preco; S.companheiro = k; SOM.tocar('moeda'); UI.msg = `${C.nome} vai com você no próximo contrato.`; }
function treinar(escolha) {
  const h = H(); if (h.marcas < marcasParaNivel()) return;
  if (['aco', 'eng', 'lume'].includes(escolha)) { if (h[escolha] >= 4) return; h[escolha]++; if (escolha === 'aco') { h.vigorMax++; h.vigor++; } if (escolha === 'lume') { h.lumeMax += 2; h.lumePts += 2; } }
  else if (escolha === 'vigor') { h.vigorMax += 2; h.vigor += 2; }
  else if (TALENTOS[escolha] && !h.talentos.includes(escolha)) { h.talentos.push(escolha); if (escolha === 'robusto') { h.vigorMax += 3; h.vigor += 3; } if (escolha === 'segundoFolego') { h.folegoMax++; h.folego++; } }
  else return;
  h.marcas -= marcasParaNivel(); h.nivel++; SOM.tocar('vitoria');
  UI.msg = `${h.nome} chegou ao nível ${h.nivel}!`;
  diario(`${h.nome} chegou ao nível ${h.nivel}.`);
}

/* ================= desenho ================= */
function rnd(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - .5; }; }
function rough(x, y, w, h, seed, j = 2.5) { const r = rnd(seed), p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => [a + r() * j, b + r() * j]); return `M${p[0]} L${p[1]} L${p[2]} L${p[3]} Z`; }
const ICO = {
  entrada: '<path d="M-12 14 V-6 Q0 -18 12 -6 V14" class="i"/><path d="M-4 14 V2 H4 V14" class="i"/>',
  vazia: '<circle r="2" class="ic"/>',
  monstro: '<path d="M-11 -4 Q-11 -15 0 -15 Q11 -15 11 -4 Q11 4 6 7 V12 H-6 V7 Q-11 4 -11 -4Z" class="i"/><circle cx="-4" cy="-4" r="2.6" class="ic"/><circle cx="4" cy="-4" r="2.6" class="ic"/>',
  elite: '<path d="M-12 -2 Q-12 -14 0 -14 Q12 -14 12 -2 Q12 6 6 9 V13 H-6 V9 Q-12 6 -12 -2Z" class="i"/><path d="M-10 -12 L-14 -20 M10 -12 L14 -20" class="i"/><circle cx="-4" cy="-3" r="2.6" class="ic"/><circle cx="4" cy="-3" r="2.6" class="ic"/>',
  emboscada: '<path d="M-10 10 L0 -14 L10 10 Z" class="i"/><path d="M0 -4 V3 M0 6 V7" class="i"/>',
  armadilha: '<path d="M-14 10 H14 M-11 10 L-7 -6 L-3 10 M1 10 L5 -6 L9 10" class="i"/>',
  runa: '<path d="M0 -14 L10 0 L0 14 L-10 0 Z" class="i"/><path d="M-4 -2 L4 2 M0 -6 V6" class="i"/>',
  tesouro: '<rect x="-12" y="-6" width="24" height="16" class="i"/><path d="M-12 0 H12 M-12 -6 Q0 -16 12 -6" class="i"/><rect x="-2" y="-2" width="4" height="5" class="ic"/>',
  santuario: '<path d="M-10 12 H10 M-7 12 V-2 H7 V12 M-9 -2 L0 -12 L9 -2" class="i"/><circle cx="0" cy="4" r="2" class="ic"/>',
  escada: '<path d="M-12 12 H-4 V4 H4 V-4 H12" class="i"/><path d="M-12 12 V-12" class="i fina"/>',
  camara: '<path d="M-12 12 H12 M-9 12 V-4 L0 -14 L9 -4 V12" class="i"/><path d="M-5 -6 L0 -10 L5 -6" class="i"/><circle cx="0" cy="3" r="3" class="ic"/>',
};
const NOME_SALA = { entrada: 'Entrada', vazia: 'Vazia', monstro: 'Monstro', elite: 'Elite', emboscada: 'Emboscada', armadilha: 'Armadilha', runa: 'Runa', tesouro: 'Baú', santuario: 'Santuário', escada: 'Escada', camara: 'Câmara' };

function renderMapa() {
  const g = S.dg, C = 64;
  const ks = Object.keys(g.mapa), pts = ks.map(k => k.split(',').map(Number));
  const vizLivres = viz(g.pos).filter(k => !g.mapa[k]);
  const todos = [...pts, ...vizLivres.map(k => k.split(',').map(Number))];
  const minX = Math.min(...todos.map(p => p[0])) - 1, maxX = Math.max(...todos.map(p => p[0])) + 1, minY = Math.min(...todos.map(p => p[1])) - 1, maxY = Math.max(...todos.map(p => p[1])) + 1;
  const W = (maxX - minX + 1) * C, Hh = (maxY - minY + 1) * C;
  const px = x => (x - minX) * C, py = y => (y - minY) * C;
  // cada sala tem pelo menos 50px na tela (dá para tocar no celular); se não couber, o mapa rola para o lado
  let s = `<svg viewBox="0 0 ${W} ${Hh}" class="mapa" style="min-width:${(maxX - minX + 1) * 50}px;max-width:${(maxX - minX + 1) * 110}px" role="img" aria-label="Mapa do andar">`;
  for (let x = minX; x <= maxX + 1; x++) s += `<path d="M${px(x)} 0V${Hh}" class="grade"/>`;
  for (let y = minY; y <= maxY + 1; y++) s += `<path d="M0 ${py(y)}H${W}" class="grade"/>`;
  // ligações entre salas vizinhas
  ks.forEach(k => { const [x, y] = k.split(',').map(Number); [[1, 0], [0, 1]].forEach(([a, b]) => { const n = `${x + a},${y + b}`; if (g.mapa[n]) s += `<path d="M${px(x) + C / 2} ${py(y) + C / 2} L${px(x + a) + C / 2} ${py(y + b) + C / 2}" class="ligacao"/>`; }); });
  ks.forEach((k, i) => {
    const [x, y] = k.split(',').map(Number), sl = g.mapa[k], X = px(x) + 6, Y = py(y) + 6, nova = UI.nova === k;
    s += `<g class="sala t-${sl.t} ${sl.feito ? 'feita' : ''} ${nova ? 'nova' : ''}"><path d="${rough(X, Y, C - 12, C - 12, x * 31 + y * 17 + 5)}" class="chao"/><path d="${rough(X, Y, C - 12, C - 12, x * 31 + y * 17 + 5)}" pathLength="1" class="parede"/>
      <g transform="translate(${px(x) + C / 2} ${py(y) + C / 2 - 4})">${ICO[sl.t]}</g><text x="${px(x) + C / 2}" y="${py(y) + C - 10}" class="rot">${NOME_SALA[sl.t]}</text></g>`;
    void i;
  });
  if (!S.comb && !S.fila.length && !g.mapa[g.pos].bloqueio) vizLivres.forEach(k => {
    const [x, y] = k.split(',').map(Number), esp = g.esp && g.esp[k];
    s += `<g class="porta" data-act="mover" data-arg="${k}"><rect x="${px(x) + 10}" y="${py(y) + 10}" width="${C - 20}" height="${C - 20}" rx="6"/><text x="${px(x) + C / 2}" y="${py(y) + C / 2 + 5}">${esp ? NOME_SALA[esp.t] : '?'}</text><title>Entrar</title></g>`;
  });
  viz(g.pos).filter(k => g.mapa[k] && !S.comb && !S.fila.length).forEach(k => { const [x, y] = k.split(',').map(Number); s += `<rect x="${px(x) + 4}" y="${py(y) + 4}" width="${C - 8}" height="${C - 8}" rx="6" class="andar" data-act="mover" data-arg="${k}"><title>Voltar para esta sala</title></rect>`; });
  const [hx, hy] = g.pos.split(',').map(Number);
  s += `<g class="heroi" transform="translate(${px(hx) + C - 16} ${py(hy) + 16})"><circle r="10"/><text y="4">${esc(H().nome[0] || '?')}</text></g></svg>`;
  UI.nova = null;
  return s;
}

const ARTE = {
  cidade: '<rect width="320" height="110" fill="#e9c98a"/><circle cx="260" cy="30" r="16" fill="#f6e2a8"/><path d="M0 110 V70 H30 V50 L45 36 L60 50 V70 H90 V40 H100 V26 L110 14 L120 26 V40 H130 V64 H170 V48 L190 30 L210 48 V64 H240 V56 H270 V44 L285 32 L300 44 V70 H320 V110Z" fill="#5a3f2a"/><rect x="104" y="44" width="8" height="10" fill="#f6c86b"/><rect x="186" y="50" width="8" height="10" fill="#f6c86b"/>',
  estrada: '<rect width="320" height="110" fill="#bcd3a3"/><path d="M120 110 Q160 60 170 20 L178 20 Q180 60 220 110Z" fill="#d9c08a"/><circle cx="60" cy="50" r="22" fill="#5d7a3b"/><circle cx="270" cy="60" r="26" fill="#4a6a30"/><path d="M60 72 V96 M270 86 V106" stroke="#5a3f2a" stroke-width="5"/>',
  masmorra: '<rect width="320" height="110" fill="#2a2520"/>' + Array.from({ length: 24 }, (_, i) => `<rect x="${(i % 8) * 42 - (Math.floor(i / 8) % 2) * 21}" y="${Math.floor(i / 8) * 38}" width="40" height="36" fill="#3a332b" stroke="#1d1915" stroke-width="2"/>`).join('') + '<circle cx="160" cy="55" r="40" fill="#f6a84a" opacity=".18"/><path d="M156 70 L160 40 L164 70Z" fill="#f6a84a"/>',
  armadilha: '<rect width="320" height="110" fill="#3a332b"/>' + Array.from({ length: 12 }, (_, i) => `<path d="M${15 + i * 26} 100 L${25 + i * 26} 40 L${35 + i * 26} 100Z" fill="#a9a39a" stroke="#1d1915" stroke-width="2"/>`).join(''),
  runa: '<rect width="320" height="110" fill="#1f2430"/><circle cx="160" cy="55" r="44" fill="#6fa8dc" opacity=".2"/><path d="M160 15 L195 55 L160 95 L125 55Z" fill="none" stroke="#9cd0ff" stroke-width="4"/><path d="M148 50 L172 60 M160 38 V72" stroke="#9cd0ff" stroke-width="4"/>',
  tesouro: '<rect width="320" height="110" fill="#2a2520"/><circle cx="160" cy="60" r="50" fill="#f2c94c" opacity=".2"/><rect x="120" y="50" width="80" height="44" fill="#8a5a2f" stroke="#2a1a0d" stroke-width="3"/><path d="M120 50 Q160 20 200 50" fill="#a5703a" stroke="#2a1a0d" stroke-width="3"/><circle cx="150" cy="44" r="5" fill="#f2c94c"/><circle cx="168" cy="40" r="5" fill="#f2c94c"/><rect x="155" y="62" width="10" height="12" fill="#f2c94c"/>',
  escada: '<rect width="320" height="110" fill="#2a2520"/><path d="M100 110 V90 H130 V70 H160 V50 H190 V30 H220" fill="none" stroke="#a9a39a" stroke-width="6"/><circle cx="220" cy="26" r="30" fill="#000" opacity=".5"/>',
  chefe: '<rect width="320" height="110" fill="#1a0f0f"/><circle cx="160" cy="60" r="50" fill="#a3261d" opacity=".3"/><path d="M120 110 Q120 50 160 46 Q200 50 200 110Z" fill="#0d0808"/><circle cx="148" cy="66" r="5" fill="#f25b4a"/><circle cx="172" cy="66" r="5" fill="#f25b4a"/><path d="M130 50 L116 22 M190 50 L204 22" stroke="#0d0808" stroke-width="8" stroke-linecap="round"/>',
  vitoria: '<rect width="320" height="110" fill="#e9c98a"/><path d="M160 20 L172 48 L202 50 L178 68 L186 96 L160 80 L134 96 L142 68 L118 50 L148 48Z" fill="#f2c94c" stroke="#5a3f2a" stroke-width="3"/>',
};
function iconeMonstro(m) { return `<svg viewBox="-20 -20 40 40" class="m-ico ${m.chefe ? 'chefe' : m.elite ? 'elite' : ''}"><g transform="scale(1.2)">${m.chefe || m.elite ? ICO.elite : ICO.monstro}</g></svg>`; }

function b(act, label, arg = '', cls = '', dis = false, title = '') { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`; }
const dadosHTML = (r, precisa) => `<div class="dados">${r.map((x, i) => `<span class="dado ${x >= 5 ? 'suc' : x === 1 ? 'um' : ''}" style="animation-delay:${i * 70}ms">${x}</span>`).join('')}<span class="placar-dados"><b>${sucessos(r)}</b> sucesso${sucessos(r) === 1 ? '' : 's'}${precisa ? ` <small>de ${precisa}</small>` : ''}</span></div>`;
const barra = (v, m, cls) => `<span class="barra ${cls}"><i style="width:${Math.max(0, v / m * 100)}%"></i></span>`;

function renderFicha() {
  const f = $('#ficha'); if (!S || !S.heroi) { f.innerHTML = ''; return; }
  const h = H(), O = ORIGENS[h.origem], prox = marcasParaNivel();
  f.innerHTML = `<div class="ficha-cab"><div><h2>${esc(h.nome)}</h2><small>${O.nome} · nível ${h.nivel}</small></div><span class="ouro" title="Ouro">${h.ouro}</span></div>
    <div class="atrs">${Object.entries(ATR).map(([k, n]) => `<div class="atr" title="${esc(ATR_DESC[k])}"><b>${h[k]}</b><span>${n}</span>${bonusDados(k, '') ? `<small>+${bonusDados(k, '')} item</small>` : ''}</div>`).join('')}</div>
    <div class="recursos">
      <div title="Vigor: sua vida. Chegou a 0, o herói morre.">Vigor ${barra(h.vigor, h.vigorMax, 'vig')}<b>${h.vigor}/${h.vigorMax}</b></div>
      <div title="Fôlego: gaste para insistir num teste e rolar de novo os dados que falharam.">Fôlego ${barra(h.folego, h.folegoMax, 'fol')}<b>${h.folego}/${h.folegoMax}</b></div>
      <div title="Lume: gasto pelas magias.">Lume ${barra(h.lumePts, h.lumeMax, 'lum')}<b>${h.lumePts}/${h.lumeMax}</b></div>
      <div title="Marcas: você ganha uma a cada teste sem nenhum sucesso. Junte para subir de nível em Valmor.">Marcas ${barra(h.marcas, prox, 'mar')}<b>${h.marcas}/${prox}</b></div>
    </div>
    <h3>Talentos</h3><ul class="talentos">${h.talentos.map(t => `<li><b>${TALENTOS[t].nome}</b> ${TALENTOS[t].desc}</li>`).join('')}</ul>
    <h3>Equipamento</h3><ul class="equip">${Object.entries(SLOT_TXT).map(([k, n]) => { const it = h.equip[k]; return `<li><span>${n}</span>${it ? `<b>${esc(it.nome)}</b><small>${descItem(it)}</small>` : '<em>vazio</em>'}</li>`; }).join('')}</ul>
    <h3>Mochila <small>${h.mochila.length}/${MOCHILA}</small></h3><ul class="mochila">${h.mochila.length ? h.mochila.map(it => `<li><b>${esc(it.nome)}</b><small>${descItem(it)}</small><span class="bts">${it.slot === 'uso' ? (it.efeito !== 'fogo' ? b('usar', 'Usar', it.id, 'mini', !!S.comb || S.local === 'fim') : '') : b('usar', 'Equipar', it.id, 'mini', !!S.comb)}${S.local === 'cidade' ? b('vender', `Vender ${Math.max(1, Math.floor(it.valor / 2))}`, it.id, 'mini') : b('largar', '✕', it.id, 'mini', !!S.comb, 'Largar')}</span></li>`).join('') : '<li class="vazio">Vazia.</li>'}</ul>
    ${S.companheiro ? `<h3>Companheiro</h3><p class="nota">${COMPANHEIROS[S.companheiro].nome}: ${COMPANHEIROS[S.companheiro].desc}</p>` : ''}`;
}

function renderCena() {
  const c = $('#cena'); if (!S) { c.innerHTML = ''; return; }
  const h = H();
  if (S.local === 'cidade' || S.local === 'fim') {
    const pode = h.marcas >= marcasParaNivel();
    const abas = [['contratos', 'Quadro de contratos'], ['mercado', 'Mercado'], ['taverna', 'Taverna'], ['estalagem', 'Estalagem'], ['treino', `Treino${pode ? ' ★' : ''}`]];
    let corpo = '';
    if (UI.aba === 'contratos') corpo = `<p class="nota">Contratos cumpridos: <b>${S.feitos}</b>${S.feitos < CONTRATOS_FINAL ? ` de ${CONTRATOS_FINAL} para a missão final` : ''}.</p><div class="contratos">${S.contratos.map((ct, i) => { const L = lugarDe(ct); return `<article class="contrato ${ct.final ? 'final' : ''}"><h3>${ct.final ? 'A última missão' : `${OBJETIVOS[ct.obj].nome}: ${L.nome}`}</h3><p>${descContrato(ct)}</p><p class="det">${ct.andares} andar${ct.andares > 1 ? 'es' : ''} · <b>${ct.ouro} ouro</b> · ${ct.marcas} marcas</p>${b('aceitar', 'Aceitar', i, ct.final ? 'prim alerta' : 'prim', !!S.fila.length || S.local === 'fim')}</article>`; }).join('')}</div>`;
    else if (UI.aba === 'mercado') corpo = `<div class="loja">${LOJA.map(L => { const ex = L.k === 'armaBoa' ? '+2 dados de Aço' : descItem(item(L.k)); return `<div class="prod"><b>${NOME_LOJA[L.k]}</b><small>${ex}</small>${b('comprar', `${L.preco} ouro`, L.k, 'mini', h.ouro < L.preco || S.local === 'fim')}</div>`; }).join('')}</div><p class="nota">Itens novos de equipamento vão direto para o espaço vazio; senão, para a mochila. Para vender, use a mochila na ficha (metade do valor).</p>`;
    else if (UI.aba === 'taverna') corpo = `<p class="nota">Um companheiro vai com você em um contrato.</p><div class="loja">${Object.entries(COMPANHEIROS).map(([k, C]) => `<div class="prod"><b>${C.nome}</b><small>${C.desc}</small>${b('contratar', S.companheiro === k ? 'Contratado' : `${C.preco} ouro`, k, 'mini', h.ouro < C.preco || !!S.companheiro || S.local === 'fim')}</div>`).join('')}</div>`;
    else if (UI.aba === 'estalagem') corpo = `<p>Uma noite na Estalagem do Javali recupera todo o Vigor, o Fôlego e o Lume.</p>${b('estalagem', 'Dormir (5 ouro)', '', 'prim', h.ouro < 5 || S.local === 'fim')}`;
    else if (UI.aba === 'treino') corpo = pode ? `<p>Você tem marcas suficientes para subir para o <b>nível ${h.nivel + 1}</b>. Escolha uma melhoria:</p><div class="loja">${Object.entries(ATR).map(([k, n]) => `<div class="prod"><b>+1 de ${n}</b><small>${ATR_DESC[k]} (máximo 4)</small>${b('treinar', 'Escolher', k, 'mini', h[k] >= 4)}</div>`).join('')}<div class="prod"><b>+2 de Vigor máximo</b><small>mais resistente</small>${b('treinar', 'Escolher', 'vigor', 'mini')}</div>${Object.entries(TALENTOS).filter(([k]) => !h.talentos.includes(k) && !['golpeLargo', 'maosLeves', 'faro'].includes(k)).map(([k, T]) => `<div class="prod"><b>Talento: ${T.nome}</b><small>${T.desc}</small>${b('treinar', 'Escolher', k, 'mini')}</div>`).join('')}</div>` : `<p>Você aprende com as falhas: cada teste sem nenhum sucesso vale <b>1 marca</b>, e cumprir contratos dá mais. Faltam <b>${marcasParaNivel() - h.marcas}</b> marcas para o nível ${h.nivel + 1}.</p>`;
    c.innerHTML = `<div class="cidade-topo"><svg viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.cidade}</svg><h2>Valmor</h2></div>
      <nav class="abas">${abas.map(([k, n]) => `<button class="aba ${UI.aba === k ? 'on' : ''}" data-act="aba" data-arg="${k}">${n}</button>`).join('')}</nav>
      <div class="painel-cidade">${UI.msg ? `<p class="msg">${esc(UI.msg)}</p>` : ''}${corpo}</div>`;
    UI.msg = null;
  } else if (S.local === 'masmorra' && S.dg) {
    const g = S.dg, s = g.mapa[g.pos], ct = S.contrato, L = lugarDe(ct);
    let acoes = '';
    if (!S.comb && !S.fila.length) {
      if (s.t === 'vazia') acoes += b('sala', g.acampou ? 'Já acampou neste andar' : 'Acampar (+2 Vigor, +1 Fôlego, +1 Lume)', 'acampar', '', g.acampou);
      if (podeRevistar(s)) acoes += b('sala', 'Revistar a sala (Engenho)', 'revistar');
      if (s.t === 'runa' && !s.feito) acoes += b('sala', 'Decifrar a runa', 'runa');
      if (s.t === 'tesouro' && !s.feito) acoes += b('sala', 'Abrir o baú', 'bau', 'prim');
      if (s.t === 'santuario' && !s.feito) acoes += b('sala', 'Rezar no santuário', 'rezar', 'prim');
      if (s.t === 'escada') acoes += b('sala', `Descer para o ${g.andar + 1}º andar`, 'descer', 'prim');
      acoes += b('sala', ct.concluido ? 'Voltar a Valmor (receber o pagamento)' : UI.confirmarSaida ? 'Sim, abandonar o contrato' : 'Abandonar e voltar a Valmor', 'sair', ct.concluido ? 'prim' : UI.confirmarSaida ? 'alerta' : 'ghost2');
      if (tem('faro') && H().folego > 0) acoes += `<p class="nota">Faro: ${viz(g.pos).filter(k => !g.mapa[k]).map(k => { const [x, y] = k.split(',').map(Number), [x0, y0] = g.pos.split(',').map(Number); return b('espiar', `Espiar ${x > x0 ? 'leste' : x < x0 ? 'oeste' : y > y0 ? 'sul' : 'norte'}`, k, 'mini', !!(g.esp && g.esp[k])); }).join(' ')} <small>(1 Fôlego)</small></p>`;
    }
    c.innerHTML = `<div class="dg-topo"><div><h2>${L.nome}</h2><small>${g.andar}º de ${ct.andares} andar${ct.andares > 1 ? 'es' : ''}</small></div><p class="obj ${ct.concluido ? 'ok' : ''}">${ct.concluido ? '✓ Contrato cumprido! Volte a Valmor.' : descContrato(ct)}${ct.obj === 'cacada' ? ` <b>${ct.prog}/${ct.alvo}</b>` : ''}</p></div>
      <div class="papel">${renderMapa()}</div>
      <div class="sala-acoes"><h3>${NOME_SALA[s.t]}${s.t === 'entrada' ? ` do ${g.andar}º andar` : ''}</h3><div class="acoes">${acoes}</div></div>`;
  } else if (S.local === 'estrada') {
    c.innerHTML = `<div class="cidade-topo"><svg viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.estrada}</svg><h2>Na estrada</h2></div><p class="nota" style="padding:16px">A caminho…</p>`;
  }
}

function renderCard() {
  const el = $('#card');
  if (!S || UI.modal) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  // o combate aparece quando não há outro card na frente
  if (S.comb && !S.fila.length) { el.className = 'aberto'; el.dataset.k = ''; el.innerHTML = renderCombate(); return; }
  const c = S.fila[0];
  if (!c) { el.innerHTML = ''; el.className = ''; el.dataset.k = ''; return; }
  const chave = c.titulo + (c.texto || '').length + S.fila.length + (S.teste ? S.teste.r.join('') : '');
  if (el.dataset.k === chave) return;
  el.dataset.k = chave; el.className = 'aberto';
  let corpo = '', ops = '';
  if (c.tipo === 'teste' && S.teste) {
    const t = S.teste, s = sucessos(t.r), ok = s >= t.precisa;
    corpo = `<p class="pool">Rolando <b>${t.r.length} dado${t.r.length > 1 ? 's' : ''}</b> de ${ATR[t.atr]} · 5 e 6 são sucessos</p>${dadosHTML(t.r, t.precisa)}<p class="res ${ok ? 'ok' : 'nok'}">${ok ? 'Sucesso!' : 'Falhou.'}${s === 0 ? ' <small>(+1 marca: aprendendo com o erro)</small>' : ''}</p>`;
    ops = (!ok && !t.insistiu && H().folego > 0 ? b('insistir', `Insistir (−1 Fôlego, tem ${H().folego})`, '', 'prim') : '') + b('concluirTeste', 'Continuar', '', ok || t.insistiu || !H().folego ? 'prim' : '');
  } else if (c.ops) ops = c.ops.map(o => b('escolha', o.label, o.a, o.cls || '', !!o.dis)).join('');
  else ops = b('fechar', S.fila.length > 1 ? 'Continuar' : 'Fechar', '', 'prim');
  el.innerHTML = `<div class="ev ${c.bom === false ? 'ruim' : c.bom ? 'bom' : ''}" role="alertdialog" aria-label="${esc(c.titulo)}">${!c.ops && c.tipo !== 'teste' ? '<button class="x" data-act="fechar" aria-label="Fechar">×</button>' : ''}
    <svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[c.arte] || ARTE.masmorra}</svg>
    <div class="corpo-ev"><h2>${esc(c.titulo)}</h2><div class="txt">${c.texto || ''}</div>${corpo}<div class="ops">${ops}</div></div></div>`;
  const f = el.querySelector('.ops .btn:not(:disabled)'); if (f) f.focus({ preventScroll: true });
}
function renderCombate() {
  const c = S.comb, h = H(), am = vivosC().length ? ameacaAtual() : 0;
  const inim = c.inimigos.map((m, i) => `<div class="inimigo ${m.vida <= 0 ? 'morto' : ''} ${i === c.inimigos.findIndex(x => x.vida > 0) ? 'frente' : ''}">${iconeMonstro(m)}<div><b>${esc(m.nome)}</b>${barra(m.vida, m.max, 'inim')}<small>vida ${Math.max(0, m.vida)}/${m.max} · dano ${m.dano} · ameaça ${m.ameaca}</small>${m.manha !== 'nenhuma' ? `<small class="manha-t" title="${esc(MANHAS[m.manha])}">manha: ${MANHAS[m.manha].split(':')[0]}</small>` : ''}</div></div>`).join('');
  let meio = '', ops = '';
  if (c.fase === 'rolado') {
    const s = sucessos(c.r);
    meio = `<p class="pool">${c.tipo === 'fugir' ? 'Fuga com Engenho' : c.tipo === 'atacar' ? 'Ataque com Aço' : 'Magia com Lume'}${c.sorte ? ' · <b>Sorte do Viajante</b> virou um 1 em 6!' : ''}</p>${dadosHTML(c.r, c.tipo === 'fugir' ? 1 : am)}<p class="nota">${c.tipo === 'fugir' ? 'Precisa de 1 sucesso para escapar.' : `Cada sucesso é 1 de dano. Com menos de <b>${am}</b> sucesso${am > 1 ? 's' : ''}, o inimigo revida. Cada 1 desperta a manha dele.`}</p>`;
    ops = (!c.insistiu && h.folego > 0 && s < Math.max(am, 1) + (c.tipo === 'atacar' ? 1 : 0) ? b('insistirComb', `Insistir (−1 Fôlego, tem ${h.folego})`, '', '') : '') + b('resolver', 'Resolver', '', 'prim');
  } else {
    meio = c.log.length ? `<ul class="log">${c.log.map(l => `<li>${l}</li>`).join('')}</ul>` : '';
    const usos = h.mochila.filter(x => x.slot === 'uso');
    ops = b('acao', `Atacar (${pocaDe('aco', 'luta')} dados de Aço)`, 'atacar', 'prim')
      + (tem('faisca') ? b('acao', `Faísca (${pocaDe('lume', 'magia')} dados, 1 Lume)`, 'faisca', 'magia', h.lumePts < 1) : '')
      + (tem('prece') ? b('acao', 'Prece (1 Lume)', 'prece', 'magia', h.lumePts < 1) : '')
      + (tem('escudoLuz') ? b('acao', 'Escudo de Luz (1 Lume)', 'escudo', 'magia', h.lumePts < 1 || c.escudo) : '')
      + usos.map(it => b('usarComb', it.nome, it.id, 'mini')).join('')
      + (c.camara ? '' : b('acao', `Fugir (${pocaDe('eng', 'fuga')} de Engenho)`, 'fugir', 'ghost2'));
  }
  return `<div class="ev combate" role="alertdialog" aria-label="Combate"><div class="corpo-ev"><h2>Combate</h2>
    <div class="arena"><div class="lado-heroi"><div class="heroi-c">${esc(h.nome[0] || '?')}</div><b>${esc(h.nome)}</b>${barra(h.vigor, h.vigorMax, 'vig')}<small>Vigor ${h.vigor}/${h.vigorMax} · Fôlego ${h.folego} · Lume ${h.lumePts}</small>${c.armadura ? `<small>Armadura segura ${c.armadura} golpe${c.armadura > 1 ? 's' : ''}</small>` : ''}${c.escudeiro ? '<small>Bruno protege o próximo golpe</small>' : ''}${c.escudo ? '<small>Escudo de Luz ativo</small>' : ''}</div><div class="vs">×</div><div class="lado-inim">${inim}</div></div>
    ${meio}<div class="ops">${ops}</div></div></div>`;
}

function renderCriacao() {
  const cr = UI.criar, m = $('#modal');
  const O = ORIGENS[cr.origem];
  m.className = 'aberto';
  m.innerHTML = `<div class="janela criar"><h2>Novo herói</h2>
    <label class="campo">Nome<input id="nomeHeroi" maxlength="18" value="${esc(cr.nome)}" autocomplete="off"></label>
    <h3>Origem</h3><div class="origens">${Object.entries(ORIGENS).map(([k, o]) => `<button class="origem ${cr.origem === k ? 'on' : ''}" data-act="cOrigem" data-arg="${k}"><b>${o.nome}</b><small>${o.desc}</small><small>Aço ${o.aco} · Engenho ${o.eng} · Lume ${o.lume}</small></button>`).join('')}</div>
    <p class="nota">Talento inicial: <b>${TALENTOS[O.talento].nome}</b>: ${TALENTOS[O.talento].desc}</p>
    <h3>Ponto livre</h3><p class="nota">Some +1 a um atributo (máximo 3 na criação).</p><div class="opcs">${Object.entries(ATR).map(([k, n]) => `<button class="opc ${cr.livre === k ? 'on' : ''}" data-act="cLivre" data-arg="${k}" ${O[k] >= 3 ? 'disabled' : ''}>+1 ${n}</button>`).join('')}</div>
    <h3>Os três dados do destino</h3><p class="nota">Eles decidem com quanto ouro você chega a Valmor (a soma × 2).</p>
    <div class="dados">${cr.destino.map(x => `<span class="dado">${x}</span>`).join('')}<span class="placar-dados"><b>${cr.destino.reduce((a, b2) => a + b2, 0) * 2}</b> de ouro</span>${b('cRolar', 'Rolar de novo', '', 'mini', cr.rolou >= 1)}</div>
    <div class="acoes">${b('cComecar', 'Começar a aventura', '', 'prim', !cr.livre)}${b('fecharModal', 'Voltar')}</div></div>`;
}

function renderModal() {
  const m = $('#modal'); let h = '';
  if (UI.modal === 'criar') return renderCriacao();
  if (!S && UI.modal !== 'regras' && UI.modal !== 'cemiterio') UI.modal = 'inicio';
  if (UI.modal === 'inicio') {
    let rec = 0; try { rec = +localStorage.getItem(CHAVE_REC) || 0; } catch (e) { }
    h = `<div class="janela titulo"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE.cidade}</svg><h1>Crônicas de Valmor</h1><p class="tag">Três atributos, alguns dados e uma única vida.</p>
      <div class="acoes col">${carregar() ? b('continuar', 'Continuar a crônica', '', 'prim') : ''}${b('criar', 'Novo herói', '', carregar() ? '' : 'prim')}${b('regras', 'Como jogar')}${b('cemiterio', 'Cemitério dos heróis')}</div>
      ${rec ? `<p class="nota" style="text-align:center">Recorde: <b>${rec}</b> pontos</p>` : ''}
      <p class="credito">Um sistema próprio, inspirado no <b>3 Dados uma Vida um RPG</b>, de Tiago Alves (Jogador Solo, @ojogadorsolo).</p></div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Menu</h2><div class="acoes col">${b('regras', 'Como jogar')}${b('diario', 'Diário')}${b('cemiterio', 'Cemitério dos heróis')}${b('som', SOM.mudo ? 'Ligar o som' : 'Desligar o som', '', 'so-estreito')}${UI.confirmarNovo ? b('criar', 'Sim, abandonar este herói', '', 'alerta') : b('pedirNovo', 'Novo herói')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Como jogar</h2>
      <p><b>Três atributos.</b> <b>Aço</b> (força e armas), <b>Engenho</b> (astúcia, armadilhas, fugas) e <b>Lume</b> (magia e fé). Cada um vale de 1 a 4.</p>
      <p><b>Testes.</b> Role tantos dados quanto o atributo (itens somam dados). Cada <b>5 ou 6 é um sucesso</b>. A maioria dos testes pede 1 sucesso; alguns pedem 2.</p>
      <p><b>Fôlego.</b> Depois de rolar, gaste 1 de Fôlego para <b>insistir</b>: rola de novo os dados que não deram sucesso. Recupere acampando ou na estalagem.</p>
      <p><b>Combate.</b> A cada rodada você ataca: cada sucesso tira 1 de vida do inimigo. Todo inimigo tem uma <b>Ameaça</b>: se você tirar menos sucessos do que ela, ele revida e tira Vigor. Cada <b>1</b> nos seus dados desperta a <b>manha</b> do inimigo (veneno, roubo, chamar reforço…).</p>
      <p><b>Masmorras.</b> Cada porta leva a uma sala nova, revelada quando você entra: monstros, armadilhas, runas, baús, santuários e, depois de algumas salas, a escada. No último andar fica a câmara do contrato.</p>
      <p><b>Marcas.</b> Você aprende com as falhas: cada teste sem nenhum sucesso dá 1 marca. Contratos dão mais. Em Valmor, troque marcas por um nível: +1 atributo, +2 Vigor ou um talento novo.</p>
      <p><b>Uma vida.</b> Vigor 0 é a morte do herói. Cumpra ${CONTRATOS_FINAL} contratos e enfrente o Rei Sem Nome.</p>
      <p class="credito">Crônicas de Valmor tem regras próprias, inspiradas no <b>3 Dados uma Vida um RPG</b>, de Tiago Alves (Jogador Solo, @ojogadorsolo).</p></div>`;
  } else if (UI.modal === 'diario') {
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Diário</h2><ol class="diario">${S.diario.slice().reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`;
  } else if (UI.modal === 'cemiterio') {
    let lista = []; try { lista = JSON.parse(localStorage.getItem(CHAVE_MORTOS)) || []; } catch (e) { }
    h = `<div class="janela regras"><button class="x" data-act="fecharModal" aria-label="Fechar">×</button><h2>Cemitério dos heróis</h2>${lista.length ? `<ul class="lapides">${lista.map(x => `<li><b>${esc(x.nome)}</b> <small>${esc(x.origem)}, nível ${x.nivel}, ${x.feitos} contrato${x.feitos === 1 ? '' : 's'}</small><br>${esc(x.causa)}.</li>`).join('')}</ul>` : '<p class="nota">Nenhum herói caiu… ainda.</p>'}</div>`;
  } else if (UI.modal === 'fim' && S && S.fim) {
    const f = S.fim, he = H();
    h = `<div class="janela fim ${f.venceu ? 'vit' : 'der'}"><svg class="arte" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice">${ARTE[f.venceu ? 'vitoria' : 'chefe']}</svg>
      <h2>${f.venceu ? 'O Rei Sem Nome caiu!' : `Aqui jaz ${esc(he.nome)}`}</h2><p>${f.venceu ? `${esc(he.nome)} livrou Valmor da maldição. Seu nome será cantado nas tavernas.` : `${esc(he.nome)} ${esc(S.morte || '')}.`}</p>
      <p class="nota">Nível ${he.nivel} · ${S.feitos} contrato${S.feitos === 1 ? '' : 's'} · ${he.ouro} de ouro</p>
      <div class="pontos-fim">${f.pontos}<small>pontos</small></div>${f.novoRec ? '<p class="recorde">Novo recorde!</p>' : `<p class="nota" style="text-align:center">Recorde: ${f.rec}</p>`}
      <div class="acoes">${b('criar', 'Novo herói', '', 'prim')}<a class="btn" href="../index.html">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.className = h ? 'aberto' : '';
}
function renderTopo() {
  $('#onde').innerHTML = S && S.heroi ? `<span>${S.local === 'masmorra' && S.dg ? `${esc(lugarDe(S.contrato).nome)} · ${S.dg.andar}º andar` : S.local === 'estrada' ? 'Na estrada' : 'Valmor'}</span>` : '';
  $('#btnSom').textContent = SOM.mudo ? 'Som: não' : 'Som: sim';
}
function render() { renderTopo(); renderCena(); renderFicha(); renderCard(); renderModal(); }

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify({ ...S, proxItem })); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); const o = t ? JSON.parse(t) : null; return o && o.v === 1 && o.local !== 'fim' ? o : null; } catch (e) { return null; } }

function aposFila() {
  if (!S || S.fila.length || S.comb || !S.apos) return;
  const a = S.apos; S.apos = null;
  if (a === 'entrar') entrarMasmorra();
  else if (a === 'cidade') voltarCidade();
}
function act(n, a) {
  switch (n) {
    case 'criar': UI.criar = { nome: '', origem: 'guerreira', livre: null, destino: [d(6), d(6), d(6)], rolou: 0 }; UI.modal = 'criar'; UI.confirmarNovo = false; break;
    case 'cOrigem': UI.criar.nome = ($('#nomeHeroi') || {}).value || ''; UI.criar.origem = a; if (UI.criar.livre && ORIGENS[a][UI.criar.livre] >= 3) UI.criar.livre = null; break;
    case 'cLivre': UI.criar.nome = ($('#nomeHeroi') || {}).value || ''; UI.criar.livre = a; break;
    case 'cRolar': UI.criar.nome = ($('#nomeHeroi') || {}).value || ''; if (UI.criar.rolou < 1) { UI.criar.destino = [d(6), d(6), d(6)]; UI.criar.rolou++; SOM.tocar('dado'); } break;
    case 'cComecar': { const nome = (($('#nomeHeroi') || {}).value || '').trim() || pick(['Aldren', 'Mirela', 'Tobias', 'Selene', 'Ivo', 'Brisa']); proxItem = 1; novoJogo(nome, UI.criar.origem, UI.criar.livre, UI.criar.destino); UI.modal = null; UI.aba = 'contratos'; break; }
    case 'continuar': { const o = carregar(); if (o) { S = o; proxItem = o.proxItem || 1000; } UI.modal = null; break; }
    case 'regras': UI.modal = 'regras'; break;
    case 'diario': UI.modal = 'diario'; break;
    case 'cemiterio': UI.modal = 'cemiterio'; break;
    case 'menu': UI.modal = 'menu'; UI.confirmarNovo = false; break;
    case 'pedirNovo': UI.confirmarNovo = true; break;
    case 'fecharModal': UI.modal = S && S.local !== 'fim' ? null : S && S.local === 'fim' ? null : 'inicio'; break;
    case 'som': SOM.alternar(); break;
    case 'aba': UI.aba = a; break;
    case 'aceitar': aceitar(a); break;
    case 'comprar': comprar(a); break;
    case 'vender': vender(a); break;
    case 'estalagem': estalagem(); break;
    case 'contratar': contratar(a); break;
    case 'treinar': treinar(a); break;
    case 'mover': UI.confirmarSaida = false; mover(a); break;
    case 'espiar': espiar(a); break;
    case 'sala': acaoSala(a); break;
    case 'usar': if (!S.comb) usarItem(a); break;
    case 'largar': largar(a); break;
    case 'insistir': insistir(); break;
    case 'concluirTeste': concluirTeste(); break;
    case 'acao': acaoCombate(a); break;
    case 'insistirComb': insistirComb(); break;
    case 'resolver': resolverRodada(); break;
    case 'usarComb': usarItemComb(a); break;
    case 'escolha': {
      const c0 = S.fila[0]; if (!c0 || !c0.ops) break;
      const op = c0.ops.find(o => o.a === a); if (!op || op.dis) break;
      S.fila.shift();
      if (a === 'comprarEstrada') { H().ouro -= 8; guardar(item('pocao')); }
      S.apos = S.aposEstrada === 'ida' ? 'entrar' : 'cidade';
      break;
    }
    case 'fechar': if (S && S.fila.length && !S.fila[0].ops && S.fila[0].tipo !== 'teste') { S.fila.shift(); if (S.fila[0]) SOM.tocar(S.fila[0].som || 'papel'); } break;
  }
  if (S && S.heroi && S.local !== 'fim' && H().vigor <= 0 && !S.fim) morrer('não resistiu aos ferimentos');
  aposFila();
  salvar(); render();
}
document.addEventListener('click', ev => { const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; ev.preventDefault(); act(el.dataset.act, el.dataset.arg); });
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (UI.modal && UI.modal !== 'criar' && S) act('fecharModal'); else if (S && S.fila.length && !S.fila[0].ops && S.fila[0].tipo !== 'teste') act('fechar'); });

window.valmor = { get S() { return S; }, act, UI, render, set S(v) { S = v; } };
render();
}
