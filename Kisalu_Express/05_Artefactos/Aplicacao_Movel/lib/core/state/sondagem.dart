import 'dart:async';

import '../../data/repositories/kisalu_repository.dart';

/// Releitura periódica enquanto um ecrã está aberto (FRONTEND.md, secção 8:
/// a API não tem WebSockets). Uma volta só começa quando a anterior acabou
/// e as falhas são ignoradas (fica o que está no ecrã).
class Sondagem {
  Sondagem(this.intervalo, this._acao);

  /// Com os dados fictícios nada muda sozinho: sem sondagem (e sem temporizadores
  /// pendentes nos testes). Com a API, [intervalo].
  Sondagem.para(KisaluRepository repo, Duration intervalo, this._acao)
    : intervalo = repo.modoDemonstracao ? null : intervalo;

  /// null = desligada.
  final Duration? intervalo;
  final Future<void> Function() _acao;
  Timer? _timer;
  bool _aCorrer = false;

  bool get ativa => _timer != null;

  void iniciar() {
    final d = intervalo;
    if (d == null || _timer != null) return;
    _timer = Timer.periodic(d, (_) => _volta());
  }

  Future<void> _volta() async {
    if (_aCorrer) return;
    _aCorrer = true;
    try {
      await _acao();
    } on Object {
      // Rede fraca: tenta na próxima volta.
    } finally {
      _aCorrer = false;
    }
  }

  void parar() {
    _timer?.cancel();
    _timer = null;
  }
}
