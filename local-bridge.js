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
async function main(){console.log('NOVARIS Video Local Bridge · Blender + FFmpeg');if(!BASE)BASE=(await ask('Enter your Render app URL (https://your-service.onrender.com): ')).trim().replace(/\/$/,'');if(!/^https:\/\//i.test(BASE))throw Error('Use the HTTPS URL of your Render service.');const code=(process.env.PROMPT2VIDEO_PAIR_CODE||await ask('Enter the 6-digit pairing code: ')).trim();rl.close();const pair=await post('/api/local/pair/claim',{code,name:os.hostname()});const token=pair.token,out=path.resolve('Prompt2Video-Local-Renders');fs.mkdirSync(out,{recursive:true});console.log('Paired. Keep this process running.');let alive=true;process.on('SIGINT',()=>alive=false);while(alive){try{const ff=spawnSync('ffmpeg',['-version'],{encoding:'utf8',timeout:3000}),bl=spawnSync('blender',['--version'],{encoding:'utf8',timeout:3000});await post('/api/local/heartbeat',{name:os.hostname(),software:{node:process.version,ffmpeg:ff.status===0,blender:bl.status===0,python:spawnSync('python3',['--version'],{encoding:'utf8'}).status===0}},token);const r=await fetch(BASE+'/api/local/next',{headers:{authorization:'Bearer '+token}}),d=await r.json();if(d.job){const j=d.job;let result={id:j.id};try{if(j.type==='render_3d')result={...result,...await render3D(j,out),ok:true};else if(j.type==='render_motion'){if(ff.status!==0)throw Error('FFmpeg not installed');const secs=Math.max(3,Math.min(30,Number(j.duration)||8)),file=path.join(out,'prompt2video-'+j.id+'.mp4');const x=spawnSync('ffmpeg',['-y','-f','lavfi','-i',`color=c=0x151b35:s=1280x720:r=24:d=${secs}`,'-vf',"drawbox=x='mod(t*110,1280)':y=260:w=190:h=190:color=white@0.16:t=fill",'-c:v','libx264','-pix_fmt','yuv420p',file],{encoding:'utf8',timeout:120000});if(x.status!==0)throw Error((x.stderr||'FFmpeg failed').slice(-400));result={...result,file,bytes:fs.statSync(file).size,ok:true}}else throw Error('Unsupported job type')}catch(e){result={...result,ok:false,error:e.message}}await post('/api/local/result',result,token);console.log(result.ok?'Rendered '+result.file:'Render error '+result.error)}await sleep(2500)}catch(e){console.error('Bridge:',e.message);await sleep(5000)}}}
main().catch(e=>{console.error(e.message);process.exit(1)});
