import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/state/estado_ui.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/pin_mapa.dart';
import '../../../services/localizador.dart';
import '../controllers/mapa_controller.dart';
import '../widgets/mapa_dinamico.dart';

/// Ecrã 22 · Mapa "Perto de si" — ver docs/design/SCREENS.md#ecra-22.
/// Mapa dinâmico (OpenStreetMap): arrasta-se e aproxima-se; os pins são o
/// logótipo Kisalu e o cartão de baixo abre o perfil do profissional.
class MapaView extends StatelessWidget {
  const MapaView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) => MapaController(c.read<KisaluRepository>())..carregar(),
      child: const _Conteudo(),
    );
  }
}

class _Conteudo extends StatelessWidget {
  const _Conteudo();

  void _lista(BuildContext context) =>
      context.canPop() ? context.pop() : context.go(AppRoutes.inicio);

  /// Pede a posição GPS e volta a carregar os pins à volta dela.
  Future<void> _centrar(BuildContext context) async {
    final localizador = Localizador.de(context);
    final c = context.read<MapaController>();
    String? erro;
    try {
      final p = await localizador.posicaoAtual();
      erro = await c.centrar(p.latitude, p.longitude);
    } on LocalizacaoIndisponivel catch (e) {
      erro = e.mensagem;
    }
    if (!context.mounted) return;
    mostrarKSnack(context, erro ?? 'Mapa centrado no seu local.');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<MapaController>();
    final margem = K.margemPara(context);
    return Scaffold(
      body: Stack(
        children: [
          Positioned.fill(
            child: MapaDinamico(
              centro: c.centro,
              pins: switch (c.estado) {
                Sucesso(:final dados) => dados,
                _ => const [],
              },
              posicao: c.posicao,
              selecionadoId: c.selecionadoId,
              onSelecionar: c.selecionar,
            ),
          ),
          SafeArea(
            child: Column(
              children: [
                KTopBar(
                  // Título junto ao voltar, como nos outros ecrãs (v3.1).
                  titulo: 'Perto de si',
                  acao: KChipAcao(
                    rotulo: 'Lista',
                    icone: KIcons.pedidos,
                    onTap: () => _lista(context),
                  ),
                ),
                Expanded(
                  child: KEstadoBuilder<List<PinMapa>>(
                    estado: c.estado,
                    onTentar: c.carregar,
                    carregar: (_) => const SizedBox(),
                    vazio: (_) => Padding(
                      padding: EdgeInsets.all(margem),
                      child: const Center(
                        child: KEmptyState(
                          icone: KIcons.localizacao,
                          titulo: 'Sem profissionais no mapa',
                          mensagem:
                              'Ainda não há profissionais perto de si. '
                              'Tente alargar a zona de pesquisa.',
                        ),
                      ),
                    ),
                    sucesso: (context, _) {
                      final pin = c.selecionado;
                      return Align(
                        alignment: Alignment.bottomCenter,
                        child: Padding(
                          padding: EdgeInsets.fromLTRB(
                            margem,
                            0,
                            margem,
                            K.s32 + K.s4,
                          ),
                          // Rola se, com letra grande, não couber.
                          child: SingleChildScrollView(
                            reverse: true,
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                KIconButton(
                                  icone: KIcons.recentrar,
                                  rotulo: 'Centrar no meu local',
                                  onPressed: c.aCentrar
                                      ? null
                                      : () => _centrar(context),
                                ),
                                const SizedBox(height: K.s12),
                                if (pin != null)
                                  KCartaoProfissional(
                                    profissional: pin.profissional,
                                    rotuloAcao: 'Ver perfil',
                                    seloEmTexto: true,
                                    onAbrir: () => context.push(
                                      AppRoutes.profissional(
                                        pin.profissional.id,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
