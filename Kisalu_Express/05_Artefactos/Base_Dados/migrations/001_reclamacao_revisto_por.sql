-- Guarda que admin atualizou cada reclamação (auditoria do painel de administração).
-- Idempotente: numa base criada com o create.sql atual a coluna já existe e nada muda.

SET @tem_coluna = (SELECT COUNT(*) FROM information_schema.columns
                    WHERE table_schema = DATABASE() AND table_name = 'reclamacao' AND column_name = 'revisto_por');

SET @sql = IF(@tem_coluna = 0,
  'ALTER TABLE reclamacao ADD COLUMN revisto_por INT UNSIGNED NULL AFTER resolvida_em, ADD CONSTRAINT fk_recl_admin FOREIGN KEY (revisto_por) REFERENCES utilizador(id) ON DELETE SET NULL',
  'DO 0');

PREPARE alterar FROM @sql;

EXECUTE alterar;

DEALLOCATE PREPARE alterar;
