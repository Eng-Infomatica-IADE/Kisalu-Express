import { DatePipe } from '@angular/common';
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
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { mensagemDe } from '../../core/api/api.types';
import { POR_PAGINA, Pagina, atualizarQuery, paginaDaUrl } from '../../core/api/paginacao';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent, VazioComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { EstadoVerificacao, Verificacao } from '../../shared/models';
import { ESTADOS_VERIFICACAO, ROTULO_DOCUMENTO } from '../../shared/models/rotulos';
import { TelemovelPipe } from '../../shared/pipes/pipes';
import { VerificacoesService } from './verificacoes.service';

const VAZIO: Record<EstadoVerificacao, string> = {
  pendente: 'Não há verificações pendentes.',
  aprovada: 'Ainda não há verificações aprovadas.',
  rejeitada: 'Não há verificações rejeitadas.',
};

@Component({
  selector: 'app-verificacoes-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatTabsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressBarModule,
    MatTooltipModule,
    EstadoChipComponent,
    VazioComponent,
    EstadoErroComponent,
    IconeComponent,
    TelemovelPipe,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Verificações de identidade</h1>
        <p class="k-muted">
          Confirme o documento e o rosto dos profissionais antes de lhes dar o selo Verificado.
        </p>
      </div>
    </header>

    <div class="k-cartao k-lista">
      <mat-tab-group
        class="k-separadores"
        [selectedIndex]="indiceEstado()"
        (selectedIndexChange)="mudarEstado($event)"
        mat-stretch-tabs="false"
        animationDuration="0ms"
      >
        <mat-tab label="Pendentes" />
        <mat-tab label="Aprovadas" />
        <mat-tab label="Rejeitadas" />
      </mat-tab-group>

      <div class="k-filtros">
        <mat-form-field class="k-filtros__pesquisa">
          <mat-label>Pesquisar</mat-label>
          <app-icone matPrefix nome="pesquisa" [tamanho]="18" class="k-prefixo" />
          <input
            matInput
            [formControl]="pesquisa"
            placeholder="Nome, telemóvel, email ou nº do documento"
          />
        </mat-form-field>
        <button
          mat-stroked-button
          type="button"
          (click)="alternarOrdem()"
          [attr.aria-label]="
            'Ordenar: ' +
            (ordemAtual() === 'asc' ? 'mais antigas primeiro' : 'mais recentes primeiro')
          "
        >
          <app-icone nome="ordenar" [tamanho]="18" />
          {{ ordemAtual() === 'asc' ? 'Mais antigas primeiro' : 'Mais recentes primeiro' }}
        </button>
      </div>

      @if (carregando()) {
        <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
      }

      @if (erro(); as e) {
        <app-estado-erro [mensagem]="e" (tentar)="recarregar()" />
      } @else if (dados(); as d) {
        @if (d.itens.length === 0) {
          <app-vazio
            [mensagem]="mensagemVazio()"
            [dica]="q() ? 'Experimente outra pesquisa.' : undefined"
          />
        } @else {
          <div class="k-tabela">
            <table mat-table [dataSource]="d.itens" aria-label="Verificações">
              <ng-container matColumnDef="profissional">
                <th mat-header-cell *matHeaderCellDef>Profissional</th>
                <td mat-cell *matCellDef="let v">
                  <strong class="k-celula-titulo">{{ v.nome ?? 'Sem nome' }}</strong>
                  <span class="k-muted">{{ v.telemovel | telemovel }}</span>
                </td>
              </ng-container>
              <ng-container matColumnDef="documento">
                <th mat-header-cell *matHeaderCellDef>Documento</th>
                <td mat-cell *matCellDef="let v">
                  <span class="k-celula-titulo">{{ rotuloDocumento(v) }}</span>
                  <span class="k-muted">{{ v.numero_documento ?? '—' }}</span>
                  @if (v.simulada) {
                    <span class="k-chip" data-cor="neutro">Captura simulada</span>
                  }
                </td>
              </ng-container>
              <ng-container matColumnDef="submetido">
                <th mat-header-cell *matHeaderCellDef>Submetida em</th>
                <td mat-cell *matCellDef="let v">
                  {{ v.submetido_em ? (v.submetido_em | date: 'dd/MM/yyyy HH:mm') : '—' }}
                </td>
              </ng-container>
              <ng-container matColumnDef="estado">
                <th mat-header-cell *matHeaderCellDef>Estado</th>
                <td mat-cell *matCellDef="let v"><app-estado-chip [estado]="v.estado" /></td>
              </ng-container>
              <ng-container matColumnDef="revisto">
                <th mat-header-cell *matHeaderCellDef>Revista</th>
                <td mat-cell *matCellDef="let v">
                  <span class="k-celula-titulo">{{ v.revisto_por_nome ?? '—' }}</span>
                  <span class="k-muted">{{
                    v.revisto_em ? (v.revisto_em | date: 'dd/MM/yyyy HH:mm') : ''
                  }}</span>
                </td>
              </ng-container>
              <ng-container matColumnDef="motivo">
                <th mat-header-cell *matHeaderCellDef>Motivo</th>
                <td mat-cell *matCellDef="let v" class="k-celula-texto">
                  {{ v.motivo_rejeicao ?? '—' }}
                </td>
              </ng-container>
              <ng-container matColumnDef="abrir">
                <th mat-header-cell *matHeaderCellDef><span class="k-sr">Abrir</span></th>
                <td mat-cell *matCellDef="let v" class="k-celula-acao">
                  <app-icone nome="seta" [tamanho]="18" />
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="colunas()"></tr>
              <tr
                mat-row
                *matRowDef="let v; columns: colunas()"
                class="k-linha-clicavel"
                tabindex="0"
                role="link"
                [attr.aria-label]="'Abrir verificação de ' + (v.nome ?? v.telemovel)"
                (click)="abrir(v)"
                (keydown.enter)="abrir(v)"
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
export default class VerificacoesListaPage {
  // filtros e página na URL (withComponentInputBinding)
  readonly estado = input<string>();
  readonly q = input<string>();
  readonly ordem = input<string>();
  readonly pagina = input<string>();

  private readonly servico = inject(VerificacoesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly porPagina = POR_PAGINA;
  protected readonly pesquisa = new FormControl('', { nonNullable: true });
  protected readonly dados = signal<Pagina<Verificacao> | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  private sub?: Subscription;

  protected readonly estadoAtual = computed<EstadoVerificacao>(() => {
    const e = this.estado() as EstadoVerificacao;
    return ESTADOS_VERIFICACAO.includes(e) ? e : 'pendente';
  });
  protected readonly indiceEstado = computed(() => ESTADOS_VERIFICACAO.indexOf(this.estadoAtual()));
  /** por omissão: as mais antigas primeiro (é a fila de trabalho) */
  protected readonly ordemAtual = computed<'asc' | 'desc'>(() =>
    this.ordem() === 'desc' ? 'desc' : 'asc',
  );
  protected readonly paginaAtual = computed(() => paginaDaUrl(this.pagina()));
  protected readonly mensagemVazio = computed(() => VAZIO[this.estadoAtual()]);
  protected readonly colunas = computed(() =>
    this.estadoAtual() === 'pendente'
      ? ['profissional', 'documento', 'submetido', 'estado', 'abrir']
      : this.estadoAtual() === 'rejeitada'
        ? ['profissional', 'documento', 'submetido', 'estado', 'revisto', 'motivo', 'abrir']
        : ['profissional', 'documento', 'submetido', 'estado', 'revisto', 'abrir'],
  );

  constructor() {
    effect(() => {
      const filtro = {
        estado: this.estadoAtual(),
        q: this.q()?.trim() || undefined,
        ordem: this.ordemAtual(),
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

  private ultimoFiltro?: Parameters<VerificacoesService['listar']>[0];

  private carregar(filtro: Parameters<VerificacoesService['listar']>[0]): void {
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

  protected recarregar(): void {
    if (this.ultimoFiltro) this.carregar(this.ultimoFiltro);
  }

  protected rotuloDocumento(v: Verificacao): string {
    return v.tipo_documento ? ROTULO_DOCUMENTO[v.tipo_documento] : '—';
  }

  protected mudarEstado(i: number): void {
    this.navegar({ estado: ESTADOS_VERIFICACAO[i], pagina: null });
  }

  protected alternarOrdem(): void {
    this.navegar({ ordem: this.ordemAtual() === 'asc' ? 'desc' : null, pagina: null });
  }

  protected mudarPagina(e: PageEvent): void {
    this.navegar({ pagina: e.pageIndex > 0 ? e.pageIndex + 1 : null });
  }

  protected abrir(v: Verificacao): void {
    void this.router.navigate(['/verificacoes', v.id]);
  }

  private navegar(params: Record<string, string | number | null | undefined>): void {
    void atualizarQuery(this.router, this.route, params);
  }
}
