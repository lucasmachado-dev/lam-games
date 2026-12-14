/* Dados ao Mar — card de duelo durante o combate */
const DUEL = (() => {
  const CORES = {
    'Javali Selvagem': '#6b4a2b', 'Lobo': '#7d8088', 'Urso Adulto': '#4a2f1b', 'Urso Filhote': '#6a452a', 'Cão Selvagem': '#b08a55', 'Rato Gigante': '#77706a', 'Homem Tigre': '#d9822b',
    'Aranha Gigante': '#222', 'Centopeia Gigante': '#7a2e1e', 'Escorpião Gigante': '#a0522d', 'Louva-a-Deus Humano': '#5f9e3a',
    'Lesma Gigante': '#9aa64b', 'Sapo Cuspidor': '#4f8f3a', 'Enguia de Sangue': '#8c1d2b', 'Verme Gigante da Areia': '#c9a36a',
    'Fantasma': '#cfe3ea', 'Demônio da Neblina': '#9fb0c2', 'Demônio da Areia': '#d8b878', 'Demônio da Rocha': '#6e6a62',
    'Coruja Gigante': '#8a6a45', 'Águia Gigante': '#5a3d22', 'Homem Pássaro': '#3d6f9e', 'Morcegos': '#2d2633',
    'Lagarto Gigante': '#5f7f3a', 'Homem Lagarto': '#4f7a4a', 'Cobra Venenosa': '#3f7a2a',
    'Gigante da Floresta': '#3f6b3a', 'Troll': '#5b7a52', 'Ogro': '#8a7a4a', 'Homem Urso': '#5a3a22',
    'Orc': '#5c7a3a', 'Goblin do Pântano': '#6b8a3a', 'Anão': '#8a4a2a', 'Troglodita': '#7a6a5a', 'Homem Peixe': '#3f8f7d', 'Homem Macaco': '#5a4030', 'Homem da Caverna': '#8a6a4a',
  };
  function tipo(nome) {
    const n = nome.toLowerCase();
    if (/navio/.test(n)) return 'navio';
    if (/elemental|enguia gigante|polvo|gigante do mar|caranguejo/.test(n)) return 'kraken';
    if (/gigante da floresta|troll|ogro|homem urso|demônio da rocha/.test(n)) return 'gigante';
    if (/pirata|ladr|caverna|goblin|orc|anão|troglodita|homem peixe|homem macaco|homem tigre/.test(n)) return 'humano';
    if (/javali|lobo|urso|cão|rato/.test(n)) return 'fera';
    if (/coruja|águia|pássaro|morcego/.test(n)) return 'ave';
    if (/aranha|centopeia|escorpi|louva/.test(n)) return 'inseto';
    if (/lesma|sapo|sanguessuga|enguia|verme/.test(n)) return 'gosma';
    if (/fantasma|demônio/.test(n)) return 'espectro';
    if (/lagarto|cobra|hidra|cabeça|corpo/.test(n)) return 'reptil';
    return 'gigante';
  }
  const pirataCor = n => ['#2f4f8a', '#6a2f7a', '#2f6a4a', '#7a5a2f'][n.length % 4];

  /* sprites: todos olhando para a direita, pés em y=112 */
  const SP = {
    heroi: () => `<ellipse class="sh" cx="60" cy="113" rx="26" ry="5"/>
      <path d="M48 80 l-6 32 h10 l6 -26z M66 80 l8 32 h-10 l-6 -26z" fill="#2a2a33"/>
      <path d="M42 52 q18 -8 36 0 l6 34 h-48z" fill="#b8352b"/><path d="M58 52 v34" stroke="#f2c14e" stroke-width="3"/>
      <circle cx="60" cy="38" r="13" fill="#f1c9a0"/><path d="M64 36 h6" stroke="#111" stroke-width="2.5"/><path d="M54 33 l6 3" stroke="#111" stroke-width="2"/>
      <path d="M40 30 q20 -22 40 0 q-20 -8 -40 0z" fill="#111"/><path d="M47 27 q13 -5 26 0" stroke="#f2c14e" stroke-width="2" fill="none"/>
      <path d="M78 58 l14 6" stroke="#f1c9a0" stroke-width="7" stroke-linecap="round"/>
      <g class="arma"><path d="M90 64 L118 40" stroke="#dfe6ea" stroke-width="4" stroke-linecap="round"/><path d="M86 60 l8 8" stroke="#f2c14e" stroke-width="4" stroke-linecap="round"/></g>`,
    humano: (c, n) => `<ellipse class="sh" cx="60" cy="113" rx="26" ry="5"/>
      <path d="M48 80 l-6 32 h10 l6 -26z M66 80 l8 32 h-10 l-6 -26z" fill="#33302a"/>
      <path d="M42 52 q18 -8 36 0 l6 34 h-48z" fill="${c || pirataCor(n)}"/>
      <circle cx="60" cy="38" r="13" fill="${/peixe/i.test(n) ? '#6fbfa8' : /goblin|orc/i.test(n) ? '#8fb05a' : '#e0b48a'}"/><circle cx="65" cy="36" r="2" fill="#111"/>
      <path d="M46 30 q14 -16 28 0 z" fill="#c0392b"/><path d="M74 30 l8 -2 l-4 6z" fill="#c0392b"/>
      ${/anão|caverna|macaco/i.test(n) ? '<path d="M50 44 q10 18 20 0z" fill="#5a3a22"/>' : ''}
      <path d="M78 58 l14 6" stroke="#e0b48a" stroke-width="7" stroke-linecap="round"/><g class="arma"><path d="M90 64 L114 44" stroke="#b9c0c4" stroke-width="4" stroke-linecap="round"/></g>`,
    gigante: (c) => `<ellipse class="sh" cx="60" cy="113" rx="34" ry="6"/>
      <path d="M40 82 l-4 30 h14 l4 -26z M70 82 l6 30 h-14 l-4 -26z" fill="#3a2f25"/>
      <path d="M30 44 q30 -14 60 0 l4 42 h-68z" fill="${c}"/><circle cx="62" cy="28" r="15" fill="${c}"/><circle cx="58" cy="26" r="3" fill="#ffdf6b"/><circle cx="68" cy="26" r="3" fill="#ffdf6b"/>
      <path d="M56 36 h14" stroke="#111" stroke-width="2.5"/><g class="arma"><path d="M88 54 L112 24" stroke="#5a3a1e" stroke-width="9" stroke-linecap="round"/><circle cx="112" cy="22" r="9" fill="#5a3a1e"/></g>`,
    fera: (c) => `<ellipse class="sh" cx="60" cy="113" rx="38" ry="5"/>
      <path d="M30 84 v26 h8 v-22 M48 88 v22 h8 v-22 M72 88 v22 h8 v-22 M86 84 v26 h8 v-24" fill="${c}" stroke="${c}" stroke-width="2"/>
      <ellipse cx="60" cy="76" rx="38" ry="20" fill="${c}"/><path d="M22 70 q-14 -6 -14 8" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M86 64 q18 -12 30 6 q-6 12 -22 12z" fill="${c}"/><path d="M90 58 l4 -10 l6 10z" fill="${c}"/><circle cx="104" cy="66" r="2.6" fill="#ffdf6b"/>
      <path d="M112 76 l6 4 M108 78 l4 6" stroke="#fff" stroke-width="2"/>`,
    ave: (c) => `<ellipse class="sh" cx="60" cy="113" rx="22" ry="4"/>
      <g class="asa"><path d="M58 60 Q20 20 6 56 Q30 52 52 72z" fill="${c}"/></g><ellipse cx="62" cy="70" rx="20" ry="24" fill="${c}"/>
      <circle cx="72" cy="46" r="12" fill="${c}"/><circle cx="76" cy="44" r="3" fill="#ffdf6b"/><path d="M84 46 l12 4 l-12 4z" fill="#e8a23a"/>
      <path d="M56 94 v14 M68 94 v14" stroke="#e8a23a" stroke-width="3"/>`,
    inseto: (c, n) => `<ellipse class="sh" cx="60" cy="113" rx="40" ry="5"/>
      ${[0, 1, 2, 3].map(i => `<path d="M${36 + i * 14} 86 q-8 10 -14 24 M${40 + i * 14} 86 q8 10 12 24" stroke="${c}" stroke-width="3" fill="none"/>`).join('')}
      <ellipse cx="44" cy="80" rx="18" ry="12" fill="${c}"/><ellipse cx="72" cy="80" rx="14" ry="11" fill="${c}"/><circle cx="92" cy="76" r="9" fill="${c}"/>
      <circle cx="96" cy="72" r="2.4" fill="#ff5a3a"/><circle cx="90" cy="72" r="2.4" fill="#ff5a3a"/>
      ${/escorp/i.test(n) ? `<path d="M28 78 q-20 -30 8 -44 l6 6" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>` : ''}`,
    gosma: (c) => `<ellipse class="sh" cx="60" cy="113" rx="40" ry="5"/>
      <path d="M18 112 Q22 60 60 58 Q100 56 104 112z" fill="${c}"/><path d="M30 100 q10 -6 20 0" stroke="rgba(255,255,255,.35)" stroke-width="3" fill="none"/>
      <circle cx="70" cy="76" r="7" fill="#fff"/><circle cx="86" cy="74" r="7" fill="#fff"/><circle cx="72" cy="77" r="3" fill="#111"/><circle cx="88" cy="75" r="3" fill="#111"/>
      <path d="M72 94 q10 6 20 0" stroke="#111" stroke-width="2.5" fill="none"/>`,
    espectro: (c) => `<g class="flutua"><path d="M30 112 Q26 40 60 30 Q96 24 92 112 l-10 -8 l-10 8 l-10 -8 l-10 8 l-10 -8z" fill="${c}" opacity=".9"/>
      <ellipse cx="54" cy="62" rx="6" ry="9" fill="#111"/><ellipse cx="74" cy="62" rx="6" ry="9" fill="#111"/><ellipse cx="66" cy="84" rx="6" ry="8" fill="#111"/></g>`,
    reptil: (c) => `<ellipse class="sh" cx="60" cy="113" rx="40" ry="5"/>
      <path d="M8 96 q20 -6 34 -8" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/><ellipse cx="56" cy="90" rx="26" ry="14" fill="${c}"/>
      <path d="M40 100 v12 M70 100 v12" stroke="${c}" stroke-width="7"/><path d="M76 84 q14 -30 28 -24 q10 4 4 14 q-12 -2 -20 16z" fill="${c}"/>
      <circle cx="100" cy="64" r="2.6" fill="#ffdf6b"/><path d="M110 70 l8 2 l-6 3" stroke="#d33" stroke-width="2" fill="none"/>`,
    navio: (c) => `<ellipse class="sh" cx="60" cy="113" rx="46" ry="5"/>
      <g class="balanca"><path d="M12 84 H108 L96 108 H22Z" fill="#5a3a1e" stroke="#22150a" stroke-width="2"/><path d="M30 92h6M48 92h6M66 92h6M84 92h6" stroke="#f2c14e" stroke-width="4"/>
      <path d="M58 84 V14 M88 84 V34" stroke="#22150a" stroke-width="4"/><path d="M58 18 Q92 44 58 78Z" fill="${c}"/><path d="M88 36 Q108 54 88 78Z" fill="${c}"/><path d="M54 18 Q24 46 54 78Z" fill="${c}"/>
      <path d="M58 14 l-16 5 l16 5z" fill="${c === '#f3ecdc' ? '#e2502f' : '#111'}"/><g class="canhao"><rect x="100" y="88" width="14" height="6" rx="2" fill="#222"/></g></g>`,
    kraken: (c) => `<path d="M6 112 q20 -10 40 0 t40 0 t40 0" stroke="#1f6b78" stroke-width="8" fill="none"/>
      ${[24, 52, 80].map((x, i) => `<path class="tent" style="animation-delay:${i * .2}s" d="M${x} 112 C${x - 16} 80 ${x + 16} 56 ${x} 28 C${x - 6} 18 ${x + 10} 14 ${x + 8} 26 C${x + 6} 50 ${x + 20} 80 ${x + 12} 112Z" fill="${c}"/>`).join('')}
      <ellipse cx="96" cy="96" rx="18" ry="16" fill="${c}"/><circle cx="102" cy="92" r="4" fill="#ffdf6b"/>`,
  };
  function sprite(nome, eu, naval) {
    if (eu) return naval ? SP.navio('#f3ecdc') : SP.heroi();
    const t = tipo(nome);
    const c = CORES[nome] || (t === 'kraken' ? '#6b3a7a' : t === 'navio' ? '#1d1d22' : '#7a6a5a');
    return SP[t](c, nome);
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const barra = (de, para, max, cls, anim) => `<div class="dbar ${cls}"><i style="--de:${Math.max(0, de / max * 100)}%;--para:${Math.max(0, para / max * 100)}%" class="${anim ? 'anim' : ''}"></i><span>${Math.max(0, para)}/${max}</span></div>`;

  function render(d, animar) {
    if (!d) return '';
    const u = d.ultimo, naval = d.modo === 'naval';
    const anim = animar && u;
    const num = (v, txt) => v > 0 ? `<div class="dmg">−${v}</div>` : `<div class="dmg zero">${txt}</div>`;
    return `<div class="duel ${d.modo}${anim ? ' clash' : ''}${animar && !u ? ' enter' : ''}${d.fechando ? ' fim' : ''}">
      <div class="dtop"><b>${naval ? 'Batalha naval' : 'Combate'}</b><small>${d.fechando ? 'Fim da luta' : d.rodada ? 'Rodada ' + d.rodada : ''}</small>${d.fechando ? '<button class="duel-x" data-act="fecharDuelo" aria-label="Fechar">×</button>' : ''}</div>
      <div class="arena">
        <div class="lado eu${d.eu.pv <= 0 ? ' morto' : ''}${u && u.levei ? ' ferido' : ''}"><svg viewBox="0 0 120 120">${sprite(d.eu.nome, true, naval)}</svg>${anim ? num(u.levei, naval ? 'ileso' : 'defendeu') : ''}</div>
        <div class="centro">${anim ? '<div class="spark"></div>' : '<span>×</span>'}</div>
        <div class="lado ini${d.ini.pv <= 0 ? ' morto' : ''}${u && u.causei ? ' ferido' : ''}"><svg viewBox="0 0 120 120"><g transform="translate(120 0) scale(-1 1)">${sprite(d.ini.nome, false, naval)}</g></svg>${d.ini.outros ? `<em class="mais">+${d.ini.outros}</em>` : ''}${anim ? num(u.causei, 'errou') : ''}</div>
      </div>
      <div class="fichas">
        <div><b>${esc(d.eu.nome)}</b>${barra(u ? u.euDe : d.eu.pv, d.eu.pv, d.eu.max, 'verde', anim)}${u ? `<small>${u.meuTxt}</small>` : ''}</div>
        <div><b>${esc(d.ini.nome)}</b>${barra(u ? u.iniDe : d.ini.pv, d.ini.pv, d.ini.max, 'vermelho', anim)}${u ? `<small>${u.seuTxt}</small>` : ''}</div>
      </div></div>`;
  }
  return { render };
})();
