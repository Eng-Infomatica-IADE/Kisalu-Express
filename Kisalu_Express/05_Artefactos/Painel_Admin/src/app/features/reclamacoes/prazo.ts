import { Reclamacao } from '../../shared/models';

/** A partir de quantas horas uma reclamação aberta fica a âmbar (a API marca as de 48 h). */
export const HORAS_AVISO = 24;

/** 'vermelho' se fora do prazo (calculado pela API), 'ambar' se aberta há mais de 24 h, senão null. */
export function nivelPrazo(
  r: Pick<Reclamacao, 'fora_do_prazo' | 'estado' | 'criado_em'>,
  agora = Date.now(),
): 'vermelho' | 'ambar' | null {
  if (r.fora_do_prazo) return 'vermelho';
  if (r.estado !== 'aberta') return null;
  const horas = (agora - new Date(r.criado_em).getTime()) / 3_600_000;
  return horas > HORAS_AVISO ? 'ambar' : null;
}
