import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { confirmar } from '../../core/ui/confirmar.dialog';
import { NotificacaoService } from '../../core/ui/notificacao.service';
import { EstadoErroComponent, VazioComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { CategoriaAdmin } from '../../shared/models';
import { CategoriaFormDialog, DadosCategoriaForm } from './categoria-form.dialog';
import { CategoriasService } from './categorias.service';

/** Calcula as alterações de ordem depois de mover uma linha: devolve só as categorias que mudaram. */
export function alteracoesDeOrdem(lista: CategoriaAdmin[]): { id: number; ordem: number }[] {
  return lista
    .map((c, i) => ({ id: c.id, ordem: i, antiga: c.ordem }))
    .filter((c) => c.ordem !== c.antiga)
    .map(({ id, ordem }) => ({ id, ordem }));
}

@Component({
  selector: 'app-categorias-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DragDropModule,
    MatTableModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    MatTooltipModule,
    IconeComponent,
    VazioComponent,
    EstadoErroComponent,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Categorias de serviço</h1>
        <p class="k-muted">Arraste as linhas para mudar a ordem em que aparecem na app.</p>
      </div>
      <div class="k-cabecalho__acoes">
        <button mat-flat-button type="button" (click)="abrirFormulario()">
          <app-icone nome="mais" [tamanho]="18" /> Nova categoria
        </button>
      </div>
    </header>

    <div class="k-cartao k-lista">
      @if (carregando()) {
        <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
      }
      @if (erro(); as e) {
        <app-estado-erro [mensagem]="e" (tentar)="carregar()" />
      } @else if (categorias().length === 0 && !carregando()) {
        <app-vazio
          mensagem="Ainda não há categorias."
          dica="Crie a primeira com o botão Nova categoria."
        />
      } @else {
        <div class="k-tabela">
          <table
            mat-table
            [dataSource]="categorias()"
            cdkDropList
            [cdkDropListData]="categorias()"
            (cdkDropListDropped)="largar($event)"
            [cdkDropListDisabled]="aOrdenar()"
            aria-label="Categorias"
          >
            <ng-container matColumnDef="ordem">
              <th mat-header-cell *matHeaderCellDef>Ordem</th>
              <td mat-cell *matCellDef="let c; let i = index">
                <span class="k-ordem">
                  <span class="k-pega" cdkDragHandle aria-hidden="true"
                    ><app-icone nome="arrastar" [tamanho]="18"
                  /></span>
                  <span class="k-numero">{{ c.ordem }}</span>
                  <span class="k-ordem__teclado">
                    <button
                      mat-icon-button
                      type="button"
                      [disabled]="i === 0 || aOrdenar()"
                      (click)="mover(i, i - 1)"
                      [attr.aria-label]="'Subir ' + c.nome"
                    >
                      ▲
                    </button>
                    <button
                      mat-icon-button
                      type="button"
                      [disabled]="i === categorias().length - 1 || aOrdenar()"
                      (click)="mover(i, i + 1)"
                      [attr.aria-label]="'Descer ' + c.nome"
                    >
                      ▼
                    </button>
                  </span>
                </span>
              </td>
            </ng-container>
            <ng-container matColumnDef="nome">
              <th mat-header-cell *matHeaderCellDef>Categoria</th>
              <td mat-cell *matCellDef="let c">
                <strong class="k-celula-titulo">{{ c.nome }}</strong>
                <span class="k-muted">{{ c.plural }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="chave">
              <th mat-header-cell *matHeaderCellDef>Chave · ícone</th>
              <td mat-cell *matCellDef="let c">
                <code class="k-codigo">{{ c.chave }}</code>
                <span class="k-muted">{{ c.icone }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="uso">
              <th mat-header-cell *matHeaderCellDef>Uso</th>
              <td mat-cell *matCellDef="let c">
                <span class="k-celula-titulo">{{ c.profissionais }} profissionais</span>
                <span class="k-muted">{{ c.pedidos }} pedidos</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="destaque">
              <th mat-header-cell *matHeaderCellDef>Destaque</th>
              <td mat-cell *matCellDef="let c">
                <mat-slide-toggle
                  [checked]="c.em_destaque"
                  (change)="alternar(c, 'em_destaque', $event.checked)"
                  [aria-label]="'Destaque de ' + c.nome"
                />
              </td>
            </ng-container>
            <ng-container matColumnDef="ativa">
              <th mat-header-cell *matHeaderCellDef>Ativa</th>
              <td mat-cell *matCellDef="let c">
                <mat-slide-toggle
                  [checked]="c.ativa"
                  (change)="alternar(c, 'ativa', $event.checked)"
                  [aria-label]="'Categoria ' + c.nome + ' ativa'"
                />
              </td>
            </ng-container>
            <ng-container matColumnDef="acoes">
              <th mat-header-cell *matHeaderCellDef><span class="k-sr">Ações</span></th>
              <td mat-cell *matCellDef="let c" class="k-celula-acoes">
                <button
                  mat-icon-button
                  type="button"
                  (click)="abrirFormulario(c)"
                  [attr.aria-label]="'Editar ' + c.nome"
                  matTooltip="Editar"
                >
                  <app-icone nome="editar" [tamanho]="18" />
                </button>
                <button
                  mat-icon-button
                  type="button"
                  (click)="apagar(c)"
                  [attr.aria-label]="'Apagar ' + c.nome"
                  matTooltip="Apagar"
                >
                  <app-icone nome="lixo" [tamanho]="18" />
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="colunas"></tr>
            <tr
              mat-row
              *matRowDef="let c; columns: colunas"
              cdkDrag
              [cdkDragData]="c"
              [class.k-linha-inativa]="!c.ativa"
            ></tr>
          </table>
        </div>
      }
    </div>
  `,
})
export default class CategoriasPage {
  private readonly servico = inject(CategoriasService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacao = inject(NotificacaoService);

  protected readonly colunas = ['ordem', 'nome', 'chave', 'uso', 'destaque', 'ativa', 'acoes'];
  protected readonly categorias = signal<CategoriaAdmin[]>([]);
  protected readonly carregando = signal(false);
  protected readonly aOrdenar = signal(false);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.servico.listar().subscribe({
      next: (l) => {
        this.categorias.set(
          [...l].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)),
        );
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erro.set(mensagemDe(e));
        this.carregando.set(false);
      },
    });
  }

  protected largar(ev: CdkDragDrop<CategoriaAdmin[]>): void {
    this.mover(ev.previousIndex, ev.currentIndex);
  }

  protected mover(de: number, para: number): void {
    if (de === para) return;
    const lista = [...this.categorias()];
    moveItemInArray(lista, de, para);
    const mudancas = alteracoesDeOrdem(lista);
    this.categorias.set(lista.map((c, i) => ({ ...c, ordem: i })));
    if (!mudancas.length) return;
    this.aOrdenar.set(true);
    forkJoin(mudancas.map((m) => this.servico.editar(m.id, { ordem: m.ordem }))).subscribe({
      next: () => {
        this.aOrdenar.set(false);
        this.notificacao.sucesso('Ordem guardada');
      },
      error: (e: unknown) => {
        this.aOrdenar.set(false);
        this.notificacao.erro(e);
        this.carregar();
      },
    });
  }

  protected alternar(c: CategoriaAdmin, campo: 'ativa' | 'em_destaque', valor: boolean): void {
    this.servico.editar(c.id, { [campo]: valor }).subscribe({
      next: (atualizada) => {
        this.substituir(atualizada);
        this.notificacao.sucesso(
          campo === 'ativa'
            ? valor
              ? 'Categoria ativada'
              : 'Categoria desativada: deixa de aparecer na app'
            : valor
              ? 'Categoria em destaque'
              : 'Categoria fora do destaque',
        );
      },
      error: (e: unknown) => {
        this.notificacao.erro(e);
        this.carregar();
      },
    });
  }

  protected abrirFormulario(c?: CategoriaAdmin): void {
    const proximaOrdem = this.categorias().reduce((m, x) => Math.max(m, x.ordem + 1), 0);
    this.dialog
      .open<CategoriaFormDialog, DadosCategoriaForm, CategoriaAdmin>(CategoriaFormDialog, {
        data: { categoria: c, proximaOrdem },
        width: '640px',
      })
      .afterClosed()
      .subscribe((r) => {
        if (!r) return;
        this.notificacao.sucesso(c ? 'Categoria guardada' : 'Categoria criada');
        this.carregar();
      });
  }

  protected apagar(c: CategoriaAdmin): void {
    confirmar(this.dialog, {
      titulo: 'Apagar categoria',
      mensagem: `Apagar "${c.nome}"? Esta ação não se pode desfazer.`,
      nota: 'Só é possível apagar categorias sem profissionais nem pedidos. Nos outros casos, desative-a.',
      confirmar: 'Apagar',
      perigo: true,
    }).subscribe((ok) => {
      if (!ok) return;
      this.servico.apagar(c.id).subscribe({
        next: () => {
          this.categorias.update((l) => l.filter((x) => x.id !== c.id));
          this.notificacao.sucesso('Categoria apagada');
        },
        error: (e: unknown) => {
          if (e instanceof ErroApi && e.codigo === 'EM_USO' && c.ativa) {
            this.notificacao.erro(e, 'Desativar').subscribe(() => this.alternar(c, 'ativa', false));
          } else {
            this.notificacao.erro(e);
          }
          this.carregar();
        },
      });
    });
  }

  private substituir(c: CategoriaAdmin): void {
    this.categorias.update((l) => l.map((x) => (x.id === c.id ? c : x)));
  }
}
