import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { mensagemDe } from '../../core/api/api.types';
import { POR_PAGINA, Pagina, atualizarQuery, paginaDaUrl } from '../../core/api/paginacao';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent, VazioComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { TipoPerfil, UtilizadorAdmin } from '../../shared/models';
import { ROTULO_PERFIL, TIPOS_PERFIL } from '../../shared/models/rotulos';
import { TelemovelPipe } from '../../shared/pipes/pipes';
import { FiltroUtilizadores, UtilizadoresService } from './utilizadores.service';

@Component({
  selector: 'app-utilizadores-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatProgressBarModule,
    AvatarComponent,
    EstadoChipComponent,
    VazioComponent,
    EstadoErroComponent,
    IconeComponent,
    TelemovelPipe,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Utilizadores</h1>
        <p class="k-muted">Clientes, profissionais e administradores da Kisalu.</p>
      </div>
    </header>

    <div class="k-cartao k-lista">
      <div class="k-filtros">
        <mat-form-field class="k-filtros__pesquisa">
          <mat-label>Pesquisar</mat-label>
          <app-icone matPrefix nome="pesquisa" [tamanho]="18" class="k-prefixo" />
          <input matInput [formControl]="pesquisa" placeholder="Nome, email ou telemóvel" />
        </mat-form-field>
        <mat-form-field class="k-filtros__select">
          <mat-label>Perfil</mat-label>
          <mat-select
            [value]="perfilAtual() ?? ''"
            (selectionChange)="mudar('tipo_perfil', $event.value)"
          >
            <mat-option value="">Todos</mat-option>
            @for (t of perfis; track t) {
              <mat-option [value]="t">{{ rotulosPerfil[t] }}s</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field class="k-filtros__select">
          <mat-label>Estado</mat-label>
          <mat-select [value]="ativo() ?? ''" (selectionChange)="mudar('ativo', $event.value)">
            <mat-option value="">Todas</mat-option>
            <mat-option value="true">Ativas</mat-option>
            <mat-option value="false">Desativadas</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-slide-toggle
          [checked]="porVerificar()"
          (change)="alternarPorVerificar($event.checked)"
        >
          Só profissionais por verificar
        </mat-slide-toggle>
      </div>

      @if (carregando()) {
        <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
      }

      @if (erro(); as e) {
        <app-estado-erro [mensagem]="e" (tentar)="recarregar()" />
      } @else if (dados(); as d) {
        @if (d.itens.length === 0) {
          <app-vazio mensagem="Não há contas com estes filtros." />
        } @else {
          <div class="k-tabela">
            <table mat-table [dataSource]="d.itens" aria-label="Utilizadores">
              <ng-container matColumnDef="nome">
                <th mat-header-cell *matHeaderCellDef>Nome</th>
                <td mat-cell *matCellDef="let u">
                  <span class="k-pessoa">
                    <app-avatar [nome]="u.nome" [foto]="u.foto_url" />
                    <span>
                      <strong class="k-celula-titulo">{{ u.nome ?? 'Sem nome' }}</strong>
                      <span class="k-muted">{{ u.email ?? '—' }}</span>
                    </span>
                  </span>
                </td>
              </ng-container>
              <ng-container matColumnDef="telemovel">
                <th mat-header-cell *matHeaderCellDef>Telemóvel</th>
                <td mat-cell *matCellDef="let u" class="k-numero">{{ u.telemovel | telemovel }}</td>
              </ng-container>
              <ng-container matColumnDef="perfil">
                <th mat-header-cell *matHeaderCellDef>Perfil</th>
                <td mat-cell *matCellDef="let u">
                  <span
                    class="k-chip"
                    [attr.data-cor]="
                      u.tipo_perfil === 'admin'
                        ? 'laranja'
                        : u.tipo_perfil === 'profissional'
                          ? 'azul'
                          : 'neutro'
                    "
                    >{{ rotuloPerfil(u.tipo_perfil) }}</span
                  >
                  @if (u.profissional) {
                    @if (u.profissional.verificado) {
                      <span class="k-chip" data-cor="verde">Verificado</span>
                    } @else {
                      <span class="k-chip" data-cor="ambar">Por verificar</span>
                    }
                  }
                </td>
              </ng-container>
              <ng-container matColumnDef="servicos">
                <th mat-header-cell *matHeaderCellDef>Avaliação · serviços</th>
                <td mat-cell *matCellDef="let u">
                  @if (u.profissional) {
                    <span class="k-estrela"
                      ><app-icone nome="estrela" [tamanho]="14" />
                      {{ u.profissional.media_avaliacao | number: '1.1-1' }}</span
                    >
                    <span class="k-muted"> · {{ u.profissional.total_servicos }} serviços</span>
                  } @else {
                    <span class="k-muted">—</span>
                  }
                </td>
              </ng-container>
              <ng-container matColumnDef="datas">
                <th mat-header-cell *matHeaderCellDef>Criada · último acesso</th>
                <td mat-cell *matCellDef="let u">
                  <span class="k-celula-titulo">{{ u.criado_em | date: 'dd/MM/yyyy' }}</span>
                  <span class="k-muted">{{
                    u.ultimo_acesso_em
                      ? (u.ultimo_acesso_em | date: 'dd/MM/yyyy HH:mm')
                      : 'Nunca entrou'
                  }}</span>
                </td>
              </ng-container>
              <ng-container matColumnDef="estado">
                <th mat-header-cell *matHeaderCellDef>Estado</th>
                <td mat-cell *matCellDef="let u">
                  <app-estado-chip [estado]="u.ativo ? 'ativa' : 'desativada'" />
                </td>
              </ng-container>
              <ng-container matColumnDef="abrir">
                <th mat-header-cell *matHeaderCellDef><span class="k-sr">Abrir</span></th>
                <td mat-cell *matCellDef="let u" class="k-celula-acao">
                  <app-icone nome="seta" [tamanho]="18" />
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="colunas"></tr>
              <tr
                mat-row
                *matRowDef="let u; columns: colunas"
                class="k-linha-clicavel"
                tabindex="0"
                role="link"
                [attr.aria-label]="'Abrir ficha de ' + (u.nome ?? u.telemovel)"
                (click)="abrir(u)"
                (keydown.enter)="abrir(u)"
              ></tr>
            </table>
          </div>
          <mat-paginator
            [length]="d.total"
            [pageIndex]="paginaAtual() - 1"
            [pageSize]="porPagina"
            [hidePageSize]="true"
            [showFirstLastButtons]="true"
            (page)="mudarPagina($event)"
          />
        }
      }
    </div>
  `,
})
export default class UtilizadoresListaPage {
  readonly q = input<string>();
  readonly tipo_perfil = input<string>();
  readonly ativo = input<string>();
  readonly verificado = input<string>();
  readonly ordem = input<string>();
  readonly pagina = input<string>();

  private readonly servico = inject(UtilizadoresService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly porPagina = POR_PAGINA;
  protected readonly perfis = TIPOS_PERFIL;
  protected readonly rotulosPerfil = ROTULO_PERFIL;
  protected readonly colunas = [
    'nome',
    'telemovel',
    'perfil',
    'servicos',
    'datas',
    'estado',
    'abrir',
  ];
  protected readonly pesquisa = new FormControl('', { nonNullable: true });
  protected readonly dados = signal<Pagina<UtilizadorAdmin> | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  private sub?: Subscription;
  private ultimoFiltro?: FiltroUtilizadores;

  protected readonly perfilAtual = computed(() => {
    const t = this.tipo_perfil() as TipoPerfil;
    return TIPOS_PERFIL.includes(t) ? t : undefined;
  });
  protected readonly porVerificar = computed(
    () => this.perfilAtual() === 'profissional' && this.verificado() === 'false',
  );
  protected readonly paginaAtual = computed(() => paginaDaUrl(this.pagina()));

  constructor() {
    effect(() => {
      const bool = (v: string | undefined) =>
        v === 'true' ? true : v === 'false' ? false : undefined;
      const filtro: FiltroUtilizadores = {
        q: this.q()?.trim() || undefined,
        tipo_perfil: this.perfilAtual(),
        ativo: bool(this.ativo()),
        verificado: bool(this.verificado()),
        // por omissão desc: mais recentes primeiro
        ordem: this.ordem() === 'asc' ? 'asc' : 'desc',
        limit: POR_PAGINA,
        offset: (this.paginaAtual() - 1) * POR_PAGINA,
      };
      untracked(() => this.carregar(filtro));
    });
    effect(() => {
      const q = this.q() ?? '';
      untracked(() => {
        if (this.pesquisa.value !== q) this.pesquisa.setValue(q, { emitEvent: false });
      });
    });
    this.pesquisa.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => this.navegar({ q: q.trim() || null, pagina: null }));
  }

  private carregar(filtro: FiltroUtilizadores): void {
    this.ultimoFiltro = filtro;
    this.sub?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(null);
    this.sub = this.servico.listar(filtro).subscribe({
      next: (p) => {
        this.dados.set(p);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erro.set(mensagemDe(e));
        this.carregando.set(false);
      },
    });
  }

  protected rotuloPerfil(t: TipoPerfil): string {
    return ROTULO_PERFIL[t] ?? t;
  }

  protected recarregar(): void {
    if (this.ultimoFiltro) this.carregar(this.ultimoFiltro);
  }

  protected mudar(chave: 'tipo_perfil' | 'ativo', valor: string): void {
    const extra = chave === 'tipo_perfil' && valor !== 'profissional' ? { verificado: null } : {};
    this.navegar({ [chave]: valor || null, ...extra, pagina: null });
  }

  protected alternarPorVerificar(ligado: boolean): void {
    this.navegar(
      ligado
        ? { tipo_perfil: 'profissional', verificado: 'false', pagina: null }
        : { verificado: null, pagina: null },
    );
  }

  protected mudarPagina(e: PageEvent): void {
    this.navegar({ pagina: e.pageIndex > 0 ? e.pageIndex + 1 : null });
  }

  protected abrir(u: UtilizadorAdmin): void {
    void this.router.navigate(['/utilizadores', u.id]);
  }

  private navegar(params: Record<string, string | number | null | undefined>): void {
    void atualizarQuery(this.router, this.route, params);
  }
}
