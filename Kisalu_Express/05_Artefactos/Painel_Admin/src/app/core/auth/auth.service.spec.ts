import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API, corpoErro, envolver, esperar, eu, providersHttp } from '../../../testing/utilitarios';
import { ErroApi } from '../api/api.types';
import { AuthService, descreverDispositivo } from './auth.service';
import { TokenStorage } from './token.storage';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let storage: TokenStorage;
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    sessionStorage.clear();
    router.navigateByUrl.mockClear();
    TestBed.configureTestingModule({
      providers: [...providersHttp(), { provide: Router, useValue: router }],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorage);
  });

  afterEach(() => http.verify());

  describe('entrar()', () => {
    it('em 200 guarda o token no sessionStorage e define o utilizador', async () => {
      const p = auth.entrar('  Admin@Exemplo.com ', 'segredo-muito-longo');
      const req = http.expectOne(`${API}/auth/admin/login`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.email).toBe('admin@exemplo.com');
      expect(req.request.body.senha).toBe('segredo-muito-longo');
      expect(req.request.body.dispositivo).toMatch(/^Painel admin \(/);
      req.flush(
        envolver({ token: 'tok-1', perfil_ativo: 'admin', expira_em_horas: 12, utilizador: eu() }),
      );
      await p;

      expect(sessionStorage.getItem(TokenStorage.CHAVE)).toBe('tok-1');
      expect(localStorage.getItem(TokenStorage.CHAVE)).toBeNull();
      expect(auth.autenticado()).toBe(true);
      expect(auth.utilizador()?.nome).toBe('Administrador Kisalu');
    });

    it('em 401 não guarda nada nem redireciona', async () => {
      const p = auth.entrar('admin@exemplo.com', 'errada');
      http
        .expectOne(`${API}/auth/admin/login`)
        .flush(corpoErro(401, 'CREDENCIAIS_INVALIDAS', 'Credenciais inválidas.'), {
          status: 401,
          statusText: 'Unauthorized',
        });
      const erro = await p.catch((e: unknown) => e);
      expect(erro).toBeInstanceOf(ErroApi);
      expect((erro as ErroApi).status).toBe(401);
      expect(storage.ler()).toBeNull();
      expect(auth.autenticado()).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('em 429 não guarda nada e propaga o detail', async () => {
      const p = auth.entrar('admin@exemplo.com', 'errada');
      http
        .expectOne(`${API}/auth/admin/login`)
        .flush(
          corpoErro(429, 'DEMASIADOS_PEDIDOS', 'Demasiadas tentativas. Tente daqui a 15 minutos.'),
          {
            status: 429,
            statusText: 'Too Many Requests',
          },
        );
      const erro = (await p.catch((e: unknown) => e)) as ErroApi;
      expect(erro.status).toBe(429);
      expect(erro.message).toBe('Demasiadas tentativas. Tente daqui a 15 minutos.');
      expect(storage.ler()).toBeNull();
    });
  });

  describe('restaurar()', () => {
    it('sem token guardado não faz pedidos', async () => {
      await auth.restaurar();
      http.expectNone(`${API}/eu`);
      expect(auth.autenticado()).toBe(false);
    });

    it('com token de admin válido restaura a sessão', async () => {
      storage.guardar('tok-1');
      const p = auth.restaurar();
      const req = http.expectOne(`${API}/eu`);
      expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
      req.flush(envolver(eu()));
      await p;
      expect(auth.autenticado()).toBe(true);
      expect(storage.ler()).toBe('tok-1');
    });

    it('limpa a sessão em 401', async () => {
      storage.guardar('tok-velho');
      const p = auth.restaurar();
      http.expectOne(`${API}/eu`).flush(corpoErro(401, 'NAO_AUTENTICADO', 'Sessão expirada.'), {
        status: 401,
        statusText: 'Unauthorized',
      });
      await p;
      expect(storage.ler()).toBeNull();
      expect(auth.autenticado()).toBe(false);
    });

    it('limpa a sessão quando tipo_perfil não é admin', async () => {
      storage.guardar('tok-cliente');
      const p = auth.restaurar();
      http
        .expectOne(`${API}/eu`)
        .flush(envolver(eu({ tipo_perfil: 'cliente', perfil_ativo: 'cliente' })));
      await p;
      expect(storage.ler()).toBeNull();
      expect(auth.utilizador()).toBeNull();
    });
  });

  describe('sair()', () => {
    it('revoga a sessão no servidor, limpa o token e vai para /login', async () => {
      storage.guardar('tok-1');
      auth.utilizador.set(eu());
      const p = auth.sair();
      const req = http.expectOne(`${API}/auth/sair`);
      expect(req.request.method).toBe('POST');
      req.flush(envolver(null));
      await p;
      expect(storage.ler()).toBeNull();
      expect(auth.autenticado()).toBe(false);
      expect(router.navigateByUrl).toHaveBeenCalledWith('/login', { replaceUrl: true });
    });

    it('limpa a sessão mesmo que o servidor falhe', async () => {
      storage.guardar('tok-1');
      const p = auth.sair();
      http.expectOne(`${API}/auth/sair`).error(new ProgressEvent('error'));
      await esperar();
      await p;
      expect(storage.ler()).toBeNull();
      expect(router.navigateByUrl).toHaveBeenCalled();
    });
  });

  it('descreve o browser sem expor o user agent completo', () => {
    expect(
      descreverDispositivo('Mozilla/5.0 (Macintosh) AppleWebKit Chrome/131.0 Safari/537'),
    ).toBe('Painel admin (Chrome)');
    expect(descreverDispositivo('Mozilla/5.0 Firefox/130.0')).toBe('Painel admin (Firefox)');
    expect(descreverDispositivo('Mozilla/5.0 Version/18 Safari/605')).toBe('Painel admin (Safari)');
    expect(descreverDispositivo('Mozilla/5.0 Chrome/131 Edg/131')).toBe('Painel admin (Edge)');
  });
});
