"""Ejecutar desde Blender MCP. No borra ni modifica la escena del usuario.
build(root) crea originales, SVG y GLB; render_batch(n) exporta PNG por lotes.
"""
import bpy
import math
import json
from pathlib import Path
from mathutils import Vector

PALETTE = {'red':'#ed4d62','yellow':'#f4b932','green':'#19af83','blue':'#377de8','wild':'#242441','back':'#242441'}
LABELS = {'draw2':'+2','draw4':'+4','wild':'4C','back':'4'}
ACTION_VALUES = ('skip','reverse')
COLOR_NAMES = {'red':'ROJO','yellow':'AMARILLO','green':'VERDE','blue':'AZUL'}

def material(name, hexcolor, emission=False):
    mat=bpy.data.materials.new('FC '+name)
    mat.use_nodes=True
    node=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    srgb=tuple(int(hexcolor[i:i+2],16)/255 for i in (1,3,5))
    rgb=tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in srgb)
    node.inputs['Base Color'].default_value=(*rgb,1)
    node.inputs['Roughness'].default_value=.55
    if emission:
        node.inputs['Emission Color'].default_value=(*rgb,1)
        node.inputs['Emission Strength'].default_value=.4
    return mat

def rounded(name,w,h,z,mat,depth=.015,r=.12):
    outline=[]
    for cx,cy,a in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(9):
            t=math.radians(a+i*90/8)
            outline.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    n=len(outline)
    vertices=[(x,y,z+dz) for dz in (-depth/2,depth/2) for x,y in outline]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh);FC_SCENE.collection.objects.link(obj)
    uv=mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for li in polygon.loop_indices:
            v=mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv=(v.x/w+.5,v.y/h+.5)
    return obj

def line(name,points,mat,width=.018,closed=False):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.bevel_depth=width;curve.bevel_resolution=2
    spline=curve.splines.new('POLY');spline.points.add(len(points)-1)
    for p,co in zip(spline.points,points):p.co=(*co,1)
    spline.use_cyclic_u=closed
    obj=bpy.data.objects.new(name,curve);FC_SCENE.collection.objects.link(obj);obj.data.materials.append(mat)
    return obj

def text(name,value,x,y,size,mat,z=.055,angle=0):
    font=bpy.data.curves.new(name,'FONT');font.body=value;font.align_x='CENTER';font.align_y='CENTER';font.size=size;font.extrude=.001
    obj=bpy.data.objects.new(name,font);FC_SCENE.collection.objects.link(obj);obj.location=(x,y,z);obj.rotation_euler.z=angle;obj.data.materials.append(mat)
    return obj

def action_symbol(value,mat):
    if value=='skip':
        objects=[line('FC bloqueo',[(.39*math.cos(i*math.tau/48),.39*math.sin(i*math.tau/48),.055) for i in range(48)],mat,.045,True),
                 line('FC diagonal',[(-.3,-.3,.055),(.3,.3,.055)],mat,.045)]
        parts=('ring','slash')
    else:
        objects=[line('FC sentido',[(-.43,.2,.055),(.43,.2,.055),(.2,.43,.055)],mat,.045),
                 line('FC sentido opuesto',[(.43,-.2,.055),(-.43,-.2,.055),(-.2,-.43,.055)],mat,.045)]
        parts=('forward','backward')
    for obj,part in zip(objects,parts):
        obj['fc_action']=value;obj['fc_symbol_role']='center';obj['fc_symbol_part']=part
    return objects

def action_corners(symbol,value,parent=None):
    corners=[];scale=.30
    for corner,x,y,angle in [('upper',-.64,1.17,0),('lower',.64,-1.17,math.pi)]:
        for source in symbol:
            obj=source.copy();obj.data=source.data.copy();obj.name=f'FC esquina {corner} {source["fc_symbol_part"]}'
            FC_SCENE.collection.objects.link(obj);obj.parent=parent
            obj.location=(x,y,.055*(1-scale));obj.rotation_euler=(0,0,angle);obj.scale=(scale,scale,scale)
            obj['fc_action']=value;obj['fc_symbol_role']='corner';obj['fc_corner']=corner
            corners.append(obj)
    return corners

def svg(face,color,value):
    fill=PALETTE[color];label=LABELS.get(value,value)
    symbol=f'<text x="128" y="203" font-size="104" text-anchor="middle" dominant-baseline="middle">{label.replace("<","&lt;").replace(">","&gt;")}</text>'
    if value=='skip':symbol='<circle cx="128" cy="192" r="52" stroke="#fff9ee" stroke-width="13" fill="none"/><path d="M90 230L166 154" stroke="#fff9ee" stroke-width="13"/>'
    if value=='reverse':symbol='<path d="M75 170H180L156 146M180 214H75L99 238" fill="none" stroke="#fff9ee" stroke-linecap="round" stroke-linejoin="round" stroke-width="15"/>'
    definitions=''
    corner=f'<text x="27" y="53" font-size="30">{label.replace("<","&lt;").replace(">","&gt;")}</text>'
    if value in ACTION_VALUES:
        definitions=f'<defs><g id="fc-{value}">{symbol}</g></defs>'
        symbol=f'<use href="#fc-{value}" data-symbol-role="center"/>'
        corner=f'<use href="#fc-{value}" data-symbol-role="corner" transform="translate(52 52) scale(.26) translate(-128 -192)"/>'
    if color in ('wild','back'):
        diamonds=''.join(f'<rect x="{x}" y="{y}" width="47" height="47" rx="8" fill="{PALETTE[c]}" transform="rotate(45 {x+23.5} {y+23.5})"/>' for c,x,y in [('red',104,111),('yellow',147,154),('blue',104,197),('green',61,154)])
        symbol=diamonds+(f'<text x="128" y="294" font-size="54" text-anchor="middle">{label}</text>' if value!='wild' else '')
    outline='' if color in ('wild','back') else '<path d="M128 65L224 192L128 319L32 192Z" fill="none" stroke="#fff9ee" stroke-opacity=".28" stroke-width="3"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="384" viewBox="0 0 256 384">{definitions}<rect x="3" y="3" width="250" height="378" rx="27" fill="#fff9ee"/><rect x="12" y="12" width="232" height="360" rx="20" fill="{fill}"/>{outline}<g fill="#fff9ee" font-family="DejaVu Sans,sans-serif" font-weight="bold">{corner}{symbol}<g transform="rotate(180 128 192)">{corner}</g></g></svg>'

def build(root):
    global FC_SCENE,FC_ROOT,FC_JOBS,FC_INDEX,FC_PREVIOUS
    FC_ROOT=Path(root);FC_JOBS=[];FC_INDEX=0;FC_PREVIOUS=bpy.context.window.scene
    for directory in ['public/assets/cards/2d','public/assets/cards/3d','public/assets/cards/svg','public/assets/models','art/source']:(FC_ROOT/directory).mkdir(parents=True,exist_ok=True)
    FC_SCENE=bpy.data.scenes.new('4 Colors - cartas originales');bpy.context.window.scene=FC_SCENE
    try:FC_SCENE.render.engine='CYCLES'
    except TypeError:pass
    FC_SCENE.cycles.samples=8;FC_SCENE.cycles.use_denoising=True
    FC_SCENE.render.resolution_x=256;FC_SCENE.render.resolution_y=384;FC_SCENE.render.resolution_percentage=100
    FC_SCENE.render.image_settings.file_format='PNG';FC_SCENE.render.film_transparent=True
    FC_SCENE.world=bpy.data.worlds.new('FC Estudio');FC_SCENE.world.use_nodes=True
    next(n for n in FC_SCENE.world.node_tree.nodes if n.type=='BACKGROUND').inputs['Color'].default_value=(.32,.35,.45,1)
    FC_SCENE.view_settings.view_transform='Standard'
    mats={key:material(key,value) for key,value in PALETTE.items()};ivory=material('marfil','#fff9ee');white=material('tinta','#fff9ee',True)
    for location,power,size in [((2,1,6),350,5),((-3,-1,4),200,4)]:
        data=bpy.data.lights.new('FC Softbox','AREA');data.energy=power;data.shape='DISK';data.size=size
        obj=bpy.data.objects.new('FC Softbox',data);FC_SCENE.collection.objects.link(obj);obj.location=location
        obj.rotation_euler=(Vector((0,0,0))-obj.location).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.objects.new('FC Camera',bpy.data.cameras.new('FC Camera'));FC_SCENE.collection.objects.link(camera);camera.data.type='ORTHO';FC_SCENE.camera=camera
    faces=[(f'{color}-{value}',color,value) for color in ['red','yellow','green','blue'] for value in [str(i) for i in range(10)]+['skip','reverse','draw2']]+[('wild-wild','wild','wild'),('wild-draw4','wild','draw4'),('back','back','back')]
    for face,color,value in faces:
        before=set(FC_SCENE.objects)
        rounded('FC '+face,2,3,0,ivory,.045,.20)
        rounded('FC tinta',1.85,2.85,.029,mats[color],.008,.15)
        if color not in ('wild','back'):
            line('FC diamante',[(0,1,.042),(.76,0,.042),(0,-1,.042),(-.76,0,.042)],white,.007,True)
        label=LABELS.get(value,value)
        if value not in ACTION_VALUES:
            text('FC indice',label,-.64,1.17,.26,white)
            text('FC indice inferior',label,.64,-1.17,.26,white,angle=math.pi)
        if color in ('wild','back'):
            for c,x,y in [('red',0,.38),('yellow',.38,0),('blue',0,-.38),('green',-.38,0)]:
                obj=rounded('FC prisma '+c,.46,.46,.052,mats[c],.012,.05);obj.rotation_euler.z=math.pi/4;obj.location.x=x;obj.location.y=y
            if value!='wild':text('FC comodin',label,0,-.88,.48,white)
        elif value in ACTION_VALUES:
            action_corners(action_symbol(value,white),value)
        else:text('FC valor',label,0,0,1.1 if len(label)==1 else .85,white)
        objects=list(set(FC_SCENE.objects)-before)
        # El GLB conserva números y símbolos como geometría; no depende de fuentes.
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.convert(target='MESH')
        bpy.ops.export_scene.gltf(filepath=str(FC_ROOT/'public/assets/models'/f'{face}.glb'),export_format='GLB',use_selection=True,use_active_scene=True,export_extras=True)
        for obj in objects:obj.hide_render=True
        (FC_ROOT/'public/assets/cards/svg'/f'{face}.svg').write_text(svg(face,color,value),encoding='utf-8')
        FC_JOBS.append((face,objects))
    (FC_ROOT/'art/source/cards-manifest.json').write_text(json.dumps({'faces':[item[0] for item in FC_JOBS],'deckSize':108,'width':256,'height':384,'generator':'Blender 5.2 / build_cards.py'},indent=2),encoding='utf-8')
    bpy.data.libraries.write(str(FC_ROOT/'art/source/cards.blend'),{FC_SCENE},fake_user=True)
    bpy.context.window.scene=FC_PREVIOUS
    bpy.app.driver_namespace['four_colors_art']=globals()
    print('Creados',len(FC_JOBS),'SVG y GLB. Pendientes PNG: render_batch(n).')

def render_batch(count=5):
    global FC_INDEX
    previous=bpy.context.window.scene;bpy.context.window.scene=FC_SCENE
    for face,objects in FC_JOBS[FC_INDEX:FC_INDEX+count]:
        for obj in objects:obj.hide_render=False
        for mode,location,scale in [('2d',(0,0,6),3.22),('3d',(2,-2.8,6),5.2)]:
            camera=FC_SCENE.camera;camera.location=location;camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=scale
            FC_SCENE.render.filepath=str(FC_ROOT/'public/assets/cards'/mode/f'{face}.png')
            bpy.ops.render.render(write_still=True,scene=FC_SCENE.name)
        for obj in objects:obj.hide_render=True
        FC_INDEX+=1
    bpy.context.window.scene=previous
    (FC_ROOT/'art/source/render-status.json').write_text(json.dumps({'done':FC_INDEX,'total':len(FC_JOBS)}),encoding='utf-8')
    print('PNG 2D y 3D:',FC_INDEX,'/',len(FC_JOBS))

def save_gallery():
    """Guardar una vista de conjunto y biblioteca revisable tras los renders."""
    previous=bpy.context.window.scene;bpy.context.window.scene=FC_SCENE
    for index,(face,objects) in enumerate(FC_JOBS):
        group=FC_SCENE.objects.get('Carta '+face)
        if group is None:
            group=bpy.data.objects.new('Carta '+face,None);FC_SCENE.collection.objects.link(group)
        for obj in objects:obj.parent=group;obj.hide_render=False
        group.location=((index%13-6)*2.4,(2-index//13)*3.3,0)
    camera=FC_SCENE.camera;camera.location=(0,0,40);camera.rotation_euler=(0,0,0);camera.data.ortho_scale=34.5
    FC_SCENE.render.resolution_x=2048;FC_SCENE.render.resolution_y=1152
    FC_SCENE.render.filepath=str(FC_ROOT/'art/source/cards-overview.png')
    bpy.ops.render.render(write_still=True,scene=FC_SCENE.name)
    bpy.data.libraries.write(str(FC_ROOT/'art/source/cards.blend'),{FC_SCENE},fake_user=True)
    bpy.context.window.scene=previous
    print('Galería de 55 cartas y biblioteca Blender guardadas.')

def prepare_action_repair(root):
    """Reutiliza la biblioteca existente y prepara solo los ocho cambios solicitados."""
    global FC_SCENE,FC_ROOT,FC_ACTION_JOBS,FC_ACTION_INDEX
    FC_ROOT=Path(root);FC_ACTION_JOBS=[];FC_ACTION_INDEX=0
    with bpy.data.libraries.load(str(FC_ROOT/'art/source/cards.blend'),link=False) as (available,loaded):
        loaded.scenes=[name for name in available.scenes if name.startswith('4 Colors - cartas originales')][:1]
    if not loaded.scenes:raise RuntimeError('No se encuentra la biblioteca de cartas.')
    FC_SCENE=loaded.scenes[0];previous=bpy.context.window.scene;bpy.context.window.scene=FC_SCENE
    try:
        for obj in FC_SCENE.objects:
            if obj.type not in ('CAMERA','LIGHT','EMPTY'):obj.hide_render=True
        for color in ('red','yellow','green','blue'):
            for value in ACTION_VALUES:
                face=f'{color}-{value}';name='Carta '+face
                group=next(obj for obj in FC_SCENE.objects if obj.name==name or obj.name.startswith(name+'.'))
                parts={'FC bloqueo':'ring','FC diagonal':'slash'} if value=='skip' else {'FC sentido opuesto':'backward','FC sentido':'forward'}
                symbol=[]
                for obj in list(group.children):
                    if obj.name.startswith(('FC indice','FC esquina')):
                        bpy.data.objects.remove(obj,do_unlink=True);continue
                    for prefix,part in parts.items():
                        if obj.name==prefix or obj.name.startswith(prefix+'.'):
                            obj['fc_action']=value;obj['fc_symbol_role']='center';obj['fc_symbol_part']=part;symbol.append(obj);break
                if len(symbol)!=2:raise RuntimeError('Símbolo central incompleto: '+face)
                action_corners(symbol,value,group)
                FC_ACTION_JOBS.append((face,group,list(group.children),tuple(group.location)))
                (FC_ROOT/'public/assets/cards/svg'/f'{face}.svg').write_text(svg(face,color,value),encoding='utf-8')
    finally:bpy.context.window.scene=previous
    bpy.app.driver_namespace['four_colors_action_repair']=globals()
    print('Preparadas',len(FC_ACTION_JOBS),'cartas; las otras 47 no se exportan ni renderizan.')

def render_action_batch(count=2):
    global FC_ACTION_INDEX
    previous=bpy.context.window.scene;bpy.context.window.scene=FC_SCENE
    try:
        FC_SCENE.render.resolution_x=256;FC_SCENE.render.resolution_y=384;FC_SCENE.render.resolution_percentage=100
        for face,group,objects,location in FC_ACTION_JOBS[FC_ACTION_INDEX:FC_ACTION_INDEX+count]:
            group.location=(0,0,0)
            try:
                for obj in objects:obj.hide_render=False
                bpy.ops.object.select_all(action='DESELECT')
                for obj in objects:obj.select_set(True)
                bpy.context.view_layer.objects.active=objects[0]
                bpy.ops.export_scene.gltf(filepath=str(FC_ROOT/'public/assets/models'/f'{face}.glb'),export_format='GLB',use_selection=True,use_active_scene=True,export_extras=True)
                for mode,position,scale in [('2d',(0,0,6),3.22),('3d',(2,-2.8,6),5.2)]:
                    camera=FC_SCENE.camera;camera.location=position;camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=scale
                    FC_SCENE.render.filepath=str(FC_ROOT/'public/assets/cards'/mode/f'{face}.png')
                    bpy.ops.render.render(write_still=True,scene=FC_SCENE.name)
                FC_ACTION_INDEX+=1
            finally:
                group.location=location
                for obj in objects:obj.hide_render=True
    finally:bpy.context.window.scene=previous
    (FC_ROOT/'art/source/action-render-status.json').write_text(json.dumps({'done':FC_ACTION_INDEX,'total':len(FC_ACTION_JOBS),'faces':[job[0] for job in FC_ACTION_JOBS]}),encoding='utf-8')
    print('Acciones actualizadas:',FC_ACTION_INDEX,'/',len(FC_ACTION_JOBS))

def finish_action_repair():
    if FC_ACTION_INDEX!=len(FC_ACTION_JOBS):raise RuntimeError('Faltan cartas por renderizar.')
    previous=bpy.context.window.scene;bpy.context.window.scene=FC_SCENE
    try:
        for obj in FC_SCENE.objects:obj.hide_render=False
        camera=FC_SCENE.camera;camera.location=(0,0,40);camera.rotation_euler=(0,0,0);camera.data.ortho_scale=34.5
        FC_SCENE.render.resolution_x=2048;FC_SCENE.render.resolution_y=1152
        FC_SCENE.render.filepath=str(FC_ROOT/'art/source/cards-overview.png')
        bpy.ops.render.render(write_still=True,scene=FC_SCENE.name)
        bpy.data.libraries.write(str(FC_ROOT/'art/source/cards.blend'),{FC_SCENE},fake_user=True)
    finally:bpy.context.window.scene=previous
    print('Biblioteca y galería actualizadas; escena del usuario conservada:',previous.name)
