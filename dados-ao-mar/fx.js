/* Dados ao Mar — animações de eventos */
const FX = (() => {
  const ondas = `<g class="fx-waves"><path d="M-400 196 q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V260 H-400z"/><path class="w2" d="M-400 212 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V260 H-400z"/></g>`;
  const navio = (cls, bandeira = '') => `<g class="fx-ship ${cls}"><g class="bob"><path class="h" d="M-62 0 H62 L46 30 H-48Z"/><path class="win" d="M-36 10h8M-14 10h8M8 10h8M30 10h8"/><path class="m" d="M-6 0 V-96 M32 0 V-64"/><path class="s" d="M-6 -90 Q34 -58 -6 -10Z"/><path class="s" d="M32 -60 Q58 -38 32 -6Z"/><path class="s" d="M-10 -90 Q-50 -52 -10 -10Z"/><path class="f" d="M-6 -96 l-26 8 l26 8z"/>${bandeira}</g></g>`;
  const caveira = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="5" fill="#f3ecdc"/><rect x="-3" y="3" width="6" height="4" fill="#f3ecdc"/><circle cx="-2" cy="-.5" r="1.4" fill="#111"/><circle cx="2" cy="-.5" r="1.4" fill="#111"/></g>`;
  const moedas = (n, cx, cy) => Array.from({ length: n }, (_, i) => { const a = -150 + i * (120 / (n - 1)) + (Math.random() * 14 - 7); const d = 70 + Math.random() * 60; return `<g class="coin" style="--dx:${(Math.cos(a * Math.PI / 180) * d).toFixed(0)}px;--dy:${(Math.sin(a * Math.PI / 180) * d).toFixed(0)}px;animation-delay:${(i * 35)}ms" transform="translate(${cx} ${cy})"><ellipse rx="7" ry="7" /><ellipse class="in" rx="3.5" ry="3.5"/></g>`; }).join('');
  const chuva = () => Array.from({ length: 46 }, () => { const x = Math.random() * 460 - 30, y = Math.random() * 240 - 20; return `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - 8).toFixed(0)}" y2="${(y + 22).toFixed(0)}" style="animation-delay:-${(Math.random()).toFixed(2)}s"/>`; }).join('');
  const areia = () => Array.from({ length: 38 }, () => `<line x1="${(Math.random() * 400).toFixed(0)}" y1="${(Math.random() * 240).toFixed(0)}" x2="${(Math.random() * 400 + 30).toFixed(0)}" y2="${(Math.random() * 240).toFixed(0)}" style="animation-delay:-${Math.random().toFixed(2)}s"/>`).join('');
  const brilhos = (n, cor) => Array.from({ length: n }, (_, i) => `<g transform="translate(${(80 + Math.random() * 240).toFixed(0)} ${(110 + Math.random() * 90).toFixed(0)})"><path class="spark" style="--c:${cor};animation-delay:${i * 70}ms" d="M0 -9 L2 -2 L9 0 L2 2 L0 9 L-2 2 L-9 0 L-2 -2Z"/></g>`).join('');
  const bolhas = () => Array.from({ length: 10 }, (_, i) => `<circle class="bubble" cx="${(170 + Math.random() * 60).toFixed(0)}" cy="${(190 + Math.random() * 20).toFixed(0)}" r="${(2 + Math.random() * 4).toFixed(1)}" style="animation-delay:${(500 + i * 90)}ms"/>`).join('');
  const raios = (cor) => `<g transform="translate(200 120)"><g class="rays">${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M0 0 L-9 -150 L9 -150Z" fill="${cor}"/>`).join('')}</g></g>`;
  const tiro = lado => {
    const de = lado === 'meu' ? 60 : 340, ate = lado === 'meu' ? 330 : 70;
    return `${ondas}<g class="cannon ${lado}" transform="translate(${de} 176)"><rect x="-18" y="-8" width="36" height="16" rx="5"/><circle class="smoke" r="14" cx="${lado === 'meu' ? 26 : -26}"/><circle class="smoke s2" r="10" cx="${lado === 'meu' ? 40 : -40}" cy="-8"/></g>
      <circle class="ball" r="6" style="--x0:${de}px;--x1:${ate}px"/><g transform="translate(${ate} 170)"><g class="boom"><circle r="26"/><path d="M0 -38 L7 -10 L34 -14 L12 4 L26 30 L0 14 L-24 30 L-12 4 L-34 -14 L-7 -10Z"/></g></g>`;
  };

  const CENAS = {
    navioInimigo: { c: 'sea night', d: 2000, s: () => `${ondas}${navio('enemy from-right', caveira(-20, -88))}` },
    amigo: { c: 'sea day', d: 1800, s: () => `${ondas}${navio('friend from-left')}` },
    monstro: { c: 'sea night', d: 2000, s: () => `${ondas}${[110, 200, 290].map((x, i) => `<g transform="translate(${x} 205)"><path class="tentacle" style="animation-delay:${i * 160}ms" d="M-10 0 C-30 -50 25 -80 -5 -130 C-15 -150 18 -158 14 -136 C10 -110 30 -70 12 0Z"/></g>`).join('')}<circle class="eye" cx="200" cy="200" r="0"/>` },
    homemPeixe: { c: 'sea night', d: 1700, s: () => `${ondas}<g class="leaper"><ellipse rx="22" ry="34" fill="#3f8f7d"/><circle cx="-8" cy="-14" r="5" fill="#ffe26b"/><circle cx="8" cy="-14" r="5" fill="#ffe26b"/><path d="M-16 6 q16 10 32 0" stroke="#0b2b2b" stroke-width="3" fill="none"/><path d="M-20 30 l-14 18 l20 -6z M20 30 l14 18 l-20 -6z" fill="#2c6d5f"/></g>` },
    tempestade: { c: 'storm', d: 2100, s: () => `<g class="rain">${chuva()}</g>${ondas}<path class="bolt" d="M220 -10 L180 90 L212 90 L170 200 L250 70 L214 70 L248 -10Z"/><rect class="flash" x="-50" y="-50" width="500" height="340"/>` },
    calmaria: { c: 'sea day', d: 1600, s: () => `<g transform="translate(300 60)"><g class="sun"><circle r="26"/>${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M0 -34 V-46"/>`).join('')}</g></g>${[0, 1, 2].map(i => `<path class="gull" style="animation-delay:${i * 200}ms;--y:${60 + i * 26}px" d="M0 0 q9 -9 18 0 q9 -9 18 0"/>`).join('')}${ondas}` },
    pesca: { c: 'sea day', d: 1500, s: () => `${ondas}<g class="fish"><path d="M-18 0 q18 -14 36 0 q-18 14 -36 0z M18 0 l12 -9 v18z"/><circle cx="-8" cy="-2" r="2" fill="#0b2b2b"/></g><circle class="splash" cx="140" cy="196" r="4"/><circle class="splash s2" cx="260" cy="196" r="4"/>` },
    tiroMeu: { c: 'sea night', d: 1100, s: () => tiro('meu') },
    tiroDeles: { c: 'sea night', d: 1100, s: () => tiro('deles') },
    afundar: { c: 'sea night', d: 2000, s: () => `${navio('sink', caveira(-20, -88))}${bolhas()}${ondas}` },
    naufragio: { c: 'sea night', d: 2300, s: () => `${navio('sink mine')}${bolhas()}${ondas}` },
    fuga: { c: 'sea day', d: 1500, s: () => `${ondas}${navio('flee')}${[60, 90, 120].map((y, i) => `<path class="wind" style="animation-delay:${i * 120}ms" d="M40 ${y} h90 q20 0 20 -12"/>`).join('')}` },
    descoberta: { c: 'sea day', d: 2100, s: () => `<g class="isle"><path class="sand" d="M110 200 Q130 140 200 138 Q280 136 300 200Z"/><path class="trunk" d="M205 150 q-6 -40 6 -70"/><path class="leaf" d="M211 80 q-30 -6 -44 14 M211 80 q30 -10 44 8 M211 80 q-12 -24 -36 -26 M211 80 q14 -26 38 -22"/></g>${ondas}<circle class="ring" cx="200" cy="150" r="10"/>` },
    atracar: { c: 'sea day', d: 1500, s: () => `${ondas}<g class="anchor"><path d="M0 -40 V20 M-14 -26 H14 M-22 6 q22 30 44 0"/><circle cy="-46" r="7"/></g><ellipse class="splash-ring" cx="200" cy="198" rx="6" ry="2"/>` },
    inimigo: { c: 'land dusk', d: 1700, s: () => `<path class="bush" d="M40 230 Q60 150 130 170 Q150 120 210 150 Q260 110 300 160 Q360 150 370 230Z"/>${[[150, 175], [250, 165]].map(([x, y], i) => `<g class="eyes" style="animation-delay:${i * 200}ms"><ellipse cx="${x - 9}" cy="${y}" rx="6" ry="3.5"/><ellipse cx="${x + 9}" cy="${y}" rx="6" ry="3.5"/></g>`).join('')}` },
    golpe: { c: 'clash', d: 800, s: () => `<path class="slash" d="M90 190 Q200 120 320 40"/><path class="slash thin" d="M110 205 Q210 140 330 66"/>${brilhos(5, '#fff6c8')}` },
    dano: { c: 'clash hurt', d: 800, s: () => [0, 1, 2].map(i => `<path class="claw" style="animation-delay:${i * 70}ms" d="M${140 + i * 40} 40 Q${120 + i * 40} 120 ${150 + i * 40} 200"/>`).join('') },
    inseto: { c: 'land', d: 1500, s: () => Array.from({ length: 7 }, (_, i) => `<g class="bug" style="animation-delay:-${(i * .17).toFixed(2)}s;--ox:${120 + i * 26}px;--oy:${80 + (i % 3) * 40}px"><ellipse rx="4" ry="3"/><ellipse class="wing" cx="-2" cy="-4" rx="4" ry="2"/><ellipse class="wing" cx="2" cy="-4" rx="4" ry="2"/></g>`).join('') },
    escorrega: { c: 'land', d: 1600, s: () => `<path class="slope" d="M0 60 L400 230 L0 240Z"/>${[0, 1, 2, 3].map(i => `<path class="rock" style="animation-delay:${i * 150}ms" d="M-12 -8 L6 -14 L14 2 L2 12 L-14 6Z"/>`).join('')}` },
    armadilha: { c: 'land dusk', d: 1400, s: () => `<rect x="0" y="200" width="400" height="40" fill="#3a2b20"/>${Array.from({ length: 11 }, (_, i) => `<path class="spike" style="animation-delay:${(i % 4) * 50}ms" d="M${40 + i * 30} 204 l12 -70 l12 70z"/>`).join('')}` },
    desmaiou: { c: 'heat', d: 2000, s: () => `${raios('rgba(255,214,90,.25)')}<circle class="bigsun" cx="200" cy="120" r="46"/><rect class="faint" x="-50" y="-50" width="500" height="340"/>` },
    tempestadeAreia: { c: 'sand', d: 2000, s: () => `<g class="gust">${areia()}</g><path class="dune" d="M0 210 Q100 170 200 205 T400 200 V240 H0Z"/>` },
    tesouro: { c: 'gold', d: 2000, s: () => `${raios('rgba(255,215,90,.18)')}<g class="chest" transform="translate(200 170)"><rect x="-44" y="-10" width="88" height="46" rx="4"/><path class="band" d="M-44 6 H44 M-10 -10 V36 M10 -10 V36"/><g class="lid"><path d="M-44 -10 Q0 -48 44 -10Z"/></g></g>${moedas(12, 200, 150)}` },
    ouro: { c: 'gold', d: 1500, s: () => moedas(14, 200, 190) },
    vitoria: { c: 'gold', d: 1700, s: () => `${raios('rgba(255,215,90,.22)')}${brilhos(10, '#ffe27a')}<g class="crossed" transform="translate(200 125)"><path d="M-60 50 L50 -60 M60 50 L-50 -60"/><path class="hilt" d="M-48 30 L-30 48 M48 30 L30 48"/></g>` },
    cura: { c: 'heal', d: 1500, s: () => `${brilhos(9, '#8ff0a4')}<g class="potion" transform="translate(200 140)"><path d="M-8 -40 h16 v18 q26 12 26 40 a34 34 0 0 1 -68 0 q0 -28 26 -40z"/><path class="liq" d="M-30 14 q30 -12 60 0 a30 30 0 0 1 -60 0z"/></g>` },
    caca: { c: 'land', d: 1300, s: () => `<path class="grassline" d="M0 220 q20 -14 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V240 H0Z"/><g class="arrow"><path d="M-40 0 H30"/><path class="tip" d="M30 -6 L44 0 L30 6Z"/><path class="fl" d="M-40 0 l-10 -8 M-40 0 l-10 8"/></g>` },
    dungeon: { c: 'dark', d: 1900, s: () => `${Array.from({ length: 6 }, (_, i) => `<rect class="step" style="animation-delay:${i * 110}ms" x="${120 + i * 14}" y="${110 + i * 18}" width="${160 - i * 28}" height="12"/>`).join('')}<g class="torch" transform="translate(110 90)"><rect x="-3" y="0" width="6" height="40" fill="#5a3a1e"/><path class="fire" d="M0 -26 C10 -12 8 -4 0 2 C-8 -4 -10 -12 0 -26Z"/></g>` },
    passos: { c: 'land soft', d: 1000, s: () => [0, 1, 2, 3].map(i => `<g class="foot" style="animation-delay:${i * 150}ms" transform="translate(${130 + i * 46} ${150 + (i % 2) * 22}) rotate(80)"><ellipse rx="7" ry="11"/><circle cx="-5" cy="-14" r="2.4"/><circle cx="0" cy="-16" r="2.4"/><circle cx="5" cy="-14" r="2.4"/></g>`).join('') },
    fim: { c: 'dark', d: 2600, s: () => `<g class="bigskull" transform="translate(200 120)"><path d="M0 -60 a50 50 0 0 0 -50 50 c0 20 10 30 20 36 v24 h60 v-24 c10 -6 20 -16 20 -36 a50 50 0 0 0 -50 -50z"/><circle cx="-18" cy="-8" r="13"/><circle cx="18" cy="-8" r="13"/><path d="M0 8 l-7 14 h14z"/></g>` },
  };

  /* cada evento vira um card: cena animada, título e o que aconteceu (texto do diário).
     O card fica na tela até o jogador fechar no X (ou fazer outra ação). */
  let fila = [], atual = null, ato = false;
  function fechar(el) {
    if (!el || el.classList.contains('out')) return;
    el.classList.add('out');
    setTimeout(() => { el.remove(); if (atual === el) atual = null; tocar(); }, 260);
  }
  function tocar() {
    const host = document.getElementById('fx');
    if (!host || atual || !fila.length) return;
    const { tipo, texto, linhas } = fila.shift();
    const c = CENAS[tipo]; if (!c) { tocar(); return; }
    const el = document.createElement('div');
    el.className = `fx-card ${c.c} fx-${tipo}`;
    el.style.setProperty('--dur', `${c.d}ms`);
    const ls = (linhas || []).filter(l => l && l.h && l.h.replace(/<[^>]+>/g, '').trim() !== String(texto).replace(/<[^>]+>/g, '').trim()).slice(-7);
    el.innerHTML = `<svg viewBox="0 0 400 240" aria-hidden="true">${c.s()}</svg>
      <button class="fx-x" type="button" aria-label="Fechar">×</button>
      ${texto ? `<div class="fx-cap">${texto}</div>` : ''}
      ${ls.length ? `<ul class="fx-txt">${ls.map(l => `<li class="${l.c || ''}">${l.h}</li>`).join('')}</ul>` : ''}`;
    el.querySelector('.fx-x').addEventListener('click', e => { e.stopPropagation(); fechar(el); });
    host.appendChild(el);
    atual = el;
    if (typeof SOM !== "undefined") SOM.fx(tipo);
    el.querySelector('.fx-x').focus({ preventScroll: true });
  }
  /* uma nova ação do jogador substitui o card que está na tela */
  function novoAto() { ato = true; }
  function play(tipo, texto = '', { linhas = null } = {}) {
    if (ato) { ato = false; fila = []; if (atual) { atual.remove(); atual = null; } }
    fila.push({ tipo, texto, linhas });
    if (fila.length > 3) fila = fila.slice(-3);
    setTimeout(tocar, 0);
  }
  function limpar() { fila = []; if (atual) atual.remove(); atual = null; }
  /* fecha o card aberto (tecla Esc) */
  function fecharAtual() { if (atual) { fechar(atual); return true; } return false; }
  return { play, limpar, novoAto, fecharAtual, cenas: CENAS };
})();
