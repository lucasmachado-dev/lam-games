/* BREU — tabelas do jogo (conteúdo original) */
const ORIGENS = {
  2:  { nome: 'Cria-do-Lodo', pv: 12, desc: 'Ao vencer um combate, recupera 3 PV.', id: 'lodo' },
  3:  { nome: 'Sombrio', pv: 14, desc: 'Ao se esgueirar, ignora a primeira falha.', id: 'sombrio' },
  4:  { nome: 'Duende', pv: 9, desc: 'Começa com 3 magias e 1 tesouro.', id: 'duende', magias: 3, tesouros: 1 },
  5:  { nome: 'Gnomo-Relojoeiro', pv: 13, desc: 'Começa com 2 magias.', id: 'gnomo', magias: 2 },
  6:  { nome: 'Elfo-da-Bruma', pv: 16, desc: 'Começa com 1 magia.', id: 'elfo', magias: 1 },
  7:  { nome: 'Humano', pv: 19, desc: 'Carrega até 11 tochas.', id: 'humano' },
  8:  { nome: 'Anão-de-Mina', pv: 18, desc: 'Armadilhas causam metade do dano.', id: 'anao' },
  9:  { nome: 'Pé-Leve', pv: 13, desc: 'Ao se esgueirar, rola um único dado pela sala.', id: 'peleve' },
  10: { nome: 'Corvídeo', pv: 15, desc: 'Começa com 6 moedas e vende itens por +1 moeda.', id: 'corvo' },
  11: { nome: 'Minotaurino', pv: 23, desc: '+1 de dano em todos os ataques.', id: 'minotauro' },
  12: { nome: 'Sangue-de-Dragão', pv: 28, desc: 'Começa com 2 magias de Chama.', id: 'dragao' },
};

const OFICIOS = {
  2:  { nome: 'Andarilho', pv: 5, desc: 'Nenhuma.', arma: ['Cajado torto', -1], id: 'andarilho' },
  3:  { nome: 'Pirotécnico', pv: 1, desc: 'Começa com 2 Bombas de Piche.', arma: ['Faca', -1], id: 'piro' },
  4:  { nome: 'Sacerdote', pv: 2, desc: 'Começa com a magia Bálsamo.', arma: ['Maça leve', 0], id: 'sacerdote' },
  5:  { nome: 'Aprendiz de Mago', pv: 0, desc: 'Começa com 3 magias.', arma: ['Bastão', -2], id: 'aprendiz' },
  6:  { nome: 'Armeiro', pv: 3, desc: 'Começa com um Elmo (4 PV).', arma: ['Martelo', 0], id: 'armeiro' },
  7:  { nome: 'Soldado', pv: 5, desc: 'Nenhuma.', arma: ['Espada curta', 0], id: 'soldado' },
  8:  { nome: 'Caçador', pv: 3, desc: '+2 de dano contra Feras.', arma: ['Facão', 0], id: 'cacador' },
  9:  { nome: 'Ladrão', pv: 2, desc: 'Arrombar fechaduras não gasta tocha.', arma: ['Adaga', -1], id: 'ladrao' },
  10: { nome: 'Explorador', pv: 3, desc: 'Procurar passagens não gasta tocha.', arma: ['Machadinha', 0], id: 'explorador' },
  11: { nome: 'Caça-Relíquias', pv: 2, desc: '+1 nas rolagens de baú.', arma: ['Chicote', -1], id: 'reliquias' },
  12: { nome: 'Mercenário', pv: 6, desc: 'Nenhuma.', arma: ['Espada larga', 1], id: 'mercenario' },
};

const MAGIAS = {
  1: { id: 'balsamo', nome: 'Bálsamo', desc: 'Recupera 7 PV.' },
  2: { id: 'chave', nome: 'Chave Arcana', desc: 'Abre uma porta trancada em silêncio.' },
  3: { id: 'passo', nome: 'Passo Sombrio', desc: 'Leva você a qualquer lugar já visitado. Serve para fugir.' },
  4: { id: 'gelo', nome: 'Lança de Gelo', desc: '4 de dano; o alvo não ataca no próximo turno.' },
  5: { id: 'raio', nome: 'Raio', desc: '6 de dano em um alvo.' },
  6: { id: 'chama', nome: 'Chama', desc: '4 de dano em todos os inimigos.' },
};
const MAGIA_POR_ID = Object.fromEntries(Object.values(MAGIAS).map(m => [m.id, m]));

/* Famílias de masmorra */
const FAMILIAS = {
  sepulcral: {
    nome: 'Sepulcral',
    chefes: {
      1: { nome: 'Conde Ossudo', art: 'do', pv: 18, dano: 5, tr: ['ressurge'] },
      2: { nome: 'Viúva Pálida', art: 'da', pv: 16, dano: 4, tr: ['etereo'] },
      3: { nome: 'Abade Carniçal', art: 'do', pv: 20, dano: 4, tr: ['dreno'] },
      4: { nome: 'Tecelã Sepulcral', art: 'da', pv: 20, dano: 3, tr: ['teia'] },
      5: { nome: 'Lich Menor', art: 'do', pv: 18, dano: 5, tr: ['conjurador', 'saque'] },
      6: { nome: 'Ceifador Cinzento', art: 'do', pv: 28, dano: 3, tr: ['ceifa'] },
    },
    monstros: {
      2: ['Espectro', 1, 6, 4, ['etereo']],
      3: ['Colosso de Ossos', 1, 12, 5, ['ressurge']],
      4: ['Esqueleto', 'd6', 4, 1, ['ressurge']],
      5: ['Rato de Cripta', 'd6', 2, 1, ['fera']],
      6: ['Carniçal', 'd3', 5, 2, ['dreno']],
      9: ['Besouro-Cadáver', 'd6', 2, 1, ['veneno', 'fera']],
      10: ['Múmia', 2, 8, 3, ['saque']],
      11: ['Sentinela de Pedra', 1, 12, 3, ['blindado']],
      12: ['Aranha Tecelã', 1, 10, 4, ['teia', 'fera']],
    },
    conteudo: {
      2: { t: 'Uma lápide recente... com o seu nome.' },
      3: { t: 'Nichos com urnas rachadas.', moedas: '1d6' },
      4: { t: 'Inscrições ilegíveis cobrem as paredes.' },
      5: { t: 'Ossos empilhados até o teto.' },
      6: { t: 'O cadáver de um aventureiro azarado.', tesouro: 1 },
      7: { t: 'Um sarcófago de pedra entreaberto.', bau: 1 },
      8: { t: 'Caixões abertos e saqueados pela metade.', moedas: '2d6' },
      9: { t: 'Um corredor de crânios que observam.', armadilha: true },
      10: { t: 'Uma fonte de água negra e gelada.', fonte: true },
      11: { t: 'Câmara mortuária de um nobre.', bau: 2 },
      12: { t: 'Câmara mortuária de um nobre.', bau: 2 },
    },
  },
  profano: {
    nome: 'Profano',
    chefes: {
      1: { nome: 'Olho que Rasteja', art: 'do', pv: 22, dano: 4, tr: ['pontofraco'] },
      2: { nome: 'Ídolo Faminto', art: 'do', pv: 24, dano: 4, tr: ['regenera'] },
      3: { nome: 'Profeta sem Boca', art: 'do', pv: 18, dano: 5, tr: ['conjurador', 'saque'] },
      4: { nome: 'Serpe Sagrada', art: 'da', pv: 24, dano: 3, tr: ['veneno'] },
      5: { nome: 'Arquidemônio Menor', art: 'do', pv: 28, dano: 6, tr: [] },
      6: { nome: 'Coro das Mil Vozes', art: 'do', pv: 34, dano: 5, tr: [] },
    },
    monstros: {
      2: ['Diabrete', '2d6', 2, 1, []],
      3: ['Cogumelo Rastejante', 3, 4, 2, ['regenera', 'saque']],
      4: ['Acólito', 'd6', 3, 2, ['saque']],
      5: ['Víbora', 'd6', 2, 1, ['veneno', 'fera']],
      6: ['Goblin-Bomba', 'd6', 3, 1, ['explosivo']],
      9: ['Cultista', 2, 6, 3, ['saque']],
      10: ['Gárgula', 1, 12, 3, ['blindado']],
      11: ['Cão Infernal', 1, 10, 4, ['sopro', 'fera']],
      12: ['Abominação', 1, 14, 5, ['regenera']],
    },
    conteudo: {
      2: { t: 'Um círculo de runas apagadas no chão.' },
      3: { t: 'Bancos quebrados voltados para o nada.' },
      4: { t: 'Instrumentos de tortura enferrujados.', arma: 1 },
      5: { t: 'A estátua de um deus sem olhos.' },
      6: { t: 'Oferendas esquecidas num prato de bronze.', moedas: '1d6' },
      7: { t: 'Um altar com um relicário.', bau: 1 },
      8: { t: 'Velas negras ainda acesas.', tocha: 1 },
      9: { t: 'Um mosaico estranho no piso.', armadilha: true },
      10: { t: 'Uma pia de água benta.', fonte: true },
      11: { t: 'A sacristia do templo.', tesouro: 2 },
      12: { t: 'A sacristia do templo.', tesouro: 2 },
    },
  },
  fortaleza: {
    nome: 'Fortaleza',
    chefes: {
      1: { nome: 'Capitão Rato', art: 'do', pv: 16, dano: 4, tr: ['horda', 'saque'], horda: ['Ratazana', 2, 1, ['fera']] },
      2: { nome: 'Senhor Goblin', art: 'do', pv: 18, dano: 4, tr: ['horda', 'saque'], horda: ['Goblin', 3, 1, []] },
      3: { nome: 'Troll das Fornalhas', art: 'do', pv: 26, dano: 6, tr: ['regenera'] },
      4: { nome: 'Cavaleiro Oco', art: 'do', pv: 22, dano: 5, tr: ['blindado'] },
      5: { nome: 'Bruxa do Brejo', art: 'da', pv: 18, dano: 5, tr: ['conjurador', 'saque'] },
      6: { nome: 'Wyrm Jovem', art: 'do', pv: 28, dano: 6, tr: ['sopro'] },
    },
    monstros: {
      2: ['Ogro', 1, 14, 6, ['saque']],
      3: ['Brutamontes', 2, 6, 3, ['saque']],
      4: ['Kobold', 'd6', 3, 1, ['saque']],
      5: ['Ratazana', 'd6', 2, 1, ['fera']],
      6: ['Goblin-Bomba', 'd6', 3, 1, ['explosivo']],
      9: ['Armadura Assombrada', 2, 8, 3, ['blindado']],
      10: ['Lobo Atroz', 2, 5, 2, ['fera']],
      11: ['Limo Ácido', 1, 10, 2, ['regenera', 'saque']],
      12: ['Mantícora', 1, 14, 5, ['veneno', 'fera']],
    },
    conteudo: {
      2: { t: 'Uma biblioteca mofada.', pergaminho: 1 },
      3: { t: 'Uma cozinha revirada.', moedas: '1d6' },
      4: { t: 'Uma mesa de guerra coberta de mapas.' },
      5: { t: 'Barris vazios e teias.' },
      6: { t: 'Uma escrivaninha trancada.', bau: 1 },
      7: { t: 'Um catre com um baú ao lado.', bau: 1 },
      8: { t: 'Um arsenal velho.', arma: 1 },
      9: { t: 'Um monte de lixo fedorento.', armadilha: true },
      10: { t: 'Um barril de vinho ainda bom.', fonte: true },
      11: { t: 'A tesouraria da fortaleza.', moedas: '3d6', tesouro: 1 },
      12: { t: 'A tesouraria da fortaleza.', moedas: '3d6', tesouro: 1 },
    },
  },
};

/* Tipos de masmorra: entrada = segmento inicial */
const TIPOS = {
  1: { nome: 'Catacumba', art: 'A', fam: 'sepulcral', desc: 'Sob um mausoléu partido, degraus descem até uma porta.', entrada: { kind: 'stairs', col: 'stairs', len: 3, wid: 2, portas: 1 } },
  2: { nome: 'Ossuário', art: 'O', fam: 'sepulcral', desc: 'Um túnel de ossos com duas portas.', entrada: { kind: 'corridor', col: 'corridor', len: 5, wid: 1, portas: 2 } },
  3: { nome: 'Capela Profana', art: 'A', fam: 'profano', desc: 'Uma capela fria com três portas atrás do altar.', entrada: { kind: 'room', col: 'room', len: 4, wid: 4, portas: 3 } },
  4: { nome: 'Mosteiro Afundado', art: 'O', fam: 'profano', desc: 'Uma escada engolida pela terra leva a uma porta.', entrada: { kind: 'stairs', col: 'stairs', len: 3, wid: 2, portas: 1 } },
  5: { nome: 'Forte em Ruínas', art: 'O', fam: 'fortaleza', desc: 'Um salão de armas com quatro portas.', entrada: { kind: 'room', col: 'room', len: 5, wid: 6, portas: 4 } },
  6: { nome: 'Covil', art: 'O', fam: 'fortaleza', desc: 'Um corredor sujo com três portas.', entrada: { kind: 'corridor', col: 'corridor', len: 6, wid: 1, portas: 3 } },
};

/* Segmentos: o que há atrás de uma porta, conforme onde você está */
const SEGMENTOS = {
  stairs: {
    1: { kind: 'corridor', nome: 'Corredor', len: 5, wid: 1, portas: 1, secreta: true },
    2: { kind: 'corridor', nome: 'Corredor', len: 5, wid: 1, portas: 2, secreta: true },
    3: { kind: 'corridor', nome: 'Corredor', len: 6, wid: 1, portas: 2 },
    4: { kind: 'corridor', nome: 'Corredor', len: 6, wid: 1, portas: 3 },
    5: { kind: 'corridor', nome: 'Galeria larga', len: 6, wid: 2, portas: 3 },
    6: { kind: 'room', nome: 'Sala mediana', len: 4, wid: 4, portas: 2 },
  },
  corridor: {
    1: { kind: 'room', nome: 'Saleta', len: 3, wid: 3, portas: 1 },
    2: { kind: 'room', nome: 'Sala mediana', len: 4, wid: 4, portas: 1 },
    3: { kind: 'room', nome: 'Sala mediana', len: 4, wid: 4, portas: 2, secreta: true },
    4: { kind: 'room', nome: 'Sala comprida', len: 6, wid: 3, portas: 2 },
    5: { kind: 'room', nome: 'Grande salão', len: 5, wid: 6, portas: 2, pilares: true },
    6: { kind: 'stairs', nome: 'Escadaria', len: 3, wid: 2, portas: 1 },
  },
  room: {
    1: { kind: 'room', nome: 'Saleta', len: 3, wid: 3, portas: 0, armadilha: true },
    2: { kind: 'room', nome: 'Sala mediana', len: 4, wid: 4, portas: 1, armadilha: true },
    3: { kind: 'corridor', nome: 'Corredor', len: 5, wid: 1, portas: 2 },
    4: { kind: 'room', nome: 'Salão comprido', len: 6, wid: 3, portas: 1, secreta: true },
    5: { kind: 'room', nome: 'Salão de pilares', len: 6, wid: 6, portas: 2, pilares: true, secreta: true },
    6: { kind: 'stairs', nome: 'Escadaria', len: 3, wid: 2, portas: 1 },
  },
};

const ARMAS = {
  1: ['Foice', 0], 2: ['Lança', 0], 3: ['Machado de guerra', 1],
  4: ['Maça estrelada', 1], 5: ['Espada bastarda', 1], 6: ['Montante', 2],
};
const ARMADURAS = {
  1: ['Braceletes', 'bracos', 2], 2: ['Botas', 'botas', 2], 3: ['Ombreiras', 'ombros', 3],
  4: ['Elmo', 'elmo', 4], 5: ['Cota de malha', 'peito', 6], 6: ['Couraça', 'peito', 10],
};
const SLOTS = { elmo: 'Cabeça', ombros: 'Ombros', peito: 'Peito', bracos: 'Braços', botas: 'Pés' };
const MARAVILHAS = {
  1: { nome: 'Sino Espanta-Goblin', ef: 'sino', desc: 'Em combate, todos os goblins fogem.' },
  2: { nome: 'Amuleto da Sorte', ef: 'amuleto', desc: 'Anula a próxima armadilha (automático).' },
  3: { nome: 'Tônico de Fúria', ef: 'furia', desc: '+2 de dano até o fim do combate.' },
  4: { nome: 'Bomba de Piche', ef: 'bomba', desc: '5 de dano em todos os inimigos.' },
  5: { nome: 'Gazua Mestra', ef: 'gazua', desc: 'Abre qualquer porta trancada. Não se gasta.' },
  6: { nome: 'Lanterna', ef: 'lanterna', desc: 'Guarda 6 cargas de luz, gastas antes das tochas.' },
};

const TRACOS = {
  ressurge: ['Ressurge', 'Ao morrer, rola 1d6: no 1 volta com 2 PV.'],
  etereo: ['Etéreo', 'Só sofre dano se o seu dado tirar 4 ou mais.'],
  blindado: ['Blindado', 'Reduz em 2 todo dano recebido.'],
  dreno: ['Dreno', 'Recupera o dano que causa.'],
  teia: ['Teia', 'No 1 do dado de fúria, você perde o próximo turno.'],
  veneno: ['Veneno', 'Se ferir você, perde 1 PV por turno até o fim do combate.'],
  regenera: ['Regenera', 'No 1 do dado de fúria, recupera 5 PV.'],
  conjurador: ['Conjurador', 'No 1 do dado de fúria, ergue um Esqueleto.'],
  sopro: ['Sopro', 'No 1 do dado de fúria, o ataque causa +6.'],
  ceifa: ['Ceifa', 'No 1 do dado de fúria, o ataque causa o dobro.'],
  explosivo: ['Explosivo', 'No 1 do dado de fúria, explode causando seus PV atuais.'],
  pontofraco: ['Ponto fraco', 'Seu 6 no dado causa o dobro de dano.'],
  saque: ['Saque', 'Deixa algo para trás ao morrer.'],
  fera: ['Fera', 'Caçadores sabem onde ferir.'],
  horda: ['Horda', 'Nunca vem sozinho.'],
  chefe: ['Chefe', 'Não é possível se esgueirar.'],
};
