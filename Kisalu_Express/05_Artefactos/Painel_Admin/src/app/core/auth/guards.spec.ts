import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route, UrlTree, provideRouter } from '@angular/router';
import { eu, providersHttp } from '../../../testing/utilitarios';
import { AuthService } from './auth.service';
import { adminGuard, visitanteGuard } from './guards';

describe('Guards', () => {
  let auth: AuthService;
  const executar = (guard: typeof adminGuard) =>
    runInInjectionContext(TestBed.inject(EnvironmentInjector), () => guard({} as Route, []));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...providersHttp(), provideRouter([])] });
    auth = TestBed.inject(AuthService);
  });

  it('adminGuard deixa passar um admin', () => {
    auth.utilizador.set(eu());
    expect(executar(adminGuard)).toBe(true);
  });

  it('adminGuard manda para /login quem não entrou', () => {
    const r = executar(adminGuard) as UrlTree;
    expect(r).toBeInstanceOf(UrlTree);
    expect(r.toString()).toBe('/login');
  });

  it('adminGuard recusa contas que não são admin', () => {
    auth.utilizador.set(eu({ tipo_perfil: 'profissional' }));
    expect((executar(adminGuard) as UrlTree).toString()).toBe('/login');
  });

  it('visitanteGuard manda o admin já autenticado para o Início', () => {
    auth.utilizador.set(eu());
    expect((executar(visitanteGuard) as UrlTree).toString()).toBe('/');
  });

  it('visitanteGuard deixa entrar no login quem não tem sessão', () => {
    expect(executar(visitanteGuard)).toBe(true);
  });
});
