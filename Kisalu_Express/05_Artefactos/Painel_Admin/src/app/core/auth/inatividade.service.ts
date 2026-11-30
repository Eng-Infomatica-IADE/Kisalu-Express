import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';

export const LIMITE_INATIVIDADE_MS = 30 * 60 * 1000;
const EVENTOS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Termina a sessão após 30 minutos sem interação (chama POST /auth/sair). */
@Injectable({ providedIn: 'root' })
export class InatividadeService {
  private readonly auth = inject(AuthService);
  private readonly doc = inject(DOCUMENT);
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private ultimoReinicio = 0;
  private ativo = false;

  private readonly aoInteragir = () => {
    // evita reiniciar o temporizador a cada pixel do rato
    const agora = Date.now();
    if (agora - this.ultimoReinicio < 1000) return;
    this.reiniciar();
  };

  iniciar(limiteMs = LIMITE_INATIVIDADE_MS): void {
    if (this.ativo) return;
    this.ativo = true;
    this.limite = limiteMs;
    for (const ev of EVENTOS) this.doc.addEventListener(ev, this.aoInteragir, { passive: true });
    this.reiniciar();
  }

  parar(): void {
    this.ativo = false;
    for (const ev of EVENTOS) this.doc.removeEventListener(ev, this.aoInteragir);
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
  }

  private limite = LIMITE_INATIVIDADE_MS;

  private reiniciar(): void {
    this.ultimoReinicio = Date.now();
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.parar();
      if (this.auth.autenticado()) void this.auth.sair('/login?inativo=1');
    }, this.limite);
  }
}
