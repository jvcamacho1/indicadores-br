// Regras do mapa do pipeline. Roda com `node --test tests/estado.test.js` e pelo pytest (test_mapa.py).
const test = require("node:test");
const assert = require("node:assert/strict");
const { ETAPAS, avaliar, resumirRun } = require("../site/assets/estado.js");

const GERADO = "2026-11-29T19:20:47+00:00";
const AGORA = new Date("2026-12-08T12:00:00Z");

const dados = (mudar = () => {}) => {
  const d = {
    gerado_em: GERADO,
    indicadores: [{ indicador_id: "selic_meta", fonte: "bcb" }, { indicador_id: "desocupacao", fonte: "ibge" }],
    execucao: {
      origem: "github",
      cargas: [{ indicador_id: "selic_meta", recebidas: 10 }, { indicador_id: "desocupacao", recebidas: 5 }],
      linhas: { raw: 15, fato: 15, painel: 10 },
      dbt: {
        seeds: [{ nome: "indicadores", status: "success" }],
        modelos: ["staging", "intermediate", "marts"].map((camada) => ({ nome: camada, camada, status: "success" })),
        testes: { total: 3, pass: 3, warn: 0, falhas: 0 },
      },
      freshness: { status: "pass" },
      docs: true,
    },
  };
  mudar(d);
  return d;
};

// conclusoes: uma por etapa, na ordem; "rodando" e null (na fila) também valem
const run = (inicio, status, conclusion, conclusoes) => resumirRun(
  { status, conclusion, event: "schedule", html_url: "u", run_started_at: inicio, updated_at: inicio },
  [{ steps: ETAPAS.map(({ passo }, i) => ({
    name: passo,
    status: conclusoes[i] === "rodando" ? "in_progress" : conclusoes[i] ? "completed" : "queued",
    conclusion: conclusoes[i] === "rodando" ? null : conclusoes[i],
    started_at: "2026-12-08T11:00:00Z", completed_at: "2026-12-08T11:00:14Z",
  })) }],
);
const OK = Array(6).fill("success");
const DO_SITE = "2026-11-29T19:19:49Z";
const DEPOIS = "2026-12-08T11:00:00Z";

test("execução que gerou o site: tudo ok, menos o Airflow, que não é medido", () => {
  const av = avaliar(dados(), run(DO_SITE, "completed", "success", OK), AGORA);
  assert.equal(av.geral, "ok");
  const { airflow, ...resto } = av.componentes;
  assert.equal(airflow, "sem");
  assert.deepEqual([...new Set(Object.values(resto))], ["ok"]);
  assert.equal(av.etapas.extrair.segundos, 14);
});

test("execução mais nova que falhou no dbt build: vermelho só na etapa", () => {
  const av = avaliar(dados(), run(DEPOIS, "completed", "failure", ["success", "success", "failure", "skipped", "skipped", "skipped"]), AGORA);
  assert.equal(av.geral, "falhou");
  assert.equal(av.parada, "build");
  assert.equal(av.etapas.build.s, "falhou");
  assert.equal(av.componentes.raw, "ok");
  assert.equal(av.componentes.marts, "sem");
  assert.equal(av.componentes.site, "espera");
  assert.equal(av.componentes.painel, "ok"); // a versão anterior continua no ar
});

test("execução em andamento", () => {
  const av = avaliar(dados(), run(DEPOIS, "in_progress", null, ["success", "rodando", null, null, null, null]), AGORA);
  assert.equal(av.geral, "rodando");
  assert.equal(av.componentes["serie:selic_meta"], "ok");
  assert.equal(av.componentes.freshness, "rodando");
  assert.equal(av.componentes.staging, "espera");
});

test("falha antes da primeira etapa não aponta etapa", () => {
  const r = resumirRun({ status: "completed", conclusion: "failure", run_started_at: DEPOIS, updated_at: DEPOIS }, []);
  const av = avaliar(dados(), r, AGORA);
  assert.equal(av.geral, "falhou");
  assert.equal(av.parada, null);
  assert.equal(av.componentes.raw, "espera");
});

test("falha antiga, anterior a um site publicado da máquina local, não apaga o que foi medido", () => {
  const av = avaliar(dados((d) => { d.execucao.origem = "local"; }), run("2026-11-16T12:17:00Z", "completed", "failure", ["failure", ...Array(5).fill("skipped")]), AGORA);
  assert.equal(av.geral, "ok");
  assert.equal(av.componentes.actions, "falhou");
  assert.equal(av.componentes.raw, "ok");
});

test("GitHub sem resposta: vale o que o site mediu", () => {
  const av = avaliar(dados(), null, AGORA);
  assert.equal(av.geral, "ok");
  assert.equal(av.componentes.actions, "sem");
  assert.equal(av.etapas.build.s, "ok");
  assert.equal(avaliar(dados((d) => { d.execucao.origem = "local"; }), null, AGORA).etapas.build.s, "sem");
});

test("série sem linhas e teste com aviso pedem atenção", () => {
  const av = avaliar(dados((d) => { d.execucao.cargas[0].recebidas = 0; d.execucao.dbt.testes = { total: 3, pass: 2, warn: 1, falhas: 0 }; }), null, AGORA);
  assert.equal(av.geral, "atencao");
  assert.deepEqual(av.problemas.sort(), ["bcb", "serie:selic_meta", "testes"]);
});

test("mais de 35 dias sem publicar", () => {
  const av = avaliar(dados(), null, new Date("2027-01-10T00:00:00Z"));
  assert.equal(av.geral, "atrasado");
  assert.equal(av.componentes.painel, "atencao");
});

test("data.json sem medição não vira verde", () => {
  const av = avaliar(dados((d) => { delete d.execucao; }), null, AGORA);
  assert.equal(av.geral, "sem");
  ["bcb", "raw", "freshness", "catalogo", "marts", "testes", "docs"].forEach((id) => assert.equal(av.componentes[id], "sem", id));
});
