import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type Tema = 'sistema' | 'claro' | 'escuro';

const CHAVE = 'kisalu.tema';
const ORDEM: readonly Tema[] = ['sistema', 'claro', 'escuro'];
const ESQUEMA: Record<Tema, string> = {
  sistema: 'light dark',
  claro: 'light',
  escuro: 'dark',
};

export const ROTULO_TEMA: Record<Tema, string> = {
  sistema: 'Tema do sistema',
  claro: 'Tema claro',
  escuro: 'Tema escuro',
};

/**
 * Escolha entre modo claro, escuro ou o do sistema. As cores em styles.scss usam
 * `light-dark()`, por isso basta mudar o `color-scheme` do <html>.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly doc = inject(DOCUMENT);
  private readonly _tema = signal<Tema>(this.ler());

  readonly tema = this._tema.asReadonly();
  readonly seguinte = computed(() => ORDEM[(ORDEM.indexOf(this._tema()) + 1) % ORDEM.length]);

  constructor() {
    // aplicar já, sem esperar pela primeira deteção de alterações (evita um flash)
    this.doc.documentElement.style.colorScheme = ESQUEMA[this._tema()];
    effect(() => {
      const tema = this._tema();
      this.doc.documentElement.style.colorScheme = ESQUEMA[tema];
      try {
        if (tema === 'sistema') localStorage.removeItem(CHAVE);
        else localStorage.setItem(CHAVE, tema);
      } catch {
        // armazenamento indisponível (modo privado): a escolha vale só para esta sessão
      }
    });
  }

  definir(tema: Tema): void {
    this._tema.set(tema);
  }

  alternar(): void {
    this._tema.set(this.seguinte());
  }

  private ler(): Tema {
    try {
      const valor = localStorage.getItem(CHAVE);
      if (valor === 'claro' || valor === 'escuro') return valor;
    } catch {
      // ignorar
    }
    return 'sistema';
  }
}
