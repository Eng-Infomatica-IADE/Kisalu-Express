import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { InatividadeService, LIMITE_INATIVIDADE_MS } from './inatividade.service';

describe('InatividadeService', () => {
  const auth = { autenticado: vi.fn(() => true), sair: vi.fn().mockResolvedValue(undefined) };
  let servico: InatividadeService;

  beforeEach(() => {
    vi.useFakeTimers();
    auth.sair.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: auth }] });
    servico = TestBed.inject(InatividadeService);
  });

  afterEach(() => {
    servico.parar();
    vi.useRealTimers();
  });

  it('termina a sessão após 30 minutos sem interação', () => {
    servico.iniciar();
    vi.advanceTimersByTime(LIMITE_INATIVIDADE_MS - 1);
    expect(auth.sair).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(auth.sair).toHaveBeenCalledWith('/login?inativo=1');
  });

  it('qualquer interação reinicia a contagem', () => {
    servico.iniciar();
    vi.advanceTimersByTime(LIMITE_INATIVIDADE_MS - 5000);
    document.dispatchEvent(new KeyboardEvent('keydown'));
    vi.advanceTimersByTime(LIMITE_INATIVIDADE_MS - 1000);
    expect(auth.sair).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(auth.sair).toHaveBeenCalledTimes(1);
  });

  it('parar() cancela a contagem', () => {
    servico.iniciar();
    servico.parar();
    vi.advanceTimersByTime(LIMITE_INATIVIDADE_MS * 2);
    expect(auth.sair).not.toHaveBeenCalled();
  });
});
