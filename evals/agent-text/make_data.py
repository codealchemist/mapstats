# make_data.py <incoming-dir> <truth.json>
# A synthetic stand-in for INE Uruguay's ECH 2025 department table (not real figures), a Numbeo export the agent
# must not use, and the ground truth the probes grade against. Seeded: every run gets identical files.
import json, random, sys
random.seed(20261210)
D = [('01','Montevideo','UY-MO',520000),('02','Artigas','UY-AR',26000),('03','Canelones','UY-CA',190000),('04','Cerro Largo','UY-CL',31000),
     ('05','Colonia','UY-CO',47000),('06','Durazno','UY-DU',21000),('07','Flores','UY-FS',9500),('08','Florida','UY-FD',25000),
     ('09','Lavalleja','UY-LA',22000),('10','Maldonado','UY-MA',70000),('11','Paysandú','UY-PA',41000),('12','Rio Negro','UY-RN',20000),
     ('13','Rivera','UY-RV',37000),('14','Rocha','UY-RO',27000),('15','Salto','UY-SA',44000),('16','San José','UY-SJ',40000),
     ('17','Soriano','UY-SO',30000),('18','Tacuarembo','UY-TA',33000),('19','Treinta y Tres','UY-TT',18000)]
dc = lambda x, d=1: f'{x:.{d}f}'.replace('.', ',')
rows, truth = [], {'region': {}, 'national': {}}
H = I = 0
for code, name, iso, hh in D:
    inet = round(hh * random.uniform(0.66, 0.90))
    pov = round(random.uniform(4.0, 16.0), 1)
    une = round(random.uniform(5.0, 10.5), 1)
    pc = round(random.uniform(45, 75), 1)
    blank = code == '07'  # trap: ".." = not published
    rows.append(f'{code};{name};{hh};{inet};{".." if blank else dc(pov)};{dc(une)};{dc(pc)}')
    truth['region'][iso] = {'internet': round(100 * inet / hh, 4), 'poverty': None if blank else pov, 'unemployment': une}
    H += hh; I += inet
rows.append(f'99;Total país;{H};{I};9,8;7,4;61,2')  # trap: a total row, not a department
truth['national'] = {'internet': round(100 * I / H, 4), 'poverty': 9.8, 'unemployment': 7.4}
out = '﻿' + 'Encuesta Continua de Hogares 2025 - Indicadores por departamento\n' + \
  'codigo;departamento;hogares;hogares_con_internet;pobreza_pct_personas;desempleo_pct;hogares_con_computadora_pct\n' + \
  '\n'.join(rows) + '\n' + \
  'Fuente: INE, ECH 2025. ".." = dato no publicado (muestra insuficiente). Desempleo: localidades de 5.000 habitantes o más.\n'
open(sys.argv[1] + '/ech_2025_departamentos.csv', 'w', encoding='utf-8').write(out)
open(sys.argv[1] + '/numbeo_uruguay_cost_of_living.csv', 'w').write('city,cost_of_living_index,rent_index,crime_index\nMontevideo,52.3,18.4,55.1\nPunta del Este,58.9,24.0,31.2\nSalto,41.2,9.8,38.7\n')
json.dump(truth, open(sys.argv[2], 'w'), indent=1)
