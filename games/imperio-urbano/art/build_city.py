"""Regenera la maqueta y recursos en una sesión independiente de Blender en segundo plano.

blender --background --factory-startup --threads 8 --python-exit-code 1 --python build_city.py
"""
import sys
import json
import math
import subprocess
import gzip
import tempfile
from pathlib import Path
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
PUBLIC=HERE.parent/'public'
OUT=PUBLIC/'assets'/'city'
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
from architecture import island, tile_mesh
from pieces import CLASSIC_TOKEN_COUNT, URBAN_TOKENS, piece, die, development, residential_plot
from geometry import Mesh, WATER


def board_data():
    script="""import {BOARD,GROUPS} from './board-data.js';
    import {plot,MAP_WIDTH} from './tv-space.js';
    console.log(JSON.stringify({tiles:BOARD.map(tile=>({...tile,...plot(tile),district:GROUPS[tile.group]?.[0]})),width:MAP_WIDTH}));"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=PUBLIC,encoding='utf8'))


def token_catalog():
    script = """import {TOKEN_COLORS,TOKEN_MODELS} from './tokens.js';
    console.log(JSON.stringify(TOKEN_MODELS.map((name,i)=>[name,TOKEN_COLORS[i]])));"""
    catalog = json.loads(subprocess.check_output(['node','--input-type=module','-e',script],
                                                cwd=PUBLIC,encoding='utf8'))
    if len(catalog) != CLASSIC_TOKEN_COUNT+len(URBAN_TOKENS):
        raise ValueError('Cada ficha del catálogo necesita un modelo.')
    names = {name for name,_ in catalog}
    if len(names) != len(catalog) or '' in names or names.intersection({'die','house','hotel'}):
        raise ValueError('Cada ficha necesita un nombre de archivo distinto.')
    return catalog


def material():
    mat=bpy.data.materials.new('Esmalte de la bahía')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    vertex=nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='Pigment'
    shader=next(node for node in nodes if node.type=='BSDF_PRINCIPLED')
    mat.node_tree.links.new(vertex.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.72
    return mat


def export(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs: obj.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.export_scene.gltf(filepath=str(OUT/name),export_format='GLB',use_selection=True,
                              export_texcoords=True,export_tangents=False,export_animations=False,
                              export_cameras=False,export_lights=False,export_yup=True)
    raw=OUT/name
    (OUT/(name+'.gz')).write_bytes(gzip.compress(raw.read_bytes(),compresslevel=8,mtime=0))
    raw.unlink()


def plaques(tiles,collection,pigment):
    verts=[];faces=[];uvs=[];corners=Mesh()
    for tile in tiles:
        i=tile['id'];cx,cz=tile['center'];ax,az=tile['along'];ix,iz=tile['inward']
        def point(along,depth,z):
            return (cx+ax*along+ix*depth,-cz-az*along-iz*depth,z)
        side=i%10==0
        a,b=(1.52,4.19) if side else (-1.49,1.49)
        start=len(verts)
        # Antihorario visto desde arriba. El título siempre mira al exterior de la isla.
        verts.extend([point(a,-4.20,.042),point(b,-4.20,.042),point(b,-1.61,.042),point(a,-1.61,.042)])
        faces.append((start,start+1,start+2,start+3))
        u=(i%8)/8;v=1-(i//8+1)/5;du=1/8;dv=1/5
        uvs.extend([(u+.0001,v+.0001),(u+du-.0001,v+.0001),(u+du-.0001,v+dv-.0001),(u+.0001,v+dv-.0001)])
        if side:
            for x,y,w,d in [(0,-2.9,2.96,2.55),(2.88,.0,2.64,2.98)]:
                m=Mesh()
                m.box(x,y,.025,w,d,.036,'2d5659')
                for edge in [-1,1]:
                    m.box(x,y+edge*d*.41,.062,w*.81,.041,.007,'c9a968')
                for j in range(3):
                    xx=x+(j-1)*.28
                    m.shape([(xx-.12,.064),(xx+.12,.064),(xx,.083)],y,.57,'d3b070')
                m.transformed((cx,-cz),(ax,-az),(ix,-iz))
                offset=len(corners.verts);corners.verts.extend(m.verts);corners.colors.extend(m.colors)
                corners.faces.extend(tuple(offset+k for k in f) for f in m.faces)
    geo=bpy.data.meshes.new('Cuarenta parcelas');geo.from_pydata(verts,[],faces);geo.update()
    uv=geo.uv_layers.new(name='Cartelas')
    for loop,coord in zip(uv.data,uvs): loop.uv=coord
    mat=bpy.data.materials.new('Cartel esmaltado');mat.use_nodes=True
    shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value=.85
    node=mat.node_tree.nodes.new('ShaderNodeTexImage')
    with tempfile.TemporaryDirectory() as temp:
        image_path=Path(temp)/'rotulos.png'
        subprocess.run(['python',str(HERE/'lettering.py'),str(image_path)],input=json.dumps(tiles),text=True,check=True)
        node.image=bpy.data.images.load(str(image_path))
        node.image.pack()
    mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
    geo.materials.append(mat)
    obj=bpy.data.objects.new('Parcelas rotuladas',geo);collection.objects.link(obj)
    return [obj,corners.object('Esquinas del paseo',pigment,collection)]


def camera_setup():
    scene=bpy.context.scene
    camera=bpy.data.objects.new('Cámara de maquetas',bpy.data.cameras.new('Óptica ortográfica'))
    scene.collection.objects.link(camera)
    scene.camera=camera
    camera.data.type='ORTHO'
    scene.render.engine='CYCLES'
    scene.cycles.samples=8
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.world.use_nodes=True
    sky=next(node for node in scene.world.node_tree.nodes if node.type=='BACKGROUND')
    sky.inputs['Color'].default_value=(.81,.90,1.,1.)
    sky.inputs['Strength'].default_value=.85
    light=bpy.data.lights.new('Sol de la tarde','SUN')
    light.energy=2.6
    light.color=(1.,.88,.71)
    light.angle=math.radians(10)
    sun=bpy.data.objects.new('Sol de la tarde',light)
    scene.collection.objects.link(sun)
    sun.rotation_euler=Vector((.38,.47,-.80)).to_track_quat('-Z','Y').to_euler()
    scene.view_settings.view_transform='AgX'
    scene.render.film_transparent=True
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.quality=88
    scene.render.resolution_percentage=100
    return camera


def render(camera,path,width,height,span,focus,offset,top=False):
    scene=bpy.context.scene
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    camera.data.ortho_scale=span
    camera.location=Vector(focus)+Vector(offset)
    camera.rotation_euler=(0,0,0) if top else (-Vector(offset)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)


def export_piece_models(mat, collection):
    tokens = [piece(i,color).object(name,mat,collection) for i,(name,color) in enumerate(token_catalog())]
    accessories = [
        die().object('die',mat,collection),
        development(False).object('house',mat,collection),
        development(True).object('hotel',mat,collection),
    ]
    (OUT/'pieces').mkdir(parents=True,exist_ok=True)
    for obj in tokens+accessories:
        export([obj],f'pieces/{obj.name}.glb')
        obj.hide_render = True
    return tokens, accessories


def render_tokens(camera, tokens, first=0):
    folder = OUT/'tokens'
    folder.mkdir(parents=True,exist_ok=True)
    for i,obj in enumerate(tokens[first:],first):
        obj.hide_render = False
        render(camera,folder/f'{i}.webp',160,160,1.70,(0,0,.57),(-2.2,-3.7,2.0))
        obj.hide_render = True


def export_developments(mat, collection, camera):
    levels = [residential_plot(level).object(
        f'development-{level}' if level < 5 else 'development-hotel', mat, collection
    ) for level in range(1, 6)]
    export(levels, 'developments.glb')
    for obj in levels:
        obj.hide_render = True
    for obj in levels:
        obj.hide_render = False
        render(camera, HERE / 'renders' / f'{obj.name}.webp', 520, 380, 2.95,
               (0, 0, .47), (2, -3.8, 2.3))
        obj.hide_render = True


def empty_scene():
    if not bpy.app.background:
        raise RuntimeError('Usar una instancia nueva de Blender en segundo plano para proteger la escena abierta.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.world=bpy.data.worlds.new('Cielo de la bahía')
    return scene


def export_piece_assets(first_portrait=0):
    scene = empty_scene()
    tokens,_ = export_piece_models(material(),scene.collection)
    render_tokens(camera_setup(),tokens,first_portrait)


def main():
    if '--pieces' in sys.argv:
        export_piece_assets()
        return
    scene=empty_scene()
    for folder in [OUT,OUT/'tiles',OUT/'tokens',HERE/'renders']: folder.mkdir(parents=True,exist_ok=True)
    if '--developments' in sys.argv:
        export_developments(material(), scene.collection, camera_setup())
        return
    board=board_data(); mat=material(); col=scene.collection
    objects=[island().object('Isla del Alba',mat,col),*plaques(board['tiles'],col,mat)]
    properties=[]
    for tile in board['tiles']:
        model=tile_mesh(tile)
        x,z=tile['center']; ax,az=tile['along']; ix,iz=tile['inward']
        model.transformed((x,-z),(ax,-az),(ix,-iz))
        obj=model.object('solar_%02d'%tile['id'],mat,col)
        objects.append(obj)
        properties.append(obj)
    export(objects,'harbor.glb')
    tokens,accessories=export_piece_models(mat,col)
    camera=camera_setup()
    render(camera,OUT/'overview.webp',1280,820,54.7,(0,0,.15),(20,-31,30))
    render(camera,OUT/'map.webp',960,960,board['width'],(0,0,0),(0,0,34),True)
    render(camera,HERE/'renders'/'paseo.webp',920,480,7.9,(-8,-14.8,1.0),(2.8,-7.5,3.8))
    render(camera,HERE/'renders'/'aduana.webp',900,520,10.1,(0,1.6,2.1),(4,-10,5.9))
    # Aísla cada parcela sin alterar modelo, coordenadas ni orientación en la ciudad.
    for obj in objects: obj.hide_render=True
    for tile,obj in zip(board['tiles'],properties):
        obj.hide_render=False
        x,z=tile['building']; ax,az=tile['along']; ix,iz=tile['inward']
        focus=(x,-z,1.02)
        offset=(3.3*ax-6.9*ix,-3.3*az+6.9*iz,4.5)
        render(camera,OUT/'tiles'/('%d.webp'%tile['id']),228,200,4.25,focus,offset)
        obj.hide_render=True
    render_tokens(camera,tokens)
    for obj in accessories:
        obj.hide_render=False
        render(camera,HERE/'renders'/(obj.name+'.webp'),220,220,1.62,
               (0,0,0 if obj.name=='die' else .34),(2,-3.3,2.6))
        obj.hide_render=True
    export_developments(mat, col, camera)
    print('BLENDER',bpy.app.version_string,'mallas',len(objects)+len(tokens)+len(accessories),'triángulos ciudad',
          sum(sum(len(p.vertices)-2 for p in obj.data.polygons) for obj in objects))


if __name__=='__main__': main()
