import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { EstadoErroComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { KzPipe, RelativoPipe, agruparMilhares } from '../../shared/pipes/pipes';
import { InicioService } from './inicio.service';

interface Barra {
  rotulo: string;
  valor: number;
  altura: number;
  destaque: boolean;
}

@Component({
  selector: 'app-inicio-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatProgressBarModule,
    MatTooltipModule,
    IconeComponent,
    EstadoErroComponent,
    KzPipe,
    RelativoPipe,
  ],
  template: `
    <header class="k-cabecalho">
      <div>
        <h1>Início</h1>
        <p class="k-muted">
          {{ hoje | date: "EEEE, d 'de' MMMM" }}
          @if (servico.atualizadoEm(); as em) {
            · atualizado às {{ em | date: 'HH:mm' }}
          }
        </p>
      </div>
      <div class="k-cabecalho__acoes">
        <button
          mat-stroked-button
          type="button"
          (click)="servico.atualizar()"
          [disabled]="servico.carregando()"
        >
          <app-icone nome="atualizar" [tamanho]="18" /> Atualizar
        </button>
      </div>
    </header>

    @if (servico.carregando() && !r()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar o resumo" />
    }

    @if (servico.erro() && !r()) {
      <app-estado-erro [mensagem]="servico.erro()!.message" (tentar)="servico.atualizar()" />
    }

    @if (r(); as r) {
      <section class="k-grelha-kpi" aria-label="Números do dia">
        <a class="k-cartao k-kpi" routerLink="/verificacoes" data-testid="kpi-verificacoes">
          <span class="k-kpi__topo">
            <span>Verificações pendentes</span>
            <span class="k-kpi__icone"><app-icone nome="escudo" /></span>
          </span>
          <strong class="k-kpi__valor">{{ r.verificacoes.pendentes }}</strong>
          <span class="k-kpi__nota">
            @if (r.verificacoes.mais_antiga_em) {
              A mais antiga {{ r.verificacoes.mais_antiga_em | relativo }}
            } @else {
              Fila em dia
            }
          </span>
        </a>

        <a
          class="k-cartao k-kpi"
          [class.k-kpi--alerta]="r.reclamacoes.fora_do_prazo > 0"
          routerLink="/reclamacoes"
          [queryParams]="{ fora_do_prazo: 'true', estado: 'todas' }"
          data-testid="kpi-fora-prazo"
        >
          <span class="k-kpi__topo">
            <span>Reclamações fora do prazo</span>
            <span class="k-kpi__icone"><app-icone nome="relogio" /></span>
          </span>
          <strong class="k-kpi__valor">{{ r.reclamacoes.fora_do_prazo }}</strong>
          <span class="k-kpi__nota">Sem resposta há mais de {{ r.reclamacoes.prazo_horas }} h</span>
        </a>

        <a
          class="k-cartao k-kpi"
          routerLink="/reclamacoes"
          [queryParams]="{ estado: 'aberta' }"
          data-testid="kpi-reclamacoes"
        >
          <span class="k-kpi__topo">
            <span>Reclamações abertas</span>
            <span class="k-kpi__icone"><app-icone nome="reclamacao" /></span>
          </span>
          <strong class="k-kpi__valor">{{ r.reclamacoes.abertas }}</strong>
          <span class="k-kpi__nota">{{ r.reclamacoes.em_analise }} em análise</span>
        </a>

        <div class="k-cartao k-kpi k-kpi--escuro" data-testid="kpi-servicos">
          <span class="k-kpi__topo">
            <span>Serviços confirmados este mês</span>
            <span class="k-kpi__icone"><app-icone nome="qr" /></span>
          </span>
          <strong class="k-kpi__valor">{{ r.servicos_mes.confirmados }}</strong>
          <span class="k-kpi__nota">{{ r.servicos_mes.valor_total | kz }} em serviços</span>
        </div>
      </section>

      <section class="k-grelha-2">
        <article class="k-cartao k-bloco">
          <header class="k-bloco__cabecalho">
            <h2>Pedidos</h2>
            <span class="k-muted">em curso e últimos 30 dias</span>
          </header>
          <div class="k-barras" role="list">
            @for (b of barras(); track b.rotulo) {
              <div
                class="k-barras__item"
                role="listitem"
                [attr.aria-label]="b.rotulo + ': ' + b.valor"
              >
                <span class="k-barras__valor">{{ b.valor }}</span>
                <span class="k-barras__coluna">
                  <span
                    class="k-barras__barra"
                    [class.k-barras__barra--destaque]="b.destaque"
                    [style.height.%]="b.altura"
                  ></span>
                </span>
                <span class="k-barras__rotulo">{{ b.rotulo }}</span>
              </div>
            }
          </div>
        </article>

        <a class="k-cartao k-bloco k-bloco--link" routerLink="/utilizadores">
          <header class="k-bloco__cabecalho">
            <h2>Contas</h2>
            <span class="k-chip" data-cor="verde">+{{ r.contas.novas_7_dias }} em 7 dias</span>
          </header>
          <strong class="k-bloco__grande">{{ totalContas() }}</strong>
          <span class="k-muted">contas no total</span>
          <div class="k-segmentos" aria-hidden="true">
            <span [style.flex-grow]="r.contas.clientes || 0.001" class="k-segmentos--1"></span>
            <span [style.flex-grow]="r.contas.profissionais || 0.001" class="k-segmentos--2"></span>
            <span [style.flex-grow]="r.contas.admins || 0.001" class="k-segmentos--3"></span>
          </div>
          <dl class="k-legenda">
            <div>
              <dt><i class="k-segmentos--1"></i>Clientes</dt>
              <dd>{{ milhares(r.contas.clientes) }}</dd>
            </div>
            <div>
              <dt><i class="k-segmentos--2"></i>Profissionais</dt>
              <dd>{{ milhares(r.contas.profissionais) }}</dd>
            </div>
            <div>
              <dt><i class="k-segmentos--3"></i>Admins</dt>
              <dd>{{ r.contas.admins }}</dd>
            </div>
          </dl>
          <p class="k-bloco__rodape">
            <span>{{ r.profissionais.verificados }} profissionais verificados</span>
            <span>{{ r.profissionais.disponiveis }} disponíveis agora</span>
            <span [class.k-texto-vermelho]="r.contas.desativadas > 0"
              >{{ r.contas.desativadas }} desativadas</span
            >
          </p>
        </a>
      </section>
    }
  `,
})
export default class InicioPage {
  protected readonly servico = inject(InicioService);
  protected readonly r = this.servico.resumo;
  protected readonly hoje = new Date();
  protected readonly milhares = agruparMilhares;

  protected readonly totalContas = computed(() => {
    const c = this.r()?.contas;
    return c ? agruparMilhares(c.clientes + c.profissionais + c.admins) : '0';
  });

  protected readonly barras = computed<Barra[]>(() => {
    const p = this.r()?.pedidos;
    if (!p) return [];
    const dados = [
      { rotulo: 'A aguardar propostas', valor: p.a_aguardar_propostas },
      { rotulo: 'Em curso', valor: p.em_curso },
      { rotulo: 'Concluídos (30 d)', valor: p.concluidos_30_dias },
      { rotulo: 'Cancelados (30 d)', valor: p.cancelados_30_dias },
    ];
    const max = Math.max(1, ...dados.map((d) => d.valor));
    return dados.map((d) => ({
      ...d,
      altura: Math.max(4, Math.round((d.valor / max) * 100)),
      destaque: d.valor === max && d.valor > 0,
    }));
  });

  constructor() {
    // atualizar ao entrar no ecrã (o Shell volta a atualizar a cada 60 s)
    this.servico.atualizar();
  }
}
