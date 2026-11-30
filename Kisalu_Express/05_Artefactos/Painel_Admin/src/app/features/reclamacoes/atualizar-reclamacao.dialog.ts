import { CAMPOS_PROVIDERS } from '../../core/ui/material.providers';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { aplicarErrosApi, erroDe } from '../../core/forms/formularios';
import { EstadoReclamacaoAlvo, ReclamacaoAtualizada, ReclamacaoDetalhe } from '../../shared/models';
import { ReclamacoesService } from './reclamacoes.service';

export const MAX_RESOLUCAO = 500;

/** resolução obrigatória para "resolvida" e "rejeitada" */
export function resolucaoObrigatoria(c: AbstractControl): ValidationErrors | null {
  const estado = c.parent?.get('estado')?.value as EstadoReclamacaoAlvo | undefined;
  const precisa = estado === 'resolvida' || estado === 'rejeitada';
  return precisa && !String(c.value ?? '').trim() ? { required: true } : null;
}

export function criarFormularioReclamacao(
  estado: EstadoReclamacaoAlvo = 'em_analise',
  resolucao = '',
) {
  const form = new FormGroup({
    estado: new FormControl<EstadoReclamacaoAlvo>(estado, {
      nonNullable: true,
      validators: Validators.required,
    }),
    resolucao: new FormControl(resolucao, {
      nonNullable: true,
      validators: [resolucaoObrigatoria, Validators.maxLength(MAX_RESOLUCAO)],
    }),
  });
  form.controls.estado.valueChanges.subscribe(() =>
    form.controls.resolucao.updateValueAndValidity(),
  );
  form.controls.resolucao.updateValueAndValidity();
  return form;
}

export interface DadosAtualizarReclamacao {
  reclamacao: ReclamacaoDetalhe;
  estado: EstadoReclamacaoAlvo;
}

export type ResultadoAtualizarReclamacao =
  { atualizada: ReclamacaoAtualizada } | { conflito: string };

const ACOES: Record<EstadoReclamacaoAlvo, { rotulo: string; ajuda: string; botao: string }> = {
  em_analise: {
    rotulo: 'Pôr em análise',
    ajuda: 'Resolução opcional. Sem texto, o autor recebe "Estamos a analisar o seu caso."',
    botao: 'Pôr em análise',
  },
  resolvida: {
    rotulo: 'Resolver',
    ajuda: 'Explique ao utilizador como ficou resolvido.',
    botao: 'Resolver',
  },
  rejeitada: {
    rotulo: 'Rejeitar',
    ajuda: 'Explique ao utilizador porque a reclamação foi rejeitada.',
    botao: 'Rejeitar',
  },
};

@Component({
  selector: 'app-atualizar-reclamacao-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CAMPOS_PROVIDERS],
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
  ],
  template: `
    <h2 mat-dialog-title>Atualizar reclamação #{{ dados.reclamacao.id }}</h2>
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <mat-dialog-content>
        <mat-radio-group formControlName="estado" class="k-radios" aria-label="Novo estado">
          @for (e of estados; track e) {
            <mat-radio-button [value]="e">{{ acoes[e].rotulo }}</mat-radio-button>
          }
        </mat-radio-group>

        <p class="k-muted">{{ acoes[estado()].ajuda }}</p>

        <mat-form-field class="k-largura-total">
          <mat-label>Resolução para o utilizador</mat-label>
          <textarea
            matInput
            formControlName="resolucao"
            rows="5"
            [maxlength]="max"
            cdkFocusInitial
          ></textarea>
          <mat-hint align="end">{{ form.controls.resolucao.value.length }} / {{ max }}</mat-hint>
          @if (form.controls.resolucao.invalid) {
            <mat-error>{{
              erroDe(form.controls.resolucao) === 'Campo obrigatório.'
                ? 'Escreva a resolução para o utilizador.'
                : erroDe(form.controls.resolucao)
            }}</mat-error>
          }
        </mat-form-field>

        <p class="k-nota">O autor da reclamação recebe esta resolução numa notificação.</p>

        @if (erro(); as e) {
          <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button
          mat-flat-button
          type="submit"
          [class.k-botao-perigo]="estado() === 'rejeitada'"
          [disabled]="aEnviar()"
        >
          {{ acoes[estado()].botao }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class AtualizarReclamacaoDialog {
  protected readonly dados = inject<DadosAtualizarReclamacao>(MAT_DIALOG_DATA);
  private readonly ref =
    inject<MatDialogRef<AtualizarReclamacaoDialog, ResultadoAtualizarReclamacao>>(MatDialogRef);
  private readonly servico = inject(ReclamacoesService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly form = criarFormularioReclamacao(
    this.dados.estado,
    this.dados.reclamacao.resolucao ?? '',
  );
  protected readonly estado = toSignal(this.form.controls.estado.valueChanges, {
    initialValue: this.form.controls.estado.value,
  });
  protected readonly estados: EstadoReclamacaoAlvo[] = ['em_analise', 'resolvida', 'rejeitada'];
  protected readonly acoes = ACOES;
  protected readonly max = MAX_RESOLUCAO;
  protected readonly erroDe = erroDe;
  protected readonly aEnviar = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected enviar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.aEnviar()) return;
    this.aEnviar.set(true);
    this.erro.set(null);
    const { estado, resolucao } = this.form.getRawValue();
    const texto = resolucao.trim();
    this.servico
      .atualizar(this.dados.reclamacao.id, { estado, ...(texto ? { resolucao: texto } : {}) })
      .subscribe({
        next: (atualizada) => this.ref.close({ atualizada }),
        error: (e: unknown) => {
          this.aEnviar.set(false);
          if (e instanceof ErroApi && e.status === 409) {
            this.ref.close({ conflito: e.message });
            return;
          }
          if (!aplicarErrosApi(this.form, e)) this.erro.set(mensagemDe(e));
          this.cdr.markForCheck();
        },
      });
  }
}
