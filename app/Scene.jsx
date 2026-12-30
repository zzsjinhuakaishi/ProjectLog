// The landscape is decorative. All data is painted separately in the DOM.
function Artwork(){
 let seed=70
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function edge(points,scale=1){
  function line([x,y],[a,b]){
   if(a-x<2)return 'L'+a.toFixed(1)+' '+b.toFixed(1)
   let p=[(x+a)/2,(y+b)/2+(rand()-.48)*Math.min(a-x,25)*scale]
   return line([x,y],p)+line(p,[a,b])
  }
  return 'M'+points[0].join(' ')+points.slice(1).map((p,i)=>line(points[i],p)).join('')
 }
 const ridge=(p,c,base,s=.42)=><path d={edge(p,s)+'V'+base+'H'+p[0][0]+'Z'} fill={c}/>
 return <svg className="scene" viewBox="0 0 770 260" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 {[
 ['sky','#bbdcff','#f0f8ff'],['far','#86bbef','#e7f5ff'],['mid','#5495de','#bcdfff'],['blue','#3877c9','#97caff'],['high','#215eaf','#589aeb'],['near','#174f9e','#3b86de'],['fog','#f3f9ff','#f3f9ff'],['lake','#ebf7ff','#9bcdf7'],['sun','#ffbb77','#ffebcc']
 ].map(([id,a,b])=><linearGradient id={id} key={id} x2="0" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b} stopOpacity={id==='fog'?0:1}/></linearGradient>)}
 <linearGradient id="fade"><stop stopColor="#eff6ff"/><stop offset=".18" stopColor="#eff6ff" stopOpacity=".97"/><stop offset=".46" stopColor="#eff6ff" stopOpacity=".2"/><stop offset=".7" stopColor="#eff6ff" stopOpacity="0"/></linearGradient>
 <radialGradient id="glow"><stop stopColor="#fff4db" stopOpacity=".9"/><stop offset="1" stopColor="#fff9f0" stopOpacity="0"/></radialGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H770V215H0z"/>
 <ellipse cx="505" cy="81" rx="192" ry="111" fill="url(#glow)"/><circle cx="505" cy="81" r="27" fill="url(#sun)"/>
 <g fill="#fff" opacity=".55"><path d="M312 66q16-6 40-5 22-20 47-6 21-3 38 7l35 4M546 32q40 0 72-10 7-12 36-9 27-7 44 9l72 10M212 98l317-10-51 5 96 5"/></g>
 {ridge([[0,130],[196,105],[267,131],[345,85],[389,99],[418,117],[457,110],[479,118],[555,76],[595,91],[646,53],[690,79],[739,48],[770,35]],'url(#far)',206)}
 {ridge([[0,166],[190,145],[250,124],[287,138],[330,120],[380,145],[433,135],[468,154],[535,125],[574,111],[625,80],[670,84],[713,54],[770,24]],'url(#mid)',203)}
 {ridge([[0,167],[149,142],[218,123],[294,147],[326,139],[391,157],[444,168],[509,170],[544,158],[633,111],[673,115],[703,99],[750,87],[770,83]],'url(#blue)',204)}
 <path d="M0 169H770v48H0Z" fill="url(#fog)" opacity=".35"/>
 <path d="M0 195H770V260H0Z" fill="url(#lake)"/>
 {ridge([[0,156],[165,157],[234,138],[272,157],[294,155],[339,179],[371,176],[428,192],[480,196]],'url(#blue)',197,.26)}
 {ridge([[496,198],[554,182],[582,183],[615,166],[659,150],[708,103],[729,110],[770,90]],'url(#high)',199)}
 {ridge([[0,190],[190,146],[244,177],[281,183],[308,201],[330,200],[399,216]],'url(#mid)',217,.27)}
 {Array.from({length:105},(_,i)=><path key={i} stroke={i%4===0?'#6ba7df':'#fff'} opacity={.1+rand()*.55} strokeWidth={rand()*1.7} d={'M'+(rand()*570+190)+' '+(199+rand()*60)+'h'+(rand()*60)}/>)}
 {ridge([[567,227],[595,220],[624,220],[669,203],[700,170],[741,155],[770,140]],'url(#near)',228,.32)}
 <g transform="translate(492 214)"><path d="M-14 0h30l-6 4H-9z" fill="#1e5290"/><path d="M0-31V-2H-12Q-3-17 0-31" fill="#fefcff"/><path d="M2-24V-2H12Z" fill="#4673a5"/><path d="M0-32V1" stroke="#234776" strokeWidth="1.1"/><path d="M-11 6h26l-8 2H-7l11 3h-6" fill="#548ec1" opacity=".6"/></g>
 <g fill="none" stroke="#355c8d" strokeLinecap="round" strokeWidth="1.6">{[[390,62,1],[421,45,1.2],[446,57,.64],[371,86,.62],[407,73,.65]].map(([x,y,s])=><path key={x} transform={'translate('+x+' '+y+') scale('+s+') rotate(-10)'} d="M-8-3 Q-2-2 0 2 Q2-3 8-5"/>)}</g>
 {ridge([[657,260],[672,254],[696,250],[715,242],[741,239],[770,224]],'#2158a5',260,.17)}
 <path fill="url(#fade)" d="M0 0H770V260H0z"/>
 </svg>
}
export default Artwork
