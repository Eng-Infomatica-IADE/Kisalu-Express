import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, corpoErro, envolver, providersHttp } from '../../../testing/utilitarios';
import { ErroApi, MENSAGEM_INESPERADA, MENSAGEM_SEM_REDE } from '../api/api.types';
import { AuthService } from '../auth/auth.service';
import { TokenStorage } from '../auth/token.storage';
import { pedidoParaApi } from '../auth/auth.interceptor';
import { criarErroApi, lerCorpoErro } from './erro.interceptor';

describe('Interceptors HTTP', () => {
  let http: HttpClient;
  let mock: HttpTestingController;
  let storage: TokenStorage;
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    sessionStorage.clear();
    router.navigateByUrl.mockClear();
    TestBed.configureTestingModule({
      providers: [...providersHttp(), { provide: Router, useValue: router }],
    });
    http = TestBed.inject(HttpClient);
    mock = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorage);
  });

  afterEach(() => mock.verify());

  describe('authInterceptor', () => {
    it('junta Authorization: Bearer aos pedidos para a API', () => {
      storage.guardar('tok-1');
      http.get(`${API}/admin/resumo`).subscribe();
      expect(mock.expectOne(`${API}/admin/resumo`).request.headers.get('Authorization')).toBe(
        'Bearer tok-1',
      );
    });

    it('não envia o token para outros domínios', () => {
      storage.guardar('tok-1');
      http.get('https://outro.exemplo.com/dados').subscribe();
      expect(
        mock.expectOne('https://outro.exemplo.com/dados').request.headers.has('Authorization'),
      ).toBe(false);
    });

    it('não substitui um Authorization que já exista', () => {
      storage.guardar('tok-1');
      http
        .get(`${API}/eu`, { headers: new HttpHeaders({ Authorization: 'Bearer outro' }) })
        .subscribe();
      expect(mock.expectOne(`${API}/eu`).request.headers.get('Authorization')).toBe('Bearer outro');
    });

    it('reconhece a API com apiUrl relativo e caminhos absolutos', () => {
      const origem = location.origin;
      expect(pedidoParaApi(`${origem}/api/admin/verificacoes/7/documento`, '/api')).toBe(true);
      expect(pedidoParaApi('/api/eu', '/api')).toBe(true);
      expect(pedidoParaApi(`${origem}/apix/outra`, '/api')).toBe(false);
      expect(pedidoParaApi('http://localhost:3000/api/eu', 'http://localhost:3000/api')).toBe(true);
      expect(
        pedidoParaApi('http://localhost:3000/uploads/a.jpg', 'http://localhost:3000/api'),
      ).toBe(false);
      expect(pedidoParaApi('https://evil.example/api/eu', '/api')).toBe(false);
    });

    it('sem token não junta cabeçalho', () => {
      http.get(`${API}/eu`).subscribe();
      expect(mock.expectOne(`${API}/eu`).request.headers.has('Authorization')).toBe(false);
    });
  });

  describe('respostaInterceptor', () => {
    it('devolve só o conteúdo de data', async () => {
      const p = firstValueFrom(http.get<{ a: number }>(`${API}/x`));
      mock.expectOne(`${API}/x`).flush(envolver({ a: 1 }));
      expect(await p).toEqual({ a: 1 });
    });

    it('mantém os cabeçalhos quando se pede a resposta completa', async () => {
      const p = firstValueFrom(http.get<number[]>(`${API}/lista`, { observe: 'response' }));
      mock
        .expectOne(`${API}/lista`)
        .flush(envolver([1, 2]), { headers: { 'X-Total-Count': '42' } });
      const r = await p;
      expect(r.body).toEqual([1, 2]);
      expect(r.headers.get('X-Total-Count')).toBe('42');
    });

    it('deixa passar blobs sem alteração', async () => {
      const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
      const p = firstValueFrom(http.get(`${API}/img`, { responseType: 'blob' }));
      mock.expectOne(`${API}/img`).flush(blob);
      expect(await p).toBe(blob);
    });
  });

  describe('erroInterceptor', () => {
    it('converte o erro num ErroApi com detail, codigo e detalhes', async () => {
      const p = firstValueFrom(http.post(`${API}/admin/verificacoes/1/decidir`, {}));
      mock
        .expectOne(`${API}/admin/verificacoes/1/decidir`)
        .flush(
          corpoErro(400, 'DADOS_INVALIDOS', 'Dados inválidos.', [
            { campo: 'motivo_rejeicao', mensagem: 'Obrigatório.' },
          ]),
          { status: 400, statusText: 'Bad Request' },
        );
      const e = (await p.catch((x: unknown) => x)) as ErroApi;
      expect(e).toBeInstanceOf(ErroApi);
      expect(e.status).toBe(400);
      expect(e.codigo).toBe('DADOS_INVALIDOS');
      expect(e.message).toBe('Dados inválidos.');
      expect(e.detalhes).toEqual([{ campo: 'motivo_rejeicao', mensagem: 'Obrigatório.' }]);
    });

    it('sem rede gera SEM_REDE', async () => {
      const p = firstValueFrom(http.get(`${API}/x`));
      mock.expectOne(`${API}/x`).error(new ProgressEvent('error'), { status: 0 });
      const e = (await p.catch((x: unknown) => x)) as ErroApi;
      expect(e.codigo).toBe('SEM_REDE');
      expect(e.message).toBe(MENSAGEM_SEM_REDE);
    });

    it('em 5xx mostra uma mensagem genérica', async () => {
      const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const p = firstValueFrom(http.get(`${API}/x`));
      mock.expectOne(`${API}/x`).flush(corpoErro(500, 'ERRO_INTERNO', 'stack...', 'TypeError: x'), {
        status: 500,
        statusText: 'Server Error',
      });
      const e = (await p.catch((x: unknown) => x)) as ErroApi;
      expect(e.message).toBe(MENSAGEM_INESPERADA);
      consola.mockRestore();
    });

    it('em 401 termina a sessão e vai para /login?expirou=1', async () => {
      storage.guardar('tok-1');
      const auth = TestBed.inject(AuthService);
      const p = firstValueFrom(http.get(`${API}/admin/resumo`));
      mock
        .expectOne(`${API}/admin/resumo`)
        .flush(corpoErro(401, 'NAO_AUTENTICADO', 'Sessão expirada.'), {
          status: 401,
          statusText: 'Unauthorized',
        });
      await p.catch(() => undefined);
      expect(storage.ler()).toBeNull();
      expect(auth.utilizador()).toBeNull();
      expect(router.navigateByUrl).toHaveBeenCalledWith('/login?expirou=1');
    });

    it('o 401 do login não termina a sessão nem redireciona', async () => {
      storage.guardar('tok-1');
      const p = firstValueFrom(http.post(`${API}/auth/admin/login`, {}));
      mock
        .expectOne(`${API}/auth/admin/login`)
        .flush(corpoErro(401, 'CREDENCIAIS_INVALIDAS', 'Credenciais inválidas.'), {
          status: 401,
          statusText: 'Unauthorized',
        });
      const e = (await p.catch((x: unknown) => x)) as ErroApi;
      expect(e.codigo).toBe('CREDENCIAIS_INVALIDAS');
      expect(storage.ler()).toBe('tok-1');
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('em 403 SEM_PERMISSAO numa leitura mostra "Sem acesso"', async () => {
      const p = firstValueFrom(http.get(`${API}/admin/resumo`));
      mock
        .expectOne(`${API}/admin/resumo`)
        .flush(corpoErro(403, 'SEM_PERMISSAO', 'Ação reservada a: admin.'), {
          status: 403,
          statusText: 'Forbidden',
        });
      await p.catch(() => undefined);
      expect(router.navigateByUrl).toHaveBeenCalledWith('/sem-acesso');
    });

    it('lê o corpo de erro dos pedidos blob', async () => {
      const p = firstValueFrom(
        http.get(`${API}/admin/verificacoes/7/documento`, { responseType: 'blob' }),
      );
      const corpo = new Blob(
        [JSON.stringify(corpoErro(404, 'NAO_ENCONTRADO', 'Imagem não encontrada.'))],
        {
          type: 'application/json',
        },
      );
      mock
        .expectOne(`${API}/admin/verificacoes/7/documento`)
        .flush(corpo, { status: 404, statusText: 'Not Found' });
      const e = (await p.catch((x: unknown) => x)) as ErroApi;
      expect(e.status).toBe(404);
      expect(e.codigo).toBe('NAO_ENCONTRADO');
      expect(e.message).toBe('Imagem não encontrada.');
    });
  });

  describe('funções auxiliares', () => {
    it('lerCorpoErro aguenta corpos que não são JSON', async () => {
      expect(await lerCorpoErro('<html>')).toBeNull();
      expect(await lerCorpoErro(null)).toBeNull();
      expect(await lerCorpoErro({ detail: 'x' })).toEqual({ detail: 'x' });
    });

    it('criarErroApi ignora detalhes mal formados', () => {
      const e = criarErroApi(new HttpErrorResponse({ status: 400 }), {
        detail: 'Inválido',
        data: {
          codigo: 'DADOS_INVALIDOS',
          detalhes: [{ campo: 1 }, { campo: 'nome', mensagem: 'Curto.' }],
        },
      });
      expect(e.detalhes).toEqual([{ campo: 'nome', mensagem: 'Curto.' }]);
    });
  });
});
