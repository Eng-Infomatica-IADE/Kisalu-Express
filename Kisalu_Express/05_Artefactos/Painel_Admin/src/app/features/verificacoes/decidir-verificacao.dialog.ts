import { CAMPOS_PROVIDERS } from '../../core/ui/material.providers';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { aplicarErrosApi, erroDe, textoObrigatorio } from '../../core/forms/formularios';
import { VerificacoesService } from './verificacoes.service';

export const MAX_MOTIVO = 255;

export const MOTIVOS_SUGERIDOS = [
  'A fotografia do documento está ilegível.',
  'O rosto não corresponde ao documento.',
  'O documento está fora da validade.',
];

export function criarFormularioRejeicao() {
  return new FormGroup({
    motivo_rejeicao: new FormControl('', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.maxLength(MAX_MOTIVO)],
    }),
  });
}

export interface DadosRejeicao {
  id: number;
  nome: string | null;
}

export type ResultadoRejeicao = { estado: 'rejeitada' } | { conflito: string };

/** Rejeitar com motivo obrigatório (o profissional recebe-o numa notificação). */
@Component({
  selector: 'app-decidir-verificacao-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CAMPOS_PROVIDERS],
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>Rejeitar verificação</h2>
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <mat-dialog-content>
        <p>
          A verificação de <strong>{{ dados.nome ?? 'este profissional' }}</strong> fica rejeitada.
          <span class="k-nota">O profissional recebe este motivo numa notificação.</span>
        </p>

        <p class="k-rotulo-pequeno" id="sugestoes">Sugestões</p>
        <div class="k-sugestoes" role="group" aria-labelledby="sugestoes">
          @for (m of sugestoes; track m) {
            <button type="button" class="k-pilula" (click)="usar(m)">{{ m }}</button>
          }
        </div>

        <mat-form-field class="k-largura-total">
          <mat-label>Motivo (o profissional vai ler)</mat-label>
          <textarea
            matInput
            formControlName="motivo_rejeicao"
            rows="4"
            [maxlength]="max"
            cdkFocusInitial
          ></textarea>
          <mat-hint align="end"
            >{{ form.controls.motivo_rejeicao.value.length }} / {{ max }}</mat-hint
          >
          @if (form.controls.motivo_rejeicao.invalid) {
            <mat-error>{{ erroDe(form.controls.motivo_rejeicao) }}</mat-error>
          }
        </mat-form-field>

        @if (erro(); as e) {
          <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button class="k-botao-perigo" type="submit" [disabled]="aEnviar()">
          Rejeitar
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DecidirVerificacaoDialog {
  protected readonly dados = inject<DadosRejeicao>(MAT_DIALOG_DATA);
  private readonly ref =
    inject<MatDialogRef<DecidirVerificacaoDialog, ResultadoRejeicao>>(MatDialogRef);
  private readonly servico = inject(VerificacoesService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly form = criarFormularioRejeicao();
  protected readonly max = MAX_MOTIVO;
  protected readonly sugestoes = MOTIVOS_SUGERIDOS;
  protected readonly erroDe = erroDe;
  protected readonly aEnviar = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected usar(motivo: string): void {
    this.form.controls.motivo_rejeicao.setValue(motivo);
    this.form.controls.motivo_rejeicao.markAsTouched();
  }

  protected enviar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.aEnviar()) return;
    this.aEnviar.set(true);
    this.erro.set(null);
    const motivo = this.form.controls.motivo_rejeicao.value.trim();
    this.servico.decidir(this.dados.id, { aprovar: false, motivo_rejeicao: motivo }).subscribe({
      next: () => this.ref.close({ estado: 'rejeitada' }),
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
