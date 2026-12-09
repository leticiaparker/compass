function desenhar() {
  const sobraBase = sobra();

  const meses = [];
  for (let i = 1; i <= 6; i++) {
    const numeroMes = (HOJE.getMonth() + i) % 12;
    const extra = CONTAS_DE_EPOCA[numeroMes];
    meses.push({
      nome: MESES[numeroMes].slice(0, 3),
      nomeCompleto: MESES[numeroMes],
      extra: extra ? extra.valor : 0,
      nota: extra ? extra.nota : 'mês típico',
      sobra: sobraBase - (extra ? extra.valor : 0)
    });
  }

  let maior = 1;
  let soma = 0;
  let pior = meses[0];
  meses.forEach(m => {
    if (m.sobra > maior) {
      maior = m.sobra;
    }
    if (m.sobra < pior.sobra) {
      pior = m;
    }
    soma = soma + m.sobra;
  });
  const media = soma / meses.length;

  const grafico = document.getElementById('grafico');
  grafico.innerHTML = '';
  meses.forEach(m => {
    const altura = Math.max(4, Math.round(Math.max(m.sobra, 0) / maior * 84));
    const critico = m.sobra < media * 0.75;
    grafico.insertAdjacentHTML('beforeend', `
      <div class="coluna">
        <span class="valor num ${critico ? 'destaque' : ''}">${fmt0(m.sobra)}</span>
        <div class="barra ${critico ? 'critico' : ''}" style="height:${altura}%" title="${m.nome}: sobra de ${fmt(m.sobra)}"></div>
      </div>`);
  });

  const linha = document.createElement('div');
  linha.className = 'linha-media';
  linha.style.bottom = Math.round(Math.max(media, 0) / maior * 84) + '%';
  grafico.appendChild(linha);

  const nomes = document.getElementById('meses');
  nomes.innerHTML = '';
  meses.forEach(m => {
    nomes.insertAdjacentHTML('beforeend', `<div><strong>${m.nome}</strong><span class="miudo">${m.nota}</span></div>`);
  });

  document.getElementById('apertadoTitulo').textContent = maiuscula(pior.nomeCompleto);
  document.getElementById('apertadoTexto').textContent = 'Sobra de ' + fmt0(pior.sobra) + ' contra ' + fmt0(media) + ' na média. Causa: ' + pior.nota + '.';

  let extrasNoAno = 0;
  for (let i = 0; i < 12; i++) {
    if (CONTAS_DE_EPOCA[i]) {
      extrasNoAno = extrasNoAno + CONTAS_DE_EPOCA[i].valor;
    }
  }
  document.getElementById('reservaTitulo').textContent = fmt0(extrasNoAno / 12) + ' por mês';

  const desligados = dados.gastos.filter(g => !g.ativo);
  const economia = somar(desligados);
  document.getElementById('corteTitulo').textContent = fmt0(economia) + ' por mês';
  document.getElementById('corteTexto').textContent = desligados.length
    ? 'Os ' + desligados.length + ' gastos desligados na simulação valem ' + fmt0(economia * 12) + ' por ano.'
    : 'Nada desligado agora. Desligue um gasto na lista para ver o efeito aqui.';
}

window.onload = async () => {
  await carregarDados();
  desenhar();
};
