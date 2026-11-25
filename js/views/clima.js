import { consulta } from "../db.js";
import { sqlClimaCorrelacao, sqlClimaPontos } from "../consultas.js";
import { definir } from "../estado.js";
import { COR_ESTADO, corMunicipio, numero, rotuloSE, mostrarTooltip, esconderTooltip } from "../comum.js";

// Gráfico 5: temperatura x casos algumas semanas depois
export function criarClima(ctx){
  // Barras com a correlação de cada atraso
  const svgR = d3.select("#vis-clima-r").append("svg").attr("viewBox", "0 0 460 120").attr("width", "100%");
  const xb = d3.scaleBand().domain(d3.range(0, 13)).range([40, 450]).padding(0.2);
  const yb = d3.scaleLinear().domain([-0.6, 0.6]).range([96, 18]).clamp(true);
  svgR.append("g").attr("class", "axis").attr("transform", "translate(0,96)").call(d3.axisBottom(xb));
  svgR.append("g").attr("class", "axis").attr("transform", "translate(40,0)").call(d3.axisLeft(yb).ticks(4));
  svgR.append("line").attr("class", "zero").attr("x1", 40).attr("x2", 450).attr("y1", yb(0)).attr("y2", yb(0));
  svgR.append("text").attr("class", "chart-label").attr("x", 40).attr("y", 11).text("correlação (r) por semanas de atraso");
  const gBarras = svgR.append("g");

  // Pontos
  const svgP = d3.select("#vis-clima-pontos").append("svg").attr("viewBox", "0 0 460 290").attr("width", "100%");
  const xp = d3.scaleLinear().range([52, 448]);
  // Escala symlog porque as semanas de epidemia têm valores muito maiores
  const yp = d3.scaleSymlog().constant(1).range([254, 12]);
  const eixoX = svgP.append("g").attr("class", "axis").attr("transform", "translate(0,254)");
  const eixoY = svgP.append("g").attr("class", "axis").attr("transform", "translate(52,0)");
  svgP.append("text").attr("class", "chart-label").attr("x", 250).attr("y", 286)
    .attr("text-anchor", "middle").text("temperatura média da semana (°C)");
  const tituloY = svgP.append("text").attr("class", "chart-label")
    .attr("transform", "translate(12,133) rotate(-90)").attr("text-anchor", "middle");
  const gPontos = svgP.append("g");

  async function desenharBarras(est){
    const linhas = await consulta(ctx.conn, sqlClimaCorrelacao(est.doenca, est.selecionados, est.periodo));

    // Clique na barra escolhe o atraso mostrado nos pontos
    gBarras.selectAll("rect")
      .data(linhas.filter(l => l.r != null))
      .join("rect")
      .attr("class", l => l.defasagem === est.defasagem ? "barra-r ativa" : "barra-r")
      .attr("x", l => xb(l.defasagem))
      .attr("width", xb.bandwidth())
      .attr("y", l => yb(Math.max(0, l.r)))
      .attr("height", l => Math.abs(yb(l.r) - yb(0)))
      .on("click", (event, l) => definir({ defasagem: l.defasagem }))
      .on("mousemove", (event, l) => mostrarTooltip(`<b>${l.defasagem} semana(s) depois</b><br>r = ${numero(l.r, 2)}`, event))
      .on("mouseleave", esconderTooltip);
  }

  async function desenharPontos(est){
    const pontos = await consulta(ctx.conn, sqlClimaPontos(est.doenca, est.selecionados, est.periodo, est.defasagem));

    xp.domain(d3.extent(pontos, p => p.temp)).nice();
    yp.domain([0, d3.max(pontos, p => p.incidencia_depois)]);
    eixoX.call(d3.axisBottom(xp).ticks(6));
    eixoY.call(d3.axisLeft(yp).tickValues([0, 1, 10, 100, 1000].filter(v => v <= yp.domain()[1])).tickFormat(v => numero(v)));
    tituloY.text(`casos por 100 mil hab. ${est.defasagem} sem. depois`);

    gPontos.selectAll("circle")
      .data(pontos)
      .join("circle")
      .attr("class", "ponto")
      .attr("r", 2.6)
      .attr("cx", p => xp(p.temp))
      .attr("cy", p => yp(p.incidencia_depois))
      .attr("fill", p => p.grupo === 0 ? COR_ESTADO : corMunicipio(p.grupo, est.selecionados))
      .on("mousemove", (event, p) => mostrarTooltip(
        `${rotuloSE(p.se)}: ${numero(p.temp, 1)} °C<br>${rotuloSE(p.se_depois)}: ${numero(p.incidencia_depois, 1)} por 100 mil`, event))
      .on("mouseleave", esconderTooltip);

    d3.select("#nota-clima").text(pontos.length + " semanas com temperatura registrada.");
  }

  return {
    atualizar(est, mudou){
      if(mudou.includes("doenca") || mudou.includes("selecionados") || mudou.includes("periodo") || mudou.includes("defasagem")){
        desenharBarras(est);
        desenharPontos(est);
      }
    }
  };
}
