import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../models/coordenadas.dart';
import '../../mapa/widgets/mapa_dinamico.dart';

/// Mapa da zona do pedido. Com [centro] (o pedido tem coordenadas) usa os
/// mosaicos do OpenStreetMap, como o ecrã 22, mas fixo e afastado o
/// suficiente para mostrar só a zona aproximada (RNF10). Sem [centro] (ou
/// nos testes, sem rede) desenha a grelha de ruas do Figma.
class PedidoDetalheMapa extends StatelessWidget {
  const PedidoDetalheMapa({super.key, this.centro});

  final Coordenadas? centro;

  /// Zoom do mapa real: um bairro inteiro, não a rua.
  static const zoomZona = 14.5;
  static const _alturaReal = 140.0;

  static const _altura = 90.0;
  static const _pinLargura = K.s24 - K.s4 / 2;
  static const _pinAltura = K.s32;
  static const _pinTopo = K.s16 + K.s4 + 1;

  /// Posição horizontal do pin (-1 a 1), medida no Figma.
  static const _pinX = -.044;

  @override
  Widget build(BuildContext context) {
    final c = centro;
    if (c != null && MapaDinamico.urlMosaicos.isNotEmpty) {
      return _MapaReal(centro: c);
    }
    return Semantics(
      label: 'Mapa da zona aproximada do pedido',
      image: true,
      excludeSemantics: true,
      child: SizedBox(
        height: _altura,
        child: Stack(
          children: [
            Positioned.fill(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(K.raioMiniatura),
                child: const CustomPaint(painter: _RuasPainter()),
              ),
            ),
            Positioned.fill(
              top: _pinTopo,
              child: const Align(
                alignment: Alignment(_pinX, -1),
                child: KisaluMark(
                  largura: _pinLargura,
                  altura: _pinAltura,
                  cor: KColors.laranja,
                  corLetra: KColors.branco,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RuasPainter extends CustomPainter {
  const _RuasPainter();

  // Eixo das ruas em fração do mapa (medidas do Figma).
  static const _verticais = [0.136, 0.42, 0.705];
  static const _horizontais = [0.31, 0.53, 0.75];
  static const _largura = K.s4 + K.s4 / 2;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = KColors.areia100);
    final rua = Paint()..color = KColors.branco;
    for (final f in _verticais) {
      canvas.drawRect(
        Rect.fromLTWH(size.width * f - _largura / 2, 0, _largura, size.height),
        rua,
      );
    }
    for (final f in _horizontais) {
      canvas.drawRect(
        Rect.fromLTWH(0, size.height * f - _largura / 2, size.width, _largura),
        rua,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _RuasPainter oldDelegate) => false;
}

class _MapaReal extends StatelessWidget {
  const _MapaReal({required this.centro});

  final Coordenadas centro;

  @override
  Widget build(BuildContext context) {
    final ponto = LatLng(centro.latitude, centro.longitude);
    return Semantics(
      label: 'Mapa da zona aproximada do pedido',
      image: true,
      excludeSemantics: true,
      child: SizedBox(
        height: PedidoDetalheMapa._alturaReal,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(K.raioMiniatura),
          child: FlutterMap(
            options: MapOptions(
              initialCenter: ponto,
              initialZoom: PedidoDetalheMapa.zoomZona,
              backgroundColor: KColors.areia100,
              // Só para ver a zona: arrastar aqui competia com a lista.
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.none,
              ),
            ),
            children: [
              TileLayer(
                urlTemplate: MapaDinamico.urlMosaicos,
                userAgentPackageName: 'com.kisalu.kisalu_express',
              ),
              CircleLayer(
                circles: [
                  CircleMarker(
                    point: ponto,
                    radius: 400,
                    useRadiusInMeter: true,
                    color: KColors.laranja.withValues(alpha: .15),
                    borderColor: KColors.laranja,
                    borderStrokeWidth: 1.5,
                  ),
                ],
              ),
              MarkerLayer(
                markers: [
                  Marker(
                    point: ponto,
                    width: PedidoDetalheMapa._pinLargura,
                    height: PedidoDetalheMapa._pinAltura,
                    alignment: Alignment.topCenter,
                    child: const KisaluMark(
                      largura: PedidoDetalheMapa._pinLargura,
                      altura: PedidoDetalheMapa._pinAltura,
                      cor: KColors.laranja,
                      corLetra: KColors.branco,
                    ),
                  ),
                ],
              ),
              const Align(
                alignment: Alignment.bottomRight,
                child: ColoredBox(
                  color: Color(0xCCFFFFFF),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: K.s4),
                    child: Text(
                      '© OpenStreetMap',
                      style: TextStyle(fontSize: 10, color: KColors.neutro700),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
