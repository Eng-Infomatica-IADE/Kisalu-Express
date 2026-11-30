// Modelos da API. Os nomes dos campos são exatamente os da API (snake_case), para baterem com o Swagger.

// ---------- conta ----------
export type TipoPerfil = 'cliente' | 'profissional' | 'admin';

export interface Eu {
  id: number;
  nome: string | null;
  telemovel: string;
  email: string | null;
  foto_url: string | null;
  tipo_perfil: TipoPerfil;
  perfil_ativo: TipoPerfil;
  zona: string | null;
  tem_novidades: boolean;
  moradas_guardadas: number;
  favoritos: number;
  criado_em: string;
  profissional: null | Record<string, unknown>; // sempre null para o admin
}

export interface LoginAdminResposta {
  token: string;
  perfil_ativo: 'admin';
  expira_em_horas: number;
  utilizador: Eu;
}

export interface EuAtualizar {
  nome?: string;
  email?: string;
  telemovel?: string;
}

// ---------- verificações ----------
export type EstadoVerificacao = 'pendente' | 'aprovada' | 'rejeitada';
export type TipoDocumento = 'bilhete_identidade' | 'passaporte' | 'cartao_residente';

export interface Verificacao {
  id: number;
  profissional_id: number;
  nome: string | null;
  telemovel: string;
  email: string | null;
  tipo_documento: TipoDocumento | null;
  numero_documento: string | null;
  /** Caminho relativo à raiz do servidor, ex.: /api/admin/verificacoes/7/documento; null se simulada */
  documento_url: string | null;
  selfie_url: string | null;
  /** true quando o documento ou a selfie foram simulados (ambiente de demonstração) */
  simulada: boolean;
  estado: EstadoVerificacao;
  motivo_rejeicao: string | null;
  submetido_em: string | null;
  revisto_em: string | null;
  revisto_por: number | null;
  revisto_por_nome: string | null;
}

export interface VerificacaoDetalhe extends Verificacao {
  profissional: { verificado: boolean; verificado_em: string | null };
}

export type DecisaoVerificacao = { aprovar: true } | { aprovar: false; motivo_rejeicao: string };

// ---------- reclamações ----------
export type EstadoReclamacao = 'aberta' | 'em_analise' | 'resolvida' | 'rejeitada';
export type TipoReclamacao =
  | 'trabalho_mal_feito'
  | 'preco_diferente'
  | 'nao_compareceu'
  | 'atraso'
  | 'comportamento'
  | 'outro';

export interface Reclamacao {
  id: number;
  pedido_id: number;
  autor_id: number;
  autor: string | null;
  titulo: string;
  tipo: TipoReclamacao;
  descricao: string;
  foto_url: string | null;
  estado: EstadoReclamacao;
  resolucao: string | null;
  criado_em: string;
  resolvida_em: string | null;
  valor_acordado: number | null;
  numero_comprovativo: string | null;
  /** aberta há mais de 48 h */
  fora_do_prazo: boolean;
  revisto_por: number | null;
  revisto_por_nome: string | null;
}

export interface Contacto {
  id: number;
  nome: string | null;
  telemovel: string;
  email: string | null;
}

export interface ReclamacaoDetalhe extends Reclamacao {
  estado_pedido: string;
  cliente: Contacto;
  profissional: Contacto | null;
}

export interface ReclamacaoAtualizada {
  id: number;
  estado: EstadoReclamacao;
  resolucao: string | null;
  resolvida_em: string | null;
  revisto_por: number;
}

export type EstadoReclamacaoAlvo = Exclude<EstadoReclamacao, 'aberta'>;

export interface AtualizarReclamacao {
  estado: EstadoReclamacaoAlvo;
  resolucao?: string;
}

// ---------- resumo ----------
export interface Resumo {
  verificacoes: { pendentes: number; mais_antiga_em: string | null };
  reclamacoes: { abertas: number; em_analise: number; fora_do_prazo: number; prazo_horas: number };
  contas: {
    clientes: number;
    profissionais: number;
    admins: number;
    desativadas: number;
    novas_7_dias: number;
  };
  profissionais: { verificados: number; disponiveis: number };
  pedidos: {
    a_aguardar_propostas: number;
    em_curso: number;
    concluidos_30_dias: number;
    cancelados_30_dias: number;
  };
  servicos_mes: { confirmados: number; valor_total: number };
}

// ---------- utilizadores ----------
export interface ResumoProfissional {
  verificado: boolean;
  disponivel: boolean;
  media_avaliacao: number;
  total_avaliacoes: number;
  total_servicos: number;
  zona: string | null;
}

export interface UtilizadorAdmin {
  id: number;
  nome: string | null;
  email: string | null;
  telemovel: string;
  foto_url: string | null;
  tipo_perfil: TipoPerfil;
  ativo: boolean;
  criado_em: string;
  ultimo_acesso_em: string | null;
  profissional: null | ResumoProfissional;
}

export interface UtilizadorFicha extends UtilizadorAdmin {
  atividade: {
    pedidos_como_cliente: number;
    servicos_como_profissional: number;
    reclamacoes_feitas: number;
    reclamacoes_recebidas: number;
    sessoes_ativas: number;
  };
  ultima_verificacao: null | {
    id: number;
    estado: EstadoVerificacao;
    submetido_em: string | null;
    revisto_em: string | null;
  };
}

// ---------- catálogo ----------
export interface CategoriaNova {
  chave: string;
  nome: string;
  plural: string;
  icone: string;
  ordem?: number;
  em_destaque?: boolean;
  ativa?: boolean;
}

export interface CategoriaAdmin extends Required<CategoriaNova> {
  id: number;
  profissionais: number;
  pedidos: number;
}

export interface PerguntaNova {
  tema: string;
  pergunta: string;
  resposta: string;
  ordem?: number;
  ativa?: boolean;
}

export interface PerguntaAdmin extends Required<PerguntaNova> {
  id: number;
}

// ---------- pedidos (só leitura) — CONTRATO-APP.md, secção 1 ----------
export type EstadoPedido =
  | 'rascunho'
  | 'publicado'
  | 'com_propostas'
  | 'aceite'
  | 'a_caminho'
  | 'em_curso'
  | 'concluido'
  | 'cancelado';

export interface ProfissionalResumo {
  id: number;
  nome: string | null;
  foto_url: string | null;
  categoria: string | null;
  categoria_chave: string | null;
  zona: string | null;
  distancia_km: number | null;
  rating: number | null;
  num_avaliacoes: number;
  servicos_confirmados: number;
  anos_experiencia: number | null;
  verificado: boolean;
  mao_de_obra_desde: number | null;
}

export interface PropostaJSON {
  id: number;
  proposta_id?: number;
  pedido_id?: number;
  estado: string;
  valor_total: number;
  componentes: { mao_de_obra: number; material: number; deslocacao: number };
  material_detalhe: string | null;
  tempo_chegada_min: number | null;
  na_hora_pedida: boolean;
  chegada_prevista: string | null;
  profissional: ProfissionalResumo;
}

/** GET /pedidos/:id: só o admin e o profissional aceite recebem `contacto_cliente` preenchido. */
export interface ContactoCliente {
  nome: string | null;
  telemovel: string | null;
  morada: string | null;
  ponto_referencia: string | null;
  zona: string | null;
  municipio: string | null;
  provincia: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/** Entrada do histórico (detalhe antigo do pedido): forma não fixada no contrato, lida com defesa. */
export interface HistoricoPedido {
  estado?: string;
  estado_novo?: string;
  em?: string;
  criado_em?: string;
  data?: string;
}

export interface PedidoJSON {
  id: number;
  titulo: string;
  descricao: string | null;
  categoria_chave: string | null;
  estado: EstadoPedido | string;
  criado_em: string;
  publicado_em?: string | null;
  concluido_em?: string | null;
  data_pretendida: string | null;
  zona: string | null;
  num_fotos: number;
  /** profissional da proposta aceite */
  profissional: ProfissionalResumo | null;
  valor_acordado: number | null;
  proposta_aceite_id: number | null;
  total_propostas?: number;
  avaliado: boolean;
  pode_reclamar: boolean;
  propostas: PropostaJSON[];
  contacto_cliente?: ContactoCliente | null;
  cliente?: {
    id?: number;
    nome?: string | null;
    telemovel?: string | null;
    email?: string | null;
  } | null;
  historico?: HistoricoPedido[] | null;
}

export type MetodoPagamento = 'dinheiro' | 'multicaixa_express' | 'transferencia';

export interface ComprovativoJSON {
  numero_comprovativo: string;
  pedido_id: number;
  titulo: string;
  cliente: string | null;
  cliente_curto: string | null;
  profissional: ProfissionalResumo | null;
  valor_kz: number;
  metodo_pagamento: MetodoPagamento | string;
  metodo_confirmacao: 'codigo' | 'qr' | string;
  confirmado_em: string;
  valor_formatado?: string;
}

/** GET /profissionais/:id → ProfissionalDetalhe */
export interface PerfilPublico extends ProfissionalResumo {
  especialidades?: string[];
  total_trabalhos_feitos?: number;
  avaliacoes?: {
    autor: string;
    estrelas: number;
    comentario: string | null;
    etiquetas: string[];
  }[];
}
