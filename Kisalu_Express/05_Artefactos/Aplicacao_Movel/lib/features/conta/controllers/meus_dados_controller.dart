import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/foto_escolhida.dart';
import '../../../models/utilizador.dart';

/// "Os meus dados" (Perfil, F-01o): nome, email e foto de perfil.
class MeusDadosController extends ChangeNotifier {
  MeusDadosController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  EstadoUi<Utilizador> estado = const Carregar();
  String? erroNome;
  String? erroEmail;
  String? erroGeral;
  bool aGuardar = false;
  bool aEnviarFoto = false;

  static final _email = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  Future<void> carregar() async {
    _definir(() => estado = const Carregar());
    try {
      final u = await _repo.utilizador();
      _definir(() => estado = Sucesso(u));
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Devolve true se ficou guardado.
  Future<bool> guardar(String nome, String email) async {
    if (aGuardar) return false;
    final n = nome.trim();
    final m = email.trim();
    _definir(() {
      erroNome = n.length < 2 ? 'Escreva o seu nome.' : null;
      erroEmail = m.isNotEmpty && !_email.hasMatch(m)
          ? 'Este email não parece certo.'
          : null;
      erroGeral = null;
    });
    if (erroNome != null || erroEmail != null) return false;
    _definir(() => aGuardar = true);
    try {
      final u = await _repo.atualizarDados(nome: n, email: m);
      _definir(() {
        aGuardar = false;
        estado = Sucesso(u);
      });
      return true;
    } on KisaluException catch (e) {
      _definir(() {
        aGuardar = false;
        if (e is ValidacaoException && e.campos.isNotEmpty) {
          erroNome = e.campos['nome'];
          erroEmail = e.campos['email'];
        }
        if (e is ValidacaoException && e.codigo == 'EMAIL_EM_USO') {
          erroEmail = e.mensagem;
        } else if (erroNome == null && erroEmail == null) {
          erroGeral = e.mensagem;
        }
      });
      return false;
    }
  }

  /// Devolve null se a foto seguiu, ou a mensagem de erro.
  Future<String?> mudarFoto(FotoEscolhida foto) async {
    _definir(() => aEnviarFoto = true);
    try {
      await _repo.mudarFotoPerfil(foto);
      final u = await _repo.utilizador();
      _definir(() {
        aEnviarFoto = false;
        estado = Sucesso(u);
      });
      return null;
    } on KisaluException catch (e) {
      _definir(() => aEnviarFoto = false);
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
