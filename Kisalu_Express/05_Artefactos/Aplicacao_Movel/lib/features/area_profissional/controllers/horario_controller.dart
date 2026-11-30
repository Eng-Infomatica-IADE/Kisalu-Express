import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/horario_dia.dart';

/// Perfil (profissional) › "Horário de trabalho" (RF15, F-01q). Um período
/// por dia da semana; um dia desligado não entra no horário.
class HorarioController extends ChangeNotifier {
  HorarioController(this._repo);

  final KisaluRepository _repo;
  bool _terminado = false;

  /// Sucesso(null) quando já carregou; os dias estão em [dias].
  EstadoUi<void> estado = const Carregar();

  /// Um lugar por dia (índice 0 = segunda); null = não trabalha nesse dia.
  final List<HorarioDia?> dias = List.filled(7, null);

  bool aGuardar = false;
  String? erro;

  /// Há alterações por guardar.
  bool alterado = false;

  static const _inicioPadrao = '08:00';
  static const _fimPadrao = '18:00';

  Future<void> carregar() async {
    _definir(() => estado = const Carregar());
    try {
      final horario = await _repo.meuHorario();
      _definir(() {
        dias.fillRange(0, 7, null);
        for (final h in horario) {
          // Um período por dia: fica o primeiro (a API ordena por hora).
          if (h.diaSemana >= 1 && h.diaSemana <= 7) {
            dias[h.diaSemana - 1] ??= h;
          }
        }
        alterado = false;
        estado = const Sucesso(null);
      });
    } on KisaluException catch (e) {
      _definir(() => estado = Erro(e.mensagem, semRede: e is SemRedeException));
    }
  }

  /// Liga ou desliga o dia [diaSemana] (1 = segunda).
  void ligarDia(int diaSemana, bool ligado) {
    _definir(() {
      dias[diaSemana - 1] = ligado
          ? HorarioDia(
              diaSemana: diaSemana,
              horaInicio: _inicioPadrao,
              horaFim: _fimPadrao,
            )
          : null;
      alterado = true;
      erro = null;
    });
  }

  void mudarInicio(int diaSemana, String hora) =>
      _mudar(diaSemana, (h) => h.copyWith(horaInicio: hora));

  void mudarFim(int diaSemana, String hora) =>
      _mudar(diaSemana, (h) => h.copyWith(horaFim: hora));

  void _mudar(int diaSemana, HorarioDia Function(HorarioDia) mudar) {
    final atual = dias[diaSemana - 1];
    if (atual == null) return;
    _definir(() {
      dias[diaSemana - 1] = mudar(atual);
      alterado = true;
      erro = null;
    });
  }

  /// "Guardar horário". Devolve true se ficou guardado.
  Future<bool> guardar() async {
    if (aGuardar) return false;
    final ligados = dias.whereType<HorarioDia>().toList();
    final invalido = ligados.where((h) => !h.valido).firstOrNull;
    if (invalido != null) {
      _definir(
        () => erro =
            '${invalido.nomeDia}: a hora de fim tem de ser depois da hora '
            'de início.',
      );
      return false;
    }
    _definir(() {
      aGuardar = true;
      erro = null;
    });
    try {
      await _repo.guardarHorario(ligados);
      _definir(() {
        aGuardar = false;
        alterado = false;
      });
      return true;
    } on KisaluException catch (e) {
      _definir(() {
        aGuardar = false;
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
