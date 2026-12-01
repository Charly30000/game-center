"""Exporta la celda de guardia con Blender, conservando la escena que esté abierta."""

import gzip
from pathlib import Path
from tempfile import TemporaryDirectory

import bmesh
import bpy
from mathutils import Matrix


def export_guard_cell(destination):
    context = bpy.context
    previous_active = context.view_layer.objects.active
    previous_selection = tuple(context.selected_objects)
    collection = bpy.data.collections.new('Celda de guardia · exportación')
    context.scene.collection.children.link(collection)
    parts = []
    materials = []

    def mesh(name, color, metallic, boxes):
        mat = bpy.data.materials.new(name)
        materials.append(mat)
        mat.use_nodes = True
        shader = next(node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
        shader.inputs['Base Color'].default_value = (*color, 1)
        shader.inputs['Metallic'].default_value = metallic
        shader.inputs['Roughness'].default_value = .46
        bm = bmesh.new()
        for (x, y, z), (width, depth, height) in boxes:
            transform = Matrix.Translation((x, y, z)) @ Matrix.Diagonal((width, depth, height, 1))
            bmesh.ops.create_cube(bm, size=1, matrix=transform)
        data = bpy.data.meshes.new(name)
        bm.to_mesh(data)
        bm.free()
        part = bpy.data.objects.new(name, data)
        parts.append(part)
        collection.objects.link(part)
        data.materials.append(mat)

    try:
        mesh('Zócalo de piedra', (.16, .22, .21), 0, [((0, 0, .04), (3.02, 2.38, .08))])
        rods = [((x, y, .87), (.048, .048, 1.58))
                for y in (-1.10, 1.10) for x in (-1.22, -.97, -.72, -.47, -.22, .22, .47, .72, .97, 1.22)]
        rods += [((x, y, .87), (.048, .048, 1.58))
                 for x in (-1.40, 1.40) for y in (-.85, -.60, -.35, -.10, .15, .40, .65, .90)]
        frame = [((x, y, .88), (.115, .115, 1.60)) for x in (-1.40, 1.40) for y in (-1.10, 1.10)]
        frame += [((0, y, z), (2.92, .09, .09)) for y in (-1.10, 1.10) for z in (.16, .82, 1.66)]
        frame += [((x, 0, z), (.09, 2.20, .09)) for x in (-1.40, 1.40) for z in (.16, 1.66)]
        frame += [((x, -1.11, .87), (.07, .08, 1.44)) for x in (-.35, .35)]
        mesh('Barrotes y puerta', (.045, .081, .085), .62, rods + frame)
        mesh('Remates y cerrojo', (.57, .33, .10), .55,
             [((x, y, 1.69), (.15, .15, .085)) for x in (-1.40, 1.40) for y in (-1.10, 1.10)]
             + [((.23, -1.17, .87), (.19, .08, .125)), ((0, -1.17, 1.46), (.66, .065, .14))])
        for object_ in previous_selection:
            object_.select_set(False)
        for part in parts:
            part.select_set(True)
        context.view_layer.objects.active = parts[0]
        with TemporaryDirectory() as directory:
            glb = Path(directory) / 'guard-cell.glb'
            bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', use_selection=True)
            Path(destination).write_bytes(gzip.compress(glb.read_bytes(), compresslevel=9, mtime=0))
    finally:
        for part in parts:
            data = part.data
            bpy.data.objects.remove(part, do_unlink=True)
            bpy.data.meshes.remove(data)
        for material in materials:
            bpy.data.materials.remove(material)
        bpy.data.collections.remove(collection)
        for object_ in previous_selection:
            object_.select_set(True)
        context.view_layer.objects.active = previous_active


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    export_guard_cell(root / 'public' / 'assets' / 'city' / 'guard-cell.glb.gz')
