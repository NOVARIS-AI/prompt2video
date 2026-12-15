const readline=require('readline'),{spawnSync}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
let BASE=(process.env.PROMPT2VIDEO_URL||'').replace(/\/$/,'');const rl=readline.createInterface({input:process.stdin,output:process.stdout});const ask=q=>new Promise(r=>rl.question(q,r));const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function post(route,body,token){const r=await fetch(BASE+route,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});const x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||'HTTP '+r.status);return x}
function makeScript(j,file){const prompt=JSON.stringify(String(j.prompt||'NOVARIS 3D').slice(0,1000)),frames=Math.max(72,Math.min(720,(Number(j.duration)||8)*24)),res=Number(j.quality)===1080?1080:720;return `import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene;s.render.engine='BLENDER_EEVEE_NEXT';s.render.resolution_x=${res===1080?1920:1280};s.render.resolution_y=${res};s.render.resolution_percentage=100;s.render.fps=24;s.frame_end=${frames}
s.render.image_settings.file_format='FFMPEG';s.render.ffmpeg.format='MPEG4';s.render.ffmpeg.codec='H264';s.render.filepath=${JSON.stringify(file)};s.world.color=(.02,.025,.05)
def mat(n,c,metal=.5,emit=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=.24
 if emit:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
 return m
cyan=mat('Novaris cyan alloy',(.025,.48,.72),.7,.3);violet=mat('Energy violet',(.3,.06,.8),.6,.7);floor=mat('Midnight floor',(.015,.02,.045),.2)
def spin(o):
 o.keyframe_insert(data_path='rotation_euler',frame=1);o.rotation_euler.z+=math.tau;o.keyframe_insert(data_path='rotation_euler',frame=${frames})
 for f in o.animation_data.action.fcurves:
  for k in f.keyframe_points:k.interpolation='LINEAR'
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=(0,0,1));core=bpy.context.object;core.data.materials.append(cyan);spin(core)
bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=16,location=(0,0,1),major_radius=1.65,minor_radius=.15);ring=bpy.context.object;ring.data.materials.append(violet);ring.rotation_euler.x=.9;spin(ring)
for i in range(6):
 a=math.tau*i/6;bpy.ops.mesh.primitive_cube_add(size=.7,location=(math.cos(a)*3,math.sin(a)*3,.0));o=bpy.context.object;o.data.materials.append(violet);spin(o)
bpy.ops.mesh.primitive_plane_add(size=100,location=(0,0,-1.3));bpy.context.object.data.materials.append(floor)
bpy.ops.object.text_add(location=(-4,-3.2,-1.2),rotation=(math.radians(72),0,0));txt=bpy.context.object;txt.data.body=${prompt};txt.data.size=.38;txt.data.extrude=.008;txt.data.materials.append(cyan)
bpy.ops.object.camera_add(location=(8,-11,7));cam=bpy.context.object;s.camera=cam;cam.data.lens=48
def aim():cam.rotation_euler=(Vector((0,0,.4))-cam.location).to_track_quat('-Z','Y').to_euler()
if ${JSON.stringify(j.animation||'orbit')}=='orbit':
 for f in (1,${Math.round(frames/2)},${frames}):
  a=math.tau*(f-1)/${frames};cam.location=(10*math.cos(a),-10*math.sin(a),6);aim();cam.keyframe_insert(data_path='location',frame=f);cam.keyframe_insert(data_path='rotation_euler',frame=f)
else:aim()
def light(loc,power,color,size):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
light((4,-4,8),1600,(.5,.8,1),7);light((-5,2,5),1800,(.4,.2,1),5);light((2,5,3),800,(1,.5,.3),4)
s.view_settings.view_transform='AgX';s.frame_set(1);bpy.ops.render.render(animation=True)
`}
async function render3D(j,out){if(spawnSync('blender',['--version'],{encoding:'utf8',timeout:5000}).status!==0)throw Error('Blender not found on PATH.');if(spawnSync('ffmpeg',['-version'],{encoding:'utf8',timeout:5000}).status!==0)throw Error('FFmpeg is required for MP4 export.');const file=path.join(out,'novaris-3d-'+j.id+'.mp4'),py=path.join(out,'novaris-3d-'+j.id+'.py');fs.writeFileSync(py,makeScript(j,file),{mode:0o600});const r=spawnSync('blender',['-b','--python',py],{encoding:'utf8',timeout:900000,maxBuffer:8*1024*1024});try{fs.unlinkSync(py)}catch{}if(r.status!==0||!fs.existsSync(file))throw Error((r.stderr||r.stdout||'Blender render failed').slice(-1000));return {file,bytes:fs.statSync(file).size,machine:os.hostname(),engine:'Blender EEVEE Next',format:'MP4/H.264'}}
function makeTimelineScript(j,out){const shots=JSON.stringify(j.scenes||[]),dirs=JSON.stringify(j.directions||[]),res=Number(j.quality)===1080?1080:720;return `import bpy, math, json, os, re
from mathutils import Vector
shots=json.loads(${JSON.stringify(shots)})
directions=json.loads(${JSON.stringify(dirs)})
outdir=${JSON.stringify(out)}
res=${res}
def mat(name,color,metal=.35,rough=.32,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emission:p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emission
 return m
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
current_frames=144
def add_shape(shape,loc,scale,color,name):
 c=tuple(int(color.lstrip('#')[i:i+2],16)/255 for i in (0,2,4));m=mat(name+' material',c,emission=.25 if name.lower().find('energy')>=0 else 0)
 x,y,z=loc;s=max(.2,min(2.5,float(scale)))
 if shape in ('sphere','character'):bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=s,location=(x,y,z))
 elif shape=='torus':bpy.ops.mesh.primitive_torus_add(major_radius=s,minor_radius=max(.06,s*.12),location=(x,y,z))
 elif shape=='cone':bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=s,radius2=0,depth=s*2,location=(x,y,z))
 elif shape=='cylinder':bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=s,depth=s*2,location=(x,y,z))
 elif shape=='tree':
  bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=s*.16,depth=s*1.8,location=(x,y,z));tr=bpy.context.object;tr.data.materials.append(mat(name+' trunk',(.22,.1,.045)))
  bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=s*.9,radius2=.05,depth=s*1.8,location=(x,y+s*1.4,z));bpy.context.object.data.materials.append(m);return bpy.context.object
 elif shape in ('arch','stairs','building','platform','box','rock','knot'):
  bpy.ops.mesh.primitive_cube_add(size=2,location=(x,y,z));bpy.context.object.scale=(s,s*.55,s*.8)
 else:bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=s,location=(x,y,z))
 o=bpy.context.object;o.name=name;o.data.materials.append(m);o.keyframe_insert(data_path='rotation_euler',frame=1);o.rotation_euler.z+=math.tau*.35;o.keyframe_insert(data_path='rotation_euler',frame=current_frames)
 if o.animation_data:
  for fc in o.animation_data.action.fcurves:
   for kp in fc.keyframe_points:kp.interpolation='LINEAR'
 return o
def aim(cam,target):cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
clips=[]
for idx,shot in enumerate(shots):
 clear()
 duration=max(2,min(20,float(shot.get('durationSeconds',6))));frames=int(duration*24);current_frames=frames
 scene=bpy.context.scene;scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=1920 if res==1080 else 1280;scene.render.resolution_y=1080 if res==1080 else 720;scene.render.resolution_percentage=100;scene.render.fps=24;scene.frame_start=1;scene.frame_end=frames
 scene.render.image_settings.file_format='FFMPEG';scene.render.ffmpeg.format='MPEG4';scene.render.ffmpeg.codec='H264';scene.render.ffmpeg.constant_rate_factor='MEDIUM';scene.render.filepath=os.path.join(outdir,'shot-%02d.mp4'%(idx+1));scene.world.color=(.018,.022,.05)
 text=(shot.get('visualPrompt','')+' '+shot.get('environment','')).lower()
 palette=[('#38c9df',(0.02,.48,.65)),('#9475ff',(.25,.08,.72)),('#f3b45d',(.8,.35,.05))]
 accent='#38c9df'
 if any(w in text for w in ['forest','tree','nature','garden']):accent='#55ba7a'
 elif any(w in text for w in ['fire','sunset','desert','lava']):accent='#f0a34c'
 elif any(w in text for w in ['space','galaxy','planet','cosmic']):accent='#9872ff'
 elif any(w in text for w in ['ocean','sea','underwater','water']):accent='#32a9dc'
 objects=shot.get('scene3D',{}).get('objects',[])
 rendered_objects=[]
 if objects:
  for oi,obj in enumerate(objects):
   o=add_shape(obj.get('shape','sphere'),(obj.get('x',0),obj.get('y',0),obj.get('z',0)),obj.get('scale',1),obj.get('color',accent),'Asset %02d'%oi);rendered_objects.append(o)
 else:
  if any(w in text for w in ['city','building','tower','architecture']):
   for k in range(7):
    x=(k-3)*1.4;h=1.5+(k%3)*.8;bpy.ops.mesh.primitive_cube_add(size=1,location=(x,h/2,0));o=bpy.context.object;o.scale=(.8,h,.8);o.data.materials.append(mat('City alloy',(.08,.14,.25),.65))
  elif any(w in text for w in ['forest','tree','nature']): 
   for k in range(7):add_shape('tree',((k-3)*1.5,0,0),.8,accent,'Tree %d'%k)
  else:
   add_shape('sphere',(0,.2,0),1.1,accent,'Hero energy object')
   add_shape('torus',(0,.2,0),1.65,'#9475ff','Energy ring')
   for k in range(5):add_shape('box',((k-2)*1.6,-.6,-1.5),.45,'#e1a85c','Set piece %d'%k)
 # Apply Gemini shot-direction object tracks to matching procedural assets.
 direction=directions[idx] if idx<len(directions) else {}
 for cue in direction.get('objects',[]):
  oi=int(cue.get('index',-1))
  if oi<0 or oi>=len(rendered_objects):continue
  obj=rendered_objects[oi];motion=cue.get('motion','static')
  if motion=='move':
   a=cue.get('from',{});z=cue.get('to',{})
   obj.location=(float(a.get('x',obj.location.x)),float(a.get('y',obj.location.y)),float(a.get('z',obj.location.z)));obj.keyframe_insert(data_path='location',frame=1)
   obj.location=(float(z.get('x',obj.location.x)),float(z.get('y',obj.location.y)),float(z.get('z',obj.location.z)));obj.keyframe_insert(data_path='location',frame=frames)
  elif motion=='spin':
   obj.rotation_euler.z+=math.tau;obj.keyframe_insert(data_path='rotation_euler',frame=frames)
  elif motion=='bounce':
   base=obj.location.y;obj.location.y=base+.8;obj.keyframe_insert(data_path='location',frame=max(2,frames//2));obj.location.y=base;obj.keyframe_insert(data_path='location',frame=frames)
 # stage floor
 bpy.ops.mesh.primitive_plane_add(size=80,location=(0,-1.35,0));bpy.context.object.data.materials.append(mat('Stage floor',(.018,.025,.05),.25,.7))
 # camera and cinematic lighting
 bpy.ops.object.camera_add(location=(8,-11,6));cam=bpy.context.object;scene.camera=cam;cam.data.lens=48
 direction=directions[idx] if idx<len(directions) else {};kind=direction.get('camera','orbit')
 bases={'wide':(10,-13,7),'close':(4,-6,3.2),'top':(0,-.1,14),'low':(8,-11,2.4),'orbit':(8,-11,6)}
 start=bases.get(kind,bases['orbit']);move=direction.get('cameraMove','static')
 target=(0,0,0);cam.location=start;aim(cam,target);cam.keyframe_insert(data_path='location',frame=1);cam.keyframe_insert(data_path='rotation_euler',frame=1)
 end=(start[0]*.76,start[1]*.76,start[2]*.76) if move=='push-in' else ((start[0]*1.25,start[1]*1.25,start[2]*1.25) if move=='pull-back' else start)
 if move=='orbit':end=(start[0]*.7,start[1]*-1,start[2])
 cam.location=end;aim(cam,target);cam.keyframe_insert(data_path='location',frame=frames);cam.keyframe_insert(data_path='rotation_euler',frame=frames)
 if cam.animation_data:
  for fc in cam.animation_data.action.fcurves:
   for kp in fc.keyframe_points:kp.interpolation='BEZIER'
 def light(loc,power,color,size):
  bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.color=color;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,0))-l.location).to_track_quat('-Z','Y').to_euler()
 light((4,-4,8),1600,(.55,.8,1),7);light((-5,2,5),1800,(.45,.25,1),5);light((2,5,3),900,(1,.55,.3),4)
 scene.view_settings.view_transform='AgX';scene.frame_set(1)
 bpy.ops.render.render(animation=True)
 clips.append(scene.render.filepath)
# Concatenate shot MP4s without re-encoding; all clips share dimensions, fps and codec.
listfile=os.path.join(outdir,'novaris-concat-list.txt')
with open(listfile,'w',encoding='utf8') as f:
 for clip in clips:f.write("file '%s'\n"%clip.replace("'","'\\''"))
with open(os.path.join(outdir,'novaris-shot-manifest.json'),'w',encoding='utf8') as f:json.dump({'shots':len(clips),'clips':clips},f)
`;}
async function renderTimeline(j,out){if(spawnSync('blender',['--version'],{encoding:'utf8',timeout:5000}).status!==0)throw Error('Blender not found on PATH.');if(spawnSync('ffmpeg',['-version'],{encoding:'utf8',timeout:5000}).status!==0)throw Error('FFmpeg is required for MP4 export.');const shots=Array.isArray(j.scenes)?j.scenes.slice(0,8):[];if(!shots.length)throw Error('No storyboard shots were supplied.');const py=path.join(out,'novaris-film-'+j.id+'.py'),list=path.join(out,'novaris-concat-list.txt'),file=path.join(out,'novaris-film-'+j.id+'.mp4');fs.writeFileSync(py,makeTimelineScript(j,out),{mode:0o600});const render=spawnSync('blender',['-b','--python',py],{encoding:'utf8',timeout:1800000,maxBuffer:12*1024*1024});try{fs.unlinkSync(py)}catch{}if(render.status!==0||!fs.existsSync(list))throw Error((render.stderr||render.stdout||'Blender multi-shot render failed').slice(-1400));const concat=spawnSync('ffmpeg',['-y','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',file],{encoding:'utf8',timeout:300000,maxBuffer:4*1024*1024});if(concat.status!==0||!fs.existsSync(file))throw Error((concat.stderr||concat.stdout||'FFmpeg could not assemble the film').slice(-1200));const bytes=fs.statSync(file).size;return {file,bytes,machine:os.hostname(),engine:'Blender EEVEE Next + FFmpeg',format:'MP4/H.264',shots:shots.length,durationSeconds:shots.reduce((n,s)=>n+(Number(s.durationSeconds)||6),0)}}
async function main(){console.log('NOVARIS Video Local Bridge · Blender + FFmpeg');if(!BASE)BASE=(await ask('Enter your Render app URL (https://your-service.onrender.com): ')).trim().replace(/\/$/,'');if(!/^https:\/\//i.test(BASE))throw Error('Use the HTTPS URL of your Render service.');const code=(process.env.PROMPT2VIDEO_PAIR_CODE||await ask('Enter the 6-digit pairing code: ')).trim();rl.close();const pair=await post('/api/local/pair/claim',{code,name:os.hostname()});const token=pair.token,out=path.resolve('Prompt2Video-Local-Renders');fs.mkdirSync(out,{recursive:true});console.log('Paired. Keep this process running.');let alive=true;process.on('SIGINT',()=>alive=false);while(alive){try{const ff=spawnSync('ffmpeg',['-version'],{encoding:'utf8',timeout:3000}),bl=spawnSync('blender',['--version'],{encoding:'utf8',timeout:3000});await post('/api/local/heartbeat',{name:os.hostname(),software:{node:process.version,ffmpeg:ff.status===0,blender:bl.status===0,python:spawnSync('python3',['--version'],{encoding:'utf8'}).status===0}},token);const r=await fetch(BASE+'/api/local/next',{headers:{authorization:'Bearer '+token}}),d=await r.json();if(d.job){const j=d.job;let result={id:j.id};try{if(j.type==='render_3d')result={...result,...await render3D(j,out),ok:true};else if(j.type==='render_timeline'){result={...result,...await renderTimeline(j,out)};const video=fs.readFileSync(result.file);const upload=await fetch(BASE+'/api/local/upload/'+encodeURIComponent(j.id),{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'video/mp4'},body:video});const uploaded=await upload.json().catch(()=>({}));if(!upload.ok)throw Error(uploaded.error||'Could not upload the finished film to NOVARIS Video');result.videoUrl='/api/local/jobs/'+encodeURIComponent(j.id)+'/content';result.cloudUploaded=true;result.ok=true}else if(j.type==='render_motion'){if(ff.status!==0)throw Error('FFmpeg not installed');const secs=Math.max(3,Math.min(30,Number(j.duration)||8)),file=path.join(out,'prompt2video-'+j.id+'.mp4');const x=spawnSync('ffmpeg',['-y','-f','lavfi','-i',`color=c=0x151b35:s=1280x720:r=24:d=${secs}`,'-vf',"drawbox=x='mod(t*110,1280)':y=260:w=190:h=190:color=white@0.16:t=fill",'-c:v','libx264','-pix_fmt','yuv420p',file],{encoding:'utf8',timeout:120000});if(x.status!==0)throw Error((x.stderr||'FFmpeg failed').slice(-400));result={...result,file,bytes:fs.statSync(file).size,ok:true}}else throw Error('Unsupported job type')}catch(e){result={...result,ok:false,error:e.message}}await post('/api/local/result',result,token);console.log(result.ok?'Rendered '+result.file:'Render error '+result.error)}await sleep(2500)}catch(e){console.error('Bridge:',e.message);await sleep(5000)}}}
main().catch(e=>{console.error(e.message);process.exit(1)});
