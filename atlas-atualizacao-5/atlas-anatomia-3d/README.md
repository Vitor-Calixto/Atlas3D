<h1 align="center">Atlas de Anatomia 3D</h1>

<p align="center">
  O corpo feminino e o masculino, peça por peça, em português.<br>
  Abre no navegador do celular e do PC, sem instalar nada.
</p>

<p align="center">
  <img alt="Dois corpos, com mais de 3.100 peças cada" src="https://img.shields.io/badge/2%20corpos-3.100%2B%20pe%C3%A7as%20cada-105a58">
  <img alt="13 sistemas" src="https://img.shields.io/badge/sistemas-13-105a58">
  <img alt="Three.js 0.187" src="https://img.shields.io/badge/three.js-0.187-000000?logo=threedotjs">
  <img alt="PostgreSQL 15 ou mais novo" src="https://img.shields.io/badge/PostgreSQL-15%2B-4169e1?logo=postgresql&logoColor=white">
  <img alt="Licença CC BY-SA 4.0" src="https://img.shields.io/badge/licen%C3%A7a-CC%20BY--SA%204.0-b23a2e">
</p>

<p align="center"><img src="docs/inicio.jpg" alt="Tela inicial com cartões do corpo inteiro, da cabeça e do tronco, e o coração aberto sozinho"></p>

<p align="center"><img src="docs/camadas.jpg" alt="Corpos masculino e feminino em várias profundidades: músculos, vasos e nervos, órgãos e ossos"></p>

## O que dá para fazer

| | |
|---|---|
| **Começar pela tela inicial** | O corpo dividido em cabeça, tronco, braço e perna, e cada região por sistema. Todo cartão tem imagem e abre só aquela parte. |
| **Dissecar** | Desça da pele ao osso, uma camada por vez, ou oculte peça por peça. Há desfazer e refazer. |
| **Ver só uma estrutura** | Escolha em uma lista o coração, um músculo, um osso ou um nervo. Só ele fica na tela, e dá para girar, cortar e expandir. |
| **Isolar, destacar e deixar transparente** | Em uma estrutura ou em várias ao mesmo tempo. |
| **Saber mais** | Nome em português, latim ou inglês, função, origem, inserção e nervos. A ficha nunca cobre a estrutura. |
| **Cortar e expandir** | Passe um plano de corte pelo corpo ou afaste as peças. |
| **Vistas e regiões** | Frente, costas, lados, de cima e de baixo, e atalhos para cada região. |
| **Notas e desenho** | Escreva sobre uma estrutura ou risque por cima do corpo e salve a imagem. |
| **Testar o que sabe** | Dez perguntas sobre o que está na tela: achar no corpo ou dizer o nome. |
| **Salvar** | Guarde um corpo com nome, estrutura e problema avaliado, e abra de novo depois. |
| **Buscar** | Aceita falta de acento e parte do nome. |
| **Trocar o corpo** | Masculino ou feminino, com mamas, útero, tubas, ovários e vagina. |
| **Tratar** | 14 próteses, órteses e tratamentos dentários, colocados no lado que você escolher. |
| **Cirurgia** | Demonstração em 7 passos da descompressão aberta do túnel do carpo. |

<p align="center">
  <img src="docs/dissecar.jpg" width="24%" alt="Corpo com os músculos superficiais">
  <img src="docs/saber-mais.jpg" width="24%" alt="Ficha do fígado aberta">
  <img src="docs/cirurgia.jpg" width="24%" alt="Passo 5 da cirurgia do túnel do carpo, com o nervo mediano à mostra">
  <img src="docs/feminino.jpg" width="24%" alt="Ovários em destaque no corpo feminino">
</p>

### Próteses, órteses e odontologia

<p align="center"><img src="docs/tratamentos.jpg" alt="Prótese de quadril, prótese de perna, artrodese lombar, marca-passo, implante dentário e aparelho ortodôntico"></p>

- **Próteses e implantes:** quadril, joelho, perna, haste do fêmur, placa do rádio, artrodese lombar, marca-passo.
- **Órteses:** colar cervical, colete toracolombar, tala de punho, joelheira articulada.
- **Odontologia:** implante, aparelho fixo, tratamento de canal. Os dentes têm o número FDI.

As peças foram modeladas pelo projeto sobre as medidas de cada corpo. São didáticas e não seguem marca nem medida de fabricante.

> [!IMPORTANT]
> Uso educacional. Os textos e a demonstração cirúrgica ainda não foram revisados por anatomista ou cirurgião.

## Rodar

```bash
cd site
python -m http.server 8000
```

Abra <http://localhost:8000>. No celular, na mesma rede Wi-Fi, troque `localhost` pelo IP do computador.
Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia o carregamento dos modelos.

Para colocar no ar, copie a pasta `site` para qualquer servidor de arquivos. Não há nada para compilar.
No GitHub Pages, escolha **GitHub Actions** em *Settings > Pages* e rode **Publicar o atlas** na aba *Actions*.

## Como funciona

```mermaid
flowchart LR
  Z[Z-Anatomy 2026] --> F[ferramentas/]
  B[BodyParts3D] --> F
  H[Human Reference Atlas, feminino] --> F
  F -->|malhas simplificadas| M[site/modelo]
  F -->|nomes, textos, relações| P[(PostgreSQL)]
  P -->|exportar.sql| J[site/dados]
  M --> A[Atlas no navegador]
  J --> A
```

| Pasta | O que tem |
|---|---|
| `site/` | O atlas pronto para abrir: `index.html`, modelos, dados e o código (`app.js`, `inicio.js`, `lista.js`, `ferramentas.js`, `corpos.js`, `icones.js`) |
| `site/modelo/leve` e `f-leve` | Modelos para celular, masculino e feminino, cerca de 9 MB cada |
| `site/modelo/alta` e `f-alta` | Modelos para PC, cerca de 16 MB cada |
| `site/img` | Imagens dos cartões, geradas do próprio modelo por `ferramentas/imagens.py` |
| `ferramentas/fibras` | Calcula o caminho das fibras de cada músculo e grava nos modelos. Só é preciso rodar se os modelos de músculos mudarem: `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer`, depois `node 1_ler.mjs`, `python 2_fibras.py leve alta f-leve f-alta` e `node 3_gravar.mjs leve alta f-leve f-alta` |
| `banco/` | Esquema e dados do PostgreSQL |
| `ferramentas/` | Scripts que geraram os modelos e os textos em português |

As peças simétricas são guardadas uma vez e espelhadas pelo app.

### Como o corpo feminino foi feito

A pele, as mamas e os órgãos da pelve são do Human Reference Atlas. Ele não tem a maior parte dos músculos, vasos e nervos. Essas peças são as do corpo masculino, deformadas para caber no esqueleto e na pele dela: osso com osso na pelve, nas pernas e na coluna, e articulação por articulação nos braços e nas mãos. É uma aproximação didática, e não a anatomia medida de uma mulher.

### Banco de dados

```bash
createdb anatomia
psql -d anatomia -f banco/01_esquema.sql
psql -d anatomia -f banco/02_dados_corpo.sql
psql -d anatomia -Atq -f ferramentas/exportar.sql > site/dados/estruturas.json
```

A última linha gera o arquivo que o app lê. Mudou um texto no banco, rode de novo.

### Ferramentas

Os scripts partem do Z-Anatomy (commit `4a317a3`), do BodyParts3D 4.0 e do Human Reference Atlas. Os caminhos de entrada são os do ambiente em que rodaram e precisam ser ajustados. Os textos em português ficam em `musculos.txt` e `descricoes.txt`.

## Conteúdo

| | Quantidade |
|---|---|
| Estruturas | 1.877 |
| Peças | 3.136 no masculino e 3.167 no feminino |
| Próteses, órteses e tratamentos | 14, com 31 peças |
| Textos em português | 759, com todos os ossos e órgãos |
| Textos em inglês, da Wikipédia | 928 |
| Relações (nervos dos músculos e outras) | 135 |

## O que falta

- [ ] Revisão dos textos por um anatomista
- [x] Corpos salvos no aparelho
- [x] Contas e painel do gestor, em um repositório separado (`atlas-plataforma`)
- [x] Corpo feminino
- [x] Próteses, órteses e odontologia
- [ ] Detalhe da vulva e artérias do ovário, ausentes na fonte feminina
- [ ] Gestação
- [ ] Nervos ausentes no modelo: frênico, glúteo inferior e mandibular

## Licença e créditos

Modelos, dados e código: [CC BY-SA 4.0](LICENSE). Quem usar ou modificar precisa manter os créditos e a mesma licença.

- **Z-Anatomy**, *The libre 3D atlas of anatomy*, CC BY-SA 4.0. <https://github.com/Z-Anatomy/Models-of-human-anatomy>
- **BodyParts3D**, © The Database Center for Life Science, licensed under [CC Attribution 4.0 International](LICENCAS/CC-BY-4.0.txt).
- **Human Reference Atlas**, *3D Reference Organ Set for Female v1.5*, Kristen Browne e Heidi Schlehlein, HuBMAP, [CC BY 4.0](LICENCAS/CC-BY-4.0.txt). <https://doi.org/10.48539/HBM352.BTSQ.586>. Geometria simplificada, dividida por região e recolorida.
- **Wikipédia em inglês**: textos em inglês, CC BY-SA.
- **three.js**: MIT, em `site/vendor/LICENSE`.

Mudanças em relação ao Z-Anatomy:

- geometria simplificada, recolorida e comprimida;
- rins trocados pelos do BodyParts3D;
- orelha interna e pelve renal retiradas, por terem licença não comercial;
- ligamento transverso do carpo modelado por este projeto, com o nervo mediano deslocado até 3,6 mm dentro do túnel do carpo;
- peças deformadas para o corpo feminino;
- uretra feminina, próteses, órteses e aparelhos modelados por este projeto;
- nomes em português corrigidos ou completados.
