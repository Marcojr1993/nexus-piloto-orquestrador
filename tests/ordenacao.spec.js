// Tarefa 003 - Ordenação do catálogo no Sauce Demo
// BDD aprovado pelo Marco em tarefas/003-ordenacao-catalogo-ensaio.md,
// hash a6e163bad469031d0ab7a4dd2069b91090293d00f9cb10986ceb22e430788f80.
// Seletores e rótulos lidos na tela real em 30/12/2026. Ordem
// conferida item a item, preço em centavos, conjunto inalterado.
// Cada teste monta o próprio estado no beforeEach, sem sleep fixo.
const { test, expect } = require('@playwright/test');
const { PaginaLogin } = require('../pages/PaginaLogin');
const { PaginaCatalogo } = require('../pages/PaginaCatalogo');

const SENHA = 'secret_sauce';

function ordemCrescente(valores) {
  return valores.every((v, i) => i === 0 || valores[i - 1] <= v);
}
function ordemDecrescente(valores) {
  return valores.every((v, i) => i === 0 || valores[i - 1] >= v);
}
function mesmoConjunto(a, b) {
  return [...a].sort().join('|') === [...b].sort().join('|');
}

test.describe('Ordenação do catálogo no Sauce Demo', () => {
  let catalogo;
  let nomesAntes;
  let precosAntes;

  test.beforeEach(async ({ page }) => {
    const login = new PaginaLogin(page);
    catalogo = new PaginaCatalogo(page);
    await login.abrir();
    await login.entrar('standard_user', SENHA);
    await expect(catalogo.titulo).toHaveText('Products');
    await expect(catalogo.nomes).toHaveCount(6);
    nomesAntes = await catalogo.nomesExibidos();
    precosAntes = await catalogo.precosExibidosEmCentavos();
  });

  test('ordenar por preço do menor para o maior', async () => {
    await catalogo.ordenarPor('Price (low to high)');

    const precos = await catalogo.precosExibidosEmCentavos();
    const nomes = await catalogo.nomesExibidos();
    // Item a item, não só primeiro e último. Se a ordenação quebrar,
    // algum par vizinho denuncia.
    expect(ordemCrescente(precos)).toBe(true);
    expect(precos[0]).toBe(Math.min(...precosAntes));
    expect(precos[precos.length - 1]).toBe(Math.max(...precosAntes));
    expect(mesmoConjunto(nomes, nomesAntes)).toBe(true);
    expect(precos).toHaveLength(precosAntes.length);
  });

  test('ordenar por preço do maior para o menor', async () => {
    await catalogo.ordenarPor('Price (high to low)');

    const precos = await catalogo.precosExibidosEmCentavos();
    const nomes = await catalogo.nomesExibidos();
    expect(ordemDecrescente(precos)).toBe(true);
    expect(precos[0]).toBe(Math.max(...precosAntes));
    expect(precos[precos.length - 1]).toBe(Math.min(...precosAntes));
    expect(mesmoConjunto(nomes, nomesAntes)).toBe(true);
    expect(precos).toHaveLength(precosAntes.length);
  });

  test('ordenar por nome de Z a A', async () => {
    await catalogo.ordenarPor('Name (Z to A)');

    const nomes = await catalogo.nomesExibidos();
    expect(nomes).toEqual([...nomesAntes].sort().reverse());
    expect(mesmoConjunto(nomes, nomesAntes)).toBe(true);
  });

  test('voltar para nome de A a Z restaura a ordem inicial', async () => {
    await catalogo.ordenarPor('Price (low to high)');
    const precosOrdenados = await catalogo.precosExibidosEmCentavos();
    expect(ordemCrescente(precosOrdenados)).toBe(true);

    await catalogo.ordenarPor('Name (A to Z)');

    const nomes = await catalogo.nomesExibidos();
    expect(nomes).toEqual([...nomesAntes].sort());
    // A ordem inicial registrada antes de ordenar era A a Z.
    expect(nomes).toEqual(nomesAntes);
  });

  test('ordenação não altera o carrinho', async () => {
    await catalogo.botaoAdicionarMochila.click();
    await expect(catalogo.contadorCarrinho).toHaveText('1');

    await catalogo.ordenarPor('Price (high to low)');

    await expect(catalogo.contadorCarrinho).toHaveText('1');
    await catalogo.linkCarrinho.click();
    await expect(catalogo.titulo).toHaveText('Your Cart');
    await expect(catalogo.itens).toHaveCount(1);
    await expect(catalogo.nomeItem).toHaveText('Sauce Labs Backpack');
    await expect(catalogo.precoItem).toHaveText('$29.99');
  });
});
