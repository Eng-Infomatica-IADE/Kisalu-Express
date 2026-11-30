import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { API_URL } from '../../core/api/api-url';
import { paginaDe, semVazios } from '../../core/api/paginacao';
import {
  AtualizarReclamacao,
  EstadoReclamacao,
  Reclamacao,
  ReclamacaoAtualizada,
  ReclamacaoDetalhe,
  TipoReclamacao,
} from '../../shared/models';

export interface FiltroReclamacoes {
  estado?: EstadoReclamacao;
  tipo?: TipoReclamacao;
  fora_do_prazo?: boolean;
  q?: string;
  ordem?: 'asc' | 'desc';
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class ReclamacoesService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  listar(f: FiltroReclamacoes) {
    return this.http
      .get<Reclamacao[]>(`${this.api}/admin/reclamacoes`, {
        params: semVazios(f),
        observe: 'response',
      })
      .pipe(map(paginaDe));
  }

  obter(id: number) {
    return this.http.get<ReclamacaoDetalhe>(`${this.api}/admin/reclamacoes/${id}`);
  }

  foto(id: number) {
    return this.http.get(`${this.api}/admin/reclamacoes/${id}/foto`, { responseType: 'blob' });
  }

  atualizar(id: number, body: AtualizarReclamacao) {
    return this.http.patch<ReclamacaoAtualizada>(`${this.api}/admin/reclamacoes/${id}`, body);
  }
}
