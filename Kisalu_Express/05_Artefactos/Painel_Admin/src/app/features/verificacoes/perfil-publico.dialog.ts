import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { mensagemDe } from '../../core/api/api.types';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { PerfilPublico } from '../../shared/models';
import { VerificacoesService } from './verificacoes.service';

/** Painel lateral com o perfil público do profissional (GET /profissionais/:id). */
@Component({
  selector: 'app-perfil-publico-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    MatDialogModule,
    MatButtonModule,
    MatProgressBarModule,
    AvatarComponent,
    IconeComponent,
  ],
  template: `
    <div class="k-painel-lateral">
      <div class="k-painel-lateral__topo">
        <h2 mat-dialog-title>Perfil público</h2>
        <button mat-icon-button type="button" mat-dialog-close aria-label="Fechar">
          <app-icone nome="x" />
        </button>
      </div>
      <mat-dialog-content>
        @if (erro(); as e) {
          <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
        } @else if (perfil(); as p) {
          <div class="k-perfil">
            <app-avatar [nome]="p.nome ?? null" [tamanho]="72" />
            <h3>{{ p.nome ?? 'Sem nome' }}</h3>
            <p class="k-muted">{{ p.zona ?? 'Zona não indicada' }}</p>
            @if (p.verificado) {
              <span class="k-chip" data-cor="verde"
                ><app-icone nome="escudo" [tamanho]="14" /> Verificado</span
              >
            }
            <div class="k-perfil__numeros">
              <div>
                <strong>{{ p.rating === null ? '—' : (p.rating | number: '1.1-1') }}</strong><span
                  >Avaliação</span
                >
              </div>
              <div>
                <strong>{{ p.servicos_confirmados }}</strong><span>Serviços</span>
              </div>
              <div>
                <strong>{{ p.num_avaliacoes }}</strong><span>Avaliações</span>
              </div>
            </div>
            @if (etiquetas(p).length) {
              <div class="k-sugestoes">
                @for (e of etiquetas(p); track e) {
                  <span class="k-pilula k-pilula--estatica">{{ e }}</span>
                }
              </div>
            }
          </div>
        } @else {
          <mat-progress-bar mode="indeterminate" aria-label="A carregar perfil" />
        }
      </mat-dialog-content>
    </div>
  `,
})
export class PerfilPublicoDialog {
  private readonly dados = inject<{ profissionalId: number }>(MAT_DIALOG_DATA);
  protected readonly perfil = signal<PerfilPublico | null>(null);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    inject(VerificacoesService)
      .perfilPublico(this.dados.profissionalId)
      .subscribe({
        next: (p) => this.perfil.set(p),
        error: (e: unknown) => this.erro.set(mensagemDe(e)),
      });
  }

  protected etiquetas(p: PerfilPublico): string[] {
    return [p.categoria, ...(p.especialidades ?? [])].filter((e): e is string => !!e);
  }
}
