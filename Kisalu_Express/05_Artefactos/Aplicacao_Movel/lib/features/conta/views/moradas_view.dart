import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/morada.dart';
import '../../../services/localizador.dart';
import '../controllers/moradas_controller.dart';
import '../widgets/folha_morada.dart';

/// Perfil › "Moradas guardadas" (RM05, F-01p). Não está no Figma: segue o
/// Style Guide (KCard, KStatusBadge, folha com KTextField).
class MoradasView extends StatelessWidget {
  const MoradasView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) => MoradasController(c.read<KisaluRepository>())..carregar(),
      child: Builder(
        builder: (context) {
          final c = context.watch<MoradasController>();
          final margem = K.margemPara(context);
          return Scaffold(
            body: SafeArea(
              child: Column(
                children: [
                  const KTopBar(titulo: 'Moradas guardadas'),
                  Expanded(
                    child: KEstadoBuilder<List<Morada>>(
                      estado: c.estado,
                      onTentar: c.carregar,
                      carregar: (_) => Padding(
                        padding: EdgeInsets.all(margem),
                        child: const KSkeletonLista(),
                      ),
                      vazio: (_) => SingleChildScrollView(
                        padding: EdgeInsets.all(margem),
                        child: const KEmptyState(
                          icone: KIcons.localizacao,
                          titulo: 'Ainda não tem moradas',
                          mensagem:
                              'Guarde a sua casa ou o trabalho para pedir '
                              'mais depressa.',
                        ),
                      ),
                      sucesso: (context, lista) => ListView.separated(
                        padding: EdgeInsets.fromLTRB(
                          margem,
                          K.s8,
                          margem,
                          K.s16,
                        ),
                        itemCount: lista.length,
                        separatorBuilder: (_, _) =>
                            const SizedBox(height: K.s12),
                        itemBuilder: (_, i) => _CartaoMorada(morada: lista[i]),
                      ),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s16),
                    child: KPrimaryButton(
                      rotulo: 'Adicionar morada',
                      icone: KIcons.adicionar,
                      onPressed: () => abrirFolhaMorada(context),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

Future<void> abrirFolhaMorada(BuildContext context, [Morada? morada]) async {
  final c = context.read<MoradasController>();
  final localizador = Localizador.de(context);
  final guardou = await mostrarKFolha<bool>(
    context,
    builder: (_) => FolhaMorada(
      morada: morada,
      guardar: c.guardar,
      localizador: localizador,
    ),
  );
  if (guardou == true && context.mounted) {
    mostrarKSnack(context, 'Morada guardada.');
  }
}

class _CartaoMorada extends StatelessWidget {
  const _CartaoMorada({required this.morada});

  final Morada morada;

  Future<void> _apagar(BuildContext context) async {
    final c = context.read<MoradasController>();
    final sim = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: Text('Apagar "${morada.rotulo}"?'),
        content: const Text('Os pedidos já feitos não mudam.'),
        actions: [
          KTextLink(
            rotulo: 'Manter',
            onPressed: () => Navigator.of(d).pop(false),
          ),
          KTextLink(
            rotulo: 'Sim, apagar',
            destrutivo: true,
            onPressed: () => Navigator.of(d).pop(true),
          ),
        ],
      ),
    );
    if (sim != true || !context.mounted) return;
    final erro = await c.apagar(morada);
    if (context.mounted) mostrarKSnack(context, erro ?? 'Morada apagada.');
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final c = context.read<MoradasController>();
    return KCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const ExcludeSemantics(
                child: Icon(
                  KIcons.localizacao,
                  size: K.icone24,
                  color: KColors.laranja,
                ),
              ),
              const SizedBox(width: K.s8),
              Expanded(
                child: Text(
                  morada.rotulo,
                  style: text.titleMedium!.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (morada.predefinida)
                KStatusBadge.destaque('Por defeito', compacta: true),
            ],
          ),
          const SizedBox(height: K.s4),
          Text(morada.resumo, style: text.bodyLarge),
          if (morada.pontoReferencia case final r? when r.isNotEmpty)
            Text(r, style: text.bodyMedium!.copyWith(color: KColors.neutro700)),
          Wrap(
            spacing: K.s8,
            children: [
              KTextLink(
                rotulo: 'Editar',
                icone: KIcons.editar,
                onPressed: () => abrirFolhaMorada(context, morada),
              ),
              if (!morada.predefinida)
                KTextLink(
                  rotulo: 'Usar por defeito',
                  onPressed: () async {
                    final erro = await c.tornarPredefinida(morada);
                    if (erro != null && context.mounted) {
                      mostrarKSnack(context, erro);
                    }
                  },
                ),
              KTextLink(
                rotulo: 'Apagar',
                destrutivo: true,
                onPressed: () => _apagar(context),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
