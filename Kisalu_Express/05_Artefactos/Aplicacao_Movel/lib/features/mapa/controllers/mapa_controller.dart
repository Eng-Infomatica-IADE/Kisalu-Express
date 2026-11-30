import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/coordenadas.dart';
import '../../../models/pin_mapa.dart';

/// Estado do ecrã 22 · Mapa "Perto de si" (mapa dinâmico, OpenStreetMap).
/// O mapa abre centrado na morada predefinida com GPS (ou em Talatona, como
/// a API) e, depois de "Centrar no meu local", na posição GPS. Os pins vêm
/// da API à volta desse centro.
class MapaController extends ChangeNotifier {
  MapaController(this._repositorio);

  final KisaluRepository _repositorio;
  bool _terminado = false;

  /// Raio pedido à API (`raio_km`) para cada lado do centro.
  static const raioKm = 5.0;

  EstadoUi<List<PinMapa>> estado = const Carregar();

  /// Centro do mapa e dos pins.
  Coordenadas centro = Coordenadas.predefinido;

  /// Id do profissional destacado; por omissão o primeiro (o mais perto).
  String? selecionadoId;

  /// true depois de centrar no GPS (o mapa mostra "Está aqui").
  bool centradoNoGps = false;
  bool aCentrar = false;

  Future<void> carregar() async {
    _definir(() => estado = const Carregar());
    if (!centradoNoGps) centro = await _centroDaMorada();
    try {
      final pins = await _repositorio.pinsMapaEm(
        centro.latitude,
        centro.longitude,
      );
      _mostrar(pins);
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Morada predefinida com GPS; sem ela (ou sem rede), Talatona.
  Future<Coordenadas> _centroDaMorada() async {
    try {
      final moradas = await _repositorio.moradas();
      final comGps = moradas.where(
        (m) => m.latitude != null && m.longitude != null,
      );
      final m =
          comGps.where((m) => m.predefinida).firstOrNull ?? comGps.firstOrNull;
      if (m != null) return Coordenadas(m.latitude!, m.longitude!);
    } on KisaluException {
      // Fica o ponto predefinido.
    }
    return Coordenadas.predefinido;
  }

  /// "Centrar no meu local": volta a pedir os pins à volta de [latitude] e
  /// [longitude]. Devolve null se correu bem, ou o erro a mostrar.
  Future<String?> centrar(double latitude, double longitude) async {
    if (aCentrar) return null;
    _definir(() => aCentrar = true);
    try {
      final pins = await _repositorio.pinsMapaEm(latitude, longitude);
      centro = Coordenadas(latitude, longitude);
      centradoNoGps = true;
      _definir(() => aCentrar = false);
      _mostrar(pins);
      return null;
    } on KisaluException catch (e) {
      _definir(() => aCentrar = false);
      return e.mensagem;
    }
  }

  void _mostrar(List<PinMapa> pins) => _definir(() {
    selecionadoId = pins.isEmpty ? null : pins.first.profissional.id;
    estado = pins.isEmpty ? const Vazio() : Sucesso(pins);
  });

  /// Coordenadas do pin no mapa (a API só dá a posição relativa ao centro).
  Coordenadas posicao(PinMapa pin) => pin.posicao(centro, raioKm);

  void selecionar(String profissionalId) {
    if (profissionalId != selecionadoId) {
      _definir(() => selecionadoId = profissionalId);
    }
  }

  /// O pin destacado; null se ainda não há pins.
  PinMapa? get selecionado => switch (estado) {
    Sucesso(:final dados) =>
      dados.where((p) => p.profissional.id == selecionadoId).firstOrNull,
    _ => null,
  };

  void _definir(VoidCallback alterar) {
    if (_terminado) return;
    alterar();
    notifyListeners();
  }

  @override
  void dispose() {
    _terminado = true;
    super.dispose();
  }
}
