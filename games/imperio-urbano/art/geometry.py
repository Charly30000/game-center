"""Geometría plana de la maqueta. Se hornea en una malla por parcela con color por vértice."""
import math
from functools import lru_cache
import bpy
from mathutils import Vector


@lru_cache(None)
def rgba(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i+2], 16)/255 for i in (0, 2, 4)) + (1.,)


class Mesh:
    def __init__(self):
        self.verts, self.faces, self.colors = [], [], []

    def part(self, verts, faces, color):
        start = len(self.verts)
        self.verts.extend(verts)
        self.colors.extend([rgba(color)] * len(verts))
        self.faces.extend(tuple(start+i for i in face) for face in faces)

    def layers(self, rings, color):
        size = len(rings[0])
        faces = [tuple(reversed(range(size)))]
        for r in range(len(rings)-1):
            for i in range(size):
                j = (i+1) % size
                faces.append((r*size+i, r*size+j, (r+1)*size+j, (r+1)*size+i))
        faces.append(tuple(range((len(rings)-1)*size, len(rings)*size)))
        self.part([v for ring in rings for v in ring], faces, color)

    def box(self, x, y, z, w, d, h, color, bevel=.025):
        """Caja apoyada en z, con bisel físico en planta y coronación."""
        a, b = w/2, d/2
        k = min(bevel, a*.4, b*.4, h*.22)
        def ring(a,b,k,z):
            return [(x+i,y+j,z) for i,j in [(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]]
        self.layers([ring(a,b,k,z),ring(a,b,k,z+h-k),ring(a-k*.65,b-k*.65,k*.5,z+h)],color)

    def lathe(self, x, y, z, profile, color, n=12, angle=0, ratio=1):
        self.layers([[(x+r*math.cos(angle+i*math.tau/n),y+r*ratio*math.sin(angle+i*math.tau/n),z+h)
                      for i in range(n)] for h,r in profile],color)

    def beam(self, p, q, r, color, n=8, r2=None):
        a,b = Vector(p), Vector(q)
        direction = (b-a).normalized()
        tangent = direction.cross(Vector((0,0,1)) if abs(direction.z)<.9 else Vector((0,1,0))).normalized()
        normal = direction.cross(tangent)
        self.layers([[tuple(pt+rr*(math.cos(i*math.tau/n)*tangent+math.sin(i*math.tau/n)*normal))
                      for i in range(n)] for pt,rr in [(a,r),(b,r if r2 is None else r2)]],color)

    def globe(self,x,y,z,r,color,height=1,n=10):
        self.lathe(x,y,z-r*height,[(0,.12*r),(.22*r*height,.66*r),(.65*r*height,.96*r),
            (1.2*r*height,r),(1.70*r*height,.72*r),(2*r*height,.14*r)],color,n)

    def shape(self, cross, y, depth, color):
        """Extruye un perfil (x,z) dibujado antihorario mirando la fachada."""
        size=len(cross)
        verts=[(x,t,z) for t in (y-depth/2,y+depth/2) for x,z in cross]
        faces=[tuple(range(size)),tuple(reversed(range(size,2*size)))]
        faces.extend(((i+1)%size,i,i+size,(i+1)%size+size) for i in range(size))
        self.part(verts,faces,color)

    def gable(self,x,y,z,w,d,h,color):
        self.shape([(x-w/2,z),(x+w/2,z),(x,z+h)],y,d,color)

    def arch(self,x,y,z,w,h,depth,color):
        r=w/2
        profile=[(x-r,z),(x+r,z)]+[(x+r*math.cos(i*math.pi/10),z+h-r+r*math.sin(i*math.pi/10)) for i in range(11)]
        self.shape(profile,y,depth,color)

    def transformed(self, origin, along, inward):
        ox,oy=origin
        self.verts=[(ox+x*along[0]+y*inward[0],oy+x*along[1]+y*inward[1],z) for x,y,z in self.verts]

    def object(self,name,material,collection):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        mesh.update()
        colors=mesh.color_attributes.new(name="Pigment",type="BYTE_COLOR",domain="POINT")
        colors.data.foreach_set("color_srgb",[c for pixel in self.colors for c in pixel])
        mesh.materials.append(material)
        obj=bpy.data.objects.new(name,mesh)
        collection.objects.link(obj)
        return obj


CREAM='f2dbab'
IVORY='fff2ce'
DARK='283f4c'
ROOF='37676d'
GLASS='63b6bb'
BRASS='edb553'
BRICK='bf684b'
RED='dc674f'
GREEN='538e68'
WATER='3b9ca8'
STONE='cabda2'


def tree(m,x,y,z,size=1,pine=False):
    m.lathe(x,y,z,[(0,.12*size),(.8*size,.065*size)],'85583f',6)
    if pine:
        for h,r in [(.38,.4),(.72,.34),(1.03,.26)]:
            m.lathe(x,y,z+h*size,[(0,r*size),(.65*size,.025*size)],'398566',8)
    else:
        m.globe(x,y,z+size*.99,size*.43,'548f62',1.15,8)
        m.globe(x+.11*size,y-.13*size,z+1.20*size,size*.31,'83ad68',1,8)


def lamp(m,x,y,z):
    m.lathe(x,y,z,[(0,.095),(.12,.08),(.15,.045),(.75,.035),(.77,.085)],DARK,8)
    m.lathe(x,y,z+.77,[(0,.075),(.04,.11),(.19,.085),(.21,.055)],'ffdc87',6)
    m.lathe(x,y,z+.98,[(0,.105),(.11,.012)],DARK,6)


def bench(m,x,y,z):
    for dx in [-.21,.21]:
        m.box(x+dx,y,z,.07,.32,.22,DARK)
    for dy in [-.08,.05]:
        m.box(x,y+dy,z+.18,.62,.11,.06,'b97a4c')
    m.box(x,y+.14,z+.22,.62,.06,.23,'b97a4c')


def window(m,x,y,z,w,h,arched=False):
    if arched:
        m.arch(x,y,z,w,h,.08,CREAM)
        m.arch(x,y-.047,z+.055,w*.75,h-.10,.035,DARK)
        m.arch(x,y-.068,z+.12,w*.61,h-.22,.015,GLASS)
    else:
        m.box(x,y,z,w,.09,h,CREAM,.015)
        m.box(x,y-.05,z+.045,w-.08,.025,h-.09,DARK,.005)
        m.box(x,y-.07,z+.11,(w-.10)*.75,.012,h-.19,GLASS,.003)
    m.box(x,y-.083,z+.02,w+.055,.13,.045,IVORY,.005)


def clock(m,x,y,z,r):
    m.beam((x,y,z),(x,y-.09,z),r,BRASS,16)
    m.beam((x,y-.09,z),(x,y-.10,z),r*.83,IVORY,16)
    m.beam((x,y-.12,z),(x,y-.12,z+r*.58),r*.065,DARK,6)
    m.beam((x,y-.12,z),(x+r*.4,y-.12,z-r*.14),r*.065,DARK,6)


def awning(m,x,y,z,width,accent):
    for i in range(7):
        a=x-width/2+(i+.5)*width/7
        m.box(a,y,z,width/7,.47,.07,IVORY if i%2 else accent,.012)
        m.box(a,y-.216,z-.08,width/7,.045,.10,IVORY if i%2 else accent,.012)


def tower(m,x,y,z,r,h,color,cap=ROOF):
    m.lathe(x,y,z,[(0,r*1.04),(.07,r*1.05),(.11,r*.90),(h-.16,r*.81),(h-.1,r),(h,r)],color,12)
    m.lathe(x,y,z+h,[(0,r*1.16),(.09,r*1.18),(.20,r*.97),(.39,r*.72),(.55,r*.35),(.6,.03)],cap,12)
    m.beam((x,y,z+h+.5),(x,y,z+h+.79),.025,BRASS,7)
