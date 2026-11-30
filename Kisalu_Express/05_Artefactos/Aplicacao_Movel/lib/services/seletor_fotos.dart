import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../models/foto_escolhida.dart';

/// De onde vem a fotografia.
enum OrigemFoto { camara, galeria }

/// Escolhe uma fotografia no aparelho. As views pedem-na e passam o
/// resultado ao controller; os testes e os dados fictícios usam o
/// [SeletorFotosSimulado] (sem câmara nem plugin).
abstract class SeletorFotos {
  /// null se a pessoa cancelou. [frontal] prefere a câmara da frente (rosto).
  Future<FotoEscolhida?> escolher(OrigemFoto origem, {bool frontal = false});

  /// O seletor dado pela app (`Provider<SeletorFotos>`); sem ele, o simulado.
  static SeletorFotos de(BuildContext context) =>
      Provider.of<SeletorFotos?>(context, listen: false) ??
      const SeletorFotosSimulado();
}

/// Câmara e galeria reais (`image_picker`; na web abre o seletor de
/// ficheiros). Reduz a foto a 1280 px e JPEG 80 % para poupar dados (RM03):
/// a API redimensiona para o mesmo tamanho.
class SeletorFotosDoAparelho implements SeletorFotos {
  SeletorFotosDoAparelho([ImagePicker? picker])
    : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  static const larguraMaxima = 1280.0;
  static const qualidade = 80;

  @override
  Future<FotoEscolhida?> escolher(
    OrigemFoto origem, {
    bool frontal = false,
  }) async {
    final ficheiro = await _picker.pickImage(
      source: origem == OrigemFoto.camara
          ? ImageSource.camera
          : ImageSource.gallery,
      preferredCameraDevice: frontal ? CameraDevice.front : CameraDevice.rear,
      maxWidth: larguraMaxima,
      maxHeight: larguraMaxima,
      imageQuality: qualidade,
    );
    if (ficheiro == null) return null;
    return FotoEscolhida(
      bytes: await ficheiro.readAsBytes(),
      nome: ficheiro.name,
      tipo: ficheiro.mimeType,
    );
  }
}

/// Devolve logo uma imagem de exemplo (1×1 PNG): demonstração e testes.
class SeletorFotosSimulado implements SeletorFotos {
  const SeletorFotosSimulado({this.cancelar = false});

  /// true → comporta-se como se a pessoa tivesse cancelado.
  final bool cancelar;

  static final exemplo = FotoEscolhida(
    nome: 'exemplo.png',
    bytes: Uint8List.fromList(const [
      0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, //
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
      0x0D, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0xF8, 0xCF, 0xC0, 0xF0,
      0x1F, 0x00, 0x05, 0x00, 0x01, 0xFF, 0x89, 0x99, 0x3D, 0x1D, 0x00, 0x00,
      0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
    ]),
  );

  @override
  Future<FotoEscolhida?> escolher(
    OrigemFoto origem, {
    bool frontal = false,
  }) async => cancelar ? null : exemplo;
}
