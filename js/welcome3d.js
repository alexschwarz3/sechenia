// Знакомство, такт «плоскость»: настоящий 3D-куб, сквозь него идёт светящаяся плоскость.
// Прокрутка ведёт плоскость, и сечение меняется на глазах: треугольник → четырёхугольник → пятиугольник → шестиугольник.
// Потом плоскость разрезает куб, а в конце сцена становится нашим чертежом — светлый лист, подписи вершин.
// Куб крутится пальцем (по горизонтали). WELCOME3D.create(stage) → {set(p), dispose()} или null, если WebGL нет.
const WELCOME3D=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),win=(v,a,b)=>clamp((v-a)/(b-a),0,1),sm=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
  const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2]);return [v[0]/l,v[1]/l,v[2]/l];};
  // the path of the plane: [normal, offset] — checked so the number of sides only grows 3→4→5→6 on the way
  const K=[[[1,1,1],1.62],[[1,1,1],1.2],[[1,1,1],1.08],[[.15,1,.45],.85],[[.15,1,.45],.72],[[.6,1,.5],.45],[[.6,1,.5],.36],[[1,1,1],0],[[1,1,1],0]].map(([n,d])=>[nrm(n),d]);
  // scroll position of each key
  const KP=[0,.1,.17,.27,.34,.44,.51,.61,1];
  const planeAt=p=>{let i=0;while(i<KP.length-2&&p>KP[i+1])i++;const t=sm(win(p,KP[i],KP[i+1])),a=K[i],b=K[i+1];
    return {n:nrm([0,1,2].map(k=>mix(a[0][k],b[0][k],t))),d:mix(a[1],b[1],t)};};
  // the cube: A B C D below, A1 B1 C1 D1 above; y is up, z looks at the viewer
  const V={A:[-1,-1,1],B:[1,-1,1],C:[1,-1,-1],D:[-1,-1,-1],A1:[-1,1,1],B1:[1,1,1],C1:[1,1,-1],D1:[-1,1,-1]};
  const EDGES=[['A','B'],['B','C'],['C','D'],['D','A'],['A1','B1'],['B1','C1'],['C1','D1'],['D1','A1'],['A','A1'],['B','B1'],['C','C1'],['D','D1']];
  const WORD={3:['3','стороны','Треугольник'],4:['4','стороны','Четырёхугольник'],5:['5','сторон','Пятиугольник'],6:['6','сторон','Шестиугольник']};
  // the section polygon of the plane n·x=d, its corners in order around the centre
  function section(n,d){const pts=[];
    for(const [a,b] of EDGES){const A=V[a],B=V[b],sa=A[0]*n[0]+A[1]*n[1]+A[2]*n[2]-d,sb=B[0]*n[0]+B[1]*n[1]+B[2]*n[2]-d;
      if((sa>0)!==(sb>0)&&sa!==sb){const t=sa/(sa-sb);pts.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t]);}}
    if(pts.length<3)return pts;
    const c=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/pts.length);
    const ax=Math.abs(n[0])<.9?[1,0,0]:[0,1,0];
    const u=nrm([n[1]*ax[2]-n[2]*ax[1],n[2]*ax[0]-n[0]*ax[2],n[0]*ax[1]-n[1]*ax[0]]),v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
    const ang=p=>{const q=[p[0]-c[0],p[1]-c[1],p[2]-c[2]];return Math.atan2(q[0]*v[0]+q[1]*v[1]+q[2]*v[2],q[0]*u[0]+q[1]*u[1]+q[2]*u[2]);};
    return pts.sort((a,b)=>ang(a)-ang(b));}

  async function create(stage){
    let T,LS2,LSG,LM,EC,RP,UB,OP;
    try{T=await import('three');
      [{LineSegments2:LS2},{LineSegmentsGeometry:LSG},{LineMaterial:LM},{EffectComposer:EC},{RenderPass:RP},{UnrealBloomPass:UB},{OutputPass:OP}]=await Promise.all([
        import('three/addons/lines/LineSegments2.js'),import('three/addons/lines/LineSegmentsGeometry.js'),import('three/addons/lines/LineMaterial.js'),
        import('three/addons/postprocessing/EffectComposer.js'),import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),import('three/addons/postprocessing/OutputPass.js')]);}catch(e){return null;}
    let R;try{R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){return null;}
    const dpr=Math.min(2,devicePixelRatio||1);R.setPixelRatio(dpr);R.localClippingEnabled=true;
    R.domElement.className='w3-canvas';stage.prepend(R.domElement);
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,100);
    const DARK=new T.Color('#0b0b12'),PAPER=new T.Color('#f5f5f7');scene.background=DARK.clone();
    scene.add(new T.HemisphereLight(0xffffff,0x40404a,1.1));const sun=new T.DirectionalLight(0xffffff,1.6);sun.position.set(3,6,4);scene.add(sun);
    const comp=new EC(R);comp.addPass(new RP(scene,cam));const bloom=new UB(new T.Vector2(256,256),.5,.4,.3);comp.addPass(bloom);comp.addPass(new OP());
    const res=new T.Vector2(1,1),edgePos=EDGES.flatMap(([a,b])=>[...V[a],...V[b]]);
    // two halves of the cube, each clipped by the plane; before the cut they make one whole cube
    const halves=[1,-1].map(sg=>{
      const g=new T.Group(),clip=new T.Plane(new T.Vector3(0,1,0),0);
      const faceM=new T.MeshStandardMaterial({color:0x9aa3c7,transparent:true,opacity:.1,roughness:.35,metalness:0,depthWrite:true,
        polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,clippingPlanes:[clip]});
      const faces=new T.Mesh(new T.BoxGeometry(2,2,2),faceM);faces.renderOrder=2;g.add(faces);
      const lg=new LSG();lg.setPositions(edgePos);
      const frontM=new LM({color:0xffffff,linewidth:2.2,transparent:true,clippingPlanes:[clip],depthFunc:T.LessEqualDepth});
      const front=new LS2(lg,frontM);front.renderOrder=3;g.add(front);
      const backM=new LM({color:0xffffff,linewidth:1.4,transparent:true,opacity:.32,dashed:true,dashSize:.09,gapSize:.07,depthWrite:false,clippingPlanes:[clip],depthFunc:T.GreaterDepth});
      const back=new LS2(lg,backM);back.computeLineDistances();back.renderOrder=4;g.add(back);
      // the cut face of this half
      const capG=new T.BufferGeometry();capG.setAttribute('position',new T.BufferAttribute(new Float32Array(6*3*3),3));
      const capM=new T.MeshBasicMaterial({color:0xff4d6d,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false});
      const cap=new T.Mesh(capG,capM);cap.renderOrder=0;cap.frustumCulled=false;g.add(cap);
      scene.add(g);return {sg,g,clip,faceM,frontM,backM,capG,capM,cap};});
    // the outline of the section and its corners — they glow
    const olG=new LSG();olG.setPositions(new Array(36).fill(0));
    const olM=new LM({color:0xff6b86,linewidth:3.2,transparent:true,depthTest:false});const outline=new LS2(olG,olM);outline.renderOrder=6;outline.frustumCulled=false;scene.add(outline);
    const dots=new T.InstancedMesh(new T.SphereGeometry(.05,16,12),new T.MeshBasicMaterial({color:0xffd0da,depthTest:false,transparent:true}),6);dots.renderOrder=7;dots.frustumCulled=false;scene.add(dots);
    // the plane: a soft sheet in the site's accent colour, with a fine grid and fading edges
    const plM=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{a:{value:1},col:{value:new T.Color('#f26b3a')}},
      vertexShader:'varying vec2 vu;void main(){vu=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 vu;uniform float a;uniform vec3 col;void main(){vec2 q=vu*2.-1.;float r=length(q),f=1.-smoothstep(.45,1.,r);
        vec2 g=abs(fract(vu*14.)-.5);float gl=1.-smoothstep(0.,.04,min(g.x,g.y));gl_FragColor=vec4(col*(1.+gl*.5),(.07+gl*.07)*f*a);}`});
    const plane=new T.Mesh(new T.PlaneGeometry(5.4,5.4),plM);plane.renderOrder=1;scene.add(plane);
    // the labels of the vertices: they come in at the end, when the scene turns into our drawing
    const lab=document.createElement('div');lab.className='w3-labels';
    lab.innerHTML=Object.keys(V).map(k=>`<i data-v="${k}">${k[0]}${k[1]?'<sub>1</sub>':''}</i>`).join('');stage.appendChild(lab);
    const labs=[...lab.children];
    // the text
    const cap=document.createElement('div');cap.className='w3-text';
    cap.innerHTML=`<p class="w3-say w3-s0">Возьмём куб и проведём<br>через него плоскость</p>
      <div class="w3-shape"><b class="w3-n">3</b><span><em class="w3-sides">стороны</em><strong class="w3-word">Треугольник</strong></span></div>
      <p class="w3-say w3-s1">Плоскость разрезает куб.<br>Срез — это и есть <span>сечение</span></p>
      <div class="w3-end"><h2>На сайте ты научишься строить его сам</h2><p>Не угадывать, а строить: по шагам, на чертеже, с объяснением каждого хода</p>
        <button class="btn primary w3-go">Показать, как</button></div>
      <p class="w3-drag">Крути куб пальцем</p>`;
    stage.appendChild(cap);
    const $=s=>cap.querySelector(s),shapeEl=$('.w3-shape'),nEl=$('.w3-n'),sidesEl=$('.w3-sides'),wordEl=$('.w3-word');
    // the finger turns the cube; the scroll stays vertical
    let uy=0,vy=0,down=null;const sc=stage.closest('.w-scroll')||stage;
    const pd=e=>{down={x:e.clientX,t:performance.now()};},pm=e=>{if(!down)return;const dx=e.clientX-down.x;down.x=e.clientX;uy+=dx*.008;vy=dx*.008;},pu=()=>{down=null;};
    sc.addEventListener('pointerdown',pd);addEventListener('pointermove',pm);addEventListener('pointerup',pu);addEventListener('pointercancel',pu);
    const size=()=>{const w=stage.clientWidth,h=stage.clientHeight;R.setSize(w,h,false);comp.setSize(w,h);bloom.resolution.set(w/2,h/2);res.set(w*dpr,h*dpr);
      [olM,...halves.flatMap(h=>[h.frontM,h.backM])].forEach(m=>m.resolution.set(w*dpr,h*dpr));cam.aspect=w/h;cam.updateProjectionMatrix();};
    size();addEventListener('resize',size);
    let target=0,cur=0,lastN=0,flash=0,raf=0,alive=true;const t0=performance.now();
    const col=new T.Color(),cWhite=new T.Color('#ffffff'),cInk=new T.Color('#1c1c1e'),cGrey=new T.Color('#8e8e93'),cGlass=new T.Color(0x9aa3c7),cPaperFace=new T.Color('#d6d6dc'),cHot=new T.Color('#ff4d6d'),cSec=new T.Color('#d81e3c'),cSolid=new T.Color('#4a5070');
    const m4=new T.Matrix4(),v3=new T.Vector3(),q=new T.Quaternion(),Z=new T.Vector3(0,0,1);
    function frame(now){if(!alive)return;raf=requestAnimationFrame(frame);
      cur+=(target-cur)*.12;if(Math.abs(target-cur)<1e-4)cur=target;const p=cur;
      if(!down){uy+=vy;vy*=.92;}
      const cut=sm(win(p,.68,.8)),draw=sm(win(p,.84,.96)),born=sm(win(p,0,.06));
      // the camera: a slow turn with the scroll, plus the finger; at the end — our usual view of the drawing
      const fit=Math.max(1,.72/cam.aspect),yaw=mix(.62+p*1.1-cut*.35+Math.sin((now-t0)/4000)*.04,.48,draw)+uy*(1-draw*.6),pitch=mix(.44+.12*cut,.36,draw),dist=(mix(mix(10.5,9.4,born),10.6,draw)+cut*1.6)*fit;
      cam.fov=mix(30,24,draw);cam.updateProjectionMatrix();
      cam.position.set(Math.sin(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist+mix(.15,0,draw),Math.cos(yaw)*Math.cos(pitch)*dist);cam.lookAt(0,mix(-.75,-.6,draw)*Math.min(1.4,fit*.8)+cut*.35*(1-draw),0);
      // the plane and the section
      const {n,d}=planeAt(p),N=new T.Vector3(...n),poly=section(n,d),k=poly.length;
      if(k!==lastN&&k>=3){if(lastN)flash=1;lastN=k;const w=WORD[k];nEl.textContent=w[0];sidesEl.textContent=w[1];wordEl.textContent=w[2];
        shapeEl.classList.remove('pop');void shapeEl.offsetWidth;shapeEl.classList.add('pop');}
      flash*=.9;
      const lift=cut*(1-draw)*1.35;
      // the top half goes up and a little along the normal — like a lid, so the cut face opens towards the eye
      const mv=new T.Vector3(0,1,0).add(N.clone().multiplyScalar(.6)).normalize().multiplyScalar(lift),off=N.dot(mv);
      halves.forEach(h=>{const up=h.sg===1;h.g.position.copy(up?mv:v3.set(0,0,0));
        // this half keeps the side sg·(n·x−d) ≥ 0, moved with the half
        h.clip.normal.copy(N).multiplyScalar(h.sg);h.clip.constant=-h.sg*(d+(up?off:0));
        const pos=h.capG.attributes.position.array;pos.fill(0);
        for(let i=1;i+1<k;i++){[poly[0],poly[i],poly[i+1]].forEach((pt,j)=>{pos.set(pt,(i-1)*9+j*3);});}
        h.capG.attributes.position.needsUpdate=true;h.capG.setDrawRange(0,Math.max(0,(k-2)*3));h.capG.computeBoundingSphere();
        h.faceM.opacity=mix(mix(.1,.96,cut),.38,draw);h.faceM.color.copy(cGlass).lerp(cSolid,cut).lerp(cPaperFace,draw);
        h.frontM.color.copy(cWhite).lerp(cInk,draw);h.frontM.linewidth=mix(2.2,1.8,draw);
        h.backM.color.copy(cWhite).lerp(cGrey,draw);h.backM.opacity=mix(.32,.6,draw)*(1-cut*(1-draw));
        h.capM.color.copy(cHot).lerp(cSec,draw);h.capM.opacity=mix(mix(.26,.9,cut),.3,draw)*(k>=3?1:0);});
      const segs=[];for(let i=0;i<k;i++){segs.push(...poly[i],...poly[(i+1)%k]);}
      while(segs.length<36)segs.push(0,0,0,0,0,0);
      olG.setPositions(segs);olM.color.copy(cHot).lerp(cSec,draw).lerp(cWhite,flash*.6*(1-draw));olM.linewidth=mix(3.2,2.4,draw)+flash*2;olM.opacity=(k>=3?1:0)*(1-cut*(1-draw));
      for(let i=0;i<6;i++){const pt=poly[i];const s=pt?(1+flash*.8)*(1-cut*(1-draw))*mix(1,.7,draw):0;m4.compose(v3.set(...(pt||[0,0,0])),q.identity(),new T.Vector3(s,s,s));dots.setMatrixAt(i,m4);}
      dots.instanceMatrix.needsUpdate=true;dots.material.color.set(draw>.5?'#d81e3c':'#ffd0da');
      // the sheet lies in the plane, centred at the point of the plane nearest to the centre of the cube
      plane.position.copy(N).multiplyScalar(d);plane.quaternion.setFromUnitVectors(Z,N);plM.uniforms.a.value=born*(1-cut);
      // the whole scene turns from night to paper
      scene.background.copy(DARK).lerp(PAPER,draw);bloom.strength=.55*(1-draw)+flash*.5;
      halves.forEach(h=>{h.g.scale.setScalar(mix(.6,1,born));});outline.scale.setScalar(mix(.6,1,born));dots.scale.setScalar(mix(.6,1,born));
      comp.render();
      // the labels follow the vertices
      const W=stage.clientWidth,H=stage.clientHeight;lab.style.opacity=draw.toFixed(3);
      if(draw>0)labs.forEach(e=>{const P=V[e.dataset.v];v3.set(P[0]*1.13,P[1]*1.1,P[2]*1.13).project(cam);e.style.transform=`translate(${((v3.x+1)/2*W).toFixed(1)}px,${((1-v3.y)/2*H).toFixed(1)}px) translate(-50%,-50%)`;});
      // the words
      const s0=win(p,.0,.03)*(1-win(p,.07,.1)),sh=win(p,.1,.13)*(1-win(p,.64,.68)),s1=win(p,.72,.76)*(1-win(p,.82,.85)),en=sm(win(p,.9,.97));
      $('.w3-s0').style.opacity=(p<.02?1:s0).toFixed(3);shapeEl.style.opacity=sh.toFixed(3);$('.w3-s1').style.opacity=s1.toFixed(3);
      const end=$('.w3-end');end.style.opacity=en.toFixed(3);end.style.transform=`translateY(${((1-en)*24).toFixed(1)}px)`;end.classList.toggle('on',en>.6);
      $('.w3-drag').style.opacity=(win(p,.12,.16)*(1-win(p,.3,.36))*.8).toFixed(3);
      stage.classList.toggle('w3-light',draw>.5);
    }
    raf=requestAnimationFrame(frame);
    return {set(p){target=p;},go:cap.querySelector('.w3-go'),
      dispose(){alive=false;cancelAnimationFrame(raf);removeEventListener('resize',size);removeEventListener('pointermove',pm);removeEventListener('pointerup',pu);removeEventListener('pointercancel',pu);
        sc.removeEventListener('pointerdown',pd);R.dispose();R.forceContextLoss&&R.forceContextLoss();}};
  }
  return {create,section,planeAt};
})();
