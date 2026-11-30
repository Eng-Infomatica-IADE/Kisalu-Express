import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { API, corpoErro, envolver, esperar, eu, providersHttp } from '../../testing/utilitarios';
import { ErroApi } from '../core/api/api.types';
import { AuthService } from '../core/auth/auth.service';
import { ImagemPrivadaComponent } from '../shared/components/imagem-privada.component';
import { ComprovativoJSON, PedidoJSON, Resumo, UtilizadorFicha } from '../shared/models';
import InicioPage from './inicio/inicio.page';
import LoginPage from './login/login.page';
import PedidoDetalhePage, { linhaTempo, rotuloCategoria } from './pedidos/pedido-detalhe.page';
import UtilizadorDetalhePage from './utilizadores/utilizador-detalhe.page';
import { DecidirVerificacaoDialog } from './verificacoes/decidir-verificacao.dialog';

function escrever(el: HTMLElement, seletor: string, valor: string) {
  const input = el.querySelector(seletor) as HTMLInputElement | HTMLTextAreaElement;
  input.value = valor;
  input.dispatchEvent(new Event('input'));
}

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let el: HTMLElement;
  const auth = { entrar: vi.fn(), autenticado: () => false, utilizador: () => null };

  beforeEach(async () => {
    auth.entrar.mockReset();
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    fixture = TestBed.createComponent(LoginPage);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  const submeter = async () => {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await esperar();
    await fixture.whenStable();
  };

  it('tem email com autocomplete=username e senha com current-password', () => {
    expect(el.querySelector('input[type=email]')?.getAttribute('autocomplete')).toBe('username');
    expect(el.querySelector('input[formcontrolname=senha]')?.getAttribute('autocomplete')).toBe(
      'current-password',
    );
    expect(el.querySelector('input[formcontrolname=senha]')?.getAttribute('type')).toBe('password');
  });

  it('não envia com email inválido', async () => {
    escrever(el, 'input[type=email]', 'não-é-email');
    escrever(el, 'input[formcontrolname=senha]', 'x');
    await submeter();
    expect(auth.entrar).not.toHaveBeenCalled();
  });

  it('em 401 mostra "Email ou senha errados." e limpa só a senha', async () => {
    auth.entrar.mockRejectedValue(
      new ErroApi(401, 'CREDENCIAIS_INVALIDAS', 'Credenciais inválidas.'),
    );
    escrever(el, 'input[type=email]', 'admin@exemplo.com');
    escrever(el, 'input[formcontrolname=senha]', 'errada');
    await submeter();
    expect(auth.entrar).toHaveBeenCalledWith('admin@exemplo.com', 'errada');
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Email ou senha errados.');
    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe(
      'admin@exemplo.com',
    );
    expect((el.querySelector('input[formcontrolname=senha]') as HTMLInputElement).value).toBe('');
  });

  it('em 429 mostra o detail e desativa o botão Entrar', async () => {
    auth.entrar.mockRejectedValue(
      new ErroApi(429, 'DEMASIADOS_PEDIDOS', 'Demasiadas tentativas. Tente mais tarde.'),
    );
    escrever(el, 'input[type=email]', 'admin@exemplo.com');
    escrever(el, 'input[formcontrolname=senha]', 'errada');
    await submeter();
    expect(el.querySelector('[role=alert]')?.textContent).toContain(
      'Demasiadas tentativas. Tente mais tarde.',
    );
    expect((el.querySelector('button[type=submit]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('em sucesso navega para o Início', async () => {
    auth.entrar.mockResolvedValue(undefined);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    escrever(el, 'input[type=email]', 'admin@exemplo.com');
    escrever(el, 'input[formcontrolname=senha]', 'certa');
    await submeter();
    expect(nav).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('com ?expirou=1 avisa que a sessão terminou', async () => {
    fixture.componentRef.setInput('expirou', '1');
    await fixture.whenStable();
    expect(el.textContent).toContain('A sua sessão terminou. Entre de novo.');
  });

  it('mostra e esconde a senha', async () => {
    const botao = el.querySelector('button[aria-label="Mostrar senha"]') as HTMLButtonElement;
    botao.click();
    await fixture.whenStable();
    expect(el.querySelector('input[formcontrolname=senha]')?.getAttribute('type')).toBe('text');
  });
});

describe('DecidirVerificacaoDialog', () => {
  let fixture: ComponentFixture<DecidirVerificacaoDialog>;
  let el: HTMLElement;
  let mock: HttpTestingController;
  const ref = { close: vi.fn() };

  beforeEach(async () => {
    ref.close.mockReset();
    TestBed.configureTestingModule({
      imports: [DecidirVerificacaoDialog],
      providers: [
        ...providersHttp(),
        provideRouter([]),
        { provide: MAT_DIALOG_DATA, useValue: { id: 7, nome: 'Joaquim Manuel' } },
        { provide: MatDialogRef, useValue: ref },
      ],
    });
    mock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DecidirVerificacaoDialog);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => mock.verify());

  const submeter = async () => {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('avisa que o profissional recebe o motivo', () => {
    expect(el.textContent).toContain('O profissional recebe este motivo numa notificação.');
  });

  it('rejeitar sem motivo mostra erro e não chama a API', async () => {
    await submeter();
    mock.expectNone(`${API}/admin/verificacoes/7/decidir`);
    expect(el.querySelector('mat-error')?.textContent).toContain('Campo obrigatório.');
  });

  it('as sugestões preenchem o motivo', async () => {
    (el.querySelector('.k-pilula') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toBe(
      'A fotografia do documento está ilegível.',
    );
  });

  it('rejeita com motivo e fecha o diálogo', async () => {
    escrever(el, 'textarea', '  O documento está fora da validade.  ');
    await submeter();
    const req = mock.expectOne(`${API}/admin/verificacoes/7/decidir`);
    expect(req.request.body).toEqual({
      aprovar: false,
      motivo_rejeicao: 'O documento está fora da validade.',
    });
    req.flush(envolver({ id: 7, estado: 'rejeitada' }));
    expect(ref.close).toHaveBeenCalledWith({ estado: 'rejeitada' });
  });

  it('em 400 mostra a mensagem da API por baixo do campo', async () => {
    escrever(el, 'textarea', 'x');
    await submeter();
    mock
      .expectOne(`${API}/admin/verificacoes/7/decidir`)
      .flush(
        corpoErro(400, 'DADOS_INVALIDOS', 'Dados inválidos.', [
          { campo: 'motivo_rejeicao', mensagem: 'Motivo demasiado curto.' },
        ]),
        {
          status: 400,
          statusText: 'Bad Request',
        },
      );
    await esperar();
    await fixture.whenStable();
    expect(el.querySelector('mat-error')?.textContent).toContain('Motivo demasiado curto.');
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('em 409 fecha com o conflito (outro admin já decidiu)', async () => {
    escrever(el, 'textarea', 'Ilegível.');
    await submeter();
    mock
      .expectOne(`${API}/admin/verificacoes/7/decidir`)
      .flush(corpoErro(409, 'CONFLITO', 'Esta verificação já foi decidida.'), {
        status: 409,
        statusText: 'Conflict',
      });
    await esperar();
    expect(ref.close).toHaveBeenCalledWith({ conflito: 'Esta verificação já foi decidida.' });
  });
});

describe('ImagemPrivadaComponent', () => {
  let mock: HttpTestingController;
  const criar = vi.fn(() => 'blob:http://localhost/img-1');
  const revogar = vi.fn();

  beforeEach(() => {
    criar.mockClear();
    revogar.mockClear();
    URL.createObjectURL = criar;
    URL.revokeObjectURL = revogar;
    TestBed.configureTestingModule({
      imports: [ImagemPrivadaComponent],
      providers: [...providersHttp(), { provide: Router, useValue: { navigateByUrl: vi.fn() } }],
    });
    mock = TestBed.inject(HttpTestingController);
  });

  it('pede a imagem com o token, mostra-a por blob: e revoga o URL ao sair', async () => {
    sessionStorage.setItem('kisalu.admin.token', 'tok-1');
    const fixture = TestBed.createComponent(ImagemPrivadaComponent);
    fixture.componentRef.setInput('caminho', '/api/admin/verificacoes/7/documento');
    fixture.componentRef.setInput('alt', 'Documento de identidade de Joaquim Manuel');
    await fixture.whenStable();

    const req = mock.expectOne('http://api.test/api/admin/verificacoes/7/documento');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
    req.flush(new Blob(['jpeg'], { type: 'image/jpeg' }));
    await fixture.whenStable();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('blob:http://localhost/img-1');
    expect(img.alt).toBe('Documento de identidade de Joaquim Manuel');

    fixture.destroy();
    expect(revogar).toHaveBeenCalledWith('blob:http://localhost/img-1');
    sessionStorage.clear();
  });

  it('em 404 diz que a imagem não está disponível', async () => {
    const fixture = TestBed.createComponent(ImagemPrivadaComponent);
    fixture.componentRef.setInput('caminho', '/api/admin/reclamacoes/3/foto');
    await fixture.whenStable();
    mock
      .expectOne('http://api.test/api/admin/reclamacoes/3/foto')
      .flush(new Blob([JSON.stringify(corpoErro(404, 'NAO_ENCONTRADO', 'x'))]), {
        status: 404,
        statusText: 'Not Found',
      });
    await esperar();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Imagem não disponível.');
    expect(criar).not.toHaveBeenCalled();
  });
});

const RESUMO: Resumo = {
  verificacoes: {
    pendentes: 5,
    mais_antiga_em: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
  reclamacoes: { abertas: 4, em_analise: 2, fora_do_prazo: 3, prazo_horas: 48 },
  contas: { clientes: 1200, profissionais: 340, admins: 2, desativadas: 7, novas_7_dias: 25 },
  profissionais: { verificados: 210, disponiveis: 95 },
  pedidos: {
    a_aguardar_propostas: 12,
    em_curso: 30,
    concluidos_30_dias: 150,
    cancelados_30_dias: 9,
  },
  servicos_mes: { confirmados: 88, valor_total: 1250000 },
};

describe('InicioPage', () => {
  it('mostra os números de /admin/resumo e liga às listas filtradas', async () => {
    TestBed.configureTestingModule({
      imports: [InicioPage],
      providers: [...providersHttp(), provideRouter([])],
    });
    const mock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(InicioPage);
    await fixture.whenStable();
    mock.expectOne(`${API}/admin/resumo`).flush(envolver(RESUMO));
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(
      el.querySelector('[data-testid=kpi-verificacoes] .k-kpi__valor')?.textContent?.trim(),
    ).toBe('5');
    expect(el.querySelector('[data-testid=kpi-verificacoes]')?.textContent).toContain('há 2 dias');
    const prazo = el.querySelector('[data-testid=kpi-fora-prazo]') as HTMLAnchorElement;
    expect(prazo.querySelector('.k-kpi__valor')?.textContent?.trim()).toBe('3');
    expect(prazo.classList).toContain('k-kpi--alerta');
    expect(prazo.getAttribute('href')).toContain('fora_do_prazo=true');
    expect(el.querySelector('[data-testid=kpi-servicos]')?.textContent).toContain('1 250 000 Kz');
    expect(el.textContent).toContain('1 542'); // total de contas
  });
});

describe('UtilizadorDetalhePage', () => {
  const ficha = (p: Partial<UtilizadorFicha> = {}): UtilizadorFicha => ({
    id: 20,
    nome: 'Maria Silva',
    email: 'maria@exemplo.com',
    telemovel: '+244923000001',
    foto_url: null,
    tipo_perfil: 'cliente',
    ativo: true,
    criado_em: '2026-02-01T10:00:00.000Z',
    ultimo_acesso_em: null,
    profissional: null,
    atividade: {
      pedidos_como_cliente: 3,
      servicos_como_profissional: 0,
      reclamacoes_feitas: 1,
      reclamacoes_recebidas: 0,
      sessoes_ativas: 2,
    },
    ultima_verificacao: null,
    ...p,
  });

  async function abrir(f: UtilizadorFicha) {
    TestBed.configureTestingModule({
      imports: [UtilizadorDetalhePage],
      providers: [...providersHttp(), provideRouter([])],
    });
    TestBed.inject(AuthService).utilizador.set(eu({ id: 4 }));
    const mock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(UtilizadorDetalhePage);
    fixture.componentRef.setInput('id', f.id);
    await fixture.whenStable();
    mock.expectOne(`${API}/admin/utilizadores/${f.id}`).flush(envolver(f));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra Desativar conta para um cliente ativo', async () => {
    const el = await abrir(ficha());
    expect(el.textContent).toContain('Desativar conta');
    expect(el.querySelector('[data-testid=sessoes-ativas]')?.textContent).toContain('2');
  });

  it('esconde a ação para contas admin', async () => {
    const el = await abrir(ficha({ id: 30, tipo_perfil: 'admin' }));
    expect(el.textContent).not.toContain('Desativar conta');
  });

  it('esconde a ação para a própria conta', async () => {
    const el = await abrir(ficha({ id: 4 }));
    expect(el.textContent).not.toContain('Desativar conta');
  });

  it('mostra Reativar conta para uma conta desativada', async () => {
    const el = await abrir(ficha({ ativo: false }));
    expect(el.textContent).toContain('Reativar conta');
  });
});

describe('PedidoDetalhePage (CONTRATO-APP.md)', () => {
  const prof = {
    id: 31,
    nome: 'Joaquim Manuel',
    foto_url: null,
    categoria: 'Canalizador',
    categoria_chave: 'canalizador',
    zona: 'Talatona, Luanda',
    distancia_km: 1.2,
    rating: 4.8,
    num_avaliacoes: 126,
    servicos_confirmados: 126,
    anos_experiencia: 6,
    verificado: true,
    mao_de_obra_desde: 8000,
  };
  const pedido: PedidoJSON = {
    id: 1,
    titulo: 'Fuga de água',
    descricao: 'Cano a pingar.',
    categoria_chave: 'canalizador',
    estado: 'a_caminho',
    criado_em: '2026-11-20T10:00:00Z',
    data_pretendida: null,
    zona: 'Talatona',
    num_fotos: 1,
    profissional: prof,
    valor_acordado: 12500,
    proposta_aceite_id: 1,
    avaliado: false,
    pode_reclamar: true,
    propostas: [
      {
        id: 1,
        estado: 'aceite',
        valor_total: 12500,
        componentes: { mao_de_obra: 8000, material: 3500, deslocacao: 1000 },
        material_detalhe: 'sifão e vedante',
        tempo_chegada_min: 40,
        na_hora_pedida: false,
        chegada_prevista: null,
        profissional: prof,
      },
    ],
    contacto_cliente: {
      nome: 'Maria Kiala',
      telemovel: '+244923000000',
      morada: 'Rua 21, Casa 14',
      ponto_referencia: 'Perto da cantina do Sr. Zé',
      zona: 'Talatona',
      municipio: 'Talatona',
      provincia: 'Luanda',
    },
  };
  const comprovativo: ComprovativoJSON = {
    numero_comprovativo: 'KX-2026-000001',
    pedido_id: 1,
    titulo: 'Fuga de água',
    cliente: 'Maria Kiala',
    cliente_curto: 'Maria K.',
    profissional: prof,
    valor_kz: 12500,
    metodo_pagamento: 'dinheiro',
    metodo_confirmacao: 'qr',
    confirmado_em: '2026-11-21T10:00:00Z',
  };

  async function abrir(responder: (mock: HttpTestingController) => void) {
    TestBed.configureTestingModule({
      imports: [PedidoDetalhePage],
      providers: [...providersHttp(), provideRouter([])],
    });
    const mock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PedidoDetalhePage);
    fixture.componentRef.setInput('id', 1);
    await fixture.whenStable();
    responder(mock);
    await esperar();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra o pedido, o contacto do cliente, as propostas e o comprovativo', async () => {
    const el = await abrir((mock) => {
      mock.expectOne(`${API}/pedidos/1`).flush(envolver(pedido));
      mock.expectOne(`${API}/pedidos/1/comprovativo`).flush(envolver(comprovativo));
    });
    const texto = el.textContent ?? '';
    expect(texto).toContain('Pedido #1 · Canalizador');
    expect(texto).toContain('A caminho');
    expect(texto).toContain('Perto da cantina do Sr. Zé');
    expect(texto).toContain('Talatona, Luanda');
    expect(texto).toContain('sifão e vedante');
    expect(texto).toContain('KX-2026-000001');
    expect(texto).toContain('Dinheiro');
    expect(texto).toContain('Código QR');
    expect(texto).toContain('O mais cedo possível');
  });

  it('diz que não há comprovativo quando a API responde 404', async () => {
    const el = await abrir((mock) => {
      mock.expectOne(`${API}/pedidos/1`).flush(envolver({ ...pedido, propostas: [] }));
      mock
        .expectOne(`${API}/pedidos/1/comprovativo`)
        .flush(corpoErro(404, 'NAO_ENCONTRADO', 'Sem comprovativo.'), {
          status: 404,
          statusText: 'Not Found',
        });
    });
    expect(el.textContent).toContain('Sem comprovativo: o serviço ainda não foi confirmado.');
    expect(el.querySelector('.k-propostas')).toBeNull();
  });

  it('rotuloCategoria e linhaTempo aguentam variações', () => {
    expect(rotuloCategoria('ar_cond')).toBe('Ar cond');
    expect(rotuloCategoria(null)).toBe('Sem categoria');
    expect(
      linhaTempo([
        { estado_novo: 'aceite', criado_em: '2026-11-20T10:00:00Z' },
        { estado: 'em_curso', em: '2026-11-20T11:00:00Z' },
        { estado: 'x' },
      ]),
    ).toEqual([
      { estado: 'aceite', em: '2026-11-20T10:00:00Z' },
      { estado: 'em_curso', em: '2026-11-20T11:00:00Z' },
    ]);
    expect(linhaTempo(null)).toEqual([]);
  });
});
