import { consulta } from "../db.js";
import { sqlSazonal } from "../consultas.js";
import { definir } from "../estado.js";
import { corSemanal, legenda, numero, mostrarTooltip, esconderTooltip } from "../comum.js";

/** Calendário com um ano por linha e uma semana por coluna. */
export function criarSazonal(ctx){
  const anoInicial = Math.floor(ctx.semanas[0].se / 100);
  const anoFinal = Math.floor(ctx.semanas[ctx.semanas.length - 1].se / 100);
  const anos = d3.range(anoInicial, anoFinal + 1);

  const largura = 680;
  const margem = { top: 22, right: 10, bottom: 26, left: 46 };
  const altura = margem.top + margem.bottom + anos.length * 20;

  const svg = d3.select("#vis-sazonal").append("svg")
    .attr("viewBox", `0 0 ${largura} ${altura}`)
    .attr("width", "100%");

  const x = d3.scaleBand().domain(d3.range(1, 54)).range([margem.left, largura - margem.right]).padding(0.08);
  const y = d3.scaleBand().domain(anos).range([margem.top, altura - margem.bottom]).padding(0.1);

  svg.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${margem.top - 2})`)
    .call(d3.axisTop(x).tickValues([1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 53]).tickSize(0));

  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  svg.selectAll(".mes").data(meses).join("text")
    .attr("class", "chart-label")
    .attr("x", (m, i) => x(1) + (i + 0.5) * x.step() * 52 / 12)
    .attr("y", altura - 8).attr("text-anchor", "middle").text(m => m);

  const gCelulas = svg.append("g");

  /** Usa o ano clicado como período de todos os gráficos. */
  function escolherAno(ano){
    const doAno = ctx.semanas.filter(s => Math.floor(s.se / 100) === ano);
    definir({ periodo: [doAno[0].se, doAno[doAno.length - 1].se] });
  }

  const rotulosAno = svg.selectAll(".rotulo-ano").data(anos).join("text")
    .attr("class", "rotulo-ano")
    .attr("x", margem.left - 6).attr("y", a => y(a) + y.bandwidth() / 2)
    .attr("dy", "0.35em").attr("text-anchor", "end")
    .text(a => a)
    .on("click", (event, a) => escolherAno(a));

  legenda("#legenda-sazonal", corSemanal, "casos por 100 mil hab. na semana");

  /** Busca a incidência semanal no DuckDB e pinta o calendário. */
  async function desenhar(est){
    const linhas = await consulta(ctx.conn, sqlSazonal(est.doenca, est.selecionados));

    gCelulas.selectAll("rect")
      .data(linhas)
      .join("rect")
      .attr("class", "celula")
      .attr("x", d => x(d.semana))
      .attr("y", d => y(d.ano))
      .attr("width", x.bandwidth())
      .attr("height", y.bandwidth())
      .attr("fill", d => corSemanal(d.incidencia))
      .on("click", (event, d) => escolherAno(d.ano))
      .on("mousemove", (event, d) => mostrarTooltip(
        `<b>Semana ${d.semana} de ${d.ano}</b><br>${numero(d.incidencia, 1)} casos por 100 mil hab.<br>${numero(d.casos)} casos notificados`, event))
      .on("mouseleave", esconderTooltip);

    marcarPeriodo(est.periodo);
    d3.select("#quem-sazonal").text(est.selecionados.length === 0
      ? "estado do RJ"
      : est.selecionados.map(g => ctx.nomes.get(g)).join(" + "));
  }

  /** Apaga as células fora do período escolhido. */
  function marcarPeriodo(periodo){
    gCelulas.selectAll("rect").classed("fora", d => {
      const se = d.ano * 100 + d.semana;
      return periodo != null && (se < periodo[0] || se > periodo[1]);
    });
    rotulosAno.classed("ativo", a => periodo != null && a >= Math.floor(periodo[0] / 100) && a <= Math.floor(periodo[1] / 100));
  }

  return {
    atualizar(est, mudou){
      if(mudou.includes("doenca") || mudou.includes("selecionados")) desenhar(est);
      else if(mudou.includes("periodo")) marcarPeriodo(est.periodo);
    }
  };
}
