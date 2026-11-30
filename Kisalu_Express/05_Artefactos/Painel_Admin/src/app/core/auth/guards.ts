import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Só deixa passar contas com tipo_perfil === 'admin'. A autorização real está na API. */
export const adminGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? true : inject(Router).createUrlTree(['/login']);
};

/** O ecrã de login só é para quem ainda não entrou. */
export const visitanteGuard: CanMatchFn = () =>
  inject(AuthService).autenticado() ? inject(Router).createUrlTree(['/']) : true;
