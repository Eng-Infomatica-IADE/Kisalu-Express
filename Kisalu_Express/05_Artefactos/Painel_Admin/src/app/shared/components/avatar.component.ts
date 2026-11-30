import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { API_URL, urlAbsoluta } from '../../core/api/api-url';
import { iniciais } from '../pipes/pipes';

/** Avatar redondo com a foto pública (se houver) ou as iniciais, como na app ("JM"). */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'k-avatar', '[style.--k-avatar]': 'tamanho() + "px"' },
  template: `
    @if (src() && !falhou()) {
      <img [src]="src()" alt="" (error)="falhou.set(true)" />
    } @else {
      <span aria-hidden="true">{{ letras() }}</span>
    }
  `,
})
export class AvatarComponent {
  readonly nome = input<string | null>(null);
  readonly foto = input<string | null>(null);
  readonly tamanho = input(36);

  private readonly api = inject(API_URL);
  protected readonly falhou = signal(false);
  protected readonly letras = computed(() => iniciais(this.nome()));
  protected readonly src = computed(() => {
    const f = this.foto();
    return f ? urlAbsoluta(this.api, f) : null;
  });
}
