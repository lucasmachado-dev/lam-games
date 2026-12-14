# Dados ao Mar

RPG solo de piratas no navegador, baseado no livro de regras *Dados ao Mar* de Lucas A. Machado.

Navegue entre ilhas num mapa de hexágonos, enfrente navios e monstros marinhos, explore as ilhas a pé, saqueie dungeons desenhadas sala por sala e negocie nos portos. Objetivo: juntar 5.000 de ouro e se tornar Capitão da Coroa.

## Jogar

Abra o site publicado pelo GitHub Pages ou, localmente, sirva esta pasta por HTTP (por exemplo `npx serve .`) e abra o `index.html`.

Não há build nem dependências: é HTML, CSS e JavaScript puros.

## Saves

A partida é salva automaticamente no navegador, em três espaços de salvamento. Os saves ficam só naquele navegador e aparelho.

## Arquivos

| arquivo | o que faz |
|---|---|
| `index.html` | página do jogo |
| `game.js` | regras, estado, mapas e interface |
| `data.js` | tabelas do livro (terrenos, eventos, inimigos, navios) |
| `dungeon.js` | geração e desenho das dungeons |
| `duel.js` | card de duelo do combate |
| `fx.js`, `fx.css` | cards animados dos eventos |
| `sons.js` | efeitos sonoros sintetizados |
| `style.css` | visual do jogo |
| `arquivo.js` | save em arquivo `.lam` criptografado (desligado; não é carregado pela página) |
| `nuvem.js` | save na nuvem com Supabase (desligado; não é carregado pela página) |
