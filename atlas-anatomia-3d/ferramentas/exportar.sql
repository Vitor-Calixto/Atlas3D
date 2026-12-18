SELECT json_build_object(
 'sistemas',(SELECT json_agg(json_build_array(id,nome) ORDER BY ordem) FROM sistema),
 'camadas',(SELECT json_agg(nome ORDER BY id) FROM camada),
 'malhas',(SELECT json_agg(json_build_array(no,e,l,a,s) ORDER BY no,a) FROM (SELECT no_glb no,min(estrutura_id) e,CASE WHEN bool_or(espelhada) THEN 'P' ELSE coalesce(min(lado),'') END l,replace(arquivo,'.glb','') a,coalesce(min(sexo),'') s FROM malha GROUP BY no_glb,arquivo) z),
 'estruturas',(SELECT json_agg(json_strip_nulls(json_build_object('id',e.id,'pai',pai_id,'sis',sistema_id,'cam',camada_id,'ta2',ta2_id,
   'pt',(SELECT texto FROM nome WHERE estrutura_id=e.id AND idioma='pt' AND principal),
   'la',(SELECT texto FROM nome WHERE estrutura_id=e.id AND idioma='la' AND principal),
   'en',(SELECT texto FROM nome WHERE estrutura_id=e.id AND idioma='en' AND principal),
   'sin',(SELECT json_agg(texto) FROM nome WHERE estrutura_id=e.id AND NOT principal),
   'txt',(SELECT json_object_agg(secao||CASE WHEN idioma='en' THEN '_en' ELSE '' END,conteudo) FROM texto WHERE estrutura_id=e.id),
   'rel',(SELECT json_agg(x) FROM (SELECT json_build_array(t.direta,r.destino_id,r.observacao) x FROM relacao r JOIN tipo_relacao t ON t.id=tipo_id WHERE origem_id=e.id UNION ALL SELECT json_build_array(t.inversa,r.origem_id,r.observacao) FROM relacao r JOIN tipo_relacao t ON t.id=tipo_id WHERE destino_id=e.id) z))) ORDER BY e.id) FROM estrutura e),
 'tratamentos',(SELECT json_agg(json_build_object('id',t.id,'nome',nome,'grupo',grupo,'texto',texto,'lados',lados,'vista',vista,'peca',coalesce((SELECT json_agg(estrutura_id ORDER BY ordem) FROM tratamento_estrutura WHERE tratamento_id=t.id AND papel='peca'),'[]'),'esconde',coalesce((SELECT json_agg(estrutura_id ORDER BY ordem) FROM tratamento_estrutura WHERE tratamento_id=t.id AND papel='esconde'),'[]'),'vidro',coalesce((SELECT json_agg(estrutura_id ORDER BY ordem) FROM tratamento_estrutura WHERE tratamento_id=t.id AND papel='vidro'),'[]'),'foco',(SELECT json_agg(estrutura_id ORDER BY ordem) FROM tratamento_estrutura WHERE tratamento_id=t.id AND papel='foco')) ORDER BY ordem) FROM tratamento t),
 'roteiro',(SELECT json_build_object('titulo',titulo,'aviso',aviso,'passos',(SELECT json_agg(json_build_object('t',p.titulo,'x',p.explicacao,'cam',p.camera,'acoes',(SELECT json_agg(json_build_array(acao,estrutura_id)) FROM passo_acao a WHERE a.roteiro_id=p.roteiro_id AND a.ordem=p.ordem)) ORDER BY ordem) FROM roteiro_passo p WHERE roteiro_id=r.id)) FROM roteiro r));
