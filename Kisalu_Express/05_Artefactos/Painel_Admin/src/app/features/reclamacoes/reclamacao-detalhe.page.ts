import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Observable, Subscription, of } from 'rxjs';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { confirmar } from '../../core/ui/confirmar.dialog';
import { NotificacaoService } from '../../core/ui/notificacao.service';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import {
  DadosImagemAmpliada,
  ImagemAmpliadaDialog,
  ImagemPrivadaComponent,
} from '../../shared/components/imagem-privada.component';
import { Contacto, EstadoReclamacaoAlvo, ReclamacaoDetalhe } from '../../shared/models';
import { ROTULO_TIPO_RECLAMACAO } from '../../shared/models/rotulos';
import { KzPipe, RelativoPipe, TelemovelPipe } from '../../shared/pipes/pipes';
import { InicioService } from '../inicio/inicio.service';
import {
  AtualizarReclamacaoDialog,
  DadosAtualizarReclamacao,
  ResultadoAtualizarReclamacao,
} from './atualizar-reclamacao.dialog';
import { nivelPrazo } from './prazo';
import { ReclamacoesService } from './reclamacoes.service';

@Component({
  selector: 'app-reclamacao-detalhe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatProgressBarModule,
    EstadoChipComponent,
    EstadoErroComponent,
    IconeComponent,
    ImagemPrivadaComponent,
    KzPipe,
    RelativoPipe,
    TelemovelPipe,
  ],
  template: `
    <a routerLink="/reclamacoes" class="k-voltar"
      ><app-icone nome="voltar" [tamanho]="18" /> Reclamações</a
    >

    @if (carregando() && !r()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }
    @if (erro(); as e) {
      <app-estado-erro
        [mensagem]="e.mensagem"
        [podeTentar]="!e.naoEncontrado"
        (tentar)="carregar(id())"
      />
    }

    @if (r(); as r) {
      <header class="k-cabecalho">
        <div>
          <p class="k-sobretitulo">Reclamação #{{ r.id }} · {{ tipos[r.tipo] }}</p>
          <h1>{{ r.titulo }}</h1>
          <p class="k-cabecalho__meta">
            <app-estado-chip [estado]="r.estado" />
            @switch (prazo(r)) {
              @case ('vermelho') {
                <span class="k-chip" data-cor="vermelho">Fora do prazo de 48 h</span>
              }
              @case ('ambar') {
                <span class="k-chip" data-cor="ambar">Aberta há mais de 24 h</span>
              }
            }
            <span class="k-muted"
              >Criada {{ r.criado_em | relativo }} por {{ r.autor ?? 'autor desconhecido' }}</span
            >
          </p>
        </div>
        <div class="k-cabecalho__acoes">
          @if (r.estado !== 'em_analise') {
            <button mat-stroked-button type="button" (click)="atualizar(r, 'em_analise')">
              Pôr em análise
            </button>
          }
          <button
            mat-stroked-button
            type="button"
            class="k-botao-contorno-perigo"
            (click)="atualizar(r, 'rejeitada')"
          >
            Rejeitar
          </button>
          <button mat-flat-button type="button" (click)="atualizar(r, 'resolvida')">
            <app-icone nome="check" [tamanho]="18" /> Resolver
          </button>
        </div>
      </header>

      <div class="k-grelha-detalhe">
        <div class="k-coluna">
          <section class="k-cartao k-bloco">
            <h2>Descrição</h2>
            <!-- texto do utilizador: só interpolação, nunca [innerHTML] -->
            <p class="k-texto-longo">{{ r.descricao }}</p>
          </section>

          @if (r.foto_url) {
            <figure class="k-cartao k-imagem">
              <figcaption>
                <span>Fotografia enviada</span>
                <button
                  mat-icon-button
                  type="button"
                  (click)="ampliar(r)"
                  aria-label="Ampliar fotografia"
                >
                  <app-icone nome="ampliar" [tamanho]="18" />
                </button>
              </figcaption>
              <div class="k-imagem__area">
                <app-imagem-privada
                  [caminho]="r.foto_url"
                  [alt]="'Fotografia da reclamação ' + r.id"
                  (ampliar)="ampliar(r)"
                />
              </div>
            </figure>
          }

          <section class="k-cartao k-bloco">
            <h2>Resolução</h2>
            @if (r.resolucao) {
              <p class="k-texto-longo">{{ r.resolucao }}</p>
              <p class="k-muted">
                @if (r.resolvida_em) {
                  Em {{ r.resolvida_em | date: 'dd/MM/yyyy HH:mm' }} ·
                }
                Última atualização por {{ r.revisto_por_nome ?? '—' }}
              </p>
            } @else {
              <p class="k-muted">Ainda sem resolução.</p>
            }
          </section>
        </div>

        <div class="k-coluna">
          <section class="k-cartao k-bloco">
            <h2>Pedido</h2>
            <dl class="k-dl">
              <div>
                <dt>Estado do pedido</dt>
                <dd><app-estado-chip [estado]="r.estado_pedido" /></dd>
              </div>
              <div>
                <dt>Valor acordado</dt>
                <dd>{{ r.valor_acordado === null ? '—' : (r.valor_acordado | kz) }}</dd>
              </div>
              <div>
                <dt>Comprovativo</dt>
                <dd>{{ r.numero_comprovativo ?? 'Sem comprovativo' }}</dd>
              </div>
            </dl>
            <div class="k-acoes-linha">
              <a mat-stroked-button [routerLink]="['/pedidos', r.pedido_id]">
                <app-icone nome="pedidos" [tamanho]="18" /> Ver pedido
              </a>
              @if (r.numero_comprovativo) {
                <a
                  mat-stroked-button
                  [routerLink]="['/pedidos', r.pedido_id]"
                  fragment="comprovativo"
                >
                  <app-icone nome="qr" [tamanho]="18" /> Ver comprovativo
                </a>
              }
            </div>
          </section>

          <section class="k-cartao k-bloco">
            <h2>Partes</h2>
            @for (p of partes(r); track p.papel) {
              <div class="k-parte">
                <p class="k-rotulo-pequeno">{{ p.papel }}</p>
                @if (p.contacto; as c) {
                  <a class="k-celula-titulo" [routerLink]="['/utilizadores', c.id]">{{
                    c.nome ?? 'Sem nome'
                  }}</a>
                  <p class="k-contacto">
                    <app-icone nome="telefone" [tamanho]="14" />
                    <a [href]="'tel:' + c.telemovel">{{ c.telemovel | telemovel }}</a>
                  </p>
                  @if (c.email) {
                    <p class="k-contacto">
                      <app-icone nome="email" [tamanho]="14" />
                      <a [href]="'mailto:' + c.email">{{ c.email }}</a>
                    </p>
                  }
                } @else {
                  <p class="k-muted">Sem profissional: o pedido não tem proposta aceite.</p>
                }
              </div>
            }
          </section>
        </div>
      </div>
    }
  `,
})
export default class ReclamacaoDetalhePage {
  readonly id = input.required({ transform: numberAttribute });

  private readonly servico = inject(ReclamacoesService);
  private readonly resumo = inject(InicioService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacao = inject(NotificacaoService);

  protected readonly tipos = ROTULO_TIPO_RECLAMACAO;
  protected readonly r = signal<ReclamacaoDetalhe | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<{ mensagem: string; naoEncontrado: boolean } | null>(null);
  private sub?: Subscription;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  carregar(id: number): void {
    this.sub?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(null);
    this.sub = this.servico.obter(id).subscribe({
      next: (r) => {
        this.r.set(r);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.carregando.set(false);
        const naoEncontrado = e instanceof ErroApi && e.status === 404;
        this.erro.set({
          mensagem: naoEncontrado ? 'Reclamação não encontrada.' : mensagemDe(e),
          naoEncontrado,
        });
      },
    });
  }

  protected prazo(r: ReclamacaoDetalhe) {
    return nivelPrazo(r);
  }

  protected partes(r: ReclamacaoDetalhe): { papel: string; contacto: Contacto | null }[] {
    return [
      { papel: 'Cliente', contacto: r.cliente },
      { papel: 'Profissional', contacto: r.profissional },
    ];
  }

  protected ampliar(r: ReclamacaoDetalhe): void {
    if (!r.foto_url) return;
    this.dialog.open<ImagemAmpliadaDialog, DadosImagemAmpliada>(ImagemAmpliadaDialog, {
      data: { caminho: r.foto_url, alt: `Fotografia da reclamação ${r.id}` },
      width: '96vw',
      maxWidth: '96vw',
      height: '92vh',
      panelClass: 'k-dialogo-imagem',
    });
  }

  protected atualizar(r: ReclamacaoDetalhe, estado: EstadoReclamacaoAlvo): void {
    // reabrir uma reclamação já fechada pede confirmação
    const fechada = r.estado === 'resolvida' || r.estado === 'rejeitada';
    const pergunta$: Observable<boolean> = fechada
      ? confirmar(this.dialog, {
          titulo: 'Reclamação já fechada',
          mensagem: `Esta reclamação já está ${r.estado}. Quer mudar o estado mesmo assim?`,
          confirmar: 'Continuar',
        })
      : of(true);

    pergunta$.subscribe((ok) => {
      if (!ok) return;
      this.dialog
        .open<AtualizarReclamacaoDialog, DadosAtualizarReclamacao, ResultadoAtualizarReclamacao>(
          AtualizarReclamacaoDialog,
          { data: { reclamacao: r, estado }, width: '600px' },
        )
        .afterClosed()
        .subscribe((res) => {
          if (!res) return;
          if ('conflito' in res) {
            this.notificacao.erro(new ErroApi(409, 'CONFLITO', res.conflito));
          } else {
            this.notificacao.sucesso('Reclamação atualizada');
            this.resumo.atualizar();
          }
          this.carregar(r.id);
        });
    });
  }
}
