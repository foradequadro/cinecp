# Cine Cornélio Procópio (Redesign MVP)

Versão estática (HTML, CSS e JS) do site do Cine Cornélio Procópio, com foco em programação clara e atualização simples.

## Como executar

Como os dados são carregados via `fetch`, rode com um servidor local (não abra o `index.html` direto no navegador).

```bash
python3 -m http.server 8765
```

Acesse: `http://localhost:8765`

## Como atualizar filmes e horários

Edite o arquivo `data/filmes.json`.

Estrutura principal:

- `programacao.periodo`: texto da semana (ex.: `"03/12 a 09/12"`)
- `programacao.filmes[]`: lista de filmes em cartaz

> Os filtros **Hoje** e **Amanhã** são calculados automaticamente pela data atual do visitante (não precisam ser configurados no JSON).
  - `titulo`, `poster`, `classificacao`, `duracao`, `genero`, `sinopse`, `sala`, `compraUrl`
  - `sessoes[]`: dias/horários (`dias`, `label`, `hora`, `lang: "DUB"|"LEG"`, `promo` opcional)
- `destaque`: filme em destaque no topo (pré-venda/lançamento)
- `emBreve[]`: próximos lançamentos

## Estrutura do projeto

```txt
.
├── index.html
├── styles.css
├── script.js
└── data/
    └── filmes.json
```
