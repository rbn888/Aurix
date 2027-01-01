"""Oráculo independiente para contrastar la implementación del sitio. Python 3."""
import datetime as dt, json
from decimal import Decimal as D, localcontext
def tasa(rows):
    by={}
    for s,v in rows:
        try: d=dt.date.fromisoformat(s)
        except ValueError: return 'fecha'
        by[d]=by.get(d,0)+D(str(v))
    a=sorted((d,v) for d,v in by.items() if v)
    if len(a)<2 or a[0][1]>=0 or a[-1][1]<=0:return 'sin_base'
    if any(v>0 and w<0 for (_,v),(_,w) in zip(a,a[1:])):return 'ambiguo'
    if (a[-1][0]-a[0][0]).days<365:return 'corto'
    with localcontext() as ctx:
        ctx.prec=36
        def f(r):return sum(v/(1+r)**(D((d-a[0][0]).days)/365) for d,v in a)
        lo,hi=D('-.999999'),D('1000')
        if f(lo)<0 or f(hi)>0:return 'fuera'
        for _ in range(110):
            m=(lo+hi)/2
            if f(m)>0:lo=m
            else:hi=m
        assert abs(f(m))<D('1e-12')*sum(abs(v) for _,v in a)
        return float(round(m*100,8))
s,t,u='2025-01-01','2026-01-01','2027-01-01'
cases=[
('simple',[(s,-1000),(t,1100)],10),
('pérdida',[(s,-1000),(t,800)],-20),
('cero',[(s,-1000),(t,1000)],0),
('aportación anual',[(s,-1000),(t,-1000),(u,2310)],10),
('desorden',[(u,2310),(s,-1000),(t,-1000)],10),
('misma fecha',[(s,-600),(s,-400),(t,1100)],10),
('retirada',[(s,-1000),(t,100),(u,1100)],10),
('varios cambios',[(s,-100),(t,230),(u,-132),('2028-01-01',1)],'ambiguo'),
('solo salidas',[(s,-100),(t,-50)],'sin_base'),
('un día',[(s,-100),(s,120)],'sin_base'),
('fecha imposible',[('2025-02-29',-10),(t,20)],'fecha'),
('periodo corto',[(s,-100),('2025-12-31',110)],'corto'),
('extremo',[(s,-1),(t,2000)],'fuera'),
('bisiesto',[('2024-01-01',-1000),(s,1100)],round((1.1**(365/366)-1)*100,8)),
('aporte temprano',[(s,-1000),('2025-02-01',-1000),(t,2200)],None),
('aporte tardío',[(s,-1000),('2025-12-01',-1000),(t,2200)],None)]
out=[]
for name,rows,expected in cases:
    r=tasa(rows)
    if expected is not None:assert r==expected,(name,r)
    out.append(dict(caso=name,flujos=rows,porcentaje_o_estado=r))
assert 10<out[-2]['porcentaje_o_estado']<out[-1]['porcentaje_o_estado']<20
print(json.dumps(out,ensure_ascii=False,indent=2))
