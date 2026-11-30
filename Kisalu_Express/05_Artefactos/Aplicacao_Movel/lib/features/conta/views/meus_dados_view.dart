import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/state/estado_ui.dart';
import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_icons.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/utils/k_format.dart';
import '../../../core/widgets/widgets.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/utilizador.dart';
import '../controllers/meus_dados_controller.dart';

/// Perfil › "Os meus dados" (F-01o). Não está no Figma: segue o Style Guide
/// (KTopBar, KTextField, KPrimaryButton).
class MeusDadosView extends StatelessWidget {
  const MeusDadosView({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (c) =>
          MeusDadosController(c.read<KisaluRepository>())..carregar(),
      child: Builder(
        builder: (context) {
          final c = context.watch<MeusDadosController>();
          return Scaffold(
            body: SafeArea(
              child: Column(
                children: [
                  const KTopBar(titulo: 'Os meus dados'),
                  Expanded(
                    child: KEstadoBuilder<Utilizador>(
                      estado: c.estado,
                      onTentar: c.carregar,
                      carregar: (_) => const Padding(
                        padding: EdgeInsets.all(K.s16),
                        child: KSkeletonLista(),
                      ),
                      vazio: (_) => const SizedBox(),
                      sucesso: (_, u) => _Formulario(utilizador: u),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _Formulario extends StatefulWidget {
  const _Formulario({required this.utilizador});

  final Utilizador utilizador;

  @override
  State<_Formulario> createState() => _FormularioState();
}

class _FormularioState extends State<_Formulario> {
  late final _nome = TextEditingController(
    text: widget.utilizador.nomeCompleto,
  );
  late final _email = TextEditingController(
    text: widget.utilizador.email ?? '',
  );

  @override
  void dispose() {
    _nome.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _mudarFoto() async {
    final c = context.read<MeusDadosController>();
    final foto = await escolherKFoto(context);
    if (foto == null || !mounted) return;
    final erro = await c.mudarFoto(foto);
    if (!mounted) return;
    mostrarKSnack(context, erro ?? 'Foto de perfil atualizada.');
  }

  Future<void> _guardar() async {
    final c = context.read<MeusDadosController>();
    if (!await c.guardar(_nome.text, _email.text) || !mounted) return;
    mostrarKSnack(context, 'Dados guardados.');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<MeusDadosController>();
    final u = switch (c.estado) {
      Sucesso(:final dados) => dados,
      _ => widget.utilizador,
    };
    final margem = K.margemPara(context);
    final text = Theme.of(context).textTheme;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(margem, K.s8, margem, K.s24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Semantics(
              image: true,
              label: 'Foto de perfil',
              child: KAvatar(
                nome: u.nomeCompleto,
                tamanho: K.avatarPerfil,
                fotoUrl: u.fotoUrl,
              ),
            ),
          ),
          Center(
            child: KTextLink(
              rotulo: c.aEnviarFoto ? 'A enviar a foto…' : 'Mudar foto',
              icone: KIcons.foto,
              onPressed: c.aEnviarFoto ? null : _mudarFoto,
            ),
          ),
          const SizedBox(height: K.s16),
          KTextField(
            rotulo: 'Nome',
            controller: _nome,
            erro: c.erroNome,
            maxCaracteres: 100,
            mostrarContador: false,
          ),
          const SizedBox(height: K.s12),
          KTextField(
            rotulo: 'Email (opcional)',
            controller: _email,
            erro: c.erroEmail,
            teclado: TextInputType.emailAddress,
          ),
          const SizedBox(height: K.s12),
          Text(
            'Telemóvel',
            style: text.bodyMedium!.copyWith(color: KColors.neutro500),
          ),
          Text(KFormat.telemovelMascarado(u.telemovel), style: text.bodyLarge),
          Text(
            'O telemóvel é o seu acesso à conta e não se muda aqui.',
            style: text.bodySmall!.copyWith(color: KColors.neutro500),
          ),
          if (c.erroGeral != null) ...[
            const SizedBox(height: K.s12),
            KInlineAlert(
              tipo: KAlertaTipo.erro,
              titulo: 'Não guardámos os dados.',
              mensagem: c.erroGeral!,
            ),
          ],
          const SizedBox(height: K.s24),
          KPrimaryButton(
            rotulo: 'Guardar',
            aCarregar: c.aGuardar,
            onPressed: _guardar,
          ),
        ],
      ),
    );
  }
}
