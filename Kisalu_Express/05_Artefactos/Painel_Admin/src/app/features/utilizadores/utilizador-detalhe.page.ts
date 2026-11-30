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
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ErroApi, mensagemDe } from '../../core/api/api.types';
import { AuthService } from '../../core/auth/auth.service';
import { confirmar } from '../../core/ui/confirmar.dialog';
import { NotificacaoService } from '../../core/ui/notificacao.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { EstadoChipComponent } from '../../shared/components/estado-chip.component';
import { EstadoErroComponent } from '../../shared/components/estados.component';
import { IconeComponent } from '../../shared/components/icone.component';
import { UtilizadorFicha } from '../../shared/models';
import { ROTULO_PERFIL } from '../../shared/models/rotulos';
import { TelemovelPipe } from '../../shared/pipes/pipes';
import { InicioService } from '../inicio/inicio.service';
import { UtilizadoresService } from './utilizadores.service';

@Component({
  selector: 'app-utilizador-detalhe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatProgressBarModule,
    AvatarComponent,
    EstadoChipComponent,
    EstadoErroComponent,
    IconeComponent,
    TelemovelPipe,
  ],
  template: `
    <a routerLink="/utilizadores" class="k-voltar"
      ><app-icone nome="voltar" [tamanho]="18" /> Utilizadores</a
    >

    @if (carregando() && !u()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }
    @if (erro(); as e) {
      <app-estado-erro
        [mensagem]="e.mensagem"
        [podeTentar]="!e.naoEncontrado"
        (tentar)="carregar(id())"
      />
    }

    @if (u(); as u) {
      <header class="k-cabecalho">
        <div class="k-pessoa k-pessoa--grande">
          <app-avatar [nome]="u.nome" [foto]="u.foto_url" [tamanho]="64" />
          <div>
            <h1>{{ u.nome ?? 'Sem nome' }}</h1>
            <p class="k-cabecalho__meta">
              <span
                class="k-chip"
                [attr.data-cor]="u.tipo_perfil === 'admin' ? 'laranja' : 'neutro'"
                >{{ perfis[u.tipo_perfil] }}</span
              >
              <app-estado-chip [estado]="u.ativo ? 'ativa' : 'desativada'" />
              @if (u.profissional?.verificado) {
                <span class="k-chip" data-cor="verde"
                  ><app-icone nome="escudo" [tamanho]="14" /> Verificado</span
                >
              }
            </p>
          </div>
        </div>
        @if (podeAlterar()) {
          <div class="k-cabecalho__acoes">
            @if (u.ativo) {
              <button
                mat-flat-button
                type="button"
                class="k-botao-perigo"
                (click)="definirAtivo(u, false)"
                [disabled]="aGuardar()"
              >
                Desativar conta
              </button>
            } @else {
              <button
                mat-flat-button
                type="button"
                (click)="definirAtivo(u, true)"
                [disabled]="aGuardar()"
              >
                Reativar conta
              </button>
            }
          </div>
        }
      </header>

      <section class="k-grelha-kpi k-grelha-kpi--5" aria-label="Atividade">
        <div class="k-cartao k-kpi k-kpi--pequeno">
          <span>Pedidos como cliente</span
          ><strong class="k-kpi__valor">{{ u.atividade.pedidos_como_cliente }}</strong>
        </div>
        <div class="k-cartao k-kpi k-kpi--pequeno">
          <span>Serviços como profissional</span
          ><strong class="k-kpi__valor">{{ u.atividade.servicos_como_profissional }}</strong>
        </div>
        <div class="k-cartao k-kpi k-kpi--pequeno">
          <span>Reclamações feitas</span
          ><strong class="k-kpi__valor">{{ u.atividade.reclamacoes_feitas }}</strong>
        </div>
        <div class="k-cartao k-kpi k-kpi--pequeno">
          <span>Reclamações recebidas</span
          ><strong class="k-kpi__valor">{{ u.atividade.reclamacoes_recebidas }}</strong>
        </div>
        <div class="k-cartao k-kpi k-kpi--pequeno" data-testid="sessoes-ativas">
          <span>Sessões ativas</span
          ><strong class="k-kpi__valor">{{ u.atividade.sessoes_ativas }}</strong>
        </div>
      </section>

      <div class="k-grelha-detalhe">
        <section class="k-cartao k-bloco">
          <h2>Conta</h2>
          <dl class="k-dl">
            <div>
              <dt>Telemóvel</dt>
              <dd>{{ u.telemovel | telemovel }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ u.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Criada em</dt>
              <dd>{{ u.criado_em | date: 'dd/MM/yyyy HH:mm' }}</dd>
            </div>
            <div>
              <dt>Último acesso</dt>
              <dd>
                {{
                  u.ultimo_acesso_em
                    ? (u.ultimo_acesso_em | date: 'dd/MM/yyyy HH:mm')
                    : 'Nunca entrou'
                }}
              </dd>
            </div>
          </dl>
        </section>

        @if (u.profissional; as p) {
          <section class="k-cartao k-bloco">
            <h2>Profissional</h2>
            <dl class="k-dl">
              <div>
                <dt>Zona</dt>
                <dd>{{ p.zona ?? '—' }}</dd>
              </div>
              <div>
                <dt>Disponível</dt>
                <dd>{{ p.disponivel ? 'Sim' : 'Não' }}</dd>
              </div>
              <div>
                <dt>Avaliação</dt>
                <dd>
                  {{ p.media_avaliacao | number: '1.1-1' }} ({{ p.total_avaliacoes }} avaliações)
                </dd>
              </div>
              <div>
                <dt>Serviços</dt>
                <dd>{{ p.total_servicos }}</dd>
              </div>
            </dl>
            @if (u.ultima_verificacao; as uv) {
              <a mat-stroked-button [routerLink]="['/verificacoes', uv.id]">
                <app-icone nome="escudo" [tamanho]="18" /> Última verificação:
                <app-estado-chip [estado]="uv.estado" />
              </a>
            } @else {
              <p class="k-muted">Ainda não pediu verificação.</p>
            }
          </section>
        }
      </div>
    }
  `,
})
export default class UtilizadorDetalhePage {
  readonly id = input.required({ transform: numberAttribute });

  private readonly servico = inject(UtilizadoresService);
  private readonly auth = inject(AuthService);
  private readonly resumo = inject(InicioService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacao = inject(NotificacaoService);

  protected readonly perfis = ROTULO_PERFIL;
  protected readonly u = signal<UtilizadorFicha | null>(null);
  protected readonly carregando = signal(false);
  protected readonly aGuardar = signal(false);
  protected readonly erro = signal<{ mensagem: string; naoEncontrado: boolean } | null>(null);
  private sub?: Subscription;

  /** esconder a ação para contas admin e para a própria conta */
  protected readonly podeAlterar = computed(() => {
    const u = this.u();
    return !!u && u.tipo_perfil !== 'admin' && u.id !== this.auth.utilizador()?.id;
  });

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
      next: (u) => {
        this.u.set(u);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.carregando.set(false);
        const naoEncontrado = e instanceof ErroApi && e.status === 404;
        this.erro.set({
          mensagem: naoEncontrado ? 'Conta não encontrada.' : mensagemDe(e),
          naoEncontrado,
        });
      },
    });
  }

  protected definirAtivo(u: UtilizadorFicha, ativo: boolean): void {
    confirmar(this.dialog, {
      titulo: ativo ? 'Reativar conta' : 'Desativar conta',
      mensagem: ativo
        ? `${u.nome ?? 'A pessoa'} volta a conseguir entrar na app.`
        : 'A pessoa deixa de conseguir entrar e todas as sessões terminam já.',
      confirmar: ativo ? 'Reativar' : 'Desativar',
      perigo: !ativo,
    }).subscribe((ok) => {
      if (!ok) return;
      this.aGuardar.set(true);
      this.servico.definirAtivo(u.id, ativo).subscribe({
        next: (ficha) => {
          this.u.set(ficha);
          this.aGuardar.set(false);
          this.notificacao.sucesso(ativo ? 'Conta reativada' : 'Conta desativada');
          this.resumo.atualizar();
        },
        error: (e: unknown) => {
          this.aGuardar.set(false);
          this.notificacao.erro(e);
        },
      });
    });
  }
}
