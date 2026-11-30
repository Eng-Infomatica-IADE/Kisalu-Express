import 'dart:typed_data';

/// Fotografia escolhida no aparelho (câmara ou galeria), pronta a enviar em
/// `multipart/form-data`. Guarda os bytes para funcionar também na web.
class FotoEscolhida {
  const FotoEscolhida({required this.bytes, required this.nome, this.tipo});

  final Uint8List bytes;

  /// Nome do ficheiro (ex. `IMG_0012.jpg`); serve para deduzir o tipo.
  final String nome;

  /// Tipo MIME dado pelo aparelho, quando o sabe.
  final String? tipo;

  /// Tipo MIME aceite pela API (JPG, PNG, WEBP, HEIC; FRONTEND.md, secção 6).
  String get tipoMime {
    final dado = tipo;
    if (dado != null && dado.startsWith('image/')) return dado;
    final ponto = nome.lastIndexOf('.');
    final extensao = ponto < 0 ? '' : nome.substring(ponto + 1).toLowerCase();
    return switch (extensao) {
      'png' => 'image/png',
      'webp' => 'image/webp',
      'heic' => 'image/heic',
      'heif' => 'image/heif',
      _ => 'image/jpeg',
    };
  }
}
