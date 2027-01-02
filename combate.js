// O aparelho do mestre faz as contas e grava nas fichas; todos veem o número subir.
import { OBR, ID, FEITICOS, buildText, nomeDe } from "./comum.js?v=18";
import * as F from "./ficha.js?v=18";
import { FORMULAS, resultado, precisaFicha } from "./regras.js?v=18";

let fila = Promise.resolve();

async function resolver({ chave, quem, alvos, valor, critico }) {
  if ((await OBR.player.getRole()) !== "GM" || !FORMULAS[chave]) return;
  const cura = FORMULAS[chave].cura;
  const [conjurador] = quem ? await OBR.scene.items.getItems([quem]) : [];
  let f = conjurador && F.ler(conjurador, await OBR.room.getMetadata());
  if (!f && precisaFicha(chave)) {
    return void OBR.notification.show(`${FEITICOS[chave].nome}: o conjurador não tem ficha, calcule à mão`, "WARNING");
  }
  const atacante = F.calcular(f || F.nova(""), conjurador);
  const linhas = [];
  let roubado = 0;
  for (const { id, falhou } of alvos) {
    const [token] = await OBR.scene.items.getItems([id]);
    if (!token) continue;
    const alvo = F.ler(token, await OBR.room.getMetadata());
    const c = alvo && F.calcular(alvo, token);
    const v = resultado(chave, atacante, falhou, c ? c.defesa : null, valor, critico);
    if (alvo) {
      const novo = structuredClone(alvo);
      if (cura) novo.vida = Math.min(c.maxVida, c.vida + v);
      else if (FORMULAS[chave].temp) novo.temp = Math.max(novo.temp, v); // não soma: fica o maior
      else F.ferir(novo, token, v);
      await F.salvar(id, novo);
    }
    const ganho = cura || FORMULAS[chave].temp;
    const texto = `${ganho ? "+" : "-"}${v}${FORMULAS[chave].temp ? " 🛡" : ""}`;
    linhas.push(`${nomeDe(token)} ${texto}${alvo ? "" : " (sem ficha)"}`);
    await OBR.broadcast.sendMessage(`${ID}/numero`, { id, texto, cura: !!ganho }, { destination: "ALL" });
    roubado += Math.floor(v * (FORMULAS[chave].rouba ?? 0));
    if (FORMULAS[chave].empurra && falhou && conjurador) await empurrar(id, conjurador.position, FORMULAS[chave].empurra);
  }
  if (roubado && f) {
    const eu = F.ler(conjurador, await OBR.room.getMetadata()), c = F.calcular(eu, conjurador);
    await F.salvar(quem, { ...eu, vida: Math.min(c.maxVida, c.vida + roubado) });
    await OBR.broadcast.sendMessage(`${ID}/numero`, { id: quem, texto: `+${roubado}`, cura: true }, { destination: "ALL" });
  }
  if (linhas.length) OBR.notification.show(`${FEITICOS[chave].nome}${critico && !cura && !FORMULAS[chave].temp ? " (CRÍTICO)" : ""}: ${linhas.join(" • ")}`, "INFO");
}

async function empurrar(id, origem, blocos) {
  const dpi = await OBR.scene.grid.getDpi();
  await OBR.scene.items.updateItems([id], (l) => {
    for (const t of l) {
      const dx = t.position.x - origem.x, dy = t.position.y - origem.y, d = Math.hypot(dx, dy) || 1;
      t.position = { x: t.position.x + Math.round(dx / d) * blocos * dpi, y: t.position.y + Math.round(dy / d) * blocos * dpi };
    }
  });
}

// custo da magia: "anima" sai da Anima; "hp" (V) sai direto do HP
async function cobrar({ chave, quem }) {
  if ((await OBR.player.getRole()) !== "GM") return;
  const [token] = await OBR.scene.items.getItems([quem]);
  const f = token && F.ler(token, await OBR.room.getMetadata());
  if (!f) return;
  const c = F.calcular(f, token), m = FEITICOS[chave];
  await F.salvar(quem, { ...f, animaAtual: c.animaAtual - (m.custo ?? 0), vida: c.vida - (m.custoHP ?? 0) });
}

// devolve o motivo se o conjurador não pode pagar
export async function falta(chave, quem) {
  const m = FEITICOS[chave];
  if (!quem || !(m.custo || m.custoHP)) return null;
  const [token] = await OBR.scene.items.getItems([quem]);
  const f = token && F.ler(token, await OBR.room.getMetadata());
  if (!f) return null;
  const c = F.calcular(f, token);
  if ((m.custo ?? 0) > c.animaAtual) return `Anima insuficiente (${c.animaAtual} de ${m.custo})`;
  if (m.custoHP && m.custoHP >= c.vida) return `HP insuficiente (precisa de mais que ${m.custoHP})`;
  return null;
}

async function numero({ id, texto, cura }) {
  const dpi = await OBR.scene.grid.getDpi();
  const caixa = await OBR.scene.items.getItemBounds([id]);
  const tam = dpi * 0.5, w = dpi * 2;
  const x = caixa.center.x - w / 2, y = caixa.center.y - tam;
  const item = buildText().textType("PLAIN").plainText(texto).width(w).height(tam * 1.2).fontSize(tam).fontWeight(700)
    .lineHeight(1).padding(0).textAlign("CENTER").textAlignVertical("MIDDLE").fillColor(cura ? "#6dff8a" : "#ff4d3d")
    .strokeColor("#14070a").strokeOpacity(1).strokeWidth(tam * 0.16).position({ x, y })
    .layer("TEXT").locked(true).disableHit(true).build();
  await OBR.scene.local.addItems([item]);
  const inicio = Date.now();
  const subir = async () => {
    const k = (Date.now() - inicio) / 2600;
    if (k >= 1) return OBR.scene.local.deleteItems([item.id]);
    await OBR.scene.local.updateItems([item.id], (l) => {
      for (const i of l) i.position = { x, y: y - dpi * 0.8 * Math.min(1, k * 2) };
    });
    setTimeout(subir, 60);
  };
  await subir();
}

export function iniciarCombate() {
  OBR.broadcast.onMessage(`${ID}/custo`, (e) => { fila = fila.then(() => cobrar(e.data)).catch(console.error); });
  OBR.broadcast.onMessage(`${ID}/resolver`, (e) => { fila = fila.then(() => resolver(e.data)).catch(console.error); });
  OBR.broadcast.onMessage(`${ID}/numero`, (e) => numero(e.data).catch(console.error));
}
