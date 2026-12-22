import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from pathlib import Path
import re,io
import xml.etree.ElementTree as ET
mpl.rcParams.update({'svg.fonttype':'none','svg.hashsalt':'Neuroethics2027','font.family':'DejaVu Sans'})
base=Path(__file__).parent.parent/'assets'
def save(fig,n):
    buf=io.StringIO()
    fig.savefig(buf,format="svg",transparent=True,metadata={'Date':None})
    s=buf.getvalue()
    s=s[s.index('<svg '):]
    s=re.sub(r'<metadata>[\s\S]*?</metadata>','',s)
    s=re.sub(r'<!--.*?-->','',s,flags=re.S)
    s=re.sub(r'id="([^"]+)"',lambda m:'id="'+n+'_'+m.group(1)+'"',s)
    s=s.replace('url(#','url(#'+n+'_').replace('href="#','href="#'+n+'_')
    s=re.sub(r'<style.*?</style>','',s,flags=re.S)
    s=s.replace('DejaVu Sans','Red Hat Text')
    (base/(n+'.svg')).write_text(s.strip())
    plt.close(fig)
def blank(w,h):
    fig=plt.figure(figsize=(w/72,h/72))
    ax=fig.add_axes((0,0,1,1))
    ax.set_xlim(0,w); ax.set_ylim(h,0); ax.axis('off')
    return fig,ax
# Revah et al. Nature 610, Fig. 5j,k and accompanying report. Each row represents nine animals. 
fig,ax=blank(1120,296)
for row, (desc,pct,num) in enumerate([('Experimental',89,8),('Control',0,0)]):
    y=78+row*140
    ax.text(0,y,desc,fontsize=29,va='center',color='#191c23',weight='medium')
    for j in range(9):
        dot=ax.scatter(270+j*70,y,s=1680,edgecolors='#00786f' if j<num else '#a7b3b9',facecolors='#00786f' if j<num else 'white',lw=2.3,zorder=3)
        dot.set_gid('dot'+str(j+9*row))
    ax.text(1120,y-3,str(pct)+'%',ha='right',va='center',fontsize=66,weight='bold',color='#006e67' if not row else '#34434b')
ax.plot([0,1120],[148,148],lw=0.85,color='#d0d5d9')
save(fig,'learning')
# Hypothetical stimuli, no physiological data. Time and amplitude are schematic.
def curve(seq):
    x=np.arange(0,840,.5)
    y=sum((np.exp(-.5*((x-t)/4.3)**2)-.29*np.exp(-.5*((x-t-10)/6.7)**2)) for t in seq)
    return x,y
fig,ax=blank(1100,246)
for i,(label,col) in enumerate([('Culture A','#00776c'),('Culture B','#265ca0')]):
    y=73+i*117
    ax.text(0,y-7,label,fontsize=26,weight='semibold',color=col,va='center')
    ax.hlines(y,190,1030,colors='#bfc9cd',lw=1,linestyles='dotted')
    for j,seq in enumerate([[45,95,215,295,352,517,600,643,743],[45,95,215,295,352,408,440,714,783]]):
        x,z=curve(seq)
        line,=ax.plot(x+190,y-44*z,color=col,lw=3.0,solid_capstyle='round',zorder=4)
        line.set_gid('row'+str(i)+'seq'+str(j))
    ax.scatter(190+352,y,s=64,facecolor='#bd3528',edgecolor='white',zorder=5)
ax.axvline(542,0.12,0.94,lw=1.5,ls='--',color='#bd3528')
save(fig,'signals')
print(mpl.__version__)
# Significant calcium increases by region. Kim et al. Nature 642 (2025), Fig. 4e,f.
fig,ax=blank(1120,308)
for i,name in enumerate(['Sensory ganglia','Spinal cord','Thalamus','Cortex']):
    ax.text(360+i*215,33,name,fontsize=23,weight='medium',color='#37444d',ha='center',va='center')
for j,(name,yes) in enumerate([('Separate tissues',1),('Assembloid',4)]):
    y=116+122*j
    ax.text(0,y,name,fontsize=25,weight='medium',color='#151820',ha='left',va='center')
    for i in range(4):
        dot=ax.scatter(360+i*215,y,s=2510,facecolors='#00786f' if i<yes else 'white',edgecolors='#00786f' if i<yes else '#a7b3b9',linewidths=2.2)
        dot.set_gid('spot'+str(i+4*j))
ax.plot([0,1120],[177,177],lw=0.85,color='#d0d5d9')
save(fig,'response')

