import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/core/widgets/widgets.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/categorias/views/todos_servicos_view.dart';
import 'package:kisalu_express/features/conta/views/favoritos_view.dart';
import 'package:kisalu_express/features/conta/views/meus_dados_view.dart';
import 'package:kisalu_express/features/conta/views/moradas_view.dart';
import 'package:kisalu_express/features/conta/views/privacidade_view.dart';
import 'package:kisalu_express/features/pedidos/views/pedido_detalhe_view.dart';
import 'package:kisalu_express/features/profissional/views/perfil_profissional_view.dart';
import 'package:kisalu_express/features/proposta/views/enviar_proposta_view.dart';
import 'package:kisalu_express/models/nova_proposta.dart';

import '../helpers/ecra_apoio.dart';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('F-01k · ecrã 15 com proposta já enviada', () {
    Future<MockKisaluRepository> comProposta() async {
      final repo = MockKisaluRepository();
      await repo.enviarProposta(
        const NovaProposta(
          pedidoId: 'pp1',
          maoDeObra: 8000,
          material: 2000,
          deslocacao: 1000,
          chegada: ChegadaProposta.umaHora,
        ),
      );
      return repo;
    }

    testWidgets('mostra o aviso e guarda a correção', (t) async {
      final repo = await comProposta();
      await montarEcra(
        t,
        const EnviarPropostaView(pedidoId: 'pp1'),
        repo: repo,
        destinos: ['/inicio'],
      );
      expect(find.textContaining('Já enviou uma proposta'), findsOneWidget);
      expect(find.text('Guardar alterações'), findsOneWidget);
      await t.ensureVisible(find.text('Guardar alterações'));
      await t.tap(find.text('Guardar alterações'));
      await t.pumpAndSettle();
      expect(find.text('DESTINO /inicio'), findsOneWidget);
      expect(repo.propostasEnviadas, hasLength(2));
    });

    testWidgets('retirar pede confirmação e sai', (t) async {
      final repo = await comProposta();
      await montarEcra(
        t,
        const EnviarPropostaView(pedidoId: 'pp1'),
        repo: repo,
        destinos: ['/inicio'],
      );
      await t.ensureVisible(find.text('Retirar proposta'));
      await t.tap(find.text('Retirar proposta'));
      await t.pumpAndSettle();
      expect(find.text('Retirar a proposta?'), findsOneWidget);
      await t.tap(find.text('Sim, retirar'));
      await t.pumpAndSettle();
      expect(find.text('DESTINO /inicio'), findsOneWidget);
      expect((await repo.pedidoPerto('pp1'))!.minhaProposta, isNull);
    });

    testWidgets('sem proposta continua a ser "Enviar proposta"', (t) async {
      await montarEcra(t, const EnviarPropostaView(pedidoId: 'pp1'));
      expect(find.text('Enviar proposta'), findsWidgets);
      expect(find.text('Retirar proposta'), findsNothing);
    });
  });

  testWidgets('F-01l · "Falar com" abre a conversa', (t) async {
    await montarEcra(
      t,
      const PedidoDetalheView(pedidoId: 'ped1'),
      destinos: ['/conversas/:id'],
    );
    final falar = find.textContaining('Falar com').first;
    await t.dragUntilVisible(
      falar,
      find.byType(Scrollable).first,
      const Offset(0, -200),
    );
    await t.ensureVisible(falar);
    await t.pumpAndSettle();
    await t.tap(falar);
    await t.pumpAndSettle();
    expect(find.textContaining('DESTINO /conversas/'), findsOneWidget);
  });

  testWidgets('F-01m · a pesquisa do ecrã 21 mostra profissionais', (t) async {
    await montarEcra(t, const TodosServicosView(), comScaffold: false);
    await t.enterText(find.byType(TextField), 'Canaliz');
    await t.pump(const Duration(milliseconds: 500));
    await t.pumpAndSettle();
    expect(find.text('Profissionais'), findsOneWidget);
    expect(find.byType(KCartaoProfissional), findsWidgets);
    await t.enterText(find.byType(TextField), 'c');
    await t.pumpAndSettle();
    expect(find.text('Profissionais'), findsNothing);
  });

  testWidgets('F-01o · coração no perfil do profissional', (t) async {
    final repo = MockKisaluRepository();
    await montarEcra(
      t,
      const PerfilProfissionalView(profissionalId: 'p4'),
      repo: repo,
      comScaffold: false,
    );
    final coracao = find.bySemanticsLabel('Favorito');
    expect(coracao, findsOneWidget);
    await t.tap(coracao);
    await t.pumpAndSettle();
    expect(find.textContaining('está nos seus favoritos'), findsOneWidget);
    expect((await repo.favoritos()).map((p) => p.id), contains('p4'));
  });

  group('F-01o · conta', () {
    testWidgets('Os meus dados valida e guarda', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(
        t,
        const MeusDadosView(),
        repo: repo,
        comScaffold: false,
      );
      expect(find.text('Mudar foto'), findsOneWidget);
      await t.enterText(find.byType(TextField).first, 'M');
      await t.enterText(find.byType(TextField).last, 'nao-e-email');
      await t.tap(find.text('Guardar'));
      await t.pump();
      expect(find.text('Escreva o seu nome.'), findsOneWidget);
      expect(find.text('Este email não parece certo.'), findsOneWidget);
      await t.enterText(find.byType(TextField).first, 'Maria João Kiala');
      await t.enterText(find.byType(TextField).last, 'maria@exemplo.com');
      await t.tap(find.text('Guardar'));
      await t.pumpAndSettle();
      expect(find.text('Dados guardados.'), findsOneWidget);
      final u = await repo.utilizador();
      expect(u.nomeCompleto, 'Maria João Kiala');
      expect(u.email, 'maria@exemplo.com');
    });

    testWidgets('Mudar foto usa a folha da câmara/galeria', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(
        t,
        const MeusDadosView(),
        repo: repo,
        comScaffold: false,
      );
      await t.tap(find.text('Mudar foto'));
      await t.pumpAndSettle();
      await t.tap(find.text('Escolher da galeria'));
      await t.pumpAndSettle();
      expect(find.text('Foto de perfil atualizada.'), findsOneWidget);
      expect(repo.fotoPerfilMudada, isTrue);
    });

    testWidgets('Favoritos lista e tira', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(
        t,
        const FavoritosView(),
        repo: repo,
        comScaffold: false,
      );
      expect(find.byType(KCartaoProfissional), findsNWidgets(3));
      await t.tap(find.text('Tirar dos favoritos').first);
      await t.pumpAndSettle();
      expect(find.byType(KCartaoProfissional), findsNWidgets(2));
      expect(await repo.favoritos(), hasLength(2));
    });

    testWidgets('Moradas: adiciona pela folha', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(t, const MoradasView(), repo: repo, comScaffold: false);
      expect(find.text('Casa'), findsOneWidget);
      expect(find.text('POR DEFEITO'), findsOneWidget);
      await t.tap(find.text('Adicionar morada'));
      await t.pumpAndSettle();
      await t.tap(find.text('Guardar morada'));
      await t.pump();
      expect(find.text('Escreva a rua e o número da casa.'), findsOneWidget);
      final campos = find.byType(TextField);
      await t.enterText(campos.at(0), 'Mãe');
      await t.enterText(campos.at(1), 'Rua 5, Casa 2');
      await t.enterText(campos.at(4), 'Viana');
      await t.ensureVisible(find.text('Guardar morada'));
      await t.tap(find.text('Guardar morada'));
      await t.pumpAndSettle();
      expect(find.text('Morada guardada.'), findsOneWidget);
      expect(find.text('Mãe'), findsOneWidget);
      expect(await repo.moradas(), hasLength(3));
    });

    testWidgets('Moradas: apagar pede confirmação', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(t, const MoradasView(), repo: repo, comScaffold: false);
      await t.tap(find.text('Apagar').last);
      await t.pumpAndSettle();
      await t.tap(find.text('Sim, apagar'));
      await t.pumpAndSettle();
      expect(await repo.moradas(), hasLength(1));
    });

    testWidgets('Privacidade: apagar a conta volta ao Login', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(
        t,
        const PrivacidadeView(),
        repo: repo,
        comScaffold: false,
        destinos: ['/login'],
      );
      await t.tap(find.text('Apagar a minha conta'));
      await t.pumpAndSettle();
      expect(find.text('Apagar a sua conta?'), findsOneWidget);
      await t.tap(find.text('Sim, apagar'));
      await t.pumpAndSettle();
      expect(find.text('DESTINO /login'), findsOneWidget);
      expect(repo.contaApagada, isTrue);
    });

    testWidgets('os ecrãs da conta aguentam texto a 200 %', (t) async {
      for (final ecra in const [
        MeusDadosView(),
        FavoritosView(),
        MoradasView(),
        PrivacidadeView(),
      ]) {
        await montarEcra(t, ecra, escala: 2, comScaffold: false);
        expect(t.takeException(), isNull, reason: '${ecra.runtimeType}');
      }
    });
  });
}
