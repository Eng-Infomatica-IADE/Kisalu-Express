import { InjectionToken } from '@angular/core';

/** Base da API, por exemplo `http://localhost:3000/api` (termina em /api). */
export const API_URL = new InjectionToken<string>('API_URL');

/** Origem do servidor da API (sem /api). Aceita um apiUrl relativo, como `/api`. */
export function origemDaApi(apiUrl: string): string {
  const base = typeof location !== 'undefined' ? location.origin : 'http://localhost';
  return new URL(apiUrl, base).origin;
}

/** Junta um caminho devolvido pela API (`/api/...` ou `/uploads/...`) à origem do servidor. */
export function urlAbsoluta(apiUrl: string, caminho: string): string {
  if (/^https?:\/\//i.test(caminho)) return caminho;
  return origemDaApi(apiUrl) + (caminho.startsWith('/') ? caminho : `/${caminho}`);
}
