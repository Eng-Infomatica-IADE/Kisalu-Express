import {
  IniciaisPipe,
  KzPipe,
  RelativoPipe,
  TelemovelPipe,
  agruparMilhares,
  tempoRelativo,
} from './pipes';

describe('KzPipe', () => {
  const kz = new KzPipe();
  it('formata kwanzas com espaço nos milhares e sem decimais', () => {
    expect(kz.transform(12500)).toBe('12 500 Kz');
    expect(kz.transform(1234567)).toBe('1 234 567 Kz');
    expect(kz.transform(800)).toBe('800 Kz');
    expect(kz.transform(0)).toBe('0 Kz');
    expect(kz.transform(9999.6)).toBe('10 000 Kz');
  });
  it('mostra um traço quando não há valor', () => {
    expect(kz.transform(null)).toBe('—');
    expect(kz.transform(undefined)).toBe('—');
  });
  it('agruparMilhares aceita negativos', () => {
    expect(agruparMilhares(-15000)).toBe('-15 000');
  });
});

describe('TelemovelPipe', () => {
  const t = new TelemovelPipe();
  it('formata +244 e 9 dígitos', () => {
    expect(t.transform('+244923000000')).toBe('+244 923 000 000');
    expect(t.transform('923000000')).toBe('+244 923 000 000');
  });
  it('deixa outros formatos como estão', () => {
    expect(t.transform('+351912345678')).toBe('+351912345678');
    expect(t.transform(null)).toBe('—');
  });
});

describe('RelativoPipe', () => {
  const agora = new Date('2026-11-26T12:00:00Z').getTime();
  const antes = (ms: number) => new Date(agora - ms).toISOString();

  it('escreve o tempo em português', () => {
    expect(tempoRelativo(antes(20_000), agora)).toBe('há instantes');
    expect(tempoRelativo(antes(60_000), agora)).toBe('há 1 minuto');
    expect(tempoRelativo(antes(5 * 60_000), agora)).toBe('há 5 minutos');
    expect(tempoRelativo(antes(3_600_000), agora)).toBe('há 1 hora');
    expect(tempoRelativo(antes(3 * 3_600_000), agora)).toBe('há 3 horas');
    expect(tempoRelativo(antes(2 * 86_400_000), agora)).toBe('há 2 dias');
    expect(new RelativoPipe().transform(antes(86_400_000), agora)).toBe('há 1 dia');
  });

  it('aguenta valores vazios ou inválidos', () => {
    expect(tempoRelativo(null)).toBe('—');
    expect(tempoRelativo('não é data')).toBe('—');
  });
});

describe('IniciaisPipe', () => {
  it('usa a primeira e a última palavra', () => {
    const p = new IniciaisPipe();
    expect(p.transform('Joaquim Manuel')).toBe('JM');
    expect(p.transform('maria')).toBe('M');
    expect(p.transform('Ana da Costa Silva')).toBe('AS');
    expect(p.transform(null)).toBe('?');
  });
});
