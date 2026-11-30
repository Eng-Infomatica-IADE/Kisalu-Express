import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { AuthService } from '../../core/auth/auth.service';
import { aplicarErrosApi, erroDe } from '../../core/forms/formularios';
import { CAMPOS_PROVIDERS } from '../../core/ui/material.providers';
import { IconeComponent } from '../../shared/components/icone.component';
import { LogoComponent } from '../../shared/components/logo.component';

export const BLOQUEIO_429_MS = 60_000;

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CAMPOS_PROVIDERS],
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    IconeComponent,
    LogoComponent,
  ],
  template: `
    <div class="k-login">
      <section class="k-login__marca" aria-hidden="true">
        <app-logo [tamanho]="64" />
        <h1>Kisalu Express</h1>
        <p>Quem sabe, resolve.</p>
        <ul class="k-login__pontos">
          <li>
            <app-icone nome="escudo" [tamanho]="18" /> Verifique a identidade dos profissionais
          </li>
          <li>
            <app-icone nome="reclamacao" [tamanho]="18" /> Responda às reclamações em até 48 horas
          </li>
          <li><app-icone nome="grelha" [tamanho]="18" /> Mantenha o catálogo de serviços em dia</li>
        </ul>
      </section>

      <section class="k-login__painel">
        <form class="k-login__cartao" [formGroup]="form" (ngSubmit)="entrar()" novalidate>
          <span class="k-login__logo-movel"><app-logo [tamanho]="40" [invertido]="true" /></span>
          <h2>Entrar no painel</h2>
          <p class="k-muted">Acesso reservado à equipa Kisalu.</p>

          @if (aviso(); as a) {
            <p class="k-aviso" role="status">{{ a }}</p>
          }
          @if (erro(); as e) {
            <p class="k-aviso k-aviso--erro" role="alert">{{ e }}</p>
          }

          <mat-form-field>
            <mat-label>Email</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              autocomplete="username"
              maxlength="150"
            />
            @if (form.controls.email.invalid) {
              <mat-error>{{ erroDe(form.controls.email) }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Senha</mat-label>
            <input
              matInput
              [type]="mostrarSenha() ? 'text' : 'password'"
              formControlName="senha"
              autocomplete="current-password"
              maxlength="200"
            />
            <button
              mat-icon-button
              matSuffix
              type="button"
              (click)="mostrarSenha.set(!mostrarSenha())"
              [attr.aria-label]="mostrarSenha() ? 'Esconder senha' : 'Mostrar senha'"
              [attr.aria-pressed]="mostrarSenha()"
            >
              <app-icone [nome]="mostrarSenha() ? 'olho-fechado' : 'olho'" />
            </button>
            @if (form.controls.senha.invalid) {
              <mat-error>{{ erroDe(form.controls.senha) }}</mat-error>
            }
          </mat-form-field>

          <button
            mat-flat-button
            class="k-botao-grande"
            type="submit"
            [disabled]="aEnviar() || bloqueado()"
          >
            @if (aEnviar()) {
              <mat-spinner diameter="20" aria-label="A entrar" />
            } @else {
              Entrar
            }
          </button>
        </form>
      </section>
    </div>
  `,
})
export default class LoginPage {
  /** ?expirou=1 e ?inativo=1, ligados por withComponentInputBinding */
  readonly expirou = input<string>();
  readonly inativo = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly erroDe = erroDe;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    senha: ['', [Validators.required, Validators.maxLength(200)]],
  });

  protected readonly mostrarSenha = signal(false);
  protected readonly aEnviar = signal(false);
  protected readonly bloqueado = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly aviso = computed(() => {
    if (this.inativo()) return 'A sessão terminou por inatividade. Entre de novo.';
    if (this.expirou()) return 'A sua sessão terminou. Entre de novo.';
    return null;
  });

  async entrar(): Promise<void> {
    if (this.aEnviar() || this.bloqueado()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.erro.set(null);
    this.aEnviar.set(true);
    const { email, senha } = this.form.getRawValue();
    try {
      await this.auth.entrar(email, senha);
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (e) {
      this.tratarErro(e);
    } finally {
      this.aEnviar.set(false);
    }
  }

  private tratarErro(e: unknown): void {
    if (e instanceof ErroApi && e.status === 401) {
      this.erro.set('Email ou senha errados.');
      this.form.controls.senha.reset('');
      return;
    }
    if (e instanceof ErroApi && e.status === 429) {
      this.erro.set(e.message);
      this.bloqueado.set(true);
      const t = setTimeout(() => this.bloqueado.set(false), BLOQUEIO_429_MS);
      this.destroyRef.onDestroy(() => clearTimeout(t));
      return;
    }
    if (aplicarErrosApi(this.form, e)) return;
    this.erro.set(mensagemDe(e));
  }
}
