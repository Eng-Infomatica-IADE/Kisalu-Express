import 'json_leitura.dart';

/// Um período de trabalho no horário semanal do profissional (RF15,
/// `PUT /profissionais/eu/disponibilidade`). Horas no formato "08:00".
class HorarioDia {
  const HorarioDia({
    required this.diaSemana,
    required this.horaInicio,
    required this.horaFim,
  });

  /// `{dia_semana, hora_inicio, hora_fim}` (perfil público, `disponibilidade`).
  factory HorarioDia.fromJson(Map<String, dynamic> j) => HorarioDia(
    diaSemana: JsonLeitura.inteiro(j['dia_semana']),
    horaInicio: _hora(j['hora_inicio']),
    horaFim: _hora(j['hora_fim']),
  );

  /// "08:00:00" → "08:00".
  static String _hora(Object? v) {
    final t = JsonLeitura.texto(v);
    return t.length >= 5 ? t.substring(0, 5) : t;
  }

  /// 1 = segunda … 7 = domingo.
  final int diaSemana;
  final String horaInicio;
  final String horaFim;

  static const nomesDias = [
    'Segunda',
    'Terça',
    'Quarta',
    'Quinta',
    'Sexta',
    'Sábado',
    'Domingo',
  ];

  String get nomeDia => nomesDias[diaSemana - 1];

  /// A hora de fim tem de ser depois da de início (a API recusa o resto).
  bool get valido => horaFim.compareTo(horaInicio) > 0;

  Map<String, dynamic> toJson() => {
    'dia_semana': diaSemana,
    'hora_inicio': horaInicio,
    'hora_fim': horaFim,
  };

  HorarioDia copyWith({String? horaInicio, String? horaFim}) => HorarioDia(
    diaSemana: diaSemana,
    horaInicio: horaInicio ?? this.horaInicio,
    horaFim: horaFim ?? this.horaFim,
  );

  @override
  bool operator ==(Object other) =>
      other is HorarioDia &&
      other.diaSemana == diaSemana &&
      other.horaInicio == horaInicio &&
      other.horaFim == horaFim;

  @override
  int get hashCode => Object.hash(diaSemana, horaInicio, horaFim);
}
