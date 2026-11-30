import { PerguntaAdmin, CategoriaAdmin } from '../shared/models';
import { agruparPorTema } from './ajuda/perguntas.page';
import { criarFormularioPergunta } from './ajuda/pergunta-form.dialog';
import { criarFormularioCategoria } from './catalogo/categoria-form.dialog';
import { alteracoesDeOrdem } from './catalogo/categorias.page';
import { alteracoesConta, criarFormularioConta } from './conta/conta.page';
import {
  MAX_RESOLUCAO,
  criarFormularioReclamacao,
} from './reclamacoes/atualizar-reclamacao.dialog';
import { nivelPrazo } from './reclamacoes/prazo';
import { MAX_MOTIVO, criarFormularioRejeicao } from './verificacoes/decidir-verificacao.dialog';
import { eu } from '../../testing/utilitarios';

describe('Rejeitar verificação', () => {
  it('rejeitar sem motivo é inválido', () => {
    const f = criarFormularioRejeicao();
    expect(f.valid).toBe(false);
    f.controls.motivo_rejeicao.setValue('    ');
    expect(f.valid).toBe(false);
  });

  it('aceita até 255 caracteres e recusa mais', () => {
    const f = criarFormularioRejeicao();
    f.controls.motivo_rejeicao.setValue('a'.repeat(MAX_MOTIVO));
    expect(f.valid).toBe(true);
    f.controls.motivo_rejeicao.setValue('a'.repeat(MAX_MOTIVO + 1));
    expect(f.controls.motivo_rejeicao.hasError('maxlength')).toBe(true);
  });
});

describe('Atualizar reclamação', () => {
  it('resolver sem resolução é inválido', () => {
    const f = criarFormularioReclamacao('resolvida');
    expect(f.valid).toBe(false);
    expect(f.controls.resolucao.hasError('required')).toBe(true);
  });

  it('rejeitar sem resolução é inválido', () => {
    const f = criarFormularioReclamacao('rejeitada', '   ');
    expect(f.valid).toBe(false);
  });

  it('pôr em análise não obriga a resolução', () => {
    expect(criarFormularioReclamacao('em_analise').valid).toBe(true);
  });

  it('a regra acompanha a mudança de estado', () => {
    const f = criarFormularioReclamacao('em_analise');
    expect(f.valid).toBe(true);
    f.controls.estado.setValue('resolvida');
    expect(f.valid).toBe(false);
    f.controls.resolucao.setValue('Reembolsámos 2 500 Kz ao cliente.');
    expect(f.valid).toBe(true);
  });

  it('limita a resolução a 500 caracteres', () => {
    const f = criarFormularioReclamacao('resolvida', 'a'.repeat(MAX_RESOLUCAO + 1));
    expect(f.controls.resolucao.hasError('maxlength')).toBe(true);
  });
});

describe('Prazo das reclamações', () => {
  const agora = new Date('2026-11-26T12:00:00Z').getTime();
  const horasAtras = (h: number) => new Date(agora - h * 3_600_000).toISOString();

  it('fora do prazo (calculado pela API) fica a vermelho', () => {
    expect(
      nivelPrazo({ fora_do_prazo: true, estado: 'aberta', criado_em: horasAtras(50) }, agora),
    ).toBe('vermelho');
  });
  it('aberta há mais de 24 h fica a âmbar', () => {
    expect(
      nivelPrazo({ fora_do_prazo: false, estado: 'aberta', criado_em: horasAtras(30) }, agora),
    ).toBe('ambar');
  });
  it('recente ou já tratada não tem destaque', () => {
    expect(
      nivelPrazo({ fora_do_prazo: false, estado: 'aberta', criado_em: horasAtras(2) }, agora),
    ).toBeNull();
    expect(
      nivelPrazo({ fora_do_prazo: false, estado: 'em_analise', criado_em: horasAtras(30) }, agora),
    ).toBeNull();
  });
});

describe('Categoria', () => {
  it('valida a chave ^[a-z0-9_]{2,30}$', () => {
    const f = criarFormularioCategoria();
    const chave = f.controls.chave;
    chave.setValue('canalizador');
    expect(chave.valid).toBe(true);
    chave.setValue('ar_condicionado_2');
    expect(chave.valid).toBe(true);
    for (const m of ['A', 'Canalizador', 'com espaço', 'x', 'á', 'a'.repeat(31)]) {
      chave.setValue(m);
      expect(chave.valid, m).toBe(false);
    }
  });

  it('valida nome, plural, ícone e ordem', () => {
    const f = criarFormularioCategoria({
      chave: 'pintor',
      nome: 'Pintor',
      plural: 'pintores',
      icone: 'brush',
      ordem: 3,
    });
    expect(f.valid).toBe(true);
    f.controls.nome.setValue('P');
    expect(f.controls.nome.hasError('minlength')).toBe(true);
    f.controls.ordem.setValue(70000);
    expect(f.controls.ordem.valid).toBe(false);
  });

  it('ao reordenar só grava as categorias que mudaram', () => {
    const c = (id: number, ordem: number) => ({ id, ordem }) as CategoriaAdmin;
    // lista depois de arrastar o id 3 para o topo
    expect(alteracoesDeOrdem([c(3, 2), c(1, 0), c(2, 1), c(4, 3)])).toEqual([
      { id: 3, ordem: 0 },
      { id: 1, ordem: 1 },
      { id: 2, ordem: 2 },
    ]);
  });
});

describe('Perguntas frequentes', () => {
  const p = (id: number, tema: string, ordem: number, pergunta = 'Como pago?'): PerguntaAdmin => ({
    id,
    tema,
    ordem,
    pergunta,
    resposta: 'Resposta',
    ativa: true,
  });

  it('agrupa por tema e ordena', () => {
    const g = agruparPorTema([p(1, 'QR Code', 2), p(2, 'Pagamentos', 0), p(3, 'QR Code', 1)]);
    expect(g.map((x) => x.tema)).toEqual(['Pagamentos', 'QR Code']);
    expect(g[1].perguntas.map((x) => x.id)).toEqual([3, 1]);
  });

  it('filtra pelo texto', () => {
    const g = agruparPorTema(
      [p(1, 'QR Code', 0, 'Como leio o código?'), p(2, 'Pagamentos', 0)],
      'código',
    );
    expect(g).toHaveLength(1);
    expect(g[0].tema).toBe('QR Code');
  });

  it('valida tamanhos de tema, pergunta e resposta', () => {
    const f = criarFormularioPergunta();
    f.setValue({ tema: 'Q', pergunta: 'Oi?', resposta: 'x', ordem: 0, ativa: true });
    expect(f.controls.tema.hasError('minlength')).toBe(true);
    expect(f.controls.pergunta.hasError('minlength')).toBe(true);
    expect(f.controls.resposta.hasError('minlength')).toBe(true);
    f.setValue({
      tema: 'QR Code',
      pergunta: 'Como funciona?',
      resposta: 'Assim.',
      ordem: 0,
      ativa: true,
    });
    expect(f.valid).toBe(true);
  });
});

describe('Conta', () => {
  it('só envia os campos alterados, normalizados', () => {
    const atual = eu({ nome: 'Admin', email: 'admin@exemplo.com', telemovel: '+244923000099' });
    expect(
      alteracoesConta(atual, {
        nome: ' Admin ',
        email: 'ADMIN@exemplo.com',
        telemovel: '923 000 099',
      }),
    ).toEqual({});
    expect(
      alteracoesConta(atual, {
        nome: 'Novo Nome',
        email: 'novo@exemplo.com',
        telemovel: '00244 912 345 678',
      }),
    ).toEqual({ nome: 'Novo Nome', email: 'novo@exemplo.com', telemovel: '+244912345678' });
  });

  it('valida nome 2–100, email e telemóvel angolano', () => {
    const f = criarFormularioConta(eu());
    expect(f.valid).toBe(true);
    f.controls.nome.setValue('A');
    f.controls.email.setValue('não-é-email');
    f.controls.telemovel.setValue('12345');
    expect(f.controls.nome.valid).toBe(false);
    expect(f.controls.email.valid).toBe(false);
    expect(f.controls.telemovel.valid).toBe(false);
  });
});
