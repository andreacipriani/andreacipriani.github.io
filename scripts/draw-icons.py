# Draws the icons in _includes/icons/: python3 scripts/draw-icons.py. Coordinates are in a 64 by 64 box.
# Brush strokes as filled outlines: thick where the brush is pressed, thin where it lifts, a little uneven.
import math,random,os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','_includes','icons')
def spline(p,n=5,closed=False):
    if len(p)==2: p=[p[0],((p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2),p[1]]
    q=[p[-1]]+p+[p[0],p[1]] if closed else [p[0]]+p+[p[-1]]
    r=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        for k in range(n):
            t=k/n
            r.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in(0,1)))
    r.append(q[-2]); return r
def stroke(p,w,start=.55,end=.25,closed=False,rough=.12,rnd=random):
    s=spline(p,closed=closed);n=len(s)-1;L=[];R=[]
    ph=rnd.random()*9
    for i,(x,y) in enumerate(s):
        t=i/n;a=s[max(0,i-1)];b=s[min(n,i+1)]
        d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1;nx,ny=-(b[1]-a[1])/d,(b[0]-a[0])/d
        press=min(1,start+(1-start)*min(1,t/.18))*(1 if t<.55 else 1-(1-end)*((t-.55)/.45)**1.6)
        h=w/2*press*(1+.13*math.sin(ph+t*7))
        L.append((x+nx*h*(1+rnd.uniform(-rough,rough)),y+ny*h*(1+rnd.uniform(-rough,rough))));R.append((x-nx*h*(1+rnd.uniform(-rough,rough)),y-ny*h*(1+rnd.uniform(-rough,rough))))
    pts=L+R[::-1]
    # smooth through midpoints
    m=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2);f=lambda v:('%.1f'%v).rstrip('0').rstrip('.')
    st=m(pts[-1],pts[0]);o=f'M{f(st[0])} {f(st[1])}'
    for i,p0 in enumerate(pts):
        e=m(p0,pts[(i+1)%len(pts)]);o+=f'Q{f(p0[0])} {f(p0[1])} {f(e[0])} {f(e[1])}'
    return o+'Z'
def blob(x,y,r,rnd): 
    k=9;return stroke_blob([(x+math.cos(i/k*6.283)*r*rnd.uniform(.93,1.07),y+math.sin(i/k*6.283)*r*rnd.uniform(.93,1.07)) for i in range(k)])
def stroke_blob(pts):
    f=lambda v:('%.1f'%v).rstrip('0').rstrip('.');s=spline(pts,3,True);return 'M'+'L'.join(f'{f(x)} {f(y)}' for x,y in s)+'Z'
def circle(x,y,r,a0=-2.2,turn=6.7,ry=None):
    ry=ry or r;return [(x+math.cos(a0+turn*i/12)*r,y+math.sin(a0+turn*i/12)*ry) for i in range(13)]
def icon(name,ink=[],red=[],dots=[],reddots=[],flag={}): # flag: strokes in other colours, by class
    rnd=random.Random(name+'2')
    a=''.join(stroke(*s[:2],**(s[2] if len(s)>2 else {}),rnd=rnd) for s in ink)+''.join(blob(*d,rnd) for d in dots)
    b=''.join(stroke(*s[:2],**(s[2] if len(s)>2 else {}),rnd=rnd) for s in red)+''.join(blob(*d,rnd) for d in reddots)
    c=''.join(f'<path class="{k}" d="'+''.join(stroke(*x[:2],**x[2],rnd=rnd) for x in v)+'"/>' for k,v in flag.items())
    s='<svg viewBox="0 0 64 64">'+c+(f'<path d="{a}"/>' if a else '')+(f'<path class="red" d="{b}"/>' if b else '')+'</svg>\n'
    open(f'{OUT}/{name}.svg','w').write(s);return len(s)
F=dict(start=.8,end=.7)
icon('italy',flag={'white':[([(32,13),(31,32),(32,51)],22,F)],'green':[([(13,13),(14,32),(12,51)],16,F)]},ink=[([(20,13),(33,11),(46,13)],2),([(18,52),(32,53),(47,51)],2)],red=[([(51,12),(50,32),(52,51)],16,F)])
icon('usa',ink=[([(6,17),(18,16),(29,17)],10,F),([(6,27),(18,27),(29,26)],9,F)],red=[([(34,14),(46,13),(59,14)],5,F),([(34,25),(46,24),(59,25)],5,F),([(5,38),(30,37),(59,37)],5,F),([(5,50),(30,51),(58,49)],5,dict(start=.8,end=.35))])
icon('apple',ink=[([(32,23),(25,18),(15,21),(11,32),(15,46),(24,56),(32,53)],5.5),([(32,23),(40,18),(50,21),(53,32),(49,46),(40,56),(32,53)],5.5),([(32,22),(32,16),(29,10)],3.2)],red=[([(34,14),(40,7),(49,6)],7,dict(start=.3,end=.2))])
icon('film',ink=[(circle(18,17,8),4),(circle(36,15,9.5),4),([(8,31),(26,30),(45,31),(46,43),(45,54),(26,55),(9,54),(8,42),(8,31)],4.6),([(47,40),(59,32),(59,43),(58,53),(47,46)],4,dict(end=.6))],reddots=[(27,43,5)])
icon('fencing',ink=[([(27,18),(25,27),(24,36)],8.5,F),([(24,35),(35,37),(40,42),(40,56),(45,57)],5.6,dict(start=.9,end=.6)),([(23,35),(16,46),(6,56),(3,55)],5.6,dict(start=.9,end=.6)),([(27,23),(35,25),(43,22)],4.6,dict(start=.9,end=.7)),([(24,22),(15,21),(11,13),(14,8)],4,dict(start=.9,end=.4))],red=[([(43,24),(44,18)],2.6,F),([(43,22),(53,18),(62,15)],2.4,dict(start=.9,end=.35))],dots=[(29,10,5.6)])
icon('tennis',ink=[([(41.5+17*math.cos(-2.5+6.7*i/12)*.8+13*math.sin(-2.5+6.7*i/12)*.75,23-17*math.cos(-2.5+6.7*i/12)*.75+13*math.sin(-2.5+6.7*i/12)*.8) for i in range(13)],4.6),([(29,36),(20,46),(8,58)],7,dict(start=.45,end=.9)),([(33,15),(41,23),(49,31)],1.7),([(41,11),(47,17),(53,23)],1.6),([(30,25),(41,14),(50,8)],1.6),([(35,33),(45,24),(55,15)],1.6)],reddots=[(51,49,6.5)])
icon('travel',ink=[([(7,38),(24,33),(42,24),(58,13)],9,dict(start=.45,end=.35)),([(33,30),(38,40),(46,48)],7,dict(start=.9,end=.3)),([(28,29),(21,20),(17,14)],5.5,dict(start=.9,end=.35)),([(12,36),(7,30),(4,24)],5,dict(start=.9,end=.4))],red=[([(6,57),(28,56),(50,57)],3.6)])
icon('sea',ink=[([(4,50),(14,44),(21,30),(33,19),(46,20),(52,29),(46,35),(40,31)],7.5,dict(start=.5,end=.2)),([(16,51),(26,46),(31,36),(35,31)],3.4,dict(start=.8,end=.25)),([(5,57),(20,54),(32,57),(45,54),(60,57)],5),([(33,48),(44,45),(58,48)],3.2)],reddots=[(17,14,5.5)])
