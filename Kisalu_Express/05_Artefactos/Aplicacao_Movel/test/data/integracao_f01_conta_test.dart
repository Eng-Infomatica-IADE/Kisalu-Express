import 'package:flutter_test/flutter_test.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/rest_kisalu_repository.dart';
import 'package:kisalu_express/models/morada.dart';
import 'package:kisalu_express/models/nova_proposta.dart';
import 'package:kisalu_express/models/pedido_perto.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';

import '../helpers/servidor_falso.dart';

// Formas copiadas de respostas reais da kisalu-api (dados fictícios).

const _propostaJoaquim = {
  'id': 1,
  'proposta_id': 1,
  'pedido_id': 1,
  'estado': 'enviada',
  'valor_total': 12500,
  'componentes': {'mao_de_obra': 8000, 'material': 3500, 'deslocacao': 1000},
  'tempo_chegada_min': 40,
  'na_hora_pedida': false,
};

const _moradaCasa = {
  'id': 1,
  'rotulo': 'Casa',
  'endereco': 'Rua 21, Casa 14',
  'ponto_referencia': 'Perto da cantina do Sr. Zé',
  'bairro': 'Talatona',
  'municipio': 'Talatona',
  'provincia': 'Luanda',
  'latitude': -8.92,
  'longitude': 13.185,
  'predefinida': true,
};

const _nova = NovaProposta(
  pedidoId: '1',
  maoDeObra: 9000,
  material: 3500,
  deslocacao: 1000,
  chegada: ChegadaProposta.umaHora,
);

void main() {
  late ServidorFalso servidor;
  late RestKisaluRepository repo;

  setUp(() {
    servidor = ServidorFalso();
    repo = servidor.repositorio();
  });

  group('F-01k · corrigir ou retirar a proposta', () {
    test('o detalhe do pedido traz a proposta já enviada', () {
      final p = PedidoPerto.fromJson({
        'id': 1,
        'titulo': 'Fuga de água',
        'categoria_chave': 'canalizador',
        'zona': 'Talatona',
        'criado_em': '2026-11-25T22:37:49.000Z',
        'propostas': [_propostaJoaquim],
      });
      final ja = p.minhaProposta!;
      expect(ja.id, '1');
      expect(ja.valorFechado, 12500);
      expect(ja.chegada, ChegadaProposta.quarentaMinutos);
      expect(
        PedidoPerto.fromJson({
          'id': 1,
          'criado_em': '2026-11-25T22:37:49.000Z',
          'propostas': [
            {..._propostaJoaquim, 'estado': 'retirada'},
          ],
        }).minhaProposta,
        isNull,
      );
    });

    test('chegada da API → opção do ecrã', () {
      expect(ChegadaProposta.daApi(minutos: 60), ChegadaProposta.umaHora);
      expect(ChegadaProposta.daApi(minutos: 120), ChegadaProposta.duasHoras);
      expect(
        ChegadaProposta.daApi(naHoraPedida: true),
        ChegadaProposta.horaPedida,
      );
    });

    test('PATCH /propostas/:id e POST /propostas/:id/retirar', () async {
      servidor
        ..em('PATCH /propostas/1', _propostaJoaquim)
        ..em('POST /propostas/1/retirar', null);
      await repo.corrigirProposta('1', _nova);
      expect(servidor.corpo(), {
        'valor_mao_obra': 9000,
        'valor_material': 3500,
        'valor_deslocacao': 1000,
        'tempo_chegada_min': 60,
      });
      await repo.retirarProposta('1');
      expect(servidor.chamadas.last, 'POST /api/propostas/1/retirar');
    });

    test('dados fictícios: enviar, corrigir e retirar', () async {
      final mock = MockKisaluRepository();
      const pedido = 'pp1';
      expect((await mock.pedidoPerto(pedido))!.minhaProposta, isNull);
      await mock.enviarProposta(
        const NovaProposta(
          pedidoId: pedido,
          maoDeObra: 8000,
          material: 0,
          deslocacao: 1000,
          chegada: ChegadaProposta.quarentaMinutos,
        ),
      );
      final ja = (await mock.pedidoPerto(pedido))!.minhaProposta!;
      expect(ja.valorFechado, 9000);
      await mock.corrigirProposta(
        ja.id,
        const NovaProposta(
          pedidoId: pedido,
          maoDeObra: 7000,
          material: 0,
          deslocacao: 1000,
          chegada: ChegadaProposta.umaHora,
        ),
      );
      expect(
        (await mock.pedidoPerto(pedido))!.minhaProposta!.valorFechado,
        8000,
      );
      await mock.retirarProposta(ja.id);
      expect((await mock.pedidoPerto(pedido))!.minhaProposta, isNull);
    });
  });

  test('F-01l · abrir conversa antes de aceitar', () async {
    servidor.em('POST /pedidos/1/conversas', {
      'id': 7,
      'pedido_id': 1,
      'profissional_id': 2,
    }, status: 201);
    expect(await repo.abrirConversa('1', '2'), '7');
    expect(servidor.corpo(), {'profissional_id': 2});
  });

  test('F-01m · pesquisa de profissionais', () async {
    servidor.em('GET /profissionais', [
      {'id': 2, 'nome': 'Joaquim Manuel', 'categoria': 'Canalizador'},
    ]);
    final lista = await repo.pesquisarProfissionais(' cano ');
    expect(lista.single.nome, 'Joaquim Manuel');
    expect(servidor.ultimo.url.queryParameters, {
      'q': 'cano',
      'ordenar': 'avaliacao',
      'limit': '20',
    });
    final mock = MockKisaluRepository();
    expect(
      (await mock.pesquisarProfissionais('canaliz')).map((p) => p.id),
      contains('p1'),
    );
    expect(await mock.pesquisarProfissionais(''), isEmpty);
  });

  group('F-01o · conta', () {
    test('PATCH /eu com nome e email', () async {
      servidor.em('PATCH /eu', {
        'nome': 'Maria Kiala',
        'email': 'maria@exemplo.com',
      });
      final u = await repo.atualizarDados(
        nome: ' Maria Kiala ',
        email: 'maria@exemplo.com',
      );
      expect(servidor.corpo(), {
        'nome': 'Maria Kiala',
        'email': 'maria@exemplo.com',
      });
      expect(u.email, 'maria@exemplo.com');
    });

    test('email já usado chega como erro do campo', () async {
      servidor.em(
        'PATCH /eu',
        {'codigo': 'EMAIL_EM_USO'},
        status: 409,
        detail: 'Este email já está associado a outra conta.',
      );
      await expectLater(
        repo.atualizarDados(nome: 'Maria', email: 'x@y.com'),
        throwsA(
          isA<ConflitoException>().having(
            (e) => e.codigo,
            'codigo',
            'EMAIL_EM_USO',
          ),
        ),
      );
    });

    test('PUT /eu/foto em multipart', () async {
      servidor.em('PUT /eu/foto', {'foto_url': '/uploads/perfis/m.jpg'});
      await repo.mudarFotoPerfil(SeletorFotosSimulado.exemplo);
      expect(servidor.ultimo.method, 'PUT');
      expect(servidor.multipart(), contains('name="foto"'));
    });

    test('DELETE /eu termina a sessão', () async {
      servidor.em('DELETE /eu', null);
      expect(repo.temSessao, isTrue);
      await repo.apagarConta();
      expect(servidor.chamadas.last, 'DELETE /api/eu');
      expect(repo.temSessao, isFalse);
    });

    test('favoritos: lista com os nomes da API, PUT e DELETE', () async {
      servidor
        ..em('GET /favoritos', [
          {
            'id': 2,
            'nome': 'Joaquim Manuel',
            'foto_url': null,
            'verificado': true,
            'media_avaliacao': 4.8,
            'total_avaliacoes': 126,
            'total_servicos': 126,
            'categorias': 'Canalizador, Pedreiro',
          },
        ])
        ..em('PUT /favoritos/2', null)
        ..em('DELETE /favoritos/2', null);
      final p = (await repo.favoritos()).single;
      expect(p.categoria, 'Canalizador, Pedreiro');
      expect(p.rating, 4.8);
      expect(p.numAvaliacoes, 126);
      await repo.definirFavorito('2', favorito: true);
      expect(servidor.chamadas.last, 'PUT /api/favoritos/2');
      await repo.definirFavorito('2', favorito: false);
      expect(servidor.chamadas.last, 'DELETE /api/favoritos/2');
    });
  });

  group('F-01p · moradas', () {
    test('lê, cria, edita e apaga', () async {
      servidor
        ..em('GET /moradas', [_moradaCasa])
        ..em('POST /moradas', {..._moradaCasa, 'id': 3}, status: 201)
        ..em('PUT /moradas/1', _moradaCasa)
        ..em('DELETE /moradas/1', null);
      final casa = (await repo.moradas()).single;
      expect(casa.predefinida, isTrue);
      expect(casa.latitude, -8.92);
      expect(casa.resumo, 'Rua 21, Casa 14 · Talatona');

      const nova = Morada(
        rotulo: 'Mãe',
        endereco: 'Rua 5, Casa 2',
        pontoReferencia: '  ',
        municipio: 'Viana',
      );
      expect((await repo.guardarMorada(nova)).id, '3');
      expect(servidor.corpo(), {
        'rotulo': 'Mãe',
        'endereco': 'Rua 5, Casa 2',
        'municipio': 'Viana',
        'provincia': 'Luanda',
        'predefinida': false,
      });
      await repo.guardarMorada(casa);
      expect(servidor.chamadas.last, 'PUT /api/moradas/1');
      await repo.apagarMorada('1');
      expect(servidor.chamadas.last, 'DELETE /api/moradas/1');
    });

    test('latitude em texto (DECIMAL do MySQL)', () {
      expect(
        Morada.fromJson({..._moradaCasa, 'latitude': '-8.9'}).latitude,
        -8.9,
      );
    });

    test('dados fictícios: a nova predefinida tira a anterior', () async {
      final mock = MockKisaluRepository();
      expect((await mock.utilizador()).moradasGuardadas, 2);
      await mock.guardarMorada(
        const Morada(
          rotulo: 'Mãe',
          endereco: 'Rua 5',
          municipio: 'Viana',
          predefinida: true,
        ),
      );
      final lista = await mock.moradas();
      expect(lista.first.rotulo, 'Mãe');
      expect(lista.where((m) => m.predefinida), hasLength(1));
      expect((await mock.utilizador()).moradasGuardadas, 3);
    });
  });
}
