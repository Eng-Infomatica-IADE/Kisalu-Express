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
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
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
import { VerificacaoDetalhe } from '../../shared/models';
import { ROTULO_DOCUMENTO } from '../../shared/models/rotulos';
import { TelemovelPipe } from '../../shared/pipes/pipes';
import { InicioService } from '../inicio/inicio.service';
import {
  DadosRejeicao,
  DecidirVerificacaoDialog,
  ResultadoRejeicao,
} from './decidir-verificacao.dialog';
import { PerfilPublicoDialog } from './perfil-publico.dialog';
import { VerificacoesService } from './verificacoes.service';

@Component({
  selector: 'app-verificacao-detalhe-page',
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
    TelemovelPipe,
  ],
  template: `
    <a routerLink="/verificacoes" class="k-voltar"
      ><app-icone nome="voltar" [tamanho]="18" /> Verificações</a
    >

    @if (carregando() && !v()) {
      <mat-progress-bar mode="indeterminate" aria-label="A carregar" />
    }
    @if (erro(); as e) {
      <app-estado-erro
        [mensagem]="e.mensagem"
        [podeTentar]="!e.naoEncontrado"
        (tentar)="carregar(id())"
      />
    }

    @if (v(); as v) {
      <header class="k-cabecalho">
        <div>
          <h1>{{ v.nome ?? 'Profissional sem nome' }}</h1>
          <p class="k-cabecalho__meta">
            <app-estado-chip [estado]="v.estado" />
            @if (v.simulada) {
              <span class="k-chip" data-cor="neutro">Captura simulada</span>
            }
            @if (v.profissional.verificado) {
              <span class="k-chip" data-cor="verde"
                ><app-icone nome="escudo" [tamanho]="14" /> Verificado</span
              >
            }
            <span class="k-muted">Verificação nº {{ v.id }}</span>
          </p>
        </div>
        @if (v.estado === 'pendente') {
          <div class="k-cabecalho__acoes">
            <button
              mat-stroked-button
              type="button"
              class="k-botao-contorno-perigo"
              (click)="rejeitar(v)"
              [disabled]="aDecidir()"
            >
              <app-icone nome="x" [tamanho]="18" /> Rejeitar
            </button>
            <button mat-flat-button type="button" (click)="aprovar(v)" [disabled]="aDecidir()">
              <app-icone nome="check" [tamanho]="18" /> Aprovar
            </button>
          </div>
        }
      </header>

      <div class="k-grelha-detalhe">
        <section class="k-cartao k-bloco">
          <h2>Profissional</h2>
          <dl class="k-dl">
            <div>
              <dt>Telemóvel</dt>
              <dd>{{ v.telemovel | telemovel }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ v.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Selo Verificado</dt>
              <dd>
                {{
                  v.profissional.verificado
                    ? 'Sim, desde ' + (v.profissional.verificado_em | date: 'dd/MM/yyyy')
                    : 'Não'
                }}
              </dd>
            </div>
          </dl>
          <button mat-stroked-button type="button" (click)="verPerfil(v)">
            <app-icone nome="conta" [tamanho]="18" /> Ver perfil público
          </button>

          <h2 class="k-espaco-topo">Documento</h2>
          <dl class="k-dl">
            <div>
              <dt>Tipo</dt>
              <dd>{{ v.tipo_documento ? rotulos[v.tipo_documento] : '—' }}</dd>
            </div>
            <div>
              <dt>Número</dt>
              <dd>{{ v.numero_documento ?? '—' }}</dd>
            </div>
            <div>
              <dt>Submetida em</dt>
              <dd>{{ v.submetido_em ? (v.submetido_em | date: 'dd/MM/yyyy HH:mm') : '—' }}</dd>
            </div>
            @if (v.estado !== 'pendente') {
              <div>
                <dt>Revista por</dt>
                <dd>{{ v.revisto_por_nome ?? '—' }}</dd>
              </div>
              <div>
                <dt>Revista em</dt>
                <dd>{{ v.revisto_em ? (v.revisto_em | date: 'dd/MM/yyyy HH:mm') : '—' }}</dd>
              </div>
            }
            @if (v.motivo_rejeicao) {
              <div class="k-dl__largo">
                <dt>Motivo da rejeição</dt>
                <dd>{{ v.motivo_rejeicao }}</dd>
              </div>
            }
          </dl>
        </section>

        <section class="k-imagens" aria-label="Imagens da verificação">
          @for (img of imagens(v); track img.chave) {
            <figure class="k-cartao k-imagem">
              <figcaption>
                <span>{{ img.titulo }}</span>
                @if (img.caminho) {
                  <span class="k-imagem__acoes">
                    <button
                      mat-icon-button
                      type="button"
                      (click)="rodar(img.chave)"
                      [attr.aria-label]="'Rodar ' + img.titulo + ' 90 graus'"
                    >
                      <app-icone nome="rodar" [tamanho]="18" />
                    </button>
                    <button
                      mat-icon-button
                      type="button"
                      (click)="ampliar(img.caminho, img.alt, img.chave)"
                      [attr.aria-label]="'Ampliar ' + img.titulo"
                    >
                      <app-icone nome="ampliar" [tamanho]="18" />
                    </button>
                  </span>
                }
              </figcaption>
              <div class="k-imagem__area">
                @if (img.caminho) {
                  <app-imagem-privada
                    [caminho]="img.caminho"
                    [alt]="img.alt"
                    [rodacao]="rodacoes()[img.chave]"
                    (ampliar)="ampliar(img.caminho, img.alt, img.chave)"
                  />
                } @else {
                  <p class="k-muted">Sem imagem: captura simulada.</p>
                }
              </div>
            </figure>
          }
        </section>
      </div>
    }
  `,
})
export default class VerificacaoDetalhePage {
  readonly id = input.required({ transform: numberAttribute });

  private readonly servico = inject(VerificacoesService);
  private readonly resumo = inject(InicioService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacao = inject(NotificacaoService);
  private readonly router = inject(Router);

  protected readonly rotulos = ROTULO_DOCUMENTO;
  protected readonly v = signal<VerificacaoDetalhe | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<{ mensagem: string; naoEncontrado: boolean } | null>(null);
  protected readonly aDecidir = signal(false);
  protected readonly rodacoes = signal<Record<'documento' | 'selfie', number>>({
    documento: 0,
    selfie: 0,
  });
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
      next: (v) => {
        this.v.set(v);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.carregando.set(false);
        const naoEncontrado = e instanceof ErroApi && e.status === 404;
        this.erro.set({
          mensagem: naoEncontrado ? 'Verificação não encontrada.' : mensagemDe(e),
          naoEncontrado,
        });
      },
    });
  }

  protected imagens(v: VerificacaoDetalhe) {
    const nome = v.nome ?? 'profissional';
    return [
      {
        chave: 'documento' as const,
        titulo: 'Documento',
        caminho: v.documento_url,
        alt: `Documento de identidade de ${nome}`,
      },
      {
        chave: 'selfie' as const,
        titulo: 'Rosto (selfie)',
        caminho: v.selfie_url,
        alt: `Fotografia do rosto de ${nome}`,
      },
    ];
  }

  protected rodar(chave: 'documento' | 'selfie'): void {
    this.rodacoes.update((r) => ({ ...r, [chave]: (r[chave] + 90) % 360 }));
  }

  protected ampliar(caminho: string, alt: string, chave: 'documento' | 'selfie'): void {
    this.dialog.open<ImagemAmpliadaDialog, DadosImagemAmpliada>(ImagemAmpliadaDialog, {
      data: { caminho, alt, rodacao: this.rodacoes()[chave] },
      width: '96vw',
      maxWidth: '96vw',
      height: '92vh',
      panelClass: 'k-dialogo-imagem',
    });
  }

  protected verPerfil(v: VerificacaoDetalhe): void {
    this.dialog.open(PerfilPublicoDialog, {
      data: { profissionalId: v.profissional_id },
      position: { right: '0' },
      height: '100vh',
      width: '420px',
      maxWidth: '100vw',
      panelClass: 'k-dialogo-lateral',
    });
  }

  protected aprovar(v: VerificacaoDetalhe): void {
    confirmar(this.dialog, {
      titulo: 'Aprovar verificação',
      mensagem: 'O profissional passa a ter o selo Verificado. Confirmar?',
      nota: 'O profissional recebe uma notificação com o resultado.',
      confirmar: 'Aprovar',
    }).subscribe((ok) => {
      if (!ok) return;
      this.aDecidir.set(true);
      this.servico.decidir(v.id, { aprovar: true }).subscribe({
        next: () => this.concluir('Verificação aprovada'),
        error: (e: unknown) => {
          this.aDecidir.set(false);
          this.notificacao.erro(e);
          if (e instanceof ErroApi && e.status === 409) this.carregar(v.id);
        },
      });
    });
  }

  protected rejeitar(v: VerificacaoDetalhe): void {
    this.dialog
      .open<DecidirVerificacaoDialog, DadosRejeicao, ResultadoRejeicao>(DecidirVerificacaoDialog, {
        data: { id: v.id, nome: v.nome },
        width: '560px',
      })
      .afterClosed()
      .subscribe((r) => {
        if (!r) return;
        if ('conflito' in r) {
          this.notificacao.erro(new ErroApi(409, 'CONFLITO', r.conflito));
          this.carregar(v.id);
          return;
        }
        this.concluir('Verificação rejeitada');
      });
  }

  private concluir(mensagem: string): void {
    this.aDecidir.set(false);
    this.notificacao.sucesso(mensagem);
    this.resumo.atualizar();
    void this.router.navigate(['/verificacoes']);
  }
}
