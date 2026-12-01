"""Arquitectura original de los ocho barrios y monumentos del puerto."""
from geometry import *


def townhouse(m, group, variant, color):
    widths=[1.73,1.55,1.89,1.79,1.89,1.62,1.84,1.66]
    w=widths[group]; d=1.34; y=.59; front=y-d/2
    stories=[1,2,2,1,2,1,2,3][group]
    h=.42+.54*stories+variant*.10
    walls=['d8a276','dce6c9','e4a3a0','edc78b','b97656','d9ddac','edceae','c5d4cf']
    m.box(0,y,.12,w+.16,d+.14,.13,STONE)
    m.box(0,y,.23,w,d,h,walls[group],.07)
    m.box(0,y,.29,w+.05,d+.05,.07,CREAM)
    top=.23+h
    for i in range(stories):
        z=.39+i*.54
        for col in [-1,0,1]:
            if group in [0,3] and col==0:
                m.arch(0,front-.04,.26,.39,.72,.10,DARK)
            else:
                window(m,col*w*.31,front-.025,z,.32,.47,group in [1,2,6,7])
    for side in [-1,1]:
        for row in range(stories):
            for j in [-.30,.24]:
                m.box(side*(w/2+.008),y+j,.43+row*.54,.032,.27,.34,DARK,.005)
                m.box(side*(w/2+.029),y+j-.018,.47+row*.54,.018,.19,.25,GLASS,.003)
        m.box(side*(w/2-.045),front-.045,.31,.08,.11,h-.09,CREAM,.012)
    for row in range(stories):
        for j in [-1,0,1]:
            m.box(j*w*.30,y+d/2+.012,.45+row*.54,.28,.055,.34,CREAM,.008)
            m.box(j*w*.30,y+d/2+.047,.49+row*.54,.20,.018,.26,GLASS,.003)
    m.box(0,y,top-.02,w+.15,d+.17,.11,IVORY)
    if group==0:  # Alfarería, tejados de barro y hornos
        m.gable(-.10,y,top+.08,w+.16,d+.18,.49,'ae574a')
        m.box(.65,y+.15,top+.1,.24,.27,.64,BRICK)
        for i in range(3):
            r=.11+.018*i
            m.lathe(-.62+i*.21,front-.15,.26,[(0,.06),(.06,r),(.17,r*.91),(.22,.07),(.24,.08)],BRICK,10)
    elif group==1:  # Canales, casas mercantes de hastial escalonado
        m.gable(0,y,top+.08,w,d,.60,ROOF)
        for i in range(3):
            m.box(0,front-.04,top+.085+i*.17,w*(.93-i*.23),.16,.20,walls[group])
        window(m,0,front-.13,top+.15,.28,.34,True)
        awning(m,0,front-.14,.85,w*.75,'477e96')
    elif group==2:  # Salas de teatro, marquesina y frontón dorado
        m.box(0,y,top+.08,w*.88,d*.86,.24,'a26b76')
        m.gable(0,front,top+.16,w,.2,.44,CREAM)
        m.gable(0,front-.12,top+.205,w*.7,.05,.27,'b77579')
        m.box(0,front-.19,1.0,w+.12,.47,.15,'993e4e')
        for i in range(9):
            m.globe(-w*.43+w*.86*i/8,front-.435,1.075,.039,'ffdf91',1,7)
        for s in [-1,1]:
            m.lathe(s*.68,front-.1,.25,[(0,.09),(.08,.1),(.12,.065),(.70,.065),(.76,.1)],CREAM,10)
    elif group==3:  # Mercado, terrazas y toldos de lona
        m.box(0,y,top+.09,w*.88,d*.84,.11,'c88762')
        awning(m,0,front-.18,.98,w+.15,['d15d43','4c9b89','d59342'][variant%3])
        for s in [-1,1]:
            m.box(s*.70,front-.39,.25,.05,.05,.66,DARK)
            m.box(s*.60,front-.25,.23,.39,.27,.18,'946444')
            for j in range(3):
                m.globe(s*.60+(j-1)*.10,front-.25,.43,.06,['dfa848','b95642','799b4e'][j],.9,7)
    elif group==4:  # Talleres, dientes de sierra y chimeneas anilladas
        for i in range(3):
            x=(i-1)*.58
            m.shape([(x-.3,top+.08),(x+.3,top+.08),(x+.29,top+.48)],y,d+.03,ROOF)
        m.lathe(.64,y+.30,top+.1,[(0,.145),(.85,.105),(.9,.14),(1,.14)],BRICK,10)
        for j in [.23,.51,.78]: m.lathe(.64,y+.30,top+j,[(0,.132),(.055,.132)],CREAM,10)
        if variant%2: clock(m,0,front-.1,top-.33,.22)
    elif group==5:  # Jardines de invierno, bóvedas de vidrio y nervios
        for i in range(9):
            angle=math.pi*i/8
            x=.84*math.cos(angle); z=top+.08+.56*math.sin(angle)
            m.beam((x,y-d*.48,z),(x,y+d*.48,z),.035,CREAM)
        arch_points=[(-.84,top+.08),(.84,top+.08)]+[(.84*math.cos(i*math.pi/12),top+.09+.57*math.sin(i*math.pi/12)) for i in range(13)]
        m.shape(arch_points,y,d*.98,'79b8aa')
        for j in [-.56,-.20,.18,.55]:
            for i in range(8):
                a=i*math.pi/8; b=(i+1)*math.pi/8
                m.beam((.85*math.cos(a),y+j,top+.1+.58*math.sin(a)),(.85*math.cos(b),y+j,top+.1+.58*math.sin(b)),.024,IVORY,6)
        for s in [-1,1]: tree(m,s*1.04,front+.1,.18,.58)
    elif group==6:  # Miradores, terrazas almenadas y torretas
        m.box(0,y,top+.08,w*.86,d*.85,.17,'cf956e')
        tower(m,.57,y+.1,top+.14,.34,.5,CREAM,'688f82')
        for s in [-1,1]: m.box(s*.66,front-.10,1.08,.45,.26,.12,IVORY)
        for i in range(6): m.box(-.80+i*.30,front,top+.11,.15,.16,.14,CREAM)
    else:  # Observatorio, cúpulas y terrazas escalonadas de estilo déco
        m.box(0,y,top+.09,w*.77,d*.78,.32,'86a3ab')
        m.box(0,y,top+.39,w*.68,d*.69,.09,IVORY)
        tower(m,0,y,top+.47,.40,.29,'9fb8b5','52778e')
        for j in [-1,0,1]: m.box(j*.16,front-.10,.32,.065,.12,h+.03+(1-abs(j))*.11,BRASS)


def station(m, variant):
    m.box(0,.53,.12,2.37,1.32,.15,STONE)
    m.box(0,.53,.26,2.14,1.16,.86,'dbac74')
    m.box(0,.53,1.09,2.29,1.30,.10,CREAM)
    m.gable(0,.53,1.18,2.31,1.34,.41,ROOF)
    for x in [-.72,-.29,.29,.72]:
        window(m,x,-.07,.30,.28,.59,True)
    m.box(0,.37,1.19,.55,.59,.69,'c7925d')
    m.gable(0,.37,1.84,.69,.76,.29,ROOF)
    clock(m,0,.05,1.61,.17)
    for x in [-.9,.9]: m.beam((x,-.28,.26),(x,-.28,.96),.045,DARK)
    m.box(0,-.20,.91,2.37,.48,.09,'427b78')
    if variant==0: return
    m.box(.92,.73,1.33,.12,.13,.34,BRICK)


def fountain(m,x,y,z,s=1):
    m.lathe(x,y,z,[(0,.81*s),(.10*s,.87*s),(.18*s,.85*s)],CREAM,20)
    m.lathe(x,y,z+.17*s,[(0,.77*s),(.035*s,.75*s)],WATER,20)
    m.lathe(x,y,z+.18*s,[(0,.25*s),(.15*s,.19*s),(.44*s,.12*s),(.49*s,.39*s),(.56*s,.43*s)],IVORY,16)
    m.lathe(x,y,z+.74*s,[(0,.36*s),(.025*s,.33*s)],'81d6ce',16)
    m.lathe(x,y,z+.75*s,[(0,.09*s),(.43*s,.032*s)],'a9e2d5',8)


def monument(m,tile):
    typ,i=tile['type'],tile['id']
    if typ=='station':
        station(m,i//10)
    elif typ=='utility' and i==28:
        for x in [-.49,.49]:
            for y in [.20,.93]: m.beam((x,y,.14),(x*.7,.56+(y-.56)*.7,1.42),.083,DARK,8)
        m.lathe(0,.57,1.37,[(0,.43),(.22,.64),(.86,.64),(.93,.68)],'8cbdc1',16)
        m.lathe(0,.57,2.28,[(0,.70),(.26,.14),(.28,.05)],ROOF,16)
        for h in [1.76,2.18]: m.lathe(0,.57,h,[(0,.655),(.055,.655)],CREAM,16)
    elif typ=='utility':
        m.box(0,.64,.16,1.84,1.22,1.05,'c88865')
        m.gable(0,.64,1.21,1.98,1.31,.37,ROOF)
        for j in [-.57,0,.57]: window(m,j,.015,.34,.37,.64,True)
        for j in [-.3,.5]:
            m.lathe(j,.98,1.30,[(0,.16),(1.19,.12),(1.23,.16),(1.30,.16)],BRICK,10)
        m.shape([(-.07,.49),(.16,.82),(.02,.82),(.12,1.11),(-.19,.75),(-.065,.75)],-.09,.05,BRASS)
    elif typ in ['jail','go-jail']:
        m.box(0,.63,.14,1.87,1.31,1.34,'939c98')
        for x in [-.75,.75]: tower(m,x,.48,.15,.33,1.55,'aab5ad',ROOF)
        m.arch(0,-.052,.19,.72,.93,.13,DARK)
        for j in [-.23,-.08,.08,.23]: m.box(j,-.13,.20,.035,.035,.68,STONE)
        for j in range(5): m.box(-.71+j*.35,.02,1.45,.15,.2,.20,CREAM)
    elif typ=='start':
        for x in [-.75,.75]:
            m.box(x,.56,.13,.48,.68,1.49,CREAM)
            m.box(x,.56,1.49,.58,.76,.15,IVORY)
            m.lathe(x,.56,1.65,[(0,.26),(.10,.27),(.45,.045)],'55968d',8)
        m.box(0,.56,1.36,1.67,.49,.33,'4e8a87')
        clock(m,0,.27,1.50,.18)
    elif typ=='rest':
        fountain(m,0,.49,.15,1.03)
        bench(m,-.7,1.1,.15)
    elif typ in ['chest','chance']:
        # Kioscos de noticias y cajas comunales. Las baldosas rematan con un símbolo físico.
        accent=RED if typ=='chance' else ROOF
        m.lathe(0,.56,.14,[(0,.69),(.12,.72)],CREAM,8,math.pi/8)
        m.lathe(0,.56,.26,[(0,.55),(.62,.55),(.70,.60)],'cf9771',8,math.pi/8)
        for j in [-.31,0,.31]: m.box(j,.038,.44,.24,.05,.36,IVORY if j else GLASS)
        for j in [-.47,.47]:
            m.beam((j,.22,.93),(j,.22,1.35),.045,BRASS)
        m.lathe(0,.56,1.28,[(0,.76),(.08,.77),(.42,.29),(.52,.038)],accent,8,math.pi/8)
        m.globe(0,.56,1.85,.07,BRASS,1,8)
    elif typ=='tax':
        m.box(0,.70,.14,1.82,1.23,.97,'d9c5a0')
        for x in [-.67,-.23,.23,.67]: m.lathe(x,.0,.19,[(0,.12),(.10,.11),(.15,.08),(.90,.08),(.95,.12)],IVORY,10)
        m.gable(0,.44,1.15,1.99,1.49,.48,CREAM)
        m.gable(0,-.323,1.21,1.58,.05,.30,'8ba59d')


def tile_mesh(tile):
    m=Mesh()
    color=tile['color'].lstrip('#') if tile['group'] is not None else {
        'station':'527d7c','chance':'df9670','chest':'6fadb0','rest':'a3bb77','start':'dfb95f',
    }.get(tile['type'],'a8a9a1')
    m.box(0,.40,.02,2.93,2.09,.105, 'd5c9a9',.058)
    m.box(0,-.57,.13,2.80,.17,.04,color)
    # Brass studs and paving at the outer promenade.
    for x in [-1.30,1.30]: m.lathe(x,-.57,.17,[(0,.048),(.025,.045)],IVORY,8)
    if tile['type']=='street':
        townhouse(m,tile['group'],tile['id']%3,color)
    else: monument(m,tile)
    if tile['id']%3!=0: lamp(m,1.22,-.29,.14)
    if tile['id']%4!=0: tree(m,-1.18,.90,.14,.70,tile['id']%3==0)
    if tile['id']%4==1: bench(m,-.76,1.16,.14)
    return m


def palace(m):
    # Aduana central de la ciudad. Alas porticadas y torre cívica con aguja.
    for w,d,z,h,color in [(6.8,3.02,.18,.22,STONE),(6.55,2.79,.39,.26,CREAM),(6.22,2.52,.64,1.24,'deaa80'),
                             (6.48,2.72,1.84,.20,IVORY),(6.2,2.48,2.03,.18,'70948b')]:
        m.box(0,1.77,z,w,d,h,color,.09)
    for x in [-2.65,-2.03,-1.42,1.42,2.03,2.65]: window(m,x,.48,.70,.44,1.03,True)
    for x in [-2.35,2.35]:
        m.gable(x,1.76,2.20,1.62,2.44,.52,ROOF)
        m.box(x,2.03,2.32,.29,.32,.66,BRICK)
    for w,d,z,h,col in [(2.18,2.18,1.97,.68,'dcad7c'),(2.30,2.29,2.63,.18,CREAM),
        (1.65,1.72,2.8,1.03,'ce976f'),(1.78,1.85,3.8,.15,CREAM),(.91,1.0,3.95,.55,'75a498')]:
        m.box(0,1.72,z,w,d,h,col,.065)
    clock(m,0,.84,3.34,.33)
    m.lathe(0,1.72,4.49,[(0,.75),(.12,.77),(.28,.61),(.48,.47),(.55,.35),(.73,.30),(.78,.11)],ROOF,12)
    m.lathe(0,1.72,5.24,[(0,.15),(.11,.16),(.34,.07),(.74,.016)],BRASS,10)
    for x in [-.82,-.41,.41,.82]: m.lathe(x,.27,.64,[(0,.13),(.1,.14),(.16,.09),(1.14,.09),(1.23,.14)],IVORY,10)
    m.gable(0,.30,1.89,2.22,.64,.50,CREAM)
    for j in range(3): m.box(0,-.36+j*.19,.13+j*.10,2.12-j*.12,.40,.12,STONE)


def island():
    m=Mesh()
    # Plinto, friso lacado, calzada de circulación, plaza y caminos de adoquín.
    for z,w,h,col in [(-.97,33.25,.19,DARK),(-.80,33.48,.14,BRASS),(-.67,33.62,.45,'42716b'),
                      (-.23,33.55,.19,CREAM),(-.05,33.36,.06,'5e7777')]:
        m.box(0,0,z,w+5.20,w+5.20,h,col,.14)
    m.box(0,0,.015,27.11,27.11,.09,CREAM,.13)
    m.box(0,0,.11,26.73,26.73,.035,'81a77c',.12)
    for i in range(-16,17):
        if -15<i<15:
            for edge in [-16.03,16.03]:
                m.box(i,edge,.017,.40,.045,.012,'efd7a3',.004)
                m.box(edge,i,.017,.045,.40,.012,'efd7a3',.004)
    # Canal con dos puentes, muelles y barcos.
    m.box(-5.30,0,.146,2.52,25.9,.035,CREAM)
    m.box(-5.30,0,.18,2.17,25.89,.032,WATER)
    for i in range(28):
        x=-5.98+(i*13%16)/12; y=-12.5+(i*23%55)*.46
        m.box(x,y,.214,.14+(i%3)*.09,.035,.01,'80c9c1')
    for y in [-6,5]:
        m.box(-5.30,y,.24,3.32,1.16,.19,'b68d64')
        for dy in [-.53,.53]:
            m.box(-5.30,y+dy,.65,3.26,.08,.09,CREAM)
            for j in range(5): m.box(-6.82+j*.76,y+dy,.43,.09,.10,.28,CREAM)
    # Boulevard central y jardín francés con quiosco, fuentes y pabellones.
    m.box(1.8,0,.15,1.51,26.0,.05,'d8c99f')
    for y in [-6,5]: m.box(3.12,y,.15,19.98,1.27,.053,'decba7')
    m.box(.70,1.40,.17,8.75,5.43,.043,'ddc99e')
    palace(m)
    fountain(m,1.80,-5.91,.22,1.35)
    for x,y in [(-8.7,5),(-9,-4),(7.8,-4),(7.8,6)]:
        m.lathe(x,y,.15,[(0,1.18),(.1,1.22)],CREAM,12)
        for j in range(8):
            a=j*math.tau/8
            m.lathe(x+.82*math.cos(a),y+.82*math.sin(a),.24,[(0,.07),(.88,.06)],IVORY,8)
        m.lathe(x,y,1.11,[(0,1.20),(.12,1.26),(.74,.25),(.87,.03)],['b86e57',ROOF][int(x>0)],12)
    # Paseos con especies alternas, mobiliario, setos y flores.
    for x in [-11.60,-7.02,4.86,10.8]:
        for i in range(8):
            y=-10.02+i*2.84
            if abs(y-5)<1.4 or abs(y+6)<1.25: continue
            tree(m,x,y,.19,1.0+(i*7%5)*.08,x<0)
    for y in [-9.0,8.7]:
        for x in [-1.8,5.8,8.7]:
            m.box(x,y,.145,1.9,1.1,.13,CREAM)
            m.box(x,y,.275,1.71,.92,.21,'5e9069',.12)
            for j in range(7):
                m.globe(x-.61+(j%4)*.38,y-.18+(j//4)*.36,.54,.097,['eda75f','edc771','e98f78'][j%3],.75,7)
    for j in range(6):
        y=-10+j*3.7
        lamp(m,2.76,y,.2)
        bench(m,3.31,y,.2)
    # Desembarcardero y sus dos veleros. La toldilla y los cabos son visibles desde las cámaras de calle.
    for j,y in enumerate([-9.3,1.2,9.1]):
        x=-5.28+[-.10,.15,-.20][j]
        m.lathe(x,y,.23,[(0,.28),(.16,.64),(.21,.66)],'b66e50',10,math.pi/2,ratio=1.50)
        m.lathe(x,y,.438,[(0,.63),(.055,.61)],IVORY,10,math.pi/2,ratio=1.50)
        m.beam((x,y,.48),(x,y,2.13),.045,ROOF)
        m.shape([(x+.065,.63),(x+.66,.70),(x+.065,2.02)],y,.055,IVORY)
        m.shape([(x-.47,.70),(x-.05,.66),(x-.05,1.69)],y+.05,.045,'d79561')
    # Manzanas interiores de villas con jardín, encuadradas por los bulevares.
    for n,(x,y) in enumerate([(-9.7,-9.1),(-9.1,.1),(-9.1,9.0),(7.7,-8.3),(7.1,.25),(6.8,10.4)]):
        villa=Mesh()
        group=[0,1,4,6,2,7][n]
        townhouse(villa,group,n%3,'e0b876')
        villa.verts=[(x+a*1.08,y+b*1.03,.16+c*1.04) for a,b,c in villa.verts]
        start=len(m.verts)
        m.verts.extend(villa.verts);m.colors.extend(villa.colors)
        m.faces.extend(tuple(start+i for i in f) for f in villa.faces)
        m.box(x,y,.145,2.85,2.7,.10,'bfba95')
        m.box(x,y-.95,.245,1.22,.9,.025,'dac9a8')
        for j in [-1,1]: tree(m,x+j*1.13,y-.56,.245,.70)
    # Escalinata y farolas de la travesía, tres puestos del mercado de flores.
    for j in range(3):
        x=-1.5+j*1.08;y=-8.35
        m.box(x,y,.18,.80,.61,.41,'bf9263')
        for s in [-1,1]: m.beam((x+s*.32,y,.59),(x+s*.32,y,1.04),.032,CREAM)
        awning(m,x,y,1.02,.95,['c46953','638f82','d39a55'][j])
    # Boyas y botes en el puerto, arbustos a lo largo del canal.
    for j in range(9):
        y=-11.8+j*2.61
        if abs(y+6)<1.0 or abs(y-5)<1.0: continue
        m.box(-3.85,y,.18,.32,1.03,.23,'719666',.12)
        m.lathe(-6.30,y,.22,[(0,.10),(.07,.12),(.18,.07)],RED,8)
    return m
