import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marca Kisalu: o pino com o "K", como no ícone da app. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'k-logo' },
  template: `
    <svg
      viewBox="0 0 48 56"
      [attr.width]="tamanho()"
      [attr.height]="(tamanho() * 56) / 48"
      role="img"
      aria-label="Kisalu Express"
    >
      <path
        [style.fill]="invertido() ? 'var(--k-laranja-marca)' : '#fff'"
        d="M24 2C12.4 2 3 11.2 3 22.6c0 13.4 16.2 27.9 19.4 30.6a2.5 2.5 0 0 0 3.2 0C28.8 50.5 45 36 45 22.6 45 11.2 35.6 2 24 2Z"
      />
      <path
        [style.fill]="invertido() ? '#fff' : 'var(--k-laranja-marca)'"
        d="M17 11.5h5.6v8.6l7.7-8.6h6.9l-8.6 9.3 9.1 12.7h-6.8l-6.3-9-2 2.2v6.8H17Z"
      />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
    }
  `,
})
export class LogoComponent {
  readonly tamanho = input(40);
  /** true: pino laranja com K branco (para fundos claros) */
  readonly invertido = input(false);
}
