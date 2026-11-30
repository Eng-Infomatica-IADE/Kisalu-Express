import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ErroApi } from '../api/api.types';

/** Obrigatório e não só espaços. */
export const textoObrigatorio: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  String(c.value ?? '').trim() ? null : { required: true };

/** Inteiro entre min e max (inclusive). Vazio é aceite (use Validators.required para obrigar). */
export function inteiroEntre(min: number, max: number): ValidatorFn {
  return (c) => {
    const v = c.value;
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max ? null : { inteiro: { min, max } };
  };
}

/**
 * Telemóvel angolano: 9 dígitos começados por 9; aceita +244, 00244 e espaços.
 * Devolve `+244XXXXXXXXX` ou null se não for válido.
 */
export function normalizarTelemovel(valor: string | null | undefined): string | null {
  if (!valor) return null;
  let d = valor.replace(/[\s.-]/g, '');
  if (d.startsWith('+244')) d = d.slice(4);
  else if (d.startsWith('00244')) d = d.slice(5);
  else if (d.length === 12 && d.startsWith('244')) d = d.slice(3);
  return /^9\d{8}$/.test(d) ? `+244${d}` : null;
}

export const telemovelAngolano: ValidatorFn = (c) => {
  const v = String(c.value ?? '').trim();
  if (!v) return null;
  return normalizarTelemovel(v) ? null : { telemovel: true };
};

/** Mostra os `detalhes` de um 400 DADOS_INVALIDOS junto a cada campo. Devolve true se aplicou algum. */
export function aplicarErrosApi(form: FormGroup, erro: unknown): boolean {
  if (!(erro instanceof ErroApi) || !erro.detalhes?.length) return false;
  let aplicou = false;
  for (const d of erro.detalhes) {
    const c = form.get(d.campo);
    if (!c) continue;
    c.setErrors({ ...(c.errors ?? {}), api: d.mensagem });
    c.markAsTouched();
    aplicou = true;
  }
  return aplicou;
}

/** Primeira mensagem de erro de um campo, em português. */
export function erroDe(c: AbstractControl | null, mensagemPadrao?: string): string {
  const e = c?.errors;
  if (!e) return '';
  if (e['api']) return String(e['api']);
  if (e['required']) return 'Campo obrigatório.';
  if (e['email']) return 'Escreva um email válido.';
  if (e['maxlength']) return `Máximo de ${e['maxlength'].requiredLength} caracteres.`;
  if (e['minlength']) return `Mínimo de ${e['minlength'].requiredLength} caracteres.`;
  if (e['inteiro'])
    return `Escreva um número inteiro entre ${e['inteiro'].min} e ${e['inteiro'].max}.`;
  if (e['telemovel']) return 'Telemóvel angolano: 9 dígitos começados por 9.';
  return mensagemPadrao ?? 'Valor inválido.';
}
