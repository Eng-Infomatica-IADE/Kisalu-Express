import 'json_leitura.dart';

/// Morada guardada (RM05): rótulo, endereço e ponto de referência, para não
/// escrever tudo de novo em cada pedido.
class Morada {
  const Morada({
    this.id,
    required this.rotulo,
    required this.endereco,
    this.pontoReferencia,
    this.bairro,
    required this.municipio,
    this.provincia = 'Luanda',
    this.latitude,
    this.longitude,
    this.predefinida = false,
  });

  factory Morada.fromJson(Map<String, dynamic> j) => Morada(
    id: JsonLeitura.id(j['id']),
    rotulo: JsonLeitura.texto(j['rotulo']),
    endereco: JsonLeitura.texto(j['endereco']),
    pontoReferencia: JsonLeitura.textoOuNull(j['ponto_referencia']),
    bairro: JsonLeitura.textoOuNull(j['bairro']),
    municipio: JsonLeitura.texto(j['municipio']),
    provincia: JsonLeitura.textoOuNull(j['provincia']) ?? 'Luanda',
    latitude: _grau(j['latitude']),
    longitude: _grau(j['longitude']),
    predefinida: JsonLeitura.booleano(j['predefinida']),
  );

  /// O MySQL devolve DECIMAL como texto ("-8.9");
  static double? _grau(Object? v) =>
      v is num ? v.toDouble() : double.tryParse(v?.toString() ?? '');

  /// null → ainda não guardada.
  final String? id;

  /// "Casa", "Trabalho"…
  final String rotulo;
  final String endereco;
  final String? pontoReferencia;
  final String? bairro;
  final String municipio;
  final String provincia;
  final double? latitude;
  final double? longitude;
  final bool predefinida;

  /// "Rua da Missão, 12 · Talatona"
  String get resumo => [
    endereco,
    if ((bairro ?? municipio).isNotEmpty) bairro ?? municipio,
  ].join(' · ');

  /// Corpo de `POST /moradas` e `PUT /moradas/:id`.
  Map<String, dynamic> toJson() => {
    'rotulo': rotulo,
    'endereco': endereco,
    'ponto_referencia': ?_ouNull(pontoReferencia),
    'bairro': ?_ouNull(bairro),
    'municipio': municipio,
    'provincia': provincia,
    'latitude': ?latitude,
    'longitude': ?longitude,
    'predefinida': predefinida,
  };

  static String? _ouNull(String? t) =>
      t == null || t.trim().isEmpty ? null : t.trim();

  Morada copyWith({String? id, bool? predefinida}) => Morada(
    id: id ?? this.id,
    rotulo: rotulo,
    endereco: endereco,
    pontoReferencia: pontoReferencia,
    bairro: bairro,
    municipio: municipio,
    provincia: provincia,
    latitude: latitude,
    longitude: longitude,
    predefinida: predefinida ?? this.predefinida,
  );
}
