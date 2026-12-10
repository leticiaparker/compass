const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const banco = require('./banco');

const PORTA = 3000;
const PASTA_PUBLICA = path.join(__dirname, 'public');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.csv': 'text/csv; charset=utf-8'
};

const CATEGORIAS = ['Moradia', 'Trabalho', 'Saúde', 'Transporte', 'Assinaturas', 'Educação'];

const URL_FERIADOS = 'https://brasilapi.com.br/api/feriados/v1/';
const cacheFeriados = {};

banco.criarDemo();

function responderJSON(resposta, status, objeto) {
  resposta.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  resposta.end(JSON.stringify(objeto));
}

function lerCorpo(requisicao, callback) {
  let texto = '';
  requisicao.on('data', pedaco => {
    texto = texto + pedaco;
  });
  requisicao.on('end', () => {
    try {
      callback(texto ? JSON.parse(texto) : {});
    } catch (erro) {
      callback({});
    }
  });
}

function lerToken(requisicao) {
  const cookies = (requisicao.headers.cookie || '').split(';');
  for (let i = 0; i < cookies.length; i++) {
    const par = cookies[i].trim().split('=');
    if (par[0] === 'sessao') {
      return par[1];
    }
  }
  return '';
}

function abrirSessao(resposta, usuarioId) {
  const token = banco.criarSessao(usuarioId);
  const cookie = 'sessao=' + token + '; HttpOnly; Path=/; SameSite=Lax';
  resposta.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': cookie });
  resposta.end(JSON.stringify({ ok: true }));
}

function gastoValido(g) {
  return typeof g.nome === 'string' && g.nome.trim() !== ''
    && CATEGORIAS.includes(g.categoria)
    && (g.conta === 'Pessoal' || g.conta === 'Trabalho')
    && Number(g.dia) >= 1 && Number(g.dia) <= 31
    && Number(g.valor) >= 0;
}

function limparGasto(g) {
  return {
    nome: g.nome.trim(),
    categoria: g.categoria,
    conta: g.conta,
    dia: Math.round(Number(g.dia)),
    valor: Number(g.valor),
    obs: String(g.obs || '')
  };
}

async function buscarFeriados(ano) {
  if (cacheFeriados[ano]) {
    return { disponivel: true, feriados: cacheFeriados[ano] };
  }
  try {
    const resposta = await fetch(URL_FERIADOS + ano, { signal: AbortSignal.timeout(5000) });
    if (!resposta.ok) {
      throw new Error('BrasilAPI respondeu ' + resposta.status);
    }
    const lista = await resposta.json();
    const feriados = lista.map(f => ({ data: String(f.date), nome: String(f.name) }));
    cacheFeriados[ano] = feriados;
    return { disponivel: true, feriados: feriados };
  } catch (erro) {
    console.log('Não foi possível buscar os feriados de ' + ano + ': ' + erro.message);
    return { disponivel: false, feriados: [] };
  }
}

function entregarArquivo(url, resposta) {
  const arquivo = url === '/' ? '/index.html' : url;
  const caminho = path.join(PASTA_PUBLICA, path.normalize(arquivo));

  if (!caminho.startsWith(PASTA_PUBLICA)) {
    resposta.writeHead(404);
    resposta.end();
    return;
  }

  fs.readFile(caminho, (erro, conteudo) => {
    if (erro) {
      resposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      resposta.end('Página não encontrada');
      return;
    }
    resposta.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'text/plain' });
    resposta.end(conteudo);
  });
}

function tratarApi(metodo, url, requisicao, resposta) {

  if (metodo === 'POST' && url === '/api/cadastro') {
    lerCorpo(requisicao, corpo => {
      const nome = String(corpo.nome || '').trim();
      const email = String(corpo.email || '').trim().toLowerCase();
      const senha = String(corpo.senha || '');
      if (nome === '' || !email.includes('@')) {
        return responderJSON(resposta, 400, { erro: 'Preencha seu nome e um e-mail válido.' });
      }
      if (senha.length < 8) {
        return responderJSON(resposta, 400, { erro: 'A senha precisa ter ao menos 8 caracteres.' });
      }
      if (banco.buscarUsuarioPorEmail(email)) {
        return responderJSON(resposta, 409, { erro: 'Já existe uma conta com esse e-mail.' });
      }
      const id = banco.criarUsuario(nome, email, senha);
      abrirSessao(resposta, id);
    });
    return;
  }

  if (metodo === 'POST' && url === '/api/login') {
    lerCorpo(requisicao, corpo => {
      const email = String(corpo.email || '').trim().toLowerCase();
      const usuario = banco.buscarUsuarioPorEmail(email);
      if (!usuario || !banco.conferirSenha(String(corpo.senha || ''), usuario.senha_hash)) {
        return responderJSON(resposta, 401, { erro: 'E-mail ou senha incorretos.' });
      }
      abrirSessao(resposta, usuario.id);
    });
    return;
  }

  const token = lerToken(requisicao);
  const usuario = token ? banco.usuarioDaSessao(token) : null;
  if (!usuario) {
    return responderJSON(resposta, 401, { erro: 'Faça login para continuar.' });
  }

  if (metodo === 'POST' && url === '/api/sair') {
    banco.apagarSessao(token);
    resposta.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': 'sessao=; Path=/; Max-Age=0' });
    resposta.end(JSON.stringify({ ok: true }));
    return;
  }

  if (metodo === 'GET' && url === '/api/dados') {
    return responderJSON(resposta, 200, banco.dadosDoUsuario(usuario.id));
  }

  if (metodo === 'GET' && url.startsWith('/api/feriados/')) {
    const ano = Number(url.split('/')[3]);
    if (!(ano >= 1900 && ano <= 2199)) {
      return responderJSON(resposta, 400, { erro: 'Ano inválido.' });
    }
    buscarFeriados(ano).then(resultado => responderJSON(resposta, 200, resultado));
    return;
  }

  if (metodo === 'PUT' && url === '/api/renda') {
    lerCorpo(requisicao, corpo => {
      const renda = Number(corpo.renda);
      if (!(renda >= 0)) {
        return responderJSON(resposta, 400, { erro: 'Renda inválida.' });
      }
      banco.salvarRenda(usuario.id, renda);
      responderJSON(resposta, 200, { ok: true });
    });
    return;
  }

  if (metodo === 'POST' && url === '/api/onboarding') {
    lerCorpo(requisicao, corpo => {
      banco.salvarRenda(usuario.id, Number(corpo.renda) || 0);
      (corpo.gastos || []).forEach(g => {
        if (gastoValido(g)) {
          banco.criarGasto(usuario.id, limparGasto(g));
        }
      });
      if (corpo.meta && corpo.meta.nome) {
        banco.salvarMeta(usuario.id, { nome: String(corpo.meta.nome), alvo: Number(corpo.meta.alvo) || 0, guardado: 0, mensal: 0 });
      }
      responderJSON(resposta, 200, { ok: true });
    });
    return;
  }

  if (metodo === 'POST' && url === '/api/gastos') {
    lerCorpo(requisicao, corpo => {
      if (!gastoValido(corpo)) {
        return responderJSON(resposta, 400, { erro: 'Confira descrição, categoria, dia e valor.' });
      }
      banco.criarGasto(usuario.id, limparGasto(corpo));
      responderJSON(resposta, 201, { ok: true });
    });
    return;
  }

  if (metodo === 'POST' && url === '/api/gastos/restaurar') {
    banco.restaurarGastos(usuario.id);
    return responderJSON(resposta, 200, { ok: true });
  }

  if (url.startsWith('/api/gastos/')) {
    const id = Number(url.split('/')[3]);
    if (metodo === 'PUT') {
      lerCorpo(requisicao, corpo => {
        banco.atualizarGasto(usuario.id, id, corpo);
        responderJSON(resposta, 200, { ok: true });
      });
      return;
    }
    if (metodo === 'DELETE') {
      banco.excluirGasto(usuario.id, id);
      return responderJSON(resposta, 200, { ok: true });
    }
  }

  if (metodo === 'PUT' && url === '/api/meta') {
    lerCorpo(requisicao, corpo => {
      banco.salvarMeta(usuario.id, {
        nome: String(corpo.nome || 'Minha meta'),
        alvo: Number(corpo.alvo) || 0,
        guardado: Number(corpo.guardado) || 0,
        mensal: Number(corpo.mensal) || 0
      });
      responderJSON(resposta, 200, { ok: true });
    });
    return;
  }

  responderJSON(resposta, 404, { erro: 'Rota não encontrada.' });
}

const servidor = http.createServer((requisicao, resposta) => {
  const url = requisicao.url.split('?')[0];
  if (url.startsWith('/api/')) {
    tratarApi(requisicao.method, url, requisicao, resposta);
  } else {
    entregarArquivo(url, resposta);
  }
});

servidor.listen(PORTA, () => {
  console.log('Compass rodando em http://localhost:' + PORTA);

  const redes = os.networkInterfaces();
  Object.keys(redes).forEach(nome => {
    redes[nome].forEach(rede => {
      if (rede.family === 'IPv4' && !rede.internal) {
        console.log('No celular (mesmo Wi-Fi): http://' + rede.address + ':' + PORTA);
      }
    });
  });

  console.log('Conta de teste: demo@compass.com / compass123');
});
