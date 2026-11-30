import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { InatividadeService } from '../core/auth/inatividade.service';
import { MATERIAL_PROVIDERS } from '../core/ui/material.providers';
import { ROTULO_TEMA, TemaService } from '../core/ui/tema.service';
import { InicioService } from '../features/inicio/inicio.service';
import { AvatarComponent } from '../shared/components/avatar.component';
import { IconeComponent, NomeIcone } from '../shared/components/icone.component';
import { LogoComponent } from '../shared/components/logo.component';

interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: NomeIcone;
  exato?: boolean;
  contador?: () => number | null;
  alerta?: boolean;
}

export const INTERVALO_RESUMO_MS = 60_000;

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [MATERIAL_PROVIDERS],
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatButtonModule,
    MatTooltipModule,
    IconeComponent,
    LogoComponent,
    AvatarComponent,
  ],
  template: `
    <mat-sidenav-container class="k-shell">
      <mat-sidenav
        #sidenav
        class="k-lateral"
        [mode]="estreito() ? 'over' : 'side'"
        [opened]="!estreito()"
        [fixedInViewport]="estreito()"
      >
        <a routerLink="/" class="k-marca" aria-label="Kisalu Express, Início">
          <span class="k-marca__pino"><app-logo [tamanho]="22" /></span>
          <span>
            <strong>Kisalu Express</strong>
            <small>Painel de administração</small>
          </span>
        </a>

        <nav aria-label="Navegação principal">
          <p class="k-lateral__grupo">Operação</p>
          @for (item of operacao; track item.rota) {
            <a
              class="k-nav"
              [routerLink]="item.rota"
              routerLinkActive="k-nav--ativo"
              [routerLinkActiveOptions]="{ exact: !!item.exato }"
              ariaCurrentWhenActive="page"
            >
              <app-icone [nome]="item.icone" />
              <span class="k-nav__rotulo">{{ item.rotulo }}</span>
              @if (item.contador?.(); as n) {
                <span
                  class="k-contador"
                  [class.k-contador--alerta]="item.alerta"
                  [attr.aria-label]="n + ' por tratar'"
                  >{{ n }}</span
                >
              }
            </a>
          }
          <p class="k-lateral__grupo">Gestão</p>
          @for (item of gestao; track item.rota) {
            <a
              class="k-nav"
              [routerLink]="item.rota"
              routerLinkActive="k-nav--ativo"
              ariaCurrentWhenActive="page"
            >
              <app-icone [nome]="item.icone" />
              <span class="k-nav__rotulo">{{ item.rotulo }}</span>
            </a>
          }
        </nav>

        <div class="k-lateral__fim">
          <a
            class="k-nav"
            routerLink="/conta"
            routerLinkActive="k-nav--ativo"
            ariaCurrentWhenActive="page"
          >
            <app-icone nome="conta" />
            <span class="k-nav__rotulo">Conta</span>
          </a>
          <div class="k-promo">
            <span class="k-promo__etiqueta">Confirmação por QR</span>
            <p>Quem sabe, resolve.</p>
            <small>Responda às reclamações em até 48 horas.</small>
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="k-conteudo">
        <header class="k-topo">
          @if (estreito()) {
            <button
              mat-icon-button
              type="button"
              (click)="sidenav.toggle()"
              aria-label="Abrir menu"
            >
              <app-icone nome="menu" />
            </button>
          }
          <span class="k-topo__espaco"></span>
          <button
            mat-icon-button
            type="button"
            class="k-topo__tema"
            (click)="tema.alternar()"
            [matTooltip]="
              rotuloTema[tema.tema()] +
              ' (mudar para ' +
              rotuloTema[tema.seguinte()].toLowerCase() +
              ')'
            "
            [attr.aria-label]="
              rotuloTema[tema.tema()] + '. Mudar para ' + rotuloTema[tema.seguinte()].toLowerCase()
            "
          >
            <app-icone [nome]="iconeTema[tema.tema()]" />
          </button>
          <a class="k-topo__utilizador" routerLink="/conta">
            <app-avatar [nome]="auth.utilizador()?.nome ?? null" [tamanho]="34" />
            <span>
              <strong>{{ auth.utilizador()?.nome ?? 'Administrador' }}</strong>
              <small>{{ auth.utilizador()?.email }}</small>
            </span>
          </a>
          <button mat-stroked-button type="button" class="k-topo__sair" (click)="sair()">
            <app-icone nome="sair" [tamanho]="18" /> Sair
          </button>
        </header>
        <main id="conteudo" class="k-main" tabindex="-1">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class ShellComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly rotuloTema = ROTULO_TEMA;
  protected readonly iconeTema = { sistema: 'ecra', claro: 'sol', escuro: 'lua' } as const;
  private readonly resumo = inject(InicioService);
  private readonly inatividade = inject(InatividadeService);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly sidenav = viewChild.required<MatSidenav>('sidenav');

  protected readonly estreito = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 959.98px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  private readonly pendentes = computed(() => this.resumo.resumo()?.verificacoes.pendentes ?? null);
  private readonly foraDoPrazo = computed(
    () => this.resumo.resumo()?.reclamacoes.fora_do_prazo ?? null,
  );

  protected readonly operacao: ItemMenu[] = [
    { rota: '/', rotulo: 'Início', icone: 'inicio', exato: true },
    { rota: '/verificacoes', rotulo: 'Verificações', icone: 'escudo', contador: this.pendentes },
    {
      rota: '/reclamacoes',
      rotulo: 'Reclamações',
      icone: 'reclamacao',
      contador: this.foraDoPrazo,
      alerta: true,
    },
    { rota: '/utilizadores', rotulo: 'Utilizadores', icone: 'utilizadores' },
  ];

  protected readonly gestao: ItemMenu[] = [
    { rota: '/categorias', rotulo: 'Categorias', icone: 'grelha' },
    { rota: '/perguntas', rotulo: 'Perguntas frequentes', icone: 'ajuda' },
  ];

  ngOnInit(): void {
    this.resumo.atualizar();
    this.inatividade.iniciar();

    // contadores atualizados a cada 60 s enquanto o separador está visível
    const id = setInterval(() => {
      if (this.doc.visibilityState === 'visible') this.resumo.atualizar();
    }, INTERVALO_RESUMO_MS);
    const aoMostrar = () => {
      if (this.doc.visibilityState === 'visible') this.resumo.atualizar();
    };
    this.doc.addEventListener('visibilitychange', aoMostrar);

    // em ecrãs estreitos, fechar o menu depois de navegar
    const sub = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      if (this.estreito()) void this.sidenav().close();
    });

    this.destroyRef.onDestroy(() => {
      clearInterval(id);
      this.doc.removeEventListener('visibilitychange', aoMostrar);
      sub.unsubscribe();
      this.inatividade.parar();
    });
  }

  protected sair(): void {
    void this.auth.sair();
  }
}
