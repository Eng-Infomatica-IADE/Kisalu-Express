import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../core/theme/k_colors.dart';
import '../../../core/theme/k_tokens.dart';
import '../../../core/widgets/widgets.dart';
import '../widgets/visor_qr.dart';

/// Ecrã 16 · câmara para ler o QR do cliente (F-01q, `mobile_scanner`).
/// Fecha com o texto lido do QR; com `null` se a pessoa voltou atrás.
/// Abre-se com [LerQrCamaraView.abrir].
class LerQrCamaraView extends StatefulWidget {
  const LerQrCamaraView({super.key});

  /// Abre a câmara por cima do ecrã atual e devolve o texto do QR.
  static Future<String?> abrir(BuildContext context) =>
      Navigator.of(context, rootNavigator: true).push<String>(
        MaterialPageRoute(
          fullscreenDialog: true,
          builder: (_) => const LerQrCamaraView(),
        ),
      );

  @override
  State<LerQrCamaraView> createState() => _LerQrCamaraViewState();
}

class _LerQrCamaraViewState extends State<LerQrCamaraView> {
  final _camara = MobileScannerController(
    formats: const [BarcodeFormat.qrCode],
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  bool _lido = false;

  @override
  void dispose() {
    _camara.dispose();
    super.dispose();
  }

  void _aoDetetar(BarcodeCapture captura) {
    if (_lido) return;
    final texto = captura.barcodes
        .map((b) => b.rawValue?.trim())
        .whereType<String>()
        .where((t) => t.isNotEmpty)
        .firstOrNull;
    if (texto == null) return;
    _lido = true;
    Navigator.of(context).pop(texto);
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final margem = K.margemPara(context);
    return Scaffold(
      backgroundColor: KColors.ebano,
      body: Stack(
        children: [
          Positioned.fill(
            child: MobileScanner(
              controller: _camara,
              onDetect: _aoDetetar,
              errorBuilder: (context, erro) => _SemCamara(erro: erro),
            ),
          ),
          const Center(child: VisorQr()),
          SafeArea(
            child: Column(
              children: [
                KTopBar(
                  titulo: 'Ler o QR do cliente',
                  escuro: true,
                  onVoltar: () => Navigator.of(context).pop(),
                ),
                const Spacer(),
                Padding(
                  padding: EdgeInsets.fromLTRB(margem, 0, margem, K.s32),
                  child: Text(
                    'Aponte a câmara para o QR que aparece no ecrã do cliente.',
                    textAlign: TextAlign.center,
                    style: text.bodyLarge!.copyWith(color: KColors.branco),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A câmara não abriu (sem autorização, sem câmara ou browser sem HTTPS).
class _SemCamara extends StatelessWidget {
  const _SemCamara({required this.erro});

  final MobileScannerException erro;

  @override
  Widget build(BuildContext context) {
    final semAutorizacao =
        erro.errorCode == MobileScannerErrorCode.permissionDenied;
    return ColoredBox(
      color: KColors.ebano,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(K.s24),
          child: Text(
            semAutorizacao
                ? 'Sem autorização para usar a câmara. Autorize-a nas '
                      'definições do telemóvel ou escreva o código do cliente.'
                : 'Não foi possível abrir a câmara. Volte atrás e escreva o '
                      'código de 6 dígitos do cliente.',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyLarge!
                .copyWith(color: KColors.branco),
          ),
        ),
      ),
    );
  }
}
