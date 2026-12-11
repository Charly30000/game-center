"""Piezas del puerto, dado y construcciones; los mismos modelos sirven a TV y retratos."""
from geometry import *
from urban_tokens import URBAN_TOKENS


CLASSIC_TOKEN_COUNT = 8


def wheel(m,x,y,z,r):
    m.beam((x,y+.07,z),(x,y-.07,z),r,DARK,12)
    m.beam((x,y+.081,z),(x,y-.081,z),r*.52,BRASS,10)


def piece(index,color):
    m=Mesh()
    m.lathe(0,0,0,[(0,.48),(.055,.55),(.097,.55),(.12,.49)],DARK,24,ratio=.82)
    m.lathe(0,0,.083,[(0,.552),(.035,.55),(.055,.49)],color,24,ratio=.82)
    base=.13
    if index in [0,4]:
        for x in [-.29,.29]:
            for y in [-.17,.17]: wheel(m,x,y,.265,.13)
        m.box(0,0,.28,.93,.41,.12,'9c5750')
        if index==0:
            m.box(0,0,.38,.91,.43,.40,'d97a49',.065)
            m.box(0,0,.70,.96,.48,.09,'f3d49c')
            for x in [-.30,-.10,.10,.30]:
                m.box(x,-.220,.52,.135,.017,.13,'8fc2c4',.01)
                m.box(x,.220,.52,.135,.017,.13,'8fc2c4',.01)
            for x in [-.46,.46]: m.box(x,0,.52,.012,.29,.14,GLASS)
            m.beam((-.28,0,.78),(.02,0,.94),.022,DARK)
            m.beam((.02,0,.94),(.26,0,.81),.022,DARK)
            m.box(.02,0,.92,.36,.14,.043,BRASS)
        else:
            m.beam((-.39,0,.51),(.21,0,.51),.164,ROOF,14)
            m.beam((-.40,0,.51),(-.43,0,.51),.15,BRASS,14)
            m.box(.26,0,.38,.35,.42,.41,'a95349')
            for y in [-.215,.215]: m.box(.28,y,.53,.16,.014,.16,GLASS)
            m.box(.26,0,.78,.47,.52,.065,DARK)
            m.lathe(-.25,0,.61,[(0,.066),(.15,.065),(.18,.097),(.24,.10)],DARK,12)
            m.globe(.02,0,.67,.079,BRASS,1,10)
    elif index==1:
        m.lathe(0,0,base,[(0,.26),(.05,.40),(.18,.53),(.22,.55)],'a95a49',12,ratio=.44)
        m.lathe(0,0,.34,[(0,.54),(.047,.52)],IVORY,12,ratio=.44)
        m.beam((0,0,.36),(0,0,1.18),.027,DARK)
        m.shape([(.045,.49),(.47,.52),(.045,1.09)],-.012,.04,IVORY)
        m.shape([(-.42,.48),(-.05,.48),(-.05,.94)],.022,.035, '61abac')
        m.shape([(0,1.08),(.22,1.12),(0,1.17)],0,.027,RED)
    elif index==2:
        m.beam((-.47,0,.47),(.49,0,.43),.136,'dca646',12,.055)
        m.box(.01,0,.52,.27,1.14,.065,'eac164',.05)
        m.box(.01,0,.77,.27,1.17,.06,'dfa944',.05)
        for y in [-.39,.39]:
            m.beam((-.08,y,.565),(.08,y,.77),.018,RED,6)
            m.beam((.08,y,.565),(-.08,y,.77),.018,RED,6)
            wheel(m,-.21,y*.45,.26,.09)
        m.shape([(.30,.44),(.46,.44),(.46,.70),(.41,.71)],0,.075,RED)
        m.box(.35,0,.47,.19,.42,.045,RED)
        m.beam((-.47,0,.48),(-.52,0,.48),.09,DARK)
        m.beam((-.53,-.12,.24),(-.53,.12,.72),.035,'855e42')
    elif index==3:
        m.box(0,.018,.27,.78,.43,.53,'684d54',.09)
        m.box(0,.018,.71,.79,.44,.12,'a8aeb2',.07)
        m.box(-.13,.004,.82,.30,.27,.11,'adb4af',.035)
        m.box(.24,.004,.81,.11,.14,.07,BRASS,.02)
        m.beam((0,-.19,.52),(0,-.34,.52),.227,DARK,16)
        m.beam((0,-.34,.52),(0,-.375,.52),.19,BRASS,16)
        m.beam((0,-.375,.52),(0,-.39,.52),.153,'335e75',16)
        m.globe(.047,-.398,.57,.035,'b6dce0',.9,8)
        for j in [-1,1]: m.beam((j*.27,.03,.35),(j*.39,.13,.14),.038,DARK)
    elif index==5:
        m.lathe(0,0,.15,[(0,.24),(.03,.28),(.34,.21),(.37,.16)],'8a8180',8,math.pi/8)
        m.lathe(0,0,.52,[(0,.18),(.035,.18),(.06,.21),(.29,.29),(.34,.30)],'ce7c79',8,math.pi/8)
        m.lathe(0,0,.86,[(0,.31),(.10,.14),(.105,.06)],IVORY,8,math.pi/8)
        m.globe(0,0,1.0,.065,DARK,.80,8)
        m.beam((.21,0,.82),(.42,0,.78),.054,DARK)
        m.beam((.42,0,.78),(.39,0,.58),.055,DARK)
        m.shape([(-.20,.76),(-.35,.84),(-.25,.65)],0,.18,'ba7779')
    elif index==6:
        m.box(0,0,.14,.71,.54,.16,'936344',.05)
        m.box(0,0,.30,.62,.47,.10,BRASS,.04)
        m.lathe(-.045,-.026,.40,[(0,.19),(.028,.20)],DARK,18)
        m.beam((.19,.13,.38),(.21,.15,.77),.045,BRASS)
        m.beam((.21,.15,.71),(.10,.05,.87),.062,BRASS,12,.105)
        m.beam((.10,.05,.87),(-.21,-.13,1.06),.09,'c48c40',12,.31)
        m.beam((-.21,-.13,1.06),(-.24,-.15,1.08),.32,BRASS,12)
        m.beam((-.24,-.15,1.08),(-.247,-.157,1.085),.259,'975d30',12)
    elif index==7:
        m.lathe(0,0,.15,[(0,.30),(.08,.30),(.11,.23),(.35,.205)],IVORY,12)
        m.lathe(0,0,.50,[(0,.205),(.21,.177)],RED,12)
        m.lathe(0,0,.71,[(0,.177),(.18,.15),(.19,.23),(.24,.23)],IVORY,12)
        m.lathe(0,0,.95,[(0,.14),(.16,.14)],'f6be55',10)
        for i in range(4):
            a=i*math.pi/2
            m.beam((.14*math.cos(a),.14*math.sin(a),.94),(.14*math.cos(a),.14*math.sin(a),1.11),.014,DARK,6)
        m.lathe(0,0,1.11,[(0,.19),(.03,.19),(.14,.023)],ROOF,10)
    else:
        URBAN_TOKENS[index-CLASSIC_TOKEN_COUNT](m)
    return m


def die():
    m=Mesh(); r=.39
    m.box(0,0,-r,2*r,2*r,2*r,'fbe9bd',.084)
    points={1:[(0,0)],2:[(-1,-1),(1,1)],3:[(-1,-1),(0,0),(1,1)],4:[(-1,-1),(-1,1),(1,-1),(1,1)],
            5:[(-1,-1),(-1,1),(0,0),(1,-1),(1,1)],6:[(i,j) for i in [-1,1] for j in [-1,0,1]]}
    for value,normal in [(1,(0,0,1)),(6,(0,0,-1)),(3,(1,0,0)),(4,(-1,0,0)),(2,(0,-1,0)),(5,(0,1,0))]:
        n=Vector(normal)
        tangent=Vector((0,1,0)) if normal[0] else Vector((1,0,0))
        vertical=n.cross(tangent)
        for i,j in points[value]:
            p=n*(r+.001)+tangent*i*.18+vertical*j*.18
            m.beam(p,p+n*.009,.077 if value==1 else .061,'b95642' if value==1 else DARK,14)
    return m


def development(hotel):
    m=Mesh(); w=.68 if hotel else .44; d=.51 if hotel else .38; h=.55 if hotel else .32
    m.box(0,0,0,w+.07,d+.07,.065,IVORY)
    m.box(0,0,.065,w,d,h,'f0bb8e' if hotel else 'c9ddaa')
    m.gable(0,0,h+.06,w+.07,d+.07,.23 if hotel else .16,RED if hotel else ROOF)
    for row in range(2 if hotel else 1):
        for j in [-1,1]:
            m.box(j*w*.27,-d/2-.006,.15+row*.22,.082,.016,.10,DARK)
    return m


def townhouse(model, x, y, wall, roof):
    model.box(x, y, .07, .43, .51, .36, wall)
    model.box(x, y, .38, .46, .54, .065, IVORY)
    model.gable(x, y, .445, .48, .56, .19, roof)
    model.box(x+.11, y+.10, .47, .074, .083, .18, BRICK)
    model.box(x, y-.260, .07, .096, .024, .19, DARK, .008)
    for offset in [-.125, .125]:
        model.box(x+offset, y-.260, .238, .083, .023, .095, IVORY, .005)
        model.box(x+offset, y-.273, .259, .053, .012, .053, DARK, .003)


def residential_plot(level):
    """Una maqueta suburbana por nivel. Los toldos y tejados cuentan las casas."""
    model = Mesh()
    if level == 5:
        model.box(0, 0, 0, 1.82, .65, .074, STONE)
        for x in [-.57, .57]:
            model.box(x, .014, .074, .48, .48, .65, 'f5bc79')
            model.box(x, .014, .71, .55, .55, .063, BRASS)
            model.gable(x, .014, .775, .53, .52, .15, DARK)
            for z in [.31, .52]:
                model.box(x, -.24, z, .25, .045, .13, '6f383d', .014)
                model.box(x, -.267, z+.02, .17, .016, .084, GLASS, .008)
        model.box(0, 0, .074, .77, .57, .86, 'f28b68')
        model.box(0, 0, .92, .86, .65, .08, IVORY)
        model.box(0, .02, .99, .62, .43, .16, BRICK)
        model.box(0, .02, 1.14, .66, .47, .07, BRASS)
        for z in [.40, .62]:
            for x in [-.205, .205]:
                model.box(x, -.291, z, .18, .038, .145, IVORY, .012)
                model.box(x, -.316, z+.025, .125, .016, .091, DARK, .006)
        model.arch(0, -.31, .077, .265, .28, .08, DARK)
        awning(model, 0, -.27, .365, .67, RED)
        model.beam((0,.02,1.195),(0,.02,1.50),.027,BRASS)
        model.globe(0,.02,1.51,.068,IVORY)
        return model
    colors = [('f0ca9e', '338984'), ('d4e2b1', '639651'),
              ('fee1aa', '477fa0'), ('f7b59d', 'ad704e')]
    for index, (wall, roof) in enumerate(colors[:level]):
        x = (index - (level - 1) / 2) * .56
        model.box(x, -.02, 0, .51, .65, .073, 'bfc79a')
        townhouse(model, x, 0, wall, roof)
    return model
