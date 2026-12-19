"""Exploratory group-level progression proxy. Not a game simulator or validated balance."""
from pathlib import Path
import argparse, json, random, statistics, math, csv
P=Path(__file__).resolve().parents[1]; d=P/'data'
def load(n):return json.loads((d/f'{n}.json').read_text())
locs=load('locations'); eq=load('equipment'); eco=load('economy')
prices=[x['unlockStars']*100 for x in locs]
kit=[sum(x['priceCoins'] for x in eq if x['type'] in ('rod','reel','line') and x['id'].endswith(f'_{i:02}')) for i in range(1,11)];kit[0]=0
# Assumptions only: tier average gross, time per attempt, chances, cost/attempt including bait+wear.
gross=eco['tierTargetGrossCoins']; seconds=[35,43,56,70,90,120]; success=[.82,.78,.76,.74,.72,.70]; costs=[2,9,25,55,180,550]; required_gear=[0,2,3,5,6,8]
def play(minutes,days,seed):
 r=random.Random(seed);coins=eco['starterCoins'];stars=0;opened=1;gear=0;first_open=None;first_upgrade=None; milestones={};caught=0;failures=0
 for day in range(1,days+1):
  # One daily session shorter than a wheel window. Non-currency rewards omitted.
  for _ in range(eco['wheel']['spinsPerWindow']):
   w=r.choices(eco['wheel']['rewards'],[x['p'] for x in eco['wheel']['rewards']])[0]
   if w['type']=='coins':coins+=w['amount']
   if w['type']=='starCents':stars+=w['amount']
  remaining=minutes*60
  while remaining>0:
   # sequential strategy for proxy, not a game requirement; reserve operating costs
   if gear<9 and coins>=kit[gear+1]+max(10,costs[min(5,(opened-1)//5)]*5):
    coins-=kit[gear+1];gear+=1
    if first_upgrade is None:first_upgrade=day
   if opened<len(locs) and stars>=prices[opened]:
    stars-=prices[opened];opened+=1
    if first_open is None:first_open=day
    if opened in (10,20,30):milestones[opened]=day
   tier=min((opened-1)//5, max(i for i,v in enumerate(required_gear) if v<=gear));
   if coins<costs[tier]:tier=0
   cost=costs[tier] if coins>=costs[tier] else 0;coins-=cost
   remaining-=seconds[tier]
   if r.random()>=success[tier]:failures+=1;continue
   caught+=1;value=max(1,round(gross[tier]*r.lognormvariate(-.5*.65**2,.65)))
   # 35% sales in stars, unless short on operating cash. Quest proxy ~1 per 15 catches, not real quest matcher.
   if coins>=max(10,costs[tier]*5) and r.random()<.35:stars+=value
   else:coins+=value
   if caught%15==0:
    q=r.choices(eco['quest']['rewards'],[x['p'] for x in eco['quest']['rewards']])[0];v=r.randint(q['min'],q['max'])
    if q['currency']=='coins':coins+=v
    else:stars+=v
 return dict(minutes=minutes,days=days,seed=seed,opened=opened,gearClass=gear+1,coins=coins,starCents=stars,caught=caught,failures=failures,firstOpen=first_open,firstUpgrade=first_upgrade,day10=milestones.get(10),day20=milestones.get(20),day30=milestones.get(30))
def main():
 p=argparse.ArgumentParser();p.add_argument('--days',type=int,default=365);p.add_argument('--runs',type=int,default=30);p.add_argument('--csv');a=p.parse_args();rows=[]
 for mins in (15,45,120):
  rr=[play(mins,a.days,20261214+i) for i in range(a.runs)];rows+=rr
  med=lambda k:statistics.median(x[k] for x in rr if x[k] is not None) if any(x[k] is not None for x in rr) else None
  print(f'{mins} min/day: median opened={med("opened")}/30; gear={med("gearClass")}/10; first open day={med("firstOpen")}; first upgrade day={med("firstUpgrade")}; day10={med("day10")}; reached 20={sum(x["day20"] is not None for x in rr)}/{a.runs}; reached 30={sum(x["day30"] is not None for x in rr)}/{a.runs}')
 if a.csv:
  with open(a.csv,'w',encoding='utf-8-sig',newline='') as f:w=csv.DictWriter(f,list(rows[0]));w.writeheader();w.writerows(rows)
if __name__=='__main__':main()
