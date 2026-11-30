// Teste de ponta a ponta contra uma kisalu-api a correr (por exemplo a local,
// com a base de dados de exemplo). Fica ignorado sem a variável de ambiente:
//
//   KISALU_API_TESTE=http://localhost:3010/api flutter test test/integracao
//
// Usa as contas de exemplo (Maria, cliente; Joaquim, profissional) e o
// `codigo_dev` que a API devolve em desenvolvimento. Só cria e apaga dados
// seus (uma morada, um favorito); nunca correr contra a API publicada.
@Tags(['integracao'])
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kisalu_express/data/repositories/rest_kisalu_repository.dart';
import 'package:kisalu_express/models/morada.dart';
import 'package:kisalu_express/models/nova_proposta.dart';
import 'package:kisalu_express/models/pedido.dart';
import 'package:kisalu_express/models/utilizador.dart';
import 'package:kisalu_express/services/api_client.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';

final _base = Platform.environment['KISALU_API_TESTE'];

Future<RestKisaluRepository> _entrar(
  String telemovel,
  PerfilUtilizador perfil,
) async {
  final repo = RestKisaluRepository(ApiClient(baseUrl: _base!));
  await repo.pedirCodigoSms(telemovel, perfil);
  final codigo = await repo.codigoSmsPredefinido();
  expect(codigo, isNotNull, reason: 'A API não está em desenvolvimento.');
  // Devolve se falta o registo profissional (as contas de exemplo já o têm).
  expect(await repo.validarCodigoSms(telemovel, codigo!), isFalse);
  expect(repo.temSessao, isTrue);
  return repo;
}

void main() {
  final semApi = _base == null
      ? 'Defina KISALU_API_TESTE para correr contra a API.'
      : null;

  group('API real · cliente (Maria)', skip: semApi, () {
    late RestKisaluRepository repo;

    setUpAll(() async {
      repo = await _entrar('+244923000000', PerfilUtilizador.cliente);
    });

    test('sessão, histórico e notificações', () async {
      final eu = await repo.utilizador();
      expect(eu.nomeCompleto, isNotEmpty);
      expect(await repo.historico(), isNotEmpty);
      await repo.notificacoes();
      await repo.minhasReclamacoes();
    });

    test('pesquisa e avaliações de um profissional', () async {
      final encontrados = await repo.pesquisarProfissionais('Joaquim');
      expect(encontrados, isNotEmpty);
      final id = encontrados.first.id;
      expect(await repo.profissional(id), isNotNull);
      await repo.avaliacoesProfissional(id, limit: 2);
    });

    test('morada: cria, edita e apaga', () async {
      final antes = (await repo.moradas()).length;
      final nova = await repo.guardarMorada(
        const Morada(
          rotulo: 'Teste',
          endereco: 'Rua do Teste, 1',
          municipio: 'Viana',
        ),
      );
      expect(nova.id, isNotNull);
      expect(await repo.moradas(), hasLength(antes + 1));
      final editada = await repo.guardarMorada(
        Morada(
          id: nova.id,
          rotulo: 'Teste 2',
          endereco: nova.endereco,
          municipio: nova.municipio,
        ),
      );
      expect(editada.rotulo, 'Teste 2');
      await repo.apagarMorada(nova.id!);
      expect(await repo.moradas(), hasLength(antes));
    });

    test('favorito: junta e tira', () async {
      final id = (await repo.pesquisarProfissionais('Joaquim')).first.id;
      final era = (await repo.favoritos()).any((p) => p.id == id);
      await repo.definirFavorito(id, favorito: !era);
      expect((await repo.favoritos()).any((p) => p.id == id), !era);
      await repo.definirFavorito(id, favorito: era);
      expect((await repo.favoritos()).any((p) => p.id == id), era);
    });

    test('abrir conversa com quem propôs (devolve a que já existe)', () async {
      // A lista do histórico não traz as propostas: lê-se o detalhe.
      Pedido? pedido;
      for (final p in await repo.historico()) {
        final detalhe = await repo.pedido(p.id);
        if (detalhe != null && detalhe.propostas.isNotEmpty) {
          pedido = detalhe;
          break;
        }
      }
      if (pedido == null) return markTestSkipped('Sem pedidos com propostas.');
      final pro = pedido.propostas.first.profissional.id;
      final id = await repo.abrirConversa(pedido.id, pro);
      expect(await repo.abrirConversa(pedido.id, pro), id);
      expect(await repo.conversa(id), isNotNull);
    });

    test('foto de perfil em multipart', () async {
      await repo.mudarFotoPerfil(SeletorFotosSimulado.exemplo);
      expect((await repo.utilizador()).fotoUrl, startsWith('http'));
    });

    test('dados: guarda o mesmo nome (sem mudar nada)', () async {
      final eu = await repo.utilizador();
      final depois = await repo.atualizarDados(nome: eu.nomeCompleto);
      expect(depois.nomeCompleto, eu.nomeCompleto);
    });
  });

  group('API real · profissional (Joaquim)', skip: semApi, () {
    late RestKisaluRepository repo;

    setUpAll(() async {
      repo = await _entrar('+244923000002', PerfilUtilizador.profissional);
    });

    test('painel e pedidos perto', () async {
      final painel = await repo.painelProfissional();
      for (final p in painel.pedidos.take(3)) {
        expect(await repo.pedidoPerto(p.id), isNotNull);
      }
    });

    test('corrigir a proposta enviada (com os mesmos valores)', () async {
      final painel = await repo.painelProfissional();
      for (final p in painel.pedidos) {
        final ja = (await repo.pedidoPerto(p.id))?.minhaProposta;
        if (ja == null) continue;
        await repo.corrigirProposta(
          ja.id,
          NovaProposta(
            pedidoId: p.id,
            maoDeObra: ja.maoDeObra,
            material: ja.material,
            deslocacao: ja.deslocacao,
            chegada: ja.chegada,
          ),
        );
        final depois = (await repo.pedidoPerto(p.id))!.minhaProposta!;
        expect(depois.valorFechado, ja.valorFechado);
        return;
      }
      markTestSkipped('O Joaquim não tem propostas por responder.');
    });

    test('trabalhos por confirmar', () async {
      await repo.trabalhosPorConfirmar();
    });
  });
}
