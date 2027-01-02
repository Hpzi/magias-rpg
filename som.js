// Sons sintetizados na hora (WebAudio): não precisa de arquivos.
import { FEITICOS } from "./comum.js?v=18";

let ctx, saida, direto, ruidoBuf;
// Gravações: um arquivo "som-<magia>.mp3" na pasta da extensão substitui o som criado.
// um som só da magia tem prioridade sobre o som do grupo
const PROPRIOS = ["excalibur"];
const GRUPOS = {
  fogo: "bolinha chamas",
  chama: "fatuo",
  explosao: "rocha canhao soco trovejante",
  impacto: "carmesim luaexplode terremoto flechanatureza",
  terra: "esmagar montanha",
  raio: "descarga onda graoraio",
  agua: "chicote explagua laminabolhas",
  aguacura: "aguacura bolhacura bolhacura1 protetora bencao revitalizante flechaagua",
  cura: "luzcura circulo grandecura purificar crisantemos fruto",
  vento: "corte flechavento",
  corte: "multi massivo libertador dilacerante folha devorar slash lute perfumada",
  metal: "garra pele afiar dispersar",
  correntes: "correntes",
  luz: "feixe estrela girassol flechaluz",
  sombra: "bolasombra absorcao purosangue raizes flechasombra",
  lua: "luanova",
  veneno: "acido gosma ondaveneno flechaacido",
  folhas: "parede escudofolhas cipo campoespinhos espinhos arvoremae",
  chuva: "chuvalaminas",
};
// em que ponto da animação (0 a 1) o som do impacto deve entrar
const ATRASO = { trovejante: 0.38, carmesim: 0.4, luaexplode: 0.4, esmagar: 0.32, rocha: 0.45,
  flechaacido: 0.4, flechasombra: 0.4, flechaluz: 0.4, flechavento: 0.4, flechaagua: 0.4, flechanatureza: 0.5 };
const grupoDe = (id) => Object.keys(GRUPOS).find((g) => GRUPOS[g].split(" ").includes(id));
const arquivos = new Map();
async function gravacao(chave) {
  if (!arquivos.has(chave)) {
    arquivos.set(chave, fetch(new URL(`som-${chave}.mp3?v=18`, import.meta.url))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => ctx.decodeAudioData(b))
      .catch(() => null));
  }
  return arquivos.get(chave);
}
function tocarArquivo(buffer, atraso = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffer;
  g.gain.value = volume() * 0.9;
  s.connect(g).connect(direto);
  s.start(ctx.currentTime + atraso);
}
export const volume = () => {
  try { const v = localStorage.getItem("magias-volume"); return v === null ? 0.7 : Number(v); } catch { return 0.7; }
};

export function preparar(contexto) {
  ctx = contexto;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  saida = ctx.createGain();
  const folga = ctx.createGain();
  folga.gain.value = 0.52; // margem para os efeitos mais fortes não distorcerem
  saida.connect(folga).connect(comp).connect(ctx.destination);
  // eco de ambiente: tira o som "seco" dos efeitos criados
  const eco = ctx.createConvolver(), molhado = ctx.createGain(), n = Math.floor(ctx.sampleRate * 1.4);
  const resposta = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const r = resposta.getChannelData(c);
    for (let i = 0; i < n; i++) r[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  eco.buffer = resposta;
  molhado.gain.value = 0.35;
  saida.connect(eco).connect(molhado).connect(folga);
  direto = comp;
  ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = ruidoBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function envelope(t, dur, vol, ataque) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(saida);
  return g;
}
// nota com frequência deslizando
function tom(t, dur, f0, f1, vol = 0.2, tipo = "sine", ataque = 0.01) {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(envelope(t, dur, vol, ataque));
  o.start(t);
  o.stop(t + dur + 0.05);
}
// ruído filtrado (fogo, vento, água, explosão)
function chiado(t, dur, f0, f1, vol = 0.3, tipo = "lowpass", q = 1, ataque = 0.02) {
  const s = ctx.createBufferSource();
  s.buffer = ruidoBuf;
  s.loop = true;
  const filtro = ctx.createBiquadFilter();
  filtro.type = tipo;
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(f0, t);
  filtro.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(filtro).connect(envelope(t, dur, vol, ataque));
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}
const varios = (n, fn) => { for (let i = 0; i < n; i++) fn(i, Math.random()); };

// ---- blocos de som ----
const explosao = (t, f = 1) => { chiado(t, 1.3 * f, 2400, 60, 0.9, "lowpass", 0.7, 0.005); tom(t, 0.9 * f, 110, 30, 0.6); };
const estalos = (t, dur) => varios(Math.round(dur * 22), (i, r) => chiado(t + r * dur, 0.04, 1500 + Math.random() * 4000, 1000, 0.18, "bandpass", 6, 0.002));
const assobio = (t, dur, f0 = 500, f1 = 2500, vol = 0.35) => chiado(t, dur, f0, f1, vol, "bandpass", 5, dur * 0.5);
const splash = (t, f = 1) => { chiado(t, 0.7 * f, 3500, 400, 0.5, "lowpass", 2, 0.005);
  varios(14, (i, r) => tom(t + r * 0.45, 0.07, 500 + Math.random() * 900, 1500 + Math.random() * 900, 0.07)); };
const bolhas = (t, dur) => varios(Math.round(dur * 16), (i, r) => tom(t + r * dur, 0.09, 200 + Math.random() * 300, 700 + Math.random() * 500, 0.09));
const corte = (t) => { chiado(t, 0.22, 900, 6000, 0.5, "bandpass", 3, 0.08); tom(t + 0.1, 0.18, 3200, 1800, 0.08, "triangle"); };
const sinos = (t, notas, passo = 0.09, dur = 1.1, vol = 0.14) => notas.forEach((f, i) => {
  tom(t + i * passo, dur, f, f, vol, "sine", 0.01); tom(t + i * passo, dur * 0.6, f * 2.01, f * 2.01, vol * 0.35); });
const raio = (t, dur, vol = 0.35) => varios(Math.round(dur * 40), (i, r) => {
  tom(t + r * dur, 0.05, 80 + Math.random() * 1800, 60 + Math.random() * 300, vol * 0.35, "sawtooth", 0.002);
  chiado(t + r * dur, 0.05, 5000, 2000, vol * 0.5, "highpass", 1, 0.002); });
const trovao = (t) => { chiado(t, 0.2, 9000, 1500, 0.9, "highpass", 0.5, 0.002); chiado(t + 0.05, 2.2, 600, 40, 1, "lowpass", 1, 0.02); tom(t, 1.2, 70, 28, 0.6); };
const gelo = (t, n = 14) => varios(n, (i, r) => tom(t + r * 0.35, 0.25, 2200 + Math.random() * 3500, 1800 + Math.random() * 2000, 0.06, "triangle", 0.002));
const metal = (t, base = 320, vol = 0.14) => [1, 2.76, 5.4, 8.93].forEach((k, i) => tom(t, 0.9 / (i + 1) + 0.2, base * k, base * k * 0.995, vol / (i * 0.5 + 1), "triangle", 0.002));
const sombrio = (t, dur, vol = 0.3) => [55, 58.3, 82.4].forEach((f) => tom(t, dur, f, f * 0.7, vol, "sawtooth", dur * 0.35));
const terra = (t, f = 1) => { chiado(t, 1.1 * f, 500, 50, 0.9, "lowpass", 1, 0.005); tom(t, 0.7 * f, 85, 26, 0.7); estalos(t + 0.05, 0.5); };
const madeira = (t, dur) => varios(Math.round(dur * 14), (i, r) => { const a = t + r * dur;
  chiado(a, 0.07, 300 + Math.random() * 700, 200, 0.4, "bandpass", 9, 0.003); tom(a, 0.12, 90 + Math.random() * 80, 60, 0.12, "sawtooth"); });
const grito = (t, dur) => [1, 1.5, 2.02].forEach((k) => { tom(t, dur, 180 * k, 620 * k, 0.07, "sawtooth", dur * 0.6); tom(t, dur, 184 * k, 600 * k, 0.07, "square", dur * 0.6); });

// ---- som de conjuração por elemento ----
const CONJURAR = {
  fogo: (t) => { chiado(t, 0.5, 200, 1800, 0.25, "bandpass", 2, 0.3); estalos(t, 0.35); },
  agua: (t) => { bolhas(t, 0.35); chiado(t, 0.45, 400, 1500, 0.2, "bandpass", 3, 0.25); },
  vento: (t) => assobio(t, 0.5, 300, 1600, 0.3),
  natureza: (t) => { madeira(t, 0.4); sinos(t, [392, 494], 0.12, 0.5, 0.07); },
  eletrica: (t) => { raio(t, 0.3, 0.2); tom(t, 0.4, 200, 900, 0.06, "square", 0.2); },
  gelo: (t) => { gelo(t, 8); chiado(t, 0.5, 3000, 8000, 0.08, "highpass", 1, 0.3); },
  metal: (t) => metal(t, 520, 0.09),
  luz: (t) => sinos(t, [659, 880, 1319], 0.07, 0.7, 0.09),
  escuridao: (t) => sombrio(t, 0.7, 0.2),
  veneno: (t) => { bolhas(t, 0.4); tom(t, 0.4, 160, 90, 0.1, "sawtooth", 0.2); },
  vida: (t) => sinos(t, [523, 659, 784], 0.08, 0.8, 0.09),
  plantas: (t) => { madeira(t, 0.45); sombrio(t, 0.7, 0.12); },
};

// ---- som de cada magia: (início, momento do efeito, duração total) ----
const MAGIAS = {
  libertador: ["vento", (t, d) => { corte(t + d * 0.15); sinos(t + d * 0.3, [880, 1175], 0.08, 0.6, 0.06); }],
  trovejante: ["metal", (t, d) => { assobio(t, d * 0.38, 300, 2000); explosao(t + d * 0.38, 0.7); metal(t + d * 0.38, 240, 0.16); }],
  dilacerante: ["metal", (t, d) => { varios(7, (i) => corte(t + i * d * 0.07)); chiado(t + d * 0.45, 0.4, 900, 150, 0.35, "lowpass", 3); }],
  revitalizante: ["agua", (t, d) => { corte(t + 0.1); sinos(t + d * 0.3, [523, 659, 880], 0.1, 0.9, 0.09); }],
  afiar: ["metal", (t, d) => { varios(3, (i) => { assobio(t + i * d * 0.2, 0.25, 2000, 7000, 0.25); metal(t + i * d * 0.2 + 0.2, 900, 0.07); }); }],
  dispersar: ["metal", (t, d) => { varios(8, (i) => metal(t + i * d * 0.07, 600 + i * 90, 0.05)); assobio(t + d * 0.3, d * 0.6, 500, 2200, 0.25); }],
  lute: ["gelo", (t, d) => { corte(t + 0.1); gelo(t + d * 0.3, 16); }],
  estrela: ["luz", (t, d) => { assobio(t, d * 0.4, 4000, 800, 0.2); explosao(t + d * 0.4, 0.4); sinos(t + d * 0.4, [523, 659, 784, 1047, 1319], 0.1, 1.4, 0.1); }],
  congelar: ["gelo", (t, d) => { gelo(t, 22); gelo(t + d * 0.35, 18); sinos(t + d * 0.4, [988, 1319], 0.15, 1, 0.06); }],
  perfumada: ["natureza", (t, d) => { corte(t + 0.08); sinos(t + d * 0.25, [784, 988, 1175, 1568], 0.09, 0.8, 0.05); }],
  escudofolhas: ["natureza", (t, d) => { varios(26, (i, r) => chiado(t + r * d * 0.6, 0.09, 2500, 4500, 0.12, "bandpass", 2, 0.02)); sinos(t + d * 0.45, [392, 587], 0.1, 0.8, 0.07); }],
  campoespinhos: ["natureza", (t, d) => { madeira(t, d * 0.6); terra(t, 0.6); }],
  cipo: ["natureza", (t, d) => { varios(6, (i) => { assobio(t + i * d * 0.06, 0.2, 600, 3000, 0.25); chiado(t + i * d * 0.06 + d * 0.3, 0.07, 3000, 900, 0.4, "highpass", 1, 0.002); }); }],
  crisantemos: ["vida", (t, d) => { sinos(t, [523, 659, 784, 1047], 0.14, 1.4, 0.09); sinos(t + d * 0.4, [659, 784, 988, 1319], 0.14, 1.4, 0.07); }],
  laminabolhas: ["agua", (t, d) => { bolhas(t, d * 0.6); corte(t + 0.15); splash(t + d * 0.35, 0.7); }],
  bencao: ["agua", (t, d) => { varios(3, (i) => chiado(t + i * d * 0.25, d * 0.45, 250, 1100, 0.35, "lowpass", 1, d * 0.2)); sinos(t + d * 0.5, [659, 880], 0.15, 1, 0.06); }],
  protetora: ["agua", (t, d) => { tom(t + d * 0.25, 0.4, 180, 720, 0.2); bolhas(t + d * 0.25, d * 0.6); }],
  bolhacura: ["agua", (t, d) => { bolhas(t, d * 0.7); sinos(t + d * 0.35, [523, 784], 0.12, 1, 0.08); }],
  bolhacura1: ["agua", (t, d) => { bolhas(t, d * 0.7); sinos(t + d * 0.35, [523, 659, 784, 1047], 0.1, 1.2, 0.08); }],
  chuvalaminas: ["agua", (t, d) => { varios(24, (i, r) => { metal(t + r * d * 0.8, 800 + Math.random() * 700, 0.035); chiado(t + r * d * 0.8, 0.15, 2000, 500, 0.15, "bandpass", 2); }); }],
  ventos: ["vento", (t, d) => { assobio(t, d * 0.6, 400, 1500, 0.3); sinos(t + d * 0.3, [784, 1175, 1568], 0.1, 0.9, 0.06); }],
  ventoetereo: ["vento", (t, d) => { assobio(t, d * 0.45, 500, 3000, 0.4); explosao(t + d * 0.45, 0.35); assobio(t + d * 0.45, d * 0.5, 1800, 400, 0.3); }],
  brisa: ["vento", (t, d) => { assobio(t, d, 250, 900, 0.35); sinos(t + d * 0.3, [659, 880, 1109], 0.14, 1, 0.05); }],
  torpedo: ["vento", (t, d) => { assobio(t, d * 0.5, 200, 3500, 0.6); explosao(t + d * 0.5, 0.5); }],
  tornado: ["vento", (t, d) => { assobio(t, d, 200, 700, 0.5); assobio(t + d * 0.2, d * 0.8, 600, 300, 0.4); chiado(t, d, 120, 260, 0.35, "lowpass", 2, d * 0.4); }],
  esmagar: ["natureza", (t, d) => { assobio(t, d * 0.32, 900, 200, 0.3); terra(t + d * 0.32, 1.1); }],
  terremoto: ["natureza", (t, d) => { terra(t, 1.4); terra(t + d * 0.3, 1.2); chiado(t, d, 90, 60, 0.8, "lowpass", 2, 0.2); }],
  montanha: ["natureza", (t, d) => { varios(10, (i, r) => terra(t + d * 0.15 + r * d * 0.6, 0.45)); }],
  devorar: ["escuridao", (t, d) => { corte(t + 0.08); chiado(t + d * 0.15, 0.35, 900, 120, 0.4, "lowpass", 4); assobio(t + d * 0.35, d * 0.5, 2000, 250, 0.25); }],
  carmesim: ["escuridao", (t, d) => { sombrio(t, d * 0.4, 0.2); explosao(t + d * 0.4, 0.9); chiado(t + d * 0.42, 0.5, 1200, 100, 0.5, "lowpass", 4); }],
  purosangue: ["escuridao", (t, d) => { tom(t, 0.18, 70, 45, 0.5); tom(t + 0.28, 0.18, 70, 45, 0.4); sinos(t + d * 0.5, [587, 880], 0.15, 1, 0.08); }],
  luanova: ["escuridao", (t, d) => { sombrio(t, d, 0.25); sinos(t + d * 0.4, [196, 233], 0.2, 1.8, 0.12); }],
  luaexplode: ["escuridao", (t, d) => { assobio(t, d * 0.4, 200, 2200, 0.4); explosao(t + d * 0.4, 1.4); sombrio(t + d * 0.4, d * 0.6, 0.25); }],
  bolinha: ["fogo", (t, d) => { assobio(t, d * 0.3, 300, 900); explosao(t + d * 0.3); estalos(t + d * 0.35, 1.2); }],
  fatuo: ["fogo", (t, d) => { tom(t, d * 0.55, 500, 900, 0.07, "triangle", 0.3); assobio(t, d * 0.55, 700, 1600, 0.15); explosao(t + d * 0.55, 0.55); estalos(t + d * 0.55, 0.8); }],
  chamas: ["fogo", (t, d) => { chiado(t, d, 900, 500, 0.8, "lowpass", 1, 0.25); chiado(t, d, 2200, 1500, 0.25, "bandpass", 1, 0.3); estalos(t, d); }],
  chicote: ["agua", (t, d) => { assobio(t, d * 0.4, 500, 3500); corte(t + d * 0.36); splash(t + d * 0.4); }],
  aguacura: ["agua", (t, d) => { bolhas(t + d * 0.2, d * 0.4); splash(t + d * 0.62, 0.7); sinos(t + d * 0.64, [784, 988, 1175, 1568]); }],
  explagua: ["agua", (t, d) => { bolhas(t, d * 0.5); tom(t, d * 0.55, 90, 260, 0.2); explosao(t + d * 0.55, 0.6); splash(t + d * 0.55, 1.4); }],
  corte: ["vento", (t, d) => { assobio(t, d * 0.5); corte(t + d * 0.5); }],
  passos: ["vento", (t, d) => { assobio(t, d * 0.5, 400, 1800, 0.6); assobio(t + d * 0.3, d * 0.6, 900, 2600, 0.45); }],
  multi: ["vento", (t, d) => { assobio(t, d * 0.5, 800, 2600, 0.2); corte(t + d * 0.5); corte(t + d * 0.62); }],
  massivo: ["vento", (t, d) => { assobio(t, d, 200, 900, 0.5); varios(14, (i) => corte(t + i * d * 0.042)); explosao(t + d * 0.65, 0.5); }],
  folha: ["natureza", (t, d) => { varios(8, (i, r) => chiado(t + r * d * 0.5, 0.08, 3000, 5000, 0.14, "bandpass", 2, 0.02)); corte(t + d * 0.5); }],
  parede: ["natureza", (t, d) => { varios(30, (i, r) => chiado(t + r * d * 0.7, 0.09, 2500, 4500, 0.12, "bandpass", 2, 0.02)); terra(t + d * 0.65, 0.4); }],
  rocha: ["natureza", (t, d) => { tom(t, d * 0.45, 700, 90, 0.1, "triangle", d * 0.3); terra(t + d * 0.45, 1.5); explosao(t + d * 0.45, 0.8); }],
  descarga: ["eletrica", (t, d) => raio(t, d * 0.85, 0.6)],
  onda: ["eletrica", (t, d) => { varios(4, (i) => tom(t + i * d * 0.12, 0.25, 900, 200, 0.12, "square")); raio(t + d * 0.45, d * 0.45); }],
  graoraio: ["eletrica", (t, d) => { tom(t, d * 0.3, 150, 1200, 0.1, "sawtooth", d * 0.25); trovao(t + d * 0.3); raio(t + d * 0.32, 0.5); }],
  estaca: ["gelo", (t, d) => { assobio(t, d * 0.45, 1500, 5000, 0.3); gelo(t + d * 0.45, 24); chiado(t + d * 0.45, 0.35, 7000, 2000, 0.5, "highpass", 1, 0.003); }],
  nevoa: ["gelo", (t, d) => { chiado(t, d, 500, 2000, 0.4, "bandpass", 1.5, d * 0.35); gelo(t + d * 0.3, 10); gelo(t + d * 0.6, 10); }],
  raiogelo: ["gelo", (t, d) => { chiado(t, d * 0.55, 6000, 3000, 0.35, "highpass", 1, 0.05); tom(t, d * 0.55, 1800, 1200, 0.07, "sawtooth"); gelo(t + d * 0.3, 20); gelo(t + d * 0.5, 14); }],
  garra: ["metal", (t, d) => { chiado(t, d * 0.35, 1000, 7000, 0.3, "bandpass", 8, d * 0.3); metal(t + d * 0.4, 440, 0.2); metal(t + d * 0.5, 660, 0.14); }],
  pele: ["metal", (t, d) => { varios(9, (i) => metal(t + i * d * 0.06, 200 + i * 45, 0.07)); metal(t + d * 0.6, 160, 0.2); }],
  correntes: ["metal", (t, d) => { varios(34, (i, r) => metal(t + r * d * 0.6, 900 + Math.random() * 900, 0.04)); metal(t + d * 0.62, 180, 0.28); terra(t + d * 0.62, 0.3); }],
  feixe: ["luz", (t, d) => { tom(t, d * 0.9, 1400, 1250, 0.12, "sawtooth"); tom(t, d * 0.9, 700, 690, 0.12); chiado(t, 0.3, 8000, 3000, 0.25, "highpass", 1, 0.005); }],
  luzcura: ["luz", (t, d) => { sinos(t + d * 0.2, [523, 659, 784, 1047, 1319], 0.16, 1.4); chiado(t, d, 5000, 8000, 0.05, "highpass", 1, d * 0.4); }],
  canhao: ["luz", (t, d) => { tom(t, d * 0.34, 100, 1500, 0.18, "sawtooth", d * 0.25); explosao(t + d * 0.34); chiado(t + d * 0.34, d * 0.6, 3000, 900, 0.6, "lowpass", 1, 0.03); sinos(t + d * 0.34, [440, 554, 659], 0.01, d * 0.55, 0.1); }],
  bolasombra: ["escuridao", (t, d) => { sombrio(t, d * 0.55); tom(t + d * 0.55, 0.35, 900, 40, 0.25, "sawtooth"); explosao(t + d * 0.57, 0.7); sombrio(t + d * 0.57, 0.9, 0.2); }],
  absorcao: ["escuridao", (t, d) => { sombrio(t, d * 0.9, 0.25); chiado(t, d * 0.7, 100, 2500, 0.35, "bandpass", 3, d * 0.65); tom(t + d * 0.7, 0.5, 70, 45, 0.4); }],
  soco: ["escuridao", (t, d) => { sombrio(t, d * 0.45, 0.25); assobio(t, d * 0.45, 100, 700, 0.5); terra(t + d * 0.45, 1.4); explosao(t + d * 0.45); }],
  acido: ["veneno", (t, d) => { chiado(t, d * 0.6, 2500, 1500, 0.4, "bandpass", 1.5, 0.05); chiado(t + d * 0.25, d * 0.75, 6000, 4000, 0.18, "highpass", 1, 0.1); bolhas(t + d * 0.3, d * 0.6); }],
  gosma: ["veneno", (t, d) => { assobio(t, d * 0.48, 300, 900); chiado(t + d * 0.48, 0.45, 900, 120, 0.8, "lowpass", 6, 0.005); bolhas(t + d * 0.5, d * 0.4); }],
  ondaveneno: ["veneno", (t, d) => { chiado(t, d * 0.9, 200, 1400, 0.65, "lowpass", 2, d * 0.4); bolhas(t + d * 0.2, d * 0.7); splash(t + d * 0.6, 1.2); }],
  circulo: ["vida", (t, d) => { sinos(t + d * 0.1, [392, 494, 587, 784, 988], 0.12, 1.6); }],
  grandecura: ["vida", (t, d) => { [262, 330, 392, 523].forEach((f) => tom(t, d * 0.95, f, f, 0.07, "triangle", d * 0.3)); sinos(t + d * 0.25, [784, 1047, 1319, 1568, 2093], 0.22, 1.4, 0.1); }],
  purificar: ["vida", (t, d) => { sinos(t + d * 0.05, [1047, 1319, 1568, 2093], 0.04, 1.8, 0.13); chiado(t, d * 0.8, 4000, 10000, 0.1, "highpass", 1, 0.2); }],
  raizes: ["plantas", (t, d) => { madeira(t + d * 0.1, d * 0.45); terra(t + d * 0.15, 0.6); corte(t + d * 0.45); sombrio(t + d * 0.45, 0.8, 0.18); }],
  girassol: ["plantas", (t, d) => { varios(3, (i) => tom(t + i * d * 0.12, 0.3, 60, 45, 0.5)); madeira(t, d * 0.25); tom(t + d * 0.2, d * 0.2, 150, 1300, 0.14, "sawtooth", d * 0.18); explosao(t + d * 0.42, 0.8); chiado(t + d * 0.42, d * 0.45, 2800, 1200, 0.55, "lowpass", 1, 0.03); sinos(t + d * 0.42, [294, 370, 440], 0.01, d * 0.45, 0.1); }],
  espinhos: ["plantas", (t, d) => { madeira(t, d * 0.75); terra(t, 1.2); sombrio(t, d * 0.9, 0.16); }],
  fruto: ["plantas", (t, d) => { madeira(t, d * 0.25); tom(t + d * 0.38, d * 0.18, 900, 300, 0.1, "triangle"); sinos(t + d * 0.57, [523, 659, 784, 1047, 1319], 0.08, 1.5); madeira(t + d * 0.75, d * 0.2); }],
  excalibur: ["escuridao", (t, d) => { sombrio(t, d, 0.35); grito(t, d * 0.32); explosao(t + d * 0.3, 1.5); trovao(t + d * 0.31); chiado(t + d * 0.3, d * 0.6, 1800, 300, 0.7, "lowpass", 3, 0.03); raio(t + d * 0.35, d * 0.4, 0.3); }],
  slash: ["escuridao", (t, d) => { sombrio(t, d * 0.8, 0.22); assobio(t, d * 0.75, 200, 2200, 0.6); corte(t + d * 0.08); corte(t + d * 0.7); explosao(t + d * 0.72, 0.5); }],
  flechaacido: ["veneno", (t, d) => { assobio(t + d * 0.16, d * 0.28, 900, 3500); chiado(t + d * 0.44, 0.6, 2500, 900, 0.45, "bandpass", 1.5); bolhas(t + d * 0.46, d * 0.3); }],
  flechasombra: ["escuridao", (t, d) => { assobio(t + d * 0.16, d * 0.28, 300, 1500); sombrio(t + d * 0.44, d * 0.5, 0.25); explosao(t + d * 0.44, 0.45); }],
  flechaluz: ["luz", (t, d) => { assobio(t + d * 0.16, d * 0.28, 2000, 6000); sinos(t + d * 0.44, [1047, 1319, 1568], 0.03, 1, 0.12); explosao(t + d * 0.44, 0.35); }],
  flechavento: ["vento", (t, d) => { assobio(t + d * 0.16, d * 0.28, 600, 3000, 0.45); assobio(t + d * 0.44, d * 0.5, 1600, 250, 0.5); }],
  flechaagua: ["agua", (t, d) => { assobio(t + d * 0.16, d * 0.28, 500, 2500); splash(t + d * 0.44); sinos(t + d * 0.55, [784, 988, 1175], 0.08, 0.9, 0.08); }],
  flechanatureza: ["natureza", (t, d) => { sinos(t, [262, 330, 392, 523, 659], d * 0.055, 0.8, 0.07); assobio(t, d * 0.3, 200, 2000, 0.3); assobio(t + d * 0.3, d * 0.22, 900, 4000, 0.5);
    explosao(t + d * 0.52, 1.1); madeira(t + d * 0.52, d * 0.2); sinos(t + d * 0.54, [523, 659, 784, 1047, 1319], 0.07, 1.6, 0.11); }],
  arvoremae: ["plantas", (t, d) => { terra(t, 1.4); madeira(t + d * 0.15, d * 0.7); sombrio(t, d, 0.22); terra(t + d * 0.65, 0.8); }],
};

const EVENTOS = {
  condicao: (t) => sinos(t, [440, 330], 0.14, 0.5, 0.1),
  fruto: (t) => { chiado(t, 0.25, 700, 150, 0.4, "lowpass", 5, 0.005); sombrio(t, 0.8, 0.12); },
  teste: (t) => sinos(t, [523, 659, 784, 1047]),
};

export function compor(chave, t, dur) {
  const [elemento, efeito] = MAGIAS[chave];
  CONJURAR[elemento](t);
  efeito(t + 0.04, dur);
}

async function tocando(fn) {
  const v = volume();
  if (!v) return;
  try {
    if (!ctx) preparar(new AudioContext());
    if (ctx.state === "suspended") await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
    if (ctx.state !== "running") return;
    saida.gain.value = v;
    await fn(ctx.currentTime + 0.02);
  } catch (e) {
    console.warn("som:", e);
  }
}
export const tocarMagia = (chave, ms) => tocando(async (t) => {
  const nome = PROPRIOS.includes(chave) ? chave : grupoDe(chave);
  const pronto = nome && await gravacao(nome);
  if (pronto) tocarArquivo(pronto, (ATRASO[chave] ?? 0) * (ms ?? FEITICOS[chave].ms) / 1000);
  else compor(chave, t, (ms ?? FEITICOS[chave].ms) / 1000);
});
export const tocarEvento = (nome) => tocando((t) => EVENTOS[nome](t));
export const TODAS = Object.keys(MAGIAS);
