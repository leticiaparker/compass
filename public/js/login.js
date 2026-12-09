const form = document.getElementById('formAuth');
const campoSenha = document.getElementById('senha');
const caixaErro = document.getElementById('erro');

function modo() {
  return document.querySelector('input[name="modo"]:checked').value;
}

function atualizarModo() {
  const cadastro = modo() === 'cadastro';

  document.getElementById('titulo').textContent = cadastro ? 'Comece em três minutos' : 'Bom te ver de novo';
  document.getElementById('subtitulo').textContent = cadastro ? 'Sem cartão, sem conexão bancária obrigatória.' : 'Entre para ver como está o seu mês.';
  document.getElementById('botaoEnviar').textContent = cadastro ? 'Criar minha conta' : 'Entrar';
  campoSenha.placeholder = cadastro ? 'Ao menos 8 caracteres' : 'Sua senha';
  document.getElementById('rodape').textContent = cadastro
    ? 'Você escolhe se quer conectar o banco. Dá para usar tudo lançando à mão.'
    : 'Seus dados ficam guardados no banco de dados do Compass. Para testar: demo@compass.com / compass123';

  document.getElementById('campoNome').classList.toggle('escondido', !cadastro);
  document.getElementById('forca').classList.toggle('escondido', !cadastro);
  document.getElementById('linhaTermos').classList.toggle('escondido', !cadastro);
  document.getElementById('linhaLembrar').classList.toggle('escondido', cadastro);
  caixaErro.classList.add('escondido');
}

function atualizarForca() {
  const tamanho = campoSenha.value.length;
  const barras = document.querySelectorAll('#forca span');
  barras[0].classList.toggle('cheia', tamanho > 0);
  barras[1].classList.toggle('cheia', tamanho >= 8);
  barras[2].classList.toggle('cheia', tamanho >= 12);

  let texto = 'curta demais';
  if (tamanho >= 12) {
    texto = 'senha forte';
  } else if (tamanho >= 8) {
    texto = 'aceitável';
  }
  document.getElementById('forcaTexto').textContent = texto;
}

function mostrarErro(mensagem) {
  caixaErro.textContent = mensagem;
  caixaErro.classList.remove('escondido');
}

document.querySelectorAll('input[name="modo"]').forEach(radio => {
  radio.addEventListener('change', atualizarModo);
});

campoSenha.addEventListener('input', atualizarForca);

document.getElementById('mostrarSenha').addEventListener('click', evento => {
  const visivel = campoSenha.type === 'text';
  campoSenha.type = visivel ? 'password' : 'text';
  evento.target.textContent = visivel ? 'Mostrar' : 'Ocultar';
});

document.getElementById('esqueci').addEventListener('click', evento => {
  evento.preventDefault();
  mostrarErro('A recuperação de senha por e-mail ainda não faz parte desta versão.');
});

document.getElementById('google').addEventListener('click', () => {
  mostrarErro('Entrar com Google ainda não faz parte desta versão. Use e-mail e senha.');
});

document.getElementById('apple').addEventListener('click', () => {
  mostrarErro('Entrar com Apple ainda não faz parte desta versão. Use e-mail e senha.');
});

form.addEventListener('submit', async evento => {
  evento.preventDefault();
  const email = document.getElementById('email').value;
  const senha = campoSenha.value;

  try {
    if (modo() === 'cadastro') {
      if (!document.getElementById('termos').checked) {
        mostrarErro('Para criar a conta, aceite os termos de uso.');
        return;
      }
      await api('POST', '/api/cadastro', { nome: document.getElementById('nome').value, email: email, senha: senha });
      window.location.href = 'onboarding.html';
    } else {
      await api('POST', '/api/login', { email: email, senha: senha, lembrar: document.getElementById('lembrar').checked });
      window.location.href = 'painel.html';
    }
  } catch (erro) {
    mostrarErro(erro.message);
  }
});
