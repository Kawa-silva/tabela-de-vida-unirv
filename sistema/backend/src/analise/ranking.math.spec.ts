import { computeKeyFactorAnalysis } from './fator-chave.math';
import { computeLifeTableForPlot, computeMeanLifeTable, FaseInput, TalhaoInput } from './life-table.math';
import { computeCriticalityRanking } from './ranking.math';

const fases: FaseInput[] = [
  { codigo: 'Ov', label: 'Ovo' },
  { codigo: 'N1', label: 'Ninfa' },
  { codigo: 'Pu', label: 'Pupa' },
  { codigo: 'Ad', label: 'Adulto' },
];

const talhao = (numero: number, ov: number, n1: number, pu: number, ad: number): TalhaoInput => ({
  numero,
  nome: `T${numero}`,
  contagens: { Ov: [ov], N1: [n1], Pu: [pu], Ad: [ad] },
});

const ranking = (ts: TalhaoInput[]) => {
  const fator = computeKeyFactorAnalysis(ts.map((t) => computeLifeTableForPlot(t, fases)));
  const media = computeMeanLifeTable(ts, fases);
  return { fator, media, ranking: computeCriticalityRanking(fator, media) };
};

describe('ranking de criticidade', () => {
  const talhoes = [
    talhao(1, 1000, 600, 400, 300),
    talhao(2, 1000, 500, 300, 250),
    talhao(3, 1000, 700, 300, 100),
    talhao(4, 1000, 400, 350, 200),
  ];

  it('4 critérios, todos os estágios imaturos, scores de 0 a 100 em ordem decrescente', () => {
    const { ranking: r } = ranking(talhoes);
    expect(r.criterios.map((c) => c.criterio)).toEqual([
      'podoler-varley',
      'mortalidade-indispensavel',
      'potencial-aumento',
      'determinacao',
    ]);
    for (const c of r.criterios) {
      expect(c.itens.map((i) => i.codigo).sort()).toEqual(['N1', 'Ov', 'Pu']);
      c.itens.forEach((item, i) => {
        expect(item.posicao).toBe(i + 1);
        expect(item.score).toBeGreaterThanOrEqual(0);
        expect(item.score).toBeLessThanOrEqual(100);
        if (i > 0) expect(item.score).toBeLessThanOrEqual(c.itens[i - 1].score);
      });
      expect(c.recomendacao).toContain(c.itens[0].label);
    }
  });

  it('1º lugar coerente com cada métrica', () => {
    const { fator, media, ranking: r } = ranking(talhoes);
    const [pr, mi, pot, det] = r.criterios;
    expect(mi.itens[0].codigo).toBe(media.faseMaiorMI);
    expect(mi.itens[0].score).toBeCloseTo(100, 10);
    const maiorPotencial = pot.itens.reduce((m, i) => ((i.potencial ?? Infinity) > (m.potencial ?? Infinity) ? i : m));
    expect(pot.itens[0].codigo).toBe(maiorPotencial.codigo);
    expect(pot.itens[0].score).toBeCloseTo(100, 10);
    pot.itens.forEach((i) => expect(i.score).toBeCloseTo((100 * (i.potencial as number)) / (maiorPotencial.potencial as number), 10));
    // MIx = L̄final · (1/Sx − 1): mesma ordem do critério 2, com escala diferente
    expect(pot.itens.map((i) => i.codigo)).toEqual(mi.itens.map((i) => i.codigo));
    const positivos = det.itens.filter((i) => i.b > 0);
    const maiorR2 = positivos.reduce((m, i) => (i.r2 > m.r2 ? i : m));
    expect(det.itens[0].codigo).toBe(maiorR2.codigo);
    expect(det.itens[0].score).toBeCloseTo(maiorR2.r2 * 100, 10);
    // o maior b sempre leva pelo menos 50% no critério 1
    const critico = pr.itens.find((i) => i.codigo === fator.estagioCritico?.codigo)!;
    expect(critico.score).toBeGreaterThanOrEqual(50);
  });

  it('consenso aponta o estágio com mais 1º lugares', () => {
    const { ranking: r } = ranking(talhoes);
    const vitorias = r.criterios.filter((c) => c.itens[0].codigo === r.consenso?.codigo).length;
    expect(r.consenso?.vitorias).toBe(vitorias);
    for (const c of r.criterios) {
      const outros = r.criterios.filter((x) => x.itens[0].codigo === c.itens[0].codigo).length;
      expect(outros).toBeLessThanOrEqual(vitorias);
    }
  });

  it('casos degenerados não geram NaN nem Infinity', () => {
    expect(JSON.stringify(ranking(talhoes.slice(0, 2)).ranking)).not.toMatch(/NaN|Infinity/);
    expect(JSON.stringify(ranking([talhao(1, 0, 0, 0, 0), talhao(2, 0, 0, 0, 0)]).ranking)).not.toMatch(/NaN|Infinity/);
    // mortalidade total em N1 (Sx = 0) → potencial nulo e score 100
    const { ranking: r } = ranking([talhao(1, 100, 50, 0, 0), talhao(2, 100, 40, 0, 0), talhao(3, 100, 30, 0, 0)]);
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
    const pot = r.criterios[2];
    expect(pot.itens[0].potencial).toBeNull();
    expect(pot.itens[0].score).toBe(100);
  });
});
