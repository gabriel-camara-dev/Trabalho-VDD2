import { consulta } from "../db.js";
import { sqlRanking } from "../consultas.js";
import { definir, alternarMunicipio } from "../estado.js";
import { corMunicipio, numero, mostrarTooltip, esconderTooltip } from "../comum.js";

// Gráfico 3: os 15 municípios com maior valor no período
export function criarRanking(ctx){
  const largura = 460;
  const altura = 400;
  const margem = { top: 36, right: 64, bottom: 8, left: 150 };

  const svg = d3.select("#vis-ranking").append("svg")
    .attr("viewBox", `0 0 ${largura} ${altura}`)
    .attr("width", "100%");

  const x = d3.scaleLinear().range([margem.left, largura - margem.right]);
  const y = d3.scaleBand().range([margem.top, altura - margem.bottom]).padding(0.18);
  const g = svg.append("g");

  let linhas = [];

  async function desenhar(est){
    linhas = await consulta(ctx.conn, sqlRanking(est.doenca, est.periodo, est.metrica));
    const campo = est.metrica;
    x.domain([0, d3.max(linhas, d => d[campo]) || 1]);
    y.domain(linhas.map(d => d.geocodigo));

    g.selectAll("*").remove();
    g.append("text").attr("class", "chart-label").attr("x", margem.left).attr("y", 12)
      .text(campo === "casos" ? "15 maiores (casos)" : "15 maiores (casos por 100 mil hab.)");

    // Linhas de 100 e 300 do Ministério da Saúde, só pra períodos de até um ano
    const umAno = est.periodo && est.periodo[1] - est.periodo[0] <= 100;
    if(campo === "incidencia" && umAno){
      for(const r of [{ v: 100, t: "média" }, { v: 300, t: "alta" }]){
        if(r.v > x.domain()[1]) continue;
        g.append("line").attr("class", "referencia")
          .attr("x1", x(r.v)).attr("x2", x(r.v))
          .attr("y1", margem.top - 4).attr("y2", altura - margem.bottom);
        g.append("text").attr("class", "referencia")
          .attr("x", r.v === 100 ? x(r.v) - 3 : x(r.v) + 3)
          .attr("text-anchor", r.v === 100 ? "end" : "start")
          .attr("y", margem.top - 8).text(r.v + " (" + r.t + ")");
      }
    }

    // Clique na barra compara o município
    const barras = g.selectAll(".barra")
      .data(linhas)
      .join("g")
      .attr("class", "barra")
      .attr("transform", d => `translate(0,${y(d.geocodigo)})`)
      .on("click", (event, d) => alternarMunicipio(d.geocodigo))
      .on("mouseenter", (event, d) => definir({ destaque: d.geocodigo }))
      .on("mouseleave", () => { definir({ destaque: null }); esconderTooltip(); })
      .on("mousemove", (event, d) => mostrarTooltip(
        `<b>${d.nome}</b><br>${numero(d.incidencia, 1)} casos por 100 mil hab.<br>${numero(d.casos)} casos notificados`, event));

    barras.append("text").attr("class", "nome")
      .attr("x", margem.left - 6).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
      .attr("text-anchor", "end").text(d => d.nome);
    barras.append("rect")
      .attr("x", margem.left).attr("height", y.bandwidth())
      .attr("width", d => x(d[campo]) - margem.left);
    barras.append("text").attr("class", "valor")
      .attr("x", d => x(d[campo]) + 4).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
      .text(d => numero(d[campo], campo === "casos" ? 0 : 1));

    pintar(est);
  }

  function pintar(est){
    g.selectAll(".barra")
      .classed("realcada", d => d.geocodigo === est.destaque)
      .select("rect")
      .attr("fill", d => corMunicipio(d.geocodigo, est.selecionados) || "#b8bec8");
  }

  return {
    atualizar(est, mudou){
      if(mudou.includes("doenca") || mudou.includes("periodo") || mudou.includes("metrica")) desenhar(est);
      else if(mudou.includes("selecionados") || mudou.includes("destaque")) pintar(est);
    }
  };
}
