
/** Monta o filtro de período da consulta. */
function filtroPeriodo(periodo, coluna = "se"){
  if(!periodo) return "TRUE";
  return `${coluna} BETWEEN ${periodo[0]} AND ${periodo[1]}`;
}

/** Monta o filtro dos municípios selecionados. */
function filtroMunicipios(lista){
  if(lista.length === 0) return "TRUE";
  return `geocodigo IN (${lista.join(",")})`;
}

/** Casos por semana do estado ou de cada município selecionado. */
export function sqlSerie(doenca, selecionados){
  if(selecionados.length === 0){
    return `
      SELECT 0 AS grupo, se, data_ini,
             sum(casos)::INTEGER AS casos,
             sum(casos_est) AS casos_est,
             sum(casos) * 100000.0 / sum(pop) AS incidencia,
             sum(casos_est) * 100000.0 / sum(pop) AS incidencia_est
      FROM semanas
      WHERE doenca = '${doenca}'
      GROUP BY se, data_ini
      ORDER BY se`;
  }
  return `
    SELECT geocodigo AS grupo, se, data_ini, casos, casos_est,
           casos * 100000.0 / pop AS incidencia,
           casos_est * 100000.0 / pop AS incidencia_est
    FROM semanas
    WHERE doenca = '${doenca}' AND ${filtroMunicipios(selecionados)}
    ORDER BY geocodigo, se`;
}

/** Total e incidência de cada município no período. */
export function sqlPorMunicipio(doenca, periodo){
  return `
    SELECT s.geocodigo, m.nome,
           sum(s.casos)::INTEGER AS casos,
           sum(s.casos * 100000.0 / s.pop) AS incidencia,
           rank() OVER (ORDER BY sum(s.casos * 100000.0 / s.pop) DESC) AS posicao
    FROM semanas s
    JOIN municipios m USING (geocodigo)
    WHERE doenca = '${doenca}' AND ${filtroPeriodo(periodo)}
    GROUP BY s.geocodigo, m.nome`;
}

/** Os 15 municípios com maior valor no período. */
export function sqlRanking(doenca, periodo, metrica){
  return `
    SELECT * FROM (${sqlPorMunicipio(doenca, periodo)})
    ORDER BY ${metrica === "casos" ? "casos" : "incidencia"} DESC
    LIMIT 15`;
}

/** Total de casos e incidência do recorte atual. */
export function sqlResumo(doenca, periodo, selecionados){
  return `
    WITH por_semana AS (
      SELECT se, sum(casos)::INTEGER AS casos, sum(pop)::INTEGER AS pop
      FROM semanas
      WHERE doenca = '${doenca}' AND ${filtroPeriodo(periodo)} AND ${filtroMunicipios(selecionados)}
      GROUP BY se
    )
    SELECT sum(casos)::INTEGER AS casos, sum(casos * 100000.0 / pop) AS incidencia, count(*) AS semanas
    FROM por_semana`;
}

/** Incidência de cada semana de cada ano. */
export function sqlSazonal(doenca, selecionados){
  return `
    SELECT ano, semana,
           sum(casos)::INTEGER AS casos,
           sum(casos) * 100000.0 / sum(pop) AS incidencia
    FROM semanas
    WHERE doenca = '${doenca}' AND ${filtroMunicipios(selecionados)}
    GROUP BY ano, semana
    ORDER BY ano, semana`;
}

/** Série com temperatura e incidência, com as semanas numeradas em ordem. */
function baseClima(doenca, selecionados){
  if(selecionados.length === 0){
    return `
      serie AS (
        SELECT 0 AS grupo, se,
               avg(tempmed) AS temp,
               sum(casos) * 100000.0 / sum(pop) AS incidencia,
               row_number() OVER (ORDER BY se) AS idx
        FROM semanas
        WHERE doenca = '${doenca}'
        GROUP BY se
      )`;
  }
  return `
    serie AS (
      SELECT geocodigo AS grupo, se, tempmed AS temp,
             casos * 100000.0 / pop AS incidencia,
             row_number() OVER (PARTITION BY geocodigo ORDER BY se) AS idx
      FROM semanas
      WHERE doenca = '${doenca}' AND ${filtroMunicipios(selecionados)}
    )`;
}

/** Temperatura de cada semana e a incidência k semanas depois. */
export function sqlClimaPontos(doenca, selecionados, periodo, k){
  return `
    WITH ${baseClima(doenca, selecionados)}
    SELECT a.grupo, a.se, a.temp, b.se AS se_depois, b.incidencia AS incidencia_depois
    FROM serie a
    JOIN serie b ON b.grupo = a.grupo AND b.idx = a.idx + ${k}
    WHERE a.temp IS NOT NULL AND b.incidencia IS NOT NULL AND ${filtroPeriodo(periodo, "a.se")}`;
}

/** Correlação entre temperatura e ln(1 + incidência) para atrasos de 0 a 12 semanas. */
export function sqlClimaCorrelacao(doenca, selecionados, periodo){
  return `
    WITH ${baseClima(doenca, selecionados)},
         ks AS (SELECT unnest(range(0, 13)) AS k)
    SELECT ks.k AS defasagem,
           corr(a.temp, ln(1 + b.incidencia)) AS r,
           count(*) AS n
    FROM ks
    JOIN serie a ON TRUE
    JOIN serie b ON b.grupo = a.grupo AND b.idx = a.idx + ks.k
    WHERE a.temp IS NOT NULL AND b.incidencia IS NOT NULL AND ${filtroPeriodo(periodo, "a.se")}
    GROUP BY ks.k
    ORDER BY ks.k`;
}
