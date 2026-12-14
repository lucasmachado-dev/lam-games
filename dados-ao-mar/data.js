/* Dados ao Mar — tabelas (do livro de regras de Lucas A. Machado) */
const TERRENOS = { 2: 'vila', 3: 'montanha', 4: 'cidade', 5: 'floresta', 6: 'pantano', 7: 'montanha', 8: 'floresta', 9: 'planicie', 10: 'deserto', 11: 'floresta', 12: 'masmorra' };
const TERRENO_NOME = { porto: 'Porto', vila: 'Vila', cidade: 'Cidade', montanha: 'Montanha', floresta: 'Floresta', pantano: 'Pântano', planicie: 'Planície', deserto: 'Deserto', masmorra: 'Masmorra', dungeon: 'Dungeon' };

const EVENTOS_TERRA = {
  floresta: ['inimigo', 'inseto', 'inimigo', 'nada', 'nada', 'inimigo'],
  montanha: ['nada', 'escorrega', 'inimigo', 'inimigo', 'nada', 'inimigo'],
  masmorra: ['inimigo', 'armadilha', 'nada', 'inimigo', 'nada', 'tesouro'],
  pantano: ['inimigo', 'nada', 'nada', 'inimigo', 'armadilha', 'nada'],
  deserto: ['inimigo', 'nada', 'desmaiou', 'tempestadeAreia', 'nada', 'inimigo'],
  planicie: ['nada', 'inimigo', 'nada', 'inimigo', 'inimigo', 'nada'],
};

/* [nome, habilidade, energia, especial] — 2d6 */
const INIMIGOS = {
  floresta: {
    2: ['Homem Macaco', 8, 7, 'macaco'], 3: ['Piratas', 7, 6], 4: ['Javali Selvagem', 6, 5, 'javali'], 5: ['Lobo', 7, 6],
    6: ['Urso Adulto', 7, 7, 'urso2'], 7: ['Piratas', 8, 7], 8: ['Gigante da Floresta', 9, 9, 'gigante'], 9: ['Demônio da Neblina', 8, 6],
    10: ['Piratas', 9, 9], 11: ['Louva-a-Deus Humano', 6, 5], 12: ['Piratas', 7, 6],
  },
  montanha: {
    2: ['Coruja Gigante', 6, 7, 'coruja'], 3: ['Piratas', 8, 8], 4: ['Demônio da Rocha', 10, 13], 5: ['Piratas', 7, 6],
    6: ['Anão', 7, 7, 'anao'], 7: ['Piratas', 7, 10], 8: ['Urso Filhote', 5, 6, 'urso1'], 9: ['Homem da Caverna', 7, 7, 'caverna'],
    10: ['Águia Gigante', 6, 10, 'aguia'], 11: ['Homem Pássaro', 10, 8], 12: ['Piratas', 6, 5],
  },
  masmorra: {
    2: ['Rato Gigante', 5, 4], 3: ['Piratas', 7, 8], 4: ['Fantasma', 6, 4, 'ouro1d6'], 5: ['Morcegos', 5, 4],
    6: ['Orc', 6, 6, 'ouro1d6'], 7: ['Piratas', 6, 6], 8: ['Centopeia Gigante', 9, 7, 'centopeia'], 9: ['Piratas', 10, 9],
    10: ['Aranha Gigante', 7, 8, 'aranha'], 11: ['Troglodita', 5, 4, 'troglodita'], 12: ['Piratas', 8, 9],
  },
  pantano: {
    2: ['Enguia de Sangue', 8, 7, 'enguia'], 3: ['Hidra de Duas Cabeças', 0, 0, 'hidra'], 4: ['Homem Lagarto', 8, 8, 'ouro1d6'], 5: ['Piratas', 9, 9],
    6: ['Lesma Gigante', 7, 9, 'lesma'], 7: ['Sapo Cuspidor', 5, 6, 'sapo'], 8: ['Sanguessuga Gigante', 1, 1, 'sanguessuga'], 9: ['Goblin do Pântano', 6, 6],
    10: ['Piratas', 7, 8], 11: ['Homem Lagarto', 7, 6, 'ouro1d6m1'], 12: ['Lesma Gigante', 7, 9, 'lesma'],
  },
  deserto: {
    2: ['Escorpião Gigante', 10, 10, 'escorpiao'], 3: ['Demônio da Areia', 10, 7, 'areia'], 4: ['Lagarto Gigante', 8, 9], 5: ['Verme Gigante da Areia', 8, 12, 'verme'],
    6: ['Piratas', 8, 9], 7: ['Piratas', 8, 6], 8: ['Cobra Venenosa', 5, 2, 'cobra'], 9: ['Piratas', 6, 7],
    10: ['Cobra Venenosa', 5, 2, 'cobra'], 11: ['Ladrões', 8, 9], 12: ['Lagarto Gigante', 7, 8],
  },
  planicie: {
    2: ['Homem Tigre', 9, 11], 3: ['Piratas', 7, 8], 4: ['Ladrões', 6, 8], 5: ['Javali Selvagem', 6, 5, 'javali'],
    6: ['Troll', 9, 9], 7: ['Piratas', 9, 8], 8: ['Homem Urso', 9, 13], 9: ['Cão Selvagem', 4, 4],
    10: ['Piratas', 7, 8], 11: ['Lobo', 7, 6], 12: ['Ogro', 8, 10],
  },
};
const ESPECIAIS = {
  macaco: 'Pode estar num galho: −2 na sua habilidade.',
  javali: 'Vencendo: +1d6 mantimentos.',
  urso2: 'Vencendo: +2 peles de urso.',
  urso1: 'Vencendo: +1 pele de urso.',
  gigante: 'Vencendo: +1d6 de ouro.',
  anao: 'Vencendo: +2d6 de ouro.',
  coruja: 'Mergulho: +4 no primeiro ataque.',
  aguia: 'Mergulho: +3 no primeiro ataque. Vencendo: ovos de águia.',
  caverna: 'Pode atirar uma pedra antes da luta.',
  ouro1d6: 'Vencendo: +1d6 de ouro.',
  ouro1d6m1: 'Vencendo: +1d6−1 de ouro.',
  centopeia: 'Pode ter mordida venenosa (dano 3).',
  aranha: 'Dados iguais: teia, você perde 2.',
  troglodita: 'Cada 1 ou 5 nos dados dele: +1 de dano.',
  enguia: '−2 na sua habilidade.',
  hidra: 'Duas cabeças e um corpo.',
  lesma: 'Pode cuspir saliva venenosa.',
  sapo: 'Cuspe que cega.',
  sanguessuga: 'Vêm em bando e ficam mais fortes.',
  escorpiao: 'Duplo 6: veneno nas veias.',
  areia: 'Causa só 1 de dano.',
  verme: 'Vencendo: carne e dentes de marfim.',
  cobra: 'Acertos causam 3 de dano.',
};

const EVENTOS_MAR = { 1: 'inimigo', 2: 'nada', 3: 'monstro', 4: 'tempestade', 5: 'amigo', 6: 'inimigo' };
const MONSTROS_MAR = {
  1: ['Elemental da Água', 16, 21, 'navio'], 2: ['Enguia Gigante', 8, 8, 'navio'], 3: ['Polvo Gigante', 9, 10, 'navio'],
  4: ['Homem Peixe', 7, 6, 'pessoal'], 5: ['Gigante do Mar', 10, 17, 'navio'], 6: ['Caranguejo Gigante', 9, 10, 'navio'],
};
const NAVIOS_INIMIGOS = {
  1: ['Navio Pequeno', 8, 7, { madeira: '1d6', sal: '1d6', metal: '1d6' }],
  2: ['Navio Médio', 12, 11, { madeira: '2d6', sal: '1d6', metal: '1d6' }],
  3: ['Navio Grande', 17, 15, { madeira: '3d6', sal: '2d6', metal: '2d6' }],
  4: ['Navio Pequeno', 4, 6, { madeira: '1d6' }],
  5: ['Navio Médio', 9, 9, { madeira: '1d6', metal: '1d6' }],
  6: ['Navio Grande', 15, 20, { madeira: '2d6', sal: '2d6', metal: '2d6' }],
};
const NAVIOS_AMIGOS = {
  1: ['Navio Pequeno', ['mant', 'madeira']], 2: ['Navio Médio', ['mant', 'madeira', 'metal']],
  3: ['Navio Grande', ['mant', 'madeira', 'metal', 'sal', 'pocao', 'antidoto']], 4: ['Navio Pequeno', ['mant']],
  5: ['Navio Médio', ['mant']], 6: ['Navio Grande', ['madeira', 'metal']],
};

/* Preços e itens (complementos para a versão digital) */
const MERCADORIAS = {
  mant: { nome: 'Mantimentos', compra: 4, venda: 2 },
  madeira: { nome: 'Madeira', compra: 14, venda: 9 },
  sal: { nome: 'Sal', compra: 24, venda: 16 },
  metal: { nome: 'Metal', compra: 36, venda: 26 },
  pocao: { nome: 'Poção de Cura', compra: 45, venda: 20 },
  antidoto: { nome: 'Antídoto', compra: 30, venda: 12 },
};
const ITENS = {
  pele: { nome: 'Pele de Urso', valor: 35 },
  ovo: { nome: 'Ovo de Águia', valor: 18 },
  marfim: { nome: 'Dente de Marfim', valor: 60 },
  pocao: { nome: 'Poção de Cura', valor: 20, uso: 'Recupera 8 PV.' },
  antidoto: { nome: 'Antídoto', valor: 12, uso: 'Cura veneno.' },
  joia: { nome: 'Joia', valor: 80 },
  idolo: { nome: 'Ídolo de Ouro', valor: 250 },
  mapa: { nome: 'Mapa Antigo', valor: 120, uso: 'Marca um tesouro no mar.' },
  coroa: { nome: 'Coroa Afundada', valor: 400 },
};
const ARMAS = [
  { id: 'faca', nome: 'Faca', bonus: 7, preco: 0 },
  { id: 'sabre', nome: 'Sabre', bonus: 8, preco: 90 },
  { id: 'cutelo', nome: 'Cutelo de Abordagem', bonus: 9, preco: 180 },
  { id: 'pistola', nome: 'Pistola de Pederneira', bonus: 10, preco: 320 },
  { id: 'mosquete', nome: 'Mosquete', bonus: 12, preco: 520 },
];
/* Estabelecimentos por ilha — 1d6 */
const ESTABELECIMENTOS = {
  1: ['mercado'], 2: ['taverna'], 3: ['mercado', 'taverna'], 4: ['estaleiro', 'mercado'], 5: ['ferreiro', 'taverna'], 6: ['mercado', 'taverna', 'estaleiro', 'ferreiro'],
};
const ESTAB_NOME = { mercado: 'Mercado', taverna: 'Taverna', estaleiro: 'Estaleiro', ferreiro: 'Ferreiro' };
const NOMES_ILHAS = ['Ilha da Caveira', 'Baía do Corvo', 'Rochedo Salgado', 'Ilha das Brumas', 'Porto Ferrugem', 'Atol Esquecido', 'Ilha do Enforcado', 'Recife Negro', 'Ilha Tartaruga', 'Ilha dos Ossos', 'Cabo Sombrio', 'Ilha da Sereia'];
const NOMES_PIRATAS = ['Ana Maré', 'Barba Rala', 'Joca Gancho', 'Teodora Sal', 'Zé Âncora', 'Rosa Pólvora', 'Bento Bujarrona', 'Lia Tormenta'];
const NOMES_NAVIOS = ['Gaivota Torta', 'Maré Mansa', 'Dente de Tubarão', 'Pérola Suja', 'Viúva Alegre', 'Rato do Porão'];
