// Вступление на WebGL (three.js + свечение): живой город из многогранников, который живёт по часам устройства.
// Листаешь — и непрерывно, как на сайтах Apple, играет один полёт камеры: с неба вниз по улице к площади,
// светящаяся плоскость режет куб по шестиугольнику, верх куба поднимается, видно сечение, камера взлетает,
// окна загораются волной, и вид вылетает прямо в карточку города на главной. Подписи проявляются и тают по ходу.
const INTRO3D=(()=>{
  const qs=new URLSearchParams(location.search);
  const forced=qs.get('intro')==='3d';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the story of the whole site: the town plays behind, real screens of the site float in front
  const BEATS=[ // a..b — fully shown; img — screens of the site (phone or card)
    {a:.00,b:.06,h:'Сечения',t:'Тренажёр по стереометрии для 10–11 класса и ЕГЭ. Бесплатно'},
    {a:.10,b:.17,h:'Курс с нуля',t:'13 тем и 125 коротких уроков: от «что такое ребро» до задания 14 ЕГЭ',img:[['path','card']]},
    {a:.21,b:.27,h:'Понятные уроки',t:'Немного теории, живая фигура, которую можно крутить, и сразу задание',img:[['lesson','phone']]},
    {a:.32,b:.39,h:'Строишь сам',t:'Ставишь точки и проводишь прямые на 3D-чертеже. Сайт проверяет каждый шаг и подсказывает'},
    {a:.44,b:.51,h:'Видно, что внутри',t:'Готовое сечение можно разрезать и рассмотреть его настоящую форму'},
    {a:.56,b:.62,h:'Тысячи задач',t:'Больше 6000 задач на 15 фигурах — 7 ступеней от простого к сложному',img:[['train','phone']]},
    {a:.66,b:.72,h:'Разбор по фото',t:'Сфотографируй задачу из учебника — сайт найдёт фигуру и покажет решение по шагам',img:[['solve','phone']]},
    {a:.76,b:.81,h:'Ничего не забудешь',t:'Задачи с ошибками вернутся через 1, 3 и 7 дней, а пройденные темы — на повторение',img:[['redo','card']]},
    {a:.85,b:.89,h:'Каждый день понемногу',t:'Цель дня, серия, задача дня, достижения и альбом найденных сечений',img:[['goal','card'],['album','card']]},
    {a:.925,b:.955,h:'Город растёт с тобой',t:'Каждая пройденная тема — новое здание в твоём городе'},
    {a:.98,b:1.2,h:'Начнём?',t:'Три коротких вопроса — и подберём, с чего начать'},
  ];
  let el,scroller,target=0,p=0,R=null,stop=false,done=null,t0=performance.now();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),win=(v,a,b)=>clamp((v-a)/(b-a),0,1),ease=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3),smooth=t=>t*t*(3-2*t);
  const rnd=(()=>{let s=11;return()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};})();
  // the time of day, like the town on the home screen (?hour=N to preview); a winter day is short
  const hourNow=()=>{const q=qs.get('hour');if(q!==null&&q!=='')return +q;const d=new Date();return d.getHours()+d.getMinutes()/60;};
  function daylight(h){if(h<7.6||h>=17.6)return 0;if(h<9.4)return smooth((h-7.6)/1.8);if(h>15.6)return smooth(1-(h-15.6)/2);return 1;}
  function golden(h){return Math.max(0,1-Math.abs(h-16.6)/1.2)+Math.max(0,1-Math.abs(h-8.4)/1)*.8;}

  async function build(canvas){
    const T=await import('three');
    const [{EffectComposer},{RenderPass},{UnrealBloomPass},{OutputPass}]=await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),import('three/addons/postprocessing/OutputPass.js')]);
    const small=Math.min(innerWidth,innerHeight)<700;
    const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    r.setPixelRatio(Math.min(small?1.6:2,devicePixelRatio||1));r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.localClippingEnabled=true;
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.1,500);
    // time of day → colours of the sky, fog and light
    const h=hourNow(),day=daylight(h),night=1-day,gold=day>0&&day<1?golden(h):0;
    const mixc=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
    const sky=[mixc(0x03030b,0x4b8fd8,day),mixc(0x0b0b26,0x8fc0ee,day),mixc(0x1c1a45,0xcfe3f6,day),mixc(0x4a3566,0xf4e7dc,day)];
    if(gold>0){sky[1].lerp(new T.Color(0x6a5a9a),gold*.4);sky[2].lerp(new T.Color(0xf08a6a),gold*.7);sky[3].lerp(new T.Color(0xffb26b),gold*.85);}
    // the sky is a dome: at the horizon it is exactly the colour of the fog, so there is no seam
    const fogC=sky[2].clone().lerp(sky[3],.25);
    scene.background=fogC.clone();
    const dome=new T.Mesh(new T.SphereGeometry(260,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
      uniforms:{c0:{value:sky[0]},c1:{value:sky[1]},c2:{value:fogC}},
      vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 c0,c1,c2;varying vec3 v;void main(){float y=max(v.y,0.);vec3 c=mix(c2,c1,smoothstep(0.,.18,y));c=mix(c,c0,smoothstep(.18,.7,y));gl_FragColor=vec4(c,1.);}'}));
    scene.add(dome);
    scene.fog=new T.FogExp2(fogC,.011-day*.004);r.toneMappingExposure=.68+day*.22;
    scene.add(new T.HemisphereLight(mixc(0x4a56b0,0xdfeeff,day),mixc(0x0c0a12,0x8a8070,day),.1+day*.75));
    const sun=new T.DirectionalLight(mixc(0x8ea6ff,0xfff1dc,day).lerp(new T.Color(0xffb27a),gold*.6),.32+day*1.9);
    sun.position.set(day>0?24:-18,day>0?14+day*20:30,day>0?-10:-12);sun.castShadow=true;sun.shadow.mapSize.set(small?1024:2048,small?1024:2048);
    Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:110});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;scene.add(sun);
    // soft round texture for glows, light pools, snow
    const glow=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);
      gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);})();
    // ground: snow, the cross of streets, the round plaza with a pedestal
    const ground=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:0xe3e8f5,roughness:.92}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
    const roadMat=new T.MeshStandardMaterial({color:mixc(0x9aa3c4,0xc3c9d8,day),roughness:.85});
    for(const [w,d] of [[7,90],[90,7]]){const m=new T.Mesh(new T.PlaneGeometry(w,d),roadMat);m.rotation.x=-Math.PI/2;m.position.y=.01;m.receiveShadow=true;scene.add(m);}
    const plaza=new T.Mesh(new T.CircleGeometry(8.4,64),new T.MeshStandardMaterial({color:0xeef1f9,roughness:.8}));plaza.rotation.x=-Math.PI/2;plaza.position.y=.02;plaza.receiveShadow=true;scene.add(plaza);
    const ped=new T.Mesh(new T.CylinderGeometry(2.7,2.9,.28,48),new T.MeshStandardMaterial({color:0xcfd5e6,roughness:.5}));ped.position.y=.14;ped.receiveShadow=ped.castShadow=true;scene.add(ped);
    // the town: soft pastel polyhedra with snow on their roofs
    const PAL=[0xf0e9de,0xe3e9f4,0xe9e3f1,0xf3e6da,0xdde6ef,0xece9e4];
    const mats=PAL.map(c=>new T.MeshStandardMaterial({color:c,roughness:.6,flatShading:true})),capMat=new T.MeshStandardMaterial({color:0xf8faff,roughness:.9});
    const wins=[],lots=[];
    for(let gx=-9;gx<=9;gx++)for(let gz=-11;gz<=6;gz++){const x=gx*4.4,z=gz*4.4;if(Math.abs(x)<4||Math.abs(z)<4)continue;const dd=Math.hypot(x,z);if(dd>42||dd<9.5)continue;lots.push([x+(rnd()-.5)*.9,z+(rnd()-.5)*.9,dd]);}
    const at=(m,y)=>{m.position.y=y;return m;};
    lots.forEach(([x,z,dd],i)=>{const kind=rnd(),w=1.8+rnd()*1.5,d=1.8+rnd()*1.5,mat=mats[i%mats.length];
      let hgt=dd<14?1.8+rnd()*2.6:dd<24?3+rnd()*6:4+rnd()*9,mesh;const extra=[];
      if(kind<.46){mesh=new T.Mesh(new T.BoxGeometry(w,hgt,d),mat);extra.push(at(new T.Mesh(new T.BoxGeometry(w+.06,.12,d+.06),capMat),hgt+.06));}
      else if(kind<.62){hgt+=2;mesh=new T.Mesh(new T.BoxGeometry(w*.72,hgt,d*.72),mat);const roof=new T.Mesh(new T.ConeGeometry(w*.56,2,4),capMat);roof.rotation.y=Math.PI/4;extra.push(at(roof,hgt+1));}
      else if(kind<.74){mesh=new T.Mesh(new T.ConeGeometry(w*.78,hgt*.85,4),mat);mesh.rotation.y=Math.PI/4;hgt*=.85;}
      else if(kind<.86){mesh=new T.Mesh(new T.CylinderGeometry(w*.6,w*.6,hgt,6),mat);extra.push(at(new T.Mesh(new T.CylinderGeometry(w*.62,w*.62,.12,6),capMat),hgt+.06));}
      else if(kind<.94){mesh=new T.Mesh(new T.CylinderGeometry(w*.72,w*.72,hgt*.7,3),mat);hgt*=.7;}
      else{const s=w*.95;mesh=new T.Mesh(new T.TetrahedronGeometry(s),mat);mesh.rotation.set(.62,0,.78);hgt=s;}
      const g=new T.Group();g.position.set(x,0,z);mesh.position.y=hgt/2;mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);extra.forEach(e=>{e.castShadow=e.receiveShadow=true;g.add(e);});scene.add(g);
      if(kind<.62){const ww=kind<.46?w:w*.72,dd2=kind<.46?d:d*.72;
        for(const [nx,nz,len] of [[0,1,ww],[1,0,dd2],[0,-1,ww],[-1,0,dd2]]){const cols=Math.max(1,Math.floor(len/.6)),rows=Math.floor((hgt-.5)/.7);
          for(let rr=0;rr<rows;rr++)for(let c=0;c<cols;c++){const u=(c-(cols-1)/2)*.6,y=.6+rr*.7;
            wins.push({x:x+(nz?u:nx*(ww/2+.012)),y,z:z+(nx?u:nz*(dd2/2+.012)),ry:nx?Math.PI/2*nx:(nz<0?Math.PI:0),on:rnd()<.7,warm:rnd(),d:dd});}}}});
    // windows: lit ones glow (brighter than white → bloom), switched on from the plaza outwards
    const lit=wins.filter(w=>w.on).sort((a,b)=>a.d-b.d),off=wins.filter(w=>!w.on),o3=new T.Object3D(),wg=new T.PlaneGeometry(.26,.38);
    const litIM=new T.InstancedMesh(wg,new T.MeshBasicMaterial({toneMapped:false}),lit.length),col=new T.Color(),wb=.3+night*.22;
    lit.forEach((w,k)=>{o3.position.set(w.x,w.y,w.z);o3.rotation.set(0,w.ry,0);o3.updateMatrix();litIM.setMatrixAt(k,o3.matrix);col.setRGB(2.4*wb,(1.5+w.warm*.45)*wb,(.55+w.warm*.5)*wb);litIM.setColorAt(k,col);});
    scene.add(litIM);
    const offIM=new T.InstancedMesh(wg,new T.MeshStandardMaterial({color:mixc(0x4a5280,0x9fb6d6,day),roughness:.25,metalness:.3}),off.length);
    off.forEach((w,k)=>{o3.position.set(w.x,w.y,w.z);o3.rotation.set(0,w.ry,0);o3.updateMatrix();offIM.setMatrixAt(k,o3.matrix);});scene.add(offIM);
    // street lamps: a ring round the plaza and rows along the streets; light pools on the snow
    const poleMat=new T.MeshStandardMaterial({color:0x2a2e44,roughness:.4}),bulbMat=new T.MeshBasicMaterial({color:new T.Color(3,2.1,1.1).multiplyScalar(.35+night*.65),toneMapped:false});
    const poolMat=new T.MeshBasicMaterial({map:glow,color:0xffa255,transparent:true,opacity:.22*night+.02,depthWrite:false,blending:T.AdditiveBlending});
    const lamps=[];for(let k=0;k<8;k++){const a=k/8*Math.PI*2+Math.PI/8;lamps.push([Math.cos(a)*7.6,Math.sin(a)*7.6]);}
    for(let s=12;s<=38;s+=6.5)for(const sg of[-1,1])lamps.push([3.1*sg,s],[3.1*sg,-s],[s,3.1*sg],[-s,3.1*sg]);
    lamps.forEach(([x,z])=>{const pole=new T.Mesh(new T.CylinderGeometry(.05,.07,3.2,6),poleMat);pole.position.set(x,1.6,z);pole.castShadow=true;scene.add(pole);
      const b=new T.Mesh(new T.SphereGeometry(.16,12,8),bulbMat);b.position.set(x,3.25,z);scene.add(b);
      const pool=new T.Mesh(new T.PlaneGeometry(6,6),poolMat);pool.rotation.x=-Math.PI/2;pool.position.set(x,.03,z);scene.add(pool);});
    for(let k=0;k<4;k++){const [x,z]=lamps[k*2];const pl=new T.PointLight(0xffb36b,5*night+.3,11,1.8);pl.position.set(x,3.1,z);scene.add(pl);}
    // garlands between the plaza lamps
    const gl=[];for(let k=0;k<8;k++){const A=lamps[k],B=lamps[(k+1)%8];for(let j=1;j<14;j++){const t=j/14;gl.push([A[0]+(B[0]-A[0])*t,3.15-Math.sin(Math.PI*t)*.75,A[1]+(B[1]-A[1])*t,j]);}}
    const glIM=new T.InstancedMesh(new T.SphereGeometry(.06,8,6),new T.MeshBasicMaterial({toneMapped:false}),gl.length);
    gl.forEach(([x,y,z,j],k)=>{o3.position.set(x,y,z);o3.rotation.set(0,0,0);o3.updateMatrix();glIM.setMatrixAt(k,o3.matrix);glIM.setColorAt(k,j%3?new T.Color(1.5,1.05,.5):new T.Color(1.6,.55,.55));});scene.add(glIM);
    // the New Year tree at the edge of the plaza: lights in a spiral and a star
    const tree=new T.Group();tree.position.set(-5.2,0,-4.6);scene.add(tree);
    const fir=new T.MeshStandardMaterial({color:0x1f5a43,roughness:.8,flatShading:true});
    [[0,2.4,1.9],[1.5,2,1.5],[2.8,1.6,1.1],[3.9,1.2,.7]].forEach(([y,hh,rr])=>{const c=new T.Mesh(new T.ConeGeometry(rr,hh,7),fir);c.position.y=y+hh/2+.3;c.castShadow=true;tree.add(c);});
    const trunk=new T.Mesh(new T.CylinderGeometry(.18,.22,.5,8),new T.MeshStandardMaterial({color:0x5a3b2a}));trunk.position.y=.25;tree.add(trunk);
    const tb=[];for(let k=0;k<70;k++){const v=k/70,y=.5+v*4.6,rr=(1-v)*1.85+.12,a=v*Math.PI*2*5;tb.push([Math.cos(a)*rr,y,Math.sin(a)*rr]);}
    const tbIM=new T.InstancedMesh(new T.SphereGeometry(.07,8,6),new T.MeshBasicMaterial({toneMapped:false}),tb.length);
    tb.forEach(([x,y,z],k)=>{o3.position.set(x,y,z);o3.updateMatrix();tbIM.setMatrixAt(k,o3.matrix);tbIM.setColorAt(k,[new T.Color(3,2,.8),new T.Color(3,.9,1),new T.Color(1,2.2,3)][k%3]);});tree.add(tbIM);
    const star=new T.Mesh(new T.OctahedronGeometry(.32),new T.MeshBasicMaterial({color:new T.Color(3.4,2.6,1),toneMapped:false}));star.position.y=5.5;tree.add(star);
    for(let k=0;k<14;k++){const a=k/14*Math.PI*2,rad=9+rnd()*1.5;if(Math.abs(Math.cos(a))>.92||Math.abs(Math.sin(a))>.92)continue;
      const f=new T.Mesh(new T.ConeGeometry(.6,1.8+rnd(),6),fir);f.position.set(Math.cos(a)*rad,1,Math.sin(a)*rad);f.castShadow=true;scene.add(f);}
    // the hero cube on its pedestal and its cut
    const S=1.5,cube=new T.Group();cube.position.set(0,.28+S,0);scene.add(cube);
    const spot=new T.SpotLight(0xfff2e2,30+day*20,45,.36,.55,1.3);spot.position.set(8,13,10);spot.target=cube;spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);scene.add(spot);
    const N=new T.Vector3(1,1,1).normalize(),pA=new T.Plane(N.clone(),0),pB=new T.Plane(N.clone().negate(),0);
    const cmat=pl=>new T.MeshPhysicalMaterial({color:0xf7f8fc,roughness:.28,clearcoat:.6,clearcoatRoughness:.3,clippingPlanes:[pl],side:T.DoubleSide});
    const box=new T.BoxGeometry(2*S,2*S,2*S),halfA=new T.Mesh(box,cmat(pA)),halfB=new T.Mesh(box,cmat(pB));halfA.castShadow=halfB.castShadow=true;cube.add(halfA,halfB);
    const eg=new T.EdgesGeometry(box);halfA.add(new T.LineSegments(eg,new T.LineBasicMaterial({color:0x22253c,clippingPlanes:[pA]})));halfB.add(new T.LineSegments(eg,new T.LineBasicMaterial({color:0x22253c,clippingPlanes:[pB]})));
    const hex=(()=>{const Vs=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])Vs.push(new T.Vector3(x*S,y*S,z*S));const out=[];
      for(let a=0;a<8;a++)for(let b=a+1;b<8;b++){if(Math.abs(Vs[a].distanceTo(Vs[b])-2*S)>1e-6)continue;const sa=Vs[a].dot(N),sb=Vs[b].dot(N);if(sa*sb<0)out.push(Vs[a].clone().lerp(Vs[b],sa/(sa-sb)));}
      const u=out[0].clone().normalize(),w=new T.Vector3().crossVectors(N,u);return out.sort((P,Q)=>Math.atan2(P.dot(w),P.dot(u))-Math.atan2(Q.dot(w),Q.dot(u)));})();
    const hg=new T.BufferGeometry().setFromPoints([new T.Vector3(),...hex]);hg.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,1]);hg.computeVertexNormals();
    const secMat=new T.MeshStandardMaterial({color:0xe3244c,emissive:0xff1f4f,emissiveIntensity:0,roughness:.35,side:T.DoubleSide,transparent:true,opacity:0,polygonOffset:true,polygonOffsetFactor:-1});
    halfA.add(new T.Mesh(hg,secMat));halfB.add(new T.Mesh(hg,secMat));
    // the burning outline of the hexagon: six glowing rods that grow as the plane passes
    const rodMat=new T.MeshBasicMaterial({color:new T.Color(3.2,.7,1.1),toneMapped:false}),rods=hex.map(()=>{const m=new T.Mesh(new T.CylinderGeometry(.035,.035,1,8),rodMat);m.visible=false;halfB.add(m);return m;});
    const up=new T.Vector3(0,1,0),setRod=(m,a,b)=>{const d=b.clone().sub(a),len=d.length();if(len<1e-4){m.visible=false;return;}m.visible=true;m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,len,1);m.quaternion.setFromUnitVectors(up,d.normalize());};
    // three given points on the edges, glowing green
    const pts=[hex[0],hex[2],hex[4]].map(v=>{const m=new T.Mesh(new T.SphereGeometry(.13,16,10),new T.MeshBasicMaterial({color:new T.Color(.6,2.6,1),toneMapped:false}));m.position.copy(v);m.scale.setScalar(0);cube.add(m);return m;});
    // the cutting plane: a sheet of light with a bright leading edge
    const U=hex[0].clone().normalize(),Wv=new T.Vector3().crossVectors(N,U);
    const sheet=new T.Group();sheet.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(U,Wv,N));cube.add(sheet);
    const sheetM=new T.Mesh(new T.PlaneGeometry(8,8),new T.MeshBasicMaterial({color:new T.Color(1.4,.45,.4),transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));sheetM.position.x=-4;sheet.add(sheetM);
    const edgeM=new T.Mesh(new T.BoxGeometry(.04,8,.04),new T.MeshBasicMaterial({color:new T.Color(3.5,1.4,1.2),toneMapped:false,transparent:true,opacity:0}));sheet.add(edgeM);
    // the sky: stars and the moon at night, the sun by day
    const stars=new T.Points((()=>{const g=new T.BufferGeometry(),a=new Float32Array(900*3);for(let k=0;k<900;k++){const th=rnd()*Math.PI*2,ph=rnd()*.42*Math.PI,rr=180;a[k*3]=Math.cos(th)*Math.cos(ph)*rr;a[k*3+1]=Math.sin(ph)*rr+8;a[k*3+2]=Math.sin(th)*Math.cos(ph)*rr;}g.setAttribute('position',new T.BufferAttribute(a,3));return g;})(),
      new T.PointsMaterial({color:0xffffff,size:1.3,sizeAttenuation:false,transparent:true,opacity:.9*night,fog:false}));scene.add(stars);
    const isDay=day>.5,orbPos=new T.Vector3(isDay?70:-55,isDay?40:60,-120);
    const orb=new T.Sprite(new T.SpriteMaterial({map:glow,color:isDay?new T.Color(3,2.6,2):new T.Color(1.6,1.6,1.9),transparent:true,depthWrite:false,fog:false,toneMapped:false}));orb.position.copy(orbPos);orb.scale.setScalar(isDay?42:26);scene.add(orb);
    const disc=new T.Mesh(new T.CircleGeometry(4.2,48),new T.MeshBasicMaterial({color:isDay?new T.Color(3,2.8,2.4):new T.Color(2.2,2.2,2.5),fog:false,toneMapped:false}));disc.position.copy(orbPos);disc.lookAt(0,0,0);scene.add(disc);
    // snow: soft flakes round the camera
    const SN=reduce?0:(small?1600:2600),sgeo=new T.BufferGeometry(),sp=new Float32Array(SN*3),sv=new Float32Array(SN);
    for(let k=0;k<SN;k++){sp[k*3]=(rnd()-.5)*70;sp[k*3+1]=rnd()*34;sp[k*3+2]=(rnd()-.5)*70;sv[k]=.6+rnd()*.8;}
    sgeo.setAttribute('position',new T.BufferAttribute(sp,3));
    const snow=new T.Points(sgeo,new T.PointsMaterial({map:glow,color:0xffffff,size:.2,transparent:true,opacity:.6,depthWrite:false}));scene.add(snow);
    // post: bloom makes windows, lamps, garlands and the cut glow
    const comp=new EffectComposer(r);comp.addPass(new RenderPass(scene,cam));
    const bloom=new UnrealBloomPass(new T.Vector2(256,256),.38+night*.22,.4,1.1);comp.addPass(bloom);comp.addPass(new OutputPass());
    // the flight: keyframes spread evenly over the scroll
    const V=a=>new T.Vector3(...a);
    const path=new T.CatmullRomCurve3([[0,46,64],[0,32,50],[0,14,30],[3.4,4.4,11.6],[7.4,4.6,7.8],[5.6,10.6,5.6],[2,17,13],[-7,21,17],[-9,28,26],[0,52,48]].map(V),false,'centripetal');
    const look=new T.CatmullRomCurve3([[0,0,-12],[0,0,-8],[0,1.5,-2],[0,1.8,0],[0,1.8,0],[0,1.6,0],[0,1.4,-2],[0,1,-5],[0,0,-9],[0,0,-16]].map(V),false,'centripetal');
    return {dayK:day,T,r,comp,cam,path,look,cube,halfA,pA,pB,N,secMat,rods,setRod,hex,pts,sheet,sheetM,edgeM,U,snow,sp,sv,SN,litIM,lit,star};
  }

  function render(now){
    if(stop||!R)return;requestAnimationFrame(render);
    const time=(now-t0)/1000;
    p+=(target-p)*(reduce?1:.065);                 // the flight glides after the finger
    const {T,r,comp,cam,path,look,cube,halfA,pA,pB,N,secMat,rods,setRod,hex,pts,sheet,sheetM,edgeM,U,snow,sp,sv,SN,litIM,lit,star}=R;
    const W=el?el.clientWidth:innerWidth,H=el?el.clientHeight:innerHeight;
    if(r.domElement.width!==Math.round(W*r.getPixelRatio())){r.setSize(W,H,false);comp.setSize(W,H);cam.aspect=W/H;cam.fov=W/H<.7?54:44;cam.updateProjectionMatrix();}
    const q=clamp(p,0,1);cam.position.copy(path.getPoint(q));
    if(!reduce){cam.position.x+=Math.sin(time*.35)*.12;cam.position.y+=Math.sin(time*.27)*.08;}
    cam.lookAt(look.getPoint(q));
    const pin=win(p,.31,.36);pts.forEach((m,i)=>{const e=ease(win(pin,i*.25,i*.25+.5));m.scale.setScalar(e*(1-win(p,.46,.48))*(1+.15*Math.sin(time*3+i)));});
    const sw=win(p,.36,.46),lead=-3.2+sw*6.4;sheet.position.copy(U).multiplyScalar(lead);
    sheetM.material.opacity=.32*Math.sin(Math.PI*sw);edgeM.material.opacity=Math.sin(Math.PI*sw);
    hex.forEach((a,i)=>{const b=hex[(i+1)%6],ua=a.dot(U),ub=b.dot(U),m=rods[i];
      if(sw<=0){m.visible=false;return;}if(ua<=lead&&ub<=lead)setRod(m,a,b);else if(ua<=lead)setRod(m,a,a.clone().lerp(b,(lead-ua)/(ub-ua)));else if(ub<=lead)setRod(m,b,b.clone().lerp(a,(lead-ub)/(ua-ub)));else m.visible=false;});
    secMat.opacity=ease(win(p,.44,.48));secMat.emissiveIntensity=.5+.5*Math.sin(time*2);
    // the top half rises up and away; the bottom one shows its hexagon to the sky (and to us)
    const open=smooth(win(p,.47,.53))*(1-smooth(win(p,.6,.68)));
    halfA.position.set(-1.5*open,3.3*open,-1.5*open);halfA.rotation.y=open*.5;
    cube.updateMatrixWorld();
    pA.setFromNormalAndCoplanarPoint(N.clone().applyQuaternion(halfA.getWorldQuaternion(new T.Quaternion())),halfA.getWorldPosition(new T.Vector3()));
    pB.setFromNormalAndCoplanarPoint(N.clone().negate(),cube.getWorldPosition(new T.Vector3()));
    litIM.count=Math.round(lit.length*(R.dayK*.12+(1-R.dayK)*(.42+.58*smooth(win(p,.89,.96)))+R.dayK*.25*smooth(win(p,.89,.96))));
    star.rotation.y=time*.6;
    if(SN){const a=snow.geometry.attributes.position;for(let k=0;k<SN;k++){let y=sp[k*3+1]-.03*sv[k];if(y<0)y+=34;sp[k*3+1]=y;sp[k*3]+=Math.sin(time*.6+k)*.004;}a.needsUpdate=true;snow.position.set(cam.position.x,0,cam.position.z);}
    if(el){let dim=0;
      el.querySelectorAll('.i3-cap').forEach((n,i)=>{const b=BEATS[i],fi=smooth(win(p,b.a-.03,b.a)),fo=1-smooth(win(p,b.b,b.b+.03)),o=Math.min(fi,fo);
        n.style.opacity=o.toFixed(3);n.style.transform=`translateY(${((1-fi)*16-(1-fo)*16).toFixed(1)}px)`;
        const sc=el.querySelector(`.i3-scr[data-i="${i}"]`);if(sc){sc.style.opacity=o.toFixed(3);sc.style.transform=`translate(-50%,${((1-fi)*48-(1-fo)*36).toFixed(1)}px) scale(${(.94+.06*fi).toFixed(3)})`;dim=Math.max(dim,o);}});
      el.querySelector('.i3-dim').style.opacity=(dim*.62).toFixed(3);
      el.querySelector('.i3-flash').style.opacity=(Math.max(0,1-Math.abs((p-.668)/.008))*.7).toFixed(3);
      el.classList.toggle('at-end',p>.93);el.classList.toggle('at-start',p<.02);}
    comp.render();
  }
  function onScroll(){const max=scroller.scrollHeight-scroller.clientHeight;target=max>0?clamp(scroller.scrollTop/max,0,1):1;}
  // the end: the view flies into the town card on the home screen, then the three questions
  function close(fly){if(!el)return;try{localStorage.setItem('sech-intro','1');}catch(e){}
    const e=el,card=document.getElementById('hero-pic'),st=e.querySelector('.intro-stage');el=null;
    if(fly&&card&&!reduce){const a=card.getBoundingClientRect();
      st.style.transition='transform .7s cubic-bezier(.65,0,.35,1),border-radius .7s';st.style.transformOrigin='0 0';
      st.style.transform=`translate(${a.left}px,${a.top}px) scale(${a.width/innerWidth},${a.height/innerHeight})`;st.style.borderRadius='48px';
      e.querySelectorAll('.i3-caps,.intro-foot,.intro-skip').forEach(n=>n.style.opacity='0');e.style.background='transparent';
      setTimeout(()=>{e.classList.add('out');setTimeout(()=>{stop=true;e.remove();},300);if(done)done();},720);}
    else{e.classList.add('out');setTimeout(()=>{stop=true;e.remove();},300);if(done)done();}}
  async function show(cb){
    done=cb;
    el=document.createElement('div');el.className='intro intro-b intro-3d';el.setAttribute('role','dialog');el.setAttribute('aria-label','О сайте');
    el.innerHTML=`<div class="intro-scroll"><div class="intro-stage"><canvas class="intro-cv" aria-hidden="true"></canvas>
      <div class="i3-dim" aria-hidden="true"></div>${BEATS.map((b,i)=>b.img?`<div class="i3-scr${b.img.length>1?' two':''}" data-i="${i}" aria-hidden="true">${b.img.map(([f,k])=>`<img class="i3-${k}" src="img/intro/${f}.webp" alt="" decoding="async">`).join('')}</div>`:'').join('')}<div class="i3-flash" aria-hidden="true"></div>
      <button class="intro-skip">Пропустить</button>
      <div class="i3-caps">${BEATS.map(s=>`<div class="i3-cap"><h2>${s.h}</h2><p>${s.t}</p></div>`).join('')}</div>
      <div class="intro-foot"><p class="intro-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
      <button class="btn primary intro-go">Начать</button></div></div><div class="intro-track"></div></div>`;
    document.body.appendChild(el);scroller=el.querySelector('.intro-scroll');
    el.querySelector('.intro-skip').onclick=()=>close(false);el.querySelector('.intro-go').onclick=()=>close(true);
    scroller.addEventListener('scroll',onScroll,{passive:true});onScroll();
    try{R=await build(el.querySelector('.intro-cv'));if(reduce){target=p=1;el.classList.add('still');}requestAnimationFrame(render);}
    catch(err){console.warn('intro3d',err);const e=el;el=null;if(e)e.remove();if(typeof INTRO!=='undefined')INTRO.show(cb,'b');else if(cb)cb();}
  }
  const should=()=>{if(forced)return true;try{return !localStorage.getItem('sech-intro');}catch(e){return false;}};
  return {show,should,set:v=>{if(el){scroller.scrollTop=v*(scroller.scrollHeight-scroller.clientHeight);onScroll();p=target;}}};
})();
