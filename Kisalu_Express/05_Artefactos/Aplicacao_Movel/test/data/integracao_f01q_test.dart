import 'package:flutter_test/flutter_test.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/rest_kisalu_repository.dart';
import 'package:kisalu_express/models/comprovativo.dart';
import 'package:kisalu_express/models/horario_dia.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';

import '../helpers/servidor_falso.dart';

// F-01q: QR pela câmara, GPS no mapa, galeria e horário do profissional.
// Formas copiadas da kisalu-api (dados fictícios).

const _comprovativo = {
  'numero_comprovativo': 'KX-2026-000009',
  'pedido_id': 7,
  'titulo': 'Fuga de água na cozinha',
  'cliente': 'Maria Kiala',
  'profissional': 'Joaquim Manuel',
  'valor_kz': 12500,
  'metodo_pagamento': 'multicaixa_express',
  'metodo_confirmacao': 'qr',
  'confirmado_em': '2026-11-06T17:02:11Z',
};

const _perfilJoaquim = {
  'id': 2,
  'nome': 'Joaquim Manuel',
  'trabalhos_feitos': [
    {'id': 11, 'url': '/uploads/trabalhos/a.jpg', 'legenda': 'Esquentador'},
    {'id': 12, 'url': '/uploads/trabalhos/b.jpg', 'legenda': null},
  ],
  'disponibilidade': [
    {'dia_semana': 1, 'hora_inicio': '08:00', 'hora_fim': '18:00'},
    {'dia_semana': 6, 'hora_inicio': '09:00:00', 'hora_fim': '13:00:00'},
  ],
};

void main() {
  late ServidorFalso servidor;
  late RestKisaluRepository repo;

  setUp(() {
    servidor = ServidorFalso();
    repo = servidor.repositorio();
  });

  group('REST · F-01q', () {
    test(
      'confirmarServicoComQr envia token_qr e o meio de pagamento',
      () async {
        servidor.em('POST /pedidos/confirmar', _comprovativo);
        final s = await repo.confirmarServicoComQr(
          ' kx_qr_abc123 ',
          meio: MeioPagamento.multicaixaExpress,
        );
        expect(servidor.corpo(), {
          'token_qr': 'kx_qr_abc123',
          'metodo_pagamento': 'multicaixa_express',
        });
        expect(s.pedidoId, '7');
      },
    );

    test('QR expirado chega como ValidacaoException com a mensagem', () async {
      servidor.em(
        'POST /pedidos/confirmar',
        {'codigo': 'VALIDACAO'},
        status: 400,
        detail: 'O QR expirou. Peça ao cliente que o abra de novo.',
      );
      await expectLater(
        repo.confirmarServicoComQr('kx_qr_velho'),
        throwsA(
          isA<ValidacaoException>().having(
            (e) => e.mensagem,
            'mensagem',
            contains('expirou'),
          ),
        ),
      );
    });

    test('pinsMapaEm manda lat e lng', () async {
      servidor.em('GET /profissionais/mapa', const []);
      await repo.pinsMapaEm(-8.91870, 13.18500);
      expect(servidor.ultimo.url.queryParameters, {
        'raio_km': '5',
        'lat': '-8.918700',
        'lng': '13.185000',
      });
    });

    test('minhaGaleria lê os trabalhos do perfil público do próprio', () async {
      servidor
        ..em('GET /eu', {'id': 2, 'nome': 'Joaquim Manuel'})
        ..em('GET /profissionais/2', _perfilJoaquim);
      final fotos = await repo.minhaGaleria();
      expect(fotos.map((f) => f.id), ['11', '12']);
      expect(fotos.first.legenda, 'Esquentador');
      expect(fotos.last.legenda, '');
      expect(fotos.first.fotoUrl, endsWith('/uploads/trabalhos/a.jpg'));
    });

    test('adicionarFotosGaleria envia multipart "fotos" e a legenda', () async {
      servidor.em('POST /profissionais/eu/trabalhos', const [], status: 201);
      await repo.adicionarFotosGaleria([
        SeletorFotosSimulado.exemplo,
      ], legenda: ' Esquentador novo ');
      final corpo = servidor.multipart();
      expect(corpo, contains('name="fotos"'));
      expect(corpo, contains('name="legenda"'));
      expect(corpo, contains('Esquentador novo'));
    });

    test('adicionarFotosGaleria sem fotos não chama a API', () async {
      await expectLater(
        repo.adicionarFotosGaleria(const []),
        throwsA(isA<ValidacaoException>()),
      );
      expect(servidor.pedidos, isEmpty);
    });

    test('removerFotoGaleria faz DELETE', () async {
      servidor.em('DELETE /profissionais/eu/trabalhos/11', null);
      await repo.removerFotoGaleria('11');
      expect(servidor.ultimo.method, 'DELETE');
    });

    test('meuHorario lê a disponibilidade e corta os segundos', () async {
      servidor
        ..em('GET /eu', {'id': 2})
        ..em('GET /profissionais/2', _perfilJoaquim);
      final h = await repo.meuHorario();
      expect(h, const [
        HorarioDia(diaSemana: 1, horaInicio: '08:00', horaFim: '18:00'),
        HorarioDia(diaSemana: 6, horaInicio: '09:00', horaFim: '13:00'),
      ]);
      expect(h.last.nomeDia, 'Sábado');
    });

    test('guardarHorario faz PUT com a lista de horários', () async {
      servidor.em('PUT /profissionais/eu/disponibilidade', {'horarios': []});
      await repo.guardarHorario(const [
        HorarioDia(diaSemana: 2, horaInicio: '07:30', horaFim: '16:00'),
      ]);
      expect(servidor.corpo(), {
        'horarios': [
          {'dia_semana': 2, 'hora_inicio': '07:30', 'hora_fim': '16:00'},
        ],
      });
    });
  });

  group('Mock · F-01q', () {
    test('QR kx_qr_ confirma; outro texto é recusado', () async {
      final mock = MockKisaluRepository();
      await expectLater(
        mock.confirmarServicoComQr('https://exemplo.com'),
        throwsA(isA<ValidacaoException>()),
      );
      final s = await mock.confirmarServicoComQr('kx_qr_demo');
      expect(s.pedidoId, isNotEmpty);
    });

    test('galeria: juntar e apagar', () async {
      final mock = MockKisaluRepository();
      final antes = (await mock.minhaGaleria()).length;
      await mock.adicionarFotosGaleria([
        SeletorFotosSimulado.exemplo,
      ], legenda: 'Muro novo');
      final depois = await mock.minhaGaleria();
      expect(depois.length, antes + 1);
      expect(depois.first.legenda, 'Muro novo');
      await mock.removerFotoGaleria(depois.first.id);
      expect((await mock.minhaGaleria()).length, antes);
      await expectLater(
        mock.removerFotoGaleria('nao-existe'),
        throwsA(isA<NaoEncontradoException>()),
      );
    });

    test('horário: guarda e recusa fim antes do início', () async {
      final mock = MockKisaluRepository();
      expect(await mock.meuHorario(), hasLength(6));
      await mock.guardarHorario(const [
        HorarioDia(diaSemana: 7, horaInicio: '10:00', horaFim: '12:00'),
      ]);
      expect(mock.horarioGuardado.single.diaSemana, 7);
      await expectLater(
        mock.guardarHorario(const [
          HorarioDia(diaSemana: 1, horaInicio: '18:00', horaFim: '08:00'),
        ]),
        throwsA(isA<ValidacaoException>()),
      );
    });
  });
}
