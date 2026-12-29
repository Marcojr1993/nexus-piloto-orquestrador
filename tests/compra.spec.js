// Tarefa 002 - Fluxo de compra no Sauce Demo
// BDD aprovado pelo Marco em tarefas/002-fluxo-de-compra.md, nomes
// espelhando os cenários. Seletores e textos lidos na tela real em
// 29/12/2026. Cada teste monta o próprio estado: login novo e
// carrinho próprio, sem depender do cenário anterior.
const { test, expect } = require('@playwright/test');
const { PaginaLogin } = require('../pages/PaginaLogin');
const { PaginaCompra } = require('../pages/PaginaCompra');

// Dado público de treino da plataforma, exibido na própria tela de login.
const SENHA = 'secret_sauce';

// Preço da mochila lido na tela real. Se o preço mudar, o teste tem
// que falhar e a mudança ser revisada, não passar verde em silêncio.
const PRECO_MOCHILA = 29.99;

function valorEmCentavos(texto) {
  const casamento = texto.match(/\$([\d.]+)/);
  if (!casamento) throw new Error(`Valor não encontrado em: ${texto}`);
  return Math.round(Number(casamento[1]) * 100);
}

test.describe('Fluxo de compra no Sauce Demo', () => {
  let compra;

  test.beforeEach(async ({ page }) => {
    const login = new PaginaLogin(page);
    compra = new PaginaCompra(page);
    await login.abrir();
    await login.entrar('standard_user', SENHA);
    await expect(compra.titulo).toHaveText('Products');
    // Estado inicial limpo provado, não presumido: sem contador.
    await expect(compra.contadorCarrinho).toHaveCount(0);
  });

  test('adicionar produto ao carrinho', async () => {
    await compra.adicionarMochila();

    await expect(compra.contadorCarrinho).toHaveText('1');

    await compra.abrirCarrinho();
    await expect(compra.titulo).toHaveText('Your Cart');
    await expect(compra.itens).toHaveCount(1);
    await expect(compra.nomeItem).toHaveText('Sauce Labs Backpack');
    await expect(compra.precoItem).toHaveText(
      `$${PRECO_MOCHILA.toFixed(2)}`
    );
  });

  test('remover produto do carrinho', async () => {
    await compra.adicionarMochila();
    await expect(compra.contadorCarrinho).toHaveText('1');

    await compra.abrirCarrinho();
    await compra.botaoRemoverMochila.click();

    // O que era verdade antes mudou: contador some e item sai.
    await expect(compra.contadorCarrinho).toHaveCount(0);
    await expect(compra.itens).toHaveCount(0);
    await expect(compra.titulo).toHaveText('Your Cart');
  });

  test('finalizar compra com sucesso', async ({ page }) => {
    await compra.adicionarMochila();
    await compra.irParaCheckout();
    await compra.preencherCheckout('Marco', 'Suelio', '20950250');
    await compra.botaoContinuar.click();

    await expect(compra.titulo).toHaveText('Checkout: Overview');
    await expect(compra.nomeItem).toHaveText('Sauce Labs Backpack');

    // Total conferido pelo valor: subtotal é o preço da mochila e o
    // total é subtotal mais imposto, centavo a centavo.
    const subtotal = valorEmCentavos(await compra.subtotal.innerText());
    const imposto = valorEmCentavos(await compra.imposto.innerText());
    const total = valorEmCentavos(await compra.total.innerText());
    expect(subtotal).toBe(Math.round(PRECO_MOCHILA * 100));
    expect(imposto).toBeGreaterThan(0);
    expect(total).toBe(subtotal + imposto);

    await compra.botaoFinalizar.click();

    await expect(compra.titulo).toHaveText('Checkout: Complete!');
    await expect(compra.cabecalhoConclusao).toHaveText(
      'Thank you for your order!'
    );
    // Compra concluída esvazia o carrinho, não só muda a URL.
    await expect(compra.contadorCarrinho).toHaveCount(0);
    await expect(page).toHaveURL(/checkout-complete\.html$/);
  });

  test('checkout sem informar o nome', async ({ page }) => {
    await compra.adicionarMochila();
    await compra.irParaCheckout();
    await compra.botaoContinuar.click();

    // Erro conferido pelo texto exato, outro erro não passa por este.
    await expect(compra.mensagemErro).toHaveText(
      'Error: First Name is required'
    );
    await expect(compra.titulo).toHaveText(
      'Checkout: Your Information'
    );
    await expect(page).toHaveURL(/checkout-step-one\.html$/);
  });

  test('cancelar o checkout volta para o carrinho', async ({ page }) => {
    await compra.adicionarMochila();
    await compra.irParaCheckout();
    await expect(compra.titulo).toHaveText(
      'Checkout: Your Information'
    );

    await compra.botaoCancelar.click();

    await expect(compra.titulo).toHaveText('Your Cart');
    await expect(page).toHaveURL(/cart\.html$/);
    await expect(compra.contadorCarrinho).toHaveText('1');
    await expect(compra.itens).toHaveCount(1);
    await expect(compra.nomeItem).toHaveText('Sauce Labs Backpack');
  });
});
