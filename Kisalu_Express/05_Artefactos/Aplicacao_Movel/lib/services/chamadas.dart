import 'package:flutter/foundation.dart';
import 'package:url_launcher/url_launcher.dart';

/// Abre o marcador do telefone com o número (RNF10: só para quem já tem o
/// contacto). Devolve false se o aparelho não o conseguiu abrir. Os testes
/// trocam-na por uma falsa (não há telefone no `flutter test`).
@visibleForTesting
Future<bool> Function(String telemovel) abrirMarcador = _abrirMarcador;

Future<bool> ligarPara(String telemovel) {
  final numero = telemovel.replaceAll(RegExp(r'[^\d+]'), '');
  if (numero.isEmpty) return Future.value(false);
  return abrirMarcador(numero);
}

Future<bool> _abrirMarcador(String numero) async {
  try {
    return await launchUrl(Uri(scheme: 'tel', path: numero));
  } on Exception {
    return false;
  }
}
