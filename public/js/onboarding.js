const SUGESTOES = [
  { nome: 'Aluguel', categoria: 'Moradia', conta: 'Pessoal', dia: 5, valor: 1850 },
  { nome: 'Condomínio', categoria: 'Moradia', conta: 'Pessoal', dia: 10, valor: 620 },
  { nome: 'Energia', categoria: 'Moradia', conta: 'Pessoal', dia: 15, valor: 180 },
  { nome: 'Internet', categoria: 'Moradia', conta: 'Pessoal', dia: 12, valor: 129 },
  { nome: 'Celular', categoria: 'Assinaturas', conta: 'Pessoal', dia: 22, valor: 79 },
  { nome: 'Plano de saúde', categoria: 'Saúde', conta: 'Pessoal', dia: 7, valor: 480 },
  { nome: 'Academia', categoria: 'Saúde', conta: 'Pessoal', dia: 6, valor: 129 },
  { nome: 'Coworking', categoria: 'Trabalho', conta: 'Trabalho', dia: 1, valor: 390 },
  { nome: 'Contador', categoria: 'Trabalho', conta: 'Trabalho', dia: 20, valor: 220 },
  { nome: 'Streaming', categoria: 'Assinaturas', conta: 'Pessoal', dia: 18, valor: 55 },
  { nome: 'Transporte', categoria: 'Transporte', conta: 'Pessoal', dia: 1, valor: 260 },
  { nome: 'Faculdade', categoria: 'Educação', conta: 'Pessoal', dia: 10, valor: 650 }
];

let marcados = ['Aluguel', 'Energia', 'Internet', 'Celular'];
let passo = 0;
let metaEscolhida = 'Reserva de três meses';

const campoRenda = document.getElementById('renda');

function gastosMarcados() {
  const lista = [];
  SUGESTOES.forEach(s => {
    if (marcados.includes(s.nome)) {
      lista.push(s);
    }
  });
  return lista;
}

function metasSugeridas() {
  return [
    { nome: 'Reserva de três meses', nota: 'o padrão para quem não tem renda fixa', alvo: Math.round(somar(gastosMarcados()) * 3) },
    { nome: 'Imposto de renda de abril', nota: 'guardar o carnê aos poucos', alvo: 4200 },
    { nome: 'Equipamento novo', nota: 'notebook e monitor', alvo: 9000 }
  ];
}

function desenharChips() {
  const caixa = document.getElementById('chips');
  caixa.innerHTML = '';
  SUGESTOES.forEach(s => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'btn chip' + (marcados.includes(s.nome) ? ' marcado' : '');
    botao.textContent = s.nome;
    botao.addEventListener('click', () => {
      if (marcados.includes(s.nome)) {
        marcados = marcados.filter(nome => nome !== s.nome);
      } else {
        marcados.push(s.nome);
      }
      desenharChips();
    });
    caixa.appendChild(botao);
  });
}

function desenharMetas() {
  const totalGastos = somar(gastosMarcados());
  const renda = paraNumero(campoRenda.value);
  document.getElementById('textoMeta').textContent = 'Com seus gastos fixos em ' + fmt(totalGastos) + ', sobram ' + fmt(renda - totalGastos) + ' por mês. Escolha para onde parte disso deve ir.';

  const caixa = document.getElementById('opcoesMeta');
  caixa.innerHTML = '';
  metasSugeridas().forEach(m => {
    caixa.insertAdjacentHTML('beforeend', `
      <label class="opcao-meta">
        <input type="radio" name="meta" value="${m.nome}" ${m.nome === metaEscolhida ? 'checked' : ''}>
        <span class="nome"><strong>${m.nome}</strong><span class="miudo">${m.nota}</span></span>
        <span class="num">${fmt0(m.alvo)}</span>
      </label>`);
  });
  document.querySelectorAll('input[name="meta"]').forEach(radio => {
    radio.addEventListener('change', () => {
      metaEscolhida = radio.value;
    });
  });
}

function mostrarPasso() {
  for (let i = 0; i < 3; i++) {
    document.getElementById('passo' + i).classList.toggle('escondido', i !== passo);
    document.querySelectorAll('.progresso span')[i].classList.toggle('feito', i <= passo);
  }
  document.getElementById('passoTexto').textContent = 'Passo ' + (passo + 1) + ' de 3';
  document.getElementById('avancar').textContent = passo === 2 ? 'Ver meu painel' : 'Continuar';
  if (passo === 2) {
    desenharMetas();
  }
}

async function salvar() {
  let meta = null;
  metasSugeridas().forEach(m => {
    if (m.nome === metaEscolhida) {
      meta = m;
    }
  });
  await api('POST', '/api/onboarding', {
    renda: paraNumero(campoRenda.value),
    gastos: gastosMarcados(),
    meta: meta
  });
}

document.querySelectorAll('.atalho-renda').forEach(botao => {
  botao.addEventListener('click', () => {
    campoRenda.value = valorTexto(Number(botao.dataset.valor));
  });
});

document.getElementById('avancar').addEventListener('click', async () => {
  if (passo < 2) {
    passo = passo + 1;
    mostrarPasso();
  } else {
    await salvar();
    window.location.href = 'painel.html';
  }
});

document.getElementById('voltar').addEventListener('click', () => {
  if (passo === 0) {
    window.location.href = 'index.html';
  } else {
    passo = passo - 1;
    mostrarPasso();
  }
});

document.getElementById('pular').addEventListener('click', () => {
  window.location.href = 'painel.html';
});

document.getElementById('irImportar').addEventListener('click', async () => {
  await salvar();
  window.location.href = 'importar.html';
});

desenharChips();
mostrarPasso();
