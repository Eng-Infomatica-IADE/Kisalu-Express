import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { IconeComponent } from './icone.component';

/** Estado vazio de uma lista, com uma ilustração simples. */
@Component({
  selector: 'app-vazio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="k-estado" role="status">
      <svg class="k-estado__ilustracao" viewBox="0 0 120 90" aria-hidden="true">
        <rect x="14" y="18" width="92" height="62" rx="12" style="fill: var(--k-laranja-suave)" />
        <rect
          x="28"
          y="34"
          width="44"
          height="8"
          rx="4"
          style="fill: var(--k-laranja)"
          opacity=".55"
        />
        <rect
          x="28"
          y="50"
          width="64"
          height="6"
          rx="3"
          style="fill: var(--k-laranja)"
          opacity=".25"
        />
        <rect
          x="28"
          y="62"
          width="34"
          height="6"
          rx="3"
          style="fill: var(--k-laranja)"
          opacity=".25"
        />
        <circle cx="94" cy="20" r="12" style="fill: var(--k-laranja)" />
        <path
          d="m88.5 20 4 4 7-8"
          stroke="#fff"
          stroke-width="3"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <p class="k-estado__titulo">{{ mensagem() }}</p>
      @if (dica()) {
        <p class="k-muted">{{ dica() }}</p>
      }
    </div>
  `,
})
export class VazioComponent {
  readonly mensagem = input('Não há nada para mostrar.');
  readonly dica = input<string>();
}

/** Erro ao carregar, com "Tentar de novo". */
@Component({
  selector: 'app-estado-erro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, IconeComponent],
  template: `
    <div class="k-estado k-estado--erro" role="alert">
      <span class="k-estado__icone"><app-icone nome="reclamacao" [tamanho]="28" /></span>
      <p class="k-estado__titulo">{{ mensagem() }}</p>
      @if (podeTentar()) {
        <button mat-stroked-button type="button" (click)="tentar.emit()">
          <app-icone nome="atualizar" [tamanho]="18" /> Tentar de novo
        </button>
      }
    </div>
  `,
})
export class EstadoErroComponent {
  readonly mensagem = input('Ocorreu um erro inesperado. Tente de novo.');
  readonly podeTentar = input(true);
  readonly tentar = output<void>();
}
