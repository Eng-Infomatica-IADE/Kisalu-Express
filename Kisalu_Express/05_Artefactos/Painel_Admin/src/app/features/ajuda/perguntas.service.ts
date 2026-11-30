import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/api/api-url';
import { semVazios } from '../../core/api/paginacao';
import { PerguntaAdmin, PerguntaNova } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class PerguntasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/admin/perguntas`;

  listar(f: { tema?: string; q?: string } = {}) {
    return this.http.get<PerguntaAdmin[]>(this.url, { params: semVazios(f) });
  }
  criar(p: PerguntaNova) {
    return this.http.post<PerguntaAdmin>(this.url, p);
  }
  editar(id: number, p: Partial<PerguntaNova>) {
    return this.http.patch<PerguntaAdmin>(`${this.url}/${id}`, p);
  }
  apagar(id: number) {
    return this.http.delete<null>(`${this.url}/${id}`);
  }
}
