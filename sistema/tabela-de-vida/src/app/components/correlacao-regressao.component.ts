import { Component, computed, inject, signal } from '@angular/core';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';

/**
 * CorrelacaoRegressaoComponent — Aba 5.
 *  Parte A: matriz triangular de Pearson entre todos os kx e o K total + r, R², t, gl e p de cada kx com o K total (RF013).
 *  Parte B: ANOVA completa da regressão kx = a + b·Ktotal por estágio (abas) + coeficientes com EP, t, p e IC 95% (RF014).
 */
@Component({
  selector: 'app-correlacao-regressao',
  imports: [NumPipe],
  templateUrl: './correlacao-regressao.component.html',
})
export class CorrelacaoRegressaoComponent {
  protected readonly lifeTable = inject(LifeTableService);
  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly analise = this.lifeTable.fatorChave;
  protected readonly abs = Math.abs;

  /** estágio escolhido nas abas da ANOVA (null = estágio crítico) */
  protected readonly estagioSelecionado = signal<string | null>(null);

  protected readonly estagio = computed(() => {
    const a = this.analise();
    if (!a || a.anova.length === 0) return null;
    const codigo = this.estagioSelecionado() ?? a.estagioCritico?.codigo ?? a.anova[0].codigo;
    const anova = a.anova.find((e) => e.codigo === codigo) ?? a.anova[0];
    return { anova, coeficientes: a.coeficientes.find((k) => k.codigo === anova.codigo) ?? null };
  });

  /** fundo da célula da matriz de Pearson: verde (r > 0) ou vermelho (r < 0), mais forte quanto maior |r| */
  protected corDoR(r: number): string {
    const alfa = Math.min(1, Math.abs(r)) * 0.55;
    return r >= 0 ? `rgba(22, 163, 74, ${alfa.toFixed(2)})` : `rgba(220, 38, 38, ${alfa.toFixed(2)})`;
  }
}
