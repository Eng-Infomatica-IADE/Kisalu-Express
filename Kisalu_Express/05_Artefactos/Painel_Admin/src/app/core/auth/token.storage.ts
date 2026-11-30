import { Injectable } from '@angular/core';

/**
 * Guarda o token de sessão em sessionStorage: desaparece ao fechar o separador,
 * o que reduz o risco num posto partilhado. Nunca usa localStorage, cookies ou a URL.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  static readonly CHAVE = 'kisalu.admin.token';

  private get armazenamento(): Storage | null {
    try {
      return typeof sessionStorage === 'undefined' ? null : sessionStorage;
    } catch {
      return null; // navegação privada com storage bloqueado
    }
  }

  guardar(token: string): void {
    this.armazenamento?.setItem(TokenStorage.CHAVE, token);
  }

  ler(): string | null {
    return this.armazenamento?.getItem(TokenStorage.CHAVE) ?? null;
  }

  apagar(): void {
    this.armazenamento?.removeItem(TokenStorage.CHAVE);
  }
}
