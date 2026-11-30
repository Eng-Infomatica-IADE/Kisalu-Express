import 'json_leitura.dart';

/// Estado de um pedido de alteração do preço combinado.
enum EstadoAlteracaoPreco {
  pendente,
  aprovada,
  recusada;

  static EstadoAlteracaoPreco doServidor(Object? v) => switch (v) {
    'aprovada' => aprovada,
    'recusada' => recusada,
    _ => pendente,
  };
}

/// O profissional pediu outro preço; só muda se o cliente aprovar (RNF08).
/// Vem em `acordo.alteracoes_preco` do `GET /pedidos/:id`.
class AlteracaoPreco {
  const AlteracaoPreco({
    required this.id,
    required this.valorAnterior,
    required this.valorNovo,
    required this.motivo,
    required this.estado,
  });

  /// `{id, valor_anterior, valor_novo, motivo, estado, pedida_em, …}`.
  factory AlteracaoPreco.fromJson(Map<String, dynamic> j) => AlteracaoPreco(
    id: JsonLeitura.id(j['id']),
    valorAnterior: JsonLeitura.inteiro(j['valor_anterior']),
    valorNovo: JsonLeitura.inteiro(j['valor_novo']),
    motivo: JsonLeitura.texto(j['motivo']),
    estado: EstadoAlteracaoPreco.doServidor(j['estado']),
  );

  final String id;
  final int valorAnterior;
  final int valorNovo;
  final String motivo;
  final EstadoAlteracaoPreco estado;

  bool get pendente => estado == EstadoAlteracaoPreco.pendente;

  AlteracaoPreco respondida({required bool aprovar}) => AlteracaoPreco(
    id: id,
    valorAnterior: valorAnterior,
    valorNovo: valorNovo,
    motivo: motivo,
    estado: aprovar
        ? EstadoAlteracaoPreco.aprovada
        : EstadoAlteracaoPreco.recusada,
  );
}
