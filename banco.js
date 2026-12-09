const path = require('path');

let sqlite;
try {
  sqlite = require('node:sqlite');
} catch (erro) {
  console.error('Este projeto precisa do Node.js 22.13 ou mais novo (você está usando o ' + process.version + ').');
  console.error('Baixe a versão LTS em https://nodejs.org e rode npm start de novo.');
  process.exit(1);
}
const crypto = require('crypto');

const db = new sqlite.DatabaseSync(path.join(__dirname, 'compass.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    renda REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sessoes (
    token TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gastos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    nome TEXT NOT NULL,
    categoria TEXT NOT NULL,
    conta TEXT NOT NULL,
    dia INTEGER NOT NULL,
    valor REAL NOT NULL,
    valor_original REAL NOT NULL,
    obs TEXT NOT NULL DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 1,
    pago_mes TEXT
  );

  CREATE TABLE IF NOT EXISTS metas (
    usuario_id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    alvo REAL NOT NULL,
    guardado REAL NOT NULL DEFAULT 0,
    mensal REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS historico (
    usuario_id INTEGER NOT NULL,
    mes TEXT NOT NULL,
    total REAL NOT NULL,
    PRIMARY KEY (usuario_id, mes)
  );
`);

function gerarHash(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, sal, 32).toString('hex');
  return sal + ':' + hash;
}

function conferirSenha(senha, guardado) {
  const partes = guardado.split(':');
  const hash = crypto.scryptSync(senha, partes[0], 32).toString('hex');
  return hash === partes[1];
}

function buscarUsuarioPorEmail(email) {
  return db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email);
}

function criarUsuario(nome, email, senha) {
  const resultado = db.prepare('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)').run(nome, email, gerarHash(senha));
  return Number(resultado.lastInsertRowid);
}

function criarSessao(usuarioId) {
  const token = crypto.randomUUID();
  db.prepare('INSERT INTO sessoes (token, usuario_id) VALUES (?, ?)').run(token, usuarioId);
  return token;
}

function usuarioDaSessao(token) {
  return db.prepare('SELECT usuarios.* FROM sessoes JOIN usuarios ON usuarios.id = sessoes.usuario_id WHERE sessoes.token = ?').get(token);
}

function apagarSessao(token) {
  db.prepare('DELETE FROM sessoes WHERE token = ?').run(token);
}

function mesAtual() {
  const hoje = new Date();
  return hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0');
}

function dadosDoUsuario(usuarioId) {
  const usuario = db.prepare('SELECT nome, email, renda FROM usuarios WHERE id = ?').get(usuarioId);
  const linhas = db.prepare('SELECT * FROM gastos WHERE usuario_id = ? ORDER BY dia').all(usuarioId);
  const mes = mesAtual();

  const gastos = linhas.map(g => ({
    id: g.id,
    nome: g.nome,
    categoria: g.categoria,
    conta: g.conta,
    dia: g.dia,
    valor: g.valor,
    valor_original: g.valor_original,
    obs: g.obs,
    ativo: g.ativo === 1,
    pago: g.pago_mes === mes
  }));

  let total = 0;
  gastos.forEach(g => {
    if (g.ativo) {
      total = total + g.valor;
    }
  });
  db.prepare('INSERT INTO historico (usuario_id, mes, total) VALUES (?, ?, ?) ON CONFLICT (usuario_id, mes) DO UPDATE SET total = excluded.total').run(usuarioId, mes, total);

  const historico = db.prepare('SELECT mes, total FROM historico WHERE usuario_id = ? ORDER BY mes DESC LIMIT 12').all(usuarioId).reverse();
  const meta = db.prepare('SELECT nome, alvo, guardado, mensal FROM metas WHERE usuario_id = ?').get(usuarioId) || null;

  return { usuario: usuario, gastos: gastos, meta: meta, historico: historico };
}

function salvarRenda(usuarioId, renda) {
  db.prepare('UPDATE usuarios SET renda = ? WHERE id = ?').run(renda, usuarioId);
}

function criarGasto(usuarioId, g) {
  db.prepare('INSERT INTO gastos (usuario_id, nome, categoria, conta, dia, valor, valor_original, obs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(usuarioId, g.nome, g.categoria, g.conta, g.dia, g.valor, g.valor, g.obs || '');
}

function atualizarGasto(usuarioId, gastoId, campos) {
  if (campos.nome !== undefined) {
    db.prepare('UPDATE gastos SET nome = ? WHERE id = ? AND usuario_id = ?').run(campos.nome, gastoId, usuarioId);
  }
  if (campos.valor !== undefined) {
    db.prepare('UPDATE gastos SET valor = ? WHERE id = ? AND usuario_id = ?').run(campos.valor, gastoId, usuarioId);
  }
  if (campos.valor_original !== undefined) {
    db.prepare('UPDATE gastos SET valor_original = ? WHERE id = ? AND usuario_id = ?').run(campos.valor_original, gastoId, usuarioId);
  }
  if (campos.ativo !== undefined) {
    db.prepare('UPDATE gastos SET ativo = ? WHERE id = ? AND usuario_id = ?').run(campos.ativo ? 1 : 0, gastoId, usuarioId);
  }
  if (campos.pago !== undefined) {
    db.prepare('UPDATE gastos SET pago_mes = ? WHERE id = ? AND usuario_id = ?').run(campos.pago ? mesAtual() : null, gastoId, usuarioId);
  }
}

function excluirGasto(usuarioId, gastoId) {
  db.prepare('DELETE FROM gastos WHERE id = ? AND usuario_id = ?').run(gastoId, usuarioId);
}

function restaurarGastos(usuarioId) {
  db.prepare('UPDATE gastos SET ativo = 1 WHERE usuario_id = ?').run(usuarioId);
}

function salvarMeta(usuarioId, meta) {
  db.prepare('INSERT INTO metas (usuario_id, nome, alvo, guardado, mensal) VALUES (?, ?, ?, ?, ?) ON CONFLICT (usuario_id) DO UPDATE SET nome = excluded.nome, alvo = excluded.alvo, guardado = excluded.guardado, mensal = excluded.mensal')
    .run(usuarioId, meta.nome, meta.alvo, meta.guardado, meta.mensal);
}

function criarDemo() {
  if (buscarUsuarioPorEmail('demo@compass.com')) {
    return;
  }
  const id = criarUsuario('Marina Lopes', 'demo@compass.com', 'compass123');
  salvarRenda(id, 8400);

  const exemplos = [
    { nome: 'Aluguel', categoria: 'Moradia', conta: 'Pessoal', dia: 5, valor: 1850, obs: 'débito automático', pago: true },
    { nome: 'Condomínio', categoria: 'Moradia', conta: 'Pessoal', dia: 10, valor: 620, obs: 'boleto' },
    { nome: 'Internet fibra', categoria: 'Moradia', conta: 'Pessoal', dia: 12, valor: 129, obs: 'subiu 18% desde julho' },
    { nome: 'Energia elétrica', categoria: 'Moradia', conta: 'Pessoal', dia: 15, valor: 180, obs: 'valor variável' },
    { nome: 'Plano de saúde', categoria: 'Saúde', conta: 'Pessoal', dia: 7, valor: 480, obs: 'reajuste em abril', pago: true },
    { nome: 'Academia', categoria: 'Saúde', conta: 'Pessoal', dia: 6, valor: 129, obs: '', pago: true },
    { nome: 'Combustível e app', categoria: 'Transporte', conta: 'Pessoal', dia: 1, valor: 260, obs: 'média dos 3 meses', pago: true },
    { nome: 'Streaming (3 serviços)', categoria: 'Assinaturas', conta: 'Pessoal', dia: 18, valor: 55, obs: 'dois sem uso há 2 meses', desligado: true },
    { nome: 'Celular', categoria: 'Assinaturas', conta: 'Pessoal', dia: 22, valor: 79, obs: '' },
    { nome: 'Coworking', categoria: 'Trabalho', conta: 'Trabalho', dia: 1, valor: 390, obs: 'dedutível', pago: true },
    { nome: 'Adobe Creative Cloud', categoria: 'Trabalho', conta: 'Trabalho', dia: 8, valor: 119, obs: 'plano anual mais barato', desligado: true },
    { nome: 'Domínio e hospedagem', categoria: 'Trabalho', conta: 'Trabalho', dia: 3, valor: 45, obs: 'dedutível', pago: true },
    { nome: 'DAS MEI', categoria: 'Trabalho', conta: 'Trabalho', dia: 20, valor: 76, obs: 'obrigatório' },
    { nome: 'Contador', categoria: 'Trabalho', conta: 'Trabalho', dia: 20, valor: 220, obs: '13º em dezembro' }
  ];

  let total = 0;
  exemplos.forEach(g => {
    criarGasto(id, g);
    const novoId = Number(db.prepare('SELECT MAX(id) AS id FROM gastos').get().id);
    atualizarGasto(id, novoId, { pago: g.pago === true, ativo: g.desligado !== true });
    if (g.desligado !== true) {
      total = total + g.valor;
    }
  });

  salvarMeta(id, { nome: 'Reserva de três meses', alvo: Math.round(total * 3), guardado: 6400, mensal: 520 });

  const valoresAnteriores = [4180, 4290, 4377];
  for (let i = 0; i < 3; i++) {
    const data = new Date();
    data.setDate(1);
    data.setMonth(data.getMonth() - (3 - i));
    const mes = data.getFullYear() + '-' + String(data.getMonth() + 1).padStart(2, '0');
    db.prepare('INSERT OR REPLACE INTO historico (usuario_id, mes, total) VALUES (?, ?, ?)').run(id, mes, valoresAnteriores[i]);
  }
}

module.exports = {
  conferirSenha,
  buscarUsuarioPorEmail,
  criarUsuario,
  criarSessao,
  usuarioDaSessao,
  apagarSessao,
  dadosDoUsuario,
  salvarRenda,
  criarGasto,
  atualizarGasto,
  excluirGasto,
  restaurarGastos,
  salvarMeta,
  criarDemo
};
