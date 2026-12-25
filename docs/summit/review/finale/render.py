import os,math,random,subprocess,base64,io,json
from PIL import Image,ImageDraw,ImageFont,ImageOps,ImageEnhance,ImageFilter
from functools import lru_cache
D=os.path.dirname(os.path.abspath(__file__));os.chdir(D)
W,H=540,1040;fps=24;frames=192
L='#C1F84B'; WHT='#F4F6EF'; DIM='#A4A9A0'; BG='#0A0C0D'; INK='#151811'
F={'d':'Summit.ttf','b':'/usr/share/fonts/truetype/artifacts/inter/Inter_700Bold.ttf','r':'/usr/share/fonts/truetype/artifacts/inter/Inter_400Regular.ttf','m':'/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'}
@lru_cache(None)
def ft(k,n):return ImageFont.truetype(F[k],n)
def txt(d,x,y,s,k,n,c=WHT,an='la'):d.text((x,y),s,font=ft(k,n),fill=c,anchor=an)
def tracked(d,x,y,s,n=12,c=DIM,sp=2.3):
 f=ft('b',n)
 for ch in s:d.text((x,y),ch,font=f,fill=c);x+=d.textlength(ch,font=f)+sp
def cl(x):return min(1,max(0,x))
def sm(x):x=cl(x);return x*x*(3-2*x)
def prog(t,start,end):return sm((t-start)/(end-start))
def comp(b,ol,alpha=1): 
 if alpha<=0:return
 if alpha<1:ol.putalpha(ol.getchannel('A').point(lambda x:round(x*alpha)))
 b.alpha_composite(ol)
def layer():return Image.new('RGBA',(W,H))
def wordmark(d,x,y,size=1,col=L):
 p=lambda pts:[(int(x+a*size),int(y+b*size)) for a,b in pts]
 d.polygon(p([(0,24),(16,0),(21,7),(9,24)]),fill=col)
 d.polygon(p([(14,24),(24,10),(34,24),(25,24),(23,21),(21,24)]),fill=col)
def flag_points(x,y):return [(x,y),(x+20,y+4),(x+1,y+9)]
def frame(t):
 b=base.copy();d=ImageDraw.Draw(b)
 # branding / edition label
 wordmark(d,24,25,1.1);txt(d,72,20,'SUMMIT','d',34)
 tracked(d,353,34,'FINISHER SERIES',10,DIM,1.2)
 d.line((24,72,W-24,72),fill='#303432',width=1)
 # pre- and post-titles crossfade
 end=prog(t,2.9,3.6)
 for amount,after in [(1-end,False),(end,True)]:
  if amount<=0:continue
  ol=layer();p=ImageDraw.Draw(ol);dy=round((1-amount)*12*(1 if after else -1))
  tracked(p,25,101+dy,'CHALLENGE COMPLETE' if after else 'DAY 75  /  THE FINAL ASCENT',13,L,2)
  txt(p,22,118+dy,'75 HARD FINISHER' if after else 'THE LAST CLIMB','d',72)
  txt(p,26,207+dy,'JAN 01 — MAR 16, 2027','m',16,'#CCD1C8')
  comp(b,ol,amount)
 # Mountain picture at y=244..600 with encoded source flag at normalized (.63,.14)
 # Route shared static styling, draw portion progressively
 p=ImageDraw.Draw(b)
 pts=[(8,551),(54,531),(85,505),(128,494),(111,479),(178,458),(153,444),(213,420),(190,406),(252,383),(240,375),(285,348),(273,343),(316,319),(305,314),(335,298),(343,290)]
 k=prog(t,.10,2.60); total=sum(math.dist(a,v) for a,v in zip(pts,pts[1:]));q=k*total;pos=pts[0]
 rail=layer();rd=ImageDraw.Draw(rail);rd.line(pts,fill=(230,245,205,57),width=2)
 for a,v in zip(pts,pts[1:]):
  dst=math.dist(a,v)
  if q<=0:break
  f=min(q/dst,1);pos=tuple(round(a[i]+(v[i]-a[i])*f) for i in (0,1))
  rd.line((a,pos),fill=L,width=3);q-=dst
  if q<=0:break
 rd.ellipse((pos[0]-5,pos[1]-5,pos[0]+5,pos[1]+5),fill=L,outline='#12160A',width=2)
 comp(b,rail,1-prog(t,2.8,3.6)*.84)
 # Summit elevation telemetry overlay while climbing
 if t<3.25:
  l=layer();ld=ImageDraw.Draw(l);tracked(ld,26,585,'CHECKPOINT',10,DIM,2);txt(ld,26,600,f'{round(1+74*k):02d} / 75','d',54)
  ld.line((159,638,514,638),fill='#39403A',width=2);ld.line((159,638,round(159+355*k),638),fill=L,width=4)
  comp(b,l,1-prog(t,2.65,3.24))
 # ticket below, framed bottom edge bobs as materializes
 win=prog(t,3.6,4.75)
 if win>0:
  ql=layer();dd=ImageDraw.Draw(ql);off=round((1-win)*28);y=625+off
  dd.rounded_rectangle((22,y,518,y+270),radius=16,fill='#171B19',outline='#40483C',width=2)
  # little ticket notches and stitched dividers
  tracked(dd,45,y+18,'FINISHER RECORD',11,L,2);txt(dd,491,y+17,'01 / 01','m',13,DIM,'ra')
  txt(dd,43,y+43,'Avery L.','b',34);txt(dd,46,y+90,'75 Hard  ·  Standard rules','r',16,'#C9CFC3')
  cy=y+126
  for x in range(34,507,10):dd.line((x,cy,x+4,cy),fill='#56604E',width=1)
  for x in [22,518]:dd.ellipse((x-8,cy-8,x+8,cy+8),fill=BG)
  for x,num,cap in [(46,'75','Days completed'),(216,'450','Check-ins'),(371,'150','Workouts')]:
   txt(dd,x,y+144,num,'d',47,L);txt(dd,x,y+207,cap,'r',15,WHT)
  txt(dd,46,y+242,'ALL 450 REQUIRED CHECK-INS COMPLETE','m',12,'#A5AD9E')
  comp(b,ql,win)
 # medal from 3s, rotate in 3D flip, subtle sink settle
 medal_t=prog(t,2.83,4.42)
 if medal_t>0:
  alpha=prog(t,2.83,3.08); z=.54+.46*medal_t+.06*math.sin(medal_t*math.pi)
  rot=(1-medal_t)*222; squash=.18+.82*abs(math.cos(math.radians(rot)))
  ww=max(1,round(medal.width*z*squash));hh=round(medal.height*z)
  resized=medal.resize((ww,hh),Image.Resampling.LANCZOS);ml=layer()
  center=(271,449-round((1-medal_t)*36));ml.alpha_composite(resized,(center[0]-ww//2,center[1]-hh//2))
  comp(b,ml,alpha)
 # kickoff race tape splinters 2.25-4.1
 if 2.15<=t<4.20:
  l=layer();e=ImageDraw.Draw(l);show=prog(t,2.15,2.49)*(1-prog(t,3.4,4.15));snap=prog(t,2.67,3.68);g=round(18+snap*198);y=460
  for side in [-1,1]:
   tip=270+side*g;yend=y+round(44*snap)
   if side<0:poly=[(-10,y-37), (tip,yend-8),(tip-9,yend+1),(tip+7,yend+10),(tip-6,yend+20),(-10,y+3)]
   else:poly=[(550,y-38),(tip,yend-12),(tip+9,yend-2),(tip-5,yend+7),(tip+6,yend+18),(550,y+2)]
   e.polygon(poly,fill='#C1F84B');x0=18 if side<0 else 355
   if snap<.78:txt(e,x0,y-23,'F I N I S H','b',15,INK)
  comp(b,l,show)
 # confetti ballistic cascades from both screen edges at summit arrival
 dl=layer();cd=ImageDraw.Draw(dl)
 for delay,sx,sy,dx,vup,kind,phase,col in part:
  u=t-delay
  if not 0<=u<3.3:continue
  x=sx+dx*u+10*math.sin(u*4+phase);y=sy-vup*u+125*u*u
  if not -16<x<W+16 or not 80<y<H-50:continue
  a=phase+u*(3+kind/2);w=2+abs(math.cos(a))*5;h=5+kind*1.3
  px=math.cos(a);py=math.sin(a);co=[(x+v*w*px-z*h*py,y+v*w*py+z*h*px) for v,z in [(-1,-1),(1,-1),(1,1),(-1,1)]]
  cd.polygon(co,fill=col)
 comp(b,dl,1-prog(t,5.25,6.4))
 # Footer CTA and review state. In reduced motion final frame is used.
 p=ImageDraw.Draw(b)
 if win>0:
  ol=layer();dd=ImageDraw.Draw(ol);dd.rounded_rectangle((22,918,518,975),radius=18,fill=L)
  txt(dd,270,945,'View challenge recap','b',20,INK,'mm');comp(b,ol,win)
 else:
  tracked(p,25,914,'75 HARD',13,L,2);txt(p,25,939,'Every required check-in is in.','r',18,DIM)
 txt(p,270,1005,'SUMMIT DESIGN REVIEW  /  SYNTHETIC DATA','m',11,'#899086','mm')
 return b.convert('RGB')
# Create layered photographic scenery; bottom line/photo transitions match brand
pic=Image.open('peak.jpg').convert('RGB')
# Preserve native flag at top of peak; center its x at 343
scale=338/pic.height;crop=pic.resize((round(pic.width*scale),338),Image.Resampling.LANCZOS);left=int(crop.width*.63-343);pic=crop.crop((left,0,left+W,338))
base=Image.new('RGBA',(W,H),BG)
for y in range(338):
 f=min(1,y/34,(338-y)/68);row=pic.crop((0,y,W,y+1));row=Image.blend(Image.new('RGB',(W,1),BG),row,.83*max(0,f));base.paste(row,(0,245+y))
# Personal medal, drawn oversampled with enamel-like cut facets and two fabric ribbons
MS=2;md=Image.new('RGBA',(320*MS,355*MS));e=ImageDraw.Draw(md)
def poly(v,c):e.polygon([(round(x*MS),round(y*MS)) for x,y in v],fill=c)
def circ(cx,cy,r,c,outline=None,w=1):e.ellipse(tuple(int(v*MS) for v in (cx-r,cy-r,cx+r,cy+r)),fill=c,outline=outline,width=w*MS)
def mt(x,y,v,k,n,c,an='mm'):e.text((x*MS,y*MS),v,font=ft(k,n*MS),fill=c,anchor=an)
cx=160;cy=195
poly([(76,0),(109,0),(175,119),(143,130)],'#7FA72D');poly([(91,0),(99,0),(166,125),(157,126)],'#C6F767')
poly([(210,0),(246,0),(175,129),(146,119)],'#A9D83D');poly([(219,0),(226,0),(163,125),(156,122)],'#384523')
circ(160,104,15,'#1B2214','#D6EE94',3)
for r,col in [(117,'#62742D'),(112,'#E4FD94'),(107,'#97B43C'),(102,'#242D17'),(99,'#C8E86B'),(96,'#1D2518')]:
 circ(cx,cy,r,col)
for i in range(60):
 a=math.radians(i*6);rr=87 if i%5==0 else 91
 e.line([((cx+rr*math.cos(a))*MS,(cy+rr*math.sin(a))*MS),((cx+94*math.cos(a))*MS,(cy+94*math.sin(a))*MS)],fill='#A3B95D',width=2*MS if i%5==0 else MS)
poly([(134,153),(159,122),(183,153),(171,150),(164,139),(158,145),(154,140),(142,153)],L)
mt(160,193,'75','d',73,'#E2FF9E');mt(160,240,'FINISHER','b',17,'#E2FF9E');mt(160,264,'S  /  2 0 2 7','m',10,'#B9C99D')
medal=md.resize((320,355),Image.Resampling.LANCZOS)
rng=random.Random(1729);part=[]
for i in range(165):
 side=i%2;sx=(-15 if side==0 else W+15)+rng.uniform(-12,12);sy=rng.uniform(480,740)
 part.append((rng.uniform(2.7,3.45),sx,sy, (1 if not side else -1)*rng.uniform(65,245),rng.uniform(170,455),rng.randrange(3),rng.random()*6.28,rng.choice([L,'#E8F8C3','#E8C96D','#85B82C','#EBF1E4','#578F6E'])))
out='Summit-Challenge-Finale.mp4'
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE)
for i in range(frames):
 im=frame(i/fps);ff.stdin.write(im.tobytes())
 if i in (0,59,84,112,191):im.save(f'check-{i}.png')
ff.stdin.close();assert ff.wait()==0
frame(8).save('Summit-Finisher-Record.png')

