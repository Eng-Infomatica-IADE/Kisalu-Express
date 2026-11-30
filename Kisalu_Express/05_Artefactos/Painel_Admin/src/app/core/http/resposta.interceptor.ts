import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';
import { Resposta } from '../api/api.types';

/** Desembrulha `{ title, status, detail, instance, data }` e devolve só `data`. Blobs passam sem alteração. */
export const respostaInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    map((ev) => {
      if (
        ev instanceof HttpResponse &&
        req.responseType === 'json' &&
        ev.body &&
        typeof ev.body === 'object' &&
        'data' in ev.body
      ) {
        return ev.clone({ body: (ev.body as Resposta<unknown>).data });
      }
      return ev;
    }),
  );
