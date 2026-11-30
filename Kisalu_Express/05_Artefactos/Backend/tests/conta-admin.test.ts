import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execute, pool, queryOne } from '../src/config/db';
import { garantirContaAdmin } from '../src/services/contaAdmin';
import { app, auth, login, EMAIL, TEL } from './helpers';

afterAll(() => pool.end());

const semLog = () => {};
const perfilDe = (telemovel: string) =>
  queryOne<{ tipo_perfil: string; email: string | null; nome: string | null }>(
    `SELECT tipo_perfil, email, nome FROM utilizador WHERE telemovel = ?`,
    [telemovel],
  );

describe('Conta de admin do .env (ADMIN_*)', () => {
  it('sem ADMIN_TELEMOVEL nem ADMIN_EMAIL não faz nada', async () => {
    expect(await garantirContaAdmin({ email: '', telemovel: '', nome: '' }, pool, semLog)).toBeNull();
  });

  it('cria a conta e permite entrar como admin pelo código do email', async () => {
    const id = await garantirContaAdmin({ email: 'Chefe@Kisalu.ao', telemovel: '923 111 222', nome: 'Chefe' }, pool, semLog);
    expect(id).toBeGreaterThan(0);
    expect(await perfilDe('+244923111222')).toMatchObject({ tipo_perfil: 'admin', email: 'chefe@kisalu.ao', nome: 'Chefe' });

    const token = await login('chefe@kisalu.ao');
    await request(app).get('/api/admin/verificacoes').set(auth(token)).expect(200);
  });

  it('é idempotente: correr de novo não cria outra conta', async () => {
    const a = await garantirContaAdmin({ email: 'chefe@kisalu.ao', telemovel: '+244923111222' }, pool, semLog);
    const b = await garantirContaAdmin({ email: 'chefe@kisalu.ao', telemovel: '+244923111222' }, pool, semLog);
    expect(a).toBe(b);
  });

  it('promove a admin uma conta que já existe', async () => {
    await execute(`INSERT INTO utilizador (telemovel, nome, tipo_perfil) VALUES ('+244923111333', 'Futuro Admin', 'cliente')`);
    await garantirContaAdmin({ telemovel: '+244923111333', email: 'futuro@kisalu.ao' }, pool, semLog);
    expect(await perfilDe('+244923111333')).toMatchObject({ tipo_perfil: 'admin', email: 'futuro@kisalu.ao', nome: 'Futuro Admin' });
  });

  it('acerta o email de uma conta encontrada pelo telemóvel que tinha outro email', async () => {
    await execute(`INSERT INTO utilizador (telemovel, email, nome, tipo_perfil) VALUES ('+244923111444', 'antigo@kisalu.ao', 'Admin Antigo', 'admin')`);
    await garantirContaAdmin({ telemovel: '+244923111444', email: 'novo@kisalu.ao', senha: 'senha-do-admin-123' }, pool, semLog);
    expect(await perfilDe('+244923111444')).toMatchObject({ tipo_perfil: 'admin', email: 'novo@kisalu.ao' });
    await request(app).post('/api/auth/admin/login').send({ email: 'novo@kisalu.ao', senha: 'senha-do-admin-123' }).expect(200);
  });

  it('recusa telemóvel e email de contas diferentes', async () => {
    await expect(garantirContaAdmin({ telemovel: TEL.maria, email: EMAIL.joaquim }, pool, semLog)).rejects.toThrow(/contas diferentes/);
  });

  it('recusa dados inválidos ou só o email', async () => {
    await expect(garantirContaAdmin({ telemovel: '12345' }, pool, semLog)).rejects.toThrow(/ADMIN_TELEMOVEL/);
    await expect(garantirContaAdmin({ email: 'x@y.ao' }, pool, semLog)).rejects.toThrow(/ADMIN_TELEMOVEL/);
  });
});
