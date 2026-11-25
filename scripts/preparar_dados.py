# Junta os CSVs de data/brutos em data/infodengue_rj.csv.gz
# Rodar: pip install duckdb  e depois  python scripts/preparar_dados.py

from pathlib import Path
import duckdb

raiz = Path(__file__).resolve().parent.parent
brutos = raiz / "data" / "brutos"
saida = raiz / "data" / "infodengue_rj.csv.gz"

arquivos = sorted(str(a) for a in brutos.glob("*.csv"))
if not arquivos:
    raise SystemExit("nenhum csv em data/brutos, rode antes o scripts/baixar_dados.ps1")

con = duckdb.connect()

# A doença e o código do município vêm do nome do arquivo (ex: dengue_3304557.csv)
con.execute(f"""
    CREATE TABLE bruto AS
    SELECT *, filename AS arquivo
    FROM read_csv({arquivos}, union_by_name = true, filename = true, header = true, sample_size = -1)
""")

con.execute(f"""
    COPY (
        SELECT
            CAST(regexp_extract(arquivo, '_([0-9]+)[.]csv', 1) AS INTEGER) AS geocodigo,
            regexp_extract(arquivo, '(dengue|chikungunya|zika)_', 1) AS doenca,
            CAST(SE AS INTEGER) AS se,
            CAST(SE AS INTEGER) // 100 AS ano,
            CAST(SE AS INTEGER) % 100 AS semana,
            CAST(data_iniSE AS DATE) AS data_ini,
            CAST(casos AS INTEGER) AS casos,
            CAST(casos_est AS DOUBLE) AS casos_est,
            CAST(pop AS INTEGER) AS pop,
            CAST(nivel AS TINYINT) AS nivel,
            CAST(tempmed AS DOUBLE) AS tempmed,
            CAST(umidmed AS DOUBLE) AS umidmed
        FROM bruto
        WHERE SE IS NOT NULL
        QUALIFY row_number() OVER (PARTITION BY arquivo, SE ORDER BY id DESC) = 1
        ORDER BY doenca, geocodigo, se
    ) TO '{saida.as_posix()}' (FORMAT csv, HEADER true, COMPRESSION gzip)
""")

print(con.sql(f"""
    SELECT doenca, count(*) AS linhas, min(se) AS primeira, max(se) AS ultima, sum(casos) AS casos
    FROM read_csv('{saida.as_posix()}') GROUP BY doenca ORDER BY doenca
"""))
