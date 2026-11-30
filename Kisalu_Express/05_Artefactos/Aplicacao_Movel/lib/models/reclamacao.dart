import 'json_leitura.dart';

/// Estado de uma reclamação (RF11), com o texto que o utilizador lê.
enum EstadoReclamacao {
  aberta('Recebida'),
  emAnalise('Em análise'),
  resolvida('Resolvida'),
  rejeitada('Fechada');

  const EstadoReclamacao(this.rotulo);

  final String rotulo;

  static EstadoReclamacao daApi(Object? v) => switch (v) {
    'em_analise' => emAnalise,
    'resolvida' => resolvida,
    'rejeitada' => rejeitada,
    _ => aberta,
  };
}

/// Problema reportado pelo utilizador (`GET /reclamacoes`, F-01p).
class Reclamacao {
  const Reclamacao({
    required this.id,
    required this.pedidoId,
    required this.titulo,
    required this.descricao,
    required this.estado,
    required this.criadaEm,
    this.resolucao,
  });

  factory Reclamacao.fromJson(Map<String, dynamic> j) => Reclamacao(
    id: JsonLeitura.id(j['id']),
    pedidoId: JsonLeitura.id(j['pedido_id']),
    titulo: JsonLeitura.texto(j['titulo']),
    descricao: JsonLeitura.texto(j['descricao']),
    estado: EstadoReclamacao.daApi(j['estado']),
    criadaEm: JsonLeitura.data(j['criado_em']),
    resolucao: JsonLeitura.textoOuNull(j['resolucao']),
  );

  final String id;
  final String pedidoId;

  /// Título do pedido.
  final String titulo;
  final String descricao;
  final EstadoReclamacao estado;
  final DateTime criadaEm;

  /// Resposta da equipa, quando já existe.
  final String? resolucao;
}
