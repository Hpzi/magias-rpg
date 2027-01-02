// Barras de HP, Anima e Vida Temporária e o escudo de Defesa, desenhados em cada jogador.
import { OBR, buildShape, buildText } from "./comum.js?v=18";
import { desenho } from "./arte.js?v=18";
import { ler, calcular } from "./ficha.js?v=18";

const ativos = new Map(); // id do boneco -> { ids, assinatura }
let fila = Promise.resolve();

async function sincronizar() {
  if (!(await OBR.scene.isReady())) return;
  const [itens, sala, papel, dpi] = await Promise.all([OBR.scene.items.getItems(), OBR.room.getMetadata(),
    OBR.player.getRole(), OBR.scene.grid.getDpi()]);
  const vivos = new Set();
  for (const t of itens) {
    const f = ler(t, sala);
    if (!f) continue;
    vivos.add(t.id);
    const c = calcular(f, t);
    const mostra = !f.ocultar || papel === "GM";
    const caixa = await OBR.scene.items.getItemBounds([t.id]);
    const assinatura = JSON.stringify([c.vida, c.maxVida, c.animaAtual, c.maxAnima, f.temp, c.defesa, mostra,
      t.visible, Math.round(caixa.width), Math.round(caixa.height)]);
    if (ativos.get(t.id)?.assinatura === assinatura) continue;

    const novos = [];
    const prender = (b, camada, z) => novos.push(b.attachedTo(t.id).layer(camada).zIndex(z).locked(true).disableHit(true)
      .visible(t.visible).disableAttachmentBehavior(["SCALE", "ROTATION"]).build());
    const retangulo = (x, y, w, h, cor, opacidade, z) => prender(buildShape().shapeType("RECTANGLE").position({ x, y })
      .width(w).height(h).fillColor(cor).fillOpacity(opacidade).strokeColor("#000000").strokeOpacity(opacidade < 1 ? 0.9 : 0)
      .strokeWidth(dpi * 0.012), "ATTACHMENT", z);
    const texto = (txt, x, y, w, h, tam, z) => prender(buildText().textType("PLAIN").plainText(txt).position({ x, y })
      .width(w).height(h).fontSize(tam).fontWeight(700).lineHeight(1).padding(0).textAlign("CENTER")
      .textAlignVertical("MIDDLE").fillColor("#ffffff").strokeColor("#000000").strokeOpacity(1).strokeWidth(tam * 0.14), "TEXT", z);

    const h = dpi * 0.13, w = caixa.width * 0.94, x = caixa.center.x - w / 2;
    let y = caixa.max.y - h * 1.2;
    const barra = (atual, max, cor) => {
      retangulo(x, y, w, h, "#141018", 0.85, 1);
      if (atual > 0 && max > 0) retangulo(x, y, w * Math.min(1, atual / max), h, cor, 1, 2);
      if (mostra) texto(`${atual}/${max}`, x, y, w, h, h * 0.95, 3);
      y += h * 1.12;
    };
    barra(c.vida, c.maxVida, c.vida > c.maxVida * 0.3 ? "#2fa84f" : "#d5382f");
    barra(c.animaAtual, c.maxAnima, "#2f74d8");
    if (f.temp > 0) { // escudo numérico: barra própria, cheia até o HP máximo
      retangulo(x, y, w, h, "#141018", 0.85, 1);
      retangulo(x, y, w * Math.min(1, f.temp / Math.max(c.maxVida, 1)), h, "#d9a21b", 1, 2);
      if (mostra) texto(`+${f.temp}`, x, y, w, h, h * 0.95, 3);
    }
    const lado = dpi * 0.4, ex = caixa.max.x - lado * 0.4, ey = caixa.max.y - h * 1.2 - lado * 0.5;
    const escudo = desenho("escudo", lado / dpi).position({ x: ex, y: ey });
    prender(escudo, "ATTACHMENT", 4);
    texto(mostra ? String(c.defesa) : "?", ex - lado / 2, ey - lado / 2, lado, lado * 0.9, lado * 0.4, 5);

    const antes = ativos.get(t.id);
    await OBR.scene.local.addItems(novos);
    if (antes) await OBR.scene.local.deleteItems(antes.ids);
    ativos.set(t.id, { ids: novos.map((i) => i.id), assinatura });
  }
  for (const [id, v] of ativos) {
    if (!vivos.has(id)) { await OBR.scene.local.deleteItems(v.ids); ativos.delete(id); }
  }
}

const agendar = () => { fila = fila.then(sincronizar).catch(console.error); };

export async function iniciarBarras() {
  let desligar = null;
  const ligar = async (pronta) => {
    desligar?.();
    desligar = null;
    ativos.clear();
    if (!pronta) return;
    desligar = OBR.scene.items.onChange(agendar);
    agendar();
  };
  OBR.room.onMetadataChange(agendar);
  OBR.player.onChange(agendar);
  OBR.scene.onReadyChange(ligar);
  await ligar(await OBR.scene.isReady());
}
