import { Injectable, Provider } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos do mat-paginator em português. */
@Injectable()
export class PaginadorPt extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Por página';
  override nextPageLabel = 'Página seguinte';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primeira página';
  override lastPageLabel = 'Última página';
  override getRangeLabel = (pagina: number, tamanho: number, total: number) => {
    if (total === 0 || tamanho === 0) return `0 de ${total}`;
    const inicio = pagina * tamanho;
    const fim = Math.min(inicio + tamanho, total);
    return `${inicio + 1}–${fim} de ${total}`;
  };
}

/**
 * Campos de formulário com contorno, como na app. Os diálogos são criados no injector raiz,
 * por isso cada diálogo com campos declara também estes providers.
 */
export const CAMPOS_PROVIDERS: Provider[] = [
  {
    provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
    useValue: { appearance: 'outline', subscriptSizing: 'dynamic' },
  },
];

/**
 * Providers de Material do painel. Ficam no Shell e no Login (carregados em lazy),
 * para o Material não entrar no bundle inicial.
 */
export const MATERIAL_PROVIDERS: Provider[] = [
  ...CAMPOS_PROVIDERS,
  { provide: MatPaginatorIntl, useClass: PaginadorPt },
];
