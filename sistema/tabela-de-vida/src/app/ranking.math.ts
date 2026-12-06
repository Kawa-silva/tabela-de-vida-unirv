/**
 * RANKING DE CRITICIDADE (Aba 7, RF015–RF018) — funções puras, cópia idêntica no backend e no frontend.
 *
 * Classifica os estágios imaturos por 4 critérios. Cada critério dá um score de 0 a 100%:
 *  1. Podoler & Rogers + Varley & Gradwell: média de b / b máximo e r / r máximo (negativos contam 0)
 *  2. Mortalidade Indispensável (MIx): MIx / MIx máximo (tabela média)
 *  3. Potencial de Aumento (1/Sx): 1/Sx / maior 1/Sx. 1/Sx é o fator pelo qual a população que segue para a
 *     fase seguinte seria multiplicada se a mortalidade do estágio fosse eliminada (Sx = 0 → score 100).
 *     Como MIx = L̄final · (1/Sx − 1), a ordem coincide com a do critério 2; muda a escala do score.
 *  4. Determinação (R² da ANOVA): R² × 100 da regressão kx × K total (0 quando b ≤ 0)
 * Empates são decididos pela maior inclinação b (no Potencial de Aumento, pelo maior 1/Sx).
 */
import type { AnaliseFatorChave } from './fator-chave.math';
import type { TabelaMedia } from './life-table.math';

export type CriterioRanking = 'podoler-varley' | 'mortalidade-indispensavel' | 'potencial-aumento' | 'determinacao';

export interface EstagioRanking {
  codigo: string;
  label: string;
  b: number;
  r: number;
  r2: number;
  /** p-valor da ANOVA da regressão kx × K total */
  p: number;
  significativo: boolean;
  MIx: number;
  MIxPercentual: number;
  Sx: number;
  /** 1/Sx; null quando Sx = 0 (todos morrem no estágio) */
  potencial: number | null;
}

export interface ItemRanking extends EstagioRanking {
  posicao: number;
  /** score de 0 a 100 no critério */
  score: number;
}

export interface RankingPorCriterio {
  criterio: CriterioRanking;
  titulo: string;
  metrica: string;
  descricao: string;
  itens: ItemRanking[];
  recomendacao: string;
}

export interface RankingCriticidade {
  /** n >= 3 talhões: b, r e R² só têm significado estatístico a partir daí */
  suficiente: boolean;
  n: number;
  coorteBase: number;
  criterios: RankingPorCriterio[];
  /** estágio que ficou mais vezes em 1º lugar nos 4 critérios */
  consenso: { codigo: string; label: string; vitorias: number } | null;
}

const EPS = 1e-12;

const fmt = (v: number, casas = 2): string =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

/** valor / máximo × 100, ignorando negativos */
const relativo = (valor: number, maximo: number): number => (maximo > EPS ? (Math.max(valor, 0) / maximo) * 100 : 0);

const DEFINICOES: { criterio: CriterioRanking; titulo: string; metrica: string; descricao: string }[] = [
  {
    criterio: 'podoler-varley',
    titulo: 'Podoler & Rogers + Varley & Gradwell',
    metrica: 'b e r',
    descricao: 'Média entre a inclinação b (relativa à maior) e a correlação r com o K total (relativa à maior).',
  },
  {
    criterio: 'mortalidade-indispensavel',
    titulo: 'Mortalidade Indispensável',
    metrica: 'MIx',
    descricao: 'Indivíduos que sobreviveriam até adulto se a mortalidade do estágio fosse eliminada (relativo ao maior MIx).',
  },
  {
    criterio: 'potencial-aumento',
    titulo: 'Potencial de Aumento',
    metrica: '1/Sx',
    descricao:
      'Fator 1/Sx pelo qual a população que passa para a fase seguinte seria multiplicada sem a mortalidade do estágio, relativo ao maior. ' +
      'Como MIx = L̄final × (1/Sx − 1), a ordem coincide com a da Mortalidade Indispensável; o score mostra o fator multiplicativo.',
  },
  {
    criterio: 'determinacao',
    titulo: 'Determinação (R² / ANOVA)',
    metrica: 'R²',
    descricao: 'Porcentagem da variação de kx explicada pelo K total na regressão (R² × 100; zero quando b ≤ 0).',
  },
];

function calcularScores(criterio: CriterioRanking, estagios: EstagioRanking[]): number[] {
  switch (criterio) {
    case 'podoler-varley': {
      const maxB = Math.max(0, ...estagios.map((e) => e.b));
      const maxR = Math.max(0, ...estagios.map((e) => e.r));
      return estagios.map((e) => (relativo(e.b, maxB) + relativo(e.r, maxR)) / 2);
    }
    case 'mortalidade-indispensavel': {
      const maxMI = Math.max(0, ...estagios.map((e) => e.MIx));
      return estagios.map((e) => relativo(e.MIx, maxMI));
    }
    case 'potencial-aumento': {
      const maxPotencial = Math.max(0, ...estagios.map((e) => e.potencial).filter((v): v is number => v !== null));
      return estagios.map((e) => (e.potencial === null ? 100 : relativo(e.potencial, maxPotencial)));
    }
    case 'determinacao':
      return estagios.map((e) => (e.b > 0 ? Math.min(100, Math.max(0, e.r2 * 100)) : 0));
  }
}

function justificativa(criterio: CriterioRanking, e: ItemRanking, coorteBase: number): string {
  switch (criterio) {
    case 'podoler-varley':
      return (
        `Sua mortalidade acompanha a variação da mortalidade total entre os talhões (b = ${fmt(e.b, 4)}; r = ${fmt(e.r, 4)}; ` +
        `${e.significativo ? 'significativo' : 'não significativo'} a 5%), ou seja, é o fator-chave da flutuação populacional.`
      );
    case 'mortalidade-indispensavel':
      return (
        `Se a mortalidade desse estágio fosse eliminada, mais ${fmt(e.MIx, 1)} indivíduos chegariam a adulto ` +
        `a cada ${fmt(coorteBase, 0)} ovos (MIx = ${fmt(e.MIxPercentual, 2)}% da coorte).`
      );
    case 'potencial-aumento':
      return e.potencial === null
        ? 'Nenhum indivíduo sobrevive a esse estágio na tabela média (Sx = 0): eliminar essa mortalidade tem o maior potencial de aumento.'
        : `Sem a mortalidade desse estágio, a população que passa para a fase seguinte seria multiplicada por ${fmt(e.potencial, 2)} (Sx = ${fmt(e.Sx, 4)}).`;
    case 'determinacao':
      return (
        `A regressão de kx sobre o K total explica ${fmt(e.r2 * 100, 1)}% da variação desse estágio ` +
        `(R² = ${fmt(e.r2, 4)}; p da ANOVA = ${fmt(e.p, 4)}).`
      );
  }
}

function recomendar(def: (typeof DEFINICOES)[number], itens: ItemRanking[], coorteBase: number): string {
  const [primeiro, segundo] = itens;
  if (!primeiro || primeiro.score <= EPS) {
    return `Sem dados suficientes para apontar um estágio-alvo pelo critério ${def.titulo}.`;
  }
  const secundario = segundo && segundo.score > EPS ? `, mantendo ${segundo.label} como alvo secundário` : '';
  return (
    `${primeiro.label} é o estágio mais crítico pelo critério ${def.titulo} (score ${fmt(primeiro.score, 1)}%). ` +
    `${justificativa(def.criterio, primeiro, coorteBase)} ` +
    `Para o MIP: concentrar o monitoramento e as táticas de controle (biológico, químico seletivo ou cultural) ` +
    `no estágio ${primeiro.label}${secundario}.`
  );
}

export function computeCriticalityRanking(fatorChave: AnaliseFatorChave, tabelaMedia: TabelaMedia | null): RankingCriticidade {
  const coorteBase = tabelaMedia?.coorteBase ?? 1000;
  const linhasMedia = (tabelaMedia?.linhas ?? []).filter((l) => !l.isTerminal);
  const fases = linhasMedia.length > 0 ? linhasMedia.map((l) => ({ codigo: l.codigo, label: l.label })) : fatorChave.matrizK.fases;

  const estagios: EstagioRanking[] = fases.map((f) => {
    const anova = fatorChave.anova.find((a) => a.codigo === f.codigo);
    const correlacao = fatorChave.correlacoes.find((c) => c.codigo === f.codigo);
    const media = linhasMedia.find((l) => l.codigo === f.codigo);
    const Sx = media?.Sx ?? 0;
    // Sx = 0 com indivíduos no estágio → todos morrem nele (potencial "infinito"); sem indivíduos → sem efeito
    const potencial = !media || media.Lmedio <= EPS ? 1 : Sx > EPS ? 1 / Sx : null;
    return {
      codigo: f.codigo,
      label: f.label,
      b: anova?.b ?? 0,
      r: correlacao?.r ?? 0,
      r2: anova?.r2 ?? 0,
      p: anova?.p ?? 1,
      significativo: anova?.significativo ?? false,
      MIx: media?.MIx ?? 0,
      MIxPercentual: media?.MIxPercentual ?? 0,
      Sx,
      potencial,
    };
  });

  const criterios: RankingPorCriterio[] = DEFINICOES.map((def) => {
    const scores = calcularScores(def.criterio, estagios);
    // desempate: maior 1/Sx no Potencial de Aumento (Sx = 0 primeiro); maior b nos demais
    const desempate = (e: EstagioRanking): number =>
      def.criterio === 'potencial-aumento' ? (e.potencial ?? Number.MAX_VALUE) : e.b;
    const itens: ItemRanking[] = estagios
      .map((e, i) => ({ ...e, score: scores[i], posicao: 0 }))
      .sort((x, y) => y.score - x.score || desempate(y) - desempate(x))
      .map((item, i) => ({ ...item, posicao: i + 1 }));
    return { ...def, itens, recomendacao: recomendar(def, itens, coorteBase) };
  });

  // consenso: quem mais vezes ficou em 1º lugar (com score > 0)
  const vitorias = new Map<string, number>();
  for (const c of criterios) {
    const lider = c.itens[0];
    if (lider && lider.score > EPS) vitorias.set(lider.codigo, (vitorias.get(lider.codigo) ?? 0) + 1);
  }
  let consenso: RankingCriticidade['consenso'] = null;
  for (const item of criterios[0]?.itens ?? []) {
    const v = vitorias.get(item.codigo) ?? 0;
    if (v > 0 && (!consenso || v > consenso.vitorias)) consenso = { codigo: item.codigo, label: item.label, vitorias: v };
  }

  return { suficiente: fatorChave.suficiente, n: fatorChave.n, coorteBase, criterios, consenso };
}
