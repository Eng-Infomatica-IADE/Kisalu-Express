-- Entrada do admin com email e senha (POST /auth/admin/login), sem código por email ou SMS.
-- 1) utilizador.senha_hash: hash scrypt da senha (só usado por contas de admin; NULL nas outras).
-- 2) tentativa_login_admin: regista as tentativas, para limitar a força bruta e para auditoria.
-- Idempotente: numa base criada com o create.sql atual nada muda.

SET @tem_coluna = (SELECT COUNT(*) FROM information_schema.columns
                    WHERE table_schema = DATABASE() AND table_name = 'utilizador' AND column_name = 'senha_hash');

SET @sql = IF(@tem_coluna = 0,
  'ALTER TABLE utilizador ADD COLUMN senha_hash VARCHAR(255) NULL AFTER tipo_perfil',
  'DO 0');

PREPARE alterar FROM @sql;

EXECUTE alterar;

DEALLOCATE PREPARE alterar;

CREATE TABLE IF NOT EXISTS tentativa_login_admin (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(150) NOT NULL,
  ip         VARCHAR(45)  NULL,
  sucesso    BOOLEAN      NOT NULL,
  criado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tentativa_email (email, criado_em)
) ENGINE=InnoDB;
