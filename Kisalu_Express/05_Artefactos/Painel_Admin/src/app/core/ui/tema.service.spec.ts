import { TestBed } from '@angular/core/testing';
import { TemaService } from './tema.service';

describe('TemaService', () => {
  const raiz = () => document.documentElement.style.colorScheme;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    TestBed.resetTestingModule();
  });

  it('por omissão segue o sistema', () => {
    const tema = TestBed.inject(TemaService);
    expect(tema.tema()).toBe('sistema');
    expect(raiz()).toBe('light dark');
  });

  it('aplica e guarda o tema escolhido', () => {
    const tema = TestBed.inject(TemaService);
    tema.definir('escuro');
    TestBed.tick();
    expect(raiz()).toBe('dark');
    expect(localStorage.getItem('kisalu.tema')).toBe('escuro');
  });

  it('recupera o tema guardado', () => {
    localStorage.setItem('kisalu.tema', 'claro');
    const tema = TestBed.inject(TemaService);
    expect(tema.tema()).toBe('claro');
    expect(raiz()).toBe('light');
  });

  it('alterna sistema → claro → escuro → sistema', () => {
    const tema = TestBed.inject(TemaService);
    const vistos: string[] = [];
    for (let i = 0; i < 3; i++) {
      tema.alternar();
      TestBed.tick();
      vistos.push(tema.tema());
    }
    expect(vistos).toEqual(['claro', 'escuro', 'sistema']);
    expect(localStorage.getItem('kisalu.tema')).toBeNull();
  });
});
