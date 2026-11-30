import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { API_URL } from '../../core/api/api-url';
import { ErroApi } from '../../core/api/api.types';
import { Resumo } from '../../shared/models';

/** GET /admin/resumo, partilhado entre o Início e os contadores da barra lateral. */
@Injectable({ providedIn: 'root' })
export class InicioService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  readonly resumo = signal<Resumo | null>(null);
  readonly erro = signal<ErroApi | null>(null);
  readonly carregando = signal(false);
  readonly atualizadoEm = signal<Date | null>(null);

  obter() {
    return this.http.get<Resumo>(`${this.api}/admin/resumo`);
  }

  atualizar(): void {
    this.carregando.set(true);
    this.obter().subscribe({
      next: (r) => {
        this.resumo.set(r);
        this.erro.set(null);
        this.carregando.set(false);
        this.atualizadoEm.set(new Date());
      },
      error: (e: unknown) => {
        this.erro.set(
          e instanceof ErroApi ? e : new ErroApi(0, 'ERRO', 'Ocorreu um erro inesperado.'),
        );
        this.carregando.set(false);
      },
    });
  }
}
