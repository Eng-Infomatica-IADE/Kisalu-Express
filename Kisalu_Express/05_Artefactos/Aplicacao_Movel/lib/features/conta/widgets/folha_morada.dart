import 'package:flutter/material.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../models/morada.dart';
import '../../../services/localizador.dart';

/// Folha "Nova morada" / "Editar morada" (F-01p). Não está no Figma: segue o
/// Style Guide. [guardar] devolve null se ficou guardada, ou o erro da API.
class FolhaMorada extends StatefulWidget {
  const FolhaMorada({
    super.key,
    this.morada,
    required this.guardar,
    this.localizador,
  });

  final Morada? morada;
  final Future<String?> Function(Morada) guardar;

  /// GPS de quem abriu a folha (a folha abre no navigator raiz); sem valor,
  /// o da app.
  final Localizador? localizador;

  @override
  State<FolhaMorada> createState() => _FolhaMoradaState();
}

class _FolhaMoradaState extends State<FolhaMorada> {
  late final _rotulo = TextEditingController(
    text: widget.morada?.rotulo ?? 'Casa',
  );
  late final _endereco = TextEditingController(text: widget.morada?.endereco);
  late final _referencia = TextEditingController(
    text: widget.morada?.pontoReferencia,
  );
  late final _bairro = TextEditingController(text: widget.morada?.bairro);
  late final _municipio = TextEditingController(text: widget.morada?.municipio);
  late bool _predefinida = widget.morada?.predefinida ?? false;
  // GPS da morada (F-01q): ajuda a mostrar os profissionais mais perto.
  late double? _latitude = widget.morada?.latitude;
  late double? _longitude = widget.morada?.longitude;
  bool _aLocalizar = false;
  String? _erroGps;
  final _erros = <String, String?>{};
  String? _erroGeral;
  bool _aGuardar = false;

  @override
  void dispose() {
    for (final c in [_rotulo, _endereco, _referencia, _bairro, _municipio]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submeter() async {
    setState(() {
      _erros
        ..clear()
        ..['rotulo'] = _rotulo.text.trim().isEmpty
            ? 'Dê um nome à morada (ex. Casa).'
            : null
        ..['endereco'] = _endereco.text.trim().length < 3
            ? 'Escreva a rua e o número da casa.'
            : null
        ..['municipio'] = _municipio.text.trim().length < 2
            ? 'Escreva o município.'
            : null;
      _erroGeral = null;
    });
    if (_erros.values.any((e) => e != null)) return;
    setState(() => _aGuardar = true);
    final navigator = Navigator.of(context);
    final erro = await widget.guardar(
      Morada(
        id: widget.morada?.id,
        rotulo: _rotulo.text.trim(),
        endereco: _endereco.text.trim(),
        pontoReferencia: _referencia.text,
        bairro: _bairro.text,
        municipio: _municipio.text.trim(),
        provincia: widget.morada?.provincia ?? 'Luanda',
        latitude: _latitude,
        longitude: _longitude,
        predefinida: _predefinida,
      ),
    );
    if (!mounted) return;
    if (erro == null) {
      navigator.pop(true);
      return;
    }
    setState(() {
      _aGuardar = false;
      _erroGeral = erro;
    });
  }

  /// "Usar a minha localização": guarda a posição GPS atual nesta morada.
  Future<void> _usarLocalizacao() async {
    final localizador = widget.localizador ?? Localizador.de(context);
    setState(() {
      _aLocalizar = true;
      _erroGps = null;
    });
    try {
      final p = await localizador.posicaoAtual();
      if (!mounted) return;
      setState(() {
        _latitude = p.latitude;
        _longitude = p.longitude;
        _aLocalizar = false;
      });
    } on LocalizacaoIndisponivel catch (e) {
      if (!mounted) return;
      setState(() {
        _aLocalizar = false;
        _erroGps = e.mensagem;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    Widget campo(
      String chave,
      String rotulo,
      TextEditingController c, {
      String? dica,
      int? max,
    }) => Padding(
      padding: const EdgeInsets.only(bottom: K.s12),
      child: KTextField(
        rotulo: rotulo,
        controller: c,
        dica: dica,
        erro: _erros[chave],
        maxCaracteres: max,
        mostrarContador: false,
        onChanged: (_) => setState(() => _erros[chave] = null),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            widget.morada == null ? 'Nova morada' : 'Editar morada',
            style: text.titleLarge,
          ),
        ),
        const SizedBox(height: K.s16),
        campo('rotulo', 'Nome da morada', _rotulo, dica: 'Ex.: Casa', max: 40),
        campo(
          'endereco',
          'Rua e número',
          _endereco,
          dica: 'Ex.: Rua 12, Casa 34',
          max: 200,
        ),
        campo(
          'ponto_referencia',
          'Ponto de referência (opcional)',
          _referencia,
          dica: 'Ex.: Perto da cantina do Sr. Zé',
          max: 200,
        ),
        campo('bairro', 'Bairro (opcional)', _bairro, max: 80),
        campo(
          'municipio',
          'Município',
          _municipio,
          dica: 'Ex.: Talatona',
          max: 80,
        ),
        KSecondaryButton(
          rotulo: _latitude == null
              ? 'Usar a minha localização'
              : 'Atualizar a localização',
          icone: KIcons.localizacao,
          aCarregar: _aLocalizar,
          onPressed: _usarLocalizacao,
        ),
        if (_latitude != null && _longitude != null) ...[
          const SizedBox(height: K.s4),
          Text(
            'Localização GPS guardada '
            '(${_latitude!.toStringAsFixed(5)}, '
            '${_longitude!.toStringAsFixed(5)}).',
            style: text.bodyMedium!.copyWith(color: KColors.neutro700),
          ),
        ],
        if (_erroGps != null) ...[
          const SizedBox(height: K.s8),
          KInlineAlert(
            tipo: KAlertaTipo.aviso,
            titulo: 'Sem localização.',
            mensagem: _erroGps!,
          ),
        ],
        const SizedBox(height: K.s8),
        MergeSemantics(
          child: SwitchListTile.adaptive(
            contentPadding: EdgeInsets.zero,
            value: _predefinida,
            onChanged: (v) => setState(() => _predefinida = v),
            title: Text('Usar por defeito nos pedidos', style: text.bodyLarge),
          ),
        ),
        if (_erroGeral != null) ...[
          const SizedBox(height: K.s8),
          KInlineAlert(
            tipo: KAlertaTipo.erro,
            titulo: 'Não guardámos a morada.',
            mensagem: _erroGeral!,
          ),
        ],
        const SizedBox(height: K.s16),
        KPrimaryButton(
          rotulo: 'Guardar morada',
          aCarregar: _aGuardar,
          onPressed: _submeter,
        ),
      ],
    );
  }
}
