/*
 * Tela #pipeline: os componentes do ELT.
 * - quadro com a situação (última e próxima publicação, tamanho da base);
 * - o DAG do Airflow e a linhagem do dbt, desenhados em SVG a partir das
 *   definições abaixo, com um painel de detalhe para o nó escolhido;
 * - o catálogo de indicadores com a cobertura de cada um na base.
 * Usa estado, EN, fmt, fmtMes, fmtData e esc de app.js.
 */
const GITHUB = "https://github.com/jvcamacho1/indicadores-br/blob/main/";

Object.assign(EN, {
  "pl.titulo": "The pipeline behind the dashboard",
  "pl.lead": "An ELT with Airflow and dbt: it extracts from public APIs, loads into Postgres, and transforms the data in tested layers. It runs locally with Docker, and once a month GitHub Actions rebuilds everything and republishes this site.",
  "pl.status": "Pipeline status",
  "dag.t": "One run, task by task",
  "dag.sub": "The <code>indicadores_br</code> DAG in Airflow. Pick a task to see what it does and where its code lives.",
  "f.agenda.t": "Schedule", "f.agenda": "Monthly, with <code>catchup</code> since January 2015: the whole backfill is one command.",
  "f.retry.t": "Failures", "f.retry": "3 retries per task, with exponential backoff from 1 minute up to 20.",
  "f.par.t": "Parallelism", "f.par": "Up to 3 DAG runs at once and up to 3 extractions per run, to go easy on the APIs.",
  "f.http.t": "HTTP", "f.http": "The session retries 4 times on 429 and 5xx and honors the source's <code>Retry-After</code>.",
  "dbt.t": "Layered modeling in dbt",
  "dbt.sub": "From the raw table to the dashboard table. Pick a model to see its lineage, materialization, and tests.",
  "q.t": "Checks that stop bad data",
  "q.sub": "If one fails, dbt halts whatever depends on it and the site is not republished with the error.",
  "q.h1": "Check", "q.h2": "What it catches", "q.h3": "Where it runs",
  "q1.a": "Unique, non-null keys", "q1.b": "Duplicate rows or missing keys in staging and the marts.",
  "q2.a": "Relationships", "q2.b": "An observation for an indicator that isn't in the catalog; a fact with no month in the calendar.",
  "q3.a": "Accepted values", "q3.b": "A misspelled source or aggregation rule in the catalog.",
  "q4.a": "Plausible range", "q4.b": "A decimal comma read as a thousands separator, a swapped unit, the wrong series in the catalog.",
  "q5.a": "IPCA reconciliation", "q5.b": "Published 12-month IPCA differing from the compounded 12 monthly changes by more than 0.05 p.p.", "q5.c": "Singular test",
  "q6.a": "Unit tests", "q6.b": "Real interest computed by subtraction instead of the Fisher equation; 12-month IPCA with fewer than 12 months of data.",
  "q7.a": "Fresh data", "q7.b": "A stalled pipeline: warning after 35 days without a load, error after 70.",
  "q8.a": "Idempotent load", "q8.b": "Re-running the load for the same window and changing any row.",
  "q9.a": "Synthetic data guard", "q9.b": "Publishing a site built with the CI's fake API.",
  "cat.t": "Catalog and coverage",
  "cat.sub": "Each indicator is one row in the dbt seed. The bar shows the months already in the warehouse; the empty tail is each source's publication lag.",
  "onde.t": "Where each part runs",
  "a1.t": "Locally, with Docker",
  a1: "Postgres 16 holds Airflow's metadata and the warehouse. Airflow 3 runs with the LocalExecutor, and dbt lives in its own virtualenv inside the image, because the two have conflicting dependencies.",
  "a2.t": "Monthly publishing",
  a2: "Every 16th, after IPCA is released, GitHub Actions spins up Postgres, re-extracts everything since 2015, runs dbt and the docs, and pushes the site to the <code>gh-pages</code> branch.",
  "a3.t": "Continuous integration",
  a3: "On every push: ruff and pytest, the full pipeline against a fake API with synthetic data, the idempotent-load check, and importing the DAG in a real Airflow.",
});

const TXT_PL = {
  pt: {
    ultima: "Última atualização", proxima: "Próxima atualização", indicadores: "Indicadores", meses: "Meses na base", linhas: "Linhas no fato",
    emDia: "Em dia", atrasada: "Atrasada: mais de 35 dias", depoisIpca: "Dia 16, depois do IPCA",
    porFonte: (b, i) => `${b} do Banco Central, ${i} do IBGE`,
    intervalo: (a, b) => `${a} a ${b}`,
    linhasNota: "Indicador × mês",
    codigo: "Código",
    cat: { indicador: "Indicador", fonte: "Fonte e série", agreg: "Agregação mensal", ultimo: "Último mês", cobertura: "Cobertura" },
    agreg: { valor: "Valor do mês", ultimo: "Último valor do mês", media: "Média do mês" },
    fonteLonga: { bcb: (c) => `Banco Central, SGS série ${c}`, ibge: (t, v) => `IBGE, SIDRA tabela ${t}, variável ${v}` },
    fonteCurta: { bcb: (c) => `SGS ${c}`, ibge: (t) => `SIDRA ${t}` },
    inst: { tipo: "tarefa mapeada", d: (nome) => `Instância de <code>extrair_e_carregar</code> para ${nome}.`, fonte: "Fonte", ultimo: "Último mês na base", api: "Consultar a série na API" },
    fontes: "fontes",
    cobertura: (n, total) => `${n} de ${total} meses com dado`,
  },
  en: {
    ultima: "Last update", proxima: "Next update", indicadores: "Indicators", meses: "Months stored", linhas: "Fact rows",
    emDia: "On schedule", atrasada: "Late: over 35 days", depoisIpca: "The 16th, after IPCA is out",
    porFonte: (b, i) => `${b} from the Central Bank, ${i} from IBGE`,
    intervalo: (a, b) => `${a} to ${b}`,
    linhasNota: "Indicator × month",
    codigo: "Code",
    cat: { indicador: "Indicator", fonte: "Source and series", agreg: "Monthly aggregation", ultimo: "Last month", cobertura: "Coverage" },
    agreg: { valor: "Monthly value", ultimo: "Last value of the month", media: "Monthly average" },
    fonteLonga: { bcb: (c) => `Central Bank, SGS series ${c}`, ibge: (t, v) => `IBGE, SIDRA table ${t}, variable ${v}` },
    fonteCurta: { bcb: (c) => `SGS ${c}`, ibge: (t) => `SIDRA ${t}` },
    inst: { tipo: "mapped task", d: (nome) => `Instance of <code>extrair_e_carregar</code> for ${nome}.`, fonte: "Source", ultimo: "Last month stored", api: "Query the series on the API" },
    fontes: "sources",
    cobertura: (n, total) => `${n} of ${total} months with data`,
  },
};

/* ---------- o que cada componente faz ---------- */
const COMP = {
  listar_indicadores: {
    tipo: "@task", arq: ["indicadores/catalogo.py", "dbt/seeds/indicadores.csv"],
    pt: { d: "Lê o catálogo (o seed <code>indicadores.csv</code> do dbt) e devolve a lista de indicadores. É essa lista que decide quantas extrações a execução vai ter.",
      itens: ["Valida o catálogo: id repetido, fonte ou agregação inválida param o DAG aqui.", "Indicador novo é uma linha no CSV, sem mudar código."] },
    en: { d: "Reads the catalog (dbt's <code>indicadores.csv</code> seed) and returns the list of indicators. That list decides how many extractions the run gets.",
      itens: ["Validates the catalog: a duplicate id or an invalid source or aggregation stops the DAG here.", "A new indicator is one CSV row, with no code change."] },
  },
  extrair_e_carregar: {
    tipo: "@task.expand", arq: ["indicadores/extracao.py", "indicadores/bcb.py", "indicadores/ibge.py", "indicadores/http.py", "indicadores/carga.py"],
    pt: { d: "Uma tarefa por indicador (dynamic task mapping). Cada uma busca a janela da execução recuada 3 meses e grava em <code>raw.observacoes</code> com upsert.",
      itens: ["Recuar 3 meses pega o dado que chega atrasado (o IPCA sai no mês seguinte) e as revisões da fonte.",
        "SGS: janelas de até 5 anos, porque a API limita séries diárias a 10; resposta 404 é período sem dado.",
        "SIDRA: a coluna do período é achada pelo cabeçalho da resposta, não pela posição.",
        "Carga idempotente: repetir a janela não duplica nada, e <code>raw.cargas</code> registra cada execução."] },
    en: { d: "One task per indicator (dynamic task mapping). Each fetches the run's window pushed back 3 months and upserts it into <code>raw.observacoes</code>.",
      itens: ["Going back 3 months catches late data (IPCA comes out the following month) and source revisions.",
        "SGS: windows of up to 5 years, since the API caps daily series at 10; a 404 means a period with no data.",
        "SIDRA: the period column is found through the response header, not by position.",
        "Idempotent load: re-running a window never duplicates, and <code>raw.cargas</code> logs every run."] },
  },
  so_a_execucao_mais_recente: {
    tipo: "LatestOnlyOperator", arq: ["dags/indicadores_br.py"],
    pt: { d: "No backfill desde 2015, as execuções antigas só carregam dados. Transformar e publicar fica para a execução mais recente.",
      itens: ["Sem isso, um backfill de dez anos rodaria o dbt e montaria o site mais de cem vezes.", "Nas execuções antigas, as tarefas seguintes ficam como <code>skipped</code>."] },
    en: { d: "When backfilling since 2015, older runs only load data. Transforming and publishing is left to the most recent run.",
      itens: ["Without it, a ten-year backfill would run dbt and build the site over a hundred times.", "In older runs, the downstream tasks end up <code>skipped</code>."] },
  },
  dbt_freshness_e_build: {
    tipo: "BashOperator", arq: ["dbt/dbt_project.yml", "dbt/models/staging/_sources.yml", "docker/airflow.Dockerfile"],
    pt: { d: "Roda <code>dbt source freshness</code> e depois <code>dbt build</code>: seed, modelos, testes de dados e testes unitários, na ordem do grafo.",
      itens: ["O freshness avisa com 35 dias sem carga em <code>raw.cargas</code> e falha com 70.", "Um teste que falha interrompe os modelos que dependem dele.", "O dbt roda num virtualenv próprio dentro da imagem do Airflow, porque as dependências dos dois brigam."] },
    en: { d: "Runs <code>dbt source freshness</code> and then <code>dbt build</code>: seed, models, data tests, and unit tests, in graph order.",
      itens: ["Freshness warns after 35 days without a load in <code>raw.cargas</code> and errors after 70.", "A failing test halts the models that depend on it.", "dbt runs in its own virtualenv inside the Airflow image, because the two have conflicting dependencies."] },
  },
  dbt_docs: {
    tipo: "BashOperator", arq: ["dags/indicadores_br.py"],
    pt: { d: "Gera a documentação estática do dbt (<code>dbt docs generate --static</code>): um único HTML com descrições, colunas, testes e o grafo de linhagem.",
      itens: ["Sai publicada junto com o painel, em <a href=\"dbt-docs/index.html\">dbt-docs</a>."] },
    en: { d: "Builds dbt's static documentation (<code>dbt docs generate --static</code>): a single HTML file with descriptions, columns, tests, and the lineage graph.",
      itens: ["It's published alongside the dashboard, at <a href=\"dbt-docs/index.html\">dbt-docs</a>."] },
  },
  montar_site: {
    tipo: "@task", arq: ["indicadores/site.py", "scripts/publicar.sh"],
    pt: { d: "Lê <code>marts.mart_painel_mensal</code> e <code>marts.dim_indicador</code>, grava o <code>data.json</code> e monta este site estático com a documentação do dbt.",
      itens: ["<code>publicar.sh</code> envia a pasta para a branch <code>gh-pages</code> num commit órfão.", "Um site montado com dados sintéticos sai com faixa de aviso e não é publicado."] },
    en: { d: "Reads <code>marts.mart_painel_mensal</code> and <code>marts.dim_indicador</code>, writes <code>data.json</code>, and builds this static site with the dbt docs.",
      itens: ["<code>publicar.sh</code> pushes the folder to the <code>gh-pages</code> branch as an orphan commit.", "A site built with synthetic data gets a warning banner and is never published."] },
  },

  "raw.observacoes": {
    tipo: "source", arq: ["indicadores/carga.py", "dbt/models/staging/_sources.yml"],
    pt: { d: "Onde a extração grava: um valor por indicador e data, chave <code>(indicador_id, data)</code>. O upsert só toca a linha quando o valor muda, e aí atualiza <code>carregado_em</code>.",
      itens: ["Testes: <code>indicador_id</code>, <code>data</code> e <code>valor</code> não nulos."] },
    en: { d: "Where extraction writes: one value per indicator and date, keyed on <code>(indicador_id, data)</code>. The upsert only touches a row when its value changes, and then bumps <code>carregado_em</code>.",
      itens: ["Tests: <code>indicador_id</code>, <code>data</code>, and <code>valor</code> not null."] },
  },
  "raw.cargas": {
    tipo: "source", arq: ["indicadores/carga.py", "dbt/models/staging/_sources.yml"],
    pt: { d: "Uma linha por execução da extração, com a janela, quantas linhas chegaram e quantas mudaram.",
      itens: ["É a tabela do <code>source freshness</code>: aviso com 35 dias sem carga, erro com 70.", "Nenhum modelo lê dela; ela existe para dizer se o pipeline está vivo."] },
    en: { d: "One row per extraction run, with the window, how many rows arrived, and how many changed.",
      itens: ["It's the <code>source freshness</code> table: warning after 35 days without a load, error after 70.", "No model reads from it; it exists to tell whether the pipeline is alive."] },
  },
  indicadores: {
    tipo: "seed", arq: ["dbt/seeds/indicadores.csv"],
    pt: { d: "O catálogo: fonte, código da série, unidade, regra de agregação mensal e descrições em português e inglês.",
      itens: ["A extração lê o mesmo arquivo para saber o que buscar.", "Indicador novo entra por uma linha aqui."] },
    en: { d: "The catalog: source, series code, unit, monthly aggregation rule, and descriptions in Portuguese and English.",
      itens: ["Extraction reads the same file to know what to fetch.", "A new indicator comes in as one row here."] },
  },
  stg_bcb__observacoes: {
    tipo: "view", arq: ["dbt/models/staging/stg_bcb__observacoes.sql", "dbt/models/staging/_staging.yml"],
    pt: { d: "As observações do Banco Central, com tipos padronizados (<code>date</code> e <code>numeric(18, 6)</code>).", itens: ["Testes: <code>indicador_id</code> não nulo e presente no catálogo."] },
    en: { d: "Central Bank observations, with standardized types (<code>date</code> and <code>numeric(18, 6)</code>).", itens: ["Tests: <code>indicador_id</code> not null and present in the catalog."] },
  },
  stg_ibge__observacoes: {
    tipo: "view", arq: ["dbt/models/staging/stg_ibge__observacoes.sql", "dbt/models/staging/_staging.yml"],
    pt: { d: "As observações do IBGE, com a data no primeiro dia do mês de referência.", itens: ["Testes: <code>indicador_id</code> não nulo e presente no catálogo."] },
    en: { d: "IBGE observations, dated on the first day of the reference month.", itens: ["Tests: <code>indicador_id</code> not null and present in the catalog."] },
  },
  stg_indicadores: {
    tipo: "view", arq: ["dbt/models/staging/stg_indicadores.sql", "dbt/models/staging/_staging.yml"],
    pt: { d: "O seed do catálogo com tipos e nomes padronizados.", itens: ["Testes: id único e não nulo; fonte em <code>bcb</code> ou <code>ibge</code>; agregação em <code>valor</code>, <code>ultimo</code> ou <code>media</code>."] },
    en: { d: "The catalog seed with standardized types and names.", itens: ["Tests: unique, non-null id; source in <code>bcb</code> or <code>ibge</code>; aggregation in <code>valor</code>, <code>ultimo</code>, or <code>media</code>."] },
  },
  int_observacoes: {
    tipo: "view", arq: ["dbt/models/intermediate/int_observacoes.sql"],
    pt: { d: "As duas fontes, já padronizadas, numa tabela só (<code>union all</code>).", itens: ["Daqui em diante, nenhum modelo precisa saber de onde veio o dado."] },
    en: { d: "Both sources, already standardized, in a single table (<code>union all</code>).", itens: ["From here on, no model needs to know where the data came from."] },
  },
  int_indicador_mensal: {
    tipo: "view", arq: ["dbt/models/intermediate/int_indicador_mensal.sql"],
    pt: { d: "Leva tudo para a mesma granularidade: um valor por indicador e mês. A regra vem do catálogo, porque depende do que a série mede.",
      itens: ["<code>valor</code>: a série já é mensal (IPCA, IBC-Br, desemprego).", "<code>ultimo</code>: a meta Selic vigente no fim do mês.", "<code>media</code>: o câmbio médio dos dias úteis."] },
    en: { d: "Brings everything to the same grain: one value per indicator and month. The rule comes from the catalog, because it depends on what the series measures.",
      itens: ["<code>valor</code>: the series is already monthly (IPCA, IBC-Br, unemployment).", "<code>ultimo</code>: the Selic target in force at month end.", "<code>media</code>: the average FX rate over business days."] },
  },
  fct_indicador_mensal: {
    tipo: "incremental", arq: ["dbt/models/marts/fct_indicador_mensal.sql", "dbt/models/marts/_marts.yml"],
    pt: { d: "O fato central, indicador × mês. Incremental com <code>delete+insert</code>: só entram os meses cujo dado chegou ou mudou desde a última execução, pelo <code>carregado_em</code>.",
      itens: ["Uma revisão da fonte reprocessa só o mês revisado.", "Testes: chave única, relacionamentos com <code>dim_indicador</code> e <code>dim_calendario</code>, valor não nulo."] },
    en: { d: "The central fact, indicator × month. Incremental with <code>delete+insert</code>: only months whose data arrived or changed since the last run come in, by <code>carregado_em</code>.",
      itens: ["A source revision reprocesses only the revised month.", "Tests: unique key, relationships to <code>dim_indicador</code> and <code>dim_calendario</code>, non-null value."] },
  },
  dim_calendario: {
    tipo: "table", arq: ["dbt/models/marts/dim_calendario.sql"],
    pt: { d: "Um mês por linha, do primeiro ao último mês com dado, gerado com <code>generate_series</code>.", itens: ["É ela que garante uma linha por mês no painel, mesmo quando falta algum indicador."] },
    en: { d: "One month per row, from the first to the last month with data, built with <code>generate_series</code>.", itens: ["It guarantees one row per month on the dashboard, even when an indicator is missing."] },
  },
  dim_indicador: {
    tipo: "table", arq: ["dbt/models/marts/dim_indicador.sql"],
    pt: { d: "Os indicadores com fonte, unidade e regra de agregação.", itens: ["É daqui que o site tira nomes, descrições e o catálogo desta tela."] },
    en: { d: "The indicators with source, unit, and aggregation rule.", itens: ["The site takes names, descriptions, and this screen's catalog from here."] },
  },
  mart_painel_mensal: {
    tipo: "table", arq: ["dbt/models/marts/mart_painel_mensal.sql", "dbt/macros/juros_real.sql", "dbt/tests/assert_ipca_12m_reconcilia_com_mensal.sql"],
    pt: { d: "A tabela que o painel lê: um mês por linha, um indicador por coluna, mais as métricas derivadas.",
      itens: ["Juros real pela equação de Fisher, (1 + Selic) / (1 + IPCA) − 1, e não pela subtração.", "IPCA de 12 meses recalculado a partir das variações mensais, para reconciliar com o publicado.", "Faixa plausível em cada coluna e 2 testes unitários."] },
    en: { d: "The table the dashboard reads: one month per row, one indicator per column, plus derived metrics.",
      itens: ["Real interest via the Fisher equation, (1 + Selic) / (1 + IPCA) − 1, not by subtraction.", "12-month IPCA recomputed from the monthly changes, to reconcile with the published figure.", "A plausible range on every column and 2 unit tests."] },
  },
};

/* ---------- desenho dos grafos ---------- */
const ORDEM_PADRAO = ["desocupacao", "dolar_venda", "ibc_br", "ipca_12m", "ipca_mensal", "selic_meta"];

function indicadoresDaBase() {
  return estado.dados ? estado.dados.indicadores : ORDEM_PADRAO.map((id) => ({ indicador_id: id }));
}

function fonteCurta(ind) {
  const f = TXT_PL[estado.lang].fonteCurta;
  if (!ind.fonte) return "";
  return ind.fonte === "ibge" ? f.ibge(String(ind.codigo_fonte).split(":")[0]) : f.bcb(ind.codigo_fonte);
}

function defDag() {
  const inds = indicadoresDaBase();
  const nos = [
    { id: "listar_indicadores", x: 0, y: 125, w: 160, sub: "@task" },
    ...inds.map((ind, i) => ({ id: `inst:${ind.indicador_id}`, titulo: ind.indicador_id, x: 205, y: 36 + i * 42, w: 190, h: 34, sub: fonteCurta(ind), linha: true })),
    { id: "so_a_execucao_mais_recente", x: 440, y: 125, w: 205, sub: "LatestOnlyOperator" },
    { id: "dbt_freshness_e_build", x: 680, y: 125, w: 180, sub: "BashOperator" },
    { id: "dbt_docs", x: 895, y: 125, w: 100, sub: "BashOperator" },
    { id: "montar_site", x: 1030, y: 125, w: 125, sub: "@task" },
  ];
  const arestas = [
    ...inds.map((ind) => ["listar_indicadores", `inst:${ind.indicador_id}`]),
    ...inds.map((ind) => [`inst:${ind.indicador_id}`, "so_a_execucao_mais_recente"]),
    ["so_a_execucao_mais_recente", "dbt_freshness_e_build"], ["dbt_freshness_e_build", "dbt_docs"], ["dbt_docs", "montar_site"],
  ];
  const altura = Math.max(300, 36 + inds.length * 42 + 20);
  return {
    largura: 1160, altura, nos, arestas,
    grupos: [{ id: "extrair_e_carregar", titulo: `extrair_e_carregar ×${inds.length}`, x: 195, y: 6, w: 210, h: altura - 12 }],
  };
}

function defDbt() {
  return {
    largura: 1090, altura: 320,
    faixas: [
      { x: 0, w: 200, rotulo: TXT_PL[estado.lang].fontes }, { x: 225, w: 210, rotulo: "staging" },
      { x: 460, w: 205, rotulo: "intermediate" }, { x: 690, w: 400, rotulo: "marts" },
    ],
    nos: [
      { id: "raw.observacoes", x: 12, y: 60, w: 176, sub: "source", classe: "fonte" },
      { id: "raw.cargas", x: 12, y: 150, w: 176, sub: "source, freshness", classe: "fonte" },
      { id: "indicadores", x: 12, y: 250, w: 176, sub: "seed" },
      { id: "stg_bcb__observacoes", x: 237, y: 40, w: 186, sub: "view" },
      { id: "stg_ibge__observacoes", x: 237, y: 110, w: 186, sub: "view" },
      { id: "stg_indicadores", x: 237, y: 250, w: 186, sub: "view" },
      { id: "int_observacoes", x: 472, y: 75, w: 181, sub: "view" },
      { id: "int_indicador_mensal", x: 472, y: 180, w: 181, sub: "view" },
      { id: "fct_indicador_mensal", x: 702, y: 95, w: 180, sub: "incremental", classe: "incremental" },
      { id: "dim_calendario", x: 702, y: 175, w: 180, sub: "table", classe: "table" },
      { id: "dim_indicador", x: 702, y: 255, w: 180, sub: "table", classe: "table" },
      { id: "mart_painel_mensal", x: 912, y: 135, w: 168, sub: "table", classe: "table" },
    ],
    arestas: [
      ["raw.observacoes", "stg_bcb__observacoes"], ["raw.observacoes", "stg_ibge__observacoes"], ["indicadores", "stg_indicadores"],
      ["stg_bcb__observacoes", "int_observacoes"], ["stg_ibge__observacoes", "int_observacoes"],
      ["int_observacoes", "int_indicador_mensal"], ["stg_indicadores", "int_indicador_mensal"],
      ["int_indicador_mensal", "fct_indicador_mensal"], ["int_indicador_mensal", "dim_calendario"], ["stg_indicadores", "dim_indicador"],
      ["fct_indicador_mensal", "mart_painel_mensal"], ["dim_calendario", "mart_painel_mensal"],
    ],
  };
}

/* ancestrais e descendentes de um nó, para destacar a linhagem */
function alcance(id, arestas, sentido) {
  const vistos = new Set([id]);
  const fila = [id];
  while (fila.length) {
    const atual = fila.shift();
    arestas.forEach(([de, para]) => {
      const [origem, destino] = sentido === "acima" ? [para, de] : [de, para];
      if (origem === atual && !vistos.has(destino)) { vistos.add(destino); fila.push(destino); }
    });
  }
  return vistos;
}

function caminho(a, b) {
  if (Math.abs(a.x - b.x) < 1) {
    const x = a.x + a.w / 2;
    return `M${x},${a.y + a.h} V${b.y - 3}`;
  }
  const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x - 3, y2 = b.y + b.h / 2;
  const mx = (x1 + x2) / 2;
  return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
}

function desenharGrafo(svg, def, sel, { linhagem = false } = {}) {
  const nos = def.nos.map((n) => ({ h: 46, ...n }));
  const pos = Object.fromEntries(nos.map((n) => [n.id, n]));
  const acima = linhagem ? alcance(sel, def.arestas, "acima") : null;
  const abaixo = linhagem ? alcance(sel, def.arestas, "abaixo") : null;
  const naLinhagem = (id) => !linhagem || acima.has(id) || abaixo.has(id);
  const seta = `${svg.id}-seta`;

  const faixas = (def.faixas || []).map((f) => `<g class="faixa"><rect x="${f.x}" y="0" width="${f.w}" height="${def.altura}" rx="4"/><text x="${f.x + 12}" y="22">${esc(f.rotulo)}</text></g>`).join("");
  const grupos = (def.grupos || []).map((g) => `<g class="grupo${g.id === sel ? " ativo" : ""}" data-no="${g.id}" tabindex="0" role="button" aria-pressed="${g.id === sel}">
      <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="6"/><text x="${g.x + 10}" y="${g.y + 19}">${esc(g.titulo)}</text></g>`).join("");
  const arestas = def.arestas.map(([de, para]) => {
    const rel = linhagem && ((acima.has(de) && acima.has(para)) || (abaixo.has(de) && abaixo.has(para)));
    const classe = !linhagem ? "" : rel ? " rel" : " apagado";
    return `<path class="aresta${classe}" d="${caminho(pos[de], pos[para])}" marker-end="url(#${seta})"/>`;
  }).join("");
  const blocos = nos.map((n) => {
    const titulo = n.titulo || n.id;
    const ativo = n.id === sel;
    const classes = ["no", n.classe, ativo && "ativo", !naLinhagem(n.id) && "apagado"].filter(Boolean).join(" ");
    const textos = n.linha
      ? `<text class="nome" x="${n.x + 12}" y="${n.y + n.h / 2 + 4}">${esc(titulo)}</text><text class="sub" x="${n.x + n.w - 10}" y="${n.y + n.h / 2 + 4}" text-anchor="end">${esc(n.sub)}</text>`
      : `<text class="nome" x="${n.x + 12}" y="${n.y + 20}">${esc(titulo)}</text><text class="sub" x="${n.x + 12}" y="${n.y + 36}">${esc(n.sub)}</text>`;
    return `<g class="${classes}" data-no="${n.id}" tabindex="0" role="button" aria-pressed="${ativo}" aria-label="${esc(titulo)}, ${esc(n.sub)}">
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="5"/>${textos}</g>`;
  }).join("");

  svg.setAttribute("viewBox", `0 0 ${def.largura} ${def.altura}`);
  svg.innerHTML = `<defs><marker id="${seta}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>${faixas}${grupos}${arestas}${blocos}`;
}

/* ---------- painel de detalhe ---------- */
function apiDaSerie(ind) {
  if (ind.fonte === "ibge") {
    const [tabela, variavel] = String(ind.codigo_fonte).split(":");
    return `https://apisidra.ibge.gov.br/values/t/${encodeURIComponent(tabela)}/n1/all/v/${encodeURIComponent(variavel)}/p/last%2012`;
  }
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${encodeURIComponent(ind.codigo_fonte)}/dados/ultimos/12?formato=json`;
}

function fonteLonga(ind) {
  const f = TXT_PL[estado.lang].fonteLonga;
  if (ind.fonte === "ibge") { const [t, v] = String(ind.codigo_fonte).split(":"); return f.ibge(esc(t), esc(v)); }
  return f.bcb(esc(ind.codigo_fonte));
}

function detalheDaInstancia(id) {
  const t = TXT_PL[estado.lang];
  const ind = indicadoresDaBase().find((i) => i.indicador_id === id) || { indicador_id: id };
  const nome = estado.lang === "en" ? ind.nome_en : ind.nome;
  const descricao = estado.lang === "en" ? ind.descricao_en : ind.descricao;
  const itens = [];
  if (ind.fonte) itens.push(`${t.inst.fonte}: ${fonteLonga(ind)}`);
  if (ind.agregacao_mensal) itens.push(`${t.cat.agreg}: ${esc(t.agreg[ind.agregacao_mensal] || ind.agregacao_mensal)}`);
  if (ind.ultimo_mes) itens.push(`${t.inst.ultimo}: ${fmtMes(ind.ultimo_mes)}`);
  if (ind.fonte) itens.push(`<a href="${apiDaSerie(ind)}">${t.inst.api}</a>`);
  return {
    nome: id, tipo: t.inst.tipo,
    arq: ["indicadores/extracao.py", ind.fonte === "ibge" ? "indicadores/ibge.py" : "indicadores/bcb.py"],
    texto: { d: `${t.inst.d(esc(nome || id))}${descricao ? " " + esc(descricao) : ""}`, itens },
  };
}

function desenharDetalhe(el, id) {
  const t = TXT_PL[estado.lang];
  const c = id.startsWith("inst:") ? detalheDaInstancia(id.slice(5)) : { nome: id, ...COMP[id], texto: COMP[id][estado.lang] };
  el.innerHTML = `
    <div class="det-cab"><code>${esc(c.nome)}</code><span class="tipo">${esc(c.tipo)}</span></div>
    <p>${c.texto.d}</p>
    <ul>${c.texto.itens.map((i) => `<li>${i}</li>`).join("")}</ul>
    <div class="arquivos"><span>${t.codigo}:</span>${c.arq.map((a) => `<a href="${GITHUB}${a}">${a}</a>`).join("")}</div>`;
}

/* ---------- quadro de situação ---------- */
function proximaPublicacao(agora) {
  // publicar.yml: "17 12 16 * *", dia 16 às 12:17 UTC
  const alvo = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 16, 12, 17));
  return alvo > agora ? alvo : new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 16, 12, 17));
}

const CAMPOS_DO_FATO = ["selic_meta", "ipca_mensal", "ipca_12m", "dolar_venda", "ibc_br", "desocupacao"];

function leitura(rotulo, direita, valor, nota, alerta = false) {
  return `<div class="leitura" role="listitem">
    <div class="rotulo"><b>${rotulo}</b><span>${direita}</span></div>
    <div class="valor">${valor}</div>
    <div class="nota${alerta ? " alerta" : ""}">${nota}</div>
  </div>`;
}

function desenharStatus() {
  const d = estado.dados;
  const t = TXT_PL[estado.lang];
  const diaMes = (dt) => new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(dt);
  const gerado = new Date(d.gerado_em);
  const agora = new Date();
  const atrasada = (agora - gerado) / 864e5 > 35;
  const proxima = proximaPublicacao(agora);
  const bcb = d.indicadores.filter((i) => i.fonte === "bcb").length;
  const ibge = d.indicadores.filter((i) => i.fonte === "ibge").length;
  const linhas = d.meses.reduce((n, m) => n + CAMPOS_DO_FATO.filter((c) => m[c] != null).length, 0);
  const meses = d.meses.length;
  document.getElementById("status").innerHTML = [
    leitura(t.ultima, gerado.getUTCFullYear(), diaMes(gerado), atrasada ? t.atrasada : t.emDia, atrasada),
    leitura(t.proxima, proxima.getUTCFullYear(), diaMes(proxima), t.depoisIpca),
    leitura(t.indicadores, "", d.indicadores.length, t.porFonte(bcb, ibge)),
    leitura(t.meses, "", fmt(meses, 0), meses ? t.intervalo(fmtMes(d.meses[0].mes), fmtMes(d.meses[meses - 1].mes)) : ""),
    leitura(t.linhas, "", fmt(linhas, 0), t.linhasNota),
  ].join("");
}

/* ---------- catálogo e cobertura ---------- */
function faixaDeCobertura(meses, campo) {
  const n = meses.length;
  let rects = "", inicio = -1;
  for (let i = 0; i <= n; i++) {
    const tem = i < n && meses[i][campo] != null;
    if (tem && inicio < 0) inicio = i;
    if (!tem && inicio >= 0) { rects += `<rect class="tem" x="${inicio}" y="0" width="${i - inicio}" height="1"/>`; inicio = -1; }
  }
  const com = meses.filter((m) => m[campo] != null).length;
  const rotulo = TXT_PL[estado.lang].cobertura(com, n);
  return `<svg class="cobertura" viewBox="0 0 ${n} 1" preserveAspectRatio="none" role="img" aria-label="${rotulo}"><title>${rotulo}</title><rect class="fundo" x="0" y="0" width="${n}" height="1"/>${rects}</svg>`;
}

function desenharCatalogo() {
  const { meses, indicadores } = estado.dados;
  const t = TXT_PL[estado.lang];
  const comAgreg = indicadores.some((i) => i.agregacao_mensal);
  const eixo = meses.length ? `<span class="cob-eixo"><span>${fmtMes(meses[0].mes)}</span><span>${fmtMes(meses[meses.length - 1].mes)}</span></span>` : "";
  const cab = `<thead><tr><th>${t.cat.indicador}</th><th>${t.cat.fonte}</th>${comAgreg ? `<th>${t.cat.agreg}</th>` : ""}<th>${t.cat.ultimo}</th><th class="col-cob">${t.cat.cobertura}${eixo}</th></tr></thead>`;
  const corpo = indicadores.map((ind) => {
    const nome = estado.lang === "en" ? ind.nome_en : ind.nome;
    const descricao = estado.lang === "en" ? ind.descricao_en : ind.descricao;
    return `<tr>
      <td>${esc(nome)}<span class="desc">${esc(descricao)}</span></td>
      <td><a href="${apiDaSerie(ind)}">${esc(fonteCurta(ind))}</a></td>
      ${comAgreg ? `<td>${esc(t.agreg[ind.agregacao_mensal] || ind.agregacao_mensal || "–")}</td>` : ""}
      <td>${ind.ultimo_mes ? fmtMes(ind.ultimo_mes) : "–"}</td>
      <td>${CAMPOS_DO_FATO.includes(ind.indicador_id) ? faixaDeCobertura(meses, ind.indicador_id) : ""}</td>
    </tr>`;
  }).join("");
  document.getElementById("catalogo").innerHTML = cab + `<tbody>${corpo}</tbody>`;
}

/* ---------- montagem da tela ---------- */
const escolha = { dag: "extrair_e_carregar", dbt: "int_indicador_mensal" };

function desenharDiagramas() {
  desenharGrafo(document.getElementById("g-dag"), defDag(), escolha.dag);
  desenharDetalhe(document.getElementById("d-dag"), escolha.dag);
  desenharGrafo(document.getElementById("g-dbt"), defDbt(), escolha.dbt, { linhagem: true });
  desenharDetalhe(document.getElementById("d-dbt"), escolha.dbt);
}

function desenharPipeline() {
  desenharDiagramas();
  if (!estado.dados) return;
  desenharStatus();
  desenharCatalogo();
}

function ligarGrafo(svgId, chave) {
  const svg = document.getElementById(svgId);
  const escolher = (alvo) => {
    const no = alvo.closest("[data-no]");
    if (!no) return;
    escolha[chave] = no.dataset.no;
    desenharDiagramas();
    const novo = svg.querySelector(`[data-no="${CSS.escape(escolha[chave])}"]`);
    if (novo) novo.focus({ preventScroll: true });
  };
  svg.addEventListener("click", (e) => escolher(e.target));
  svg.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(e.target); }
  });
}
ligarGrafo("g-dag", "dag");
ligarGrafo("g-dbt", "dbt");
