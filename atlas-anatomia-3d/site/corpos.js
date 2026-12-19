// Corpos salvos e conta — CC BY-SA 4.0
// Sem servidor, os corpos ficam neste aparelho. Com a plataforma (meta name="conta" com valor "api"), ficam na conta da pessoa.
const $ = id => document.getElementById(id), API = document.querySelector('meta[name=conta]')?.content;
const el = (tag, p = {}, ...f) => { const x = Object.assign(document.createElement(tag), p); x.append(...f.filter(Boolean)); return x; };
const LOCAL = 'atlas-corpos', memoria = { v: [] };
const local = { ler() { try { return JSON.parse(localStorage.getItem(LOCAL)) || []; } catch { return memoria.v; } }, por(v) { memoria.v = v; try { localStorage.setItem(LOCAL, JSON.stringify(v)); return true; } catch { return false; } } };

async function api(metodo, rota, corpo) {
  let r; try { r = await fetch('/api' + rota, { method: metodo, headers: { 'x-atlas': '1', ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) }); } catch { throw Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.erro || 'O servidor não respondeu como esperado. Tente de novo.'), { status: r.status }); return j;
}

export async function iniciarCorpos(atlas) {
  const painel = $('corpos'); let eu = null, opcoes = {}, lista = [], vista = 'lista', aberto = null;
  const naConta = () => !!eu;
  const repo = {
    async listar() { lista = naConta() ? (await api('GET', '/corpos')).corpos : local.ler(); },
    async criar(c) { if (naConta()) return (await api('POST', '/corpos', c)).corpo; const n = { ...c, id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), atualizado: new Date().toISOString() }; if (!local.por([n, ...local.ler()])) throw Error('Este navegador não deixou guardar o corpo. Ele vale só até fechar a página.'); return n; },
    async mudar(id, c) { if (naConta()) return (await api('PUT', '/corpos/' + id, c)).corpo; const v = local.ler().map(x => x.id === id ? { ...x, ...c, atualizado: new Date().toISOString() } : x); local.por(v); return v.find(x => x.id === id); },
    async abrir(id) { return naConta() ? (await api('GET', '/corpos/' + id)).corpo : local.ler().find(x => x.id === id); },
    async apagar(id) { if (naConta()) await api('DELETE', '/corpos/' + id); else local.por(local.ler().filter(x => x.id !== id)); }
  };
  const recado = el('p', { className: 'recado', hidden: true }); recado.setAttribute('role', 'status');
  const dizer = (t, ruim) => { recado.hidden = !t; recado.textContent = t || ''; recado.classList.toggle('ruim', !!ruim); if (t) recado.scrollIntoView({ block: 'nearest' }); };
  const tentar = (b, f) => async e => { e?.preventDefault(); dizer(''); if (b) b.disabled = true; try { await f(); } catch (x) { if (x.status === 401 && eu) { eu = null; vista = 'entrar'; await atualizar(); } dizer(x.message, true); } if (b) b.disabled = false; };
  const campo = (rot, tag, p, dica) => { const i = el(tag, p); return Object.assign(el('label', { className: 'campo' }, el('span', { textContent: rot }), i, dica && el('small', { textContent: dica })), { i }); };
  const acao = (t, f, p = {}) => { const b = el('button', { type: 'button', textContent: t, ...p }); b.onclick = tentar(b, f); return b; };
  // apagar pede um segundo toque no mesmo botão
  const apagar = (t, t2, f) => { const b = el('button', { type: 'button', textContent: t, className: 'perigo' }); let k = 0; b.onclick = e => { if (!k) { k = 1; b.textContent = t2; setTimeout(() => { k = 0; b.textContent = t; }, 4000); } else tentar(b, f)(e); }; return b; };
  const form = (titulo, campos, rotulo, f, ...mais) => { const b = el('button', { textContent: rotulo, className: 'forte' }), x = el('form', { noValidate: false }, el('h2', { textContent: titulo }), ...campos, b, ...mais); x.onsubmit = tentar(b, f); return x; };
  const ir = v => { vista = v; dizer(''); desenhar(); };
  const senha = (rot, novo) => campo(rot, 'input', { type: 'password', required: true, minLength: novo ? 10 : 1, maxLength: 200, autocomplete: novo ? 'new-password' : 'current-password' }, novo && 'Pelo menos 10 caracteres.');

  function fichaCorpo(c) {
    const nome = campo('Nome do corpo', 'input', { value: c?.nome || '', required: true, maxLength: 80, placeholder: 'Ex.: Punho, aula 3' }, 'Não use nome de paciente.');
    const sel = atlas.est.sel, alvo = c ? c.estrutura : sel, estr = campo('Estrutura avaliada', 'input', { value: atlas.nome(alvo) || c?.estrutura_nome || '', readOnly: true, placeholder: 'Nenhuma' }, 'É a estrutura selecionada no modelo.');
    const prob = campo('Problema avaliado', 'textarea', { value: c?.problema || '', rows: 3, maxLength: 2000 });
    return { nome, estr, prob, dados: () => ({ nome: nome.i.value.trim(), estrutura: alvo || null, problema: prob.i.value.trim() }) };
  }
  function telas() {
    if (vista === 'salvar') { const f = fichaCorpo(); return [form('Salvar este corpo', [f.nome, f.estr, f.prob], 'Salvar', async () => { const c = await repo.criar({ ...f.dados(), sexo: atlas.sexo, estado: atlas.estado() }); aberto = c.id; vista = 'lista'; await atualizar(); dizer('Corpo salvo.'); }, acao('Cancelar', () => ir('lista')))]; }
    if (vista.startsWith?.('editar:')) { const c = lista.find(x => x.id === vista.slice(7)), f = fichaCorpo(c); return [form('Editar dados', [f.nome, f.estr, f.prob], 'Salvar dados', async () => { const { nome, problema } = f.dados(); await repo.mudar(c.id, { nome, problema }); vista = 'lista'; await atualizar(); dizer('Dados atualizados.'); }, acao('Cancelar', () => ir('lista')))]; }
    if (vista === 'entrar') {
      const m = campo('E-mail', 'input', { type: 'email', required: true, autocomplete: 'username' }), s = senha('Senha');
      return [form('Entrar', [m, s], 'Entrar', async () => { eu = (await api('POST', '/entrar', { email: m.i.value, senha: s.i.value })).conta; await depoisDeEntrar(); }), opcoes.google && el('a', { href: '/api/google', className: 'botao', textContent: 'Entrar com Google' }), el('div', { className: 'chips' }, acao('Criar conta', () => ir('criar')), acao('Esqueci a senha', () => ir('esqueci')), acao('Voltar', () => ir('lista')))];
    }
    if (vista === 'criar') {
      const n = campo('Nome', 'input', { required: true, maxLength: 80, autocomplete: 'name' }), m = campo('E-mail', 'input', { type: 'email', required: true, maxLength: 200, autocomplete: 'username' }), s = senha('Senha', true);
      return [form('Criar conta', [n, m, s], 'Criar conta', async () => { eu = (await api('POST', '/contas', { nome: n.i.value, email: m.i.value, senha: s.i.value })).conta; await depoisDeEntrar(); }), opcoes.google && el('a', { href: '/api/google', className: 'botao', textContent: 'Continuar com Google' }), acao('Já tenho conta', () => ir('entrar'))];
    }
    if (vista === 'esqueci') { const m = campo('E-mail da conta', 'input', { type: 'email', required: true, autocomplete: 'username' }); return [form('Recuperar a senha', [m], 'Enviar link', async () => { const r = await api('POST', '/senha/pedir', { email: m.i.value }); dizer(r.recado); }, acao('Voltar', () => ir('entrar')))]; }
    if (vista.startsWith?.('nova:')) { const s = senha('Nova senha', true); return [form('Criar nova senha', [s], 'Salvar senha', async () => { await api('POST', '/senha/nova', { codigo: vista.slice(5), senha: s.i.value }); vista = 'entrar'; await atualizar(); dizer('Senha trocada. Entre com a senha nova.'); })]; }
    if (vista === 'conta') {
      const a = eu.tem_senha && senha('Senha atual'), s = senha(eu.tem_senha ? 'Nova senha' : 'Criar uma senha', true), x = campo(eu.tem_senha ? 'Senha, para excluir a conta' : 'Digite EXCLUIR para confirmar', 'input', { type: eu.tem_senha ? 'password' : 'text', autocomplete: 'off' });
      return [el('h2', { textContent: eu.nome }), el('p', { textContent: eu.email + (eu.email_confirmado ? '' : ' (não confirmado)') }), eu.acesso ? el('p', { textContent: situacao() }) : eu.plano && el('p', { textContent: `Plano ${eu.plano}` + (eu.vence_em ? `, vence em ${new Date(eu.vence_em + 'T12:00').toLocaleDateString('pt-BR')}` : '') }),
        !eu.email_confirmado && opcoes.email && acao('Reenviar e-mail de confirmação', async () => dizer((await api('POST', '/confirmar/pedir')).recado)),
        form(eu.tem_senha ? 'Alterar senha' : 'Senha', [a, s], 'Salvar senha', async () => { await api('POST', '/senha', { atual: a ? a.i.value : undefined, senha: s.i.value }); eu.tem_senha = true; desenhar(); dizer('Senha alterada. Os outros aparelhos foram desconectados.'); }),
        el('h2', { textContent: 'Excluir conta' }), el('p', { textContent: 'Apaga a conta e todos os corpos salvos nela.' + (eu.acesso?.motivo === 'assinatura' ? ' A assinatura não é cancelada junto: cancele antes na Google Play.' : '') }), x, apagar('Excluir minha conta', 'Toque de novo para excluir', async () => { await api('DELETE', '/eu', { confirma: x.i.value }); if (opcoes.cobrar) return location.reload(); eu = null; vista = 'lista'; await atualizar(); dizer('Conta excluída.'); }), acao('Voltar', () => ir('lista'))];
    }
    const itens = lista.map(c => { const atual = c.id === aberto;
      return el('li', { className: atual ? 'atual' : '' }, el('b', { textContent: c.nome }), el('small', { textContent: [atlas.nome(c.estrutura), c.sexo === 'F' ? 'Feminino' : 'Masculino', new Date(c.atualizado).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ') }), c.problema && el('p', { textContent: c.problema }),
        el('div', { className: 'chips' }, acao('Abrir', async () => { const t = await repo.abrir(c.id); if (!t) throw Error('Este corpo não está mais disponível.'); await atlas.aplicar(t.estado); aberto = c.id; desenhar(); if (innerWidth < 860) fechar(); }), atual && acao('Salvar alterações', async () => { await repo.mudar(c.id, { estado: atlas.estado() }); await atualizar(); dizer('Alterações salvas.'); }), acao('Editar dados', () => ir('editar:' + c.id)), apagar('Excluir', 'Confirmar', async () => { await repo.apagar(c.id); if (atual) aberto = null; await atualizar(); dizer('Corpo excluído.'); }))); });
    const doAparelho = naConta() ? local.ler() : [];
    return [acao('Salvar este corpo', () => ir('salvar'), { className: 'forte' }), itens.length ? el('ul', {}, ...itens) : el('p', { className: 'n', textContent: 'Nenhum corpo salvo. Retire, isole ou corte o que quiser e salve para voltar depois.' }),
      doAparelho.length > 0 && acao(`Trazer ${doAparelho.length} ${doAparelho.length > 1 ? 'corpos' : 'corpo'} deste aparelho`, async () => { let resto = doAparelho; for (const c of doAparelho) { await repo.criar({ nome: c.nome, estrutura: c.estrutura, problema: c.problema, sexo: c.sexo, estado: c.estado }); local.por(resto = resto.filter(x => x.id !== c.id)); } await atualizar(); dizer('Corpos copiados para a conta.'); }),
      el('div', { className: 'pe' }, ...(naConta() ? [el('span', { textContent: eu.nome }), eu.acesso && el('small', { textContent: situacao() }), ['teste', 'assinatura'].includes(eu.acesso?.motivo) && acao(eu.acesso.motivo === 'teste' ? 'Assinar' : 'Minha assinatura', () => atlas.assinar()), acao('Minha conta', () => ir('conta')), eu.papel === 'gestor' && el('a', { href: '/gestor', className: 'botao', textContent: 'Painel do gestor' }), acao('Sair', async () => { await api('POST', '/sair'); if (opcoes.cobrar) return location.reload(); eu = null; aberto = null; await atualizar(); })] : [el('span', { textContent: 'Salvos só neste aparelho.' }), API && acao('Entrar ou criar conta', () => ir('entrar'))]))];
  }
  const situacao = () => { const a = eu.acesso, d = a.ate && new Date(a.ate.length === 10 ? a.ate + 'T12:00' : a.ate).toLocaleDateString('pt-BR'); return { teste: `Teste grátis até ${d}`, assinatura: a.renova ? `Assinatura ativa, renova em ${d}` : `Assinatura cancelada, acesso até ${d}`, plano: `Plano ${a.plano}` + (d ? `, vale até ${d}` : ''), gestor: 'Acesso de gestor' }[a.motivo] || `Plano ${eu.plano}`; };
  function desenhar() { painel.replaceChildren(...telas().filter(Boolean), recado); }
  async function atualizar() { try { await repo.listar(); } finally { desenhar(); } }
  async function depoisDeEntrar() { vista = 'lista'; aberto = null; await atualizar(); }
  const fechar = () => atlas.folha(null), abrir = () => { atlas.folha('corposF'); desenhar(); };
  $('salvosB').hidden = false;

  if (API) try { const r = await api('GET', '/eu'); eu = r.conta; opcoes = r.opcoes; } catch { /* sem servidor: segue só com o aparelho */ }
  const h = new URLSearchParams(location.hash.slice(1)); if (location.hash) history.replaceState(null, '', location.pathname);
  await atualizar().catch(() => { });
  if (API && h.get('senha')) { vista = 'nova:' + h.get('senha'); abrir(); }
  else if (API && h.get('confirmar') && !eu) { vista = 'entrar'; abrir(); dizer('Entre na conta e abra o link do e-mail de novo para confirmar.'); }
  else if (API && h.get('confirmar')) { abrir(); await tentar(null, async () => { await api('POST', '/confirmar', { codigo: h.get('confirmar') }); if (eu) eu.email_confirmado = true; dizer('E-mail confirmado.'); })(); }
  else if (h.get('aviso')) { abrir(); dizer({ google: 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.', bloqueada: 'Esta conta está bloqueada. Fale com o suporte.' }[h.get('aviso')] || 'Não foi possível entrar.', true); }
}
