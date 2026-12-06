import { Component, computed, inject } from '@angular/core';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';

/**
 * MatrizKComponent — Aba 4, matriz de kx e Ktotal por talhão (RF012).
 * Rodapé com soma, média, desvio padrão, erro padrão e % do K total; destaque no maior kx de cada talhão.
 */
@Component({
  selector: 'app-matriz-k',
  imports: [NumPipe],
  templateUrl: './matriz-k.component.html',
})
export class MatrizKComponent {
  protected readonly lifeTable = inject(LifeTableService);
  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly analise = this.lifeTable.fatorChave;

  /** índice do estágio com maior média de k (cartão de resumo) */
  protected readonly indiceMaiorK = computed(() => {
    const medias = this.analise()?.matrizK.media ?? [];
    let melhor = -1;
    medias.forEach((m, i) => {
      if (m > 0 && (melhor < 0 || m > medias[melhor])) melhor = i;
    });
    return melhor;
  });

  /** em cada linha (talhão), o índice do maior kx — recebe o destaque dourado (-1 quando todos são 0) */
  protected readonly maiorPorLinha = computed(() =>
    (this.analise()?.matrizK.linhas ?? []).map((l) =>
      l.k.reduce((melhor, k, i) => (k > 0 && (melhor < 0 || k > l.k[melhor]) ? i : melhor), -1),
    ),
  );

  /** soma da linha "% do K total" (100% quando K̄ > 0) */
  protected readonly somaPercentual = computed(() =>
    (this.analise()?.matrizK.percentualK ?? []).reduce((s, v) => s + v, 0),
  );
}
