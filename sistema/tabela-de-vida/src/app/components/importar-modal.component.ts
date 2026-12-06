import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModoImportacao } from '../life-table.models';
import { LifeTableService } from '../life-table.service';
import { parseMatrizes } from '../tsv-parser';

/** ImportarModalComponent — importação de matrizes de contagem via TSV/CSV/Excel (RF009). */
@Component({
  selector: 'app-importar-modal',
  imports: [FormsModule],
  templateUrl: './importar-modal.component.html',
})
export class ImportarModalComponent {
  protected readonly lifeTable = inject(LifeTableService);
  readonly fechar = output<void>();

  protected readonly texto = signal('');
  protected readonly modo = signal<ModoImportacao>('single');
  protected readonly talhaoAlvo = signal(0);

  protected readonly cenario = this.lifeTable.cenarioAtivo;
  protected readonly blocos = computed(() => {
    const c = this.cenario();
    return c && this.texto().trim() ? parseMatrizes(this.texto(), c.fases) : [];
  });

  protected readonly codigosFases = computed(() => (this.cenario()?.fases ?? []).map((f) => f.codigo).join(', '));

  /** mensagem de validação exibida no próprio modal (TC-08.1, passo 4) */
  protected readonly erro = signal<string | null>(null);

  /**
   * Problemas que impedem a importação sem corromper o cenário:
   * cada bloco precisa ter todas as fases do cenário e o mesmo número de amostras em todas elas.
   */
  protected readonly problemas = computed(() => {
    const fases = this.cenario()?.fases ?? [];
    const lista: string[] = [];
    this.blocos().forEach((bloco, i) => {
      const faltando = fases.filter((f) => !bloco[f.codigo]).map((f) => f.codigo);
      if (faltando.length > 0) lista.push(`Bloco ${i + 1}: faltam as fases ${faltando.join(', ')}.`);
      const tamanhos = new Set(Object.values(bloco).map((v) => v.length));
      if (tamanhos.size > 1) lista.push(`Bloco ${i + 1}: as fases têm quantidades diferentes de amostras (${[...tamanhos].join(', ')}).`);
    });
    return lista;
  });

  protected contarFases(bloco: Record<string, number[]>): number {
    return Object.keys(bloco).length;
  }

  constructor() {
    this.talhaoAlvo.set(this.lifeTable.selectedPlotIndex());
  }

  /** Gera um exemplo a partir do próprio talhão selecionado (sem dados fixos no código) */
  protected preencherExemplo(): void {
    const c = this.cenario();
    const t = c?.talhoes[this.talhaoAlvo()] ?? c?.talhoes[0];
    if (!c || !t) return;
    const cabecalho = ['Fase', ...t.amostras.map((a) => `A${a.indice + 1}`)].join('\t');
    const linhas = c.fases.map((f) => [f.codigo, ...(t.contagens[f.codigo] ?? [])].join('\t'));
    this.alterarTexto(`# ${t.nome}\n${cabecalho}\n${linhas.join('\n')}`);
  }

  protected alterarTexto(valor: string): void {
    this.texto.set(valor);
    this.erro.set(null);
  }

  protected async importar(): Promise<void> {
    const blocos = this.blocos();
    if (blocos.length === 0) {
      this.erro.set('Nenhuma matriz de contagens foi reconhecida. Cole uma linha por fase (ex.: "Ov 9 0 8") e uma coluna por amostra.');
      return;
    }
    if (this.problemas().length > 0) {
      this.erro.set(`Importação cancelada para não corromper o cenário. ${this.problemas().join(' ')}`);
      return;
    }
    this.erro.set(null);
    const ok = await this.lifeTable.importFromTSV(blocos, this.modo(), this.talhaoAlvo());
    if (ok) this.fechar.emit();
  }
}
