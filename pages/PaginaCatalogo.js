// Page object do catálogo do Sauce Demo, rodada 003.
// Seletores mapeados na tela real em 30/12/2026: o controle de
// ordenação expõe data-test product-sort-container com opções
// az, za, lohi e hilo, rótulos Name (A to Z), Name (Z to A),
// Price (low to high) e Price (high to low).
class PaginaCatalogo {
  constructor(page) {
    this.page = page;
    this.titulo = page.getByTestId('title');
    this.ordenacao = page.getByTestId('product-sort-container');
    this.nomes = page.getByTestId('inventory-item-name');
    this.precos = page.getByTestId('inventory-item-price');
    this.contadorCarrinho = page.getByTestId('shopping-cart-badge');
    this.botaoAdicionarMochila = page.getByTestId(
      'add-to-cart-sauce-labs-backpack'
    );
    this.linkCarrinho = page.getByTestId('shopping-cart-link');
    this.itens = page.getByTestId('inventory-item');
    this.nomeItem = page.getByTestId('inventory-item-name');
    this.precoItem = page.getByTestId('inventory-item-price');
  }

  async ordenarPor(rotulo) {
    await this.ordenacao.selectOption({ label: rotulo });
  }

  async nomesExibidos() {
    return this.nomes.allInnerTexts();
  }

  async precosExibidosEmCentavos() {
    const textos = await this.precos.allInnerTexts();
    return textos.map((texto) => {
      const casamento = texto.match(/\$([\d.]+)/);
      if (!casamento) throw new Error(`Preço não encontrado em: ${texto}`);
      return Math.round(Number(casamento[1]) * 100);
    });
  }
}

module.exports = { PaginaCatalogo };
