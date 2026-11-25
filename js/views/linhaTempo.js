import { consulta } from "../db.js";
import { sqlSerie } from "../consultas.js";
import { definir } from "../estado.js";
import { COR_ESTADO, corMunicipio, numero, rotuloSE, mostrarTooltip, esconderTooltip } from "../comum.js";

// Gráfico 1: casos por semana com brush pra escolher o período
export function criarLinhaTempo(ctx){
  const largura = 1160;
  const altura = 250;
  const margem = { top: 18, right: 18, bottom: 28, left: 58 };

  const svg = d3.select("#vis-linha").append("svg")
    .attr("viewBox", `0 0 ${largura} ${altura}`)
    .attr("width", "100%");

  const semanas = ctx.semanas;
  const x = d3.scaleUtc()
    .domain([semanas[0].data_ini, semanas[semanas.length - 1].data_ini])
    .range([margem.left, largura - margem.right]);
  const y = d3.scaleLinear().range([altura - margem.bottom, margem.top]);

  // Faixa das semanas provisórias
  const xProv = x(ctx.dataProvisoria);
  svg.append("rect").attr("class", "faixa-provisoria")
    .attr("x", xProv).attr("y", margem.top)
    .attr("width", largura - margem.right - xProv)
    .attr("height", altura - margem.top - margem.bottom);
  svg.append("text").attr("class", "rotulo-provisorio")
    .attr("x", xProv - 4).attr("y", margem.top + 10)
    .attr("text-anchor", "end").text("provisório →");

  svg.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${altura - margem.bottom})`)
    .call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat("%Y")));
  const eixoY = svg.append("g").attr("class", "axis").attr("transform", `translate(${margem.left},0)`);
  const gLinhas = svg.append("g");
  const regua = svg.append("line").attr("class", "regua")
    .attr("y1", margem.top).attr("y2", altura - margem.bottom).style("opacity", 0);
  const tituloY = svg.append("text").attr("class", "chart-label").attr("x", margem.left).attr("y", 10);

  // Acha a semana mais perto de uma posição x
  function semanaEm(px){
    const i = d3.bisector(d => d.data_ini).center(semanas, x.invert(px));
    return semanas[i];
  }

  // Quando solta o brush, muda o período de todos os gráficos
  const brush = d3.brushX()
    .extent([[margem.left, margem.top], [largura - margem.right, altura - margem.bottom]])
    .on("end", event => {
      if(!event.sourceEvent) return;
      if(!event.selection){
        definir({ periodo: null });
      } else {
        definir({ periodo: [semanaEm(event.selection[0]).se, semanaEm(event.selection[1]).se] });
      }
    });

  const gBrush = svg.append("g").attr("class", "brush").call(brush);

  // Move o brush quando o período muda por outro gráfico
  function moverBrush(periodo){
    d3.select("#rotulo-periodo").text(periodo ? rotuloSE(periodo[0]) + " a " + rotuloSE(periodo[1]) : "série toda");
    if(!periodo){
      gBrush.call(brush.move, null);
      return;
    }
    const ini = semanas.find(s => s.se === periodo[0]).data_ini;
    const fim = semanas.find(s => s.se === periodo[1]).data_ini;
    gBrush.call(brush.move, [x(ini), x(fim) + 3]);
  }

  let series = [];
  let campo = "incidencia";

  async function desenhar(est){
    const linhas = await consulta(ctx.conn, sqlSerie(est.doenca, est.selecionados));
    linhas.forEach(l => l.data_ini = new Date(l.data_ini));
    series = d3.groups(linhas, l => l.grupo);
    campo = est.metrica;

    y.domain([0, d3.max(linhas, l => Math.max(l[campo], l[campo + "_est"] || 0))]).nice();
    eixoY.call(d3.axisLeft(y).ticks(5).tickFormat(v => numero(v)));
    tituloY.text(campo === "casos" ? "casos notificados por semana" : "casos por 100 mil hab. por semana");

    const linha = d3.line().x(d => x(d.data_ini)).y(d => y(d[campo]));
    const linhaEst = d3.line().x(d => x(d.data_ini)).y(d => y(d[campo + "_est"]));
    const cor = grupo => grupo === 0 ? COR_ESTADO : corMunicipio(grupo, est.selecionados);

    gLinhas.selectAll("*").remove();
    for(const [grupo, valores] of series){
      gLinhas.append("path").attr("class", "linha").attr("stroke", cor(grupo)).attr("d", linha(valores));
      // Estimativa tracejada só nas semanas provisórias
      const provisorias = valores.filter(v => v.se >= ctx.seProvisoria - 1);
      gLinhas.append("path").attr("class", "linha-est").attr("stroke", cor(grupo)).attr("d", linhaEst(provisorias));
    }

    const leg = d3.select("#legenda-linha").html("");
    for(const [grupo] of series){
      const item = leg.append("span").attr("class", "legend-item");
      item.append("span").attr("class", "legend-linha").style("background", cor(grupo));
      item.append("span").text(grupo === 0 ? "Estado do RJ" : ctx.nomes.get(grupo));
    }
    const item = leg.append("span").attr("class", "legend-item");
    item.append("span").attr("class", "legend-linha tracejada");
    item.append("span").text("estimativa do InfoDengue (semanas provisórias)");
  }

  // Tooltip com uma linha vertical na semana do mouse
  svg.on("mousemove", event => {
    const [px] = d3.pointer(event);
    if(px < margem.left || px > largura - margem.right) return;
    const sem = semanaEm(px);
    regua.attr("x1", x(sem.data_ini)).attr("x2", x(sem.data_ini)).style("opacity", 1);

    let html = `<b>${rotuloSE(sem.se)}</b>`;
    for(const [grupo, valores] of series){
      const v = valores.find(d => d.se === sem.se);
      if(v) html += `<br>${grupo === 0 ? "Estado" : ctx.nomes.get(grupo)}: <b>${numero(v[campo], campo === "casos" ? 0 : 1)}</b>`;
    }
    if(sem.se >= ctx.seProvisoria) html += `<br><span class="aviso">semana provisória</span>`;
    mostrarTooltip(html, event);
  }).on("mouseleave", () => {
    regua.style("opacity", 0);
    esconderTooltip();
  });

  return {
    atualizar(est, mudou){
      if(mudou.includes("doenca") || mudou.includes("metrica") || mudou.includes("selecionados")) desenhar(est);
      if(mudou.includes("periodo")) moverBrush(est.periodo);
    }
  };
}
