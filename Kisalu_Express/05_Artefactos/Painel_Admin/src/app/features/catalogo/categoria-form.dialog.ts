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
import { CategoriaAdmin, CategoriaNova } from '../../shared/models';
import { CategoriasService } from './categorias.service';

export const PADRAO_CHAVE = /^[a-z0-9_]{2,30}$/;

export function criarFormularioCategoria(c?: Partial<CategoriaAdmin>) {
  return new FormGroup({
    chave: new FormControl(c?.chave ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PADRAO_CHAVE)],
    }),
    nome: new FormControl(c?.nome ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(2), Validators.maxLength(60)],
    }),
    plural: new FormControl(c?.plural ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(2), Validators.maxLength(60)],
    }),
    icone: new FormControl(c?.icone ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.maxLength(60)],
    }),
    ordem: new FormControl<number>(c?.ordem ?? 0, {
      nonNullable: true,
      validators: [Validators.required, inteiroEntre(0, 65535)],
    }),
    em_destaque: new FormControl(c?.em_destaque ?? false, { nonNullable: true }),
    ativa: new FormControl(c?.ativa ?? true, { nonNullable: true }),
  });
}

export interface DadosCategoriaForm {
  categoria?: CategoriaAdmin;
  proximaOrdem?: number;
}

@Component({
  selector: 'app-categoria-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CAMPOS_PROVIDERS],
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ editar ? 'Editar categoria' : 'Nova categoria' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="k-form-grelha">
        <mat-form-field>
          <mat-label>Nome</mat-label>
          <input
            matInput
            formControlName="nome"
            maxlength="60"
            placeholder="Canalizador"
            cdkFocusInitial
          />
          @if (form.controls.nome.invalid) {
            <mat-error>{{ erroDe(form.controls.nome) }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Plural</mat-label>
          <input matInput formControlName="plural" maxlength="60" placeholder="canalizadores" />
          <mat-hint>"Já avisámos 8 {{ form.controls.plural.value || 'canalizadores' }}"</mat-hint>
          @if (form.controls.plural.invalid) {
            <mat-error>{{ erroDe(form.controls.plural) }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Chave</mat-label>
          <input matInput formControlName="chave" maxlength="30" placeholder="canalizador" />
          <mat-hint>Minúsculas, números e _ (2 a 30)</mat-hint>
          @if (form.controls.chave.invalid) {
            <mat-error>{{
              erroDe(form.controls.chave, 'Use 2 a 30 minúsculas, números ou _.')
            }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Ícone</mat-label>
          <input matInput formControlName="icone" maxlength="60" placeholder="water_drop" />
          <mat-hint>Nome do ícone usado pela app</mat-hint>
          @if (form.controls.icone.invalid) {
            <mat-error>{{ erroDe(form.controls.icone) }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Ordem</mat-label>
          <input matInput type="number" formControlName="ordem" min="0" max="65535" step="1" />
          @if (form.controls.ordem.invalid) {
            <mat-error>{{ erroDe(form.controls.ordem) }}</mat-error>
          }
        </mat-form-field>
        <div class="k-form-grelha__toggles">
          <mat-slide-toggle formControlName="em_destaque"
            >Em destaque no Início da app</mat-slide-toggle
          >
          <mat-slide-toggle formControlName="ativa">Ativa (aparece na app)</mat-slide-toggle>
        </div>

        @if (chaveMudou()) {
          <p class="k-aviso k-largura-total" role="status">
            A app identifica a categoria por esta chave. Mudá-la pode partir ligações na app.
          </p>
        }
        @if (erro(); as e) {
          <p class="k-aviso k-aviso--erro k-largura-total" role="alert">{{ e }}</p>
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
export class CategoriaFormDialog {
  private readonly dados = inject<DadosCategoriaForm>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<CategoriaFormDialog, CategoriaAdmin>>(MatDialogRef);
  private readonly servico = inject(CategoriasService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly editar = !!this.dados.categoria;
  protected readonly form = criarFormularioCategoria(
    this.dados.categoria ?? { ordem: this.dados.proximaOrdem ?? 0 },
  );
  protected readonly erroDe = erroDe;
  protected readonly aGuardar = signal(false);
  protected readonly erro = signal<string | null>(null);
  private readonly chave = toSignal(this.form.controls.chave.valueChanges, {
    initialValue: this.form.controls.chave.value,
  });
  protected readonly chaveMudou = computed(
    () => this.editar && this.chave() !== this.dados.categoria?.chave,
  );

  protected guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.aGuardar()) return;
    this.aGuardar.set(true);
    this.erro.set(null);
    const v = this.form.getRawValue();
    const corpo: CategoriaNova = {
      ...v,
      nome: v.nome.trim(),
      plural: v.plural.trim(),
      icone: v.icone.trim(),
      ordem: Number(v.ordem),
    };
    const pedido = this.dados.categoria
      ? this.servico.editar(this.dados.categoria.id, corpo)
      : this.servico.criar(corpo);
    pedido.subscribe({
      next: (c) => this.ref.close(c),
      error: (e: unknown) => {
        this.aGuardar.set(false);
        if (!aplicarErrosApi(this.form, e)) this.erro.set(mensagemDe(e));
        this.cdr.markForCheck();
      },
    });
  }
}
