import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, envolver, providersHttp } from '../../testing/utilitarios';
import { CategoriasService } from './catalogo/categorias.service';
import { ReclamacoesService } from './reclamacoes/reclamacoes.service';
import { UtilizadoresService } from './utilizadores/utilizadores.service';
import { VerificacoesService } from './verificacoes/verificacoes.service';

describe('Serviços das features', () => {
  let mock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...providersHttp(), { provide: Router, useValue: { navigateByUrl: vi.fn() } }],
    });
    mock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => mock.verify());

  it('VerificacoesService.listar envia filtros e lê X-Total-Count', async () => {
    const p = firstValueFrom(
      TestBed.inject(VerificacoesService).listar({
        estado: 'pendente',
        q: '',
        ordem: 'asc',
        limit: 20,
        offset: 40,
      }),
    );
    const req = mock.expectOne((r) => r.url === `${API}/admin/verificacoes`);
    expect(req.request.params.get('estado')).toBe('pendente');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.get('offset')).toBe('40');
    expect(req.request.params.has('q')).toBe(false); // vazio não vai
    req.flush(envolver([{ id: 1 }, { id: 2 }]), { headers: { 'X-Total-Count': '42' } });
    const r = await p;
    expect(r.total).toBe(42);
    expect(r.itens).toHaveLength(2);
  });

  it('VerificacoesService.decidir envia aprovar/motivo', () => {
    const s = TestBed.inject(VerificacoesService);
    s.decidir(7, { aprovar: false, motivo_rejeicao: 'Ilegível.' }).subscribe();
    const req = mock.expectOne(`${API}/admin/verificacoes/7/decidir`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ aprovar: false, motivo_rejeicao: 'Ilegível.' });
    req.flush(envolver({ id: 7, estado: 'rejeitada' }));
  });

  it('VerificacoesService.imagem pede o binário', () => {
    TestBed.inject(VerificacoesService).imagem(7, 'selfie').subscribe();
    const req = mock.expectOne(`${API}/admin/verificacoes/7/selfie`);
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['x']));
  });

  it('ReclamacoesService.listar envia fora_do_prazo e tipo', () => {
    TestBed.inject(ReclamacoesService)
      .listar({ estado: undefined, tipo: 'atraso', fora_do_prazo: true, limit: 20, offset: 0 })
      .subscribe();
    const req = mock.expectOne((r) => r.url === `${API}/admin/reclamacoes`);
    expect(req.request.params.get('fora_do_prazo')).toBe('true');
    expect(req.request.params.get('tipo')).toBe('atraso');
    expect(req.request.params.has('estado')).toBe(false);
    req.flush(envolver([]), { headers: { 'X-Total-Count': '0' } });
  });

  it('ReclamacoesService.atualizar faz PATCH', () => {
    TestBed.inject(ReclamacoesService)
      .atualizar(3, { estado: 'resolvida', resolucao: 'Feito.' })
      .subscribe();
    const req = mock.expectOne(`${API}/admin/reclamacoes/3`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estado: 'resolvida', resolucao: 'Feito.' });
    req.flush(envolver({ id: 3, estado: 'resolvida' }));
  });

  it('UtilizadoresService.definirAtivo faz PATCH { ativo }', () => {
    TestBed.inject(UtilizadoresService).definirAtivo(9, false).subscribe();
    const req = mock.expectOne(`${API}/admin/utilizadores/9`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ ativo: false });
    req.flush(envolver({ id: 9, ativo: false }));
  });

  it('CategoriasService usa os endpoints de admin', () => {
    const s = TestBed.inject(CategoriasService);
    s.listar().subscribe();
    mock.expectOne({ method: 'GET', url: `${API}/admin/categorias` }).flush(envolver([]));
    s.apagar(5).subscribe();
    mock.expectOne({ method: 'DELETE', url: `${API}/admin/categorias/5` }).flush(envolver(null));
  });
});
