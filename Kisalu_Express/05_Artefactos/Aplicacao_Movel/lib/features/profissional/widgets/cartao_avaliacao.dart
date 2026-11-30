import 'package:flutter/material.dart';

import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';

/// Avaliação de um cliente (ecrã 03 e folha "Todas as avaliações").
class CartaoAvaliacao extends StatelessWidget {
  const CartaoAvaliacao({
    super.key,
    required this.autor,
    required this.estrelas,
    required this.comentario,
  });

  final String autor;
  final int estrelas;
  final String comentario;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return KCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              KAvatar(nome: autor, tamanho: K.avatarPequeno),
              const SizedBox(width: K.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      autor,
                      style: text.bodyMedium!.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    KEstrelas(valor: estrelas),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: K.s8),
          Text(comentario, style: text.bodyMedium),
        ],
      ),
    );
  }
}
