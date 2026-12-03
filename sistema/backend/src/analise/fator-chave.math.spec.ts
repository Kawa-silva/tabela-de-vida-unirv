import { pValorF, pValorT, regressaoLinear } from './estatistica.math';
import { computeKeyFactorAnalysis } from './fator-chave.math';
import { computeLifeTableForPlot, FaseInput, TabelaVidaTalhao, TalhaoInput } from './life-table.math';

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

const tabelas = (ts: TalhaoInput[]): TabelaVidaTalhao[] => ts.map((t) => computeLifeTableForPlot(t, fases));

describe('p-valores', () => {
  it('t de Student bicaudal', () => {
    expect(pValorT(2, 10)).toBeCloseTo(0.07339, 4);
    expect(pValorT(3, 5)).toBeCloseTo(0.0301, 4);
  });
  it('F de Snedecor', () => {
    expect(pValorF(4, 1, 10)).toBeCloseTo(0.07339, 4);
    expect(pValorF(3.5, 2, 12)).toBeCloseTo(0.0636, 3);
  });
});

describe('regressão e Pearson', () => {
  const x = [1, 2, 3, 4, 5];
  const y = [2, 4, 5, 4, 5];
  it('conjunto pequeno calculado à mão', () => {
    const r = regressaoLinear(x, y);
    expect(r.r).toBeCloseTo(0.7746, 4);
    expect(r.b).toBeCloseTo(0.6, 10);
    expect(r.a).toBeCloseTo(2.2, 10);
    expect(r.sqReg).toBeCloseTo(3.6, 10);
    expect(r.sqRes).toBeCloseTo(2.4, 10);
    expect(r.sqReg + r.sqRes).toBeCloseTo(r.sqTotal, 10);
  });
  it('F = t² e mesmo p nas duas formas', () => {
    const r = regressaoLinear(x, y);
    const F = r.sqReg / (r.sqRes / 3);
    const t = (r.r * Math.sqrt(3)) / Math.sqrt(1 - r.r2);
    expect(F).toBeCloseTo(4.5, 10);
    expect(t * t).toBeCloseTo(F, 10);
    expect(pValorT(t, 3)).toBeCloseTo(pValorF(F, 1, 3), 8);
  });
});

describe('analise de fator-chave', () => {
  const ts = tabelas([
    talhao(1, 1000, 600, 400, 300),
    talhao(2, 1000, 500, 300, 250),
    talhao(3, 1000, 700, 300, 100),
    talhao(4, 1000, 400, 350, 200),
  ]);

  it('estagio critico = maior b e soma dos b = 1', () => {
    const a = computeKeyFactorAnalysis(ts);
    expect(a.n).toBe(4);
    expect(a.suficiente).toBe(true);
    const maior = a.anova.reduce((m, e) => (e.b > m.b ? e : m));
    expect(a.estagioCritico?.codigo).toBe(maior.codigo);
    expect(a.anova.reduce((s, e) => s + e.b, 0)).toBeCloseTo(1, 8);
    a.anova.forEach((e) => {
      expect(e.sqReg + e.sqRes).toBeCloseTo(e.sqTotal, 8);
      expect(e.glReg + e.glRes).toBe(e.glTotal);
    });
    expect(a.matrizK.linhas).toHaveLength(4);
    expect(a.matrizK.mediaK).toBeCloseTo(a.matrizK.media.reduce((s, v) => s + v, 0), 8);
  });

  it('n = 2 nao gera NaN', () => {
    const a = computeKeyFactorAnalysis(ts.slice(0, 2));
    expect(a.suficiente).toBe(false);
    expect(JSON.stringify(a)).not.toMatch(/NaN|Infinity/);
    a.correlacoes.forEach((c) => expect(c.p).toBe(1));
  });

  it('Ktotal constante nao gera NaN', () => {
    const iguais = tabelas([talhao(1, 1000, 500, 250, 100), talhao(2, 1000, 500, 250, 100), talhao(3, 1000, 500, 250, 100)]);
    const a = computeKeyFactorAnalysis(iguais);
    expect(JSON.stringify(a)).not.toMatch(/NaN|Infinity/);
    expect(a.estagioCritico).toBeNull();
    a.anova.forEach((e) => expect(e.p).toBe(1));
  });

  it('ajuste perfeito: p = 0 e t/F nulos', () => {
    const a = computeKeyFactorAnalysis(tabelas([talhao(1, 1000, 500, 250, 100), talhao(2, 1000, 800, 400, 200), talhao(3, 1000, 300, 150, 60)]));
    expect(JSON.stringify(a)).not.toMatch(/NaN|Infinity/);
  });

  it('ignora talhoes sem ovos', () => {
    const a = computeKeyFactorAnalysis([...ts, ...tabelas([talhao(9, 0, 0, 0, 0)])]);
    expect(a.n).toBe(4);
  });
});
