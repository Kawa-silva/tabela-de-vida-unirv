import { Component, computed, inject } from '@angular/core';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';

/** MatrizKComponent — Aba 4, matriz de kx e Ktotal por talhão com média e erro padrão (RF012). */
@Component({
  selector: 'app-matriz-k',
  imports: [NumPipe],
  templateUrl: './matriz-k.component.html',
})
export class MatrizKComponent {
  protected readonly lifeTable = inject(LifeTableService);
  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly analise = this.lifeTable.fatorChave;

  /** índice do estágio com maior média de k (destaque) */
  protected readonly indiceMaiorK = computed(() => {
    const medias = this.analise()?.matrizK.media ?? [];
    let melhor = -1;
    medias.forEach((m, i) => {
      if (m > 0 && (melhor < 0 || m > medias[melhor])) melhor = i;
    });
    return melhor;
  });
}
