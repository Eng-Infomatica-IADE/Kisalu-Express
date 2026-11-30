import 'dart:math' as math;

import 'coordenadas.dart';
import 'json_leitura.dart';
import 'profissional.dart';

/// Profissional posicionado no mapa (ecrã 22). [x] e [y] são frações (0 a 1)
/// de um quadrado centrado no ponto pedido, com `raio_km` para cada lado
/// (0,0 é o canto superior esquerdo). A API não envia as coordenadas exatas;
/// [posicao] reconstrói-as a partir do centro para as pôr no mapa.
class PinMapa {
  const PinMapa({required this.profissional, required this.x, required this.y});

  /// `{x, y, profissional}`.
  factory PinMapa.fromJson(Map<String, dynamic> j) => PinMapa(
    profissional: Profissional.fromJson(JsonLeitura.mapa(j['profissional'])),
    x: JsonLeitura.decimal(j['x']),
    y: JsonLeitura.decimal(j['y']),
  );

  final Profissional profissional;
  final double x;
  final double y;

  /// Inverso de `pontoNoMapa` (kisalu-api/src/utils/geo.ts): coordenadas do
  /// pin num quadrado de lado 2 × [raioKm] centrado em [centro].
  Coordenadas posicao(Coordenadas centro, double raioKm) {
    final dxKm = (x - .5) * 2 * raioKm;
    final dyKm = (.5 - y) * 2 * raioKm;
    final kmPorGrauLng = 111.32 * math.cos(centro.latitude * math.pi / 180);
    return Coordenadas(
      centro.latitude + dyKm / 110.57,
      centro.longitude + dxKm / kmPorGrauLng,
    );
  }
}
