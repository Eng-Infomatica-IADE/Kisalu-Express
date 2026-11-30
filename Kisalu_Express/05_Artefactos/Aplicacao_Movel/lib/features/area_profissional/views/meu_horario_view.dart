import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/state/estado_ui.dart';
import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/horario_dia.dart';
import '../controllers/horario_controller.dart';

/// Perfil (profissional) › "Horário de trabalho" (RF15, F-01q). Não está no
/// Figma: segue o Style Guide. Aparece no perfil público.
class MeuHorarioView extends StatelessWidget {
  const MeuHorarioView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) => HorarioController(c.read<KisaluRepository>())..carregar(),
      child: const _Conteudo(),
    );
  }
}

class _Conteudo extends StatelessWidget {
  const _Conteudo();

  Future<void> _guardar(BuildContext context) async {
    final guardou = await context.read<HorarioController>().guardar();
    if (guardou && context.mounted) {
      mostrarKSnack(context, 'Horário guardado.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<HorarioController>();
    final margem = K.margemPara(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const KTopBar(titulo: 'Horário de trabalho'),
            Expanded(
              child: KEstadoBuilder<void>(
                estado: c.estado,
                onTentar: c.carregar,
                carregar: (_) => Padding(
                  padding: EdgeInsets.all(margem),
                  child: const KSkeletonLista(),
                ),
                vazio: (_) => const SizedBox(),
                sucesso: (context, _) => ListView(
                  padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s16),
                  children: [
                    Text(
                      'Diga em que dias e horas costuma trabalhar. Os '
                      'clientes veem-no no seu perfil.',
                      style: Theme.of(context).textTheme.bodyMedium!
                          .copyWith(color: KColors.neutro700),
                    ),
                    const SizedBox(height: K.s12),
                    for (var d = 1; d <= 7; d++) ...[
                      _Dia(diaSemana: d, horario: c.dias[d - 1]),
                      const SizedBox(height: K.s8),
                    ],
                    if (c.erro != null) ...[
                      const SizedBox(height: K.s4),
                      KInlineAlert(
                        tipo: KAlertaTipo.erro,
                        titulo: 'Não guardámos o horário.',
                        mensagem: c.erro!,
                      ),
                    ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s16),
              child: KPrimaryButton(
                rotulo: 'Guardar horário',
                aCarregar: c.aGuardar,
                onPressed: c.estado is! Sucesso
                    ? null
                    : () => _guardar(context),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Um dia: interruptor e, se ligado, "Das 08:00" e "Às 18:00".
class _Dia extends StatelessWidget {
  const _Dia({required this.diaSemana, required this.horario});

  final int diaSemana;
  final HorarioDia? horario;

  String get _nome => HorarioDia.nomesDias[diaSemana - 1];

  Future<void> _escolher(
    BuildContext context,
    String atual,
    void Function(String) aplicar,
  ) async {
    final partes = atual.split(':');
    final escolhida = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(
        hour: int.tryParse(partes.first) ?? 8,
        minute: int.tryParse(partes.last) ?? 0,
      ),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
        child: child!,
      ),
    );
    if (escolhida == null) return;
    aplicar(
      '${escolhida.hour.toString().padLeft(2, '0')}:'
      '${escolhida.minute.toString().padLeft(2, '0')}',
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.read<HorarioController>();
    final text = Theme.of(context).textTheme;
    final h = horario;
    return KCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MergeSemantics(
            child: SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              value: h != null,
              onChanged: (v) => c.ligarDia(diaSemana, v),
              title: Text(_nome, style: text.titleMedium),
              subtitle: Text(
                h == null ? 'Não trabalha' : '${h.horaInicio} – ${h.horaFim}',
                style: text.bodyMedium!.copyWith(color: KColors.neutro700),
              ),
            ),
          ),
          if (h != null)
            Row(
              children: [
                Expanded(
                  child: KSecondaryButton(
                    rotulo: 'Das ${h.horaInicio}',
                    icone: KIcons.relogio,
                    compacto: true,
                    onPressed: () => _escolher(
                      context,
                      h.horaInicio,
                      (v) => c.mudarInicio(diaSemana, v),
                    ),
                  ),
                ),
                const SizedBox(width: K.s8),
                Expanded(
                  child: KSecondaryButton(
                    rotulo: 'Às ${h.horaFim}',
                    icone: KIcons.relogio,
                    compacto: true,
                    onPressed: () => _escolher(
                      context,
                      h.horaFim,
                      (v) => c.mudarFim(diaSemana, v),
                    ),
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
