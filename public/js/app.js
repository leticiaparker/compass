const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const CATEGORIAS = ['Moradia', 'Trabalho', 'Saúde', 'Transporte', 'Assinaturas', 'Educação'];

const CORES = {
  'Moradia': '#6e4a1b',
  'Trabalho': '#b68235',
  'Saúde': '#dcc08f',
  'Transporte': '#9c6d2b',
  'Assinaturas': '#ead7b5',
  'Educação': '#c99a55'
};
const TINTA = {
  'Moradia': '#f4ead9',
  'Trabalho': '#ffffff',
  'Saúde': '#4a3112',
  'Transporte': '#f4ead9',
  'Assinaturas': '#4a3112',
  'Educação': '#4a3112'
};

const CONTAS_DE_EPOCA = {
  0: { valor: 640, nota: 'material e impostos' },
  10: { valor: 180, nota: 'seguro anual' },
  11: { valor: 1420, nota: '13º do contador, IPVA' }
};

const HOJE = new Date();

let dados = null;

async function api(metodo, url, corpo) {
  const opcoes = { method: metodo, headers: { 'Content-Type': 'application/json' } };
  if (corpo) {
    opcoes.body = JSON.stringify(corpo);
  }
  const avisoServidor = 'O servidor do Compass não respondeu. No terminal, rode npm start e abra http://localhost:3000 (o Live Server e o arquivo aberto direto não rodam a API).';
  let resposta;
  let json;
  try {
    resposta = await fetch(url, opcoes);
    json = JSON.parse(await resposta.text());
  } catch (erro) {
    throw new Error(avisoServidor);
  }

  if (resposta.status === 401 && url !== '/api/login') {
    window.location.href = 'index.html';
  }
  if (!resposta.ok) {
    throw new Error(json.erro || 'Algo deu errado.');
  }
  return json;
}

async function carregarDados() {
  dados = await api('GET', '/api/dados');
  preencherCabecalho();
}

function fmt(valor) {
  const sinal = valor < 0 ? '−' : '';
  return sinal + 'R$ ' + Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmt0(valor) {
  const sinal = valor < 0 ? '−' : '';
  return sinal + 'R$ ' + Math.round(Math.abs(valor)).toLocaleString('pt-BR');
}

function valorTexto(valor) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function paraNumero(texto) {
  const limpo = String(texto).replace('R$', '').trim().split('.').join('').replace(',', '.');
  const numero = Number(limpo);
  return isNaN(numero) ? 0 : numero;
}

function maiuscula(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function ativos() {
  const lista = [];
  dados.gastos.forEach(g => {
    if (g.ativo) {
      lista.push(g);
    }
  });
  return lista;
}

function somar(lista) {
  let total = 0;
  lista.forEach(g => {
    total = total + g.valor;
  });
  return total;
}

function total() {
  return somar(ativos());
}

function sobra() {
  return dados.usuario.renda - total();
}

function diasNoMes(ano, mes) {
  return new Date(ano, mes + 1, 0).getDate();
}

function preencherCabecalho() {
  const saudacao = document.getElementById('saudacao');
  if (saudacao) {
    saudacao.textContent = 'conta de ' + dados.usuario.nome.split(' ')[0];
  }
  const mes = document.getElementById('mesAtual');
  if (mes) {
    mes.textContent = maiuscula(MESES[HOJE.getMonth()]) + ' ' + HOJE.getFullYear();
  }
}

const botaoSair = document.getElementById('sair');
if (botaoSair) {
  botaoSair.addEventListener('click', async () => {
    await api('POST', '/api/sair');
    window.location.href = 'index.html';
  });
}
