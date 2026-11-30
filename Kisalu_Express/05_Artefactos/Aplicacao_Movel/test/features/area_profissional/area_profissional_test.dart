import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kisalu_express/data/repositories/kisalu_repository.dart';
import 'package:kisalu_express/data/repositories/mock_kisalu_repository.dart';
import 'package:kisalu_express/features/area_profissional/controllers/galeria_controller.dart';
import 'package:kisalu_express/features/area_profissional/controllers/horario_controller.dart';
import 'package:kisalu_express/features/area_profissional/views/meu_horario_view.dart';
import 'package:kisalu_express/features/area_profissional/views/minha_galeria_view.dart';
import 'package:kisalu_express/models/horario_dia.dart';
import 'package:kisalu_express/models/profissional.dart';
import 'package:kisalu_express/services/seletor_fotos.dart';

import '../../helpers/ecra_apoio.dart';

class _SemRede extends MockKisaluRepository {
  @override
  Future<List<TrabalhoFeito>> minhaGaleria() => throw const SemRedeException();

  @override
  Future<List<HorarioDia>> meuHorario() => throw const SemRedeException();
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('GaleriaController', () {
    test('carrega, junta e apaga fotos', () async {
      final repo = MockKisaluRepository();
      final c = GaleriaController(repo);
      await c.carregar();
      final n = repo.galeria.length;
      expect(
        await c.adicionar(SeletorFotosSimulado.exemplo, 'Esquentador'),
        isNull,
      );
      expect(repo.galeria.length, n + 1);
      expect(await c.remover(repo.galeria.first), isNull);
      expect(repo.galeria.length, n);
    });

    test('legenda longa não chama o repositório', () async {
      final repo = MockKisaluRepository();
      final c = GaleriaController(repo);
      final n = repo.galeria.length;
      final erro = await c.adicionar(SeletorFotosSimulado.exemplo, 'x' * 151);
      expect(erro, contains('150'));
      expect(repo.galeria.length, n);
    });

    test('sem rede fica em erro', () async {
      final c = GaleriaController(_SemRede());
      await c.carregar();
      expect(c.estado.runtimeType.toString(), startsWith('Erro'));
    });
  });

  group('HorarioController', () {
    test('carrega um período por dia e guarda os dias ligados', () async {
      final repo = MockKisaluRepository();
      final c = HorarioController(repo);
      await c.carregar();
      expect(c.dias.whereType<HorarioDia>(), hasLength(6));
      expect(c.dias[6], isNull); // domingo
      c
        ..ligarDia(7, true)
        ..mudarInicio(7, '10:00')
        ..mudarFim(7, '12:00')
        ..ligarDia(6, false);
      expect(c.alterado, isTrue);
      expect(await c.guardar(), isTrue);
      expect(repo.horarioGuardado.map((h) => h.diaSemana), [1, 2, 3, 4, 5, 7]);
      expect(repo.horarioGuardado.last.horaInicio, '10:00');
      expect(c.alterado, isFalse);
    });

    test('fim antes do início mostra o erro e não guarda', () async {
      final repo = MockKisaluRepository();
      final c = HorarioController(repo);
      await c.carregar();
      c.mudarFim(1, '07:00');
      expect(await c.guardar(), isFalse);
      expect(c.erro, startsWith('Segunda'));
      expect(repo.horarioGuardado.first.horaFim, '18:00');
    });
  });

  group('ecrãs', () {
    testWidgets('Os meus trabalhos: lista e junta uma foto', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(t, const MinhaGaleriaView(), repo: repo);
      expect(find.text('Os meus trabalhos'), findsOneWidget);
      expect(find.text('Esquentador'), findsOneWidget);
      final n = repo.galeria.length;

      await t.tap(find.text('Adicionar foto'));
      await t.pumpAndSettle();
      await t.tap(find.text('Escolher da galeria'));
      await t.pumpAndSettle();
      expect(find.text('Juntar à galeria'), findsWidgets);
      await t.enterText(find.byType(TextField).last, 'Muro de Viana');
      await t.tap(find.text('Juntar à galeria').last);
      await t.pumpAndSettle();
      expect(repo.galeria.length, n + 1);
      expect(find.text('Foto juntada à galeria.'), findsOneWidget);
      expect(find.text('Muro de Viana'), findsOneWidget);
    });

    testWidgets('Os meus trabalhos sem rede mostra o erro', (t) async {
      await montarEcra(t, const MinhaGaleriaView(), repo: _SemRede());
      expect(find.text('Tentar outra vez'), findsOneWidget);
    });

    testWidgets('Horário: liga o domingo e guarda', (t) async {
      final repo = MockKisaluRepository();
      await montarEcra(t, const MeuHorarioView(), repo: repo);
      expect(find.text('Horário de trabalho'), findsOneWidget);
      expect(find.text('Segunda'), findsOneWidget);
      expect(find.text('Das 08:00'), findsWidgets);

      await t.scrollUntilVisible(find.text('Domingo'), 200);
      await t.tap(find.text('Domingo'));
      await t.pumpAndSettle();
      await t.tap(find.text('Guardar horário'));
      await t.pumpAndSettle();
      expect(find.text('Horário guardado.'), findsOneWidget);
      expect(repo.horarioGuardado.last.diaSemana, 7);
    });

    testWidgets('Horário sem rede mostra o erro', (t) async {
      await montarEcra(t, const MeuHorarioView(), repo: _SemRede());
      expect(find.text('Tentar outra vez'), findsOneWidget);
    });
  });
}
