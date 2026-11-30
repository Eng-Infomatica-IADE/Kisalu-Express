import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { API_URL, urlAbsoluta } from '../../core/api/api-url';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { IconeComponent } from './icone.component';

/**
 * Imagem que exige o cabeçalho Authorization (documentos, selfies, fotos de reclamações).
 * Pede o binário com HttpClient, mostra-o por um URL `blob:` só em memória e revoga-o ao sair.
 */
@Component({
  selector: 'app-imagem-privada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatProgressSpinnerModule],
  host: { class: 'k-imagem-privada' },
  template: `
    @if (url(); as u) {
      @if (ampliavel()) {
        <button
          type="button"
          class="k-imagem-privada__botao"
          (click)="ampliar.emit()"
          [attr.aria-label]="'Ampliar: ' + alt()"
        >
          <img
            [src]="u"
            [alt]="alt()"
            [style.transform]="'rotate(' + rodacao() + 'deg)'"
            draggable="false"
            (contextmenu)="$event.preventDefault()"
          />
        </button>
      } @else {
        <img
          [src]="u"
          [alt]="alt()"
          [style.transform]="'rotate(' + rodacao() + 'deg)'"
          draggable="false"
          (contextmenu)="$event.preventDefault()"
        />
      }
    } @else if (erro()) {
      <p class="k-imagem-privada__erro" role="alert">{{ erro() }}</p>
    } @else {
      <mat-spinner diameter="32" aria-label="A carregar imagem" />
    }
  `,
})
export class ImagemPrivadaComponent {
  /** Caminho devolvido pela API, ex.: /api/admin/verificacoes/7/documento */
  readonly caminho = input.required<string>();
  readonly alt = input('');
  readonly rodacao = input(0);
  readonly ampliavel = input(true);
  readonly ampliar = output<void>();

  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  protected readonly url = signal<string | null>(null);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const caminho = this.caminho();
      let criado: string | null = null;
      this.erro.set(null);
      const sub = this.http
        .get(urlAbsoluta(this.api, caminho), { responseType: 'blob' })
        .subscribe({
          next: (b) => {
            criado = URL.createObjectURL(b);
            this.url.set(criado);
          },
          error: (e: unknown) =>
            this.erro.set(
              e instanceof ErroApi && e.status === 404 ? 'Imagem não disponível.' : mensagemDe(e),
            ),
        });
      onCleanup(() => {
        sub.unsubscribe();
        if (criado) URL.revokeObjectURL(criado);
        this.url.set(null);
      });
    });
  }
}

export interface DadosImagemAmpliada {
  caminho: string;
  alt: string;
  rodacao?: number;
}

/** Imagem em ecrã inteiro, com rodar 90°. */
@Component({
  selector: 'app-imagem-ampliada-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, ImagemPrivadaComponent, IconeComponent],
  template: `
    <div class="k-ampliada">
      <div class="k-ampliada__barra">
        <h2 mat-dialog-title class="k-ampliada__titulo">{{ dados.alt }}</h2>
        <button mat-stroked-button type="button" (click)="rodar()">
          <app-icone nome="rodar" [tamanho]="18" /> Rodar 90°
        </button>
        <button mat-icon-button type="button" mat-dialog-close aria-label="Fechar">
          <app-icone nome="x" />
        </button>
      </div>
      <div class="k-ampliada__imagem">
        <app-imagem-privada
          [caminho]="dados.caminho"
          [alt]="dados.alt"
          [rodacao]="rodacao()"
          [ampliavel]="false"
        />
      </div>
    </div>
  `,
})
export class ImagemAmpliadaDialog {
  protected readonly dados = inject<DadosImagemAmpliada>(MAT_DIALOG_DATA);
  protected readonly rodacao = signal(this.dados.rodacao ?? 0);
  protected rodar() {
    this.rodacao.update((r) => (r + 90) % 360);
  }
}
