import 'package:flutter/material.dart';

import '../../models/foto_escolhida.dart';
import '../../services/seletor_fotos.dart';
import '../theme/k_icons.dart';
import '../theme/k_tokens.dart';
import 'k_folha.dart';
import 'k_secondary_button.dart';

/// Pergunta de onde vem a foto ("Tirar fotografia" / "Escolher da galeria")
/// e devolve-a; null se a pessoa fechou a folha ou cancelou. Usada no novo
/// pedido (10) e na folha "O trabalho tem um problema?".
Future<FotoEscolhida?> escolherKFoto(BuildContext context) async {
  final seletor = SeletorFotos.de(context);
  final origem = await mostrarKFolha<OrigemFoto>(
    context,
    builder: (_) => const KFolhaOrigemFoto(),
  );
  if (origem == null) return null;
  return seletor.escolher(origem);
}

/// Conteúdo da folha de [escolherKFoto]: fecha com a [OrigemFoto] escolhida.
class KFolhaOrigemFoto extends StatelessWidget {
  const KFolhaOrigemFoto({super.key});

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text('Adicionar foto', style: text.titleLarge),
        ),
        const SizedBox(height: K.s16),
        KSecondaryButton(
          rotulo: 'Tirar fotografia',
          icone: KIcons.foto,
          onPressed: () => Navigator.of(context).pop(OrigemFoto.camara),
        ),
        const SizedBox(height: K.s12),
        KSecondaryButton(
          rotulo: 'Escolher da galeria',
          icone: KIcons.galeria,
          onPressed: () => Navigator.of(context).pop(OrigemFoto.galeria),
        ),
      ],
    );
  }
}
