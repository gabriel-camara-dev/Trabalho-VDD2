// Filtros compartilhados entre os gráficos
export const estado = {
  doenca: "dengue",
  metrica: "incidencia",
  periodo: null,
  selecionados: [],
  destaque: null,
  defasagem: 4
};

const funcoes = [];

export function ouvir(f){
  funcoes.push(f);
}

// Muda o estado e avisa os gráficos quais filtros mudaram
export function definir(novo){
  Object.assign(estado, novo);
  const mudou = Object.keys(novo);
  funcoes.forEach(f => f(estado, mudou));
}

// Coloca ou tira um município da comparação
export function alternarMunicipio(geo){
  let lista = estado.selecionados.slice();
  if(lista.includes(geo)){
    lista = lista.filter(g => g !== geo);
  } else {
    lista.push(geo);
    if(lista.length > 4) lista.shift();
  }
  definir({ selecionados: lista });
}
