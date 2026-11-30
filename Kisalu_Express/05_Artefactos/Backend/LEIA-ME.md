# Backend (API Kisalu Express)

Cópia do repositório de origem **kisalu-api** (<https://github.com/Eng-Infomatica-IADE/kisalu-api>), sem o `.env`. O `dados.env` está aqui com a mesma estrutura do original, mas com `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD` e os dados da conta de admin em branco, porque este repositório é público.

O SQL (criação, dados de teste, consultas e migrations) está em `../Base_Dados`. Para correr a API a partir desta pasta, copie `../Base_Dados` para `database/` (a API aplica o `create.sql`, o `populate.sql` e as `migrations/` sozinha no arranque) ou use diretamente o repositório original. Copie `.env.example` para `.env` e preencha os valores. A API publicada está em <https://api.kisalu.malavo.tech/api>.
