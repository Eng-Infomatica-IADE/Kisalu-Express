import 'package:flutter/material.dart';

import '../../../core/theme/k_tokens.dart';
import '../../../models/profissional.dart';
import 'trabalhos_feitos.dart';

/// Folha "Trabalhos feitos" (ecrã 03, F-01p): as fotos em filas de 3, com as
/// mesmas miniaturas do perfil. Não está no Figma.
class FolhaTrabalhos extends StatelessWidget {
  const FolhaTrabalhos({super.key, required this.trabalhos});

  final List<TrabalhoFeito> trabalhos;

  static const _porFila = 3;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text('Trabalhos feitos', style: text.titleLarge),
        ),
        const SizedBox(height: K.s16),
        for (var i = 0; i < trabalhos.length; i += _porFila) ...[
          TrabalhosFeitos(
            trabalhos: trabalhos.sublist(
              i,
              (i + _porFila).clamp(0, trabalhos.length),
            ),
            colunas: _porFila,
          ),
          const SizedBox(height: K.s8),
        ],
      ],
    );
  }
}
