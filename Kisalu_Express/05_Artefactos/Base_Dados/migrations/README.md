# Migrations

A API aplica estas migrations sozinha sempre que arranca (`src/config/migracoes.ts`):

1. cria a base `DB_NAME` se ainda não existir;
2. aplica o esquema inicial (`database/create.sql`, sem o `DROP/CREATE DATABASE`) se a base estiver vazia;
3. fora de produção, numa base acabada de criar, carrega os dados de exemplo (`database/populate.sql`);
4. aplica, por ordem de nome, cada ficheiro desta pasta que ainda não esteja na tabela `migracao`.

## Como adicionar uma alteração ao esquema

Crie um ficheiro novo com um número à frente, por exemplo `002_adicionar_nif_utilizador.sql`:

```sql
ALTER TABLE utilizador ADD COLUMN nif VARCHAR(20) NULL;
```

- Nunca altere uma migration já aplicada: crie outra.
- Não use `USE`, `CREATE DATABASE` nem `DROP DATABASE`: a base é a do `DB_NAME`.
- Triggers usam `DELIMITER $$` como no `create.sql`.
- Atualize também o `create.sql` (o esquema completo, entregue no projeto) para ficar igual.
- O MySQL não desfaz DDL numa transação: se uma migration falhar a meio, corrija a base à mão antes de voltar a arrancar.
