// pjecalc-mcp-skill · scripts/pjecalc-falso.mjs
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright (C) 2026 Lucianum (https://github.com/lucianumm)
// Uso comercial exige licença do titular: veja LICENSE e LICENCA-COMERCIAL.md.
// PJe-Calc de mentira para os testes offline: uma pasta de instalação temporária e um servidor HTTP com as poucas
// telas de que os testes precisam (início, tabelas de índices, atualização online e Liquidar). Não calcula nada:
// serve para provar o que o MCP recusa ANTES de tocar num cálculo.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export const SENHA_FALSA = 'senha-"do"-banco';
export const TOKEN_FALSO = 'TokenDeTeste0123456789==';

const link = (nome, i) => `<a id="formulario:j_id1:${i}:j_id2:0:j_id3" href="#" onclick="jsfcljs(document.getElementById('formulario'),{'menu':'${nome}'},'');return false">${nome}</a>`;
const MENUS = ['Liquidar', 'Exportar', 'Correção Monetária', 'Juros de Mora', 'Atualização de Tabelas e Índices'];

export async function subirPjeCalcFalso() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pjecalc falso ção '));
  const grava = (rel, conteudo) => { const p = path.join(pasta, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, conteudo, 'latin1'); };
  // o que o servidor mostra e o que ele registrou
  const estado = { ultimoIndice: '11/2026', liquidar: 'ok', atualizacaoOnline: 'ok', totalErros: 0, eventos: [] };

  const pagina = (corpo) => `<html><body><form id="formulario" name="formulario" method="post" action="/pjecalc/pages/calculo/calculo.jsf"><input type="hidden" name="formulario" value="formulario" />
${MENUS.map(link).join('\n')}
<select name="formulario:listaCalculosRecentes" size="10" ondblclick="jsfcljs(document.getElementById('formulario'),{'abrir':'1'},'')"><option value="7">7</option></select>
<input id="formulario:idCalculo" name="formulario:idCalculo" type="hidden" value="7" />
${corpo}</form></body></html>`;
  const telas = {
    'Correção Monetária': () => pagina(`<div>Tabelas &gt; Correção Monetária</div><div>${estado.ultimoIndice}</div>`),
    'Juros de Mora': () => pagina(`<div>Tabelas &gt; Juros de Mora</div><div>${estado.ultimoIndice}</div>`),
    'Atualização de Tabelas e Índices': () => pagina('<input type="submit" id="formulario:atualizarOnline" name="formulario:atualizarOnline" value="Atualizar" />'),
    Liquidar: () => (estado.liquidar === 'erro' ? '<html><body><h1>Erro Interno no Servidor</h1></body></html>'
      : estado.liquidar === 'outra' ? pagina('<div>Dados do Cálculo</div>')
        : pagina(`<input id="formulario:dataDeLiquidacaoInputDate" name="formulario:dataDeLiquidacaoInputDate" type="text" value="30/11/2026" /><input id="formulario:liquidar" name="formulario:liquidar" type="button" value="Liquidar" />
${estado.totalErros ? `<div class="boxModuloValidacao"></div><input id="formulario:totalErros" type="text" name="formulario:totalErros" value="${estado.totalErros}" disabled="disabled" /><input id="formulario:totalAlertas" type="text" name="formulario:totalAlertas" value="2" disabled="disabled" />` : '<span class="validacaoSucesso">Não há pendências.</span>'}`)),
  };

  const servidor = http.createServer((req, res) => {
    let corpo = '';
    req.setEncoding('latin1');
    req.on('data', (d) => { corpo += d; });
    req.on('end', () => {
      const campos = new URLSearchParams(corpo);
      let html = pagina('<div>PJe-Calc</div>');
      if (req.method === 'POST') {
        // o cliente envia ISO-8859-1 em %XX: volta o nome do menu pelo começo sem acento
        const bruto = /(?:^|&)menu=([^&]*)/.exec(corpo);
        const menu = bruto && decodeURIComponent(bruto[1].replace(/\+/g, ' ').replace(/%([89A-F][0-9A-F])/gi, (_, h) => encodeURIComponent(String.fromCharCode(parseInt(h, 16)))));
        const nome = menu || (campos.has('formulario:atualizarOnline') ? 'atualizarOnline' : campos.has('abrir') ? 'abrir' : 'tabela');
        if (!/_server_submit/.test(corpo)) estado.eventos.push(nome);
        if (menu && telas[menu]) html = telas[menu]();
        else if (nome === 'atualizarOnline') html = pagina(estado.atualizacaoOnline === 'ok' ? '<div>Sucesso.</div><div>Operação realizada com sucesso</div>' : '<div>Erro.</div>\n<div>Serviço indisponível</div>');
        else if (nome === 'tabela') html = pagina(`<div>Tabelas &gt; ${/JurosTaxaLegal/.test(corpo) ? 'Juros de Mora' : 'Correção Monetária'}</div><div>${estado.ultimoIndice}</div>`);
      } else if (/versao\.html/.test(req.url)) html = '<html>Versão: 2.16.0</html>';
      res.writeHead(200, { 'Content-Type': 'text/html; charset=ISO-8859-1' });
      res.end(Buffer.from(html, 'latin1'));
    });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const porta = servidor.address().port;

  grava('bin/pjecalc.jar', 'falso');
  grava('tomcat/conf/server.xml', `<Server port="1" shutdown="SHUTDOWN">\r\n<Connector port="${porta}" protocol="HTTP/1.1"/>\r\n</Server>`);
  grava('tomcat/logs/catalina.log', `INFO inicio\r\n-Dseguranca.pjecalc.tokenServicos=${TOKEN_FALSO}\r\n`);
  grava('tomcat/webapps/pjecalc/versao.html', '<html>Versão: 2.16.0</html>');
  grava('tomcat/webapps/pjecalc/META-INF/context.xml', `<Context>\r\n<Resource name="jdbc/pjeCalcDS" password="${SENHA_FALSA.replace(/"/g, '&quot;')}" url="jdbc:h2:.dados/pjecalc" username="usuario"/>\r\n</Context>`);
  grava('tomcat/webapps/pjecalc/templateFerias/ExemploFerias.csv', 'inicio;fim\r\n');
  for (const bat of ['iniciarPjeCalc.bat', 'iniciarPjeCalcDebug.bat']) grava(bat, `start bin\\jre\\bin\\javaw -Dseguranca.pjecalc.tokenServicos=${TOKEN_FALSO} -Xms1024m -Xmx2048m -jar bin\\pjecalc.jar\r\n`);
  grava('segredo.txt', 'conteudo fora das pastas permitidas');
  fs.mkdirSync(path.join(pasta, '.dados'), { recursive: true });
  return {
    pasta, estado, porta,
    env: { PJECALC_HOME: pasta, PJECALC_MCP_SAIDA: path.join(pasta, 'saida') },
    ler: (rel) => fs.readFileSync(path.join(pasta, rel), 'latin1'),
    async fechar() { servidor.closeAllConnections(); await new Promise((ok) => servidor.close(ok)); fs.rmSync(pasta, { recursive: true, force: true }); },
  };
}
