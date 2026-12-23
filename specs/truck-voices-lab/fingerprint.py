"""Finds trucks that sound too alike. Needs: python playwright with chromium, and a web server for this folder on port 8123."""
import asyncio, json, sys
from playwright.async_api import async_playwright as P
JS = r'''async () => {
 const L=__lab,SR=L.SR,out={};
 const feat=(chs,segs)=>{const f=[];const m=new Float32Array(chs[0].length);for(let i=0;i<m.length;i++)m[i]=(chs[0][i]+chs[1][i])/2;let tot=0;for(const v of m)tot+=v*v;const g=1/Math.sqrt(tot/m.length+1e-12);
  for(const [a,b] of segs){const s=m.subarray(a*SR|0,b*SR|0),bands=[];for(let k=0;k<22;k++){const fc=45*2**(k*.36),w=2*Math.PI*fc/SR,al=Math.sin(w)/(2*3.5),a0=1+al,b0=al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0,e=0;for(let i=0;i<s.length;i++){const x=s[i]*g,y=b0*(x-x2)-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;e+=y*y}bands.push(Math.max(-45,10*Math.log10(e/s.length+1e-9)))}
   const h=SR/400|0,env=[];for(let i=0;i+h<=s.length;i+=h){let q=0;for(let j=0;j<h;j++)q+=Math.abs(s[i+j]*g);env.push(q/h)}const mean=env.reduce((x,y)=>x+y,0)/env.length,mod=[];for(const mf of [4,6,9,13,20,30,45,70,100]){let c=0,d=0;env.forEach((v,i)=>{const p=2*Math.PI*mf*i/400,w=.5-.5*Math.cos(2*Math.PI*i/env.length);c+=(v-mean)*w*Math.cos(p);d+=(v-mean)*w*Math.sin(p)});mod.push(20*Math.log10(Math.hypot(c,d)/env.length/mean+.01))}
   f.push({bands,mod})}return f};
 for(const t of [...L.TRUCKS,{id:'TODAY',engines:[L.TODAY.engine,L.TODAY.engine],nitros:[L.TODAY.nitro,L.TODAY.nitro]}])for(const v of [0,1]){
  const e=t.engines[v],c=new L.EngineCore(SR,3);c.set(e);const a=[0,1].map(()=>new Float32Array(SR*5));let N=128;for(let i=0;i+N<=SR*5;i+=N){const T=i/SR,q=T<1.2?0:T<3.6?(T-1.2)/2.4:Math.max(0,1-(T-3.6)*.6);c.targetRpm=e.rpm[0]+(e.rpm[1]-e.rpm[0])*q;c.targetLoad=T>1.2&&T<3.6?1:0;c.process(a[0].subarray(i,i+N),a[1].subarray(i,i+N),N)}
  const b=L.nBufs(t.nitros[v]),tr=await L.nTrim(t.nitros[v],b),o=new OfflineAudioContext(2,SR*2.6,SR),h=L.startSound(o,o.destination,'nitro',t.nitros[v],b,{at:0,trim:tr,force:1});h.stop(1.9);const r=await o.startRendering();
  out[t.id+(v?'B':'A')]={e:feat(a,[[.2,1.2],[1.4,2.3],[2.6,3.6],[3.65,4.6]]),n:feat([r.getChannelData(0),r.getChannelData(1)],[[0,.35],[.5,1.9],[1.95,2.5]]),etrim:await L.eTrim(e)}}
 return out}'''
def dist(a, b):
    d = 0
    for x, y in zip(a, b):
        d += (sum((p-q)**2 for p, q in zip(x['bands'], y['bands']))/22)**.5 + 0.5*(sum((p-q)**2 for p, q in zip(x['mod'], y['mod']))/9)**.5
    return d/len(a)
async def main():
    async with P() as p:
        b = await p.chromium.launch(); g = await b.new_page(); await g.goto('http://localhost:8123/'); await g.wait_for_function('window.__lab')
        F = await g.evaluate(JS); await b.close()
    for v in 'AB':
        ids = [k for k in F if k.endswith(v)]
        for part, name in (('e', 'engine'), ('n', 'nitro')):
            L = sorted((dist(F[x][part], F[y][part]), x[:-1], y[:-1]) for i, x in enumerate(ids) for y in ids[i+1:] if 'TODAY' not in x+y)
            print(f'{name} {v}: median {L[len(L)//2][0]:.1f} dB, closest:', '; '.join(f'{a}/{c} {d:.1f}' for d, a, c in L[:7]))
            if v == 'A':
                for grp in (('bully','gladiator'),('junkburner','hades'),('thunder','mammoth'),('mammoth','demolisher'),('thunder','demolisher'),('nomad','demolisher')): print('   risk pair', *grp, next(f'{d:.1f}' for d, a, c in L if {a, c} == set(grp)))
if __name__ == '__main__': asyncio.run(main())
