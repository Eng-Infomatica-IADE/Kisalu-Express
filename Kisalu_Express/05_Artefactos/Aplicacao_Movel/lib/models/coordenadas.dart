/// Ponto GPS (graus decimais).
class Coordenadas {
  const Coordenadas(this.latitude, this.longitude);

  final double latitude;
  final double longitude;

  /// Talatona (Luanda): o mesmo ponto que a API usa quando a pessoa não tem
  /// morada com GPS (`PONTO_PREDEFINIDO` em kisalu-api/src/utils/geo.ts).
  static const predefinido = Coordenadas(-8.92, 13.185);

  @override
  bool operator ==(Object other) =>
      other is Coordenadas &&
      other.latitude == latitude &&
      other.longitude == longitude;

  @override
  int get hashCode => Object.hash(latitude, longitude);
}
