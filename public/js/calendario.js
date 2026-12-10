let mesVisto = HOJE.getMonth();
let anoVisto = HOJE.getFullYear();

const feriadosPorAno = {};

async function carregarFeriados(ano) {
  if (feriadosPorAno[ano]) {
    return;
  }
  try {
    feriadosPorAno[ano] = await api('GET', '/api/feriados/' + ano);
  } catch (erro) {
    feriadosPorAno[ano] = { disponivel: false, feriados: [] };
  }
}

function feriadoDoDia(dia) {
  const info = feriadosPorAno[anoVisto];
  if (!info) {
    return null;
  }
  const data = anoVisto + '-' + String(mesVisto + 1).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
  return info.feriados.find(f => f.data === data) || null;
}

function desenharFeriados(lista) {
  const caixa = document.getElementById('feriados');
  caixa.innerHTML = '';
  const info = feriadosPorAno[anoVisto];

  if (!info) {
    caixa.textContent = 'Buscando feriados...';
    return;
  }
  if (!info.disponivel) {
    caixa.textContent = 'Não foi possível consultar os feriados agora (sem internet ou BrasilAPI fora do ar).';
    return;
  }

  let algum = false;
  for (let dia = 1; dia <= diasNoMes(anoVisto, mesVisto); dia++) {
    const feriado = feriadoDoDia(dia);
    if (!feriado) {
      continue;
    }
    algum = true;
    const contas = lista.filter(g => g.dia === dia);
    const p = document.createElement('p');
    const titulo = document.createElement('strong');
    titulo.textContent = 'Dia ' + dia + ': ' + feriado.nome;
    p.appendChild(titulo);
    p.appendChild(document.createElement('br'));
    p.appendChild(document.createTextNode(contas.length
      ? 'Vence ' + contas.map(g => g.nome).join(', ') + '. Boleto pago no feriado só compensa no próximo dia útil: pague antes.'
      : 'Nenhuma conta vence neste dia.'));
    caixa.appendChild(p);
  }
  if (!algum) {
    caixa.textContent = 'Nenhum feriado nacional neste mês.';
  }
}

function fase() {
  const visto = anoVisto * 12 + mesVisto;
  const atual = HOJE.getFullYear() * 12 + HOJE.getMonth();
  if (visto < atual) {
    return -1;
  }
  return visto > atual ? 1 : 0;
}

function notaDoMes() {
  const lista = ativos();
  const totalMes = total();

  if (fase() < 0) {
    const chave = anoVisto + '-' + String(mesVisto + 1).padStart(2, '0');
    let fechado = null;
    dados.historico.forEach(h => {
      if (h.mes === chave) {
        fechado = h.total;
      }
    });
    return fechado !== null
      ? 'Mês fechado · ' + fmt0(fechado) + ' pagos em gastos fixos'
      : 'Mês fechado · sem lançamentos registrados';
  }

  if (fase() === 0) {
    const abertos = lista.filter(g => !g.pago);
    const falta = somar(abertos);
    if (abertos.length === 0) {
      return 'Tudo pago este mês · ' + fmt0(totalMes) + ' já saíram da conta';
    }
    return abertos.length + (abertos.length === 1 ? ' vencimento em aberto, ' : ' vencimentos em aberto, ') + fmt0(falta) + ' a pagar · ' + fmt0(totalMes - falta) + ' já saíram';
  }

  const extra = CONTAS_DE_EPOCA[mesVisto];
  const previsto = totalMes + (extra ? extra.valor : 0);
  const sobraPrevista = dados.usuario.renda - previsto;
  return extra
    ? 'Previsto: ' + fmt0(totalMes) + ' de fixos mais ' + fmt0(extra.valor) + ' de ' + extra.nota + ' · sobra estimada de ' + fmt0(sobraPrevista)
    : 'Previsto: ' + fmt0(totalMes) + ' de fixos, sem contas de época · sobra estimada de ' + fmt0(sobraPrevista);
}

async function mudarMes() {
  desenhar();
  await carregarFeriados(anoVisto);
  desenhar();
}

function desenhar() {
  const lista = ativos();
  document.getElementById('mesTitulo').textContent = maiuscula(MESES[mesVisto]) + ' ' + anoVisto;
  document.getElementById('nota').textContent = notaDoMes();

  const grade = document.getElementById('grade');
  grade.innerHTML = '';

  const primeiroDia = new Date(anoVisto, mesVisto, 1).getDay();
  const vazios = (primeiroDia + 6) % 7;
  for (let i = 0; i < vazios; i++) {
    grade.insertAdjacentHTML('beforeend', '<div class="dia-cal"></div>');
  }

  for (let dia = 1; dia <= diasNoMes(anoVisto, mesVisto); dia++) {
    const doDia = lista.filter(g => g.dia === dia);
    const ehHoje = fase() === 0 && dia === HOJE.getDate();

    const celula = document.createElement('div');
    const feriado = feriadoDoDia(dia);
    celula.className = 'dia-cal' + (doDia.length ? ' tem' : '') + (ehHoje ? ' hoje' : '') + (feriado ? ' feriado' : '');

    const dicas = doDia.map(g => g.nome + ': ' + fmt(g.valor));
    if (feriado) {
      dicas.unshift('Feriado: ' + feriado.nome);
    }
    celula.title = dicas.join('\n');

    let pontos = '';
    doDia.forEach(g => {
      const pago = fase() < 0 || (fase() === 0 && g.pago);
      pontos = pontos + `<span class="ponto" style="background-color:${CORES[g.categoria]};opacity:${pago ? 0.35 : 1}"></span>`;
    });

    celula.innerHTML = `
      <span class="numero num">${dia}</span>
      <span class="pontos">${pontos}</span>
      <span class="total num">${doDia.length ? fmt0(somar(doDia)) : ''}</span>`;
    grade.appendChild(celula);
  }

  desenharFeriados(lista);

  const legenda = document.getElementById('legenda');
  legenda.innerHTML = '';
  CATEGORIAS.forEach(c => {
    legenda.insertAdjacentHTML('beforeend', `<span><span class="ponto" style="background-color:${CORES[c]}"></span>${c}</span>`);
  });

  const semanas = document.getElementById('semanas');
  semanas.innerHTML = '';
  [[1, 7], [8, 14], [15, 21], [22, 31]].forEach(faixa => {
    const soma = somar(lista.filter(g => g.dia >= faixa[0] && g.dia <= faixa[1]));
    const pesada = soma > total() / 3;
    semanas.insertAdjacentHTML('beforeend', `
      <div class="semana-linha">
        <span class="apoio">dias ${faixa[0]}–${faixa[1]}</span>
        <span class="total num">${fmt0(soma)}</span>
        <span class="ponto" style="background-color:${pesada ? '#b68235' : 'transparent'}"></span>
      </div>`);
  });

  const segundaMetade = somar(lista.filter(g => g.dia >= 15));
  document.getElementById('dica').textContent = 'A terceira e a quarta semana levam ' + fmt0(segundaMetade) + '. Mover os débitos automáticos para o dia 5 alinha as saídas com a entrada dos seus recebimentos.';
}

document.getElementById('anterior').addEventListener('click', () => {
  mesVisto = mesVisto - 1;
  if (mesVisto < 0) {
    mesVisto = 11;
    anoVisto = anoVisto - 1;
  }
  mudarMes();
});

document.getElementById('proximo').addEventListener('click', () => {
  mesVisto = mesVisto + 1;
  if (mesVisto > 11) {
    mesVisto = 0;
    anoVisto = anoVisto + 1;
  }
  mudarMes();
});

document.getElementById('hoje').addEventListener('click', () => {
  mesVisto = HOJE.getMonth();
  anoVisto = HOJE.getFullYear();
  mudarMes();
});

window.onload = async () => {
  await carregarDados();
  mudarMes();
};
