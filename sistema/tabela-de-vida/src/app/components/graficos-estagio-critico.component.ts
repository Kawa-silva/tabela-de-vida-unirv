import { Component, computed, inject } from '@angular/core';
import { AnaliseFatorChave } from '../fator-chave.math';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';
import { COR_CRITICO, COR_KTOTAL, CORES_SERIES, escalaLinear, ticksBonitos } from '../svg-escalas';

const L = 640;
const A = 340;
const LG = 1000;
const AG = 360;
const M = { e: 58, d: 16, t: 14, b: 44 };

interface Marca { pos: number; rotulo: string }
interface Barra { x: number; y: number; w: number; h: number; cor: string; codigo: string; rotuloY: number; valor: string }
interface Serie { nome: string; cor: string; espessura: number; caminho: string; pontos: { x: number; y: number }[] }
interface Dispersao {
  codigo: string; label: string; critico: boolean; equacao: string;
  pontos: { x: number; y: number }[]; reta: { x1: number; y1: number; x2: number; y2: number } | null;
  marcasX: Marca[]; marcasY: Marca[]; yBase: number;
}

const fmt = (v: number, casas = 2): string => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const casasTicks = (ticks: number[]): number => (ticks.length > 1 && Math.abs(ticks[1] - ticks[0]) < 1 ? (Math.abs(ticks[1] - ticks[0]) < 0.1 ? 2 : 1) : 0);

/** GraficosEstagioCriticoComponent — Aba 6: estágio crítico (b, R², r, F), gráficos SVG, dispersões e tabela comparativa com Σ bi = 1. */
@Component({
  selector: 'app-graficos-estagio-critico',
  imports: [NumPipe],
  templateUrl: './graficos-estagio-critico.component.html',
})
export class GraficosEstagioCriticoComponent {
  protected readonly lifeTable = inject(LifeTableService);
  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly analise = this.lifeTable.fatorChave;
  protected readonly L = L;
  protected readonly A = A;
  protected readonly LG = LG;
  protected readonly AG = AG;
  protected readonly areaG = { x1: M.e, x2: LG - M.d, y1: M.t, y2: AG - M.b };
  protected readonly giroYG = `translate(14 ${(M.t + AG - M.b) / 2}) rotate(-90)`;
  protected readonly area = { x1: M.e, x2: L - M.d, y1: M.t, y2: A - M.b };
  protected readonly giroY = `translate(14 ${(M.t + A - M.b) / 2}) rotate(-90)`;

  private cor(i: number): string {
    return CORES_SERIES[i % CORES_SERIES.length];
  }

  /** Tabela comparativa: b, r, R², F e p de cada estágio, do maior para o menor b */
  protected readonly comparativo = computed(() => {
    const a = this.analise();
    if (!a) return [];
    return a.anova
      .map((e, i) => ({ codigo: e.codigo, label: e.label, b: e.b, r: a.correlacoes[i]?.r ?? 0, r2: e.r2, F: e.F, p: e.p, significativo: e.significativo }))
      .sort((x, y) => y.b - x.b);
  });

  /** Σ bi dos estágios imaturos (identidade: 1,0000) */
  protected readonly somaB = computed(() => (this.analise()?.anova ?? []).reduce((s, e) => s + e.b, 0));

  /** Gráfico de barras: inclinação bi de cada estágio (Podoler & Rogers) */
  protected readonly barras = computed(() => {
    const a = this.analise();
    if (!a || !a.suficiente || a.anova.length === 0) return null;
    const valores = a.anova.map((e) => e.b);
    const marcas = ticksBonitos(Math.min(0, ...valores), Math.max(0, ...valores), 5);
    const y = escalaLinear(marcas[0], marcas[marcas.length - 1], AG - M.b, M.t);
    const casas = casasTicks(marcas);
    const passo = (LG - M.e - M.d) / a.anova.length;
    const largura = Math.min(70, passo * 0.6);
    const lista: Barra[] = a.anova.map((e, i) => {
      const topo = y(Math.max(e.b, 0));
      const base = y(Math.min(e.b, 0));
      return {
        x: M.e + passo * i + (passo - largura) / 2, y: topo, w: largura, h: Math.max(base - topo, 1),
        cor: e.codigo === a.estagioCritico?.codigo ? COR_CRITICO : '#16a34a', codigo: e.codigo,
        rotuloY: e.b >= 0 ? topo - 5 : base + 12, valor: fmt(e.b, 3),
      };
    });
    return { barras: lista, marcasY: marcas.map((m) => ({ pos: y(m), rotulo: fmt(m, casas) })), zero: y(0), passo };
  });

  /** Gráfico de linhas (Varley & Gradwell): kx e K total ao longo dos talhões */
  protected readonly linhas = computed(() => {
    const a = this.analise();
    if (!a || !a.suficiente || a.matrizK.fases.length === 0) return null;
    const m = a.matrizK;
    const todos = [...m.linhas.flatMap((l) => l.k), ...m.linhas.map((l) => l.Ktotal)];
    const marcas = ticksBonitos(Math.min(0, ...todos), Math.max(...todos), 6);
    const y = escalaLinear(marcas[0], marcas[marcas.length - 1], AG - M.b, M.t);
    const passo = (LG - M.e - M.d) / m.linhas.length;
    const x = (i: number): number => M.e + passo * (i + 0.5);
    const monta = (nome: string, cor: string, esp: number, vals: number[]): Serie => {
      const pontos = vals.map((v, i) => ({ x: x(i), y: y(v) }));
      return { nome, cor, espessura: esp, pontos, caminho: pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') };
    };
    const series = [
      monta('K total', COR_KTOTAL, 3, m.linhas.map((l) => l.Ktotal)),
      ...m.fases.map((f, i) => monta(f.label, this.cor(i), f.codigo === a.estagioCritico?.codigo ? 3 : 1.6, m.linhas.map((l) => l.k[i]))),
    ];
    return {
      series, marcasY: marcas.map((v) => ({ pos: y(v), rotulo: fmt(v, casasTicks(marcas)) })),
      marcasX: m.linhas.map((l, i) => ({ pos: x(i), rotulo: m.linhas.length > 6 ? `T${l.talhaoNumero}` : l.talhaoNome.length > 10 ? l.talhaoNome.slice(0, 9) + '…' : l.talhaoNome })),
      yBase: y(marcas[0]),
    };
  });

  /** Um gráfico de dispersão (x = K total, y = kx) com a reta de regressão por estágio */
  protected readonly dispersoes = computed<Dispersao[]>(() => {
    const a: AnaliseFatorChave | null = this.analise();
    if (!a || !a.suficiente) return [];
    const Ks = a.matrizK.linhas.map((l) => l.Ktotal);
    const mx = ticksBonitos(Math.min(...Ks), Math.max(...Ks), 5);
    const x = escalaLinear(mx[0], mx[mx.length - 1], M.e, L - M.d);
    return a.anova.map((e, i) => {
      const ks = a.matrizK.linhas.map((l) => l.k[i]);
      const my = ticksBonitos(Math.min(0, ...ks), Math.max(...ks), 5);
      const y = escalaLinear(my[0], my[my.length - 1], A - M.b, M.t);
      const x0 = mx[0];
      const x1 = mx[mx.length - 1];
      return {
        codigo: e.codigo, label: e.label, critico: e.codigo === a.estagioCritico?.codigo,
        equacao: `k = ${fmt(e.a, 4)} ${e.b < 0 ? '−' : '+'} ${fmt(Math.abs(e.b), 4)}·K   (R² = ${fmt(e.r2, 4)}; p = ${fmt(e.p, 4)})`,
        pontos: ks.map((k, j) => ({ x: x(Ks[j]), y: y(k) })),
        reta: { x1: x(x0), y1: y(e.a + e.b * x0), x2: x(x1), y2: y(e.a + e.b * x1) },
        marcasX: mx.map((v) => ({ pos: x(v), rotulo: fmt(v, casasTicks(mx)) })),
        marcasY: my.map((v) => ({ pos: y(v), rotulo: fmt(v, casasTicks(my)) })),
        yBase: y(my[0]),
      };
    });
  });
}
