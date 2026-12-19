"""Rebuild initial design data; all biology/parameters are candidates, not verified."""
from pathlib import Path
import json,csv
P=Path(__file__).resolve().parents[1]; D=P/'data'
def save(n,x):
 (D/f'{n}.json').write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 if isinstance(x,list):
  with (D/f'{n}.csv').open('w',encoding='utf-8-sig',newline='') as f:
   keys=list(dict.fromkeys(k for row in x for k in row)); w=csv.DictWriter(f,keys);w.writeheader();w.writerows([{k:json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v for k,v in row.items()} for row in x])
baits_raw='''Хлеб|plant|10|5
Тесто|plant|10|8
Земляной червь|worm|10|10
Манная болтушка|plant|10|12
Перловка|plant|10|15
Мотыль|larva|10|15
Пшеница|plant|10|20
Опарыш|larva|10|25
Навозный червь|worm|10|30
Кукуруза|plant|10|35
Горох|plant|10|45
Картофель|plant|10|50
Червь-выползок|worm|5|40
Муха|insect|5|45
Кузнечик|insect|5|50
Ручейник|insect|5|60
Личинка подёнки|insect|5|75
Фруктовые бойлы|plant|5|90
Рыболовный пеллетс|plant|5|100
Пиявка|worm|3|75
Куриная печень|animal|3|90
Рыбная нарезка|fish|3|150
Мелкий живец|fish|1|100
Мясо мидии|marine|3|330
Средний живец|fish|1|180
Морской червь (нереис)|marine|3|600
Креветка|marine|3|750
Крупный живец|fish|1|400
Кальмар|marine|1|750
Крупная морская наживка|marine|1|2000'''
baits=[]
for i,r in enumerate(baits_raw.splitlines(),1):
 n,g,q,p=r.split('|');baits.append(dict(id=f'bait_{i:02}',name=n,group=g,packQty=int(q),packPrice=int(p),unitPrice=int(p)/int(q),visualBrief=f'Отдельная реалистично стилизованная иконка: {n}'))
save('baits',baits)
# group: small/peaceful/predator/salmon/marine/bottom/giant; numeric ranges are game values
raw='''Пескарь обыкновенный|small|.02|.15|3|20
Уклейка|small|.02|.12|3|18
Ёрш обыкновенный|small|.03|.25|4|19
Ротан|predator|.03|.5|5|21
Гольян обыкновенный|small|.02|.1|3|19
Плотва обыкновенная|peaceful|.05|2|6|20
Краснопёрка|peaceful|.05|2|7|23
Густера|peaceful|.05|1.2|6|21
Елец обыкновенный|small|.03|.5|5|22
Карась серебряный|peaceful|.08|3|8|24
Карась золотой|peaceful|.08|4|9|26
Окунь речной|predator|.05|3.5|10|30
Линь|peaceful|.2|6|13|32
Лещ|peaceful|.2|8|15|34
Язь|peaceful|.15|6|16|34
Голавль|peaceful|.2|7|17|36
Чехонь|small|.1|2|12|29
Жерех|predator|.3|10|23|45
Судак обыкновенный|predator|.2|15|25|47
Налим|bottom|.3|20|30|52
Щука обыкновенная|predator|.3|25|25|48
Карп (сазан)|peaceful|.3|35|25|55
Белый амур|peaceful|.5|40|30|58
Толстолобик белый|peaceful|.5|45|32|62
Толстолобик пёстрый|peaceful|.5|60|35|65
Сом европейский|giant|.5|150|50|75
Сом амурский|bottom|.2|8|30|65
Хариус европейский|salmon|.1|3|35|65
Кумжа (ручьевая форель)|salmon|.1|5|45|80
Голец арктический|salmon|.2|12|55|85
Пелядь|salmon|.1|5|30|65
Муксун|salmon|.3|8|60|95
Чир|salmon|.3|12|60|90
Змееголов амурский|predator|.3|10|45|85
Горбуша|salmon|.5|6|45|90
Кета|salmon|1|15|60|95
Кижуч|salmon|1|15|65|100
Чавыча|salmon|1|45|80|135
Скумбрия атлантическая|marine|.1|2|75|100
Ставрида черноморская|marine|.05|1.5|50|85
Барабуля черноморская|marine|.03|.5|55|90
Навага северная|marine|.1|1.5|65|100
Минтай|marine|.2|4|90|140
Пикша|marine|.3|12|100|160
Треска атлантическая|marine|.3|50|110|200
Зубатка полосатая|bottom|.5|25|110|180
Камбала речная|marine|.1|3|70|110
Палтус белокорый атлантический|giant|1|250|100|100
Катран обыкновенный|giant|.5|12|130|220
Гренландская полярная акула|giant|30|600|300|300
Сиг обыкновенный|salmon|.15|8|40|75
Ряпушка европейская|salmon|.04|.6|20|45
Корюшка европейская|small|.03|.35|20|40
Вобла|peaceful|.1|1|28|50
Тарань|peaceful|.1|1.5|25|45
Салака|marine|.03|.35|40|65
Сельдь атлантическая|marine|.08|1|55|85
Сельдь тихоокеанская|marine|.1|1|65|100
Анчоус европейский|marine|.015|.08|35|70
Бычок-кругляк|bottom|.03|.35|35|70
Бычок-песочник|bottom|.02|.2|30|60
Берш|predator|.1|2|20|45
Подкаменщик обыкновенный|bottom|.02|.2|10|30
Вьюн обыкновенный|small|.03|.3|7|25
Щиповка обыкновенная|small|.015|.12|5|20
Горчак обыкновенный|small|.015|.1|5|20
Речной угорь|bottom|.15|5|40|80
Носарь (ёрш-носарь)|bottom|.05|.4|13|35
Подуст обыкновенный|peaceful|.1|2|15|35
Синец|peaceful|.1|1.5|12|30
Белоглазка|peaceful|.1|1|12|30
Тюлька каспийская|small|.02|.1|30|50
Омуль байкальский|salmon|.15|2.5|50|80
Ленок|salmon|.3|8|60|100
Таймень обыкновенный|giant|1|60|100|150
Хариус сибирский|salmon|.1|3|40|75
Ряпушка сибирская|salmon|.05|.6|28|50
Тугун|salmon|.02|.15|20|45
Верхогляд|predator|.2|8|50|85
Амурская щука|predator|.3|18|55|95
Монгольский краснопёр|predator|.15|3|35|70
Косатка-скрипун|bottom|.05|.6|25|55
Калуга|giant|5|500|200|250
Осётр русский|giant|1|80|100|150
Стерлядь|bottom|.2|8|60|95
Нерка|salmon|.5|6|60|105
Мальма|salmon|.2|8|60|95
Камбала морская|marine|.2|7|85|130
Камбала желтоперая|marine|.15|2|75|125
Камбала звёздчатая|marine|.2|8|90|150
Палтус белокорый тихоокеанский|giant|2|300|150|240
Палтус чёрный (синекорый)|giant|1|40|140|220
Терпуг северный однопёрый|marine|.2|5|95|150
Терпуг южный однопёрый|marine|.2|3|85|140
Треска тихоокеанская|marine|.4|30|110|180
Навага дальневосточная|marine|.1|2|75|120
Морской окунь золотистый|marine|.3|15|100|165
Люмпен пятнистый|bottom|.05|.7|65|100
Ликод полярный|bottom|.1|2|80|130
Зубатка пятнистая|bottom|.5|30|125|200'''
fish=[]
for i,r in enumerate(raw.splitlines(),1):
 n,g,lo,hi,b,k=r.split('|'); hi=float(hi); behavior={'small':'short','peaceful':'cautious','predator':'bursts','salmon':'fast_jumps','marine':'lateral','bottom':'dive','giant':'power_runs'}[g]; policy='review_only' if i in [32,50,67,73,75,83,84,85] else 'pending_review'
 fish.append(dict(id=f'fish_{i:03}',name=n,scientificName=None,group=g,minWeightKg=float(lo),maxWeightKg=hi,minLengthCm=None,maxLengthCm=None,basePrice=int(b),weightPrice=int(k),baseRarity='rare' if g=='giant' else 'common',behavior=behavior,power={'small':.65,'peaceful':.85,'predator':1.2,'salmon':1.3,'marine':1,'bottom':1.1,'giant':1.5}[g],fatigueRate=round(.1/(1+hi**.45),4),verificationStatus='candidate_unverified',restrictedPolicy=policy,sourceUrls=[],candidateLocationIds=[]))
assert len(fish)==100,len(fish)
# Candidate associations, not validated occurrence claims. Each location has unique art and sound brief.
locraw='''Деревенский пруд|pond|Вымышленная локация|0|.5|1,2,4,6,10,12,13,21|берёзки, камыш, деревенский мостик
Лесной пруд|pond|Вымышленная локация|12|2|1,3,4,6,7,10,11,12,13,21,64|лесная заводь, кувшинки
Река Ока|river|Центральная Россия|24|5|1,2,3,6,8,9,12,14,15,16,18,19,21,28,62,65,66,69,70,71|песчаная коса, течение
Озеро Селигер|lake|Тверская и Новгородская области|40|5|3,6,7,8,10,12,13,14,19,20,21,51|лесные островки и заливы
Река Дон|river|Юг европейской России|65|10|6,8,14,16,17,18,19,21,22,26,54,55,60,61,62,68,71|широкая река, степные берега
Иваньковское водохранилище|reservoir|Тверская и Московская области|100|10|2,3,6,8,12,14,18,19,20,21,22,70|тихие заливы, широкий горизонт
Озеро Ильмень|lake|Новгородская область|150|10|3,6,8,12,14,15,19,20,21,53|низкий берег, просторная вода
Плещеево озеро|lake|Ярославская область|220|10|3,6,12,14,20,21,52|круглый горизонт, зелёный берег
Рыбинское водохранилище|reservoir|Верхняя Волга|320|20|3,6,12,14,15,18,19,20,21,62,70,71|большие волны, затопленные деревья
Река Волга|river|Европейская Россия|450|40|6,8,14,17,18,19,21,22,23,24,25,26,54,62,69,70,71,72,84,85|панорамная река, острова
Озеро Чаны|lake|Новосибирская область|600|20|6,10,12,14,21,22,31|степь, низкие берега
Ладожское озеро|lake|Карелия и Ленинградская область|800|20|6,12,14,19,20,21,29,30,51,52,53,63|скалистые острова, сосны
Онежское озеро|lake|Северо-Запад России|1050|20|6,12,14,20,21,29,30,51,52,53|скалы, северный лес
Озеро Тургояк|lake|Челябинская область|1350|20|6,12,13,14,20,21|прозрачная вода, уральские скалы
Река Кама|river|Прикамье|1700|40|6,14,15,18,19,20,21,22,26,62,70,85|широкая река и лесные склоны
Телецкое озеро|lake|Республика Алтай|2100|40|12,20,21,51,74,76|крутые горы, хвойный лес
Река Обь|river|Западная Сибирь|2600|40|5,6,12,15,20,21,31,32,33,51,76,77,78|широкая тайга, течение
Река Енисей|river|Сибирь|3200|80|5,12,20,21,31,32,33,51,74,75,76,77,78|мощная река, скалы
Река Лена|river|Восточная Сибирь|3900|80|5,12,20,21,31,32,33,51,74,75,76,77,78|северные скалы, тайга
Озеро Байкал|lake|Иркутская область и Бурятия|4700|40|5,6,12,20,21,51,63,73,76|прозрачная вода, горы, камни
Озеро Ханка|lake|Приморский край|5600|80|10,22,23,24,25,27,34,79,80,81,82|дальневосточные заросли и заливы
Река Амур|river|Дальний Восток|6600|150|22,23,24,25,27,34,74,79,80,81,82,83|широкая река, песок, сопки
Азовское море|sea|Юг России|7800|80|40,47,54,55,59,60,61,68|мелководье, песчаный берег
Чёрное море|sea|Юг России|9200|150|40,41,47,49,59,60,61,88|галечный пляж, скалы, прибой
Каспийское море|sea|Прикаспийский регион|10800|150|22,54,60,72,84|солоноватая вода, сухой берег
Балтийское море|sea|Балтийское побережье|12600|150|45,47,53,56,57,67,88|дюны, прохладный прибой
Белое море|sea|Север европейской России|14600|150|30,42,45,47,53,57,88,98,99|северный причал, камни
Японское море|sea|Дальний Восток|17000|300|43,58,89,90,93,94,95,96|скалистая бухта, сопки
Охотское море|sea|Дальний Восток|20000|300|35,36,37,38,43,58,86,87,89,90,91,92,93,95,96|холодные волны, туман
Баренцево море|sea|Арктическое побережье|25000|600|39,42,44,45,46,48,50,57,88,92,97,98,99,100|северные скалы, глубокие воды'''
locs=[]
for i,r in enumerate(locraw.splitlines(),1):
 n,t,region,stars,kg,ids,scenery=r.split('|'); fids=[f'fish_{int(j):03}' for j in ids.split(',')];lid=f'loc_{i:02}';locs.append(dict(id=lid,name=n,type=t,region=region,unlockStars=int(stars),recommendedKg=float(kg),economicTier=(i-1)//5+1,speciesIds=fids,scenery=scenery,description=f'Игровая локация: {scenery}. Список видов требует проверки.',audioProfileId=f'audio_{i:02}',verificationStatus='candidate_unverified',sourceUrls=[]))
 for j in ids.split(','):fish[int(j)-1]['candidateLocationIds'].append(lid)
# Unassigned species stay out of playable pools, rather than inventing occurrence.
for f in fish:
 if not f['candidateLocationIds']:
  f['restrictedPolicy']='review_only'
# candidate bait affinity generated from groups + explicit overrides
patterns={'small':{'plant':55,'worm':85,'larva':100,'insect':75,'animal':2,'fish':0,'marine':0},'peaceful':{'plant':90,'worm':85,'larva':70,'insect':30,'animal':5,'fish':0,'marine':0},'predator':{'plant':0,'worm':40,'larva':30,'insect':15,'animal':15,'fish':95,'marine':5},'salmon':{'plant':5,'worm':65,'larva':75,'insect':100,'animal':5,'fish':40,'marine':15},'marine':{'plant':0,'worm':5,'larva':5,'insect':0,'animal':20,'fish':70,'marine':95},'bottom':{'plant':5,'worm':75,'larva':30,'insect':5,'animal':65,'fish':80,'marine':55},'giant':{'plant':0,'worm':15,'larva':0,'insect':0,'animal':65,'fish':95,'marine':75}}
overrides={1:{1:15,3:100,6:95,10:5},6:{1:80,3:85,6:100,10:50},10:{1:85,3:95,6:80,10:85},12:{1:0,3:90,6:80,10:0,23:100},13:{1:40,3:100,6:75,10:60},14:{1:45,3:95,6:100,10:80},19:{3:15,6:2,23:100,25:100},21:{1:0,3:5,6:1,10:0,13:8,22:35,23:95,25:100,28:90,24:0,26:0,27:0,29:0,30:0},22:{1:65,3:75,6:35,10:100,18:100},26:{3:75,6:2,13:100,21:90,23:90,25:100,28:100},50:{3:0,22:60,23:10,25:25,28:80,29:75,30:100}}
matrix=[]
for i,f in enumerate(fish,1):
 for j,b in enumerate(baits,1):
  val=overrides.get(i,{}).get(j,patterns[f['group']][b['group']]);matrix.append(dict(fishId=f['id'],baitId=b['id'],affinity=val,verificationStatus='gameplay_hypothesis'))
 vals=[r for r in matrix if r['fishId']==f['id']];f['primaryBaitIds']=[r['baitId'] for r in vals if r['affinity']>=85];f['secondaryBaitIds']=[r['baitId'] for r in vals if 0<r['affinity']<85]
save('fish',fish);save('locations',locs);save('bait_affinity',matrix)
kg=[.5,2,5,10,20,40,80,150,300,600];rod=['Бамбуковая','Лесная','Речная','Озёрная','Карповая','Сибирская','Тайфун','Океан','Левиафан','Посейдон'];reel=['Старт','Лайт','Баланс','Спорт','Карп','Сибирь','Шторм','Атлант','Титан','Магнум'];line=['Моно Лайт','Моно Стандарт','Моно Плюс','Флюор','Карп Про','Плетёнка X4','Плетёнка X8','Морская','Deep Sea','Ultra Titan'];flo=['Классик','Перо','Капля','Спорт','Озёрный','Речной','Дальний','Ночной','Морской','Трофей']
visuals=[['бамбук, простая ручка','тонкая зелёная, пробка','синий телескоп, кольца','оранжевый композит','карповый гибкий бланк','серый карбон, усиленная ручка','красный тяжёлый бланк','синяя морская, короткая','фиолетовая мощная','золотистая толстая морская'],['простая инерционная','малая безынерционная','средняя металлическая','скоростная спортивная','карповая большая шпуля','защищённая карбоновая','усиленный фрикцион','морской мультипликатор','тяжёлый титановый корпус','крупная морская двойная ручка'],['тонкая моно шпуля','светлая моно','синяя моно','прозрачный флюор','карповая упаковка','плетёнка 4 жилы','плетёнка 8 жил','морская катушка лески','толстая морская','тяжёлая трофейная'],['красно-белый овал','тонкое перо','каплевидный','тонкая спортивная антенна','крупный озёрный','устойчивый речной','яркая высокая антенна','светящаяся вершинка','широкий морской','фиолетовый трофейный']]
equip=[]
for t,(names,prices) in enumerate([(rod,[0,900,3500,12000,35000,90000,220000,550000,1250000,3000000]),(reel,[0,600,2500,8000,24000,65000,160000,400000,950000,2200000]),(line,[25,90,350,1000,2800,7000,18000,45000,110000,250000]),(flo,[0,120,250,500,900,1500,2500,4500,8000,15000])]):
 typ=['rod','reel','line','float'][t]
 for i,(n,p) in enumerate(zip(names,prices),1):
  item=dict(id=f'{typ}_{i:02}',type=typ,name=n,priceCoins=p,nominalKg=kg[i-1] if t<3 else None,visualBrief=visuals[t][i-1],starter=i==1)
  if t in (0,1):item['castM']=[20,25,35,45,50,55,60,65,75,80][i-1]
  if t==1:item['reelSpeedMps']=[.6,.8,1,1.3,1.5,1.7,1.9,2.1,2.4,2.7][i-1]
  if t==3:item['sensitivity']=[.7,1.1,1,.95,.9,.85,1,.9,.8,1.05][i-1]
  equip.append(item)
save('equipment',equip)
audio=[]
for l in locs:
 t=l['type']; base={'pond':['small_lap','reeds','frogs','mosquito','songbirds'],'lake':['gentle_lap','wind','forest_birds','distant_splash'],'river':['current','water_over_stones','wind','river_birds'],'reservoir':['broad_lap','wind','gulls_or_local_birds'],'sea':['surf','wind','seabirds','dock_creak']}[t]; audio.append(dict(id=l['audioProfileId'],locationId=l['id'],layers=base,uniqueMixBrief=f"{l['name']}: {l['scenery']}; отдельный микс, уточнить локальные виды птиц и сезон",waterGain=round(.22+.03*(int(l['id'][-2:])%5),2),windGain=round(.1+.04*(int(l['id'][-2:])%4),2),birdIntervalSec=[8+int(l['id'][-2:])%8,45+int(l['id'][-2:])%11],insectIntervalSec=[20,90],splashIntervalSec=[30,120],music=False,status='brief_only'))
save('audio_profiles',audio)
economy=dict(version=1,status='initial_hypothesis',starCentsPerStar=100,starterCoins=50,starterWorms=20,starterBread=30,weightBandProbabilities=[.75,.2,.047,.003],rarityProbabilities=[.75,.2,.047,.003],rarityMultipliers=[1,1.5,2.2,4],weightExponent=.65,biteScenarios=[dict(p=p,minSec=a,maxSec=b) for p,a,b in [(5,1,3),(15,4,10),(25,10,20),(30,20,40),(15,40,65),(7,65,120),(3,None,None)]],catchZoneM=1.5,dayLengthSec=2400,initialPondWeights={'fish_010':34,'fish_006':21,'fish_001':15,'fish_004':12,'fish_002':9,'fish_013':5,'fish_021':1,'fish_012':3},tierTargetGrossCoins=[25,110,280,650,1800,4500])
economy['quest']=dict(active=3,target=5,rewards=[dict(p=p,currency=c,min=lo,max=hi) for p,c,lo,hi in [
 (47,'coins',45,65),(20,'coins',75,110),(3,'coins',180,260),
 (23,'starCents',70,110),(6,'starCents',125,170),(1,'starCents',300,400),
]])
economy['wheel']=dict(spinsPerWindow=3,windowHours=3,baitPack={'bait_01':3,'bait_03':3,'bait_08':2},
 rewards=[dict(p=p,type=t,amount=a) for p,t,a in [
  (30,'coins',12),(18,'coins',24),(5,'coins',60),(1,'coins',175),(18,'starCents',12),
  (8,'starCents',30),(2,'starCents',125),(7,'repairKit',1),(6,'coupon10pctCap100',1),(5,'baitPack',1),
 ]])
economy.update(repairFraction=.04,repairMin=10,repairMax=120)
save('economy',economy)
assets=[]
for l in locs:
 for typ in ['sky_landscape','water_mask','reflection','foreground','depth_map','audio_mix']:
  assets.append(dict(assetId=f"{l['id']}_{typ}",type=typ,subject=l['name'],brief=l['scenery'],status='to_create',source=''))
for f in fish:assets.append(dict(assetId=f['id'],type='fish_illustration',subject=f['name'],brief='Научно узнаваемый боковой профиль, прозрачный фон, проверить вид',status='to_create',source=''))
for e in equip:assets.append(dict(assetId=e['id'],type=e['type'],subject=e['name'],brief=e['visualBrief'],status='to_create',source=''))
for b in baits:assets.append(dict(assetId=b['id'],type='bait',subject=b['name'],brief=b['visualBrief'],status='to_create',source=''))
for s in ['main_menu','fishing_hud','catch_card','shop','bait_shop','inventory','locations','encyclopedia','museum','profile','quests','wheel','settings','save_import','pwa_icon','onboarding','weather_particles','rod_animation','reel_animation','float_animation','water_animation','gear_sfx','nature_sfx']:
 assets.append(dict(assetId=s,type='ui_or_shared',subject=s,brief='См. docs/05_ART_AUDIO.md',status='to_create',source=''))
with (P/'art/briefs/asset_manifest.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,list(assets[0]));w.writeheader();w.writerows(assets)
print(len(fish),len(locs),len(equip),len(baits),len(matrix),len(assets))
