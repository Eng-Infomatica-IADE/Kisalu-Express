import { Page, expect, test } from '@playwright/test';
import { ADMIN, CLIENTE, entrar, instalarApi } from './api-simulada';

const CHAVE_TOKEN = 'kisalu.admin.token';

/** Ligação da barra lateral (evita confundir com os cartões do Início). */
const menu = (page: Page, nome: string) =>
  page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: new RegExp(`^${nome}`) });

test.describe('Login e sessão', () => {
  test('entra como admin e guarda o token só no sessionStorage', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();
    await expect(page.getByText('Administrador Kisalu').first()).toBeVisible();

    const sessao = await page.evaluate((k) => sessionStorage.getItem(k), CHAVE_TOKEN);
    const local = await page.evaluate((k) => localStorage.getItem(k), CHAVE_TOKEN);
    const cookies = await page.context().cookies();
    expect(sessao).toMatch(/^tok-/);
    expect(local).toBeNull();
    expect(cookies).toHaveLength(0);
    expect(page.url()).not.toContain('tok-');
  });

  test('senha errada e conta que não é admin dão "Email ou senha errados."', async ({ page }) => {
    await instalarApi(page);
    await page.goto('/login');

    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Senha', { exact: true }).fill('errada');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Email ou senha errados.');
    await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
    await expect(page.getByLabel('Email')).toHaveValue(ADMIN.email);

    await page.getByLabel('Email').fill(CLIENTE.email);
    await page.getByLabel('Senha', { exact: true }).fill(CLIENTE.senha);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Email ou senha errados.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('depois de 5 tentativas erradas mostra o detail do 429 e bloqueia o botão', async ({
    page,
  }) => {
    const estado = await instalarApi(page);
    estado.tentativasErradas = 5;
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN.senha);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toContainText('Demasiadas tentativas');
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  });

  test('o refresh mantém a sessão (GET /eu no arranque)', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await page.goto('/utilizadores');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Utilizadores' })).toBeVisible();
  });

  test('sem sessão, qualquer página manda para o login', async ({ page }) => {
    await instalarApi(page);
    await page.goto('/reclamacoes');
    await expect(page).toHaveURL(/\/login/);
  });

  test('sessão expirada no servidor volta a /login?expirou=1', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await page.waitForLoadState('networkidle');
    estado.sessoes.clear(); // a API passa a responder 401
    // o próximo pedido (este clique ou o resumo automático) recebe 401 e termina a sessão
    await menu(page, 'Utilizadores')
      .click({ timeout: 3000 })
      .catch(() => undefined);
    await expect(page).toHaveURL(/\/login\?expirou=1/);
    await expect(page.getByText('A sua sessão terminou. Entre de novo.')).toBeVisible();
    expect(await page.evaluate((k) => sessionStorage.getItem(k), CHAVE_TOKEN)).toBeNull();
  });

  test('logout revoga a sessão e o "voltar" do browser não reabre o painel', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Verificações').click();
    await expect(page.getByRole('heading', { name: 'Verificações de identidade' })).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(estado.sessoes.size).toBe(0);
    expect(await page.evaluate((k) => sessionStorage.getItem(k), CHAVE_TOKEN)).toBeNull();

    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Entrar no painel' })).toBeVisible();
  });
});

test.describe('Início', () => {
  test('mostra os números de /admin/resumo e o cartão "fora do prazo" abre a lista filtrada', async ({
    page,
  }) => {
    await instalarApi(page);
    await entrar(page);
    await expect(page.getByTestId('kpi-verificacoes')).toContainText('2');
    await expect(page.getByTestId('kpi-fora-prazo')).toContainText('1');
    await expect(page.getByTestId('kpi-servicos')).toContainText('245 000 Kz');

    await page.getByTestId('kpi-fora-prazo').click();
    await expect(page).toHaveURL(/\/reclamacoes\?.*fora_do_prazo=true/);
    await expect(page.getByRole('link', { name: 'Abrir reclamação 3' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir reclamação 4' })).toHaveCount(0);
  });

  test('a barra lateral mostra o número de verificações pendentes', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await expect(menu(page, 'Verificações').locator('.k-contador')).toHaveText('2');
    await expect(menu(page, 'Reclamações').locator('.k-contador')).toHaveText('1');
  });
});

test.describe('Verificações', () => {
  test('rejeitar sem motivo dá erro; com motivo sai das pendentes', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Verificações').click();
    await page.getByRole('link', { name: 'Abrir verificação de Joaquim Manuel' }).click();

    await expect(page.getByRole('heading', { name: 'Joaquim Manuel' })).toBeVisible();
    // imagens privadas carregadas por blob:
    await expect(page.getByAltText('Documento de identidade de Joaquim Manuel')).toHaveAttribute(
      'src',
      /^blob:/,
    );
    await expect(page.getByAltText('Fotografia do rosto de Joaquim Manuel')).toHaveAttribute(
      'src',
      /^blob:/,
    );

    await page.getByRole('button', { name: 'Rejeitar' }).click();
    const dialogo = page.getByRole('dialog');
    await expect(
      dialogo.getByText('O profissional recebe este motivo numa notificação.'),
    ).toBeVisible();
    await dialogo.getByRole('button', { name: 'Rejeitar' }).click();
    await expect(dialogo.getByText('Campo obrigatório.')).toBeVisible();
    expect(estado.verificacoes[0].estado).toBe('pendente');

    await dialogo.getByRole('button', { name: 'O rosto não corresponde ao documento.' }).click();
    await dialogo.getByRole('button', { name: 'Rejeitar' }).click();
    await expect(page.getByText('Verificação rejeitada')).toBeVisible();
    await expect(page).toHaveURL(/\/verificacoes$/);
    await expect(
      page.getByRole('link', { name: 'Abrir verificação de Joaquim Manuel' }),
    ).toHaveCount(0);
    expect(estado.verificacoes[0].motivo_rejeicao).toBe('O rosto não corresponde ao documento.');

    await page.getByRole('tab', { name: 'Rejeitadas' }).click();
    await expect(
      page.getByRole('link', { name: 'Abrir verificação de Joaquim Manuel' }),
    ).toBeVisible();
    await expect(page.getByText('O rosto não corresponde ao documento.')).toBeVisible();
  });

  test('aprovar uma verificação faz com que apareça em "Aprovadas"', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await page.goto('/verificacoes/8');
    await expect(page.getByText('Captura simulada').first()).toBeVisible();
    await page.getByRole('button', { name: 'Aprovar' }).click();
    await expect(
      page.getByText('O profissional passa a ter o selo Verificado. Confirmar?'),
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByText('Verificação aprovada')).toBeVisible();

    await page.getByRole('tab', { name: 'Aprovadas' }).click();
    await expect(page).toHaveURL(/estado=aprovada/);
    await expect(page.getByRole('link', { name: 'Abrir verificação de Rui Santos' })).toBeVisible();
    await expect(page.getByRole('cell', { name: /Administrador Kisalu/ })).toBeVisible();
  });

  test('uma verificação já decidida mostra o 409 da API', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await page.goto('/verificacoes/7');
    await expect(page.getByRole('button', { name: 'Aprovar' })).toBeVisible();
    estado.verificacoes[0].estado = 'aprovada'; // outro admin decidiu entretanto
    await page.getByRole('button', { name: 'Aprovar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByText('Esta verificação já foi decidida.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
  });
});

test.describe('Reclamações', () => {
  test('aberta → em análise → resolvida com resolução', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Reclamações').click();
    await page.getByRole('link', { name: 'Abrir reclamação 3' }).click();

    await expect(page.getByRole('heading', { name: 'Fuga de água na cozinha' })).toBeVisible();
    await expect(page.getByText('Fora do prazo de 48 h')).toBeVisible();
    // texto do utilizador mostrado como texto, nunca como HTML
    await expect(page.getByText('<b>não é html</b>', { exact: false })).toBeVisible();
    await expect(page.getByAltText('Fotografia da reclamação 3')).toHaveAttribute('src', /^blob:/);

    await page.getByRole('button', { name: 'Pôr em análise' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Pôr em análise' }).click();
    await expect(page.getByText('Reclamação atualizada')).toBeVisible();
    await expect(page.getByText('Em análise').first()).toBeVisible();
    expect(estado.reclamacoes[0].estado).toBe('em_analise');

    await page.getByRole('button', { name: 'Resolver' }).click();
    const dialogo = page.getByRole('dialog');
    await dialogo.getByRole('button', { name: 'Resolver' }).click();
    await expect(dialogo.getByText('Escreva a resolução para o utilizador.')).toBeVisible();
    await dialogo
      .getByLabel('Resolução para o utilizador')
      .fill('O profissional voltou e reparou o cano sem custos.');
    await dialogo.getByRole('button', { name: 'Resolver' }).click();
    await expect(
      page.getByText('O profissional voltou e reparou o cano sem custos.'),
    ).toBeVisible();
    expect(estado.reclamacoes[0].estado).toBe('resolvida');
  });

  test('abre o pedido e o comprovativo associados', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await page.goto('/reclamacoes/3');
    await page.getByRole('link', { name: 'Ver pedido' }).click();
    await expect(page).toHaveURL(/\/pedidos\/55/);
    await expect(page.getByText('KX-2026-000055')).toBeVisible();
    await expect(page.getByText('Multicaixa Express')).toBeVisible();
    await expect(page.getByText('Rua 21, Casa 14')).toBeVisible();
    await expect(page.getByText('Perto da cantina do Sr. Zé')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Propostas' })).toBeVisible();
    await expect(page.getByText('Paulo Domingos')).toBeVisible();

    await page.goto('/pedidos/56');
    await expect(
      page.getByText('Sem comprovativo: o serviço ainda não foi confirmado.'),
    ).toBeVisible();
  });

  test('os filtros ficam na URL', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await page.goto('/reclamacoes');
    await page.getByRole('option', { name: 'Todas' }).click();
    await expect(page).toHaveURL(/estado=todas/);
    await page.reload();
    await expect(page.locator('mat-chip-option', { hasText: 'Todas' })).toHaveClass(
      /mat-mdc-chip-selected/,
    );
    await expect(page.getByRole('link', { name: /Abrir reclamação/ })).toHaveCount(2);
  });
});

test.describe('Utilizadores', () => {
  test('pesquisa, desativa e reativa uma conta', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Utilizadores').click();
    await page.getByLabel('Pesquisar').fill('maria');
    await expect(page).toHaveURL(/q=maria/);
    await expect(page.getByRole('link', { name: /Abrir ficha de/ })).toHaveCount(1);
    await page.getByRole('link', { name: 'Abrir ficha de Maria Silva' }).click();

    await page.getByRole('button', { name: 'Desativar conta' }).click();
    await expect(
      page.getByText('A pessoa deixa de conseguir entrar e todas as sessões terminam já.'),
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Desativar' }).click();
    await expect(page.getByText('Conta desativada')).toBeVisible();
    await expect(page.getByTestId('sessoes-ativas')).toContainText('0');
    expect(estado.utilizadores[0].ativo).toBe(false);

    await page.getByRole('button', { name: 'Reativar conta' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reativar' }).click();
    await expect(page.getByText('Conta reativada')).toBeVisible();
    expect(estado.utilizadores[0].ativo).toBe(true);
  });

  test('não mostra "Desativar" para contas admin', async ({ page }) => {
    await instalarApi(page);
    await entrar(page);
    await page.goto('/utilizadores/4');
    await expect(page.getByRole('heading', { name: 'Administrador Kisalu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Desativar conta' })).toHaveCount(0);
  });
});

test.describe('Catálogo', () => {
  test('cria, desativa, tenta apagar uma em uso (409) e apaga a de teste', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Categorias').click();

    await page.getByRole('button', { name: 'Nova categoria' }).click();
    const dialogo = page.getByRole('dialog');
    await dialogo.getByLabel('Nome').fill('Jardineiro');
    await dialogo.getByLabel('Plural').fill('jardineiros');
    await dialogo.getByLabel('Chave').fill('Jardineiro Teste');
    await dialogo.getByLabel('Ícone').fill('yard');
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo.getByText('Use 2 a 30 minúsculas, números ou _.')).toBeVisible();
    await dialogo.getByLabel('Chave').fill('jardineiro_teste');
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(page.getByText('Categoria criada')).toBeVisible();
    await expect(page.getByRole('cell', { name: /Jardineiro/ }).first()).toBeVisible();

    await page.getByRole('switch', { name: 'Categoria Jardineiro ativa' }).click();
    await expect(page.getByText('Categoria desativada: deixa de aparecer na app')).toBeVisible();
    const publicas = await page.evaluate(
      async () => (await (await fetch('/api/categorias')).json()).data,
    );
    expect(publicas.map((c: { chave: string }) => c.chave)).not.toContain('jardineiro_teste');

    await page.getByRole('button', { name: 'Apagar Canalizador' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
    await expect(
      page.getByText('Esta categoria tem profissionais ou pedidos. Desative-a em vez de apagar.'),
    ).toBeVisible();
    expect(estado.categorias.some((c) => c.chave === 'canalizador')).toBe(true);

    await page.getByRole('button', { name: 'Apagar Jardineiro' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
    await expect(page.getByText('Categoria apagada')).toBeVisible();
    expect(estado.categorias.some((c) => c.chave === 'jardineiro_teste')).toBe(false);
  });

  test('gere as perguntas frequentes', async ({ page }) => {
    const estado = await instalarApi(page);
    await entrar(page);
    await menu(page, 'Perguntas frequentes').click();
    await expect(page.getByText('Para que serve o código QR?')).toBeVisible();

    await page.getByRole('button', { name: 'Nova pergunta' }).click();
    const dialogo = page.getByRole('dialog');
    await dialogo.getByLabel('Tema').fill('Pagamentos');
    await dialogo.getByLabel('Pergunta').fill('Quando pago o profissional?');
    await dialogo.getByLabel(/Resposta/).fill('Só quando o trabalho estiver feito.');
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(page.getByText('Pergunta criada')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Pagamentos/ })).toBeVisible();
    expect(estado.perguntas).toHaveLength(2);
  });
});

test.describe('Conta', () => {
  test('mostra os dados e não oferece "Mudar de perfil" nem "Desativar conta"', async ({
    page,
  }) => {
    await instalarApi(page);
    await entrar(page);
    await page.getByRole('link', { name: 'Conta', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'A minha conta' })).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue(ADMIN.email);
    await expect(page.getByText('Mudar de perfil')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Desativar/ })).toHaveCount(0);

    await page.getByLabel('Nome').fill('Admin Principal');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Dados guardados')).toBeVisible();
    await expect(page.locator('.k-topo').getByText('Admin Principal')).toBeVisible();
  });
});

test.describe('Tema', () => {
  test('o botão alterna sistema → claro → escuro e a escolha sobrevive ao refresh', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await instalarApi(page);
    await entrar(page);
    const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const claro = await fundo();

    await page.getByRole('button', { name: /^Tema do sistema/ }).click();
    await expect(page.getByRole('button', { name: /^Tema claro/ })).toBeVisible();
    expect(await fundo()).toBe(claro);

    await page.getByRole('button', { name: /^Tema claro/ }).click();
    await expect(page.getByRole('button', { name: /^Tema escuro/ })).toBeVisible();
    const escuro = await fundo();
    expect(escuro).not.toBe(claro);

    await page.reload();
    await expect(page.getByRole('button', { name: /^Tema escuro/ })).toBeVisible();
    expect(await fundo()).toBe(escuro);
    await page.screenshot({ path: 'test-results/tema-escuro.png' });
  });
});
