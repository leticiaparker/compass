const formNovo = document.getElementById('formNovo');
const modal = document.getElementById('modalExcluir');

let gastoParaExcluir = null;

function opcaoMarcada(nome) {
  return document.querySelector('input[name="' + nome + '"]:checked').value;
}

function situacao(g) {
  if (!g.ativo) {
    return { texto: 'desligado', classe: 'tag-neutra' };
  }
  if (g.pago) {
    return { texto: 'pago', classe: 'tag-neutra' };
  }
  const faltam = g.dia - HOJE.getDate();
  if (faltam < 0) {
    return { texto: 'atrasado', classe: 'tag-destaque' };
  }
  if (faltam === 0) {
    return { texto: 'vence hoje', classe: 'tag-destaque' };
  }
  if (faltam <= 3) {
    return { texto: 'vence em ' + faltam + 'd', classe: 'tag-destaque' };
  }
  return { texto: 'em aberto', classe: 'tag-contorno' };
}

function posicao(g) {
  if (!g.ativo) {
    return 3;
  }
  if (g.pago) {
    return 2;
  }
  return g.dia < HOJE.getDate() ? 0 : 1;
}

function grupoDe(g, agrupar) {
  if (agrupar === 'conta') {
    return g.conta;
  }
  if (agrupar === 'vencimento') {
    if (g.dia <= 10) {
      return 'Dias 1 a 10';
    }
    return g.dia <= 20 ? 'Dias 11 a 20' : 'Dias 21 a 31';
  }
  return g.categoria;
}

function desenhar() {
  const agrupar = opcaoMarcada('agrupar');
  const filtro = opcaoMarcada('filtro');

  document.getElementById('titulo').textContent = ativos().length + ' gastos ativos, ' + fmt(total()) + ' por mês';

  let lista = dados.gastos;
  if (filtro === 'abertos') {
    lista = lista.filter(g => !g.pago);
  }
  if (filtro === 'desligados') {
    lista = lista.filter(g => !g.ativo);
  }

  const grupos = {};
  const nomes = [];
  lista.forEach(g => {
    const chave = grupoDe(g, agrupar);
    if (!grupos[chave]) {
      grupos[chave] = [];
      nomes.push(chave);
    }
    grupos[chave].push(g);
  });
  if (agrupar === 'categoria') {
    nomes.sort((a, b) => CATEGORIAS.indexOf(a) - CATEGORIAS.indexOf(b));
  } else {
    nomes.sort();
  }

  const caixa = document.getElementById('grupos');
  caixa.innerHTML = '';
  let totalFiltro = 0;

  nomes.forEach(nome => {
    const itens = grupos[nome];
    itens.sort((a, b) => posicao(a) - posicao(b) || a.dia - b.dia);
    const totalGrupo = somar(itens.filter(g => g.ativo));
    totalFiltro = totalFiltro + totalGrupo;

    const secao = document.createElement('section');
    secao.className = 'grupo';
    const cor = agrupar === 'categoria' ? CORES[nome] : '#9c6d2b';
    secao.innerHTML = `
      <div class="grupo-topo">
        <span class="ponto" style="background-color:${cor}"></span>
        <h4>${nome}</h4>
        <span class="miudo">${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</span>
        <span class="total num">${fmt(totalGrupo)}</span>
        <span class="miudo num">${Math.round(totalGrupo / (total() || 1) * 100)}%</span>
      </div>`;

    itens.forEach(g => {
      secao.appendChild(criarLinha(g));
    });
    caixa.appendChild(secao);
  });

  if (nomes.length === 0) {
    caixa.innerHTML = '<p class="apoio">Nenhum gasto neste filtro.</p>';
  }

  document.getElementById('totalFiltro').textContent = fmt(totalFiltro);
  const desligados = dados.gastos.filter(g => !g.ativo);
  document.getElementById('desligadosTexto').textContent = desligados.length
    ? desligados.length + ' desligado(s), ' + fmt0(somar(desligados)) + ' fora da conta'
    : 'nenhum gasto desligado';
}

function criarLinha(g) {
  const s = situacao(g);
  const linha = document.createElement('div');
  linha.className = 'linha-gasto' + (g.ativo ? '' : ' desligado');
  linha.innerHTML = `
    <input type="checkbox" class="chave" ${g.ativo ? 'checked' : ''} title="${g.ativo ? 'Desligar para simular o mês sem este gasto' : 'Ligar de volta'}" aria-label="Incluir ${g.nome} na conta">
    <span class="descricao">
      <input type="text" class="campo-nome" value="${g.nome}" aria-label="Descrição">
      <span class="legenda-item">${g.categoria}${g.obs ? ' · ' + g.obs : ''}</span>
    </span>
    <span class="dia num">dia ${g.dia}</span>
    <span class="situacao"><span class="tag ${s.classe}">${s.texto}</span></span>
    <span class="valor miudo">R$ <input type="text" class="campo-valor num" value="${valorTexto(g.valor)}" aria-label="Valor"></span>
    <button class="btn btn-icone btn-pagar ${g.pago ? 'marcado' : ''}" title="${g.pago ? 'Marcado como pago' : 'Marcar como pago'}">✓ ${g.pago ? 'Pago' : 'Pagar'}</button>
    <button class="btn btn-icone" title="Excluir gasto">Excluir</button>`;

  linha.querySelector('.chave').addEventListener('change', () => salvarGasto(g.id, { ativo: !g.ativo }));

  linha.querySelector('.campo-nome').addEventListener('change', evento => {
    salvarGasto(g.id, { nome: evento.target.value });
  });

  linha.querySelector('.campo-valor').addEventListener('change', evento => {
    const valor = paraNumero(evento.target.value);
    salvarGasto(g.id, { valor: valor, valor_original: valor });
  });

  const botoes = linha.querySelectorAll('button');
  botoes[0].addEventListener('click', () => salvarGasto(g.id, { pago: !g.pago }));
  botoes[1].addEventListener('click', () => abrirExclusao(g));
  return linha;
}

async function salvarGasto(id, campos) {
  await api('PUT', '/api/gastos/' + id, campos);
  await carregarDados();
  desenhar();
}

function abrirExclusao(g) {
  gastoParaExcluir = g;
  document.getElementById('modalTitulo').textContent = 'Excluir ' + g.nome + '?';
  document.getElementById('modalTexto').textContent = 'Some da lista e das projeções, junto com o valor de ' + fmt(g.valor) + ' por mês. Para tirar do cálculo sem perder o registro, use "Só desligar".';
  modal.classList.remove('escondido');
}

function fecharExclusao() {
  gastoParaExcluir = null;
  modal.classList.add('escondido');
}

document.getElementById('cancelarExcluir').addEventListener('click', fecharExclusao);

document.getElementById('soDesligar').addEventListener('click', async () => {
  const id = gastoParaExcluir.id;
  fecharExclusao();
  await salvarGasto(id, { ativo: false });
});

document.getElementById('confirmarExcluir').addEventListener('click', async () => {
  const id = gastoParaExcluir.id;
  fecharExclusao();
  await api('DELETE', '/api/gastos/' + id);
  await carregarDados();
  desenhar();
});

function abrirNovo() {
  formNovo.classList.remove('escondido');
  document.getElementById('novoNome').focus();
}

document.getElementById('abrirNovo').addEventListener('click', abrirNovo);

document.getElementById('cancelarNovo').addEventListener('click', () => {
  formNovo.reset();
  formNovo.classList.add('escondido');
});

formNovo.addEventListener('submit', async evento => {
  evento.preventDefault();
  await api('POST', '/api/gastos', {
    nome: document.getElementById('novoNome').value,
    categoria: document.getElementById('novoCategoria').value,
    conta: document.getElementById('novoConta').value,
    dia: Number(document.getElementById('novoDia').value),
    valor: paraNumero(document.getElementById('novoValor').value),
    obs: 'novo'
  });
  formNovo.reset();
  formNovo.classList.add('escondido');
  await carregarDados();
  desenhar();
});

document.querySelectorAll('input[name="agrupar"], input[name="filtro"]').forEach(radio => {
  radio.addEventListener('change', desenhar);
});

document.getElementById('restaurar').addEventListener('click', async () => {
  await api('POST', '/api/gastos/restaurar');
  await carregarDados();
  desenhar();
});

window.onload = async () => {
  await carregarDados();
  desenhar();
  if (window.location.hash === '#novo') {
    abrirNovo();
  }
};
