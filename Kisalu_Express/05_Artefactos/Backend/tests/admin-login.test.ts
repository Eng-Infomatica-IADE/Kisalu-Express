import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execute, pool, queryOne } from '../src/config/db';
import { garantirContaAdmin } from '../src/services/contaAdmin';
import { hashSenha } from '../src/utils/senha';
import { app, auth, EMAIL, TEL } from './helpers';

afterAll(() => pool.end());

const semLog = () => {};
const SENHA = 'senha-do-admin-123';
const entrar = (email: string, senha: string) => request(app).post('/api/auth/admin/login').send({ email, senha });

beforeAll(async () => {
  await garantirContaAdmin({ email: EMAIL.admin, telemovel: TEL.admin, senha: SENHA }, pool, semLog);
});

describe('Admin · entrada com email e senha', () => {
  it('entra, recebe um token de admin e acede ao painel', async () => {
    const r = await entrar(EMAIL.admin, SENHA).expect(200);
    const d = r.body.data;
    expect(d.perfil_ativo).toBe('admin');
    expect(d.expira_em_horas).toBe(12);
    expect(d.utilizador.tipo_perfil).toBe('admin');
    await request(app).get('/api/admin/resumo').set(auth(d.token)).expect(200);

    // Sessão curta: expira daqui a ~12 horas, não 30 dias
    const sessao = await queryOne<{ horas: number }>(
      `SELECT TIMESTAMPDIFF(HOUR, NOW(), expira_em) AS horas FROM sessao ORDER BY id DESC LIMIT 1`,
    );
    expect(Number(sessao!.horas)).toBeGreaterThanOrEqual(11);
    expect(Number(sessao!.horas)).toBeLessThanOrEqual(12);
  });

  it('aceita o email com maiúsculas e espaços', async () => {
    await entrar('  Admin@Exemplo.com ', SENHA).expect(200);
  });

  it('guarda só o hash, nunca a senha', async () => {
    const u = await queryOne<{ senha_hash: string }>(`SELECT senha_hash FROM utilizador WHERE email = ?`, [EMAIL.admin]);
    expect(u!.senha_hash).toMatch(/^scrypt\$/);
    expect(u!.senha_hash).not.toContain(SENHA);
  });

  it('dá o mesmo erro para senha errada e para email sem conta', async () => {
    const errada = await entrar(EMAIL.admin, 'outra-senha-qualquer').expect(401);
    const semConta = await entrar('ninguem@exemplo.com', SENHA).expect(401);
    expect(errada.body.data.codigo).toBe('CREDENCIAIS_INVALIDAS');
    expect(semConta.body.data.codigo).toBe('CREDENCIAIS_INVALIDAS');
    expect(errada.body.detail).toBe(semConta.body.detail);
  });

  it('recusa uma conta que não é admin, mesmo com a senha certa', async () => {
    await execute(`UPDATE utilizador SET senha_hash = ? WHERE email = ?`, [await hashSenha(SENHA), EMAIL.maria]);
    const r = await entrar(EMAIL.maria, SENHA).expect(401);
    expect(r.body.data.codigo).toBe('CREDENCIAIS_INVALIDAS');
    await execute(`UPDATE utilizador SET senha_hash = NULL WHERE email = ?`, [EMAIL.maria]);
  });

  it('recusa um admin sem senha definida', async () => {
    await execute(`INSERT INTO utilizador (telemovel, email, nome, tipo_perfil) VALUES ('+244923777001', 'semsenha@kisalu.ao', 'Sem Senha', 'admin')`);
    await entrar('semsenha@kisalu.ao', SENHA).expect(401);
  });

  it('recusa um admin desativado', async () => {
    await garantirContaAdmin({ telemovel: '+244923777002', email: 'inativo@kisalu.ao', senha: SENHA }, pool, semLog);
    await execute(`UPDATE utilizador SET ativo = FALSE WHERE email = 'inativo@kisalu.ao'`);
    await entrar('inativo@kisalu.ao', SENHA).expect(401);
  });

  it('bloqueia depois de 5 tentativas erradas, mesmo com a senha certa', async () => {
    await garantirContaAdmin({ telemovel: '+244923777003', email: 'bloqueio@kisalu.ao', senha: SENHA }, pool, semLog);
    for (let i = 0; i < 5; i++) await entrar('bloqueio@kisalu.ao', 'senha-errada-000').expect(401);
    const r = await entrar('bloqueio@kisalu.ao', SENHA).expect(429);
    expect(r.body.data.codigo).toBe('DEMASIADOS_PEDIDOS');
  });

  it('uma entrada certa recomeça a contagem de tentativas erradas', async () => {
    await garantirContaAdmin({ telemovel: '+244923777004', email: 'contagem@kisalu.ao', senha: SENHA }, pool, semLog);
    for (let i = 0; i < 4; i++) await entrar('contagem@kisalu.ao', 'senha-errada-000').expect(401);
    await entrar('contagem@kisalu.ao', SENHA).expect(200);
    for (let i = 0; i < 4; i++) await entrar('contagem@kisalu.ao', 'senha-errada-000').expect(401);
    await entrar('contagem@kisalu.ao', SENHA).expect(200);
  });

  it('valida o corpo do pedido', async () => {
    await request(app).post('/api/auth/admin/login').send({ email: EMAIL.admin }).expect(400);
    await request(app).post('/api/auth/admin/login').send({ email: 'nao-e-email', senha: SENHA }).expect(400);
  });
});

describe('Admin · senha do .env (ADMIN_SENHA)', () => {
  it('recusa senhas com menos de 12 caracteres', async () => {
    await expect(garantirContaAdmin({ email: EMAIL.admin, telemovel: TEL.admin, senha: 'curta' }, pool, semLog)).rejects.toThrow(
      /ADMIN_SENHA/,
    );
  });

  it('exige ADMIN_EMAIL quando há senha', async () => {
    await expect(garantirContaAdmin({ telemovel: '+244923777005', senha: SENHA }, pool, semLog)).rejects.toThrow(/ADMIN_EMAIL/);
  });

  it('não volta a gravar o hash se a senha não mudou, e troca-o quando muda', async () => {
    const hashDe = async () =>
      (await queryOne<{ senha_hash: string }>(`SELECT senha_hash FROM utilizador WHERE email = ?`, [EMAIL.admin]))!.senha_hash;
    const antes = await hashDe();
    await garantirContaAdmin({ email: EMAIL.admin, telemovel: TEL.admin, senha: SENHA }, pool, semLog);
    expect(await hashDe()).toBe(antes);

    const nova = 'outra-senha-do-admin-456';
    await garantirContaAdmin({ email: EMAIL.admin, telemovel: TEL.admin, senha: nova }, pool, semLog);
    expect(await hashDe()).not.toBe(antes);
    await entrar(EMAIL.admin, SENHA).expect(401);
    await entrar(EMAIL.admin, nova).expect(200);
  });

  it('sem ADMIN_SENHA mantém a senha guardada', async () => {
    await garantirContaAdmin({ email: EMAIL.admin, telemovel: TEL.admin }, pool, semLog);
    await entrar(EMAIL.admin, 'outra-senha-do-admin-456').expect(200);
  });

  it('o admin continua a poder entrar pelo código do email', async () => {
    const pedir = await request(app).post('/api/auth/codigo/pedir').send({ email: EMAIL.admin }).expect(200);
    const r = await request(app)
      .post('/api/auth/codigo/verificar')
      .send({ email: EMAIL.admin, codigo: pedir.body.data.codigo_dev })
      .expect(200);
    expect(r.body.data.perfil_ativo).toBe('admin');
  });
});
