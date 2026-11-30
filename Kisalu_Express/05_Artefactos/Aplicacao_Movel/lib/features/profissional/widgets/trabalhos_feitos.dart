import 'package:flutter/material.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../models/profissional.dart';

/// Três miniaturas com legenda (ecrã 03). Com foto da API, a legenda fica
/// branca sobre uma faixa escura; sem foto, gradiente areia (placeholder).
class TrabalhosFeitos extends StatelessWidget {
  const TrabalhosFeitos({super.key, required this.trabalhos, this.colunas});

  final List<TrabalhoFeito> trabalhos;

  /// Com valor, a fila tem sempre este número de lugares (a última fila de
  /// uma galeria não estica as miniaturas).
  final int? colunas;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < trabalhos.length; i++) ...[
            if (i > 0) const SizedBox(width: K.s8),
            Expanded(
              child: _Miniatura(trabalho: trabalhos[i], text: text),
            ),
          ],
          for (var i = trabalhos.length; i < (colunas ?? 0); i++) ...[
            const SizedBox(width: K.s8),
            const Expanded(child: SizedBox()),
          ],
        ],
      ),
    );
  }
}

class _Miniatura extends StatelessWidget {
  const _Miniatura({required this.trabalho, required this.text});

  final TrabalhoFeito trabalho;
  final TextTheme text;

  @override
  Widget build(BuildContext context) {
    final url = trabalho.fotoUrl;
    final legenda = Text(
      trabalho.legenda,
      style: text.bodySmall!.copyWith(
        color: url == null ? KColors.ebano : KColors.branco,
        fontWeight: FontWeight.w700,
      ),
    );
    final raio = BorderRadius.circular(K.raioMiniatura);
    if (url == null) {
      return Container(
        constraints: const BoxConstraints(minHeight: K.miniaturaAltura),
        padding: const EdgeInsets.all(K.s8),
        alignment: Alignment.bottomLeft,
        decoration: BoxDecoration(
          borderRadius: raio,
          gradient: const LinearGradient(
            colors: [KColors.areia300, KColors.areia100],
          ),
        ),
        child: legenda,
      );
    }
    return ClipRRect(
      borderRadius: raio,
      child: Stack(
        fit: StackFit.passthrough,
        children: [
          Positioned.fill(
            child: Image.network(
              url,
              fit: BoxFit.cover,
              semanticLabel: trabalho.legenda,
              errorBuilder: (_, _, _) =>
                  const ColoredBox(color: KColors.areia300),
            ),
          ),
          Container(
            constraints: const BoxConstraints(minHeight: K.miniaturaAltura),
            padding: const EdgeInsets.all(K.s8),
            alignment: Alignment.bottomLeft,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  KColors.ebano.withValues(alpha: 0),
                  KColors.ebano.withValues(alpha: .7),
                ],
              ),
            ),
            child: legenda,
          ),
        ],
      ),
    );
  }
}
