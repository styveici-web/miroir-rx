import * as T from './three.mjs';
import parts from './body-assets.mjs';
const lib='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const model='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const dims={upperR:[11,13,[-165,-79,1312],[-220,-74,1046]],upperL:[12,14,[165,-79,1312],[220,-74,1046]],foreR:[13,15,[-220,-74,1046],[-260,-109,819]],foreL:[14,16,[220,-74,1046],[260,-109,819]],thighR:[23,25,[-84,-83,823],[-80,-84,372]],thighL:[24,26,[84,-83,823],[80,-84,372]],shinR:[25,27,[-80,-84,372],[-84,-79,-5]],shinL:[26,28,[80,-84,372],[84,-79,-5]]};
// IDs 11/23 are subject-left in MediaPipe. The archive's canonical x is positive on subject-left.
for(const name of Object.keys(dims)){
 if(name.endsWith('R')){dims[name][0]++;dims[name][1]++;}
 else {dims[name][0]--;dims[name][1]--;}
}
function toCanon([x,y,z]){return new T.Vector3(x,z,-y);}
function fromArchive(x,y,z){return [x,z,-y];}
export async function createBody(){
 const { FilesetResolver, PoseLandmarker }=await import(`${lib}/vision_bundle.mjs`);
 const wasm=await FilesetResolver.forVisionTasks(`${lib}/wasm`);
 const pose=await PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:model,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.58,minPosePresenceConfidence:.57,minTrackingConfidence:.57,outputSegmentationMasks:true});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(),raw=Uint8Array.from(atob(parts.data),c=>c.charCodeAt(0)).buffer;
 const geometry=(m)=>{
  const g=new T.BufferGeometry(),src=new Float32Array(raw,m.offV,m.nv*3),p=new Float32Array(src.length);
  for(let i=0;i<src.length;i+=3)p.set(fromArchive(src[i],src[i+1],src[i+2]),i);
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(new Uint16Array(raw,m.offI,m.ni),1));g.computeVertexNormals();return g;
 };
 let maskTex=null, maskBytes=null, maskW=0, maskH=0;
 const screenSize=new T.Vector2(1,1);
 const material=new T.ShaderMaterial({uniforms:{personMask:{value:null},screenSize:{value:screenSize}},vertexShader:`varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision mediump float;uniform sampler2D personMask;uniform vec2 screenSize;varying vec3 n;void main(){float inside=smoothstep(.55,.76,texture2D(personMask,gl_FragCoord.xy/screenSize).r);if(inside<.04)discard;vec3 z=normalize(n);float g=pow(1.-abs(z.z),1.9);float d=abs(dot(z,vec3(.35,.37,.86)));gl_FragColor=vec4(mix(vec3(.34,.62,.82),vec3(.78,.92,.98),d),(.04+.15*d+.42*g)*inside);}`,transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:false,blending:T.AdditiveBlending});
 const meshes={};const setup={};for(const [k,m] of Object.entries(parts.info)){
  const bone=new T.Mesh(geometry(m),material);bone.visible=false;bone.matrixAutoUpdate=false;bone.frustumCulled=false;scene.add(bone);meshes[k]=bone;
  if(dims[k]){const [a,b,ca,cb]=dims[k],A=toCanon(ca),B=toCanon(cb);const axis=B.clone().sub(A);setup[k]={a,b,anchor:A,dir:axis.clone().normalize(),size:axis.length()};}
 }
 let dimsW=0,dimsH=0,last=0,tracked=false,result=null;
 const P=Array.from({length:33},()=>new T.Vector3());
 const temp=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),hip=new T.Vector3(),should=new T.Vector3(),dir=new T.Vector3(),rot=new T.Quaternion(),scaleV=new T.Vector3(),transform=new T.Matrix4(),trans=new T.Matrix4();
 function clear(){result=null;tracked=false;last=0;for(const bone of Object.values(meshes))bone.visible=false;}
 function fit(matrixObj,X,Y,Z,pos,origin){matrixObj.matrix.makeBasis(X,Y,Z).setPosition(pos);if(origin)matrixObj.matrix.multiply(trans.makeTranslation(-origin.x,-origin.y,-origin.z));matrixObj.matrixWorldNeedsUpdate=true;matrixObj.visible=true;}
 const origin=new T.Vector3(0,879,81); const hipOrigin=new T.Vector3(0,840,75);
 function tick(video,t,W,H){
  if(t-last<120&&dimsW===W&&dimsH===H)return tracked;
  if(!W||!H)return false;
  if(W!==dimsW||H!==dimsH){camera.left=0;camera.right=W;camera.bottom=0;camera.top=H;camera.near=-5000;camera.far=5000;camera.updateProjectionMatrix();dimsW=W;dimsH=H;}
  const previous=last;last=t;
  let hasMask=false;result=null;
  pose.detectForVideo(video,t,r=>{
   result=r.landmarks?.[0];const seg=r.segmentationMasks?.[0];if(!seg||result?.length!==33)return;
   const w=seg.width,h=seg.height,pixels=seg.getAsFloat32Array();
   if(!maskTex||maskW!==w||maskH!==h){maskTex?.dispose();maskBytes=new Uint8Array(w*h*4);maskW=w;maskH=h;maskTex=new T.DataTexture(maskBytes,w,h,T.RGBAFormat,T.UnsignedByteType);maskTex.minFilter=maskTex.magFilter=T.LinearFilter;material.uniforms.personMask.value=maskTex;}
   for(let row=0;row<h;row++)for(let col=0;col<w;col++)maskBytes[((h-1-row)*w+col)*4]=Math.min(255,Math.max(0,Math.round(pixels[row*w+col]*255)));
   maskTex.needsUpdate=true;hasMask=true;
  });
  if(result?.length!==33||!hasMask){clear();last=t;return false;}
  const sm=tracked&&previous&&t-previous<300?.73:1;
  result.forEach((p,i)=>P[i].lerp(temp.set(p.x*W,(1-p.y)*H,-p.z*W*.48),sm));
  const pass=(i,v=.65)=>{const p=result[i];return (p.visibility??0)>v&&p.x>-.025&&p.x<1.025&&p.y>-.025&&p.y<1.025;};
  const torso=pass(11)&&pass(12)&&pass(23)&&pass(24);
  let widthScale=0;
  if(torso){
   hip.copy(P[23]).add(P[24]).multiplyScalar(.5);should.copy(P[11]).add(P[12]).multiplyScalar(.5);
   x.subVectors(P[11],P[12]);y.subVectors(should,hip);
   const span=x.length(),height=y.length();widthScale=span/345;
   if(span>14&&height>18){
    x.normalize();y.addScaledVector(x,-x.dot(y)).normalize();z.crossVectors(x,y).normalize();
    const hs=height/441; fit(meshes.torso,x.clone().multiplyScalar(widthScale),y.clone().multiplyScalar(hs),z.clone().multiplyScalar(Math.sqrt(widthScale*hs)),hip,origin);
    x.subVectors(P[23],P[24]);const pw=x.length()/192;x.normalize();y.addScaledVector(x,-x.dot(y)).normalize();z.crossVectors(x,y).normalize();fit(meshes.hips,x.multiplyScalar(pw),y.multiplyScalar(hs*.85),z.multiplyScalar(Math.sqrt(pw*hs)),hip,hipOrigin);
   }else {meshes.torso.visible=meshes.hips.visible=false;}
  }else {meshes.torso.visible=meshes.hips.visible=false;}
  for(const [k,part] of Object.entries(setup)){
   const bone=meshes[k];bone.visible=false;
   if(!pass(part.a,.71)||!pass(part.b,.71))continue;
   dir.subVectors(P[part.b],P[part.a]); const len=dir.length(); if(len<15)continue;
   const ratio=len/part.size, thickness=widthScale?Math.min(ratio*1.6,Math.max(ratio*.62,widthScale)):ratio;
   dir.normalize();rot.setFromUnitVectors(part.dir,dir);
   // Stretch along the bone's own axis, while bounding thickness separately.
   const a=part.dir, v=ratio-thickness;transform.set(thickness+v*a.x*a.x,v*a.x*a.y,v*a.x*a.z,0,v*a.y*a.x,thickness+v*a.y*a.y,v*a.y*a.z,0,v*a.z*a.x,v*a.z*a.y,thickness+v*a.z*a.z,0,0,0,0,1);
   bone.matrix.makeRotationFromQuaternion(rot).multiply(transform).setPosition(P[part.a]).multiply(trans.makeTranslation(-part.anchor.x,-part.anchor.y,-part.anchor.z));bone.matrixWorldNeedsUpdate=true;bone.visible=true;
  }
  tracked=Object.values(meshes).some(m=>m.visible);return tracked;
 }
 return {tick,clear,draw(renderer){if(tracked){renderer.getDrawingBufferSize(screenSize);renderer.render(scene,camera);}}};
}
