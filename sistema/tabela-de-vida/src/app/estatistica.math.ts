/**
 * ESTATÍSTICA BÁSICA (funções puras): distribuições t de Student e F de Snedecor, e regressão linear simples.
 * Cópia idêntica no backend (src/analise) e no frontend (src/app).
 * Os p-valores usam a função beta incompleta regularizada (fração continuada de Lentz,
 * estilo Numerical Recipes) e lnGamma de Lanczos.
 */

/** ln Γ(x) pela aproximação de Lanczos (x > 0) */
export function lnGamma(x: number): number {
  const coef = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let serie = 1.000000000190015;
  for (const c of coef) serie += c / ++y;
  return -tmp + Math.log((2.5066282746310005 * serie) / x);
}

function fracaoContinuada(a: number, b: number, x: number): number {
  const TINY = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 500; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return h;
}

/** função beta incompleta regularizada I_x(a, b) */
export function betaIncompleta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnBeta = lnGamma(a + b) - lnGamma(a) - lnGamma(b);
  const fator = Math.exp(lnBeta + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2)
    ? (fator * fracaoContinuada(a, b, x)) / a
    : 1 - (fator * fracaoContinuada(b, a, 1 - x)) / b;
}

/** p-valor bicaudal da t de Student */
export function pValorT(t: number, gl: number): number {
  if (!Number.isFinite(t) || gl <= 0) return 1;
  return Math.min(1, Math.max(0, betaIncompleta(gl / (gl + t * t), gl / 2, 0.5)));
}

/** p-valor (cauda superior) da F(gl1, gl2) */
export function pValorF(F: number, gl1: number, gl2: number): number {
  if (!Number.isFinite(F) || gl1 <= 0 || gl2 <= 0) return 1;
  if (F <= 0) return 1;
  return Math.min(1, Math.max(0, betaIncompleta(gl2 / (gl2 + gl1 * F), gl2 / 2, gl1 / 2)));
}

/**
 * t crítico bicaudal: valor de t com P(|T| > t) = alfa para gl graus de liberdade
 * (ex.: alfa = 0,05 e gl = 8 → 2,306). Calculado por bisseção sobre pValorT.
 */
export function tCritico(gl: number, alfa = 0.05): number {
  if (gl <= 0 || alfa <= 0 || alfa >= 1) return 0;
  let baixo = 0;
  let alto = 1e4;
  for (let i = 0; i < 200; i++) {
    const meio = (baixo + alto) / 2;
    if (pValorT(meio, gl) > alfa) baixo = meio;
    else alto = meio;
  }
  return (baixo + alto) / 2;
}

export interface RegressaoLinear {
  n: number;
  a: number;
  b: number;
  r: number;
  r2: number;
  sqReg: number;
  sqRes: number;
  sqTotal: number;
  /** média de x e Σ(x − x̄)², usados no erro padrão dos coeficientes */
  mediaX: number;
  sxx: number;
}

/** regressão linear simples y = a + b·x (mínimos quadrados); casos degenerados devolvem b = 0, r = 0 */
export function regressaoLinear(x: number[], y: number[]): RegressaoLinear {
  const n = Math.min(x.length, y.length);
  if (n === 0) return { n: 0, a: 0, b: 0, r: 0, r2: 0, sqReg: 0, sqRes: 0, sqTotal: 0, mediaX: 0, sxx: 0 };
  const mx = x.slice(0, n).reduce((s, v) => s + v, 0) / n;
  const my = y.slice(0, n).reduce((s, v) => s + v, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
  }
  const eps = 1e-12;
  if (sxx < eps || n < 2) return { n, a: my, b: 0, r: 0, r2: 0, sqReg: 0, sqRes: syy, sqTotal: syy, mediaX: mx, sxx };
  const b = sxy / sxx;
  const a = my - b * mx;
  const sqReg = b * sxy;
  const sqRes = Math.max(0, syy - sqReg);
  const r = syy < eps ? 0 : Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  return { n, a, b, r, r2: r * r, sqReg, sqRes, sqTotal: syy, mediaX: mx, sxx };
}
