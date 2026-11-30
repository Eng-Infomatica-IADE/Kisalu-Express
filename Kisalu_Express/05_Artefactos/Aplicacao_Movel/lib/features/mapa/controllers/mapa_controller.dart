import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/pin_mapa.dart';

/// Estado do ecrã 22 · Mapa "Perto de si". O mapa é um desenho estático; os
/// pins vêm à volta da morada predefinida ou, depois de "Centrar no meu
/// local", da posição GPS.
class MapaController extends ChangeNotifier {
  MapaController(this._repositorio);

  final KisaluRepository _repositorio;
  bool _terminado = false;

  EstadoUi<List<PinMapa>> estado = const Carregar();

  /// Id do profissional destacado; por omissão o primeiro (o mais perto).
  String? selecionadoId;

  Future<void> carregar() async {
    _definir(() => estado = const Carregar());
    try {
      final pins = await _repositorio.pinsMapa();
      _definir(() {
        selecionadoId = pins.isEmpty ? null : pins.first.profissional.id;
        estado = pins.isEmpty ? const Vazio() : Sucesso(pins);
      });
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// true depois de centrar no GPS (o mapa já mostra à volta da pessoa).
  bool centradoNoGps = false;
  bool aCentrar = false;

  /// "Centrar no meu local": volta a pedir os pins à volta de [latitude] e
  /// [longitude]. Devolve null se correu bem, ou o erro a mostrar.
  Future<String?> centrar(double latitude, double longitude) async {
    if (aCentrar) return null;
    _definir(() => aCentrar = true);
    try {
      final pins = await _repositorio.pinsMapaEm(latitude, longitude);
      _definir(() {
        aCentrar = false;
        centradoNoGps = true;
        selecionadoId = pins.isEmpty ? null : pins.first.profissional.id;
        estado = pins.isEmpty ? const Vazio() : Sucesso(pins);
      });
      return null;
    } on KisaluException catch (e) {
      _definir(() => aCentrar = false);
      return e.mensagem;
    }
  }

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
