#!/usr/bin/env python3
"""Construit public/catalogue/*.json (menus marque > modèle > année > carburant > moteur > boîte > finition).

Usage : construire.py DOSSIER_SOURCES
Sources officielles (ADEME, Licence Ouverte Etalab) : voitures vendues en France 2005 à 2015, relevé vers 2021, relevé 11/2026.
complement.txt : modèles courants depuis 2014 et finitions, saisis à la main. Chaque moteur doit être confirmé par
l'ADEME ou par une base indépendante, qui sert seulement de contrôle : rien n'en est recopié. Sinon il est écarté.
"""
import csv, glob, io, json, os, re, sys, unicodedata
from collections import Counter, defaultdict
S = sys.argv[1]; ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '../../public/catalogue')

def lire(f):
    b = open(f, 'rb').read()
    for e in ('utf-8-sig', 'cp1252', 'latin1'):
        try: t = b.decode(e); break
        except UnicodeDecodeError: pass
    return list(csv.DictReader(io.StringIO(t), delimiter=';' if t[:2000].count(';') > t[:2000].count(',') else ','))
def sa(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
def cle(s): return re.sub(r'[^a-z0-9]', '', sa(s).lower())
def num(s):
    try: return float(str(s).replace(',', '.'))
    except ValueError: return None

MARQUES = {'MERCEDES-BENZ':'Mercedes-Benz','MERCEDES':'Mercedes-Benz','MERCEDES BENZ':'Mercedes-Benz','MERCEDES AMG':'Mercedes-Benz','B.M.W.':'BMW','BMW':'BMW','BMW I':'BMW',
 'ALFA-ROMEO':'Alfa Romeo','ALFA ROMEO':'Alfa Romeo','CITROEN':'Citroën','VOLKSWAGEN':'Volkswagen','JAGUAR LAND ROVER LIMITED':'Land Rover','LAND ROVER':'Land Rover','LAMBORGHIN':'Lamborghini',
 'ROLLS ROYCE':'Rolls-Royce','ROLLS-ROYCE':'Rolls-Royce','ROLLS ROYC':'Rolls-Royce','M.G.':'MG','MG':'MG','RENAULT TECH':'Renault','LADA-VAZ':'Lada','QUATTRO':'Audi','DS':'DS','MINI':'Mini','ASTON MARTIN':'Aston Martin','SSANGYONG':'Ssangyong','MCLAREN':'McLaren'}
IGNORE = {'DIJEAU CARROSSIER','DANGEL','LTI','LTI VEHICLES','THE LONDON TAXI COMPANY','FORD-CNG-TECHNIK','IVECO','DAIMLER','HOMMELL','PGO','MIA'}
def marque(s):
    s = s.strip().upper()
    if s in IGNORE: return None
    return MARQUES.get(s) or s.title()

# ---- modèles -----------------------------------------------------------------------------------------------
JOLI = {}   # (marque, clé) -> nom affiché
connus = defaultdict(set)
def ajoute(ma, mo):
    mo = re.sub(r'\s+', ' ', mo).strip()
    if not mo or not cle(mo) or re.search(r'TPMR|PLUG-IN|E-TECH (ELEC|PLUG)|^MEGANE SCENIC|^ARKANA E|^MASTER$|HYMER|BURSTNER|CHAUSSON|CAMPER|WESTFALIA', mo, re.I): return
    connus[ma].add(sa(mo).upper()); JOLI.setdefault((ma, cle(mo)), mo)
def joli(s):
    out = []
    for w in s.split(' '):
        out.append(w if re.search(r'\d', w) or len(w) <= 2 or w in ('MCV','SUV','GTC','CLA','CLC','CLK','CLS','GLA','GLB','GLC','GLE','GLK','GLS','SLK','SLC','SLR','SLS','RCZ','RAV4','LBX','EQA','EQB','EQC','EQE','EQS','EQV','MKX') else '-'.join(p.capitalize() for p in w.lower().split('-')))
    return ' '.join(out)
comp = defaultdict(lambda: {'fin': [], 'mot': []}); ordre = []
for l in open(os.path.join(ICI, 'complement.txt'), encoding='utf-8'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': cur = tuple(l[1:].split('|')); ordre.append(cur); ajoute(*cur); continue
    if l[0] == '!':
        a, f = l[1:].split(':', 1); y = a.split('-'); comp[cur]['fin'].append([int(y[0]), int(y[1]), f.split(',')]); continue
    a, c, m, b = l.split(';'); y = a.split('-'); comp[cur]['mot'].append((int(y[0]), int(y[1]), c, m, b))
A15 = lire(glob.glob(S + '/a_aissatou*/data/vehicules.csv')[0]); A14 = lire(glob.glob(S + '/a_sblohier*/data/raw/vehicules.csv')[0])
A21 = lire(glob.glob(S + '/a_OscarLi*/data/raw/ademe-car-labelling.csv')[0]); d26 = json.load(open(S + '/ademe2026.json')); A26 = [dict(zip(d26['cols'], r)) for r in d26['rows']]
EXCLU_MOD = re.compile(r'^(SPRINTER|CRAFTER|BOXER|JUMPER|MASTER|MOVANO|DUCATO|TRANSIT$|MASCOTT|MAXITY|DAILY|CARAVELLE|LT|CLASSE$|SERIE$)')
for r, a, b in [(r, r['lib_mrq'], r['lib_mod_doss']) for r in A14] + [(r, r['lib_mrq_doss'], r['lib_mod_doss']) for r in A15] + [(r, r['Marque'], r['Libellé modèle']) for r in A21]:
    ma = marque(a)
    if ma and ma not in ('BMW', 'Mercedes-Benz', 'DS') and not EXCLU_MOD.match(b.strip()): ajoute(ma, joli(b.strip().upper()))
VDB = [r for r in csv.DictReader(open(S + '/v/dist/vehicles.csv')) if r['kind'] in ('car', 'van')]
vdb = defaultdict(list)
for r in VDB:
    ma = {'MINI':'Mini','SEAT':'Seat','Škoda':'Skoda','SsangYong':'Ssangyong','Mercedes-AMG':'Mercedes-Benz'}.get(r['make_name'], r['make_name'])
    vdb[ma].append(r)
GARDE = "Abarth|Alfa Romeo|Alpine|Aston Martin|Audi|Bentley|BMW|BYD|Chevrolet|Chrysler|Citroën|Cupra|Dacia|Daewoo|Daihatsu|Dodge|DS|Ferrari|Fiat|Ford|GMC|Honda|Hummer|Hyundai|Infiniti|Isuzu|Jaguar|Jeep|Kia|Lada|Lamborghini|Lancia|Land Rover|Lexus|Lotus|Maserati|Mazda|McLaren|Mercedes-Benz|Mini|Mitsubishi|Nissan|Opel|Peugeot|Polestar|Porsche|Renault|Rolls-Royce|Rover|Saab|Seat|Skoda|Smart|Ssangyong|Subaru|Suzuki|Tesla|Toyota|Volkswagen|Volvo|MG|Aiways|Cadillac|Leapmotor|Xpeng|Lynk & Co|Maybach".split('|')
for ma in GARDE:
    for r in vdb[ma]:
        pays = r['countries'].split('|'); pop = int(r['mass_popularity_decile'] or 10)
        if ma in ('BMW', 'Mercedes-Benz'): continue
        # véhicules courants en Europe de l'Ouest, hors carrossiers de camping-cars et doublons
        if pop <= 4 and len({'nl','de','es','ch','lu','gb'} & set(pays)) >= 4 and cle(r['model_name']) not in {cle(x) for x in connus[ma]}:
            if r['kind'] == 'van' and pop > 2: continue
            ajoute(ma, r['model_name'])

PRE = re.compile(r'^(TOYOTA|NOUVELLE|NOUVEAU|NOUVEL|NVELLE|NLLE|NEW|LA|LE)\s+')
ALIAS = {('Renault','GRAND SCENIC'):'Scenic',('Renault','MEGANE SCENIC'):'Scenic',('Volkswagen','NOUVELLE COCCINELLE'):'Coccinelle',('Hyundai','I 10'):'i10',('Hyundai','I 20'):'i20',('Hyundai','I 30'):'i30',('Hyundai','I 40'):'i40',('Hyundai','IX 20'):'ix20',('Hyundai','IX 35'):'ix35',
 ('Citroën','GRAND C4 PICASSO'):'C4 Picasso',('Citroën','GD C4 PICASSO'):'C4 Picasso',('Kia',"CEE'D"):'Ceed',('Kia','CEE D'):'Ceed',("Kia","PRO CEE'D"):'Proceed',('Citroën','C4 SPACETOURER'):'C4 SpaceTourer',('Citroën','DS 3'):'DS3',('Citroën','DS 4'):'DS4',('Citroën','DS 5'):'DS5',('Toyota','RAV 4'):'RAV4',('Volkswagen','UP'):'up!',('Dacia','LOGAN BREAK'):'Logan MCV'}
def bmw(d):
    d = d.strip().upper()
    m = re.match(r'(X[1-7]|Z[348]|I[348X]\b|IX\d?|M[2-8]\b)', d)
    if m: return m[1] if m[1][0] != 'I' else 'i' + m[1][1:]
    m = re.match(r'M?([1-8])\d\d', d)
    if m:
        if m[1] == '2' and re.search(r'TOURER', d): return 'Série 2 Gran Tourer' if 'GRAN TOURER' in d else 'Série 2 Active Tourer'
        return 'Série ' + m[1]
    return None
def merc(d):
    d = PRE.sub('', re.sub(r'^(MERCEDES[- ]?(BENZ|AMG)?|CLASSE|AMG)\s+', '', PRE.sub('', d.strip().upper())))
    m = re.match(r'(EQ[ABCESV]|CLA|CLC|CLK|CLS|CL|GLA|GLB|GLC|GLE|GLK|GLS|GL|ML|SLK|SLC|SLS|SLR|SL|VIANO|VITO|CITAN|A|B|C|E|G|R|S|V)[ -]*(?=\d|CLASSE|COMPACT|LONG|EXTRA|$)', d)
    if not m: return None
    x = m[1]
    return 'Classe ' + x if len(x) == 1 else x.capitalize() if len(x) > 3 else x
def modele(ma, d):
    d = re.sub(r'\s+', ' ', sa(d).upper()).strip(' "')
    if ma == 'BMW': return bmw(d)
    if ma == 'Mercedes-Benz': return merc(d)
    if ma == 'DS':
        m = re.match(r'(?:DS ?)?([3-9])\b( CROSSBACK)?', d); return f"DS {m[1]}{' Crossback' if m[2] else ''}" if m else None
    d2 = d
    while PRE.match(d2): d2 = PRE.sub('', d2)
    d2 = re.sub(r'^E-(?=[A-Z0-9])', '', d2) if ma in ('Peugeot','Opel') else d2
    for (m2, k), v in ALIAS.items():
        if m2 == ma and re.match(re.escape(k) + r'(?![A-Z0-9])', d2): return v
    best = None
    for k in connus[ma]:
        if len(k) > len(best or '') and re.match(re.escape(k) + r'(?![A-Z0-9])', d2): best = k
    if best: return JOLI[(ma, cle(best))]
    return None

# ---- moteurs -----------------------------------------------------------------------------------------------
TECH = ['BlueHDi','e-HDi','HDi','PureTech','THP','VTi','Blue dCi','dCi','DIG-T','IG-T','TCe','SCe','TDCi','EcoBoost','EcoBlue','Duratec','TFSI','TSI','FSI','TDI','SDI','MPI','CDTI','CDTi','BiTurbo','Twinport','Multijet','MultiAir','TwinAir','JTDm','JTDM','JTD','T-Jet','TBi','TPI','D-4D','D-CAT','VVT-i','Valvematic','i-VTEC','i-DTEC','i-CTDi','CRDi','T-GDi','GDi','MIVEC','DI-D','DDiS','Dualjet','Boosterjet','Skyactiv-G','Skyactiv-D','MZR','MZR-CD','Flexifuel','CDI','BlueTEC','Kompressor','CGI','ECO-G','Bioflex','BioPower','TiD','TTiD','CVVT','Drive-e','Hybrid4']
TK = sorted(TECH, key=len, reverse=True)
def tech(d):
    n = sa(d)
    for t in TK:
        p = re.escape(t).replace('\\-', '[- ]?')
        if re.search(r'(?<![A-Za-z])' + p + r'(?![A-Za-z])', n, re.I): return t.replace('CDTi','CDTI').replace('JTDM','JTDm')
    if re.search(r'\b(16V|16S|16 V)\b', n, re.I): return '16V'
    return ''
def cyl(d):
    m = re.search(r'(?<![\d.,(])([0-7][.,]\d)(?:\d)?\s?(?:L\b|l\b|(?=[ iITtDdSsHhVMFCB]))', d + ' ')
    if m: return m[1].replace(',', '.')
    m = re.search(r'\b(1[0-9]|2[0-9]|30)(00|50)\b(?=\s*(?:$|\(|[A-Z]))', d)  # Ford : « FIESTA 5P 1600 TDCi »
    if m: return m[1][0] + '.' + (m[1][1] if m[2] == '00' else m[1][1])
    return None
def ch(d, kw):
    m = re.search(r'\((\d{2,3})(?:[.,]\d)?\s?ch', d, re.I) or re.search(r'\b(\d{2,3})\s?ch\b', d, re.I)
    if m: return int(m[1])
    return round(kw * 1.35962) if kw else None
CARB = {'GO':'D','ES':'E','ES/GP':'G','GP/ES':'G','FE':'S','EL':'L','EH':'H','EE':'R','GL':'R','GH':'H','GAZOLE':'D','ESSENCE':'E','ESS+G.P.L.':'G','SUPERETHANOL':'S','ELECTRIC':'L','ELEC+ESSENC HR':'R','ELEC+GAZOLE HR':'R','ESS+ELEC HNR':'H','GAZ+ELEC HNR':'H'}
rows = []  # marque, modele, an, carb, cyl, tech, ch, boite, cv, nom
perdu = Counter()
def ajout(ma, d, d2, an, c, cc, kw, bte, cv):
    if not ma: return
    if EXCLU_MOD.match(PRE.sub('', d.strip().upper())): return
    mo = (modele(ma, d2) if d2 else None) or modele(ma, d)
    if not mo: perdu[(ma, d[:40])] += 1; return
    C = CARB.get(c)
    if not C: return
    if C == 'H' and c == 'GH' and not re.search('hyb', d, re.I): C = 'D'
    T = tech(d)
    if (C == 'D' and re.match(r'(TFSI|TSI|FSI|TCe|THP|VTi|16V|Twinport|VVT-i|MPI|EcoBoost|PureTech)$', T)) or (C == 'E' and re.match(r'(.*dCi|.*HDi|TDI|TDCi|CDTI|CDI|JTDm?|D-4D|CRDi)$', T)): return  # carburant incohérent dans la source
    cc = cc or cyl(d); p = ch(d, kw); nom = ''
    if ma == 'BMW':
        m = re.match(r'\s*((?:X\d|Z\d|i\d|M)?\s?(?:[sx]Drive\s?)?M?\d{2,3}[a-zA-Z]{0,2}(?:Li)?|[MXZi]\d\w*)', re.sub(r'^X\d\s+(?=[sx]Drive)', '', d)); nom = m[1].strip() if m else ''
        T = ''
    if ma == 'Mercedes-Benz':
        m = re.search(r'\b(\d{2,3})\s?((?:CDI|BLUETEC|KOMPRESSOR|CGI|NGT|HYBRID|TURBO|d|de|e|h)\b)?', re.sub(r'^\D+', '', d), re.I)
        nom = (m[1] + (' ' + m[2] if m[2] else '')) if m else ''; T = ''
    b = 'M' if bte[:1] == 'M' else 'A'
    rows.append([ma, mo, an, C, cc, T, p, b, cv, nom, bool(re.search(r'\+\d+\s?Kw', d) and not re.search(r'\+0Kw', d))])
for y in range(2005, 2016):
    for r in lire(f'{S}/a_jbquem_Projet-CO2/data_co2_{y}.csv'):
        ajout(marque(r['lib_mrq_utac']), r['lib_mod'], None, y, r['cod_cbr'].strip(), None, num(r['puiss_max']), r['typ_boite_nb_rapp'].strip(), num(r['puiss_admin_98']))
def recent(A, ans, cles):
    for r in A:
        g = lambda k: r.get(cles.get(k, k)) if r.get(cles.get(k, k)) is not None else ''
        d = str(g('desc')); 
        try: d = d.encode('latin1').decode('utf-8')
        except (UnicodeDecodeError, UnicodeEncodeError): pass
        ma = marque(r['Marque']); c = r[cles['en']]; cc = num(g('cc')) or 0; kw = num(g('kw'))
        # micro-hybridation Renault, Dacia (+0Kw) : c'est un moteur essence ou diesel classique
        if c.endswith('HNR') and '+0Kw' in d: c = 'ESSENCE' if c.startswith('ESS') else 'GAZOLE'
        doux = c.endswith('HNR') and (c.startswith('GAZ') or ma == 'BMW' or re.search(r'mhev|mild|48V|BSG', d, re.I))
        if doux: c = 'ESSENCE' if c.startswith('ESS') else 'GAZOLE'
        for an in ans: ajout(ma, d, str(r[cles['mod']]), an, c, f'{round(cc/100)/10:.1f}' if cc > 500 else None, kw, 'M' if 'MECA' in str(g('bte')) else 'A', num(g('cv')))
recent(A21, (2020, 2021, 2022), {'desc':'Description Commerciale','en':'Energie','mod':'Libellé modèle','cc':'Cylindrée','kw':'Puissance maximale','bte':'Type de boite','cv':'Puissance fiscale'})
# Le relevé 2026 n'a pas la boîte : il sert seulement à confirmer et à prolonger les années.
vus26 = set()
for r in A26:
    ma = marque(r['Marque']); d = str(r['Description_Commerciale']); mo = modele(ma, str(r['Modèle'])) or modele(ma, d)
    if mo and num(r['Puissance_maximale']): vus26.add((ma, mo, ch(d, num(r['Puissance_maximale']))))

# Techno évidente d'après la marque quand la description ne la donne pas (relevé 2021)
def devine(ma, an, C, cc, p):
    if an < 2019: return ''
    if ma in ('Peugeot','Citroën','DS'): return {'D':'BlueHDi','E':'PureTech' if cc in ('1.2','1.6') else ''}.get(C, '')
    if ma in ('Renault','Dacia'): return 'Blue dCi' if C == 'D' else 'ECO-G' if C == 'G' and ma == 'Dacia' else ('SCe' if (p or 0) <= 80 else 'TCe') if C in 'EG' else 'E-Tech' if C in 'HR' else ''
    return ''
for r in rows:
    if not r[5] and not r[9]: r[5] = devine(r[0], r[2], r[3], r[4], r[6])
# Cylindrée manquante : reprise d'un moteur identique (groupe, techno, puissance) quand la réponse est unique.
GR = {'Peugeot':'PSA','Citroën':'PSA','DS':'PSA','Renault':'RN','Dacia':'RN','Nissan':'RN','Volkswagen':'VAG','Audi':'VAG','Seat':'VAG','Skoda':'VAG','Fiat':'FCA','Alfa Romeo':'FCA','Lancia':'FCA','Jeep':'FCA','Opel':'GM','Chevrolet':'GM','Kia':'HK','Hyundai':'HK'}
ref = defaultdict(Counter)
for r in rows:
    if r[4] and r[6]: ref[(GR.get(r[0], r[0]), r[3], r[5], r[6])][r[4]] += 1
for k, v in comp.items():
    for y1, y2, C, m, b in v['mot']:
        x = re.match(r'(\d\.\d) (.*) (\d+)$', m)
        if x: ref[(GR.get(k[0], k[0]), C, tech(x[2]) or x[2], int(x[3]))][x[1]] += 5
manque = combl = 0
for r in rows:
    if not r[4] and r[3] != 'L':
        manque += 1; tot = Counter()
        for dp in (0, 1, -1, 2, -2, 3, -3):
            tot += ref.get((GR.get(r[0], r[0]), r[3], r[5], (r[6] or 0) + dp), Counter())
        if tot and tot.most_common(1)[0][1] >= .9 * sum(tot.values()): r[4] = tot.most_common(1)[0][0]; combl += 1

# ---- regroupement ------------------------------------------------------------------------------------------
cat = defaultdict(lambda: defaultdict(dict))
def nom(r):
    if r[9]: return r[9]
    s = ' '.join(x for x in (r[4], r[5]) if x)
    return s
g = defaultdict(lambda: {'an': set(), 'b': set(), 'cv': Counter(), 'src': 'a'})
for r in rows:
    p = None if r[10] else r[6]
    n = nom(r)
    if r[3] in 'HR' and r[5] not in ('E-Tech',) and 'hyb' not in n.lower() and not r[9]: n = (n + ' hybride').strip()
    e = g[(r[0], r[1], r[3], n, p, r[4])]
    e['an'].add(r[2]); e['b'].add(r[7]); 
    if r[8]: e['cv'][int(r[8])] += 1
# puissances quasi identiques (ch de la description contre kW arrondis) : on fusionne
idx = defaultdict(list)
for k in g: idx[(k[0], k[1], k[2], k[3], k[5])].append(k)
for ks in idx.values():
    ks = sorted([k for k in ks if k[4]], key=lambda k: (-sum(g[k]['cv'].values()), k[4]))
    pris = []
    for k in ks:
        t = next((q for q in pris if abs(q[4] - k[4]) <= 2), None)
        if t:
            for f in ('an', 'b'): g[t][f] |= g[k][f]
            g[t]['cv'] += g[k]['cv']; del g[k]
        else: pris.append(k)
def decoupe(ma, n):
    x = re.match(r'(\d\.\d)?\s*(.*)$', n); return x[1], x[2].strip()
def fusionne():
    fam = defaultdict(list)
    for k in g: fam[k[:3]].append(k)
    for ks in fam.values():
        for k in sorted(ks, key=lambda k: (len(k[3]), k[4] or 0)):
            c1, t1 = decoupe(k[0], k[3])
            for q in ks:
                if q == k or q not in g or k not in g or not k[4] or not q[4] or abs(q[4] - k[4]) > 2: continue
                c2, t2 = decoupe(q[0], q[3])
                if k[0] == 'Mercedes-Benz':
                    pareil = t1.split(' ')[0] == t2.split(' ')[0] and (len(t1) < len(t2) or (not c1 and c2))
                    if t1.split(' ')[0] != t2.split(' ')[0]: continue
                else: pareil = False
                moins = (not c1 or c1 == c2 or not c2) and (not t1 or t1.lower() == t2.lower()) and (bool(c1) + bool(t1) < bool(c2) + bool(t2))
                proches = c1 and c1 == c2 and min(g[k]['an']) <= max(g[q]['an']) + 2 and max(g[k]['an']) >= min(g[q]['an']) - 2
                if (moins or pareil) and (proches or min(g[k]['an']) >= min(g[q]['an']) - 1 and max(g[k]['an']) <= max(g[q]['an']) + 1):
                    for x in ('an', 'b'): g[q][x] |= g[k][x]
                    g[q]['cv'] += g[k]['cv']; del g[k]; break
        # même techno et même puissance, autre cylindrée, presque jamais vue : erreur de saisie de la source
        r = [k for k in ks if k in g and g[k]['src'] == 'a' and k[4]]
        for k in r:
            for q in r:
                if k != q and k in g and q in g and k[4] == q[4] and decoupe('', k[3])[1] == decoupe('', q[3])[1] != '' and k[5] != q[5] and sum(g[k]['cv'].values()) * 8 < sum(g[q]['cv'].values()): del g[k]
fusionne()
# contrôle du complément par une base indépendante
CTRL = list(csv.DictReader(open(S + '/../auto/g/data/csv/engines.csv')))
FC = {'Gasoline':'E','Diesel':'D','Electric':'L','Mild Hybrid Diesel':'D','Hybrid Diesel':'H'}
ctrl = defaultdict(list)
for r in CTRL:
    ma = {'MINI':'Mini','SEAT':'Seat','Mercedes-Benz':'Mercedes-Benz','Škoda':'Skoda'}.get(r['make'], r['make'].title() if r['make'].isupper() and len(r['make']) > 3 else r['make'])
    ctrl[GR.get(ma, ma) if ma in ('Peugeot','Citroën','DS') else ma].append((cle(r['model'] + ' ' + r['generation']), int(r['gen_year_start']), int(r['gen_year_end'] or 2026), round((num(r['displacement_cc']) or 0) / 100) / 10, num(r['power_hp']), cle(r['engine_label'])))
MOTCTRL = {'Classe A':'a(class|klasse)','Classe B':'b(class|klasse)','Classe C':'c(class|klasse)','CLA':'cla','Mini Hatch':'hatch|convertible','Mini Countryman':'countryman','Série 1':'1series','Série 2 Active Tourer':'2series','Série 3':'3series','Logan MCV':'logan','C4 SpaceTourer':'c4','C4 Picasso':'c4','Megane E-Tech':'megane',
 'Crossland X':'crossland','Grandland X':'grandland','DS 7 Crossback':'ds7','DS 3 Crossback':'ds3','Corolla':'corolla','up!':'up','Ceed':'ceed'}
rejet, okc = [], Counter()
for (ma, mo) in ordre:
    for y1, y2, C, m, b in comp[(ma, mo)]['mot']:
        x = re.match(r'(?:(\d\.\d) )?(.*?) ?(\d+)$', m.replace(' GPL', '')); cc, t, p = x[1], x[2], int(x[3])
        jumeau = ('Citroën', mo.replace(' ', '')) if ma == 'DS' else None
        sansch = [k for k in g if k[0] == ma and k[1] == mo and k[2] == C and not k[4] and k[5] == cc] if C in 'HR' else []
        proche = [k for k in g if (k[:2] == (ma, mo) or k[:2] == jumeau) and k[4] and abs(k[4] - p) <= 3 and (not cc or not k[5] or k[5] == cc) and (k[2] == C or {k[2], C} <= {'E','H'}) and any(y1 - 1 <= a <= y2 + 1 for a in g[k]['an'])]
        if sansch: proche = proche or sansch
        if proche: okc['ademe'] += 1; ok = True
        elif (ma, mo, p) in vus26 or (ma, mo, p + 1) in vus26: okc['ademe'] += 1; ok = True
        else:
            km = MOTCTRL.get(mo, cle(mo)); ok = False
            for n, a1, a2, c2, p2, lab in ctrl[GR.get(ma, ma) if ma in ('Peugeot','Citroën','DS') else ma]:
                if re.search(km, n) and a1 <= y2 and a2 >= y1 and (not cc or not c2 or abs(c2 - float(cc)) < .11) and ((p2 and abs(p2 - p) <= 5) or re.search(rf'(?<!\d){p}(?!\d)', lab)): ok = True; break
            if ok: okc['controle'] += 1
        if not ok: rejet.append((ma, mo, m, y1, y2)); continue
        for k in proche:
            if k[:2] == (ma, mo) and k[2] == C and (k[3].lower().endswith(t.lower()) or not k[5] or len(k[3]) <= 4 or k[3] == cc):
                g[k]['fus'] = 1
        n = (f'{cc} {t}' if cc else t).strip()
        e = g[(ma, mo, C, n, p, cc)]; e['an'] |= set(range(y1, y2 + 1)); e['b'] |= set(b); e['src'] = 'c'
        for k in proche:
            if k != (ma, mo, C, n, p, cc) and k in g and k[2] == C and g[k].get('fus') and g[k]['src'] == 'a':
                e['an'] |= {a for a in g[k]['an']}; e['b'] |= g[k]['b']; e['cv'] += g[k]['cv']; del g[k]
fusionne()
okm = defaultdict(lambda: defaultdict(list))
for (ma, mo, C, n, p, cc), e in g.items():
    if not n and not p: continue
    if not p and C in 'HR' and any(q[:3] == (ma, mo, C) and q[4] and q[5] == cc for q in g): continue
    if ma in ('Renault',) and mo == 'Clio' and p == 254: n = 'V6'
    if re.match(r'\d+i$', n) and C == 'D' and ma == 'BMW': continue
    double = C == 'H' and re.search('mHEV|eTSI|BSG', n)
    ans = sorted(e['an'])
    if (ma, mo, p) in vus26 and max(ans) >= 2020: ans.append(2026)
    if re.match(r'\d\.\d ([sx]Drive)?\d', n): n = n[4:] + ' ' + n[:3]  # « 180 d 1.5 », comme on le dit chez Mercedes et BMW
    # un trou entre deux relevés (2015 puis 2020) veut dire « toujours vendu entre les deux »
    okm[ma][mo].append([min(ans), max(ans), C, n or 'Moteur', p, ''.join(sorted(e['b'], reverse=True)), e['cv'].most_common(1)[0][0] if e['cv'] else None])
    if double: okm[ma][mo].append([*okm[ma][mo][-1][:2], 'E', *okm[ma][mo][-1][3:]])
os.makedirs(SORTIE, exist_ok=True)
for f in glob.glob(SORTIE + '/*.json'): os.remove(f)
index, nm, nmo = [], 0, 0
for ma in sorted(set(GARDE) | {m for m in okm if m in GARDE}, key=lambda s: sa(s).lower()):
    noms = {}
    for k in connus[ma]: noms[cle(k)] = JOLI[(ma, cle(k))]
    for mo in okm[ma]: noms[cle(mo)] = mo
    mods = {}
    for mo in sorted(noms.values(), key=lambda s: sa(s).lower()):
        ms = sorted(okm[ma].get(mo, []), key=lambda r: (r[2], r[3], r[4] or 0, r[0]))
        mods[mo] = {'m': ms, **({'f': comp[(ma, mo)]['fin']} if (ma, mo) in comp else {})}
        nm += len(ms); nmo += 1
    if ma == 'BMW':
        for r in vdb[ma]:
            pass
    if not mods: continue
    s = re.sub(r'[^a-z0-9]+', '-', sa(ma).lower()).strip('-')
    json.dump(mods, open(f'{SORTIE}/{s}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    index.append([ma, s])
json.dump(index, open(SORTIE + '/index.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('marques', len(index), 'modèles', nmo, 'moteurs', nm, '| cylindrées manquantes', manque, 'retrouvées', combl)
print('complément confirmé', dict(okc), 'écarté', len(rejet)); [print('  écarté', *r) for r in rejet]
print('non reconnus', sum(perdu.values()), perdu.most_common(60))
