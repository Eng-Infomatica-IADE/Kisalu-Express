import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/profissional.dart';

/// "Profissionais favoritos" (Perfil, RF13, F-01o).
class FavoritosController extends ChangeNotifier {
  FavoritosController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  EstadoUi<List<Profissional>> estado = const Carregar();

  Future<void> carregar() async {
    _definir(() => estado = const Carregar());
    try {
      final lista = await _repo.favoritos();
      _definir(() => estado = lista.isEmpty ? const Vazio() : Sucesso(lista));
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Tira dos favoritos (já na lista, antes de a API responder). Devolve o
  /// erro, ou null.
  Future<String?> remover(Profissional p) async {
    final antes = estado;
    if (antes case Sucesso(:final dados)) {
      final resto = dados.where((x) => x.id != p.id).toList();
      _definir(() => estado = resto.isEmpty ? const Vazio() : Sucesso(resto));
    }
    try {
      await _repo.definirFavorito(p.id, favorito: false);
      return null;
    } on KisaluException catch (e) {
      _definir(() => estado = antes);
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
