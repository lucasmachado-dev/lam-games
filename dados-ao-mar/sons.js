/* Dados ao Mar — efeitos sonoros sintetizados (Web Audio, sem arquivos) */
const SOM = (() => {
  const CHAVE = 'dadosaomar-som';
  let ctx = null, mudo = false;
  try { mudo = localStorage.getItem(CHAVE) === 'mudo'; } catch (e) { }
  function ac() {
    if (mudo) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tom(freq, dur, tipo = 'sine', vol = .15, ate = null, atraso = 0) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + atraso, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(freq, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
  }
  function ruido(dur, vol = .2, freq = 1000, filtro = 'lowpass', atraso = 0, ate = null) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + atraso, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = filtro; f.frequency.setValueAtTime(freq, t); if (ate) f.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + .02);
  }
  const notas = (fs, dur = .14, tipo = 'triangle', vol = .12, passo = .11) => fs.forEach((f, i) => tom(f, dur + .1, tipo, vol, null, i * passo));
  const SONS = {
    canhao: () => { ruido(.6, .5, 500, 'lowpass', 0, 80); tom(90, .45, 'sine', .35, 35); },
    moedas: () => [0, 1, 2, 3].forEach(i => tom(1500 + Math.random() * 900, .09, 'triangle', .07, null, i * .07)),
    espada: () => { ruido(.16, .3, 2500, 'highpass'); tom(1200, .18, 'sawtooth', .04, 400); },
    dano: () => tom(220, .28, 'square', .08, 80),
    porta: () => { tom(130, .55, 'sawtooth', .035, 210); ruido(.25, .08, 300, 'lowpass', .45); },
    tempestade: () => { ruido(1.6, .25, 700, 'lowpass'); ruido(.9, .5, 160, 'lowpass', .35); },
    sucesso: () => notas([523, 659, 784]),
    falha: () => tom(240, .35, 'triangle', .12, 140),
    mar: () => ruido(1.1, .14, 500, 'bandpass', 0, 1200),
    agua: () => { ruido(.35, .2, 1400, 'bandpass', 0, 400); tom(600, .15, 'sine', .05, 200); },
    monstro: () => { tom(70, .9, 'sawtooth', .14, 40); ruido(.8, .15, 250, 'lowpass'); },
    alerta: () => { tom(392, .3, 'square', .05); tom(523, .35, 'square', .05, null, .3); },
    zumbido: () => { for (let i = 0; i < 6; i++) tom(240 + (i % 2) * 40, .1, 'sawtooth', .03, null, i * .08); },
    pedras: () => [0, 1, 2, 3].forEach(i => ruido(.12, .25, 400 + i * 150, 'lowpass', i * .13)),
    vento: () => ruido(1.4, .2, 300, 'bandpass', 0, 2000),
    flecha: () => ruido(.3, .2, 3000, 'bandpass', 0, 800),
    passos: () => { ruido(.07, .12, 500, 'lowpass'); ruido(.07, .12, 450, 'lowpass', .25); },
    vitoria: () => notas([523, 659, 784, 1046], .18, 'triangle', .13, .13),
    fim: () => notas([392, 330, 262, 196], .3, 'sine', .14, .25),
    meta: () => notas([659, 784, 988, 1318], .16, 'triangle', .13, .1),
    clique: () => tom(900, .04, 'triangle', .03),
  };
  const DE_FX = {
    navioInimigo: 'alerta', amigo: 'sucesso', monstro: 'monstro', homemPeixe: 'monstro', tempestade: 'tempestade', calmaria: 'mar', pesca: 'agua',
    tiroMeu: 'canhao', tiroDeles: 'canhao', afundar: 'canhao', naufragio: 'canhao', fuga: 'mar', descoberta: 'sucesso', atracar: 'agua',
    inimigo: 'alerta', golpe: 'espada', dano: 'dano', inseto: 'zumbido', escorrega: 'pedras', armadilha: 'espada', desmaiou: 'falha',
    tempestadeAreia: 'vento', tesouro: 'moedas', ouro: 'moedas', vitoria: 'vitoria', cura: 'sucesso', caca: 'flecha', dungeon: 'porta', passos: 'passos', fim: 'fim',
  };
  function tocar(nome) { if (mudo || !SONS[nome]) return; try { SONS[nome](); } catch (e) { } }
  return {
    tocar,
    fx: tipo => tocar(DE_FX[tipo]),
    mudo: () => mudo,
    alternar() { mudo = !mudo; try { localStorage.setItem(CHAVE, mudo ? 'mudo' : 'som'); } catch (e) { } if (!mudo) tocar('clique'); return mudo; },
  };
})();
