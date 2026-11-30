import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { origemDaApi, urlAbsoluta } from './api/api-url';
import { ErroApi, MENSAGEM_INESPERADA, mensagemDe } from './api/api.types';
import { paginaDaUrl, paginaDe, semVazios } from './api/paginacao';
import {
  aplicarErrosApi,
  erroDe,
  inteiroEntre,
  normalizarTelemovel,
  telemovelAngolano,
  textoObrigatorio,
} from './forms/formularios';

describe('api-url', () => {
  it('tira a origem do apiUrl', () => {
    expect(origemDaApi('https://api.kisalu.ao/api')).toBe('https://api.kisalu.ao');
    expect(origemDaApi('http://localhost:3000/api')).toBe('http://localhost:3000');
  });

  it('junta os caminhos da API à origem (não ao /api)', () => {
    expect(urlAbsoluta('http://localhost:3000/api', '/api/admin/verificacoes/7/documento')).toBe(
      'http://localhost:3000/api/admin/verificacoes/7/documento',
    );
    expect(urlAbsoluta('http://localhost:3000/api', 'uploads/a.jpg')).toBe(
      'http://localhost:3000/uploads/a.jpg',
    );
    expect(urlAbsoluta('http://localhost:3000/api', 'https://cdn.x/a.jpg')).toBe(
      'https://cdn.x/a.jpg',
    );
  });
});

describe('paginação', () => {
  it('semVazios tira undefined, null e texto vazio', () => {
    expect(
      semVazios({ estado: '', q: undefined, x: null, limit: 20, offset: 0, ativo: false }),
    ).toEqual({
      limit: 20,
      offset: 0,
      ativo: false,
    });
  });

  it('paginaDe lê o total do cabeçalho X-Total-Count', () => {
    const r = new HttpResponse({
      body: [1, 2, 3],
      headers: new HttpHeaders({ 'X-Total-Count': '57' }),
    });
    expect(paginaDe(r)).toEqual({ itens: [1, 2, 3], total: 57 });
  });

  it('paginaDaUrl aceita só inteiros positivos', () => {
    expect(paginaDaUrl('3')).toBe(3);
    expect(paginaDaUrl(undefined)).toBe(1);
    expect(paginaDaUrl('0')).toBe(1);
    expect(paginaDaUrl('abc')).toBe(1);
    expect(paginaDaUrl('2.5')).toBe(1);
  });
});

describe('mensagemDe', () => {
  it('usa a mensagem da API ou uma genérica', () => {
    expect(mensagemDe(new ErroApi(409, 'CONFLITO', 'Esta verificação já foi decidida.'))).toBe(
      'Esta verificação já foi decidida.',
    );
    expect(mensagemDe(new Error('x'))).toBe(MENSAGEM_INESPERADA);
  });
});

describe('validação de formulários', () => {
  it('textoObrigatorio recusa texto só com espaços', () => {
    expect(textoObrigatorio(new FormControl('   '))).toEqual({ required: true });
    expect(textoObrigatorio(new FormControl(' a '))).toBeNull();
  });

  it('inteiroEntre valida o intervalo 0–65535', () => {
    const v = inteiroEntre(0, 65535);
    expect(v(new FormControl(0))).toBeNull();
    expect(v(new FormControl(65535))).toBeNull();
    expect(v(new FormControl(65536))).not.toBeNull();
    expect(v(new FormControl(-1))).not.toBeNull();
    expect(v(new FormControl(1.5))).not.toBeNull();
  });

  it('normaliza telemóveis angolanos', () => {
    expect(normalizarTelemovel('923 000 000')).toBe('+244923000000');
    expect(normalizarTelemovel('+244 923 000 000')).toBe('+244923000000');
    expect(normalizarTelemovel('00244923000000')).toBe('+244923000000');
    expect(normalizarTelemovel('823000000')).toBeNull();
    expect(normalizarTelemovel('92300000')).toBeNull();
    expect(telemovelAngolano(new FormControl('91234'))).toEqual({ telemovel: true });
    expect(telemovelAngolano(new FormControl('+244912345678'))).toBeNull();
  });

  it('aplicarErrosApi mostra cada erro no seu campo', () => {
    const form = new FormGroup({ motivo_rejeicao: new FormControl('x') });
    const erro = new ErroApi(400, 'DADOS_INVALIDOS', 'Dados inválidos.', [
      { campo: 'motivo_rejeicao', mensagem: 'Escreva o motivo.' },
      { campo: 'inexistente', mensagem: 'ignorado' },
    ]);
    expect(aplicarErrosApi(form, erro)).toBe(true);
    expect(erroDe(form.controls.motivo_rejeicao)).toBe('Escreva o motivo.');
  });

  it('aplicarErrosApi devolve false quando não há campos a marcar', () => {
    const form = new FormGroup({ nome: new FormControl('') });
    expect(aplicarErrosApi(form, new ErroApi(409, 'DUPLICADO', 'Já existe.'))).toBe(false);
    expect(aplicarErrosApi(form, new Error('x'))).toBe(false);
  });

  it('erroDe dá mensagens em português', () => {
    const c = new FormControl('');
    c.setErrors({ maxlength: { requiredLength: 255, actualLength: 300 } });
    expect(erroDe(c)).toBe('Máximo de 255 caracteres.');
    c.setErrors({ required: true });
    expect(erroDe(c)).toBe('Campo obrigatório.');
    c.setErrors({ email: true });
    expect(erroDe(c)).toBe('Escreva um email válido.');
  });
});
