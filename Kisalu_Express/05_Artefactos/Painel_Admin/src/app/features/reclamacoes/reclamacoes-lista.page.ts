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
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { mensagemDe } from '../../core/api/api.types';
import { POR_PAGINA, Pagina, atualizarQuery, paginaDaUrl } from '../../core/api/paginacao';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent, VazioComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { EstadoReclamacao, Reclamacao, TipoReclamacao } from '../../shared/models';
import {
  ESTADOS_RECLAMACAO,
  ROTULO_TIPO_RECLAMACAO,
  TIPOS_RECLAMACAO,
} from '../../shared/models/rotulos';
import { KzPipe, RelativoPipe } from '../../shared/pipes/pipes';
import { nivelPrazo } from './prazo';
import { FiltroReclamacoes, ReclamacoesService } from './reclamacoes.service';

type FiltroEstado = EstadoReclamacao | 'todas';

@Component({
  selector: 'app-reclamacoes-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatChipsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressBarModule,
    MatTooltipModule,
    EstadoChipComponent,
    VazioComponent,
    EstadoErroComponent,
    IconeComponent,
    KzPipe,
    RelativoPipe,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Reclamações</h1>
        <p class="k-muted">O compromisso com os utilizadores é responder em até 48 horas.</p>
      </div>
    </header>

    <div class="k-cartao k-lista">
      <div class="k-filtros">
        <mat-chip-listbox
          aria-label="Estado"
          [value]="estadoAtual()"
          (change)="mudarEstado($event.value)"
          [hideSingleSelectionIndicator]="true"
        >
          @for (e of opcoesEstado; track e.valor) {
            <mat-chip-option [value]="e.valor" [selectable]="estadoAtual() !== e.valor">{{
              e.rotulo
            }}</mat-chip-option>
          }
        </mat-chip-listbox>
        <mat-chip-listbox aria-label="Prazo" [hideSingleSelectionIndicator]="false">
          <mat-chip-option
            class="k-chip-prazo"
            [selected]="foraDoPrazo()"
            (selectionChange)="alternarPrazo($event.selected)"
            >Fora do prazo</mat-chip-option
          >
        </mat-chip-listbox>
      </div>

      <div class="k-filtros">
        <mat-form-field class="k-filtros__pesquisa">
          <mat-label>Pesquisar</mat-label>
          <app-icone matPrefix nome="pesquisa" [tamanho]="18" class="k-prefixo" />
          <input
            matInput
            [formControl]="pesquisa"
            placeholder="Título do pedido, descrição ou autor"
          />
        </mat-form-field>
        <mat-form-field class="k-filtros__select">
          <mat-label>Tipo</mat-label>
          <mat-select [value]="tipoAtual() ?? ''" (selectionChange)="mudarTipo($event.value)">
            <mat-option value="">Todos os tipos</mat-option>
            @for (t of tipos; track t) {
              <mat-option [value]="t">{{ rotulosTipo[t] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <button mat-stroked-button type="button" (click)="alternarOrdem()">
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
          <app-vazio mensagem="Não há reclamações com estes filtros." />
        } @else {
          <div class="k-tabela">
            <table mat-table [dataSource]="d.itens" aria-label="Reclamações">
              <ng-container matColumnDef="id">
                <th mat-header-cell *matHeaderCellDef>Nº</th>
                <td mat-cell *matCellDef="let r" class="k-numero">#{{ r.id }}</td>
              </ng-container>
              <ng-container matColumnDef="pedido">
                <th mat-header-cell *matHeaderCellDef>Pedido</th>
                <td mat-cell *matCellDef="let r">
                  <strong class="k-celula-titulo">
                    {{ r.titulo }}
                    @if (r.foto_url) {
                      <span class="k-clip" matTooltip="Tem fotografia"
                        ><app-icone nome="clip" [tamanho]="14" /><span class="k-sr"
                          >Tem fotografia</span
                        ></span
                      >
                    }
                  </strong>
                  <span class="k-muted">{{ r.autor ?? 'Autor desconhecido' }}</span>
                </td>
              </ng-container>
              <ng-container matColumnDef="tipo">
                <th mat-header-cell *matHeaderCellDef>Tipo</th>
                <td mat-cell *matCellDef="let r">{{ rotuloTipo(r.tipo) }}</td>
              </ng-container>
              <ng-container matColumnDef="criada">
                <th mat-header-cell *matHeaderCellDef>Criada</th>
                <td mat-cell *matCellDef="let r">
                  <span class="k-celula-titulo">{{ r.criado_em | date: 'dd/MM/yyyy HH:mm' }}</span>
                  @switch (prazo(r)) {
                    @case ('vermelho') {
                      <span class="k-prazo" data-cor="vermelho"
                        >Fora do prazo · {{ r.criado_em | relativo }}</span
                      >
                    }
                    @case ('ambar') {
                      <span class="k-prazo" data-cor="ambar">{{ r.criado_em | relativo }}</span>
                    }
                    @default {
                      <span class="k-muted">{{ r.criado_em | relativo }}</span>
                    }
                  }
                </td>
              </ng-container>
              <ng-container matColumnDef="valor">
                <th mat-header-cell *matHeaderCellDef class="k-direita">Valor acordado</th>
                <td mat-cell *matCellDef="let r" class="k-direita k-numero">
                  {{ r.valor_acordado === null ? '—' : (r.valor_acordado | kz) }}
                </td>
              </ng-container>
              <ng-container matColumnDef="estado">
                <th mat-header-cell *matHeaderCellDef>Estado</th>
                <td mat-cell *matCellDef="let r"><app-estado-chip [estado]="r.estado" /></td>
              </ng-container>
              <ng-container matColumnDef="abrir">
                <th mat-header-cell *matHeaderCellDef><span class="k-sr">Abrir</span></th>
                <td mat-cell *matCellDef="let r" class="k-celula-acao">
                  <app-icone nome="seta" [tamanho]="18" />
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="colunas"></tr>
              <tr
                mat-row
                *matRowDef="let r; columns: colunas"
                class="k-linha-clicavel"
                [attr.data-prazo]="prazo(r)"
                tabindex="0"
                role="link"
                [attr.aria-label]="'Abrir reclamação ' + r.id"
                (click)="abrir(r)"
                (keydown.enter)="abrir(r)"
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
export default class ReclamacoesListaPage {
  readonly estado = input<string>();
  readonly tipo = input<string>();
  readonly fora_do_prazo = input<string>();
  readonly q = input<string>();
  readonly ordem = input<string>();
  readonly pagina = input<string>();

  private readonly servico = inject(ReclamacoesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly porPagina = POR_PAGINA;
  protected readonly tipos = TIPOS_RECLAMACAO;
  protected readonly rotulosTipo = ROTULO_TIPO_RECLAMACAO;
  protected readonly opcoesEstado: { valor: FiltroEstado; rotulo: string }[] = [
    { valor: 'aberta', rotulo: 'Abertas' },
    { valor: 'em_analise', rotulo: 'Em análise' },
    { valor: 'resolvida', rotulo: 'Resolvidas' },
    { valor: 'rejeitada', rotulo: 'Rejeitadas' },
    { valor: 'todas', rotulo: 'Todas' },
  ];
  protected readonly colunas = ['id', 'pedido', 'tipo', 'criada', 'valor', 'estado', 'abrir'];

  protected readonly pesquisa = new FormControl('', { nonNullable: true });
  protected readonly dados = signal<Pagina<Reclamacao> | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  private sub?: Subscription;
  private ultimoFiltro?: FiltroReclamacoes;

  /** por omissão: Abertas */
  protected readonly estadoAtual = computed<FiltroEstado>(() => {
    const e = this.estado();
    if (e === 'todas') return 'todas';
    return ESTADOS_RECLAMACAO.includes(e as EstadoReclamacao) ? (e as EstadoReclamacao) : 'aberta';
  });
  protected readonly tipoAtual = computed(() => {
    const t = this.tipo() as TipoReclamacao;
    return TIPOS_RECLAMACAO.includes(t) ? t : undefined;
  });
  protected readonly foraDoPrazo = computed(() => this.fora_do_prazo() === 'true');
  protected readonly ordemAtual = computed<'asc' | 'desc'>(() =>
    this.ordem() === 'desc' ? 'desc' : 'asc',
  );
  protected readonly paginaAtual = computed(() => paginaDaUrl(this.pagina()));

  constructor() {
    effect(() => {
      const estado = this.estadoAtual();
      const filtro: FiltroReclamacoes = {
        estado: estado === 'todas' ? undefined : estado,
        tipo: this.tipoAtual(),
        fora_do_prazo: this.foraDoPrazo() ? true : undefined,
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

  private carregar(filtro: FiltroReclamacoes): void {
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

  protected rotuloTipo(t: TipoReclamacao): string {
    return ROTULO_TIPO_RECLAMACAO[t] ?? t;
  }

  protected prazo(r: Reclamacao) {
    return nivelPrazo(r);
  }

  protected mudarEstado(valor: FiltroEstado | undefined): void {
    if (!valor) return; // não deixar desmarcar
    this.navegar({ estado: valor === 'aberta' ? null : valor, pagina: null });
  }

  protected alternarPrazo(ativo: boolean): void {
    this.navegar({ fora_do_prazo: ativo ? 'true' : null, pagina: null });
  }

  protected mudarTipo(tipo: string): void {
    this.navegar({ tipo: tipo || null, pagina: null });
  }

  protected alternarOrdem(): void {
    this.navegar({ ordem: this.ordemAtual() === 'asc' ? 'desc' : null, pagina: null });
  }

  protected mudarPagina(e: PageEvent): void {
    this.navegar({ pagina: e.pageIndex > 0 ? e.pageIndex + 1 : null });
  }

  protected abrir(r: Reclamacao): void {
    void this.router.navigate(['/reclamacoes', r.id]);
  }

  private navegar(params: Record<string, string | number | null | undefined>): void {
    void atualizarQuery(this.router, this.route, params);
  }
}
