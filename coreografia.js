// Movimento das artes pintadas. Cada peça tem pose(t), com t de 0 a 1 durante a magia.
// Posições em blocos; giro em graus.
import { desenho } from "./arte.js?v=18";

const lim = (v) => Math.min(1, Math.max(0, v));
const fase = (t, i, f) => lim((t - i) / (f - i));
const suave = (k) => k * k * (3 - 2 * k);
const salta = (k) => (k <= 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2); // passa um pouco e volta
const some = (t, ini, fim = 1) => 1 - suave(fase(t, ini, fim));

export function coreografia(chave, de, para, dpi, raio) {
  const pecas = [];
  const dx = para.x - de.x, dy = para.y - de.y, len = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / len, y: dy / len };
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const R = raio / dpi;
  const rumo = (g) => ({ x: Math.cos((g * Math.PI) / 180), y: Math.sin((g * Math.PI) / 180) });
  // de(base) + deslocamento em blocos
  const em = (base, x = 0, y = 0) => ({ x: base.x + x * dpi, y: base.y + y * dpi });
  const por = (nome, largura, pose, { camada = "ATTACHMENT", z = 2 } = {}) => {
    const item = desenho(nome, largura).position(de).layer(camada).zIndex(z).disableHit(true).locked(true).visible(false).build();
    pecas.push({ item, pose });
  };

  if (chave.startsWith("flecha")) flecha(chave.slice(6));
  function flecha(e) {
    const grande = e === "natureza";
    const sai = grande ? 0.3 : 0.16, chega = grande ? 0.52 : 0.44;
    // usada em si mesmo: a flecha cai de cima
    const longe = Math.hypot(dx, dy) > dpi * 0.3;
    const ini = longe ? de : em(para, 0, -2.5);
    const vx = para.x - ini.x, vy = para.y - ini.y, dist = Math.hypot(vx, vy);
    const u = { x: vx / dist, y: vy / dist }, g = (Math.atan2(vy, vx) * 180) / Math.PI;
    const noAr = (p) => ({ x: ini.x + vx * p, y: ini.y + vy * p });
    // puxando a corda: a flecha aparece, recua e treme
    por(`${e}-flecha`, grande ? 2.6 : 1.7, (t) => {
      const k = fase(t, 0, sai), recua = suave(k) * 0.35 - 0.6;
      return { ...em(ini, u.x * -recua, u.y * -recua), giro: g + Math.sin(t * 140) * 3 * k, escala: t < sai ? salta(fase(t, 0, sai * 0.6)) : 0 };
    }, { z: 3 });
    // voo
    por(`${e}-rastro`, grande ? 3.8 : 2.3, (t) => {
      const k = fase(t, sai, chega), p = k * k * 0.4 + k * 0.6;
      return { ...noAr(p), giro: g, escala: t >= sai ? some(t, chega, chega + 0.05) : 0,
        escalaY: (1 + Math.sin(t * 70) * 0.08) * some(t, chega, chega + 0.05) };
    }, { z: 4 });
    const R2 = e === "vento" ? R * 2.4 : grande ? 5.4 : 2.9;
    // anel no chão
    por(`${e}-anel`, R2, (t) => {
      const k = fase(t, chega, chega + 0.16);
      return { ...em(para, 0, 0.3), escala: k ? salta(k) * some(t, 0.82) * (1 + Math.sin(t * 24) * 0.04) : 0,
        giro: e === "natureza" || e === "luz" ? (t - chega) * 60 : Math.sin(t * 16) * 7 };
    }, { camada: "ATTACHMENT", z: 2 });
    // explosão
    por(`${e}-impacto`, e === "vento" ? R * 1.5 : grande ? 3.6 : 2.1, (t) => {
      const k = fase(t, chega, chega + 0.13), fim = grande ? 0.86 : 0.68;
      return { ...em(para, 0, -0.15), escala: k ? salta(k) * some(t, fim) : 0,
        escalaY: k ? salta(k) * some(t, fim) * (1 + (1 - fase(t, chega, fim)) * 0.15) : 0 };
    }, { z: 5 });
    if (grande) {
      for (let i = 0; i < 4; i++) { // flechas de vinha girando em volta do alvo
        por("natureza-rastro", 2, (t) => {
          const k = fase(t, 0.55, 0.9), a = i * 90 + 250 * k, v = rumo(a), r = 0.5 + 2 * suave(k);
          return { ...em(para, v.x * r, v.y * r), giro: a + 100, escala: k ? salta(fase(t, 0.55, 0.66)) * some(t, 0.76, 0.92) : 0 };
        }, { z: 3 });
      }
    }
  }
  if (chave === "crisantemos") {
    por("crisantemos", R * 2.15, (t) => ({ ...de, escala: salta(fase(t, 0.02, 0.42)) * some(t, 0.86), giro: -25 + 40 * t }), { camada: "DRAWING" });
  }
  if (chave === "campoespinhos") {
    por("espinhal", R * 2.15, (t) => ({ ...de, escala: salta(fase(t, 0.02, 0.5)), giro: -18 * (1 - fase(t, 0, 0.5)) }), { camada: "DRAWING" });
  }
  if (chave === "cipo") {
    const blocos = len / dpi;
    [-2, -1, 0, 1, 2].forEach((n, i) => por("cipo", blocos, (t) => {
      const k = fase(t, 0.03 + i * 0.05, 0.36 + i * 0.05);
      const chicotada = Math.sin(t * 22 + i * 1.9) * 9 * (1 - t);
      const e = salta(k) * some(t, 0.76);
      return { ...de, escala: e, escalaY: e * (n % 2 ? -0.8 : 0.9), giro: ang + n * 11 + chicotada + (1 - k) * n * 25 };
    }, { z: 2 + (i % 2) }));
  }
  if (chave === "libertador") {
    por("petalas", 2.5, (t) => {
      const k = suave(fase(t, 0.02, 0.55));
      return { ...em(de, dir.x * (0.7 + 0.45 * k), dir.y * (0.7 + 0.45 * k)), escala: (0.45 + 0.65 * k) * some(t, 0.7), giro: ang - 100 + 125 * k };
    });
  }
  if (chave === "trovejante") {
    for (const [largura, atraso, volta] of [[2.8, 0, 1], [2, 0.07, -1]]) {
      por("petalas", largura, (t) => {
        const k = fase(t, 0.38 + atraso, 0.75 + atraso);
        return { ...para, escala: k ? (0.4 + salta(k) * 0.75) * some(t, 0.78) : 0, giro: volta * 260 * k };
      });
    }
  }
  if (chave === "torpedo") {
    por("torpedo", 3.4, (t) => {
      const p = suave(fase(t, 0.04, 0.55)) * len - 1.3 * dpi;
      return { x: de.x + dir.x * p, y: de.y + dir.y * p, escala: salta(fase(t, 0, 0.16)) * some(t, 0.56, 0.8),
        escalaY: salta(fase(t, 0, 0.16)) * some(t, 0.56, 0.8) * (1 + Math.sin(t * 60) * 0.1), giro: ang };
    });
  }
  if (chave === "ventoetereo") {
    por("torpedo", 2.2, (t) => {
      const p = suave(fase(t, 0.03, 0.45)) * len - 0.5 * dpi;
      return { x: de.x + dir.x * p, y: de.y + dir.y * p, escala: salta(fase(t, 0, 0.14)) * (t < 0.46 ? 1 : 0), giro: ang };
    });
    por("redemoinho", 2.6, (t) => {
      const k = fase(t, 0.44, 1);
      return { ...para, escala: k ? salta(fase(t, 0.44, 0.62)) * some(t, 0.72) : 0, giro: k * 420 };
    });
  }
  if (chave === "tornado") {
    [[R * 2.3, 0, 520, 2], [R * 1.35, 60, 900, 3]].forEach(([largura, giro0, voltas, z], i) => {
      por("redemoinho", largura, (t) => ({ ...para, escala: salta(fase(t, i * 0.08, 0.42 + i * 0.08)), giro: giro0 + voltas * t }), { z });
    });
  }
  if (chave === "brisa") {
    for (let i = 0; i < 5; i++) {
      por("brisa", 2.6, (t) => {
        const g = i * 72 + 190 * t, r = R * 0.75 * suave(fase(t, 0, 0.65)), v = rumo(g);
        return { ...em(de, v.x * r, v.y * r), escala: salta(fase(t, 0.02, 0.3)) * some(t, 0.72), giro: g + 90 };
      });
    }
  }
  if (chave === "ventos") {
    for (let i = 0; i < 3; i++) {
      por("brisa", 1.4, (t) => {
        const g = i * 120 + 520 * t, v = rumo(g), r = 0.65;
        return { ...em(para, v.x * r, v.y * r), escala: salta(fase(t, 0.22, 0.42)) * some(t, 0.78), giro: g + 90 };
      });
    }
  }
  if (chave === "esmagar") {
    por("rocha", 1.9, (t) => {
      const k = fase(t, 0, 0.32), bate = fase(t, 0.32, 0.46);
      const amassa = Math.sin(bate * Math.PI) * 0.22;
      const e = (t < 0.32 ? 1.7 - 0.7 * k * k : 1) * some(t, 0.78) * fase(t, 0, 0.06);
      return { ...em(para, 0, -3.4 * (1 - k * k)), escala: e * (1 + amassa), escalaY: e * (1 - amassa), giro: -30 * (1 - k) };
    });
  }
  if (chave === "montanha") {
    for (let j = 0; j < 11; j++) { // mesmas posições usadas no brilho (shaders.js)
      const a = j * 2.39996, d = 1 + ((j * 0.618) % 1) * (R - 1.1), atraso = ((j * 0.377) % 1) * 0.45;
      const alvo = em(para, Math.cos(a) * d, Math.sin(a) * d);
      por("rocha", 0.8 + (j % 3) * 0.22, (t) => {
        const k = fase(t, atraso, atraso + 0.3);
        const e = k > 0 ? (1.6 - 0.6 * k * k) * some(t, 0.84) : 0;
        return { ...em(alvo, 0, -3.5 * (1 - k * k)), escala: e, giro: (j * 67) % 360 + 50 * (1 - k) };
      });
    }
  }
  return pecas;
}
