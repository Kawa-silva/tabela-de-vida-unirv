/**
 * ANÁLISE DE FATOR-CHAVE — funções puras, cópia idêntica no backend e no frontend.
 *  - Matriz de kx e Ktotal por talhão, com soma, média, desvio padrão, erro padrão e % do K total (RF012)
 *  - Matriz de correlação de Pearson entre todos os kx e o Ktotal + significância t de cada kx com Ktotal (RF013)
 *  - ANOVA da regressão kx = a + b·Ktotal por estágio, com erro padrão, t, p e IC 95% de a e b (RF014)
 *  - Estágio crítico: maior inclinação b (Podoler & Rogers, 1975)
 * Usa só talhões com L0 > 0. Estágios = linhas não terminais. Exige n >= 3 talhões para testar.
 * Casos degenerados (variância zero, n < 3) não geram NaN: p = 1; ajuste perfeito (|r| = 1): p = 0 e t/F = null.
 */
import { desvioPadrao, erroPadrao, media, ResultadoAnalise, TabelaVidaTalhao } from './life-table.math';
import { pValorF, pValorT, regressaoLinear, RegressaoLinear, tCritico } from './estatistica.math';
import type { RankingCriticidade } from './ranking.math';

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
  soma: number[];
  media: number[];
  desvioPadrao: number[];
  erroPadrao: number[];
  /** participação de cada estágio no K total médio: k̄x / K̄ × 100 (a soma dá 100%) */
  percentualK: number[];
  somaK: number;
  mediaK: number;
  desvioPadraoK: number;
  erroPadraoK: number;
}

/** Matriz de correlação de Pearson: estágios imaturos e, na última posição, o K total */
export interface MatrizPearson {
  variaveis: FaseChave[];
  /** r[i][j] — matriz simétrica, diagonal = 1 */
  r: number[][];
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

/** Um coeficiente da regressão (interseção a ou inclinação b) com o teste t e o IC 95% */
export interface CoeficienteRegressao {
  estimativa: number;
  erroPadrao: number | null;
  t: number | null;
  p: number;
  icInferior: number | null;
  icSuperior: number | null;
}

export interface CoeficientesEstagio {
  codigo: string;
  label: string;
  interseccao: CoeficienteRegressao;
  inclinacao: CoeficienteRegressao;
  /** t crítico bicaudal (α = 0,05; gl = n − 2) usado no intervalo de confiança */
  tCritico: number;
}

export interface EstagioCritico {
  codigo: string;
  label: string;
  b: number;
  r: number;
  r2: number;
  F: number | null;
  p: number;
}

export interface AnaliseFatorChave {
  n: number;
  suficiente: boolean;
  matrizK: MatrizK;
  pearson: MatrizPearson;
  correlacoes: CorrelacaoEstagio[];
  anova: AnovaEstagio[];
  coeficientes: CoeficientesEstagio[];
  estagioCritico: EstagioCritico | null;
}

export interface ResultadoAnaliseCompleta extends ResultadoAnalise {
  fatorChave: AnaliseFatorChave;
  ranking: RankingCriticidade;
}

const ALFA = 0.05;
const EPS = 1e-12;

/** Erro padrão, t, p e IC 95% de um coeficiente (gl = n − 2) */
function testarCoeficiente(estimativa: number, ep: number | null, gl: number, tc: number): CoeficienteRegressao {
  if (ep === null) return { estimativa, erroPadrao: null, t: null, p: 1, icInferior: null, icSuperior: null };
  if (ep < EPS) {
    // ajuste perfeito: o coeficiente é exato
    return { estimativa, erroPadrao: 0, t: null, p: Math.abs(estimativa) > EPS ? 0 : 1, icInferior: estimativa, icSuperior: estimativa };
  }
  const t = estimativa / ep;
  return {
    estimativa,
    erroPadrao: ep,
    t,
    p: pValorT(t, gl),
    icInferior: estimativa - tc * ep,
    icSuperior: estimativa + tc * ep,
  };
}

/**
 * EP(b) = √(QMres / Sxx)     EP(a) = √(QMres · (1/n + K̄² / Sxx))
 * t = coeficiente / EP       IC 95% = coeficiente ± t crítico(n − 2) · EP
 */
export function coeficientesDaRegressao(fase: FaseChave, reg: RegressaoLinear, n: number, suficiente: boolean): CoeficientesEstagio {
  const gl = n - 2;
  const tc = suficiente ? tCritico(gl, ALFA) : 0;
  const testavel = suficiente && reg.sxx > EPS;
  const qmRes = gl > 0 ? reg.sqRes / gl : 0;
  const epB = testavel ? Math.sqrt(qmRes / reg.sxx) : null;
  const epA = testavel ? Math.sqrt(qmRes * (1 / n + (reg.mediaX * reg.mediaX) / reg.sxx)) : null;
  return {
    codigo: fase.codigo,
    label: fase.label,
    interseccao: testarCoeficiente(reg.a, epA, gl, tc),
    inclinacao: testarCoeficiente(reg.b, epB, gl, tc),
    tCritico: tc,
  };
}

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
  const somar = (valores: number[]) => valores.reduce((s, v) => s + v, 0);

  const medias = colunas.map(media);
  const mediaK = media(Ktotais);
  const matrizK: MatrizK = {
    fases,
    linhas,
    soma: colunas.map(somar),
    media: medias,
    desvioPadrao: colunas.map(desvioPadrao),
    erroPadrao: colunas.map(erroPadrao),
    percentualK: medias.map((m) => (mediaK > 0 ? (m / mediaK) * 100 : 0)),
    somaK: somar(Ktotais),
    mediaK,
    desvioPadraoK: desvioPadrao(Ktotais),
    erroPadraoK: erroPadrao(Ktotais),
  };

  // matriz de Pearson entre todos os kx e o K total (última variável)
  const variaveis: FaseChave[] = [...fases, { codigo: 'K', label: 'K total' }];
  const series = [...colunas, Ktotais];
  const pearson: MatrizPearson = {
    variaveis,
    r: series.map((x, i) => series.map((y, j) => (i === j ? 1 : regressaoLinear(x, y).r))),
  };

  const suficiente = n >= 3;
  const gl = Math.max(n - 2, 0);
  const correlacoes: CorrelacaoEstagio[] = [];
  const anova: AnovaEstagio[] = [];
  const coeficientes: CoeficientesEstagio[] = [];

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
    coeficientes.push(coeficientesDaRegressao(fase, reg, n, suficiente));
  });

  let estagioCritico: EstagioCritico | null = null;
  if (n >= 2) {
    for (let i = 0; i < anova.length; i++) {
      const a = anova[i];
      if (!estagioCritico || a.b > estagioCritico.b) {
        estagioCritico = { codigo: a.codigo, label: a.label, b: a.b, r: correlacoes[i].r, r2: a.r2, F: a.F, p: a.p };
      }
    }
    // sem variação de Ktotal não há como apontar estágio crítico
    if (Ktotais.every((k) => Math.abs(k - Ktotais[0]) < EPS)) estagioCritico = null;
  }

  return { n, suficiente, matrizK, pearson, correlacoes, anova, coeficientes, estagioCritico };
}
