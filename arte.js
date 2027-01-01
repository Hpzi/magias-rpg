// Desenhos (PNG) usados como itens de imagem. [largura px, altura px, âncora x, âncora y]
import { buildImage } from "./comum.js?v=17";
const ARTE = {
  escudo: [256, 256, 0.5, 0.500],
  arvore: [1024, 1100, 0.5, 0.860],
  fruteira: [1024, 1100, 0.5, 0.860],
  girassol: [1024, 1200, 0.5, 0.358],
  raiz: [384, 384, 0.5, 0.500],
  espinhos: [1536, 1536, 0.5, 0.500],
  fruto: [256, 256, 0.5, 0.500],
  parede: [384, 384, 0.5, 0.500],
  cura: [512, 128, 0.5, 0.500],
  vida: [512, 128, 0.5, 0.500],
  restaurar: [512, 128, 0.5, 0.500],
  vigor: [512, 128, 0.5, 0.500],
  pureza: [512, 128, 0.5, 0.500],
};
// largura = tamanho em blocos do grid
export function desenho(nome, largura) {
  const [w, h, x, y] = ARTE[nome];
  return buildImage({ url: new URL(`arte-${nome}.png`, import.meta.url).href, mime: "image/png", width: w, height: h },
    { dpi: w / largura, offset: { x: w * x, y: h * y } });
}
