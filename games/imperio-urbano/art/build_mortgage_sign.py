"""Exporta el cartel de hipoteca que ocupa el solar de las construcciones."""

import gzip
import sys
from math import pi, radians
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from geometry import BRASS, IVORY, Mesh


def legend_mesh(collection):
    letters = bpy.data.curves.new('Hipotecada', 'FONT')
    letters.body = 'HIPOTECADA'
    letters.offset = .012
    letters.resolution_u = 4
    obj = bpy.data.objects.new('Texto del cartel', letters)
    collection.objects.link(obj)
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    try:
        coordinates = [vertex.co.copy() for vertex in mesh.vertices]
        faces = [tuple(face.vertices) for face in mesh.polygons]
        xmin, xmax = min(v.x for v in coordinates), max(v.x for v in coordinates)
        ymin, ymax = min(v.y for v in coordinates), max(v.y for v in coordinates)
        vertices = [((v.x-(xmin+xmax)/2)*1.78/(xmax-xmin),
                     (v.y-(ymin+ymax)/2)*.30/(ymax-ymin), .09) for v in coordinates]
        return vertices, faces
    finally:
        evaluated.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(letters)


def create_mortgage_sign(collection):
    sign, plate = Mesh(), Mesh()
    for x in (-.79, .79):
        for side in (-1, 1):
            sign.box(x, side*.39, 0, .17, .18, .07, '805b43')
            sign.beam((x, side*.39, .03), (x, 0, .72), .062, '664534', 4)
    plate.box(0, 0, -.055, 2.18, .68, .105, '593138', .045)
    plate.box(0, 0, .047, 2.08, .58, .022, BRASS, .012)
    plate.box(0, 0, .066, 1.99, .50, .018, '823638', .012)
    for x in (-.94, .94):
        for y in (-.19, .19):
            plate.globe(x, y, .085, .021, BRASS, .6, 8)
    plate.part(*legend_mesh(collection), IVORY)

    tilt = Matrix.Rotation(radians(49), 3, 'X')
    centre = Vector((0, -.22, .45))
    for turn in (0, pi):
        direction = Matrix.Rotation(turn, 3, 'Z')
        offset = len(sign.verts)
        sign.verts.extend(direction @ (centre+tilt @ Vector(v)) for v in plate.verts)
        sign.faces.extend(tuple(offset+i for i in face) for face in plate.faces)
        sign.colors.extend(plate.colors)

    material = bpy.data.materials.new('Esmalte granate y latón')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = 'Pigment'
    shader = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
    material.node_tree.links.new(pigment.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .62
    return sign.object('mortgage-sign', material, collection)


def export_mortgage_sign(destination):
    context = bpy.context
    previous_active = context.view_layer.objects.active
    previous_selection = tuple(context.selected_objects)
    collection = bpy.data.collections.new('Cartel de hipoteca · exportación')
    context.scene.collection.children.link(collection)
    obj = None
    try:
        obj = create_mortgage_sign(collection)
        for selected in previous_selection:
            selected.select_set(False)
        obj.select_set(True)
        context.view_layer.objects.active = obj
        with TemporaryDirectory() as directory:
            glb = Path(directory) / 'mortgage-sign.glb'
            bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', use_selection=True)
            Path(destination).write_bytes(gzip.compress(glb.read_bytes(), compresslevel=9, mtime=0))
    finally:
        if obj:
            mesh = obj.data
            material = mesh.materials[0]
            bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.meshes.remove(mesh)
            bpy.data.materials.remove(material)
        bpy.data.collections.remove(collection)
        for selected in previous_selection:
            selected.select_set(True)
        context.view_layer.objects.active = previous_active


if __name__ == '__main__':
    export_mortgage_sign(HERE.parent / 'public' / 'assets' / 'city' / 'mortgage-sign.glb.gz')
