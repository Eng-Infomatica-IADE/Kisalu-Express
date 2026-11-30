import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/profissional.dart';
import '../controllers/favoritos_controller.dart';

/// Perfil › "Profissionais favoritos" (RF13, F-01o). Não está no Figma:
/// reutiliza o KCartaoProfissional do Início.
class FavoritosView extends StatelessWidget {
  const FavoritosView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) =>
          FavoritosController(c.read<KisaluRepository>())..carregar(),
      child: Builder(
        builder: (context) {
          final c = context.watch<FavoritosController>();
          final margem = K.margemPara(context);
          return Scaffold(
            body: SafeArea(
              child: Column(
                children: [
                  const KTopBar(titulo: 'Profissionais favoritos'),
                  Expanded(
                    child: KEstadoBuilder<List<Profissional>>(
                      estado: c.estado,
                      onTentar: c.carregar,
                      carregar: (_) => Padding(
                        padding: EdgeInsets.all(margem),
                        child: const KSkeletonLista(),
                      ),
                      vazio: (_) => SingleChildScrollView(
                        padding: EdgeInsets.all(margem),
                        child: KEmptyState(
                          icone: KIcons.favorito,
                          titulo: 'Ainda não tem favoritos',
                          mensagem:
                              'No perfil de um profissional, toque no coração '
                              'para o guardar aqui.',
                          rotuloAcao: 'Ver profissionais',
                          onAcao: () => context.go(AppRoutes.inicio),
                        ),
                      ),
                      sucesso: (context, lista) => ListView.separated(
                        padding: EdgeInsets.fromLTRB(
                          margem,
                          K.s8,
                          margem,
                          K.s24,
                        ),
                        itemCount: lista.length,
                        separatorBuilder: (_, _) =>
                            const SizedBox(height: K.s16),
                        itemBuilder: (context, i) {
                          final p = lista[i];
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              KCartaoProfissional(
                                profissional: p,
                                onAbrir: () =>
                                    context.push(AppRoutes.profissional(p.id)),
                              ),
                              KTextLink(
                                rotulo: 'Tirar dos favoritos',
                                icone: KIcons.fechar,
                                pequeno: true,
                                onPressed: () async {
                                  final erro = await c.remover(p);
                                  if (!context.mounted) return;
                                  mostrarKSnack(
                                    context,
                                    erro ??
                                        '${p.primeiroNome} saiu dos favoritos.',
                                  );
                                },
                              ),
                            ],
                          );
                        },
                      ),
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
