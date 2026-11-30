import { Page, Route } from '@playwright/test';

/**
 * API Kisalu simulada para os testes E2E (secção 17.3 do guia): mesmas rotas e o mesmo formato
 * `{ title, status, detail, instance, data }`, com estado em memória por teste.
 */

export const ADMIN = { email: 'admin@exemplo.com', senha: 'senha-de-teste-123' };
export const CLIENTE = { email: 'maria@exemplo.com', senha: 'senha-da-maria-123' };

// PNG 1×1 laranja
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const agora = Date.now();
const horasAtras = (h: number) => new Date(agora - h * 3_600_000).toISOString();

/** ProfissionalResumo (CONTRATO-APP.md, secção 1) */
const PROFISSIONAL_RESUMO = {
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

export function criarEstado() {
  return {
    sessoes: new Set<string>(),
    tentativasErradas: 0,
    proximoId: 1000,
    eu: {
      id: 4,
      nome: 'Administrador Kisalu',
      telemovel: '+244923000099',
      email: ADMIN.email,
      foto_url: null,
      tipo_perfil: 'admin',
      perfil_ativo: 'admin',
      zona: null,
      tem_novidades: false,
      moradas_guardadas: 0,
      favoritos: 0,
      criado_em: '2026-01-10T10:00:00.000Z',
      profissional: null,
    },
    verificacoes: [
      {
        id: 7,
        profissional_id: 31,
        nome: 'Joaquim Manuel',
        telemovel: '+244923111222',
        email: 'joaquim@exemplo.com',
        tipo_documento: 'bilhete_identidade',
        numero_documento: '004512345LA041',
        documento_url: '/api/admin/verificacoes/7/documento',
        selfie_url: '/api/admin/verificacoes/7/selfie',
        simulada: false,
        estado: 'pendente',
        motivo_rejeicao: null as string | null,
        submetido_em: horasAtras(50),
        revisto_em: null as string | null,
        revisto_por: null as number | null,
        revisto_por_nome: null as string | null,
      },
      {
        id: 8,
        profissional_id: 32,
        nome: 'Rui Santos',
        telemovel: '+244923333444',
        email: null,
        tipo_documento: 'passaporte',
        numero_documento: 'N1234567',
        documento_url: null,
        selfie_url: null,
        simulada: true,
        estado: 'pendente',
        motivo_rejeicao: null as string | null,
        submetido_em: horasAtras(5),
        revisto_em: null as string | null,
        revisto_por: null as number | null,
        revisto_por_nome: null as string | null,
      },
    ],
    reclamacoes: [
      {
        id: 3,
        pedido_id: 55,
        autor_id: 20,
        autor: 'Maria Silva',
        titulo: 'Fuga de água na cozinha',
        tipo: 'trabalho_mal_feito',
        descricao: 'O cano voltou a pingar no dia seguinte. <b>não é html</b>',
        foto_url: '/api/admin/reclamacoes/3/foto',
        estado: 'aberta',
        resolucao: null as string | null,
        criado_em: horasAtras(60),
        resolvida_em: null as string | null,
        valor_acordado: 12500,
        numero_comprovativo: 'KX-2026-0055',
        fora_do_prazo: true,
        revisto_por: null as number | null,
        revisto_por_nome: null as string | null,
      },
      {
        id: 4,
        pedido_id: 56,
        autor_id: 21,
        autor: 'Carlos Dias',
        titulo: 'Tomada sem luz',
        tipo: 'atraso',
        descricao: 'Chegou duas horas atrasado.',
        foto_url: null,
        estado: 'aberta',
        resolucao: null as string | null,
        criado_em: horasAtras(3),
        resolvida_em: null as string | null,
        valor_acordado: null,
        numero_comprovativo: null,
        fora_do_prazo: false,
        revisto_por: null as number | null,
        revisto_por_nome: null as string | null,
      },
    ],
    utilizadores: [
      {
        id: 20,
        nome: 'Maria Silva',
        email: CLIENTE.email,
        telemovel: '+244923000001',
        foto_url: null,
        tipo_perfil: 'cliente',
        ativo: true,
        criado_em: '2026-03-01T10:00:00.000Z',
        ultimo_acesso_em: horasAtras(4),
        profissional: null,
        atividade: {
          pedidos_como_cliente: 3,
          servicos_como_profissional: 0,
          reclamacoes_feitas: 1,
          reclamacoes_recebidas: 0,
          sessoes_ativas: 2,
        },
        ultima_verificacao: null,
      },
      {
        id: 31,
        nome: 'Joaquim Manuel',
        email: 'joaquim@exemplo.com',
        telemovel: '+244923111222',
        foto_url: null,
        tipo_perfil: 'profissional',
        ativo: true,
        criado_em: '2026-02-01T10:00:00.000Z',
        ultimo_acesso_em: horasAtras(1),
        profissional: {
          verificado: false,
          disponivel: true,
          media_avaliacao: 4.8,
          total_avaliacoes: 126,
          total_servicos: 126,
          zona: 'Talatona',
        },
        atividade: {
          pedidos_como_cliente: 0,
          servicos_como_profissional: 126,
          reclamacoes_feitas: 0,
          reclamacoes_recebidas: 1,
          sessoes_ativas: 1,
        },
        ultima_verificacao: {
          id: 7,
          estado: 'pendente',
          submetido_em: horasAtras(50),
          revisto_em: null,
        },
      },
      {
        id: 4,
        nome: 'Administrador Kisalu',
        email: ADMIN.email,
        telemovel: '+244923000099',
        foto_url: null,
        tipo_perfil: 'admin',
        ativo: true,
        criado_em: '2026-01-10T10:00:00.000Z',
        ultimo_acesso_em: horasAtras(0),
        profissional: null,
        atividade: {
          pedidos_como_cliente: 0,
          servicos_como_profissional: 0,
          reclamacoes_feitas: 0,
          reclamacoes_recebidas: 0,
          sessoes_ativas: 1,
        },
        ultima_verificacao: null,
      },
    ],
    categorias: [
      {
        id: 1,
        chave: 'eletricista',
        nome: 'Eletricista',
        plural: 'eletricistas',
        icone: 'bolt',
        ordem: 0,
        em_destaque: true,
        ativa: true,
        profissionais: 40,
        pedidos: 120,
      },
      {
        id: 2,
        chave: 'canalizador',
        nome: 'Canalizador',
        plural: 'canalizadores',
        icone: 'water_drop',
        ordem: 1,
        em_destaque: true,
        ativa: true,
        profissionais: 35,
        pedidos: 98,
      },
    ],
    perguntas: [
      {
        id: 1,
        tema: 'QR Code',
        pergunta: 'Para que serve o código QR?',
        resposta: 'Confirma que o serviço foi feito.',
        ordem: 0,
        ativa: true,
      },
    ],
  };
}

export type Estado = ReturnType<typeof criarEstado>;

function responder(
  route: Route,
  data: unknown,
  status = 200,
  detail = 'Pedido processado com sucesso.',
  headers: Record<string, string> = {},
) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({
      title: status < 400 ? 'Sucesso' : 'Erro',
      status,
      detail,
      instance: new URL(route.request().url()).pathname,
      data,
    }),
  });
}

const erro = (route: Route, status: number, codigo: string, detail: string, detalhes?: unknown) =>
  responder(route, { codigo, ...(detalhes ? { detalhes } : {}) }, status, detail);

function paginar<T>(route: Route, lista: T[], params: URLSearchParams) {
  const limit = Number(params.get('limit') ?? 20);
  const offset = Number(params.get('offset') ?? 0);
  return responder(route, lista.slice(offset, offset + limit), 200, 'OK', {
    'X-Total-Count': String(lista.length),
  });
}

function resumo(e: Estado) {
  const pend = e.verificacoes.filter((v) => v.estado === 'pendente');
  const contas = e.utilizadores;
  return {
    verificacoes: {
      pendentes: pend.length,
      mais_antiga_em: pend.map((v) => v.submetido_em).sort()[0] ?? null,
    },
    reclamacoes: {
      abertas: e.reclamacoes.filter((r) => r.estado === 'aberta').length,
      em_analise: e.reclamacoes.filter((r) => r.estado === 'em_analise').length,
      fora_do_prazo: e.reclamacoes.filter((r) => r.estado === 'aberta' && r.fora_do_prazo).length,
      prazo_horas: 48,
    },
    contas: {
      clientes: contas.filter((u) => u.tipo_perfil === 'cliente').length,
      profissionais: contas.filter((u) => u.tipo_perfil === 'profissional').length,
      admins: contas.filter((u) => u.tipo_perfil === 'admin').length,
      desativadas: contas.filter((u) => !u.ativo).length,
      novas_7_dias: 1,
    },
    profissionais: { verificados: 0, disponiveis: 1 },
    pedidos: {
      a_aguardar_propostas: 4,
      em_curso: 9,
      concluidos_30_dias: 27,
      cancelados_30_dias: 2,
    },
    servicos_mes: { confirmados: 18, valor_total: 245000 },
  };
}

/** Liga a API simulada à página. Devolve o estado, para os testes o poderem inspecionar. */
export async function instalarApi(page: Page, estado: Estado = criarEstado()): Promise<Estado> {
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const caminho = url.pathname.replace(/^\/api/, '');
    const metodo = req.method();
    const corpo = (() => {
      try {
        return req.postDataJSON() ?? {};
      } catch {
        return {};
      }
    })();
    const token = (req.headers()['authorization'] ?? '').replace(/^Bearer /, '');
    const autenticado = estado.sessoes.has(token);
    let m: RegExpMatchArray | null;

    // ---------- públicos ----------
    if (metodo === 'POST' && caminho === '/auth/admin/login') {
      if (!corpo.email || !/^\S+@\S+$/.test(corpo.email)) {
        return erro(route, 400, 'DADOS_INVALIDOS', 'Dados inválidos.', [
          { campo: 'email', mensagem: 'Email inválido.' },
        ]);
      }
      if (estado.tentativasErradas >= 5) {
        return erro(
          route,
          429,
          'DEMASIADOS_PEDIDOS',
          'Demasiadas tentativas. Tente de novo daqui a 15 minutos.',
        );
      }
      if (corpo.email === ADMIN.email && corpo.senha === ADMIN.senha) {
        const t = `tok-${++estado.proximoId}`;
        estado.sessoes.add(t);
        return responder(route, {
          token: t,
          perfil_ativo: 'admin',
          expira_em_horas: 12,
          utilizador: estado.eu,
        });
      }
      estado.tentativasErradas++;
      return erro(route, 401, 'CREDENCIAIS_INVALIDAS', 'Credenciais inválidas.');
    }
    if (metodo === 'GET' && caminho === '/categorias') {
      return responder(
        route,
        estado.categorias.filter((c) => c.ativa),
      );
    }
    if (metodo === 'GET' && (m = caminho.match(/^\/profissionais\/(\d+)$/))) {
      const u = estado.utilizadores.find((x) => x.id === Number(m![1]));
      if (!u?.profissional)
        return erro(route, 404, 'NAO_ENCONTRADO', 'Profissional não encontrado.');
      return responder(route, {
        id: u.id,
        nome: u.nome,
        zona: u.profissional.zona,
        foto_url: null,
        categoria: 'Canalizador',
        categoria_chave: 'canalizador',
        distancia_km: null,
        rating: u.profissional.media_avaliacao,
        num_avaliacoes: u.profissional.total_avaliacoes,
        servicos_confirmados: u.profissional.total_servicos,
        anos_experiencia: 6,
        verificado: u.profissional.verificado,
        mao_de_obra_desde: 8000,
        especialidades: ['Fugas de água'],
        total_trabalhos_feitos: 41,
        avaliacoes: [],
      });
    }

    // ---------- autenticados ----------
    if (!autenticado) return erro(route, 401, 'NAO_AUTENTICADO', 'Sessão inválida ou expirada.');

    if (metodo === 'POST' && caminho === '/auth/sair') {
      estado.sessoes.delete(token);
      return responder(route, null);
    }
    if (caminho === '/eu') {
      if (metodo === 'PATCH') Object.assign(estado.eu, corpo);
      return responder(route, estado.eu);
    }
    if (metodo === 'GET' && caminho === '/admin/resumo') return responder(route, resumo(estado));

    // verificações
    if (metodo === 'GET' && caminho === '/admin/verificacoes') {
      const est = url.searchParams.get('estado') ?? 'pendente';
      return paginar(
        route,
        estado.verificacoes.filter((v) => v.estado === est),
        url.searchParams,
      );
    }
    if ((m = caminho.match(/^\/admin\/verificacoes\/(\d+)\/(documento|selfie)$/))) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    }
    if ((m = caminho.match(/^\/admin\/verificacoes\/(\d+)(\/decidir)?$/))) {
      const v = estado.verificacoes.find((x) => x.id === Number(m![1]));
      if (!v) return erro(route, 404, 'NAO_ENCONTRADO', 'Verificação não encontrada.');
      if (metodo === 'GET')
        return responder(route, {
          ...v,
          profissional: { verificado: v.estado === 'aprovada', verificado_em: v.revisto_em },
        });
      if (v.estado !== 'pendente')
        return erro(route, 409, 'CONFLITO', 'Esta verificação já foi decidida.');
      if (!corpo.aprovar && !String(corpo.motivo_rejeicao ?? '').trim()) {
        return erro(route, 400, 'DADOS_INVALIDOS', 'Dados inválidos.', [
          { campo: 'motivo_rejeicao', mensagem: 'Escreva o motivo.' },
        ]);
      }
      Object.assign(v, {
        estado: corpo.aprovar ? 'aprovada' : 'rejeitada',
        motivo_rejeicao: corpo.aprovar ? null : corpo.motivo_rejeicao,
        revisto_em: new Date().toISOString(),
        revisto_por: 4,
        revisto_por_nome: 'Administrador Kisalu',
      });
      return responder(route, { id: v.id, estado: v.estado });
    }

    // reclamações
    if (metodo === 'GET' && caminho === '/admin/reclamacoes') {
      const p = url.searchParams;
      let l = estado.reclamacoes;
      if (p.get('estado')) l = l.filter((r) => r.estado === p.get('estado'));
      if (p.get('tipo')) l = l.filter((r) => r.tipo === p.get('tipo'));
      if (p.get('fora_do_prazo') === 'true') l = l.filter((r) => r.fora_do_prazo);
      return paginar(route, l, p);
    }
    if ((m = caminho.match(/^\/admin\/reclamacoes\/(\d+)\/foto$/))) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    }
    if ((m = caminho.match(/^\/admin\/reclamacoes\/(\d+)$/))) {
      const r = estado.reclamacoes.find((x) => x.id === Number(m![1]));
      if (!r) return erro(route, 404, 'NAO_ENCONTRADO', 'Reclamação não encontrada.');
      if (metodo === 'PATCH') {
        if (
          (corpo.estado === 'resolvida' || corpo.estado === 'rejeitada') &&
          !String(corpo.resolucao ?? '').trim()
        ) {
          return erro(route, 400, 'DADOS_INVALIDOS', 'Escreva a resolução para o utilizador.');
        }
        Object.assign(r, {
          estado: corpo.estado,
          resolucao: corpo.resolucao ?? r.resolucao,
          resolvida_em: corpo.estado === 'em_analise' ? null : new Date().toISOString(),
          fora_do_prazo: corpo.estado === 'aberta' ? r.fora_do_prazo : false,
          revisto_por: 4,
          revisto_por_nome: 'Administrador Kisalu',
        });
        return responder(route, {
          id: r.id,
          estado: r.estado,
          resolucao: r.resolucao,
          resolvida_em: r.resolvida_em,
          revisto_por: 4,
        });
      }
      return responder(route, {
        ...r,
        estado_pedido: 'concluido',
        cliente: { id: 20, nome: 'Maria Silva', telemovel: '+244923000001', email: CLIENTE.email },
        profissional: { id: 31, nome: 'Joaquim Manuel', telemovel: '+244923111222', email: null },
      });
    }

    // pedidos
    if ((m = caminho.match(/^\/pedidos\/(\d+)\/comprovativo$/))) {
      if (m[1] !== '55') return erro(route, 404, 'NAO_ENCONTRADO', 'Sem comprovativo.');
      return responder(route, {
        numero_comprovativo: 'KX-2026-000055',
        pedido_id: 55,
        titulo: 'Fuga de água na cozinha',
        cliente: 'Maria Silva',
        cliente_curto: 'Maria S.',
        profissional: PROFISSIONAL_RESUMO,
        valor_kz: 12500,
        metodo_pagamento: 'multicaixa_express',
        metodo_confirmacao: 'codigo',
        confirmado_em: horasAtras(70),
        valor_formatado: '12 500 Kz',
        partilha_whatsapp: '…',
      });
    }
    if ((m = caminho.match(/^\/pedidos\/(\d+)$/))) {
      const confirmado = m[1] === '55';
      return responder(route, {
        id: Number(m[1]),
        titulo: 'Fuga de água na cozinha',
        descricao: 'Cano a pingar debaixo do lava-loiça.',
        categoria_chave: 'canalizador',
        estado: confirmado ? 'concluido' : 'em_curso',
        criado_em: horasAtras(80),
        publicado_em: horasAtras(80),
        concluido_em: confirmado ? horasAtras(70) : null,
        data_pretendida: null,
        zona: 'Talatona',
        num_fotos: 1,
        profissional: PROFISSIONAL_RESUMO,
        valor_acordado: 12500,
        proposta_aceite_id: 1,
        total_propostas: 2,
        cliente_curto: null,
        avaliado: confirmado,
        pode_reclamar: true,
        propostas: [
          {
            id: 1,
            proposta_id: 1,
            estado: 'aceite',
            valor_total: 12500,
            componentes: { mao_de_obra: 8000, material: 3500, deslocacao: 1000 },
            material_detalhe: 'sifão e vedante',
            tempo_chegada_min: 40,
            na_hora_pedida: false,
            chegada_prevista: horasAtras(79),
            estimativa_chegada: null,
            profissional: PROFISSIONAL_RESUMO,
          },
          {
            id: 2,
            proposta_id: 2,
            estado: 'recusada',
            valor_total: 15000,
            componentes: { mao_de_obra: 10000, material: 4000, deslocacao: 1000 },
            material_detalhe: null,
            tempo_chegada_min: 60,
            na_hora_pedida: false,
            chegada_prevista: horasAtras(79),
            estimativa_chegada: null,
            profissional: { ...PROFISSIONAL_RESUMO, id: 32, nome: 'Paulo Domingos', rating: 4.2 },
          },
        ],
        contacto_cliente: {
          nome: 'Maria Silva',
          telemovel: '+244923000001',
          morada: 'Rua 21, Casa 14',
          ponto_referencia: 'Perto da cantina do Sr. Zé',
          zona: 'Talatona',
          municipio: 'Talatona',
          provincia: 'Luanda',
          latitude: -8.92,
          longitude: 13.185,
        },
        cliente: { id: 20, nome: 'Maria Silva', telemovel: '+244923000001' },
        historico: [
          { estado: 'publicado', em: horasAtras(80) },
          { estado: 'aceite', em: horasAtras(78) },
          { estado: 'em_curso', em: horasAtras(76) },
          ...(confirmado ? [{ estado: 'concluido', em: horasAtras(70) }] : []),
        ],
      });
    }

    // utilizadores
    if (metodo === 'GET' && caminho === '/admin/utilizadores') {
      const p = url.searchParams;
      const q = (p.get('q') ?? '').toLowerCase();
      let l = estado.utilizadores;
      if (q) l = l.filter((u) => `${u.nome} ${u.email} ${u.telemovel}`.toLowerCase().includes(q));
      if (p.get('tipo_perfil')) l = l.filter((u) => u.tipo_perfil === p.get('tipo_perfil'));
      if (p.get('ativo')) l = l.filter((u) => String(u.ativo) === p.get('ativo'));
      if (p.get('verificado'))
        l = l.filter((u) => String(u.profissional?.verificado) === p.get('verificado'));
      return paginar(route, l, p);
    }
    if ((m = caminho.match(/^\/admin\/utilizadores\/(\d+)$/))) {
      const u = estado.utilizadores.find((x) => x.id === Number(m![1]));
      if (!u) return erro(route, 404, 'NAO_ENCONTRADO', 'Conta não encontrada.');
      if (metodo === 'PATCH') {
        if (u.id === 4)
          return erro(route, 400, 'PROPRIA_CONTA', 'Não pode desativar a sua própria conta.');
        u.ativo = corpo.ativo;
        if (!u.ativo) u.atividade.sessoes_ativas = 0;
      }
      return responder(route, u);
    }

    // categorias
    if (caminho === '/admin/categorias') {
      if (metodo === 'GET') return responder(route, estado.categorias);
      if (estado.categorias.some((c) => c.chave === corpo.chave || c.nome === corpo.nome)) {
        return erro(route, 409, 'DUPLICADO', 'Já existe uma categoria com esta chave ou nome.');
      }
      const nova = {
        id: ++estado.proximoId,
        ordem: 0,
        em_destaque: false,
        ativa: true,
        ...corpo,
        profissionais: 0,
        pedidos: 0,
      };
      estado.categorias.push(nova);
      return responder(route, nova, 201);
    }
    if ((m = caminho.match(/^\/admin\/categorias\/(\d+)$/))) {
      const c = estado.categorias.find((x) => x.id === Number(m![1]));
      if (!c) return erro(route, 404, 'NAO_ENCONTRADO', 'Categoria não encontrada.');
      if (metodo === 'DELETE') {
        if (c.profissionais > 0 || c.pedidos > 0) {
          return erro(
            route,
            409,
            'EM_USO',
            'Esta categoria tem profissionais ou pedidos. Desative-a em vez de apagar.',
          );
        }
        estado.categorias = estado.categorias.filter((x) => x.id !== c.id);
        return responder(route, null);
      }
      Object.assign(c, corpo);
      return responder(route, c);
    }

    // perguntas
    if (caminho === '/admin/perguntas') {
      if (metodo === 'GET') return responder(route, estado.perguntas);
      const nova = { id: ++estado.proximoId, ordem: 0, ativa: true, ...corpo };
      estado.perguntas.push(nova);
      return responder(route, nova, 201);
    }
    if ((m = caminho.match(/^\/admin\/perguntas\/(\d+)$/))) {
      const p = estado.perguntas.find((x) => x.id === Number(m![1]));
      if (!p) return erro(route, 404, 'NAO_ENCONTRADO', 'Pergunta não encontrada.');
      if (metodo === 'DELETE') {
        estado.perguntas = estado.perguntas.filter((x) => x.id !== p.id);
        return responder(route, null);
      }
      Object.assign(p, corpo);
      return responder(route, p);
    }

    return erro(route, 404, 'ROTA_INEXISTENTE', `Rota inexistente: ${metodo} ${caminho}`);
  });
  return estado;
}

/** Entra pelo ecrã de login como admin. */
export async function entrar(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Senha', { exact: true }).fill(ADMIN.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((u) => u.pathname === '/');
}
