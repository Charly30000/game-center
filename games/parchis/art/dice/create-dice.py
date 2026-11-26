"""Original themed dice, authored in Blender; run in Blender's Python console."""
import bpy
import math
import re
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'public' / 'assets' / 'dice'
OUTPUT.mkdir(parents=True, exist_ok=True)
scene = bpy.data.scenes.new('Parchis_Themed_Dice')
bpy.context.window.scene = scene

# Read dynamic exporter identifiers before selecting the binary format.
formats = [i.identifier for i in bpy.ops.export_scene.gltf.get_rna_type().properties['export_format'].enum_items]
if not formats:
    try:
        bpy.ops.export_scene.gltf(export_format='__inspect_formats__')
    except TypeError as error:
        formats = re.findall(r"'([^']+)'", str(error))
export_format = next(value for value in formats if value == 'GLB')
bevel_method = next(i.identifier for i in bpy.types.BevelModifier.bl_rna.properties['limit_method'].enum_items if i.identifier == 'NONE')
curve_dimension = next(i.identifier for i in bpy.types.Curve.bl_rna.properties['dimensions'].enum_items if i.identifier.endswith('3D'))

THEMES = [
    ('classic', (0.64, 0.32, 0.10, 1), (0.035, 0.025, 0.016, 1), (0.96, 0.71, 0.29, 1), 'round'),
    ('garden', (0.11, 0.43, 0.24, 1), (0.95, 0.95, 0.68, 1), (0.65, 0.83, 0.42, 1), 'leaf'),
    ('night', (0.055, 0.065, 0.23, 1), (1.0, 0.78, 0.30, 1), (0.33, 0.55, 0.91, 1), 'star'),
    ('halloween', (0.85, 0.22, 0.035, 1), (0.12, 0.035, 0.19, 1), (0.30, 0.075, 0.40, 1), 'round'),
    ('christmas', (0.045, 0.31, 0.20, 1), (0.96, 0.94, 0.82, 1), (0.83, 0.16, 0.10, 1), 'snow'),
]
PIPS = {1:[(0,0)],2:[(-1,-1),(1,1)],3:[(-1,-1),(0,0),(1,1)],4:[(-1,-1),(-1,1),(1,-1),(1,1)],5:[(-1,-1),(-1,1),(0,0),(1,-1),(1,1)],6:[(-1,-1),(-1,0),(-1,1),(1,-1),(1,0),(1,1)]}
# Exporter maps Blender Z-up to glTF Y-up: +Z front 1, +Y top 2, +X right 3.
FACES = [(1,(0,-1,0),(1,0,0),(0,0,1)),(6,(0,1,0),(-1,0,0),(0,0,1)),(3,(1,0,0),(0,1,0),(0,0,1)),(4,(-1,0,0),(0,-1,0),(0,0,1)),(2,(0,0,1),(1,0,0),(0,1,0)),(5,(0,0,-1),(1,0,0),(0,-1,0))]

def material(name, color, metallic=0, roughness=.38):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat

def sphere(name, location, scale, normal, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = Vector(normal).to_track_quat('Z','Y').to_euler()
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return obj

def star(name, center, normal, u, v, mat, tips=5):
    verts = [tuple(center)]
    for j in range(tips*2):
        angle = j*math.pi/tips
        radius = .145 if j%2==0 else .068
        verts.append(tuple(center+u*math.cos(angle)*radius+v*math.sin(angle)*radius))
    faces = [(0,j+1,(j+1)%(tips*2)+1) for j in range(tips*2)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj

results=[]
for index,(theme,base,ink,accent,shape) in enumerate(THEMES):
    bpy.ops.object.select_all(action='DESELECT')
    body_mat=material(theme+'_body',base,.08 if theme=='classic' else .22,.32)
    pip_mat=material(theme+'_pips',ink,.25,.29)
    edge_mat=material(theme+'_inlay',accent,.6,.26)
    bpy.ops.mesh.primitive_cube_add(size=2)
    body=bpy.context.object
    body.name='Parchis_Die_'+theme
    body.data.materials.append(body_mat)
    bevel=body.modifiers.new('Soft edges','BEVEL')
    bevel.width=.15
    bevel.segments=5
    bevel.limit_method=bevel_method
    bpy.context.view_layer.objects.active=body
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    parts=[body]
    for value,n,ux,vy in FACES:
        normal,u,v=Vector(n),Vector(ux),Vector(vy)
        # Thin corner inlays leave every pip unobstructed.
        for a,b in [(-1,-1),(-1,1),(1,-1),(1,1)]:
            pos=normal*1.003+u*(a*.72)+v*(b*.72)
            parts.append(sphere(theme+'_inlay',pos,(.037,.037,.018),normal,edge_mat))
        for a,b in PIPS[value]:
            pos=normal*1.009+u*(a*.40)+v*(b*.40)
            if shape in ('star','snow'):
                parts.append(star(theme+'_pip_'+str(value),pos,normal,u,v,pip_mat,6 if shape=='snow' else 5))
            else:
                parts.append(sphere(theme+'_pip_'+str(value),pos,(.095,.145,.024) if shape=='leaf' else (.112,.112,.025),normal,pip_mat))
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=body
    bpy.ops.object.join()
    body['theme']=theme
    body['face_values']='front:+Z=1;top:+Y=2;right:+X=3;left:-X=4;bottom:-Y=5;back:-Z=6'
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/(theme+'.glb')),export_format=export_format,use_selection=True,use_active_scene=True,export_yup=True,export_apply=True,export_extras=True)
    results.append((theme,len(body.data.vertices),len(body.data.polygons),(OUTPUT/(theme+'.glb')).stat().st_size))
    body.location.x=(index-2)*3.0
    body.rotation_euler=(math.radians(15),0,math.radians(-15))

# Preview setup is kept in the source scene; only each selected die was exported.
bpy.ops.object.camera_add(location=(7,-17,12))
camera=bpy.context.object
camera.name='Parchis_Dice_Preview_Camera'
camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=48
scene.camera=camera
for location,power,size in [((0,-6,9),1800,8),((4,4,7),1400,6),((-6,0,5),900,5)]:
    bpy.ops.object.light_add(type='AREA',location=location)
    light=bpy.context.object
    light.data.energy=power
    light.data.shape=next(i.identifier for i in light.data.bl_rna.properties['shape'].enum_items if i.identifier=='DISK')
    light.data.size=size
    light.rotation_euler=(Vector((0,0,0))-light.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('Parchis_Dice_World')
scene.world.use_nodes=True
background=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
background.inputs['Color'].default_value=(.13,.16,.21,1)
background.inputs['Strength'].default_value=.55
scene.render.resolution_x=1200
scene.render.resolution_y=600
scene.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'dice'/'parchis-dice.blend'),copy=True)
print('DICE_EXPORT',results)


