/// Quando o profissional pode chegar (ecrã 15).
enum ChegadaProposta {
  quarentaMinutos(Duration(minutes: 40)),
  umaHora(Duration(hours: 1)),
  duasHoras(Duration(hours: 2)),

  /// À hora que o cliente pediu.
  horaPedida(null);

  const ChegadaProposta(this.duracao);

  /// null → na hora pedida pelo cliente.
  final Duration? duracao;

  /// `tempo_chegada_min` / `na_hora_pedida` da API → a opção mais próxima.
  static ChegadaProposta daApi({int? minutos, bool naHoraPedida = false}) {
    if (naHoraPedida || minutos == null) return horaPedida;
    if (minutos <= 40) return quarentaMinutos;
    if (minutos <= 60) return umaHora;
    return duasHoras;
  }
}

/// A proposta que o profissional já enviou para um pedido (ainda sem
/// resposta do cliente): pode corrigi-la ou retirá-la (F-01k).
class PropostaEnviada {
  const PropostaEnviada({
    required this.id,
    required this.maoDeObra,
    required this.material,
    required this.deslocacao,
    required this.chegada,
  });

  /// PropostaJSON (`componentes`, `tempo_chegada_min`, `na_hora_pedida`).
  factory PropostaEnviada.fromJson(Map<String, dynamic> j) {
    final c = j['componentes'];
    final comp = c is Map ? c : const {};
    int kz(Object? v) => v is num ? v.round() : 0;
    final minutos = j['tempo_chegada_min'];
    return PropostaEnviada(
      id: (j['proposta_id'] ?? j['id']).toString(),
      maoDeObra: kz(comp['mao_de_obra']),
      material: kz(comp['material']),
      deslocacao: kz(comp['deslocacao']),
      chegada: ChegadaProposta.daApi(
        minutos: minutos is num ? minutos.round() : null,
        naHoraPedida: j['na_hora_pedida'] == true || j['na_hora_pedida'] == 1,
      ),
    );
  }

  final String id;
  final int maoDeObra;
  final int material;
  final int deslocacao;
  final ChegadaProposta chegada;

  int get valorFechado => maoDeObra + material + deslocacao;
}

/// Proposta com preço fechado, composta por três componentes em Kz
/// inteiros (RF04, RF15). O valor fechado calcula-se, nunca se escreve.
class NovaProposta {
  const NovaProposta({
    required this.pedidoId,
    required this.maoDeObra,
    required this.material,
    required this.deslocacao,
    required this.chegada,
  });

  final String pedidoId;
  final int maoDeObra;
  final int material;
  final int deslocacao;
  final ChegadaProposta chegada;

  int get valorFechado => maoDeObra + material + deslocacao;

  /// Corpo de `POST /pedidos/:id/propostas`.
  Map<String, dynamic> toJson() => {
    'valor_mao_obra': maoDeObra,
    'valor_material': material,
    'valor_deslocacao': deslocacao,
    if (chegada.duracao case final d?)
      'tempo_chegada_min': d.inMinutes
    else
      'na_hora_pedida': true,
  };
}
