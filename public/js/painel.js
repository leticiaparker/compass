const campoRenda = document.getElementById('renda');

function desenhar() {
  const renda = dados.usuario.renda;
  const totalMes = total();
  const sobraMes = sobra();
  const porcentagem = renda ? Math.round(totalMes / renda * 100) : 0;

  document.getElementById('titulo').textContent = porcentagem > 60 ? 'Seu mês está apertado' : 'Seus compromissos fixos';

  campoRenda.value = valorTexto(renda);
  document.getElementById('total').textContent = fmt(totalMes);
  document.getElementById('totalNota').textContent = porcentagem + '% da renda · ' + ativos().length + ' gastos ativos';
  document.getElementById('sobra').textContent = fmt(sobraMes);

  const diasRestantes = diasNoMes(HOJE.getFullYear(), HOJE.getMonth()) - HOJE.getDate() + 1;
  document.getElementById('sobraNota').textContent = sobraMes > 0
    ? fmt0(sobraMes / diasRestantes) + ' por dia até o fim do mês'
    : 'a renda não cobre os fixos deste mês';
  document.getElementById('escala').textContent = 'renda de ' + fmt0(renda);

  desenharBarra(renda, sobraMes);
  desenharProximos();
  desenharHistorico();
  desenharAlertas();
}

function desenharBarra(renda, sobraMes) {
  const barra = document.getElementById('barra');
  barra.innerHTML = '';

  const celular = window.innerWidth < 760;
  const minimoNome = celular ? 22 : 7;
  const minimoValor = celular ? 16 : 5;

  CATEGORIAS.forEach(categoria => {
    let soma = 0;
    ativos().forEach(g => {
      if (g.categoria === categoria) {
        soma = soma + g.valor;
      }
    });
    if (soma > 0) {
      const largura = soma / renda * 100;
      const bloco = document.createElement('div');
      bloco.className = 'segmento';
      bloco.style.flex = soma + ' 1 0';
      bloco.style.backgroundColor = CORES[categoria];
      bloco.style.color = TINTA[categoria];
      bloco.title = categoria + ': ' + fmt(soma);
      bloco.innerHTML = `
        <span class="nome">${largura >= minimoNome ? categoria : ''}</span>
        <span class="valor num">${largura >= minimoValor ? fmt0(soma) : ''}</span>`;
      barra.appendChild(bloco);
    }
  });

  if (sobraMes > 0) {
    const bloco = document.createElement('div');
    bloco.className = 'segmento sobra';
    bloco.style.flex = sobraMes + ' 1 0';
    bloco.innerHTML = `
      <span class="nome miudo">Sobra livre</span>
      <span class="valor num destaque">${fmt0(sobraMes)}</span>`;
    barra.appendChild(bloco);
  }
}

function desenharProximos() {
  const lista = ativos();
  lista.sort((a, b) => {
    if (a.pago !== b.pago) {
      return a.pago ? 1 : -1;
    }
    return a.dia - b.dia;
  });

  const caixa = document.getElementById('proximos');
  caixa.innerHTML = '';
  lista.forEach(g => {
    const perto = !g.pago && g.dia - HOJE.getDate() <= 3;
    const linha = document.createElement('div');
    linha.className = 'item-venc' + (g.pago ? ' pago' : '');
    linha.innerHTML = `
      <span class="dia num ${perto ? 'perto' : ''}">${g.dia}</span>
      <span class="info">
        <span class="nome">${g.nome}</span>
        <span class="miudo" style="display:block">${g.pago ? g.categoria + ' · pago' : g.categoria + (g.obs ? ' · ' + g.obs : '')}</span>
      </span>
      <span class="valor num">${fmt(g.valor)}</span>
      <button class="btn btn-pequeno">${g.pago ? 'Desfazer' : 'Marcar pago'}</button>`;

    linha.querySelector('button').addEventListener('click', async () => {
      await api('PUT', '/api/gastos/' + g.id, { pago: !g.pago });
      await carregarDados();
      desenhar();
    });
    caixa.appendChild(linha);
  });
}

function desenharHistorico() {
  const meses = dados.historico.slice(-4);
  let maior = 1;
  meses.forEach(h => {
    if (h.total > maior) {
      maior = h.total;
    }
  });

  const caixa = document.getElementById('historico');
  caixa.innerHTML = '';
  meses.forEach((h, i) => {
    const numeroMes = Number(h.mes.split('-')[1]) - 1;
    const atual = i === meses.length - 1;
    caixa.insertAdjacentHTML('beforeend', `
      <div class="coluna">
        <span class="miudo num">${fmt0(h.total)}</span>
        <div class="barra ${atual ? 'atual' : ''}" style="height:${Math.round(h.total / maior * 78)}%"></div>
        <span class="miudo">${MESES[numeroMes].slice(0, 3)}</span>
      </div>`);
  });
}

function desenharAlertas() {
  const lista = ativos();
  const alertas = [];

  if (lista.length > 0) {
    let maior = lista[0];
    lista.forEach(g => {
      if (g.valor > maior.valor) {
        maior = g;
      }
    });
    alertas.push({
      titulo: maior.nome + ' pesa ' + Math.round(maior.valor / total() * 100) + '%',
      texto: 'É o maior gasto fixo do mês: ' + fmt(maior.valor) + '. Vale conferir se dá para renegociar.',
      botao: 'Ver na lista', link: 'gastos.html', cor: '#9c6d2b'
    });
  }

  let assinaturas = 0;
  dados.gastos.forEach(g => {
    if (g.categoria === 'Assinaturas') {
      assinaturas = assinaturas + g.valor;
    }
  });
  alertas.push({
    titulo: 'Assinaturas somam ' + fmt0(assinaturas),
    texto: 'Serviços que você não usa podem ser cortados ou trocados por um plano mais barato.',
    botao: 'Simular corte', link: 'metas.html', cor: '#dcc08f'
  });

  const semanas = [[1, 7], [8, 14], [15, 21], [22, 31]];
  let pior = semanas[0];
  let piorTotal = 0;
  semanas.forEach(s => {
    let soma = 0;
    lista.forEach(g => {
      if (g.dia >= s[0] && g.dia <= s[1]) {
        soma = soma + g.valor;
      }
    });
    if (soma > piorTotal) {
      piorTotal = soma;
      pior = s;
    }
  });
  alertas.push({
    titulo: 'Semana pesada',
    texto: 'Entre os dias ' + pior[0] + ' e ' + pior[1] + ' vencem ' + fmt0(piorTotal) + '. Confira se o dinheiro já entrou antes disso.',
    botao: 'Abrir calendário', link: 'calendario.html', cor: '#6e4a1b'
  });

  const caixa = document.getElementById('alertas');
  caixa.innerHTML = '';
  alertas.forEach(a => {
    caixa.insertAdjacentHTML('beforeend', `
      <div class="alerta">
        <h4><span class="ponto" style="background-color:${a.cor}"></span>${a.titulo}</h4>
        <p>${a.texto}</p>
        <a href="${a.link}">${a.botao}</a>
      </div>`);
  });
}

campoRenda.addEventListener('change', async () => {
  await api('PUT', '/api/renda', { renda: paraNumero(campoRenda.value) });
  await carregarDados();
  desenhar();
});

window.onload = async () => {
  await carregarDados();
  desenhar();
};
