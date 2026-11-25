import { iniciarDuckDB, carregarArquivo, consulta } from "./db.js";
import { estado, ouvir, definir, alternarMunicipio } from "./estado.js";
import { sqlResumo } from "./consultas.js";
import { corMunicipio, numero, rotuloSE } from "./comum.js";
import { criarLinhaTempo } from "./views/linhaTempo.js";
import { criarMapa } from "./views/mapa.js";
import { criarRanking } from "./views/ranking.js";
import { criarSazonal } from "./views/sazonal.js";
import { criarClima } from "./views/clima.js";

async function main(){
  const db = await iniciarDuckDB();
  const conn = await db.connect();

  // Carrega os dados do InfoDengue numa tabela do DuckDB
  const arquivo = await carregarArquivo(db, "infodengue_rj.csv.gz");
  await conn.query(`
    CREATE TABLE semanas AS
    SELECT * FROM read_csv('${arquivo}', columns = {
      'geocodigo': 'INTEGER', 'doenca': 'VARCHAR', 'se': 'INTEGER', 'ano': 'INTEGER',
      'semana': 'INTEGER', 'data_ini': 'DATE', 'casos': 'INTEGER', 'casos_est': 'DOUBLE',
      'pop': 'INTEGER', 'nivel': 'INTEGER', 'tempmed': 'DOUBLE', 'umidmed': 'DOUBLE'
    })
    WHERE pop > 0`);

  // Nomes dos municípios vêm do GeoJSON
  const geojson = await (await fetch("data/rj-municipios.geojson")).json();
  const valores = geojson.features.map(f => `(${f.properties.id}, '${f.properties.name}')`).join(",");
  await conn.query(`CREATE TABLE municipios AS SELECT * FROM (VALUES ${valores}) t(geocodigo, nome)`);

  const semanas = await consulta(conn, "SELECT DISTINCT se, data_ini FROM semanas ORDER BY se");
  semanas.forEach(s => s.data_ini = new Date(s.data_ini));
  const ultima = semanas.length - 1;

  const ctx = {
    conn,
    geojson,
    semanas,
    nomes: new Map(geojson.features.map(f => [+f.properties.id, f.properties.name])),
    seProvisoria: semanas[ultima - 5].se,
    dataProvisoria: semanas[ultima - 5].data_ini
  };

  d3.selectAll(".texto-cobertura").text(rotuloSE(semanas[0].se) + " a " + rotuloSE(semanas[ultima].se));
  d3.selectAll(".texto-provisorio").text(rotuloSE(ctx.seProvisoria));

  const graficos = [criarLinhaTempo(ctx), criarMapa(ctx), criarRanking(ctx), criarSazonal(ctx), criarClima(ctx)];
  ouvir((est, mudou) => graficos.forEach(g => g.atualizar(est, mudou)));
  ouvir((est, mudou) => atualizarFiltros(ctx, est));

  // Controles do topo
  d3.select("#sel-doenca").on("change", function(){ definir({ doenca: this.value }); });
  d3.select("#sel-metrica").on("change", function(){ definir({ metrica: this.value }); });
  d3.select("#serie-toda").on("click", ev => { ev.preventDefault(); definir({ periodo: null }); });
  d3.select("#limpar").on("click", () => definir({ periodo: null, selecionados: [] }));

  // Busca de município
  d3.select("#lista-municipios").selectAll("option").data([...ctx.nomes.values()].sort()).join("option").attr("value", d => d);
  d3.select("#busca").on("change", function(){
    for(const [geo, nome] of ctx.nomes){
      if(nome.toLowerCase() === this.value.toLowerCase() && !estado.selecionados.includes(geo)) alternarMunicipio(geo);
    }
    this.value = "";
  });

  // Começa mostrando o último ano
  definir({ periodo: [semanas[ultima - 51].se, semanas[ultima].se], doenca: "dengue", metrica: "incidencia", selecionados: [], destaque: null, defasagem: 4 });

  d3.select("#carregando").remove();
}

// Texto com o período, os municípios e o total do recorte
async function atualizarFiltros(ctx, est){
  d3.select("#txt-periodo").text(est.periodo ? rotuloSE(est.periodo[0]) + " a " + rotuloSE(est.periodo[1]) : "série toda");

  const lista = d3.select("#txt-municipios").html(est.selecionados.length ? "" : "nenhum selecionado");
  est.selecionados.forEach(geo => {
    lista.append("span").style("color", corMunicipio(geo, est.selecionados)).text(ctx.nomes.get(geo) + " ");
    lista.append("a").attr("href", "#").attr("class", "remover").text("(remover) ")
      .on("click", ev => { ev.preventDefault(); alternarMunicipio(geo); });
  });

  const [r] = await consulta(ctx.conn, sqlResumo(est.doenca, est.periodo, est.selecionados));
  const onde = est.selecionados.length ? "nos municípios escolhidos" : "no estado";
  d3.select("#resumo").html(`<b>${numero(r.casos)}</b> casos de ${est.doenca} ${onde}, <b>${numero(r.incidencia, 1)}</b> por 100 mil hab. (${r.semanas} semanas)`);
}

main().catch(erro => {
  console.error(erro);
  d3.select("#carregando").html("<p>Erro ao carregar os dados. Abra a página por um servidor local (veja o README).</p>");
});
