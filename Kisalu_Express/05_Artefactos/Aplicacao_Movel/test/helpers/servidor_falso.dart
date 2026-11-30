import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kisalu_express/data/repositories/rest_kisalu_repository.dart';
import 'package:kisalu_express/services/api_client.dart';

/// Envelope da kisalu-api: `{title, status, detail, instance, data}`.
Map<String, dynamic> envelope(
  Object? data, {
  int status = 200,
  String? detail,
}) => {
  'title': status < 400 ? 'Sucesso' : 'Erro',
  'status': status,
  'detail': detail,
  'instance': '/x',
  'data': data,
};

/// Servidor HTTP falso com rotas `'MÉTODO /caminho'` (sem o `/api`).
/// Regista cada pedido para os testes verificarem o que a app enviou.
class ServidorFalso {
  static const base = 'http://api.teste/api';

  final pedidos = <http.Request>[];
  final _rotas = <String, (int, Object?, String?)>{};

  void em(String rota, Object? data, {int status = 200, String? detail}) =>
      _rotas[rota] = (status, data, detail);

  http.Request get ultimo => pedidos.last;

  /// `MÉTODO /api/caminho?query` de cada pedido, pela ordem.
  List<String> get chamadas => [
    for (final p in pedidos)
      '${p.method} ${p.url.path}${p.url.hasQuery ? '?${p.url.query}' : ''}',
  ];

  Map<String, dynamic> corpo([http.Request? p]) =>
      jsonDecode((p ?? ultimo).body) as Map<String, dynamic>;

  /// Corpo `multipart/form-data`, como texto.
  String multipart([http.Request? p]) {
    final pedido = p ?? ultimo;
    expect(pedido.headers['content-type'], startsWith('multipart/form-data'));
    return latin1.decode(pedido.bodyBytes);
  }

  late final cliente = MockClient((pedido) async {
    pedidos.add(pedido);
    final chave =
        '${pedido.method} ${pedido.url.path.replaceFirst('/api', '')}';
    final rota = _rotas[chave];
    if (rota == null) {
      return http.Response(
        jsonEncode(envelope(null, status: 404, detail: 'Não existe.')),
        404,
      );
    }
    final (status, data, detail) = rota;
    return http.Response.bytes(
      utf8.encode(jsonEncode(envelope(data, status: status, detail: detail))),
      status,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );
  });

  /// Repositório REST ligado a este servidor, já com sessão.
  RestKisaluRepository repositorio() {
    final api = ApiClient(baseUrl: base, cliente: cliente)
      ..definirToken('token-de-teste');
    return RestKisaluRepository(api);
  }
}
