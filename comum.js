import OBR, { buildEffect, buildShape, buildLine, buildCurve, buildLabel, buildImage, buildText }
  from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
export { OBR, buildEffect, buildShape, buildLine, buildCurve, buildLabel, buildImage, buildText };

export const ID = "rpg.livro-de-magias";
export const M_COND = `${ID}/cond`;     // token: { chave: horário em que recebeu }
export const M_PAREDE = `${ID}/parede`; // parede de folhas: vida atual

// ============ FEITIÇOS (medidas em METROS; 1 bloco = 1,5 m) ============
// forma: alvo | area | cone | linha | proprio | parede
// raio: raio da área   largura: largura da linha   tiros: quantas vezes mirar
// pergunta: condição perguntada (Sim/Não)   aplica: condição aplicada direto
// soAlvo: a animação acontece só no destino   cria: deixa algo fixo no mapa
export const ELEMENTOS = [
  ["🔥 Fogo", [
    { id: "bolinha", custo: 10, nome: "Bolinha de Fogo", forma: "alvo", alcance: 9, raio: 1.5, ms: 2400 },
    { id: "fatuo", custo: 20, nome: "Fogo Fátuo", forma: "alvo", alcance: 9, raio: 0.75, tiros: 2, pergunta: "queimado", ms: 2000 },
    { id: "chamas", custo: 20, nome: "Lança-Chamas", forma: "cone", alcance: 6, angulo: 53, pergunta: "queimado", ms: 2000 },
  ]],
  ["💧 Água", [
    { id: "chicote", custo: 10, nome: "Chicote de Água", forma: "alvo", alcance: 12, raio: 0.75, tiros: 2, ms: 1700 },
    { id: "aguacura", custo: 20, emSi: true, nome: "Água Curativa", forma: "alvo", alcance: 6, raio: 0.75, ms: 2600 },
    { id: "explagua", custo: 30, nome: "Explosão Aquática", forma: "area", alcance: 6, raio: 1.5, ms: 2500 },
  ]],
  ["🌪️ Vento", [
    { id: "corte", custo: 10, nome: "Corte de Vento", forma: "alvo", alcance: 9, raio: 0.75, ms: 1300 },
    { id: "passos", custo: 20, emSi: true, nome: "Passos Ligeiros", forma: "alvo", alcance: 9, raio: 0.75, aplica: "veloz", ms: 2000 },
    { id: "multi", custo: 60, nome: "Múltiplos Cortes", forma: "alvo", alcance: 9, raio: 0.75, tiros: 5, escolha: true, ms: 1500 },
    { id: "massivo", custo: 60, nome: "Corte Massivo", forma: "alvo", alcance: 9, raio: 0.9, oculto: true, ms: 2200 },
  ]],
  ["🍃 Natureza", [
    { id: "folha", custo: 10, nome: "Folha Cortante", forma: "alvo", alcance: 9, raio: 0.75, ms: 1700 },
    { id: "parede", custo: 20, nome: "Parede de Folhas", forma: "parede", alcance: 9, raio: 0.75, vida: 40, ms: 1500 },
    { id: "rocha", custo: 20, nome: "Rocha Atordoante", forma: "area", alcance: 9, raio: 1.5, pergunta: "atordoado", ms: 2600 },
  ]],
  ["⚡ Elétrica", [
    { id: "descarga", custo: 20, nome: "Descarga Elétrica", forma: "alvo", alcance: 9, raio: 0.75, ms: 1200 },
    { id: "onda", custo: 20, nome: "Onda Paralisante", forma: "alvo", alcance: 6, raio: 0.75, pergunta: "paralisado", ms: 2000 },
    { id: "graoraio", custo: 40, nome: "Grande Raio", forma: "area", alcance: 9, raio: 1.5, ms: 2000 },
  ]],
  ["❄️ Gelo", [
    { id: "estaca", nome: "Estaca de Gelo", forma: "alvo", alcance: 9, raio: 0.75, ms: 1700 },
    { id: "nevoa", custo: 30, nome: "Névoa Congelante", forma: "proprio", raio: 3, pergunta: "congelado", ms: 3200 },
    { id: "raiogelo", custo: 30, nome: "Raio de Gelo", forma: "linha", alcance: 9, largura: 1.5, pergunta: "congelado", ms: 2200 },
  ]],
  ["⚙️ Metal", [
    { id: "garra", custo: 20, nome: "Garra de Ferro", forma: "proprio", raio: 0.75, aplica: "armado", ms: 1800 },
    { id: "pele", custo: 30, nome: "Pele de Ferro", forma: "proprio", raio: 0.75, aplica: "pele", ms: 1800 },
    { id: "correntes", custo: 40, nome: "Correntes de Aço", forma: "alvo", alcance: 6, raio: 0.75, pergunta: "acorrentado", ms: 2200 },
  ]],
  ["✨ Luz", [
    { id: "feixe", nome: "Feixe de Luz", forma: "linha", alcance: 9, largura: 0.75, ms: 1300 },
    { id: "luzcura", custo: 20, emSi: true, nome: "Luz Curativa", forma: "alvo", alcance: 9, raio: 0.75, ms: 2400 },
    { id: "canhao", custo: 40, nome: "Canhão de Luz", forma: "linha", alcance: 9, largura: 3, ms: 2600 },
  ]],
  ["🌑 Escuridão", [
    { id: "bolasombra", nome: "Bola das Sombras", forma: "alvo", alcance: 9, raio: 1, ms: 2000 },
    { id: "absorcao", custo: 30, nome: "Absorção de Sombras", forma: "proprio", raio: 0.75, aplica: "sombra", ms: 2000 },
    { id: "soco", custo: 40, nome: "Soco das Sombras", forma: "area", alcance: 9, raio: 1.5, ms: 2400 },
  ]],
  ["☠️ Veneno", [
    { id: "acido", custo: 10, nome: "Jato de Ácido", forma: "alvo", alcance: 9, raio: 0.75, ms: 2000 },
    { id: "gosma", custo: 20, nome: "Lança de Gosma", forma: "alvo", alcance: 9, raio: 0.75, pergunta: "envenenado", ms: 1900 },
    { id: "ondaveneno", custo: 30, nome: "Onda Venenosa", forma: "linha", alcance: 9, largura: 4.5, pergunta: "envenenado", empurra: true, ms: 2400 },
  ]],
  ["💚 Vida", [
    { id: "circulo", custo: 20, nome: "Círculo Curativo", forma: "proprio", raio: 1.5, ms: 2600, },
    { id: "grandecura", custo: 40, emSi: true, nome: "Grande Cura", forma: "alvo", alcance: 6, raio: 0.9, ms: 3200, palavras: ["cura", "vida", "restaurar", "vigor"] },
    { id: "purificar", custo: 30, emSi: true, nome: "Purificação", forma: "alvo", alcance: 9, raio: 0.75, ms: 2000, palavras: ["pureza"], purifica: true },
  ]],
  ["🥀 Plantas Sombrias", [
    { id: "raizes", nome: "Ataque de Raízes", forma: "alvo", alcance: 12, raio: 0.75, quantos: 3, soAlvo: true, cria: "raizes", ms: 2200 },
    { id: "girassol", nome: "Raio Solar", forma: "linha", alcance: 12, largura: 4.5, ms: 3200 },
    { id: "espinhos", nome: "Campo de Espinhos", forma: "area", alcance: 18, raio: 6, soAlvo: true, cria: "espinhos", ms: 2400 },
    { id: "fruto", nome: "Fruto da Vida", forma: "alvo", alcance: 9, raio: 0.75, emSi: true, soAlvo: true, aplica: "natureza",
      aviso: "curou 200 de Vida", ms: 3600 },
    { id: "excalibur", nome: "Excalibur, Mate a Todos", forma: "linha", alcance: 18, largura: 4.5, aplica: "corrupcao",
      aplicaTodos: true, pedeNivel: true, ms: 3400 },
    { id: "slash", nome: "Excalibur Slash", forma: "linha", alcance: 12, largura: 3, ms: 1800 },
    { id: "arvoremae", nome: "Conjurar Árvore Mãe", forma: "arvore", alcance: 60, raio: 1.5, soAlvo: true, cria: "arvore", ms: 2600 },
  ]],
  ["🌹 Lumine: Rosa", [
    { id: "libertador", nome: "Corte Libertador", forma: "cone", alcance: 2.25, angulo: 110, rotulo: "3 blocos à frente", ms: 1500 },
    { id: "trovejante", nome: "Impacto Trovejante", forma: "alvo", alcance: 7.5, raio: 0.75, custo: 20, ms: 2200 },
    { id: "dilacerante", nome: "Espada Dilacerante", forma: "alvo", alcance: 2.2, raio: 0.6, rotulo: "adjacente", custo: 40, aplica: "sangramento", ms: 2000 },
  ]],
  ["🌊 Lumine: Mar Sereno", [
    { id: "revitalizante", nome: "Corte Revitalizante", forma: "alvo", alcance: 2.2, raio: 0.6, rotulo: "adjacente", custo: 10, ms: 1500 },
    { id: "afiar", nome: "Afiar Companheiro", forma: "alvo", alcance: 9, raio: 0.75, emSi: true, soAlvo: true, custo: 30, aplica: "afiado", ms: 1800 },
    { id: "dispersar", nome: "Dispersar Lâmina", forma: "alvo", alcance: 9, raio: 0.75, emSi: true, tiros: 5, parcial: true, custo: 40, aplica: "lamina", aplicaTodos: true, ms: 2000 },
  ]],
  ["🕯️ Lumine: Esperança", [
    { id: "lute", nome: "Não Desista e Lute", forma: "alvo", alcance: 2.2, raio: 0.6, rotulo: "adjacente", ms: 1600 },
    { id: "estrela", nome: "Como uma Estrela, Brilhe Até o Fim", forma: "proprio", raio: 0.75, custo: 30, aplica: "estrela", ms: 2600 },
    { id: "congelar", nome: "Congelar Esperança", forma: "proprio", raio: 0.75, custo: 30, aplica: "esperanca", ms: 2200 },
  ]],
  ["🌳 Natureza Selvagem", [
    { id: "perfumada", nome: "Espada Perfumada", forma: "cone", alcance: 2.25, angulo: 110, rotulo: "3 blocos à frente", pergunta: "atordoado", ms: 2000 },
    { id: "escudofolhas", nome: "Escudo de Folhas", forma: "proprio", raio: 0.75, custo: 20, ms: 2000 },
    { id: "campoespinhos", nome: "Campo de Espinhos Selvagens", forma: "proprio", raio: 4.5, custo: 30, cria: "espinhal", ms: 2200 },
    { id: "cipo", nome: "Chicote de Cipó", forma: "cone", alcance: 6, angulo: 53, custo: 20, ms: 1900 },
    { id: "crisantemos", nome: "Cura dos Crisântemos Brancos", forma: "proprio", raio: 4.5, custo: 50, aliados: true, ms: 3200 },
  ]],
  ["🐚 Maresia", [
    { id: "laminabolhas", nome: "Lâmina de Bolhas", forma: "proprio", raio: 1.5, rotulo: "blocos em volta", aplica: "molhado", aplicaTodos: true, ms: 1900 },
    { id: "bencao", nome: "Benção do Mar", forma: "proprio", raio: 4.5, custo: 30, aliados: true, renova: true, ms: 2600 },
    { id: "protetora", nome: "Bolha Protetora", forma: "alvo", alcance: 6, raio: 0.75, emSi: true, soAlvo: true, custo: 20, ms: 2000 },
    { id: "chuvalaminas", nome: "Chuva de Lâminas", forma: "area", alcance: 9, raio: 2.25, soAlvo: true, custo: 30, cria: "chuva", ms: 2200 },
    { id: "bolhacura", nome: "Bolha Curativa", forma: "alvo", alcance: 6, raio: 0.75, emSi: true, custo: 20, tiros: 2, parcial: true,
      opcoes: [["🫧 Um aliado (Magia × 2)", "bolhacura1"], ["🫧🫧 Dois aliados (Magia em cada)", "bolhacura"]], ms: 2200 },
    { id: "bolhacura1", de: "bolhacura", oculto: true, nome: "Bolha Curativa", forma: "alvo", alcance: 6, raio: 0.75, emSi: true, custo: 20, ms: 2200 },
  ]],
  ["☁️ Céu", [
    { id: "ventos", nome: "Ventos do Horizonte", forma: "alvo", alcance: 9, raio: 0.75, emSi: true, tiros: 3, parcial: true, aplica: "rosa", aplicaTodos: true,
      opcoes: [["🧭 Rosa dos Ventos em até 3 aliados", "ventos"], ["🌬️ Vento etéreo (atacar)", "ventoetereo"]], ms: 2000 },
    { id: "ventoetereo", de: "ventos", oculto: true, nome: "Vento Etéreo", forma: "alvo", alcance: 9, raio: 0.75, ms: 1500 },
    { id: "brisa", nome: "Brisa Fortificante", forma: "proprio", raio: 4.5, custo: 20, aliados: true, aplica: "brisa", ms: 2400 },
    { id: "torpedo", nome: "Passagem Torpedo", forma: "linha", alcance: 18, largura: 1.5, move: true, ms: 1700 },
    { id: "tornado", nome: "Tornado Sufocante", forma: "area", alcance: 9, raio: 2.25, soAlvo: true, custo: 50, cria: "tornado", ms: 2200 },
  ]],
  ["⛰️ Montanhas", [
    { id: "esmagar", nome: "Esmagar", forma: "alvo", alcance: 2.2, raio: 0.6, rotulo: "adjacente", ms: 1600 },
    { id: "terremoto", nome: "Terremoto", forma: "proprio", raio: 6, custo: 40, ms: 2600 },
    { id: "montanha", nome: "Descendo a Montanha", forma: "proprio", raio: 4.5, custo: 60, pergunta: "alquebrado", ms: 2800 },
  ]],
  ["🌘 Lua de Sangue", [
    { id: "devorar", nome: "Devorar", forma: "alvo", alcance: 2.2, raio: 0.6, rotulo: "adjacente", ms: 1800 },
    { id: "carmesim", nome: "Explodir em Carmesim", forma: "area", alcance: 6, raio: 1.5, custoHP: 80, ms: 2400 },
    { id: "purosangue", nome: "Puro Sangue", forma: "alvo", alcance: 6, raio: 0.75, emSi: true, soAlvo: true, custoHP: 40, purifica: true, ms: 2000 },
    { id: "luanova", nome: "Lua Nova Ensanguentada", forma: "area", alcance: 9, raio: 4.5, soAlvo: true, cria: "lua",
      opcoes: [["🌕 Criar a lua", "luanova"], ["💥 Arremessar e explodir a lua", "luaexplode"]], ms: 2200 },
    { id: "luaexplode", de: "luanova", oculto: true, nome: "Explodir a Lua", forma: "alvo", alcance: 12, raio: 0.75, daLua: true, ms: 2600 },
  ]],
  ["🏹 Arquearia do Jony", [
    { id: "flechaacido", nome: "Flecha de Ácido", forma: "alvo", alcance: 18, raio: 0.75, pergunta: "envenenado", ms: 1700 },
    { id: "flechasombra", nome: "Flecha de Escuridão", forma: "alvo", alcance: 18, raio: 0.75, pergunta: "cego", ms: 1700 },
    { id: "flechaluz", nome: "Flecha de Luz", forma: "alvo", alcance: 18, raio: 0.75, pergunta: "ofuscado", ms: 1700 },
    { id: "flechavento", nome: "Flecha de Vento", forma: "area", alcance: 18, raio: 2.25, ms: 2000 },
    { id: "flechaagua", nome: "Flecha de Água", forma: "alvo", alcance: 18, raio: 0.75, emSi: true, ms: 1900 },
    { id: "flechanatureza", nome: "Flecha da Natureza", forma: "alvo", alcance: 18, raio: 0.9, ms: 4200 },
  ]],
];
export const FEITICOS = Object.fromEntries(ELEMENTOS.flatMap(([, l]) => l).map((f) => [f.id, f]));

export const M_OBJ = `${ID}/objeto`;   // { tipo, grupo, ... } coisas fixas no mapa
export const M_GRIM = `${ID}/grimorio`; // token: { dono, nomeDono, magias: [ids] }
export const M_NIVEL = `${ID}/nivel`;   // nível de quem causou a corrupção

export const CONDICOES = {
  natureza:  { texto: "🌿 Amado pela Natureza", lembrete: "amado pela natureza: atributos aumentaram em +20" },
  corrupcao: { texto: "🩸 Corrupção", lembrete: (t) => {
    const n = t.metadata[M_NIVEL];
    return `sofre Corrupção: atributos reduzidos em ${n ? Math.floor(n / 2) : "½ do nível do conjurador"}`;
  } },
  queimado:    { texto: "🔥 Queimado", pergunta: "está queimando?" },
  atordoado:   { texto: "💫 Atordoado", pergunta: "está atordoado?" },
  paralisado:  { texto: "⚡ Paralisado", pergunta: "está paralisado?", lembrete: "está PARALISADO" },
  congelado:   { texto: "❄️ Congelado", pergunta: "está congelado?", lembrete: "está CONGELADO" },
  envenenado:  { texto: "☠️ Envenenado (baixo)", pergunta: "está envenenado?" },
  acorrentado: { texto: "⛓️ Acorrentado", pergunta: "foi acorrentado?", lembrete: "está acorrentado: sempre o ÚLTIMO na iniciativa" },
  veloz:       { texto: "💨 Velocidade +20", lembrete: "aumentou a velocidade em +20" },
  armado:      { texto: "🗡️ Armado" },
  pele:        { texto: "🛡️ Pele de Ferro", lembrete: "está com a defesa aumentada em +50" },
  molhado:     { texto: "💧 Molhado" },
  sangramento: { texto: "🩸 Sangramento", lembrete: "está sangrando: reduza o HP na ficha" },
  estrela:     { texto: "🌟 Estrela do Amanhã", lembrete: "Estrela do Amanhã: defesa e dano +15, velocidade e magia +10" },
  esperanca:   { texto: "🧊 Esperança Congelada", lembrete: "Esperança Congelada: dano das magias +10" },
  afiado:      { texto: "🔪 Afiado", lembrete: "está afiado: acerto +2 e dano +15" },
  rosa:        { texto: "🧭 Rosa dos Ventos", lembrete: "Rosa dos Ventos: acerto +1 e dano +10" },
  brisa:       { texto: "🍃 Brisa Fortificante", lembrete: "Brisa Fortificante: magia e defesa +10" },
  lamina:      { texto: "🗡️ Lâmina Dispersa", lembrete: "Lâmina Dispersa: defesa +20" },
  alquebrado:  { texto: "🪨 Alquebrado", pergunta: "ficou alquebrado?", lembrete: "está Alquebrado: acerto -1 e dano de magia -20" },
  cego:        { texto: "🕶️ Cegueira", pergunta: "ficou cego?", lembrete: "está CEGO" },
  ofuscado:    { texto: "🔆 Ofuscado", pergunta: "foi ofuscado?", pilha: 3,
    lembrete: (t) => `está ofuscado: acerto -${t.metadata[M_PILHA]?.ofuscado ?? 1}` },
  sombra:      { texto: "🌑 Manto de Sombras", lembrete: "recebeu vida temporária igual à Magia" },
};

// Bonecos deste jogador: o dono escolhido pelo mestre ou, sem escolha, o dono do item no Owlbear
export const ehMeu = (token, eu) => {
  if (!token || !eu) return false;

  // A propriedade do personagem pode ter sido definida pelo grimório OU pela ficha.
  // As duas telas precisam reconhecer o mesmo jogador, inclusive quando a ficha
  // ainda não foi criada/vinculada.
  const grimorio = token.metadata?.[M_GRIM];
  const ficha = token.metadata?.[`${ID}/ficha`];

  // Ficha de jogador pode estar armazenada na sala e referenciada pelo token.
  // Nesse caso o dono também é espelhado em M_GRIM pelo fluxo normal, mas
  // mantemos o fallback para fichas antigas e dados parcialmente migrados.
  const donoFicha = ficha && !ficha.ref ? ficha.dono : "";
  const dono = grimorio?.dono || donoFicha;

  if (dono) return dono === eu;
  return token.createdUserId === eu;
};
export const temMagia = (token, id) => {
  const m = token.metadata?.[M_GRIM]?.magias ?? [];
  return m.includes(FEITICOS[id]?.de ?? (id === "massivo" ? "multi" : id));
};

export const nomeDe = (t) => t.text?.plainText || t.name || "Alvo";

export const M_PILHA = `${ID}/pilha`;   // token: { condição: quantas vezes acumulou }
export const pilhaDe = (t, chave) => (chave in (t.metadata?.[M_COND] ?? {}) ? t.metadata[M_PILHA]?.[chave] ?? 1 : 0);

export async function aplicarCondicao(tokenId, chave) {
  await OBR.scene.items.updateItems([tokenId], (itens) => {
    for (const i of itens) {
      const max = CONDICOES[chave]?.pilha;
      if (max) i.metadata[M_PILHA] = { ...(i.metadata[M_PILHA] ?? {}), [chave]: Math.min(max, pilhaDe(i, chave) + 1) };
      i.metadata[M_COND] = { ...(i.metadata[M_COND] ?? {}), [chave]: Date.now() };
    }
  });
}

export async function removerCondicoes(tokenIds, chave) {
  await OBR.scene.items.updateItems(tokenIds, (itens) => {
    for (const i of itens) {
      const c = { ...(i.metadata[M_COND] ?? {}) };
      if (chave) delete c[chave]; else for (const k of Object.keys(c)) delete c[k];
      i.metadata[M_COND] = c;
      const p = { ...(i.metadata[M_PILHA] ?? {}) };
      for (const k of Object.keys(p)) if (!(k in c)) delete p[k];
      i.metadata[M_PILHA] = p;
    }
  });
}
