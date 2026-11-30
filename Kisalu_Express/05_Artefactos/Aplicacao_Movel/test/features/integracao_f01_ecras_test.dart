import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/core/widgets/widgets.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/confirmacao_profissional/views/ler_qr_view.dart';
import 'package:kisalu_express/features/notificacoes/views/notificacoes_view.dart';
import 'package:kisalu_express/features/pedidos/views/pedido_detalhe_view.dart';
import 'package:kisalu_express/features/trabalho/views/trabalho_detalhe_view.dart';
import 'package:kisalu_express/features/trabalho/widgets/folha_outro_preco.dart';
import 'package:kisalu_express/models/alteracao_preco.dart';

import '../helpers/ecra_apoio.dart';
import '../helpers/montar_widget.dart';

const _alt = AlteracaoPreco(
  id: 'a1',
  valorAnterior: 12500,
  valorNovo: 15000,
  motivo: 'Foi preciso trocar o sifão inteiro.',
  estado: EstadoAlteracaoPreco.pendente,
);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('KCartaoAlteracaoPreco', () {
    testWidgets('cliente vê os valores e as duas respostas', (t) async {
      var aprovou = false;
      var recusou = false;
      await t.pumpWidget(
        montarWidget(
          KCartaoAlteracaoPreco(
            alteracao: _alt,
            onAprovar: () => aprovou = true,
            onRecusar: () => recusou = true,
          ),
          rolavel: true,
        ),
      );
      expect(find.text('O profissional pede outro preço'), findsOneWidget);
      expect(
        find.bySemanticsLabel(RegExp(r'^De 12.500 Kz para 15.000 Kz$')),
        findsOneWidget,
      );
      expect(
        find.text('Motivo: Foi preciso trocar o sifão inteiro.'),
        findsOneWidget,
      );
      await t.tap(find.textContaining('Aprovar'));
      await t.tap(find.textContaining('Recusar e manter'));
      expect(aprovou, isTrue);
      expect(recusou, isTrue);
    });

    testWidgets('profissional vê que está à espera', (t) async {
      await t.pumpWidget(
        montarWidget(const KCartaoAlteracaoPreco(alteracao: _alt)),
      );
      expect(find.text('Pediu outro preço'), findsOneWidget);
      expect(find.textContaining('À espera da resposta'), findsOneWidget);
      expect(find.byType(KPrimaryButton), findsNothing);
    });

    testWidgets('sem overflow com texto a 200 %', (t) async {
      await t.pumpWidget(
        montarWidget(
          KCartaoAlteracaoPreco(
            alteracao: _alt,
            onAprovar: () {},
            onRecusar: () {},
          ),
          escalaTexto: 2,
          rolavel: true,
        ),
      );
      expect(t.takeException(), isNull);
    });
  });

  group('FolhaOutroPreco', () {
    Future<List<(int, String)>> abrir(WidgetTester t, {String? erro}) async {
      final enviados = <(int, String)>[];
      await t.pumpWidget(
        montarWidget(
          FolhaOutroPreco(
            valorAtual: 12500,
            enviar: (v, m) async {
              enviados.add((v, m));
              return erro;
            },
          ),
          rolavel: true,
        ),
      );
      return enviados;
    }

    testWidgets('valida valor e motivo antes de enviar', (t) async {
      final enviados = await abrir(t);
      await t.tap(find.text('Enviar ao cliente'));
      await t.pump();
      expect(find.text('Escreva o novo valor em Kz.'), findsOneWidget);
      expect(
        find.text('Explique ao cliente porque muda o preço.'),
        findsOneWidget,
      );
      await t.enterText(find.byType(TextField).first, '12500');
      await t.tap(find.text('Enviar ao cliente'));
      await t.pump();
      expect(find.text('O valor novo é igual ao combinado.'), findsOneWidget);
      expect(enviados, isEmpty);
    });

    testWidgets('envia valor e motivo; mostra o erro da API', (t) async {
      final enviados = await abrir(t, erro: 'Já existe uma alteração.');
      await t.enterText(find.byType(TextField).first, '15000');
      await t.enterText(find.byType(TextField).last, 'Trocar o sifão.');
      await t.tap(find.text('Enviar ao cliente'));
      await t.pumpAndSettle();
      expect(enviados, [(15000, 'Trocar o sifão.')]);
      expect(
        find.textContaining('Já existe uma alteração.', findRichText: true),
        findsOneWidget,
      );
    });
  });

  group('Alteração de preço nos ecrãs', () {
    testWidgets('profissional pede e o detalhe mostra o pedido', (t) async {
      final repo = MockKisaluRepository();
      final id = (await repo.trabalhoPorConfirmar())!.pedidoId;
      await montarEcra(t, TrabalhoDetalheView(pedidoId: id), repo: repo);
      await t.drag(find.byType(ListView), const Offset(0, -600));
      await t.pumpAndSettle();
      await t.tap(find.text('Pedir outro preço'));
      await t.pumpAndSettle();
      await t.enterText(find.byType(TextField).first, '14000');
      await t.enterText(find.byType(TextField).last, 'Peça extra.');
      await t.tap(find.text('Enviar ao cliente'));
      await t.pumpAndSettle();
      expect(
        find.text('Pedido enviado. O cliente já foi avisado.'),
        findsOneWidget,
      );
      expect(find.text('Pediu outro preço'), findsOneWidget);
      expect(find.text('Pedir outro preço'), findsNothing);
    });

    testWidgets('cliente aprova no detalhe 04', (t) async {
      final repo = MockKisaluRepository();
      final id = (await repo.trabalhoPorConfirmar())!.pedidoId;
      final antes = (await repo.pedido(id))!;
      await repo.pedirAlteracaoPreco(id, antes.valor! + 1500, 'Peça extra.');
      await montarEcra(t, PedidoDetalheView(pedidoId: id), repo: repo);
      await t.drag(find.byType(ListView), const Offset(0, -300));
      await t.pumpAndSettle();
      await t.tap(find.textContaining('Aprovar'));
      await t.pumpAndSettle();
      expect(find.textContaining('Novo preço aprovado'), findsOneWidget);
      expect(find.text('O profissional pede outro preço'), findsNothing);
      expect((await repo.pedido(id))!.valor, antes.valor! + 1500);
    });
  });

  testWidgets('F-01n · ecrã 16 escolhe o meio de pagamento', (t) async {
    await montarEcra(
      t,
      const LerQrView(),
      destinos: ['/inicio', '/servico-confirmado/:pedidoId'],
    );
    expect(find.text('Como pagou o cliente?'), findsOneWidget);
    for (final m in ['Dinheiro', 'Multicaixa Express', 'Transferência']) {
      expect(find.text(m), findsOneWidget);
    }
    await t.ensureVisible(find.text('Multicaixa Express'));
    await t.tap(find.text('Multicaixa Express'));
    await t.pump();
    final chip = t.widget<KChip>(
      find.widgetWithText(KChip, 'Multicaixa Express'),
    );
    expect(chip.selecionado, isTrue);
  });

  testWidgets('F-01h · tocar numa notificação abre o pedido', (t) async {
    final repo = MockKisaluRepository();
    await montarEcra(
      t,
      const NotificacoesView(),
      repo: repo,
      comScaffold: false,
      destinos: ['/pedidos/:id'],
    );
    expect(find.bySemanticsLabel('Marcar todas como lidas'), findsOneWidget);
    await t.tap(find.text('Nova proposta'));
    await t.pumpAndSettle();
    expect(find.text('DESTINO /pedidos/ped1'), findsOneWidget);
    expect(await repo.notificacoesPorLer(), 1);
  });
}
