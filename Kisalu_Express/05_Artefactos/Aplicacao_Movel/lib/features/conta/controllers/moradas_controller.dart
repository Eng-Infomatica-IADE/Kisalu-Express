import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/morada.dart';

/// "Moradas guardadas" (Perfil, RM05, F-01p).
class MoradasController extends ChangeNotifier {
  MoradasController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  EstadoUi<List<Morada>> estado = const Carregar();

  Future<void> carregar() async {
    if (estado is! Sucesso) _definir(() => estado = const Carregar());
    try {
      final lista = await _repo.moradas();
      _definir(() => estado = lista.isEmpty ? const Vazio() : Sucesso(lista));
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Cria ou atualiza. Devolve null se ficou guardada, ou o erro.
  Future<String?> guardar(Morada m) => _executar(() => _repo.guardarMorada(m));

  Future<String?> apagar(Morada m) =>
      _executar(() => _repo.apagarMorada(m.id!));

  Future<String?> tornarPredefinida(Morada m) =>
      _executar(() => _repo.guardarMorada(m.copyWith(predefinida: true)));

  Future<String?> _executar(Future<Object?> Function() acao) async {
    try {
      await acao();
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
