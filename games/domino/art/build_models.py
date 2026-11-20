"""Ejecutar dentro de Blender. Modelos originales del Dominó; no requiere addons externos."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

ROOT = Path(r'C:/Users/Andres/Documents/informatica/proyectos/gameCenter/games/domino')
OUT = ROOT / 'public/assets/models'
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.data.scenes.new('Domino_Art')
bpy.context.window.scene = scene

def material(name, color, roughness, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    mat.diffuse_color = (*color, 1)
    return mat

ivory = material('Marfil cerámico', (0.94, 0.89, 0.74), .27)
ink = material('Puntos de obsidiana', (.012, .022, .025), .33)
gold = material('Latón cepillado', (.65, .4, .12), .3, .65)
wood = material('Nogal', (.115, .042, .022), .38)
felt = material('Tapete verde petróleo', (.018, .16, .12), .98)
shader = next(n for n in felt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
noise = felt.node_tree.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 190
bump = felt.node_tree.nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = .18
bump.inputs['Distance'].default_value = .015
felt.node_tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
felt.node_tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])

def box(name, size, location, mat, bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    modifier = obj.modifiers.new('Bordes suaves', 'BEVEL')
    modifier.width = bevel
    modifier.segments = 3
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return obj

def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, use_active_scene=True, export_yup=True, export_extras=True)

table = [box('Table', (20.4, 17, .65), (0, 0, -.48), wood, .7),
         box('BrassBorder', (19.5, 16.1, .07), (0, 0, -.11), gold, .5),
         box('Mat', (19.1, 15.7, .08), (0, 0, -.055), felt, .45)]
for x in [-8, 8]:
    for y in [-6.4, 6.4]:
        table.append(box('Leg', (.65, .65, 5), (x, y, -3.15), wood, .12))
export(OUT/'table.glb', table)

patterns = {0: [], 1: [(0,0)], 2: [(-1,1),(1,-1)], 3: [(-1,1),(0,0),(1,-1)],
            4: [(-1,1),(1,1),(-1,-1),(1,-1)], 5: [(-1,1),(1,1),(0,0),(-1,-1),(1,-1)],
            6: [(-1,1),(1,1),(-1,0),(1,0),(-1,-1),(1,-1)]}
tiles = []
for a in range(7):
    for b in range(a,7):
        parts = [box('Body', (1.8, .84, .22), (0,0,.11), ivory, .055),
                 box('Divider', (.018, .71, .008), (0,0,.224), ink, .005)]
        for value, center in [(a,-.45),(b,.45)]:
            for px, py in patterns[value]:
                bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.063, depth=.008, location=(center+px*.21,py*.22,.226))
                dot=bpy.context.object
                dot.data.materials.append(ink)
                parts.append(dot)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in parts: obj.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        bpy.ops.object.join()
        obj=bpy.context.object
        asset_name=f'Tile_{a}_{b}'
        previous=bpy.data.objects.get(asset_name)
        if previous and previous != obj: previous.name='Archive_'+asset_name
        obj.name=asset_name
        scene.cursor.location=(0,0,0)
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        tiles.append(obj)
export(OUT/'tiles.glb', tiles)

# La composición del original permite inspeccionar los 28 valores, sin alterar los GLB.
for index, obj in enumerate(tiles):
    obj.location=((index%7-3)*2.3, (index//7-1.5)*2.6, .02)
bpy.ops.object.camera_add(location=(0,-20,25))
camera=bpy.context.object
camera.name='DominoCamera'
camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'
camera.data.ortho_scale=25
scene.camera=camera
for location, power, size in [((0,-4,15),2400,12),((8,6,10),1800,8)]:
    bpy.ops.object.light_add(type='AREA', location=location)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.shape='DISK'
    lamp.data.size=size
    lamp.rotation_euler=(-lamp.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('DominoWorld')
scene.world.use_nodes=True
background=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
background.inputs['Color'].default_value=(.08,.1,.12,1)
background.inputs['Strength'].default_value=.6
scene.render.resolution_x=1200
scene.render.resolution_y=900
scene.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/domino.blend'))
print('Exportados table.glb, tiles.glb y art/domino.blend')

# Imágenes estáticas del modo 2D: atlas con celdas de 256x160 y mesa cenital.
camera.location=(0,0,30)
camera.rotation_euler=(0,0,0)
camera.data.ortho_scale=16.1
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.resolution_x=1792
scene.render.resolution_y=640
scene.render.resolution_percentage=100
for obj in table: obj.hide_render=True
for index,obj in enumerate(tiles): obj.location=((index%7-3)*2.3,(1.5-index//7)*1.4375,0)
scene.render.filepath=str(OUT/'tiles-2d.png')
bpy.ops.render.render(write_still=True)
for obj in tiles: obj.hide_render=True
for obj in table: obj.hide_render=False
camera.data.ortho_scale=21
scene.render.resolution_x=1260
scene.render.resolution_y=1050
scene.render.filepath=str(OUT/'table-2d.png')
bpy.ops.render.render(write_still=True)
for obj in tiles: obj.hide_render=False
camera.location=(0,-20,25)
camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.ortho_scale=25
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/domino.blend'))
print('Renderizados atlas 2D y mesa 2D')
