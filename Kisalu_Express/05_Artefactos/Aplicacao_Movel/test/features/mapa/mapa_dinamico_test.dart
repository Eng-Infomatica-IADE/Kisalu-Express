import 'package:flutter_test/flutter_test.dart';
import 'package:kisalu_express/data/mock/mock_profissionais.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/mapa/controllers/mapa_controller.dart';
import 'package:kisalu_express/models/coordenadas.dart';
import 'package:kisalu_express/models/morada.dart';
import 'package:kisalu_express/models/pin_mapa.dart';

/// Moradas à escolha e registo do centro pedido ao mapa.
class _Repo extends MockKisaluRepository {
  _Repo(this._lista, {this.falharMoradas = false});

  final List<Morada> _lista;
  final bool falharMoradas;
  (double, double)? centroPedido;

  @override
  Future<List<Morada>> moradas() async {
    if (falharMoradas) throw const SemRedeException();
    return _lista;
  }

  @override
  Future<List<PinMapa>> pinsMapaEm(double latitude, double longitude) {
    centroPedido = (latitude, longitude);
    return super.pinsMapaEm(latitude, longitude);
  }
}

Morada _morada(String rotulo, {double? lat, double? lng, bool pre = false}) =>
    Morada(
      rotulo: rotulo,
      endereco: 'Rua 1',
      municipio: 'Talatona',
      latitude: lat,
      longitude: lng,
      predefinida: pre,
    );

void main() {
  group('PinMapa.posicao (inverso de pontoNoMapa da API)', () {
    const centro = Coordenadas(-8.92, 13.185);

    test('o centro do quadrado é o próprio centro', () {
      const pin = PinMapa(
        profissional: MockProfissionais.joaquim,
        x: .5,
        y: .5,
      );
      final p = pin.posicao(centro, 5);
      expect(p.latitude, closeTo(-8.92, 1e-9));
      expect(p.longitude, closeTo(13.185, 1e-9));
    });

    test('canto superior direito fica 5 km a norte e 5 km a leste', () {
      const pin = PinMapa(profissional: MockProfissionais.joaquim, x: 1, y: 0);
      final p = pin.posicao(centro, 5);
      // 5 km / 110,57 km por grau de latitude
      expect(p.latitude, closeTo(-8.92 + 5 / 110.57, 1e-9));
      expect(p.longitude, greaterThan(13.185));
      expect(p.longitude - 13.185, closeTo(0.0454, 1e-3));
    });

    test('ida e volta com a fórmula da API dá o mesmo x e y', () {
      const pin = PinMapa(
        profissional: MockProfissionais.joaquim,
        x: .345,
        y: .35,
      );
      final p = pin.posicao(centro, 5);
      // Fórmula de pontoNoMapa (kisalu-api/src/utils/geo.ts)
      final dx =
          (p.longitude - centro.longitude) * 111.32 * 0.98790; // cos(-8,92°)
      final dy = (p.latitude - centro.latitude) * 110.57;
      expect(.5 + dx / 10, closeTo(.345, 1e-3));
      expect(.5 - dy / 10, closeTo(.35, 1e-9));
    });
  });

  group('MapaController · centro do mapa', () {
    test('abre na morada predefinida com GPS', () async {
      final repo = _Repo([
        _morada('Trabalho', lat: -8.9, lng: 13.2),
        _morada('Casa', lat: -8.95, lng: 13.17, pre: true),
      ]);
      final c = MapaController(repo);
      await c.carregar();
      expect(c.centro, const Coordenadas(-8.95, 13.17));
      expect(repo.centroPedido, (-8.95, 13.17));
    });

    test('sem moradas com GPS usa Talatona, como a API', () async {
      final repo = _Repo([_morada('Casa', pre: true)]);
      final c = MapaController(repo);
      await c.carregar();
      expect(c.centro, Coordenadas.predefinido);
    });

    test('se as moradas falharem, o mapa abre na mesma', () async {
      final repo = _Repo(const [], falharMoradas: true);
      final c = MapaController(repo);
      await c.carregar();
      expect(c.centro, Coordenadas.predefinido);
      expect(c.selecionado, isNotNull);
    });

    test('depois de centrar no GPS, recarregar mantém esse centro', () async {
      final repo = _Repo([_morada('Casa', lat: -8.95, lng: 13.17, pre: true)]);
      final c = MapaController(repo);
      await c.carregar();
      await c.centrar(-8.8, 13.3);
      await c.carregar();
      expect(c.centro, const Coordenadas(-8.8, 13.3));
      expect(c.posicao(c.selecionado!).latitude, isNot(-8.8));
    });
  });
}
