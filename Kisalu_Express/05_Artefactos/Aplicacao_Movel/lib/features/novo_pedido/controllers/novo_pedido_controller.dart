import 'package:flutter/widgets.dart' show StringCharacters;
import 'package:flutter/foundation.dart';

import '../../../core/state/estado_ui.dart';
import '../../../core/validators/k_validators.dart';
import '../../../data/repositories/kisalu_repository.dart';
import '../../../models/categoria.dart';
import '../../../models/estado_pedido.dart';
import '../../../models/foto_escolhida.dart';
import '../../../models/novo_pedido.dart';
import '../../../models/pedido.dart';

/// Passos do fluxo "Novo pedido": três passos visíveis ("Passo 3 de 3" no
/// rever). A [data] abre a partir do rever e conta como parte do passo 3
/// (não é um passo a seguir ao "Publicar pedido").
enum PassoNovoPedido {
  descricao(1),
  morada(2),
  rever(3),
  data(3);

  /// Passos mostrados no indicador de progresso.
  static const total = 3;

  const PassoNovoPedido(this.numero);

  final int numero;
}

/// De onde vem o formulário.
enum ModoNovoPedido {
  /// Pedido novo (com rascunho local, RM07).
  novo,

  /// 04 · "Editar pedido": grava com PATCH (não cria outro pedido).
  editar,

  /// 07 · "Pedir de novo": pré-preenchido a partir de um pedido antigo.
  pedirDeNovo,
}

/// Estado do fluxo "Novo pedido" (ecrãs 10 e passos 1, 2 e 4).
///
/// Só a UX é validada aqui (VALIDACOES.md); o servidor repete as regras. O
/// ponto de referência e a morada só seguem depois de aceitar (RNF10) e
/// nunca vão para logs.
class NovoPedidoController extends ChangeNotifier {
  NovoPedidoController(
    this._repo, {
    this.pausaTentativa = const Duration(seconds: 1),
  });

  final KisaluRepository _repo;

  /// Duração simulada de "Tentar outra vez" (spec: 1 s).
  final Duration pausaTentativa;

  static const minTitulo = 5;
  static const maxTitulo = 60;
  static const maxFotos = 5;

  EstadoUi<NovoPedido> estado = const Carregar();
  PassoNovoPedido passo = PassoNovoPedido.descricao;
  List<Categoria> categorias = const [];

  // Campos
  String? categoriaId;
  String titulo = '';
  String descricao = '';

  /// Fotos que o pedido já tem no servidor (editar / pedir de novo).
  int fotosNoServidor = 0;

  /// Fotos novas, enviadas depois de gravar o pedido.
  final List<FotoEscolhida> fotos = [];

  /// "2 fotos anexadas" (no servidor + novas).
  int get numFotos => fotosNoServidor + fotos.length;
  String zona = '';
  String pontoReferencia = '';
  DateTime? quando;

  // Erros
  String? erroCategoria;
  String? erroTitulo;
  String? erroDescricao;
  String? erroZona;
  String? erroPonto;
  String? erroData;

  ModoNovoPedido modo = ModoNovoPedido.novo;

  /// Pedido a editar ([ModoNovoPedido.editar]).
  String? pedidoId;

  /// Rascunho do servidor criado por "Pedir de novo".
  String? _rascunhoId;

  /// Pedido gravado por "Guardar alterações".
  Pedido? editado;

  // Rede e publicação
  bool semRede = false;
  bool aTentar = false;
  bool aPublicar = false;
  String? erroPublicacao;
  PedidoPublicado? publicado;

  bool _viaPassos = false;
  bool _descartado = false;

  DateTime get agora => _repo.agora();

  /// Há o passo de rever com rascunho (abre como no Figma) ou o fluxo
  /// percorre-se do início; neste caso a data pode ser alterada.
  bool get dataEditavel => _viaPassos;

  /// Há um passo anterior dentro do fluxo (senão, voltar faz `pop`).
  bool get temPassoAnterior => switch (passo) {
    PassoNovoPedido.descricao => false,
    PassoNovoPedido.rever => _viaPassos,
    _ => true,
  };

  /// "o mais cedo possível" quando não há data escolhida.
  bool get maisCedo => quando == null;

  @override
  void notifyListeners() {
    if (!_descartado) super.notifyListeners();
  }

  @override
  void dispose() {
    _descartado = true;
    super.dispose();
  }

  /// Carrega categorias, rascunho e estado da rede. Com rascunho abre no
  /// passo de rever (ecrã 10); sem rascunho, no passo 1. [passoInicial] força
  /// o passo e ignora o rascunho (fluxo novo).
  ///
  /// Com [editarId] abre o pedido para editar; com [deId] começa um pedido
  /// novo igual a esse ("Pedir de novo"). Nos dois casos percorre-se o fluxo
  /// desde o passo 1, já preenchido.
  Future<void> carregar({
    PassoNovoPedido? passoInicial,
    String? editarId,
    String? deId,
  }) async {
    estado = const Carregar();
    notifyListeners();
    try {
      categorias = await _repo.categorias();
      if (editarId != null) {
        final p = await _repo.pedido(editarId);
        if (p == null) {
          estado = const Erro(
            'Não encontrámos este pedido. Veja os seus pedidos.',
            naoEncontrado: true,
          );
          notifyListeners();
          return;
        }
        if (p.estado != EstadoPedido.novo || p.propostaAceitaId != null) {
          estado = const Erro(
            'Este pedido já tem uma proposta aceite e não pode ser editado.',
          );
          notifyListeners();
          return;
        }
        modo = ModoNovoPedido.editar;
        pedidoId = p.id;
        _preencher(
          NovoPedido(
            categoriaId: p.categoriaId,
            titulo: p.titulo,
            descricao: p.descricao,
            zona: p.zona,
            pontoReferencia: p.pontoReferencia ?? '',
            quando: p.quando,
            numFotos: p.numFotos,
          ),
        );
      } else if (deId != null) {
        final base = await _repo.pedirDeNovo(deId);
        modo = ModoNovoPedido.pedirDeNovo;
        _rascunhoId = base.rascunhoId;
        _preencher(base);
      }
      final rascunho = passoInicial == null && modo == ModoNovoPedido.novo
          ? await _repo.rascunhoPedido()
          : null;
      if (rascunho != null) _preencher(rascunho);
      if (modo == ModoNovoPedido.novo && zona.trim().isEmpty) {
        await _preencherMoradaPredefinida();
      }
      passo =
          passoInicial ??
          (rascunho == null
              ? PassoNovoPedido.descricao
              : PassoNovoPedido.rever);
      _viaPassos = rascunho == null;
      try {
        await _repo.verificarLigacao();
        semRede = false;
      } on SemRedeException {
        semRede = true;
      }
      estado = Sucesso(_montar());
    } on KisaluException catch (e) {
      estado = Erro(e.mensagem, semRede: e is SemRedeException);
    }
    notifyListeners();
  }

  /// Pedido novo sem zona: usa a morada predefinida do cliente, para a zona
  /// não ficar vazia com uma dica que parece um valor já escrito.
  Future<void> _preencherMoradaPredefinida() async {
    try {
      final moradas = await _repo.moradas();
      final m = moradas.where((m) => m.predefinida).firstOrNull;
      if (m == null) return;
      final z = (m.bairro ?? '').trim().isNotEmpty ? m.bairro! : m.municipio;
      zona = z.trim();
      if (pontoReferencia.trim().isEmpty) {
        pontoReferencia = (m.pontoReferencia ?? '').trim();
      }
    } on KisaluException {
      // Sem moradas: o cliente escreve a zona à mão.
    }
  }

  /// Nome da categoria escolhida (para o resumo do passo de rever).
  String? get categoriaNome {
    final id = categoriaId;
    if (id == null) return null;
    return categorias.where((c) => c.id == id).firstOrNull?.nome;
  }

  void _preencher(NovoPedido n) {
    categoriaId = n.categoriaId.isEmpty ? null : n.categoriaId;
    titulo = n.titulo;
    descricao = n.descricao;
    zona = n.zona;
    pontoReferencia = n.pontoReferencia;
    quando = n.quando;
    fotosNoServidor = n.numFotos;
    fotos
      ..clear()
      ..addAll(n.fotos);
  }

  /// Guarda o que já foi escrito (só pedidos novos). Uma falha aqui não
  /// impede de continuar.
  Future<void> _guardarRascunho() async {
    if (modo != ModoNovoPedido.novo) return;
    try {
      await _repo.guardarRascunhoPedido(_montar());
    } on KisaluException {
      // O rascunho é uma ajuda; o fluxo continua.
    }
  }

  NovoPedido _montar() => NovoPedido(
    categoriaId: categoriaId ?? '',
    titulo: titulo.trim(),
    descricao: descricao.trim(),
    zona: zona.trim(),
    pontoReferencia: pontoReferencia.trim(),
    quando: quando,
    numFotos: fotosNoServidor,
    fotos: List.unmodifiable(fotos),
    rascunhoId: _rascunhoId,
  );

  /// DADOS_INVALIDOS (F-01f): põe cada mensagem no seu campo e abre o
  /// primeiro passo com erro. Campos desconhecidos → erro geral.
  void _mostrarErrosDaApi(ValidacaoException e) {
    final c = e.campos;
    erroCategoria = c['categoria_chave'] ?? erroCategoria;
    erroTitulo = c['titulo'] ?? erroTitulo;
    erroDescricao = c['descricao'] ?? erroDescricao;
    erroZona = c['zona'] ?? erroZona;
    erroPonto = c['ponto_referencia'] ?? erroPonto;
    erroData = c['quando'] ?? erroData;
    if (c.containsKey('categoria_chave') ||
        c.containsKey('titulo') ||
        c.containsKey('descricao')) {
      passo = PassoNovoPedido.descricao;
    } else if (c.containsKey('zona') || c.containsKey('ponto_referencia')) {
      passo = PassoNovoPedido.morada;
    } else if (c.containsKey('quando')) {
      passo = PassoNovoPedido.data;
    } else {
      erroPublicacao = e.mensagem;
    }
  }

  // ------------------------------------------------------------ passo 1

  void escolherCategoria(String id) {
    categoriaId = id;
    erroCategoria = null;
    notifyListeners();
  }

  void aoEscreverTitulo(String v) {
    titulo = v;
    if (erroTitulo != null) {
      erroTitulo = null;
      notifyListeners();
    }
  }

  void aoSairTitulo() {
    if (titulo.trim().isEmpty) return;
    erroTitulo = _validarTitulo();
    notifyListeners();
  }

  void aoEscreverDescricao(String v) {
    descricao = v;
    if (erroDescricao != null) {
      erroDescricao = null;
      notifyListeners();
    }
  }

  void aoSairDescricao() {
    if (descricao.trim().isEmpty) return;
    erroDescricao = KValidators.descricaoPedido(descricao);
    notifyListeners();
  }

  /// Foto opcional (RM04), tirada ou escolhida pela view. Máximo [maxFotos]
  /// por pedido (contando as que já estão no servidor).
  void adicionarFoto(FotoEscolhida foto) {
    if (numFotos >= maxFotos) return;
    fotos.add(foto);
    notifyListeners();
  }

  /// Só se removem as fotos novas (as do servidor ficam).
  bool get podeRemoverFoto => fotos.isNotEmpty;

  /// Tira a última foto nova.
  void removerFoto() {
    if (fotos.isEmpty) return;
    fotos.removeLast();
    notifyListeners();
  }

  String? _validarTitulo() {
    final n = titulo.trim().characters.length;
    return n < minTitulo || n > maxTitulo
        ? 'Dê um título curto ao pedido. Exemplo: Fuga de água na cozinha.'
        : null;
  }

  bool _validarPasso1() {
    erroCategoria = categoriaId == null ? 'Escolha o tipo de serviço.' : null;
    erroTitulo = _validarTitulo();
    erroDescricao = KValidators.descricaoPedido(descricao);
    return erroCategoria == null && erroTitulo == null && erroDescricao == null;
  }

  // ------------------------------------------------------------ passo 2

  void aoEscreverZona(String v) {
    zona = v;
    if (erroZona != null) {
      erroZona = null;
      notifyListeners();
    }
  }

  void aoEscreverPonto(String v) {
    pontoReferencia = v;
    if (erroPonto != null) {
      erroPonto = null;
      notifyListeners();
    }
  }

  void aoSairPonto() {
    if (pontoReferencia.trim().isEmpty) return;
    erroPonto = KValidators.pontoReferencia(pontoReferencia);
    notifyListeners();
  }

  bool _validarPasso2() {
    erroZona = zona.trim().isEmpty
        ? 'Diga-nos a zona onde precisa do serviço.'
        : null;
    erroPonto = KValidators.pontoReferencia(pontoReferencia);
    return erroZona == null && erroPonto == null;
  }

  // ------------------------------------------------------------ passo 4

  void escolherMaisCedo() {
    quando = null;
    erroData = null;
    notifyListeners();
  }

  void escolherData(DateTime data) {
    quando = data;
    erroData = KValidators.dataPedido(data, agora: agora);
    notifyListeners();
  }

  bool _validarData() {
    erroData = KValidators.dataPedido(quando, agora: agora, semData: true);
    return erroData == null;
  }

  // ---------------------------------------------------------- navegação

  /// Valida o passo atual e avança. Devolve true se avançou.
  bool avancar() {
    final ok = switch (passo) {
      PassoNovoPedido.descricao => _validarPasso1(),
      PassoNovoPedido.morada => _validarPasso2(),
      PassoNovoPedido.data => _validarData(),
      PassoNovoPedido.rever => false,
    };
    if (ok) {
      passo = switch (passo) {
        PassoNovoPedido.descricao => PassoNovoPedido.morada,
        PassoNovoPedido.morada => PassoNovoPedido.rever,
        _ => PassoNovoPedido.rever, // data → rever
      };
      _guardarRascunho();
    }
    notifyListeners();
    return ok;
  }

  void alterarData() {
    passo = PassoNovoPedido.data;
    notifyListeners();
  }

  /// "Alterar" num bloco do resumo: volta a esse passo; "Continuar" percorre
  /// os passos seguintes até ao rever.
  void alterar(PassoNovoPedido p) {
    if (p == PassoNovoPedido.rever) return;
    _viaPassos = true;
    passo = p;
    notifyListeners();
  }

  /// Volta um passo. Devolve false se não há passo anterior (a view faz `pop`).
  bool voltar() {
    switch (passo) {
      case PassoNovoPedido.descricao:
        return false;
      case PassoNovoPedido.morada:
        passo = PassoNovoPedido.descricao;
      case PassoNovoPedido.rever:
        if (!_viaPassos) return false;
        passo = PassoNovoPedido.morada;
      case PassoNovoPedido.data:
        passo = PassoNovoPedido.rever;
    }
    notifyListeners();
    return true;
  }

  // --------------------------------------------------------- publicação

  /// "Tentar outra vez": simula uma verificação de ligação (1 s).
  Future<void> tentarOutraVez() async {
    if (aTentar) return;
    aTentar = true;
    notifyListeners();
    try {
      if (pausaTentativa > Duration.zero) {
        await Future<void>.delayed(pausaTentativa);
      }
      await _repo.verificarLigacao();
      semRede = false;
    } on SemRedeException {
      semRede = true;
    } on KisaluException catch (e) {
      erroPublicacao = e.mensagem;
    } finally {
      aTentar = false;
      notifyListeners();
    }
  }

  /// "Publicar pedido" (ou "Guardar alterações" a editar). Devolve true se
  /// correu bem ([publicado] ou [editado] preenchido).
  Future<bool> publicar() async {
    if (aPublicar || semRede) return false;
    // Revalida tudo: um rascunho pode ser reaberto dias depois.
    if (!_validarPasso2()) {
      passo = PassoNovoPedido.morada;
      notifyListeners();
      return false;
    }
    if (!_validarPasso1()) {
      passo = PassoNovoPedido.descricao;
      notifyListeners();
      return false;
    }
    if (!_validarData()) {
      passo = PassoNovoPedido.data;
      notifyListeners();
      return false;
    }
    aPublicar = true;
    erroPublicacao = null;
    notifyListeners();
    try {
      final id = pedidoId;
      if (modo == ModoNovoPedido.editar && id != null) {
        editado = await _repo.editarPedido(id, _montar());
        return true;
      }
      publicado = await _repo.publicarPedido(_montar());
      if (modo == ModoNovoPedido.novo) {
        try {
          await _repo.apagarRascunhoPedido();
        } on KisaluException {
          // Fica um rascunho antigo; não impede a publicação.
        }
      }
      return true;
    } on SemRedeException {
      semRede = true;
      await _guardarRascunho();
      return false;
    } on KisaluException catch (e) {
      if (e is ValidacaoException && e.campos.isNotEmpty) {
        _mostrarErrosDaApi(e);
      } else {
        erroPublicacao = e.mensagem;
      }
      return false;
    } finally {
      aPublicar = false;
      notifyListeners();
    }
  }
}
