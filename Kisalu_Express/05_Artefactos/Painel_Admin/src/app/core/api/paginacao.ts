import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute, Params, Router } from '@angular/router';

export interface Pagina<T> {
  itens: T[];
  total: number;
}

export const POR_PAGINA = 20;

/** Lê o corpo (já desembrulhado pelo respostaInterceptor) e o total do cabeçalho X-Total-Count. */
export const paginaDe = <T>(r: HttpResponse<T[]>): Pagina<T> => ({
  itens: r.body ?? [],
  total: Number(r.headers.get('X-Total-Count') ?? r.body?.length ?? 0),
});

/** Tira undefined, null e '' (a API recusa ?estado= vazio em campos enum). */
export const semVazios = (o: object) =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Record<string, string | number | boolean>;

/** Página (1, 2, …) lida da URL; qualquer valor inválido vale 1. */
export function paginaDaUrl(valor: string | undefined): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** Guarda filtros e página na URL, para o refresh e o "voltar" manterem o contexto. */
export function atualizarQuery(router: Router, route: ActivatedRoute, params: Params) {
  return router.navigate([], {
    relativeTo: route,
    queryParams: params,
    queryParamsHandling: 'merge',
    replaceUrl: true,
  });
}
