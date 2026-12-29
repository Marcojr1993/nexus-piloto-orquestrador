// Configuração simples da suíte do piloto.
// Em máquina comum, sem proxy, roda direto: npm test.
// Na máquina do Nexus a saída de rede passa por um proxy com
// autenticação e CA própria, que o Chromium não lê do ambiente.
// scripts/rede-nexus.js resolve isso só quando o proxy existe no
// ambiente, sem credencial em arquivo. Fora daqui, é inerte.
const { defineConfig } = require('@playwright/test');
const { opcoesDeRede } = require('./scripts/rede-nexus');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: 'https://www.saucedemo.com',
    testIdAttribute: 'data-test',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...opcoesDeRede(),
  },
});
