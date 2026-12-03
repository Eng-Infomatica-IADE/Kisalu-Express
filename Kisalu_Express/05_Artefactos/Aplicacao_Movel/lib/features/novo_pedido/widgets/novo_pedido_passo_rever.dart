import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/utils/k_format.dart';
import '../../../core/widgets/widgets.dart';
import '../controllers/novo_pedido_controller.dart';

/// Passo 3 · rever o pedido (ecrã 10). Resume tudo o que vai ser publicado
/// (serviço, descrição, fotos, morada e data), com "Alterar" em cada bloco.
class NovoPedidoPassoRever extends StatelessWidget {
  const NovoPedidoPassoRever({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.watch<NovoPedidoController>();
    final text = Theme.of(context).textTheme;
    final fotos = switch (c.numFotos) {
      0 => 'Sem fotos',
      1 => '1 foto anexada',
      final n => '$n fotos anexadas',
    };
    final ponto = c.pontoReferencia.trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(c.titulo, style: text.titleLarge),
        const SizedBox(height: K.s12 + K.s4 / 2),
        if (c.semRede) ...[
          const KInlineAlert(
            tipo: KAlertaTipo.erro,
            titulo: 'Sem ligação.',
            mensagem:
                'O seu pedido ficou guardado como rascunho e vamos tentar '
                'enviar outra vez automaticamente.',
          ),
          const SizedBox(height: K.s16),
        ],
        if (c.erroPublicacao != null) ...[
          KInlineAlert(
            tipo: KAlertaTipo.erro,
            titulo: 'Não foi possível publicar.',
            mensagem: c.erroPublicacao!,
          ),
          const SizedBox(height: K.s16),
        ],
        KCard(
          plano: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Bloco(
                titulo: 'O que precisa',
                rotuloAlterar: 'Alterar o serviço',
                onAlterar: () => c.alterar(PassoNovoPedido.descricao),
                children: [
                  if (c.categoriaNome case final cat?)
                    KLinhaIcone(icone: KIcons.pedidos, maior: true, texto: cat),
                  if (c.descricao.trim().isNotEmpty) ...[
                    const SizedBox(height: K.s8),
                    Text(
                      c.descricao.trim(),
                      style: text.bodyMedium!.copyWith(
                        color: KColors.neutro700,
                      ),
                    ),
                  ],
                  const SizedBox(height: K.s8),
                  KLinhaIcone(icone: KIcons.foto, maior: true, texto: fotos),
                ],
              ),
              const _Divisor(),
              _Bloco(
                titulo: 'Onde',
                rotuloAlterar: 'Alterar a morada',
                onAlterar: () => c.alterar(PassoNovoPedido.morada),
                children: [
                  KLinhaIcone(
                    icone: KIcons.localizacao,
                    maior: true,
                    texto: ponto.isEmpty ? c.zona : '${c.zona} · $ponto',
                  ),
                ],
              ),
              const _Divisor(),
              _Bloco(
                titulo: 'Quando',
                rotuloAlterar: 'Alterar a data',
                onAlterar: c.alterarData,
                children: [
                  KLinhaIcone(
                    icone: KIcons.calendario,
                    maior: true,
                    texto: KFormat.quandoPedido(c.quando, c.agora),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: K.s12),
        Text(
          'A morada e o ponto de referência só são partilhados com o '
          'profissional depois de aceitar a proposta.',
          style: text.bodySmall!.copyWith(color: KColors.neutro700),
        ),
      ],
    );
  }
}

/// Um bloco do resumo: título, conteúdo e a ligação "Alterar".
class _Bloco extends StatelessWidget {
  const _Bloco({
    required this.titulo,
    required this.rotuloAlterar,
    required this.onAlterar,
    required this.children,
  });

  final String titulo;
  final String rotuloAlterar;
  final VoidCallback onAlterar;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Wrap: com texto grande a ligação passa para a linha de baixo.
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Semantics(
              header: true,
              child: Text(titulo, style: text.titleSmall),
            ),
            KTextLink(
              rotulo: rotuloAlterar,
              pequeno: true,
              onPressed: onAlterar,
            ),
          ],
        ),
        const SizedBox(height: K.s4),
        ...children,
      ],
    );
  }
}

class _Divisor extends StatelessWidget {
  const _Divisor();

  @override
  Widget build(BuildContext context) => const Padding(
    padding: EdgeInsets.symmetric(vertical: K.s12),
    child: Divider(height: 1, color: KColors.areia200),
  );
}
