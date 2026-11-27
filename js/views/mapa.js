import { consulta } from "../db.js";
import { sqlPorMunicipio } from "../consultas.js";
import { definir, alternarMunicipio } from "../estado.js";
import { corAcumulada, corMunicipio, legenda, numero, mostrarTooltip, esconderTooltip } from "../comum.js";

/** Mapa dos municípios com a incidência no período. */
export function criarMapa(ctx){
  const largura = 680;
  const altura = 400;

  const svg = d3.select("#vis-mapa").append("svg")
    .attr("viewBox", `0 0 ${largura} ${altura}`)
    .attr("width", "100%");

  const projecao = d3.geoMercator().fitSize([largura, altura], ctx.geojson);
  const caminho = d3.geoPath(projecao);

  let valores = new Map();

  const municipios = svg.append("g").selectAll("path")
    .data(ctx.geojson.features)
    .join("path")
    .attr("class", "municipio")
    .attr("d", caminho)
    .on("click", (event, f) => alternarMunicipio(+f.properties.id))
    .on("mouseenter", (event, f) => definir({ destaque: +f.properties.id }))
    .on("mouseleave", () => { definir({ destaque: null }); esconderTooltip(); })
    .on("mousemove", (event, f) => {
      const v = valores.get(+f.properties.id);
      if(!v) return mostrarTooltip(`<b>${f.properties.name}</b><br>sem dados no período`, event);
      mostrarTooltip(`<b>${f.properties.name}</b><br>
        ${numero(v.incidencia, 1)} casos por 100 mil hab.<br>
        ${numero(v.casos)} casos notificados<br>
        ${v.posicao}º maior incidência do estado`, event);
    });

  const gContornos = svg.append("g").attr("pointer-events", "none");

  legenda("#legenda-mapa", corAcumulada, "casos por 100 mil hab. no período");

  /** Busca a incidência no DuckDB e pinta os municípios. */
  async function pintar(est){
    const linhas = await consulta(ctx.conn, sqlPorMunicipio(est.doenca, est.periodo));
    valores = new Map(linhas.map(l => [l.geocodigo, l]));
    municipios.attr("fill", f => {
      const v = valores.get(+f.properties.id);
      return v ? corAcumulada(v.incidencia) : "#e5e7eb";
    });
  }

  /** Contorna os municípios selecionados e o que está com o mouse em cima. */
  function contornos(est){
    const lista = ctx.geojson.features.filter(f => est.selecionados.includes(+f.properties.id) || +f.properties.id === est.destaque);
    gContornos.selectAll("path")
      .data(lista)
      .join("path")
      .attr("d", caminho)
      .attr("fill", "none")
      .attr("stroke", f => corMunicipio(+f.properties.id, est.selecionados) || "#111827")
      .attr("stroke-width", 2.5);
  }

  return {
    atualizar(est, mudou){
      if(mudou.includes("doenca") || mudou.includes("periodo")) pintar(est);
      if(mudou.includes("selecionados") || mudou.includes("destaque")) contornos(est);
    }
  };
}
