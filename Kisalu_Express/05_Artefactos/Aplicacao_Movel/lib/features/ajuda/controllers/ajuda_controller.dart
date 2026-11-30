import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/pergunta_ajuda.dart';
import '../../../models/reclamacao.dart';

/// Estado da Ajuda (RF16): perguntas frequentes, também sem sessão.
class AjudaController extends ChangeNotifier {
  AjudaController(this._repositorio);

  final KisaluRepository _repositorio;
  bool _terminado = false;

  EstadoUi<List<PerguntaAjuda>> estado = const Carregar();

  /// As minhas reclamações (F-01p). Extra: se falhar, fica vazio.
  List<Reclamacao> reclamacoes = const [];

  Future<void> carregar() async {
    _definir(const Carregar());
    try {
      final perguntas = await _repositorio.perguntasAjuda();
      _definir(perguntas.isEmpty ? const Vazio() : Sucesso(perguntas));
      await _lerReclamacoes();
    } on KisaluException catch (e) {
      _definir(Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  Future<void> _lerReclamacoes() async {
    try {
      final lista = await _repositorio.minhasReclamacoes();
      if (_terminado) return;
      reclamacoes = lista;
      notifyListeners();
    } on KisaluException {
      // Sem a lista, a Ajuda mostra só as perguntas.
    }
  }

  void _definir(EstadoUi<List<PerguntaAjuda>> novo) {
    if (_terminado) return;
    estado = novo;
    notifyListeners();
  }

  @override
  void dispose() {
    _terminado = true;
    super.dispose();
  }
}
