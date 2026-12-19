"""Structural validation, not biological verification."""
from pathlib import Path
import json, math
P=Path(__file__).resolve().parents[1]/'data'
def read(n):return json.loads((P/f'{n}.json').read_text(encoding='utf-8'))
f,l,e,b,m,a,ec=[read(n) for n in ('fish','locations','equipment','baits','bait_affinity','audio_profiles','economy')]
def ids(rows):
 r={x['id'] for x in rows};assert len(r)==len(rows);return r
fi,li,ei,bi,ai=map(ids,(f,l,e,b,a));assert [len(x) for x in (f,l,e,b,m,a)]==[100,30,40,30,3000,30]
assert len({(x['fishId'],x['baitId']) for x in m})==3000
assert all(x['fishId'] in fi and x['baitId'] in bi and 0<=x['affinity']<=100 for x in m)
for x in f:
 assert 0<x['minWeightKg']<=x['maxWeightKg'] and x['basePrice']>=0 and x['weightPrice']>=0
 assert set(x['candidateLocationIds'])<=li and set(x['primaryBaitIds']+x['secondaryBaitIds'])<=bi
 assert all((x['id'] in y['speciesIds'])==(y['id'] in x['candidateLocationIds']) for y in l)
for x in l:
 assert set(x['speciesIds'])<=fi and len(set(x['speciesIds']))==len(x['speciesIds']) and x['unlockStars']>=0 and x['audioProfileId'] in ai
 assert any(z['id']==x['audioProfileId'] and z['locationId']==x['id'] for z in a)
for x in e:assert x['priceCoins']>=0 and (x['nominalKg'] is None or x['nominalKg']>0)
for t in ('rod','reel','line','float'):assert sum(x['type']==t for x in e)==10
for x in b:assert x['packQty']>0 and x['packPrice']>=0 and math.isclose(x['unitPrice'],x['packPrice']/x['packQty'])
assert math.isclose(sum(ec['rarityProbabilities']),1)
for rows in (ec['biteScenarios'],ec['quest']['rewards'],ec['wheel']['rewards']):assert sum(x['p'] for x in rows)==100
assert ec['quest']['active']>0 and ec['quest']['target']>0
assert all(x['currency'] in {'coins','starCents'} and 0<x['min']<=x['max'] for x in ec['quest']['rewards'])
assert ec['wheel']['spinsPerWindow']>0 and ec['wheel']['windowHours']>0
assert all(k in bi and v>0 for k,v in ec['wheel']['baitPack'].items())
assert all(x['type'] in {'coins','starCents','repairKit','coupon10pctCap100','baitPack'} and x['amount']>0 for x in ec['wheel']['rewards'])
assert 0<ec['repairFraction']<1 and 0<ec['repairMin']<=ec['repairMax']
assert set(ec['initialPondWeights'])==set(l[0]['speciesIds']) and sum(ec['initialPondWeights'].values())==100
assert all(not x['music'] for x in a)
print('PASS: 100 fish candidates, 30 locations, 40 equipment items, 30 baits, 3000 unique affinity pairs, 30 audio profiles; references and weights valid.')
print('NOT VERIFIED: biological accuracy, laws, actual game physics, balance, final assets. Unverified fish:',sum(x['verificationStatus']!='verified' for x in f))
