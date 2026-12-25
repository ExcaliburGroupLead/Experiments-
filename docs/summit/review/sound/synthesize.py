"""Summit sound review: deterministic original procedural UI effects. No samples or external music."""
import math,os
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d
SR=48000
D=Path(__file__).resolve().parent
rng=np.random.default_rng(7613)
def blank(seconds): return np.zeros((round(SR*seconds),2),dtype=np.float64)
def time(seconds):return np.arange(round(SR*seconds))/SR
def pan(x,p=0):
    p=np.clip(p,-1,1);return x[:,None]*np.array([math.cos((p+1)*math.pi/4),math.sin((p+1)*math.pi/4)])[None,:]
def add(dst,x,start=0,level=1,p=0):
    if x.ndim==1:x=pan(x,p)
    i=round(SR*start);n=min(len(dst)-i,len(x))
    if n>0:dst[i:i+n]+=x[:n]*level
def envelope(t,attack=.005,release=.09,decay=.3):
    attack=np.maximum(.0001,attack)
    a=np.sin(np.pi/2*np.minimum(1,t/attack))**2
    return a*np.exp(-t/decay)*np.sin(np.pi/2*np.clip((t[-1]-t)/release,0,1))**2
def bp(n,lo,hi):
    return signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),rng.standard_normal(n))
def resonant(freq,dur,attack=.004,decay=.25,partials=((1,1),(2.008,.16),(3.02,.045)),drop=0):
    t=time(dur); phase=2*np.pi*freq*(t+drop*.025*(1-np.exp(-t/.025)))
    y=sum(a*np.sin(k*phase) for k,a in partials)
    return y*envelope(t,attack,min(.16,dur*.3),decay)
def textured(dur,lo,hi,shape='down',decay=.1,attack=.008):
    t=time(dur); x=bp(len(t),lo,hi)
    if shape=='swell':env=np.sin(np.pi*np.clip(t/dur,0,1))**1.8
    else:env=envelope(t,attack,min(.2,dur*.3),decay)
    return x*env
def slide(dur,f0,f1,attack=.11,release=.1):
    t=time(dur); df=f1-f0; q=t/dur
    # smooth chirp as a short gesture rather than tune
    phase=2*np.pi*(f0*t+df*dur*(q**3-.5*q**4))
    y=np.sin(phase)+.12*np.sin(2*phase)+.05*np.sin(3*phase)
    e=np.sin(np.pi*np.clip(q,0,1))**1.4
    return y*e
def tail(y,amount=.06):
    # small diffuse room; no repeated echo cue
    out=y.copy()
    for t,l,g in [(0.021,.6,1),(0.043,.45,-1),(0.067,.31,1),(.103,.22,-1),(.157,.16,1),(.22,.1,-1)]:
        k=int(t*SR);out[k:]+=y[:-k,::g]*amount*l
    return out
def master(y,peak=-10):
    y=signal.sosfilt(signal.butter(2,70,btype='highpass',fs=SR,output='sos'),y,axis=0)
    y=np.tanh(1.15*y)/1.15
    limit=10**(peak/20)
    if np.max(abs(y))>0:y*=limit/np.max(abs(y))
    f=min(round(.025*SR),len(y));y[-f:]*=np.linspace(1,0,f)[:,None]
    return y
def save(filename,y): wavfile.write(D/filename,SR,np.int16(np.clip(y,-1,1)*32767))
# Soft check: short, round physical toggle sound; no note.
check=blank(.24)
add(check,resonant(225,.115,attack=.003,decay=.022,partials=((1,1),(2.2,.13),(4.13,.035)),drop=.42),.002,.40)
add(check,textured(.060,850,4900,decay=.017,attack=.002),0,.20)
add(check,resonant(1100,.075,attack=.004,decay=.018,partials=((1,1),(1.77,.1))),.004,.06)
check=master(check,-17)
# Practical timer: two spaced low rounded knocks with a gentle high component, recognizably utilitarian.
timer=blank(1.05)
for t,l in [(0,.82),(.31,1.0)]:
    add(timer,resonant(523,.33,attack=.012,decay=.105,partials=((1,1),(1.48,.22),(2.02,.13))),t,.28*l)
    add(timer,resonant(262,.28,attack=.015,decay=.09,partials=((1,1),(1.47,.19))),t,.16*l)
timer=master(tail(timer),-12.5)
# Day completion: quick climb/gliss, physical finish tape snap and a luminous resolved bell cluster.
# All sound components are generated; not a song or familiar tune.
day=blank(2.15)
add(day,slide(.60,290,670),.01,.12,-.08)
add(day,textured(.43,330,3200,'swell'),.16,.10,.15)
add(day,textured(.16,800,5300,decay=.039,attack=.0018),.56,.19)
add(day,resonant(200,.38,attack=.006,decay=.105,partials=((1,1),(2.1,.08)),drop=.1),.58,.14)
for f,a,p,st in [(523.5,.23,-.12,.59),(714,.17,.22,.62),(1053,.10,-.28,.65)]:
    add(day,resonant(f,1.38,attack=.008,decay=.41,partials=((1,1),(2.001,.11),(3.02,.05))),st,a,p)
for i in range(12):
    ts=.67+rng.uniform(0,.70)
    add(day,textured(.13,3000,8300,decay=.033,attack=.003),ts,rng.uniform(.009,.029),rng.uniform(-.8,.8))
day=master(tail(day,.16),-10.8)
# Full win: align to exact 8-second finale, climb 0-2.6; tape enters at 2.15, splits at 2.67;
# confetti 2.7-6.4; medal rotation settles at 4.42; card 3.6-4.75.
win=blank(8)
# Low air and a climbing, filtered continuous tone.
add(win,textured(2.69,110,2100,'swell'),0,.075)
add(win,slide(2.65,158,410),0.02,.12)
add(win,slide(1.50,430,923),1.17,.057,-.23)
add(win,textured(.65,620,5000,'swell'),2.09,.14)
# Soft body hit / ribbon rupture, broad band but never a sharp full-scale bang
add(win,resonant(123,.78,attack=.009,decay=.24,partials=((1,1),(1.97,.25),(2.83,.08)),drop=.2),2.68,.38)
add(win,textured(.23,800,6800,decay=.055,attack=.003),2.67,.23,-.24)
add(win,textured(.19,1200,4600,decay=.057,attack=.004),2.73,.15,.30)
# One widening nonmelodic sonority, three original inharmonic bell partials staggered to suggest expansion.
for f,a,p,st in [(349,.31,-.19,2.72),(475,.19,.25,2.80),(704,.14,-.25,2.89),(951,.09,.45,3.02)]:
    add(win,resonant(f,3.02,attack=.025,decay=.86,partials=((1,1),(2.013,.18),(3.137,.06),(4.78,.014))),st,a,p)
for i in range(26):
    t=2.80+rng.uniform(0,2.14)
    add(win,textured(.15,2850,9100,decay=.039,attack=.006),t,rng.uniform(.012,.046),rng.uniform(-.95,.95))
# Badge lock / settle as a tiny distinct double-metal tap; no additional full-volume blast.
for f,a,p,st in [(704,.15,-.13,4.32),(1137,.11,.29,4.38),(1451,.05,-.23,4.40)]:
    add(win,resonant(f,1.9,attack=.007,decay=.46,partials=((1,1),(2.134,.12),(3.55,.025))),st,a,p)
# leave an intentional pause before recap; silence at the final card.
win=master(tail(win,.22),-8.3)
for name,y in [('01-Check-In.wav',check),('02-Day-Complete.wav',day),('03-Challenge-Finish.wav',win),('04-Timer-Done.wav',timer)]:save(name,y)
# A/B listening reel: one sample at a time with consistent actual gain. Separate tracks included.
# sequence 0.45 check-in; 2.0 day; 5.0 challenge; 14 timer
reel=blank(16)
for y,t in [(check,.45),(day,2),(win,5),(timer,14)]:add(reel,y,t)
save('Summit-Sound-Review.wav',reel)
for n,y in [('check',check),('day',day),('challenge',win),('timer',timer),('reel',reel)]:
    print(n,len(y)/SR,'sec', 'peak',round(20*np.log10(np.max(abs(y))),2),'dBFS','active rms',round(20*np.log10(np.sqrt(np.mean(y[np.max(abs(y),axis=1)>.001]**2))),2),'dBFS')

