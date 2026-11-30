import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, map } from 'rxjs';
import { ErroApi, mensagemDe } from '../api/api.types';

/** Mensagens globais (MatSnackBar com aria-live="polite"). */
@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private readonly snack = inject(MatSnackBar);

  sucesso(mensagem: string): void {
    this.snack.open(mensagem, 'OK', {
      duration: 4000,
      politeness: 'polite',
      panelClass: 'k-snack-ok',
    });
  }

  /** Mostra o erro; devolve um observable que emite quando o admin carrega na ação (ex.: "Tentar de novo"). */
  erro(erro: unknown, acao?: string): Observable<void> {
    const semRede = erro instanceof ErroApi && erro.status === 0;
    const rotulo = acao ?? (semRede ? 'Tentar de novo' : 'Fechar');
    const ref = this.snack.open(mensagemDe(erro), rotulo, {
      duration: 7000,
      politeness: 'polite',
      panelClass: 'k-snack-erro',
    });
    return ref.onAction().pipe(map(() => undefined));
  }

  info(mensagem: string): void {
    this.snack.open(mensagem, 'OK', { duration: 5000, politeness: 'polite' });
  }
}
