/**
 * ANÁLISE DE FATOR-CHAVE (Entrega 2) — funções puras, cópia idêntica no backend e no frontend.
 *  - Matriz de kx e Ktotal por talhão, com média e erro padrão (RF012)
 *  - Correlação de Pearson de cada kx com Ktotal + significância t (RF013)
 *  - ANOVA da regressão kx = a + b·Ktotal por estágio (RF014)
 *  - Estágio crítico: maior inclinação b (Podoler & Rogers, 1975)
 * Usa só talhões com L0 > 0. Estágios = linhas não terminais. Exige n >= 3 talhões para testar.
 * Casos degenerados (variância zero, n < 3) não geram NaN: p = 1; ajuste perfeito (|r| = 1): p = 0 e t/F = null.
 */
import { erroPadrao, media, ResultadoAnalise, TabelaVidaTalhao } from './life-table.math';
import { pValorF, pValorT, regressaoLinear } from './estatistica.math';

export interface FaseChave {
  codigo: string;
  label: string;
}

export interface LinhaMatrizK {
  talhaoNumero: number;
  talhaoNome: string;
  k: number[];
  Ktotal: number;
}

export interface MatrizK {
  fases: FaseChave[];
  linhas: LinhaMatrizK[];
  media: number[];
  erroPadrao: number[];
  mediaK: number;
  erroPadraoK: number;
}

export interface CorrelacaoEstagio {
  codigo: string;
  label: string;
  r: number;
  r2: number;
  t: number | null;
  gl: number;
  p: number;
  significativo: boolean;
}

export interface AnovaEstagio {
  codigo: string;
  label: string;
  a: number;
  b: number;
  r2: number;
  sqReg: number;
  sqRes: number;
  sqTotal: number;
  glReg: number;
  glRes: number;
  glTotal: number;
  qmReg: number;
  qmRes: number;
  F: number | null;
  p: number;
  significativo: boolean;
}

export interface AnaliseFatorChave {
  n: number;
  suficiente: boolean;
  matrizK: MatrizK;
  correlacoes: CorrelacaoEstagio[];
  anova: AnovaEstagio[];
  estagioCritico: { codigo: string; label: string; b: number } | null;
}

export interface ResultadoAnaliseCompleta extends ResultadoAnalise {
  fatorChave: AnaliseFatorChave;
}

const ALFA = 0.05;
const EPS = 1e-12;

export function computeKeyFactorAnalysis(tabelas: TabelaVidaTalhao[]): AnaliseFatorChave {
  const validas = tabelas.filter((t) => t.L0 > 0);
  const n = validas.length;
  const fases: FaseChave[] = (validas[0]?.linhas ?? [])
    .filter((l) => !l.isTerminal)
    .map((l) => ({ codigo: l.codigo, label: l.label }));

  const linhas: LinhaMatrizK[] = validas.map((t) => ({
    talhaoNumero: t.talhaoNumero,
    talhaoNome: t.talhaoNome,
    k: fases.map((_, i) => t.linhas[i]?.kx ?? 0),
    Ktotal: t.Ktotal,
  }));
  const Ktotais = linhas.map((l) => l.Ktotal);
  const colunas = fases.map((_, i) => linhas.map((l) => l.k[i]));

  const matrizK: MatrizK = {
    fases,
    linhas,
    media: colunas.map(media),
    erroPadrao: colunas.map(erroPadrao),
    mediaK: media(Ktotais),
    erroPadraoK: erroPadrao(Ktotais),
  };

  const suficiente = n >= 3;
  const gl = Math.max(n - 2, 0);
  const correlacoes: CorrelacaoEstagio[] = [];
  const anova: AnovaEstagio[] = [];

  fases.forEach((fase, i) => {
    const reg = regressaoLinear(Ktotais, colunas[i]);
    const perfeito = suficiente && reg.r2 >= 1 - EPS;
    const testavel = suficiente && reg.sqTotal > EPS && reg.sqTotal - reg.sqRes > -EPS && reg.b !== 0;

    let t: number | null = 0;
    let F: number | null = 0;
    let p = 1;
    if (perfeito) {
      t = null;
      F = null;
      p = 0;
    } else if (testavel) {
      t = (reg.r * Math.sqrt(gl)) / Math.sqrt(1 - reg.r2);
      F = reg.sqReg / (reg.sqRes / gl);
      p = pValorT(t, gl);
    }
    const sig = suficiente && p < ALFA;

    correlacoes.push({ codigo: fase.codigo, label: fase.label, r: reg.r, r2: reg.r2, t: suficiente ? t : null, gl, p: suficiente ? p : 1, significativo: sig });
    anova.push({
      codigo: fase.codigo,
      label: fase.label,
      a: reg.a,
      b: reg.b,
      r2: reg.r2,
      sqReg: reg.sqReg,
      sqRes: reg.sqRes,
      sqTotal: reg.sqTotal,
      glReg: 1,
      glRes: gl,
      glTotal: Math.max(n - 1, 0),
      qmReg: reg.sqReg,
      qmRes: gl > 0 ? reg.sqRes / gl : 0,
      F: suficiente ? F : null,
      p: suficiente ? (perfeito || !testavel ? p : pValorF(F as number, 1, gl)) : 1,
      significativo: sig,
    });
  });

  let estagioCritico: AnaliseFatorChave['estagioCritico'] = null;
  if (n >= 2) {
    for (const a of anova) {
      if (!estagioCritico || a.b > estagioCritico.b) estagioCritico = { codigo: a.codigo, label: a.label, b: a.b };
    }
    // sem variação de Ktotal não há como apontar estágio crítico
    if (Ktotais.every((k) => Math.abs(k - Ktotais[0]) < EPS)) estagioCritico = null;
  }

  return { n, suficiente, matrizK, correlacoes, anova, estagioCritico };
}
