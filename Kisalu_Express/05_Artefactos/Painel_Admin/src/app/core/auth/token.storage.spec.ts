import { TestBed } from '@angular/core/testing';
import { TokenStorage } from './token.storage';

describe('TokenStorage', () => {
  let storage: TokenStorage;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    storage = TestBed.inject(TokenStorage);
  });

  it('guarda o token no sessionStorage', () => {
    storage.guardar('abc.def.ghi');
    expect(sessionStorage.getItem(TokenStorage.CHAVE)).toBe('abc.def.ghi');
    expect(storage.ler()).toBe('abc.def.ghi');
  });

  it('nunca escreve no localStorage', () => {
    storage.guardar('abc.def.ghi');
    expect(localStorage.length).toBe(0);
  });

  it('apaga o token', () => {
    storage.guardar('abc');
    storage.apagar();
    expect(storage.ler()).toBeNull();
    expect(sessionStorage.getItem(TokenStorage.CHAVE)).toBeNull();
  });

  it('devolve null quando não há token', () => {
    expect(storage.ler()).toBeNull();
  });
});
