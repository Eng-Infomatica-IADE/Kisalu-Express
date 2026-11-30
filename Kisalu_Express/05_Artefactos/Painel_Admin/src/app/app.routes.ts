import { Routes } from '@angular/router';
import { adminGuard, visitanteGuard } from './core/auth/guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar · Kisalu Admin',
    loadComponent: () => import('./features/login/login.page'),
    canMatch: [visitanteGuard],
  },
  {
    path: 'sem-acesso',
    title: 'Sem acesso · Kisalu Admin',
    loadComponent: () => import('./features/sem-acesso/sem-acesso.page'),
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    canMatch: [adminGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Início · Kisalu Admin',
        loadComponent: () => import('./features/inicio/inicio.page'),
      },
      {
        path: 'verificacoes',
        title: 'Verificações · Kisalu Admin',
        loadComponent: () => import('./features/verificacoes/verificacoes-lista.page'),
      },
      {
        path: 'verificacoes/:id',
        title: 'Verificação · Kisalu Admin',
        loadComponent: () => import('./features/verificacoes/verificacao-detalhe.page'),
      },
      {
        path: 'reclamacoes',
        title: 'Reclamações · Kisalu Admin',
        loadComponent: () => import('./features/reclamacoes/reclamacoes-lista.page'),
      },
      {
        path: 'reclamacoes/:id',
        title: 'Reclamação · Kisalu Admin',
        loadComponent: () => import('./features/reclamacoes/reclamacao-detalhe.page'),
      },
      {
        path: 'pedidos/:id',
        title: 'Pedido · Kisalu Admin',
        loadComponent: () => import('./features/pedidos/pedido-detalhe.page'),
      },
      {
        path: 'utilizadores',
        title: 'Utilizadores · Kisalu Admin',
        loadComponent: () => import('./features/utilizadores/utilizadores-lista.page'),
      },
      {
        path: 'utilizadores/:id',
        title: 'Utilizador · Kisalu Admin',
        loadComponent: () => import('./features/utilizadores/utilizador-detalhe.page'),
      },
      {
        path: 'categorias',
        title: 'Categorias · Kisalu Admin',
        loadComponent: () => import('./features/catalogo/categorias.page'),
      },
      {
        path: 'perguntas',
        title: 'Perguntas frequentes · Kisalu Admin',
        loadComponent: () => import('./features/ajuda/perguntas.page'),
      },
      {
        path: 'conta',
        title: 'Conta · Kisalu Admin',
        loadComponent: () => import('./features/conta/conta.page'),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
