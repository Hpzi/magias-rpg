// Fichas: dados, onde ficam salvas e as contas.
import { OBR, ID, M_COND, M_NIVEL, M_GRIM, pilhaDe } from "./comum.js?v=18";

export const M_FICHA = `${ID}/ficha`;          // token: a própria ficha (NPC) ou { ref } (ficha de jogador)
export const SALA = `${ID}/fichas/`;           // sala: uma chave por ficha de jogador

// Bônus que cada condição dá. dano/danoMagia entram no dano total das magias.
export const EFEITOS_COND = {
  natureza:  { forca: 20, magia: 20, velocidade: 20, defesa: 20 },
  veloz:     { velocidade: 20 },
  pele:      { defesa: 50 },
  estrela:   { defesa: 15, dano: 15, velocidade: 10, magia: 10 },
  esperanca: { danoMagia: 10 },
  afiado:    { acerto: 2, dano: 15 },
  rosa:      { acerto: 1, dano: 10 },
  brisa:     { magia: 10, defesa: 10 },
  lamina:    { defesa: 20 },
  alquebrado:{ acerto: -1, danoMagia: -20 },
  ofuscado:  { acerto: -1 }, // multiplica pelas vezes acumuladas
};

export const nova = (nome) => ({ nome, dono: "", nomeDono: "", forca: 0, magia: 0, velocidade: 0, defesa: 0,
  hp: 10, anima: 10, vida: null, animaAtual: null, temp: 0,
  bonus: { forca: 0, magia: 0, velocidade: 0, defesa: 0 }, ocultar: false });

export function calcular(f, token) {
  const soma = { forca: 0, magia: 0, velocidade: 0, defesa: 0, acerto: 0, dano: 0, danoMagia: 0 };
  let corrupcao = 0;
  for (const c of Object.keys(token?.metadata?.[M_COND] ?? {})) {
    let e = EFEITOS_COND[c];
    if (c === "corrupcao") {
      const n = Math.floor((token.metadata[M_NIVEL] ?? 0) / 2);
      e = { forca: -n, magia: -n, velocidade: -n, defesa: -n };
      corrupcao = n;
    }
    const vezes = c === "ofuscado" ? pilhaDe(token, c) : 1;
    for (const [k, v] of Object.entries(e ?? {})) soma[k] += v * vezes;
  }
  const b = f.bonus ?? {};
  const total = (k, base) => Math.max(0, base + (b[k] ?? 0) + soma[k]);
  const maxVida = f.hp * 10, maxAnima = f.anima * 10;
  return {
    forca: total("forca", f.forca * 2), magia: total("magia", f.magia * 2),
    velocidade: total("velocidade", f.velocidade), defesa: total("defesa", f.defesa),
    corrupcao, acerto: soma.acerto, dano: soma.dano, danoMagia: soma.dano + soma.danoMagia,
    maxVida, maxAnima,
    vida: Math.min(f.vida ?? maxVida, maxVida), animaAtual: Math.min(f.animaAtual ?? maxAnima, maxAnima),
  };
}

// dano: tira primeiro da vida temporária, depois do HP
export function ferir(f, token, valor) {
  const c = calcular(f, token);
  const noEscudo = Math.min(f.temp, valor);
  f.temp -= noEscudo;
  f.vida = Math.max(0, c.vida - (valor - noEscudo));
}

export function ler(token, sala) {
  const m = token?.metadata?.[M_FICHA];
  if (!m) return null;
  return m.ref ? sala[SALA + m.ref] ?? null : m;
}

// Ficha com dono fica na sala (vale em qualquer cena); sem dono fica no próprio boneco
export async function salvar(tokenId, f) {
  const [token] = await OBR.scene.items.getItems([tokenId]);
  if (!token) return;
  const antes = token.metadata[M_FICHA];
  if (f.dono) {
    const ref = antes?.ref ?? Math.random().toString(36).slice(2, 10);
    await OBR.room.setMetadata({ [SALA + ref]: f });
    if (antes?.ref !== ref) await OBR.scene.items.updateItems([tokenId], (l) => { for (const t of l) t.metadata[M_FICHA] = { ref }; });
  } else {
    await OBR.scene.items.updateItems([tokenId], (l) => { for (const t of l) t.metadata[M_FICHA] = f; });
    if (antes?.ref) await OBR.room.setMetadata({ [SALA + antes.ref]: undefined });
  }
}

export async function vincular(tokenId, ref) {
  await OBR.scene.items.updateItems([tokenId], (l) => { for (const t of l) t.metadata[M_FICHA] = { ref }; });
}

export async function apagar(tokenId) {
  const [token] = await OBR.scene.items.getItems([tokenId]);
  const m = token?.metadata[M_FICHA];
  await OBR.scene.items.updateItems([tokenId], (l) => { for (const t of l) delete t.metadata[M_FICHA]; });
  if (m?.ref) await OBR.room.setMetadata({ [SALA + m.ref]: undefined });
}

// o dono escolhido na ficha é o mesmo do grimório
export async function donoNoGrimorio(tokenId, dono, nomeDono) {
  await OBR.scene.items.updateItems([tokenId], (l) => {
    for (const t of l) t.metadata[M_GRIM] = { magias: [], ...t.metadata[M_GRIM], dono, nomeDono };
  });
}
