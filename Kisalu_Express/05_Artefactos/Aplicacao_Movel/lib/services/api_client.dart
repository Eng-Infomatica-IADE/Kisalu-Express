import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import '../data/repositories/kisalu_exception.dart';
import '../models/foto_escolhida.dart';

/// Cliente HTTP da kisalu-api (docs/CONTRATO-API.md, secção 0).
///
/// - Endereço vindo de `--dart-define=KISALU_API=...` ([urlAmbiente]).
/// - O token de sessão segue em `Authorization: Bearer`; quem o guarda no
///   aparelho é o repositório (`TokenStorage`).
/// - As respostas chegam no envelope `{title, status, detail, instance,
///   data}`: devolve-se só `data`.
/// - Qualquer falha sai como [KisaluException]; o corpo bruto nunca sobe.
class ApiClient {
  ApiClient({
    required String baseUrl,
    http.Client? cliente,
    this.timeout = const Duration(seconds: 15),
    this.timeoutEnvio = const Duration(seconds: 60),
    this.aoExpirarSessao,
  }) : baseUrl = baseUrl.endsWith('/')
           ? baseUrl.substring(0, baseUrl.length - 1)
           : baseUrl,
       _cliente = cliente ?? http.Client();

  /// Valor de `--dart-define=KISALU_API`; vazio → a app usa o mock.
  static const urlAmbiente = String.fromEnvironment('KISALU_API');

  /// Ex.: `http://10.0.2.2:3000/api` (sem barra no fim).
  final String baseUrl;

  /// Origem dos ficheiros (`/uploads/...`): a base sem o `/api` final.
  String get origem => baseUrl.replaceFirst(RegExp(r'/api$'), '');
  final http.Client _cliente;

  /// Tempo máximo de cada pedido; passado isso conta como sem rede.
  final Duration timeout;

  /// Tempo máximo de um envio de fotos (rede móvel lenta).
  final Duration timeoutEnvio;

  /// Chamado quando a API responde 401 (o token já foi apagado).
  void Function()? aoExpirarSessao;

  /// Chamado quando a API responde 409: os ecrãs abertos voltam a ler os
  /// dados (o estado mudou entretanto; FRONTEND.md, secção 5).
  void Function()? aoConflito;

  String? _token;

  String? get token => _token;
  bool get temSessao => _token != null;

  void definirToken(String? token) => _token = token;

  void limparToken() => _token = null;

  Future<Object?> get(String caminho, {Map<String, String>? query}) =>
      _pedir('GET', caminho, query: query);

  Future<Object?> post(String caminho, [Object? corpo]) =>
      _pedir('POST', caminho, corpo: corpo);

  Future<Object?> put(String caminho, [Object? corpo]) =>
      _pedir('PUT', caminho, corpo: corpo);

  Future<Object?> patch(String caminho, [Object? corpo]) =>
      _pedir('PATCH', caminho, corpo: corpo);

  Future<Object?> delete(String caminho) => _pedir('DELETE', caminho);

  /// `multipart/form-data` (FRONTEND.md, secção 6): [campos] de texto e
  /// [ficheiros] por nome de campo (`fotos`, `foto`, `documento`, `rosto`).
  /// O `Content-Type` com o `boundary` é posto pelo `http`.
  Future<Object?> enviarFicheiros(
    String metodo,
    String caminho, {
    Map<String, String> campos = const {},
    required Map<String, List<FotoEscolhida>> ficheiros,
  }) {
    final pedido = http.MultipartRequest(metodo, _uri(caminho, null))
      ..fields.addAll(campos);
    for (final MapEntry(key: campo, value: fotos) in ficheiros.entries) {
      for (final foto in fotos) {
        pedido.files.add(
          http.MultipartFile.fromBytes(
            campo,
            foto.bytes,
            filename: foto.nome,
            contentType: MediaType.parse(foto.tipoMime),
          ),
        );
      }
    }
    return _executar(pedido, timeoutEnvio);
  }

  void fechar() => _cliente.close();

  Uri _uri(String caminho, Map<String, String>? query) {
    final uri = Uri.parse('$baseUrl$caminho');
    return query == null || query.isEmpty
        ? uri
        : uri.replace(queryParameters: query);
  }

  Future<Object?> _pedir(
    String metodo,
    String caminho, {
    Map<String, String>? query,
    Object? corpo,
  }) async {
    final pedido = http.Request(metodo, _uri(caminho, query));
    if (corpo != null) {
      pedido.headers['Content-Type'] = 'application/json; charset=utf-8';
      pedido.body = jsonEncode(corpo);
    }
    return _executar(pedido, timeout);
  }

  /// Junta `Accept` e o token, envia e lê o envelope.
  Future<Object?> _executar(http.BaseRequest pedido, Duration limite) async {
    pedido.headers['Accept'] = 'application/json';
    final token = _token;
    if (token != null) pedido.headers['Authorization'] = 'Bearer $token';

    final http.Response resposta;
    try {
      resposta = await _enviar(pedido).timeout(limite);
    } on TimeoutException {
      throw const SemRedeException();
    } on http.ClientException {
      throw const SemRedeException();
    } on Exception {
      // Falhas de transporte que não chegam como ClientException.
      throw const SemRedeException();
    }
    return _ler(resposta);
  }

  Future<http.Response> _enviar(http.BaseRequest pedido) async =>
      http.Response.fromStream(await _cliente.send(pedido));

  Object? _ler(http.Response resposta) {
    final envelope = _envelope(resposta);
    final status = resposta.statusCode;
    if (status >= 200 && status < 300) {
      if (envelope == null) return null;
      return envelope.containsKey('data') ? envelope['data'] : envelope;
    }
    final detalhe = switch (envelope?['detail']) {
      final String d when d.trim().isNotEmpty => d.trim(),
      _ => null,
    };
    switch (status) {
      case 401:
        _token = null;
        aoExpirarSessao?.call();
        throw const SessaoExpiradaException();
      case 403:
        throw detalhe == null
            ? const SemPermissaoException()
            : SemPermissaoException(detalhe);
      case 404:
        throw const NaoEncontradoException();
      case 400 || 409 || 422 || 429:
        final mensagem =
            detalhe ?? 'Não foi possível concluir. Confirme e tente outra vez.';
        final dados = envelope?['data'];
        final codigo = dados is Map ? dados['codigo']?.toString() : null;
        if (status == 409) {
          aoConflito?.call();
          throw ConflitoException(mensagem, codigo: codigo);
        }
        throw ValidacaoException(
          mensagem,
          codigo: codigo,
          campos: _campos(dados is Map ? dados['detalhes'] : null),
        );
      default:
        throw const ServidorException();
    }
  }

  /// `data.detalhes` = `[{campo, mensagem}]` → `{campo: mensagem}` (a
  /// primeira mensagem de cada campo; `categorias.0` fica `categorias`).
  static Map<String, String> _campos(Object? detalhes) {
    if (detalhes is! List) return const {};
    final campos = <String, String>{};
    for (final d in detalhes) {
      if (d is! Map) continue;
      final campo = d['campo']?.toString().split('.').first ?? '';
      final mensagem = d['mensagem']?.toString().trim() ?? '';
      if (campo.isEmpty || mensagem.isEmpty) continue;
      campos.putIfAbsent(campo, () => mensagem);
    }
    return campos;
  }

  /// Corpo como mapa JSON; null se vazio ou ilegível.
  Map<String, dynamic>? _envelope(http.Response resposta) {
    final texto = utf8.decode(resposta.bodyBytes, allowMalformed: true);
    if (texto.trim().isEmpty) return null;
    try {
      final json = jsonDecode(texto);
      return json is Map ? json.cast<String, dynamic>() : {'data': json};
    } on FormatException {
      return null;
    }
  }
}
