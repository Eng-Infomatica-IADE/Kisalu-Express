import { randomBytes, scrypt as scryptCb, ScryptOptions, timingSafeEqual } from 'node:crypto';

/** Tamanho mínimo da senha do admin */
export const SENHA_MIN = 12;

// Parâmetros do scrypt (N = 2^15): ~50–100 ms por verificação, o que torna os ataques por força bruta caros
const N = 32768;
const R = 8;
const P = 1;
const TAMANHO = 64;
const maxmem = 128 * N * R * 2; // memória que o scrypt precisa, com folga

function scrypt(senha: string, salt: Buffer, opcoes: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(senha.normalize('NFKC'), salt, TAMANHO, opcoes, (err, chave) => (err ? reject(err) : resolve(chave))),
  );
}

/** Devolve o hash no formato scrypt$N$r$p$salt$hash (salt e hash em base64url). Nunca guardar a senha em claro. */
export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const chave = await scrypt(senha, salt, { N, r: R, p: P, maxmem });
  return ['scrypt', N, R, P, salt.toString('base64url'), chave.toString('base64url')].join('$');
}

/** Compara a senha com o hash em tempo constante. Um hash vazio ou mal formado dá sempre false. */
export async function verificarSenha(senha: string, guardado: string | null | undefined): Promise<boolean> {
  const partes = (guardado ?? '').split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [n, r, p] = partes.slice(1, 4).map(Number);
  const salt = Buffer.from(partes[4], 'base64url');
  const esperado = Buffer.from(partes[5], 'base64url');
  if (![n, r, p].every(Number.isInteger) || esperado.length !== TAMANHO) return false;
  const chave = await scrypt(senha, salt, { N: n, r, p, maxmem: 128 * n * r * 2 });
  return timingSafeEqual(chave, esperado);
}

/**
 * Hash de uma senha qualquer, usado quando o email não existe: a verificação demora o mesmo tempo
 * e a resposta não revela que contas existem.
 */
let hashFicticio: Promise<string> | null = null;
export const hashSenhaFicticio = () => (hashFicticio ??= hashSenha(randomBytes(16).toString('hex')));
