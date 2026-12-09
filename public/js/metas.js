const barraMensal = document.getElementById('mensal');

const SUGESTOES_CORTE = [
  { palavra: 'streaming', titulo: 'Streaming sem uso', fator: 0.33, nota: 'Se você não usa todos os serviços, aplicar mantém só um; desligar tira todos da conta.' },
  { palavra: 'adobe', titulo: 'Adobe no plano anual', fator: 0.72, nota: 'O mesmo pacote sai 28% menos no compromisso de 12 meses.' },
  { palavra: 'academia', titulo: 'Academia trimestral', fator: 0.83, nota: 'Se você vai toda semana, o plano trimestral cobre isso por menos.' },
  { palavra: 'internet', titulo: 'Internet com portabilidade', fator: 0.85, nota: 'Ligar e pedir o valor de portabilidade costuma baixar a mensalidade.' }
];

function cortesDoUsuario() {
  const lista = [];
  SUGESTOES_CORTE.forEach(s => {
    dados.gastos.forEach(g => {
      if (g.nome.toLowerCase().includes(s.palavra)) {
        const novo = Math.round(g.valor_original * s.fator);
        lista.push({ sugestao: s, gasto: g, novo: novo });
      }
    });
  });
  return lista;
}

function desenharPrazo(meta, mensal) {
  const falta = Math.max(meta.alvo - meta.guardado, 0);
  document.getElementById('mensalTexto').textContent = fmt0(mensal);
  document.getElementById('resumo').textContent = 'Sobram ' + fmt(sobra()) + ' este mês. Você está direcionando ' + fmt0(mensal) + '.';

  if (mensal > 0) {
    const meses = Math.ceil(falta / mensal);
    const chegada = new Date(HOJE.getFullYear(), HOJE.getMonth() + meses, 1);
    document.getElementById('prazo').textContent = 'Nesse ritmo você chega em ' + MESES[chegada.getMonth()] + ' de ' + chegada.getFullYear() + ', em ' + meses + ' meses. Sobram ' + fmt0(sobra() - mensal) + ' livres por mês.';
  } else {
    document.getElementById('prazo').textContent = 'Sem aporte mensal a meta não avança.';
  }
}

function desenhar() {
  if (!dados.meta) {
    dados.meta = { nome: 'Reserva de três meses', alvo: Math.round(total() * 3), guardado: 0, mensal: 0 };
  }
  const meta = dados.meta;
  const porcentagem = meta.alvo ? Math.round(meta.guardado / meta.alvo * 100) : 0;

  document.getElementById('metaNome').textContent = meta.nome;
  document.getElementById('metaTag').textContent = meta.guardado >= meta.alvo ? 'concluída' : 'em curso';
  document.getElementById('metaAtual').textContent = fmt0(meta.guardado);
  document.getElementById('metaAlvo').textContent = fmt0(meta.alvo);
  document.getElementById('metaBarra').style.width = Math.min(100, porcentagem) + '%';
  document.getElementById('metaPorcentagem').textContent = porcentagem + '% concluído';
  document.getElementById('metaFalta').textContent = 'faltam ' + fmt0(Math.max(meta.alvo - meta.guardado, 0));

  barraMensal.max = Math.max(200, Math.round(sobra() / 20) * 20);
  barraMensal.value = meta.mensal;
  desenharPrazo(meta, meta.mensal);

  desenharCortes();
}

function desenharCortes() {
  const caixa = document.getElementById('cortes');
  caixa.innerHTML = '';
  let economia = 0;

  const cortes = cortesDoUsuario();
  cortes.forEach(c => {
    const g = c.gasto;
    const desligado = !g.ativo;
    const aplicado = g.ativo && g.valor < g.valor_original;

    if (desligado) {
      economia = economia + g.valor;
    } else {
      economia = economia + (g.valor_original - g.valor);
    }

    const div = document.createElement('div');
    div.className = 'corte';
    div.innerHTML = `
      <div class="topo-corte">
        <span>${c.sugestao.titulo}</span>
        <span class="num">−${fmt0(desligado ? g.valor : g.valor_original - c.novo)}/mês</span>
      </div>
      <p>${c.sugestao.nota}</p>
      <div class="acoes">
        <button class="btn btn-pequeno ${aplicado ? 'ativo' : ''}">Aplicar</button>
        <button class="btn btn-pequeno ${desligado ? 'ativo' : ''}">Desligar</button>
      </div>`;

    const botoes = div.querySelectorAll('button');

    botoes[0].addEventListener('click', async () => {
      const valor = aplicado ? g.valor_original : c.novo;
      await api('PUT', '/api/gastos/' + g.id, { valor: valor, ativo: true });
      await carregarDados();
      desenhar();
    });

    botoes[1].addEventListener('click', async () => {
      await api('PUT', '/api/gastos/' + g.id, { ativo: desligado });
      await carregarDados();
      desenhar();
    });

    caixa.appendChild(div);
  });

  if (cortes.length === 0) {
    caixa.innerHTML = '<p class="apoio">Nenhuma sugestão para os seus gastos por enquanto.</p>';
  }

  document.getElementById('economia').textContent = fmt0(economia);
  document.getElementById('economiaAno').textContent = 'por mês · ' + fmt0(economia * 12) + ' no ano';
}

barraMensal.addEventListener('input', () => {
  desenharPrazo(dados.meta, Number(barraMensal.value));
});

barraMensal.addEventListener('change', async () => {
  dados.meta.mensal = Number(barraMensal.value);
  await api('PUT', '/api/meta', dados.meta);
});

window.onload = async () => {
  await carregarDados();
  desenhar();
};
