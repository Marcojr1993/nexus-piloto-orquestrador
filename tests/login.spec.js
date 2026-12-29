// Tarefa 001 - Login no Sauce Demo
// BDD aprovado em tarefas/001-login-sauce-demo.md, nomes espelhando os cenários.
// Mensagens de erro conferidas pelo texto exato lido na tela real em
// 29/12/2026, cada cenário a sua, para um erro não passar pelo outro.
const { test, expect } = require('@playwright/test');
const { PaginaLogin } = require('../pages/PaginaLogin');

// Dado público de treino da plataforma, exibido na própria tela de login.
const SENHA = 'secret_sauce';

test.describe('Login no Sauce Demo', () => {
  let login;

  test.beforeEach(async ({ page }) => {
    login = new PaginaLogin(page);
    await login.abrir();
  });

  test('login com sucesso', async ({ page }) => {
    await login.entrar('standard_user', SENHA);

    // Prova que entrou: título da página de produtos e catálogo com itens,
    // não só a URL. Se o login parar de funcionar, os dois falham.
    await expect(page.getByTestId('title')).toHaveText('Products');
    await expect(page.getByTestId('inventory-item')).toHaveCount(6);
    await expect(page).toHaveURL(/inventory\.html$/);
  });

  test('login com usuário bloqueado', async ({ page }) => {
    await login.entrar('locked_out_user', SENHA);

    // Regra de negócio: bloqueado não entra. Se um dia entrar, a mensagem
    // some e o teste falha, como o BDD pede.
    await expect(login.mensagemErro).toHaveText(
      'Epic sadface: Sorry, this user has been locked out.'
    );
    await expect(page.getByTestId('title')).toHaveCount(0);
  });

  test('login com senha inválida', async ({ page }) => {
    await login.entrar('standard_user', 'senha_errada');

    await expect(login.mensagemErro).toHaveText(
      'Epic sadface: Username and password do not match any user in this service'
    );
    await expect(page.getByTestId('title')).toHaveCount(0);
  });

  test('login com campos vazios', async ({ page }) => {
    await login.entrar('', '');

    await expect(login.mensagemErro).toHaveText(
      'Epic sadface: Username is required'
    );
    await expect(page.getByTestId('title')).toHaveCount(0);
  });
});
