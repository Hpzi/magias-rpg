// Fórmulas de dano e cura. "magia" e "forca" são os valores verdadeiros da ficha.
//  fixo: valor fixo   m: vezes a Magia   mais: soma no fim   ignora: não desconta a Defesa
//  meia: pergunta se o alvo falhou; se não falhou, o dano cai pela metade (antes da Defesa)
export const FORMULAS = {
  bolinha:    { fixo: 30, ignora: true },
  chamas:     { m: 2, meia: true },
  chicote:    { fixo: 15, ignora: true },
  aguacura:   { m: 1, cura: true },
  explagua:   { m: 2, meia: true },
  corte:      { fixo: 30, ignora: true },
  multi:      { fixo: 20, ignora: true },
  massivo:    { fixo: 100, ignora: true },
  folha:      { fixo: 30, ignora: true },
  rocha:      { m: 2, meia: true },
  descarga:   { m: 1, mais: 20 },
  graoraio:   { m: 2, mais: 20, meia: true },
  estaca:     { m: 1 },
  raiogelo:   { m: 1 },
  correntes:  { maior: true },
  feixe:      { m: 1 },
  luzcura:    { m: 1, mais: 30, cura: true },
  canhao:     { m: 2, meia: true },
  bolasombra: { m: 1 },
  soco:       { m: 2, meia: true },
  acido:      { fixo: 30, ignora: true },
  gosma:      { m: 1, mais: 10 },
  ondaveneno: { m: 0.5, ignora: true },
  circulo:    { m: 1, cura: true },
  grandecura: { m: 3, cura: true },
  fruto:      { fixo: 200, cura: true },
  absorcao:   { m: 1, temp: true },
  // Plantas Sombrias
  raizes:     { m: 1, mais: 2 },
  girassol:   { m: 2, meia: true },
  slash:      { f: 1, mais: 20 },
  excalibur:  { m: 1, f: 0.5, mais: 20, meia: true },
  // Arsenal de Lumine
  libertador: { f: 1 },
  trovejante: { f: 1, mais: 10 },
  dilacerante:{ f: 2 },
  revitalizante: { f: 0.5, cura: true },
  lute:       { f: 0.5, ignora: true },
  // Biomas
  perfumada:  { fixo: 20, ignora: true },
  escudofolhas: { f: 1, temp: true },
  cipo:       { f: 1, mais: 10, meia: true },
  crisantemos:{ fixo: 100, cura: true },
  laminabolhas: { f: 1, mais: -20 },
  protetora:  { m: 1, temp: true },
  bolhacura:  { m: 1, cura: true },
  bolhacura1: { m: 2, cura: true },
  ventoetereo:{ m: 1 },
  torpedo:    { m: 1, mais: 10 },
  esmagar:    { f: 1 },
  terremoto:  { f: 1, mais: 20, meia: true },
  montanha:   { f: 2, meia: true },
  devorar:    { f: 1, mais: -20, rouba: 1 },
  carmesim:   { f: 2, meia: true, empurra: 2 },
  luaexplode: { manual: true },
  // Arquearia do Jony
  flechaacido:    { f: 1 },
  flechasombra:   { f: 1 },
  flechaluz:      { f: 1 },
  flechavento:    { f: 0.5 },
  flechaagua:     { f: 0.5, cura: true },
  flechanatureza: { f: 3 },
};

// atacante: valores calculados do conjurador; defesa: Defesa do alvo (null = sem ficha)
export function resultado(chave, atacante, falhou, defesa, valor = 0, critico = false) {
  const r = FORMULAS[chave];
  const usaForca = r.maior && atacante.forca > atacante.magia;
  const usaMagia = r.m || (r.maior && !usaForca); // bônus de magia se a fórmula usa Magia
  let v = r.manual ? valor : r.maior ? Math.max(atacante.magia, atacante.forca)
    : (r.fixo ?? 0) + Math.floor((r.m ?? 0) * atacante.magia) + Math.floor((r.f ?? 0) * atacante.forca) + (r.mais ?? 0);
  // magias de valor fixo não usam atributos: a Corrupção é descontada direto do resultado
  if (!r.manual && !r.m && !r.f && !r.maior) v -= atacante.corrupcao ?? 0;
  if (r.cura || r.temp) return Math.max(0, v);
  if (!r.manual) v += usaMagia ? atacante.danoMagia : atacante.dano; // bônus das condições
  if (r.meia && !falhou) v = Math.floor(v / 2);
  if (critico) v = Math.max(0, v) * 2; // 20 natural: dobra antes da Defesa
  if (!r.ignora && defesa !== null) v -= defesa;
  return Math.max(0, v);
}
export const precisaFicha = (chave) => !!(FORMULAS[chave].m || FORMULAS[chave].f || FORMULAS[chave].maior);

export const temCritico = (chave) => !!FORMULAS[chave] && !FORMULAS[chave].cura && !FORMULAS[chave].temp;
