import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execute, pool, queryOne } from '../src/config/db';
import { app, auth, login, EMAIL } from './helpers';

afterAll(() => pool.end());

let admin: string;
let maria: string;
/** Dados criados só para este ficheiro, para não mexer nos dados de exemplo usados pelos outros testes */
let reclamacaoId: number;
let clienteId: number;

beforeAll(async () => {
  admin = await login(EMAIL.admin);
  maria = await login(EMAIL.maria);

  clienteId = (
    await execute(`INSERT INTO utilizador (telemovel, nome, email, tipo_perfil) VALUES ('+244923555001', 'Cliente Admin Teste', 'cat@exemplo.com', 'cliente')`)
  ).insertId;
  // Pedido concluído agora (dentro da garantia de 7 dias), com a proposta do Joaquim aceite
  const pedidoId = (
    await execute(
      `INSERT INTO pedido (cliente_id, categoria_id, morada_id, titulo, descricao, estado, publicado_em, concluido_em)
       VALUES (?, 2, 1, 'Torneira partida (teste admin)', 'A torneira da cozinha partiu.', 'concluido', NOW(), NOW())`,
      [clienteId],
    )
  ).insertId;
  const propostaId = (await execute(`INSERT INTO proposta (pedido_id, profissional_id, valor_mao_obra, tempo_chegada_min) VALUES (?, 2, 5000, 30)`, [pedidoId])).insertId;
  await execute(`UPDATE pedido SET proposta_aceite_id = ? WHERE id = ?`, [propostaId, pedidoId]);
  reclamacaoId = (
    await execute(
      `INSERT INTO reclamacao (pedido_id, autor_id, tipo, descricao, criado_em) VALUES (?, ?, 'atraso', 'Chegou três horas depois do combinado.', NOW() - INTERVAL 3 DAY)`,
      [pedidoId, clienteId],
    )
  ).insertId;
});

describe('Administração · acesso', () => {
  it.each(['/api/admin/resumo', '/api/admin/utilizadores', '/api/admin/categorias', '/api/admin/perguntas', '/api/admin/verificacoes/1'])(
    '%s recusa quem não é admin',
    async (url) => {
      await request(app).get(url).expect(401);
      await request(app).get(url).set(auth(maria)).expect(403);
    },
  );
});

describe('Administração · resumo', () => {
  it('devolve os números do painel', async () => {
    const r = await request(app).get('/api/admin/resumo').set(auth(admin)).expect(200);
    const d = r.body.data;
    expect(d.contas.admins).toBeGreaterThanOrEqual(1);
    expect(d.contas.clientes).toBeGreaterThanOrEqual(1);
    expect(d.reclamacoes.prazo_horas).toBe(48);
    expect(d.reclamacoes.fora_do_prazo).toBeGreaterThanOrEqual(1);
    expect(typeof d.verificacoes.pendentes).toBe('number');
    expect(typeof d.servicos_mes.valor_total).toBe('number');
  });
});

describe('Administração · verificações', () => {
  it('lista com total no cabeçalho, pesquisa e detalhe', async () => {
    const lista = await request(app).get('/api/admin/verificacoes?estado=aprovada&limit=2').set(auth(admin)).expect(200);
    expect(lista.body.data).toHaveLength(2);
    expect(Number(lista.headers['x-total-count'])).toBeGreaterThanOrEqual(5);
    expect(lista.body.data[0].revisto_por_nome).toBe('Administrador Kisalu');

    const pesquisa = await request(app).get('/api/admin/verificacoes?estado=aprovada&q=N0012345').set(auth(admin)).expect(200);
    expect(pesquisa.body.data).toHaveLength(1);
    expect(pesquisa.headers['x-total-count']).toBe('1');

    const id = pesquisa.body.data[0].id;
    const det = await request(app).get(`/api/admin/verificacoes/${id}`).set(auth(admin)).expect(200);
    expect(det.body.data).toMatchObject({ id, tipo_documento: 'passaporte', profissional: { verificado: true } });
    expect(det.body.data.documento_url).toBe(`/api/admin/verificacoes/${id}/documento`);

    await request(app).get('/api/admin/verificacoes/999999').set(auth(admin)).expect(404);
  });
});

describe('Administração · reclamações', () => {
  it('filtra as fora do prazo e mostra o detalhe com cliente e profissional', async () => {
    const lista = await request(app).get('/api/admin/reclamacoes?fora_do_prazo=true&q=combinado').set(auth(admin)).expect(200);
    const r = lista.body.data.find((x: any) => x.id === reclamacaoId);
    expect(r).toMatchObject({ fora_do_prazo: true, estado: 'aberta', autor: 'Cliente Admin Teste' });
    expect(Number(lista.headers['x-total-count'])).toBeGreaterThanOrEqual(1);

    const det = await request(app).get(`/api/admin/reclamacoes/${reclamacaoId}`).set(auth(admin)).expect(200);
    expect(det.body.data).toMatchObject({
      id: reclamacaoId,
      estado_pedido: 'concluido',
      cliente: { id: clienteId, nome: 'Cliente Admin Teste' },
      profissional: { id: 2, nome: 'Joaquim Manuel' },
    });
  });

  it('guarda o admin que atualizou a reclamação', async () => {
    const upd = await request(app)
      .patch(`/api/admin/reclamacoes/${reclamacaoId}`)
      .set(auth(admin))
      .send({ estado: 'resolvida', resolucao: 'Falámos com o profissional e aplicámos um desconto.' })
      .expect(200);
    const adminId = (await queryOne(`SELECT id FROM utilizador WHERE email = ?`, [EMAIL.admin]))!.id;
    expect(upd.body.data).toMatchObject({ estado: 'resolvida', revisto_por: adminId });

    const det = await request(app).get(`/api/admin/reclamacoes/${reclamacaoId}`).set(auth(admin)).expect(200);
    expect(det.body.data).toMatchObject({ revisto_por_nome: 'Administrador Kisalu', fora_do_prazo: false });
  });
});

describe('Administração · utilizadores', () => {
  it('pesquisa, mostra a ficha e filtra por perfil', async () => {
    const lista = await request(app).get('/api/admin/utilizadores?q=joaquim').set(auth(admin)).expect(200);
    expect(lista.body.data).toHaveLength(1);
    expect(lista.body.data[0]).toMatchObject({ nome: 'Joaquim Manuel', tipo_perfil: 'profissional', profissional: { verificado: true } });

    const ficha = await request(app).get(`/api/admin/utilizadores/${lista.body.data[0].id}`).set(auth(admin)).expect(200);
    expect(ficha.body.data.atividade.servicos_como_profissional).toBeGreaterThan(0);
    expect(ficha.body.data.ultima_verificacao.estado).toBe('aprovada');

    const admins = await request(app).get('/api/admin/utilizadores?tipo_perfil=admin').set(auth(admin)).expect(200);
    expect(admins.body.data.every((u: any) => u.tipo_perfil === 'admin')).toBe(true);
    await request(app).get('/api/admin/utilizadores?ativo=talvez').set(auth(admin)).expect(400);
  });

  it('desativa (termina as sessões) e reativa uma conta', async () => {
    const tel = '+244923555002';
    const id = (await execute(`INSERT INTO utilizador (telemovel, nome, email) VALUES (?, 'Conta a desativar', 'desativar@exemplo.com')`, [tel])).insertId;
    const token = await login('desativar@exemplo.com');
    await request(app).get('/api/eu').set(auth(token)).expect(200);

    const off = await request(app).patch(`/api/admin/utilizadores/${id}`).set(auth(admin)).send({ ativo: false }).expect(200);
    expect(off.body.data).toMatchObject({ ativo: false, atividade: { sessoes_ativas: 0 } });
    await request(app).get('/api/eu').set(auth(token)).expect(401);

    const on = await request(app).patch(`/api/admin/utilizadores/${id}`).set(auth(admin)).send({ ativo: true }).expect(200);
    expect(on.body.data.ativo).toBe(true);
  });

  it('não mexe na própria conta nem noutros admins', async () => {
    const adminId = (await queryOne(`SELECT id FROM utilizador WHERE email = ?`, [EMAIL.admin]))!.id;
    const self = await request(app).patch(`/api/admin/utilizadores/${adminId}`).set(auth(admin)).send({ ativo: false }).expect(400);
    expect(self.body.data.codigo).toBe('PROPRIA_CONTA');

    const outro = (await execute(`INSERT INTO utilizador (telemovel, nome, tipo_perfil) VALUES ('+244923555003', 'Outro Admin', 'admin')`)).insertId;
    await request(app).patch(`/api/admin/utilizadores/${outro}`).set(auth(admin)).send({ ativo: false }).expect(403);
    await request(app).patch('/api/admin/utilizadores/999999').set(auth(admin)).send({ ativo: false }).expect(404);
  });
});

describe('Administração · categorias', () => {
  it('cria, edita, desativa, recusa duplicados e apaga', async () => {
    const nova = { chave: 'jardineiro_teste', nome: 'Jardineiro (teste)', plural: 'jardineiros', icone: 'yard' };
    const c = await request(app).post('/api/admin/categorias').set(auth(admin)).send(nova).expect(201);
    expect(c.body.data).toMatchObject({ ...nova, ativa: true, em_destaque: false, profissionais: 0, pedidos: 0 });
    const id = c.body.data.id;

    const dup = await request(app).post('/api/admin/categorias').set(auth(admin)).send(nova).expect(409);
    expect(dup.body.data.codigo).toBe('DUPLICADO');
    await request(app).post('/api/admin/categorias').set(auth(admin)).send({ ...nova, chave: 'Com Espaços' }).expect(400);

    const off = await request(app).patch(`/api/admin/categorias/${id}`).set(auth(admin)).send({ ativa: false, ordem: 99 }).expect(200);
    expect(off.body.data).toMatchObject({ ativa: false, ordem: 99 });
    const publico = await request(app).get('/api/categorias').expect(200);
    expect(publico.body.data.some((x: any) => x.id === id)).toBe(false);
    const todas = await request(app).get('/api/admin/categorias').set(auth(admin)).expect(200);
    expect(todas.body.data.some((x: any) => x.id === id)).toBe(true);

    await request(app).patch(`/api/admin/categorias/${id}`).set(auth(admin)).send({}).expect(400);
    await request(app).delete(`/api/admin/categorias/${id}`).set(auth(admin)).expect(200);
    await request(app).patch(`/api/admin/categorias/${id}`).set(auth(admin)).send({ ativa: true }).expect(404);
  });

  it('não apaga uma categoria em uso', async () => {
    const r = await request(app).delete('/api/admin/categorias/2').set(auth(admin)).expect(409);
    expect(r.body.data.codigo).toBe('EM_USO');
  });
});

describe('Administração · perguntas frequentes', () => {
  it('cria, esconde, edita e apaga', async () => {
    const p = await request(app)
      .post('/api/admin/perguntas')
      .set(auth(admin))
      .send({ tema: 'Teste', pergunta: 'Como funciona o teste?', resposta: 'Funciona bem.' })
      .expect(201);
    const id = p.body.data.id;
    expect(p.body.data).toMatchObject({ ativa: true, ordem: 0 });

    await request(app).patch(`/api/admin/perguntas/${id}`).set(auth(admin)).send({ ativa: false, resposta: 'Funciona muito bem.' }).expect(200);
    const publico = await request(app).get('/api/ajuda/perguntas?tema=Teste').expect(200);
    expect(publico.body.data).toHaveLength(0);
    const todas = await request(app).get('/api/admin/perguntas?tema=Teste').set(auth(admin)).expect(200);
    expect(todas.body.data[0]).toMatchObject({ id, ativa: false, resposta: 'Funciona muito bem.' });

    await request(app).delete(`/api/admin/perguntas/${id}`).set(auth(admin)).expect(200);
    await request(app).delete(`/api/admin/perguntas/${id}`).set(auth(admin)).expect(404);
  });
});
