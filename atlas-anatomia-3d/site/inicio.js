// Tela inicial: o corpo dividido por região e por sistema, com uma imagem de cada parte — CC BY-SA 4.0
import { icone } from './icones.js';
const T = t => t.trim().split(/\s+/);
// Cartões: um nome é um conjunto de lista.js; "=" abre uma estrutura; "+" coloca um tratamento; "!" é uma ação.
// A ordem aqui é a ordem das imagens em img/inicio: ao mudar, gere as imagens de novo com ferramentas/imagens.py.
export const TELAS = [
  ['corpo', 'Corpo', [
    ['Corpo inteiro', T('!M !F corpo-m esqueleto corpo-oa')],
    ['Vasos e nervos', T('corpo-av corpo-a corpo-v corpo-n corpo-l')],
    ['Pele, fáscias e órgãos', T('corpo-p corpo-f visceras')],
    ['Praticar', T('!cirurgia !teste')],
    ['Próteses e implantes', T('+hip-replacement +knee-replacement +transtibial-prosthesis-use +femoral-nailing +distal-radius-plate +lumbar-fusion +pacemaker')],
    ['Órteses e coletes', T('+cervical-collar-use +thoracolumbar-brace-use +wrist-splint-use +knee-brace-use')],
    ['Odontologia', T('+dental-implant-use +fixed-braces +root-canal')]]],
  ['cabeca', 'Cabeça', [
    ['Visão geral', T('cabeca-tudo cabeca-mo cabeca-nm')],
    ['Ossos e articulações', T('cranio cabeca-oa =mandible dentes cervical =atlas-c1 =axis-c2 ossiculos'), T('osso articulacao')],
    ['Músculos', T('cabeca-m face mastigacao pescoco'), T('musculo bolsa')],
    ['Artérias e veias', T('cabeca-av cabeca-a cabeca-v encefalo-arterias'), T('arteria veia')],
    ['Nervos e encéfalo', T('encefalo cerebelo tronco ventriculos nervos-cranianos cabeca-n'), T('nervo encefalo')],
    ['Órgãos e sentidos', T('olho olho-musculos nariz boca =tongue salivares faringe laringe tireoide'), ['orgao']],
    ['Sistema linfático', T('cabeca-l'), ['linfatico']],
    ['Pele e fáscias', T('cabeca-p cabeca-f'), T('pele fascia')]]],
  ['tronco', 'Tronco', [
    ['Visão geral', T('tronco-tudo tronco-mo visceras')],
    ['Ossos e articulações', T('tronco-o tronco-oa torax coluna pelve lombar =vertebra-t6 =vertebra-l3 sacro'), T('osso articulacao')],
    ['Músculos', T('tronco-m peito costas abdome eretores =diaphragm assoalho'), T('musculo bolsa')],
    ['Coração e vasos', T('coracao coracao-vasos aorta tronco-av tronco-a tronco-v'), T('coracao arteria veia')],
    ['Respiratório', T('respiratorio pulmoes bronquios')],
    ['Digestório', T('digestorio =stomach =liver figado-seg hepatobiliar delgado grosso')],
    ['Urinário, genital e mama', T('urinario =kidney genital-m genital-f mama')],
    ['Todos os órgãos do tronco', [], ['orgao']],
    ['Nervos e medula', T('medula tronco-n tronco-nm'), T('nervo encefalo')],
    ['Sistema linfático', T('tronco-l =spleen timo'), ['linfatico']],
    ['Pele e fáscias', T('tronco-p tronco-f'), T('pele fascia')]]],
  ['sup', 'Braço', [
    ['Visão geral', T('sup-tudo sup-mo sup-nm')],
    ['Ossos e articulações', T('sup-o sup-oa ombro cotovelo mao carpo'), T('osso articulacao')],
    ['Músculos', T('sup-m manguito =deltoid =biceps-brachii =triceps-brachii antebraco mao-musculos'), T('musculo bolsa')],
    ['Artérias e veias', T('sup-av sup-a sup-v'), T('arteria veia')],
    ['Nervos', T('plexo-braquial sup-n =median-nerve =ulnar-nerve =radial-nerve'), ['nervo']],
    ['Sistema linfático', T('sup-l'), ['linfatico']],
    ['Pele e fáscias', T('sup-p sup-f'), T('pele fascia')]]],
  ['inf', 'Perna', [
    ['Visão geral', T('inf-tudo inf-mo inf-nm')],
    ['Ossos e articulações', T('inf-o inf-oa quadril joelho tornozelo pe =femur =patella'), T('osso articulacao')],
    ['Músculos', T('inf-m gluteos coxa quadriceps isquiotibiais adutores perna triceps-sural pe-musculos'), T('musculo bolsa')],
    ['Artérias e veias', T('inf-av inf-a inf-v'), T('arteria veia')],
    ['Nervos', T('ciatico inf-n'), ['nervo']],
    ['Sistema linfático', T('inf-l'), ['linfatico']],
    ['Pele e fáscias', T('inf-p inf-f'), T('pele fascia')]]],
];
export const COLUNAS = 6, COLUNAS_PECA = 10, SO_F = /^(!F|genital-f|mama)$/, SO_M = /^(!M|genital-m)$/;
export const cartoesDe = tela => tela[2].flatMap(s => s[1]);
// estruturas avulsas de uma seção, na ordem do arquivo de dados: a mesma ordem das imagens em img/pecas
export const pecasDe = (E, reg, sis) => [...E.values()].filter(e => e.reg === reg && sis.includes(e.sis) && !e.pai);
const ACOES = { '!M': ['Corpo masculino', 'Todos os sistemas'], '!F': ['Corpo feminino', 'Todos os sistemas'], '!cirurgia': ['Túnel do carpo', 'Cirurgia em 7 passos'], '!teste': ['Testar o que sabe', 'Dez perguntas'] };

export function iniciarInicio(a) {
  const { E, conj, TRAT, nomeDe, outroNome, tem, guarda } = a, raiz = document.getElementById('inicio'), el = (t, p = {}, ...f) => { const x = Object.assign(document.createElement(t), p); x.append(...f.filter(Boolean)); return x; };
  let tela = TELAS.find(t => t[0] === guarda.ler('atlas-tela')) || TELAS[0], ultimo = null, aberta = true, vigia, posicao = {};
  const maiuscula = s => s && s[0].toUpperCase() + s.slice(1);
  const abas = el('div', { className: 'iAbas' }), saltos = el('div', { className: 'iSaltos' }), colunas = el('button', { type: 'button', className: 'q' }), corpo = el('div', { className: 'iCorpo' }), barra = el('div', { id: 'iBarra', hidden: true }, el('span'), el('progress', { max: 1, value: 0 }));
  abas.setAttribute('role', 'tablist'); abas.setAttribute('aria-label', 'Região do corpo'); barra.setAttribute('role', 'status');
  raiz.append(el('div', { className: 'iTopo' }, abas, el('div', { className: 'iLinha' }, saltos, colunas)), corpo, barra);
  const densidade = v => { raiz.classList.toggle('largo', v); colunas.replaceChildren(icone(v ? 'grade' : 'colunas')); colunas.setAttribute('aria-label', v ? 'Mostrar cartões menores' : 'Mostrar cartões maiores'); colunas.title = colunas.getAttribute('aria-label'); };
  densidade(guarda.ler('atlas-cartoes') === 'g'); colunas.onclick = () => { const v = !raiz.classList.contains('largo'); densidade(v); guarda.por('atlas-cartoes', v ? 'g' : 'p'); };

  const nomes = c => { // título e linha de apoio de um cartão
    if (c[0] === '!') return ACOES[c]; if (c[0] === '+') { const t = TRAT.get(c.slice(1)); return [t.nome.split(', ')[0], maiuscula(t.nome.split(', ')[1]) || '']; }
    const k = c[0] === '=' ? E.get(c.slice(1)) : conj.get(c), [t, s] = nomeDe(k).split(': '); return s ? [maiuscula(s), ''] : [t, outroNome(k), true]; // a aba já diz a região
  };
  const existe = c => c === '!M' || c === '!F' || !(a.sexo() === 'M' ? SO_F : SO_M).test(c) && (c[0] === '!' || c[0] === '+' || (c[0] === '=' ? tem(c.slice(1)) : conj.get(c).ids.some(tem)));
  const imagem = (arq, i, n, col) => { const f = el('span', { className: 'iFoto' }), lin = Math.ceil(n / col); f.style.cssText = `background-image:url(${arq});background-size:${col * 100}% ${lin * 100}%;background-position:${col > 1 ? i % col / (col - 1) * 100 : 0}% ${lin > 1 ? (i / col | 0) / (lin - 1) * 100 : 0}%`; return f; };
  const botao = (chave, foto, t, s, f, latim) => { const b = el('button', { type: 'button', className: 'cartao' }, foto, el('b', { textContent: t }), s ? el('small', { textContent: s, className: latim ? 'la' : '' }) : null); b.dataset.c = chave; if (chave === ultimo) b.setAttribute('aria-current', 'true'); b.onclick = () => { marcar(chave); f(t); }; return b; };
  const marcar = c => { ultimo = c; for (const b of raiz.querySelectorAll('.cartao')) b.dataset.c === c ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); };

  function secao([titulo, cartoes, sis], k) {
    const todos = cartoesDe(tela), sx = a.sexo(), grade = el('div', { className: 'iGrade' }, ...cartoes.filter(existe).map(c => { const [t, s, la] = nomes(c); return botao(c, imagem(`img/inicio/${tela[0]}-${c === '!F' ? 'F' : c === '!M' ? 'M' : sx}.webp`, todos.indexOf(c), todos.length, COLUNAS), t, s, n => a.abrir(c, n), la); }));
    const s = el('section', { id: 'i' + k }, el('h2', { textContent: titulo }), grade); s.setAttribute('aria-label', titulo);
    const base = sis && pecasDe(E, tela[0], sis), l = base?.filter(e => tem(e.id)); if (!l?.length) return s;
    const ver = el('button', { type: 'button', className: 'iVer' }), caixa = el('div', { className: 'iPecas', hidden: true }), rotulo = () => { ver.replaceChildren(el('span', { textContent: caixa.hidden ? `Ver uma por uma (${l.length})` : 'Recolher a lista' }), icone('seta')); ver.setAttribute('aria-expanded', !caixa.hidden); };
    ver.onclick = () => { caixa.hidden = !caixa.hidden; rotulo(); if (!caixa.hidden && !caixa.childElementCount) caixa.append(...l.map(e => [e, base.indexOf(e)]).sort((x, y) => nomeDe(x[0]).localeCompare(nomeDe(y[0]), 'pt', { numeric: true })).map(([e, i]) => botao('=' + e.id, imagem(`img/pecas/${tela[0]}-${sis[0]}.webp`, i, base.length, COLUNAS_PECA), nomeDe(e), outroNome(e), n => a.abrir('=' + e.id, n)))); if (caixa.hidden) s.scrollIntoView({ block: 'start' }); };
    rotulo(); s.append(ver, caixa); return s;
  }
  function desenhar() {
    abas.replaceChildren(...TELAS.map(t => { const b = el('button', { type: 'button', textContent: t[1] }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', t === tela); b.onclick = () => { posicao[tela[0]] = corpo.scrollTop; tela = t; guarda.por('atlas-tela', t[0]); desenhar(); corpo.scrollTop = posicao[t[0]] || 0; }; return b; }));
    const ss = tela[2].map(secao); corpo.replaceChildren(...ss, el('p', { className: 'n', textContent: 'Modelo e imagens: Z-Anatomy e BodyParts3D, CC BY-SA 4.0. Créditos completos no Menu. Os textos são rascunhos, sem revisão de anatomista.' })); corpo.setAttribute('aria-label', tela[1]);
    saltos.replaceChildren(...tela[2].map((s, k) => { const b = el('button', { type: 'button', textContent: s[0] }); b.onclick = () => ss[k].scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return b; }));
    vigia?.disconnect(); const ver = new Set(); vigia = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? ver.add(e.target) : ver.delete(e.target); const i = ss.findIndex(s => ver.has(s)); [...saltos.children].forEach((b, k) => { const on = k === i; if (on && b.getAttribute('aria-current') !== 'true') saltos.scrollTo({ left: b.offsetLeft - 40 }); b.setAttribute('aria-current', on); }); }, { root: corpo, rootMargin: '0px 0px -55% 0px' }); ss.forEach(s => vigia.observe(s));
  }
  let mexeu = 0; for (const ev of ['scroll', 'touchmove', 'pointerdown']) corpo.addEventListener(ev, () => { mexeu = performance.now(); }, { passive: true });
  desenhar();
  return {
    desenhar, marcar, get aberta() { return aberta; },
    mostrar(v) { aberta = v; raiz.hidden = !v; document.body.classList.toggle('inicio', v); if (v) raiz.querySelector('[aria-current=true].cartao')?.focus({ preventScroll: true }); },
    parado: () => performance.now() - mexeu > 500, // montar os modelos só quando a pessoa não está rolando a tela
    progresso(p, erro) { barra.hidden = p >= 1 && !erro; barra.classList.toggle('ruim', !!erro); barra.firstChild.textContent = erro || `Preparando o 3D: ${Math.floor(p * 100)}%`; barra.lastChild.value = p; barra.lastChild.hidden = !!erro; },
  };
}
