// Notas, desenho e teste do atlas — CC BY-SA 4.0
import { icone } from './icones.js';
const $ = id => document.getElementById(id);
const el = (tag, p = {}, ...f) => { const { i, ...o } = p, x = Object.assign(document.createElement(tag), o); if (i) x.append(icone(i)); x.append(...f.filter(v => v !== false && v != null)); return x; };
const botao = (t, f, p = {}) => { const b = el('button', { type: 'button', ...p }, t); b.onclick = f; return b; };

export function iniciarFerramentas(a) {
  const { est, E } = a;
  /* ---------- notas: uma por estrutura, guardadas neste aparelho ---------- */
  let notas = {}; try { notas = JSON.parse(a.guarda.ler('atlas-notas')) || {}; } catch { }
  const nomeP = id => a.nomeDe(E.get(id));
  function telaNotas() {
    const c = $('nCorpo'), id = est.sel, lista = Object.keys(notas).filter(k => E.has(k) && k !== id).sort((x, y) => nomeP(x).localeCompare(nomeP(y), 'pt')); c.replaceChildren();
    if (id) {
      const t = el('textarea', { rows: 3, maxLength: 2000, value: notas[id] || '', placeholder: 'Escreva o que quer lembrar' }), s = el('small', { textContent: notas[id] ? 'Salva neste aparelho.' : 'Fica salva neste aparelho. Não use nome de paciente.' }); let h;
      t.oninput = () => { clearTimeout(h); h = setTimeout(() => { const v = t.value.trim(); v ? notas[id] = v : delete notas[id]; a.guarda.por('atlas-notas', JSON.stringify(notas)); s.textContent = a.guarda.ler('atlas-notas') === JSON.stringify(notas) ? v ? 'Salva neste aparelho.' : 'Nota apagada.' : 'Este navegador não deixou salvar a nota.'; a.ficha(); }, 350); };
      c.append(el('label', { className: 'campo' }, el('span', { textContent: nomeP(id) }), t), s);
    } else c.append(el('p', { className: 'n', textContent: 'Toque em uma estrutura para escrever sobre ela.' }));
    if (lista.length) c.append(el('h3', { textContent: 'Suas notas' }), el('ul', {}, ...lista.map(k => el('li', {}, botao(el('b', { textContent: nomeP(k) }), () => a.selecionar(k, null, true)), el('p', { className: 'n', textContent: notas[k] })))));
  }
  a.aoAbrir.notas = on => on && telaNotas();

  /* ---------- desenho por cima do corpo ---------- */
  const papel = $('papel'), g = papel.getContext('2d'), CORES = ['#ffcf33', '#ff5a4d', '#66dcc0', '#ffffff']; let tracos = [], cor = CORES[0], largura = 4, atual = null;
  const traco = (ctx, t) => { ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = t.c; ctx.lineWidth = t.l; ctx.beginPath(); if (t.p.length < 2) { ctx.arc(...t.p[0], t.l / 2, 0, 7); ctx.fill(); return; } ctx.moveTo(...t.p[0]); for (let k = 1; k < t.p.length - 1; k++) { const [x, y] = t.p[k], [u, v] = t.p[k + 1]; ctx.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); } ctx.lineTo(...t.p.at(-1)); ctx.stroke(); };
  function riscar() { const k = Math.min(devicePixelRatio || 1, 2); papel.width = innerWidth * k; papel.height = innerHeight * k; g.setTransform(k, 0, 0, k, 0, 0); for (const t of tracos) traco(g, t); for (const b of ['dDesf', 'dLimpa', 'dBaixa']) if ($(b)) $(b).disabled = !tracos.length; }
  papel.onpointerdown = e => { if (atual) return; papel.setPointerCapture(e.pointerId); atual = { id: e.pointerId, c: cor, l: largura, p: [[e.clientX, e.clientY]] }; tracos.push(atual); riscar(); };
  papel.onpointermove = e => { if (atual?.id !== e.pointerId) return; for (const q of e.getCoalescedEvents?.() || [e]) atual.p.push([q.clientX, q.clientY]); riscar(); }; papel.onpointerup = papel.onpointercancel = e => { if (atual?.id === e.pointerId) atual = null; };
  function baixar() {
    const k = a.gl.domElement, c = el('canvas', { width: k.width, height: k.height }), x = c.getContext('2d'), r = k.width / innerWidth; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); a.gl.render(a.cena, a.cam); x.drawImage(k, 0, 0); x.scale(r, r); for (const t of tracos) traco(x, t);
    if (est.sel) { x.font = '600 18px "Albert Sans", sans-serif'; x.fillStyle = '#fff'; x.fillText(nomeP(est.sel), 16, 34); } x.font = '11px "Albert Sans", sans-serif'; x.fillStyle = '#a9b5b4'; x.fillText('Z-Anatomy e BodyParts3D, CC BY-SA 4.0' + (document.querySelector('#sF').getAttribute('aria-pressed') === 'true' ? '; Human Reference Atlas, CC BY 4.0' : ''), 16, innerHeight - 14);
    c.toBlob(async b => {
      const f = new File([b], 'atlas-desenho.png', { type: 'image/png' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const l = el('a', { href: URL.createObjectURL(b), download: f.name }); l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); a.avisar('Imagem salva nos downloads.');
    }, 'image/png');
  }
  (() => {
    const cs = CORES.map((c, k) => { const b = botao('', () => { cor = c; for (const x of cs) x.setAttribute('aria-pressed', x === b); }, { className: 'cor', ariaLabel: ['Amarelo', 'Vermelho', 'Verde', 'Branco'][k] }); b.style.setProperty('background', c, 'important'); b.setAttribute('aria-pressed', !k); return b; });
    const gr = botao('Traço grosso', () => { largura = largura === 4 ? 9 : 4; gr.setAttribute('aria-pressed', largura === 9); }, { className: 'botaoT' }); gr.setAttribute('aria-pressed', false);
    $('desenho').append(el('div', { className: 'fila' }, ...cs, gr), el('div', { className: 'fila' }, botao(icone('desfazer'), () => { tracos.pop(); riscar(); }, { id: 'dDesf', className: 'q', ariaLabel: 'Desfazer traço' }), botao('Limpar', () => { tracos = []; riscar(); }, { id: 'dLimpa', className: 'botaoT' }), botao('Salvar imagem', baixar, { id: 'dBaixa', className: 'botaoT forte' })), el('p', { className: 'n', textContent: 'O corpo fica parado enquanto você desenha. Ao fechar, o desenho some.' }));
  })();
  a.aoAbrir.desenho = on => { papel.hidden = !on; tracos = []; atual = null; riscar(); }; addEventListener('resize', () => { if (!papel.hidden) riscar(); });

  /* ---------- teste: pergunta só sobre o que está à vista ---------- */
  const TOTAL = 10, sorteia = l => l[Math.floor(Math.random() * l.length)], dono = i => { const e = a.unicas[i >> 1].e; return e.pai && !e.txt ? E.get(e.pai) : e; }, serve = e => e.sis !== 'tratamento' && e.sis !== 'bolsa'; let t = null;
  const visiveis = () => [...new Set(a.aoAlcance().map(dono).filter(serve))];
  function inicio(msg) {
    t = null; a.por(null); $('tCorpo').replaceChildren(...[msg && el('p', { id: 'tPerg', textContent: msg }), el('p', { className: 'n', textContent: 'As perguntas usam o que está na tela. Aproxime uma região ou mude de camada para escolher o assunto.' }), el('div', { className: 'ops' }, botao('Achar no corpo', () => comecar('achar'), { className: 'forte' }), botao('Dizer o nome', () => comecar('nome'), { className: 'forte' }))].filter(Boolean));
  }
  function comecar(tipo) { a.selecionar(null); if (visiveis().length < 4) return a.avisar('Há poucas estruturas na tela. Afaste a câmera ou mude de camada.', 5000); t = { tipo, n: 0, certas: 0, ja: new Set() }; a.por(tocou); perguntar(); }
  function perguntar() {
    if (t.n >= TOTAL) { const { certas, n } = t; return inicio(`Você acertou ${certas} de ${n}.`); } a.selecionar(null); let l = visiveis().filter(e => !t.ja.has(e.id)); if (!l.length) { t.ja.clear(); l = visiveis(); } if (!l.length) { const { certas, n } = t; return inicio(n ? `Nada mais à vista. Você acertou ${certas} de ${n}.` : 'Nenhuma estrutura à vista.'); }
    t.e = sorteia(l); t.ja.add(t.e.id); t.n++; t.fim = false; const topo = el('small', { textContent: `Pergunta ${t.n} de ${TOTAL} · ${t.certas} ${t.certas === 1 ? 'certa' : 'certas'}` }), p = el('p', { id: 'tPerg' }), c = $('tCorpo');
    if (t.tipo === 'achar') { p.append('Toque em: ', el('b', { textContent: a.nomeDe(t.e) })); c.replaceChildren(topo, p, el('div', { className: 'ops' }, botao('Não sei', () => resultado(false)), botao('Parar', parar))); }
    else {
      const mesmo = [...E.values()].filter(x => x.sis === t.e.sis && x.id !== t.e.id && !x.pai && a.pecas(x.id).length && a.nomeDe(x) !== a.nomeDe(t.e)), perto = l.filter(x => x.sis === t.e.sis && x !== t.e && a.nomeDe(x) !== a.nomeDe(t.e)), ops = new Map([[a.nomeDe(t.e), t.e]]); for (const f of [perto, mesmo]) for (let k = 0; k < 40 && ops.size < 4 && f.length; k++) { const x = sorteia(f); ops.set(a.nomeDe(x), x); }
      p.textContent = 'Qual é a estrutura em destaque?'; const bs = [...ops].sort(() => Math.random() - .5).map(([n, x]) => botao(n, () => { if (t.fim) return; const ok = x === t.e; for (const [b, y] of pares) { b.disabled = true; if (y === t.e) b.classList.add('certa'); else if (y === x) b.classList.add('errada'); } resultado(ok); })), pares = bs.map(b => [b, ops.get(b.textContent)]);
      c.replaceChildren(topo, p, el('div', { className: 'ops' }, ...bs)); est.sel = t.e.id; est.lado = null; a.pintar(); a.garantirVisivel(true);
    }
  }
  function resultado(ok, tocado) {
    t.fim = true; if (ok) t.certas++; const c = $('tCorpo'); c.querySelector('small').textContent = `Pergunta ${t.n} de ${TOTAL} · ${t.certas} ${t.certas === 1 ? 'certa' : 'certas'}`; if (t.tipo === 'achar') { est.sel = t.e.id; est.lado = null; est.des = !ok; a.pintar(); a.garantirVisivel(true); c.querySelector('#tPerg').textContent = ok ? `Certo: ${a.nomeDe(t.e)}.` : tocado ? `Você tocou em ${a.nomeDe(tocado)}. ${a.nomeDe(t.e)} está em destaque.` : `${a.nomeDe(t.e)} está em destaque.`; c.querySelector('.ops').remove(); } else c.querySelector('#tPerg').textContent = ok ? 'Certo.' : `A resposta é ${a.nomeDe(t.e)}.`;
    c.append(el('div', { className: 'ops' }, botao(t.n >= TOTAL ? 'Ver resultado' : 'Próxima', perguntar, { className: 'forte' }), botao('Parar', parar)));
  }
  const parar = () => { const { certas, n, fim } = t, f = n - (fim ? 0 : 1); a.selecionar(null); inicio(f ? `Você acertou ${certas} de ${f}.` : ''); };
  function tocou(i) { if (!t || t.fim || t.tipo !== 'achar' || i < 0) return; const e = dono(i); resultado(e === t.e || E.get(t.e.id)?.id === a.unicas[i >> 1].e.pai, e); }
  a.aoAbrir.teste = on => { if (on) inicio(''); else { const era = t; t = null; a.por(null); if (era) a.selecionar(null); } };

  return { notaDe: id => notas[id] || '', aoSelecionar: () => { if (!$('notas').hidden) telaNotas(); } };
}
