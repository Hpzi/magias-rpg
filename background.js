import { OBR, ID, FEITICOS, M_COND, M_PAREDE, M_OBJ, M_NIVEL, M_GRIM, ehMeu, temMagia, nomeDe, aplicarCondicao, removerCondicoes,
  buildShape, buildLine, buildCurve, buildLabel } from "./comum.js?v=18";
import { animar } from "./efeitos.js?v=18";
import { tocarEvento } from "./som.js?v=18";
import { iniciarCondicoes } from "./condicoes.js?v=18";
import { FORMULAS } from "./regras.js?v=18";
import { iniciarCombate, falta } from "./combate.js?v=18";
import { iniciarBarras } from "./barras.js?v=18";

const FERRAMENTA = `${ID}/ferramenta`;
const MODO = `${ID}/mirar`;
const CANAL = `${ID}/conjurar`;
const arquivo = (n) => new URL(n, import.meta.url).href;

let atual = "bolinha";
let pedido = {};      // escolhas feitas no livro (quantos alvos, nível)
let mira = null;      // mira em andamento
let tiros = [];       // disparos já mirados (feitiços com vários alvos)
let marcas = [];      // marcadores locais dos disparos já mirados
let fila = Promise.resolve();
const naFila = (fn) => (fila = fila.then(fn).catch((e) => {
  console.error(e);
  OBR.notification.show(`Livro de Magias: ${e?.error?.message ?? e?.message ?? "erro"}`, "ERROR");
}));

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

async function escalas() {
  const dpi = await OBR.scene.grid.getDpi();
  const { parsed } = await OBR.scene.grid.getScale();
  const un = parsed.unit.trim().toLowerCase();
  const porBloco = un === "m" ? parsed.multiplier : un.startsWith("ft") ? parsed.multiplier * 0.3 : 1.5;
  return { dpi, ppm: dpi / porBloco, porBloco };
}

function limitar(de, ate, max) {
  const d = dist(de, ate);
  if (d <= max) return { x: ate.x, y: ate.y };
  return { x: de.x + ((ate.x - de.x) / d) * max, y: de.y + ((ate.y - de.y) / d) * max };
}

// Formato da área mostrada durante a mira
function contorno(m, para) {
  const circulo = (c, r) => Array.from({ length: 40 }, (_, i) =>
    ({ x: c.x + Math.cos(i / 40 * 2 * Math.PI) * r, y: c.y + Math.sin(i / 40 * 2 * Math.PI) * r }));
  const dir = Math.atan2(para.y - m.de.y, para.x - m.de.x);
  if (m.f.forma === "cone") {
    const meio = (m.f.angulo * Math.PI) / 360;
    return [m.de, ...Array.from({ length: 11 }, (_, i) => {
      const a = dir - meio + (i / 10) * meio * 2;
      return { x: m.de.x + Math.cos(a) * m.alcance, y: m.de.y + Math.sin(a) * m.alcance };
    })];
  }
  if (m.f.forma === "linha") {
    const nx = -Math.sin(dir) * m.raio, ny = Math.cos(dir) * m.raio;
    return [{ x: m.de.x + nx, y: m.de.y + ny }, { x: para.x + nx, y: para.y + ny },
      { x: para.x - nx, y: para.y - ny }, { x: m.de.x - nx, y: m.de.y - ny }];
  }
  if (m.f.forma === "parede" || m.f.forma === "arvore") {
    const l = m.f.forma === "arvore" ? m.dpi : m.dpi / 2;
    return [[-l, -l], [l, -l], [l, l], [-l, l]].map(([x, y]) => ({ x: para.x + x, y: para.y + y }));
  }
  return circulo(para, m.raio);
}

// Destino final: linha e cone sempre no alcance máximo; parede encaixa no grid
async function destino(m, ponteiro) {
  if (m.f.forma === "proprio") return m.de;
  if (m.f.forma === "linha" || m.f.forma === "cone") {
    const d = dist(m.de, ponteiro) || 1;
    return { x: m.de.x + ((ponteiro.x - m.de.x) / d) * m.alcance, y: m.de.y + ((ponteiro.y - m.de.y) / d) * m.alcance };
  }
  const p = limitar(m.de, ponteiro, m.alcance);
  if (m.f.forma === "arvore") return OBR.scene.grid.snapPosition(p, 1, true, false);
  if (m.f.forma !== "parede") return p;
  return OBR.scene.grid.snapPosition(p, 1, false, true);
}

async function dadosMira(evento) {
  const f = FEITICOS[atual];
  const { dpi, ppm, porBloco } = await escalas();
  let token = evento.target?.layer === "CHARACTER" ? evento.target : null;
  if (!token) {
    const perto = await OBR.scene.items.getItems((i) =>
      i.layer === "CHARACTER" && i.visible && dist(i.position, evento.pointerPosition) < dpi * 0.6);
    token = perto[0] ?? null;
  }
  let de = token ? token.position : evento.pointerPosition;
  if (f.daLua) { // a explosão parte da lua que este boneco criou
    const [lua] = await OBR.scene.items.getItems((i) => i.metadata[M_OBJ]?.tipo === "lua" && i.metadata[M_OBJ].dono === token?.id);
    if (lua) de = lua.position;
    else token = null;
  }
  const raio = f.forma === "linha" ? (f.largura / 2) * ppm : (f.raio ?? 0) * ppm;
  return { f, dpi, porBloco, ppm, de, quem: token?.id ?? null, raio, alcance: (f.alcance ?? 0) * ppm, para: de };
}

async function comecar(evento) {
  const m = await dadosMira(evento);
  const estilo = (s) => s.layer("RULER").disableHit(true).locked(true);
  const limite = estilo(buildShape().shapeType("CIRCLE").width(m.alcance * 2).height(m.alcance * 2)
    .position(m.de).fillOpacity(0).strokeColor("#ffffff").strokeOpacity(0.6)
    .strokeWidth(m.dpi * 0.03).strokeDash([m.dpi * 0.15, m.dpi * 0.1])).build();
  const linha = estilo(buildLine().startPosition(m.de).endPosition(m.de)
    .strokeColor("#ffffff").strokeWidth(m.dpi * 0.04)).build();
  const area = estilo(buildCurve().points(contorno(m, m.de)).tension(0).closed(true)
    .fillColor("#ffb347").fillOpacity(0.22).strokeColor("#ffb347").strokeWidth(m.dpi * 0.04)).build();
  const texto = estilo(buildLabel().plainText(m.f.nome).position(m.de)).build();
  m.ids = [limite.id, linha.id, area.id, texto.id];
  await OBR.scene.local.addItems([limite, linha, area, texto]);
  return m;
}

async function redesenhar(m, ponteiro) {
  m.para = await destino(m, ponteiro);
  const [, idLinha, idArea, idTexto] = m.ids;
  const metros = dist(m.de, m.para) / m.ppm;
  const blocos = Math.round(metros / m.porBloco);
  await OBR.scene.local.updateItems([idLinha, idArea, idTexto], (l) => {
    for (const i of l) {
      if (i.id === idLinha) i.endPosition = m.para;
      else if (i.id === idArea) i.points = contorno(m, m.para);
      else {
        i.position = { x: m.para.x, y: m.para.y - Math.max(m.raio, m.dpi * 0.5) };
        i.text.plainText = `${m.f.nome}: ${metros.toFixed(1).replace(".", ",")} m (${blocos} bl)`;
      }
    }
  });
}

async function atingidos(d) {
  const f = FEITICOS[d.chave];
  const todos = await OBR.scene.items.getItems((i) => i.layer === "CHARACTER" && i.visible);
  const folga = d.dpi * 0.3;
  const dx = d.para.x - d.de.x, dy = d.para.y - d.de.y, len2 = dx * dx + dy * dy || 1;
  if (f.forma === "alvo") {
    const perto = todos.filter((t) => dist(t.position, d.para) <= d.raio + folga)
      .sort((a, b) => dist(a.position, d.para) - dist(b.position, d.para));
    return perto.slice(0, 1);
  }
  return todos.filter((t) => {
    // quem conjura só é atingido quando a magia cura ou dá bônus a ele
    if (t.id === d.quem && f.forma !== "proprio") return !!(FORMULAS[d.chave]?.cura || f.aliados);
    if (f.forma === "area") return dist(t.position, d.para) <= d.raio + folga;
    if (t.id === d.quem) return !!(FORMULAS[d.chave]?.cura || f.aliados);
    if (f.forma === "proprio") return t.id !== d.quem ? dist(t.position, d.de) <= d.raio + folga : true;
    const px = t.position.x - d.de.x, py = t.position.y - d.de.y;
    const k = (px * dx + py * dy) / len2;
    if (f.forma === "linha") {
      return k > 0 && k <= 1.03 && Math.abs(px * dy - py * dx) / Math.sqrt(len2) <= d.raio + folga;
    }
    let a = Math.atan2(py, px) - Math.atan2(dy, dx);
    a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    return Math.hypot(px, py) <= Math.sqrt(len2) + folga && a <= (f.angulo * Math.PI) / 360 + 0.1;
  });
}

const abrir = (nome, dados, altura) => OBR.popover.open({
  id: `${ID}/${nome}`, url: `${arquivo(nome + ".html")}?v=18&d=${encodeURIComponent(JSON.stringify(dados))}`,
  width: 340, height: Math.min(440, altura), disableClickAway: true,
});

async function criarParede(d) {
  await OBR.scene.items.addItems([buildShape().shapeType("RECTANGLE").width(d.dpi).height(d.dpi)
    .position({ x: d.para.x - d.dpi / 2, y: d.para.y - d.dpi / 2 })
    .fillColor("#1f5c1a").fillOpacity(0.55).strokeColor("#8fd14f").strokeWidth(d.dpi * 0.05)
    .layer("PROP").name("Parede de Folhas").metadata({ [M_PAREDE]: FEITICOS.parede.vida }).build()]);
}

const grupo = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Objeto fixo: um quadrado (x,y = centro) ou um círculo, com o desenho feito por condicoes.js
function objeto(tipo, g, centro, lado, { circulo, camada = "PROP", extra } = {}) {
  const b = buildShape().shapeType(circulo ? "CIRCLE" : "RECTANGLE").width(lado).height(lado)
    .position(circulo ? centro : { x: centro.x - lado / 2, y: centro.y - lado / 2 })
    .fillColor("#1a1014").fillOpacity(0.12).strokeOpacity(0).layer(camada)
    .name({ chuva: "Chuva de Lâminas", tornado: "Tornado Sufocante", lua: "Lua Ensanguentada", raiz: "Raízes corrompidas", espinhal: "Campo de Espinhos Selvagens", espinhos: "Campo de Espinhos", arvore: "Árvore Mãe" }[tipo])
    .metadata({ [M_OBJ]: { tipo, grupo: g, ...extra } });
  return b.build();
}

async function criarRaizes(disparos) {
  const itens = await OBR.scene.items.getItems((i) => i.visible && ["CHARACTER", "MOUNT", "PROP"].includes(i.layer));
  const dpi = disparos[0].dpi;
  const ocupados = itens.map((i) => {
    if (i.type === "IMAGE") {
      const k = dpi / i.grid.dpi * Math.abs(i.scale.x);
      return { ...i.position, meio: Math.max(i.image.width, i.image.height) * k / 2 };
    }
    const w = i.width ?? dpi;
    const canto = i.shapeType === "RECTANGLE" ? w / 2 : 0;
    return { x: i.position.x + canto, y: i.position.y + canto, meio: w / 2 };
  });
  const livre = (p) => ocupados.every((o) =>
    Math.abs(o.x - p.x) >= o.meio + dpi * 0.4 || Math.abs(o.y - p.y) >= o.meio + dpi * 0.4);
  const g = grupo(), novos = [];
  for (const d of disparos) {
    const centro = await OBR.scene.grid.snapPosition(d.para, 1, false, true);
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      const p = { x: centro.x + dx * dpi, y: centro.y + dy * dpi };
      if ((!dx && !dy) || !livre(p)) continue;
      ocupados.push({ ...p, meio: dpi / 2 });
      novos.push(objeto("raiz", g, p, dpi));
    }
  }
  if (novos.length) await OBR.scene.items.addItems(novos);
}

const criarEspinhos = (d) => OBR.scene.items.addItems(
  [objeto("espinhos", grupo(), d.para, d.raio * 2, { circulo: true, camada: "DRAWING" })]);

const criarArvore = (d) => OBR.scene.items.addItems(
  [objeto("arvore", grupo(), d.para, d.dpi * 2, { extra: { desde: Date.now(), frutos: 0 } })]);

// A cada 60 s a Árvore Mãe solta um fruto podre ao redor (feito só no aparelho de quem a conjurou)
async function frutificar() {
  if (!(await OBR.scene.isReady())) return;
  const eu = await OBR.player.getId();
  const todos = await OBR.scene.items.getItems((i) => i.metadata[M_OBJ]);
  for (const a of todos) {
    const o = a.metadata[M_OBJ];
    if (o.tipo !== "arvore" || a.createdUserId !== eu) continue;
    const vez = Math.floor((Date.now() - o.desde) / 60000);
    if (vez <= o.frutos) continue;
    const dpi = await OBR.scene.grid.getDpi();
    const vagas = [];
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      if (x % 3 && y % 3) continue; // só o anel em volta dos 4 blocos
      const p = { x: a.position.x + (x - 0.5) * dpi, y: a.position.y + (y - 0.5) * dpi };
      if (!todos.some((f) => f.metadata[M_OBJ].tipo === "fruto" &&
        dist({ x: f.position.x + f.width / 2, y: f.position.y + f.height / 2 }, p) < dpi / 2)) vagas.push(p);
    }
    if (vagas.length) {
      const p = vagas[Math.floor(Math.random() * vagas.length)];
      const fruto = objeto("fruto", o.grupo, p, dpi);
      fruto.name = "Fruto Podre";
      await OBR.scene.items.addItems([fruto]);
      await OBR.broadcast.sendMessage(`${ID}/som`, "fruto", { destination: "ALL" });
      OBR.notification.show("Um fruto podre brotou da Árvore Mãe", "INFO");
    }
    await OBR.scene.items.updateItems([a.id], (l) => { for (const i of l) i.metadata[M_OBJ] = { ...o, frutos: vez }; });
  }
}

// manda o mestre calcular dano ou cura
const calcularDano = (chave, quem, ids, valor, critico) => ids.length && OBR.broadcast.sendMessage(`${ID}/resolver`,
  { chave, quem, valor, critico, alvos: ids.map((id) => ({ id, falhou: true })) }, { destination: "ALL" });

async function depois(disparos, alvos, golpes) {
  const f = FEITICOS[disparos[0].chave];
  if (f.forma === "parede") return criarParede(disparos[0]);
  if (f.cria === "raizes") return criarRaizes(disparos);
  if (f.cria === "espinhos") return criarEspinhos(disparos[0]);
  if (f.cria === "espinhal") return OBR.scene.items.addItems(
    [objeto("espinhal", grupo(), disparos[0].para, disparos[0].raio * 2, { circulo: true, camada: "DRAWING" })]);
  if (f.cria === "chuva" || f.cria === "tornado" || f.cria === "lua") {
    const d = disparos[0];
    return OBR.scene.items.addItems([objeto(f.cria, grupo(), d.para, d.raio * 2, { circulo: true, camada: "DRAWING", extra: { dono: d.quem } })]);
  }
  if (f.cria === "arvore") return criarArvore(disparos[0]);
  const lista = [...alvos.values()];
  const chave = disparos[0].chave, quem = disparos[0].quem, formula = FORMULAS[chave];
  // com pergunta de "falhou?" ou cura em área, o cálculo sai depois da resposta
  const perguntaAntes = formula && (formula.meia || f.aliados || (formula.cura && f.forma === "proprio"));
  if (formula && !perguntaAntes) {
    // escudo de Folhas vai para quem conjura
    await calcularDano(chave, quem, formula.temp && f.forma === "proprio" ? [quem].filter(Boolean) : golpes, disparos[0].valor, disparos[0].critico);
  }
  if (f.move && quem) {
    const p = await OBR.scene.grid.snapPosition(disparos[0].para, 1, false, true);
    await OBR.scene.items.updateItems([quem], (l) => { for (const t of l) t.position = p; })
      .catch(() => OBR.notification.show("Sem permissão para mover: arraste o boneco até o fim da linha", "WARNING"));
  }
  if (f.daLua) {
    const luas = await OBR.scene.items.getItems((i) => i.metadata[M_OBJ]?.tipo === "lua" && i.metadata[M_OBJ].dono === quem);
    await OBR.scene.items.deleteItems(luas.map((i) => i.id)).catch(() => {});
  }
  if (f.renova) {
    const com = lista.map((t) => ({ id: t.id, nome: nomeDe(t), tem: Object.keys(t.metadata[M_COND] ?? {}) })).filter((x) => x.tem.length);
    if (com.length) await abrir("purificar", { alvos: com }, 440);
    else OBR.notification.show(`${f.nome}: ninguém tem condições para remover`, "INFO");
    return;
  }
  if (f.aliados) { // o conjurador escolhe quem é aliado
    const pares = lista.map((t) => [t.id, nomeDe(t)]);
    if (pares.length) await abrir("confirmar", { condicao: f.aplica, alvos: pares, chave, quem, calcula: !!formula, cura: true, critico: disparos[0].critico }, 90 + pares.length * 62);
    return;
  }
  if (f.aplica) {
    const quem = f.forma === "proprio" ? disparos[0].quem : lista[0]?.id;
    const ids = f.aplicaTodos ? lista.map((t) => t.id) : quem ? [quem] : [];
    if (ids.length && disparos[0].nivel) {
      await OBR.scene.items.updateItems(ids, (l) => { for (const t of l) t.metadata[M_NIVEL] = disparos[0].nivel; });
    }
    for (const i of ids) await aplicarCondicao(i, f.aplica);
    if (ids.length && f.aviso) OBR.notification.show(`${nomeDe(lista[0])} ${f.aviso}`, "SUCCESS");
    if (!ids.length) return void OBR.notification.show(`${f.nome}: nenhum boneco nesse ponto`, "WARNING");
    if (!perguntaAntes) return;
  }
  if (f.empurra) {
    const d = disparos[0];
    const len = dist(d.de, d.para) || 1;
    const ids = lista.map((t) => t.id);
    if (ids.length) {
      await OBR.scene.items.updateItems(ids, (l) => {
        for (const t of l) t.position = { x: t.position.x + ((d.para.x - d.de.x) / len) * d.dpi,
          y: t.position.y + ((d.para.y - d.de.y) / len) * d.dpi };
      }).catch(() => OBR.notification.show("Sem permissão para empurrar: mova os bonecos à mão", "WARNING"));
    }
  }
  const pares = lista.map((t) => [t.id, nomeDe(t)]);
  if ((f.pergunta || perguntaAntes) && pares.length) await abrir("confirmar",
    { condicao: f.pergunta, alvos: pares, chave, quem, calcula: !!perguntaAntes, cura: !!formula?.cura, critico: disparos[0].critico }, 90 + pares.length * 62);
  if (f.purifica && lista[0]) {
    const tem = Object.keys(lista[0].metadata[M_COND] ?? {});
    if (tem.length) await abrir("purificar", { alvos: [{ id: lista[0].id, nome: nomeDe(lista[0]), tem }] }, 110 + tem.length * 48);
    else OBR.notification.show(`${nomeDe(lista[0])} não tem condições para remover`, "INFO");
  }
}

async function disparar() {
  const disparos = tiros;
  tiros = [];
  await OBR.scene.local.deleteItems(marcas.splice(0));
  if (!disparos.length) return;
  const alvos = new Map(), golpes = []; // golpes: repete o boneco acertado mais de uma vez
  for (const d of disparos) for (const t of await atingidos(d)) { alvos.set(t.id, t); golpes.push(t.id); }
  for (const d of disparos) {
    const { chave, de, para, raio, dpi } = d;
    await OBR.broadcast.sendMessage(CANAL,
      { chave, de, para, raio, dpi, angulo: FEITICOS[chave].angulo }, { destination: "ALL" });
  }
  const { chave, quem, critico } = disparos[0];
  pedido.critico = false; // o crítico vale para uma conjuração só
  if (critico) OBR.notification.show(`${FEITICOS[chave].nome}: CRÍTICO! Dano dobrado`, "SUCCESS");
  if (quem && (FEITICOS[chave].custo || FEITICOS[chave].custoHP)) {
    await OBR.broadcast.sendMessage(`${ID}/custo`, { chave, quem }, { destination: "ALL" });
  }
  const ms = FEITICOS[chave].ms;
  setTimeout(() => naFila(() => depois(disparos, alvos, golpes)), ms * 0.75);
}

// O mestre conjura qualquer magia; o jogador só a partir de um boneco dele que a possua
async function permitido(m) {
  if ((await OBR.player.getRole()) === "GM") return true;
  const [token] = m.quem ? await OBR.scene.items.getItems([m.quem]) : [];
  if (token && ehMeu(token, await OBR.player.getId()) && temMagia(token, m.f.id)) return true;
  OBR.notification.show(`${m.f.nome}: comece no seu boneco que tem essa magia`, "WARNING");
  return false;
}

async function registrar(m) {
  if (!(await permitido(m))) return;
  if (m.f.daLua && !m.quem) return void OBR.notification.show("Arraste a partir do boneco que criou a lua", "WARNING");
  const motivo = await falta(m.f.id, m.quem);
  if (motivo) return void OBR.notification.show(`${m.f.nome}: ${motivo}`, "WARNING");
  const d = { critico: !!pedido.critico, valor: pedido.valor, nivel: pedido.nivel, chave: m.f.id, de: m.de, para: m.para, raio: m.raio, dpi: m.dpi, quem: m.quem };
  tiros.push(d);
  const total = pedido.quantos ?? m.f.tiros ?? 1;
  if (tiros.length >= total) return disparar();
  const marca = buildShape().shapeType("CIRCLE").width(m.dpi * 0.45).height(m.dpi * 0.45).position(m.para)
    .fillColor("#ffb347").fillOpacity(0.5).layer("RULER").disableHit(true).locked(true).build();
  marcas.push(marca.id);
  await OBR.scene.local.addItems([marca]);
  const resto = m.f.id === "multi" || m.f.parcial ? " (ou Enter / duplo clique para lançar já)" : "";
  OBR.notification.show(`${m.f.nome}: mire o ${tiros.length + 1}º de ${total}${resto}`);
}

const apagarMira = async () => {
  const m = mira;
  mira = null;
  if (m?.dados) await OBR.scene.local.deleteItems(m.dados.ids);
};

async function cancelar() {
  await apagarMira();
  tiros = [];
  await OBR.scene.local.deleteItems(marcas.splice(0));
}

function arrastarComeco(_, e) {
  const m = (mira = { ponto: e.pointerPosition });
  naFila(async () => { m.dados = await comecar(e); });
}

function arrastarMove(_, e) {
  const m = mira;
  if (!m) return;
  m.ponto = e.pointerPosition;
  if (m.pendente) return;
  m.pendente = true;
  naFila(async () => {
    m.pendente = false;
    if (mira === m && m.dados) await redesenhar(m.dados, m.ponto);
  });
}

function arrastarFim(_, e) {
  const m = mira;
  if (!m) return;
  naFila(async () => {
    if (!m.dados) return apagarMira();
    const dados = m.dados;
    dados.para = await destino(dados, e.pointerPosition);
    await apagarMira();
    // soltar em cima do próprio conjurador cancela linhas e cones
    if ((dados.f.forma === "linha" || dados.f.forma === "cone") && dist(dados.de, e.pointerPosition) < dados.dpi * 0.3) return;
    await registrar(dados);
  });
}

// Clique simples: conjura feitiços próprios e também serve para alvos curtos (toque)
function clicar(_, e) {
  const f = FEITICOS[atual];
  if (f.forma !== "proprio" && !(f.emSi && e.target?.layer === "CHARACTER")) {
    OBR.notification.show(`${f.nome}: segure no seu boneco, arraste até o alvo e solte`);
    return false;
  }
  naFila(async () => {
    const m = await dadosMira(e);
    m.para = m.de;
    if (!m.quem) return void OBR.notification.show(`${f.nome}: clique no seu boneco`, "WARNING");
    await registrar(m);
  });
  return false;
}

async function preparar() {
  await OBR.contextMenu.create({
    id: `${ID}/grimorio`,
    icons: [{ icon: arquivo("icon.svg"), label: "Magias deste boneco",
      filter: { roles: ["GM"], max: 1, every: [{ key: "layer", value: "CHARACTER" }] } }],
    onClick: (c) => OBR.popover.open({ id: `${ID}/grimorio`, url: `${arquivo("grimorio.html")}?v=18&id=${c.items[0].id}`,
      width: 360, height: 560, disableClickAway: true }),
  });
  await OBR.tool.create({
    id: FERRAMENTA,
    icons: [{ icon: arquivo("icon.svg"), label: "Magias" }],
    defaultMode: MODO,
  });
  // Sem "preventDrag": com ele o Owlbear usa o arraste padrão (mover) e a mira nunca chega aqui.
  await OBR.tool.createMode({
    id: MODO,
    icons: [{ icon: arquivo("icon.svg"), label: "Mirar", filter: { activeTools: [FERRAMENTA] } }],
    cursors: [{ cursor: "crosshair" }],
    onToolClick: clicar,
    onToolDoubleClick() { naFila(disparar); return false; },
    onKeyDown(_, e) {
      if (e.key === "Enter") naFila(disparar);
      if (e.key === "Escape") naFila(cancelar);
    },
    onToolDragStart: arrastarComeco,
    onToolDragMove: arrastarMove,
    onToolDragEnd: arrastarFim,
    onToolDragCancel() { naFila(apagarMira); },
    onDeactivate() { naFila(cancelar); },
  });

  await OBR.contextMenu.create({
    id: `${ID}/ficha`,
    icons: [{ icon: arquivo("icon.svg"), label: "Ficha ❤", filter: { max: 1, every: [{ key: "layer", value: "CHARACTER" }] } }],
    onClick: (c) => OBR.modal.open({ id: `${ID}/ficha`, url: `${arquivo("ficha.html")}?v=18&id=${c.items[0].id}`, width: 380, height: 640 }),
  });
  await OBR.contextMenu.create({
    id: `${ID}/remover`,
    icons: [{ icon: arquivo("icon.svg"), label: "Remover condições",
      filter: { every: [{ key: "layer", value: "CHARACTER" }] } }],
    onClick: (c) => naFila(() => removerCondicoes(c.items.map((i) => i.id))),
  });
  const comObjeto = { every: [{ key: ["metadata", M_OBJ], value: undefined, operator: "!=" }] };
  await OBR.contextMenu.create({
    id: `${ID}/tirar`,
    icons: [{ icon: arquivo("icon.svg"), label: "Remover este", filter: comObjeto }],
    onClick: (c) => naFila(() => OBR.scene.items.deleteItems(c.items.map((i) => i.id))),
  });
  await OBR.contextMenu.create({
    id: `${ID}/tirar-tudo`,
    icons: [{ icon: arquivo("icon.svg"), label: "Remover a magia inteira", filter: comObjeto }],
    onClick: (c) => naFila(async () => {
      const grupos = c.items.map((i) => i.metadata[M_OBJ].grupo);
      const itens = await OBR.scene.items.getItems((i) => grupos.includes(i.metadata[M_OBJ]?.grupo));
      await OBR.scene.items.deleteItems(itens.map((i) => i.id));
    }),
  });
  await OBR.contextMenu.create({
    id: `${ID}/parede`,
    icons: [{ icon: arquivo("icon.svg"), label: "Vida da parede",
      filter: { every: [{ key: ["metadata", M_PAREDE], value: undefined, operator: "!=" }] } }],
    onClick: (c) => naFila(() => abrir("parede", { id: c.items[0].id }, 210)),
  });
}

OBR.onReady(async () => {
  OBR.broadcast.onMessage(CANAL, (e) => animar(e.data).catch(console.error));
  OBR.broadcast.onMessage(`${ID}/escolher`, (e) => naFila(async () => {
    await cancelar();
    pedido = typeof e.data === "string" ? { id: e.data } : e.data;
    atual = pedido.id;
    await OBR.tool.activateTool(FERRAMENTA);
    await OBR.tool.activateMode(FERRAMENTA, MODO);
    const f = FEITICOS[atual];
    const aviso = pedido.critico ? "⚔ CRÍTICO armado. " : "";
    OBR.notification.show(aviso + (f.forma === "proprio"
      ? `${f.nome}: clique no seu boneco`
      : f.emSi ? `${f.nome}: clique no seu boneco para usar em si, ou arraste dele até o alvo`
      : `${f.nome}: segure no seu boneco, arraste até o alvo e solte`));
  }));
  OBR.broadcast.onMessage(`${ID}/som`, (e) => tocarEvento(e.data));
  await preparar();
  await iniciarCondicoes();
  await iniciarBarras();
  iniciarCombate();
  setInterval(() => naFila(frutificar), 5000);
});
