/// Falhas do repositório. Cada uma traz uma [mensagem] em português para o
/// utilizador (catálogo de VALIDACOES.md); detalhes técnicos não saem desta
/// camada e o corpo bruto de uma resposta nunca chega ao ecrã.
sealed class KisaluException implements Exception {
  const KisaluException(this.mensagem);

  final String mensagem;

  @override
  String toString() => '$runtimeType: $mensagem';
}

class SemRedeException extends KisaluException {
  const SemRedeException([
    super.mensagem = 'Sem ligação. Confirme a sua rede e tente outra vez.',
  ]);
}

class SessaoExpiradaException extends KisaluException {
  const SessaoExpiradaException([
    super.mensagem =
        'A sua sessão terminou. Entre outra vez com o seu telemóvel.',
  ]);
}

class SemPermissaoException extends KisaluException {
  const SemPermissaoException([
    super.mensagem = 'Não tem acesso a esta informação.',
  ]);
}

class NaoEncontradoException extends KisaluException {
  const NaoEncontradoException([
    super.mensagem = 'Não encontrámos o que procura.',
  ]);
}

/// Regra de negócio recusada: a [mensagem] é a do catálogo para o caso.
/// Com `DADOS_INVALIDOS`, [campos] traz a mensagem de cada campo do JSON
/// (`{'titulo': 'Dê um título curto…'}`) para a pôr debaixo do campo certo.
class ValidacaoException extends KisaluException {
  const ValidacaoException(
    super.mensagem, {
    this.codigo,
    this.campos = const {},
  });

  /// `data.codigo` da API (`DADOS_INVALIDOS`, `CODIGO_ERRADO`…), se veio.
  final String? codigo;
  final Map<String, String> campos;
}

/// 409: o estado mudou entretanto (proposta já respondida, pedido fechado…).
/// O ecrã mostra a [mensagem] e volta a ler os dados.
class ConflitoException extends ValidacaoException {
  const ConflitoException(super.mensagem, {super.codigo});
}

class ServidorException extends KisaluException {
  const ServidorException([
    super.mensagem =
        'Algo correu mal do nosso lado. Tente outra vez daqui a pouco.',
  ]);
}
