import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { AuthService } from '../../core/auth/auth.service';
import {
  aplicarErrosApi,
  erroDe,
  normalizarTelemovel,
  telemovelAngolano,
  textoObrigatorio,
} from '../../core/forms/formularios';
import { NotificacaoService } from '../../core/ui/notificacao.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { EstadoErroComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { Eu, EuAtualizar } from '../../shared/models';
import { TelemovelPipe } from '../../shared/pipes/pipes';
import { ContaService } from './conta.service';

export function criarFormularioConta(eu?: Partial<Eu>) {
  return new FormGroup({
    nome: new FormControl(eu?.nome ?? '', {
      nonNullable: true,
      validators: [textoObrigatorio, Validators.minLength(2), Validators.maxLength(100)],
    }),
    email: new FormControl(eu?.email ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(150)],
    }),
    telemovel: new FormControl(eu?.telemovel ?? '', {
      nonNullable: true,
      validators: [Validators.required, telemovelAngolano],
    }),
  });
}

/** Só envia os campos que mudaram, já normalizados. */
export function alteracoesConta(
  eu: Eu,
  v: { nome: string; email: string; telemovel: string },
): EuAtualizar {
  const r: EuAtualizar = {};
  const nome = v.nome.trim();
  const email = v.email.trim().toLowerCase();
  const telemovel = normalizarTelemovel(v.telemovel) ?? v.telemovel;
  if (nome !== (eu.nome ?? '')) r.nome = nome;
  if (email !== (eu.email ?? '')) r.email = email;
  if (telemovel !== eu.telemovel) r.telemovel = telemovel;
  return r;
}

@Component({
  selector: 'app-conta-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressBarModule,
    AvatarComponent,
    EstadoErroComponent,
    IconeComponent,
    TelemovelPipe,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>A minha conta</h1>
        <p class="k-muted">Os seus dados de administrador.</p>
      </div>
      <div class="k-cabecalho__acoes">
        <button mat-stroked-button type="button" (click)="sair()">
          <app-icone nome="sair" [tamanho]="18" /> Terminar sessão
        </button>
      </div>
    </header>

    @if (carregando()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }
    @if (erroCarregar(); as e) {
      <app-estado-erro [mensagem]="e" (tentar)="carregar()" />
    }

    @if (eu(); as eu) {
      <div class="k-grelha-detalhe">
        <section class="k-cartao k-bloco k-perfil">
          <app-avatar [nome]="eu.nome" [tamanho]="80" />
          <h2>{{ eu.nome ?? 'Administrador' }}</h2>
          <span class="k-chip" data-cor="laranja">Admin</span>
          <dl class="k-dl k-espaco-topo">
            <div>
              <dt>Email</dt>
              <dd>{{ eu.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Telemóvel</dt>
              <dd>{{ eu.telemovel | telemovel }}</dd>
            </div>
            <div>
              <dt>Conta criada</dt>
              <dd>{{ eu.criado_em | date: 'dd/MM/yyyy' }}</dd>
            </div>
          </dl>
        </section>

        <form
          class="k-cartao k-bloco k-form-coluna"
          [formGroup]="form"
          (ngSubmit)="guardar(eu)"
          novalidate
        >
          <h2>Editar dados</h2>
          <mat-form-field>
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" maxlength="100" autocomplete="name" />
            @if (form.controls.nome.invalid) {
              <mat-error>{{ erroDe(form.controls.nome) }}</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Email</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              maxlength="150"
              autocomplete="email"
            />
            @if (form.controls.email.invalid) {
              <mat-error>{{ erroDe(form.controls.email) }}</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Telemóvel</mat-label>
            <input
              matInput
              type="tel"
              formControlName="telemovel"
              autocomplete="tel"
              placeholder="+244 923 000 000"
            />
            @if (form.controls.telemovel.invalid) {
              <mat-error>{{ erroDe(form.controls.telemovel) }}</mat-error>
            }
          </mat-form-field>
          @if (erro(); as e) {
            <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
          }
          <div class="k-acoes-linha">
            <span class="k-topo__espaco"></span>
            <button mat-button type="button" (click)="repor(eu)">Repor</button>
            <button mat-flat-button type="submit" [disabled]="aGuardar()">Guardar</button>
          </div>
        </form>
      </div>
    }
  `,
})
export default class ContaPage {
  private readonly servico = inject(ContaService);
  private readonly auth = inject(AuthService);
  private readonly notificacao = inject(NotificacaoService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly form = criarFormularioConta();
  protected readonly erroDe = erroDe;
  protected readonly eu = signal<Eu | null>(null);
  protected readonly carregando = signal(false);
  protected readonly aGuardar = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly erroCarregar = signal<string | null>(null);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erroCarregar.set(null);
    this.servico.obter().subscribe({
      next: (eu) => {
        this.eu.set(eu);
        this.repor(eu);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroCarregar.set(mensagemDe(e));
        this.carregando.set(false);
      },
    });
  }

  protected repor(eu: Eu): void {
    this.form.reset({ nome: eu.nome ?? '', email: eu.email ?? '', telemovel: eu.telemovel });
    this.erro.set(null);
  }

  protected guardar(eu: Eu): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.aGuardar()) return;
    const mudancas = alteracoesConta(eu, this.form.getRawValue());
    if (!Object.keys(mudancas).length) {
      this.notificacao.info('Não há alterações para guardar.');
      return;
    }
    this.aGuardar.set(true);
    this.erro.set(null);
    this.servico.atualizar(mudancas).subscribe({
      next: (novo) => {
        this.aGuardar.set(false);
        this.eu.set(novo);
        this.auth.utilizador.set(novo);
        this.repor(novo);
        this.notificacao.sucesso('Dados guardados');
      },
      error: (e: unknown) => {
        this.aGuardar.set(false);
        if (e instanceof ErroApi && e.codigo === 'EMAIL_EM_USO') {
          this.form.controls.email.setErrors({ api: e.message });
        } else if (!aplicarErrosApi(this.form, e)) {
          this.erro.set(mensagemDe(e));
        }
        this.cdr.markForCheck();
      },
    });
  }

  protected sair(): void {
    void this.auth.sair();
  }
}
