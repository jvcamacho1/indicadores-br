"""O mapa da tela #pipeline: a medição exportada e o contrato com o workflow."""

import json
import re
import shutil
import subprocess
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

from indicadores import carga, execucao
from indicadores.modelos import Observacao

RAIZ = Path(__file__).resolve().parent.parent


def _resultado(unique_id, status):
    return {"unique_id": unique_id, "status": status, "execution_time": 0.12345}


BUILD = {
    "elapsed_time": 1.4242,
    "results": [
        _resultado("seed.indicadores_br.indicadores", "success"),
        _resultado("model.indicadores_br.stg_indicadores", "success"),
        _resultado("model.indicadores_br.int_observacoes", "success"),
        _resultado("model.indicadores_br.dim_indicador", "success"),
        _resultado("test.indicadores_br.not_null_x.abc123", "pass"),
        _resultado("test.indicadores_br.unique_x.def456", "warn"),
        _resultado("unit_test.indicadores_br.mart_painel_mensal.fisher", "fail"),
    ],
}


def test_resume_o_build_por_camada():
    resumo = execucao.resumir_build(BUILD)
    assert [(m["nome"], m["camada"]) for m in resumo["modelos"]] == [
        ("stg_indicadores", "staging"),
        ("int_observacoes", "intermediate"),
        ("dim_indicador", "marts"),
    ]
    assert [s["nome"] for s in resumo["seeds"]] == ["indicadores"]
    assert resumo["testes"] == {"total": 3, "pass": 1, "warn": 1, "falhas": 1}


def test_o_que_nao_foi_medido_fica_vazio():
    assert execucao.resumir_build(None) is None
    assert execucao.resumir_freshness(None) is None


def test_mede_a_ultima_carga_de_cada_indicador(warehouse, tmp_path):
    with warehouse, warehouse.cursor() as cur:
        cur.execute(
            "create schema marts; create table marts.fct_indicador_mensal (x int);"
            " create table marts.mart_painel_mensal (x int)"
        )
    janela = (date(2024, 1, 1), date(2024, 1, 31))
    carga.gravar(warehouse, "selic_meta", "bcb", janela, [])
    carga.gravar(warehouse, "selic_meta", "bcb", janela, [Observacao(date(2024, 1, 1), Decimal("11.75"))])
    (tmp_path / "build_results.json").write_text(json.dumps(BUILD), encoding="utf-8")
    (tmp_path / "sources.json").write_text(
        json.dumps({"results": [{"unique_id": "source.indicadores_br.raw.cargas", "status": "pass"}]}),
        encoding="utf-8",
    )
    medido = execucao.medir(warehouse, tmp_path)
    assert [(c["indicador_id"], c["recebidas"]) for c in medido["cargas"]] == [("selic_meta", 1)]
    assert medido["linhas"] == {"raw": 1, "fato": 0, "painel": 0}
    assert medido["freshness"] == {"status": "pass"}
    assert medido["dbt"]["testes"]["total"] == 3
    assert medido["docs"] is False


def test_etapas_do_mapa_existem_no_workflow_e_na_mesma_ordem():
    js = (RAIZ / "site/assets/estado.js").read_text(encoding="utf-8")
    yml = (RAIZ / ".github/workflows/publicar.yml").read_text(encoding="utf-8")
    etapas = re.findall(r'passo: "([^"]+)"', js)
    passos = re.findall(r"^      - name: (.+?)\s*$", yml, re.M)
    assert len(etapas) == 6
    assert etapas == passos


@pytest.mark.skipif(shutil.which("node") is None, reason="sem Node")
def test_regras_de_estado():
    r = subprocess.run(
        ["node", "--test", "tests/estado.test.js"], cwd=RAIZ, capture_output=True, text=True, encoding="utf-8"
    )
    assert r.returncode == 0, r.stdout + r.stderr
