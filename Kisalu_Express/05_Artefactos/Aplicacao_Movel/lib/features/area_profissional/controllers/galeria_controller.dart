import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/foto_escolhida.dart';
import '../../../models/profissional.dart';

/// Perfil (profissional) › "Os meus trabalhos" (RF06, F-01q): a galeria
/// que os clientes veem no perfil público (ecrã 03).
class GaleriaController extends ChangeNotifier {
  GaleriaController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  EstadoUi<List<TrabalhoFeito>> estado = const Carregar();
  bool aEnviar = false;

  Future<void> carregar() async {
    if (estado is! Sucesso) _definir(() => estado = const Carregar());
    try {
      final fotos = await _repo.minhaGaleria();
      _definir(() => estado = fotos.isEmpty ? const Vazio() : Sucesso(fotos));
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Junta a [foto] com a [legenda]. Devolve null se ficou guardada, ou o
  /// erro a mostrar.
  Future<String?> adicionar(FotoEscolhida foto, String legenda) async {
    if (aEnviar) return null;
    if (legenda.trim().length > 150) {
      return 'A legenda pode ter até 150 caracteres.';
    }
    _definir(() => aEnviar = true);
    try {
      await _repo.adicionarFotosGaleria([foto], legenda: legenda);
      _definir(() => aEnviar = false);
      await carregar();
      return null;
    } on KisaluException catch (e) {
      _definir(() => aEnviar = false);
      return e.mensagem;
    }
  }

  /// Tira a foto da galeria. Devolve null se correu bem, ou o erro.
  Future<String?> remover(TrabalhoFeito trabalho) async {
    try {
      await _repo.removerFotoGaleria(trabalho.id);
      await carregar();
      return null;
    } on KisaluException catch (e) {
      return e.mensagem;
    }
  }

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
