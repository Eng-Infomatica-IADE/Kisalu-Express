import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/api/api-url';
import { ComprovativoJSON, PedidoJSON } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  obter(id: number) {
    return this.http.get<PedidoJSON>(`${this.api}/pedidos/${id}`);
  }

  /** 404 se o serviço ainda não foi confirmado */
  comprovativo(id: number) {
    return this.http.get<ComprovativoJSON>(`${this.api}/pedidos/${id}/comprovativo`);
  }
}
