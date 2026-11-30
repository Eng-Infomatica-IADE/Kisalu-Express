import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_URL } from '../api/api-url';
import { TokenStorage } from './token.storage';

const absoluto = (url: string) =>
  new URL(url, typeof location === 'undefined' ? 'http://localhost' : location.origin).href;

/**
 * true se o pedido vai para a API. Compara URLs absolutos, para funcionar também
 * com um apiUrl relativo (ex.: `/api` com proxy) e caminhos absolutos (`http://…/api/...`).
 */
export function pedidoParaApi(url: string, api: string): boolean {
  const base = absoluto(api).replace(/\/+$/, '');
  const alvo = absoluto(url);
  return alvo === base || alvo.startsWith(`${base}/`) || alvo.startsWith(`${base}?`);
}

/** Junta `Authorization: Bearer <token>` só aos pedidos para a API e só se ainda não o trouxerem. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(TokenStorage).ler();
  const api = inject(API_URL);
  if (!token || !pedidoParaApi(req.url, api) || req.headers.has('Authorization')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
