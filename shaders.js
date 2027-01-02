// Unidades dentro dos shaders: 1.0 = um bloco do grid.
// a = origem, b = destino, r = raio/meia-largura, t = 0..1, q = ângulo do cone
const BASE = `
uniform float2 size;
uniform float t;
uniform float u;
uniform float ax; uniform float ay;
uniform float bx; uniform float by;
uniform float r;
uniform float q;
float h(float n) { return fract(sin(n * 12.9898) * 437.5453); }
float nz(float2 p) {
  float2 i = floor(p); float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = i.x + i.y * 57.0;
  return mix(mix(h(n), h(n + 1.0), f.x), mix(h(n + 57.0), h(n + 58.0), f.x), f.y);
}
float fbm(float2 p) { return nz(p) * 0.55 + nz(p * 2.1) * 0.3 + nz(p * 4.3) * 0.15; }
float sat(float x) { return clamp(x, 0.0, 1.0); }
float ss(float e0, float e1, float x) { return smoothstep(e0, e1, x); }
float fill(float d) { return 1.0 - smoothstep(-0.025, 0.025, d); }
float glow(float d, float k) { return exp(-max(d, 0.0) * k); }
float seg(float2 p, float2 a, float2 b) {
  float2 pa = p - a; float2 ba = b - a;
  return length(pa - ba * sat(dot(pa, ba) / max(dot(ba, ba), 0.0001)));
}
float2 rot(float2 p, float a) { float c = cos(a); float s = sin(a); return float2(p.x * c - p.y * s, p.x * s + p.y * c); }
half4 over(half4 d, float3 c, float a) { a = sat(a); return half4(c * a + d.rgb * (1.0 - a), a + d.a * (1.0 - a)); }
half4 luz(half4 d, float3 c, float a) { a = sat(a); return half4(min(d.rgb + c * a, float3(1.0)), sat(d.a + a * (1.0 - d.a))); }
float3 fogoCor(float v) {
  float3 c = mix(float3(0.7, 0.05, 0.0), float3(1.0, 0.5, 0.02), ss(0.15, 0.6, v));
  return mix(c, float3(1.0, 0.95, 0.65), ss(0.65, 1.0, v));
}
float cruz(float2 p, float s) {
  p = abs(p);
  float d = min(max(p.x - s, p.y - s * 0.32), max(p.x - s * 0.32, p.y - s));
  return fill(d);
}
float estrela(float2 p, float s) {
  p = abs(p);
  return sat(glow(p.x * 6.0 + p.y, 9.0 / s) + glow(p.y * 6.0 + p.x, 9.0 / s));
}
`;

const MAIN = (corpo) => BASE + `
half4 main(float2 coord) {
  float2 p = coord / u;
  float2 a = float2(ax, ay);
  float2 b = float2(bx, by);
  float2 ab = b - a;
  float len = max(length(ab), 0.001);
  float2 dir = ab / len;
  float2 nor = float2(-dir.y, dir.x);
  float s = dot(p - a, dir);
  float n = dot(p - a, nor);
  float2 w = p - b;
  float d = length(w);
  float ang = atan(w.y, w.x);
  half4 o = half4(0.0);
  ${corpo}
  return o;
}
`;

export const EFEITOS = {
// ---------- FOGO ----------
bolinha: MAIN(`
  float voo = sat(t / 0.3);
  float2 c = mix(a, b, voo * voo);
  if (t < 0.3) {
    float tras = dot(p - c, -dir);
    float lado = dot(p - c, nor);
    float rabo = glow(abs(lado) + fbm(p * 6.0 - dir * t * 40.0) * 0.18 - 0.08, 12.0) * step(0.0, tras) * (1.0 - ss(0.0, 1.8, tras));
    o = over(o, fogoCor(rabo * 0.8), rabo);
    float bola = sat(1.2 - length(p - c) / 0.32 + (fbm(p * 9.0 + t * 30.0) - 0.5));
    o = over(o, fogoCor(bola), ss(0.0, 0.4, bola));
    o = luz(o, float3(1.0, 0.4, 0.0), glow(length(p - c), 4.0) * 0.5);
  } else {
    float k = (t - 0.3) / 0.7;
    float raio = r * ss(0.0, 0.22, k);
    float turb = fbm(w * 3.5 - float2(0.0, -k * 6.0)) - 0.5;
    float v = sat((1.0 - (d + turb * 0.9) / max(raio, 0.01)) * 1.7) * (1.0 - ss(0.3, 0.75, k));
    float fum = sat(1.0 - abs(d - raio * (0.7 + k * 0.4)) / 0.45 + turb) * ss(0.2, 0.5, k) * (1.0 - ss(0.6, 1.0, k));
    o = over(o, float3(0.18, 0.14, 0.13), fum * 0.55);
    o = over(o, fogoCor(v), ss(0.0, 0.3, v));
    float anel = glow(abs(d - r * 1.25 * ss(0.0, 0.3, k)), 14.0) * (1.0 - ss(0.1, 0.35, k));
    o = luz(o, float3(1.0, 0.75, 0.35), anel);
    o = luz(o, float3(1.0, 0.9, 0.7), glow(d, 2.0 / r) * (1.0 - ss(0.0, 0.12, k)));
    for (int i = 0; i < 34; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * r * (0.35 + h(j + 3.0) * 0.9) * ss(0.0, 0.8, k);
      pos.y -= k * k * (0.3 + h(j + 9.0) * 0.8);
      float br = glow(length(w - pos) - 0.012, 28.0) * ss(0.02, 0.15, k) * (1.0 - ss(0.55 + h(j + 5.0) * 0.3, 1.0, k));
      o = luz(o, fogoCor(0.55 + h(j) * 0.4), br);
    }
  }
`),
fatuo: MAIN(`
  float voo = ss(0.0, 0.55, t);
  float onda = sin(voo * 9.42) * 0.55 * (1.0 - voo) * (h(len) > 0.5 ? 1.0 : -1.0);
  float2 c = mix(a, b, voo) + nor * onda;
  if (t < 0.55) {
    for (int i = 0; i < 14; i++) {
      float j = float(i);
      float v2 = sat(voo - j * 0.028);
      float2 c2 = mix(a, b, v2) + nor * sin(v2 * 9.42) * 0.55 * (1.0 - v2) * (h(len) > 0.5 ? 1.0 : -1.0);
      o = luz(o, mix(float3(1.0, 0.75, 0.2), float3(0.9, 0.15, 0.0), j / 14.0), glow(length(p - c2) - 0.13 * (1.0 - j / 14.0), 16.0) * 0.45);
    }
    float2 f = p - c;
    float chama = sat(1.0 - length(f * float2(1.0, f.y < 0.0 ? 0.6 : 1.2)) / 0.3 + (fbm(f * 8.0 + float2(0.0, t * 40.0)) - 0.5) * 0.9);
    o = over(o, fogoCor(chama + 0.1), ss(0.0, 0.35, chama));
    o = luz(o, float3(1.0, 0.95, 0.8), glow(length(f), 16.0));
  } else {
    float k = (t - 0.55) / 0.45;
    float2 f = w;
    f.y *= f.y < 0.0 ? 0.55 : 1.3;
    float turb = fbm(w * 4.0 + float2(0.0, k * 9.0));
    float v = sat(1.25 - length(f) / (0.55 * ss(0.0, 0.2, k) + 0.05) + (turb - 0.5) * 1.3) * (1.0 - ss(0.6, 1.0, k));
    o = over(o, fogoCor(v), ss(0.0, 0.35, v));
    for (int i = 0; i < 12; i++) {
      float j = float(i);
      float2 pos = float2((h(j) - 0.5) * 1.0, 0.3 - fract(k + h(j + 2.0)) * 1.1);
      o = luz(o, float3(1.0, 0.6, 0.1), glow(length(w - pos), 30.0) * (1.0 - k));
    }
  }
`),
chamas: MAIN(`
  float a2 = abs(atan(n, s));
  float dist = length(p - a);
  float frente = len * ss(0.0, 0.25, t);
  float some = 1.0 - ss(0.7, 1.0, t);
  float base = len * ss(0.65, 1.0, t);
  float2 nq = float2(dist * 3.2 - t * 16.0, atan(n, s) * 7.0);
  float turb = fbm(nq) * 0.7 + fbm(nq * 2.0 + 7.0) * 0.3;
  float borda = 1.0 - ss(q * 0.45, q * 1.05, a2 + (turb - 0.5) * 0.3);
  float ponta = 1.0 - ss(frente * 0.7, frente + 0.05, dist + (turb - 0.5) * 0.8);
  float v = borda * ponta * ss(base - 0.3, base + 0.1, dist) * (0.25 + turb * 1.4);
  v *= mix(1.15, 0.8, dist / len);
  o = over(o, fogoCor(sat(v)), ss(0.1, 0.45, v) * (0.35 + 0.65 * some));
  o = luz(o, float3(1.0, 0.85, 0.5), glow(dist, 4.0) * some);
  for (int i = 0; i < 24; i++) {
    float j = float(i);
    float fase = fract(t * 2.2 + h(j));
    float g = (h(j + 4.0) - 0.5) * q * 2.3;
    float2 pos = a + rot(dir, g) * fase * len * 1.15;
    o = luz(o, float3(1.0, 0.65, 0.15), glow(length(p - pos) - 0.01, 32.0) * (1.0 - fase) * some);
  }
`),
// ---------- ÁGUA ----------
chicote: MAIN(`
  float ext = ss(0.0, 0.38, t);
  float x = sat(s / len);
  float amp = (1.0 - ss(0.2, 0.42, t)) * 0.9 + 0.04;
  float lado = h(len * 3.0) > 0.5 ? 1.0 : -1.0;
  float y = sin(x * 7.5 - t * 26.0) * amp * sin(x * 3.1416) * lado;
  float esp = mix(0.14, 0.035, x / max(ext, 0.01));
  float dc = abs(n - y) - esp;
  float vivo = step(0.0, s) * step(s, len * ext) * (1.0 - ss(0.45, 0.65, t));
  float brilho = fbm(float2(s * 7.0 - t * 30.0, n * 9.0));
  o = over(o, mix(float3(0.02, 0.3, 0.8), float3(0.45, 0.85, 1.0), brilho), fill(dc) * vivo * 0.95);
  o = over(o, float3(0.92, 0.98, 1.0), fill(abs(n - y + esp * 0.45) - 0.016) * vivo);
  o = luz(o, float3(0.2, 0.6, 1.0), glow(dc, 14.0) * vivo * 0.45);
  float k = sat((t - 0.38) / 0.62);
  if (t > 0.38) {
    o = luz(o, float3(0.85, 0.95, 1.0), glow(d, 6.0) * (1.0 - ss(0.0, 0.15, k)));
    float coroa = abs(d - ss(0.0, 0.35, k) * 0.85) - 0.06 * (1.0 - k) + (nz(float2(ang * 9.0, k * 5.0)) - 0.5) * 0.14;
    o = over(o, float3(0.6, 0.88, 1.0), fill(coroa) * (1.0 - ss(0.2, 0.55, k)));
    o = over(o, float3(0.15, 0.5, 0.9), fill(d - 0.55 + (fbm(w * 5.0) - 0.5) * 0.5) * 0.4 * (1.0 - ss(0.4, 1.0, k)));
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * (0.3 + h(j + 2.0)) * ss(0.0, 0.6, k);
      pos.y += k * k * 0.5;
      o = over(o, float3(0.55, 0.85, 1.0), fill(length(w - pos) - 0.05 * (1.0 - k) * (0.5 + h(j + 6.0))) * (1.0 - ss(0.5, 1.0, k)));
    }
  }
`),
aguacura: MAIN(`
  float voo = ss(0.0, 0.22, t);
  for (int i = 0; i < 10; i++) {
    float j = float(i);
    float v2 = sat(voo - j * 0.04);
    float2 c = mix(a, b, v2) + nor * sin(v2 * 12.0 + j) * 0.12;
    o = over(o, float3(0.35, 0.75, 1.0), fill(length(p - c) - 0.14 * (1.0 - j / 11.0)) * (1.0 - ss(0.2, 0.28, t)) * 0.9);
  }
  if (t > 0.2 && t < 0.62) {
    float raio = 0.75 * ss(0.2, 0.38, t) * (1.0 + sin(t * 40.0) * 0.03);
    float borda = d - raio - sin(ang * 5.0 + t * 30.0) * 0.035;
    float caust = pow(fbm(w * 5.0 + float2(t * 7.0, -t * 5.0)), 2.0);
    float3 cor = mix(float3(0.05, 0.4, 0.85), float3(0.5, 0.95, 0.95), sat(caust * 2.2));
    o = over(o, cor, fill(borda) * (0.3 + 0.55 * ss(0.3, 1.0, d / max(raio, 0.01))));
    o = over(o, float3(0.85, 0.97, 1.0), fill(abs(borda) - 0.025));
    o = over(o, float3(1.0), fill(length((w - float2(-0.3, -0.33) * raio / 0.75) * float2(1.0, 1.8)) - 0.11));
  }
  if (t >= 0.62) {
    float k = (t - 0.62) / 0.38;
    o = luz(o, float3(0.6, 1.0, 0.8), glow(d, 3.0) * (1.0 - ss(0.0, 0.3, k)));
    o = luz(o, float3(0.2, 1.0, 0.45), glow(abs(d - 0.75 - k * 0.6), 16.0) * (1.0 - k));
    for (int i = 0; i < 20; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * (0.2 + h(j + 1.0) * 0.8) * ss(0.0, 0.5, k);
      pos.y -= k * (0.2 + h(j + 8.0) * 0.5);
      float fade = 1.0 - ss(0.6, 1.0, k);
      if (i < 9) o = over(o, float3(0.35, 1.0, 0.45), cruz(w - pos, 0.07 + h(j) * 0.07) * fade);
      else o = luz(o, float3(0.6, 1.0, 0.6), estrela(w - pos, 0.25) * fade);
    }
  }
`),
explagua: MAIN(`
  float voo = ss(0.0, 0.45, t);
  float2 c = mix(a, b, voo);
  if (t < 0.55) {
    float raio = mix(0.2, r * 0.7, voo) + ss(0.45, 0.55, t) * r * 0.15;
    float2 f = p - c;
    float borda = length(f) - raio - sin(atan(f.y, f.x) * 6.0 + t * 35.0) * 0.04 * (1.0 + 2.0 * ss(0.4, 0.55, t));
    float redemoinho = fbm(rot(f, length(f) * 3.0 - t * 14.0) * 3.0);
    o = over(o, mix(float3(0.02, 0.2, 0.65), float3(0.4, 0.8, 1.0), redemoinho), fill(borda) * 0.8);
    o = over(o, float3(0.85, 0.97, 1.0), fill(abs(borda) - 0.03));
    o = over(o, float3(1.0), fill(length((f + raio * 0.42) * float2(1.0, 1.7)) - raio * 0.14));
  } else {
    float k = (t - 0.55) / 0.45;
    float fr = r * ss(0.0, 0.3, k);
    float turb = fbm(w * 4.0 - dir) - 0.5;
    o = over(o, float3(0.1, 0.45, 0.85), fill(d - fr + turb * 0.6) * 0.55 * (1.0 - ss(0.35, 1.0, k)));
    o = over(o, float3(0.8, 0.95, 1.0), fill(abs(d - fr + turb * 0.5) - 0.13 * (1.0 - k)) * (1.0 - ss(0.4, 0.8, k)));
    o = over(o, float3(0.5, 0.85, 1.0), fill(abs(d - r * ss(0.1, 0.6, k) * 0.65) - 0.04) * (1.0 - ss(0.4, 0.8, k)));
    o = luz(o, float3(0.9, 0.97, 1.0), glow(d, 2.0) * (1.0 - ss(0.0, 0.2, k)));
    for (int i = 0; i < 34; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * r * (0.5 + h(j + 2.0) * 0.8) * ss(0.0, 0.55, k);
      o = over(o, float3(0.65, 0.9, 1.0), fill(seg(w, pos, pos * (0.85 + 0.15 * k)) - 0.04 * (1.0 - k)) * (1.0 - ss(0.55, 1.0, k)));
    }
  }
`),
// ---------- VENTO ----------
corte: MAIN(`
  float voo = ss(0.0, 0.5, t);
  if (t < 0.52) {
    float2 f = float2(s - len * voo, n);
    float lua = max(length(f + float2(0.45, 0.0)) - 0.62, -(length(f + float2(0.72, 0.0)) - 0.66));
    o = luz(o, float3(0.55, 1.0, 0.85), glow(lua, 12.0) * 0.6);
    o = over(o, float3(0.93, 1.0, 0.98), fill(lua));
    float risco = glow(abs(abs(n) - 0.3 - 0.05 * sin(s * 6.0)), 40.0) + glow(abs(n), 30.0) * 0.6;
    float atras = len * voo - s;
    o = over(o, float3(0.75, 0.98, 0.92), risco * step(0.0, s) * step(0.15, atras) * (1.0 - ss(0.3, 1.8, atras)));
  } else {
    float k = (t - 0.52) / 0.48;
    float2 f = rot(w, -0.8);
    float esp = 0.09 * sat(1.0 - abs(f.x) / 0.85) * (1.0 - k);
    float risco = abs(f.y) - esp;
    o = luz(o, float3(0.5, 1.0, 0.85), glow(risco, 14.0) * (1.0 - k) * step(abs(f.x), 0.9 * ss(0.0, 0.2, k)));
    o = over(o, float3(1.0), fill(risco) * step(f.x, -0.9 + 1.8 * ss(0.0, 0.2, k)) * step(0.001, esp));
    o = over(o, float3(0.8, 1.0, 0.95), fill(abs(d - k * 1.0) - 0.03 * (1.0 - k)) * ss(0.3, 0.8, nz(float2(ang * 4.0, k * 6.0))) * (1.0 - k));
  }
`),
passos: MAIN(`
  float fade = ss(0.0, 0.15, t) * (1.0 - ss(0.75, 1.0, t));
  for (int i = 0; i < 5; i++) {
    float j = float(i);
    float raio = 0.3 + j * 0.13 + 0.3 * (1.0 - ss(0.0, 0.5, t));
    float g = fract((ang + j * 1.9 - t * (22.0 - j * 2.0)) / 6.2832);
    float traco = glow(abs(d - raio - g * 0.14), 34.0) * ss(0.25, 1.0, g);
    o = over(o, mix(float3(0.5, 0.95, 0.85), float3(1.0), g), traco * fade);
  }
  for (int i = 0; i < 12; i++) {
    float j = float(i);
    float f = fract(t * 2.0 + h(j));
    float x = (h(j + 3.0) - 0.5) * 1.3;
    float y = 0.7 - f * 1.5;
    o = luz(o, float3(0.7, 1.0, 0.9), glow(seg(w, float2(x, y), float2(x, y + 0.22)), 45.0) * (1.0 - f) * fade);
  }
`),
multi: MAIN(`
  float voo = ss(0.0, 0.5, t);
  float curva = sin(voo * 3.1416) * (h(bx * 7.0 + by) - 0.5) * 2.2;
  float2 c = mix(a, b, voo) + nor * curva;
  if (t < 0.52) {
    float2 f = rot(p - c, -atan(dir.y, dir.x) - t * 38.0);
    float lua = max(length(f) - 0.36, -(length(f + float2(0.2, 0.0)) - 0.34));
    o = luz(o, float3(0.45, 1.0, 0.8), glow(lua, 11.0) * 0.6);
    o = over(o, float3(0.92, 1.0, 0.97), fill(lua));
  } else {
    float k = (t - 0.52) / 0.48;
    for (int i = 0; i < 2; i++) {
      float2 f = rot(w, h(bx + float(i) * 3.3) * 6.28);
      float esp = 0.07 * sat(1.0 - abs(f.x) / 0.75) * (1.0 - k);
      o = luz(o, float3(0.5, 1.0, 0.85), glow(abs(f.y) - esp, 16.0) * (1.0 - k) * step(abs(f.x), 0.75));
      o = over(o, float3(1.0), fill(abs(f.y) - esp) * step(0.002, esp));
    }
  }
`),
massivo: MAIN(`
  float fade = 1.0 - ss(0.8, 1.0, t);
  float gira = fbm(rot(w, d * 3.0 - t * 18.0) * 3.0);
  o = over(o, float3(0.6, 0.95, 0.85), ss(0.5, 0.85, gira) * (1.0 - ss(0.6, 1.5, d)) * ss(0.0, 0.2, t) * fade * 0.75);
  for (int i = 0; i < 16; i++) {
    float j = float(i);
    float ini = j * 0.038;
    float k = sat((t - ini) / 0.22);
    float2 f = rot(w, h(j) * 6.28);
    f.y += (h(j + 2.0) - 0.5) * 0.9;
    float x = -1.3 + k * 2.6;
    float esp = 0.075 * sat(1.0 - abs(f.x - x) / 0.85);
    float vivo = step(ini, t) * step(k, 0.999);
    o = luz(o, float3(0.4, 1.0, 0.8), glow(abs(f.y) - esp, 18.0) * step(abs(f.x - x), 0.85) * vivo * 0.8);
    o = over(o, float3(1.0), fill(abs(f.y) - esp) * step(0.004, esp) * vivo);
  }
  float k2 = sat((t - 0.65) / 0.35);
  if (t > 0.65) {
    float2 f = rot(w, 0.785);
    float x1 = abs(f.y) - 0.13 * sat(1.0 - abs(f.x) / 1.5) * (1.0 - k2);
    float x2 = abs(f.x) - 0.13 * sat(1.0 - abs(f.y) / 1.5) * (1.0 - k2);
    float xis = min(x1, x2);
    o = luz(o, float3(0.6, 1.0, 0.9), glow(xis, 10.0) * (1.0 - k2));
    o = over(o, float3(1.0), fill(xis) * (1.0 - ss(0.5, 1.0, k2)));
  }
`),
// ---------- NATUREZA ----------
folha: MAIN(`
  float voo = ss(0.0, 0.5, t);
  float2 c = mix(a, b, voo);
  if (t < 0.52) {
    float2 f = rot(p - c, -t * 36.0);
    float fl = max(length(f - float2(0.0, 0.3)) - 0.45, length(f + float2(0.0, 0.3)) - 0.45);
    o = luz(o, float3(0.4, 1.0, 0.2), glow(fl, 12.0) * 0.5);
    o = over(o, mix(float3(0.12, 0.5, 0.08), float3(0.55, 0.85, 0.2), sat(f.y * 5.0 + 0.5)), fill(fl));
    o = over(o, float3(0.85, 1.0, 0.6), fill(max(abs(f.y) - 0.012, abs(f.x) - 0.3)));
  } else {
    float k = (t - 0.52) / 0.48;
    float2 f = rot(w, 0.7);
    float esp = 0.07 * sat(1.0 - abs(f.x) / 0.7) * (1.0 - k);
    o = over(o, float3(0.9, 1.0, 0.7), fill(abs(f.y) - esp) * step(0.002, esp));
  }
  for (int i = 0; i < 14; i++) {
    float j = float(i);
    float nasce = h(j) * 0.5;
    float k = sat((t - nasce) / (1.0 - nasce));
    float2 pos = mix(a, b, ss(0.0, 0.5, nasce));
    pos += float2((h(j + 1.0) - 0.5) * 1.3 * k + sin(k * 9.0 + j) * 0.12, (h(j + 2.0) - 0.5) * 0.9 * k + k * k * 0.3);
    float2 f = rot(p - pos, k * 8.0 + j);
    float fl = max(length(f - float2(0.0, 0.09)) - 0.14, length(f + float2(0.0, 0.09)) - 0.14);
    o = over(o, mix(float3(0.2, 0.6, 0.1), float3(0.7, 0.85, 0.2), h(j + 7.0)), fill(fl) * step(nasce, t) * (1.0 - ss(0.6, 1.0, k)));
  }
`),
parede: MAIN(`
  for (int i = 0; i < 36; i++) {
    float j = float(i);
    float k = ss(h(j) * 0.3, 0.75, t);
    float2 fim = float2(h(j + 1.0) - 0.5, h(j + 2.0) - 0.5) * 0.9;
    float g = h(j + 3.0) * 6.28 + (1.0 - k) * 9.0;
    float2 pos = mix(float2(cos(g), sin(g)) * 1.4, fim, k);
    float2 f = rot(w - pos, g);
    float fl = max(length(f - float2(0.0, 0.11)) - 0.18, length(f + float2(0.0, 0.11)) - 0.18);
    o = over(o, mix(float3(0.08, 0.35, 0.07), float3(0.45, 0.75, 0.18), h(j + 4.0)), fill(fl) * ss(0.0, 0.15, t) * (1.0 - ss(0.85, 1.0, t)));
  }
  float2 aw = abs(w);
  o = luz(o, float3(0.5, 1.0, 0.3), glow(abs(max(aw.x, aw.y) - 0.5), 14.0) * ss(0.6, 0.75, t) * (1.0 - ss(0.8, 1.0, t)));
`),
rocha: MAIN(`
  float queda = sat(t / 0.45);
  float k = sat((t - 0.45) / 0.55);
  float fade = 1.0 - ss(0.75, 1.0, t);
  o = over(o, float3(0.0), fill(d - r * 0.85 * queda) * 0.45 * queda * (1.0 - step(0.45, t)) + fill(d - r * 0.8) * 0.25 * step(0.45, t) * fade);
  if (t >= 0.45) {
    float g = ang * 7.0 / 6.2832;
    float racha = abs(fract(g + (fbm(w * 3.0) - 0.5) * 1.6) - 0.5);
    o = over(o, float3(0.12, 0.07, 0.03), fill(racha * d - 0.035 * (1.0 - d / (r * 1.6))) * step(d, r * 1.5 * ss(0.0, 0.12, k)) * fade);
  }
  float esc = mix(2.2, 1.0, queda * queda);
  float2 c = w - float2(0.0, -(1.0 - queda * queda) * 4.0);
  float pedra = length(c) - r * 0.78 * esc * (0.82 + fbm(float2(atan(c.y, c.x) * 2.5, 3.0)) * 0.35);
  float tex = fbm(c * 4.5 / esc);
  float3 cor = mix(float3(0.22, 0.18, 0.15), float3(0.62, 0.55, 0.47), tex) * (1.0 - sat(dot(c, float2(0.5, 0.7)) / r) * 0.45);
  cor = mix(cor, float3(0.08), ss(0.04, 0.0, abs(tex - 0.5)));
  o = over(o, cor, fill(pedra) * fade);
  o = over(o, float3(0.08, 0.05, 0.03), fill(abs(pedra) - 0.03) * fade);
  if (t >= 0.45) {
    float poeira = sat(1.0 - abs(d - r * (0.8 + k * 1.0)) / (0.2 + k * 0.4) + (fbm(w * 4.0 + k * 3.0) - 0.5) * 1.4);
    o = over(o, float3(0.65, 0.55, 0.42), poeira * (1.0 - ss(0.1, 0.8, k)) * 0.8);
    for (int i = 0; i < 18; i++) {
      float j = float(i);
      float g = h(j) * 6.28;
      float2 pos = float2(cos(g), sin(g)) * r * (0.9 + h(j + 1.0) * 0.8) * ss(0.0, 0.4, k);
      float2 f = rot(w - pos, j + k * 5.0);
      o = over(o, float3(0.35, 0.28, 0.22), fill(max(abs(f.x), abs(f.y)) - 0.05 - h(j + 2.0) * 0.06) * step(r * 0.7, length(pos)) * fade);
    }
  }
`),
// ---------- ELÉTRICA ----------
descarga: MAIN(`
  float x = sat(s / len);
  float quadro = floor(t * 16.0);
  float env = sin(x * 3.1416);
  float frente = step(s, len * ss(0.0, 0.18, t)) * step(0.0, s);
  float fade = 1.0 - ss(0.65, 1.0, t);
  for (int i = 0; i < 3; i++) {
    float j = float(i);
    float y = ((nz(float2(s * 2.6 + j * 31.0, quadro * 7.0)) - 0.5) * 1.1 + (nz(float2(s * 8.0 + j * 17.0, quadro * 3.0)) - 0.5) * 0.3) * env;
    float dl = abs(n - y);
    o = luz(o, float3(0.25, 0.45, 1.0), glow(dl, 10.0) * 0.5 * frente * fade);
    o = over(o, float3(0.9, 0.95, 1.0), fill(dl - (i == 0 ? 0.04 : 0.012)) * frente * fade);
  }
  float hit = ss(0.15, 0.22, t) * fade;
  float raios = ss(0.62, 0.9, nz(float2(ang * 5.0, quadro * 5.0)));
  o = luz(o, float3(0.6, 0.75, 1.0), (glow(d, 5.0) + raios * glow(d - 0.4, 6.0) * step(d, 1.0)) * hit);
`),
onda: MAIN(`
  float quadro = floor(t * 18.0);
  float a2 = abs(atan(n, s));
  float dist = length(p - a);
  for (int i = 0; i < 4; i++) {
    float j = float(i);
    float fr = (t * 2.0 - j * 0.13) * len;
    float serr = (nz(float2(atan(n, s) * 22.0, quadro + j * 9.0)) - 0.5) * 0.35;
    float dl = abs(dist - fr + serr);
    float vis = step(0.2, fr) * step(fr, len) * (1.0 - ss(0.3, 0.55, a2));
    o = luz(o, float3(0.55, 0.35, 1.0), glow(dl, 11.0) * vis * 0.8);
    o = over(o, float3(1.0, 1.0, 0.75), fill(dl - 0.025) * vis);
  }
  float prende = ss(0.45, 0.55, t) * (1.0 - ss(0.8, 1.0, t));
  for (int i = 0; i < 3; i++) {
    float j = float(i);
    float raio = 0.5 + (nz(float2(cos(ang) * 4.0 + j * 7.0, sin(ang) * 4.0 + quadro)) - 0.5) * 0.45;
    float dl = abs(d - raio);
    o = luz(o, float3(0.7, 0.55, 1.0), glow(dl, 16.0) * prende * 0.8);
    o = over(o, float3(1.0, 1.0, 0.7), fill(dl - 0.012) * prende);
  }
`),
graoraio: MAIN(`
  float quadro = floor(t * 20.0);
  float carga = ss(0.0, 0.3, t) * (1.0 - step(0.3, t));
  o = over(o, float3(0.05, 0.05, 0.18), fill(d - r * 1.2) * 0.45 * ss(0.0, 0.25, t) * (1.0 - ss(0.6, 1.0, t)));
  o = luz(o, float3(0.5, 0.65, 1.0), glow(abs(d - r * (1.0 - carga)), 18.0) * carga);
  if (t >= 0.3) {
    float k = (t - 0.3) / 0.7;
    float alt = b.y - p.y;
    float x = (nz(float2(alt * 1.8, quadro * 9.0)) - 0.5) * 1.1 * sat(alt) + (nz(float2(alt * 6.0, quadro * 4.0)) - 0.5) * 0.25 * sat(alt * 2.0);
    float dl = abs(w.x - x);
    float col = step(0.0, alt) * (1.0 - ss(0.25, 0.5, k));
    o = luz(o, float3(0.3, 0.5, 1.0), glow(dl, 4.0) * col * 0.85);
    o = over(o, float3(1.0), fill(dl - 0.11 * (1.0 - k)) * col);
    float g = abs(fract(ang * 9.0 / 6.2832 + (nz(float2(d * 4.0, quadro + floor(ang * 3.0))) - 0.5) * 0.7) - 0.5);
    float galho = glow(g * d, 26.0) * step(d, r * 1.6 * ss(0.0, 0.15, k)) * (1.0 - ss(0.25, 0.75, k));
    o = luz(o, float3(0.65, 0.8, 1.0), galho);
    o = luz(o, float3(0.8, 0.9, 1.0), glow(d, 1.6) * (1.0 - ss(0.0, 0.3, k)));
    o = luz(o, float3(0.5, 0.7, 1.0), glow(abs(d - r * 1.4 * ss(0.0, 0.35, k)), 12.0) * (1.0 - ss(0.2, 0.55, k)));
  }
`),
// ---------- GELO ----------
estaca: MAIN(`
  float voo = ss(0.0, 0.45, t);
  if (t < 0.46) {
    float x = s - len * voo;
    float larg = x > 0.0 ? 0.19 * (1.0 - x / 0.55) : 0.19 * (1.0 + x / 0.75);
    float ponta = max(abs(n) - larg, max(x - 0.55, -x - 0.75));
    o = luz(o, float3(0.45, 0.8, 1.0), glow(ponta, 12.0) * 0.55);
    o = over(o, n > 0.0 ? float3(0.45, 0.75, 0.98) : float3(0.82, 0.96, 1.0), fill(ponta));
    o = over(o, float3(1.0), fill(max(abs(n) - 0.012, abs(x + 0.1) - 0.5)));
    float atras = len * voo - s;
    o = over(o, float3(0.8, 0.95, 1.0), sat(fbm(p * 9.0) - 0.35) * 1.6 * glow(abs(n), 6.0) * step(0.0, s) * step(0.6, atras) * (1.0 - ss(0.8, 2.2, atras)));
  } else {
    float k = (t - 0.46) / 0.54;
    float fade = 1.0 - ss(0.55, 1.0, k);
    o = luz(o, float3(0.8, 0.95, 1.0), glow(d, 4.0) * (1.0 - ss(0.0, 0.2, k)));
    o = over(o, float3(0.7, 0.9, 1.0), fill(d - 0.75 * ss(0.0, 0.2, k) + (fbm(w * 7.0) - 0.5) * 0.7) * 0.45 * fade);
    for (int i = 0; i < 18; i++) {
      float j = float(i);
      float g = h(j) * 6.28;
      float2 dv = float2(cos(g), sin(g));
      float2 pos = dv * (0.15 + h(j + 1.0) * 1.1) * ss(0.0, 0.45, k);
      float2 f = rot(w - pos, -g);
      float caco = abs(f.x) * 0.45 + abs(f.y) * 1.7 - (0.04 + h(j + 2.0) * 0.08);
      o = over(o, mix(float3(0.5, 0.8, 1.0), float3(0.95, 1.0, 1.0), h(j + 3.0)), fill(caco) * fade);
    }
  }
`),
nevoa: MAIN(`
  float2 c = p - a;
  float dc = length(c);
  float fr = r * ss(0.0, 0.45, t);
  float fade = 1.0 - ss(0.7, 1.0, t);
  float2 g = rot(c, dc * 0.7 - t * 2.5);
  float turb = fbm(g * 1.8 + t * 1.5) * 0.65 + fbm(g * 4.0 - t * 3.0) * 0.35;
  float nv = fill(dc - fr + (turb - 0.5) * 1.1);
  o = over(o, mix(float3(0.45, 0.7, 0.9), float3(0.95, 0.99, 1.0), turb), nv * sat(0.15 + turb * 1.1) * fade * 0.85);
  o = over(o, float3(0.9, 0.98, 1.0), glow(abs(dc - fr + (turb - 0.5) * 0.5), 12.0) * fade * 0.7);
  for (int i = 0; i < 30; i++) {
    float j = float(i);
    float g2 = h(j) * 6.28 + t * (1.5 + h(j + 1.0) * 2.0);
    float2 pos = float2(cos(g2), sin(g2)) * sqrt(h(j + 2.0)) * fr;
    float2 f = rot(c - pos, t * 5.0 + j);
    float floco = min(seg(f, float2(-0.1, 0.0), float2(0.1, 0.0)), min(seg(f, float2(-0.05, -0.087), float2(0.05, 0.087)), seg(f, float2(0.05, -0.087), float2(-0.05, 0.087))));
    o = over(o, float3(1.0), fill(floco - 0.008) * fade * ss(0.1, 0.3, t));
  }
`),
raiogelo: MAIN(`
  float frente = len * ss(0.0, 0.25, t);
  float fade = 1.0 - ss(0.7, 1.0, t);
  float dentro = step(0.0, s) * step(s, frente);
  float feixe = 1.0 - ss(0.45, 0.65, t);
  float turb = fbm(float2(s * 5.0 - t * 30.0, n * 8.0));
  o = luz(o, float3(0.3, 0.7, 1.0), glow(seg(p, a, a + dir * frente) - 0.12, 7.0) * feixe * 0.8);
  o = over(o, mix(float3(0.55, 0.85, 1.0), float3(1.0), turb), fill(abs(n) - 0.13 - (turb - 0.5) * 0.14) * dentro * feixe);
  o = over(o, float3(0.72, 0.92, 1.0), fill(abs(n) - r * (0.5 + fbm(p * 5.0))) * dentro * ss(0.15, 0.4, t) * fade * 0.5);
  for (int i = 0; i < 26; i++) {
    float j = float(i);
    float x = (j + 0.5) / 26.0 * len;
    float lado = mod(j, 2.0) < 1.0 ? 1.0 : -1.0;
    float cresce = ss(0.2 + x / len * 0.15, 0.45 + x / len * 0.15, t);
    float2 base = float2(x, lado * 0.08);
    float2 topo = base + float2(0.3 * h(j), lado * (0.2 + h(j + 1.0) * r * 0.8)) * cresce;
    float2 sn = float2(s, n);
    float2 v = topo - base;
    float kk = sat(dot(sn - base, v) / max(dot(v, v), 0.0001));
    float cristal = length(sn - base - v * kk) - 0.08 * (1.0 - kk);
    o = over(o, mix(float3(0.45, 0.75, 1.0), float3(0.97, 1.0, 1.0), kk), fill(cristal) * step(0.01, cresce) * fade);
  }
`),
// ---------- METAL ----------
garra: MAIN(`
  float fade = 1.0 - ss(0.8, 1.0, t);
  float cresce = ss(0.15, 0.5, t);
  for (int m = 0; m < 2; m++) {
    float lado = m == 0 ? -1.0 : 1.0;
    float2 f = float2(w.x * lado, w.y);
    for (int i = 0; i < 3; i++) {
      float j = float(i);
      float2 base = float2(0.34 + j * 0.02, -0.05 + j * 0.2);
      float2 meio = base + float2(0.3, -0.18) * cresce;
      float2 fim = meio + float2(0.08, -0.38) * cresce;
      float g = min(seg(f, base, meio) - 0.065, seg(f, meio, fim) - 0.065 * sat(length(f - fim) * 3.0));
      o = over(o, float3(0.1, 0.11, 0.13), fill(g - 0.025) * step(0.01, cresce) * fade);
      float brilho = glow(abs(f.x - f.y - 1.6 + t * 2.8), 10.0);
      o = over(o, mix(float3(0.5, 0.54, 0.6), float3(1.0), brilho), fill(g) * step(0.01, cresce) * fade);
    }
  }
  for (int i = 0; i < 24; i++) {
    float j = float(i);
    float g = h(j) * 6.28;
    float2 pos = float2(cos(g), sin(g)) * mix(1.5, 0.45, ss(0.0, 0.3 + h(j) * 0.15, t));
    o = over(o, float3(0.75, 0.78, 0.85), fill(length(w - pos) - 0.04) * (1.0 - ss(0.3, 0.45, t)));
  }
  o = luz(o, float3(1.0, 0.8, 0.4), estrela(w - float2(0.6, -0.5), 0.8) * ss(0.45, 0.55, t) * (1.0 - ss(0.55, 0.75, t)));
`),
pele: MAIN(`
  float fade = 1.0 - ss(0.8, 1.0, t);
  float fr = 0.85 * ss(0.05, 0.6, t);
  float2 g = w * 5.5;
  float2 passo = float2(1.0, 1.732);
  float2 h1 = mod(g, passo) - passo * 0.5;
  float2 h2 = mod(g - passo * 0.5, passo) - passo * 0.5;
  float2 hx = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
  float2 ahx = abs(hx);
  float borda = 0.5 - max(ahx.x, dot(ahx, float2(0.5, 0.866)));
  float brilho = glow(abs(w.x + w.y + 1.4 - t * 2.8), 6.0);
  float3 cor = mix(float3(0.3, 0.33, 0.38), float3(0.85, 0.88, 0.95), sat(0.5 - hx.y + brilho));
  o = over(o, cor, step(d, fr) * fade * 0.8);
  o = over(o, float3(0.08, 0.09, 0.11), (1.0 - ss(0.02, 0.09, borda)) * step(d, fr) * fade);
  o = luz(o, float3(0.8, 0.85, 1.0), glow(abs(d - fr), 16.0) * fade);
`),
correntes: MAIN(`
  float fade = 1.0 - ss(0.85, 1.0, t);
  for (int c = 0; c < 4; c++) {
    float g = float(c) * 1.5708 + 0.6;
    float2 fora = float2(cos(g), sin(g)) * 1.25;
    float cresce = ss(0.12 + float(c) * 0.06, 0.55 + float(c) * 0.06, t);
    o = over(o, float3(0.05), fill(length((w - fora) * float2(1.0, 1.6)) - 0.24) * ss(0.0, 0.12, t) * fade * 0.85);
    for (int i = 0; i < 9; i++) {
      float x = float(i) / 8.0;
      float2 pos = mix(fora, -fora * 0.18, x) + float2(-sin(g), cos(g)) * sin(x * 3.1416) * 0.22;
      float2 f = rot(w - pos, -g);
      float elo = i == 0 || i == 2 || i == 4 || i == 6 || i == 8
        ? abs(length(f * float2(1.0, 1.7)) - 0.12) - 0.033
        : max(abs(f.x) - 0.12, abs(f.y) - 0.035);
      float vis = step(x, cresce) * step(0.01, cresce) * fade;
      o = over(o, float3(0.07, 0.08, 0.09), fill(elo - 0.025) * vis);
      o = over(o, mix(float3(0.45, 0.48, 0.55), float3(0.92), sat(-f.y * 7.0)), fill(elo) * vis);
    }
  }
  o = luz(o, float3(1.0, 0.8, 0.4), glow(abs(d - 0.45), 14.0) * ss(0.6, 0.7, t) * (1.0 - ss(0.7, 0.9, t)));
`),
// ---------- LUZ ----------
feixe: MAIN(`
  float frente = len * ss(0.0, 0.14, t);
  float fade = 1.0 - ss(0.55, 1.0, t);
  float dentro = step(0.0, s) * step(s, frente);
  o = luz(o, float3(1.0, 0.82, 0.3), glow(seg(p, a, a + dir * frente), 9.0) * fade);
  o = over(o, float3(1.0, 1.0, 0.92), fill(abs(n) - 0.075 * fade) * dentro);
  o = luz(o, float3(1.0, 0.95, 0.6), estrela(p - a, 1.0) * fade + estrela(rot(w, t * 2.0), 1.6) * ss(0.12, 0.18, t) * fade + glow(d, 6.0) * ss(0.12, 0.18, t) * fade);
`),
luzcura: MAIN(`
  float fade = ss(0.0, 0.2, t) * (1.0 - ss(0.75, 1.0, t));
  float topo = b.y - 3.5 + 3.5 * ss(0.0, 0.3, t);
  float col = (1.0 - ss(topo - 0.6, topo + 0.35, p.y)) * ss(b.y - 3.6, b.y - 1.5, p.y);
  float raios = 0.7 + 0.3 * nz(float2(w.x * 9.0, t * 6.0));
  o = luz(o, float3(1.0, 0.88, 0.45), glow(abs(w.x) - 0.4, 7.0) * col * fade * raios * 0.75);
  float chao = ss(0.25, 0.4, t);
  o = luz(o, float3(1.0, 0.9, 0.5), (glow(abs(d - 0.65), 18.0) + glow(d, 3.0) * 0.6) * chao * fade);
  for (int i = 0; i < 18; i++) {
    float j = float(i);
    float f = fract(t * 1.4 + h(j));
    float2 pos = float2((h(j + 1.0) - 0.5) * 1.2, 0.5 - f * 1.6);
    o = luz(o, float3(1.0, 0.97, 0.7), estrela(w - pos, 0.25) * (1.0 - f) * chao * fade);
  }
`),
canhao: MAIN(`
  float carga = sat(t / 0.3);
  float fade = 1.0 - ss(0.75, 1.0, t);
  float2 c = p - a;
  if (t < 0.34) {
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float g = h(j) * 6.28;
      float f = fract(t * 4.0 + h(j + 1.0));
      float2 dv = float2(cos(g), sin(g));
      o = luz(o, float3(1.0, 0.9, 0.5), glow(seg(c, dv * (1.0 - f) * 1.6, dv * (1.0 - f) * 1.3), 40.0) * f);
    }
    o = over(o, float3(1.0, 1.0, 0.9), fill(length(c) - 0.45 * carga));
    o = luz(o, float3(1.0, 0.8, 0.3), glow(length(c) - 0.45 * carga, 4.0) * carga);
  } else {
    float k = (t - 0.34) / 0.66;
    float frente = len * ss(0.0, 0.18, k);
    float larg = r * ss(0.0, 0.15, k) * (1.0 - ss(0.65, 1.0, k));
    float turb = fbm(float2(s * 3.0 - t * 30.0, n * 6.0));
    float boca = min(1.0, 0.3 + s * 0.8);
    float dl = abs(n) - larg * boca * (0.9 + turb * 0.2);
    float dentro = step(0.0, s) * step(s, frente);
    o = luz(o, float3(1.0, 0.7, 0.15), glow(dl, 4.0) * ss(-0.8, 0.4, s) * (1.0 - ss(frente - 0.2, frente + 0.8, s)) * fade);
    o = over(o, mix(float3(1.0, 0.82, 0.35), float3(1.0, 1.0, 0.95), sat(1.0 - abs(n) / max(larg, 0.01) + turb * 0.5)), fill(dl) * dentro);
    float ponta = length(float2(max(s - frente, 0.0), n)) - larg;
    o = over(o, float3(1.0, 1.0, 0.94), fill(ponta + (turb - 0.5) * 0.35) * step(frente, s) * fade);
    o = over(o, float3(1.0), fill(abs(length(p - a - dir * frente) - larg) - 0.06) * (1.0 - ss(0.15, 0.3, k)));
    o = luz(o, float3(1.0, 0.95, 0.7), glow(length(c) - 0.5 * fade, 3.0) * fade);
    for (int i = 0; i < 20; i++) {
      float j = float(i);
      float x = fract(h(j) + k * 2.0) * len;
      float y = (h(j + 1.0) - 0.5) * r * 2.8;
      o = luz(o, float3(1.0, 0.95, 0.6), estrela(float2(s - x, n - y), 0.35) * dentro * fade);
    }
  }
`),
// ---------- ESCURIDÃO ----------
bolasombra: MAIN(`
  float voo = ss(0.0, 0.45, t);
  float2 c = mix(a, b, voo);
  if (t < 0.55) {
    float2 f = p - c;
    float turb = fbm(rot(f, length(f) * 5.0 - t * 22.0) * 4.0);
    float tras = dot(f, -dir);
    o = over(o, float3(0.18, 0.02, 0.3), glow(abs(dot(f, nor)) + turb * 0.5 - 0.3, 8.0) * step(0.0, tras) * (1.0 - ss(0.0, 1.6, tras)) * 0.85);
    float borda = length(f) - 0.38 - (turb - 0.5) * 0.35;
    o = luz(o, float3(0.55, 0.1, 0.85), glow(borda, 9.0) * 0.75);
    o = over(o, mix(float3(0.02, 0.0, 0.05), float3(0.3, 0.05, 0.45), ss(0.4, 0.8, turb)), fill(borda));
  } else {
    float k = (t - 0.55) / 0.45;
    float raio = r * ss(0.0, 0.3, k);
    float turb = fbm(rot(w, d * 2.0 + k * 3.0) * 3.0);
    float nuv = fill(d - raio * (0.6 + turb * 0.8));
    o = over(o, mix(float3(0.01, 0.0, 0.03), float3(0.35, 0.05, 0.55), ss(0.45, 0.8, turb)), nuv * (1.0 - ss(0.4, 1.0, k)));
    o = luz(o, float3(0.65, 0.2, 1.0), glow(abs(d - r * 1.3 * ss(0.0, 0.4, k)), 14.0) * (1.0 - ss(0.2, 0.6, k)));
    for (int i = 0; i < 16; i++) {
      float j = float(i);
      float g = h(j) * 6.28 + k * 2.0;
      float2 pos = float2(cos(g), sin(g)) * r * (0.4 + h(j + 1.0)) * ss(0.0, 0.8, k);
      o = over(o, float3(0.12, 0.0, 0.2), fill(length(w - pos) - 0.09 * (1.0 - k)) * (1.0 - k));
    }
  }
`),
absorcao: MAIN(`
  float fade = ss(0.0, 0.15, t) * (1.0 - ss(0.8, 1.0, t));
  float puxa = ss(0.0, 0.65, t);
  for (int i = 0; i < 9; i++) {
    float j = float(i);
    float g = ang - j * 0.698 - sin(d * 4.0 - t * 14.0 + j) * 0.45;
    g = atan(sin(g), cos(g));
    float externo = mix(1.9, 0.5, ss(0.45, 0.85, t));
    float larg = 0.12 * sat(1.0 - d / externo);
    float dl = abs(g) * d - larg;
    float vis = (1.0 - ss(externo - 0.25, externo, d)) * ss(2.0 * (1.0 - puxa) - 0.3, 2.0 * (1.0 - puxa) + 0.2, d) * fade;
    o = luz(o, float3(0.45, 0.1, 0.7), glow(dl, 18.0) * vis * 0.6);
    o = over(o, float3(0.03, 0.0, 0.07), fill(dl) * vis);
  }
  o = over(o, float3(0.05, 0.0, 0.1), fill(d - 0.6 * ss(0.4, 0.7, t) + (fbm(w * 5.0 - t * 6.0) - 0.5) * 0.4) * fade * 0.7);
  o = luz(o, float3(0.6, 0.2, 1.0), glow(abs(d - 0.6), 14.0) * ss(0.6, 0.75, t) * fade);
`),
soco: MAIN(`
  float voo = ss(0.05, 0.45, t);
  float k = sat((t - 0.45) / 0.55);
  float2 sn = float2(s - len * voo, n);
  float e = r * 0.72;
  float2 f = sn / e;
  float palma = length(max(abs(f - float2(-0.25, 0.05)) - float2(0.35, 0.55), float2(0.0))) - 0.18;
  float punho = palma;
  for (int i = 0; i < 4; i++) {
    float y = -0.54 + float(i) * 0.36;
    punho = min(punho, seg(f, float2(0.15, y), float2(0.6, y)) - 0.18);
  }
  punho = min(punho, seg(f, float2(-0.35, 0.75), float2(0.3, 0.72)) - 0.2);
  punho *= e;
  float braco = max(abs(n) - e * (0.4 + (fbm(float2(s * 4.0 - t * 20.0, n * 4.0)) - 0.5) * 0.35), max(-s, s - len * voo + e * 0.5));
  float fade = 1.0 - ss(0.1, 0.45, k);
  float turb = fbm(p * 4.0 - dir * t * 15.0);
  float corpo = min(punho, braco);
  o = luz(o, float3(0.55, 0.1, 0.85), glow(corpo + (turb - 0.5) * 0.25, 9.0) * fade * ss(0.0, 0.1, t) * 0.8);
  o = over(o, mix(float3(0.03, 0.0, 0.06), float3(0.25, 0.04, 0.4), ss(0.45, 0.8, turb)), fill(corpo) * fade * ss(0.0, 0.1, t));
  o = over(o, float3(0.65, 0.25, 0.95), fill(abs(punho) - 0.025) * fade * ss(0.0, 0.1, t));
  if (t >= 0.45) {
    float fr = r * 1.15 * ss(0.0, 0.2, k);
    float g = abs(fract(ang * 11.0 / 6.2832 + (fbm(w * 2.0) - 0.5)) - 0.5);
    o = over(o, float3(0.06, 0.0, 0.12), fill(d - fr * (0.7 + fbm(w * 3.0 - k * 4.0) * 0.6)) * (1.0 - ss(0.35, 1.0, k)) * 0.85);
    o = over(o, float3(0.02, 0.0, 0.04), fill(g * d - 0.09 * (1.0 - d / (r * 1.8))) * step(d, r * 1.7 * ss(0.0, 0.2, k)) * (1.0 - ss(0.5, 1.0, k)));
    o = luz(o, float3(0.7, 0.3, 1.0), glow(abs(d - r * 1.4 * ss(0.0, 0.3, k)), 11.0) * (1.0 - ss(0.15, 0.55, k)));
  }
`),
// ---------- VENENO ----------
acido: MAIN(`
  float frente = len * ss(0.0, 0.25, t);
  float jato = 1.0 - ss(0.5, 0.65, t);
  float inicio = len * ss(0.45, 0.65, t);
  float x = sat(s / len);
  float larg = 0.05 + x * 0.12 + (fbm(float2(s * 6.0 - t * 40.0, n * 3.0)) - 0.5) * 0.15;
  float dentro = step(inicio, s) * step(s, frente);
  float tex = fbm(float2(s * 5.0 - t * 35.0, n * 10.0));
  o = luz(o, float3(0.55, 1.0, 0.0), glow(seg(p, a + dir * inicio, a + dir * frente) - larg, 12.0) * jato * 0.5);
  o = over(o, mix(float3(0.25, 0.55, 0.0), float3(0.85, 1.0, 0.2), tex), fill(abs(n) - larg) * dentro);
  for (int i = 0; i < 26; i++) {
    float j = float(i);
    float f = fract(h(j) + t * 2.5);
    float2 pos = float2(f * len, (h(j + 1.0) - 0.5) * f * 1.0);
    o = over(o, float3(0.7, 1.0, 0.1), fill(length(float2(s, n) - pos) - 0.045) * step(f * len, frente) * jato);
  }
  if (t > 0.25) {
    float k = (t - 0.25) / 0.75;
    float fade = 1.0 - ss(0.7, 1.0, k);
    float poca = d - 0.75 * ss(0.0, 0.3, k) + (fbm(w * 4.0) - 0.5) * 0.6;
    o = over(o, float3(0.35, 0.65, 0.0), fill(poca) * 0.75 * fade);
    o = over(o, float3(0.8, 1.0, 0.2), fill(abs(poca) - 0.03) * fade);
    for (int i = 0; i < 14; i++) {
      float j = float(i);
      float2 pos = float2(h(j) - 0.5, h(j + 1.0) - 0.5) * 1.0;
      float f = fract(k * 3.0 + h(j + 2.0));
      o = over(o, float3(0.95, 1.0, 0.6), fill(abs(length(w - pos) - 0.13 * f) - 0.015) * (1.0 - f) * fade * ss(0.05, 0.2, k));
      o = over(o, float3(0.75, 0.85, 0.65), glow(length(w - pos + float2(0.0, f * 0.8)), 12.0 - f * 6.0) * (1.0 - f) * fade * 0.4);
    }
  }
`),
gosma: MAIN(`
  float voo = ss(0.0, 0.48, t);
  if (t < 0.49) {
    float x = s - len * voo;
    float treme = sin(s * 12.0 - t * 40.0) * 0.035;
    float larg = x > 0.0 ? 0.22 * (1.0 - x / 0.5) : 0.22 * sat(1.0 + x / 1.6);
    float lanca = max(abs(n - treme * step(x, 0.0)) - larg, max(x - 0.5, -x - 1.6));
    for (int i = 0; i < 8; i++) {
      float j = float(i);
      float2 pos = float2(len * voo - 0.3 - j * 0.24, sin(j * 2.3 + t * 30.0) * 0.14);
      lanca = min(lanca, length(float2(s, n) - pos) - 0.075 * (1.0 - j / 9.0));
    }
    o = over(o, float3(0.1, 0.22, 0.02), fill(lanca - 0.035) * step(0.0, s));
    o = over(o, mix(float3(0.3, 0.55, 0.05), float3(0.72, 0.92, 0.15), fbm(p * 7.0)), fill(lanca) * step(0.0, s));
    o = over(o, float3(0.95, 1.0, 0.7), fill(max(abs(n + 0.06) - 0.02, abs(x + 0.1) - 0.25)));
  } else {
    float k = (t - 0.49) / 0.51;
    float fade = 1.0 - ss(0.6, 1.0, k);
    float spl = d - 0.55 * ss(0.0, 0.18, k) * (0.65 + nz(float2(ang * 4.5, 2.0)) * 0.9);
    for (int i = 0; i < 12; i++) {
      float j = float(i);
      float g = h(j) * 6.28;
      float2 pos = float2(cos(g), sin(g)) * (0.6 + h(j + 1.0) * 0.6) * ss(0.0, 0.3, k);
      pos.y += k * k * 0.3;
      spl = min(spl, length(w - pos) - 0.04 - h(j + 2.0) * 0.07);
    }
    o = over(o, float3(0.1, 0.22, 0.02), fill(spl - 0.035) * fade);
    o = over(o, mix(float3(0.28, 0.5, 0.03), float3(0.7, 0.9, 0.12), fbm(w * 5.0 - float2(0.0, k * 2.0))), fill(spl) * fade);
  }
`),
ondaveneno: MAIN(`
  float fr = (len + 0.5) * ss(0.0, 0.65, t);
  float fade = 1.0 - ss(0.7, 1.0, t);
  float lados = 1.0 - ss(r * 0.85, r, abs(n));
  float turb = fbm(float2(n * 2.5, s * 2.0 - t * 9.0));
  float crista = s - fr + (n * n) / max(r * r, 0.1) * 0.8 + (turb - 0.5) * 0.7;
  float corpo = fill(crista) * step(0.0, s) * ss(-2.8, 0.0, crista) * lados;
  o = over(o, mix(float3(0.2, 0.0, 0.3), float3(0.35, 0.75, 0.05), ss(0.3, 0.75, turb)), corpo * fade * 0.9);
  o = over(o, float3(0.82, 1.0, 0.35), fill(abs(crista) - 0.12) * lados * step(0.0, s) * step(s, len + 0.3) * fade);
  o = over(o, float3(0.3, 0.55, 0.05), fill(abs(n) - r + (turb - 0.5) * 0.5) * step(0.0, s) * step(s, min(fr, len)) * 0.3 * fade);
  for (int i = 0; i < 30; i++) {
    float j = float(i);
    float x = h(j) * len;
    float y = (h(j + 1.0) - 0.5) * r * 1.8;
    float idade = sat((t - 0.65 * x / len) * 3.0);
    float bolha = abs(length(float2(s - x, n - y)) - 0.06 - idade * 0.14) - 0.018;
    o = over(o, float3(0.78, 1.0, 0.4), fill(bolha) * step(0.01, idade) * (1.0 - idade) );
  }
`),
// ---------- VIDA ----------
circulo: MAIN(`
  float2 c = p - a;
  float dc = length(c);
  float g = atan(c.y, c.x);
  float fade = ss(0.0, 0.15, t) * (1.0 - ss(0.75, 1.0, t));
  float fr = r * ss(0.0, 0.35, t);
  o = over(o, float3(0.3, 0.95, 0.5), fill(dc - fr) * 0.18 * fade);
  o = luz(o, float3(0.3, 1.0, 0.5), (glow(abs(dc - fr), 16.0) + glow(abs(dc - fr * 0.78), 26.0) * 0.8) * fade);
  float runas = step(0.55, nz(float2((g + t * 1.5) * 14.0, floor((dc - fr * 0.78) * 14.0)))) * step(fr * 0.8, dc) * step(dc, fr * 0.97);
  o = over(o, float3(0.85, 1.0, 0.8), runas * fade);
  for (int i = 0; i < 24; i++) {
    float j = float(i);
    float f = fract(t * 1.3 + h(j));
    float g2 = h(j + 1.0) * 6.28;
    float2 pos = float2(cos(g2), sin(g2)) * sqrt(h(j + 2.0)) * fr;
    pos.y -= f * 0.6;
    o = over(o, float3(0.55, 1.0, 0.6), cruz(c - pos, 0.05 + h(j + 3.0) * 0.07) * (1.0 - f) * fade);
  }
`),
grandecura: MAIN(`
  float fade = ss(0.0, 0.12, t) * (1.0 - ss(0.8, 1.0, t));
  float topo = b.y - 3.5 + 3.8 * ss(0.0, 0.22, t);
  float col = (1.0 - ss(topo - 0.6, topo + 0.35, p.y)) * ss(b.y - 3.8, b.y - 1.5, p.y);
  o = luz(o, float3(0.7, 1.0, 0.55), glow(abs(w.x) - 0.55, 6.0) * col * fade * 0.7);
  o = luz(o, float3(1.0, 0.95, 0.6), glow(d, 2.5) * ss(0.2, 0.28, t) * (1.0 - ss(0.3, 0.55, t)));
  for (int i = 0; i < 2; i++) {
    float raio = 0.55 + float(i) * 0.35;
    float gira = sin(ang * 8.0 + (i == 0 ? t * 14.0 : -t * 10.0));
    o = luz(o, float3(0.45, 1.0, 0.5), glow(abs(d - raio * ss(0.2, 0.4, t)), 22.0) * (0.55 + 0.45 * step(0.0, gira)) * fade);
  }
  for (int i = 0; i < 26; i++) {
    float j = float(i);
    float f = fract(t * 1.5 + h(j));
    float2 pos = float2((h(j + 1.0) - 0.5) * 2.0, 0.8 - f * 2.0);
    float vis = (1.0 - f) * fade * ss(0.2, 0.35, t);
    if (i < 13) o = over(o, mix(float3(0.4, 1.0, 0.45), float3(1.0, 0.95, 0.55), h(j + 2.0)), cruz(w - pos, 0.06 + h(j + 3.0) * 0.08) * vis);
    else o = luz(o, float3(1.0, 1.0, 0.75), estrela(w - pos, 0.3) * vis);
  }
`),
purificar: MAIN(`
  float fade = ss(0.0, 0.1, t) * (1.0 - ss(0.75, 1.0, t));
  float raios = pow(abs(sin(ang * 6.0 + t * 2.5)), 14.0);
  float raios2 = pow(abs(sin(ang * 11.0 - t * 4.0)), 30.0);
  o = luz(o, float3(0.75, 0.95, 1.0), (raios * glow(d - 0.2, 2.6) + raios2 * glow(d - 0.2, 4.0)) * fade * 0.85);
  o = luz(o, float3(1.0), glow(d - 0.2, 5.0) * fade);
  for (int i = 0; i < 3; i++) {
    float k = sat((t - float(i) * 0.16) / 0.6);
    o = luz(o, float3(0.7, 0.9, 1.0), glow(abs(d - k * 1.5), 20.0) * (1.0 - k) * step(0.001, k));
  }
  for (int i = 0; i < 20; i++) {
    float j = float(i);
    float f = fract(t * 1.2 + h(j));
    float g = h(j + 1.0) * 6.28;
    float2 pos = float2(cos(g), sin(g)) * (0.3 + h(j + 2.0) * 0.8);
    pos.y -= f * 0.7;
    o = luz(o, float3(1.0), estrela(w - pos, 0.35) * sin(f * 3.14) * fade);
  }
`),

// ---------- PLANTAS SOMBRIAS ----------
raizes: MAIN(`
  float fade = 1.0 - ss(0.82, 1.0, t);
  o = over(o, float3(0.08, 0.02, 0.1), fill(d - 1.2 * ss(0.0, 0.2, t) + (fbm(w * 3.0) - 0.5) * 0.6) * 0.5 * fade);
  float g = ang * 9.0 / 6.2832 + (fbm(w * 3.0) - 0.5) * 1.4;
  o = luz(o, float3(0.65, 0.15, 1.0), glow((abs(fract(g) - 0.5)) * d, 22.0) * step(d, 1.6 * ss(0.05, 0.4, t)) * fade * 0.8);
  o = luz(o, float3(0.6, 0.15, 0.9), glow(abs(d - 0.4), 10.0) * ss(0.45, 0.55, t) * (1.0 - ss(0.55, 0.75, t)));
`),
girassol: MAIN(`
  float nasce = ss(0.0, 0.3, t);
  float fade = 1.0 - ss(0.85, 1.0, t);
  float pulso = 1.0 + sin(t * 50.0) * 0.08;
  float larg = r * ss(0.4, 0.52, t);
  float desvio = -1.4 * (1.0 - ss(0.0, 2.0, s));
  float frente = len * ss(0.4, 0.6, t);
  float m = length(float2(max(s - frente, 0.0), n - desvio));
  float borda = mix(0.35, 1.0, ss(0.0, 2.2, s)) * larg;
  float turb = fbm(float2(s * 2.5 - t * 35.0, n * 5.0));
  float dentro = ss(-0.5, 0.3, s) * (1.0 - ss(0.72, 0.9, t)) * step(0.4, t);
  o = luz(o, float3(1.0, 0.6, 0.05), glow(m - borda, 4.0) * dentro * 0.9);
  o = over(o, mix(float3(1.0, 0.72, 0.12), float3(1.0, 1.0, 0.88), sat(1.0 - m / max(borda, 0.01) + turb * 0.5 - 0.1)), fill(m - borda * (0.9 + turb * 0.2)) * dentro);
  o = over(o, float3(0.1, 0.03, 0.12), fill(abs(m - borda * (0.75 + turb * 0.25)) - 0.03) * dentro * 0.7);
  float2 c = p - (a + nor * -1.4);
  float raio = 0.85 * nasce * pulso;
  float dc = length(c);
  float g = atan(c.y, c.x);
  o = luz(o, float3(0.55, 0.1, 0.8), glow(dc - raio, 5.0) * 0.5 * nasce * fade);
  o = luz(o, float3(1.0, 0.85, 0.3), glow(dc, 5.0) * ss(0.25, 0.4, t) * (1.0 - ss(0.72, 0.9, t)));
`),
espinhos: MAIN(`
  float fr = r * ss(0.0, 0.65, t);
  float fade = 1.0 - ss(0.65, 0.9, t);
  float turb = fbm(w * 2.0 - t * 4.0);
  o = luz(o, float3(0.5, 0.2, 0.7), glow(abs(d - fr + (turb - 0.5) * 0.8), 4.0) * fade);
  o = over(o, float3(0.1, 0.06, 0.05), fill(abs(d - fr) - 0.25 - turb * 0.4) * turb * fade);
`),
fruto: MAIN(`
  float nasce = ss(0.0, 0.3, t);
  float some = 1.0 - ss(0.72, 0.95, t);
  float2 tr = float2(1.25, -0.2);
  float2 c = w - tr;
  o = luz(o, float3(0.55, 0.2, 0.75), glow(length(c), 2.5) * 0.4 * some * nasce);
  float cai = sat((t - 0.38) / 0.18);
  float2 fp = mix(tr + float2(-0.75, -0.75), float2(0.0), cai * cai);
  float fruta = length(w - fp) - 0.22 * ss(0.22, 0.38, t);
  float inteiro = step(0.22, t) * (1.0 - step(0.6, t));
  o = luz(o, float3(1.0, 0.8, 0.2), glow(fruta, 7.0) * inteiro);
  o = over(o, mix(float3(0.85, 0.1, 0.15), float3(1.0, 0.75, 0.3), sat(0.5 - (w.y - fp.y) * 2.5)), fill(fruta) * inteiro);
  if (t > 0.56) {
    float k = (t - 0.56) / 0.44;
    float fim = 1.0 - ss(0.6, 1.0, k);
    o = luz(o, float3(0.6, 1.0, 0.4), glow(d, 3.0) * (1.0 - ss(0.0, 0.5, k)) + glow(abs(d - k * 1.2), 14.0) * fim);
    for (int i = 0; i < 18; i++) {
      float j = float(i);
      float2 pos = float2((h(j) - 0.5) * 1.5, 0.5 - h(j + 1.0) - k * 0.9);
      o = over(o, float3(0.6, 1.0, 0.45), cruz(w - pos, 0.05 + h(j + 2.0) * 0.08) * fim);
    }
  }
`),
excalibur: MAIN(`
  float carga = sat(t / 0.3);
  float fade = 1.0 - ss(0.8, 1.0, t);
  float2 c = p - a;
  float frente = len * ss(0.3, 0.46, t);
  float larg = r * ss(0.3, 0.44, t) * (1.0 - ss(0.75, 1.0, t));
  float turb = fbm(float2(s * 2.2 - t * 30.0, n * 3.0));
  float boca = min(1.0, 0.25 + s * 0.6);
  float m = length(float2(max(s - frente, 0.0), n));
  float dl = m - larg * boca * (0.82 + turb * 0.45);
  float dentro = ss(-0.4, 0.3, s) * step(0.3, t);
  o = over(o, float3(0.2, 0.0, 0.02), glow(seg(p, a, a + dir * frente) - larg * 1.15, 2.5) * 0.75 * step(0.3, t) * fade);
  o = luz(o, float3(1.0, 0.0, 0.05), glow(dl, 7.0) * dentro);
  o = over(o, float3(0.015, 0.0, 0.01), fill(dl) * dentro);
  float veia = abs(fbm(float2(s * 1.6 - t * 22.0, n * 2.6)) - 0.5);
  o = over(o, float3(0.75, 0.0, 0.05), (1.0 - ss(0.012, 0.05, veia)) * fill(dl) * dentro);
  for (int i = 0; i < 4; i++) {
    float j = float(i);
    float y = (nz(float2(s * 0.9 - t * 9.0 + j * 13.0, j + floor(t * 18.0))) - 0.5) * larg * 1.5 + (nz(float2(s * 7.0 + j, floor(t * 18.0))) - 0.5) * 0.25;
    o = luz(o, float3(1.0, 0.1, 0.1), glow(abs(n - y), 28.0) * dentro * step(s, frente));
  }
  for (int i = 0; i < 5; i++) {
    float j = float(i);
    float x = fract(h(j + 3.0) + t * 0.9) * len;
    float2 e = float2(s - x, n - (h(j + 5.0) - 0.5) * r * 1.1);
    float olho = min(length(rot(e - float2(0.0, -0.17), 0.4) * float2(1.0, 2.6)) - 0.13, length(rot(e - float2(0.0, 0.17), -0.4) * float2(1.0, 2.6)) - 0.13);
    o = luz(o, float3(1.0, 0.12, 0.05), (fill(olho) + glow(olho, 14.0) * 0.5) * dentro * step(s, frente - 0.3));
    o = over(o, float3(0.0), fill(length((e - float2(0.0, sign(e.y) * 0.17)) * float2(2.4, 1.0)) - 0.07) * dentro * step(s, frente - 0.3) * step(olho, 0.0));
  }
  float orbe = length(c) - 0.75 * carga * fade;
  o = luz(o, float3(1.0, 0.0, 0.08), glow(orbe, 5.0) * carga * fade);
  o = over(o, float3(0.02, 0.0, 0.01), fill(orbe + (fbm(c * 5.0 - t * 20.0) - 0.5) * 0.3) * fade);
  for (int i = 0; i < 16; i++) {
    float j = float(i);
    float f = fract(t * 5.0 + h(j));
    float2 dv = float2(cos(j * 2.4), sin(j * 2.4));
    o = luz(o, float3(1.0, 0.1, 0.1), glow(seg(c, dv * (1.0 - f) * 2.0, dv * (1.0 - f) * 1.5), 35.0) * f * (1.0 - step(0.32, t)));
  }
`),
slash: MAIN(`
  float voo = ss(0.08, 0.75, t);
  float fade = 1.0 - ss(0.78, 1.0, t);
  float x = s - len * voo;
  float arco = x + (n * n) / (r * r) * 1.1;
  float turb = fbm(float2(n * 5.0, s * 3.0 - t * 25.0));
  float esp = 0.5 * sat(1.0 - (n * n) / (r * r));
  float lua = abs(arco + esp * 0.5) - esp * 0.5 - (turb - 0.5) * 0.18;
  float vis = step(abs(n), r) * fade * ss(-0.6, 0.4, s);
  float atras = sat(1.0 + arco / 2.2) * step(arco, -esp * 0.5) * ss(-0.3, 1.2, s) * (1.0 - ss(r * 0.5, r, abs(n)));
  o = over(o, mix(float3(0.03, 0.0, 0.02), float3(0.45, 0.0, 0.05), ss(0.5, 0.75, turb)), atras * turb * 1.5 * step(abs(n), r) * fade);
  o = luz(o, float3(1.0, 0.02, 0.08), glow(lua, 9.0) * vis);
  o = over(o, float3(0.015, 0.0, 0.01), fill(lua) * vis);
  o = over(o, float3(1.0, 0.15, 0.15), fill(abs(arco - 0.02) - 0.035) * step(0.02, esp) * vis);
`),
arvoremae: MAIN(`
  float nasce = ss(0.05, 0.6, t);
  float fade = 1.0 - ss(0.88, 1.0, t);
  o = over(o, float3(0.07, 0.04, 0.03), fill(d - 1.8 * ss(0.0, 0.3, t) + (fbm(w * 3.0) - 0.5) * 0.8) * 0.65 * fade);
  o = luz(o, float3(0.55, 0.2, 0.75), glow(abs(d - 2.0 * ss(0.2, 0.8, t)), 7.0) * (1.0 - ss(0.5, 0.9, t)));
`),
};

// ============ Visuais fixos das condições (t = tempo em segundos, em ciclo) ============
// b = centro do token, r = raio do token
const TAU = "6.28318";
export const AURAS = {
molhado: MAIN(`
  for (int i = 0; i < 11; i++) {
    float j = float(i);
    float ph = fract(t * 0.875 + j * 0.371);
    float x = (fract(j * 0.618 + 0.13) - 0.5) * 1.7 * r;
    float y = -r * 0.75 + fract(j * 0.377) * r * 0.55 + ph * ph * r * 1.3;
    float2 g = w - float2(x, y);
    g.y *= g.y < 0.0 ? 0.42 : 1.0;
    float some = 1.0 - ss(0.75, 1.0, ph);
    o = over(o, float3(0.08, 0.3, 0.6), fill(length(g) - r * 0.085) * some);
    o = over(o, float3(0.55, 0.85, 1.0), fill(length(g) - r * 0.055) * some);
    o = over(o, float3(1.0), fill(length(g + float2(r * 0.018, -r * 0.01)) - r * 0.012) * some);
  }
`),
sangramento: MAIN(`
  for (int i = 0; i < 7; i++) {
    float j = float(i);
    float ph = fract(t * 0.625 + j * 0.417);
    float x = (fract(j * 0.618 + 0.31) - 0.5) * 1.5 * r;
    float y = -r * 0.4 + fract(j * 0.377) * r * 0.5 + ph * ph * r * 1.0;
    float2 g = w - float2(x, y);
    g.y *= g.y < 0.0 ? 0.45 : 1.0;
    float some = 1.0 - ss(0.7, 1.0, ph);
    o = over(o, float3(0.25, 0.0, 0.02), fill(length(g) - r * 0.085) * some);
    o = over(o, float3(0.75, 0.03, 0.08), fill(length(g) - r * 0.058) * some);
  }
`),
queimado: MAIN(`
  float2 v = w / r;
  float dv = length(v);
  float2 f = v; f.y *= f.y < 0.0 ? 0.75 : 1.0;
  float turb = fbm(v * 4.0 + float2(0.0, t * 6.0));
  float chama = sat(1.0 - abs(length(f) - 1.0) / 0.3 + (turb - 0.6) * 1.6);
  o = over(o, fogoCor(chama), ss(0.1, 0.55, chama) * 0.9);
`),
atordoado: MAIN(`
  for (int i = 0; i < 4; i++) {
    float g = t * 3.14159 + float(i) * 1.5708;
    float2 pos = float2(cos(g) * r * 0.85, sin(g) * r * 0.28 - r * 0.85);
    float2 f = rot(w - pos, g);
    o = luz(o, float3(1.0, 0.9, 0.2), estrela(f, r * 1.4));
    o = over(o, float3(1.0, 0.95, 0.4), fill(length(f) - r * 0.13));
  }
`),
paralisado: MAIN(`
  float quadro = floor(t * 14.0);
  for (int i = 0; i < 3; i++) {
    float j = float(i);
    float raio = r * (1.0 + (nz(float2(cos(ang) * 4.0 + j * 7.0, sin(ang) * 4.0 + quadro)) - 0.5) * 0.7);
    float dl = abs(d - raio);
    float vis = step(0.45, nz(float2(ang * 2.0 + j * 5.0, quadro)));
    o = luz(o, float3(0.55, 0.45, 1.0), glow(dl, 18.0) * vis * 0.8);
    o = over(o, float3(1.0, 1.0, 0.7), fill(dl - 0.012) * vis);
  }
`),
congelado: MAIN(`
  float2 v = w / r;
  float gelo = max(abs(v.x), dot(abs(v), float2(0.5, 0.866))) - 1.0;
  float tex = fbm(v * 4.0);
  o = over(o, mix(float3(0.55, 0.82, 1.0), float3(0.95, 1.0, 1.0), tex), fill(gelo) * (0.22 + tex * 0.3));
  o = over(o, float3(0.9, 0.98, 1.0), fill(abs(gelo) - 0.05));
  o = over(o, float3(1.0), fill(abs(v.x + v.y + 0.5) - 0.06) * fill(gelo) * 0.6);
  o = luz(o, float3(1.0), estrela(w - float2(0.6, -0.6) * r, 0.4) * sat(sin(t * ${TAU} * 0.5)));
`),
envenenado: MAIN(`
  o = luz(o, float3(0.35, 0.8, 0.0), glow(abs(d - r), 12.0) * 0.45);
  for (int i = 0; i < 12; i++) {
    float j = float(i);
    float f = fract(t * 0.5 + h(j));
    float2 pos = float2((h(j + 1.0) - 0.5) * 2.0, 0.9 - f * 1.9) * r;
    float bolha = length(w - pos) - r * (0.06 + 0.09 * h(j + 2.0));
    o = over(o, float3(0.5, 0.85, 0.05), fill(bolha) * (1.0 - f) * 0.8);
    o = over(o, float3(0.9, 1.0, 0.5), fill(abs(bolha) - 0.015) * (1.0 - f));
  }
`),
acorrentado: MAIN(`
  for (int c = 0; c < 2; c++) {
    float g = c == 0 ? 0.6 : -0.6;
    for (int i = 0; i < 11; i++) {
      float x = (float(i) - 5.0) / 5.0;
      float2 f = rot(w, -g) - float2(x * r * 1.05, sin(x * 1.57 + 1.57) * r * 0.12);
      float elo = i == 0 || i == 2 || i == 4 || i == 6 || i == 8 || i == 10
        ? abs(length(f * float2(1.0, 1.6)) - r * 0.13) - r * 0.04
        : max(abs(f.x) - r * 0.13, abs(f.y) - r * 0.04);
      o = over(o, float3(0.05), fill(elo - 0.025));
      o = over(o, mix(float3(0.42, 0.45, 0.52), float3(0.9), sat(-f.y * 9.0)), fill(elo));
    }
  }
`),
veloz: MAIN(`
  for (int i = 0; i < 4; i++) {
    float j = float(i);
    float g = fract((ang + j * 1.7) / ${TAU} - t * (j < 2.0 ? 1.0 : 1.5));
    float traco = glow(abs(d - r * (0.95 + j * 0.11) - g * 0.08), 30.0) * ss(0.45, 1.0, g);
    o = over(o, mix(float3(0.45, 0.95, 0.85), float3(1.0), g), traco);
  }
`),
armado: MAIN(`
  for (int m = 0; m < 2; m++) {
    float2 f = float2(w.x * (m == 0 ? -1.0 : 1.0), w.y) / r;
    for (int i = 0; i < 3; i++) {
      float j = float(i);
      float2 base = float2(0.78 + j * 0.03, -0.05 + j * 0.25);
      float2 meio = base + float2(0.34, -0.22);
      float2 fim = meio + float2(0.1, -0.45);
      float g = min(seg(f, base, meio) - 0.085, seg(f, meio, fim) - 0.085 * sat(length(f - fim) * 2.5));
      o = over(o, float3(0.08, 0.09, 0.11), fill((g - 0.04) * r));
      o = over(o, mix(float3(0.5, 0.54, 0.62), float3(1.0), glow(abs(f.x - f.y - 3.0 + t * 1.5), 8.0)), fill(g * r));
    }
  }
`),
pele: MAIN(`
  float brilho = glow(abs(fract((ang / ${TAU}) - t * 0.25) - 0.5), 14.0);
  float placa = ss(0.02, 0.06, abs(fract(ang * 12.0 / ${TAU}) - 0.5));
  float anel = abs(d - r) - r * 0.11;
  o = over(o, float3(0.07, 0.08, 0.1), fill(anel - 0.025));
  o = over(o, mix(float3(0.38, 0.42, 0.5), float3(1.0), brilho), fill(anel) * (0.25 + 0.75 * placa));
`),
sombra: MAIN(`
  float2 v = w / r;
  float dv = length(v);
  float turb = fbm(rot(v, dv * 2.0 - t * ${TAU} * 0.125) * 2.8);
  float manto = sat(1.0 - abs(dv - 0.95) / 0.5 + (turb - 0.6) * 1.8);
  o = over(o, mix(float3(0.02, 0.0, 0.05), float3(0.35, 0.06, 0.55), ss(0.5, 0.85, turb)), manto * 0.85);
  o = over(o, float3(0.03, 0.0, 0.08), fill(d - r) * 0.3);
`),
natureza: MAIN(`
  float g = ang * 3.0 + t * 0.7854;
  float cipo = abs(d - r * (1.02 + sin(g * 2.0) * 0.09)) - r * 0.05;
  o = luz(o, float3(0.5, 1.0, 0.3), glow(cipo, 12.0) * 0.45);
  o = over(o, float3(0.2, 0.42, 0.1), fill(cipo));
  for (int i = 0; i < 9; i++) {
    float a2 = float(i) * 0.698 + t * 0.7854;
    float2 f = rot(w - float2(cos(a2), sin(a2)) * r * 1.1, a2 + 0.6);
    float fl = max(length(f - float2(0.0, r * 0.14)) - r * 0.23, length(f + float2(0.0, r * 0.14)) - r * 0.23);
    o = over(o, float3(0.45, 0.8, 0.2), fill(fl));
  }
`),
corrupcao: MAIN(`
  float2 v = w / r;
  float dv = length(v);
  float turb = fbm(v * 3.0 + float2(0.0, t * 3.0));
  o = over(o, float3(0.03, 0.0, 0.02), sat(1.0 - abs(dv - 1.05) / 0.4 + (turb - 0.6) * 1.8) * 0.9);
  float veia = abs(fract(ang * 9.0 / 6.28318 + (fbm(v * 2.5) - 0.5) * 2.0) - 0.5);
  float pulso = 0.6 + 0.4 * sin(t * 6.28318);
  o = luz(o, float3(1.0, 0.0, 0.08), (1.0 - ss(0.02, 0.09, veia)) * step(0.45, dv) * step(dv, 1.4) * pulso);
`),
fruto: MAIN(`
  float onda = fract(t * 0.5);
  o = luz(o, float3(0.55, 0.75, 0.05), glow(d - r * 0.4, 5.0) * 0.5);
  o = luz(o, float3(0.6, 0.2, 0.8), glow(abs(d - r * (0.45 + onda * 0.8)), 14.0) * (1.0 - onda));
  float fruta = d - r * 0.45 + (nz(w * 11.0) - 0.5) * 0.05;
  o = over(o, float3(0.05, 0.02, 0.02), fill(fruta - 0.035));
  o = over(o, mix(float3(0.28, 0.06, 0.16), float3(0.38, 0.4, 0.08), ss(0.35, 0.65, fbm(w * 7.0))), fill(fruta));
  o = over(o, float3(0.07, 0.04, 0.03), fill(nz(w * 9.0 + 4.0) - 0.28) * fill(fruta + 0.04));
  o = over(o, float3(0.2, 0.14, 0.08), fill(seg(w, float2(0.0, -r * 0.4), float2(r * 0.14, -r * 0.68)) - 0.035));
`),
};

// ============ ARSENAL DE LUMINE E BIOMAS ============
const V = (c) => `float3(${c[0]}, ${c[1]}, ${c[2]})`;
// corte em arco com pétalas/faíscas; centro e direção vêm do corpo
const ARCO = (cor, petala, centro, raio, ini, fim) => `
  {
    float2 c0 = ${centro};
    float2 f = p - c0;
    float k = sat((t - ${ini}) / (${fim} - ${ini}));
    float a0 = atan(f.y, f.x) - atan(dir.y, dir.x);
    a0 = atan(sin(a0), cos(a0));
    float passa = ss(0.0, 0.08, ss(0.0, 0.45, k) * 3.4 - 1.7 - a0) ;
    float fino = sat(1.0 - abs(a0) / 1.7);
    float dl = abs(length(f) - ${raio});
    float some = (1.0 - ss(0.45, 0.9, k)) * step(0.001, k);
    o = luz(o, ${V(cor)}, glow(dl - 0.12 * fino, 12.0) * passa * fino * some);
    o = over(o, float3(1.0), fill(dl - 0.06 * fino) * passa * step(0.05, fino) * some);
    for (int i = 0; i < 20; i++) {
      float j = float(i);
      float g = atan(dir.y, dir.x) + (h(j) - 0.5) * 3.0;
      float2 pos = c0 + float2(cos(g), sin(g)) * (${raio} + k * (0.2 + h(j + 4.0) * 0.9));
      pos.y += k * k * 0.5;
      float2 e = rot(p - pos, g * 2.0 + k * (3.0 + j));
      float pet = fill(length(e * float2(1.0, 2.1)) - 0.11);
      o = over(o, mix(${V(petala)}, ${V(cor)}, h(j + 7.0)), pet * step(0.05, k) * (1.0 - ss(0.65, 1.0, k)));
    }
  }
`;
// anel que se abre (ondas, brisas, bênçãos)
const ANEL = (cor, ini, fim) => `
  {
    float k = sat((t - ${ini}) / (${fim} - ${ini}));
    float raio = r * ss(0.0, 0.8, k);
    float onda = (fbm(float2(ang * 3.0, t * 6.0)) - 0.5) * 0.25;
    float some = (1.0 - ss(0.7, 1.0, k)) * step(0.001, k);
    o = luz(o, ${V(cor)}, glow(abs(d - raio + onda), 7.0) * some);
    o = over(o, mix(${V(cor)}, float3(1.0), 0.6), fill(abs(d - raio + onda) - 0.035) * some);
    o = over(o, ${V(cor)}, step(d, raio) * 0.16 * some);
  }
`;
// partículas subindo em volta do alvo (bônus)
const SOBE = (cor, n) => `
  for (int i = 0; i < ${n}; i++) {
    float j = float(i);
    float ph = fract(t * 1.6 + h(j));
    float2 pos = float2((h(j + 2.0) - 0.5) * 1.4, 0.6 - ph * 1.5);
    float vis = ss(0.0, 0.12, t) * (1.0 - ss(0.85, 1.0, t)) * (1.0 - ph);
    o = luz(o, ${V(cor)}, estrela(w - pos, 0.22) * vis);
  }
`;
const ORBITA = (forma, cor, n, dist) => `
  for (int i = 0; i < ${n}; i++) {
    float j = float(i);
    float g = t * 9.0 + j * 6.2832 / ${n}.0;
    float2 pos = float2(cos(g), sin(g) * 0.45) * ${dist} * (1.6 - 0.6 * ss(0.0, 0.4, t));
    float2 e = rot(w - pos, ${forma === "lamina" ? "-0.3" : "-g - 1.57"});
    float peca = ${forma === "lamina" ? "fill(max(abs(e.x) - 0.05 * sat(1.0 - e.y * -2.2), abs(e.y) - 0.3))" : "fill(length(e * float2(2.0, 1.0)) - 0.17)"};
    float vis = ss(0.0, 0.15, t) * (1.0 - ss(0.85, 1.0, t));
    o = luz(o, ${V(cor)}, glow(length(w - pos), 8.0) * 0.4 * vis);
    o = over(o, mix(${V(cor)}, float3(1.0), 0.3), peca * vis);
  }
`;
const BOLHA = (cor, quando) => `
  {
    float k = ss(0.0, ${quando}, t);
    float raio = max(r, 0.6) * k * (1.0 + sin(t * 30.0 + ang * 3.0) * 0.03);
    float some = 1.0 - ss(0.85, 1.0, t);
    o = over(o, ${V(cor)}, step(d, raio) * (0.12 + 0.35 * ss(0.55, 1.0, d / max(raio, 0.01))) * some);
    o = over(o, float3(0.9, 0.98, 1.0), fill(abs(d - raio) - 0.025) * some);
    o = over(o, float3(1.0), fill(length(w - float2(-0.4, -0.4) * raio) - raio * 0.12) * 0.8 * some);
    for (int i = 0; i < 10; i++) {
      float j = float(i);
      float ph = fract(t * 1.4 + h(j));
      float2 pos = float2((h(j + 3.0) - 0.5) * 1.5, 0.7 - ph * 1.6);
      o = luz(o, float3(0.7, 0.92, 1.0), fill(abs(length(w - pos) - 0.07) - 0.012) * (1.0 - ph) * some);
    }
  }
`;
// projétil de a até b
const VOO = (cor, ate) => `
  if (t < ${ate}) {
    float2 c = mix(a, b, ss(0.0, ${ate}, t));
    float tras = dot(p - c, -dir);
    float lado = dot(p - c, nor) + sin(tras * 7.0 - t * 40.0) * 0.07;
    float rabo = glow(abs(lado) - 0.08, 10.0) * step(0.0, tras) * (1.0 - ss(0.2, 2.2, tras));
    o = luz(o, ${V(cor)}, rabo);
    o = luz(o, float3(1.0), glow(length(p - c) - 0.14, 14.0));
  }
`;
const ROCHA = (pos, tam, semente) => `
  {
    float2 f = w - (${pos});
    float bordas = (nz(float2(atan(f.y, f.x) * 2.5, ${semente})) - 0.5) * 0.35;
    float pedra = length(f) / (${tam}) - 1.0 - bordas;
    o = over(o, float3(0.12, 0.09, 0.07), fill(pedra * ${tam} - 0.045));
    o = over(o, mix(float3(0.34, 0.28, 0.22), float3(0.66, 0.58, 0.47), sat(0.5 - (f.x + f.y) / (${tam}) * 0.5 + (fbm(f * 7.0) - 0.5))), fill(pedra * ${tam}));
  }
`;
const AZUL = [0.2, 0.5, 1.0], ROSA = [0.35, 0.62, 1.0], SANGUE = [0.75, 0.02, 0.08], AGUA = [0.2, 0.7, 1.0], VENTO = [0.6, 0.95, 0.9];
const FOLHA = [0.35, 0.75, 0.15], AMARELO = [1.0, 0.85, 0.15], GELO = [0.6, 0.85, 1.0], OURO = [1.0, 0.85, 0.35];
const frenteDe = "a + dir * 0.25";

Object.assign(EFEITOS, {
  libertador: MAIN(ARCO(AZUL, ROSA, frenteDe, "1.05", "0.05", "1.0")),
  trovejante: MAIN(`
    if (t < 0.38) {
      float k = t / 0.38;
      float2 c = mix(a, b, k);
      c.y -= sin(k * 3.14159) * 1.6;
      float2 e = rot(p - c, -k * 14.0);
      o = luz(o, float3(0.3, 0.6, 1.0), glow(length(p - c), 4.0) * 0.6);
      o = over(o, float3(0.92, 0.95, 1.0), fill(max(abs(e.x) - 0.07, abs(e.y) - 0.55)));
      o = over(o, float3(0.9, 0.75, 0.3), fill(max(abs(e.x) - 0.22, abs(e.y - 0.3) - 0.05)));
    } else {
      float k = (t - 0.38) / 0.62;
      float some = 1.0 - ss(0.6, 1.0, k);
      o = luz(o, float3(0.9, 0.95, 1.0), glow(d - 0.3, 3.0) * (1.0 - ss(0.0, 0.2, k)));
      o = luz(o, float3(0.5, 0.75, 1.0), glow(abs(d - 2.2 * ss(0.0, 0.5, k)), 9.0) * some);
      float racha = glow(abs(sin(ang * 5.0 + fbm(w * 5.0) * 4.0)) * d, 22.0) * step(d, 1.2 * ss(0.0, 0.25, k));
      o = over(o, float3(0.08, 0.06, 0.1), racha * some);
      o = over(o, float3(0.92, 0.95, 1.0), fill(max(abs(w.x) - 0.07, abs(w.y + 0.45) - 0.5)) * some);
      for (int i = 0; i < 22; i++) {
        float j = float(i);
        float g = h(j) * 6.2832;
        float2 pos = float2(cos(g), sin(g)) * (0.3 + h(j + 3.0) * 1.3) * ss(0.0, 0.6, k);
        pos.y += k * k * 0.6;
        o = over(o, float3(0.35, 0.6, 1.0), fill(length(rot(w - pos, g + k * 6.0) * float2(1.0, 2.1)) - 0.11) * some);
      }
    }
  `),
  dilacerante: MAIN(`
    for (int i = 0; i < 7; i++) {
      float j = float(i);
      float k = sat((t - j * 0.07) / 0.28);
      float2 e = rot(w - float2(h(j) - 0.5, h(j + 2.0) - 0.5) * 0.4, h(j + 5.0) * 3.14159);
      float some = (1.0 - ss(0.4, 1.0, k)) * step(0.001, k);
      float lamina = abs(e.y) - 0.05 * sat(1.0 - abs(e.x) / 0.85);
      float vai = step(e.x, -0.9 + k * 4.0);
      o = luz(o, float3(0.9, 0.05, 0.1), glow(lamina, 18.0) * vai * some * step(abs(e.x), 0.85));
      o = over(o, float3(1.0), fill(lamina) * vai * some * step(abs(e.x), 0.8));
    }
    for (int i = 0; i < 30; i++) {
      float j = float(i);
      float k = sat((t - 0.1 - h(j + 1.0) * 0.4) / 0.5);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * (0.1 + h(j + 3.0) * 1.1) * ss(0.0, 0.6, k);
      pos.y += k * k * 0.7;
      float pet = fill(length(rot(w - pos, g + k * 5.0) * float2(1.0, 1.9)) - 0.1);
      float3 cor = mix(float3(0.2, 0.45, 0.95), float3(0.65, 0.0, 0.08), step(0.45, h(j + 8.0)));
      o = over(o, cor, pet * step(0.001, k) * (1.0 - ss(0.7, 1.0, k)));
    }
  `),
  revitalizante: MAIN(ARCO([0.25, 0.95, 0.75], AGUA, "b - dir * 0.75", "0.8", "0.0", "0.7") + SOBE([0.4, 1.0, 0.6], 14)),
  afiar: MAIN(ORBITA("lamina", [0.9, 0.95, 1.0], 3, "0.75") + SOBE([1.0, 0.95, 0.7], 12)),
  dispersar: MAIN(VOO([0.5, 0.8, 1.0], "0.35") + `if (t >= 0.3) {` + ORBITA("lamina", [0.55, 0.85, 1.0], 5, "0.8") + `}`),
  lute: MAIN(ARCO(GELO, [0.95, 0.98, 1.0], "b - dir * 0.75", "0.8", "0.0", "0.75") + `
    float k = ss(0.3, 0.55, t) * (1.0 - ss(0.75, 1.0, t));
    float cristal = abs(sin(ang * 3.0)) * 0.35 + 0.25;
    o = over(o, float3(0.75, 0.92, 1.0), fill(d - cristal * k) * k * 0.8);
  `),
  estrela: MAIN(`
    float some = 1.0 - ss(0.82, 1.0, t);
    float queda = ss(0.0, 0.4, t);
    float2 c = b + float2((1.0 - queda) * 2.5, -(1.0 - queda) * 4.0);
    if (t < 0.42) { o = luz(o, float3(1.0, 0.9, 0.5), estrela(p - c, 0.9) + glow(length(p - c) - 0.1, 10.0));
      o = luz(o, float3(0.6, 0.75, 1.0), glow(abs(dot(p - c, normalize(float2(4.0, 2.5)))), 14.0) * step(0.0, dot(p - c, float2(2.5, -4.0))) * 0.6); }
    float k = ss(0.4, 0.7, t);
    o = luz(o, float3(1.0, 0.85, 0.35), estrela(rot(w, t * 1.5), 1.6 * k) * some);
    o = luz(o, float3(1.0, 0.95, 0.8), glow(abs(d - 1.4 * ss(0.4, 0.8, t)), 8.0) * k * some);
    o = luz(o, float3(1.0, 0.8, 0.3), glow(abs(w.x), 5.0) * step(w.y, 0.4) * k * some * 0.6);
  ` + SOBE([0.65, 0.8, 1.0], 18)),
  congelar: MAIN(`
    float some = 1.0 - ss(0.8, 1.0, t);
    for (int i = 0; i < 8; i++) {
      float j = float(i);
      float g = j * 0.7854 + 0.2;
      float cresce = ss(j * 0.03, 0.35 + j * 0.03, t);
      float2 e = rot(w - float2(cos(g), sin(g)) * 0.62, -g);
      float ponta = abs(e.y) * 3.0 + abs(e.x) - 0.34 * cresce;
      o = over(o, mix(float3(0.45, 0.75, 1.0), float3(0.95, 0.99, 1.0), sat(e.x * 3.0 + 0.5)), fill(ponta * 0.6) * some * cresce);
    }
    o = luz(o, float3(0.6, 0.85, 1.0), glow(abs(d - 0.75), 6.0) * ss(0.1, 0.4, t) * some);
  ` + SOBE([0.9, 0.97, 1.0], 16)),
  perfumada: MAIN(ARCO(AMARELO, [1.0, 0.95, 0.55], frenteDe, "1.05", "0.0", "0.65") + `
    float2 f = p - (a + dir * 1.1);
    float k = ss(0.15, 0.6, t);
    float nuvem = sat(1.0 - length(f) / (1.5 * k + 0.01) + (fbm(f * 2.5 - float2(t * 3.0, t * 2.0)) - 0.5) * 1.4);
    o = over(o, float3(1.0, 0.88, 0.25), nuvem * 0.6 * (1.0 - ss(0.7, 1.0, t)));
  `),
  escudofolhas: MAIN(ORBITA("folha", FOLHA, 9, "0.85") + `
    o = over(o, float3(0.4, 0.8, 0.2), fill(abs(d - 0.85) - 0.06) * ss(0.3, 0.5, t) * (1.0 - ss(0.8, 1.0, t)) * 0.8);
  `),
  campoespinhos: MAIN(ANEL([0.3, 0.7, 0.1], "0.0", "0.9") + `
    for (int i = 0; i < 40; i++) {
      float j = float(i);
      float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * sqrt(h(j + 5.0)) * r * 0.95;
      float k = ss(length(pos) / r * 0.5, length(pos) / r * 0.5 + 0.2, t) * (1.0 - ss(0.8, 1.0, t));
      float2 e = w - pos;
      float espinho = max(abs(e.x) - 0.09 * sat(-e.y / 0.5 + 0.1), max(e.y, -e.y - 0.5 * k));
      o = over(o, float3(0.1, 0.2, 0.04), fill(espinho - 0.03) * step(0.01, k));
      o = over(o, float3(0.45, 0.65, 0.2), fill(espinho) * step(0.01, k));
    }
  `),
  cipo: MAIN(`
    float some = 1.0 - ss(0.75, 1.0, t);
    for (int i = 0; i < 6; i++) {
      float j = float(i);
      float g = (j / 5.0 - 0.5) * q * 1.9;
      float2 e = rot(p - a, -atan(dir.y, dir.x) - g);
      float vai = ss(j * 0.04, 0.35 + j * 0.04, t) * len;
      float y = e.y - sin(e.x * 3.0 + j * 2.0 - t * 18.0) * 0.18 * sat(e.x / 2.0);
      float dl = abs(y) - 0.085 * (1.0 - e.x / (len + 0.5));
      float tr = step(0.2, e.x) * step(e.x, vai) * some;
      o = over(o, float3(0.08, 0.18, 0.03), fill(dl - 0.035) * tr);
      o = over(o, float3(0.3, 0.58, 0.14), fill(dl) * tr);
      o = over(o, float3(0.55, 0.85, 0.25), fill(length(float2(fract(e.x * 1.7) - 0.5, (y - 0.14) * 2.2)) - 0.14) * tr);
      o = luz(o, float3(0.8, 1.0, 0.5), glow(length(e - float2(vai, 0.0)) - 0.08, 12.0) * some * step(t, 0.55));
    }
  `),
  crisantemos: MAIN(ANEL([0.75, 1.0, 0.75], "0.0", "0.7") + `
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * sqrt(h(j + 5.0)) * r * 0.95;
      float k = ss(length(pos) / r * 0.35, length(pos) / r * 0.35 + 0.25, t) * (1.0 - ss(0.8, 1.0, t));
      float2 e = w - pos;
      float a2 = atan(e.y, e.x) + h(j) * 3.0 + t;
      float flor = length(e) - (0.16 + 0.1 * abs(cos(a2 * 6.0))) * k;
      o = over(o, float3(0.55, 0.6, 0.5), fill(flor - 0.02) * step(0.01, k));
      o = over(o, float3(0.99, 0.99, 0.94), fill(flor) * step(0.01, k));
      o = over(o, float3(1.0, 0.85, 0.2), fill(length(e) - 0.07 * k) * step(0.01, k));
      o = luz(o, float3(0.5, 1.0, 0.6), estrela(w - pos - float2(0.0, -fract(t * 2.0 + h(j)) * 0.8), 0.16) * k * step(0.5, t));
    }
  `),
  laminabolhas: MAIN(ANEL(AGUA, "0.0", "0.75") + `
    float some = 1.0 - ss(0.7, 1.0, t);
    float giro = atan(sin(ang - t * 14.0), cos(ang - t * 14.0));
    o = over(o, float3(0.9, 0.98, 1.0), fill(abs(d - 1.15) - 0.07 * sat(1.0 + giro / 3.0)) * step(giro, 0.0) * some);
    for (int i = 0; i < 30; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * (0.5 + h(j + 2.0)) * ss(0.05, 0.6, t);
      pos.y -= t * h(j + 4.0) * 0.6;
      float raio = 0.06 + h(j + 7.0) * 0.09;
      o = over(o, float3(0.5, 0.85, 1.0), step(length(w - pos), raio) * 0.25 * some);
      o = over(o, float3(0.92, 0.99, 1.0), fill(abs(length(w - pos) - raio) - 0.012) * some);
    }
  `),
  bencao: MAIN(ANEL(AGUA, "0.0", "0.75") + ANEL([0.6, 0.95, 1.0], "0.18", "0.95") + ANEL([0.85, 1.0, 1.0], "0.36", "1.0")),
  protetora: MAIN(VOO(AGUA, "0.25") + `if (t >= 0.25) {` + BOLHA(AGUA, "0.5") + `}`),
  bolhacura: MAIN(BOLHA([0.25, 0.9, 0.75], "0.3") + SOBE([0.5, 1.0, 0.6], 14)),
  bolhacura1: MAIN(BOLHA([0.25, 0.9, 0.75], "0.3") + SOBE([0.5, 1.0, 0.6], 24)),
  chuvalaminas: MAIN(`
    float entra = ss(0.0, 0.2, t);
    o = over(o, float3(0.15, 0.55, 0.9), step(d, r) * 0.18 * entra);
    for (int i = 0; i < 34; i++) {
      float j = float(i);
      float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * sqrt(h(j + 5.0)) * r * 0.9;
      float ph = fract(t * 2.2 + h(j + 9.0));
      float2 e = w - pos + float2(0.0, (1.0 - sat(ph / 0.55)) * 3.0);
      float esp = max(abs(e.x) - 0.055 * sat((0.25 - e.y) * 3.0), abs(e.y + 0.1) - 0.35);
      o = over(o, float3(0.75, 0.93, 1.0), fill(esp) * step(ph, 0.6) * entra);
      o = luz(o, float3(0.5, 0.85, 1.0), glow(abs(length((w - pos - float2(0.0, 0.25)) * float2(1.0, 2.2)) - (ph - 0.55) * 1.1), 22.0) * step(0.55, ph) * (1.0 - ph) * 2.0 * entra);
    }
  `),
  ventos: MAIN(VOO(VENTO, "0.3") + `
    float k = ss(0.25, 0.45, t) * (1.0 - ss(0.82, 1.0, t));
    float2 e = rot(w, t * 5.0);
    float rosa = min(max(abs(e.x) * 4.0 + abs(e.y) - 0.95, -1.0), max(abs(e.y) * 4.0 + abs(e.x) - 0.95, -1.0));
    o = over(o, float3(0.9, 1.0, 0.97), fill(rosa * 0.25) * k * 0.9);
    o = over(o, float3(0.4, 0.85, 0.8), fill(abs(d - 0.85) - 0.03) * k);
  `),
  ventoetereo: MAIN(VOO(VENTO, "0.45") + `
    if (t >= 0.45) {
      float k = (t - 0.45) / 0.55;
      float espiral = sin(ang * 3.0 - d * 9.0 + k * 22.0);
      o = luz(o, float3(0.65, 1.0, 0.92), sat(espiral) * sat(1.0 - d / (0.3 + k * 1.3)) * (1.0 - k) * 1.5);
      o = luz(o, float3(1.0), glow(d, 4.0) * (1.0 - ss(0.0, 0.25, k)));
    }
  `),
  brisa: MAIN(ANEL(VENTO, "0.0", "0.75") + `
    float vis = ss(0.0, 0.2, t) * (1.0 - ss(0.75, 1.0, t));
    float fio = sat(sin(ang * 5.0 + d * 2.5 - t * 14.0) - 0.75) * 4.0 * step(d, r) * sat(d / 1.2);
    o = luz(o, float3(0.75, 1.0, 0.9), fio * 0.35 * vis);
  `),
  torpedo: MAIN(`
    float ponta = ss(0.0, 0.5, t) * len;
    float some = 1.0 - ss(0.6, 1.0, t);
    float tr = step(0.0, s) * step(s, ponta);
    float giro = sin(s * 5.0 + n * 9.0 - t * 50.0);
    o = luz(o, float3(0.55, 0.95, 0.9), tr * sat(1.0 - abs(n) / 0.6) * (0.35 + 0.65 * sat(giro)) * some);
    o = over(o, float3(0.95, 1.0, 1.0), tr * fill(abs(n - sin(s * 4.0 - t * 40.0) * 0.28) - 0.03) * some);
    o = luz(o, float3(1.0), glow(length(p - (a + dir * ponta)) - 0.3, 7.0) * step(t, 0.55));
  `),
  tornado: MAIN(`
    float k = ss(0.0, 0.4, t);
    float espiral = sin(ang * 4.0 + d * 6.0 - t * 26.0) + (fbm(w * 3.0 + t * 4.0) - 0.5) * 2.0;
    float corpo = sat(1.0 - d / (r * k + 0.01));
    o = over(o, float3(0.55, 0.68, 0.7), sat(corpo * 2.5) * (0.25 + 0.45 * sat(espiral)) * k);
    o = over(o, float3(0.95, 1.0, 1.0), sat(espiral - 0.75) * sat(corpo * 3.0) * k);
    o = over(o, float3(0.2, 0.26, 0.3), fill(d - 0.18 * k));
  `),
  esmagar: MAIN(`
    float cai = ss(0.0, 0.32, t);
    float some = 1.0 - ss(0.75, 1.0, t);
    if (t >= 0.32) {
      float k = (t - 0.32) / 0.68;
      o = luz(o, float3(0.85, 0.7, 0.45), glow(abs(d - 1.5 * ss(0.0, 0.4, k)), 8.0) * some);
      o = over(o, float3(0.1, 0.07, 0.05), glow(abs(sin(ang * 4.0 + fbm(w * 5.0) * 4.0)) * d, 20.0) * step(d, 1.2) * some);
    } else {
      o = luz(o, float3(1.0), glow(abs(w.x) - 0.06, 14.0) * step(w.y, -(1.0 - cai) * 3.0) * step(-(1.0 - cai) * 3.0 - 2.0, w.y));
    }
    if (some > 0.05) {` + ROCHA("float2(0.0, -(1.0 - cai) * 3.5)", "0.62", "3.0") + `}
  `),
  terremoto: MAIN(`
    float some = 1.0 - ss(0.8, 1.0, t);
    float2 tr = float2(nz(float2(t * 60.0, 1.0)) - 0.5, nz(float2(t * 60.0, 9.0)) - 0.5) * 0.25 * some;
    float2 f = w + tr;
    float df = length(f), af = atan(f.y, f.x);
    float alc = r * ss(0.0, 0.55, t);
    float racha = abs(sin(af * 6.0 + fbm(f * 1.8) * 7.0)) * df / 6.0;
    float racha2 = abs(sin(af * 13.0 + fbm(f * 3.0 + 4.0) * 9.0)) * df / 13.0;
    float dentro = step(df, alc) * some;
    o = over(o, float3(0.45, 0.34, 0.2), dentro * 0.22);
    o = luz(o, float3(1.0, 0.65, 0.25), glow(racha, 14.0) * dentro * 0.5);
    o = over(o, float3(0.09, 0.06, 0.04), fill(racha - 0.035) * dentro);
    o = over(o, float3(0.15, 0.1, 0.06), fill(racha2 - 0.012) * dentro * step(0.8, df));
    for (int i = 0; i < 3; i++) {
      float k = fract(t * 2.0 + float(i) / 3.0);
      o = luz(o, float3(0.8, 0.65, 0.4), glow(abs(df - k * r), 10.0) * (1.0 - k) * some);
    }
  `),
  montanha: MAIN(`
    float some = 1.0 - ss(0.85, 1.0, t);
    for (int i = 0; i < 14; i++) {
      float j = float(i);
      float g = h(j) * 6.2832;
      float2 pos = float2(cos(g), sin(g)) * (0.7 + sqrt(h(j + 5.0)) * (r - 0.9));
      float k = sat((t - h(j + 9.0) * 0.45) / 0.3);
      float toca = step(0.999, k);
      float depois = sat((t - h(j + 9.0) * 0.45 - 0.3) / 0.35);
      o = over(o, float3(0.0), sat(1.0 - length((w - pos) * float2(1.0, 1.8)) / 0.5) * k * 0.4 * some);
      o = luz(o, float3(0.9, 0.75, 0.5), glow(abs(length(w - pos) - depois * 1.1), 11.0) * toca * (1.0 - depois));
      if (k > 0.01 && some > 0.05) {` + ROCHA("pos + float2(0.0, -(1.0 - k * k) * 4.0)", "(0.3 + h(j + 2.0) * 0.18)", "j * 3.0") + `}
    }
  `),
  devorar: MAIN(ARCO(SANGUE, [0.4, 0.0, 0.05], "b - dir * 0.75", "0.8", "0.0", "0.5") + `
    for (int i = 0; i < 24; i++) {
      float j = float(i);
      float k = sat((t - 0.25 - h(j) * 0.3) / 0.4);
      float2 pos = mix(b, a, k * k) + nor * sin(k * 3.14159) * (h(j + 2.0) - 0.5) * 1.4;
      float vis = step(0.001, k) * (1.0 - step(0.999, k));
      o = luz(o, float3(0.8, 0.0, 0.08), glow(length(p - pos) - 0.06, 18.0) * vis);
      o = over(o, float3(0.55, 0.0, 0.03), fill(length(p - pos) - 0.05) * vis);
    }
  `),
  carmesim: MAIN(`
    if (t < 0.4) {
      float2 c = mix(a, b, ss(0.0, 0.4, t));
      float raio = 0.22 + 0.12 * ss(0.0, 0.25, t);
      o = luz(o, float3(0.9, 0.0, 0.1), glow(length(p - c) - raio, 7.0) * 0.8);
      o = over(o, float3(0.45, 0.0, 0.03), fill(length(p - c) - raio));
      o = over(o, float3(1.0, 0.45, 0.45), fill(length(p - c + float2(0.08, 0.1)) - 0.07));
    } else {
      float k = (t - 0.4) / 0.6;
      float some = 1.0 - ss(0.55, 1.0, k);
      float mancha = d - r * ss(0.0, 0.2, k) * (0.85 + (fbm(float2(ang * 5.0, 2.0)) - 0.5) * 0.7);
      o = over(o, float3(0.48, 0.0, 0.04), fill(mancha) * some * 0.85);
      o = luz(o, float3(1.0, 0.15, 0.2), glow(abs(d - r * 1.5 * ss(0.0, 0.35, k)), 9.0) * some);
      o = luz(o, float3(1.0, 0.7, 0.7), glow(d, 3.0) * (1.0 - ss(0.0, 0.15, k)));
      for (int i = 0; i < 30; i++) {
        float j = float(i);
        float g = h(j) * 6.2832;
        float2 pos = float2(cos(g), sin(g)) * r * (0.4 + h(j + 3.0)) * ss(0.0, 0.4, k);
        o = over(o, float3(0.65, 0.0, 0.05), fill(length(rot(w - pos, -g) * float2(0.55, 1.4)) - 0.07) * some);
      }
    }
  `),
  purosangue: MAIN(`
    float some = 1.0 - ss(0.85, 1.0, t);
    o = luz(o, float3(0.9, 0.05, 0.12), glow(abs(d - 0.9 * (1.0 - ss(0.0, 0.5, t)) - 0.15), 9.0) * step(t, 0.6));
    o = luz(o, float3(1.0, 0.85, 0.85), glow(abs(d - 1.3 * ss(0.5, 0.9, t)), 8.0) * step(0.5, t) * some);
  ` + SOBE([1.0, 0.3, 0.35], 18)),
  luanova: MAIN(`
    float k = ss(0.0, 0.65, t);
    o = over(o, float3(0.65, 0.0, 0.05), step(d, r * k) * 0.3);
    o = luz(o, float3(1.0, 0.1, 0.12), glow(abs(d - r * k), 6.0));
    float lua = d - 0.75 * ss(0.15, 0.7, t);
    o = luz(o, float3(1.0, 0.05, 0.1), glow(lua, 3.0) * 0.8);
    o = over(o, mix(float3(0.45, 0.0, 0.03), float3(0.9, 0.18, 0.15), sat(0.5 - (w.x + w.y) + (fbm(w * 5.0) - 0.5))), fill(lua));
  `),
  luaexplode: MAIN(`
    if (t < 0.4) {
      float2 c = mix(a, b, ss(0.05, 0.4, t));
      float lua = length(p - c) - 0.75;
      o = luz(o, float3(1.0, 0.1, 0.1), glow(lua, 3.0));
      o = over(o, mix(float3(0.55, 0.0, 0.03), float3(1.0, 0.3, 0.2), sat(0.5 - (p.x - c.x + p.y - c.y))), fill(lua));
    } else {
      float k = (t - 0.4) / 0.6;
      float some = 1.0 - ss(0.5, 1.0, k);
      o = over(o, float3(0.9, 0.02, 0.12), step(d, r * ss(0.0, 0.2, k)) * 0.65 * some);
      o = luz(o, float3(1.0, 0.25, 0.35), glow(abs(d - r * 1.35 * ss(0.0, 0.4, k)), 6.0) * some);
      o = luz(o, float3(1.0, 0.8, 0.8), glow(d - 0.4, 1.6) * (1.0 - ss(0.0, 0.2, k)));
      for (int i = 0; i < 40; i++) {
        float j = float(i);
        float g = h(j) * 6.2832;
        float2 pos = float2(cos(g), sin(g)) * r * (0.3 + h(j + 3.0) * 1.1) * ss(0.0, 0.6, k);
        o = luz(o, float3(1.0, 0.1, 0.2), glow(length(w - pos) - 0.04, 20.0) * some);
      }
    }
  `),
});

// objetos que ficam no mapa
Object.assign(AURAS, {
  chuva: MAIN(`
    o = over(o, float3(0.15, 0.55, 0.9), step(d, r) * 0.14);
    o = over(o, float3(0.65, 0.9, 1.0), fill(abs(d - r) - 0.025) * 0.8);
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * sqrt(h(j + 5.0)) * r * 0.88;
      float ph = fract(t * 1.0 + h(j + 9.0));
      float2 e = w - pos + float2(0.0, (1.0 - sat(ph / 0.5)) * 1.8);
      float esp = max(abs(e.x) - 0.05 * sat((0.25 - e.y) * 3.0), abs(e.y + 0.08) - 0.3);
      o = over(o, float3(0.8, 0.95, 1.0), fill(esp) * step(ph, 0.62) * ss(0.0, 0.15, ph));
    }
  `),
  tornado: MAIN(`
    float espiral = sin(ang * 4.0 + d * 6.0 - t * 7.0685) + (fbm(w * 3.0) - 0.5) * 1.6;
    float corpo = sat(1.0 - d / r);
    o = over(o, float3(0.55, 0.68, 0.7), sat(corpo * 2.5) * (0.2 + 0.4 * sat(espiral)));
    o = over(o, float3(0.95, 1.0, 1.0), sat(espiral - 0.75) * sat(corpo * 3.0));
    o = over(o, float3(0.2, 0.26, 0.3), fill(d - 0.18));
  `),
  lua: MAIN(`
    float pulso = 0.5 + 0.5 * sin(t * 1.5708);
    o = over(o, float3(0.65, 0.0, 0.05), step(d, r) * (0.16 + 0.07 * pulso));
    o = luz(o, float3(1.0, 0.1, 0.12), glow(abs(d - r), 9.0) * 0.7);
    float lua = d - 0.75;
    o = luz(o, float3(1.0, 0.05, 0.1), glow(lua, 3.0) * (0.45 + 0.3 * pulso));
    o = over(o, mix(float3(0.45, 0.0, 0.03), float3(0.9, 0.18, 0.15), sat(0.5 - (w.x + w.y) + (fbm(w * 5.0) - 0.5))), fill(lua));
  `),
});

// ---------- brilhos das magias com arte pintada ----------
const CIRCULO = (cor, quando) => `
  {
    float k = ss(0.0, ${quando}, t);
    float some = 1.0 - ss(0.82, 1.0, t);
    o = luz(o, ${V(cor)}, glow(abs(d - r * k), 5.0) * some);
    o = luz(o, float3(1.0), glow(abs(d - r * k), 30.0) * some * 0.7);
  }
`;
const PONTOS = (cor, n, sobe) => `
  for (int i = 0; i < ${n}; i++) {
    float j = float(i);
    float ph = fract(t * 1.3 + h(j + 1.0));
    float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * sqrt(h(j + 5.0)) * r;
    pos.y -= ph * ${sobe};
    float vis = ss(0.15, 0.4, t) * (1.0 - ss(0.85, 1.0, t)) * sin(ph * 3.14159);
    o = luz(o, ${V(cor)}, estrela(w - pos, 0.2) * vis);
  }
`;
const IMPACTO = (cor, quando, alcance) => `
  if (t >= ${quando}) {
    float k = (t - ${quando}) / (1.0 - ${quando});
    float some = 1.0 - ss(0.35, 0.9, k);
    o = luz(o, ${V(cor)}, glow(abs(d - ${alcance} * ss(0.0, 0.45, k)), 7.0) * some);
    o = luz(o, float3(1.0), glow(d, 3.0) * (1.0 - ss(0.0, 0.18, k)));
    for (int i = 0; i < 20; i++) {
      float j = float(i);
      float2 pos = float2(cos(h(j) * 6.2832), sin(h(j) * 6.2832)) * (0.3 + h(j + 3.0)) * ${alcance} * ss(0.0, 0.6, k);
      pos.y += k * k * 0.5;
      o = over(o, ${V(cor)}, fill(length(w - pos) - 0.06) * some);
    }
  }
`;
Object.assign(EFEITOS, {
  crisantemos: MAIN(CIRCULO([0.6, 1.0, 0.7], "0.45") + PONTOS([0.9, 1.0, 0.85], 34, "1.1") + `
    for (int i = 0; i < 30; i++) { // pétalas soltas no ar
      float j = float(i);
      float ph = fract(t * 0.9 + h(j));
      float g = h(j + 4.0) * 6.2832 + t * 3.0;
      float2 pos = float2(cos(g), sin(g)) * r * (0.25 + h(j + 7.0) * 0.75);
      pos.y -= ph * 0.8;
      float pet = fill(length(rot(w - pos, g * 2.0 + ph * 6.0) * float2(1.0, 2.4)) - 0.13);
      o = over(o, float3(0.98, 0.97, 0.92), pet * ss(0.3, 0.5, t) * (1.0 - ss(0.82, 1.0, t)));
    }
  `),
  campoespinhos: MAIN(CIRCULO([0.45, 0.9, 0.2], "0.5") + PONTOS([0.6, 1.0, 0.3], 20, "0.8")),
  cipo: MAIN(`
    for (int i = 0; i < 24; i++) {
      float j = float(i);
      float k = sat((t - 0.2 - h(j) * 0.3) / 0.45);
      float g = atan(dir.y, dir.x) + (h(j + 2.0) - 0.5) * q * 2.4;
      float2 pos = a + float2(cos(g), sin(g)) * len * (0.45 + h(j + 5.0) * 0.6 + k * 0.15);
      pos.y += k * k * 0.5;
      float folha = fill(length(rot(p - pos, g + k * 7.0) * float2(1.0, 2.2)) - 0.12);
      o = over(o, float3(0.35, 0.65, 0.15), folha * step(0.001, k) * (1.0 - ss(0.6, 1.0, k)));
      o = luz(o, float3(0.8, 1.0, 0.5), estrela(p - pos, 0.18) * step(0.001, k) * (1.0 - k));
    }
  `),
  libertador: MAIN(`
    float k = sat(t / 0.7);
    float2 c = a + dir * 0.9;
    o = luz(o, float3(0.2, 0.45, 1.0), glow(abs(length(p - c) - 0.9), 6.0) * sin(k * 3.14159) * 0.6);
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float g = atan(dir.y, dir.x) + (h(j) - 0.5) * 3.2;
      float2 pos = c + float2(cos(g), sin(g)) * (0.4 + k * (0.5 + h(j + 4.0)));
      pos.y += k * k * 0.7;
      float pet = fill(length(rot(p - pos, g * 2.0 + k * (3.0 + j)) * float2(1.0, 2.1)) - 0.11);
      o = over(o, mix(float3(0.15, 0.35, 0.95), float3(0.55, 0.75, 1.0), h(j + 7.0)), pet * ss(0.15, 0.35, t) * (1.0 - ss(0.7, 1.0, t)));
      o = luz(o, float3(0.6, 0.8, 1.0), estrela(p - pos - dir * 0.25, 0.16) * sin(k * 3.14159) * step(0.6, h(j + 9.0)));
    }
  `),
  torpedo: MAIN(`
    float ponta = ss(0.04, 0.55, t) * len;
    float some = 1.0 - ss(0.6, 1.0, t);
    o = luz(o, float3(0.55, 0.95, 0.9), step(0.0, s) * step(s, ponta) * glow(abs(n) - 0.12, 5.0) * some * 0.5);
    for (int i = 0; i < 30; i++) {
      float j = float(i);
      float2 pos = a + dir * h(j) * len + nor * (h(j + 2.0) - 0.5) * (0.5 + t * 1.6);
      o = luz(o, float3(0.85, 1.0, 0.95), estrela(p - pos, 0.18) * step(h(j) * len, ponta) * some);
    }
  ` + IMPACTO([0.6, 0.95, 0.9], "0.55", "1.4")),
  ventoetereo: MAIN(IMPACTO([0.6, 0.95, 0.9], "0.45", "1.3")),
  tornado: MAIN(`
    float k = ss(0.0, 0.4, t);
    o = over(o, float3(0.5, 0.65, 0.68), step(d, r) * 0.18 * k);
    o = over(o, float3(0.15, 0.2, 0.24), glow(d - 0.15, 4.0) * 0.6 * k);
    for (int i = 0; i < 24; i++) {
      float j = float(i);
      float g = h(j) * 6.2832 + t * (9.0 + h(j + 2.0) * 8.0);
      float2 pos = float2(cos(g), sin(g)) * r * (0.2 + h(j + 5.0) * 0.9);
      o = over(o, mix(float3(0.75, 0.7, 0.55), float3(0.4, 0.65, 0.3), step(0.6, h(j + 8.0))), fill(length(rot(w - pos, g) * float2(2.0, 1.0)) - 0.1) * k);
    }
  `),
  esmagar: MAIN(`
    o = over(o, float3(0.0), sat(1.0 - length(w * float2(1.0, 1.7)) / 1.0) * ss(0.0, 0.32, t) * 0.5 * (1.0 - ss(0.75, 1.0, t)));
    if (t >= 0.32) { o = over(o, float3(0.1, 0.07, 0.05), glow(abs(sin(ang * 4.0 + fbm(w * 5.0) * 4.0)) * d, 20.0) * step(d, 1.5) * (1.0 - ss(0.75, 1.0, t))); }
  ` + IMPACTO([0.75, 0.6, 0.4], "0.32", "1.8")),
  montanha: MAIN(`
    for (int i = 0; i < 11; i++) {
      float j = float(i);
      float g = j * 2.39996;
      float2 pos = float2(cos(g), sin(g)) * (1.0 + fract(j * 0.618) * (r - 1.1));
      float atraso = fract(j * 0.377) * 0.45;
      float k = sat((t - atraso) / 0.3);
      float depois = sat((t - atraso - 0.3) / 0.35);
      o = over(o, float3(0.0), sat(1.0 - length((w - pos) * float2(1.0, 1.8)) / 0.6) * k * 0.45 * (1.0 - ss(0.84, 1.0, t)));
      o = luz(o, float3(0.9, 0.75, 0.5), glow(abs(length(w - pos) - depois * 1.2), 10.0) * step(0.999, k) * (1.0 - depois));
    }
  `),
});

// ---------- condições que ainda não tinham desenho (t vai de 0 a 8 s e recomeça) ----------
const ESTRELINHAS = (cor, n, giro) => `
  for (int i = 0; i < ${n}; i++) {
    float g = t * ${giro} + float(i) * 6.2832 / ${n}.0;
    float2 pos = float2(cos(g), sin(g) * 0.4) * r * 1.05 - float2(0.0, r * 0.15);
    o = luz(o, ${V(cor)}, estrela(w - pos, r * 0.9));
    o = over(o, float3(1.0), fill(length(w - pos) - r * 0.055));
  }
`;
const OFUSCADO = (n) => MAIN(`
  float forca = ${n}.0 / 3.0;
  float pulso = 0.75 + 0.25 * sin(t * 3.92699 * ${n}.0);
  float2 olho = w - float2(0.0, -r * 0.45);
  o = luz(o, float3(1.0, 0.92, 0.35), glow(length(olho) - r * 0.25 * forca, 5.0 / r) * (0.3 + 0.55 * forca) * pulso);
  o = luz(o, float3(1.0), estrela(olho, r * (1.0 + 2.2 * forca)) * pulso);
  o = over(o, float3(1.0, 0.85, 0.2), fill(abs(d - r * 1.02) - 0.02 - 0.03 * forca) * (0.35 + 0.6 * forca));
  for (int i = 0; i < ${n}; i++) {
    float2 pos = float2((float(i) - float(${n} - 1) * 0.5) * r * 0.42, -r * 1.12);
    o = over(o, float3(0.2, 0.12, 0.0), fill(length(w - pos) - r * 0.16));
    o = over(o, float3(1.0, 0.9, 0.3), fill(length(w - pos) - r * 0.11));
  }
`);
Object.assign(AURAS, {
  estrela: MAIN(`
    o = luz(o, float3(1.0, 0.78, 0.25), glow(abs(d - r), 7.0) * (0.45 + 0.2 * sin(t * 2.35619)));
    for (int i = 0; i < 8; i++) {
      float j = float(i);
      float ph = fract(t * 0.5 + h(j));
      float2 pos = float2((h(j + 2.0) - 0.5) * 1.8, 0.9 - ph * 2.0) * r;
      o = luz(o, float3(1.0, 0.95, 0.6), estrela(w - pos, r * 0.5) * (1.0 - ph));
    }
  ` + ESTRELINHAS([1.0, 0.85, 0.3], 3, "1.5708")),
  esperanca: MAIN(`
    o = over(o, float3(0.5, 0.75, 1.0), glow(abs(d - r), 9.0) * 0.5);
    for (int i = 0; i < 6; i++) {
      float g = t * 0.7854 + float(i) * 1.0472;
      float2 f = rot(w - float2(cos(g), sin(g)) * r * 1.05, -g);
      float cristal = abs(f.x) * 0.6 + abs(f.y) * 1.7 - r * 0.17;
      o = over(o, float3(0.15, 0.3, 0.6), fill(cristal - 0.04));
      o = over(o, float3(0.8, 0.95, 1.0), fill(cristal));
    }
  `),
  afiado: MAIN(`
    o = luz(o, float3(0.75, 0.85, 1.0), glow(abs(d - r), 14.0) * 0.35);
    for (int i = 0; i < 3; i++) {
      float j = float(i);
      float ph = fract(t * 0.75 + j * 0.333);
      float g = j * 2.0944 + 0.6;
      float2 f = rot(w - float2(cos(g), sin(g)) * r * 0.8, -0.785);
      float risco = max(abs(f.x) - r * 0.55 * sin(ph * 3.14159), abs(f.y) - r * 0.035 * (1.0 - sat(abs(f.x) / (r * 0.55))));
      o = over(o, float3(0.2, 0.25, 0.4), fill(risco - 0.025) * step(ph, 0.6));
      o = over(o, float3(1.0), fill(risco) * step(ph, 0.6));
      o = luz(o, float3(1.0), estrela(f, r * 0.8) * sat(1.0 - abs(ph - 0.3) * 6.0));
    }
  `),
  rosa: MAIN(`
    float2 f = rot(w, t * 0.7854);
    float2 g = rot(f, 0.7854);
    float longa = min(abs(f.x) * 5.0 + abs(f.y), abs(f.y) * 5.0 + abs(f.x)) - r * 1.3;
    float curta = min(abs(g.x) * 5.0 + abs(g.y), abs(g.y) * 5.0 + abs(g.x)) - r * 0.85;
    float fora = ss(r * 0.65, r * 0.85, d);
    o = over(o, float3(0.05, 0.25, 0.3), fill(min(longa, curta) - 0.08) * fora);
    o = over(o, float3(0.5, 1.0, 0.9), fill(min(longa, curta)) * fora);
    o = over(o, float3(0.85, 1.0, 0.95), fill(abs(d - r) - 0.02) * 0.85);
  `),
  brisa: MAIN(`
    for (int i = 0; i < 3; i++) {
      float j = float(i);
      float a1 = fract((ang / 6.2832) + t * 0.5 + j * 0.333);
      float raio = r * (0.9 + j * 0.13);
      float fita = abs(d - raio) - 0.045 * a1;
      o = over(o, float3(0.65, 1.0, 0.8), fill(fita) * ss(0.35, 0.9, a1));
      float g = -t * 3.14159 + j * 2.0944;
      float2 e = rot(w - float2(cos(g), sin(g)) * raio, -g - 1.2);
      o = over(o, float3(0.1, 0.3, 0.08), fill(length(e * float2(1.0, 2.3)) - r * 0.19));
      o = over(o, float3(0.5, 0.85, 0.25), fill(length(e * float2(1.0, 2.3)) - r * 0.14));
    }
  `),
  lamina: MAIN(`
    for (int i = 0; i < 4; i++) {
      float g = t * 1.5708 + float(i) * 1.5708;
      float2 e = w - float2(cos(g) * r * 1.08, sin(g) * r * 0.75);
      float peca = max(abs(e.x) - r * 0.085 * sat(1.0 - (e.y / r) * -2.4), abs(e.y) - r * 0.38);
      float guarda = max(abs(e.x) - r * 0.16, abs(e.y + r * 0.24) - r * 0.035);
      o = luz(o, float3(0.3, 0.6, 1.0), glow(peca, 12.0) * 0.45);
      o = over(o, float3(0.08, 0.15, 0.35), fill(min(peca, guarda) - 0.035));
      o = over(o, float3(0.75, 0.9, 1.0), fill(min(peca, guarda)));
    }
  `),
  alquebrado: MAIN(`
    for (int i = 0; i < 3; i++) {
      float j = float(i);
      float g = 0.6 + j * 0.97;
      float2 f = rot(w, -g);
      float racha = abs(f.y + (nz(float2(f.x * 9.0 / r, j)) - 0.5) * r * 0.35) - 0.018;
      float trecho = step(r * 0.45, f.x) * step(f.x, r * 1.2);
      o = over(o, float3(0.15, 0.08, 0.03), fill(racha - 0.025) * trecho);
      o = over(o, float3(0.85, 0.65, 0.4), fill(racha) * trecho);
    }
    for (int i = 0; i < 9; i++) {
      float j = float(i);
      float ph = fract(t * 0.75 + h(j));
      float2 pos = float2((h(j + 2.0) - 0.5) * 1.9, -0.7 + ph * ph * 1.8) * r;
      float pedra = length(w - pos) - r * (0.05 + 0.06 * h(j + 4.0));
      o = over(o, float3(0.2, 0.13, 0.08), fill(pedra - 0.025) * (1.0 - ph));
      o = over(o, float3(0.65, 0.52, 0.38), fill(pedra) * (1.0 - ph));
    }
  `),
  cego: MAIN(`
    float2 v = (w - float2(0.0, -r * 0.45)) / r;
    float nuvem = fbm(v * 3.0 + float2(t * 0.75, 0.0)) - 0.5;
    float faixa = length(v * float2(0.85, 2.6)) - 1.0 + nuvem * 0.6;
    o = over(o, float3(0.35, 0.1, 0.55), glow(faixa, 6.0) * 0.6);
    o = over(o, float3(0.03, 0.0, 0.07), fill(faixa * r) * 0.94);
    float x = min(abs(v.x - v.y * 1.0), abs(v.x + v.y * 1.0));
    o = over(o, float3(0.85, 0.6, 1.0), fill((x - 0.07) * r) * step(abs(v.y), 0.22));
  `),
  ofuscado1: OFUSCADO(1), ofuscado2: OFUSCADO(2), ofuscado3: OFUSCADO(3),
});

// ---------- Arquearia do Jony: brilhos (a flecha em si é arte) ----------
const FLECHA = (cor, alcance) => MAIN(`
  float puxa = sat(t / 0.16);
  o = luz(o, ${V(cor)}, glow(abs(length(p - a) - (1.1 - puxa * 0.85)), 12.0) * puxa * (1.0 - ss(0.16, 0.24, t)));
  float ponta = sat((t - 0.16) / 0.28) * len;
  float some = 1.0 - ss(0.44, 0.75, t);
  o = luz(o, ${V(cor)}, step(0.16, t) * step(0.0, s) * step(s, ponta) * glow(abs(n) - 0.05, 11.0) * some * 0.65);
` + IMPACTO(cor, "0.44", alcance) + PONTOS(cor, 14, "0.9"));
Object.assign(EFEITOS, {
  flechaacido: FLECHA([0.55, 0.95, 0.1], "1.1"),
  flechasombra: FLECHA([0.6, 0.25, 0.95], "1.1"),
  flechaluz: FLECHA([1.0, 0.8, 0.3], "1.3"),
  flechavento: FLECHA([0.6, 0.85, 1.0], "r"),
  flechaagua: FLECHA([0.25, 0.65, 1.0], "1.2"),
  flechanatureza: MAIN(`
    float carga = sat(t / 0.3);
    float fim = 1.0 - ss(0.9, 1.0, t);
    // carga: anéis que se fecham no arqueiro e folhas sugadas
    for (int i = 0; i < 3; i++) {
      float ph = fract(carga * 2.0 + float(i) * 0.333);
      o = luz(o, float3(0.45, 1.0, 0.25), glow(abs(length(p - a) - 2.0 * (1.0 - ph)), 13.0) * ph * step(t, 0.3));
    }
    for (int i = 0; i < 26; i++) {
      float j = float(i);
      float ph = fract(carga * 2.2 + h(j));
      float g = h(j + 3.0) * 6.2832 + ph * 2.5;
      float2 pos = a + float2(cos(g), sin(g)) * (1.0 - ph) * 2.1;
      o = over(o, float3(0.5, 0.85, 0.2), fill(length(rot(p - pos, g) * float2(1.0, 2.2)) - 0.11) * step(t, 0.3) * ph);
    }
    o = luz(o, float3(0.9, 1.0, 0.7), estrela(p - a, 1.6) * carga * (1.0 - ss(0.28, 0.36, t)));
    // voo: duas vinhas de luz trançadas
    float ponta = sat((t - 0.3) / 0.22) * len;
    float some = 1.0 - ss(0.55, 0.85, t);
    for (int i = 0; i < 2; i++) {
      float onda = sin(s * 4.0 - t * 30.0 + float(i) * 3.14159) * 0.3;
      o = luz(o, float3(0.5, 1.0, 0.25), step(0.3, t) * step(0.0, s) * step(s, ponta) * glow(abs(n - onda) - 0.035, 12.0) * some);
    }
    // impacto: ondas, coluna de luz, raios e pétalas
    if (t >= 0.52) {
      float k = (t - 0.52) / 0.48;
      for (int i = 0; i < 3; i++) {
        float kk = sat(k * 1.6 - float(i) * 0.22);
        o = luz(o, float3(0.6, 1.0, 0.3), glow(abs(d - 2.1 * ss(0.0, 1.0, kk)), 9.0) * (1.0 - kk) * step(0.001, kk));
      }
      float coluna = glow(abs(w.x) - 0.55 * (1.0 - k), 5.0) * step(w.y, 0.3) * sat(1.0 + w.y / 4.5);
      o = luz(o, float3(0.75, 1.0, 0.45), coluna * (1.0 - ss(0.5, 0.95, k)));
      o = luz(o, float3(0.7, 1.0, 0.4), sat(sin(ang * 9.0 + k * 5.0) - 0.6) * glow(d - 0.5, 1.1) * (1.0 - ss(0.1, 0.65, k)) * 1.6);
      o = luz(o, float3(1.0), glow(d - 0.2, 2.5) * (1.0 - ss(0.0, 0.2, k)));
      for (int i = 0; i < 38; i++) {
        float j = float(i);
        float g = h(j) * 6.2832 + k * 2.0;
        float2 pos = float2(cos(g), sin(g)) * (0.4 + h(j + 3.0) * 1.7) * ss(0.0, 0.7, k);
        pos.y += k * k * 0.8 - sin(k * 3.14159) * h(j + 6.0) * 0.7;
        float peca = fill(length(rot(w - pos, g * 3.0 + k * 7.0) * float2(1.0, 2.1)) - 0.12);
        o = over(o, mix(float3(0.45, 0.8, 0.15), float3(1.0, 0.98, 0.9), step(0.65, h(j + 9.0))), peca * fim);
        o = luz(o, float3(0.9, 1.0, 0.6), estrela(w - pos, 0.14) * step(0.8, h(j + 11.0)) * fim);
      }
    }
  `),
});
