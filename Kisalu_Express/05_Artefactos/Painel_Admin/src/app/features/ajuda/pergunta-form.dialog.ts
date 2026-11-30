import { CAMPOS_PROVIDERS } from '../../core/ui/material.providers';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { mensagemDe } from '../../core/api/api.types';
import {
  aplicarErrosApi,
  erroDe,
  inteiroEntre,
  textoObrigatorio,
} from '../../core/forms/formularios';
import { PerguntaAdmin, PerguntaNova } from '../../shared/models';
import { PerguntasService } from './perguntas.service';

export function criarFormularioPergunta(p?: Partial<PerguntaAdmin>) {
  return new FormGroup({
    tema: new FormControl(p?.tema ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(2), Validators.maxLength(40)],
    }),
    pergunta: new FormControl(p?.pergunta ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(5), Validators.maxLength(200)],
    }),
    resposta: new FormControl(p?.resposta ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(2), Validators.maxLength(5000)],
    }),
    ordem: new FormControl<number>(p?.ordem ?? 0, {
      nonNullable: true,
      validators: [Validators.required, inteiroEntre(0, 65535)],
    }),
    ativa: new FormControl(p?.ativa ?? true, { nonNullable: true }),
  });
}

export interface DadosPerguntaForm {
  pergunta?: PerguntaAdmin;
  temas: string[];
  tema?: string;
}

@Component({
  selector: 'app-pergunta-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CAMPOS_PROVIDERS],
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ editar ? 'Editar pergunta' : 'Nova pergunta' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="k-form-coluna">
        <mat-form-field>
          <mat-label>Tema</mat-label>
          <input
            matInput
            formControlName="tema"
            maxlength="40"
            [matAutocomplete]="auto"
            placeholder="Pagamentos"
          />
          <mat-autocomplete #auto="matAutocomplete">
            @for (t of temasFiltrados(); track t) {
              <mat-option [value]="t">{{ t }}</mat-option>
            }
          </mat-autocomplete>
          @if (form.controls.tema.invalid) {
            <mat-error>{{ erroDe(form.controls.tema) }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Pergunta</mat-label>
          <input matInput formControlName="pergunta" maxlength="200" cdkFocusInitial />
          <mat-hint align="end">{{ form.controls.pergunta.value.length }} / 200</mat-hint>
          @if (form.controls.pergunta.invalid) {
            <mat-error>{{ erroDe(form.controls.pergunta) }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Resposta (texto simples, sem HTML)</mat-label>
          <textarea matInput formControlName="resposta" rows="7" maxlength="5000"></textarea>
          <mat-hint align="end">{{ form.controls.resposta.value.length }} / 5000</mat-hint>
          @if (form.controls.resposta.invalid) {
            <mat-error>{{ erroDe(form.controls.resposta) }}</mat-error>
          }
        </mat-form-field>
        <div class="k-form-linha">
          <mat-form-field>
            <mat-label>Ordem</mat-label>
            <input matInput type="number" formControlName="ordem" min="0" max="65535" step="1" />
            @if (form.controls.ordem.invalid) {
              <mat-error>{{ erroDe(form.controls.ordem) }}</mat-error>
            }
          </mat-form-field>
          <mat-slide-toggle formControlName="ativa">Visível na app</mat-slide-toggle>
        </div>
        @if (erro(); as e) {
          <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="aGuardar()">
          {{ editar ? 'Guardar' : 'Criar' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class PerguntaFormDialog {
  private readonly dados = inject<DadosPerguntaForm>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<PerguntaFormDialog, PerguntaAdmin>>(MatDialogRef);
  private readonly servico = inject(PerguntasService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly editar = !!this.dados.pergunta;
  protected readonly form = criarFormularioPergunta(
    this.dados.pergunta ?? { tema: this.dados.tema ?? '' },
  );
  protected readonly erroDe = erroDe;
  protected readonly aGuardar = signal(false);
  protected readonly erro = signal<string | null>(null);
  private readonly tema = toSignal(this.form.controls.tema.valueChanges, {
    initialValue: this.form.controls.tema.value,
  });
  protected readonly temasFiltrados = computed(() => {
    const t = this.tema().trim().toLowerCase();
    return this.dados.temas.filter((x) => x.toLowerCase().includes(t));
  });

  protected guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.aGuardar()) return;
    this.aGuardar.set(true);
    this.erro.set(null);
    const v = this.form.getRawValue();
    const corpo: PerguntaNova = {
      tema: v.tema.trim(),
      pergunta: v.pergunta.trim(),
      resposta: v.resposta.trim(),
      ordem: Number(v.ordem),
      ativa: v.ativa,
    };
    const pedido = this.dados.pergunta
      ? this.servico.editar(this.dados.pergunta.id, corpo)
      : this.servico.criar(corpo);
    pedido.subscribe({
      next: (p) => this.ref.close(p),
      error: (e: unknown) => {
        this.aGuardar.set(false);
        if (!aplicarErrosApi(this.form, e)) this.erro.set(mensagemDe(e));
        this.cdr.markForCheck();
      },
    });
  }
}
