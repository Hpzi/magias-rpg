import { OBR, buildEffect, FEITICOS } from "./comum.js?v=18";
import { desenho } from "./arte.js?v=18";
import { coreografia } from "./coreografia.js?v=18";
import { tocarMagia } from "./som.js?v=18";
import { EFEITOS } from "./shaders.js?v=18";

export const uniformes = (v) => Object.entries(v).map(([name, value]) => ({ name, value }));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Retângulo que cobre o efeito e as coordenadas de origem/destino dentro dele (em blocos).
export function enquadrar({ de, para, raio, dpi }) {
  const folga = Math.max(raio * 1.7, dpi * 2.2);
  const ceu = dpi * 4.5; // espaço acima para raio, rocha e colunas de luz
  const x = Math.min(de.x, para.x) - folga;
  const y = Math.min(de.y, para.y - ceu + folga) - folga;
  return {
    position: { x, y },
    width: Math.max(de.x, para.x) + folga - x,
    height: Math.max(de.y, para.y) + folga - y,
    coords: { u: dpi, ax: (de.x - x) / dpi, ay: (de.y - y) / dpi,
      bx: (para.x - x) / dpi, by: (para.y - y) / dpi, r: raio / dpi },
  };
}

// Desenhos que aparecem durante a conjuração (posições em blocos a partir do alvo)
function montar(chave, de, para, dpi, raio) {
  const pecas = [];
  const por = (nome, largura, x, y, ini = 0, fim = 1.2, { sobe = 0, dura = 0.25, camada = "ATTACHMENT" } = {}) =>
    pecas.push({ x, y, ini, fim, dura, sobe: sobe * dpi, item: desenho(nome, largura).position({ x, y })
      .layer(camada).disableHit(true).locked(true).visible(false).build() });
  const em = (dx, dy) => [para.x + dx * dpi, para.y + dy * dpi];
  const f = FEITICOS[chave];
  if (chave === "girassol") {
    const len = Math.hypot(para.x - de.x, para.y - de.y) || 1;
    // ao lado do conjurador, no mesmo ponto de onde o shader solta o feixe
    por("girassol", 2.1, de.x + ((para.y - de.y) / len) * 1.4 * dpi, de.y - ((para.x - de.x) / len) * 1.4 * dpi, 0, 0.98, { dura: 0.3 });
  }
  if (chave === "fruto") por("fruteira", 2.6, ...em(1.25, 0.8), 0, 0.92);
  if (chave === "arvoremae") por("arvore", 3.6, ...em(0, 0.7), 0.15, 1.2, { dura: 0.55 });
  if (chave === "raizes") {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI;
      por("raiz", 1.15, ...em(Math.cos(a), Math.sin(a)), 0.12 + (i % 3) * 0.07, 1.04);
      pecas.at(-1).item.rotation = i * 77; // graus
    }
  }
  if (chave === "espinhos") por("espinhos", (raio * 2) / dpi, para.x, para.y, 0.05, 1.2, { dura: 0.65, camada: "DRAWING" });
  (f.palavras ?? []).forEach((nome, i, l) => {
    const lado = l.length > 1 ? (i % 2 ? 0.6 : -0.6) : 0;
    por(nome, 1.5, ...em(lado, -0.4 - (i % 3) * 0.35), 0.25 + (i / l.length) * 0.35, 0.95, { sobe: 1.1 });
  });
  return pecas;
}

const CHAO = ["crisantemos", "campoespinhos"]; // brilho por cima, já que a arte fica no chão

export async function animar({ chave, de, para, raio, dpi, angulo }) {
  const f = FEITICOS[chave];
  const q = enquadrar({ de: f.soAlvo ? para : de, para, raio, dpi });
  const fixos = { ...q.coords, q: ((angulo ?? 0) * Math.PI) / 360 };
  const efeito = buildEffect().effectType("STANDALONE").width(q.width).height(q.height)
    .position(q.position).sksl(EFEITOS[chave]).uniforms(uniformes({ t: 0, ...fixos }))
    .layer("ATTACHMENT").zIndex(CHAO.includes(chave) ? 3 : 1).disableHit(true).locked(true).build();
  const pecas = [...montar(chave, de, para, dpi, raio), ...coreografia(chave, de, para, dpi, raio)];
  const ids = [efeito.id, ...pecas.map((p) => p.item.id)];
  await OBR.scene.local.addItems([efeito, ...pecas.map((p) => p.item)]);
  tocarMagia(chave, f.ms);
  try {
    const inicio = Date.now();
    let t = 0;
    while (t < 1) {
      t = Math.min(1, (Date.now() - inicio) / f.ms);
      await OBR.scene.local.updateItems(ids, (itens) => {
        for (const item of itens) {
          if (item.id === efeito.id) { item.uniforms = uniformes({ t, ...fixos }); continue; }
          const p = pecas.find((w) => w.item.id === item.id);
          if (p.pose) {
            const { x, y, escala, escalaY = escala, giro = 0 } = p.pose(t);
            item.visible = escala > 0.02;
            item.position = { x, y };
            item.rotation = giro;
            item.scale = item.visible ? { x: escala, y: escalaY } : { x: 0.02, y: 0.02 };
            continue;
          }
          // cresce, fica e some
          const entra = Math.min(1, Math.max(0, (t - p.ini) / p.dura));
          const sai = Math.min(1, Math.max(0, (p.fim - t) / 0.12));
          const escala = (entra * (2 - entra) + Math.sin(entra * Math.PI) * 0.08) * sai;
          item.visible = escala > 0.02;
          item.scale = { x: Math.max(escala, 0.02), y: Math.max(escala, 0.02) };
          item.position = { x: p.x, y: p.y - Math.max(0, t - p.ini) * p.sobe };
        }
      });
      await espera(30);
    }
  } finally {
    await OBR.scene.local.deleteItems(ids);
  }
}
