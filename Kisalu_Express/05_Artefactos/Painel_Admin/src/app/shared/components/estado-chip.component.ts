import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ROTULO_ESTADO_RECLAMACAO,
  ROTULO_ESTADO_VERIFICACAO,
  rotuloEstadoPedido,
} from '../models/rotulos';

export type CorEstado = 'ambar' | 'azul' | 'verde' | 'vermelho' | 'neutro' | 'laranja';

const COR: Record<string, CorEstado> = {
  pendente: 'ambar',
  aberta: 'ambar',
  em_analise: 'azul',
  aprovada: 'verde',
  resolvida: 'verde',
  ativa: 'verde',
  rejeitada: 'vermelho',
  desativada: 'vermelho',
  // estados do pedido (CONTRATO-APP.md)
  rascunho: 'neutro',
  publicado: 'ambar',
  com_propostas: 'ambar',
  aceite: 'azul',
  a_caminho: 'azul',
  em_curso: 'azul',
  concluido: 'verde',
  cancelado: 'vermelho',
};

const ROTULOS: Record<string, string> = {
  ...ROTULO_ESTADO_VERIFICACAO,
  ...ROTULO_ESTADO_RECLAMACAO,
  ativa: 'Ativa',
  desativada: 'Desativada',
};

/** Chip de estado: cor E texto (nunca só cor). */
@Component({
  selector: 'app-estado-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="k-chip" [attr.data-cor]="corFinal()">{{ texto() }}</span>`,
})
export class EstadoChipComponent {
  readonly estado = input.required<string>();
  /** Texto a mostrar; por omissão usa os rótulos conhecidos */
  readonly rotulo = input<string>();
  readonly cor = input<CorEstado | undefined>(undefined);

  protected readonly corFinal = computed(() => this.cor() ?? COR[this.estado()] ?? 'neutro');
  protected readonly texto = computed(
    () => this.rotulo() ?? ROTULOS[this.estado()] ?? rotuloEstadoPedido(this.estado()),
  );
}
