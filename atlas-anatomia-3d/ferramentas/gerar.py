import json,re,struct,collections
N=json.load(open('raw.json')); wiki=json.load(open('wiki.json'))
sl=lambda s:re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
g=open('../db/gerar.py').read(); ns={}
exec(re.search(r"^PT=\{.*?\}$",g,re.M|re.S)[0],ns); exec(re.search(r"^LA=\{.*?\}$",g,re.M|re.S)[0],ns); PT=ns['PT']; LA=ns['LA']
PT.update(dict(l.split('|') for l in '''Nail plate (foot)|Lâmina da unha (pé)
Perionyx (foot)|Perioníquio (pé)
Adductor longus|Músculo adutor longo
Extensor digitorum brevis|Extensor curto dos dedos
Extensor digitorum longus|Extensor longo dos dedos
Extensor hallucis brevis|Extensor curto do hálux
Extensor hallucis longus|Extensor longo do hálux
Flexor digitorum brevis|Flexor curto dos dedos
Flexor digitorum longus|Flexor longo dos dedos
Flexor hallucis longus|Flexor longo do hálux
Fascia lata|Fáscia lata
Falx cerebri|Foice do cérebro
Tentorium cerebelli|Tentório do cerebelo
Flocculus|Flóculo
Fornix|Fórnice
Glans penis|Glande do pênis
Globus pallidus|Globo pálido
Incus|Bigorna
Testis|Testículo
Thalamus|Tálamo
Talus|Tálus
Pons|Ponte
Atlas (C1)|Atlas (C1)
Axis (C2)|Áxis (C2)
Habenula|Habênula
Cauda equina|Cauda equina
Chorda tympani|Corda do tímpano
Rotatores|Músculos rotadores
Semimembranosus bursa|Bolsa do músculo semimembranáceo
Proper plantar digital branches of lateral plantar nerve|Ramos digitais plantares próprios do nervo plantar lateral
Proper plantar digital branches of medial plantar nerve|Ramos digitais plantares próprios do nervo plantar medial
Posterior transverse collateral sulcus|Sulco colateral transverso posterior
Accessory parotid gland|Glândula parótida acessória
Adductor minimus|Músculo adutor mínimo
Anterior tibial node|Linfonodo tibial anterior
Anteromedial basal segmental bronchus of left lung|Brônquio segmentar basilar anteromedial do pulmão esquerdo
Deep branch of transverse cervical artery|Ramo profundo da artéria cervical transversa
Superficial branch of transverse cervical artery|Ramo superficial da artéria cervical transversa
Fibular node|Linfonodo fibular
Iliopectineal bursa|Bolsa iliopectínea
Intermediate deep inguinal node|Linfonodo inguinal profundo intermédio
Proximal deep inguinal node|Linfonodo inguinal profundo proximal
Lateral lacunar node|Linfonodo lacunar lateral
Opponens digiti minimi muscle of foot|Músculo oponente do dedo mínimo do pé
Posterior tibial node|Linfonodo tibial posterior
Retropyloric nodes|Linfonodos retropilóricos
Subpyloric nodes|Linfonodos subpilóricos
Suprapyloric node|Linfonodo suprapilórico
Anterior occipital sulcus*|Sulco occipital anterior
Anterior temporal branch|Ramo temporal anterior da artéria cerebral média
Posterior temporal branch|Ramo temporal posterior da artéria cerebral média
Temporo-occipital branch|Ramo temporoccipital da artéria cerebral média
Artery of central sulcus|Artéria do sulco central
Artery of precentral sulcus|Artéria do sulco pré-central
Posterior parietal artery|Artéria parietal posterior
Prefrontal artery|Artéria pré-frontal
Lateral frontobasal artery|Artéria frontobasilar lateral
Branch to angular gyrus|Ramo do giro angular
Articular capsule of knee joint|Cápsula articular do joelho
Central canal'|Canal central da medula espinal
Cingulate gyrus (Posteroventral part*)|Giro do cíngulo, parte posteroventral
Cingulate gyrus and sulcus (Middle anterior part)|Giro e sulco do cíngulo, parte média anterior
Cingulate gyrus and sulcus (Middle posterior part)|Giro e sulco do cíngulo, parte média posterior
Cingulate gyrus and sulcus (Posterior dorsal part)|Giro e sulco do cíngulo, parte posterior dorsal
Cingulate sulcus (Marginal part*)|Sulco do cíngulo, parte marginal
Distal lateral striate branches|Ramos estriados laterais distais
Proximal lateral striate branches|Ramos estriados laterais proximais
Frenula capsulae|Frênulos da cápsula articular
Inferior occipital gyrus and sulcus*|Giro e sulco occipitais inferiores
Inferior vein of left ventricle (//Posterior '')|Veia posterior do ventrículo esquerdo
Inferior vena cava (abdominal part)|Veia cava inferior, parte abdominal
Inferior vena cava (thoracic part)|Veia cava inferior, parte torácica
Insula (Subcentral gyrus and ant. and post. sulci*)|Ínsula e giro subcentral
Insular branches of middle cerebral artery (M2-segment)|Ramos insulares da artéria cerebral média (segmento M2)
Lat_Fis-ant-Horizont|Sulco lateral, ramo anterior horizontal
Lat_Fis-ant-Vertical|Sulco lateral, ramo ascendente
Lat_Fis-post|Sulco lateral, ramo posterior
Lateral occipital gyrus (Middle occipital gyrus*)|Giro occipital lateral
Lunate sulcus|Sulco semilunar
Medial occipitotemporal gyrus (Parahippocampal*)|Giro occipitotemporal medial e para-hipocampal
Middle cerebral artery (M1-segment)|Artéria cerebral média (segmento M1)
Middle cerebral artery (M3 segment)|Artéria cerebral média (segmento M3)
Middle cerebral artery (M3-segment)|Artéria cerebral média (segmento M3)
Middle genicular artery|Artéria média do joelho
Node of arch of azygos vein|Linfonodo do arco da veia ázigo
Node of ligamentum arteriosum|Linfonodo do ligamento arterial
Occipitotemporal sulcus (Lateral part*)|Sulco occipitotemporal, parte lateral
Orbital gyri (Frontomarginal gyrus and sulcus*)|Giros orbitais, giro e sulco frontomarginais
Orbital part of  inferior frontal gyrus|Parte orbital do giro frontal inferior
Orbital sulci (H-shaped orbital sulci*)|Sulcos orbitais em H
Orbital sulci (Lateral Orbital sulcus*)|Sulco orbital lateral
Paracentral gyrus and sulcus*|Giro e sulco paracentrais
Posterior lateral nasal branches of sphenopalatine artery.|Ramos nasais posteriores laterais da artéria esfenopalatina
Precentral sulcus (inferior part)*|Sulco pré-central, parte inferior
Precentral sulcus (Superior part)*|Sulco pré-central, parte superior
Straight gyrus (Gyrus rectus)|Giro reto
Subfacial prepatellar bursa|Bolsa pré-patelar subfascial
Sulcus interm_prim-Jensen|Sulco intermédio primário (de Jensen)
Superior temporal gyrus (Lateral part)|Giro temporal superior, parte lateral
Tendon sheath of tibialis anterior|Bainha do tendão do músculo tibial anterior
Transverse frontopolar gyrus and sulcus*|Giro e sulco frontopolares transversos
Trochanteric bursa of gluteus medius muscle|Bolsa trocantérica do músculo glúteo médio
Greater omentum|Omento maior
Lesser omentum|Omento menor
Kidney|Rim'''.split('\n')))
O={'First':'Primeir','Second':'Segund','Third':'Terceir','Fourth':'Quart','Fifth':'Quint','Sixth':'Sext','Seventh':'Sétim','Eighth':'Oitav','Ninth':'Non','Tenth':'Décim','Eleventh':'Décima primeir','Twelfth':'Décima segund'}
R=dict(zip([k.lower() for k in O],['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])); DM=['polegar','dedo indicador','dedo médio','dedo anular','dedo mínimo']; DP=['hálux','segundo dedo do pé','terceiro dedo do pé','quarto dedo do pé','quinto dedo do pé']; NUM=['first','second','third','fourth','fifth']
def nome(en,pt,la):
    if en in PT: return PT[en],LA.get(en,la)
    la=LA.get(en,la)
    if m:=re.match(r'(Distal|Middle|Proximal) phalanx of (\w+) finger of (hand|foot)',en):
        i=NUM.index(m[2]); return 'Falange %s do %s'%({'Distal':'distal','Middle':'média','Proximal':'proximal'}[m[1]],(DM if m[3]=='hand' else DP)[i]),'Phalanx %s digiti %s %s'%({'Distal':'distalis','Middle':'media','Proximal':'proximalis'}[m[1]],R[m[2]],'manus' if m[3]=='hand' else 'pedis')
    if m:=re.match(r'(\w+) (metacarpal|metatarsal) bone',en): return O[m[1]]+'o osso '+('metacarpal' if m[2]=='metacarpal' else 'metatarsal'),'Os '+('metacarpi ' if m[2]=='metacarpal' else 'metatarsi ')+R[m[1].lower()]
    if m:=re.match(r'(\w+) rib$',en): return O[m[1]]+'a costela','Costa '+R[m[1].lower()]
    if m:=re.match(r'Costal cartilage of (\w+) rib',en): return 'Cartilagem costal da '+O[m[1].capitalize()].lower()+'a costela','Cartilago costalis '+R[m[1]]
    if m:=re.match(r'Vertebra (\w\d+)',en): return 'Vértebra '+m[1],'Vertebra '+m[1]
    if m:=re.match(r'(Lower|Upper) (.*)',en):
        T={'canine':'Canino','first molar tooth':'Primeiro molar','second molar tooth':'Segundo molar','first premolar':'Primeiro pré-molar','second premolar':'Segundo pré-molar','lateral incisor':'Incisivo lateral','medial incisor':'Incisivo central'}
        if m[2] in T: return T[m[2]]+(' inferior' if m[1]=='Lower' else ' superior'),la
    for a,b in(('deltóide','deltoide'),('conóide','conoide'),('trapezóide','trapezoide'),('escafóide','escafoide'),('tiróide','tireoide'),('tiroide','tireoide'),('interfalangeanos','interfalângicos'),('metacarpofalangeanos','metacarpofalângicos'),('interfalangeas','interfalângicas'),('supra-espinhal','supraespinal'),('infra-espinhal','infraespinal'),(' adequad',' própri')):
        if pt: pt=pt.replace(a,b)
    return pt,la
hexs=lambda h:[int(h[i:i+2],16)/255 for i in(1,3,5)]
lin=lambda h:[round((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)*255) for c in hexs(h)]
VE=re.compile(r'\bveins?\b|venous|sinus(es)?\b|vena\b|plexus|^Coronary sinus',re.I)
COR=re.compile(r'ventricle|atrium|papillary|leaflet|valve',re.I)
NV=re.compile(r'nerve|plexus|ganglion|ramus|branch|cauda|trunk|chorda|rami|cord of|division|ansa|root|nervi',re.I)
OLHO=re.compile(r'eyeball|cornea|iris|lens|retina|sclera|choroid$|zonul|lacrimal|tympanic|eyelid|tarsal|conjunct|vitre',re.I)
def sis(n):
    s,e=n['s'],n['en']; ms=' '.join(n['mats'])
    if s=='9': return 'pele'
    if s=='1': return 'osso'
    if s=='3': return 'articulacao'
    if s=='4':
        if re.search(r'bursa|sheath',e,re.I): return 'bolsa'
        if re.search(r'fascia(?!e latae)|aponeurosis|retinaculum|septum|iliotibial tract|linea alba|superficial transverse meta|arch\b',e,re.I): return 'fascia'
        return 'musculo'
    if s=='5': return 'coracao' if COR.search(e) and not re.search(r'\bvein|branch|arter',e) else 'veia' if VE.search(e) else 'arteria'
    if s=='6': return 'linfatico'
    if s=='7': return 'orgao' if OLHO.search(e) and not re.search(r'nerve|branch',e) else 'nervo' if NV.search(e) and 'ventric' not in e else 'encefalo'
    return 'fascia' if e in('Pleura','Greater omentum','Lesser omentum','Mesocolon','Meso-appendix') else 'orgao'
ORG=[(r'liver','#7c3529'),(r'gallbladder|bile','#5c7d3c'),(r'lobe of (left|right) lung','#d3908b'),(r'bronch|trachea','#d9cdb9'),(r'colon|taenia|appendix','#c98f7a'),(r'jejunum|duodenum','#d79f88'),(r'stomach|oesoph','#c57f70'),(r'pancrea','#d8b27a'),(r'kidney','#7f3630'),(r'suprarenal','#d7a44f'),(r'thyroid gland','#a9453f'),(r'bladder|ureter|urethra','#d1ab84'),(r'tongue|gingiva|palate|mucosa|uvula|pharynx','#c86f6a'),(r'epiglottis','#d8cdb0'),(r'gland|parotid|pineal|hypophysis|prostate','#d2a06c'),(r'testis|epididym|penis|deferens|ejacul','#cf9c84'),(r'sclera','#f1ede4'),(r'iris','#5c7f9b'),(r'cornea|lens|anterior segment|chamber|posterior segment|zonul','#a9c6d3'),(r'retina','#d46a4a')]
ENC=[(r'nucleus|putamen|pallid|caudate|thalam|amygd|claustrum|horn|substance|habenul|geniculate|colliculus','#a9788a'),(r'white matter|callosum|commissure|fornix|tract|fascic|capsule|peduncle|pons|medulla','#eadfcb'),(r'ventricle|aqueduct|central canal|choroid plexus','#7fb3c8'),(r'dura|falx|tentorium','#d9cdb9'),(r'sulc|_Fis','#b98d80'),(r'lobule|vermis|culmen|declive|folium|tuber|pyramis|uvula|nodule|flocc|tonsil|lingula','#cb9f8c')]
def cor(n,s,m):
    e=n['en']; k=m.lower()
    if s=='pele': return '#e8d8c8' if 'nail' in k else '#d9a283'
    if s=='osso': return '#f4efe2' if k in('teeth','dentine') else '#dcc79c' if 'root' in k else '#bfd3d6' if 'cartilage' in k else '#d9cba9' if 'suture' in k else '#e6dabf'
    if s=='coracao': return '#e2d6bd' if re.search('leaflet|valve',e) or k in('ligament','cartilage') else '#a3382f'
    if s=='arteria': return '#4a6fae' if 'pulmonary artery' in k else '#c4262b'
    if s=='veia': return '#c23a3a' if 'pulmonary vein' in k else '#3d6fb0'
    if s=='nervo': return '#e9c440'
    if s=='linfatico': return '#6b2b3b' if e=='Spleen' else '#cf9a78' if 'thymus' in e or 'tonsil' in e else '#7fa65a'
    if s=='encefalo': return next((c for r,c in ENC if re.search(r,e,re.I)),'#d8b2a0')
    if s=='orgao': return next((c for r,c in ORG if re.search(r,e,re.I)),'#cc9480')
    if s=='fascia': return '#e6c568' if 'omentum' in e else '#dcc9b6' if e=='Pleura' else '#d8cdb8'
    if s=='bolsa': return '#8fb8c9'
    if 'cartilage' in k: return '#bfd3d6'
    if s=='articulacao': return '#e3cf86' if 'fat' in k else '#cbbf9e'
    if 'tendon' in k or 'ligament' in k or 'fascia' in k: return '#e3d8c0'
    return '#a13a33'
CUT=re.compile(r'cutaneous nerve|medial antebrachial|superficial branch of radial|dorsal branch of ulnar|dorsal digital branches|Palmar branch of|^(cephalic|basilic|median cubital|median antebrachial|great saphenous|small saphenous|external jugular|facial|accessory saphenous) veins?|dorsal venous|dorsal digital veins|saphenous nerve|sural|superficial epigastric|superficial temporal|cluneal|supraclavicular nerve|great auricular',re.I)
SUP=re.compile(r'trapezius|latissimus|deltoid|pectoralis major|external abdominal obl|rectus abdominis|gluteus maximus|tensor fasciae|sartorius|rectus femoris|vastus (lat|med)|gracilis|adductor longus|biceps|semitend|semimembr|gastrocnem|soleus|calcaneal|tibialis anterior|fibularis (long|brev)|extensor digitorum longus|sternocleido|platysma|orbicularis|zygomatic|frontal|occipit|masseter|temporal|depressor|levator labii|levator anguli|nasalis|risorius|mentalis|procerus|corrugator|auricular|serratus anterior|triceps|pronator teres|flexor carpi|palmaris|brachioradialis|extensor carpi|extensor digit|flexor digitorum (superf|brevis)|abductor (digiti|hallucis|pollicis brevis)|flexor pollicis brevis|flexor digiti|scapular spinal|sternohyoid|omohyoid|digastric',re.I)
def cam(n,s):
    e=n['en']
    return {'pele':0,'fascia':2,'arteria':5,'veia':5,'nervo':5,'linfatico':6 if e in('Spleen',) or 'thymus' in e or 'tonsil' in e else 5,'orgao':6,'coracao':6,'encefalo':6,'bolsa':7,'articulacao':7,'osso':8}.get(s) if s!='musculo' and not(s in('arteria','veia','nervo') and CUT.search(e)) else 1 if s!='musculo' else 3 if SUP.search(e) and not re.search('medial head of triceps|deep head|deep part',e,re.I) else 4
N=[n for n in N if not n['en'].startswith('?')]
for n in N:
    if n['en']=='Flexor retinaculum of wrist': n['en']='Flexor retinaculum band of original model'; n.pop('ta2',0); n['la']=None
TA={x['en']:x for x in json.load(open('../raw.glb.json'))}; t=TA['Flexor retinaculum of wrist']
N.append(dict(en='Flexor retinaculum of wrist',s='4',lado='P',mats=['Fascia'],extra='tcl',ta2=t['ta2'],la='Retinaculum musculorum flexorum',pt='x'))
for l in 'DE': N.append(dict(en='Kidney',s='8',lado=l,mats=['rim'],extra='rim'+l,la='Ren',pt='Rim'))
usados=collections.Counter(); TR=json.load(open('tratamentos.json')); GR={'pele':'pele','fascia':'pele','osso':'ossos','musculo':'musculos','arteria':'vasos','veia':'vasos','nervo':'nervos','encefalo':'nervos','orgao':'orgaos','coracao':'orgaos','linfatico':'orgaos','articulacao':'juntas','bolsa':'juntas'}
for n in N:
    n['pt'],n['la']=nome(n['en'],n.get('pt'),n.get('la')); assert n['pt'],n['en']
    n['pt']=n['pt'][0].upper()+n['pt'][1:]; n['sid']=sl(n['en']); s=n['sis']=sis(n); n['cam']=cam(n,s); n['grp']=GR[s]
    no=n['sid']+({'P':'','D':'-d','E':'-e','':''}[n['lado']]); usados[no]+=1; n['no']=no+(f'-{usados[no]}' if usados[no]>1 else '')
    n['cores']=[lin(cor(n,s,m)) for m in n['mats']]
json.dump(N,open('meta.json','w'),ensure_ascii=False)
# peças que só existem no corpo feminino (feminino.txt) ou só no masculino (sexo.json, feito por fem/montar.py)
SX=json.load(open('sexo.json'));FE=[l.rstrip('\n').split('|') for l in open('feminino.txt')];FD={x[0]:x for x in FE}
for no in SX['F']:
    sid=re.sub('-[de]$','',no) if no not in FD else no; x=FD[sid]; par_={'-d':'D','-e':'E'}.get(no[-2:] if no!=sid else '', 'P' if sid in('breast-fat','areola-of-breast','areolar-tubercles','nipple-of-breast','mammary-lobes','lactiferous-ducts','lactiferous-sinuses','suspensory-ligaments-of-breast') else '')
    N.append(dict(en=x[1],pt=x[2],la=x[3],sis=x[4],cam=int(x[5]),sid=sid,no=no,lado=par_,grp=GR[x[4]],extra='hra'))
print(collections.Counter(n['sis'] for n in N),collections.Counter(n['cam'] for n in N)); E={}
TL={m['no']:m['lado'] for m in json.load(open('tratosM.json'))};assert set(TL)==set(TR['pecas']),set(TL)^set(TR['pecas'])
for k,(pt_,_) in TR['pecas'].items(): N.append(dict(en=k.replace('-',' ').capitalize(),pt=pt_,la=None,sis='tratamento',cam=8,sid=k,no=k,lado=TL[k],grp='tratos',extra='tcl'))
for n in N: E.setdefault(n['sid'],n)
print('nervo?',[n['en'] for n in N if n['sis']=='encefalo' and n['lado']=='P'][:90]); print('coracao',[n['en'] for n in N if n['sis']=='coracao']); print('musc prof',[n['en'] for n in N if n['cam']==4]); print('fascia',[n['en'] for n in N if n['sis']=='fascia'])
# ---- banco ----
M=[l.rstrip('\n').split('|') for l in open('musculos.txt')]; D=dict(l.rstrip('\n').split('|') for l in open('descricoes.txt'))
q=lambda s:'NULL' if s is None else str(s).lower() if isinstance(s,bool) else str(s) if isinstance(s,int) else "'"+str(s).replace("'","''")+"'"
o=['-- Gerado por gerar.py. Textos em "rascunho": precisam de revisão de um anatomista.','BEGIN;']
def ins(t,c,rows):
    for i in range(0,len(rows),500): o.append(f"INSERT INTO {t} ({c}) VALUES\n"+",\n".join('('+', '.join(map(q,r))+')' for r in rows[i:i+500])+';')
ins('fonte','id, nome, versao, licenca, url, atribuicao, uso_comercial, compartilha_igual, conferida_em',[
 ('z-anatomy-2026','Z-Anatomy','GitHub 4a317a3 (2026)','CC BY-SA 4.0','https://github.com/Z-Anatomy/Models-of-human-anatomy','Z-Anatomy – The libre 3D atlas of anatomy – CC BY-SA 4.0',True,True,'2026-12-18'),
 ('bodyparts3d-4','BodyParts3D','4.0','CC BY 4.0','https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html','BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International',True,False,'2026-12-18'),
 ('hra-female-1.5','Human Reference Atlas, 3D Reference Organ Set for Female','1.5 (2023)','CC BY 4.0','https://doi.org/10.48539/HBM352.BTSQ.586','Kristen Browne e Heidi Schlehlein, HuBMAP, Human Reference Atlas, CC BY 4.0',True,False,'2026-12-18'),
 ('wikipedia','Wikipedia, via Z-Anatomy',None,'CC BY-SA','https://en.wikipedia.org','Wikipedia contributors – CC BY-SA',True,True,'2026-12-18'),
 ('autoral','Conteúdo próprio do projeto',None,'Próprio',None,'Equipe do projeto',True,False,'2026-12-18')])
ins('sistema','id, nome, ordem',[(a,b,i) for i,(a,b) in enumerate([('pele','Pele'),('fascia','Fáscias e serosas'),('musculo','Músculos'),('arteria','Artérias'),('veia','Veias'),('nervo','Nervos'),('encefalo','Encéfalo e medula'),('coracao','Coração'),('orgao','Órgãos'),('linfatico','Sistema linfático'),('bolsa','Bolsas e bainhas'),('articulacao','Articulações'),('osso','Ossos'),('tratamento','Próteses e aparelhos')])])
ins('camada','id, nome',list(enumerate(['Pele','Vasos e nervos superficiais','Fáscias','Músculos superficiais','Músculos profundos','Vasos e nervos profundos','Órgãos','Articulações','Ossos'])))
pai={}; grupos=[]; chave=lambda m:m[0] if ';' in m[3] else sl(m[3]); solo={m[3]:m for m in M if ';' not in m[3]}
for m in M:
    if ';' in m[3]:
        for p in m[3].split(';'): pai[p]=m[0]
        assert m[0] not in E,m[0]; grupos.append((m[0],'musculo',min(E[sl(p)]['cam'] for p in m[3].split(';')),None,None))
for x in FE:
    if x[1]=='*': grupos.append((x[0],x[4],int(x[5]),None,None))
    elif x[6]: pai[x[1]]=x[6]
ins('estrutura','id, sistema_id, camada_id, pai_id, ta2_id',grupos+[(k,n['sis'],n['cam'],pai.get(n['en']),n.get('ta2')) for k,n in E.items()])
nm=[r for m in M if ';' in m[3] for r in((m[0],'pt',m[1],True),(m[0],'la',m[2],True))]
nm+=[r for x in FE if x[1]=='*' for r in((x[0],'pt',x[2],True),(x[0],'la',x[3],True),(x[0],'en',{'uterus':'Uterus','uterine-tube':'Uterine tube'}[x[0]],True))]
for k,n in E.items():
    m=solo.get(n['en']); nm.append((k,'pt',m[1] if m else n['pt'],True)); la=m[2] if m else n.get('la')
    if la: nm.append((k,'la',la,True))
    nm.append((k,'en',n['en'],True))
SIN={'flexor-retinaculum-of-wrist':'Ligamento transverso do carpo','calcaneal-tendon':'Tendão de Aquiles','sciatic-nerve':'Nervo ciático','femur':'Osso da coxa','oesophagus':'Esôfago','patella':'Rótula','scapula':'Omoplata','anterior-interventricular-artery':'Artéria descendente anterior','common-fibular-nerve':'Nervo peroneal comum','urinary-bladder':'Bexiga','uterus':'Útero','left-atrium':'Coração, câmara esquerda superior','left-ventricle':'Coração, câmara esquerda inferior','right-atrium':'Coração, câmara direita superior','right-ventricle':'Coração, câmara direita inferior','spleen':'Baço'}
PN={(a) for a,b,c,d in nm if b=='pt'}; pts={a:c for a,b,c,d in nm if b=='pt'}
nm+=[(k,'pt',v,False) for k,v in SIN.items() if k in E and pts[k].lower()!=v.lower()]
ins('nome','estrutura_id, idioma, texto, principal',nm)
tx=[];rel=[]
for m in M:
    k=chave(m); nt=[x[1:] for x in m[7].split(';') if x.startswith('~')]; rz=(', '.join(nt)+' ('+m[8]+')' if nt else m[8])
    tx+=[(k,s,'pt',v,'autoral') for s,v in(('origem',m[4]),('insercao',m[5]),('acao',m[6]),('raizes',rz)) if v]
    for x in m[7].split(';'):
        if x and x[0]!='~': a,_,ob=x.partition(':'); rel.append((sl(a),'inerva',k,ob or None))
tx+=[(sl(k),'descricao','pt',v,'autoral') for k,v in D.items()]+[(x[0],'descricao','pt',x[8],'autoral') for x in FE if x[8]]+[(k,'descricao','pt',v[1],'autoral') for k,v in TR['pecas'].items()]
FDI={t:i+1 for i,t in enumerate(['medial-incisor','lateral-incisor','canine','first-premolar','second-premolar','first-molar-tooth','second-molar-tooth'])}
fdi=lambda k:next((f" Número FDI: {(1 if k[0]=='u' else 4)}{n} à direita e {(2 if k[0]=='u' else 3)}{n} à esquerda." for t,n in FDI.items() if k in('upper-'+t,'lower-'+t)),'')
tx=[(a,s,i,v+(fdi(a) if s=='descricao' else ''),f) for a,s,i,v,f in tx]; tem={t[0] for t in tx}
def resumo(t):
    t=re.sub(r'^\s*[A-Z0-9 ,()\'\-/]+\n','',t.strip()); t=re.split(r'\n==',t)[0]; t=re.sub(r'\s*\[\d+\]|\(listen\)','',t); t=' '.join(t.split())
    if len(t)<45 or 'http' in t[:60]: return None
    s='';
    for f in re.split(r'(?<=[.!?]) ',t):
        if len(s)+len(f)>420 and s: break
        s+=(' ' if s else '')+f
    return s[:600]
for k,n in E.items():
    if k in tem or pai.get(n['en']): continue
    w=wiki.get(n['en']) or wiki.get('('+n['en']+')'); r=resumo(w) if w else None
    if r: tx.append((k,'descricao','en',r,'wikipedia'))
ins('texto','estrutura_id, secao, idioma, conteudo, fonte_id',tx)
ins('tipo_relacao','id, direta, inversa',[('inerva','inerva','é inervado por'),('irriga','irriga','é irrigado por'),('ramo_de','é ramo de','dá origem a')])
exec(re.search(r"^RAMO=\[.*?\]$",g,re.M)[0],ns); exec(re.search(r"^IRR=\[.*?\]$",g,re.M)[0],ns)
RA=ns['RAMO']+[('Aortic arch','Ascending aorta'),('Thoracic aorta','Aortic arch'),('Abdominal aorta','Thoracic aorta'),('Brachiocephalic trunk','Aortic arch'),('Left common carotid artery','Aortic arch'),('Left subclavian artery','Aortic arch'),('Right common carotid artery','Brachiocephalic trunk'),('Right subclavian artery','Brachiocephalic trunk'),('Left coronary artery','Ascending aorta'),('Right coronary artery','Ascending aorta'),('Anterior interventricular artery','Left coronary artery'),('Coeliac trunk','Abdominal aorta'),('Superior mesenteric artery','Abdominal aorta'),('Inferior mesenteric artery','Abdominal aorta'),('Left renal artery','Abdominal aorta'),('Right renal artery','Abdominal aorta'),('Splenic artery','Coeliac trunk'),('Common hepatic artery','Coeliac trunk'),('Left gastric artery','Coeliac trunk'),('Common iliac artery','Abdominal aorta'),('External iliac artery','Common iliac artery'),('Internal iliac artery','Common iliac artery'),('Femoral artery','External iliac artery'),('Popliteal artery','Femoral artery'),('Anterior tibial artery','Popliteal artery'),('Posterior tibial artery','Popliteal artery'),('Tibial nerve','Sciatic nerve'),('Common fibular nerve','Sciatic nerve'),('Deep fibular nerve','Common fibular nerve'),('Superficial fibular nerve','Common fibular nerve')]
ids={m[0]:chave(m) for m in M}
for a,b in RA:
    if sl(a) in E and sl(b) in E: rel.append((sl(a),'ramo_de',sl(b),None))
    else: print('ramo fora',a,b)
for a,l in ns['IRR']+[('Splenic artery',['spleen']),('Left renal artery',['kidney']),('Right renal artery',['kidney']),('Femoral artery',['sartorius','vastus-medialis'])]:
    for x in l: rel.append((sl(a),'irriga',ids.get(x,x),None))
ins('relacao','origem_id, tipo_id, destino_id, observacao',list(dict.fromkeys(rel)))
tri=json.load(open('tri.json')) if __import__('os').path.exists('tri.json') else {}
mal=[];vis=set()
for n in N:
    for l in({'P':'DE','D':'D','E':'E','':' '}[n['lado']]):
        l=None if l==' ' else l; v='padrao'; c=2
        while (n['sid'],l,v) in vis: v=f'parte-{c}'; c+=1
        vis.add((n['sid'],l,v)); mal.append((n['sid'],n['grp']+'.glb',n['no'],l,n['lado']=='P' and l=='E',v,tri.get(n['no'],1),'autoral' if n.get('extra')=='tcl' else 'bodyparts3d-4' if n.get('extra') else 'z-anatomy-2026'))
so={**{k:'M' for k in SX['M']},**{k:'F' for k in SX['F']}};triF=json.load(open('triF.json'))
ins('malha','estrutura_id, arquivo, no_glb, lado, espelhada, variante, triangulos, fonte_id, sexo',[(*m[:6],triF.get(m[2],m[6]) if so.get(m[2])=='F' else m[6],('autoral' if m[2]=='urethra-of-female' else 'hra-female-1.5') if so.get(m[2])=='F' else m[7],so.get(m[2])) for m in mal])
ins('tratamento','id, ordem, nome, grupo, texto, lados, vista',[(t['id'],i,t['nome'],t['grupo'],t['texto'],t['lados'],json.dumps({'prof':t['prof'],'dir':t['dir'],**({'amputa':{'M':json.load(open('infoM.json'))['amp'],'F':json.load(open('infoF.json'))['amp']}} if t.get('amputa') else {})})) for i,t in enumerate(TR['tratamentos'])])
for t in TR['tratamentos']:
    for p in('pecas','esconde','vidro','foco'):
        for x in t[p]: assert x in E or x in {g[0] for g in grupos},(t['id'],x)
ins('tratamento_estrutura','tratamento_id, estrutura_id, papel, ordem',[(t['id'],x,{'pecas':'peca'}.get(p,p),i) for t in TR['tratamentos'] for p in('pecas','esconde','vidro','foco') for i,x in enumerate(t[p])])
P=json.load(open('../db/roteiro.json')); ins('roteiro','id, titulo, regiao, aviso',[(P['id'],P['titulo'],P['regiao'],P['aviso'])]); ins('roteiro_passo','roteiro_id, ordem, titulo, explicacao, camera',[(P['id'],i+1,p['t'],p['x'],json.dumps(p['cam'])) for i,p in enumerate(P['passos'])])
ins('passo_acao','roteiro_id, ordem, estrutura_id, acao',[(P['id'],i+1,s,a) for i,p in enumerate(P['passos']) for a in('destacar','abrir','retirar','preservar') for s in p.get(a,[])])
o.append('COMMIT;'); open('02_dados_corpo.sql','w').write('\n\n'.join(o)+'\n')
print(len(N),'malhas únicas',len(mal),'com espelhadas',len(E)+len(grupos),'estruturas',len(tx),'textos, pt',sum(t[2]=='pt' for t in tx),'estruturas com texto',len({t[0] for t in tx}),len(rel),'relações')
