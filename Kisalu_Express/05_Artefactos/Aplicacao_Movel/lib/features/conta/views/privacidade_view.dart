import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../controllers/privacidade_controller.dart';

/// Perfil › "Privacidade e dados" (RGPD, F-01o). Não está no Figma: segue o
/// Style Guide e o tom de voz (frases curtas, sem jargão).
class PrivacidadeView extends StatelessWidget {
  const PrivacidadeView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) => PrivacidadeController(c.read<KisaluRepository>()),
      child: const _Corpo(),
    );
  }
}

class _Corpo extends StatelessWidget {
  const _Corpo();

  Future<void> _apagar(BuildContext context) async {
    final c = context.read<PrivacidadeController>();
    final sim = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Apagar a sua conta?'),
        content: const Text(
          'Deixa de poder entrar com este telemóvel. Os comprovativos dos '
          'serviços já feitos ficam guardados, como manda a lei.',
        ),
        actions: [
          KTextLink(
            rotulo: 'Manter conta',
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
    if (!await c.apagarConta() || !context.mounted) return;
    mostrarKSnack(context, 'A sua conta foi apagada.');
    context.go(AppRoutes.login);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<PrivacidadeController>();
    final text = Theme.of(context).textTheme;
    final margem = K.margemPara(context);
    final corpo = text.bodyLarge!.copyWith(color: KColors.neutro700);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const KTopBar(titulo: 'Privacidade e dados'),
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(margem, K.s8, margem, K.s24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('O que mostramos', style: text.titleMedium),
                    const SizedBox(height: K.s4),
                    Text(
                      'Os profissionais só veem a sua zona. A morada e o '
                      'telemóvel aparecem apenas a quem aceitar.',
                      style: corpo,
                    ),
                    const SizedBox(height: K.s16),
                    Text('O que guardamos', style: text.titleMedium),
                    const SizedBox(height: K.s4),
                    Text(
                      'Os pedidos, as conversas e os comprovativos, para '
                      'resolver problemas e cumprir a garantia.',
                      style: corpo,
                    ),
                    const SizedBox(height: K.s24),
                    if (c.erro != null) ...[
                      KInlineAlert(
                        tipo: KAlertaTipo.erro,
                        titulo: 'Não apagámos a conta.',
                        mensagem: c.erro!,
                      ),
                      const SizedBox(height: K.s12),
                    ],
                    KSecondaryButton(
                      rotulo: 'Apagar a minha conta',
                      onPressed: c.aApagar ? null : () => _apagar(context),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
