import { Component, computed, inject, signal } from '@angular/core';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';
import { CriterioRanking, ItemRanking } from '../ranking.math';

/**
 * RankingCriticidadeComponent — Aba 7, Ranking de Criticidade (RF015–RF018, TC-11.2).
 * Pódio (1º, 2º, 3º), tabela hierárquica e recomendação de MIP pelos 4 critérios:
 * Podoler & Rogers + Varley & Gradwell, Mortalidade Indispensável, Potencial de Aumento e Determinação (R²).
 * O cálculo fica em ranking.math.ts (o mesmo arquivo do backend) e é recalculado pelos Signals a cada alteração.
 */
@Component({
  selector: 'app-ranking-criticidade',
  imports: [NumPipe],
  templateUrl: './ranking-criticidade.component.html',
})
export class RankingCriticidadeComponent {
  protected readonly lifeTable = inject(LifeTableService);
  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly ranking = this.lifeTable.ranking;

  /** critério escolhido nos cartões (inicia em Podoler & Rogers + Varley & Gradwell) */
  protected readonly criterio = signal<CriterioRanking>('podoler-varley');

  protected readonly atual = computed(() => {
    const r = this.ranking();
    return r?.criterios.find((c) => c.criterio === this.criterio()) ?? r?.criterios[0] ?? null;
  });

  /** pódio na ordem visual 2º, 1º, 3º */
  protected readonly podio = computed(() => {
    const itens = this.atual()?.itens ?? [];
    return [itens[1], itens[0], itens[2]].filter((i): i is ItemRanking => !!i);
  });

  protected medalha(posicao: number): string {
    return posicao === 1 ? '🥇' : posicao === 2 ? '🥈' : posicao === 3 ? '🥉' : `${posicao}º`;
  }
}
