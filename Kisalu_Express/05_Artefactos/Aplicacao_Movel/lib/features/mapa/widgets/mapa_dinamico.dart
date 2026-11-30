import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../models/coordenadas.dart';
import '../../../models/pin_mapa.dart';
import 'pin_profissional.dart';

/// Mapa dinâmico do ecrã 22 (`flutter_map` + mosaicos do OpenStreetMap, sem
/// chave): arrastar, aproximar com dois dedos e tocar nos pins. Quando o
/// [centro] muda ("Centrar no meu local"), o mapa desloca-se para lá.
class MapaDinamico extends StatefulWidget {
  const MapaDinamico({
    super.key,
    required this.centro,
    required this.pins,
    required this.posicao,
    required this.selecionadoId,
    required this.onSelecionar,
  });

  final Coordenadas centro;
  final List<PinMapa> pins;

  /// Coordenadas de cada pin (o controller converte a posição da API).
  final Coordenadas Function(PinMapa) posicao;
  final String? selecionadoId;
  final ValueChanged<String> onSelecionar;

  /// Zoom inicial: cerca de 5 km de lado num telemóvel.
  static const zoomInicial = 14.0;

  /// Endereço dos mosaicos. Os testes trocam-no por '' para não usar a rede.
  static String urlMosaicos = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  @override
  State<MapaDinamico> createState() => _MapaDinamicoState();
}

class _MapaDinamicoState extends State<MapaDinamico> {
  final _mapa = MapController();
  bool _pronto = false;

  /// Uma só camada de mosaicos (e um só fornecedor) durante a vida do
  /// ecrã: recriá-la a cada reconstrução cancelava os pedidos em curso.
  late final TileLayer? _camadaMosaicos = MapaDinamico.urlMosaicos.isEmpty
      ? null
      : TileLayer(
          urlTemplate: MapaDinamico.urlMosaicos,
          userAgentPackageName: 'com.kisalu.kisalu_express',
        );

  /// Opções criadas uma vez: opções novas a cada reconstrução faziam o
  /// mapa voltar ao início e cancelar os mosaicos em curso.
  late final MapOptions _opcoes = MapOptions(
    initialCenter: _ll(widget.centro),
    initialZoom: MapaDinamico.zoomInicial,
    minZoom: 5,
    maxZoom: 18,
    backgroundColor: KColors.areia100,
    interactionOptions: const InteractionOptions(
      // Sem rodar: o norte fica sempre para cima.
      flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
    ),
    onMapReady: () {
      _pronto = true;
      _enquadrar();
    },
  );

  /// Centro e pins do último enquadramento (só se reenquadra se mudarem).
  (Coordenadas, List<PinMapa>)? _enquadrado;

  static LatLng _ll(Coordenadas c) => LatLng(c.latitude, c.longitude);

  /// Margens do enquadramento: a barra de topo em cima e o cartão do
  /// profissional em baixo tapam parte do mapa.
  static const _margens = EdgeInsets.fromLTRB(
    K.alvoMinimo,
    K.alvoMinimo * 3,
    K.alvoMinimo,
    K.alvoMinimo * 5,
  );

  /// Enquadra o centro e todos os pins.
  void _enquadrar() {
    if (!_pronto) return;
    final atual = (widget.centro, widget.pins);
    if (_enquadrado case (final c, final p)
        when c == atual.$1 && identical(p, atual.$2)) {
      return;
    }
    _enquadrado = atual;
    if (widget.pins.isEmpty) {
      _mapa.move(_ll(widget.centro), MapaDinamico.zoomInicial);
      return;
    }
    _mapa.fitCamera(
      CameraFit.coordinates(
        coordinates: [
          _ll(widget.centro),
          for (final p in widget.pins) _ll(widget.posicao(p)),
        ],
        padding: _margens,
        maxZoom: 16,
      ),
    );
  }

  @override
  void didUpdateWidget(MapaDinamico antigo) {
    super.didUpdateWidget(antigo);
    if (antigo.centro != widget.centro || antigo.pins != widget.pins) {
      _enquadrar();
    }
  }

  @override
  void dispose() {
    _mapa.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // O selecionado fica por cima dos outros.
    final ordenados = [
      ...widget.pins.where((p) => p.profissional.id != widget.selecionadoId),
      ...widget.pins.where((p) => p.profissional.id == widget.selecionadoId),
    ];
    return FlutterMap(
      mapController: _mapa,
      options: _opcoes,
      children: [
        ?_camadaMosaicos,
        MarkerLayer(
          markers: [
            Marker(
              point: _ll(widget.centro),
              width: K.alvoMinimo * 2,
              height: K.alvoMinimo,
              // A base (o ponto) fica no centro do mapa; o rótulo por cima.
              alignment: Alignment.topCenter,
              child: const _EstaAqui(),
            ),
            for (final pin in ordenados)
              Marker(
                point: _ll(widget.posicao(pin)),
                width: K.alvoMinimo,
                height: K.alvoMinimo + K.s4,
                // A ponta do pin (base do widget) fica no ponto.
                alignment: Alignment.topCenter,
                child: PinProfissional(
                  nome: pin.profissional.nome,
                  selecionado: pin.profissional.id == widget.selecionadoId,
                  onTap: () => widget.onSelecionar(pin.profissional.id),
                ),
              ),
          ],
        ),
        const _Atribuicao(),
      ],
    );
  }
}

/// "Está aqui": rótulo e ponto escuro com contorno branco no centro do mapa
/// (a morada predefinida ou, depois de centrar, a posição GPS).
class _EstaAqui extends StatelessWidget {
  const _EstaAqui();

  @override
  Widget build(BuildContext context) => FittedBox(
    // Com letra grande o rótulo encolhe em vez de transbordar.
    fit: BoxFit.scaleDown,
    alignment: Alignment.bottomCenter,
    child: _conteudo(context),
  );

  Widget _conteudo(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      DecoratedBox(
        decoration: BoxDecoration(
          color: KColors.ebano,
          borderRadius: BorderRadius.circular(K.s8),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: K.s8, vertical: 2),
          child: Text(
            'Está aqui',
            maxLines: 1,
            style: Theme.of(context).textTheme.bodySmall!
                .copyWith(color: KColors.branco, fontWeight: FontWeight.w700),
          ),
        ),
      ),
      const SizedBox(height: 2),
      Container(
        width: K.s16,
        height: K.s16,
        decoration: BoxDecoration(
          color: KColors.ebano,
          shape: BoxShape.circle,
          border: Border.all(color: KColors.branco, width: 3),
          boxShadow: const [BoxShadow(color: KColors.sombra, blurRadius: 6)],
        ),
      ),
    ],
  );
}

/// Crédito obrigatório do OpenStreetMap (licença ODbL), por baixo da barra
/// de topo.
class _Atribuicao extends StatelessWidget {
  const _Atribuicao();

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Align(
      alignment: Alignment.topLeft,
      child: Padding(
        padding: const EdgeInsets.only(left: K.s8, top: K.alvoMinimo + K.s16),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: KColors.branco.withValues(alpha: .85),
            borderRadius: BorderRadius.circular(K.s4),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: K.s4),
            child: Text(
              '© OpenStreetMap',
              style: Theme.of(context).textTheme.bodySmall!
                  .copyWith(color: KColors.neutro700),
            ),
          ),
        ),
      ),
    ),
  );
}
