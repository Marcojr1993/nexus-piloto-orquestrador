// Page object da tela de login do Sauce Demo.
// Seletores mapeados na tela real em 29/12/2026: a plataforma expõe
// data-test em todos os elementos do fluxo, é o seletor mais estável.
class PaginaLogin {
  constructor(page) {
    this.page = page;
    this.campoUsuario = page.getByTestId('username');
    this.campoSenha = page.getByTestId('password');
    this.botaoLogin = page.getByTestId('login-button');
    this.mensagemErro = page.getByTestId('error');
  }

  async abrir() {
    await this.page.goto('/');
  }

  async entrar(usuario, senha) {
    if (usuario) await this.campoUsuario.fill(usuario);
    if (senha) await this.campoSenha.fill(senha);
    await this.botaoLogin.click();
  }
}

module.exports = { PaginaLogin };
