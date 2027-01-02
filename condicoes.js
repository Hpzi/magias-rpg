// Desenha, em cada jogador, os visuais das condições e das paredes de folhas.
import { OBR, buildEffect, CONDICOES, pilhaDe, M_COND, M_PAREDE, M_OBJ, nomeDe } from "./comum.js?v=18";
import { desenho } from "./arte.js?v=18";
import { tocarEvento } from "./som.js?v=18";
import { AURAS } from "./shaders.js?v=18";
import { uniformes } from "./efeitos.js?v=18";

const ativos = new Map(); // "idDoItem|tipo" -> visual local
let tokens = [];
let fila = Promise.resolve();
const avisados = new Map();

function medidas(item, dpi) {
  if (item.type === "IMAGE") {
    return dpi * Math.max(item.image.width, item.image.height) / item.grid.dpi * Math.abs(item.scale.x);
  }
  return (item.width ?? dpi) * Math.abs(item.scale?.x ?? 1);
}

async function sincronizar(itens) {
  const dpi = await OBR.scene.grid.getDpi();
  const quer = new Map();
  const centro = (i) => i.type === "SHAPE" && i.shapeType === "RECTANGLE"
    ? { x: i.position.x + i.width / 2, y: i.position.y + i.height / 2 } : i.position;
  tokens = itens.filter((i) => Object.keys(i.metadata?.[M_COND] ?? {}).length);
  for (const i of itens) {
    const { x, y } = centro(i);
    if (i.metadata?.[M_PAREDE] !== undefined) {
      quer.set(`${i.id}|parede`, { item: i, arte: "parede", largura: 1.3, x, y, camada: "PROP" });
    }
    const obj = i.metadata?.[M_OBJ];
    if (obj && AURAS[obj.tipo] && obj.tipo !== "fruto") {
      quer.set(`${i.id}|aura`, { item: i, tipo: obj.tipo, lado: i.width, x, y, camada: "DRAWING" });
      if (obj.tipo === "tornado") [[1.15, 0, 55], [0.68, 60, 130]].forEach(([k, giro0, gira], n) =>
        quer.set(`${i.id}|vento${n}`, { item: i, arte: "redemoinho", largura: (i.width / dpi) * k, x, y, camada: "PROP", giro0, gira }));
    } else if (obj) {
      const largura = { espinhal: ((i.width ?? dpi) / dpi) * 1.08, raiz: 1.15, espinhos: (i.width ?? dpi) / dpi, arvore: 3.6, fruto: 0.75 }[obj.tipo];
      if (obj.tipo === "fruto") {
        quer.set(`${i.id}|aura`, { item: i, tipo: "fruto", lado: dpi, x, y, camada: "PROP" });
      }
      quer.set(`${i.id}|obj`, { item: i, arte: obj.tipo, largura, x, y: obj.tipo === "arvore" ? y + dpi * 0.7 : y,
        camada: obj.tipo === "espinhos" || obj.tipo === "espinhal" ? "DRAWING" : "PROP" });
    }
    const conds = Object.keys(i.metadata?.[M_COND] ?? {});
    if (!conds.length) continue;
    const lado = medidas(i, dpi);
    let meio = { x, y };
    if (i.layer === "CHARACTER") { // o centro do desenho, mesmo com âncora deslocada
      try { meio = (await OBR.scene.items.getItemBounds([i.id])).center; } catch {}
    }
    for (const c of conds) {
      const tipo = CONDICOES[c]?.pilha ? `${c}${pilhaDe(i, c)}` : c;
      if (AURAS[tipo]) quer.set(`${i.id}|${c}`, { item: i, tipo, lado, x: meio.x, y: meio.y });
    }
  }

  const apagar = [];
  const assina = (v) => `${v.arte ?? v.tipo}|${v.largura ?? v.lado}|${v.item.visible}`;
  for (const [k, v] of ativos) {
    const novo = quer.get(k);
    if (!novo || assina(novo) !== v.assinatura) { apagar.push(v.id); ativos.delete(k); }
  }
  if (apagar.length) await OBR.scene.local.deleteItems(apagar);

  const criar = [];
  const mover = new Map();
  for (const [k, v] of quer) {
    const tamanho = (v.lado ?? 0) * 1.9;
    const pos = v.arte ? { x: v.x, y: v.y } : { x: v.x - tamanho / 2, y: v.y - tamanho / 2 };
    const atual = ativos.get(k);
    if (atual) { mover.set(atual.id, pos); continue; }
    let item, coords = null;
    if (v.arte) {
      item = desenho(v.arte, v.largura);
      if (v.arte === "raiz") item.rotation([...v.item.id].reduce((n, c) => n + c.charCodeAt(0) * 37, 0) % 360);
    } else {
      coords = { u: dpi, ax: 0, ay: 0, bx: tamanho / 2 / dpi, by: tamanho / 2 / dpi, r: v.lado / 2 / dpi, q: 0 };
      item = buildEffect().effectType("STANDALONE").width(tamanho).height(tamanho)
        .sksl(AURAS[v.tipo]).uniforms(uniformes({ t: 0, ...coords }));
    }
    item = item.position(pos).attachedTo(v.item.id).disableAttachmentBehavior(["SCALE", "ROTATION"]).layer(v.camada ?? "ATTACHMENT")
      .disableHit(true).locked(true).visible(v.item.visible).build();
    criar.push(item);
    ativos.set(k, { id: item.id, coords, assinatura: assina(v), gira: v.gira, giro0: v.giro0 });
  }
  if (criar.length) await OBR.scene.local.addItems(criar);
  if (mover.size) {
    await OBR.scene.local.updateItems([...mover.keys()], (l) => {
      for (const i of l) i.position = mover.get(i.id);
    });
  }
  avisarNovidades(itens);
}

// Em vez de texto fixo no mapa: um aviso na hora em que a condição entra
let conhecidas = null;
function avisarNovidades(itens) {
  const agora = new Map();
  for (const i of itens) {
    for (const [c, desde] of Object.entries(i.metadata?.[M_COND] ?? {})) {
      const vezes = pilhaDe(i, c);
      agora.set(`${i.id}|${c}|${desde}`, `${nomeDe(i)}: ${CONDICOES[c]?.texto ?? c}${vezes > 1 ? ` ×${vezes}` : ""}`);
    }
  }
  if (conhecidas) {
    const novas = [...agora].filter(([k]) => !conhecidas.has(k)).map(([, v]) => v);
    if (novas.length) {
      OBR.notification.show(novas.join(" • "), "WARNING");
      tocarEvento("condicao");
    }
  }
  conhecidas = new Set(agora.keys());
}

const agendar = (itens) => { fila = fila.then(() => sincronizar(itens)).catch(console.error); };

async function animarAuras() {
  if ([...ativos.values()].some((v) => v.coords)) {
    const t = (Date.now() % 8000) / 1000;
    const porId = new Map([...ativos.values()].filter((v) => v.coords).map((v) => [v.id, v.coords]));
    await OBR.scene.local.updateItems([...porId.keys()], (l) => {
      for (const e of l) if (porId.has(e.id)) e.uniforms = uniformes({ t, ...porId.get(e.id) });
    }).catch(() => {});
  }
  const giram = new Map([...ativos.values()].filter((v) => v.gira).map((v) => [v.id, v]));
  if (giram.size) {
    const s = Date.now() / 1000;
    await OBR.scene.local.updateItems([...giram.keys()], (l) => {
      for (const i of l) { const v = giram.get(i.id); if (v) i.rotation = (v.giro0 + s * v.gira) % 360; }
    }).catch(() => {});
  }
  setTimeout(animarAuras, 50);
}

// Aviso repetido a cada 3 minutos
function lembrar() {
  const linhas = [];
  for (const tk of tokens) {
    for (const [c, desde] of Object.entries(tk.metadata[M_COND])) {
      const k = `${tk.id}|${c}|${desde}`;
      const vez = Math.floor((Date.now() - desde) / 180000);
      const antes = avisados.get(k);
      avisados.set(k, vez);
      if (antes !== undefined && vez > antes && CONDICOES[c]?.lembrete && tk.visible) {
        const l = CONDICOES[c].lembrete;
        linhas.push(`${nomeDe(tk)} ${typeof l === "function" ? l(tk) : l}`);
      }
    }
  }
  if (linhas.length) OBR.notification.show(linhas.join(" • "), "INFO");
}

export async function iniciarCondicoes() {
  let desligar = null;
  const ligar = async (pronta) => {
    desligar?.();
    desligar = null;
    ativos.clear();
    conhecidas = null;
    tokens = [];
    if (!pronta) return;
    desligar = OBR.scene.items.onChange(agendar);
    agendar(await OBR.scene.items.getItems());
  };
  OBR.scene.onReadyChange(ligar);
  await ligar(await OBR.scene.isReady());
  animarAuras();
  setInterval(lembrar, 1000);
}
