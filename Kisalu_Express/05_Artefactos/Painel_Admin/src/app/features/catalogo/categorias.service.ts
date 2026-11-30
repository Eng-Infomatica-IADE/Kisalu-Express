import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/api/api-url';
import { CategoriaAdmin, CategoriaNova } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/admin/categorias`;

  listar() {
    return this.http.get<CategoriaAdmin[]>(this.url);
  }
  criar(c: CategoriaNova) {
    return this.http.post<CategoriaAdmin>(this.url, c);
  }
  editar(id: number, c: Partial<CategoriaNova>) {
    return this.http.patch<CategoriaAdmin>(`${this.url}/${id}`, c);
  }
  apagar(id: number) {
    return this.http.delete<null>(`${this.url}/${id}`);
  }
}
