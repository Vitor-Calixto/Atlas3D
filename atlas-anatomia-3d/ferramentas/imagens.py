"""Gera as imagens da tela inicial a partir do próprio atlas: site/img/inicio e site/img/pecas.
Rode de novo se mudar o modelo, os conjuntos de lista.js ou a ordem dos cartões em inicio.js.
Precisa de: pip install playwright pillow && playwright install chromium
Uso: python ferramentas/imagens.py [pasta do site] [cartoes|pecas|tudo]"""
import base64, functools, http.server, io, pathlib, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright

SITE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent / 'site').resolve()
O_QUE = sys.argv[2] if len(sys.argv) > 2 else 'tudo'
CARTAO, PECA, FUNDO = (264, 316), (128, 128), '#0f1214'


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(SITE)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

PREPARAR = """async () => {
  window.I = await import('./inicio.js'); const A = __app; A.sairDoInicio(); document.body.classList.add('limpa');
  window.tirar = ([w, h], perto) => { A.fim(); A.cam.position.sub(A.orb.target).multiplyScalar(perto).add(A.orb.target); A.orb.update(); A.gl.render(A.cena, A.cam); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '%s'; x.fillRect(0, 0, w, h); x.drawImage(A.$('tela'), 0, 0, w, h); return c.toDataURL('image/png'); };
  window.cartao = async (c, n) => {
    let perto = .9; const t = c[0], id = c.slice(1); if (A.est.modo !== 'Dis') A.modo('Dis'); A.voltarCorpo(); A.est.trat.clear(); A.est.prof = 3; A.selecionar(null); A.pintar();
    if (c === '!M' || c === '!F') { A.irPara('Corpo'); perto = 1.03; }
    else if (c === '!cirurgia') { A.modo('Cir'); A.irPasso(4); perto = 1; }
    else if (c === '!teste') { A.selecionar('liver', null, true); A.centrar(); perto = 1.9; }
    else if (t === '+') { perto = 1; A.modo('Tra'); await A.colocar(id); }
    else { const k = t === '=' ? null : A.conj.get(c); if (!A.verSo(k ? c : id, k ? k.lado || null : undefined)) return null; }
    document.querySelector('#rotulos').style.display = 'none'; return tirar(n, perto);
  };
}""" % FUNDO


def montar(fotos, colunas, lado, arq):
    w, h = lado; folha = Image.new('RGB', (colunas * w, -(-len(fotos) // colunas) * h), FUNDO)
    for i, f in enumerate(fotos):
        if f: folha.paste(Image.open(io.BytesIO(base64.b64decode(f.split(',')[1]))).convert('RGB'), (i % colunas * w, i // colunas * h))
    arq.parent.mkdir(parents=True, exist_ok=True); folha.save(arq, quality=80, method=6); print(arq.name, len(fotos), arq.stat().st_size // 1024, 'KB', flush=True)


with sync_playwright() as p:
    nav = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])

    def abrir(sexo, lado):
        pg = nav.new_context(viewport={'width': lado[0] * 2, 'height': lado[1] * 2}, reduced_motion='reduce').new_page(); pg.route('**/fonts.g*', lambda r: r.abort())
        pg.add_init_script(f"localStorage.setItem('atlas-sexo','{sexo}');localStorage.setItem('atlas-qualidade','alta')")
        pg.goto(f'http://127.0.0.1:{srv.server_port}/'); pg.wait_for_selector('#salvosB', state='attached'); pg.wait_for_function("() => window.__app && !document.querySelector('#salvosB').hidden", timeout=400000); pg.evaluate(PREPARAR); return pg

    if O_QUE != 'pecas':
        for sexo in 'MF':
            pg = abrir(sexo, CARTAO)
            for k, (tela, cartoes) in enumerate(pg.evaluate("I.TELAS.map(t => [t[0], I.cartoesDe(t)])")):
                fotos = [None if c == ('!F' if sexo == 'M' else '!M') else pg.evaluate("([c, n]) => cartao(c, n)", [c, CARTAO]) for c in cartoes]
                montar(fotos, pg.evaluate("I.COLUNAS"), CARTAO, SITE / 'img/inicio' / f'{tela}-{sexo}.webp')
            pg.context.close()
    if O_QUE != 'cartoes':
        fotos = {}
        for sexo in 'MF':
            pg = abrir(sexo, PECA); grupos = pg.evaluate("I.TELAS.flatMap(t => t[2].filter(s => s[2]).map(s => [t[0], s[2][0], I.pecasDe(__app.E, t[0], s[2]).map(e => e.id)]))")
            for tela, sis, ids in grupos:
                f = fotos.setdefault((tela, sis), [None] * len(ids))
                for i, id in enumerate(ids):
                    if not f[i]: f[i] = pg.evaluate("([c, n]) => cartao(c, n)", ['=' + id, PECA])
            cols = pg.evaluate("I.COLUNAS_PECA"); pg.context.close()
        for (tela, sis), f in fotos.items(): montar(f, cols, PECA, SITE / 'img/pecas' / f'{tela}-{sis}.webp')
    nav.close()
