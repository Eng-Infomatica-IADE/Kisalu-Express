import 'package:flutter_test/flutter_test.dart';
import 'package:kisalu_express/core/router/app_routes.dart';
import 'package:kisalu_express/core/state/estado_ui.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/notificacoes/controllers/notificacoes_controller.dart';
import 'package:kisalu_express/features/pedidos/controllers/pedido_detalhe_controller.dart';
import 'package:kisalu_express/features/trabalho/controllers/trabalho_detalhe_controller.dart';
import 'package:kisalu_express/models/alteracao_preco.dart';
import 'package:kisalu_express/models/comprovativo.dart';
import 'package:kisalu_express/models/json_leitura.dart';
import 'package:kisalu_express/models/notificacao.dart';
import 'package:kisalu_express/models/pedido.dart';
import 'package:kisalu_express/models/profissional.dart';
import 'package:kisalu_express/models/utilizador.dart';

import '../helpers/servidor_falso.dart';

// Formas copiadas de respostas reais da kisalu-api (dados fictícios).

const _joaquim = {
  'id': 2,
  'nome': 'Joaquim Manuel',
  'foto_url': '/uploads/perfis/joaquim.jpg',
  'categoria': 'Canalizador',
  'categoria_chave': 'canalizador',
  'zona': 'Talatona, Luanda',
  'distancia_km': 1.2,
  'rating': 4.8,
  'num_avaliacoes': 126,
  'servicos_confirmados': 126,
  'anos_experiencia': 6,
  'verificado': true,
  'mao_de_obra_desde': 8000,
};

Map<String, dynamic> _pedidoAceite({List<Map<String, dynamic>>? alteracoes}) =>
    {
      'id': 1,
      'titulo': 'Fuga de água na cozinha',
      'descricao': 'Cano a pingar.',
      'categoria_chave': 'canalizador',
      'estado': 'a_caminho',
      'criado_em': '2026-11-25T22:37:49.000Z',
      'data_pretendida': null,
      'zona': 'Talatona',
      'num_fotos': 0,
      'profissional': _joaquim,
      'valor_acordado': 12500,
      'proposta_aceite_id': 1,
      'avaliado': false,
      'pode_reclamar': true,
      'propostas': <Object>[],
      'acordo': {
        'proposta_id': 1,
        'valor_acordado': 12500,
        'aceite_em': '2026-11-25T22:40:00.000Z',
        'alteracoes_preco': alteracoes ?? <Object>[],
      },
    };

const _altPendente = {
  'id': 4,
  'valor_anterior': 12500,
  'valor_novo': 15000,
  'motivo': 'Foi preciso trocar o sifão inteiro.',
  'estado': 'pendente',
  'pedida_em': '2026-11-25T23:00:00.000Z',
  'respondida_em': null,
};

void main() {
  late ServidorFalso servidor;
  late KisaluRepository repo;

  setUp(() {
    servidor = ServidorFalso();
    repo = servidor.repositorio();
  });

  group('F-01e · fotos com a origem do servidor', () {
    test('caminho relativo ganha a origem; URL completo fica igual', () {
      expect(
        JsonLeitura.fotoUrl('/uploads/perfis/x.jpg'),
        'http://api.teste/uploads/perfis/x.jpg',
      );
      expect(JsonLeitura.fotoUrl('https://cdn/x.jpg'), 'https://cdn/x.jpg');
      expect(JsonLeitura.fotoUrl(null), isNull);
      expect(JsonLeitura.fotoUrl(''), isNull);
    });

    test('Profissional e Utilizador leem foto_url', () {
      expect(
        Profissional.fromJson(_joaquim).fotoUrl,
        'http://api.teste/uploads/perfis/joaquim.jpg',
      );
      final u = Utilizador.fromJson({
        'nome': 'Maria Kiala',
        'foto_url': '/uploads/perfis/maria.jpg',
        'email': 'maria@exemplo.com',
      });
      expect(u.fotoUrl, 'http://api.teste/uploads/perfis/maria.jpg');
      expect(u.email, 'maria@exemplo.com');
    });
  });

  group('F-01f · erros campo a campo', () {
    test('DADOS_INVALIDOS traz as mensagens por campo', () async {
      servidor.em(
        'PUT /profissionais/eu',
        {
          'codigo': 'DADOS_INVALIDOS',
          'detalhes': [
            {'campo': 'zona', 'mensagem': 'Diga-nos a zona.'},
            {'campo': 'categorias.0', 'mensagem': 'Serviço desconhecido.'},
            {'campo': 'zona', 'mensagem': 'Repetida (ignora-se).'},
          ],
        },
        status: 400,
        detail: 'Diga-nos a zona.',
      );
      await expectLater(
        repo.definirDisponibilidade(true),
        throwsA(
          isA<ValidacaoException>()
              .having((e) => e.codigo, 'codigo', 'DADOS_INVALIDOS')
              .having((e) => e.campos, 'campos', {
                'zona': 'Diga-nos a zona.',
                'categorias': 'Serviço desconhecido.',
              }),
        ),
      );
    });
  });

  group('F-01j · 409 avisa os ecrãs para relerem', () {
    test('ConflitoException e aviso em alteracoes', () async {
      var avisos = 0;
      repo.alteracoes.addListener(() => avisos++);
      servidor.em(
        'POST /pedidos/1/cancelar',
        {'codigo': 'CONFLITO'},
        status: 409,
        detail: 'Este pedido já não pode ser cancelado.',
      );
      await expectLater(
        repo.cancelarPedido('1'),
        throwsA(
          isA<ConflitoException>().having(
            (e) => e.mensagem,
            'mensagem',
            'Este pedido já não pode ser cancelado.',
          ),
        ),
      );
      expect(avisos, 1);
    });
  });

  group('F-01g · alteração de preço', () {
    test('lê acordo.alteracoes_preco e a pendente', () {
      final p = Pedido.fromJson(_pedidoAceite(alteracoes: [_altPendente]));
      final alt = p.alteracaoPendente!;
      expect(alt.id, '4');
      expect(alt.valorAnterior, 12500);
      expect(alt.valorNovo, 15000);
      expect(alt.motivo, 'Foi preciso trocar o sifão inteiro.');
      expect(
        Pedido.fromJson(
          _pedidoAceite(
            alteracoes: [
              {..._altPendente, 'estado': 'aprovada'},
            ],
          ),
        ).alteracaoPendente,
        isNull,
      );
    });

    test('profissional pede, cliente responde (REST)', () async {
      servidor
        ..em('POST /pedidos/1/alteracoes-preco', {'id': 4}, status: 201)
        ..em('POST /alteracoes-preco/4/responder', {'id': 4});
      await repo.pedirAlteracaoPreco('1', 15000, 'Trocar o sifão.');
      expect(servidor.corpo(), {
        'valor_novo': 15000,
        'motivo': 'Trocar o sifão.',
      });
      await repo.responderAlteracaoPreco('1', '4', aprovar: true);
      expect(servidor.ultimo.url.path, '/api/alteracoes-preco/4/responder');
      expect(servidor.corpo(), {'aprovar': true});
    });

    test('fluxo completo com os dados fictícios', () async {
      final mock = MockKisaluRepository();
      // tp1: trabalho aceite do profissional nos dados fictícios.
      final id = (await mock.trabalhoPorConfirmar())!.pedidoId;
      final trabalho = TrabalhoDetalheController(mock, id);
      await trabalho.carregar();
      expect(trabalho.podePedirOutroPreco, isTrue);
      final valor = trabalho.valorCombinado!;
      expect(await trabalho.pedirOutroPreco(valor, 'Igual.'), isNotNull);
      expect(
        await trabalho.pedirOutroPreco(valor + 2500, 'Peça extra.'),
        isNull,
      );
      expect(trabalho.podePedirOutroPreco, isFalse);

      final cliente = PedidoDetalheController(mock, id);
      await cliente.carregar();
      final p = (cliente.estado as Sucesso<Pedido>).dados;
      expect(p.alteracaoPendente!.valorNovo, valor + 2500);
      expect(await cliente.responderAlteracao(aprovar: true), isNull);
      final depois = (cliente.estado as Sucesso<Pedido>).dados;
      expect(depois.alteracaoPendente, isNull);
      expect(depois.valor, valor + 2500);
      expect(
        depois.alteracoesPreco.single.estado,
        EstadoAlteracaoPreco.aprovada,
      );
      trabalho.dispose();
      cliente.dispose();
    });

    test('com alteração pendente não se confirma o serviço', () async {
      final mock = MockKisaluRepository();
      final id = (await mock.trabalhoPorConfirmar())!.pedidoId;
      final antes = await mock.pedido(id);
      await mock.pedirAlteracaoPreco(id, (antes?.valor ?? 0) + 1000, 'Peça.');
      await expectLater(
        mock.confirmarServicoComCodigo('482173'),
        throwsA(isA<ConflitoException>()),
      );
    });
  });

  group('F-01h · notificações', () {
    Notificacao n(String? acao, {String? tipo, String? pedido = '7'}) =>
        Notificacao(
          id: '1',
          titulo: 't',
          corpo: 'c',
          criadaEm: DateTime(2026),
          pedidoId: pedido,
          acao: acao,
          tipo: tipo,
        );

    test('destino de cada acao para o cliente', () {
      const cli = PerfilUtilizador.cliente;
      expect(
        NotificacoesController.destino(n('ver_propostas'), cli),
        AppRoutes.pedido('7'),
      );
      expect(
        NotificacoesController.destino(n('ver_qr'), cli),
        AppRoutes.qrDoPedido('7'),
      );
      expect(
        NotificacoesController.destino(n('ver_alteracao'), cli),
        AppRoutes.pedido('7'),
      );
      expect(
        NotificacoesController.destino(n(null), cli),
        AppRoutes.pedido('7'),
      );
      expect(
        NotificacoesController.destino(n(null, pedido: null), cli),
        isNull,
      );
    });

    test('destino para o profissional', () {
      const pro = PerfilUtilizador.profissional;
      expect(
        NotificacoesController.destino(n(null, tipo: 'novo_pedido'), pro),
        AppRoutes.enviarProposta('7'),
      );
      expect(
        NotificacoesController.destino(n(null, tipo: 'proposta_aceite'), pro),
        AppRoutes.trabalho('7'),
      );
    });

    test('tocar marca só essa como lida (REST)', () async {
      servidor
        ..em('GET /notificacoes', {
          'nao_lidas': 1,
          'notificacoes': [
            {
              'id': 9,
              'tipo': 'nova_proposta',
              'titulo': 'Recebeu 3 propostas',
              'corpo': 'Compare.',
              'pedido_id': 1,
              'acao': 'ver_propostas',
              'lida': false,
              'criado_em': '2026-11-25T22:41:49.000Z',
            },
          ],
        })
        ..em('POST /notificacoes/9/lida', null);
      final c = NotificacoesController(repo);
      await c.carregar();
      final lista = (c.estado as Sucesso<List<Notificacao>>).dados;
      expect(lista.single.acao, 'ver_propostas');
      expect(c.abrir(lista.single), AppRoutes.pedido('1'));
      await Future<void>.delayed(Duration.zero);
      expect(servidor.chamadas, contains('POST /api/notificacoes/9/lida'));
      expect(c.temPorLer, isFalse);
      c.dispose();
    });
  });

  group('F-01n · meio de pagamento', () {
    test('vai no corpo de POST /pedidos/confirmar', () async {
      servidor.em('POST /pedidos/confirmar', {
        'numero_comprovativo': 'KX-2026-000001',
        'pedido_id': 1,
        'titulo': 'Fuga de água',
        'cliente_curto': 'Maria K.',
        'profissional': _joaquim,
        'valor_kz': 12500,
        'metodo_pagamento': 'multicaixa_express',
        'confirmado_em': '2026-11-25T23:10:00.000Z',
      });
      await repo.confirmarServicoComCodigo(
        '482 173',
        meio: MeioPagamento.multicaixaExpress,
      );
      expect(servidor.corpo(), {
        'codigo': '482173',
        'metodo_pagamento': 'multicaixa_express',
      });
    });
  });
}
