import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/core/widgets/widgets.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/models/foto_escolhida.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';
import 'package:provider/provider.dart';

import '../../helpers/montar_widget.dart';

/// Regista a origem pedida e devolve a imagem de exemplo.
class _SeletorEspiao implements SeletorFotos {
  final origens = <OrigemFoto>[];

  @override
  Future<FotoEscolhida?> escolher(
    OrigemFoto origem, {
    bool frontal = false,
  }) async {
    origens.add(origem);
    return SeletorFotosSimulado.exemplo;
  }
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  Widget app(
    Widget Function(BuildContext) abrir, {
    required SeletorFotos seletor,
    KisaluRepository? repo,
  }) => MultiProvider(
    providers: [
      Provider<SeletorFotos?>.value(value: seletor),
      Provider<KisaluRepository>.value(value: repo ?? MockKisaluRepository()),
    ],
    child: montarWidget(Builder(builder: abrir), comMargem: false),
  );

  group('escolherKFoto', () {
    testWidgets('pergunta a origem e devolve a foto', (tester) async {
      final seletor = _SeletorEspiao();
      FotoEscolhida? escolhida;
      await tester.pumpWidget(
        app(
          (context) => TextButton(
            onPressed: () async => escolhida = await escolherKFoto(context),
            child: const Text('abrir'),
          ),
          seletor: seletor,
        ),
      );
      await tester.tap(find.text('abrir'));
      await tester.pumpAndSettle();
      expect(find.text('Adicionar foto'), findsOneWidget);
      expect(find.text('Tirar fotografia'), findsOneWidget);
      await tester.tap(find.text('Escolher da galeria'));
      await tester.pumpAndSettle();
      expect(seletor.origens, [OrigemFoto.galeria]);
      expect(escolhida, same(SeletorFotosSimulado.exemplo));
      expect(find.byType(KFolhaOrigemFoto), findsNothing);
    });

    testWidgets('fechar a folha não escolhe nada', (tester) async {
      final seletor = _SeletorEspiao();
      FotoEscolhida? escolhida;
      await tester.pumpWidget(
        app(
          (context) => TextButton(
            onPressed: () async => escolhida = await escolherKFoto(context),
            child: const Text('abrir'),
          ),
          seletor: seletor,
        ),
      );
      await tester.tap(find.text('abrir'));
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(10, 10)); // barreira
      await tester.pumpAndSettle();
      expect(seletor.origens, isEmpty);
      expect(escolhida, isNull);
    });
  });

  group('KFolhaProblema', () {
    testWidgets('anexa, remove e envia com foto', (tester) async {
      final repo = MockKisaluRepository();
      await tester.pumpWidget(
        app(
          (context) => TextButton(
            onPressed: () => mostrarKFolhaProblema(context, 'ped1'),
            child: const Text('abrir'),
          ),
          seletor: _SeletorEspiao(),
          repo: repo,
        ),
      );
      await tester.tap(find.text('abrir'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Adicionar foto (opcional)'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Tirar fotografia'));
      await tester.pumpAndSettle();
      expect(find.text('1 foto anexada'), findsOneWidget);

      await tester.tap(find.text('Remover'));
      await tester.pumpAndSettle();
      expect(find.text('1 foto anexada'), findsNothing);

      await tester.tap(find.text('Adicionar foto (opcional)'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Tirar fotografia'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextField),
        'A torneira continua a pingar.',
      );
      await tester.tap(find.text('Enviar'));
      await tester.pumpAndSettle();
      expect(repo.reportes.single.comFoto, isTrue);
    });
  });
}
