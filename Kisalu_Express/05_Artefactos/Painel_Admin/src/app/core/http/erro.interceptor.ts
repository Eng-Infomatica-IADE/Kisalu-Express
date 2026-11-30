import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DadosErro,
  DetalheErro,
  ErroApi,
  MENSAGEM_INESPERADA,
  MENSAGEM_SEM_REDE,
  Resposta,
} from '../api/api.types';
import { AuthService } from '../auth/auth.service';

type CorpoErro = Partial<Resposta<DadosErro>> | null;

/** Nos pedidos `responseType: 'blob'` o corpo de erro chega como Blob: é preciso lê-lo. */
export async function lerCorpoErro(corpo: unknown): Promise<CorpoErro> {
  try {
    if (typeof Blob !== 'undefined' && corpo instanceof Blob) {
      return JSON.parse(await corpo.text()) as CorpoErro;
    }
    if (typeof corpo === 'string') return JSON.parse(corpo) as CorpoErro;
    if (corpo && typeof corpo === 'object') return corpo as CorpoErro;
  } catch {
    /* corpo que não é JSON */
  }
  return null;
}

function detalhesValidos(d: unknown): DetalheErro[] | undefined {
  if (!Array.isArray(d)) return undefined;
  return d.filter(
    (x): x is DetalheErro =>
      !!x && typeof x === 'object' && typeof x.campo === 'string' && typeof x.mensagem === 'string',
  );
}

export function criarErroApi(e: HttpErrorResponse, corpo: CorpoErro): ErroApi {
  if (e.status === 0) return new ErroApi(0, 'SEM_REDE', MENSAGEM_SEM_REDE);
  if (e.status >= 500) {
    // fora de produção, data.detalhes traz a mensagem técnica: só na consola
    if (!environment.production && corpo?.data?.detalhes) console.error(corpo.data.detalhes);
    return new ErroApi(e.status, corpo?.data?.codigo ?? 'ERRO_INTERNO', MENSAGEM_INESPERADA);
  }
  return new ErroApi(
    e.status,
    corpo?.data?.codigo ?? 'ERRO',
    corpo?.detail ?? MENSAGEM_INESPERADA,
    detalhesValidos(corpo?.data?.detalhes),
  );
}

/** Converte qualquer HttpErrorResponse num ErroApi; 401 termina a sessão, 403 numa leitura mostra "Sem acesso". */
export const erroInterceptor: HttpInterceptorFn = (req, next) => {
  // inject() só funciona aqui em cima, não dentro do catchError
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (!(e instanceof HttpErrorResponse)) return throwError(() => e);
      return from(lerCorpoErro(e.error)).pipe(
        switchMap((corpo) => {
          const erro = criarErroApi(e, corpo);
          const pedidoDeSessao =
            req.url.endsWith('/auth/sair') || req.url.endsWith('/auth/admin/login');
          // O 401 do login (senha errada) é tratado no ecrã de login, não é uma sessão expirada
          if (e.status === 401 && !pedidoDeSessao) {
            auth.limpar();
            router.navigateByUrl('/login?expirou=1');
          } else if (
            e.status === 403 &&
            req.method === 'GET' &&
            (erro.codigo === 'SEM_PERMISSAO' || erro.codigo === 'CONTA_DESATIVADA')
          ) {
            router.navigateByUrl('/sem-acesso');
          }
          return throwError(() => erro);
        }),
      );
    }),
  );
};
