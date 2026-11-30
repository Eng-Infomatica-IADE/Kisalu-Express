import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/confirmacao_profissional/controllers/ler_qr_controller.dart';
import 'package:kisalu_express/features/conta/views/moradas_view.dart';
import 'package:kisalu_express/features/mapa/controllers/mapa_controller.dart';
import 'package:kisalu_express/features/mapa/views/mapa_view.dart';
import 'package:kisalu_express/models/comprovativo.dart';
import 'package:kisalu_express/models/pin_mapa.dart';
import 'package:kisalu_express/models/servico_confirmado.dart';
import 'package:kisalu_express/services/localizador.dart';
import 'package:provider/provider.dart';

import '../helpers/ecra_apoio.dart';

/// Regista as coordenadas pedidas ao mapa.
class _MapaEspiao extends MockKisaluRepository {
  (double, double)? pedidas;

  @override
  Future<List<PinMapa>> pinsMapaEm(double latitude, double longitude) {
    pedidas = (latitude, longitude);
    return super.pinsMapaEm(latitude, longitude);
  }
}

/// Regista o QR e o meio de pagamento recebidos.
class _QrEspiao extends MockKisaluRepository {
  String? token;
  MeioPagamento? meio;

  @override
  Future<ServicoConfirmado> confirmarServicoComQr(
    String tokenQr, {
    MeioPagamento meio = MeioPagamento.dinheiro,
  }) {
    token = tokenQr;
    this.meio = meio;
    return super.confirmarServicoComQr(tokenQr, meio: meio);
  }
}

/// Monta um ecrã com um [Localizador] à escolha.
Future<void> _montarComGps(
  WidgetTester t,
  Widget ecra,
  Localizador localizador, {
  KisaluRepository? repo,
}) => montarEcra(
  t,
  Provider<Localizador?>.value(value: localizador, child: ecra),
  repo: repo,
  comScaffold: false,
  destinos: ['/inicio', '/profissional/:id'],
);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('Ecrã 16 · QR pela câmara', () {
    test('confirmarComQr passa o texto do QR e o meio escolhido', () async {
      final repo = _QrEspiao();
      final c = LerQrController(repo)
        ..escolherMeio(MeioPagamento.transferencia);
      final id = await c.confirmarComQr('kx_qr_123');
      expect(id, isNotNull);
      expect(repo.token, 'kx_qr_123');
      expect(repo.meio, MeioPagamento.transferencia);
      expect(c.erro, isNull);
    });

    test('QR que não é da Kisalu mostra o erro e fica no ecrã', () async {
      final c = LerQrController(MockKisaluRepository());
      expect(await c.confirmarComQr('https://exemplo.com'), isNull);
      expect(c.erro, contains('não é de um serviço Kisalu'));
      expect(c.aConfirmar, isFalse);
    });

    test('texto vazio não faz nada', () async {
      final repo = _QrEspiao();
      final c = LerQrController(repo);
      expect(await c.confirmarComQr('  '), isNull);
      expect(repo.token, isNull);
    });
  });

  group('Ecrã 22 · Centrar no meu local', () {
    test('centrar pede os pins à volta da posição', () async {
      final repo = _MapaEspiao();
      final c = MapaController(repo);
      await c.carregar();
      expect(await c.centrar(-8.9, 13.2), isNull);
      expect(repo.pedidas, (-8.9, 13.2));
      expect(c.centradoNoGps, isTrue);
      expect(c.selecionado, isNotNull);
    });

    testWidgets('o botão usa o GPS e avisa', (t) async {
      final repo = _MapaEspiao();
      await _montarComGps(
        t,
        const MapaView(),
        const LocalizadorSimulado(),
        repo: repo,
      );
      await t.tap(find.bySemanticsLabel('Centrar no meu local'));
      await t.pumpAndSettle();
      expect(repo.pedidas, (
        LocalizadorSimulado.talatona.latitude,
        LocalizadorSimulado.talatona.longitude,
      ));
      expect(find.text('Mapa centrado no seu local.'), findsOneWidget);
    });

    testWidgets('GPS desligado mostra a mensagem', (t) async {
      final repo = _MapaEspiao();
      await _montarComGps(
        t,
        const MapaView(),
        const LocalizadorSimulado(falhar: true),
        repo: repo,
      );
      repo.pedidas = null; // o mapa já pediu os pins à volta da morada
      await t.tap(find.bySemanticsLabel('Centrar no meu local'));
      await t.pumpAndSettle();
      expect(repo.pedidas, isNull);
      expect(
        find.textContaining('localização do telemóvel está desligada'),
        findsOneWidget,
      );
    });
  });

  group('Moradas · Usar a minha localização', () {
    testWidgets('guarda a posição GPS na morada nova', (t) async {
      final repo = MockKisaluRepository();
      await _montarComGps(
        t,
        const MoradasView(),
        const LocalizadorSimulado(),
        repo: repo,
      );
      await t.tap(find.text('Adicionar morada'));
      await t.pumpAndSettle();
      final botao = find.text('Usar a minha localização');
      await t.ensureVisible(botao);
      await t.tap(botao);
      await t.pumpAndSettle();
      expect(
        find.text('Localização GPS guardada (-8.91870, 13.18500).'),
        findsOneWidget,
      );
      expect(find.text('Atualizar a localização'), findsOneWidget);

      await t.enterText(find.byType(TextField).at(1), 'Rua 5, Casa 2');
      await t.enterText(find.byType(TextField).at(4), 'Talatona');
      final guardar = find.text('Guardar morada');
      await t.ensureVisible(guardar);
      await t.tap(guardar);
      await t.pumpAndSettle();
      final nova = (await repo.moradas()).firstWhere(
        (m) => m.endereco == 'Rua 5, Casa 2',
      );
      expect(nova.latitude, LocalizadorSimulado.talatona.latitude);
      expect(nova.longitude, LocalizadorSimulado.talatona.longitude);
    });

    testWidgets('GPS desligado mostra o aviso', (t) async {
      await _montarComGps(
        t,
        const MoradasView(),
        const LocalizadorSimulado(falhar: true),
      );
      await t.tap(find.text('Adicionar morada'));
      await t.pumpAndSettle();
      final botao = find.text('Usar a minha localização');
      await t.ensureVisible(botao);
      await t.tap(botao);
      await t.pumpAndSettle();
      expect(
        find.textContaining(
          'localização do telemóvel está desligada',
          findRichText: true,
        ),
        findsOneWidget,
      );
    });
  });
}
