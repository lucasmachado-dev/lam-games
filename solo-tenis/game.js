/* SoloTênis — regras de Lucas A. Machado; você (embaixo) contra o computador (em cima) */
{
const CHAVE = 'solo-tenis-v1', CHAVE_HIST = 'solo-tenis-historico', CHAVE_SOM = 'solo-tenis-som', CHAVE_AUTO = 'solo-tenis-auto';
const EU = 0, CPU = 1;
const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d6 = () => 1 + Math.floor(Math.random() * 6);
const dupla = (d, n) => d[0] === n && d[1] === n;

/* tabelas da folha (duplas exatas) */
const TAB = {
  saque: [[1, 'Rede/Fora'], [3, 'Segundo Serviço'], [6, 'Ace']],
  ataque: [[1, 'Fora'], [3, 'Rede'], [6, 'Winner']],
  defesa: [[6, 'Erro não forçado']],
};

let S = null, timerCpu = null;
const UI = { ultimo: null, rolou: false, card: null, modal: 'titulo', bola: { x: 200, y: 478 }, quique: null, faixa: null };
let auto = false; try { auto = localStorage.getItem(CHAVE_AUTO) === '1'; } catch (e) { }

/* ---------- sons ---------- */
const SOM = (() => {
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE_SOM) === 'mudo'; } catch (e) { }
  const ac = () => { if (mudo) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  function tom(f, d, tipo = 'triangle', v = .1, at = 0, ate = null) { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); }
  function ruido(d, v = .15, f = 1500, tipo = 'bandpass', at = 0) { const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + d + .02); }
  const SONS = {
    dados: () => [0, 1, 2, 3].forEach(i => ruido(.05, .16, 900 + i * 220, 'bandpass', i * .06)),
    raquete: () => { ruido(.06, .35, 1800, 'bandpass'); tom(420, .08, 'square', .05); },
    quique: () => tom(180, .07, 'sine', .12, .4),
    torcida: () => ruido(1.4, .12, 900, 'bandpass'),
    ah: () => tom(300, .5, 'triangle', .08, 0, 160),
    apito: () => tom(1400, .25, 'sine', .06),
    vitoria: () => [523, 659, 784, 1046].forEach((f, i) => tom(f, .3, 'triangle', .12, i * .14)),
    derrota: () => [392, 330, 262].forEach((f, i) => tom(f, .35, 'sine', .1, i * .2)),
    clique: () => tom(900, .04, 'triangle', .03),
  };
  return { tocar: n => { if (!mudo && SONS[n]) try { SONS[n](); } catch (e) { } }, mudo: () => mudo, alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE_SOM, mudo ? 'mudo' : 'som'); } catch (e) { } if (!mudo) SONS.clique(); } };
})();

/* ---------- partida ---------- */
function novaPartida(nome, sets) {
  const sacaPrimeiro = Math.random() < .5 ? EU : CPU;
  S = {
    nomes: [nome || 'Você', 'Computador'], melhorDe: sets, sets: [[0, 0]], tbPontos: [], pontos: [0, 0], tiebreak: false, pontosTB: 0, sacadorTB: null,
    sacador: sacaPrimeiro, servico: 1, fase: 'saque', atacante: null, valorAtaque: 0, bonusSaque: false,
    vencedor: null, inicioSetSacador: sacaPrimeiro, narracao: [], pontoN: 0,
    est: [mkEst(), mkEst()],
  };
  UI.ultimo = null; UI.faixa = null; UI.card = null; UI.modal = null;
  posicionarSaque();
  narrar(`${S.nomes[S.sacador]} começa sacando.`, '');
}
function mkEst() { return { pontos: 0, aces: 0, duplas: 0, winners: 0, erros: 0, foraRede: 0, primeiroOk: 0, primeiroTotal: 0 }; }
const outro = j => 1 - j;
const setAtual = () => S.sets[S.sets.length - 1];
const setsGanhos = j => S.sets.filter((s, i) => fimSet(s, S.tbPontos[i]) === j).length;
function fimSet(s) { if ((s[0] >= 6 || s[1] >= 6) && Math.abs(s[0] - s[1]) >= 2) return s[0] > s[1] ? 0 : 1; if (s[0] === 7 || s[1] === 7) return s[0] > s[1] ? 0 : 1; return null; }
const precisaSets = () => Math.ceil(S.melhorDe / 2);
function narrar(t, cls) { S.narracao.unshift({ t, c: cls }); if (S.narracao.length > 60) S.narracao.length = 60; }

/* quem sacou: no tie-break, o primeiro ponto é de quem vinha sacando; depois alternam a cada dois pontos */
function sacadorDoPonto() {
  if (!S.tiebreak) return S.sacador;
  const n = S.pontosTB;
  return n === 0 ? S.sacadorTB : (Math.floor((n - 1) / 2) % 2 === 0 ? outro(S.sacadorTB) : S.sacadorTB);
}
function quemAge() {
  if (S.vencedor !== null) return null;
  if (S.fase === 'saque') return sacadorDoPonto();
  if (S.fase === 'ataque') return S.atacante;
  if (S.fase === 'defesa') return outro(S.atacante);
  return null;
}

function rolar() {
  const quem = quemAge(); if (quem === null) return;
  const d = [d6(), d6()];
  UI.rolou = true;
  UI.faixa = null; // um aviso antigo (como "2º serviço") some na próxima rolagem

  SOM.tocar('dados');
  if (S.fase === 'saque') saque(quem, d);
  else if (S.fase === 'ataque') ataque(quem, d);
  else if (S.fase === 'defesa') defesa(quem, d);
}

function saque(quem, d) {
  const n = S.nomes[quem], rec = outro(quem);
  S.est[quem].primeiroTotal += S.servico === 1 ? 1 : 0;
  UI.ultimo = { quem, d, fase: 'saque', servico: S.servico };
  bater(quem);
  if (dupla(d, 6)) { S.est[quem].aces++; bolaPara(...pontoNoQuadrado(rec, true), true); narrar(`${n} saca... ACE!`, ''); ponto(quem, 'Ace!', `${n} sacou um ace`); return; }
  if (dupla(d, 1) || dupla(d, 3)) {
    const tipo = dupla(d, 1) ? 'Rede/Fora' : 'Segundo Serviço';
    if (dupla(d, 1)) bolaPara(Math.random() < .5 ? 160 + (Math.random() - .5) * 60 : 160, 262, false); else bolaPara(...pontoForaQuadrado(rec), true);
    if (S.servico === 1) { S.servico = 2; narrar(`${n}: ${tipo.toLowerCase()} no 1º serviço. Vai para o 2º.`, ''); faixa(tipo, '2º serviço', quem); setTimeout(() => { if (S && S.fase === 'saque') { posicionarSaque(); renderQuadra(); } }, 650); return; }
    S.est[quem].duplas++;
    narrar(`${n}: ${tipo.toLowerCase()} no 2º serviço. Dupla falta!`, '');
    ponto(rec, 'Dupla falta', `${tipo} no 2º serviço de ${n}`);
    return;
  }
  if (S.servico === 1) S.est[quem].primeiroOk++;
  S.bonusSaque = S.servico === 1;
  bolaPara(...pontoNoQuadrado(rec, false), true);
  narrar(`${n} saca (${d[0]}+${d[1]}) no ${S.servico}º serviço. ${S.nomes[rec]} devolve.`, '');
  S.fase = 'ataque'; S.atacante = rec;
}
function ataque(quem, d) {
  const n = S.nomes[quem], def = outro(quem), v = d[0] + d[1];
  UI.ultimo = { quem, d, fase: 'ataque' };
  bater(quem);
  if (dupla(d, 1)) { S.est[quem].foraRede++; bolaPara(...pontoFora(def), true); narrar(`${n} ataca... fora!`, ''); ponto(def, 'Fora!', `O ataque de ${n} saiu`); return; }
  if (dupla(d, 3)) { S.est[quem].foraRede++; bolaPara(140 + Math.random() * 40, 262, false); narrar(`${n} ataca... na rede!`, ''); ponto(def, 'Na rede!', `O ataque de ${n} parou na rede`); return; }
  if (dupla(d, 6)) { S.est[quem].winners++; bolaPara(...pontoProfundo(def), true); narrar(`${n} acerta um WINNER!`, ''); ponto(quem, 'Winner!', `${n} acertou uma bola indefensável`); return; }
  S.valorAtaque = v;
  bolaPara(...pontoProfundo(def), true);
  narrar(`${n} ataca com ${v}. ${S.nomes[def]} precisa de ${v} ou mais para defender.`, '');
  S.fase = 'defesa';
}
function defesa(quem, d) {
  const n = S.nomes[quem], atac = outro(quem);
  const bonus = S.bonusSaque && quem === sacadorDoPonto() ? 1 : 0;
  S.bonusSaque = false;
  const total = d[0] + d[1] + bonus;
  UI.ultimo = { quem, d, fase: 'defesa', bonus, alvo: S.valorAtaque };
  if (dupla(d, 6)) { S.est[quem].erros++; bater(quem); bolaPara(...pontoFora(atac), true); narrar(`${n} chega na bola... e erra! Erro não forçado.`, ''); ponto(atac, 'Erro não forçado', `${n} errou uma bola fácil`); return; }
  if (total >= S.valorAtaque) {
    bater(quem);
    narrar(`${n} defende com ${total}${bonus ? ' (+1 do 1º serviço)' : ''} contra ${S.valorAtaque}. Agora ${n} ataca.`, '');
    S.fase = 'ataque'; S.atacante = quem;
    return;
  }
  narrar(`${n} tira ${total}${bonus ? ' (+1 do 1º serviço)' : ''} e não alcança o ataque de ${S.valorAtaque}.`, '');
  S.est[atac].winners++;
  ponto(atac, 'Ponto!', `${n} não conseguiu defender`);
}

/* ---------- contagem do tênis ---------- */
const NOME_PT = ['0', '15', '30', '40'];
function textoPontos(j) {
  const p = S.pontos;
  if (S.tiebreak) return String(p[j]);
  if (p[0] >= 3 && p[1] >= 3) { if (p[0] === p[1]) return '40'; return p[j] > p[outro(j)] ? 'AD' : '40'; }
  return NOME_PT[Math.min(p[j], 3)];
}
function chamada() {
  const p = S.pontos, s = sacadorDoPonto(), r = outro(s);
  if (S.tiebreak) return `Tie-break: ${p[s]}–${p[r]}`;
  if (p[0] >= 3 && p[1] >= 3) return p[0] === p[1] ? 'Iguais (deuce)' : `Vantagem ${S.nomes[p[0] > p[1] ? 0 : 1]}`;
  if (p[s] === 0 && p[r] === 0) return 'Novo game';
  if (p[s] === p[r]) return `${NOME_PT[p[s]]} iguais`;
  return `${NOME_PT[Math.min(p[s], 3)]}–${NOME_PT[Math.min(p[r], 3)]}`;
}
function ponto(j, titulo, sub) {
  S.est[j].pontos++;
  S.pontos[j]++;
  if (S.tiebreak) S.pontosTB++;
  S.fase = 'fimPonto';
  S.pontoN++;
  const p = S.pontos, l = outro(j);
  let fimGame = false;
  if (S.tiebreak) fimGame = p[j] >= 7 && p[j] - p[l] >= 2;
  else fimGame = p[j] >= 4 && p[j] - p[l] >= 2;
  narrar(`Ponto de ${S.nomes[j]}. ${fimGame ? '' : chamada()}`, `ponto${j === CPU ? ' cpu' : ''}`);
  faixa(titulo, sub, j);
  SOM.tocar(j === EU ? 'torcida' : 'ah');
  if (fimGame) fimDoGame(j);
}
function fimDoGame(j) {
  const s = setAtual();
  const eraTB = S.tiebreak;
  s[j]++;
  if (eraTB) S.tbPontos[S.sets.length - 1] = Math.min(S.pontos[0], S.pontos[1]);
  S.pontos = [0, 0];
  const quebra = !eraTB && j !== S.sacador;
  narrar(eraTB ? `${S.nomes[j]} vence o tie-break!` : `Game de ${S.nomes[j]}${quebra ? ' (quebra de saque!)' : ''}. Games: ${s[0]}–${s[1]}.`, `ponto${j === CPU ? ' cpu' : ''}`);
  // próximo sacador
  if (eraTB) { S.sacador = outro(S.sacadorTB); S.tiebreak = false; S.pontosTB = 0; S.sacadorTB = null; }
  else S.sacador = outro(S.sacador);
  const vs = fimSet(s);
  if (vs !== null) {
    if (setsGanhos(vs) >= precisaSets()) { S.vencedor = vs; fimDaPartida(); return; }
    mostrarCard({ icone: '🎾', titulo: `Set para ${S.nomes[vs]}!`, txt: `${s[0]}–${s[1]}${eraTB ? ` (${S.tbPontos[S.sets.length - 1]})` : ''}. Sets: ${setsGanhos(EU)}–${setsGanhos(CPU)}.` });
    SOM.tocar('apito');
    S.sets.push([0, 0]);
    return;
  }
  if (s[0] === 6 && s[1] === 6) { S.tiebreak = true; S.pontosTB = 0; S.sacadorTB = S.sacador; narrar('6–6: tie-break!', ''); mostrarCard({ icone: '⚡', titulo: 'Tie-break!', txt: 'Ganha quem chegar a 7 pontos com 2 de vantagem. O saque troca a cada dois pontos.' }); }
  else if (quebra) faixa('Quebra!', `${S.nomes[j]} venceu o game no saque do adversário`, j);
}
function fimDaPartida() {
  const j = S.vencedor;
  narrar(`Fim de jogo: ${S.nomes[j]} vence!`, `ponto${j === CPU ? ' cpu' : ''}`);
  try { const h = JSON.parse(localStorage.getItem(CHAVE_HIST)) || { v: 0, d: 0 }; if (j === EU) h.v++; else h.d++; localStorage.setItem(CHAVE_HIST, JSON.stringify(h)); } catch (e) { }
  SOM.tocar(j === EU ? 'vitoria' : 'derrota');
  UI.modal = 'fim';
}
function proximoPonto() {
  if (S.fase !== 'fimPonto' || S.vencedor !== null) return;
  S.fase = 'saque'; S.servico = 1; S.atacante = null; S.valorAtaque = 0; S.bonusSaque = false;
  UI.ultimo = null; UI.faixa = null;
  posicionarSaque();
}

/* ---------- quadra: posições e animação ---------- */
/* coordenadas da quadra (viewBox 320×520): linhas simples x 70–250, fundo y 40 (cima) e 480 (baixo), rede y 260 */
const POS = { jogador: [{ x: 200, y: 500 }, { x: 120, y: 20 }] };
function ladoSaque() { // pontos jogados no game: par = lado direito do sacador
  const n = S.tiebreak ? S.pontosTB : S.pontos[0] + S.pontos[1];
  return n % 2 === 0 ? 'direita' : 'esquerda';
}
function posicionarSaque() {
  const s = sacadorDoPonto(), r = outro(s), lado = ladoSaque();
  // quem está embaixo olha para cima: direita = x maior; quem está em cima: direita = x menor
  const xS = s === EU ? (lado === 'direita' ? 200 : 120) : (lado === 'direita' ? 120 : 200);
  const xR = r === EU ? (lado === 'direita' ? 120 : 200) : (lado === 'direita' ? 200 : 120);
  POS.jogador[s] = { x: xS, y: s === EU ? 500 : 20 };
  POS.jogador[r] = { x: xR, y: r === EU ? 500 : 20 };
  UI.bola = { x: xS + (s === EU ? 12 : -12), y: s === EU ? 478 : 42 };
}
function pontoNoQuadrado(rec, forte) { // quadrado de saque na diagonal
  const lado = ladoSaque(), naDireitaDoRec = lado === 'direita';
  const xMin = rec === EU ? (naDireitaDoRec ? 160 : 70) : (naDireitaDoRec ? 70 : 160);
  const x = xMin + 12 + Math.random() * 66, y = rec === EU ? 275 + Math.random() * 90 : 155 + Math.random() * 90;
  return [x + (forte ? 0 : 0), y];
}
function pontoForaQuadrado(rec) { const [x] = pontoNoQuadrado(rec); return [x, rec === EU ? 392 : 128]; }
function pontoProfundo(def) { return [80 + Math.random() * 160, def === EU ? 400 + Math.random() * 70 : 50 + Math.random() * 70]; }
function pontoFora(def) { const r = Math.random(); if (r < .5) return [80 + Math.random() * 160, def === EU ? 506 : 14]; return [Math.random() < .5 ? 52 : 268, def === EU ? 360 + Math.random() * 100 : 60 + Math.random() * 100]; }
function bolaPara(x, y, quica) { UI.bola = { x, y }; UI.quique = quica ? { x, y, k: Math.random() } : null; SOM.tocar('raquete'); if (quica) SOM.tocar('quique'); }
function bater(j) { UI.bate = j; }
/* quem vai rebater corre até a bola: fica ao lado dela, com a raquete virada para a bola,
   sem sair do próprio lado da quadra */
function aproximar(j) {
  const b = UI.bola, cima = j === CPU;
  const x = Math.max(30, Math.min(290, b.x - 22));
  const y = cima ? Math.max(14, Math.min(232, b.y - 14)) : Math.max(288, Math.min(506, b.y + 14));
  POS.jogador[j] = { x, y };
}

function faixa(titulo, sub, quem) { UI.faixa = { titulo, sub, cpu: quem === CPU }; }

/* ---------- desenho ---------- */
/* a quadra é desenhada uma vez; jogadores e bola ficam na tela e só mudam de posição,
   assim deslizam (transição de CSS) em vez de pular */
function jogadorSVG(j) {
  const cor = j === EU ? '#3d7bd9' : '#e2563d', cima = j === CPU;
  return `<ellipse cx="0" cy="${cima ? 4 : -2}" rx="15" ry="6" fill="rgba(0,0,0,.25)"/>
    <circle class="corpo" r="11" fill="${cor}"/><circle class="corpo" cy="${cima ? 9 : -9}" r="6.5" fill="#f1c9a0"/>
    <g class="braco"><path class="raquete" d="M10 0 l10 ${cima ? 10 : -10}"/><ellipse class="raquete" cx="24" cy="${cima ? 15 : -15}" rx="6" ry="8" transform="rotate(${cima ? 35 : -35} 24 ${cima ? 15 : -15})"/></g>
    <text class="nome" x="-15" y="4">${esc(S.nomes[j])}</text>`;
}
function montarQuadra() {
  $('#quadra').innerHTML = `<rect class="q-grama" width="320" height="520" rx="8"/><rect class="q-saibro" x="18" y="18" width="284" height="484" rx="4"/>
    <rect class="q-linha" x="40" y="40" width="240" height="440"/><path class="q-linha" d="M70 40V480 M250 40V480 M70 145H250 M70 375H250 M160 145V375 M160 40v8 M160 472v8"/>
    <text class="q-letra" x="80" y="168">A</text><text class="q-letra" x="228" y="168">D</text><text class="q-letra" x="80" y="282">D</text><text class="q-letra" x="228" y="282">A</text>
    <line class="q-rede-sombra" x1="26" y1="264" x2="294" y2="264"/><line class="q-rede" x1="26" y1="260" x2="294" y2="260"/>
    <circle cx="26" cy="260" r="4" fill="#f4f1e8"/><circle cx="294" cy="260" r="4" fill="#f4f1e8"/>
    <g id="camQuique"></g><g id="jog1" class="jog"></g><g id="jog0" class="jog"></g>
    <g id="bolinha" class="bolinha"><ellipse class="sombra" cx="2" cy="4" rx="6" ry="3"/><circle class="b" r="6"/><path d="M-4 -3q4 3 0 7 M4 -4q-3 4 1 8" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/></g>`;
}
function renderQuadra() {
  if (!S) return;
  if (!$('#jog0')) montarQuadra();
  for (const j of [EU, CPU]) {
    const g = $('#jog' + j), p = POS.jogador[j];
    if (g.dataset.nome !== S.nomes[j]) { g.innerHTML = jogadorSVG(j); g.dataset.nome = S.nomes[j]; }
    g.style.transform = `translate(${p.x}px,${p.y}px)`;
    g.classList.toggle('nome-dir', p.x < 95); // perto da borda esquerda, o nome passa para a direita
    g.classList.remove('bate');
    if (UI.bate === j) { void g.getBoundingClientRect(); g.classList.add('bate'); }
  }
  $('#bolinha').style.transform = `translate(${UI.bola.x}px,${UI.bola.y}px)`;
  const q = UI.quique, cq = $('#camQuique');
  const chave = q ? `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.k}` : '';
  if (cq.dataset.k !== chave) { cq.dataset.k = chave; cq.innerHTML = q ? `<circle class="marca-quique" cx="${q.x}" cy="${q.y}" r="8"/>` : ''; }
  UI.bate = null;
  $('#faixa').innerHTML = UI.faixa ? `<div class="faixa${UI.faixa.cpu ? ' cpu' : ''}"><b>${esc(UI.faixa.titulo)}</b>${UI.faixa.sub ? `<small>${esc(UI.faixa.sub)}</small>` : ''}</div>` : '';
}
function renderServicos() {
  const caixa = j => {
    const ativo = S && S.vencedor === null && sacadorDoPonto() === j && (S.fase === 'saque' || S.fase === 'fimPonto' ? true : false);
    const sv = S ? S.servico : 1;
    return `<span class="quem">${j === EU ? 'Você' : 'Computador'}</span>
      <span class="serv${ativo ? '' : ' inativo'}"><i class="${ativo && sv === 1 ? 'on' : ''}"></i>1º Serviço</span>
      <span class="serv${ativo ? '' : ' inativo'}"><i class="${ativo && sv === 2 ? 'on' : ''}"></i>2º Serviço</span>`;
  };
  $('#servCpu').innerHTML = caixa(CPU); $('#servEu').innerHTML = caixa(EU);
}
function renderPlacar() {
  if (!S) { $('#placar').innerHTML = ''; return; }
  const nSets = S.melhorDe, saca = sacadorDoPonto();
  const linha = j => `<tr><td class="nome">${S.vencedor === null && saca === j ? '<span class="saca" title="Sacando"></span>' : ''}${esc(S.nomes[j])}</td>
    ${Array.from({ length: nSets }, (_, i) => { const st = S.sets[i]; if (!st) return '<td class="vazio">·</td>'; const ganho = fimSet(st) === j; const tb = S.tbPontos[i]; return `<td class="${ganho ? 'ganho' : ''}">${st[j]}${tb != null && fimSet(st) !== null && !ganho ? `<sup style="font-size:12px">${tb}</sup>` : ''}</td>`; }).join('')}
    <td class="score">${S.vencedor === null ? textoPontos(j) : ''}</td></tr>`;
  $('#placar').innerHTML = `<table class="placar"><tr><th></th>${Array.from({ length: nSets }, (_, i) => `<th>SET ${i + 1}</th>`).join('')}<th>SCORE</th></tr>${linha(CPU)}${linha(EU)}</table>
    <div class="placar-info"><span>${S.vencedor !== null ? 'Fim de jogo' : S.tiebreak ? 'TIE-BREAK' : chamada()}</span><span>${S.melhorDe === 1 ? 'Set único' : 'Melhor de 3 sets'}</span></div>`;
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dadoHTML = (n, cls = '') => `<div class="dado ${cls}">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'p' : ''}"></i>`).join('')}</div>`;
function renderJogada() {
  const el = $('#jogada');
  if (!S) { el.innerHTML = ''; return; }
  const u = UI.ultimo, quem = quemAge(), rola = UI.rolou ? ' rola' : ''; UI.rolou = false;
  let dados = '';
  if (u) {
    const especial = (u.d[0] === u.d[1]) && ((u.fase === 'defesa' && u.d[0] === 6) || (u.fase !== 'defesa' && [1, 3, 6].includes(u.d[0])));
    dados = `<div class="dados">${dadoHTML(u.d[0], (especial ? 'especial' : '') + rola)}${dadoHTML(u.d[1], (especial ? 'especial' : '') + rola)}<div class="soma">${u.d[0] + u.d[1] + (u.bonus || 0)}<small>${S.nomes[u.quem]} · ${u.fase === 'saque' ? `${u.servico}º serviço` : u.fase}${u.bonus ? ' (+1)' : ''}</small></div></div>`;
  }
  let fase = '', botao = '', precisa = '';
  if (S.vencedor !== null) { fase = `${esc(S.nomes[S.vencedor])} venceu a partida!`; botao = b('verFim', 'Ver resultado', '', 'bola grande'); }
  else if (S.fase === 'fimPonto') { fase = `${UI.faixa ? esc(UI.faixa.titulo) : 'Fim do ponto'}<small>${esc(chamada())}</small>`; botao = b('proximo', 'Próximo ponto ›', '', 'bola grande'); }
  else if (quem === EU) {
    if (S.fase === 'saque') { fase = `Seu saque · ${S.servico}º serviço<small>Dupla de 6 é ace; dupla de 1 ou de 3 é falta.</small>`; botao = b('rolar', 'Sacar', '', 'bola grande'); }
    if (S.fase === 'ataque') { fase = 'Sua vez de atacar<small>Dupla de 6 é winner; dupla de 1 sai fora; dupla de 3 para na rede.</small>'; botao = b('rolar', 'Atacar', '', 'bola grande'); }
    if (S.fase === 'defesa') { const bonus = S.bonusSaque && sacadorDoPonto() === EU; fase = 'Defenda!'; precisa = `<div class="precisa">O computador atacou com <b>${S.valorAtaque}</b>. Você precisa de <b>${S.valorAtaque} ou mais</b>${bonus ? ' (com +1 do seu 1º serviço)' : ''}. Cuidado: dupla de 6 na defesa é erro não forçado.</div>`; botao = b('rolar', 'Defender', '', 'bola grande'); }
  } else {
    fase = `${S.fase === 'saque' ? 'Computador sacando' : S.fase === 'ataque' ? 'Computador atacando' : 'Computador defendendo'} <span class="pensando"><i></i><i></i><i></i></span>`;
    if (S.fase === 'defesa') precisa = `<div class="precisa">Você atacou com <b>${S.valorAtaque}</b>. O computador precisa de ${S.valorAtaque} ou mais.</div>`;
  }
  el.innerHTML = `<p class="fase">${fase}</p>${dados}${precisa}<div class="acoes">${botao}</div>
    <label class="auto"><input type="checkbox" id="chkAuto" ${auto ? 'checked' : ''}> Rolar meus dados automaticamente</label>`;
}
function renderNarracao() { $('#narracao').innerHTML = S ? S.narracao.slice(0, 40).map((n, i) => `<li class="${n.c}${i === 0 ? ' novo' : ''}">${esc(n.t)}</li>`).join('') : ''; }
function b(act, label, arg = '', cls = '', dis = false) { return `<button class="btn ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${dis ? 'disabled' : ''}>${label}</button>`; }

/* cards e janelas (sempre fechados pelo jogador) */
function mostrarCard(c) { UI.card = c; }
function renderCard() {
  const el = $('#card'), c = UI.card;
  if (!c || UI.modal) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="cartao"><button class="x" data-act="fecharCard" aria-label="Fechar">×</button><div class="trofeu" aria-hidden="true">${c.icone}</div><h3>${esc(c.titulo)}</h3><p>${esc(c.txt)}</p></div>`;
}
const regrasHTML = () => `<div class="regras">
  <h3>Sequência</h3><p>O sacador rola 2d6 e consulta a tabela de saque. Se nada acontecer, o outro jogador devolveu e ataca. Depois de cada ataque sem resultado especial, quem recebe precisa defender tirando um valor igual ou maior que o ataque. Defendendo, passa a atacar. Assim segue até alguém marcar o ponto.</p>
  <h3>No saque</h3><ul><li><span class="mini-dados">${dadoHTML(1)}${dadoHTML(1)}</span> Rede/Fora (falta)</li><li><span class="mini-dados">${dadoHTML(3)}${dadoHTML(3)}</span> Segundo serviço (falta)</li><li><span class="mini-dados">${dadoHTML(6)}${dadoHTML(6)}</span> Ace</li></ul>
  <p>Como no tênis: falta no 1º serviço vai para o 2º; falta no 2º é dupla falta e o ponto é do adversário. Quem acerta o 1º serviço ganha +1 na primeira defesa daquele ponto.</p>
  <h3>No ataque</h3><ul><li><span class="mini-dados">${dadoHTML(1)}${dadoHTML(1)}</span> Fora</li><li><span class="mini-dados">${dadoHTML(3)}${dadoHTML(3)}</span> Rede</li><li><span class="mini-dados">${dadoHTML(6)}${dadoHTML(6)}</span> Winner</li></ul>
  <h3>Na defesa</h3><ul><li><span class="mini-dados">${dadoHTML(6)}${dadoHTML(6)}</span> Erro não forçado</li></ul>
  <h3>Contagem</h3><p>0, 15, 30, 40 e game; com 40 iguais, é preciso abrir 2 pontos (vantagem). Set com 6 games e 2 de diferença; em 6–6, tie-break até 7 com 2 de vantagem. O saque troca a cada game.</p></div>`;
function renderModal() {
  const m = $('#modal'); let h = '';
  if (UI.modal === 'titulo') {
    let nome = ''; let hist = { v: 0, d: 0 };
    try { nome = localStorage.getItem('solo-tenis-nome') || ''; hist = JSON.parse(localStorage.getItem(CHAVE_HIST)) || hist; } catch (e) { }
    const salvo = carregar();
    h = `<div class="janela"><h1>Solo<span>Tênis</span></h1><p class="por2">by Lucas A. Machado</p>
      <p>Uma partida de tênis decidida nos dados: você contra o computador, ponto a ponto, com saque, ataque e defesa.</p>
      ${hist.v || hist.d ? `<p style="text-align:center">Seu histórico: <b>${hist.v}</b> vitória${hist.v === 1 ? '' : 's'} e <b>${hist.d}</b> derrota${hist.d === 1 ? '' : 's'}.</p>` : ''}
      ${salvo && salvo.vencedor === null ? `<div class="acts">${b('continuar', 'Continuar a partida', '', 'bola')}</div>` : ''}
      <form onsubmit="return false"><label class="campo">Seu nome<input type="text" id="nome" maxlength="16" value="${esc(nome)}" placeholder="Você"></label>
      <div class="formato"><label><input type="radio" name="sets" value="3" checked> Melhor de 3 sets</label><label><input type="radio" name="sets" value="1"> Set único</label></div></form>
      <div class="acts">${b('comecar', 'Entrar em quadra', '', 'bola grande')}${b('regras', 'Como jogar', '', 'ghost')}</div></div>`;
  } else if (UI.modal === 'regras') {
    h = `<div class="janela"><h2>Como jogar</h2>${regrasHTML()}<div class="acts">${b('fecharModal', 'Entendi', '', 'bola')}</div></div>`;
  } else if (UI.modal === 'menu') {
    h = `<div class="janela"><h2>Menu</h2><div class="acts col">${b('regras', 'Como jogar')}${b('som', SOM.mudo() ? 'Ligar o som' : 'Desligar o som')}${b('inicio', 'Nova partida')}${b('fecharModal', 'Voltar', '', 'bola')}</div></div>`;
  } else if (UI.modal === 'fim' && S && S.vencedor !== null) {
    const j = S.vencedor, ganhei = j === EU;
    const linhas = [['Pontos ganhos', 'pontos'], ['Aces', 'aces'], ['Duplas faltas', 'duplas'], ['Winners e pontos de ataque', 'winners'], ['Erros não forçados', 'erros'], ['Bolas na rede ou fora', 'foraRede']];
    const p1 = e => e.primeiroTotal ? Math.round(e.primeiroOk / e.primeiroTotal * 100) + '%' : '—';
    h = `<div class="janela"><h2 style="text-align:center">${ganhei ? 'Vitória!' : 'Derrota'}</h2>
      <p style="text-align:center">${ganhei ? `${esc(S.nomes[EU])} venceu o computador.` : 'O computador levou esta. Revanche?'}</p>
      <p class="sets-final">${S.sets.filter(st => fimSet(st) !== null).map((st, i) => `${st[EU]}–${st[CPU]}${S.tbPontos[i] != null ? `(${S.tbPontos[i]})` : ''}`).join('  ')}</p>
      <table class="estat"><tr><th></th><th>${esc(S.nomes[EU])}</th><th>Computador</th></tr>${linhas.map(([t, k]) => `<tr><td>${t}</td><td>${S.est[EU][k]}</td><td>${S.est[CPU][k]}</td></tr>`).join('')}<tr><td>1º serviço dentro</td><td>${p1(S.est[EU])}</td><td>${p1(S.est[CPU])}</td></tr></table>
      <div class="acts">${b('revanche', 'Revanche', '', 'bola grande')}${b('inicio', 'Tela inicial')}<a class="btn ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">LamGames</a></div></div>`;
  }
  m.innerHTML = h; m.classList.toggle('aberto', !!h);
}

function render() {
  if (S) { const q = quemAge(); if (q !== null && (S.fase === 'ataque' || S.fase === 'defesa')) aproximar(q); renderQuadra(); renderServicos(); renderPlacar(); renderJogada(); renderNarracao(); }
  $('#btnSom').textContent = SOM.mudo() ? 'Som: desligado' : 'Som: ligado';
  renderCard(); renderModal();
  agendarCpu();
}

/* o computador (e o modo automático) jogam sozinhos, com uma pausa para dar tempo de ver */
function agendarCpu() {
  clearTimeout(timerCpu);
  if (!S || UI.modal || UI.card) return;
  const quem = quemAge();
  if (quem === CPU || (quem === EU && auto)) timerCpu = setTimeout(() => act('rolar'), quem === CPU ? 1100 : 800);
  else if (S.fase === 'fimPonto' && auto && S.vencedor === null) timerCpu = setTimeout(() => act('proximo'), 1600);
}

function salvar() { try { if (S) localStorage.setItem(CHAVE, JSON.stringify({ S, pos: POS.jogador, bola: UI.bola })); } catch (e) { } }
function carregar() { try { const t = localStorage.getItem(CHAVE); return t ? JSON.parse(t).S : null; } catch (e) { return null; } }

const A = {
  comecar() {
    const nome = ($('#nome') || {}).value ? $('#nome').value.trim() : '';
    const sets = +((document.querySelector('input[name=sets]:checked') || {}).value || 3);
    try { localStorage.setItem('solo-tenis-nome', nome); } catch (e) { }
    novaPartida(nome || 'Você', sets);
  },
  continuar() { try { const t = JSON.parse(localStorage.getItem(CHAVE)); S = t.S; if (t.pos) POS.jogador = t.pos; if (t.bola) UI.bola = t.bola; UI.modal = null; UI.faixa = null; } catch (e) { } },
  revanche() { novaPartida(S.nomes[EU], S.melhorDe); },
  rolar() { rolar(); },
  proximo() { proximoPonto(); },
  regras() { UI.modal = 'regras'; }, menu() { UI.modal = 'menu'; },
  fecharModal() { UI.modal = S ? null : 'titulo'; },
  inicio() { UI.modal = 'titulo'; },
  verFim() { UI.modal = 'fim'; },
  fecharCard() { UI.card = null; },
  som() { SOM.alternar(); },
};
function act(n, a) {
  if (!A[n]) return;
  A[n](a);
  salvar();
  render();
}
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t && !t.disabled) act(t.dataset.act, t.dataset.arg); });
document.addEventListener('change', e => { if (e.target.id === 'chkAuto') { auto = e.target.checked; try { localStorage.setItem(CHAVE_AUTO, auto ? '1' : '0'); } catch (er) { } agendarCpu(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (UI.card) act('fecharCard'); else if (UI.modal === 'regras' || UI.modal === 'menu') act('fecharModal'); return; }
  if (e.target.matches && e.target.matches('input')) { if (e.key === 'Enter' && UI.modal === 'titulo') act('comecar'); return; }
  if ((e.key === ' ' || e.key === 'Enter') && S && !UI.modal && !UI.card) {
    const quem = quemAge();
    if (quem === EU) { e.preventDefault(); act('rolar'); } else if (S.fase === 'fimPonto' && S.vencedor === null) { e.preventDefault(); act('proximo'); }
  }
});

render();
window.soloTenis = { estado: () => S, act, ui: UI };
}
