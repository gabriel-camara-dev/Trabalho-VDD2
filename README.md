# Arboviroses no RJ

Trabalho 2 de Visualização de Dados: sistema de visual analytics sobre dengue, chikungunya e zika nos 92 municípios do estado do Rio de Janeiro (2015 a 2026), com dados do InfoDengue, feito com D3.js e DuckDB-wasm.

Integrantes: Matheus Henrique Reis, Gabriel do Câmara Castilho Alvares e João da Costa de Paula Antunes.

## Como executar

O projeto precisa rodar em um servidor local, abrir o index.html direto no navegador não carrega os dados.

Dentro da pasta do projeto, rode:

```bash
npx serve .
```

No PowerShell do Windows, se aparecer erro de "execução de scripts foi desabilitada", use:

```powershell
npx.cmd serve .
```

ou

```bash
python -m http.server 8000
```

Também dá pra usar a extensão Live Server do VS Code.

Depois é só abrir o endereço que aparecer no terminal. Precisa de internet, porque o D3 e o DuckDB-wasm vêm de CDN.

## Dados

Os dados já estão em `data/infodengue_rj.csv.gz`, não precisa baixar nada.

- Casos semanais: InfoDengue (Fiocruz e FGV), https://info.dengue.mat.br
- Mapa dos municípios: IBGE, via https://github.com/tbrugz/geodata-br

## Arquivos

- `index.html`: página principal, com o propósito do sistema, ajuda e a seção sobre os dados
- `style.css`: estilos
- `js/app.js`: carrega os dados no DuckDB, cria os gráficos e liga os controles
- `js/db.js`: inicia o DuckDB e funções para carregar o arquivo e fazer consultas
- `js/estado.js`: estado compartilhado entre os gráficos (doença, período, municípios...)
- `js/consultas.js`: todas as consultas SQL
- `js/comum.js`: cores, formatos e tooltip
- `js/views/linhaTempo.js`: linha do tempo semanal com brush para escolher o período
- `js/views/mapa.js`: mapa coroplético da incidência no período
- `js/views/ranking.js`: ranking dos municípios no período
- `js/views/sazonal.js`: calendário (ano x semana epidemiológica)
- `js/views/clima.js`: correlação entre temperatura e casos semanas depois
- `data/infodengue_rj.csv.gz`: dados do InfoDengue
- `data/rj-municipios.geojson`: malha dos municípios do RJ
- `RELATORIO.pdf`: relatório do trabalho
