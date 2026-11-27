import * as duckdb from "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm";

/** Inicia o DuckDB no navegador, igual ao Trabalho 1. */
export async function iniciarDuckDB(){
  const bundles = duckdb.getJsDelivrBundles();
  const bundle = await duckdb.selectBundle(bundles);
  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" })
  );
  const worker = new Worker(workerUrl);
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  return db;
}

/** Baixa o arquivo da pasta data, descompacta se for gzip e registra no DuckDB. */
export async function carregarArquivo(db, arquivo){
  const resposta = await fetch("data/" + arquivo);
  let bytes = new Uint8Array(await resposta.arrayBuffer());

  if(bytes[0] === 0x1f && bytes[1] === 0x8b){
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }

  const nome = arquivo.replace(".gz", "");
  await db.registerFileBuffer(nome, bytes);
  return nome;
}

/** Roda uma consulta e devolve um array de objetos. */
export async function consulta(conn, sql){
  const resultado = await conn.query(sql);
  return resultado.toArray().map(linha => {
    const obj = linha.toJSON();
    for(const k in obj){
      if(typeof obj[k] === "bigint") obj[k] = Number(obj[k]);
    }
    return obj;
  });
}
