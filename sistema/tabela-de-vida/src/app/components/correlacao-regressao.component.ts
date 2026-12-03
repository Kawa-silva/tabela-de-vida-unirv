import { Component, inject } from '@angular/core';
import { LifeTableService } from '../life-table.service';
import { NumPipe } from '../num.pipe';

/** CorrelacaoRegressaoComponent — Aba 5: Pearson (Parte A) e ANOVA da regressão kx = a + b·Ktotal (Parte B). */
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
}
