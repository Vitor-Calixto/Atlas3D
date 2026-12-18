-- Banco anatômico — PostgreSQL 16
-- Ideia central: ESTRUTURA é o conceito (ex.: "bíceps braquial"); MALHA é o objeto 3D que a representa.
-- Uma estrutura pode ter várias malhas (lado direito/esquerdo, variação, patologia, nível de detalhe).

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE FUNCTION sem_acento(t text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, lower(t)) $$;

-- De onde veio cada malha e cada texto. Sem fonte, nada entra no app.
CREATE TABLE fonte (
  id               text PRIMARY KEY,
  nome             text NOT NULL,
  versao           text,
  licenca          text NOT NULL,
  url              text,
  atribuicao       text NOT NULL,
  uso_comercial    boolean NOT NULL,
  compartilha_igual boolean NOT NULL,
  conferida_em     date NOT NULL
);

CREATE TABLE sistema (
  id    text PRIMARY KEY,
  nome  text NOT NULL,
  ordem smallint NOT NULL UNIQUE
);

-- Profundidade de dissecação: 0 = pele ... 8 = osso
CREATE TABLE camada (
  id   smallint PRIMARY KEY,
  nome text NOT NULL
);

CREATE TYPE situacao AS ENUM ('rascunho', 'em_revisao', 'aprovado');

CREATE TABLE estrutura (
  id         text PRIMARY KEY,
  sistema_id text NOT NULL REFERENCES sistema,
  camada_id  smallint REFERENCES camada,
  pai_id     text REFERENCES estrutura,          -- cabeça longa -> bíceps braquial
  ta2_id     integer,                            -- número na Terminologia Anatomica 2
  CHECK (pai_id IS DISTINCT FROM id)
);
CREATE INDEX ON estrutura (pai_id);
CREATE INDEX ON estrutura (sistema_id, camada_id);

CREATE TABLE nome (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estrutura_id text NOT NULL REFERENCES estrutura ON DELETE CASCADE,
  idioma       text NOT NULL CHECK (idioma IN ('pt', 'la', 'en')),
  texto        text NOT NULL,
  principal    boolean NOT NULL DEFAULT true,    -- false = sinônimo/epônimo
  situacao     situacao NOT NULL DEFAULT 'rascunho',
  UNIQUE (estrutura_id, idioma, texto)
);
CREATE UNIQUE INDEX um_nome_principal ON nome (estrutura_id, idioma) WHERE principal;
CREATE INDEX busca_nome ON nome USING gin (sem_acento(texto) gin_trgm_ops);

CREATE TABLE texto (
  estrutura_id text NOT NULL REFERENCES estrutura ON DELETE CASCADE,
  secao        text NOT NULL CHECK (secao IN ('descricao','origem','insercao','acao','raizes','clinica')),
  idioma       text NOT NULL DEFAULT 'pt',
  conteudo     text NOT NULL,
  fonte_id     text NOT NULL REFERENCES fonte,
  situacao     situacao NOT NULL DEFAULT 'rascunho',
  revisado_por text,
  revisado_em  date,
  PRIMARY KEY (estrutura_id, secao, idioma),
  CHECK (situacao <> 'aprovado' OR (revisado_por IS NOT NULL AND revisado_em IS NOT NULL))
);

-- Grafo anatômico: origem --tipo--> destino
CREATE TABLE tipo_relacao (
  id      text PRIMARY KEY,
  direta  text NOT NULL,     -- "inerva"
  inversa text NOT NULL      -- "é inervado por"
);
CREATE TABLE relacao (
  origem_id  text NOT NULL REFERENCES estrutura ON DELETE CASCADE,
  tipo_id    text NOT NULL REFERENCES tipo_relacao,
  destino_id text NOT NULL REFERENCES estrutura ON DELETE CASCADE,
  observacao text,
  situacao   situacao NOT NULL DEFAULT 'rascunho',
  PRIMARY KEY (origem_id, tipo_id, destino_id),
  CHECK (origem_id <> destino_id)
);
CREATE INDEX ON relacao (destino_id, tipo_id);

-- O botão "Substituir" troca a variante; o LOD troca o nível de detalhe.
CREATE TABLE malha (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estrutura_id text NOT NULL REFERENCES estrutura ON DELETE CASCADE,
  arquivo      text NOT NULL,                    -- musculos.glb
  no_glb       text NOT NULL,                    -- nome do nó dentro do GLB
  lado         char(1) CHECK (lado IN ('D','E')),-- NULL = ímpar/mediana
  espelhada    boolean NOT NULL DEFAULT false,   -- true = desenhar a malha do lado direito espelhada
  variante     text NOT NULL DEFAULT 'padrao',   -- padrao, feminino, fratura...
  sexo         char(1) CHECK (sexo IN ('M','F')),-- NULL = a peça existe nos dois corpos
  lod          smallint NOT NULL DEFAULT 0,      -- 0 = máximo detalhe
  triangulos   integer NOT NULL CHECK (triangulos > 0),
  fonte_id     text NOT NULL REFERENCES fonte,
  UNIQUE NULLS NOT DISTINCT (arquivo, no_glb, lado),
  UNIQUE NULLS NOT DISTINCT (estrutura_id, lado, variante, lod)
);

-- Prótese, órtese ou aparelho: as peças que coloca e o que faz com as estruturas do corpo.
CREATE TABLE tratamento (
  id     text PRIMARY KEY,
  ordem  smallint NOT NULL UNIQUE,
  nome   text NOT NULL,
  grupo  text NOT NULL,
  texto  text NOT NULL,
  lados  boolean NOT NULL,                       -- true = escolhe direito ou esquerdo
  vista  jsonb NOT NULL,                         -- profundidade, direção da câmera, amputação
  situacao     situacao NOT NULL DEFAULT 'rascunho',
  revisado_por text,
  CHECK (situacao <> 'aprovado' OR revisado_por IS NOT NULL)
);
CREATE TABLE tratamento_estrutura (
  tratamento_id text NOT NULL REFERENCES tratamento ON DELETE CASCADE,
  estrutura_id  text NOT NULL REFERENCES estrutura,
  papel         text NOT NULL CHECK (papel IN ('peca','esconde','vidro','foco')),
  ordem         smallint NOT NULL,
  PRIMARY KEY (tratamento_id, papel, estrutura_id)
);

-- Demonstração pré-cirúrgica: um roteiro, seus passos e o que cada passo faz em cada estrutura.
CREATE TABLE roteiro (
  id        text PRIMARY KEY,
  titulo    text NOT NULL,
  regiao    text NOT NULL,
  aviso     text NOT NULL,
  situacao  situacao NOT NULL DEFAULT 'rascunho',
  revisado_por text,
  CHECK (situacao <> 'aprovado' OR revisado_por IS NOT NULL)
);
CREATE TABLE roteiro_passo (
  roteiro_id text NOT NULL REFERENCES roteiro ON DELETE CASCADE,
  ordem      smallint NOT NULL,
  titulo     text NOT NULL,
  explicacao text NOT NULL,
  camera     jsonb,
  PRIMARY KEY (roteiro_id, ordem)
);
CREATE TABLE passo_acao (
  roteiro_id   text NOT NULL,
  ordem        smallint NOT NULL,
  estrutura_id text NOT NULL REFERENCES estrutura,
  acao         text NOT NULL CHECK (acao IN ('destacar','abrir','retirar','preservar')),
  PRIMARY KEY (roteiro_id, ordem, estrutura_id, acao),
  FOREIGN KEY (roteiro_id, ordem) REFERENCES roteiro_passo ON DELETE CASCADE
);

-- Busca tolerante a acento e erro de digitação, em PT, latim e inglês.
CREATE FUNCTION buscar(q text, limite int DEFAULT 10)
RETURNS TABLE (estrutura_id text, nome text, nota real) LANGUAGE sql STABLE AS $$
  SELECT n.estrutura_id,
         (SELECT p.texto FROM nome p WHERE p.estrutura_id = n.estrutura_id AND p.idioma = 'pt' AND p.principal),
         max(word_similarity(sem_acento(q), sem_acento(n.texto)))
  FROM nome n
  WHERE sem_acento(q) <% sem_acento(n.texto)
  GROUP BY 1 ORDER BY 3 DESC, length(min(n.texto)) LIMIT limite
$$;

-- O que pode ir para o app vendido com código fechado.
CREATE VIEW malha_codigo_fechado AS
  SELECT m.* FROM malha m JOIN fonte f ON f.id = m.fonte_id
  WHERE f.uso_comercial AND NOT f.compartilha_igual;
