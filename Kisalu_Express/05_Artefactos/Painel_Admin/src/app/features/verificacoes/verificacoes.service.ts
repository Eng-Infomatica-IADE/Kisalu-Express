import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { API_URL } from '../../core/api/api-url';
import { paginaDe, semVazios } from '../../core/api/paginacao';
import {
  DecisaoVerificacao,
  EstadoVerificacao,
  PerfilPublico,
  Verificacao,
  VerificacaoDetalhe,
} from '../../shared/models';

export interface FiltroVerificacoes {
  estado: EstadoVerificacao;
  q?: string;
  ordem?: 'asc' | 'desc';
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class VerificacoesService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  /** observe: 'response' para ler o total no cabeçalho X-Total-Count */
  listar(f: FiltroVerificacoes) {
    return this.http
      .get<Verificacao[]>(`${this.api}/admin/verificacoes`, {
        params: semVazios(f),
        observe: 'response',
      })
      .pipe(map(paginaDe));
  }

  obter(id: number) {
    return this.http.get<VerificacaoDetalhe>(`${this.api}/admin/verificacoes/${id}`);
  }

  imagem(id: number, ficheiro: 'documento' | 'selfie') {
    return this.http.get(`${this.api}/admin/verificacoes/${id}/${ficheiro}`, {
      responseType: 'blob',
    });
  }

  decidir(id: number, body: DecisaoVerificacao) {
    return this.http.post<{ id: number; estado: 'aprovada' | 'rejeitada' }>(
      `${this.api}/admin/verificacoes/${id}/decidir`,
      body,
    );
  }

  /** Perfil público do profissional (GET /profissionais/:id) */
  perfilPublico(profissionalId: number) {
    return this.http.get<PerfilPublico>(`${this.api}/profissionais/${profissionalId}`);
  }
}
