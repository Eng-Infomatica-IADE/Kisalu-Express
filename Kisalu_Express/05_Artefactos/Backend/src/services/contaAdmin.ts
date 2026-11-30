import { z } from 'zod';
import { Db, execute, pool, query } from '../config/db';
import { telemovelAngolano } from '../utils/validacoes';
import { hashSenha, SENHA_MIN, verificarSenha } from '../utils/senha';

export interface DadosAdmin {
  email?: string;
  telemovel?: string;
  nome?: string;
  senha?: string;
}

const esquema = z.object({
  telemovel: telemovelAngolano,
  email: z.string().trim().toLowerCase().pipe(z.string().email().max(150)).optional(),
  nome: z.string().trim().min(2).max(100).default('Administrador'),
  senha: z.string().min(SENHA_MIN, `tem de ter pelo menos ${SENHA_MIN} caracteres`).max(200).optional(),
});

type Log = (msg: string) => void;

/**
 * Garante que a conta de admin definida no .env (ADMIN_TELEMOVEL, ADMIN_EMAIL, ADMIN_NOME) existe.
 * - Sem ADMIN_TELEMOVEL nem ADMIN_EMAIL: não faz nada.
 * - Se já há uma conta com esse telemóvel ou email: passa a admin (e fica ativa).
 * - Senão: cria a conta de admin.
 * - Com ADMIN_SENHA: guarda o hash da senha (só se mudou), para entrar em POST /auth/admin/login.
 *   Sem ADMIN_SENHA, a senha guardada mantém-se. O código por email ou SMS continua a funcionar.
 */
export async function garantirContaAdmin(dados: DadosAdmin, db: Db = pool, log: Log = console.log) {
  const vazio = (v?: string) => v === undefined || v.trim() === '';
  if (vazio(dados.telemovel) && vazio(dados.email)) return null;
  if (vazio(dados.telemovel)) throw new Error('Defina ADMIN_TELEMOVEL no .env (a conta precisa de um telemóvel).');

  const r = esquema.safeParse({
    telemovel: dados.telemovel,
    email: vazio(dados.email) ? undefined : dados.email,
    nome: vazio(dados.nome) ? undefined : dados.nome,
    senha: vazio(dados.senha) ? undefined : dados.senha,
  });
  if (!r.success) {
    const erros = r.error.issues.map((i) => `ADMIN_${String(i.path[0]).toUpperCase()}: ${i.message}`).join('; ');
    throw new Error(`Conta de admin do .env inválida. ${erros}`);
  }
  const { telemovel, email, nome, senha } = r.data;
  if (senha && !email) throw new Error('Defina ADMIN_EMAIL no .env: a entrada com senha é feita com o email.');

  const contas = await query<{ id: number; email: string | null; tipo_perfil: string; ativo: boolean; senha_hash: string | null }>(
    `SELECT id, email, tipo_perfil, ativo, senha_hash FROM utilizador WHERE telemovel = ? OR (email IS NOT NULL AND email = ?)`,
    [telemovel, email ?? null],
    db,
  );
  if (contas.length > 1) {
    throw new Error(
      `ADMIN_TELEMOVEL (${telemovel}) e ADMIN_EMAIL (${email}) pertencem a contas diferentes. Use os dados de uma só conta.`,
    );
  }

  const conta = contas[0];
  if (!conta) {
    const ins = await execute(
      `INSERT INTO utilizador (email, telemovel, nome, tipo_perfil, senha_hash, consentimento_rgpd_em) VALUES (?, ?, ?, 'admin', ?, NOW())`,
      [email ?? null, telemovel, nome, senha ? await hashSenha(senha) : null],
      db,
    );
    log(`Conta de admin criada: ${email ?? telemovel}.`);
    return ins.insertId;
  }

  // ADMIN_EMAIL manda: é com ele que se entra em /auth/admin/login. Nenhuma outra conta o usa
  // (verificado acima), por isso a conta encontrada pelo telemóvel passa a ter este email.
  const mudaEmail = !!email && conta.email !== email;
  if (conta.tipo_perfil !== 'admin' || !conta.ativo || mudaEmail) {
    await execute(
      `UPDATE utilizador SET tipo_perfil = 'admin', ativo = TRUE, email = COALESCE(?, email), nome = COALESCE(nome, ?) WHERE id = ?`,
      [email ?? null, nome, conta.id],
      db,
    );
    if (conta.tipo_perfil !== 'admin' || !conta.ativo) log(`Conta ${email ?? telemovel} passou a admin.`);
    if (mudaEmail && conta.email) log(`Email da conta de admin mudou de ${conta.email} para ${email} (ADMIN_EMAIL).`);
  }
  // O hash muda a cada cálculo (salt aleatório): só se grava quando a senha do .env é outra
  if (senha && !(await verificarSenha(senha, conta.senha_hash))) {
    await execute(`UPDATE utilizador SET senha_hash = ? WHERE id = ?`, [await hashSenha(senha), conta.id], db);
    log(`Senha da conta de admin ${email} atualizada a partir do .env.`);
  }
  return conta.id;
}
