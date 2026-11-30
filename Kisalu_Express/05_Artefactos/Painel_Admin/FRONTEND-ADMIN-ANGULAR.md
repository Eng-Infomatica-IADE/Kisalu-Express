# Guia do frontend de administração (Angular) · Kisalu Express

Este guia define como construir o **painel de administração** da Kisalu Express em **Angular**, ligado à `kisalu-api`.
Explica a arquitetura, a autenticação, os contratos da API, os ecrãs, as regras de negócio, a segurança, os testes e o deploy.
Tudo o que aqui está foi tirado do código da API (`src/modules/admin.ts`, `src/modules/auth.ts`, `src/utils/*`). Se a API mudar, este guia deve mudar com ela.

> Documentação viva da API: `http://<host>:3000/docs` (Swagger) e `http://<host>:3000/docs.json` (OpenAPI).
> Contratos JSON partilhados com a app móvel: [`CONTRATO-APP.md`](./CONTRATO-APP.md).

---

## Índice

1. [Objetivo e âmbito](#1-objetivo-e-âmbito)
2. [Stack e versões](#2-stack-e-versões)
3. [Criação do projeto](#3-criação-do-projeto)
4. [Estrutura de pastas](#4-estrutura-de-pastas)
5. [Configuração de ambientes e CORS](#5-configuração-de-ambientes-e-cors)
6. [Convenções da API](#6-convenções-da-api)
7. [Autenticação e sessão](#7-autenticação-e-sessão)
8. [Camada HTTP: interceptors e serviços](#8-camada-http-interceptors-e-serviços)
9. [Modelos TypeScript](#9-modelos-typescript)
10. [Rotas e guards](#10-rotas-e-guards)
11. [Ecrãs](#11-ecrãs)
12. [Imagens privadas](#12-imagens-privadas)
13. [Paginação e filtros](#13-paginação-e-filtros)
14. [Erros e mensagens](#14-erros-e-mensagens)
15. [UI/UX, acessibilidade e idioma](#15-uiux-acessibilidade-e-idioma)
16. [Segurança](#16-segurança)
17. [Testes](#17-testes)
18. [Build e deploy](#18-build-e-deploy)
19. [Limitações atuais da API e evoluções](#19-limitações-atuais-da-api-e-evoluções)
20. [Checklist de entrega](#20-checklist-de-entrega)

---

## 1. Objetivo e âmbito

O painel é usado pela equipa da Kisalu Express (perfil `admin`) para:

| Área | O que o admin faz | Requisito |
|---|---|---|
| **Início (dashboard)** | Ver os números do dia: verificações pendentes, reclamações abertas e fora do prazo, contas, pedidos, serviços do mês | |
| **Verificações de identidade** | Ver os pedidos de verificação dos profissionais, ver o documento e a fotografia do rosto, aprovar (atribui o selo **Verificado**) ou rejeitar com motivo | RF verificação |
| **Reclamações** | Acompanhar as reclamações dos clientes e profissionais, ver a foto, passar a "em análise", resolver ou rejeitar com uma resolução escrita | RF11 |
| **Consulta de pedidos** | Abrir o pedido associado a uma reclamação e o seu comprovativo | RF10, RF17 |
| **Utilizadores** | Pesquisar contas, ver a ficha com a atividade, desativar e reativar contas | RNF10 |
| **Catálogo** | Criar, editar, desativar e apagar categorias de serviço | RF02 |
| **Ajuda** | Gerir as perguntas frequentes | RF16 |
| **Conta** | Entrar, ver os seus dados, terminar sessão | RF01 |

Fora do âmbito (ver [secção 19](#19-limitações-atuais-da-api-e-evoluções)): promover contas a admin (faz-se pelo `.env` da API) e sessão por cookie.

**Público:** só contas com `tipo_perfil = 'admin'`. Clientes e profissionais **nunca** entram no painel.

---

## 2. Stack e versões

| Peça | Escolha | Porquê |
|---|---|---|
| Framework | **Angular ≥ 20** (versão estável mais recente) | Standalone components, signals, novo control flow (`@if`, `@for`) |
| Linguagem | TypeScript em modo `strict` | Os modelos espelham os contratos da API |
| UI | **Angular Material** + CDK | Tabelas, paginação, diálogos e formulários acessíveis prontos a usar |
| Estado | **Signals** (`signal`, `computed`, `resource`/`httpResource` quando estável) | Simples, sem NgRx para um painel deste tamanho |
| HTTP | `HttpClient` com `provideHttpClient(withInterceptors(...))` | Interceptors funcionais |
| Formulários | **Reactive Forms** tipados | Validação igual à da API |
| Datas | `DatePipe` com locale `pt` / `pt-AO` | A API devolve ISO 8601 em UTC |
| Testes | Vitest ou Karma/Jasmine (o default do CLI) + **Playwright** para E2E | |
| Qualidade | ESLint (`@angular-eslint`), Prettier | |

Não usar: `NgModule`s novos, `any` nos modelos, `zone.js`-dependências desnecessárias (preferir `provideZonelessChangeDetection()` se a versão o tiver estável).

---

## 3. Criação do projeto

```bash
npm i -g @angular/cli
ng new kisalu-admin --style=scss --routing --ssr=false
cd kisalu-admin
ng add @angular/material          # tema, tipografia e animações
ng add @angular-eslint/schematics
```

Recomendações no `angular.json`/`tsconfig.json`:
- `"strict": true`, `"strictTemplates": true`.
- `budgets` de produção: aviso a 500 kB, erro a 1 MB no bundle inicial.
- Locale: `ng add @angular/localize` não é obrigatório; basta registar o locale português (ver [secção 15](#15-uiux-acessibilidade-e-idioma)).

O repositório do frontend é **separado** da API (por exemplo `kisalu-admin/`), ao lado de `kisalu-api/`.

---

## 4. Estrutura de pastas

```
src/
  app/
    app.config.ts             providers globais (router, http, interceptors, locale)
    app.routes.ts             rotas de topo
    core/                     uma só instância na app
      api/
        api.types.ts          Resposta<T>, ErroApi, Paginacao
        api-url.ts            token de injeção com a base da API
      auth/
        auth.service.ts       login, sessão, utilizador atual (signals)
        token.storage.ts      guardar/ler o token
        auth.interceptor.ts   Authorization: Bearer
        admin.guard.ts        só deixa passar tipo_perfil === 'admin'
      http/
        resposta.interceptor.ts   desembrulha { data } e normaliza erros
        erro.interceptor.ts       401 → logout, mensagens globais
      ui/
        notificacao.service.ts    MatSnackBar centralizado
    features/
      login/
        login.page.ts
      inicio/
        inicio.service.ts
        inicio.page.ts            dashboard (GET /admin/resumo)
      verificacoes/
        verificacoes.service.ts
        verificacoes-lista.page.ts
        verificacao-detalhe.page.ts
        decidir-verificacao.dialog.ts
      reclamacoes/
        reclamacoes.service.ts
        reclamacoes-lista.page.ts
        reclamacao-detalhe.page.ts
        atualizar-reclamacao.dialog.ts
      pedidos/
        pedidos.service.ts
        pedido-detalhe.page.ts
      utilizadores/
        utilizadores.service.ts
        utilizadores-lista.page.ts
        utilizador-detalhe.page.ts
      catalogo/
        categorias.service.ts
        categorias.page.ts
        categoria-form.dialog.ts
      ajuda/
        perguntas.service.ts
        perguntas.page.ts
        pergunta-form.dialog.ts
      conta/
        conta.page.ts
    shared/
      components/
        imagem-privada.component.ts
        estado-chip.component.ts
        vazio.component.ts
      pipes/
        telemovel.pipe.ts
        kz.pipe.ts
      models/                  interfaces da API (secção 9)
    layout/
      shell.component.ts       barra lateral + topo + <router-outlet>
  environments/
    environment.ts
    environment.development.ts
```

Regras:
- **Uma feature = uma pasta**, com o seu serviço e as suas páginas, carregada com `loadComponent`/`loadChildren` (lazy).
- Componentes **standalone**, `ChangeDetectionStrategy.OnPush`, `inject()` em vez de construtores.
- As páginas não chamam `HttpClient` diretamente: usam o serviço da feature.

---

## 5. Configuração de ambientes e CORS

`src/environments/environment.development.ts`:

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
};
```

`src/environments/environment.ts` (produção):

```ts
export const environment = {
  production: true,
  apiUrl: 'https://api.kisalu.ao/api', // ajustar ao domínio real
};
```

**CORS na API:** a API só aceita as origens listadas em `CORS_ORIGINS` (no `.env` da API).
- Desenvolvimento: `CORS_ORIGINS` vazio aceita tudo; ou defina `CORS_ORIGINS=http://localhost:4200`.
- Produção: **obrigatório** incluir o domínio do painel, por exemplo `CORS_ORIGINS=https://admin.kisalu.ao,https://app.kisalu.ao`. Sem isso a API recusa os pedidos do browser.

Alternativa em desenvolvimento: `proxy.conf.json` do Angular CLI (`/api → http://localhost:3000`) e `apiUrl: '/api'`.

---

## 6. Convenções da API

### 6.1 Formato único de resposta

**Todas** as respostas em `/api` vêm embrulhadas assim (sucesso e erro):

```json
{
  "title": "Sucesso",
  "status": 200,
  "detail": "Pedido processado com sucesso.",
  "instance": "/api/admin/verificacoes",
  "data": [ ... ]
}
```

- Em sucesso, o conteúdo útil está **sempre** em `data`.
- Em erro, `detail` traz a **mensagem em português pronta a mostrar** e `data` traz `{ "codigo": "...", "detalhes"?: ... }`.
- Nos erros de validação (`400 DADOS_INVALIDOS`), `data.detalhes` é `[{ "campo": "motivo_rejeicao", "mensagem": "..." }]`.

Exceção: os endpoints de **imagem** (`/admin/.../documento`, `/selfie`, `/foto`) devolvem o **binário JPEG**, não JSON.

### 6.2 Tipos

| Tipo | Na API | No Angular |
|---|---|---|
| ids | `number` inteiro | `number` |
| datas | string ISO 8601 em **UTC** (`2026-11-20T14:03:00.000Z`) | `string` no modelo; mostrar com `DatePipe` (converte para a hora local) |
| valores em Kz | `number` (inteiro) | `number`; mostrar com um `KzPipe` (`12 500 Kz`) |
| booleanos | `true`/`false` | `boolean` |
| telemóvel | `+244` + 9 dígitos (`+244923000000`) | mostrar `923 000 000` |

### 6.3 Autorização

- Cabeçalho `Authorization: Bearer <token>` em todos os endpoints protegidos.
- `401 NAO_AUTENTICADO`: falta o token, token inválido, sessão revogada/expirada ou conta desativada → **terminar sessão** no frontend.
- `403 SEM_PERMISSAO`: a conta não é admin (`"Ação reservada a: admin."`).

---

## 7. Autenticação e sessão

### 7.1 Como o admin entra

O painel entra com **email e senha**, num só passo, em `POST /api/auth/admin/login`. Não há código por email nem por SMS.

A conta de admin e a senha são definidas no `.env` da API (`ADMIN_TELEMOVEL`, `ADMIN_EMAIL`, `ADMIN_NOME`, `ADMIN_SENHA`); ver o README da API. A senha tem pelo menos 12 caracteres e a base de dados guarda só o hash. Em desenvolvimento existe também `admin@exemplo.com` nos dados de exemplo; a senha é a de `ADMIN_SENHA` se o `.env` tiver `ADMIN_EMAIL=admin@exemplo.com`.

> O admin continua a conseguir entrar pelo código do email (`/auth/codigo/*`), mas o painel **não** usa esse fluxo.

### 7.2 Entrar

```
POST /api/auth/admin/login
{ "email": "admin@kisalu.ao", "senha": "a-senha-do-admin", "dispositivo": "Painel admin (Chrome)" }
```

Resposta `200`:
```json
{
  "data": {
    "token": "eyJhbGciOi...",
    "perfil_ativo": "admin",
    "expira_em_horas": 12,
    "utilizador": { "id": 4, "nome": "Administrador Kisalu", "email": "admin@kisalu.ao", "tipo_perfil": "admin", "...": "..." }
  }
}
```

Erros a tratar:

| Status / código | Significado | O que o painel faz |
|---|---|---|
| 400 `DADOS_INVALIDOS` | email mal formado ou senha em falta | mostrar o erro no campo |
| 401 `CREDENCIAIS_INVALIDAS` | email sem conta, senha errada, conta que não é admin, sem senha ou desativada (a API não diz qual) | mostrar "Email ou senha errados.", limpar só a senha |
| 429 `DEMASIADOS_PEDIDOS` | 5 tentativas erradas em 15 minutos para este email | mostrar `detail` e desativar o botão "Entrar" durante uns minutos |

### 7.3 Só admins

Este endpoint **só devolve token a contas de admin**: clientes e profissionais recebem `401 CREDENCIAIS_INVALIDAS`, como uma senha errada. O painel não precisa de verificar `tipo_perfil` depois de entrar nem de revogar sessões de quem não é admin. Continua a verificá-lo em `restaurar()` (secção 7.6), porque um token guardado pode ter vindo de outro fluxo.

### 7.4 Sessão

- O token de `/auth/admin/login` é um JWT com validade de `ADMIN_SESSAO_HORAS` (12 horas por omissão; vem em `expira_em_horas`). Quando expira, a API responde `401` e o painel volta a `/login?expirou=1`. A API confirma **a sessão na base de dados** em cada pedido: um logout ou uma conta desativada invalidam o token de imediato.
- **Não** descodificar o JWT para tirar o perfil; usar `GET /api/eu`.
- No arranque da app (`provideAppInitializer`): se houver token guardado, chamar `GET /api/eu`. Se `200` e `tipo_perfil === 'admin'` → sessão válida; senão limpar e ir para `/login`.
- **Logout:** `POST /api/auth/sair` (revoga a sessão no servidor), depois limpar o token e navegar para `/login`.

### 7.5 Onde guardar o token

| Opção | Recomendação |
|---|---|
| `sessionStorage` | **Recomendado**: o token desaparece ao fechar o separador; reduz o risco num posto partilhado |
| `localStorage` | Só com uma opção explícita "Manter sessão neste computador" |
| Cookie | Não suportado pela API atual (usa só `Authorization: Bearer`) |

### 7.6 `AuthService` (esqueleto)

```ts
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private api = inject(API_URL);
  private storage = inject(TokenStorage);
  private router = inject(Router);

  readonly utilizador = signal<Eu | null>(null);
  readonly autenticado = computed(() => this.utilizador()?.tipo_perfil === 'admin');

  /** Só contas de admin recebem token; qualquer outra falha é 401 CREDENCIAIS_INVALIDAS */
  async entrar(email: string, senha: string) {
    const r = await firstValueFrom(
      this.http.post<LoginAdminResposta>(`${this.api}/auth/admin/login`, {
        email, senha, dispositivo: `Painel admin (${navigator.userAgent.slice(0, 60)})`,
      }),
    );
    this.storage.guardar(r.token);
    this.utilizador.set(r.utilizador);
  }

  async restaurar() {
    if (!this.storage.ler()) return;
    try {
      const eu = await firstValueFrom(this.http.get<Eu>(`${this.api}/eu`));
      if (eu.tipo_perfil !== 'admin') throw new SemAcessoAoPainelError();
      this.utilizador.set(eu);
    } catch {
      this.limpar();
    }
  }

  async sair() {
    await firstValueFrom(this.http.post(`${this.api}/auth/sair`, null)).catch(() => undefined);
    this.limpar();
    this.router.navigateByUrl('/login');
  }

  limpar() {
    this.storage.apagar();
    this.utilizador.set(null);
  }
}
```

> Os tipos genéricos dos `http.post<T>` já assumem que o interceptor de resposta devolve só `data` (secção 8).

---

## 8. Camada HTTP: interceptors e serviços

### 8.1 Registo

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, respostaInterceptor, erroInterceptor])),
    provideAnimationsAsync(),
    { provide: API_URL, useValue: environment.apiUrl },
    { provide: LOCALE_ID, useValue: 'pt' },
    provideAppInitializer(() => inject(AuthService).restaurar()),
  ],
};
```

### 8.2 `authInterceptor`

Junta `Authorization: Bearer <token>` a pedidos **para a API** (comparar com `API_URL`), e só se o pedido ainda não trouxer o cabeçalho.

```ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(TokenStorage).ler();
  const api = inject(API_URL);
  if (!token || !req.url.startsWith(api) || req.headers.has('Authorization')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
```

### 8.3 `respostaInterceptor`: desembrulhar `data`

```ts
export const respostaInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    map((ev) => {
      if (ev instanceof HttpResponse && req.responseType === 'json' && ev.body && typeof ev.body === 'object' && 'data' in ev.body) {
        return ev.clone({ body: (ev.body as Resposta<unknown>).data });
      }
      return ev;
    }),
  );
```

Os pedidos de imagem (`responseType: 'blob'`) passam sem alteração.

### 8.4 `erroInterceptor`: normalizar erros

Converte qualquer `HttpErrorResponse` num `ErroApi` com tipo previsível:

```ts
export class ErroApi extends Error {
  constructor(
    public status: number,
    public codigo: string,
    message: string,
    public detalhes?: { campo: string; mensagem: string }[],
  ) { super(message); }
}

export const erroInterceptor: HttpInterceptorFn = (req, next) => {
  // inject() só funciona aqui em cima, não dentro do catchError
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      const corpo = e.error as Partial<Resposta<{ codigo: string; detalhes?: any }>> | null;
      const erro =
        e.status === 0
          ? new ErroApi(0, 'SEM_REDE', 'Sem ligação ao servidor. Verifique a internet e tente de novo.')
          : new ErroApi(e.status, corpo?.data?.codigo ?? 'ERRO', corpo?.detail ?? 'Ocorreu um erro inesperado.', corpo?.data?.detalhes);
      // O 401 do login (senha errada) é tratado no ecrã de login, não é uma sessão expirada
      if (e.status === 401 && !req.url.endsWith('/auth/sair') && !req.url.endsWith('/auth/admin/login')) {
        auth.limpar();
        router.navigateByUrl('/login?expirou=1');
      }
      return throwError(() => erro);
    }),
  );
};
```

> Atenção: nos pedidos `responseType: 'blob'`, o corpo de erro chega como `Blob`. Para ler o `detail`, fazer `JSON.parse(await blob.text())`.

### 8.5 Serviços das features

```ts
@Injectable({ providedIn: 'root' })
export class VerificacoesService {
  private http = inject(HttpClient);
  private api = inject(API_URL);

  /** observe: 'response' para ler o total no cabeçalho X-Total-Count (secção 13) */
  listar(f: { estado: EstadoVerificacao; q?: string; ordem?: 'asc' | 'desc'; limit: number; offset: number }) {
    return this.http
      .get<Verificacao[]>(`${this.api}/admin/verificacoes`, { params: semVazios(f), observe: 'response' })
      .pipe(map(paginaDe));
  }
  obter(id: number) {
    return this.http.get<VerificacaoDetalhe>(`${this.api}/admin/verificacoes/${id}`);
  }
  imagem(id: number, ficheiro: 'documento' | 'selfie') {
    return this.http.get(`${this.api}/admin/verificacoes/${id}/${ficheiro}`, { responseType: 'blob' });
  }
  decidir(id: number, body: { aprovar: true } | { aprovar: false; motivo_rejeicao: string }) {
    return this.http.post<{ id: number; estado: 'aprovada' | 'rejeitada' }>(`${this.api}/admin/verificacoes/${id}/decidir`, body);
  }
}

@Injectable({ providedIn: 'root' })
export class ReclamacoesService {
  private http = inject(HttpClient);
  private api = inject(API_URL);

  listar(f: { estado?: EstadoReclamacao; tipo?: TipoReclamacao; fora_do_prazo?: boolean; q?: string; ordem?: 'asc' | 'desc'; limit: number; offset: number }) {
    return this.http
      .get<Reclamacao[]>(`${this.api}/admin/reclamacoes`, { params: semVazios(f), observe: 'response' })
      .pipe(map(paginaDe));
  }
  obter(id: number) {
    return this.http.get<ReclamacaoDetalhe>(`${this.api}/admin/reclamacoes/${id}`);
  }
  foto(id: number) {
    return this.http.get(`${this.api}/admin/reclamacoes/${id}/foto`, { responseType: 'blob' });
  }
  atualizar(id: number, body: { estado: 'em_analise' | 'resolvida' | 'rejeitada'; resolucao?: string }) {
    return this.http.patch<ReclamacaoAtualizada>(`${this.api}/admin/reclamacoes/${id}`, body);
  }
}
```

Utilitários partilhados pelas listas (`core/api/paginacao.ts`):

```ts
export interface Pagina<T> { itens: T[]; total: number }

/** Lê o corpo (já desembrulhado pelo respostaInterceptor) e o total do cabeçalho */
export const paginaDe = <T>(r: HttpResponse<T[]>): Pagina<T> => ({
  itens: r.body ?? [],
  total: Number(r.headers.get('X-Total-Count') ?? 0),
});

/** Tira undefined, null e '' (a API recusa ?estado= vazio em campos enum) */
export const semVazios = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')) as Record<string, string | number | boolean>;
```

```ts
@Injectable({ providedIn: 'root' })
export class UtilizadoresService {
  private http = inject(HttpClient);
  private api = inject(API_URL);

  listar(f: { q?: string; tipo_perfil?: TipoPerfil; ativo?: boolean; verificado?: boolean; ordem?: 'asc' | 'desc'; limit: number; offset: number }) {
    return this.http
      .get<UtilizadorAdmin[]>(`${this.api}/admin/utilizadores`, { params: semVazios(f), observe: 'response' })
      .pipe(map(paginaDe));
  }
  obter(id: number) { return this.http.get<UtilizadorFicha>(`${this.api}/admin/utilizadores/${id}`); }
  definirAtivo(id: number, ativo: boolean) {
    return this.http.patch<UtilizadorFicha>(`${this.api}/admin/utilizadores/${id}`, { ativo });
  }
}

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private http = inject(HttpClient);
  private url = `${inject(API_URL)}/admin/categorias`;

  listar() { return this.http.get<CategoriaAdmin[]>(this.url); }
  criar(c: CategoriaNova) { return this.http.post<CategoriaAdmin>(this.url, c); }
  editar(id: number, c: Partial<CategoriaNova>) { return this.http.patch<CategoriaAdmin>(`${this.url}/${id}`, c); }
  apagar(id: number) { return this.http.delete<null>(`${this.url}/${id}`); }
}

@Injectable({ providedIn: 'root' })
export class PerguntasService {
  private http = inject(HttpClient);
  private url = `${inject(API_URL)}/admin/perguntas`;

  listar(f: { tema?: string; q?: string } = {}) { return this.http.get<PerguntaAdmin[]>(this.url, { params: semVazios(f) }); }
  criar(p: PerguntaNova) { return this.http.post<PerguntaAdmin>(this.url, p); }
  editar(id: number, p: Partial<PerguntaNova>) { return this.http.patch<PerguntaAdmin>(`${this.url}/${id}`, p); }
  apagar(id: number) { return this.http.delete<null>(`${this.url}/${id}`); }
}
```

---

## 9. Modelos TypeScript

Copiar para `shared/models/`. Os nomes dos campos são **exatamente** os da API (snake_case); não converter para camelCase, para os modelos baterem com o Swagger.

```ts
// api.types.ts
export interface Resposta<T> {
  title: string;
  status: number;
  detail: string;
  instance: string;
  data: T | null;
}

// conta.ts
export type TipoPerfil = 'cliente' | 'profissional' | 'admin';

export interface Eu {
  id: number;
  nome: string | null;
  telemovel: string;
  email: string | null;
  foto_url: string | null;
  tipo_perfil: TipoPerfil;
  perfil_ativo: TipoPerfil;
  zona: string | null;
  tem_novidades: boolean;
  moradas_guardadas: number;
  favoritos: number;
  criado_em: string;
  profissional: null | Record<string, unknown>; // sempre null para o admin
}

export interface LoginAdminResposta {
  token: string;
  perfil_ativo: 'admin';
  expira_em_horas: number;
  utilizador: Eu;
}

// verificacao.ts
export type EstadoVerificacao = 'pendente' | 'aprovada' | 'rejeitada';
export type TipoDocumento = 'bilhete_identidade' | 'passaporte' | 'cartao_residente';

export interface Verificacao {
  id: number;
  profissional_id: number;
  nome: string | null;
  telemovel: string;
  email: string | null;
  tipo_documento: TipoDocumento | null;
  numero_documento: string | null;
  /** Caminho relativo à raiz do servidor, ex.: /api/admin/verificacoes/7/documento; null se a captura foi simulada */
  documento_url: string | null;
  selfie_url: string | null;
  /** true quando o documento ou a selfie foram simulados (ambiente de demonstração) */
  simulada: boolean;
  estado: EstadoVerificacao;
  motivo_rejeicao: string | null;
  submetido_em: string | null;
  revisto_em: string | null;
  revisto_por: number | null;          // id do admin que decidiu
  revisto_por_nome: string | null;
}

/** GET /admin/verificacoes/:id */
export interface VerificacaoDetalhe extends Verificacao {
  profissional: { verificado: boolean; verificado_em: string | null };
}

// reclamacao.ts
export type EstadoReclamacao = 'aberta' | 'em_analise' | 'resolvida' | 'rejeitada';
export type TipoReclamacao =
  | 'trabalho_mal_feito' | 'preco_diferente' | 'nao_compareceu' | 'atraso' | 'comportamento' | 'outro';

export interface Reclamacao {
  id: number;
  pedido_id: number;
  autor_id: number;
  autor: string | null;          // nome de quem reclamou
  titulo: string;                // título do pedido
  tipo: TipoReclamacao;
  descricao: string;
  /** /api/admin/reclamacoes/:id/foto, ou null se não houver foto */
  foto_url: string | null;
  estado: EstadoReclamacao;
  resolucao: string | null;
  criado_em: string;
  resolvida_em: string | null;
  valor_acordado: number | null;     // do comprovativo, se o serviço foi confirmado
  numero_comprovativo: string | null;
  fora_do_prazo: boolean;            // aberta há mais de 48 h
  revisto_por: number | null;        // admin que atualizou por último
  revisto_por_nome: string | null;
}

export interface Contacto { id: number; nome: string | null; telemovel: string; email: string | null }

/** GET /admin/reclamacoes/:id */
export interface ReclamacaoDetalhe extends Reclamacao {
  estado_pedido: string;
  cliente: Contacto;
  profissional: Contacto | null;     // null se o pedido não tem proposta aceite
}

export interface ReclamacaoAtualizada {
  id: number;
  estado: EstadoReclamacao;
  resolucao: string | null;
  resolvida_em: string | null;
  revisto_por: number;
}

// resumo.ts — GET /admin/resumo
export interface Resumo {
  verificacoes: { pendentes: number; mais_antiga_em: string | null };
  reclamacoes: { abertas: number; em_analise: number; fora_do_prazo: number; prazo_horas: number };
  contas: { clientes: number; profissionais: number; admins: number; desativadas: number; novas_7_dias: number };
  profissionais: { verificados: number; disponiveis: number };
  pedidos: { a_aguardar_propostas: number; em_curso: number; concluidos_30_dias: number; cancelados_30_dias: number };
  servicos_mes: { confirmados: number; valor_total: number };   // mês corrente (UTC), valor em Kz
}

// utilizador.ts — GET /admin/utilizadores e /admin/utilizadores/:id
export interface UtilizadorAdmin {
  id: number;
  nome: string | null;
  email: string | null;
  telemovel: string;
  foto_url: string | null;
  tipo_perfil: TipoPerfil;
  ativo: boolean;
  criado_em: string;
  ultimo_acesso_em: string | null;
  profissional: null | {
    verificado: boolean;
    disponivel: boolean;
    media_avaliacao: number;
    total_avaliacoes: number;
    total_servicos: number;
    zona: string | null;
  };
}

export interface UtilizadorFicha extends UtilizadorAdmin {
  atividade: {
    pedidos_como_cliente: number;
    servicos_como_profissional: number;
    reclamacoes_feitas: number;
    reclamacoes_recebidas: number;
    sessoes_ativas: number;
  };
  ultima_verificacao: null | { id: number; estado: EstadoVerificacao; submetido_em: string | null; revisto_em: string | null };
}

// catalogo.ts — /admin/categorias e /admin/perguntas
export interface CategoriaNova {
  chave: string;          // ^[a-z0-9_]{2,30}$, única; a app identifica a categoria por ela
  nome: string;           // 2–60, único
  plural: string;         // 2–60 ("Já avisámos 8 canalizadores")
  icone: string;          // 1–60, nome do ícone usado pela app
  ordem?: number;         // 0–65535, por omissão 0
  em_destaque?: boolean;  // grelha do Início da app; por omissão false
  ativa?: boolean;        // por omissão true
}
export interface CategoriaAdmin extends Required<CategoriaNova> {
  id: number;
  profissionais: number;  // profissionais com esta categoria
  pedidos: number;        // pedidos nesta categoria
}

export interface PerguntaNova {
  tema: string;           // 2–40 ("QR Code", "Pagamentos")
  pergunta: string;       // 5–200
  resposta: string;       // 2–5000
  ordem?: number;
  ativa?: boolean;
}
export interface PerguntaAdmin extends Required<PerguntaNova> { id: number }
```

Para o **pedido** (`PedidoJSON`) e o **comprovativo** (`ComprovativoJSON`), seguir a secção 1 do [`CONTRATO-APP.md`](./CONTRATO-APP.md) ou o schema no Swagger. O admin recebe o pedido completo, incluindo `contacto_cliente`.

Rótulos para mostrar (centralizar num ficheiro `rotulos.ts`):

```ts
export const ROTULO_TIPO_RECLAMACAO: Record<TipoReclamacao, string> = {
  trabalho_mal_feito: 'Trabalho mal feito',
  preco_diferente: 'Preço diferente do combinado',
  nao_compareceu: 'Não compareceu',
  atraso: 'Atraso',
  comportamento: 'Comportamento',
  outro: 'Outro',
};
export const ROTULO_ESTADO_RECLAMACAO: Record<EstadoReclamacao, string> = {
  aberta: 'Aberta', em_analise: 'Em análise', resolvida: 'Resolvida', rejeitada: 'Rejeitada',
};
export const ROTULO_ESTADO_VERIFICACAO: Record<EstadoVerificacao, string> = {
  pendente: 'Pendente', aprovada: 'Aprovada', rejeitada: 'Rejeitada',
};
export const ROTULO_DOCUMENTO: Record<TipoDocumento, string> = {
  bilhete_identidade: 'Bilhete de identidade', passaporte: 'Passaporte', cartao_residente: 'Cartão de residente',
};
```

---

## 10. Rotas e guards

```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/login/login.page'), canMatch: [visitanteGuard] },
  {
    path: '',
    component: ShellComponent,
    canMatch: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/inicio/inicio.page') },
      { path: 'verificacoes', loadComponent: () => import('./features/verificacoes/verificacoes-lista.page') },
      { path: 'verificacoes/:id', loadComponent: () => import('./features/verificacoes/verificacao-detalhe.page') },
      { path: 'reclamacoes', loadComponent: () => import('./features/reclamacoes/reclamacoes-lista.page') },
      { path: 'reclamacoes/:id', loadComponent: () => import('./features/reclamacoes/reclamacao-detalhe.page') },
      { path: 'pedidos/:id', loadComponent: () => import('./features/pedidos/pedido-detalhe.page') },
      { path: 'utilizadores', loadComponent: () => import('./features/utilizadores/utilizadores-lista.page') },
      { path: 'utilizadores/:id', loadComponent: () => import('./features/utilizadores/utilizador-detalhe.page') },
      { path: 'categorias', loadComponent: () => import('./features/catalogo/categorias.page') },
      { path: 'perguntas', loadComponent: () => import('./features/ajuda/perguntas.page') },
      { path: 'conta', loadComponent: () => import('./features/conta/conta.page') },
    ],
  },
  { path: '**', redirectTo: '' },
];
```

```ts
export const adminGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? true : inject(Router).createUrlTree(['/login']);
};

export const visitanteGuard: CanMatchFn = () =>
  inject(AuthService).autenticado() ? inject(Router).createUrlTree(['/']) : true;
```

As páginas de detalhe recebem o `:id` por input (`withComponentInputBinding()`) e carregam sempre o item da API (`GET /admin/verificacoes/:id`, `GET /admin/reclamacoes/:id`, `GET /admin/utilizadores/:id`). Assim, o refresh e os links diretos funcionam.

---

## 11. Ecrãs

### 11.0 Layout (Shell)

- **Barra lateral:** Início, Verificações (com o número de pendentes de `GET /admin/resumo`), Reclamações (com o número fora do prazo), Utilizadores, Categorias, Perguntas frequentes, Conta.
- **Topo:** nome do admin (de `AuthService.utilizador()`), botão **Sair**.
- Em ecrãs estreitos (< 960 px) a barra lateral passa a `mat-sidenav` em modo `over`.

### 11.1 Login (`/login`)

Um só passo: **Email** e **Senha** → botão "Entrar".

- Email com `autocomplete="username"`; senha com `type="password"` e `autocomplete="current-password"`, com botão para mostrar/esconder.
- Validar o formato do email no cliente; a API passa-o a minúsculas e tira os espaços.
- Desativar "Entrar" enquanto o pedido decorre (evita contar tentativas a dobrar).
- Em `401`, mostrar **"Email ou senha errados."** e limpar só a senha. Em `429`, mostrar `detail`.
- Não há "Esqueci-me da senha": a senha muda-se no `.env` da API (`ADMIN_SENHA`). Pode haver uma nota "Contacte o responsável técnico".

Se a URL tiver `?expirou=1`, mostrar "A sua sessão terminou. Entre de novo.".

### 11.1A Início (`/`)

**Endpoint:** `GET /api/admin/resumo`

- Cartões (`mat-card`) com os números, cada um com ligação para a lista filtrada:
  - **Verificações pendentes** (`verificacoes.pendentes`; "a mais antiga há 2 dias" a partir de `mais_antiga_em`) → `/verificacoes`.
  - **Reclamações fora do prazo** (`reclamacoes.fora_do_prazo`, a vermelho se > 0) → `/reclamacoes?fora_do_prazo=true`.
  - **Reclamações abertas / em análise** → `/reclamacoes?estado=aberta`.
  - **Contas**: clientes, profissionais (verificados e disponíveis), novas nos últimos 7 dias, desativadas → `/utilizadores`.
  - **Pedidos**: a aguardar propostas, em curso, concluídos e cancelados nos últimos 30 dias.
  - **Serviços confirmados este mês** e **valor total** em Kz (mês corrente em UTC).
- Atualizar ao entrar no ecrã e a cada 60 s enquanto o separador estiver visível.

### 11.2 Verificações — lista (`/verificacoes`)

**Endpoint:** `GET /api/admin/verificacoes?estado=pendente&limit=20&offset=0`

- Separadores (`mat-tab-group`): **Pendentes** (por omissão), **Aprovadas**, **Rejeitadas** → parâmetro `estado`.
- Ordenação: `ordem=asc` (por omissão: as mais antigas primeiro, é a fila de trabalho) ou `ordem=desc`.
- Pesquisa (`q`): nome, telemóvel, email ou número do documento. Usar `debounceTime(300)` no campo.
- Colunas extra nas decididas: **Revista por** (`revisto_por_nome`).
- Colunas: Profissional (`nome`, `telemovel`), Documento (`ROTULO_DOCUMENTO[tipo_documento]` + `numero_documento`), Submetida em (`submetido_em`, data e hora locais), Estado (chip), e, nas decididas, Revista em e Motivo.
- Marca **"Captura simulada"** quando `simulada === true` (ambiente de demonstração: não há imagem real).
- Clique na linha → detalhe.
- Estado vazio: "Não há verificações pendentes." com ilustração simples.

### 11.3 Verificações — detalhe e decisão (`/verificacoes/:id`)

- Dados do profissional e do documento.
- Duas imagens lado a lado: **Documento** e **Rosto (selfie)**, carregadas pelo componente `<app-imagem-privada>` (secção 12). Permitir ampliar (diálogo em ecrã inteiro) e rodar 90°.
- Ligação "Ver perfil público" → `GET /api/profissionais/:profissional_id` (público) num painel lateral ou separador novo da app pública.
- Ações (só se `estado === 'pendente'`):
  - **Aprovar** → diálogo de confirmação "O profissional passa a ter o selo Verificado. Confirmar?" → `POST /api/admin/verificacoes/:id/decidir` com `{ "aprovar": true }`.
  - **Rejeitar** → diálogo com `textarea` **obrigatória** "Motivo (o profissional vai ler)", máximo **255** caracteres, com contador → `{ "aprovar": false, "motivo_rejeicao": "..." }`.
- Respostas:
  - `200 { id, estado }` → snackbar "Verificação aprovada" / "Verificação rejeitada", voltar à lista e recarregar.
  - `409 CONFLITO` "Esta verificação já foi decidida." → mostrar e recarregar (outro admin decidiu entretanto).
  - `400 DADOS_INVALIDOS` com `campo: motivo_rejeicao` → mostrar a mensagem por baixo do campo.
- A API envia ao profissional uma notificação com o resultado (e o motivo, se rejeitada). Avisar o admin disso no diálogo: "O profissional recebe este motivo numa notificação."

Sugestões de motivos (botões que preenchem o texto, editável): "A fotografia do documento está ilegível.", "O rosto não corresponde ao documento.", "O documento está fora da validade.".

### 11.4 Reclamações — lista (`/reclamacoes`)

**Endpoint:** `GET /api/admin/reclamacoes?estado=aberta&limit=20&offset=0`. Todos os filtros são opcionais: `estado`, `tipo`, `fora_do_prazo=true|false`, `q` (título do pedido, descrição, nome do autor) e `ordem=asc|desc`.

- Filtro por estado (chips): **Abertas**, **Em análise**, **Resolvidas**, **Rejeitadas**, **Todas**. Por omissão: Abertas.
- Ordenação: `criado_em`, por omissão ascendente (as mais antigas primeiro).
- Filtro rápido **"Fora do prazo"** → `fora_do_prazo=true`.
- Colunas: Nº (`id`), Pedido (`titulo`), Autor (`autor`), Tipo (`ROTULO_TIPO_RECLAMACAO`), Criada em, Estado (chip), Valor acordado (`valor_acordado` em Kz, se houver), ícone 📎 se `foto_url`.
- Indicador de **prazo**: o compromisso com o utilizador é responder em **até 48 horas**. A API já calcula `fora_do_prazo` (aberta há mais de 48 h): destacar a vermelho. O frontend pode marcar a âmbar as abertas há mais de 24 h.

### 11.5 Reclamações — detalhe (`/reclamacoes/:id`)

**Endpoint:** `GET /api/admin/reclamacoes/:id`

- Cabeçalho: tipo, estado, autor, datas, número do comprovativo, estado do pedido (`estado_pedido`).
- **Partes:** cliente e profissional do pedido (`cliente`, `profissional`), com telemóvel e email para contacto. `profissional` é `null` se não houve proposta aceite.
- **Última atualização por** `revisto_por_nome`.
- **Descrição** completa (texto do utilizador: mostrar com interpolação normal do Angular, **nunca** com `[innerHTML]`).
- **Foto** (se `foto_url`): `<app-imagem-privada>`.
- Ligações: **Ver pedido** (`/pedidos/:pedido_id`) e **Ver comprovativo**.
- **Resolução** atual, se existir.
- Ações (diálogo "Atualizar reclamação"):

| Ação | Corpo enviado | Regras |
|---|---|---|
| Pôr em análise | `{ "estado": "em_analise", "resolucao"?: "..." }` | resolução opcional; `resolvida_em` volta a `null` |
| Resolver | `{ "estado": "resolvida", "resolucao": "..." }` | resolução **obrigatória** |
| Rejeitar | `{ "estado": "rejeitada", "resolucao": "..." }` | resolução **obrigatória** (explicar ao utilizador porquê) |

- `resolucao`: máximo **500** caracteres; obrigatória para `resolvida` e `rejeitada` (a API responde `400 "Escreva a resolução para o utilizador."`).
- Endpoint: `PATCH /api/admin/reclamacoes/:id` → `200 { id, estado, resolucao, resolvida_em }`.
- A API envia ao autor uma notificação com a `resolucao` (ou "Estamos a analisar o seu caso." se vazia). Avisar no diálogo.
- A API permite mudar o estado de uma reclamação já resolvida ou rejeitada (por exemplo, reabrir como `em_analise`). Pedir confirmação nesse caso.

### 11.6 Pedido (`/pedidos/:id`)

Só leitura, para contexto das reclamações.

- `GET /api/pedidos/:id` → `PedidoJSON` com propostas e `contacto_cliente` (o admin tem acesso completo).
- `GET /api/pedidos/:id/comprovativo` → `ComprovativoJSON`; `404` se o serviço ainda não foi confirmado (mostrar "Sem comprovativo: o serviço ainda não foi confirmado.").
- Mostrar: título, categoria, estado, cliente e contacto, morada/zona, profissional aceite, valor acordado, linha temporal de estados, fotos do pedido (estas são públicas, em `/uploads/...`).

### 11.7 Utilizadores — lista (`/utilizadores`)

**Endpoint:** `GET /api/admin/utilizadores` com `q` (nome, email, telemóvel), `tipo_perfil`, `ativo=true|false`, `verificado=true|false`, `ordem` (por omissão `desc`: mais recentes primeiro), `limit`, `offset`.

- Filtros: perfil (Todos / Clientes / Profissionais / Admins), estado (Ativas / Desativadas), "Só profissionais por verificar".
- Colunas: nome + foto, telemóvel, email, perfil (chip), Verificado (para profissionais), média e nº de serviços, criada em, último acesso, estado.
- Clique → ficha.

### 11.8 Utilizadores — ficha (`/utilizadores/:id`)

**Endpoint:** `GET /api/admin/utilizadores/:id`

- Dados da conta, resumo profissional (se `profissional` não for `null`) e `atividade`: pedidos como cliente, serviços como profissional, reclamações feitas e recebidas, sessões ativas.
- `ultima_verificacao` → ligação para `/verificacoes/:id`.
- Ação **Desativar conta** / **Reativar conta** → `PATCH /api/admin/utilizadores/:id` com `{ "ativo": false | true }`.
  - Diálogo de confirmação: "A pessoa deixa de conseguir entrar e todas as sessões terminam já."
  - A resposta é a ficha atualizada (`sessoes_ativas` passa a 0 ao desativar).
  - Esconder a ação para contas `admin` e para a própria conta. Se mesmo assim acontecer: `400 PROPRIA_CONTA` ou `403 SEM_PERMISSAO`.
- Perfil público de um profissional: `GET /api/profissionais/:id` (público).

### 11.9 Categorias (`/categorias`)

**Endpoints:** `GET/POST /api/admin/categorias`, `PATCH/DELETE /api/admin/categorias/:id`

- Tabela com todas as categorias (incluindo inativas): ordem, ícone, nome, chave, plural, destaque, ativa, nº de profissionais, nº de pedidos.
- Reordenar com arrastar e largar (`cdkDropList`) e gravar `ordem` com um `PATCH` por categoria alterada.
- Formulário (diálogo) com as regras de `CategoriaNova` (secção 9). A **chave** só se edita com aviso: "A app identifica a categoria por esta chave."
- **Desativar** (`PATCH { ativa: false }`): a categoria deixa de aparecer na app (`GET /categorias` só devolve as ativas).
- **Apagar**: só se `profissionais === 0` e `pedidos === 0`. Caso contrário a API devolve `409 EM_USO`: mostrar `detail` e propor "Desativar".
- `409 DUPLICADO`: chave ou nome já existem.

### 11.10 Perguntas frequentes (`/perguntas`)

**Endpoints:** `GET/POST /api/admin/perguntas` (`tema`, `q`), `PATCH/DELETE /api/admin/perguntas/:id`

- Agrupadas por `tema` (`mat-expansion-panel`), com pesquisa.
- Formulário com tema (autocomplete com os temas existentes), pergunta, resposta (texto simples, sem HTML), ordem, ativa.
- **Esconder** (`ativa: false`) em vez de apagar quando houver dúvida; apagar pede confirmação.

### 11.11 Conta (`/conta`)

- `GET /api/eu`: nome, email, telemóvel.
- Editar nome/email/telemóvel: `PATCH /api/eu` (`409 EMAIL_EM_USO` se o email já estiver noutra conta).
- **Não** mostrar "Mudar de perfil" (`PUT /eu/perfil-ativo` dá `403` ao admin) nem "Desativar conta" (`DELETE /eu` desativaria o próprio admin).
- Botão **Terminar sessão**.

---

## 12. Imagens privadas

Os documentos de identidade, as selfies e as fotos das reclamações **não** são ficheiros públicos: os endpoints exigem o cabeçalho `Authorization`. Por isso **não funciona** `<img [src]="v.documento_url">`.

Fazer assim:

1. Pedir a imagem com `HttpClient` e `responseType: 'blob'` (o `authInterceptor` junta o token).
2. Criar um URL local com `URL.createObjectURL(blob)` e passá-lo por `DomSanitizer.bypassSecurityTrustUrl` só se necessário (os `blob:` URLs normalmente já são aceites em `[src]`).
3. **Revogar** o URL (`URL.revokeObjectURL`) quando o componente é destruído, para não perder memória.

```ts
@Component({
  selector: 'app-imagem-privada',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url(); as u) { <img [src]="u" [alt]="alt()" (click)="ampliar.emit()" /> }
    @else if (erro()) { <p class="erro">{{ erro() }}</p> }
    @else { <mat-spinner diameter="32" /> }
  `,
})
export class ImagemPrivadaComponent {
  /** Caminho devolvido pela API, ex.: /api/admin/verificacoes/7/documento */
  caminho = input.required<string>();
  alt = input('');
  ampliar = output<void>();

  private http = inject(HttpClient);
  private origem = new URL(inject(API_URL)).origin;
  url = signal<string | null>(null);
  erro = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const sub = this.http.get(this.origem + this.caminho(), { responseType: 'blob' }).subscribe({
        next: (b) => this.url.set(URL.createObjectURL(b)),
        error: (e: ErroApi) => this.erro.set(e.status === 404 ? 'Imagem não disponível.' : e.message),
      });
      onCleanup(() => {
        sub.unsubscribe();
        const u = this.url();
        if (u) URL.revokeObjectURL(u);
        this.url.set(null);
      });
    });
  }
}
```

Notas:
- Os caminhos vêm **relativos à raiz do servidor** (começam por `/api/...`). Juntar à **origem** da API (`https://api.kisalu.ao`), não ao `apiUrl` (que já termina em `/api`).
- `documento_url`/`selfie_url`/`foto_url` a `null` → não há imagem (captura simulada ou sem foto). Não pedir nada.
- **Não** guardar estas imagens em cache persistente, nem permitir "guardar como" por defeito; são dados pessoais sensíveis (RGPD).

---

## 13. Paginação e filtros

- Parâmetros: `limit` (1–100, **por omissão 20**) e `offset` (≥ 0, por omissão 0).
- O corpo é a lista; o **total** (sem paginação, com os mesmos filtros) vem no cabeçalho **`X-Total-Count`**. Pedir com `observe: 'response'` e ler `headers.get('X-Total-Count')` (ver `paginaDe` na secção 8.5). Ligar ao `mat-paginator` com `[length]="total"`.
- A API expõe este cabeçalho no CORS (`Access-Control-Expose-Headers: X-Total-Count`); sem isso o browser escondê-lo-ia.
- Listas com total: verificações, reclamações e utilizadores. Categorias e perguntas vêm completas, sem paginação.
- Guardar o filtro e a página na **URL** (`?estado=pendente&pagina=2`) com `queryParams`, para o refresh e o "voltar" manterem o contexto.
- Recarregar a lista depois de qualquer decisão/atualização.
- Opcional: atualizar a lista de pendentes a cada 60 s enquanto o separador está visível (`document.visibilityState`).

---

## 14. Erros e mensagens

| Status | `data.codigo` (exemplos) | Comportamento do painel |
|---|---|---|
| 0 | `SEM_REDE` (gerado no frontend) | Snackbar "Sem ligação ao servidor." + botão "Tentar de novo" |
| 400 | `DADOS_INVALIDOS` | Mostrar `detalhes[].mensagem` junto a cada `campo` do formulário; se o campo não existir no formulário, snackbar com `detail` |
| 400 | `PEDIDO_INVALIDO` | Mensagem no ecrã com `detail` |
| 401 | `CREDENCIAIS_INVALIDAS` | Só em `/auth/admin/login`: "Email ou senha errados." no ecrã de login. **Não** limpar a sessão nem redirecionar |
| 401 | `NAO_AUTENTICADO` | Limpar sessão, ir para `/login?expirou=1` |
| 403 | `SEM_PERMISSAO`, `CONTA_DESATIVADA` | Página "Sem acesso" com botão Sair |
| 404 | `NAO_ENCONTRADO`, `ROTA_INEXISTENTE` | Página/estado "Não encontrado" |
| 400 | `PROPRIA_CONTA` | O admin tentou desativar a própria conta: mostrar `detail` |
| 409 | `CONFLITO`, `EMAIL_EM_USO`, `DUPLICADO`, `EM_USO` | Mostrar `detail` e recarregar os dados (em `EM_USO`, propor desativar) |
| 422 | `REGRA_DE_NEGOCIO` | Mostrar `detail` |
| 429 | `DEMASIADOS_PEDIDOS` | Mostrar `detail`; desativar o botão uns segundos |
| 5xx | `ERRO_INTERNO` | "Ocorreu um erro inesperado. Tente de novo." (fora de produção, `data.detalhes` traz a mensagem técnica: mostrar só na consola) |

Regra geral: **o texto para o utilizador vem do `detail` da API**, que já está em português e pensado para o utilizador final. O frontend só escreve mensagens próprias para casos que a API não cobre (sem rede, sem acesso ao painel, prazos).

Validação no cliente (para feedback imediato; a API valida sempre de novo):

| Campo | Regra |
|---|---|
| `email` | formato de email, ≤ 150 caracteres |
| `senha` (login) | obrigatória, ≤ 200 caracteres; não validar o tamanho mínimo no login (essa regra é do `.env`) e não tirar espaços |
| `motivo_rejeicao` | obrigatório ao rejeitar, ≤ 255 |
| `resolucao` | obrigatória para `resolvida`/`rejeitada`, ≤ 500 |
| `nome` (conta) | 2–100 caracteres |
| `chave` (categoria) | `^[a-z0-9_]{2,30}$` |
| `nome`, `plural` (categoria) | 2–60 |
| `icone` (categoria) | 1–60 |
| `tema` / `pergunta` / `resposta` | 2–40 / 5–200 / 2–5000 |
| `ordem` | inteiro 0–65535 |
| `telemovel` (conta) | angolano: 9 dígitos começados por 9 (aceitar `+244`, `00244`, espaços) |

---

## 15. UI/UX, acessibilidade e idioma

- **Idioma:** português (variante usada no projeto: pt-PT/pt-AO). Registar o locale:
  ```ts
  import { registerLocaleData } from '@angular/common';
  import localePt from '@angular/common/locales/pt-PT';
  registerLocaleData(localePt, 'pt');
  ```
- **Datas:** `{{ v.submetido_em | date: 'dd/MM/yyyy HH:mm' }}`; para prazos, texto relativo ("há 3 horas").
- **Kz:** `KzPipe` → `12 500 Kz` (separador de milhares com espaço, sem casas decimais).
- **Telemóvel:** `TelemovelPipe` → `+244 923 000 000`.
- **Chips de estado** com cor **e** texto (nunca só cor): pendente/aberta = âmbar, em análise = azul, aprovada/resolvida = verde, rejeitada = vermelho.
- **Confirmação** antes de qualquer ação com efeito para o utilizador final (aprovar, rejeitar, resolver), porque gera notificações.
- **Acessibilidade (WCAG 2.1 AA):** contraste ≥ 4.5:1, foco visível, navegação por teclado nas tabelas e diálogos, `alt` nas imagens ("Documento de identidade de Joaquim Manuel"), `aria-live="polite"` para os snackbars, rótulos em todos os campos.
- **Estados de carregamento e vazios** em todas as listas (skeleton ou spinner; mensagem própria para lista vazia).
- **Tema:** Angular Material com tema claro e escuro (`prefers-color-scheme`). Cor primária alinhada com a marca Kisalu.
- **Desktop primeiro**, mas usável em tablet (≥ 768 px).

---

## 16. Segurança

- **Autorização real está na API.** O guard e a verificação de `tipo_perfil` no frontend servem a experiência, não a segurança. Nunca esconder dados "só no frontend".
- **Token:** `sessionStorage` por omissão; nunca em URLs, logs ou ferramentas de analytics.
- **XSS:** todo o texto vindo da API (descrições, motivos, nomes) é dado do utilizador. Mostrar por interpolação (`{{ }}`); **proibido** `[innerHTML]` e `bypassSecurityTrustHtml`.
- **CSP** no servidor que serve o painel (exemplo):
  `default-src 'self'; img-src 'self' blob: https://api.kisalu.ao; connect-src 'self' https://api.kisalu.ao; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'`.
- **Imagens sensíveis:** só em memória (`blob:`), revogadas ao sair do ecrã; não as imprimir nem enviar para serviços externos.
- **Inatividade:** terminar sessão após 30 minutos sem interação (chamar `POST /auth/sair`).
- **Dependências:** `npm audit` no CI; atualizar o Angular nas versões LTS.
- **HTTPS** obrigatório em produção (painel e API).
- **Dados pessoais (RGPD/RNF10):** não exportar listas com telemóveis ou documentos sem necessidade; não registar dados pessoais na consola em produção.

---

## 17. Testes

### 17.1 Unitários

- `AuthService`: `entrar()` guarda o token em `200`; em `401` e `429` **não** guarda nada; `restaurar()` limpa a sessão em `401` e quando `tipo_perfil` não é admin.
- Interceptors: `authInterceptor` junta o cabeçalho só para a API; `respostaInterceptor` devolve `data` e ignora blobs; `erroInterceptor` cria `ErroApi` e faz logout em `401`.
- Formulários: rejeitar sem motivo é inválido; resolver sem resolução é inválido; limites de 255/500.
- Usar `provideHttpClientTesting()` e `HttpTestingController`.

### 17.2 End-to-end (Playwright)

Correr contra a API local com os dados de exemplo (`npm run dev` na API, com `ADMIN_EMAIL=admin@exemplo.com`, `ADMIN_TELEMOVEL=+244923000099` e uma `ADMIN_SENHA` de teste no `.env`):

1. Entrar como `admin@exemplo.com` com a `ADMIN_SENHA` de teste.
2. Senha errada, e depois `maria@exemplo.com` → mensagem "Email ou senha errados." nos dois casos.
3. Lista de verificações pendentes → abrir → rejeitar sem motivo (erro) → rejeitar com motivo → sai da lista de pendentes.
4. Aprovar uma verificação → aparece em "Aprovadas".
5. Reclamação aberta → pôr em análise → resolver com resolução.
6. Início mostra os números de `/admin/resumo`; o cartão "fora do prazo" abre a lista filtrada.
7. Utilizadores: pesquisar, desativar uma conta de teste (deixa de conseguir entrar), reativar.
8. Categorias: criar, desativar (desaparece de `GET /categorias`), tentar apagar uma em uso (`409`), apagar a de teste.
9. Logout → voltar ao `/login`; o botão "voltar" do browser não reabre o painel.

### 17.3 Mock da API

Para desenvolver sem API, usar um mock com respostas no formato `{ title, status, detail, instance, data }` (por exemplo MSW ou o `postman mock` gerado a partir de `/docs.json`).

---

## 18. Build e deploy

```bash
ng build --configuration production   # saída em dist/kisalu-admin/browser
```

- Servir como **SPA estática** (Nginx, Caddy, Netlify, Vercel, Firebase Hosting…), com fallback de todas as rotas para `index.html`.
- Exemplo Nginx:
  ```nginx
  server {
    listen 80;
    server_name admin.kisalu.ao;
    root /usr/share/nginx/html;
    location / { try_files $uri $uri/ /index.html; }
    add_header Content-Security-Policy "default-src 'self'; img-src 'self' blob: https://api.kisalu.ao; connect-src 'self' https://api.kisalu.ao; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" always;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy no-referrer always;
  }
  ```
- Dockerfile multi-stage: `node:lts` para `ng build`, `nginx:alpine` para servir.
- Na **API**: acrescentar o domínio do painel a `CORS_ORIGINS` e definir a conta de admin (`ADMIN_TELEMOVEL`, `ADMIN_EMAIL`, `ADMIN_NOME`, `ADMIN_SENHA`). A senha de produção é longa e única, e fica só no `.env` do servidor (nunca no Git).
- CI: lint → testes unitários → build → E2E (contra a API em modo de teste).

---

## 19. Limitações atuais da API e evoluções

Já implementado na API para o painel:

| Necessidade | Endpoint / mudança |
|---|---|
| Total nas listas | Cabeçalho `X-Total-Count` em verificações, reclamações e utilizadores (exposto no CORS) |
| Detalhe por id | `GET /admin/verificacoes/:id`, `GET /admin/reclamacoes/:id`, `GET /admin/utilizadores/:id` |
| Dashboard | `GET /admin/resumo` |
| Gestão de utilizadores | `GET /admin/utilizadores`, `GET`/`PATCH /admin/utilizadores/:id` (`ativo`) |
| Gestão do catálogo | CRUD `/admin/categorias` e `/admin/perguntas` |
| Pesquisa e ordenação | `q` e `ordem` nas listas; `tipo` e `fora_do_prazo` nas reclamações; `tipo_perfil`, `ativo` e `verificado` nos utilizadores |
| Auditoria | `reclamacao.revisto_por` (migration `001`): `revisto_por` e `revisto_por_nome` nas reclamações e nas verificações |
| Entrada com email e senha | `POST /auth/admin/login` (migration `002`): sessão de 12 h, bloqueio após 5 tentativas erradas, tentativas registadas em `tentativa_login_admin` |

Ainda em aberto:

| Lacuna | Impacto | Proposta |
|---|---|---|
| Sessão só por `Bearer` | Token acessível a JavaScript | Opcional: cookie `HttpOnly` + `SameSite=Strict` para o painel (exige CSRF e mudanças no `authenticate`) |
| Promover contas a admin | Só pelo `.env` (`ADMIN_*`) ou SQL | Decisão de segurança deliberada: manter assim |
| Histórico completo de auditoria | Só se guarda o último admin de cada reclamação | Tabela `auditoria_admin` (quem, o quê, quando) se for preciso |

Quando a API ganhar um endpoint novo, acrescentar o modelo na secção 9, o ecrã na secção 11 e atualizar este guia.

---

## 20. Checklist de entrega

- [ ] Projeto Angular standalone, `strict`, ESLint e Prettier configurados
- [ ] `environment` com `apiUrl` e domínio do painel em `CORS_ORIGINS` da API
- [ ] Login com email e senha (`POST /auth/admin/login`): `401` → "Email ou senha errados." sem redirecionar; `429` com `detail`
- [ ] Sessão de 12 h: ao expirar, volta a `/login?expirou=1`
- [ ] `GET /eu` no arranque; `401` termina a sessão; logout chama `/auth/sair`
- [ ] Interceptors: token, desembrulhar `data`, erros normalizados
- [ ] Verificações: lista por estado, detalhe com imagens privadas, aprovar e rejeitar com motivo
- [ ] Reclamações: lista com filtro e prazo de 48 h, detalhe com foto, em análise / resolver / rejeitar
- [ ] Pedido e comprovativo em modo leitura
- [ ] Início com `GET /admin/resumo` e ligações para as listas filtradas
- [ ] Utilizadores: pesquisa com filtros, ficha, desativar/reativar com confirmação
- [ ] Categorias e perguntas frequentes: criar, editar, desativar, apagar (com `409 EM_USO`)
- [ ] Imagens via `blob:` e `revokeObjectURL`; nenhum `[innerHTML]`
- [ ] Paginação com `limit`/`offset`, total de `X-Total-Count` e estado na URL
- [ ] Estados de carregamento, vazio e erro em todos os ecrãs
- [ ] Português, datas locais, Kz e telemóvel formatados
- [ ] Acessibilidade AA verificada (teclado, contraste, `alt`)
- [ ] Testes unitários dos serviços/interceptors e E2E dos fluxos principais
- [ ] Build de produção com CSP, HTTPS e fallback SPA
