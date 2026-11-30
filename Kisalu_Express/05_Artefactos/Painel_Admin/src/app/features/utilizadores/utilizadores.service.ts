import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { API_URL } from '../../core/api/api-url';
import { paginaDe, semVazios } from '../../core/api/paginacao';
import { TipoPerfil, UtilizadorAdmin, UtilizadorFicha } from '../../shared/models';

export interface FiltroUtilizadores {
  q?: string;
  tipo_perfil?: TipoPerfil;
  ativo?: boolean;
  verificado?: boolean;
  ordem?: 'asc' | 'desc';
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class UtilizadoresService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  listar(f: FiltroUtilizadores) {
    return this.http
      .get<UtilizadorAdmin[]>(`${this.api}/admin/utilizadores`, {
        params: semVazios(f),
        observe: 'response',
      })
      .pipe(map(paginaDe));
  }

  obter(id: number) {
    return this.http.get<UtilizadorFicha>(`${this.api}/admin/utilizadores/${id}`);
  }

  definirAtivo(id: number, ativo: boolean) {
    return this.http.patch<UtilizadorFicha>(`${this.api}/admin/utilizadores/${id}`, { ativo });
  }
}
