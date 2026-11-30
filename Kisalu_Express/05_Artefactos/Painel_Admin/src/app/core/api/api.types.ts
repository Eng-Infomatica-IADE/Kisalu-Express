/** Formato único de todas as respostas da API em /api (sucesso e erro). */
export interface Resposta<T> {
  title: string;
  status: number;
  detail: string;
  instance: string;
  data: T | null;
}

export interface DetalheErro {
  campo: string;
  mensagem: string;
}

/** Corpo `data` das respostas de erro. */
export interface DadosErro {
  codigo: string;
  detalhes?: DetalheErro[] | unknown;
}

/** Erro normalizado pelo erroInterceptor: todas as falhas HTTP chegam às páginas assim. */
export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    message: string,
    public readonly detalhes?: DetalheErro[],
  ) {
    super(message);
    this.name = 'ErroApi';
  }
}

export const MENSAGEM_SEM_REDE = 'Sem ligação ao servidor. Verifique a internet e tente de novo.';
export const MENSAGEM_INESPERADA = 'Ocorreu um erro inesperado. Tente de novo.';

/** Converte qualquer erro numa mensagem para o utilizador. */
export function mensagemDe(erro: unknown): string {
  if (erro instanceof ErroApi) return erro.message;
  return MENSAGEM_INESPERADA;
}
