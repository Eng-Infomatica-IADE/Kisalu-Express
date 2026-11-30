import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { API_URL } from '../app/core/api/api-url';
import { authInterceptor } from '../app/core/auth/auth.interceptor';
import { erroInterceptor } from '../app/core/http/erro.interceptor';
import { respostaInterceptor } from '../app/core/http/resposta.interceptor';
import { Eu } from '../app/shared/models';

export const API = 'http://api.test/api';

/** HttpClient com os interceptors reais + backend de teste. */
export function providersHttp(): (Provider | EnvironmentProviders)[] {
  return [
    provideHttpClient(withInterceptors([authInterceptor, respostaInterceptor, erroInterceptor])),
    provideHttpClientTesting(),
    { provide: API_URL, useValue: API },
  ];
}

/** Corpo no formato único da API. */
export function envolver<T>(data: T, status = 200, detail = 'Pedido processado com sucesso.') {
  return { title: status < 400 ? 'Sucesso' : 'Erro', status, detail, instance: '/api/teste', data };
}

export function corpoErro(status: number, codigo: string, detail: string, detalhes?: unknown) {
  return envolver({ codigo, ...(detalhes ? { detalhes } : {}) }, status, detail);
}

export function eu(parcial: Partial<Eu> = {}): Eu {
  return {
    id: 4,
    nome: 'Administrador Kisalu',
    telemovel: '+244923000099',
    email: 'admin@exemplo.com',
    foto_url: null,
    tipo_perfil: 'admin',
    perfil_ativo: 'admin',
    zona: null,
    tem_novidades: false,
    moradas_guardadas: 0,
    favoritos: 0,
    criado_em: '2026-01-10T10:00:00.000Z',
    profissional: null,
    ...parcial,
  };
}

/** Espera pelas microtarefas (ex.: erroInterceptor lê o corpo de forma assíncrona). */
export const esperar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
