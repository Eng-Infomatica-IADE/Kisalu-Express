import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../core/auth/auth.service';
import { LogoComponent } from '../../shared/components/logo.component';

@Component({
  selector: 'app-sem-acesso-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, LogoComponent],
  template: `
    <div class="k-sem-acesso">
      <app-logo [tamanho]="56" [invertido]="true" />
      <h1>Sem acesso</h1>
      <p class="k-muted">Esta conta não tem permissão para usar o painel de administração.</p>
      <button mat-flat-button type="button" (click)="sair()">Sair</button>
    </div>
  `,
})
export default class SemAcessoPage {
  private readonly auth = inject(AuthService);
  protected sair() {
    void this.auth.sair();
  }
}
