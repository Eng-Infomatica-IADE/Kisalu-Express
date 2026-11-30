import 'package:flutter/material.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_exception.dart';
import '../../../models/avaliacao.dart';
import '../controllers/perfil_profissional_controller.dart';
import 'cartao_avaliacao.dart';

/// Folha "Todas as avaliações" (ecrã 03, F-01p). Não está no Figma: reutiliza
/// o cartão das avaliações recentes, 20 de cada vez.
class FolhaAvaliacoes extends StatefulWidget {
  const FolhaAvaliacoes({super.key, required this.ler});

  /// Lê a página que começa em `offset`.
  final Future<List<Avaliacao>> Function(int offset) ler;

  @override
  State<FolhaAvaliacoes> createState() => _FolhaAvaliacoesState();
}

class _FolhaAvaliacoesState extends State<FolhaAvaliacoes> {
  final _lista = <Avaliacao>[];
  bool _aLer = false;
  bool _haMais = true;
  String? _erro;

  @override
  void initState() {
    super.initState();
    _mais();
  }

  Future<void> _mais() async {
    if (_aLer || !_haMais) return;
    setState(() {
      _aLer = true;
      _erro = null;
    });
    try {
      final pagina = await widget.ler(_lista.length);
      if (!mounted) return;
      setState(() {
        _lista.addAll(pagina);
        _haMais = pagina.length == PerfilProfissionalController.tamanhoPagina;
        _aLer = false;
      });
    } on KisaluException catch (e) {
      if (!mounted) return;
      setState(() {
        _aLer = false;
        _erro = e.mensagem;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text('Todas as avaliações', style: text.titleLarge),
        ),
        const SizedBox(height: K.s16),
        for (final a in _lista) ...[
          CartaoAvaliacao(
            autor: a.autor,
            estrelas: a.estrelas,
            comentario: a.comentario,
          ),
          const SizedBox(height: K.s12),
        ],
        if (!_aLer && _erro == null && _lista.isEmpty)
          Text(
            'Ainda não há avaliações.',
            style: text.bodyMedium!.copyWith(color: KColors.neutro700),
          ),
        if (_erro != null)
          KInlineAlert(
            tipo: KAlertaTipo.erro,
            titulo: 'Não conseguimos ler as avaliações.',
            mensagem: _erro!,
          ),
        if (_aLer)
          const Padding(
            padding: EdgeInsets.all(K.s16),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_haMais && _lista.isNotEmpty || _erro != null)
          KSecondaryButton(
            rotulo: _erro != null ? 'Tentar outra vez' : 'Ver mais',
            onPressed: _mais,
          ),
      ],
    );
  }
}
