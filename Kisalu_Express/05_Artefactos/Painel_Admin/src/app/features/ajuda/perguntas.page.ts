import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { debounceTime } from 'rxjs';
import { mensagemDe } from '../../core/api/api.types';
import { confirmar } from '../../core/ui/confirmar.dialog';
import { NotificacaoService } from '../../core/ui/notificacao.service';
import { EstadoErroComponent, VazioComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { PerguntaAdmin } from '../../shared/models';
import { DadosPerguntaForm, PerguntaFormDialog } from './pergunta-form.dialog';
import { PerguntasService } from './perguntas.service';

export interface GrupoTema {
  tema: string;
  perguntas: PerguntaAdmin[];
}

/** Agrupa por tema (ordem alfabética) e ordena as perguntas por `ordem`; filtra pelo texto. */
export function agruparPorTema(lista: PerguntaAdmin[], filtro = ''): GrupoTema[] {
  const f = filtro.trim().toLowerCase();
  const mapa = new Map<string, PerguntaAdmin[]>();
  for (const p of lista) {
    if (f && !`${p.tema} ${p.pergunta} ${p.resposta}`.toLowerCase().includes(f)) continue;
    mapa.set(p.tema, [...(mapa.get(p.tema) ?? []), p]);
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt'))
    .map(([tema, perguntas]) => ({ tema, perguntas: perguntas.sort((a, b) => a.ordem - b.ordem) }));
}

@Component({
  selector: 'app-perguntas-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    IconeComponent,
    VazioComponent,
    EstadoErroComponent,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Perguntas frequentes</h1>
        <p class="k-muted">O que aparece na Ajuda da app. Na dúvida, esconda em vez de apagar.</p>
      </div>
      <div class="k-cabecalho__acoes">
        <button mat-flat-button type="button" (click)="abrirFormulario()">
          <app-icone nome="mais" [tamanho]="18" /> Nova pergunta
        </button>
      </div>
    </header>

    <div class="k-filtros k-filtros--solto">
      <mat-form-field class="k-filtros__pesquisa">
        <mat-label>Pesquisar</mat-label>
        <app-icone matPrefix nome="pesquisa" [tamanho]="18" class="k-prefixo" />
        <input matInput [formControl]="pesquisa" placeholder="Tema, pergunta ou resposta" />
      </mat-form-field>
    </div>

    @if (carregando()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }

    @if (erro(); as e) {
      <app-estado-erro [mensagem]="e" (tentar)="carregar()" />
    } @else if (grupos().length === 0 && !carregando()) {
      <div class="k-cartao">
        <app-vazio
          [mensagem]="
            filtro() ? 'Nenhuma pergunta encontrada.' : 'Ainda não há perguntas frequentes.'
          "
        />
      </div>
    } @else {
      @for (g of grupos(); track g.tema) {
        <section class="k-tema">
          <header class="k-tema__cabecalho">
            <h2>
              {{ g.tema }}
              <span class="k-contador k-contador--neutro">{{ g.perguntas.length }}</span>
            </h2>
            <button mat-button type="button" (click)="abrirFormulario(undefined, g.tema)">
              <app-icone nome="mais" [tamanho]="16" /> Adicionar
            </button>
          </header>
          <mat-accordion multi>
            @for (p of g.perguntas; track p.id) {
              <mat-expansion-panel [class.k-linha-inativa]="!p.ativa">
                <mat-expansion-panel-header>
                  <mat-panel-title>{{ p.pergunta }}</mat-panel-title>
                  <mat-panel-description>
                    @if (!p.ativa) {
                      <span class="k-chip" data-cor="neutro">Escondida</span>
                    }
                  </mat-panel-description>
                </mat-expansion-panel-header>
                <p class="k-texto-longo">{{ p.resposta }}</p>
                <div class="k-acoes-linha">
                  <mat-slide-toggle [checked]="p.ativa" (change)="alternar(p, $event.checked)"
                    >Visível na app</mat-slide-toggle
                  >
                  <span class="k-topo__espaco"></span>
                  <button mat-button type="button" (click)="abrirFormulario(p)">
                    <app-icone nome="editar" [tamanho]="16" /> Editar
                  </button>
                  <button mat-button type="button" class="k-texto-vermelho" (click)="apagar(p)">
                    <app-icone nome="lixo" [tamanho]="16" /> Apagar
                  </button>
                </div>
              </mat-expansion-panel>
            }
          </mat-accordion>
        </section>
      }
    }
  `,
})
export default class PerguntasPage {
  private readonly servico = inject(PerguntasService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacao = inject(NotificacaoService);

  protected readonly pesquisa = new FormControl('', { nonNullable: true });
  protected readonly filtro = toSignal(this.pesquisa.valueChanges.pipe(debounceTime(200)), {
    initialValue: '',
  });
  protected readonly perguntas = signal<PerguntaAdmin[]>([]);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly grupos = computed(() => agruparPorTema(this.perguntas(), this.filtro()));
  private readonly temas = computed(() => [...new Set(this.perguntas().map((p) => p.tema))].sort());

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.servico.listar().subscribe({
      next: (l) => {
        this.perguntas.set(l);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erro.set(mensagemDe(e));
        this.carregando.set(false);
      },
    });
  }

  protected abrirFormulario(p?: PerguntaAdmin, tema?: string): void {
    this.dialog
      .open<PerguntaFormDialog, DadosPerguntaForm, PerguntaAdmin>(PerguntaFormDialog, {
        data: { pergunta: p, temas: this.temas(), tema },
        width: '680px',
      })
      .afterClosed()
      .subscribe((r) => {
        if (!r) return;
        this.notificacao.sucesso(p ? 'Pergunta guardada' : 'Pergunta criada');
        this.carregar();
      });
  }

  protected alternar(p: PerguntaAdmin, ativa: boolean): void {
    this.servico.editar(p.id, { ativa }).subscribe({
      next: (atualizada) => {
        this.perguntas.update((l) => l.map((x) => (x.id === p.id ? atualizada : x)));
        this.notificacao.sucesso(ativa ? 'Pergunta visível na app' : 'Pergunta escondida');
      },
      error: (e: unknown) => {
        this.notificacao.erro(e);
        this.carregar();
      },
    });
  }

  protected apagar(p: PerguntaAdmin): void {
    confirmar(this.dialog, {
      titulo: 'Apagar pergunta',
      mensagem: `Apagar "${p.pergunta}"? Esta ação não se pode desfazer.`,
      nota: 'Se tiver dúvidas, esconda-a em vez de apagar.',
      confirmar: 'Apagar',
      perigo: true,
    }).subscribe((ok) => {
      if (!ok) return;
      this.servico.apagar(p.id).subscribe({
        next: () => {
          this.perguntas.update((l) => l.filter((x) => x.id !== p.id));
          this.notificacao.sucesso('Pergunta apagada');
        },
        error: (e: unknown) => this.notificacao.erro(e),
      });
    });
  }
}
