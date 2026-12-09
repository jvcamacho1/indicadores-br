"""O que cada componente fez na última execução, para o mapa da tela #pipeline.

Três fontes, todas produzidas pelo próprio pipeline:

- `raw.cargas`: a última carga de cada indicador;
- `target/build_results.json`: a cópia do `run_results.json` feita logo depois
  do `dbt build` (o `dbt docs generate` sobrescreve o original);
- `target/sources.json`: o resultado do `dbt source freshness`.

O que não foi medido sai como None, e a página mostra "sem medição".
"""

from __future__ import annotations

import json
import logging
import os
from datetime import UTC
from pathlib import Path

from psycopg2.extensions import connection

log = logging.getLogger(__name__)

RESULTADOS_DO_BUILD = "build_results.json"
RESULTADOS_DO_FRESHNESS = "sources.json"


def _ler(caminho: Path) -> dict | None:
    if not caminho.exists():
        log.warning("sem %s: o mapa do pipeline fica sem essa medição", caminho)
        return None
    return json.loads(caminho.read_text(encoding="utf-8"))


def _camada(nome: str) -> str:
    return {"stg": "staging", "int": "intermediate"}.get(nome.split("_")[0], "marts")


def resumir_build(resultados: dict | None) -> dict | None:
    if resultados is None:
        return None
    modelos, seeds = [], []
    testes = {"total": 0, "pass": 0, "warn": 0, "falhas": 0}
    for r in resultados["results"]:
        tipo, _, resto = r["unique_id"].partition(".")
        if tipo in ("test", "unit_test"):
            testes["total"] += 1
            testes[r["status"] if r["status"] in ("pass", "warn") else "falhas"] += 1
            continue
        nome = resto.split(".")[-1]
        item = {"nome": nome, "status": r["status"], "segundos": round(r["execution_time"], 3)}
        if tipo == "model":
            modelos.append({**item, "camada": _camada(nome)})
        elif tipo == "seed":
            seeds.append(item)
    return {
        "segundos": round(resultados["elapsed_time"], 2),
        "modelos": modelos,
        "seeds": seeds,
        "testes": testes,
    }


def resumir_freshness(fontes: dict | None) -> dict | None:
    for r in (fontes or {}).get("results", []):
        if r["unique_id"].endswith(".raw.cargas"):
            return {"status": r["status"]}
    return None


def medir(conn: connection, dbt_target: Path) -> dict:
    with conn.cursor() as cur:
        cur.execute(
            "select distinct on (indicador_id)"
            " indicador_id, janela_inicio, janela_fim, recebidas, executado_em"
            " from raw.cargas order by indicador_id, id desc"
        )
        cargas = [
            {
                "indicador_id": indicador_id,
                "inicio": inicio.isoformat(),
                "fim": fim.isoformat(),
                "recebidas": recebidas,
                "executado_em": quando.astimezone(UTC).isoformat(timespec="seconds"),
            }
            for indicador_id, inicio, fim, recebidas, quando in cur.fetchall()
        ]
        cur.execute(
            "select (select count(*) from raw.observacoes),"
            " (select count(*) from marts.fct_indicador_mensal),"
            " (select count(*) from marts.mart_painel_mensal)"
        )
        raw, fato, painel = cur.fetchone()
    return {
        "origem": "github" if os.environ.get("GITHUB_ACTIONS") == "true" else "local",
        "cargas": cargas,
        "linhas": {"raw": raw, "fato": fato, "painel": painel},
        "dbt": resumir_build(_ler(dbt_target / RESULTADOS_DO_BUILD)),
        "freshness": resumir_freshness(_ler(dbt_target / RESULTADOS_DO_FRESHNESS)),
        "docs": (dbt_target / "static_index.html").exists(),
    }
