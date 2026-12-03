import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/foto_escolhida.dart';
import '../../../models/profissional.dart';
import '../controllers/galeria_controller.dart';

/// Perfil (profissional) › "Os meus trabalhos" (RF06, F-01q). Não está no
/// Figma: segue o Style Guide. As fotos aparecem em "Trabalhos feitos" no
/// perfil público (ecrã 03).
class MinhaGaleriaView extends StatelessWidget {
  const MinhaGaleriaView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) => GaleriaController(c.read<KisaluRepository>())..carregar(),
      child: const _Conteudo(),
    );
  }
}

class _Conteudo extends StatelessWidget {
  const _Conteudo();

  Future<void> _adicionar(BuildContext context) async {
    final c = context.read<GaleriaController>();
    final foto = await escolherKFoto(context);
    if (foto == null || !context.mounted) return;
    final guardou = await mostrarKFolha<bool>(
      context,
      builder: (_) => ChangeNotifierProvider.value(
        value: c,
        child: _FolhaLegenda(foto: foto),
      ),
    );
    if (guardou == true && context.mounted) {
      mostrarKSnack(context, 'Foto juntada à galeria.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<GaleriaController>();
    final margem = K.margemPara(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const KTopBar(titulo: 'Os meus trabalhos'),
            Padding(
              padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s8),
              child: Text(
                'Os clientes veem estas fotos no seu perfil, em “Trabalhos '
                'feitos”. Mostre trabalhos seus, sem pessoas nem moradas.',
                style: Theme.of(context).textTheme.bodyMedium!
                    .copyWith(color: KColors.neutro700),
              ),
            ),
            Expanded(
              child: KEstadoBuilder<List<TrabalhoFeito>>(
                estado: c.estado,
                onTentar: c.carregar,
                carregar: (_) => Padding(
                  padding: EdgeInsets.all(margem),
                  child: const KSkeletonLista(),
                ),
                vazio: (_) => SingleChildScrollView(
                  padding: EdgeInsets.all(margem),
                  child: const KEmptyState(
                    icone: KIcons.galeria,
                    titulo: 'Ainda não tem fotos',
                    mensagem:
                        'Junte fotos dos seus trabalhos para os clientes '
                        'confiarem mais em si.',
                  ),
                ),
                sucesso: (context, fotos) => GridView.builder(
                  padding: EdgeInsets.fromLTRB(margem, K.s8, margem, K.s16),
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 220,
                    mainAxisSpacing: K.s12,
                    crossAxisSpacing: K.s12,
                    childAspectRatio: .8,
                  ),
                  itemCount: fotos.length,
                  itemBuilder: (_, i) => _Foto(trabalho: fotos[i]),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s16),
              child: KPrimaryButton(
                rotulo: 'Adicionar foto',
                icone: KIcons.adicionar,
                aCarregar: c.aEnviar,
                onPressed: () => _adicionar(context),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Uma foto da galeria com a legenda e o botão "Apagar".
class _Foto extends StatelessWidget {
  const _Foto({required this.trabalho});

  final TrabalhoFeito trabalho;

  Future<void> _apagar(BuildContext context) async {
    final c = context.read<GaleriaController>();
    final sim = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Apagar esta foto?'),
        content: const Text('Deixa de aparecer no seu perfil.'),
        actions: [
          KTextLink(
            rotulo: 'Manter',
            onPressed: () => Navigator.of(d).pop(false),
          ),
          KTextLink(
            rotulo: 'Sim, apagar',
            destrutivo: true,
            onPressed: () => Navigator.of(d).pop(true),
          ),
        ],
      ),
    );
    if (sim != true || !context.mounted) return;
    final erro = await c.remover(trabalho);
    if (context.mounted) mostrarKSnack(context, erro ?? 'Foto apagada.');
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final url = trabalho.fotoUrl;
    final legenda = trabalho.legenda.isEmpty ? 'Sem legenda' : trabalho.legenda;
    return ClipRRect(
      borderRadius: BorderRadius.circular(K.raioCartao),
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (url == null)
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [KColors.areia300, KColors.areia100],
                ),
              ),
            )
          else
            Image.network(
              url,
              fit: BoxFit.cover,
              semanticLabel: legenda,
              errorBuilder: (_, _, _) =>
                  const ColoredBox(color: KColors.areia300),
            ),
          Align(
            alignment: Alignment.bottomLeft,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(K.s8),
              color: KColors.ebano.withValues(alpha: .65),
              child: Text(
                legenda,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: text.bodySmall!.copyWith(
                  color: KColors.branco,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          Align(
            alignment: Alignment.topRight,
            child: Padding(
              padding: const EdgeInsets.all(K.s4),
              child: KIconButton(
                icone: KIcons.fechar,
                rotulo: 'Apagar foto: $legenda',
                onPressed: () => _apagar(context),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Depois de escolher a foto: legenda opcional e "Juntar à galeria".
class _FolhaLegenda extends StatefulWidget {
  const _FolhaLegenda({required this.foto});

  final FotoEscolhida foto;

  @override
  State<_FolhaLegenda> createState() => _FolhaLegendaState();
}

class _FolhaLegendaState extends State<_FolhaLegenda> {
  final _legenda = TextEditingController();
  String? _erro;

  @override
  void dispose() {
    _legenda.dispose();
    super.dispose();
  }

  Future<void> _juntar() async {
    final navigator = Navigator.of(context);
    final erro = await context.read<GaleriaController>().adicionar(
      widget.foto,
      _legenda.text,
    );
    if (!mounted) return;
    if (erro == null) {
      navigator.pop(true);
    } else {
      setState(() => _erro = erro);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<GaleriaController>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Juntar à galeria',
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
        const SizedBox(height: K.s16),
        KTextField(
          rotulo: 'Legenda (opcional)',
          controller: _legenda,
          dica: 'Ex.: Esquentador novo · Talatona',
          maxCaracteres: 150,
          erro: _erro,
          onChanged: (_) {
            if (_erro != null) setState(() => _erro = null);
          },
        ),
        const SizedBox(height: K.s16),
        KPrimaryButton(
          rotulo: 'Juntar à galeria',
          aCarregar: c.aEnviar,
          onPressed: _juntar,
        ),
      ],
    );
  }
}
