import { createApp } from './app';
import { env } from './config/env';
import { pool } from './config/db';
import { aplicarMigracoes } from './config/migracoes';
import { garantirContaAdmin } from './services/contaAdmin';

async function main() {
  await aplicarMigracoes(); // cria a base DB_NAME se faltar e aplica as migrations em falta
  await pool.query('SELECT 1'); // falha cedo se o MySQL não estiver acessível
  await garantirContaAdmin(env.admin); // conta de admin do .env (ADMIN_*), se definida
  createApp().listen(env.port, () => {
    console.log(`Kisalu Express API em http://localhost:${env.port}/api`);
    console.log(`Documentação Swagger em http://localhost:${env.port}/docs`);
  });
}

main().catch((err) => {
  console.error('Não foi possível arrancar a API:', err.message);
  process.exit(1);
});
