/** Helpers de escala para os gráficos SVG feitos à mão. */

/** escala linear: mapeia [d0, d1] em [r0, r1] (domínio degenerado cai no meio da faixa) */
export function escalaLinear(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  if (d1 === d0) return () => (r0 + r1) / 2;
  return (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
}

/** marcas "bonitas" (passo 1, 2, 2,5 ou 5 × 10^n) cobrindo [min, max] */
export function ticksBonitos(min: number, max: number, alvo = 5): number[] {
  if (!(max > min)) {
    const base = Number.isFinite(min) ? min : 0;
    return [base - 1, base, base + 1];
  }
  const bruto = (max - min) / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const frac = bruto / potencia;
  const passo = (frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10) * potencia;
  const inicio = Math.floor(min / passo + 1e-9) * passo;
  const fim = Math.ceil(max / passo - 1e-9) * passo;
  const marcas: number[] = [];
  for (let v = inicio; v <= fim + passo / 2; v += passo) marcas.push(Math.round(v / passo) * passo);
  return marcas;
}

export const CORES_SERIES = ['#16a34a', '#2563eb', '#ea580c', '#9333ea', '#0891b2', '#db2777', '#65a30d', '#78716c'];
export const COR_KTOTAL = '#0f172a';
export const COR_CRITICO = '#ca8a04';
