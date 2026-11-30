# Guia do frontend: como consumir a API Kisalu Express

Este guia explica, passo a passo, como uma app (Flutter, web ou outra) fala com a API: configurar o cliente HTTP, entrar com o código por SMS, tratar erros, enviar fotos e fazer cada fluxo da app do princípio ao fim.

Tudo o que o frontend precisa está neste ficheiro: as formas JSON estão na secção 16, a parte de matemática na 17, as regras de negócio na 18 e o mapeamento para a app Flutter na 19.

Para experimentar os endpoints no browser, abra o Swagger em `https://api.kisalu.malavo.tech/docs/` (a especificação OpenAPI está em `https://api.kisalu.malavo.tech/docs.json`).

## Índice

1. Ligar à API · 2. Formato das respostas · 3. Cliente HTTP · 4. Sessão · 5. Erros · 6. Fotos · 7. Paginação · 8. Atualizações · 9. Valores fixos · 10. Fluxos do cliente · 11. Fluxos do profissional · 12. Conversas e notificações · 13. Conta e ajuda · 14. Administração · 15. Lista de verificação · 16. Formas JSON · 17. Estatística e chegada · 18. Regras · 19. App Flutter

---

## 1. Ligar à API

### Endereço

| Ambiente | Base da API | Ficheiros (fotos) |
| --- | --- | --- |
| Produção | `https://api.kisalu.malavo.tech/api` | `https://api.kisalu.malavo.tech/uploads/...` |
| Local (browser, iOS) | `http://localhost:3000/api` | `http://localhost:3000/uploads/...` |
| Emulador Android | `http://10.0.2.2:3000/api` | `http://10.0.2.2:3000/uploads/...` |
| Telemóvel físico na mesma rede | `http://<IP-do-computador>:3000/api` | `http://<IP>:3000/uploads/...` |

Para saber se a API está viva: `GET /api/saude` → `data: { "estado": "ok", "servico": "kisalu-express-api" }`.

Na app Flutter, o endereço define-se ao compilar:

```bash
flutter run --dart-define=KISALU_API=https://api.kisalu.malavo.tech/api
```

Sem `KISALU_API`, a app usa o `MockKisaluRepository` (sem servidor).

### CORS (apps web)

Em desenvolvimento a API aceita qualquer origem. Em produção só aceita as origens da variável `CORS_ORIGINS` do `.env` da API (ex.: `https://app.kisalu.ao`). Se o browser der erro de CORS, peça para acrescentar a origem do frontend a essa lista.

### Dados de teste

| Telemóvel | Quem | Use para |
| --- | --- | --- |
| `+244923000000` | Maria Kiala, cliente | Pedido 1 com 3 propostas, histórico, conversas |
| `+244923000002` | Joaquim Manuel, profissional verificado | Painel, propostas, confirmar com código |
| `+244923000099` | Administrador | Ecrãs de admin |

Fora de produção, o código de entrada vem na resposta em `codigo_dev` (não é preciso SMS). Com `CODIGO_QR_FIXO_DEV=482173` no `.env` da API, o código de confirmação do serviço é sempre `482173`.

---

## 2. Formato das respostas

**Todas** as respostas em `/api` vêm no mesmo envelope, de sucesso ou de erro:

```json
{
  "title": "Sucesso",
  "status": 200,
  "detail": "Pedido processado com sucesso.",
  "instance": "/api/categorias",
  "data": [ ... ]
}
```

- **Sucesso (2xx):** o que interessa está em `data`. Pode ser um objeto, uma lista ou `null` (ex.: apagar, ou `GET /pedidos/em-curso` sem serviço).
- **Erro (4xx/5xx):** `detail` traz a mensagem em português **pronta a mostrar ao utilizador**; `data` traz `{ "codigo": "...", "detalhes"?: ... }` para o código decidir o que fazer.

```json
{
  "title": "Dados inválidos",
  "status": 400,
  "detail": "Dê um título curto ao pedido. Exemplo: Fuga de água na cozinha.",
  "instance": "/api/pedidos",
  "data": {
    "codigo": "DADOS_INVALIDOS",
    "detalhes": [
      { "campo": "titulo", "mensagem": "Dê um título curto ao pedido. Exemplo: Fuga de água na cozinha." },
      { "campo": "zona", "mensagem": "Diga-nos a zona onde precisa do serviço." }
    ]
  }
}
```

Nos erros de validação (`DADOS_INVALIDOS`), use `data.detalhes` para pôr cada mensagem debaixo do campo certo do formulário (`campo` é o nome do campo no JSON; em listas vem como `categorias.0`).

### Tipos de dados

| Tipo | Como vem | Como tratar |
| --- | --- | --- |
| Ids | `int` | No Dart: `json['id'].toString()` se o modelo usa `String` |
| Valores em Kz | inteiro (`12500`) | Muitos endpoints trazem também `valor_formatado: "12 500 Kz"` |
| Datas | ISO 8601 em UTC (`"2026-11-25T14:30:00.000Z"`) | Converter para a hora local antes de mostrar (`DateTime.parse(s).toLocal()`, `new Date(s)`) |
| Booleanos | `true` / `false` | Por defesa: `v == true \|\| v == 1` |
| Telemóvel | `"+244923000000"` | Mostrar como `+244 923 000 000` |
| Fotos | caminho relativo (`"/uploads/perfis/x.jpg"`) ou `null` | Juntar a origem do servidor (secção 6) |

Para enviar datas, use ISO 8601 (`"2026-11-26T09:00:00Z"`).

---

## 3. Um cliente HTTP pronto a usar

O cliente faz quatro coisas: junta o endereço base, põe o token, lê `data` e transforma os erros numa exceção com a mensagem e o código.

### TypeScript / JavaScript (web, React Native)

```ts
// api.ts
const API = import.meta.env.VITE_KISALU_API ?? 'https://api.kisalu.malavo.tech/api';
export const ORIGEM = API.replace(/\/api\/?$/, ''); // para as fotos

export class ApiError extends Error {
  constructor(public status: number, public codigo: string, mensagem: string, public detalhes?: any) {
    super(mensagem);
  }
}

let token: string | null = localStorage.getItem('kisalu_token');
export function definirToken(t: string | null) {
  token = t;
  t ? localStorage.setItem('kisalu_token', t) : localStorage.removeItem('kisalu_token');
}

export async function api<T = any>(
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  caminho: string,
  corpo?: unknown,
): Promise<T> {
  const multipart = corpo instanceof FormData;
  let res: Response;
  try {
    res = await fetch(API + caminho, {
      method: metodo,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(corpo !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo === undefined ? undefined : multipart ? corpo : JSON.stringify(corpo),
    });
  } catch {
    throw new ApiError(0, 'SEM_REDE', 'Sem ligação. Verifique a internet e tente de novo.');
  }

  // As imagens privadas do admin vêm como image/jpeg, não em JSON
  if (!res.headers.get('content-type')?.includes('application/json')) {
    if (!res.ok) throw new ApiError(res.status, 'ERRO', 'Não foi possível carregar.');
    return (await res.blob()) as T;
  }

  const json = await res.json();
  if (!res.ok) {
    if (res.status === 401) definirToken(null); // sessão terminou: voltar ao login
    throw new ApiError(res.status, json.data?.codigo ?? 'ERRO', json.detail, json.data?.detalhes);
  }
  return json.data as T;
}

// Uso
const categorias = await api('GET', '/categorias');
const pedido = await api('POST', '/pedidos', { categoria_chave: 'canalizador', titulo: '…', descricao: '…', zona: 'Talatona' });
```

### Dart / Flutter

```dart
// lib/services/api_client.dart
import 'dart:convert';
import 'package:http/http.dart' as http;

const kApi = String.fromEnvironment('KISALU_API');

class ApiException implements Exception {
  final int status;
  final String codigo;
  final String mensagem;
  final List<dynamic>? detalhes;
  ApiException(this.status, this.codigo, this.mensagem, [this.detalhes]);
  @override
  String toString() => mensagem;
}

class ApiClient {
  String? token; // em memória; para manter a sessão, guardar em flutter_secure_storage

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> get(String caminho) => _enviar(http.get(Uri.parse('$kApi$caminho'), headers: _headers));
  Future<dynamic> post(String caminho, [Object? corpo]) =>
      _enviar(http.post(Uri.parse('$kApi$caminho'), headers: _headers, body: jsonEncode(corpo ?? {})));
  Future<dynamic> put(String caminho, [Object? corpo]) =>
      _enviar(http.put(Uri.parse('$kApi$caminho'), headers: _headers, body: jsonEncode(corpo ?? {})));
  Future<dynamic> patch(String caminho, [Object? corpo]) =>
      _enviar(http.patch(Uri.parse('$kApi$caminho'), headers: _headers, body: jsonEncode(corpo ?? {})));
  Future<dynamic> delete(String caminho) => _enviar(http.delete(Uri.parse('$kApi$caminho'), headers: _headers));

  Future<dynamic> _enviar(Future<http.Response> pedido) async {
    final http.Response res;
    try {
      res = await pedido.timeout(const Duration(seconds: 15));
    } catch (_) {
      throw ApiException(0, 'SEM_REDE', 'Sem ligação. Verifique a internet e tente de novo.');
    }
    final json = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      if (res.statusCode == 401) token = null;
      final data = json['data'] as Map<String, dynamic>?;
      throw ApiException(res.statusCode, data?['codigo'] ?? 'ERRO', json['detail'] ?? 'Erro', data?['detalhes']);
    }
    return json['data'];
  }
}
```

O envio de ficheiros (multipart) está na secção 6.

---

## 4. Sessão: entrar, manter e sair

Não há passwords. A pessoa entra com um código de 6 dígitos enviado por SMS.

```
 Ecrã 01                 Ecrã 11                         Destino
 ┌──────────────┐ POST   ┌──────────────┐ POST            ┌───────────────────────────┐
 │ Telemóvel    │──────▶ │ Código (6)   │───────────────▶ │ precisa_registo? → ecrã 12│
 │ cliente/prof │ /pedir │              │ /verificar      │ senão → Início do perfil  │
 └──────────────┘        └──────────────┘  → token        └───────────────────────────┘
```

### Passo 1: pedir o código

```http
POST /api/auth/sms/pedir
{ "telemovel": "923 000 000", "perfil": "cliente", "criar_conta": false }
```

```json
"data": {
  "mensagem": "Enviámos um código por SMS para +244 923 000 000.",
  "expira_em_min": 5,
  "reenviar_em_s": 60,
  "codigo_dev": "123456"
}
```

- `telemovel` aceita `923000000`, `923 000 000`, `+244923000000`, `00244…` ou `244…`. Só números angolanos (9 dígitos começados por 9).
- `perfil`: `cliente` (por omissão) ou `profissional`.
- Use `reenviar_em_s` para o contador do botão "Reenviar código".
- `codigo_dev` só existe fora de produção: pode pré-preencher o campo em modo debug.
- **429** se pedir outro código antes de 60 s (`detail`: "Pode pedir um novo código daqui a N segundos.") ou mais de 3 em 10 minutos.

### Passo 2: verificar o código

```http
POST /api/auth/sms/verificar
{ "telemovel": "+244923000000", "codigo": "123456", "perfil": "cliente",
  "aceita_privacidade": true, "nome": "Maria Kiala", "dispositivo": "Pixel 7", "push_token": "fcm…" }
```

```json
"data": {
  "token": "eyJhbGciOiJIUzI1NiIs…",
  "novo": false,
  "perfil_ativo": "cliente",
  "precisa_registo": false,
  "utilizador": { EuJSON }
}
```

- Se o número ainda não tem conta, a conta é criada aqui. Nesse caso `aceita_privacidade: true` é obrigatório (senão 400 `PRIVACIDADE_EM_FALTA`). `nome`, `dispositivo` e `push_token` são opcionais.
- `precisa_registo: true` → levar a pessoa ao registo profissional (ecrã 12, `PUT /profissionais/eu`).
- Erros: 400 `CODIGO_ERRADO`, 400 `CODIGO_EXPIRADO` (5 minutos), 429 depois de 5 tentativas, 403 `CONTA_DESATIVADA`.

**Guarde o `token`** e envie-o em todos os pedidos que precisam de sessão:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs…
```

O token vale 30 dias. Guarde-o num sítio seguro (`flutter_secure_storage` no telemóvel; na web, `localStorage` ou um cookie da sua camada de servidor).

### Ao abrir a app

1. Se há token guardado, chame `GET /api/eu`.
2. **200** → a sessão continua; use `perfil_ativo` para escolher o Início de cliente ou de profissional.
3. **401** → apague o token e mostre o ecrã de entrada.

### Mudar entre cliente e profissional (ecrã 20)

A mesma conta pode usar os dois modos. O modo vive na sessão:

```http
PUT /api/eu/perfil-ativo
{ "perfil": "profissional" }
```

→ `data: { "perfil_ativo": "profissional", "utilizador": EuJSON }`. Se `utilizador.profissional.registo_completo` for `false`, mostre o registo profissional. Muitos endpoints dependem do modo: um endpoint "só cliente" dá **403** a uma sessão em modo profissional.

### Sair e apagar conta

| Ação | Pedido | Depois |
| --- | --- | --- |
| Sair deste dispositivo | `POST /api/auth/sair` | Apagar o token |
| Desativar a conta (RGPD) | `DELETE /api/eu` | Termina todas as sessões; apagar o token |

### Entrada por email (alternativa)

`POST /auth/codigo/pedir` `{ email }` e `POST /auth/codigo/verificar` `{ email, codigo, nome?, telemovel?, tipo_perfil?, aceita_privacidade? }`. Um email novo precisa de `nome`, `telemovel`, `tipo_perfil` e `aceita_privacidade: true`; sem eles a API responde 400 `REGISTO_INCOMPLETO` e a app mostra o passo de registo. A resposta é a mesma do SMS.

---

## 5. Erros: o que mostrar e o que fazer

**Regra geral:** mostre sempre o `detail`. As mensagens já estão em português, no tom da app. Use o `codigo` só quando o ecrã tem de reagir de forma diferente.

| HTTP | O que significa | O que a app faz |
| --- | --- | --- |
| 0 / timeout | Sem rede | "Sem ligação…" + botão Tentar de novo; guardar rascunhos localmente |
| 400 | Dados errados | Mostrar `detail`; com `DADOS_INVALIDOS`, marcar cada campo de `detalhes` |
| 401 | Sem sessão ou expirada | Apagar o token e ir para o login |
| 403 | Sem permissão (perfil errado, recurso de outra pessoa) | Mostrar `detail`; confirmar o perfil ativo |
| 404 | Não existe (ou não é seu) | Nos ecrãs de detalhe, mostrar "não encontrado" e voltar |
| 409 | Conflito com o estado atual | Mostrar `detail` e **recarregar** os dados (o estado mudou entretanto) |
| 422 | Regra de negócio (ex.: garantia de 7 dias terminou) | Mostrar `detail` |
| 429 | Demasiadas tentativas | Mostrar `detail` e desativar o botão por uns segundos |
| 5xx | Erro no servidor | "Ocorreu um erro inesperado. Tente de novo." |

### Códigos de erro (`data.codigo`)

| Código | HTTP | Quando |
| --- | --- | --- |
| `DADOS_INVALIDOS` | 400 | Validação do corpo/query; `detalhes` = `[{campo, mensagem}]` |
| `JSON_INVALIDO` | 400 | O corpo não é JSON válido |
| `PEDIDO_INVALIDO` | 400 | Outros dados inválidos |
| `UPLOAD_INVALIDO` | 400 | Ficheiro que não é imagem, demasiado grande ou ilegível |
| `CODIGO_ERRADO` | 400 | Código SMS/email ou código do serviço errado (o `detail` diz quantas tentativas restam) |
| `CODIGO_EXPIRADO` | 400 | Código de entrada expirou: pedir outro |
| `PRIVACIDADE_EM_FALTA` | 400 | Conta nova sem `aceita_privacidade: true` |
| `REGISTO_INCOMPLETO` | 400 | Entrada por email com um email novo, sem os dados de registo |
| `CATEGORIA_INVALIDA` | 400 | Chave ou id de categoria inexistente |
| `MORADA_INVALIDA` | 400 | Morada que não existe ou não é sua |
| `DATA_EM_FALTA` | 400 | Pedido agendado sem data |
| `VALOR_MINIMO` | 400 | Proposta abaixo de 500 Kz |
| `SEM_HORA_PEDIDA` | 400 | Proposta "na hora pedida" num pedido sem hora marcada |
| `QR_EXPIRADO` | 400 | O QR passou dos 10 minutos: o cliente abre de novo o ecrã do QR |
| `ETIQUETA_INVALIDA` | 400 | Etiqueta de avaliação desconhecida |
| `VERIFICACAO_INCOMPLETA` | 400 | Enviar verificação sem documento e rosto |
| `SEM_DISTANCIA` / `SEM_TEMPO_PROMETIDO` | 400 | Estimativa de chegada impossível (sem GPS / proposta "na hora pedida") |
| `REFERENCIA_INVALIDA` | 400 | Um id indicado não existe |
| `NAO_AUTENTICADO` | 401 | Falta o token ou a sessão expirou |
| `SEM_PERMISSAO` | 403 | Perfil errado para esta ação |
| `CONTA_DESATIVADA` | 403 | A conta foi desativada |
| `NAO_ENCONTRADO` | 404 | Recurso inexistente ou de outra pessoa |
| `ROTA_INEXISTENTE` | 404 | Caminho errado (verifique o URL) |
| `SEM_SERVICO_POR_CONFIRMAR` | 404 | O profissional não tem serviços à espera de código |
| `CONFLITO` | 409 | O estado mudou (proposta já respondida, pedido fechado…) |
| `PEDIDO_NAO_EDITAVEL` | 409 | Editar um pedido com proposta aceite, concluído ou cancelado |
| `DESFAZER_IMPOSSIVEL` | 409 | Desfazer a aceitação depois dos 5 minutos |
| `ALTERACAO_PENDENTE` | 409 | Confirmar com uma alteração de preço por responder |
| `TELEMOVEL_EM_USO` / `EMAIL_EM_USO` | 409 | Já pertence a outra conta |
| `DUPLICADO` | 409 | Registo repetido (ex.: segunda avaliação, segunda proposta) |
| `EM_USO` | 409 | Apagar algo que está a ser usado (ex.: morada de um pedido) |
| `REGRA_DE_NEGOCIO` | 422 | Regra da base de dados (garantia de 7 dias, avaliar sem confirmação…) |
| `DEMASIADOS_PEDIDOS` | 429 | Limite de tentativas ou de códigos |
| `ERRO_INTERNO` | 500 | Erro inesperado |

---

## 6. Fotos e ficheiros

### Enviar (multipart/form-data)

Os endpoints com fotos recebem `multipart/form-data`. Os campos de texto vão no mesmo formulário.

| Endpoint | Campo do ficheiro | Máx. | Outros campos |
| --- | --- | --- | --- |
| `PUT /eu/foto` | `foto` | 1 | — |
| `POST /pedidos/:id/fotos` | `fotos` | 5 | — |
| `POST /conversas/:id/mensagens` | `foto` | 1 | `texto` |
| `POST /pedidos/:id/reclamacoes` | `foto` | 1 | `tipo`, `descricao` |
| `POST /profissionais/eu/trabalhos` | `fotos` | 5 | `legenda`, `pedido_id` |
| `PUT /profissionais/eu/verificacao/documento` | `documento` | 1 | `tipo_documento`, `numero_documento` |
| `PUT /profissionais/eu/verificacao/rosto` | `rosto` | 1 | — |
| `POST /profissionais/eu/verificacao` | `documento`, `selfie` | 1 + 1 | `tipo_documento`, `numero_documento` |

- Tipos aceites: JPG, PNG, WEBP, HEIC. Máximo 5 MB por ficheiro (`UPLOAD_MAX_MB`).
- O servidor redimensiona para 1280 px e converte para JPEG: não é preciso comprimir antes, mas comprimir no telemóvel poupa dados.
- **Não** defina o `Content-Type` à mão: o `fetch`/`http` acrescenta o `boundary`.

```ts
// TypeScript
const form = new FormData();
form.append('texto', 'Já cheguei ao portão');
form.append('foto', ficheiro); // File do <input type="file">
await api('POST', `/conversas/${id}/mensagens`, form);
```

```dart
// Dart
final pedido = http.MultipartRequest('POST', Uri.parse('$kApi/pedidos/$id/fotos'))
  ..headers['Authorization'] = 'Bearer $token';
for (final f in fotos) {
  pedido.files.add(await http.MultipartFile.fromPath('fotos', f.path));
}
final res = await http.Response.fromStream(await pedido.send());
```

### Mostrar

Os campos `foto_url`, `url` e semelhantes trazem um caminho relativo à origem do servidor, **sem** `/api`:

```
foto_url: "/uploads/perfis/3f2a….jpg"  →  https://api.kisalu.malavo.tech/uploads/perfis/3f2a….jpg
```

```ts
const imagem = (u: string | null) => (u ? (u.startsWith('http') ? u : ORIGEM + u) : null);
```

Se vier `null`, mostre o avatar com as iniciais ou um ícone.

Documentos de identidade, fotografias do rosto e fotos de reclamações **nunca** são públicos. Só o admin os vê, pela API e com token (`GET /admin/verificacoes/:id/documento`, `/selfie`, `GET /admin/reclamacoes/:id/foto`), e a resposta é a imagem JPEG, não JSON.

---

## 7. Listas e paginação

As listas aceitam `limit` (1 a 100, 20 por omissão) e `offset` (0 por omissão):

```http
GET /api/pedidos?limit=20&offset=40
```

Para "carregar mais", some `limit` ao `offset` até a resposta trazer menos de `limit` itens.

As mensagens de uma conversa usam um cursor: `GET /conversas/:id/mensagens?limit=30&antes_de=<id da mensagem mais antiga que já tem>`.

---

## 8. Atualizações em tempo real

A API não tem WebSockets. Para manter os ecrãs atualizados, faça **polling** só enquanto o ecrã está aberto, e recarregue sempre ao voltar ao ecrã:

| Ecrã | Pedido | Intervalo sugerido |
| --- | --- | --- |
| Chat aberto | `GET /conversas/:id` | 5 s |
| Propostas a chegar | `GET /pedidos/:id` | 15 s |
| QR do cliente (à espera da leitura) | `GET /pedidos/:id` (até `estado = concluido`) | 5 s |
| Painel do profissional | `GET /profissionais/eu/painel` | 30 s |
| Sino de notificações | `GET /notificacoes?limit=1` (lê `nao_lidas`) ou `GET /eu` (`tem_novidades`) | 60 s |

As notificações push (Firebase) ainda não estão ligadas no servidor, mas envie já o `push_token` no login ou em `PATCH /eu { push_token }`.

---

## 9. Valores fixos (enums)

### Categorias (`GET /categorias`)

Use sempre a `chave`. Os ícones são nomes de [Material Icons](https://fonts.google.com/icons).

| chave | nome | ícone | destaque |
| --- | --- | --- | --- |
| `eletricista` | Eletricista | `bolt` | sim |
| `canalizador` | Canalizador | `water_drop` | sim |
| `mecanico` | Mecânico | `car_repair` | sim |
| `pedreiro` | Pedreiro | `foundation` | sim |
| `ar_cond` | Ar condicionado | `ac_unit` | sim |
| `cabeleireira` | Cabeleireira | `content_cut` | sim |
| `pintor` | Pintor | `format_paint` | sim |
| `limpeza` | Limpeza | `cleaning_services` | sim |
| `carpinteiro` | Carpinteiro | `carpenter` | não |
| `jardinagem` | Jardinagem | `yard` | não |
| `informatica` | Informática | `computer` | não |
| `serralharia` | Serralharia | `hardware` | não |
| `transporte` | Transporte | `local_shipping` | não |

Carregue a lista da API (pode mudar) e guarde-a em cache: raramente muda.

### Estado do pedido

```
rascunho ──publicar──▶ publicado ──1.ª proposta──▶ com_propostas
                           │                            │
                           └──────── aceitar ───────────┤
                                                        ▼
                     aceite ──▶ a_caminho ──▶ em_curso ──confirmar (QR/código)──▶ concluido
                       │  (5 min: desfazer volta a com_propostas)
  (qualquer estado antes de em_curso) ──cancelar──▶ cancelado
```

| Estado | Mostrar como | Grupo na app |
| --- | --- | --- |
| `rascunho` | Rascunho | novo |
| `publicado` | À espera de propostas | novo |
| `com_propostas` | N propostas | novo |
| `aceite` | Acordo fechado | em curso |
| `a_caminho` | A caminho | em curso |
| `em_curso` | Em curso | em curso |
| `concluido` | Concluído | concluído |
| `cancelado` | Cancelado | cancelado |

### Outros

| Campo | Valores |
| --- | --- |
| Estado da proposta | `enviada`, `aceite`, `recusada`, `retirada` |
| `metodo_pagamento` | `dinheiro` (por omissão), `multicaixa_express`, `transferencia` |
| Etiquetas de avaliação | `pontual`, `preco_justo`, `simpatico`, `trabalho_limpo`, `rapido` |
| Tipo de reclamação | `trabalho_mal_feito`, `preco_diferente`, `nao_compareceu`, `atraso`, `comportamento`, `outro` |
| Estado da reclamação | `aberta`, `em_analise`, `resolvida`, `rejeitada` |
| Estado da verificação | `nao_pedida`, `rascunho`, `pendente`, `aprovada`, `rejeitada` |
| `tipo_documento` | `bilhete_identidade`, `passaporte`, `cartao_residente` |
| Tipo de notificação | `novo_pedido`, `nova_proposta`, `proposta_aceite`, `estado_pedido`, `alteracao_preco`, `nova_mensagem`, `lembrete_avaliacao`, `reclamacao`, `sistema` |
| `acao` da notificação (para onde navegar) | `ver_propostas`, `ver_pedido`, `ver_qr`, `ver_alteracao` ou `null` |

---

## 10. Fluxos do cliente

### 10.1 Início (ecrã 02)

Carregue em paralelo:

```http
GET /api/eu                              → nome, zona, tem_novidades
GET /api/categorias                      → grelha (em_destaque = true)
GET /api/profissionais/perto?limit=20    → "Perto de si" (ProfissionalResumo[])
GET /api/pedidos/em-curso                → cartão "Serviço em curso" (PedidoJSON ou null)
```

`/profissionais/perto` usa a morada predefinida. Para usar o GPS atual, acrescente `&lat=-8.92&lng=13.18`. Filtros: `categoria_chave`, `raio_km`.

### 10.2 Pesquisar e ver um profissional (ecrãs 03 e 22)

```http
GET /api/profissionais?categoria_chave=canalizador&q=joaquim&verificado=true&ordenar=avaliacao&lat=-8.92&lng=13.18&raio_km=15
GET /api/profissionais/2?lat=-8.92&lng=13.18      → ProfissionalDetalhe
GET /api/profissionais/2/estatisticas              → bloco "Avaliações em números"
GET /api/profissionais/2/avaliacoes?limit=20       → "Ver todas"
GET /api/profissionais/mapa?raio_km=5              → [{ x, y, profissional }]
```

- `ordenar`: `avaliacao` (por omissão), `distancia` (precisa de `lat`/`lng`) ou `servicos`.
- No mapa, `x` e `y` vão de 0 a 1, com (0,0) no canto superior esquerdo: posicione o pino em `left = x * largura`, `top = y * altura`.
- Favoritos: `PUT /favoritos/2` (adicionar), `DELETE /favoritos/2` (remover), `GET /favoritos` (lista).

### 10.3 Moradas

```http
GET    /api/moradas
POST   /api/moradas   { "rotulo": "Casa", "endereco": "Rua 21, Casa 14", "ponto_referencia": "Perto da cantina do Sr. Zé",
                        "bairro": "Talatona", "municipio": "Talatona", "provincia": "Luanda",
                        "latitude": -8.92, "longitude": 13.185, "predefinida": true }
PUT    /api/moradas/:id   (mesmo corpo)
DELETE /api/moradas/:id   (409 EM_USO se já foi usada num pedido)
```

Envie `latitude`/`longitude` sempre que tiver GPS: sem eles não há distâncias nem estimativa de chegada.

### 10.4 Criar um pedido (ecrã 10)

```http
POST /api/pedidos
{ "categoria_chave": "canalizador",
  "titulo": "Fuga de água na cozinha",
  "descricao": "Cano a pingar debaixo do lava-loiça.",
  "zona": "Talatona",
  "ponto_referencia": "Portão verde",
  "quando": null,
  "publicar": true }
```

→ **201** `data: { id, estado, pedido: PedidoJSON, profissionais_avisados, categoria_plural }`

- `quando: null` = "o mais cedo possível"; uma data ISO = agendado.
- Em vez de `zona` + `ponto_referencia` pode enviar `morada_id` de uma morada guardada.
- `publicar: false` guarda como rascunho (útil com rede fraca); depois `POST /pedidos/:id/publicar`.
- Fotos (opcionais) num segundo pedido: `POST /pedidos/:id/fotos` (multipart, campo `fotos`, até 5).
- Use `profissionais_avisados` e `categoria_plural` na mensagem: "Avisámos 6 canalizadores perto de si."

Editar antes de aceitar uma proposta: `PATCH /pedidos/:id` com só os campos que mudam (409 `PEDIDO_NAO_EDITAVEL` depois). Cancelar: `POST /pedidos/:id/cancelar { "motivo": "…" }`.

### 10.5 Comparar e aceitar propostas (ecrãs 04 e 08)

```http
GET /api/pedidos/1/propostas?ordenar=preco        → PropostaJSON[]  (preco | avaliacao | chegada)
```

Cada proposta traz `valor_total`, `componentes` (mão de obra, material, deslocação), `chegada_prevista`, `profissional` e `estimativa_chegada` (Monte Carlo). Linha "Chega a tempo em ~N% dos casos": `N = round(prob_cumprir * 20) * 5`.

Falar com um profissional antes de decidir:

```http
POST /api/pedidos/1/conversas   { "profissional_id": 2 }    → conversa (usar o id em /conversas/:id)
```

Aceitar:

```http
POST /api/propostas/7/aceitar
```

```json
"data": { "pedido_id": 1, "titulo": "Fuga de água na cozinha", "profissional": "Joaquim Manuel",
          "profissional_telemovel": "+244923000002", "valor_acordado": 12500, "valor_formatado": "12 500 Kz",
          "inclui": "Mão de obra · material · deslocação", "hora_prevista_chegada": "ISO", "conversa_id": 1,
          "mensagem": "Acordo fechado. O preço só muda se aprovar uma alteração na app." }
```

Depois de aceitar, recarregue `GET /pedidos/1`. Durante 5 minutos pode mostrar o botão **Desfazer**: `POST /pedidos/1/desfazer-aceitacao` (depois disso, 409 `DESFAZER_IMPOSSIVEL`). Recusar uma proposta: `POST /propostas/:id/recusar`.

### 10.6 Acompanhar o serviço (ecrã 09)

`GET /pedidos/:id` devolve o PedidoJSON completo com `estado`, `profissional`, `valor_acordado`, `conversa_id`, `historico`, `pode_reclamar` e `avaliado`. O profissional muda o estado para `a_caminho` e `em_curso`; o cliente recebe uma notificação.

Se o profissional pedir outro preço, chega uma notificação `alteracao_preco` (`acao: "ver_alteracao"`). Responda com:

```http
POST /api/alteracoes-preco/:id/responder   { "aprovar": true }
→ { "id": 4, "estado": "aprovada", "valor_acordado": 15000 }
```

### 10.7 Mostrar o QR para confirmar (ecrã 05)

Só quando o trabalho está feito:

```http
GET /api/pedidos/1/qr
```

```json
"data": { "pedido_id": 1, "token": "kx_qr_…", "codigo": "482173", "codigo_formatado": "482 173",
          "valido_ate": "ISO", "valor_acordado": 12500, "valor_formatado": "12 500 Kz",
          "profissional": ProfissionalResumo, "categoria": "Canalizador", "categoria_chave": "canalizador",
          "rotulo_acessivel": "Código QR para confirmar serviço de 12 500 Kz", "instrucoes": ["…"] }
```

- Desenhe o **`token`** num QR (ex.: `qr_flutter`, `qrcode` no npm) e mostre o `codigo_formatado` por baixo, para quando a câmara do profissional não funciona.
- O QR vale 10 minutos (`valido_ate`). Chamar de novo o endpoint renova-o: faça-o quando faltar pouco ou quando o ecrã voltar a abrir.
- Use `rotulo_acessivel` como `semanticsLabel`/`aria-label` do QR.
- Faça polling a `GET /pedidos/1` até `estado = "concluido"` e então mostre o comprovativo.

### 10.8 Comprovativo, avaliação e garantia

```http
GET  /api/pedidos/1/comprovativo     → ComprovativoJSON (numero_comprovativo, valor_formatado, partilha_whatsapp…)
POST /api/pedidos/1/avaliacao        { "estrelas": 5, "etiquetas": ["pontual", "preco_justo"], "comentario": "Muito bom." }
```

- `partilha_whatsapp` é o texto pronto para partilhar.
- Só se avalia uma vez e só depois de confirmado (`avaliado: true` no PedidoJSON → esconder o botão).
- Reportar um problema (enquanto `pode_reclamar` for `true`: durante o serviço ou até 7 dias depois): `POST /pedidos/1/reclamacoes` em multipart com `tipo`, `descricao` (10 a 2000 caracteres) e `foto` opcional. Depois dos 7 dias: 422. As minhas reclamações: `GET /reclamacoes`.

### 10.9 Histórico (ecrã 07)

```http
GET /api/pedidos?grupo=ativos&limit=20        (ativos | rascunhos | concluidos | cancelados)
POST /api/pedidos/5/pedir-de-novo             → { id, estado: "rascunho", mensagem, pedido }
```

"Pedir de novo" cria um rascunho: mostre-o para rever e publique com `POST /pedidos/:id/publicar`.

---

## 11. Fluxos do profissional

### 11.1 Registo (ecrã 12)

```http
PUT /api/profissionais/eu
{ "nome_completo": "Joaquim Manuel", "categorias": ["canalizador", "pedreiro"], "anos_experiencia": 6,
  "zona": "Talatona, Luanda", "raio_atuacao_km": 10, "latitude": -8.91, "longitude": 13.18 }
```

→ `{ perfil_ativo: "profissional", utilizador: EuJSON }`. Só os campos enviados mudam; também aceita `bio`, `mao_obra_desde` e `especialidades`. O mesmo endpoint liga e desliga o interruptor "Disponível para trabalhar": `{ "disponivel": false }`.

Horário semanal (opcional): `PUT /profissionais/eu/disponibilidade { "horarios": [{ "dia_semana": 1, "hora_inicio": "08:00", "hora_fim": "18:00" }] }` (1 = segunda … 7 = domingo).

### 11.2 Verificação de identidade (ecrã 13)

```http
GET  /api/profissionais/eu/verificacao              → { estado, documento_enviado, rosto_enviado, motivo_rejeicao }
PUT  /api/profissionais/eu/verificacao/documento    multipart: documento + tipo_documento
PUT  /api/profissionais/eu/verificacao/rosto        multipart: rosto
POST /api/profissionais/eu/verificacao/enviar       → estado "pendente" (análise até 48 h)
```

Fora de produção, enviar `{}` sem ficheiro regista uma captura simulada (útil no emulador). Em `rejeitada`, mostre `motivo_rejeicao` e deixe enviar de novo.

### 11.3 Início do profissional (ecrã 14)

```http
GET /api/profissionais/eu/painel
→ { nome, zona, raio_km, pedidos_novos, rating, servicos, disponivel, verificado, pedidos: [PedidoPertoJSON] }
```

Cada pedido perto traz só a zona e a distância. A morada exata e o telemóvel do cliente só aparecem depois de a proposta ser aceite. Lista completa com paginação: `GET /pedidos/proximos`.

### 11.4 Enviar proposta (ecrã 15)

```http
GET  /api/pedidos/10            → detalhe (com distancia_km e novo)
POST /api/pedidos/10/propostas
{ "valor_mao_obra": 8000, "valor_material": 3500, "valor_deslocacao": 1000,
  "material_detalhe": "sifão e vedante", "tempo_chegada_min": 40, "mensagem": "Posso ir já." }
```

→ **201** PropostaJSON.

- Total mínimo 500 Kz (400 `VALOR_MINIMO`). Mostre o total `mao_obra + material + deslocacao` enquanto a pessoa escreve.
- Em vez de `tempo_chegada_min`, `"na_hora_pedida": true` (só se o pedido tem hora marcada).
- Uma proposta por pedido. Corrigir antes de ser aceite: `PATCH /propostas/:id`; retirar: `POST /propostas/:id/retirar`.

### 11.5 Fazer o serviço

Quando a proposta é aceite chega a notificação `proposta_aceite`. Em `GET /pedidos/:id` passa a vir `contacto_cliente` (nome, telemóvel, morada, ponto de referência, GPS).

```http
PATCH /api/pedidos/10/estado   { "estado": "a_caminho" }
PATCH /api/pedidos/10/estado   { "estado": "em_curso" }
```

Transições válidas: `aceite → a_caminho`, `aceite → em_curso`, `a_caminho → em_curso`. Precisa de outro preço? `POST /pedidos/10/alteracoes-preco { "valor_novo": 15000, "motivo": "Foi preciso trocar o sifão inteiro." }` e espere a resposta do cliente (enquanto estiver pendente não se pode confirmar: 409 `ALTERACAO_PENDENTE`).

### 11.6 Confirmar com o código ou o QR (ecrã 16)

```http
GET  /api/pedidos/por-confirmar/lista     → [{ pedido_id, servico, cliente, valor }]
POST /api/pedidos/confirmar               { "codigo": "482 173", "metodo_pagamento": "dinheiro" }
                                       ou { "token_qr": "kx_qr_…", "metodo_pagamento": "multicaixa_express" }
```

→ ComprovativoJSON. Não é preciso indicar o pedido: a API encontra-o pelo código.

- Leia o QR com a câmara (ex.: `mobile_scanner`) e envie o texto lido em `token_qr`, ou deixe escrever os 6 dígitos em `codigo` (espaços são aceites).
- `CODIGO_ERRADO` → mostrar `detail` (diz quantas tentativas restam). Ao 6.º erro, 429: o cliente tem de abrir de novo o QR para gerar outro código.
- `QR_EXPIRADO` → pedir ao cliente para abrir de novo o QR.
- `SEM_SERVICO_POR_CONFIRMAR` (404) → não há nenhum serviço seu à espera.

### 11.7 Galeria de trabalhos

```http
POST   /api/profissionais/eu/trabalhos       multipart: fotos (até 5), legenda, pedido_id?
DELETE /api/profissionais/eu/trabalhos/:id
```

---

## 12. Conversas e notificações

### Chat (ecrãs 18 e 19)

```http
GET  /api/conversas                       → [ConversaJSON] (com a última mensagem e nao_lidas)
GET  /api/conversas/1                     → ConversaJSON com as últimas 50 mensagens (não marca como lida)
POST /api/conversas/1/lida                → { id, nao_lidas: 0 }
POST /api/conversas/1/mensagens           { "texto": "Chego em 10 minutos" }  → MensagemJSON
GET  /api/conversas/1/mensagens?limit=30&antes_de=120   → mensagens mais antigas (marca como lidas)
```

- A lista segue o perfil ativo: em modo cliente vêm as conversas dos seus pedidos; em modo profissional, as dele.
- `minha: true` → bolha à direita. `lida` só faz sentido nas suas mensagens (os dois vistos).
- Texto até 1000 caracteres. Para enviar uma foto use multipart (campos `texto` e `foto`).
- Ao abrir o chat: `GET /conversas/:id` e depois `POST /conversas/:id/lida`.

### Notificações

```http
GET  /api/notificacoes?limit=20&offset=0&so_nao_lidas=false
→ { "nao_lidas": 2, "notificacoes": [{ id, tipo, titulo, corpo, pedido_id, acao, lida, criado_em }] }
POST /api/notificacoes/9/lida
POST /api/notificacoes/lidas
```

Ao tocar numa notificação, marque-a como lida e navegue pela `acao`:

| `acao` | Ecrã |
| --- | --- |
| `ver_propostas` | Propostas do `pedido_id` (ecrã 04) |
| `ver_pedido` | Detalhe do `pedido_id` |
| `ver_qr` | QR do `pedido_id` (ecrã 05) |
| `ver_alteracao` | Detalhe do `pedido_id`, com a alteração de preço por responder |
| `null` | Detalhe do `pedido_id`, se houver |

---

## 13. Conta e ajuda

| Ação | Pedido |
| --- | --- |
| Os meus dados | `GET /eu` |
| Mudar nome, telemóvel, email ou push | `PATCH /eu { nome?, telemovel?, email?, push_token? }` (409 se já forem de outra conta) |
| Mudar a foto | `PUT /eu/foto` (multipart, campo `foto`) → `{ foto_url }` |
| Perguntas frequentes | `GET /ajuda/perguntas?tema=QR%20Code&q=codigo` (sem token) |
| Etiquetas de avaliação | `GET /etiquetas` (sem token) |

---

## 14. Administração

Só para contas `admin` (as outras recebem 403).

```http
GET   /api/admin/verificacoes?estado=pendente            (pendente | aprovada | rejeitada)
GET   /api/admin/verificacoes/:id/documento              → imagem JPEG
GET   /api/admin/verificacoes/:id/selfie                 → imagem JPEG
POST  /api/admin/verificacoes/:id/decidir                { "aprovar": false, "motivo_rejeicao": "Foto desfocada" }
GET   /api/admin/reclamacoes?estado=aberta
GET   /api/admin/reclamacoes/:id/foto                    → imagem JPEG
PATCH /api/admin/reclamacoes/:id                         { "estado": "resolvida", "resolucao": "…" }
```

As imagens precisam do token, por isso não funcionam num `<img src>` simples. Descarregue-as com o cliente HTTP (blob) e mostre com `URL.createObjectURL(blob)` na web ou `Image.memory(bytes)` no Flutter.

---

## 15. Lista de verificação da integração

- [ ] O endereço base vem de configuração (`--dart-define`, `.env` do frontend), nunca escrito no código.
- [ ] O cliente lê sempre `data` e lança erro com `detail` + `data.codigo`.
- [ ] 401 em qualquer pedido apaga o token e volta ao login.
- [ ] Os formulários mostram `data.detalhes` campo a campo.
- [ ] As datas são convertidas para a hora local; os valores em Kz não são arredondados de novo.
- [ ] As fotos usam a origem do servidor + o caminho relativo.
- [ ] Depois de um 409, os dados do ecrã são recarregados.
- [ ] Os ecrãs "vivos" (chat, QR, propostas) fazem polling só enquanto estão abertos.
- [ ] O `push_token` é enviado no login ou em `PATCH /eu`.

---

## 16. Formas JSON (o conteúdo de `data`)

Estas são as formas dos objetos que a API devolve. Os nomes (PedidoJSON, PropostaJSON…) são os usados ao longo deste guia. Os campos podem crescer com o tempo: ignore os que não conhece em vez de falhar.

### ProfissionalResumo

```json
{ "id": 2, "nome": "Joaquim Manuel", "foto_url": null, "categoria": "Canalizador", "categoria_chave": "canalizador",
  "zona": "Talatona, Luanda", "distancia_km": 1.2, "rating": 4.8, "num_avaliacoes": 126, "servicos_confirmados": 126,
  "anos_experiencia": 6, "verificado": true, "mao_de_obra_desde": 8000 }
```

- `categoria` é a categoria principal do profissional (a primeira pela ordem do catálogo).
- `distancia_km`, `anos_experiencia` e `mao_de_obra_desde` podem vir `null`: mostre `—` ou use `0`.

### ProfissionalDetalhe (`GET /profissionais/:id`)

É o ProfissionalResumo com mais estes campos:

```json
{ "especialidades": ["Fugas de água"],
  "trabalhos_feitos": [{ "id": 1, "legenda": "Antes/depois", "url": "/uploads/trabalhos/x.jpg" }],
  "total_trabalhos_feitos": 3,
  "avaliacoes": [{ "autor": "Maria K.", "estrelas": 5, "comentario": "…", "etiquetas": ["pontual", "preco_justo"] }] }
```

`avaliacoes_recentes` também vem, igual a `avaliacoes`, por compatibilidade.

### PropostaJSON

```json
{ "id": 1, "proposta_id": 1, "pedido_id": 1, "estado": "enviada", "valor_total": 12500,
  "componentes": { "mao_de_obra": 8000, "material": 3500, "deslocacao": 1000 },
  "material_detalhe": "sifão e vedante", "inclui_descricao": "Mão de obra · material · deslocação",
  "tempo_chegada_min": 40, "na_hora_pedida": false, "chegada_prevista": "ISO",
  "estimativa_chegada": EstimativaChegada | null, "profissional": ProfissionalResumo }
```

- `chegada_prevista`: com `na_hora_pedida`, é a hora pedida pelo cliente; depois de aceite, a hora da aceitação + `tempo_chegada_min`; antes disso, agora + `tempo_chegada_min`.
- `estimativa_chegada` só vem para o cliente do pedido e quando há GPS e minutos prometidos; nos outros casos é `null`.
- Em `GET /pedidos/:id/propostas` cada proposta traz também `valor_formatado`.

### EstimativaChegada (Monte Carlo)

```json
{ "simulacoes": 10000, "media_min": 19, "p50_min": 16.6, "p90_min": 32.8, "prob_cumprir": 0.98 }
```

### PedidoJSON

```json
{ "id": 1, "titulo": "Fuga de água na cozinha", "descricao": "…", "categoria_chave": "canalizador", "estado": "com_propostas",
  "criado_em": "ISO", "publicado_em": "ISO", "concluido_em": null, "data_pretendida": "ISO | null", "zona": "Talatona",
  "num_fotos": 1, "total_propostas": 3, "profissional": ProfissionalResumo | null, "valor_acordado": 12500 | null,
  "proposta_aceite_id": 1 | null, "cliente_curto": "Maria K." | null, "avaliado": false, "pode_reclamar": true,
  "propostas": [PropostaJSON] }
```

- `zona` é o bairro da morada (ou o município, se não houver bairro).
- `cliente_curto` só vem quando quem pede é o profissional: o nome do cliente aparece sempre abreviado ("Maria K.").
- Na lista `GET /pedidos`, `propostas` vem `[]`.
- `avaliado`: o cliente já avaliou este serviço.
- `pode_reclamar`: há proposta aceite e o pedido está `aceite`, `a_caminho` ou `em_curso`, ou foi concluído há menos de 7 dias.
- `data_pretendida: null` = "o mais cedo possível".

**`GET /pedidos/:id`** junta ao PedidoJSON o detalhe completo: `morada`, `acordo`, `historico`, `garantia`, `conversa_id`… Para um profissional traz também `distancia_km` e `novo`. O campo `contacto_cliente` só vem preenchido para o profissional da proposta aceite (e para o admin); para os outros é `null`:

```json
"contacto_cliente": { "nome": "Maria Kiala", "telemovel": "+244923000000", "morada": "Rua 21, Casa 14",
  "ponto_referencia": "Perto da cantina do Sr. Zé", "zona": "Talatona", "municipio": "Talatona", "provincia": "Luanda",
  "latitude": -8.92, "longitude": 13.185 }
```

### PedidoPertoJSON (painel do profissional)

```json
{ "id": 7, "titulo": "Reparar muro do quintal", "descricao": "…", "categoria_chave": "pedreiro", "zona": "Viana",
  "distancia_km": 1.8, "data_pretendida": "ISO | null", "publicado_em": "ISO", "novo": true }
```

`novo` é verdadeiro quando o profissional ainda não enviou proposta e o pedido foi publicado há menos de uma hora. Sem GPS, `distancia_km` vem `null`.

### ComprovativoJSON

```json
{ "numero_comprovativo": "KX-2026-000001", "pedido_id": 1, "titulo": "…", "cliente": "Maria Kiala", "cliente_curto": "Maria K.",
  "profissional": ProfissionalResumo, "valor_kz": 12500, "metodo_pagamento": "dinheiro", "metodo_confirmacao": "codigo",
  "confirmado_em": "ISO", "valor_formatado": "12 500 Kz", "partilha_whatsapp": "…" }
```

### ConversaJSON e MensagemJSON

```json
{ "id": 1, "pedido_id": 1, "pedido_titulo": "…", "categoria_chave": "canalizador", "valor": 12500, "nao_lidas": 2,
  "estado_pedido": "aceite", "ultima_em": "ISO",
  "interlocutor": ProfissionalResumo | { "id": 1, "nome": "Maria K.", "foto_url": null, "e_cliente": true },
  "mensagens": [{ "id": 3, "texto": "…", "foto_url": null, "minha": false, "enviada_em": "ISO", "lida": false }] }
```

- `valor` é o valor acordado ou, antes de aceitar, o total da proposta desse profissional.
- `interlocutor` é o profissional (para o cliente) ou o cliente com o nome abreviado e `e_cliente: true` (para o profissional).
- Na lista, `mensagens` traz só a última; no detalhe, as últimas 50 por ordem cronológica.
- `lida` só é `true` nas suas mensagens que a outra pessoa já leu.

### EuJSON (`GET /eu`)

```json
{ "id": 1, "nome": "Maria Kiala", "telemovel": "+244923000000", "email": null, "foto_url": null,
  "tipo_perfil": "cliente", "perfil_ativo": "cliente", "zona": "Talatona, Luanda", "tem_novidades": true,
  "moradas_guardadas": 2, "favoritos": 3,
  "profissional": null | { "categorias": ["canalizador"], "anos_experiencia": 10, "zona": "Talatona, Luanda",
     "raio_atuacao_km": 10, "disponivel": true, "verificado": true, "media_avaliacao": 4.8, "total_avaliacoes": 126,
     "total_servicos": 126, "registo_completo": true } }
```

- `tipo_perfil` é o da conta; `perfil_ativo` é o modo desta sessão. Use **`perfil_ativo`** para decidir que Início mostrar.
- `zona`: em modo profissional, a zona de atuação; em modo cliente, a da morada predefinida.
- `tem_novidades`: há notificações por ler.
- `profissional` vem sempre que a pessoa tem perfil profissional, mesmo em modo cliente. `registo_completo` é falso enquanto faltar uma categoria ou a zona.

### Outras respostas

| Endpoint | `data` |
| --- | --- |
| `GET /categorias` | `[{ id, chave, nome, plural, em_destaque, icone, profissionais_disponiveis }]` |
| `GET /etiquetas` | `[{ id, chave, nome }]` |
| `GET /ajuda/perguntas` | `[{ id, tema, pergunta, resposta }]` |
| `GET /profissionais/mapa` | `[{ x, y, profissional: ProfissionalResumo }]` |
| `GET /profissionais/eu/painel` | `{ nome, zona, raio_km, pedidos_novos, rating, servicos, disponivel, verificado, pedidos: [PedidoPertoJSON] }` |
| `GET /profissionais/eu/verificacao` | `{ estado, documento_enviado, rosto_enviado, motivo_rejeicao }` |
| `GET /pedidos/por-confirmar/lista` | `[{ pedido_id, servico, cliente, valor }]` (`/por-confirmar` devolve o primeiro, ou `null`) |
| `PATCH /pedidos/:id/estado` | `{ id, estado }` |
| `POST /pedidos/:id/cancelar` | `{ id, estado: "cancelado" }` |
| `POST /propostas/:id/recusar` · `/retirar` | `{ id, estado }` |
| `POST /pedidos/:id/alteracoes-preco` | `{ id, valor_anterior, valor_novo, estado: "pendente" }` |
| `POST /pedidos/:id/avaliacao` | `{ id, estrelas, comentario, etiquetas, nova_media_profissional, total_avaliacoes }` |
| `POST /pedidos/:id/reclamacoes` | `{ id, estado: "aberta", mensagem, contacto_profissional? }` (o contacto só vem para o cliente) |
| `GET /reclamacoes` | Lista das minhas reclamações, com `tem_foto` em vez do URL da foto |
| `PUT /eu/foto` | `{ foto_url }` |
| `DELETE /eu`, `POST /notificacoes/:id/lida`, `POST /notificacoes/lidas` | `null` |

---

## 17. Estatística e estimativa de chegada

### Avaliações em números (ecrã 03)

`GET /profissionais/:id/estatisticas` (sem token):

```json
{ "n": 126, "media": 4.79, "mediana": 5, "moda": 5, "desvio_padrao": 0.6, "variancia": 0.357,
  "ic95": { "inferior": 4.69, "superior": 4.9, "metodo": "z" },
  "distribuicao": { "1": 1, "2": 1, "3": 3, "4": 13, "5": 108 }, "media_bayesiana": 4.79 }
```

- `distribuicao` serve para as barras de 1 a 5 estrelas.
- `ic95` é o intervalo de confiança a 95 % da média ("entre 4,7 e 4,9"). Com menos de 30 avaliações usa o t de Student (`metodo: "t"`).
- `media_bayesiana` puxa as médias com poucas avaliações para a média da categoria: é a que ordena a pesquisa por avaliação.
- Sem avaliações, `n: 0` e os outros valores `null`. Com uma só, `desvio_padrao`, `variancia` e `ic95` vêm `null`. Esconda os blocos que vierem `null`.

### Chega a tempo? (ecrã 04)

`GET /propostas/:id/estimativa-chegada` (cliente do pedido ou profissional da proposta):

```json
{ "proposta_id": 1, "distancia_km": 1.2, "tempo_prometido_min": 40,
  "simulacoes": 10000, "media_min": 19, "p50_min": 16.6, "p90_min": 32.8, "prob_cumprir": 0.98 }
```

- A API simula 10 000 viagens (preparação, trânsito e atrasos) e conta quantas chegam dentro do tempo prometido.
- `prob_cumprir` vai de 0 a 1. Na app: "Chega a tempo em ~N% dos casos", com N arredondado a 5 %.
- `p50_min` é o tempo típico; `p90_min`, o tempo em 9 de cada 10 casos. A ordenação "Chegada" desempata por `p50_min`.
- O resultado é sempre o mesmo para a mesma proposta e é igual ao `estimativa_chegada` que vem na PropostaJSON: normalmente não precisa de chamar este endpoint.
- Erros: 400 `SEM_TEMPO_PROMETIDO` (proposta "na hora pedida") e 400 `SEM_DISTANCIA` (sem GPS).

---

## 18. Regras que o frontend tem de conhecer

| Assunto | Regra |
| --- | --- |
| Telemóvel | Só angolanos: `+244` e 9 dígitos começados por 9. Aceita espaços, hífenes, `+244`, `00244` ou `244`; guarda sempre `+244923000000`. As mensagens de erro já vêm prontas ("Faltam 4 números…", "O número começa por 9…") |
| Códigos de entrada | 6 dígitos, válidos 5 minutos; novo pedido só ao fim de 60 s; máximo 3 em 10 minutos; 5 tentativas erradas → 429 |
| Perfil ativo | Mudar para `profissional` cria o perfil por completar. `PUT /profissionais/eu` aceita qualquer sessão e passa-a a profissional. O admin não muda de perfil (403) |
| Privacidade (RNF10) | A morada exata e o telemóvel do cliente só aparecem ao profissional escolhido, depois de aceitar |
| Pedido | Sem `morada_id`, a morada sai de `zona` + `ponto_referencia` (reaproveita uma morada guardada igual ou cria uma nova). Só se edita antes de aceitar uma proposta |
| Cancelar | Possível até o serviço passar a `em_curso`. Depois disso, "Reportar problema" |
| Propostas | Uma por profissional e pedido. Total = mão de obra + material + deslocação, mínimo 500 Kz. Só se corrige ou retira enquanto está `enviada` |
| Aceitar | De uma vez: aceita esta proposta, recusa as outras, gera o QR e abre o chat |
| Desfazer | Só com o pedido em `aceite` e nos primeiros 5 minutos. As propostas voltam a estar disponíveis e o QR é anulado |
| Preço | Só muda se o cliente aprovar uma alteração. Com uma alteração pendente não se confirma o serviço |
| Concluir | Só pelo QR ou pelo código de 6 dígitos. O QR vale 10 minutos e renova-se ao abrir de novo. 5 códigos errados bloqueiam até o cliente abrir de novo o QR, que gera um código novo |
| Avaliar | Só o cliente, só depois de confirmado, uma vez. Até 5 etiquetas, comentário até 500 caracteres |
| Garantia | Reclamações durante o serviço ou até 7 dias depois de concluído. Descrição de 10 a 2000 caracteres |
| Verificação | Documento + rosto, depois "enviar". Depois de enviado não se mexe nos documentos (409) até haver decisão |
| Mensagens | Texto até 1000 caracteres; uma foto por mensagem |

---

## 19. Para a app Flutter: `KisaluRepository` → endpoints

Cada método do repositório corresponde a um endpoint. Os caminhos são relativos a `/api`.

| Método | Endpoint | Token |
| --- | --- | --- |
| `pedirCodigoSms` | `POST /auth/sms/pedir` | não |
| `validarCodigoSms` | `POST /auth/sms/verificar` → devolve `precisa_registo` | não |
| `terminarSessao` | `POST /auth/sair` | sim |
| `utilizador` | `GET /eu` → EuJSON | sim |
| `mudarPerfil` | `PUT /eu/perfil-ativo` `{perfil}` → `{perfil_ativo, utilizador}` | sim |
| `verificarLigacao` | `GET /saude` | não |
| `categorias` | `GET /categorias` | não |
| `profissionaisPertoDeSi` | `GET /profissionais/perto?limit=20` → `[ProfissionalResumo]` | sim |
| `profissional(id)` | `GET /profissionais/:id` → ProfissionalDetalhe | não |
| `estatisticasAvaliacoes(id)` | `GET /profissionais/:id/estatisticas` (404 → `null`) | não |
| `pinsMapa` | `GET /profissionais/mapa?raio_km=5` → `[{x, y, profissional}]` | sim |
| `publicarPedido` | `POST /pedidos` `{categoria_chave, titulo, descricao, zona, ponto_referencia, quando, publicar: true}` | sim |
| `historico` | `GET /pedidos?limit=100` → `[PedidoJSON]` | sim |
| `pedido(id)` | `GET /pedidos/:id` → PedidoJSON | sim |
| `cancelarPedido` | `POST /pedidos/:id/cancelar` | sim |
| `aceitarProposta` | `POST /propostas/:id/aceitar`, depois `GET /pedidos/:pedidoId` | sim |
| `desfazerAceitacao` | `POST /pedidos/:id/desfazer-aceitacao` → PedidoJSON | sim |
| `servicoEmCurso` | `GET /pedidos/em-curso` → PedidoJSON ou `null` | sim |
| `codigoConfirmacao` | `GET /pedidos/:id/qr` | sim |
| `comprovativo` / `servicoConfirmado(id)` | `GET /pedidos/:id/comprovativo` → ComprovativoJSON | sim |
| `enviarAvaliacao` | `POST /pedidos/:id/avaliacao` `{estrelas, etiquetas, comentario}` | sim |
| `reportarProblema` | `POST /pedidos/:id/reclamacoes` `{tipo, descricao}` | sim |
| `guardarRegistoProfissional` | `PUT /profissionais/eu` `{nome_completo, categorias, anos_experiencia, zona, raio_atuacao_km}` | sim |
| `definirDisponibilidade` | `PUT /profissionais/eu` `{disponivel}` | sim |
| `verificacaoIdentidade` | `GET /profissionais/eu/verificacao` | sim |
| `adicionarDocumento` | `PUT /profissionais/eu/verificacao/documento` | sim |
| `adicionarFotoRosto` | `PUT /profissionais/eu/verificacao/rosto` | sim |
| `enviarParaVerificacao` | `POST /profissionais/eu/verificacao/enviar` | sim |
| `painelProfissional` | `GET /profissionais/eu/painel` | sim |
| `pedidoPerto(id)` | `GET /pedidos/:id` | sim |
| `enviarProposta` | `POST /pedidos/:id/propostas` → PropostaJSON | sim |
| `trabalhoPorConfirmar` | `GET /pedidos/por-confirmar` → `{pedido_id, servico, cliente, valor}` ou `null` | sim |
| `trabalhosPorConfirmar` | `GET /pedidos/por-confirmar/lista` | sim |
| `confirmarServicoComCodigo` | `POST /pedidos/confirmar` `{codigo, metodo_pagamento}` → ComprovativoJSON | sim |
| `conversas` | `GET /conversas` → `[ConversaJSON]` | sim |
| `conversa(id)` | `GET /conversas/:id` → ConversaJSON | sim |
| `enviarMensagem` | `POST /conversas/:id/mensagens` `{texto}` → MensagemJSON | sim |
| `marcarConversaLida` | `POST /conversas/:id/lida` | sim |

Notas para o Dart:

- Os ids chegam como `int`; nos modelos com `String`, use `json['id'].toString()`. Num `GET` por id que não seja só dígitos, devolva `null` sem chamar a API.
- Valores em Kz: `(json['valor'] as num).round()`. Datas: `DateTime.parse(s).toLocal()`.
- Estados do servidor → enum da app: `rascunho`, `publicado`, `com_propostas` → `novo`; `aceite`, `a_caminho`, `em_curso` → `emCurso`; `concluido` → `concluido`; `cancelado` → `cancelado`.
- Erros HTTP → exceções: sem rede → `SemRedeException`; 401 → `SessaoExpiradaException` (limpa o token e vai para `/login`); 403 → `SemPermissaoException`; 404 → `null` nos métodos `T?`, senão `NaoEncontradoException`; 400, 409, 422, 429 → `ValidacaoException(detail)`; 5xx → `ServidorException`.
- Ficam só na app, sem chamar a API: `alteracoes`, `agora`, `perfilAtivo` (cache), `codigoSmsPendente`, `telemovelPredefinido` e os rascunhos (`rascunhoAvaliacao`, `rascunhoProposta`, `rascunhoPedido`, `codigoClientePredefinido`). `rascunhoRegistoProfissional` sai de `GET /eu`; `codigoSmsPredefinido` devolve o `codigo_dev`, só em `kDebugMode`.
