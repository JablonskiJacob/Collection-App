// Search for four sustained edges on a small, upright copy of the photo.
function detectCard({width:w,height:h,data}){
 if(Math.min(w,h)<80)return null
 function edges(vertical,far){
   const n=vertical?w:h,m=vertical?h:w,step=vertical?4:w*4
   const strength=new Uint8Array(n*m)
   for(let t=0;t<m;t++)for(let x=2;x<n-2;x++){
     const i=vertical?4*(t*w+x):4*(x*w+t)
     let diff=0
     for(let k=i;k<i+3;k++)diff+=Math.abs(data[k-step]-data[k+step])
     strength[t*n+x]=Math.min(60,Math.max(0,diff/3-9))
   }
   const lines=[]
   for(let d=3;d<n*.34;d++){
     const center=far?n-d:d
     let best={score:0}
     for(let a=-20;a<=20;a++){
       let score=0,hits=0
       for(let j=-30;j<=30;j++){
         const y=Math.floor(m*(.5+j/150)),x=Math.round(center+a*.01*(y-m/2))
         if(x<2||x>=n-2)continue
         const i=y*n+x,s=Math.max(strength[i],.8*strength[i-1],.8*strength[i+1])
         score+=s
         if(s>=12)hits++
       }
       if(hits>=32&&score>best.score)best={score,center,slope:a*.01}
     }
     if(best.score)lines.push(best)
   }
   const keep=[]
   for(const line of lines.sort((a,b)=>b.score-a.score)){
     if(keep.every(l=>Math.abs(l.center-line.center)>n*.023))keep.push(line)
     if(keep.length===7)break
   }
   return keep
 }
 const L=edges(true,false),R=edges(true,true),T=edges(false,false),B=edges(false,true)
 function corner(v,hz){
   const x=(v.center+v.slope*(hz.center-h/2-hz.slope*w/2))/(1-v.slope*hz.slope)
   return [x/w,(hz.center+hz.slope*(x-w/2))/h]
 }
 let best=-Infinity,result=null
 for(const l of L)for(const r of R)for(const t of T)for(const b of B){
   const width=r.center-l.center,height=b.center-t.center
   const ratio=Math.abs(Math.log(Math.max(width,height)/Math.min(width,height)*5/7))
   if(ratio>.145||width*height<w*h*.18)continue
   const tilt=Math.abs(l.slope+r.slope+t.slope+b.slope)
   const offset=Math.abs((l.center+r.center)/w-1)+Math.abs((t.center+b.center)/h-1)
   const score=(l.score+r.score+t.score+b.score)/3660-9*ratio-2*tilt-1.8*offset
   if(score<=best)continue
   const p=[corner(l,t),corner(r,t),corner(r,b),corner(l,b)]
   if(p.flat().some(v=>v<0||v>1))continue
   best=score
   result=p
 }
 return result
}
// Limit tonal changes and estimate color cast from near-neutral light pixels.
function enhanceCard({width,height,data}){
 const hist=new Uint32Array(256),white=[0,0,0]
 let count=0
 for(let i=0;i<data.length;i+=16){
   const r=data[i],g=data[i+1],b=data[i+2],y=(r+2*g+b)>>2
   hist[y]++
   if(y>150&&y<245&&Math.max(r,g,b)-Math.min(r,g,b)<24){
     white[0]+=r;white[1]+=g;white[2]+=b;count++
   }
 }
 function percentile(f){
   let n=Math.ceil(data.length/16)*f
   for(let i=0;i<256;i++)if((n-=hist[i])<=0)return i
   return 255
 }
 const low=percentile(.01),high=percentile(.99)
 const black=Math.min(22,low*.55),gain=Math.min(1.18,255/(Math.max(232,high)-black))
 const mean=(white[0]+white[1]+white[2])/3
 const balance=white.map(v=>count>100?Math.max(.96,Math.min(1.04,mean/v)):1)
 const raw=data.slice(),stride=width*4
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*stride+x*4
   const inside=x&&y&&x<width-1&&y<height-1
   for(let k=0;k<3;k++){
     const j=i+k,v=raw[j]
     const detail=inside?v-(raw[j-4]+raw[j+4]+raw[j-stride]+raw[j+stride])/4:0
     data[j]=(v-black)*gain*balance[k]+Math.max(-9,Math.min(9,detail*.35))
   }
 }
}
