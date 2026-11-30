import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/avaliacao.dart';
import '../../../models/estatisticas_avaliacoes.dart';
import '../../../models/profissional.dart';
import '../../../models/utilizador.dart';

/// Ecrã 03. Só expõe dados públicos: contacto e morada ficam ocultos até o
/// cliente aceitar uma proposta (RNF10).
class PerfilProfissionalController extends ChangeNotifier {
  PerfilProfissionalController(this._repositorio, this.profissionalId);

  final KisaluRepository _repositorio;
  final String profissionalId;
  bool _terminado = false;

  EstadoUi<Profissional> estado = const Carregar();

  /// "Avaliações em números". Opcional: se falhar, o perfil mostra-se na
  /// mesma, só sem este bloco.
  EstatisticasAvaliacoes? estatisticas;

  /// Está nos favoritos do cliente (F-01o); null para o profissional ou se
  /// não foi possível saber (o coração não aparece).
  bool? favorito;

  Future<void> carregar() async {
    _definir(const Carregar());
    try {
      final p = await _repositorio.profissional(profissionalId);
      _definir(
        p == null
            ? const Erro(
                'Não encontrámos este profissional. Volte ao Início.',
                naoEncontrado: true,
              )
            : Sucesso(p),
      );
      if (p != null) {
        await Future.wait([_carregarEstatisticas(), _lerFavorito()]);
      }
    } on NaoEncontradoException catch (e) {
      _definir(Erro(e.mensagem, naoEncontrado: true));
    } on KisaluException catch (e) {
      _definir(Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  Future<void> _carregarEstatisticas() async {
    try {
      final e = await _repositorio.estatisticasAvaliacoes(profissionalId);
      if (_terminado) return;
      estatisticas = e;
      notifyListeners();
    } on KisaluException {
      // Sem estatística o bloco não aparece; o resto do perfil já está visível.
    }
  }

  Future<void> _lerFavorito() async {
    if (_repositorio.perfilAtivo != PerfilUtilizador.cliente) return;
    try {
      final lista = await _repositorio.favoritos();
      if (_terminado) return;
      favorito = lista.any((p) => p.id == profissionalId);
      notifyListeners();
    } on KisaluException {
      // Sem a lista, o coração fica escondido.
    }
  }

  /// Toca no coração: muda já e desfaz se a API falhar. Devolve o erro.
  Future<String?> alternarFavorito() async {
    final antes = favorito;
    if (antes == null) return null;
    favorito = !antes;
    notifyListeners();
    try {
      await _repositorio.definirFavorito(profissionalId, favorito: !antes);
      return null;
    } on KisaluException catch (e) {
      if (!_terminado) {
        favorito = antes;
        notifyListeners();
      }
      return e.mensagem;
    }
  }

  /// Uma página de "Todas as avaliações" (F-01p).
  Future<List<Avaliacao>> avaliacoes(int offset) =>
      _repositorio.avaliacoesProfissional(
        profissionalId,
        offset: offset,
        limit: tamanhoPagina,
      );

  static const tamanhoPagina = 20;

  void _definir(EstadoUi<Profissional> novo) {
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
