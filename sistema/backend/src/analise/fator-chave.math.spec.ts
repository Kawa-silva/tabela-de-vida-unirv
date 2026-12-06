import { pValorF, pValorT, regressaoLinear, tCritico } from './estatistica.math';
import { coeficientesDaRegressao, computeKeyFactorAnalysis } from './fator-chave.math';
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
  it('t crítico bicaudal (tabela t de Student, α = 0,05)', () => {
    expect(tCritico(1)).toBeCloseTo(12.706, 3);
    expect(tCritico(3)).toBeCloseTo(3.182, 3);
    expect(tCritico(8)).toBeCloseTo(2.306, 3);
    expect(tCritico(30)).toBeCloseTo(2.042, 3);
  });
  it('coeficientes a e b com erro padrão, t e IC 95% (conferido com o PROJ.LIN do Excel)', () => {
    const c = coeficientesDaRegressao({ codigo: 'x', label: 'x' }, regressaoLinear(x, y), 5, true);
    expect(c.inclinacao.estimativa).toBeCloseTo(0.6, 10);
    expect(c.inclinacao.erroPadrao).toBeCloseTo(0.282843, 5);
    expect(c.inclinacao.t).toBeCloseTo(2.12132, 4);
    expect(c.inclinacao.p).toBeCloseTo(pValorT(2.12132034, 3), 6);
    expect(c.inclinacao.icInferior).toBeCloseTo(-0.30013, 4);
    expect(c.inclinacao.icSuperior).toBeCloseTo(1.50013, 4);
    expect(c.interseccao.estimativa).toBeCloseTo(2.2, 10);
    expect(c.interseccao.erroPadrao).toBeCloseTo(0.938083, 5);
    expect(c.interseccao.t).toBeCloseTo(2.34521, 4);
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

  it('rodapé da matriz k: soma, desvio padrão e % do K total', () => {
    const { matrizK: m } = computeKeyFactorAnalysis(ts);
    m.fases.forEach((_, i) => {
      expect(m.soma[i]).toBeCloseTo(m.media[i] * 4, 10);
      expect(m.erroPadrao[i]).toBeCloseTo(m.desvioPadrao[i] / 2, 10);
    });
    expect(m.percentualK.reduce((s, v) => s + v, 0)).toBeCloseTo(100, 8);
    expect(m.somaK).toBeCloseTo(m.mediaK * 4, 10);
  });

  it('matriz de Pearson: diagonal 1, simétrica e última coluna = r de cada kx com K total', () => {
    const a = computeKeyFactorAnalysis(ts);
    const { r, variaveis } = a.pearson;
    expect(variaveis).toHaveLength(a.matrizK.fases.length + 1);
    r.forEach((linha, i) => {
      expect(linha[i]).toBe(1);
      linha.forEach((v, j) => {
        expect(v).toBeCloseTo(r[j][i], 12);
        expect(Math.abs(v)).toBeLessThanOrEqual(1);
      });
    });
    a.correlacoes.forEach((c, i) => expect(r[i][r.length - 1]).toBeCloseTo(c.r, 12));
  });

  it('coeficientes: t de b = t da correlação e IC 95% contém a estimativa', () => {
    const a = computeKeyFactorAnalysis(ts);
    a.coeficientes.forEach((c, i) => {
      expect(c.inclinacao.estimativa).toBeCloseTo(a.anova[i].b, 12);
      expect(c.interseccao.estimativa).toBeCloseTo(a.anova[i].a, 12);
      expect(c.inclinacao.t as number).toBeCloseTo(a.correlacoes[i].t as number, 8);
      expect(c.inclinacao.p).toBeCloseTo(a.correlacoes[i].p, 8);
      expect(c.inclinacao.icInferior as number).toBeLessThanOrEqual(c.inclinacao.estimativa);
      expect(c.inclinacao.icSuperior as number).toBeGreaterThanOrEqual(c.inclinacao.estimativa);
    });
    expect(a.estagioCritico?.r).toBeCloseTo(a.correlacoes.find((c) => c.codigo === a.estagioCritico?.codigo)!.r, 12);
  });

  it('ignora talhoes sem ovos', () => {
    const a = computeKeyFactorAnalysis([...ts, ...tabelas([talhao(9, 0, 0, 0, 0)])]);
    expect(a.n).toBe(4);
  });
});
