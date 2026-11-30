import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../api/api-url';
import { Eu, LoginAdminResposta } from '../../shared/models';
import { TokenStorage } from './token.storage';

export class SemAcessoAoPainelError extends Error {
  constructor() {
    super('Esta conta não tem acesso ao painel.');
    this.name = 'SemAcessoAoPainelError';
  }
}

/** Nome curto do browser para a lista de sessões da API ("Painel admin (Chrome)"). */
export function descreverDispositivo(
  ua = typeof navigator === 'undefined' ? '' : navigator.userAgent,
) {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  return `Painel admin (${browser})`;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  private readonly storage = inject(TokenStorage);
  private readonly router = inject(Router);

  readonly utilizador = signal<Eu | null>(null);
  readonly autenticado = computed(() => this.utilizador()?.tipo_perfil === 'admin');

  /** Só contas de admin recebem token; qualquer outra falha é 401 CREDENCIAIS_INVALIDAS. */
  async entrar(email: string, senha: string): Promise<void> {
    const r = await firstValueFrom(
      this.http.post<LoginAdminResposta>(`${this.api}/auth/admin/login`, {
        email: email.trim().toLowerCase(),
        senha,
        dispositivo: descreverDispositivo(),
      }),
    );
    this.storage.guardar(r.token);
    this.utilizador.set(r.utilizador);
  }

  /** No arranque: se houver token guardado, confirma-o com GET /eu. */
  async restaurar(): Promise<void> {
    if (!this.storage.ler()) return;
    try {
      const eu = await firstValueFrom(this.http.get<Eu>(`${this.api}/eu`));
      if (eu.tipo_perfil !== 'admin') throw new SemAcessoAoPainelError();
      this.utilizador.set(eu);
    } catch {
      this.limpar();
    }
  }

  /** Revoga a sessão no servidor, limpa o token e volta ao login. */
  async sair(destino = '/login'): Promise<void> {
    await firstValueFrom(this.http.post(`${this.api}/auth/sair`, null)).catch(() => undefined);
    this.limpar();
    await this.router.navigateByUrl(destino, { replaceUrl: true });
  }

  limpar(): void {
    this.storage.apagar();
    this.utilizador.set(null);
  }
}
