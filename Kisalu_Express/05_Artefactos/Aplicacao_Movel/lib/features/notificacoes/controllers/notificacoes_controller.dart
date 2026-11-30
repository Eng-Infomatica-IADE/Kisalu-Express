import 'package:flutter/foundation.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/notificacao.dart';
import '../../../models/utilizador.dart';

/// Estado da lista de notificações (sino dos ecrãs 02 e 14, Perfil). Tocar
/// numa marca-a como lida e abre o ecrã da sua `acao` (F-01h); "Marcar
/// todas como lidas" apaga o ponto do sino.
class NotificacoesController extends ChangeNotifier {
  NotificacoesController(this._repositorio);

  final KisaluRepository _repositorio;
  bool _terminado = false;

  EstadoUi<List<Notificacao>> estado = const Carregar();

  /// Relógio do repositório ("Hoje", "24 set").
  DateTime get agora => _repositorio.agora();

  Future<void> carregar() async {
    _definir(const Carregar());
    await recarregar();
  }

  Future<void> recarregar() async {
    try {
      final caixa = await _repositorio.notificacoes();
      _definir(caixa.lista.isEmpty ? const Vazio() : Sucesso(caixa.lista));
    } on KisaluException catch (e) {
      _definir(Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  bool get temPorLer => switch (estado) {
    Sucesso(:final dados) => dados.any((n) => !n.lida),
    _ => false,
  };

  /// Toque numa notificação: marca-a como lida (sem esperar pela rede) e
  /// devolve a rota a abrir; null se não leva a lado nenhum.
  String? abrir(Notificacao n) {
    if (!n.lida) {
      _trocar(n.id, n.lidaAgora());
      _repositorio.marcarNotificacaoLida(n.id).catchError((_) {});
    }
    return destino(n, _repositorio.perfilAtivo);
  }

  /// "Marcar todas como lidas".
  Future<void> marcarTodas() async {
    final atual = estado;
    if (atual is! Sucesso<List<Notificacao>>) return;
    _definir(Sucesso([for (final n in atual.dados) n.lidaAgora()]));
    try {
      await _repositorio.marcarNotificacoesLidas();
    } on KisaluException {
      await recarregar();
    }
  }

  /// Rota de cada `acao` (FRONTEND.md, secção 12). O profissional abre o
  /// pedido novo para propor, ou o trabalho aceite.
  static String? destino(Notificacao n, PerfilUtilizador perfil) {
    final id = n.pedidoId;
    if (id == null || !AppRoutes.idValido(id)) return null;
    if (perfil == PerfilUtilizador.profissional) {
      return n.tipo == 'novo_pedido'
          ? AppRoutes.enviarProposta(id)
          : AppRoutes.trabalho(id);
    }
    return n.acao == 'ver_qr' ? AppRoutes.qrDoPedido(id) : AppRoutes.pedido(id);
  }

  void _trocar(String id, Notificacao nova) {
    final atual = estado;
    if (atual is! Sucesso<List<Notificacao>>) return;
    _definir(Sucesso([for (final n in atual.dados) n.id == id ? nova : n]));
  }

  void _definir(EstadoUi<List<Notificacao>> novo) {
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
