/*
 * Painel: lê data.json (gerado pelo pipeline) e desenha o quadro, os gráficos
 * e a tabela. Duas telas na mesma página, trocadas pelo hash da URL:
 * #painel (padrão) e #pipeline (desenhada por pipeline.js).
 * O português está no HTML; o inglês fica em EN. Gráficos com Chart.js.
 */
const EN = {
  pular: "Skip to content",
  marca: "BR Indicators",
  "nav.painel": "Dashboard", "nav.pipeline": "ETL pipeline",
  titulo: "Brazil economic indicators",
  lead: "Interest rates, inflation, FX, activity, and unemployment straight from the public APIs of Brazil's Central Bank and IBGE, refreshed every month by a data pipeline built with Airflow and dbt.",
  sintetico: "Warning: this version was built with synthetic test data, not the real data.",
  ultimos: "Latest value of each indicator",
  periodo: "Period",
  p5: "5 years", p10: "10 years", ptudo: "All",
  "g.juros": "Interest and inflation",
  "g.juros.sub": "Selic target, 12-month IPCA inflation, and the resulting real interest rate (% per year).",
  "g.dolar": "US dollar", "g.dolar.sub": "Monthly average, BRL per USD",
  "g.ibc": "Economic activity", "g.ibc.sub": "IBC-Br, 12-month change (%)",
  "g.deso": "Unemployment", "g.deso.sub": "Unemployment rate, rolling quarter (%)",
  tabela: "See the data as a table",
  "ch.t": "How these numbers get here",
  "ch.p": "An Airflow DAG pulls the series from the Central Bank and IBGE, writes them to Postgres, and calls dbt, which models, tests, and delivers the table this dashboard reads.",
  "ch.a": "See the pipeline",
  "l.docs": "Documentation and lineage (dbt docs)", "l.repo": "Code on GitHub", "l.dag": "The DAG on GitHub", "l.port": "Portfolio",
  rodape: "Sources: Central Bank of Brazil (SGS) and IBGE (SIDRA). The data is public; this site is not affiliated with those institutions. Built by José Camacho.",
};

const TXT = {
  pt: {
    dadosAte: (m) => `Dados até ${m}`, geradoEm: (d) => `Atualizado em ${d}`,
    em12: "em 12 meses", pp: "p.p.", mes: "Mês",
    tiles: { selic_meta: "Selic (meta)", ipca_12m: "IPCA 12 meses", juros_real: "Juros real", dolar_venda: "Dólar (média)", ibc_br_var_12m: "IBC-Br, 12 meses", desocupacao: "Desemprego" },
    series: { selic_meta: "Selic", ipca_12m: "IPCA 12m", juros_real: "Juros real", dolar_venda: "Dólar", ibc_br_var_12m: "IBC-Br 12m", desocupacao: "Desocupação" },
    spark: (n) => `Últimos ${n} meses`,
  },
  en: {
    dadosAte: (m) => `Data through ${m}`, geradoEm: (d) => `Updated on ${d}`,
    em12: "over 12 months", pp: "p.p.", mes: "Month",
    tiles: { selic_meta: "Selic (target)", ipca_12m: "IPCA 12 months", juros_real: "Real interest", dolar_venda: "USD/BRL (avg)", ibc_br_var_12m: "IBC-Br, 12 months", desocupacao: "Unemployment" },
    series: { selic_meta: "Selic", ipca_12m: "IPCA 12m", juros_real: "Real rate", dolar_venda: "USD/BRL", ibc_br_var_12m: "IBC-Br 12m", desocupacao: "Unemployment" },
    spark: (n) => `Last ${n} months`,
  },
};

const UNIDADE = { selic_meta: "%", ipca_12m: "%", juros_real: "%", dolar_venda: "R$", ibc_br_var_12m: "%", desocupacao: "%" };
const MESES_NO_SPARK = 24;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sem storage */ } },
};

const estado = { lang: "pt", anos: 10, dados: null, graficos: [], vista: "painel" };
const root = document.documentElement;

/* ---------- idioma ---------- */
const nodes = document.querySelectorAll("[data-i18n]");
const PT = {};
nodes.forEach((el) => { PT[el.dataset.i18n] = el.innerHTML; });

function aplicarIdioma(lang) {
  estado.lang = lang;
  const dict = lang === "en" ? EN : PT;
  nodes.forEach((el) => { if (dict[el.dataset.i18n] !== undefined) el.innerHTML = dict[el.dataset.i18n]; });
  root.lang = lang === "en" ? "en" : "pt-BR";
  const t = document.querySelector("title");
  t.dataset.titlePt = t.dataset.titlePt || t.textContent;
  t.textContent = lang === "en" ? t.dataset.titleEn : t.dataset.titlePt;
  document.querySelectorAll("#idioma button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  store.set("lang", lang);
  if (estado.dados) desenhar();
  desenharPipeline();
  desenharMapa();
}

/* ---------- formatação ---------- */
const locale = () => (estado.lang === "en" ? "en-US" : "pt-BR");
const fmt = (v, casas = 2) => v == null ? "–" : new Intl.NumberFormat(locale(), { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v);
const fmtMes = (iso) => {
  const [a, m] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(), { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 1)));
};
const fmtData = (d) => new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeZone: "UTC" }).format(d);
const cor = (nome) => getComputedStyle(root).getPropertyValue(nome).trim();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- quadro ---------- */
function ultimo(meses, campo) {
  for (let i = meses.length - 1; i >= 0; i--) if (meses[i][campo] != null) return i;
  return -1;
}

function sparkline(meses, campo, ate) {
  const valores = meses.slice(Math.max(0, ate - MESES_NO_SPARK + 1), ate + 1).map((m) => m[campo]);
  const nums = valores.filter((v) => v != null);
  if (nums.length < 2) return "";
  const min = Math.min(...nums), max = Math.max(...nums);
  const faixa = max - min || 1;
  const x = (i) => (i / (valores.length - 1)) * 100;
  const y = (v) => 28 - ((v - min) / faixa) * 26 - 1;
  const pontos = valores.map((v, i) => (v == null ? null : `${x(i).toFixed(2)},${y(v).toFixed(2)}`)).filter(Boolean).join(" ");
  const zero = min < 0 && max > 0 ? `<line x1="0" x2="100" y1="${y(0).toFixed(2)}" y2="${y(0).toFixed(2)}"/>` : "";
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label="${TXT[estado.lang].spark(valores.length)}">${zero}<polyline points="${pontos}"/></svg>`;
}

function desenharTiles() {
  const { meses } = estado.dados;
  const t = TXT[estado.lang];
  const html = Object.keys(UNIDADE).map((campo) => {
    const i = ultimo(meses, campo);
    if (i < 0) return "";
    const v = meses[i][campo];
    const antes = i >= 12 ? meses[i - 12][campo] : null;
    let delta = "";
    if (antes != null) {
      const d = campo === "dolar_venda" ? (v / antes - 1) * 100 : v - antes;
      const seta = d > 0 ? "▲" : d < 0 ? "▼" : "";
      const num = campo === "dolar_venda" ? `${fmt(Math.abs(d), 1)}%` : `${fmt(Math.abs(d), 2)} ${t.pp}`;
      delta = `<span class="seta" aria-hidden="true">${seta}</span>${d < 0 ? "−" : d > 0 ? "+" : ""}${num} ${t.em12}`;
    }
    const valor = campo === "dolar_venda"
      ? `<span class="un">R$</span>${fmt(v, 2)}`
      : `${fmt(v, 2)}<span class="un">%</span>`;
    return `<div class="leitura" role="listitem">
      <div class="rotulo"><b>${t.tiles[campo]}</b><span>${fmtMes(meses[i].mes)}</span></div>
      <div class="valor">${valor}</div>
      ${sparkline(meses, campo, i)}
      <div class="delta">${delta}</div>
    </div>`;
  }).join("");
  document.getElementById("tiles").innerHTML = html;
}

/* ---------- gráficos ---------- */
const rotulosDiretos = {
  id: "rotulosDiretos",
  afterDatasetsDraw(chart, _a, opts) {
    if (!opts || !opts.ativo) return;
    const { ctx, chartArea } = chart;
    const itens = chart.data.datasets.map((ds, i) => {
      const meta = chart.getDatasetMeta(i);
      let j = ds.data.length - 1;
      while (j >= 0 && ds.data[j] == null) j--;
      if (j < 0 || meta.hidden) return null;
      return { y: meta.data[j].y, x: meta.data[j].x, texto: ds.label, corSerie: ds.borderColor };
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let k = 1; k < itens.length; k++) itens[k].y = Math.max(itens[k].y, itens[k - 1].y + 15);
    ctx.save();
    ctx.font = `600 12px ${cor("--font")}`;
    ctx.textBaseline = "middle";
    itens.forEach((it) => {
      const x = Math.min(it.x, chartArea.right) + 8;
      ctx.fillStyle = it.corSerie;
      ctx.beginPath(); ctx.arc(x + 3, it.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = cor("--text");
      ctx.fillText(it.texto, x + 10, it.y);
    });
    ctx.restore();
  },
};

const cruz = {
  id: "cruz",
  afterDatasetsDraw(chart) {
    const ativo = chart.tooltip && chart.tooltip.getActiveElements();
    if (!ativo || !ativo.length) return;
    const x = ativo[0].element.x;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = cor("--muted");
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(x, chartArea.top); ctx.lineTo(x, chartArea.bottom); ctx.stroke();
    ctx.restore();
  },
};

function grafico(id, meses, series, { legenda = false, diretos = false, sufixo = "%", casas = 2, zero = false, marcasX = 6 } = {}) {
  const t = TXT[estado.lang];
  const texto = cor("--muted");
  const grade = cor("--grid");
  Chart.defaults.font.family = cor("--font");
  const c = new Chart(document.getElementById(id), {
    type: "line",
    data: {
      labels: meses.map((m) => m.mes),
      datasets: series.map(([campo, corVar]) => ({
        label: t.series[campo],
        data: meses.map((m) => m[campo]),
        borderColor: cor(corVar),
        backgroundColor: cor(corVar),
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: cor("--surface"),
        spanGaps: false,
        tension: 0,
      })),
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      layout: { padding: { right: diretos ? 84 : 4 } },
      scales: {
        x: {
          ticks: { color: texto, maxRotation: 0, autoSkip: true, maxTicksLimit: marcasX, callback(v) { return fmtMes(this.getLabelForValue(v)); } },
          grid: { display: false },
          border: { color: grade },
        },
        y: {
          ticks: { color: texto, maxTicksLimit: 6, callback: (v) => `${fmt(v, sufixo === "%" ? 0 : 1)}${sufixo === "%" ? "%" : ""}` },
          grid: { color: (ctx) => (zero && ctx.tick.value === 0 ? texto : grade) },
          border: { display: false },
        },
      },
      plugins: {
        legend: { display: legenda, position: "top", align: "start", labels: { color: cor("--text"), usePointStyle: true, pointStyle: "line", boxWidth: 24 } },
        tooltip: {
          backgroundColor: cor("--surface"), titleColor: cor("--text"), bodyColor: cor("--text"),
          borderColor: cor("--border"), borderWidth: 1, padding: 10, usePointStyle: true,
          callbacks: {
            title: (itens) => fmtMes(itens[0].label),
            label: (item) => ` ${item.dataset.label}: ${item.raw == null ? "–" : (sufixo === "R$" ? "R$ " + fmt(item.raw, casas) : fmt(item.raw, casas) + "%")}`,
          },
        },
        rotulosDiretos: { ativo: diretos },
      },
    },
    plugins: [rotulosDiretos, cruz],
  });
  estado.graficos.push(c);
}

function recorte() {
  const { meses } = estado.dados;
  if (!estado.anos) return meses;
  return meses.slice(-estado.anos * 12);
}

function desenharGraficos() {
  estado.graficos.forEach((g) => g.destroy());
  estado.graficos = [];
  if (!estado.dados || estado.vista !== "painel") return;
  const meses = recorte();
  grafico("c-juros", meses, [["selic_meta", "--series-1"], ["ipca_12m", "--series-2"], ["juros_real", "--series-3"]], { legenda: true, diretos: true, zero: true });
  grafico("c-dolar", meses, [["dolar_venda", "--series-1"]], { sufixo: "R$", casas: 2, marcasX: 3 });
  grafico("c-ibc", meses, [["ibc_br_var_12m", "--series-1"]], { zero: true, marcasX: 3 });
  grafico("c-deso", meses, [["desocupacao", "--series-1"]], { casas: 1, marcasX: 3 });
}

function desenharTabela() {
  const t = TXT[estado.lang];
  const campos = Object.keys(UNIDADE);
  const linhas = [...recorte()].reverse();
  const cab = `<thead><tr><th>${t.mes}</th>${campos.map((c) => `<th>${t.tiles[c]}</th>`).join("")}</tr></thead>`;
  const corpo = linhas.map((m) => `<tr><td>${fmtMes(m.mes)}</td>${campos.map((c) => `<td>${fmt(m[c], c === "desocupacao" ? 1 : 2)}</td>`).join("")}</tr>`).join("");
  document.getElementById("tabela").innerHTML = cab + `<tbody>${corpo}</tbody>`;
}

function desenharMeta() {
  const d = estado.dados;
  const t = TXT[estado.lang];
  const ultimoMes = d.meses.length ? d.meses[ultimo(d.meses, "selic_meta")].mes : null;
  document.getElementById("meta-dados").textContent = ultimoMes ? t.dadosAte(fmtMes(ultimoMes)) : "";
  document.getElementById("meta-gerado").textContent = t.geradoEm(fmtData(new Date(d.gerado_em)));
  document.getElementById("aviso-sintetico").hidden = !d.sintetico;
}

function desenhar() {
  desenharMeta();
  desenharTiles();
  desenharGraficos();
  desenharTabela();
}

/* ---------- telas (#painel, #pipeline) ---------- */
const VISTAS = ["painel", "pipeline"];

function mostrarVista(nome, { rolar = true } = {}) {
  if (!VISTAS.includes(nome)) return;
  const mudou = nome !== estado.vista;
  estado.vista = nome;
  document.querySelectorAll(".vista").forEach((v) => { v.hidden = v.dataset.vista !== nome; });
  document.querySelectorAll(".vistas a").forEach((a) => {
    if (a.dataset.vista === nome) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (mudou && rolar) window.scrollTo(0, 0);
  // Chart.js não mede canvas escondido: os gráficos são refeitos ao voltar para o painel
  desenharGraficos();
  aoMostrarVista();
}

function vistaDoHash() { return location.hash.slice(1); }

/* ---------- controles ---------- */
document.querySelectorAll("#idioma button").forEach((b) => b.addEventListener("click", () => aplicarIdioma(b.dataset.lang)));
document.querySelectorAll("#periodo button").forEach((b) => b.addEventListener("click", () => {
  estado.anos = Number(b.dataset.anos);
  document.querySelectorAll("#periodo button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  desenharGraficos();
  desenharTabela();
}));
const temaSalvo = store.get("tema");
if (temaSalvo) root.dataset.theme = temaSalvo;
document.getElementById("tema").addEventListener("click", () => {
  const escuro = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = escuro ? "light" : "dark";
  store.set("tema", root.dataset.theme);
  desenharGraficos();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!root.dataset.theme) desenharGraficos(); });
window.addEventListener("hashchange", () => mostrarVista(vistaDoHash()));

/* pipeline.js, estado.js e mapa.js carregam depois deste arquivo; a inicialização espera todos */
document.addEventListener("DOMContentLoaded", () => {
  mostrarVista(VISTAS.includes(vistaDoHash()) ? vistaDoHash() : "painel", { rolar: false });
  const langInicial = store.get("lang") || ((navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en");
  aplicarIdioma(langInicial);
  fetch("data.json")
    .then((r) => r.json())
    .then((d) => { estado.dados = d; desenhar(); desenharPipeline(); desenharMapa(); })
    .catch((e) => {
      document.getElementById("tiles").textContent = "Não foi possível carregar data.json / Could not load data.json";
      console.error(e);
    });
});
