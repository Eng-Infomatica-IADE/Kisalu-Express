import fs from 'node:fs';
import path from 'node:path';
import mysql, { Connection, RowDataPacket } from 'mysql2/promise';
import { env, isProduction } from './env';
import { dividirSql } from '../utils/sql';

// Funciona igual a partir de src/config (tsx) e de dist/config (build): a pasta database/ fica na raiz
const PASTA_SQL = path.resolve(__dirname, '../../database');
const PASTA_MIGRACOES = path.join(PASTA_SQL, 'migrations');

/** Nome com que o esquema inicial (create.sql) fica registado na tabela migracao */
const ESQUEMA_INICIAL = '000_create.sql';
const DADOS_EXEMPLO = '000_populate.sql';
/** Última instrução do create.sql: se existe, o esquema inicial foi criado até ao fim */
const ULTIMO_OBJETO_DO_ESQUEMA = 'vw_comprovativo';

/** Bases internas do MySQL: a API nunca deve criar as suas tabelas aqui */
const BASES_DE_SISTEMA = ['mysql', 'sys', 'information_schema', 'performance_schema'];

type Log = (msg: string) => void;

/** Lê um ficheiro SQL sem as instruções que mudam de base (a base é sempre a do DB_NAME) */
function lerInstrucoes(ficheiro: string): string[] {
  return dividirSql(fs.readFileSync(ficheiro, 'utf8')).filter(
    (stmt) => !/^(DROP\s+DATABASE|CREATE\s+DATABASE|USE)\b/i.test(stmt),
  );
}

async function correrFicheiro(conn: Connection, ficheiro: string, nome: string) {
  for (const stmt of lerInstrucoes(ficheiro)) {
    try {
      await conn.query(stmt);
    } catch (e: any) {
      throw new Error(`Migration ${nome} falhou: ${e.message}\n${stmt.slice(0, 300)}`);
    }
  }
  await conn.query('INSERT INTO migracao (nome) VALUES (?)', [nome]);
}

/**
 * Cria a base de dados DB_NAME (se não existir) e aplica as migrations em falta:
 * create.sql numa base vazia, populate.sql fora de produção numa base nova
 * e depois cada ficheiro de database/migrations por ordem de nome.
 * Corre no arranque da API; um GET_LOCK impede que duas instâncias migrem ao mesmo tempo.
 */
export async function aplicarMigracoes(log: Log = console.log) {
  const { host, port, user, password, database } = env.db;

  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(`DB_NAME inválido: "${database}" (use só letras, números e _).`);
  }
  if (BASES_DE_SISTEMA.includes(database.toLowerCase())) {
    throw new Error(`DB_NAME="${database}" é uma base interna do MySQL. Use, por exemplo, DB_NAME=kisalu_express.`);
  }

  const conn = await mysql.createConnection({ host, port, user, password, charset: 'utf8mb4' });
  try {
    try {
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
    } catch (e: any) {
      if (e.code === 'ER_DBACCESS_DENIED_ERROR') {
        throw new Error(
          `O utilizador "${user}" não pode criar nem usar a base "${database}". ` +
            `Como root, corra: GRANT ALL PRIVILEGES ON \`${database}\`.* TO '${user}'@'%'; ` +
            'ou use no .env um utilizador com essa permissão.',
        );
      }
      throw e;
    }
    await conn.query(`USE \`${database}\``);
    await conn.query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
    await conn.query("SET time_zone = '+00:00'");

    const [lock] = await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?, 120) AS ok', [`migracoes_${database}`]);
    if (lock[0].ok !== 1) throw new Error('Outra instância está a aplicar as migrations há mais de 2 minutos.');

    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS migracao (
          nome        VARCHAR(255) NOT NULL PRIMARY KEY,
          aplicada_em DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`);

      const [linhas] = await conn.query<RowDataPacket[]>('SELECT nome FROM migracao');
      const aplicadas = new Set(linhas.map((l) => l.nome as string));

      if (!aplicadas.has(ESQUEMA_INICIAL)) {
        // Base criada antes deste sistema (com npm run db:reset): o esquema já lá está, só fica registado
        const [tabelas] = await conn.query<RowDataPacket[]>(
          "SELECT 1 FROM information_schema.tables WHERE table_schema = ? AND table_name = 'utilizador'",
          [database],
        );
        if (tabelas.length) {
          // A tabela pode existir de um create.sql que falhou a meio: só se aceita o esquema
          // se também lá estiver o último objeto que o create.sql cria
          const [fim] = await conn.query<RowDataPacket[]>(
            'SELECT 1 FROM information_schema.views WHERE table_schema = ? AND table_name = ?',
            [database, ULTIMO_OBJETO_DO_ESQUEMA],
          );
          if (!fim.length) {
            throw new Error(
              `A base "${database}" tem tabelas mas o esquema está incompleto ` +
                `(falta a vista ${ULTIMO_OBJETO_DO_ESQUEMA}): o create.sql deve ter falhado a meio. ` +
                `Corrija a causa e apague a base (DROP DATABASE \`${database}\`) para a API a criar de novo.`,
            );
          }
          await conn.query('INSERT INTO migracao (nome) VALUES (?), (?)', [ESQUEMA_INICIAL, DADOS_EXEMPLO]);
          log(`Base "${database}" já tinha o esquema: ficou registado como aplicado.`);
        } else {
          log(`A criar o esquema da base "${database}" (create.sql)...`);
          await correrFicheiro(conn, path.join(PASTA_SQL, 'create.sql'), ESQUEMA_INICIAL);
          if (!isProduction) {
            log('A carregar os dados de exemplo (populate.sql)...');
            await correrFicheiro(conn, path.join(PASTA_SQL, 'populate.sql'), DADOS_EXEMPLO);
          }
        }
        aplicadas.add(ESQUEMA_INICIAL);
      }

      const pendentes = fs.existsSync(PASTA_MIGRACOES)
        ? fs.readdirSync(PASTA_MIGRACOES).filter((f) => f.endsWith('.sql') && !aplicadas.has(f)).sort()
        : [];
      for (const f of pendentes) {
        log(`A aplicar a migration ${f}...`);
        await correrFicheiro(conn, path.join(PASTA_MIGRACOES, f), f);
      }
      if (!pendentes.length) log(`Base "${database}" atualizada: sem migrations por aplicar.`);
    } finally {
      await conn.query('SELECT RELEASE_LOCK(?)', [`migracoes_${database}`]);
    }
  } finally {
    await conn.end();
  }
}
