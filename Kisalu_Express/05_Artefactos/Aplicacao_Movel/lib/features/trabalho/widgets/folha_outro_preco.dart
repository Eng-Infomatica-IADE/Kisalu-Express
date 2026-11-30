import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/utils/k_format.dart';
import '../../../core/widgets/widgets.dart';

/// Folha "Pedir outro preço" (profissional, F-01g). Não está no Figma:
/// segue o Style Guide. [enviar] devolve null se seguiu, ou o erro da API.
class FolhaOutroPreco extends StatefulWidget {
  const FolhaOutroPreco({
    super.key,
    required this.valorAtual,
    required this.enviar,
  });

  final int valorAtual;
  final Future<String?> Function(int valorNovo, String motivo) enviar;

  static const minMotivo = 5;
  static const maxMotivo = 300;

  @override
  State<FolhaOutroPreco> createState() => _FolhaOutroPrecoState();
}

class _FolhaOutroPrecoState extends State<FolhaOutroPreco> {
  final _valor = TextEditingController();
  final _motivo = TextEditingController();
  String? _erroValor;
  String? _erroMotivo;
  String? _erroGeral;
  bool _aEnviar = false;

  @override
  void dispose() {
    _valor.dispose();
    _motivo.dispose();
    super.dispose();
  }

  Future<void> _submeter() async {
    final valor = int.tryParse(_valor.text.replaceAll(RegExp(r'\s'), ''));
    final motivo = _motivo.text.trim();
    setState(() {
      _erroValor = valor == null || valor <= 0
          ? 'Escreva o novo valor em Kz.'
          : valor == widget.valorAtual
          ? 'O valor novo é igual ao combinado.'
          : null;
      _erroMotivo = motivo.length < FolhaOutroPreco.minMotivo
          ? 'Explique ao cliente porque muda o preço.'
          : null;
      _erroGeral = null;
    });
    if (_erroValor != null || _erroMotivo != null) return;
    setState(() => _aEnviar = true);
    final navigator = Navigator.of(context);
    final erro = await widget.enviar(valor!, motivo);
    if (!mounted) return;
    if (erro == null) {
      navigator.pop(true);
      return;
    }
    setState(() {
      _aEnviar = false;
      _erroGeral = erro;
    });
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text('Pedir outro preço', style: text.titleLarge),
        ),
        const SizedBox(height: K.s8),
        Text(
          'Valor combinado: ${KFormat.kz(widget.valorAtual)}. O preço só '
          'muda se o cliente aprovar.',
          style: text.bodyMedium!.copyWith(color: KColors.neutro700),
        ),
        const SizedBox(height: K.s16),
        KTextField(
          rotulo: 'Novo valor (Kz)',
          controller: _valor,
          erro: _erroValor,
          teclado: TextInputType.number,
          formatadores: [FilteringTextInputFormatter.digitsOnly],
          onChanged: (_) => setState(() => _erroValor = null),
        ),
        const SizedBox(height: K.s12),
        KTextField(
          rotulo: 'Motivo',
          controller: _motivo,
          erro: _erroMotivo,
          linhas: 3,
          maxCaracteres: FolhaOutroPreco.maxMotivo,
          onChanged: (_) => setState(() => _erroMotivo = null),
        ),
        if (_erroGeral != null) ...[
          const SizedBox(height: K.s12),
          KInlineAlert(
            tipo: KAlertaTipo.erro,
            titulo: 'Não foi possível pedir.',
            mensagem: _erroGeral!,
          ),
        ],
        const SizedBox(height: K.s16),
        KPrimaryButton(
          rotulo: 'Enviar ao cliente',
          aCarregar: _aEnviar,
          onPressed: _submeter,
        ),
      ],
    );
  }
}
