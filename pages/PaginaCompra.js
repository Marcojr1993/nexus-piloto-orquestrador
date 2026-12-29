// Page object do fluxo de compra do Sauce Demo.
// Seletores mapeados na tela real em 29/12/2026, todos data-test:
// botão da mochila, contador, carrinho, checkout, campos, total e
// conclusão. É o seletor mais estável que a plataforma expõe.
class PaginaCompra {
  constructor(page) {
    this.page = page;
    this.titulo = page.getByTestId('title');
    this.botaoAdicionarMochila = page.getByTestId(
      'add-to-cart-sauce-labs-backpack'
    );
    this.botaoRemoverMochila = page.getByTestId(
      'remove-sauce-labs-backpack'
    );
    this.contadorCarrinho = page.getByTestId('shopping-cart-badge');
    this.linkCarrinho = page.getByTestId('shopping-cart-link');
    this.itens = page.getByTestId('inventory-item');
    this.nomeItem = page.getByTestId('inventory-item-name');
    this.precoItem = page.getByTestId('inventory-item-price');
    this.botaoCheckout = page.getByTestId('checkout');
    this.campoNome = page.getByTestId('firstName');
    this.campoSobrenome = page.getByTestId('lastName');
    this.campoCep = page.getByTestId('postalCode');
    this.botaoContinuar = page.getByTestId('continue');
    this.botaoCancelar = page.getByTestId('cancel');
    this.botaoFinalizar = page.getByTestId('finish');
    this.mensagemErro = page.getByTestId('error');
    this.subtotal = page.getByTestId('subtotal-label');
    this.imposto = page.getByTestId('tax-label');
    this.total = page.getByTestId('total-label');
    this.cabecalhoConclusao = page.getByTestId('complete-header');
  }

  async adicionarMochila() {
    await this.botaoAdicionarMochila.click();
  }

  async abrirCarrinho() {
    await this.linkCarrinho.click();
  }

  async irParaCheckout() {
    await this.abrirCarrinho();
    await this.botaoCheckout.click();
  }

  async preencherCheckout(nome, sobrenome, cep) {
    if (nome) await this.campoNome.fill(nome);
    if (sobrenome) await this.campoSobrenome.fill(sobrenome);
    if (cep) await this.campoCep.fill(cep);
  }
}

module.exports = { PaginaCompra };
