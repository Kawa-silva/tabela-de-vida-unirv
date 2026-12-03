import { Component, input } from '@angular/core';

/** Aba 7 (ranking de criticidade) — ainda não implementada. */
@Component({
  selector: 'app-em-breve',
  template: `
    <section class="card center">
      <h2>{{ titulo() }}</h2>
      <p class="muted">O ranking de criticidade ainda não está disponível e será entregue em uma próxima etapa.</p>
    </section>
  `,
})
export class EmBreveComponent {
  readonly titulo = input('');
}
