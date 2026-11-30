import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { ComprovativoJSON, HistoricoPedido, PedidoJSON } from '../../shared/models';
import {
  ROTULO_METODO_CONFIRMACAO,
  ROTULO_METODO_PAGAMENTO,
  rotuloEstadoPedido,
} from '../../shared/models/rotulos';
import { KzPipe, TelemovelPipe } from '../../shared/pipes/pipes';
import { PedidosService } from './pedidos.service';

type EstadoComprovativo =
  | { tipo: 'carregando' }
  | { tipo: 'ok'; dados: ComprovativoJSON }
  | { tipo: 'sem' }
  | { tipo: 'erro'; mensagem: string };

/** "ar_cond" → "Ar cond" (o PedidoJSON só traz a chave da categoria). */
export function rotuloCategoria(chave: string | null | undefined): string {
  if (!chave) return 'Sem categoria';
  return chave.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** Lê o histórico do detalhe do pedido, cuja forma não está fixada no contrato. */
export function linhaTempo(
  h: HistoricoPedido[] | null | undefined,
): { estado: string; em: string }[] {
  if (!Array.isArray(h)) return [];
  return h
    .map((x) => ({
      estado: x.estado_novo ?? x.estado ?? '',
      em: x.em ?? x.criado_em ?? x.data ?? '',
    }))
    .filter((x) => x.estado && x.em);
}

/** Pedido em modo leitura, para contexto das reclamações (GET /pedidos/:id e /comprovativo). */
@Component({
  selector: 'app-pedido-detalhe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatProgressBarModule,
    EstadoChipComponent,
    EstadoErroComponent,
    IconeComponent,
    KzPipe,
    TelemovelPipe,
  ],
  template: `
    <a routerLink="/reclamacoes" class="k-voltar"
      ><app-icone nome="voltar" [tamanho]="18" /> Reclamações</a
    >

    @if (carregando() && !p()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }
    @if (erro(); as e) {
      <app-estado-erro
        [mensagem]="e.mensagem"
        [podeTentar]="!e.naoEncontrado"
        (tentar)="carregar(id())"
      />
    }

    @if (p(); as p) {
      <header class="k-cabecalho">
        <div>
          <p class="k-sobretitulo">Pedido #{{ p.id }} · {{ categoria() }}</p>
          <h1>{{ p.titulo }}</h1>
          <p class="k-cabecalho__meta">
            <app-estado-chip [estado]="p.estado" [rotulo]="rotuloEstado(p.estado)" />
            <span class="k-muted">Criado em {{ p.criado_em | date: 'dd/MM/yyyy HH:mm' }}</span>
          </p>
        </div>
      </header>

      <div class="k-grelha-detalhe">
        <div class="k-coluna">
          <section class="k-cartao k-bloco">
            <h2>Detalhes</h2>
            @if (p.descricao) {
              <p class="k-texto-longo">{{ p.descricao }}</p>
            }
            <dl class="k-dl k-espaco-topo">
              <div>
                <dt>Zona</dt>
                <dd>{{ p.zona ?? '—' }}</dd>
              </div>
              <div>
                <dt>Para quando</dt>
                <dd>
                  {{
                    p.data_pretendida
                      ? (p.data_pretendida | date: 'dd/MM/yyyy HH:mm')
                      : 'O mais cedo possível'
                  }}
                </dd>
              </div>
              <div>
                <dt>Valor acordado</dt>
                <dd>{{ p.valor_acordado === null ? '—' : (p.valor_acordado | kz) }}</dd>
              </div>
              <div>
                <dt>Propostas</dt>
                <dd>{{ p.total_propostas ?? p.propostas.length }}</dd>
              </div>
              <div>
                <dt>Fotografias</dt>
                <dd>{{ p.num_fotos }}</dd>
              </div>
              @if (p.concluido_em) {
                <div>
                  <dt>Concluído em</dt>
                  <dd>{{ p.concluido_em | date: 'dd/MM/yyyy HH:mm' }}</dd>
                </div>
              }
              <div>
                <dt>Avaliado pelo cliente</dt>
                <dd>{{ p.avaliado ? 'Sim' : 'Não' }}</dd>
              </div>
              <div>
                <dt>Ainda aceita reclamações</dt>
                <dd>{{ p.pode_reclamar ? 'Sim' : 'Não' }}</dd>
              </div>
            </dl>
          </section>

          @if (p.propostas.length) {
            <section class="k-cartao k-bloco">
              <h2>Propostas</h2>
              <ul class="k-propostas">
                @for (pr of p.propostas; track pr.id) {
                  <li [class.k-propostas--aceite]="pr.id === p.proposta_aceite_id">
                    <div>
                      <strong>{{ pr.profissional.nome ?? 'Profissional' }}</strong>
                      <span class="k-muted">
                        Mão de obra {{ pr.componentes.mao_de_obra | kz }} · material
                        {{ pr.componentes.material | kz }} · deslocação
                        {{ pr.componentes.deslocacao | kz }}
                      </span>
                      @if (pr.material_detalhe) {
                        <span class="k-muted">Material: {{ pr.material_detalhe }}</span>
                      }
                    </div>
                    <div class="k-propostas__valor">
                      <strong class="k-numero">{{ pr.valor_total | kz }}</strong>
                      @if (pr.id === p.proposta_aceite_id) {
                        <span class="k-chip" data-cor="verde">Aceite</span>
                      }
                    </div>
                  </li>
                }
              </ul>
            </section>
          }

          @if (historico().length) {
            <section class="k-cartao k-bloco">
              <h2>Linha temporal</h2>
              <ol class="k-linha-tempo">
                @for (h of historico(); track $index) {
                  <li>
                    <strong>{{ rotuloEstado(h.estado) }}</strong>
                    <span class="k-muted">{{ h.em | date: 'dd/MM/yyyy HH:mm' }}</span>
                  </li>
                }
              </ol>
            </section>
          }
        </div>

        <div class="k-coluna">
          <section class="k-cartao k-bloco">
            <h2>Cliente</h2>
            @if (p.contacto_cliente; as c) {
              @if (p.cliente?.id; as clienteId) {
                <a class="k-celula-titulo" [routerLink]="['/utilizadores', clienteId]">{{
                  c.nome ?? 'Sem nome'
                }}</a>
              } @else {
                <p class="k-celula-titulo">{{ c.nome ?? 'Sem nome' }}</p>
              }
              @if (c.telemovel) {
                <p class="k-contacto">
                  <app-icone nome="telefone" [tamanho]="14" />
                  <a [href]="'tel:' + c.telemovel">{{ c.telemovel | telemovel }}</a>
                </p>
              }
              <dl class="k-dl k-espaco-topo">
                <div class="k-dl__largo">
                  <dt>Morada</dt>
                  <dd>{{ c.morada ?? '—' }}</dd>
                </div>
                @if (c.ponto_referencia) {
                  <div class="k-dl__largo">
                    <dt>Ponto de referência</dt>
                    <dd>{{ c.ponto_referencia }}</dd>
                  </div>
                }
                <div class="k-dl__largo">
                  <dt>Município</dt>
                  <dd>{{ localidade() }}</dd>
                </div>
              </dl>
            } @else {
              <p class="k-muted">Sem contacto do cliente.</p>
            }
          </section>

          <section class="k-cartao k-bloco">
            <h2>Profissional aceite</h2>
            @if (p.profissional; as prof) {
              <p class="k-celula-titulo">
                {{ prof.nome ?? 'Sem nome' }}
                @if (prof.verificado) {
                  <span class="k-chip" data-cor="verde"
                    ><app-icone nome="escudo" [tamanho]="14" /> Verificado</span
                  >
                }
              </p>
              <p class="k-muted">
                {{ prof.categoria ?? '—' }}
                @if (prof.rating !== null) {
                  · ★ {{ prof.rating | number: '1.1-1' }} ({{ prof.num_avaliacoes }} avaliações)
                }
              </p>
            } @else {
              <p class="k-muted">Ainda sem proposta aceite.</p>
            }
          </section>

          <section class="k-cartao k-bloco" id="comprovativo">
            <h2>Comprovativo</h2>
            @switch (comprovativo().tipo) {
              @case ('carregando') {
                <mat-progress-bar mode="indeterminate" aria-label="A carregar comprovativo" />
              }
              @case ('sem') {
                <p class="k-muted">Sem comprovativo: o serviço ainda não foi confirmado.</p>
              }
              @case ('erro') {
                <p class="k-aviso k-aviso--erro" role="alert">{{ erroComprovativo() }}</p>
              }
              @case ('ok') {
                @if (comprovativoOk(); as c) {
                  <dl class="k-dl">
                    <div class="k-dl__largo">
                      <dt>Número</dt>
                      <dd class="k-numero">{{ c.numero_comprovativo }}</dd>
                    </div>
                    <div>
                      <dt>Valor</dt>
                      <dd>{{ c.valor_kz | kz }}</dd>
                    </div>
                    <div>
                      <dt>Pagamento</dt>
                      <dd>{{ rotulo(pagamentos, c.metodo_pagamento) }}</dd>
                    </div>
                    <div>
                      <dt>Confirmado com</dt>
                      <dd>{{ rotulo(confirmacoes, c.metodo_confirmacao) }}</dd>
                    </div>
                    <div>
                      <dt>Confirmado em</dt>
                      <dd>{{ c.confirmado_em | date: 'dd/MM/yyyy HH:mm' }}</dd>
                    </div>
                  </dl>
                }
              }
            }
          </section>
        </div>
      </div>
    }
  `,
})
export default class PedidoDetalhePage {
  readonly id = input.required({ transform: numberAttribute });

  private readonly servico = inject(PedidosService);

  protected readonly p = signal<PedidoJSON | null>(null);
  protected readonly comprovativo = signal<EstadoComprovativo>({ tipo: 'carregando' });
  protected readonly carregando = signal(false);
  protected readonly erro = signal<{ mensagem: string; naoEncontrado: boolean } | null>(null);
  protected readonly rotuloEstado = rotuloEstadoPedido;
  protected readonly pagamentos = ROTULO_METODO_PAGAMENTO;
  protected readonly confirmacoes = ROTULO_METODO_CONFIRMACAO;
  private subs: Subscription[] = [];

  protected rotulo(rotulos: Record<string, string>, chave: string): string {
    return Object.hasOwn(rotulos, chave) ? rotulos[chave] : chave;
  }

  /** O PedidoJSON só traz a chave; o profissional aceite pode dar o nome da categoria. */
  protected readonly categoria = computed(() => {
    const p = this.p();
    if (!p) return '';
    const prof = p.profissional;
    if (prof?.categoria && prof.categoria_chave === p.categoria_chave) return prof.categoria;
    return rotuloCategoria(p.categoria_chave);
  });
  protected readonly localidade = computed(() => {
    const c = this.p()?.contacto_cliente;
    const partes = [c?.municipio ?? c?.zona, c?.provincia].filter(Boolean);
    return partes.length ? partes.join(', ') : '—';
  });
  protected readonly historico = computed(() => linhaTempo(this.p()?.historico));
  protected readonly comprovativoOk = computed(() => {
    const c = this.comprovativo();
    return c.tipo === 'ok' ? c.dados : null;
  });
  protected readonly erroComprovativo = computed(() => {
    const c = this.comprovativo();
    return c.tipo === 'erro' ? c.mensagem : '';
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  carregar(id: number): void {
    this.subs.forEach((s) => s.unsubscribe());
    this.carregando.set(true);
    this.erro.set(null);
    this.comprovativo.set({ tipo: 'carregando' });
    this.subs = [
      this.servico.obter(id).subscribe({
        next: (p) => {
          this.p.set({ ...p, propostas: p.propostas ?? [] });
          this.carregando.set(false);
        },
        error: (e: unknown) => {
          this.carregando.set(false);
          const naoEncontrado = e instanceof ErroApi && e.status === 404;
          this.erro.set({
            mensagem: naoEncontrado ? 'Pedido não encontrado.' : mensagemDe(e),
            naoEncontrado,
          });
        },
      }),
      this.servico.comprovativo(id).subscribe({
        next: (c) => this.comprovativo.set({ tipo: 'ok', dados: c }),
        error: (e: unknown) =>
          this.comprovativo.set(
            e instanceof ErroApi && e.status === 404
              ? { tipo: 'sem' }
              : { tipo: 'erro', mensagem: mensagemDe(e) },
          ),
      }),
    ];
  }
}
