import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/ajuda/views/ajuda_view.dart';
import 'package:kisalu_express/features/conversas/controllers/conversa_controller.dart';
import 'package:kisalu_express/features/conversas/views/conversa_view.dart';
import 'package:kisalu_express/features/inicio_profissional/controllers/inicio_profissional_controller.dart';
import 'package:kisalu_express/features/registo_profissional/controllers/registo_profissional_controller.dart';
import 'package:kisalu_express/features/registo_profissional/views/registo_profissional_view.dart';
import 'package:kisalu_express/models/mensagem.dart';
import 'package:kisalu_express/models/reclamacao.dart';
import 'package:kisalu_express/models/utilizador.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';

import '../helpers/ecra_apoio.dart';
import '../helpers/servidor_falso.dart';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('Conversa (19)', () {
    test('mensagem com foto lê o URL absoluto', () {
      ServidorFalso().repositorio(); // define a origem das fotos
      final m = Mensagem.fromJson({
        'id': 4,
        'texto': '',
        'foto_url': '/uploads/conversas/a.jpg',
        'minha': true,
        'enviada_em': '2026-11-25T22:34:49.000Z',
      });
      expect(m.fotoUrl, 'http://api.teste/uploads/conversas/a.jpg');
    });

    test('REST: a foto segue em multipart', () async {
      final servidor = ServidorFalso()
        ..em('POST /conversas/1/mensagens', {
          'id': 9,
          'texto': '',
          'foto_url': '/uploads/c/x.jpg',
          'minha': true,
          'enviada_em': '2026-11-25T22:34:49.000Z',
        }, status: 201);
      final m = await servidor.repositorio().enviarFotoConversa(
        '1',
        SeletorFotosSimulado.exemplo,
      );
      expect(servidor.multipart(), contains('name="foto"'));
      expect(m.fotoUrl, isNotNull);
    });

    test('"Ver o pedido" vai para o 04 (cliente) ou o trabalho', () async {
      final repo = MockKisaluRepository();
      final c = ConversaController(repo, 'c1');
      await c.carregar();
      expect(c.destinoPedido, '/pedidos/ped1');
      await repo.mudarPerfil(PerfilUtilizador.profissional);
      expect(c.destinoPedido, '/trabalhos/ped1');
      c.dispose();
    });

    testWidgets('tocar no pedido abre o detalhe', (t) async {
      await montarEcra(
        t,
        const ConversaView(conversaId: 'c1'),
        comScaffold: false,
        destinos: ['/pedidos/:id'],
      );
      await t.tap(find.bySemanticsLabel(RegExp('^Ver o pedido')));
      await t.pumpAndSettle();
      expect(find.text('DESTINO /pedidos/ped1'), findsOneWidget);
    });

    testWidgets('o telefone do cliente explica que fala por aqui', (t) async {
      await montarEcra(
        t,
        const ConversaView(conversaId: 'c1'),
        comScaffold: false,
      );
      await t.tap(find.bySemanticsLabel(RegExp('^Ligar a')));
      await t.pump();
      expect(find.textContaining('o número não é partilhado'), findsOneWidget);
    });
  });

  test('comprovativo: texto para partilhar', () async {
    final repo = MockKisaluRepository();
    final c = (await repo.comprovativo('ped2'))!;
    final texto = c.paraPartilhar(
      kz: (v) => '$v Kz',
      formatarData: (_) => '19/10/2026',
    );
    expect(texto, startsWith('Comprovativo Kisalu Express ${c.referencia}'));
    expect(texto, contains('Valor: ${c.valor} Kz (${c.pagamento.rotulo})'));
    expect(texto, contains('Data: 19/10/2026'));
  });

  group('Registo profissional (12) · fotografia', () {
    test('a foto escolhida segue ao continuar', () async {
      final repo = MockKisaluRepository();
      final c = RegistoProfissionalController(repo);
      await c.carregar();
      c.escolherFoto(SeletorFotosSimulado.exemplo);
      expect(
        await c.continuar(
          nome: 'Joaquim Manuel',
          anos: '10',
          zona: 'Viana, Luanda',
        ),
        isTrue,
      );
      expect(repo.fotoPerfilMudada, isTrue);
      expect(c.fotoFalhou, isFalse);
      c.dispose();
    });

    testWidgets('"Adicionar fotografia" passa a "Mudar fotografia"', (t) async {
      await montarEcra(t, const RegistoProfissionalView(), comScaffold: false);
      await t.tap(find.text('Adicionar fotografia'));
      await t.pumpAndSettle();
      await t.tap(find.text('Tirar fotografia'));
      await t.pumpAndSettle();
      expect(find.text('Mudar fotografia'), findsOneWidget);
    });
  });

  group('Ajuda · as minhas reclamações', () {
    test('estados da API', () {
      expect(EstadoReclamacao.daApi('em_analise').rotulo, 'Em análise');
      expect(EstadoReclamacao.daApi('resolvida').rotulo, 'Resolvida');
      expect(EstadoReclamacao.daApi('x'), EstadoReclamacao.aberta);
    });

    test('REST: sem sessão não pede nada', () async {
      final servidor = ServidorFalso();
      final repo = servidor.repositorio();
      servidor.em('GET /reclamacoes', [
        {
          'id': 1,
          'pedido_id': 2,
          'titulo': 'Tomada sem luz',
          'descricao': 'Voltou a falhar.',
          'estado': 'em_analise',
          'resolucao': null,
          'criado_em': '2026-11-25T22:34:49.000Z',
        },
      ]);
      expect((await repo.minhasReclamacoes()).single.titulo, 'Tomada sem luz');
      await repo.terminarSessao();
      final antes = servidor.chamadas.length;
      expect(await repo.minhasReclamacoes(), isEmpty);
      expect(servidor.chamadas.length, antes);
    });

    testWidgets('aparecem na Ajuda depois de reportar', (t) async {
      final repo = MockKisaluRepository();
      await repo.reportarProblema('ped2', 'A tomada voltou a falhar ontem.');
      await montarEcra(t, const AjudaView(), repo: repo, comScaffold: false);
      expect(find.text('As suas reclamações'), findsOneWidget);
      expect(find.text('A tomada voltou a falhar ontem.'), findsOneWidget);
      expect(find.text('RECEBIDA'), findsOneWidget);
    });

    testWidgets('sem reclamações a Ajuda fica igual', (t) async {
      await montarEcra(t, const AjudaView(), comScaffold: false);
      expect(find.text('As suas reclamações'), findsNothing);
      expect(find.text('Perguntas frequentes'), findsOneWidget);
    });
  });

  test('avaliações por páginas (limit/offset)', () async {
    final servidor = ServidorFalso()..em('GET /profissionais/2/avaliacoes', []);
    await servidor.repositorio().avaliacoesProfissional('2', offset: 20);
    expect(servidor.ultimo.url.queryParameters, {
      'limit': '20',
      'offset': '20',
    });
  });

  test('histórico lê a página seguinte quando a primeira vem cheia', () async {
    final servidor = ServidorFalso();
    final cheia = [
      for (var i = 0; i < 100; i++)
        {
          'id': i + 1,
          'titulo': 'P$i',
          'categoria_chave': 'canalizador',
          'estado': 'concluido',
          'criado_em': '2026-10-01T10:00:00Z',
        },
    ];
    servidor.em('GET /pedidos', cheia);
    // A rota falsa devolve sempre o mesmo: pára no limite de segurança.
    final lista = await servidor.repositorio().historico();
    expect(servidor.chamadas.first, 'GET /api/pedidos?limit=100&offset=0');
    expect(servidor.chamadas[1], 'GET /api/pedidos?limit=100&offset=100');
    expect(lista.length, greaterThan(100));
  });

  test('Início do profissional: "Ver todos" mostra o resto', () {
    final c = InicioProfissionalController(
      MockKisaluRepository(),
      saudacaoPara: (_) => 'Boa tarde',
    );
    expect(c.verTodos, isFalse);
    c.mostrarTodos();
    expect(c.verTodos, isTrue);
    c.dispose();
  });
}
