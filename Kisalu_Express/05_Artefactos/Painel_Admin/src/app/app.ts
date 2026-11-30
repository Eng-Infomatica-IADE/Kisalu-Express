import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  template: `
    <a class="k-saltar" href="#conteudo">Saltar para o conteúdo</a>
    <router-outlet />
  `,
})
export class App {}
