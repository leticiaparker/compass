const campoArquivo = document.getElementById('arquivo');
const caixaErro = document.getElementById('erro');

let encontrados = [];

const PALAVRAS = [
  { palavra: 'SEGURO', categoria: 'Moradia' },
  { palavra: 'ALUGUEL', categoria: 'Moradia' },
  { palavra: 'CONDOMINIO', categoria: 'Moradia' },
  { palavra: 'ENERGIA', categoria: 'Moradia' },
  { palavra: 'INTERNET', categoria: 'Moradia' },
  { palavra: 'SPOTIFY', categoria: 'Assinaturas' },
  { palavra: 'NETFLIX', categoria: 'Assinaturas' },
  { palavra: 'CELULAR', categoria: 'Assinaturas' },
  { palavra: 'NOTION', categoria: 'Trabalho' },
  { palavra: 'ADOBE', categoria: 'Trabalho' },
  { palavra: 'COWORKING', categoria: 'Trabalho' },
  { palavra: 'UNIMED', categoria: 'Saúde' },
  { palavra: 'ACADEMIA', categoria: 'Saúde' },
  { palavra: 'UBER', categoria: 'Transporte' },
  { palavra: 'POSTO', categoria: 'Transporte' },
  { palavra: 'FACULDADE', categoria: 'Educação' },
  { palavra: 'CURSO', categoria: 'Educação' }
];

function adivinharCategoria(descricao) {
  let categoria = 'Assinaturas';
  PALAVRAS.forEach(p => {
    if (descricao.toUpperCase().includes(p.palavra)) {
      categoria = p.categoria;
    }
  });
  return categoria;
}

function nomeBonito(descricao) {
  const minusculo = descricao.toLowerCase();
  return minusculo.charAt(0).toUpperCase() + minusculo.slice(1);
}

function analisar(texto, nomeArquivo) {
  const linhas = texto.split('\n');
  const cobrancas = {};
  let lancamentos = 0;

  linhas.forEach((linha, indice) => {
    const partes = linha.trim().split(';');
    if (indice === 0 || partes.length < 3) {
      return;
    }
    lancamentos = lancamentos + 1;

    const data = partes[0];
    const descricao = partes[1].trim();
    const valor = paraNumero(partes[2]);

    if (valor >= 0) {
      return;
    }

    const mes = data.slice(0, 7);
    const dia = Number(data.slice(8, 10));
    if (!cobrancas[descricao]) {
      cobrancas[descricao] = { meses: [], valores: [], dia: dia };
    }
    const c = cobrancas[descricao];
    if (!c.meses.includes(mes)) {
      c.meses.push(mes);
    }
    c.valores.push(-valor);
    c.dia = dia;
  });

  encontrados = [];
  Object.keys(cobrancas).forEach(descricao => {
    const c = cobrancas[descricao];
    if (c.meses.length >= 3) {
      const iguais = c.valores.every(v => v === c.valores[0]);
      let soma = 0;
      c.valores.forEach(v => {
        soma = soma + v;
      });
      const categoria = adivinharCategoria(descricao);
      encontrados.push({
        descricao: descricao,
        nome: nomeBonito(descricao),
        categoria: categoria,
        conta: categoria === 'Trabalho' ? 'Trabalho' : 'Pessoal',
        dia: c.dia,
        valor: iguais ? c.valores[0] : Math.round(soma / c.valores.length * 100) / 100,
        detalhe: 'dia ' + c.dia + ' · ' + (iguais ? c.meses.length + ' meses iguais' : 'valor variável'),
        marcado: iguais
      });
    }
  });

  mostrarResultado(lancamentos, nomeArquivo);
}

function mostrarResultado(lancamentos, nomeArquivo) {
  if (encontrados.length === 0) {
    caixaErro.textContent = 'Não achamos cobranças que se repetem neste arquivo. Confira se ele tem três meses de extrato no formato data;descrição;valor.';
    caixaErro.classList.remove('escondido');
    document.getElementById('resultado').classList.add('escondido');
    return;
  }
  caixaErro.classList.add('escondido');

  document.getElementById('resultadoTitulo').textContent = 'Encontramos ' + encontrados.length + ' cobranças que se repetem';
  document.getElementById('resultadoTexto').textContent = 'De ' + lancamentos + ' lançamentos do arquivo ' + nomeArquivo + ', estas aparecem em pelo menos três meses. Confirme as que são gastos fixos.';

  const lista = document.getElementById('lista');
  lista.innerHTML = '';
  encontrados.forEach(item => {
    const linha = document.createElement('label');
    linha.className = 'item-import';
    linha.innerHTML = `
      <input type="checkbox" ${item.marcado ? 'checked' : ''}>
      <span class="nome">${item.descricao}<span class="miudo" style="display:block">${item.detalhe} · ${item.categoria}</span></span>
      <span class="num">${fmt(item.valor)}</span>`;
    linha.querySelector('input').addEventListener('change', evento => {
      item.marcado = evento.target.checked;
      atualizarBotao();
    });
    lista.appendChild(linha);
  });

  atualizarBotao();
  document.getElementById('resultado').classList.remove('escondido');
}

function atualizarBotao() {
  const quantos = encontrados.filter(item => item.marcado).length;
  document.getElementById('confirmar').textContent = 'Adicionar ' + quantos + ' gasto(s)';
}

campoArquivo.addEventListener('change', async () => {
  const arquivo = campoArquivo.files[0];
  if (!arquivo) {
    return;
  }
  const texto = await arquivo.text();
  analisar(texto, arquivo.name);
});

document.getElementById('usarExemplo').addEventListener('click', async evento => {
  evento.preventDefault();
  const resposta = await fetch('exemplo-extrato.csv');
  analisar(await resposta.text(), 'exemplo-extrato.csv');
});

document.getElementById('confirmar').addEventListener('click', async () => {
  const escolhidos = encontrados.filter(item => item.marcado);
  for (let i = 0; i < escolhidos.length; i++) {
    const item = escolhidos[i];
    await api('POST', '/api/gastos', {
      nome: item.nome,
      categoria: item.categoria,
      conta: item.conta,
      dia: item.dia,
      valor: item.valor,
      obs: 'do extrato'
    });
  }
  window.location.href = 'gastos.html';
});

window.onload = carregarDados;
