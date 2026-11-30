import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/api/api-url';
import { Eu, EuAtualizar } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class ContaService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  obter() {
    return this.http.get<Eu>(`${this.api}/eu`);
  }
  atualizar(dados: EuAtualizar) {
    return this.http.patch<Eu>(`${this.api}/eu`, dados);
  }
}
