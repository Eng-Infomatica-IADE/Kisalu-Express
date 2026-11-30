import { Response, Router } from 'express';
import { z } from 'zod';
import { execute, query, queryOne, transaction } from '../config/db';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors';
import { idParam, paginacao, route } from '../utils/route';
import { notificar } from '../services/notificacoes';
import { caminhoPrivado, enviarImagemPrivada } from '../middlewares/upload';

/** URL da API por onde o admin vê uma imagem privada (null se não houver ficheiro real) */
const urlPrivada = (guardado: string | null, url: string) => (guardado && !guardado.startsWith('simulado://') ? url : null);

const router = Router();
const TAG = 'Administração';
const ADMIN = ['admin'] as const;

/** Prazo prometido ao utilizador para a primeira resposta a uma reclamação */
const PRAZO_RECLAMACAO_H = 48;

// ---------------------------------------------------------------------
// Utilitários das listas
// ---------------------------------------------------------------------

/** "true"/"false" na query string (z.coerce.boolean tornaria "false" em true) */
const booleanoQuery = z.enum(['true', 'false']).transform((v) => v === 'true');
const ordemQuery = z.enum(['asc', 'desc']).default('asc').openapi({ description: 'Pela data: asc = mais antigas primeiro' });
const pesquisaQuery = z.string().trim().max(100).optional().transform((v) => v || undefined);

/** Total de resultados (sem paginação) no cabeçalho X-Total-Count; o corpo continua a ser a lista */
function totalNoCabecalho(res: Response, total: number | undefined) {
  res.setHeader('X-Total-Count', String(Number(total ?? 0)));
}

/** Condições WHERE montadas a partir dos filtros */
function onde(condicoes: [string, unknown[]][]) {
  const usadas = condicoes.filter(([sql]) => sql);
  return {
    sql: usadas.length ? `WHERE ${usadas.map(([sql]) => sql).join(' AND ')}` : '',
    params: usadas.flatMap(([, p]) => p),
  };
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Só as colunas enviadas no PATCH: [coluna, valor][] */
function camposDefinidos(body: Record<string, unknown>) {
  return Object.entries(body).filter(([, v]) => v !== undefined);
}

// =====================================================================
// RESUMO (dashboard)
// =====================================================================

route(
  router,
  {
    method: 'get',
    path: '/admin/resumo',
    tag: TAG,
    summary: 'Números para o início do painel de administração',
    description:
      'Verificações pendentes, reclamações por estado (e as abertas há mais de 48 h), contas, profissionais, pedidos por fase ' +
      'e serviços confirmados no mês corrente (UTC).',
    access: [...ADMIN],
  },
  async (_req, res) => {
    const [verif, recl, contas, prof, pedidos, mes] = await Promise.all([
      queryOne(`SELECT COUNT(*) AS pendentes, MIN(submetido_em) AS mais_antiga_em FROM verificacao_identidade WHERE estado = 'pendente'`),
      queryOne(
        `SELECT SUM(estado = 'aberta') AS abertas, SUM(estado = 'em_analise') AS em_analise,
                SUM(estado = 'aberta' AND criado_em < NOW() - INTERVAL ? HOUR) AS fora_do_prazo
           FROM reclamacao`,
        [PRAZO_RECLAMACAO_H],
      ),
      queryOne(
        `SELECT SUM(tipo_perfil = 'cliente' AND ativo) AS clientes, SUM(tipo_perfil = 'profissional' AND ativo) AS profissionais,
                SUM(tipo_perfil = 'admin' AND ativo) AS admins, SUM(NOT ativo) AS desativadas,
                SUM(criado_em >= NOW() - INTERVAL 7 DAY) AS novas_7_dias
           FROM utilizador`,
      ),
      queryOne(
        `SELECT SUM(p.verificado) AS verificados, SUM(p.disponivel) AS disponiveis
           FROM profissional p JOIN utilizador u ON u.id = p.utilizador_id AND u.ativo`,
      ),
      queryOne(
        `SELECT SUM(estado IN ('publicado','com_propostas')) AS a_aguardar_propostas,
                SUM(estado IN ('aceite','a_caminho','em_curso')) AS em_curso,
                SUM(estado = 'concluido' AND concluido_em >= NOW() - INTERVAL 30 DAY) AS concluidos_30_dias,
                SUM(estado = 'cancelado' AND cancelado_em >= NOW() - INTERVAL 30 DAY) AS cancelados_30_dias
           FROM pedido`,
      ),
      queryOne(
        `SELECT COUNT(*) AS confirmados, COALESCE(SUM(valor_acordado), 0) AS valor
           FROM confirmacao_servico
          WHERE estado = 'confirmado' AND confirmado_em >= DATE_FORMAT(NOW(), '%Y-%m-01')`,
      ),
    ]);
    const n = (v: unknown) => Number(v ?? 0);
    res.json({
      verificacoes: { pendentes: n(verif?.pendentes), mais_antiga_em: verif?.mais_antiga_em ?? null },
      reclamacoes: {
        abertas: n(recl?.abertas),
        em_analise: n(recl?.em_analise),
        fora_do_prazo: n(recl?.fora_do_prazo),
        prazo_horas: PRAZO_RECLAMACAO_H,
      },
      contas: {
        clientes: n(contas?.clientes),
        profissionais: n(contas?.profissionais),
        admins: n(contas?.admins),
        desativadas: n(contas?.desativadas),
        novas_7_dias: n(contas?.novas_7_dias),
      },
      profissionais: { verificados: n(prof?.verificados), disponiveis: n(prof?.disponiveis) },
      pedidos: {
        a_aguardar_propostas: n(pedidos?.a_aguardar_propostas),
        em_curso: n(pedidos?.em_curso),
        concluidos_30_dias: n(pedidos?.concluidos_30_dias),
        cancelados_30_dias: n(pedidos?.cancelados_30_dias),
      },
      servicos_mes: { confirmados: n(mes?.confirmados), valor_total: Math.round(n(mes?.valor)) },
    });
  },
);

// =====================================================================
// VERIFICAÇÕES DE IDENTIDADE
// =====================================================================

const SELECT_VERIFICACAO = `
  SELECT v.id, v.profissional_id, u.nome, u.telemovel, u.email, v.tipo_documento, v.numero_documento, v.documento_url, v.selfie_url,
         v.estado, v.motivo_rejeicao, v.submetido_em, v.revisto_em, v.revisto_por, ur.nome AS revisto_por_nome
    FROM verificacao_identidade v
    JOIN utilizador u ON u.id = v.profissional_id
    LEFT JOIN utilizador ur ON ur.id = v.revisto_por`;

/** Os ficheiros não são públicos: em vez do caminho no disco, o URL do endpoint de admin */
const verificacaoJSON = (v: any) => ({
  ...v,
  documento_url: urlPrivada(v.documento_url, `/api/admin/verificacoes/${v.id}/documento`),
  selfie_url: urlPrivada(v.selfie_url, `/api/admin/verificacoes/${v.id}/selfie`),
  simulada: String(v.documento_url ?? '').startsWith('simulado://') || String(v.selfie_url ?? '').startsWith('simulado://'),
});

route(
  router,
  {
    method: 'get',
    path: '/admin/verificacoes',
    tag: TAG,
    summary: 'Pedidos de verificação de identidade',
    description: 'Ordenados por submetido_em. q procura no nome, telemóvel, email e número do documento. O total vem no cabeçalho X-Total-Count.',
    access: [...ADMIN],
    query: paginacao.extend({
      estado: z.enum(['pendente', 'aprovada', 'rejeitada']).default('pendente'),
      q: pesquisaQuery,
      ordem: ordemQuery,
    }),
  },
  async (req, res) => {
    const { estado, q, ordem, limit, offset } = req.valid.query;
    const w = onde([
      ['v.estado = ?', [estado]],
      [q ? '(u.nome LIKE ? OR u.telemovel LIKE ? OR u.email LIKE ? OR v.numero_documento LIKE ?)' : '', q ? Array(4).fill(like(q)) : []],
    ]);
    const [rows, total] = await Promise.all([
      query(`${SELECT_VERIFICACAO} ${w.sql} ORDER BY v.submetido_em ${ordem}, v.id ${ordem} LIMIT ? OFFSET ?`, [...w.params, limit, offset]),
      queryOne(
        `SELECT COUNT(*) AS n FROM verificacao_identidade v JOIN utilizador u ON u.id = v.profissional_id ${w.sql}`,
        w.params,
      ),
    ]);
    totalNoCabecalho(res, total?.n);
    res.json(rows.map(verificacaoJSON));
  },
);

route(
  router,
  {
    method: 'get',
    path: '/admin/verificacoes/:id',
    tag: TAG,
    summary: 'Uma verificação de identidade',
    description: 'Mesmos campos da lista, mais o estado atual do profissional (verificado, verificado_em).',
    access: [...ADMIN],
    params: idParam,
  },
  async (req, res) => {
    const v = await queryOne(`${SELECT_VERIFICACAO} WHERE v.id = ? AND v.estado <> 'rascunho'`, [req.valid.params.id]);
    if (!v) throw notFound('Verificação');
    const p = await queryOne(`SELECT verificado, verificado_em FROM profissional WHERE utilizador_id = ?`, [v.profissional_id]);
    res.json({ ...verificacaoJSON(v), profissional: { verificado: !!p?.verificado, verificado_em: p?.verificado_em ?? null } });
  },
);

route(
  router,
  {
    method: 'get',
    path: '/admin/verificacoes/:id/:ficheiro',
    tag: TAG,
    summary: 'Ver o documento de identidade ou a fotografia do rosto (só admin)',
    description: 'ficheiro: documento ou selfie. Devolve a imagem JPEG. Estes ficheiros não estão em /uploads.',
    access: [...ADMIN],
    params: idParam.extend({ ficheiro: z.enum(['documento', 'selfie']) }),
  },
  async (req, res) => {
    const v = await queryOne(`SELECT documento_url, selfie_url FROM verificacao_identidade WHERE id = ?`, [req.valid.params.id]);
    if (!v) throw notFound('Verificação');
    const abs = await caminhoPrivado(req.valid.params.ficheiro === 'documento' ? v.documento_url : v.selfie_url);
    await enviarImagemPrivada(res, abs);
  },
);

route(
  router,
  {
    method: 'post',
    path: '/admin/verificacoes/:id/decidir',
    tag: TAG,
    summary: 'Aprovar ou rejeitar verificação (atribui o selo Verificado)',
    access: [...ADMIN],
    params: idParam,
    body: z
      .object({ aprovar: z.boolean(), motivo_rejeicao: z.string().trim().max(255).optional() })
      .refine((b) => b.aprovar || b.motivo_rejeicao, { message: 'Explique o motivo ao profissional', path: ['motivo_rejeicao'] }),
    status: 200,
  },
  async (req, res) => {
    const { aprovar, motivo_rejeicao } = req.valid.body;
    await transaction(async (conn) => {
      const v = await queryOne(`SELECT * FROM verificacao_identidade WHERE id = ? FOR UPDATE`, [req.valid.params.id], conn);
      if (!v) throw notFound('Verificação');
      if (v.estado !== 'pendente') throw conflict('Esta verificação já foi decidida.');
      await execute(
        `UPDATE verificacao_identidade SET estado = ?, motivo_rejeicao = ?, revisto_por = ?, revisto_em = NOW() WHERE id = ?`,
        [aprovar ? 'aprovada' : 'rejeitada', aprovar ? null : motivo_rejeicao, req.user!.id, v.id],
        conn,
      );
      if (aprovar) await execute(`UPDATE profissional SET verificado = TRUE, verificado_em = NOW() WHERE utilizador_id = ?`, [v.profissional_id], conn);
      await notificar(
        v.profissional_id,
        aprovar
          ? { tipo: 'sistema', titulo: 'Já é Verificado', corpo: 'O selo Verificado aparece agora no seu perfil e nas propostas.' }
          : { tipo: 'sistema', titulo: 'Verificação não aprovada', corpo: motivo_rejeicao! },
        conn,
      );
    });
    res.json({ id: req.valid.params.id, estado: aprovar ? 'aprovada' : 'rejeitada' });
  },
);

// =====================================================================
// RECLAMAÇÕES (RF11)
// =====================================================================

const TIPOS_RECLAMACAO = ['trabalho_mal_feito', 'preco_diferente', 'nao_compareceu', 'atraso', 'comportamento', 'outro'] as const;

const SELECT_RECLAMACAO = `
  SELECT r.*, pe.titulo, ua.nome AS autor, cs.valor_acordado, cs.numero_comprovativo, ur.nome AS revisto_por_nome,
         (r.estado = 'aberta' AND r.criado_em < NOW() - INTERVAL ${PRAZO_RECLAMACAO_H} HOUR) AS fora_do_prazo
    FROM reclamacao r
    JOIN pedido pe ON pe.id = r.pedido_id
    JOIN utilizador ua ON ua.id = r.autor_id
    LEFT JOIN confirmacao_servico cs ON cs.pedido_id = pe.id
    LEFT JOIN utilizador ur ON ur.id = r.revisto_por`;

const reclamacaoJSON = (r: any) => ({
  ...r,
  fora_do_prazo: !!r.fora_do_prazo,
  foto_url: urlPrivada(r.foto_url, `/api/admin/reclamacoes/${r.id}/foto`),
});

route(
  router,
  {
    method: 'get',
    path: '/admin/reclamacoes',
    tag: TAG,
    summary: 'Reclamações para acompanhar (RF11)',
    description:
      'Ordenadas por criado_em. q procura no título do pedido, na descrição e no nome do autor. fora_do_prazo=true mostra só as ' +
      `abertas há mais de ${PRAZO_RECLAMACAO_H} h. O total vem no cabeçalho X-Total-Count.`,
    access: [...ADMIN],
    query: paginacao.extend({
      estado: z.enum(['aberta', 'em_analise', 'resolvida', 'rejeitada']).optional(),
      tipo: z.enum(TIPOS_RECLAMACAO).optional(),
      fora_do_prazo: booleanoQuery.optional(),
      q: pesquisaQuery,
      ordem: ordemQuery,
    }),
  },
  async (req, res) => {
    const { estado, tipo, fora_do_prazo, q, ordem, limit, offset } = req.valid.query;
    const w = onde([
      [estado ? 'r.estado = ?' : '', estado ? [estado] : []],
      [tipo ? 'r.tipo = ?' : '', tipo ? [tipo] : []],
      [
        fora_do_prazo === undefined ? '' : `(r.estado = 'aberta' AND r.criado_em < NOW() - INTERVAL ? HOUR) = ?`,
        fora_do_prazo === undefined ? [] : [PRAZO_RECLAMACAO_H, fora_do_prazo],
      ],
      [q ? '(pe.titulo LIKE ? OR r.descricao LIKE ? OR ua.nome LIKE ?)' : '', q ? Array(3).fill(like(q)) : []],
    ]);
    const [rows, total] = await Promise.all([
      query(`${SELECT_RECLAMACAO} ${w.sql} ORDER BY r.criado_em ${ordem}, r.id ${ordem} LIMIT ? OFFSET ?`, [...w.params, limit, offset]),
      queryOne(
        `SELECT COUNT(*) AS n FROM reclamacao r JOIN pedido pe ON pe.id = r.pedido_id JOIN utilizador ua ON ua.id = r.autor_id ${w.sql}`,
        w.params,
      ),
    ]);
    totalNoCabecalho(res, total?.n);
    res.json(rows.map(reclamacaoJSON));
  },
);

route(
  router,
  {
    method: 'get',
    path: '/admin/reclamacoes/:id',
    tag: TAG,
    summary: 'Uma reclamação, com o cliente e o profissional do pedido',
    description: 'Mesmos campos da lista, mais estado_pedido, cliente e profissional ({ id, nome, telemovel, email }; profissional é null sem proposta aceite).',
    access: [...ADMIN],
    params: idParam,
  },
  async (req, res) => {
    const r = await queryOne(`${SELECT_RECLAMACAO} WHERE r.id = ?`, [req.valid.params.id]);
    if (!r) throw notFound('Reclamação');
    const partes = await queryOne(
      `SELECT pe.estado AS estado_pedido,
              uc.id AS c_id, uc.nome AS c_nome, uc.telemovel AS c_tel, uc.email AS c_email,
              up.id AS p_id, up.nome AS p_nome, up.telemovel AS p_tel, up.email AS p_email
         FROM pedido pe
         JOIN utilizador uc ON uc.id = pe.cliente_id
         LEFT JOIN proposta pr ON pr.id = pe.proposta_aceite_id
         LEFT JOIN utilizador up ON up.id = pr.profissional_id
        WHERE pe.id = ?`,
      [r.pedido_id],
    );
    res.json({
      ...reclamacaoJSON(r),
      estado_pedido: partes?.estado_pedido ?? null,
      cliente: { id: partes?.c_id, nome: partes?.c_nome, telemovel: partes?.c_tel, email: partes?.c_email },
      profissional: partes?.p_id ? { id: partes.p_id, nome: partes.p_nome, telemovel: partes.p_tel, email: partes.p_email } : null,
    });
  },
);

route(
  router,
  {
    method: 'get',
    path: '/admin/reclamacoes/:id/foto',
    tag: TAG,
    summary: 'Ver a foto junta a uma reclamação (só admin)',
    description: 'Devolve a imagem JPEG. As fotos das reclamações não estão em /uploads.',
    access: [...ADMIN],
    params: idParam,
  },
  async (req, res) => {
    const r = await queryOne(`SELECT foto_url FROM reclamacao WHERE id = ?`, [req.valid.params.id]);
    if (!r) throw notFound('Reclamação');
    const abs = await caminhoPrivado(r.foto_url);
    await enviarImagemPrivada(res, abs);
  },
);

route(
  router,
  {
    method: 'patch',
    path: '/admin/reclamacoes/:id',
    tag: TAG,
    summary: 'Atualizar o estado de uma reclamação',
    description: 'Guarda o admin que fez a alteração (revisto_por). resolvida e rejeitada exigem resolucao.',
    access: [...ADMIN],
    params: idParam,
    body: z.object({ estado: z.enum(['em_analise', 'resolvida', 'rejeitada']), resolucao: z.string().trim().max(500).optional() }),
  },
  async (req, res) => {
    const { estado, resolucao } = req.valid.body;
    if (estado !== 'em_analise' && !resolucao) throw badRequest('Escreva a resolução para o utilizador.');
    const r = await queryOne(`SELECT id, autor_id, pedido_id FROM reclamacao WHERE id = ?`, [req.valid.params.id]);
    if (!r) throw notFound('Reclamação');
    await execute(
      `UPDATE reclamacao SET estado = ?, resolucao = COALESCE(?, resolucao), revisto_por = ?,
              resolvida_em = ${estado === 'em_analise' ? 'NULL' : 'NOW()'} WHERE id = ?`,
      [estado, resolucao || null, req.user!.id, r.id],
    );
    await notificar(r.autor_id, { tipo: 'reclamacao', titulo: 'Atualização da sua reclamação', corpo: resolucao || 'Estamos a analisar o seu caso.', pedido_id: r.pedido_id });
    res.json(await queryOne(`SELECT id, estado, resolucao, resolvida_em, revisto_por FROM reclamacao WHERE id = ?`, [r.id]));
  },
);

// =====================================================================
// UTILIZADORES
// =====================================================================

const SELECT_UTILIZADOR = `
  SELECT u.id, u.nome, u.email, u.telemovel, u.foto_url, u.tipo_perfil, u.ativo, u.criado_em, u.ultimo_acesso_em,
         p.verificado, p.disponivel, p.media_avaliacao, p.total_avaliacoes, p.total_servicos, p.zona
    FROM utilizador u
    LEFT JOIN profissional p ON p.utilizador_id = u.id`;

const utilizadorJSON = (u: any) => ({
  id: u.id,
  nome: u.nome,
  email: u.email,
  telemovel: u.telemovel,
  foto_url: u.foto_url,
  tipo_perfil: u.tipo_perfil,
  ativo: !!u.ativo,
  criado_em: u.criado_em,
  ultimo_acesso_em: u.ultimo_acesso_em,
  profissional:
    u.verificado === null || u.verificado === undefined
      ? null
      : {
          verificado: !!u.verificado,
          disponivel: !!u.disponivel,
          media_avaliacao: Number(u.media_avaliacao),
          total_avaliacoes: u.total_avaliacoes,
          total_servicos: u.total_servicos,
          zona: u.zona,
        },
});

route(
  router,
  {
    method: 'get',
    path: '/admin/utilizadores',
    tag: TAG,
    summary: 'Pesquisar contas',
    description:
      'q procura no nome, email e telemóvel. tipo_perfil e ativo filtram. Ordenadas por criado_em (desc = mais recentes primeiro, por omissão). ' +
      'O total vem no cabeçalho X-Total-Count.',
    access: [...ADMIN],
    query: paginacao.extend({
      q: pesquisaQuery,
      tipo_perfil: z.enum(['cliente', 'profissional', 'admin']).optional(),
      ativo: booleanoQuery.optional(),
      verificado: booleanoQuery.optional().openapi({ description: 'Só profissionais verificados (true) ou por verificar (false)' }),
      ordem: z.enum(['asc', 'desc']).default('desc'),
    }),
  },
  async (req, res) => {
    const { q, tipo_perfil, ativo, verificado, ordem, limit, offset } = req.valid.query;
    const w = onde([
      [q ? '(u.nome LIKE ? OR u.email LIKE ? OR u.telemovel LIKE ?)' : '', q ? Array(3).fill(like(q)) : []],
      [tipo_perfil ? 'u.tipo_perfil = ?' : '', tipo_perfil ? [tipo_perfil] : []],
      [ativo === undefined ? '' : 'u.ativo = ?', ativo === undefined ? [] : [ativo]],
      [verificado === undefined ? '' : 'p.verificado = ?', verificado === undefined ? [] : [verificado]],
    ]);
    const [rows, total] = await Promise.all([
      query(`${SELECT_UTILIZADOR} ${w.sql} ORDER BY u.criado_em ${ordem}, u.id ${ordem} LIMIT ? OFFSET ?`, [...w.params, limit, offset]),
      queryOne(`SELECT COUNT(*) AS n FROM utilizador u LEFT JOIN profissional p ON p.utilizador_id = u.id ${w.sql}`, w.params),
    ]);
    totalNoCabecalho(res, total?.n);
    res.json(rows.map(utilizadorJSON));
  },
);

/** Conta com a atividade resumida (para a ficha do utilizador no painel) */
async function utilizadorDetalhe(id: number) {
  const u = await queryOne(`${SELECT_UTILIZADOR} WHERE u.id = ?`, [id]);
  if (!u) return null;
  const a = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM pedido WHERE cliente_id = ?) AS pedidos_como_cliente,
       (SELECT COUNT(*) FROM pedido pe JOIN proposta pr ON pr.id = pe.proposta_aceite_id WHERE pr.profissional_id = ?) AS servicos_como_profissional,
       (SELECT COUNT(*) FROM reclamacao WHERE autor_id = ?) AS reclamacoes_feitas,
       (SELECT COUNT(*) FROM reclamacao r JOIN pedido pe ON pe.id = r.pedido_id JOIN proposta pr ON pr.id = pe.proposta_aceite_id
         WHERE pr.profissional_id = ? AND r.autor_id <> ?) AS reclamacoes_recebidas,
       (SELECT COUNT(*) FROM sessao WHERE utilizador_id = ? AND revogada = FALSE AND expira_em > NOW()) AS sessoes_ativas`,
    [id, id, id, id, id, id],
  );
  const verif = await queryOne(
    `SELECT id, estado, submetido_em, revisto_em FROM verificacao_identidade
      WHERE profissional_id = ? AND estado <> 'rascunho' ORDER BY id DESC LIMIT 1`,
    [id],
  );
  return {
    ...utilizadorJSON(u),
    atividade: Object.fromEntries(Object.entries(a ?? {}).map(([k, v]) => [k, Number(v)])),
    ultima_verificacao: verif ?? null,
  };
}

route(
  router,
  {
    method: 'get',
    path: '/admin/utilizadores/:id',
    tag: TAG,
    summary: 'Ficha de uma conta',
    description: 'Dados da conta, resumo profissional (se tiver), atividade (pedidos, serviços, reclamações, sessões ativas) e a última verificação.',
    access: [...ADMIN],
    params: idParam,
  },
  async (req, res) => {
    const u = await utilizadorDetalhe(req.valid.params.id);
    if (!u) throw notFound('Utilizador');
    res.json(u);
  },
);

route(
  router,
  {
    method: 'patch',
    path: '/admin/utilizadores/:id',
    tag: TAG,
    summary: 'Desativar ou reativar uma conta',
    description:
      'ativo: false desativa a conta e termina todas as suas sessões; true reativa-a. Não se aplica à própria conta nem a outras contas de administração.',
    access: [...ADMIN],
    params: idParam,
    body: z.object({ ativo: z.boolean() }),
  },
  async (req, res) => {
    const id = req.valid.params.id;
    const { ativo } = req.valid.body;
    if (id === req.user!.id) throw badRequest('Não pode alterar o estado da sua própria conta.', 'PROPRIA_CONTA');
    const u = await queryOne<{ tipo_perfil: string }>(`SELECT tipo_perfil FROM utilizador WHERE id = ?`, [id]);
    if (!u) throw notFound('Utilizador');
    if (u.tipo_perfil === 'admin') throw forbidden('As contas de administração gerem-se pelo .env ou pela base de dados.');
    await transaction(async (conn) => {
      await execute(`UPDATE utilizador SET ativo = ? WHERE id = ?`, [ativo, id], conn);
      if (!ativo) await execute(`UPDATE sessao SET revogada = TRUE WHERE utilizador_id = ? AND revogada = FALSE`, [id], conn);
    });
    res.json(await utilizadorDetalhe(id));
  },
);

// =====================================================================
// CATÁLOGO: CATEGORIAS
// =====================================================================

const categoriaCampos = {
  chave: z.string().trim().regex(/^[a-z0-9_]{2,30}$/, 'Use 2 a 30 letras minúsculas, números ou _ (ex.: ar_cond).'),
  nome: z.string().trim().min(2).max(60),
  plural: z.string().trim().min(2).max(60),
  icone: z.string().trim().min(1).max(60),
  ordem: z.number().int().min(0).max(65535),
  em_destaque: z.boolean(),
  ativa: z.boolean(),
};

const SELECT_CATEGORIA = `
  SELECT c.id, c.chave, c.nome, c.plural, c.icone, c.ordem, c.em_destaque, c.ativa,
         (SELECT COUNT(*) FROM profissional_categoria pc WHERE pc.categoria_id = c.id) AS profissionais,
         (SELECT COUNT(*) FROM pedido pe WHERE pe.categoria_id = c.id) AS pedidos
    FROM categoria c`;

const categoriaJSON = (c: any) => ({
  ...c,
  em_destaque: !!c.em_destaque,
  ativa: !!c.ativa,
  profissionais: Number(c.profissionais),
  pedidos: Number(c.pedidos),
});

route(
  router,
  {
    method: 'get',
    path: '/admin/categorias',
    tag: TAG,
    summary: 'Todas as categorias, incluindo as inativas',
    description: 'Com o número de profissionais e de pedidos de cada uma. GET /categorias (público) só mostra as ativas.',
    access: [...ADMIN],
  },
  async (_req, res) => {
    res.json((await query(`${SELECT_CATEGORIA} ORDER BY c.ordem, c.nome`)).map(categoriaJSON));
  },
);

route(
  router,
  {
    method: 'post',
    path: '/admin/categorias',
    tag: TAG,
    summary: 'Criar categoria',
    description: 'chave e nome são únicos (409 DUPLICADO se já existirem).',
    access: [...ADMIN],
    body: z.object({
      ...categoriaCampos,
      ordem: categoriaCampos.ordem.default(0),
      em_destaque: categoriaCampos.em_destaque.default(false),
      ativa: categoriaCampos.ativa.default(true),
    }),
  },
  async (req, res) => {
    const b = req.valid.body;
    const r = await execute(
      `INSERT INTO categoria (chave, nome, plural, icone, ordem, em_destaque, ativa) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [b.chave, b.nome, b.plural, b.icone, b.ordem, b.em_destaque, b.ativa],
    );
    res.status(201).json(categoriaJSON(await queryOne(`${SELECT_CATEGORIA} WHERE c.id = ?`, [r.insertId])));
  },
);

route(
  router,
  {
    method: 'patch',
    path: '/admin/categorias/:id',
    tag: TAG,
    summary: 'Editar categoria (ou desativar com ativa: false)',
    description: 'Envie só os campos a mudar. Mudar a chave afeta a app, que identifica as categorias por ela.',
    access: [...ADMIN],
    params: idParam,
    body: z.object(categoriaCampos).partial(),
  },
  async (req, res) => {
    const campos = camposDefinidos(req.valid.body);
    if (!campos.length) throw badRequest('Indique pelo menos um campo a alterar.');
    const id = req.valid.params.id;
    if (!(await queryOne(`SELECT id FROM categoria WHERE id = ?`, [id]))) throw notFound('Categoria');
    await execute(`UPDATE categoria SET ${campos.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`, [...campos.map(([, v]) => v), id]);
    res.json(categoriaJSON(await queryOne(`${SELECT_CATEGORIA} WHERE c.id = ?`, [id])));
  },
);

route(
  router,
  {
    method: 'delete',
    path: '/admin/categorias/:id',
    tag: TAG,
    summary: 'Apagar categoria sem uso',
    description: 'Só se nenhum profissional ou pedido a usar; senão 409 EM_USO (desative-a com PATCH ativa: false).',
    access: [...ADMIN],
    params: idParam,
    status: 200,
  },
  async (req, res) => {
    const c = await queryOne(`${SELECT_CATEGORIA} WHERE c.id = ?`, [req.valid.params.id]);
    if (!c) throw notFound('Categoria');
    if (Number(c.profissionais) || Number(c.pedidos)) {
      throw new AppError(
        409,
        'EM_USO',
        `Esta categoria tem ${Number(c.profissionais)} profissional(is) e ${Number(c.pedidos)} pedido(s). Desative-a em vez de a apagar.`,
      );
    }
    await execute(`DELETE FROM categoria WHERE id = ?`, [c.id]);
    res.json(null);
  },
);

// =====================================================================
// AJUDA: PERGUNTAS FREQUENTES (RF16)
// =====================================================================

const perguntaCampos = {
  tema: z.string().trim().min(2).max(40),
  pergunta: z.string().trim().min(5).max(200),
  resposta: z.string().trim().min(2).max(5000),
  ordem: z.number().int().min(0).max(65535),
  ativa: z.boolean(),
};

const perguntaJSON = (p: any) => ({ ...p, ativa: !!p.ativa });
const SELECT_PERGUNTA = `SELECT id, tema, pergunta, resposta, ordem, ativa FROM pergunta_frequente`;

route(
  router,
  {
    method: 'get',
    path: '/admin/perguntas',
    tag: TAG,
    summary: 'Todas as perguntas frequentes, incluindo as inativas',
    access: [...ADMIN],
    query: z.object({ tema: z.string().trim().optional(), q: pesquisaQuery }),
  },
  async (req, res) => {
    const { tema, q } = req.valid.query;
    const w = onde([
      [tema ? 'tema = ?' : '', tema ? [tema] : []],
      [q ? '(pergunta LIKE ? OR resposta LIKE ?)' : '', q ? [like(q), like(q)] : []],
    ]);
    res.json((await query(`${SELECT_PERGUNTA} ${w.sql} ORDER BY tema, ordem, id`, w.params)).map(perguntaJSON));
  },
);

route(
  router,
  {
    method: 'post',
    path: '/admin/perguntas',
    tag: TAG,
    summary: 'Criar pergunta frequente',
    access: [...ADMIN],
    body: z.object({ ...perguntaCampos, ordem: perguntaCampos.ordem.default(0), ativa: perguntaCampos.ativa.default(true) }),
  },
  async (req, res) => {
    const b = req.valid.body;
    const r = await execute(
      `INSERT INTO pergunta_frequente (tema, pergunta, resposta, ordem, ativa) VALUES (?, ?, ?, ?, ?)`,
      [b.tema, b.pergunta, b.resposta, b.ordem, b.ativa],
    );
    res.status(201).json(perguntaJSON(await queryOne(`${SELECT_PERGUNTA} WHERE id = ?`, [r.insertId])));
  },
);

route(
  router,
  {
    method: 'patch',
    path: '/admin/perguntas/:id',
    tag: TAG,
    summary: 'Editar pergunta frequente (ou esconder com ativa: false)',
    access: [...ADMIN],
    params: idParam,
    body: z.object(perguntaCampos).partial(),
  },
  async (req, res) => {
    const campos = camposDefinidos(req.valid.body);
    if (!campos.length) throw badRequest('Indique pelo menos um campo a alterar.');
    const id = req.valid.params.id;
    if (!(await queryOne(`SELECT id FROM pergunta_frequente WHERE id = ?`, [id]))) throw notFound('Pergunta');
    await execute(
      `UPDATE pergunta_frequente SET ${campos.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`,
      [...campos.map(([, v]) => v), id],
    );
    res.json(perguntaJSON(await queryOne(`${SELECT_PERGUNTA} WHERE id = ?`, [id])));
  },
);

route(
  router,
  {
    method: 'delete',
    path: '/admin/perguntas/:id',
    tag: TAG,
    summary: 'Apagar pergunta frequente',
    access: [...ADMIN],
    params: idParam,
    status: 200,
  },
  async (req, res) => {
    const r = await execute(`DELETE FROM pergunta_frequente WHERE id = ?`, [req.valid.params.id]);
    if (!r.affectedRows) throw notFound('Pergunta');
    res.json(null);
  },
);

export default router;
