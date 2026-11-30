import 'package:flutter/widgets.dart';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';

/// Ponto GPS (graus decimais).
class Coordenadas {
  const Coordenadas(this.latitude, this.longitude);

  final double latitude;
  final double longitude;
}

/// Falha ao obter a localização, com a mensagem pronta a mostrar.
class LocalizacaoIndisponivel implements Exception {
  const LocalizacaoIndisponivel(this.mensagem);

  final String mensagem;

  @override
  String toString() => mensagem;
}

/// Dá a posição atual do aparelho. As views pedem-na e passam-na ao
/// controller; os testes e os dados fictícios usam o [LocalizadorSimulado].
abstract class Localizador {
  /// Lança [LocalizacaoIndisponivel] se o GPS está desligado ou a pessoa
  /// não deu autorização.
  Future<Coordenadas> posicaoAtual();

  /// O localizador dado pela app (`Provider<Localizador>`); sem ele, o
  /// simulado.
  static Localizador de(BuildContext context) =>
      Provider.of<Localizador?>(context, listen: false) ??
      const LocalizadorSimulado();
}

/// GPS real (`geolocator`). Só pede autorização quando a pessoa toca em
/// "Usar a minha localização" ou "Centrar no meu local".
class LocalizadorDoAparelho implements Localizador {
  const LocalizadorDoAparelho();

  @override
  Future<Coordenadas> posicaoAtual() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const LocalizacaoIndisponivel(
        'A localização do telemóvel está desligada. Ligue-a e tente de novo.',
      );
    }
    var permissao = await Geolocator.checkPermission();
    if (permissao == LocationPermission.denied) {
      permissao = await Geolocator.requestPermission();
    }
    if (permissao == LocationPermission.denied) {
      throw const LocalizacaoIndisponivel(
        'Sem autorização para usar a localização.',
      );
    }
    if (permissao == LocationPermission.deniedForever) {
      throw const LocalizacaoIndisponivel(
        'A localização está bloqueada para a Kisalu. Autorize-a nas '
        'definições do telemóvel.',
      );
    }
    try {
      final p = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 20),
        ),
      );
      return Coordenadas(p.latitude, p.longitude);
    } on Exception {
      throw const LocalizacaoIndisponivel(
        'Não conseguimos saber onde está. Tente num sítio aberto.',
      );
    }
  }
}

/// Devolve sempre Talatona (Luanda): demonstração e testes.
class LocalizadorSimulado implements Localizador {
  const LocalizadorSimulado({this.falhar = false});

  /// true → comporta-se como se a localização estivesse desligada.
  final bool falhar;

  static const talatona = Coordenadas(-8.9187, 13.1850);

  @override
  Future<Coordenadas> posicaoAtual() async {
    if (falhar) {
      throw const LocalizacaoIndisponivel(
        'A localização do telemóvel está desligada. Ligue-a e tente de novo.',
      );
    }
    return talatona;
  }
}
