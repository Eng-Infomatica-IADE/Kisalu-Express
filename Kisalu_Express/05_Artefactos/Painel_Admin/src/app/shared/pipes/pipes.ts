import { Pipe, PipeTransform } from '@angular/core';

/** Separador de milhares com espaço: 12500 → "12 500". */
export function agruparMilhares(n: number): string {
  const sinal = n < 0 ? '-' : '';
  return (
    sinal +
    Math.abs(Math.round(n))
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  );
}

/** Valores em kwanzas: 12500 → "12 500 Kz" (sem casas decimais). */
@Pipe({ name: 'kz' })
export class KzPipe implements PipeTransform {
  transform(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
    return `${agruparMilhares(valor)} Kz`;
  }
}

/** "+244923000000" → "+244 923 000 000". */
@Pipe({ name: 'telemovel' })
export class TelemovelPipe implements PipeTransform {
  transform(valor: string | null | undefined): string {
    if (!valor) return '—';
    const m = /^(?:\+?244)?(\d{3})(\d{3})(\d{3})$/.exec(valor.replace(/\s/g, ''));
    return m ? `+244 ${m[1]} ${m[2]} ${m[3]}` : valor;
  }
}

/** Texto relativo em português: "há 3 horas", "há 2 dias". */
export function tempoRelativo(iso: string | null | undefined, agora: number = Date.now()): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.round((agora - t) / 1000));
  if (s < 60) return 'há instantes';
  const min = Math.floor(s / 60);
  if (min < 60) return min === 1 ? 'há 1 minuto' : `há ${min} minutos`;
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? 'há 1 hora' : `há ${h} horas`;
  const d = Math.floor(h / 24);
  if (d < 30) return d === 1 ? 'há 1 dia' : `há ${d} dias`;
  const meses = Math.floor(d / 30);
  if (meses < 12) return meses === 1 ? 'há 1 mês' : `há ${meses} meses`;
  const anos = Math.floor(d / 365);
  return anos <= 1 ? 'há 1 ano' : `há ${anos} anos`;
}

@Pipe({ name: 'relativo' })
export class RelativoPipe implements PipeTransform {
  transform(iso: string | null | undefined, agora?: number): string {
    return tempoRelativo(iso, agora);
  }
}

/** Iniciais para o avatar: "Joaquim Manuel" → "JM". */
export function iniciais(nome: string | null | undefined): string {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}

@Pipe({ name: 'iniciais' })
export class IniciaisPipe implements PipeTransform {
  transform(nome: string | null | undefined): string {
    return iniciais(nome);
  }
}
