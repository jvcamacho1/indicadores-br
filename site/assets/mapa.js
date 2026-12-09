/*
 * O mapa ilustrado da tela #pipeline: cada componente com o estado da última
 * execução (regras em estado.js) e uma animação que repete o caminho do dado,
 * etapa por etapa. Consulta a API pública do GitHub só quando a tela é aberta.
 * Usa estado, EN, fmt, fmtMes, fmtData, locale e esc de app.js, GITHUB e
 * apiDaSerie de pipeline.js.
 */
const API_ACTIONS = "https://api.github.com/repos/jvcamacho1/indicadores-br/actions";
const INTERVALO_CONSULTA = 60e3;
const MAX_CONSULTAS = 10; // a API sem login aceita 60 chamadas por hora, e cada consulta usa duas

Object.assign(EN, {
  "mp.t": "Every component, in the last run",
  "mp.leg.ok": "Worked", "mp.leg.rodando": "Running now", "mp.leg.atencao": "Needs attention", "mp.leg.falhou": "Failed", "mp.leg.sem": "Not run or not measured",
});

const TXT_MP = {
  pt: {
    carregando: "Carregando a última execução",
    geral: {
      ok: (d) => `Tudo funcionou na execução de ${d}`, rodando: () => "Há uma execução em andamento agora",
      falhou: (d, e) => `A última execução falhou${e ? ` em "${e}"` : ""}. O site segue com os dados de ${d}`,
      cancelada: (d) => `A última execução foi cancelada. O site segue com os dados de ${d}`,
      atrasado: (d) => `Sem atualização há mais de 35 dias. Os dados são de ${d}`,
      atencao: (d, _e, n) => `${n === 1 ? "1 componente pede" : `${n} componentes pedem`} atenção na execução de ${d}`,
      sem: (d) => `Este site, de ${d}, foi montado sem medições do pipeline`,
    },
    estado: { ok: "Funcionou", rodando: "Rodando", atencao: "Atenção", falhou: "Falhou", espera: "Não executado", sem: "Sem medição" },
    pausar: "Pausar animação", continuar: "Continuar animação", mapa: "Mapa do pipeline",
    etapas: { extrair: "Extrair", freshness: "Freshness", build: "dbt build", docs: "dbt docs", montar: "Montar", publicar: "Publicar" },
    nomes: { bcb: "Banco Central", ibge: "IBGE", raw: "Postgres", freshness: "Dado fresco", catalogo: "Catálogo", staging: "Staging", intermediate: "Intermediate", marts: "Marts", testes: "Testes", docs: "Documentação", site: "Montagem", pages: "GitHub Pages", painel: "Painel", actions: "GitHub Actions", airflow: "Airflow" },
    series: { selic_meta: "Selic", ipca_mensal: "IPCA mensal", ipca_12m: "IPCA 12 m", dolar_venda: "Dólar", ibc_br: "IBC-Br", desocupacao: "Desemprego" },
    airflowNota: ["Mesmo percurso,", "na máquina local"],
    n: { series: (n) => (n === 1 ? "1 série" : `${n} séries`), linhas: (n) => `${fmt(n, 0)} linhas`, modelos: (n) => `${n} modelos`, testes: (a, b) => `${a} de ${b}`, indicadores: (n) => `${n} indicadores`, meses: (n) => `${n} meses`, emDia: "Em dia", gerada: "Gerada", menosDe1s: "Menos de 1 s" },
    d: {
      bcb: "A API pública SGS, do Banco Central. Cada série é pedida em janelas de até 5 anos.",
      ibge: "A API pública SIDRA, do IBGE, com a taxa de desocupação da PNAD Contínua.",
      raw: "O banco onde a extração grava o dado como chegou. Repetir a carga não duplica linha.",
      freshness: "Confere em <code>raw.cargas</code> há quanto tempo chegou dado. Avisa com 35 dias e falha com 70.",
      catalogo: "A lista do que buscar e de como agregar cada série. A extração e o dbt leem o mesmo arquivo.",
      staging: "Separa as observações por fonte e padroniza tipos e nomes.",
      intermediate: "Junta as duas fontes e leva tudo para um valor por indicador e mês.",
      marts: "As tabelas finais: o fato mensal, as dimensões e a tabela que o painel lê.",
      testes: "Chaves, relacionamentos, faixas plausíveis, reconciliação do IPCA e testes unitários. Uma falha impede a publicação.",
      docs: "Um único HTML com descrições, colunas, testes e a linhagem dos modelos.",
      site: "Lê os marts, grava o <code>data.json</code> e junta o painel com a documentação.",
      pages: "Serve os arquivos da branch <code>gh-pages</code>. Se uma execução falha, a versão anterior continua no ar.",
      painel: "O site que você está vendo, desenhado no navegador a partir do <code>data.json</code>.",
      actions: "Refaz o pipeline todo dia 16 com um Postgres novo e publica o resultado.",
      airflow: "O orquestrador do projeto, que roda com Docker na máquina local. Ele não envia o estado das execuções para este site, por isso aqui não há medição.",
      etapas: {
        extrair: "Busca as séries nas duas APIs e grava no Postgres.", freshness: "Para tudo se o dado estiver velho demais.", build: "Roda o seed, os modelos e os testes, na ordem do grafo.",
        docs: "Gera a documentação estática.", montar: "Exporta os marts e monta a pasta do site.", publicar: "Envia a pasta para a branch gh-pages.",
      },
    },
    f: { series: "Séries", recebidas: "Linhas recebidas", janela: "Período pedido", carregada: "Carregada em", ultimo: "Último mês na base", linhas: "Linhas em raw.observacoes", fato: "Linhas no fato", meses: "Meses no painel", tempo: "Duração", passaram: "Passaram", avisos: "Avisos", falhas: "Falhas", gerado: "Site gerado em", inicio: "Início da execução", disparo: "Disparo", passo: "Passo no workflow" },
    evento: { schedule: "Agendado", workflow_dispatch: "Manual" },
    anterior: "Os números são da execução que gerou este site, e não da mais recente.",
    abrir: { run: "Abrir a execução no GitHub", docs: "Abrir a documentação", dag: "Ver o DAG", api: "Consultar a série na API", painel: "Ir para o painel" },
  },
  en: {
    carregando: "Loading the last run",
    geral: {
      ok: (d) => `Everything worked in the run of ${d}`, rodando: () => "A run is in progress right now",
      falhou: (d, e) => `The last run failed${e ? ` at "${e}"` : ""}. The site still shows data from ${d}`,
      cancelada: (d) => `The last run was cancelled. The site still shows data from ${d}`,
      atrasado: (d) => `No update for over 35 days. The data is from ${d}`,
      atencao: (d, _e, n) => `${n === 1 ? "1 component needs" : `${n} components need`} attention in the run of ${d}`,
      sem: (d) => `This site, from ${d}, was built without pipeline measurements`,
    },
    estado: { ok: "Worked", rodando: "Running", atencao: "Attention", falhou: "Failed", espera: "Not run", sem: "Not measured" },
    pausar: "Pause animation", continuar: "Resume animation", mapa: "Pipeline map",
    etapas: { extrair: "Extract", freshness: "Freshness", build: "dbt build", docs: "dbt docs", montar: "Assemble", publicar: "Publish" },
    nomes: { bcb: "Central Bank", ibge: "IBGE", raw: "Postgres", freshness: "Fresh data", catalogo: "Catalog", staging: "Staging", intermediate: "Intermediate", marts: "Marts", testes: "Tests", docs: "Docs", site: "Assembly", pages: "GitHub Pages", painel: "Dashboard", actions: "GitHub Actions", airflow: "Airflow" },
    series: { selic_meta: "Selic", ipca_mensal: "IPCA, month", ipca_12m: "IPCA, 12 m", dolar_venda: "US dollar", ibc_br: "IBC-Br", desocupacao: "Jobless rate" },
    airflowNota: ["Same path, on a", "local machine"],
    n: { series: (n) => `${n} series`, linhas: (n) => `${fmt(n, 0)} rows`, modelos: (n) => `${n} models`, testes: (a, b) => `${a} of ${b}`, indicadores: (n) => `${n} indicators`, meses: (n) => `${n} months`, emDia: "On time", gerada: "Built", menosDe1s: "Under 1 s" },
    d: {
      bcb: "The Central Bank's public SGS API. Each series is requested in windows of up to 5 years.",
      ibge: "IBGE's public SIDRA API, with the PNAD Contínua unemployment rate.",
      raw: "The database where extraction writes the data as it arrived. Repeating a load never duplicates rows.",
      freshness: "Checks <code>raw.cargas</code> for how long ago data arrived. Warns at 35 days and fails at 70.",
      catalogo: "The list of what to fetch and how to aggregate each series. Extraction and dbt read the same file.",
      staging: "Splits observations by source and standardizes types and names.",
      intermediate: "Merges both sources and brings everything to one value per indicator and month.",
      marts: "The final tables: the monthly fact, the dimensions, and the table the dashboard reads.",
      testes: "Keys, relationships, plausible ranges, IPCA reconciliation, and unit tests. One failure blocks publishing.",
      docs: "A single HTML file with descriptions, columns, tests, and model lineage.",
      site: "Reads the marts, writes <code>data.json</code>, and bundles the dashboard with the docs.",
      pages: "Serves the files on the <code>gh-pages</code> branch. If a run fails, the previous version stays online.",
      painel: "The site you are looking at, drawn in the browser from <code>data.json</code>.",
      actions: "Rebuilds the whole pipeline every 16th with a fresh Postgres and publishes the result.",
      airflow: "The project's orchestrator, running with Docker on a local machine. It doesn't send run status to this site, so there is no measurement here.",
      etapas: {
        extrair: "Fetches the series from both APIs and writes them to Postgres.", freshness: "Stops everything if the data is too old.", build: "Runs the seed, models, and tests, in graph order.",
        docs: "Builds the static documentation.", montar: "Exports the marts and assembles the site folder.", publicar: "Pushes the folder to the gh-pages branch.",
      },
    },
    f: { series: "Series", recebidas: "Rows received", janela: "Requested period", carregada: "Loaded at", ultimo: "Last month stored", linhas: "Rows in raw.observacoes", fato: "Fact rows", meses: "Dashboard months", tempo: "Duration", passaram: "Passed", avisos: "Warnings", falhas: "Failures", gerado: "Site built at", inicio: "Run started", disparo: "Trigger", passo: "Workflow step" },
    evento: { schedule: "Scheduled", workflow_dispatch: "Manual" },
    anterior: "The figures are from the run that built this site, not the most recent one.",
    abrir: { run: "Open the run on GitHub", docs: "Open the docs", dag: "See the DAG", api: "Query the series on the API", painel: "Go to the dashboard" },
  },
};

/* ---------- desenhos: cada um centrado em 0,0, dentro de ±34 ---------- */
const BRASIL = [[-60, 5], [-52, 4], [-50, 0], [-44, -2.5], [-40, -3], [-35.2, -5.5], [-35, -9], [-39, -13], [-39.5, -18], [-41, -22], [-45, -23.5], [-48.5, -26], [-49, -29], [-53.3, -33.7], [-57.5, -30], [-53.8, -27], [-54.5, -24], [-58, -20], [-58, -16.3], [-60, -14], [-65, -11], [-70, -11], [-73.8, -7.3], [-70, -4], [-69.5, 1], [-67, 1.5], [-64, 2], [-64, 4]]
  .map(([lon, lat]) => `${((lon + 54.5) * 1.7).toFixed(1)},${((-14.5 - lat) * 1.7).toFixed(1)}`).join(" ");
const MARCA_GITHUB = "M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.08 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3";

const ARTE = {
  bcb: `<path class="a-ouro" d="M-32,-11 L0,-31 L32,-11 Z"/><circle class="a-tinta" cy="-18" r="4"/><path class="a-papel" d="M-25,-7h8v27h-8z M-4,-7h8v27h-8z M17,-7h8v27h-8z"/><path class="a-azul" d="M-30,-11h60v5h-60z M-30,20h60v5h-60z M-34,25h68v6h-68z"/>`,
  ibge: `<polygon class="a-verde" points="${BRASIL}"/><path class="a-papel cresce" d="M-11,-6h6v16h-6z"/><path class="a-papel cresce" d="M-2,-14h6v24h-6z"/><path class="a-papel cresce" d="M7,-20h6v30h-6z"/>`,
  selic_meta: `<path class="t-linha" d="M-19,11 A21,21 0 1 1 19,11"/><path class="t-ouro" d="M-19,11 A21,21 0 0 1 7,-19"/><path class="t-traco" d="M0,0 L9,-13"/><circle class="a-traco" r="3.5"/><text class="a-letra clara" y="23">%</text>`,
  ipca_mensal: `<path class="t-traco" d="M-25,-19h7l7,27h23l6,-19h-32"/><path class="a-verm" d="M-10,-13h9v-9h-9z"/><path class="a-ouro" d="M1,-13h8v-13h-8z"/><circle class="a-traco" cx="-8" cy="17" r="4"/><circle class="a-traco" cx="10" cy="17" r="4"/>`,
  ipca_12m: `<rect class="a-papel" x="-22" y="-19" width="44" height="41" rx="4"/><path class="a-verm" d="M-22,-9v-6a4,4 0 0 1 4,-4h36a4,4 0 0 1 4,4v6z"/><path class="t-traco" d="M-11,-24v9 M11,-24v9"/><text class="a-letra" y="13">12</text>`,
  dolar_venda: `<rect class="a-verde" x="-27" y="-10" width="48" height="28" rx="3" opacity=".55"/><rect class="a-verde" x="-22" y="-17" width="48" height="28" rx="3"/><circle class="a-papel" cx="2" cy="-3" r="10.5"/><text class="a-letra" x="2" y="3">$</text>`,
  ibc_br: `<circle class="a-linha fumaca" cx="-15" cy="-21" r="5"/><path class="a-azul" d="M-20,-13h9v33h-9z"/><path class="a-traco" d="M-24,20v-14h12v-9l12,9v-9l12,9v-9l12,9v14z"/><path class="a-ouro" d="M-6,10h6v5h-6z M6,10h6v5h-6z"/>`,
  desocupacao: `<path class="t-traco" d="M-8,-11v-7h16v7"/><rect class="a-couro" x="-25" y="-11" width="50" height="31" rx="5"/><path class="t-papel" d="M-24,3h48"/><rect class="a-ouro" x="-5" y="-1" width="10" height="8" rx="2"/>`,
  outra: `<path class="t-linha" d="M-22,-20v40h44"/><path class="t-ouro" d="M-16,10l10,-12l9,7l14,-20"/>`,
  raw: `<path class="a-azul" d="M-28,-21v42c0,15 56,15 56,0v-42z"/><path class="t-papel" d="M-28,-7c0,14 56,14 56,0 M-28,8c0,14 56,14 56,0"/><ellipse class="a-azul-claro" cy="-21" rx="28" ry="10"/><circle class="a-ouro pisca" cx="19" cy="-4" r="3"/><circle class="a-ouro pisca" cx="19" cy="11" r="3"/>`,
  freshness: `<circle class="a-papel" r="29"/><circle class="t-azul" r="29"/><path class="t-linha" d="M0,-23v4 M0,19v4 M-23,0h4 M19,0h4"/><path class="t-tinta" d="M0,0L11,6"/><g class="gira"><path class="t-verm" d="M0,0V-18"/></g><circle class="a-tinta" r="3.4"/>`,
  catalogo: `<rect class="a-couro" x="-25" y="-28" width="50" height="60" rx="5"/><rect class="a-papel" x="-19" y="-21" width="38" height="47" rx="2"/><rect class="a-ouro" x="-10" y="-33" width="20" height="10" rx="3"/><path class="t-linha" d="M-2,-10h15 M-2,2h15 M-2,14h15"/><path class="t-verde" d="M-15,-10l3,3l4,-6 M-15,2l3,3l4,-6 M-15,14l3,3l4,-6"/>`,
  staging: `<g class="cai"><rect class="a-verm" x="-15" y="-32" width="8" height="8" rx="1"/><circle class="a-azul" cx="1" cy="-29" r="4.5"/><path class="a-ouro" d="M10,-24l5,-9l5,9z"/></g><path class="a-laranja" d="M-30,-18h60l-21,24v12h-18v-12z"/><g class="cai"><path class="a-azul" d="M-13,23h7v7h-7z M-3.5,23h7v7h-7z M6,23h7v7h-7z"/></g>`,
  intermediate: `<g transform="translate(-9 -6)"><g class="gira"><circle class="t-dente-laranja" r="19"/><circle class="a-laranja" r="17"/><circle class="a-papel" r="6"/></g></g><g transform="translate(18 18)"><g class="gira ao-contrario"><circle class="t-dente-azul" r="12"/><circle class="a-azul" r="10.5"/><circle class="a-papel" r="4"/></g></g>`,
  marts: `<rect class="a-papel" x="-27" y="-10" width="54" height="40"/><path class="a-laranja" d="M-30,-28h60l5,18h-70z"/><path class="a-papel" d="M-18,-28h12l-1,18h-14z M6,-28h12l3,18h-14z"/><path class="a-azul" d="M-21,-2h24v17h-24z"/><path class="a-couro" d="M9,-2h13v32h-13z"/><path class="t-papel" d="M-17,10l5,-6l5,4l6,-6"/>`,
  testes: `<path class="a-verde" d="M0,-33L27,-23V0C27,17 14,27 0,33C-14,27 -27,17 -27,0V-23Z"/><path class="t-papel grosso" d="M-12,0l9,10L14,-11"/>`,
  docs: `<path class="a-azul" d="M-34,-18h68v44h-68z"/><path class="a-papel" d="M0,-16C-9,-25 -21,-25 -30,-23V19C-21,17 -9,17 0,24C9,17 21,17 30,19V-23C21,-25 9,-25 0,-16Z"/><path class="t-linha" d="M0,-16V23 M-23,-12q8,-1 15,3 M-23,-2q8,-1 15,3 M-23,8q8,-1 15,3 M23,-12q-8,-1 -15,3 M23,-2q-8,-1 -15,3"/>`,
  site: `<rect class="a-papel" x="-32" y="-27" width="64" height="54" rx="5"/><path class="a-azul" d="M-32,-14v-8a5,5 0 0 1 5,-5h54a5,5 0 0 1 5,5v8z"/><circle class="a-ouro" cx="-25" cy="-20.5" r="2.6"/><circle class="a-papel" cx="-16" cy="-20.5" r="2.6"/><text class="a-letra grande" y="14">{ }</text>`,
  pages: `<path class="a-azul-claro" d="M-20,24a15,15 0 0 1 -2,-30a23,23 0 0 1 43,-5a17.5,17.5 0 0 1 2,35z"/><g transform="translate(-12 -9) scale(1.05)"><path class="a-tinta" d="${MARCA_GITHUB}"/></g>`,
  painel: `<rect class="a-traco" x="-33" y="-27" width="66" height="45" rx="5"/><rect class="a-papel" x="-28" y="-22" width="56" height="35" rx="2"/><path class="a-traco" d="M-6,18h12v8h-12z M-16,26h32v5h-32z"/><path class="t-azul tra" pathLength="100" d="M-23,6l10,-10l9,5l11,-15l7,6l9,-9"/><path class="t-verm tra" pathLength="100" d="M-23,-6l10,3l9,-8l11,13l7,-2l9,6"/>`,
  actions: `<g transform="translate(-31 -31) scale(2.58)"><path class="a-traco" d="${MARCA_GITHUB}"/></g>`,
  airflow: `<g class="gira lento">${["a-azul", "a-verde", "a-verm", "a-ouro"].map((c, i) => `<path class="${c}" d="M0,0 L-5,-27 Q10,-34 20,-20 Z" transform="rotate(${i * 90})"/>`).join("")}</g><circle class="a-papel" r="4.5"/>`,
};

/* ---------- posições ---------- */
const LARGURA = 1510;
const POS_FIXA = {
  actions: [75, 70], raw: [500, 330], freshness: [500, 515], catalogo: [500, 700],
  staging: [680, 330], intermediate: [835, 330], marts: [990, 330], testes: [835, 545],
  docs: [1155, 530], site: [1155, 330], pages: [1295, 330], painel: [1435, 330], airflow: [1200, 712],
};
const X_ETAPA = { extrair: 285, freshness: 500, build: 835, docs: 1090, montar: 1230, publicar: 1370 };
const Y_TRILHO = 52;
const SERIE = { x: 285, w: 204, h: 76, y0: 190, passo: 100 };

const mapa = { run: null, consultas: 0, ultimaConsulta: 0, sel: "painel", pausado: false, arestas: [], raf: 0, relogio: 0 };
const parado = matchMedia("(prefers-reduced-motion: reduce)");
const idSerie = (i) => `serie:${i.indicador_id}`;
const seriesDoMapa = () => ["bcb", "ibge"].flatMap((f) => estado.dados.indicadores.filter((i) => i.fonte === f));

function posicoes(series) {
  const pos = {};
  Object.entries(POS_FIXA).forEach(([id, [x, y]]) => { pos[id] = { x, y, m: 46 }; });
  series.forEach((s, i) => { pos[idSerie(s)] = { x: SERIE.x, y: SERIE.y0 + i * SERIE.passo, m: SERIE.w / 2 }; });
  ["bcb", "ibge"].forEach((f) => {
    const ys = series.filter((s) => s.fonte === f).map((s) => pos[idSerie(s)].y);
    if (ys.length) pos[f] = { x: 75, y: ys.reduce((a, b) => a + b, 0) / ys.length, m: 46 };
  });
  return pos;
}

/* fase = ordem em que a animação percorre o caminho */
function arestasDoMapa(series, p) {
  const lado = (de, para) => {
    const a = p[de], b = p[para], x1 = a.x + a.m, x2 = b.x - b.m, mx = (x1 + x2) / 2;
    return `M${x1},${a.y} C${mx},${a.y} ${mx},${b.y} ${x2},${b.y}`;
  };
  const e = (fase, etapa, de, para, d) => ({ fase, etapa, de, para, d: d || lado(de, para) });
  const t = p.testes, fim = (id) => p[id].y + 102;
  return [
    ...series.map((s) => e(0, "extrair", s.fonte, idSerie(s))),
    ...series.map((s) => e(1, "extrair", idSerie(s), "raw")),
    e(2, "freshness", "raw", "freshness", `M${p.raw.x},${fim("raw")} V${p.freshness.y - 46}`),
    e(3, "build", "raw", "staging"),
    e(3, "build", "catalogo", "staging", `M546,${p.catalogo.y} C625,${p.catalogo.y} 570,${p.staging.y + 22} ${p.staging.x - 46},${p.staging.y + 22}`),
    e(4, "build", "staging", "intermediate"), e(5, "build", "intermediate", "marts"),
    e(6, "build", "staging", "testes", `M${p.staging.x},${fim("staging")} Q${p.staging.x},${t.y} ${t.x - 46},${t.y}`),
    e(6, "build", "intermediate", "testes", `M${t.x},${fim("intermediate")} V${t.y - 46}`),
    e(6, "build", "marts", "testes", `M${p.marts.x},${fim("marts")} Q${p.marts.x},${t.y} ${t.x + 46},${t.y}`),
    e(7, "docs", "marts", "docs", `M1036,352 C1090,352 1060,${p.docs.y} 1109,${p.docs.y}`),
    e(8, "montar", "marts", "site"),
    e(9, "publicar", "site", "pages"),
    e(9, "publicar", "docs", "pages", `M1201,${p.docs.y} Q${p.pages.x},${p.docs.y} ${p.pages.x},${fim("pages")}`),
    e(10, "publicar", "pages", "painel"),
  ];
}

/* ---------- textos de cada componente ---------- */
function fmtDuracao(s) {
  if (s == null) return "–";
  if (s === 0) return TXT_MP[estado.lang].n.menosDe1s; // o GitHub só informa segundos inteiros
  if (s < 1) return `${fmt(s, 2)} s`;
  const total = Math.round(s);
  return total < 60 ? `${total} s` : `${Math.floor(total / 60)} min ${total % 60} s`;
}
const fmtHora = (iso) => `${new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso))} UTC`;
const fmtDia = (iso) => fmtData(new Date(`${iso}T00:00:00Z`));
const indicadorDe = (id) => estado.dados.indicadores.find((i) => idSerie(i) === id);

function nomeDe(id) {
  const t = TXT_MP[estado.lang];
  if (id.startsWith("etapa:")) return t.etapas[id.slice(6)];
  if (!id.startsWith("serie:")) return t.nomes[id];
  const ind = indicadorDe(id);
  return t.series[ind.indicador_id] || (estado.lang === "en" ? ind.nome_en : ind.nome);
}

function legendaDe(id, av) {
  const t = TXT_MP[estado.lang], d = estado.dados, x = d.execucao, s = av.componentes[id];
  // numa execução mais nova que o site, os números abaixo seriam da anterior
  const daExecucao = !["pages", "painel", "actions"].includes(id);
  if (s !== "ok" || (av.maisNova && daExecucao)) return t.estado[s];
  if (id.startsWith("serie:")) return t.n.linhas(x.cargas.find((c) => idSerie(c) === id).recebidas);
  if (id === "bcb" || id === "ibge") return t.n.series(d.indicadores.filter((i) => i.fonte === id).length);
  if (["staging", "intermediate", "marts"].includes(id)) return t.n.modelos(x.dbt.modelos.filter((m) => m.camada === id).length);
  switch (id) {
    case "raw": return t.n.linhas(x.linhas.raw);
    case "freshness": return t.n.emDia;
    case "catalogo": return t.n.indicadores(d.indicadores.length);
    case "testes": return t.n.testes(x.dbt.testes.pass, x.dbt.testes.total);
    case "docs": return t.n.gerada;
    case "site": return "data.json";
    case "pages": return fmtData(new Date(d.gerado_em));
    case "painel": return t.n.meses(d.meses.length);
    default: return fmtDuracao(mapa.run.segundos);
  }
}

function fatosDe(id, av) {
  const t = TXT_MP[estado.lang], f = t.f, d = estado.dados, x = d.execucao, run = mapa.run;
  if (id.startsWith("etapa:")) {
    const e = id.slice(6);
    return [[f.tempo, fmtDuracao(av.etapas[e].segundos)], [f.passo, ETAPAS.find((i) => i.id === e).passo], ...(run ? [[f.inicio, fmtHora(run.inicio)]] : [])];
  }
  if (id === "actions") return run ? [[f.inicio, fmtHora(run.inicio)], [f.tempo, fmtDuracao(run.segundos)], [f.disparo, t.evento[run.evento] || run.evento]] : [];
  if (id === "pages") return [[f.gerado, fmtHora(d.gerado_em)]];
  if (id === "painel") return [[f.meses, fmt(d.meses.length, 0)], [f.gerado, fmtHora(d.gerado_em)]];
  if (!x || id === "airflow" || id === "freshness" || id === "docs") return [];
  if (id.startsWith("serie:")) {
    const c = x.cargas.find((k) => idSerie(k) === id), ind = indicadorDe(id);
    return c ? [[f.recebidas, fmt(c.recebidas, 0)], [f.janela, `${fmtDia(c.inicio)} – ${fmtDia(c.fim)}`], [f.ultimo, ind.ultimo_mes ? fmtMes(ind.ultimo_mes) : "–"], [f.carregada, fmtHora(c.executado_em)]] : [];
  }
  if (id === "bcb" || id === "ibge") {
    const ids = d.indicadores.filter((i) => i.fonte === id).map((i) => i.indicador_id);
    return [[f.series, ids.length], [f.recebidas, fmt(x.cargas.filter((c) => ids.includes(c.indicador_id)).reduce((n, c) => n + c.recebidas, 0), 0)]];
  }
  if (id === "raw") return [[f.linhas, fmt(x.linhas.raw, 0)]];
  if (id === "site") return [[f.fato, fmt(x.linhas.fato, 0)], [f.meses, fmt(x.linhas.painel, 0)], [f.gerado, fmtHora(d.gerado_em)]];
  if (!x.dbt) return [];
  if (id === "testes") return [[f.passaram, x.dbt.testes.pass], [f.avisos, x.dbt.testes.warn], [f.falhas, x.dbt.testes.falhas]];
  if (id === "catalogo") return x.dbt.seeds.map((s) => [s.nome, fmtDuracao(s.segundos)]);
  return x.dbt.modelos.filter((m) => m.camada === id).map((m) => [m.nome, fmtDuracao(m.segundos)]);
}

function linkDe(id) {
  const t = TXT_MP[estado.lang].abrir;
  if (id === "actions" || id.startsWith("etapa:")) return mapa.run ? [mapa.run.url, t.run] : null;
  if (id.startsWith("serie:")) return [apiDaSerie(indicadorDe(id)), t.api];
  return { docs: ["dbt-docs/index.html", t.docs], airflow: [`${GITHUB}dags/indicadores_br.py`, t.dag], painel: ["#painel", t.painel] }[id];
}

function descricaoDe(id) {
  const t = TXT_MP[estado.lang].d;
  if (id.startsWith("etapa:")) return t.etapas[id.slice(6)];
  if (!id.startsWith("serie:")) return t[id];
  return esc(estado.lang === "en" ? indicadorDe(id).descricao_en : indicadorDe(id).descricao);
}

/* ---------- desenho ---------- */
function abrirNo(id, s, x, y, classe, sub) {
  const ativo = id === mapa.sel;
  const rotulo = `${nomeDe(id)}: ${TXT_MP[estado.lang].estado[s]}. ${sub}`;
  return `<g class="comp ${classe} e-${s}${ativo ? " sel" : ""}" data-comp="${esc(id)}" tabindex="0" role="button" aria-pressed="${ativo}" aria-label="${esc(rotulo)}" transform="translate(${x} ${y})">`;
}

function desenharNo(id, p, av) {
  const s = av.componentes[id], nome = esc(nomeDe(id)), sub = legendaDe(id, av);
  const arte = ARTE[id.replace("serie:", "")] || ARTE.outra;
  const abre = abrirNo(id, s, p.x, p.y, "", sub);
  if (id.startsWith("serie:")) {
    const { w, h } = SERIE;
    return `${abre}<g class="pulo"><rect class="placa" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="10"/><g class="arte" transform="translate(${-w / 2 + 40} 0)">${arte}</g></g><circle class="luz" cx="${w / 2 - 4}" cy="${-h / 2 + 4}" r="8"/><text class="nome" x="${-w / 2 + 78}" y="-4">${nome}</text><text class="num" x="${-w / 2 + 78}" y="19">${esc(sub)}</text></g>`;
  }
  const textos = id === "airflow"
    ? `<text class="nome" x="62" y="-16">${nome}</text>${TXT_MP[estado.lang].airflowNota.map((l, i) => `<text class="num" x="62" y="${8 + i * 21}">${l}</text>`).join("")}`
    : `<text class="nome" y="70" text-anchor="middle">${nome}</text><text class="num" y="92" text-anchor="middle">${esc(sub)}</text>`;
  return `${abre}<g class="pulo"><rect class="placa" x="-46" y="-46" width="92" height="92" rx="14"/><g class="arte">${arte}</g></g><circle class="luz" cx="42" cy="-42" r="9"/>${textos}</g>`;
}

function desenharTrilho(av) {
  const t = TXT_MP[estado.lang];
  const estacoes = ETAPAS.map(({ id }) => {
    const e = av.etapas[id];
    const sub = e.s === "ok" && e.segundos != null ? fmtDuracao(e.segundos) : t.estado[e.s];
    return `${abrirNo(`etapa:${id}`, e.s, X_ETAPA[id], Y_TRILHO, "estacao", sub)}<rect class="toque" x="-66" y="-20" width="132" height="78"/><circle class="parada" r="13"/><circle class="luz" r="8"/><text class="nome" y="36" text-anchor="middle">${t.etapas[id]}</text><text class="num" y="57" text-anchor="middle">${esc(sub)}</text></g>`;
  }).join("");
  return `<path class="trilho" d="M121,${Y_TRILHO}H${X_ETAPA.publicar}"/>${estacoes}`;
}

function desenharMapa() {
  const t = TXT_MP[estado.lang];
  const linha = document.getElementById("mp-geral");
  const botao = document.getElementById("mp-pausa");
  botao.textContent = mapa.pausado ? "▶" : "❚❚";
  botao.setAttribute("aria-label", mapa.pausado ? t.continuar : t.pausar);
  botao.hidden = parado.matches;
  if (!estado.dados) { linha.textContent = t.carregando; return; }

  const av = avaliar(estado.dados, mapa.run, new Date());
  const classe = ["ok", "rodando", "falhou", "sem"].includes(av.geral) ? av.geral : "atencao";
  linha.className = `mp-geral e-${classe}`;
  linha.textContent = t.geral[av.geral](fmtData(new Date(estado.dados.gerado_em)), av.parada && t.etapas[av.parada], av.problemas.length);

  const series = seriesDoMapa();
  const p = posicoes(series);
  const fimSeries = SERIE.y0 + (series.length - 1) * SERIE.passo + 56;
  const anda = (s) => ["ok", "atencao", "rodando"].includes(s);
  mapa.arestas = arestasDoMapa(series, p);
  mapa.arestas.forEach((a) => { a.viva = anda(av.componentes[a.de]) && anda(av.componentes[a.para]); });

  const svg = document.getElementById("mapa");
  svg.setAttribute("viewBox", `0 0 ${LARGURA} ${Math.max(806, fimSeries + 10)}`);
  svg.setAttribute("aria-label", t.mapa);
  svg.classList.toggle("pausado", mapa.pausado);
  svg.innerHTML = `
    <rect class="moldura" x="168" y="134" width="234" height="${fimSeries - 134}" rx="16"/>
    <rect class="moldura" x="606" y="234" width="458" height="424" rx="16"/><text class="titulo-moldura" x="626" y="266">dbt</text>
    ${desenharTrilho(av)}
    <path class="fio" d="M454,${p.catalogo.y + 30}H403"/>
    ${mapa.arestas.map((a, i) => `<path class="fio${a.viva ? "" : " solto"}" data-fio="${i}" d="${a.d}"/>`).join("")}
    <g id="mp-pontos" aria-hidden="true"></g>
    ${Object.keys(p).map((id) => desenharNo(id, p[id], av)).join("")}`;
  desenharDetalheDoMapa(av);
  animarMapa();
}

function desenharDetalheDoMapa(av) {
  const t = TXT_MP[estado.lang], id = mapa.sel;
  const etapa = id.startsWith("etapa:");
  const s = etapa ? av.etapas[id.slice(6)].s : av.componentes[id];
  const link = linkDe(id);
  const fatos = fatosDe(id, av);
  const daAnterior = av.maisNova && fatos.length && !etapa && !["actions", "pages", "painel"].includes(id);
  document.getElementById("d-mapa").innerHTML = `
    <div class="det-cab"><b>${esc(nomeDe(id))}</b><span class="tipo e-${s}">${t.estado[s]}</span></div>
    <div><p>${descricaoDe(id)}</p>${daAnterior ? `<p class="obs">${t.anterior}</p>` : ""}${link ? `<p class="obs"><a href="${esc(link[0])}">${link[1]}</a></p>` : ""}</div>
    <dl class="medidas">${fatos.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
}

/* ---------- animação: repete o caminho da execução, uma fase por vez ---------- */
const FASE = 1100, PONTOS = 3, DESCANSO = 1600;

function animarMapa() {
  cancelAnimationFrame(mapa.raf);
  if (mapa.pausado || parado.matches || estado.vista !== "pipeline" || !mapa.arestas.length) return;
  const svg = document.getElementById("mapa");
  const camada = document.getElementById("mp-pontos");
  const comp = (id) => svg.querySelector(`[data-comp="${CSS.escape(id)}"]`);
  const fases = Math.max(...mapa.arestas.map((a) => a.fase)) + 1;
  let inicio = 0, faseAtual = -1, pontos = [];
  const passo = (agora) => {
    inicio = inicio || agora;
    const t = (agora - inicio) % (fases * FASE + DESCANSO);
    const fase = Math.floor(t / FASE);
    if (fase !== faseAtual) {
      svg.querySelectorAll(".chegou, .agora").forEach((n) => n.classList.remove("chegou", "agora"));
      mapa.arestas.filter((a) => a.fase === faseAtual && a.viva).forEach((a) => comp(a.para).classList.add("chegou"));
      faseAtual = fase;
      const vivas = mapa.arestas.map((a, i) => ({ ...a, i })).filter((a) => a.fase === fase && a.viva)
        .map((a) => { const el = svg.querySelector(`[data-fio="${a.i}"]`); return { ...a, el, total: el.getTotalLength() }; });
      camada.innerHTML = vivas.map(() => '<circle class="ponto" r="6"/>'.repeat(PONTOS)).join("");
      pontos = [...camada.children].map((el, i) => ({ el, aresta: vivas[Math.floor(i / PONTOS)], atraso: (i % PONTOS) * 0.14 }));
      if (vivas.length) comp(`etapa:${vivas[0].etapa}`).classList.add("agora");
    }
    const u = (t % FASE) / FASE;
    pontos.forEach(({ el, aresta, atraso }) => {
      const v = (u - atraso) / 0.72;
      const visivel = v >= 0 && v <= 1;
      el.style.opacity = visivel ? 1 : 0;
      if (!visivel) return;
      const pt = aresta.el.getPointAtLength(aresta.total * v);
      el.setAttribute("cx", pt.x);
      el.setAttribute("cy", pt.y);
    });
    mapa.raf = requestAnimationFrame(passo);
  };
  mapa.raf = requestAnimationFrame(passo);
}

/* ---------- última execução no GitHub Actions ---------- */
async function consultarActions() {
  clearTimeout(mapa.relogio);
  if (mapa.consultas >= MAX_CONSULTAS || Date.now() - mapa.ultimaConsulta < INTERVALO_CONSULTA - 1e3) return;
  mapa.consultas += 1;
  mapa.ultimaConsulta = Date.now();
  const ler = async (url) => {
    const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  };
  try {
    const { workflow_runs: runs } = await ler(`${API_ACTIONS}/workflows/publicar.yml/runs?per_page=1`);
    if (!runs.length) return;
    const { jobs } = await ler(`${API_ACTIONS}/runs/${Number(runs[0].id)}/jobs`);
    mapa.run = resumirRun(runs[0], jobs);
  } catch (e) {
    mapa.run = null; // melhor "sem medição" do que um estado velho
    console.warn("Sem a última execução do GitHub Actions:", e.message);
  }
  desenharMapa();
  if (mapa.run && mapa.run.status !== "completed" && estado.vista === "pipeline") mapa.relogio = setTimeout(consultarActions, INTERVALO_CONSULTA);
}

function aoMostrarVista() {
  if (estado.vista === "pipeline") consultarActions();
  animarMapa();
}

/* ---------- controles ---------- */
function escolherNoMapa(alvo) {
  const no = alvo.closest("[data-comp]");
  if (!no) return;
  mapa.sel = no.dataset.comp;
  document.querySelectorAll("#mapa [data-comp]").forEach((n) => {
    n.classList.toggle("sel", n === no);
    n.setAttribute("aria-pressed", String(n === no));
  });
  desenharDetalheDoMapa(avaliar(estado.dados, mapa.run, new Date()));
}
document.getElementById("mapa").addEventListener("click", (e) => escolherNoMapa(e.target));
document.getElementById("mapa").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherNoMapa(e.target); }
});
document.getElementById("mp-pausa").addEventListener("click", () => { mapa.pausado = !mapa.pausado; desenharMapa(); });
parado.addEventListener("change", desenharMapa);
