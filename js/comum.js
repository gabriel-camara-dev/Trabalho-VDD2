export const CORES = ["#2563eb", "#16a34a", "#9333ea", "#57534e"];
export const COR_ESTADO = "#374151";

/** Devolve a cor de um município da comparação. */
export function corMunicipio(geo, selecionados){
  const i = selecionados.indexOf(geo);
  return i >= 0 ? CORES[i] : null;
}

/** Cria uma escala de cores do amarelo ao vermelho com faixas fixas. */
function escala(limites){
  const cores = d3.range(limites.length + 1).map(i => d3.interpolateYlOrRd(0.05 + 0.95 * i / limites.length));
  return d3.scaleThreshold().domain(limites).range(cores);
}

export const corAcumulada = escala([1, 10, 50, 100, 300, 1000, 3000]);
export const corSemanal = escala([0.1, 0.5, 1, 2, 5, 10, 25, 50]);

/** Formata um número no padrão brasileiro. */
export function numero(v, casas = 0){
  return (v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Transforma uma semana como 202407 em S07/2024. */
export function rotuloSE(se){
  return "S" + String(se % 100).padStart(2, "0") + "/" + Math.floor(se / 100);
}

/** Desenha a legenda de uma escala de cores. */
export function legenda(alvo, escala, titulo){
  const div = d3.select(alvo).html("");
  div.append("span").text(titulo + ":");
  const lim = escala.domain();
  escala.range().forEach((cor, i) => {
    let texto = numero(lim[i - 1], 1) + " a " + numero(lim[i], 1);
    if(i === 0) texto = "< " + numero(lim[0], 1);
    if(i === lim.length) texto = "≥ " + numero(lim[i - 1], 1);
    const item = div.append("span").attr("class", "legend-item");
    item.append("span").attr("class", "legend-swatch").style("background", cor);
    item.append("span").text(texto.replace(/,0/g, ""));
  });
}

const tooltip = d3.select("#tooltip");

/** Mostra o tooltip perto do mouse. */
export function mostrarTooltip(html, event){
  const x = event.clientX > window.innerWidth - 260 ? event.clientX - 250 : event.clientX + 14;
  tooltip.style("opacity", 1).html(html)
    .style("left", x + "px")
    .style("top", (event.clientY + 12) + "px");
}

/** Esconde o tooltip. */
export function esconderTooltip(){
  tooltip.style("opacity", 0);
}
