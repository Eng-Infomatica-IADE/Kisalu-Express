import { EstadoReclamacao, EstadoVerificacao, TipoDocumento, TipoPerfil, TipoReclamacao } from '.';

export const ROTULO_TIPO_RECLAMACAO: Record<TipoReclamacao, string> = {
  trabalho_mal_feito: 'Trabalho mal feito',
  preco_diferente: 'Preço diferente do combinado',
  nao_compareceu: 'Não compareceu',
  atraso: 'Atraso',
  comportamento: 'Comportamento',
  outro: 'Outro',
};

export const ROTULO_ESTADO_RECLAMACAO: Record<EstadoReclamacao, string> = {
  aberta: 'Aberta',
  em_analise: 'Em análise',
  resolvida: 'Resolvida',
  rejeitada: 'Rejeitada',
};

export const ROTULO_ESTADO_VERIFICACAO: Record<EstadoVerificacao, string> = {
  pendente: 'Pendente',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
};

export const ROTULO_DOCUMENTO: Record<TipoDocumento, string> = {
  bilhete_identidade: 'Bilhete de identidade',
  passaporte: 'Passaporte',
  cartao_residente: 'Cartão de residente',
};

export const ROTULO_PERFIL: Record<TipoPerfil, string> = {
  cliente: 'Cliente',
  profissional: 'Profissional',
  admin: 'Admin',
};

export const ROTULO_ESTADO_PEDIDO: Record<string, string> = {
  rascunho: 'Rascunho',
  publicado: 'Publicado',
  com_propostas: 'Com propostas',
  aceite: 'Proposta aceite',
  a_caminho: 'A caminho',
  em_curso: 'Em curso',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

export const ROTULO_METODO_PAGAMENTO: Record<string, string> = {
  dinheiro: 'Dinheiro',
  multicaixa_express: 'Multicaixa Express',
  transferencia: 'Transferência',
};

export const ROTULO_METODO_CONFIRMACAO: Record<string, string> = {
  codigo: 'Código de 6 dígitos',
  qr: 'Código QR',
};

export const ESTADOS_VERIFICACAO: EstadoVerificacao[] = ['pendente', 'aprovada', 'rejeitada'];
export const ESTADOS_RECLAMACAO: EstadoReclamacao[] = [
  'aberta',
  'em_analise',
  'resolvida',
  'rejeitada',
];
export const TIPOS_RECLAMACAO = Object.keys(ROTULO_TIPO_RECLAMACAO) as TipoReclamacao[];
export const TIPOS_PERFIL: TipoPerfil[] = ['cliente', 'profissional', 'admin'];

/** Texto legível para um estado de pedido que o painel não conheça. */
export function rotuloEstadoPedido(estado: string | null | undefined): string {
  if (!estado) return '—';
  return (
    ROTULO_ESTADO_PEDIDO[estado] ?? estado.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
  );
}
