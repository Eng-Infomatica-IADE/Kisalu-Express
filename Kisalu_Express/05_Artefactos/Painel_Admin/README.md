# Kisalu Admin

Painel de administração da **Kisalu Express**, em Angular 21. Usa a `kisalu-api`.
O guia completo está em [`FRONTEND-ADMIN-ANGULAR.md`](./FRONTEND-ADMIN-ANGULAR.md).

## Começar

```bash
npm install
npm start            # http://localhost:4200, API em http://localhost:3000/api
```

Na API, `CORS_ORIGINS` tem de aceitar `http://localhost:4200` (ou ficar vazio em desenvolvimento).
Em alternativa, use o proxy: em `src/environments/environment.development.ts` ponha `apiUrl: '/api'` e corra `npx ng serve --proxy-config proxy.conf.json`.

Para entrar, use a conta de admin definida no `.env` da API (`ADMIN_EMAIL` / `ADMIN_SENHA`).

## Scripts

| Comando              | O que faz                                        |
| -------------------- | ------------------------------------------------ |
| `npm start`          | Servidor de desenvolvimento                      |
| `npm run build:prod` | Build de produção em `dist/kisalu-admin/browser` |
| `npm run test:ci`    | Testes unitários (Vitest), uma vez               |
| `npm test`           | Testes unitários em modo watch                   |
| `npm run e2e`        | Testes E2E (Playwright) contra a API simulada    |
| `npm run lint`       | ESLint (`angular-eslint`)                        |
| `npm run format`     | Prettier                                         |

Os E2E usam o Chromium do Playwright (`npx playwright install chromium`). Para usar o Chrome instalado: `PW_CHANNEL=chrome npm run e2e`.

## Arquitetura

```
src/app/
  core/        api (tipos, paginação), auth (sessão, guards, inatividade), http (interceptors), ui, forms
  features/    uma pasta por área: login, inicio, verificacoes, reclamacoes, pedidos,
               utilizadores, catalogo, ajuda, conta (cada uma com o seu serviço e páginas, em lazy)
  layout/      shell: barra lateral + topo
  shared/      modelos da API, rótulos, pipes (Kz, telemóvel, tempo relativo), componentes
e2e/           Playwright + API simulada (e2e/api-simulada.ts)
```

- Componentes standalone, `OnPush`, signals, sem `zone.js` (zoneless).
- **Sessão:** o token fica em `sessionStorage` (`kisalu.admin.token`) e desaparece ao fechar o separador. No arranque, `GET /eu` confirma a sessão. Um `401` termina a sessão (`/login?expirou=1`), e 30 minutos sem interação também.
- **Interceptors:** `authInterceptor` (Bearer, só para a API), `respostaInterceptor` (desembrulha `data`), `erroInterceptor` (normaliza em `ErroApi`).
- **Imagens privadas** (documentos, selfies, fotos de reclamações): pedidas com o token e mostradas por `blob:`, que é revogado ao sair do ecrã.
- Nenhum `[innerHTML]`: o texto dos utilizadores é sempre mostrado por interpolação.

## Identidade visual

As cores, o fundo creme, os cartões arredondados, o pino "K" e o cartão escuro "Confirmação por QR" vêm da app Kisalu (`identidade visual.png`). O layout de dashboard (barra lateral, cartões de KPI, gráfico de barras) segue `design inspiration.png`. O painel tem tema claro e escuro (`prefers-color-scheme`), e os tokens estão em `src/styles.scss`.

## Deploy

```bash
docker build -t kisalu-admin .
docker run -p 8080:80 kisalu-admin
```

O Nginx (`nginx.conf` + `nginx-headers.conf`) serve a SPA com fallback para `index.html` e CSP. Antes de publicar:

1. Ajuste `apiUrl` em `src/environments/environment.ts` e o domínio da API na CSP.
2. Na API, junte o domínio do painel a `CORS_ORIGINS`.
3. Use HTTPS no painel e na API.

## Notas

- Os modelos de pedido, proposta, comprovativo e perfil público (`src/app/shared/models/index.ts`) seguem o `CONTRATO-APP.md` (secções 1 e 6). O `historico` do detalhe do pedido não tem forma fixada no contrato e é lido com defesa.
- Os E2E correm contra uma API simulada. Para os correr contra a `kisalu-api` real, retire `instalarApi(page)` dos testes e use `apiUrl` com a API em modo de teste.
