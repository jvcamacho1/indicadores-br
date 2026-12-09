/*
 * Regras do mapa do pipeline: de data.json e da última execução do GitHub
 * Actions para o estado de cada componente. Sem DOM e sem texto de tela, para
 * ser testado no Node (tests/estado.test.js).
 *
 * Estados: ok, atencao, falhou, rodando, espera (não executado) e sem (sem medição).
 */
const ETAPAS = [
  // passo = nome do passo em .github/workflows/publicar.yml
  { id: "extrair", passo: "Extrair e carregar" },
  { id: "freshness", passo: "dbt source freshness" },
  { id: "build", passo: "dbt build" },
  { id: "docs", passo: "dbt docs" },
  { id: "montar", passo: "Montar o site" },
  { id: "publicar", passo: "Publicar na gh-pages" },
];
const DIAS_PARA_ATRASO = 35;
const CAMADAS = ["staging", "intermediate", "marts"];

const segundosEntre = (a, b) => (a && b ? Math.max(0, (new Date(b) - new Date(a)) / 1000) : null);

/* respostas da API do GitHub -> só o que o mapa usa */
function resumirRun(run, jobs) {
  const passos = (jobs && jobs[0] && jobs[0].steps) || [];
  const etapas = {};
  ETAPAS.forEach(({ id, passo }) => {
    const p = passos.find((s) => s.name === passo);
    if (p) etapas[id] = { status: p.status, conclusao: p.conclusion, segundos: segundosEntre(p.started_at, p.completed_at) };
  });
  return {
    status: run.status, conclusao: run.conclusion, evento: run.event, url: run.html_url,
    inicio: run.run_started_at, segundos: run.status === "completed" ? segundosEntre(run.run_started_at, run.updated_at) : null, etapas,
  };
}

function situacao(status, conclusao) {
  if (status === "in_progress") return "rodando";
  if (status !== "completed") return "espera";
  if (conclusao === "success") return "ok";
  if (conclusao === "skipped") return "espera";
  return conclusao === "cancelled" ? "atencao" : "falhou";
}

function estadoDasEtapas(run, origem) {
  const etapas = {};
  ETAPAS.forEach(({ id }) => {
    const e = run && run.etapas[id];
    if (e) etapas[id] = { s: situacao(e.status, e.conclusao), segundos: e.segundos };
    // sem o passo na resposta: um site publicado pelo Actions só existe se todas passaram
    else if (!run) etapas[id] = { s: origem === "github" ? "ok" : "sem", segundos: null };
    else if (run.status === "completed") etapas[id] = { s: run.conclusao === "success" ? "ok" : "espera", segundos: null };
    else etapas[id] = { s: "espera", segundos: null };
  });
  return etapas;
}

/* o que a execução que gerou este site mediu em cada componente */
function estadoMedido(dados) {
  const x = dados.execucao;
  const c = {};
  const cargas = Object.fromEntries(((x && x.cargas) || []).map((k) => [k.indicador_id, k]));
  dados.indicadores.forEach(({ indicador_id: id }) => {
    c[`serie:${id}`] = !cargas[id] ? "sem" : cargas[id].recebidas > 0 ? "ok" : "atencao";
  });
  ["bcb", "ibge"].forEach((fonte) => {
    const series = dados.indicadores.filter((i) => i.fonte === fonte).map((i) => c[`serie:${i.indicador_id}`]);
    c[fonte] = !series.length || series.every((s) => s === "sem") ? "sem" : series.every((s) => s === "ok") ? "ok" : "atencao";
  });
  c.raw = !x ? "sem" : x.linhas.raw > 0 ? "ok" : "atencao";
  c.freshness = !x || !x.freshness ? "sem" : ({ pass: "ok", warn: "atencao" }[x.freshness.status] || "falhou");

  const dbt = x && x.dbt;
  const grupo = (itens) => !itens.length ? "sem" : itens.every((i) => i.status === "success") ? "ok" : itens.some((i) => i.status === "error") ? "falhou" : "atencao";
  c.catalogo = dbt ? grupo(dbt.seeds) : "sem";
  CAMADAS.forEach((camada) => { c[camada] = dbt ? grupo(dbt.modelos.filter((m) => m.camada === camada)) : "sem"; });
  c.testes = !dbt || !dbt.testes.total ? "sem" : dbt.testes.falhas ? "falhou" : dbt.testes.warn ? "atencao" : "ok";
  c.docs = !x ? "sem" : x.docs ? "ok" : "atencao";
  c.site = "ok"; // quem lê isto leu o data.json que ele gravou
  return c;
}

function etapaDoComponente(id) {
  if (id === "bcb" || id === "ibge" || id === "raw" || id.startsWith("serie:")) return "extrair";
  if (id === "freshness" || id === "docs") return id;
  return id === "site" ? "montar" : "build";
}

/* run: resumirRun(...), ou null quando o GitHub não respondeu */
function avaliar(dados, run, agora) {
  const x = dados.execucao;
  const componentes = estadoMedido(dados);
  const etapas = estadoDasEtapas(run, x && x.origem);
  const geradoEm = new Date(dados.gerado_em);
  // uma execução mais nova que este site e que não terminou bem manda no mapa
  const maisNova = Boolean(run && new Date(run.inicio) > geradoEm && !(run.status === "completed" && run.conclusao === "success"));
  if (maisNova) {
    Object.keys(componentes).forEach((id) => {
      const s = etapas[etapaDoComponente(id)].s;
      // a etapa diz que falhou, mas não em qual componente: o vermelho fica na etapa
      componentes[id] = s === "falhou" || s === "atencao" ? "sem" : s;
    });
  }
  const atrasado = (agora - geradoEm) / 864e5 > DIAS_PARA_ATRASO;
  componentes.pages = "ok";
  componentes.painel = atrasado ? "atencao" : "ok";
  componentes.actions = run ? situacao(run.status, run.conclusao) : "sem";
  componentes.airflow = "sem"; // roda na máquina de quem desenvolve; nada dele é publicado

  const parada = ETAPAS.find(({ id }) => ["falhou", "atencao"].includes(etapas[id].s));
  const problemas = Object.keys(componentes).filter((id) => id !== "actions" && ["falhou", "atencao"].includes(componentes[id]));
  let geral = "ok";
  if (maisNova) geral = run.status === "completed" ? (run.conclusao === "cancelled" ? "cancelada" : "falhou") : "rodando";
  else if (atrasado) geral = "atrasado";
  else if (problemas.length) geral = "atencao";
  else if (!x) geral = "sem";
  return { geral, componentes, etapas, problemas, maisNova, parada: maisNova && parada ? parada.id : null };
}

if (typeof module !== "undefined") module.exports = { ETAPAS, avaliar, resumirRun, etapaDoComponente };
