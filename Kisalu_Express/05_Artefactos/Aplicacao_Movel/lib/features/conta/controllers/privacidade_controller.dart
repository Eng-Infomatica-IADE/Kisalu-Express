import 'package:flutter/foundation.dart';

import '../../../data/repositories/kisalu_repository.dart';

/// "Privacidade e dados" (Perfil, RGPD, F-01o): apagar a conta.
class PrivacidadeController extends ChangeNotifier {
  PrivacidadeController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  bool aApagar = false;
  String? erro;

  /// Devolve true se a conta foi apagada (a sessão já terminou).
  Future<bool> apagarConta() async {
    if (aApagar) return false;
    _definir(() {
      aApagar = true;
      erro = null;
    });
    try {
      await _repo.apagarConta();
      _definir(() => aApagar = false);
      return true;
    } on KisaluException catch (e) {
      _definir(() {
        aApagar = false;
        erro = e.mensagem;
      });
      return false;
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
