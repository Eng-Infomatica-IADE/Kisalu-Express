import 'package:flutter/material.dart';

import '../../models/alteracao_preco.dart';
import '../theme/k_colors.dart';
import '../theme/k_icons.dart';
import '../theme/k_tokens.dart';
import '../utils/k_format.dart';
import 'k_primary_button.dart';
import 'k_secondary_button.dart';

/// Pedido de outro preço pendente (RNF08: o preço só muda se o cliente
/// aprovar). O cliente vê "Aprovar" / "Recusar" (detalhe 04); o profissional
/// vê que está à espera (detalhe do trabalho). Não está no Figma: segue o
/// Style Guide (cartão de aviso, F-01g).
class KCartaoAlteracaoPreco extends StatelessWidget {
  const KCartaoAlteracaoPreco({
    super.key,
    required this.alteracao,
    this.onAprovar,
    this.onRecusar,
    this.aResponder = false,
  });

  final AlteracaoPreco alteracao;

  /// Sem as duas ações, mostra "À espera da resposta do cliente."
  final VoidCallback? onAprovar;
  final VoidCallback? onRecusar;
  final bool aResponder;

  bool get _comAcoes => onAprovar != null || onRecusar != null;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final de = KFormat.kz(alteracao.valorAnterior);
    final para = KFormat.kz(alteracao.valorNovo);
    return Container(
      padding: const EdgeInsets.all(K.s16),
      decoration: BoxDecoration(
        color: KColors.avisoFundo,
        borderRadius: BorderRadius.circular(K.raioCartao),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const ExcludeSemantics(
                child: Icon(
                  KIcons.aviso,
                  size: K.icone24,
                  color: KColors.avisoTexto,
                ),
              ),
              const SizedBox(width: K.s12),
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    _comAcoes
                        ? 'O profissional pede outro preço'
                        : 'Pediu outro preço',
                    style: text.titleMedium!.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: K.s8),
          Semantics(
            label: 'De $de para $para',
            excludeSemantics: true,
            child: Text('$de → $para', style: text.titleLarge),
          ),
          if (alteracao.motivo.isNotEmpty) ...[
            const SizedBox(height: K.s4),
            Text(
              'Motivo: ${alteracao.motivo}',
              style: text.bodyMedium!.copyWith(color: KColors.neutro700),
            ),
          ],
          const SizedBox(height: K.s12),
          if (_comAcoes) ...[
            Text(
              'O preço só muda se aprovar. Enquanto não responder, o serviço '
              'não pode ser confirmado.',
              style: text.bodyMedium,
            ),
            const SizedBox(height: K.s12),
            KPrimaryButton(
              rotulo: 'Aprovar $para',
              aCarregar: aResponder,
              onPressed: aResponder ? null : onAprovar,
            ),
            const SizedBox(height: K.s8),
            KSecondaryButton(
              rotulo: 'Recusar e manter $de',
              onPressed: aResponder ? null : onRecusar,
            ),
          ] else
            Text(
              'À espera da resposta do cliente. Até lá, o valor combinado '
              'continua a ser $de.',
              style: text.bodyMedium,
            ),
        ],
      ),
    );
  }
}
