"""Fichas inspiradas en el mobiliario y los oficios de la ciudad portuaria."""

import math
from geometry import BRASS, BRICK, CREAM, DARK, GLASS, GREEN, IVORY, RED, ROOF, STONE, WATER


def ring(mesh, x, y, z, radius, thickness, color, segments=20):
    """Aro en el plano x/z, con perfil redondo."""
    sides = 6
    vertices = []
    faces = []
    for i in range(segments):
        angle = math.tau*i/segments
        for j in range(sides):
            profile = math.tau*j/sides
            distance = radius+thickness*math.cos(profile)
            vertices.append((x+distance*math.cos(angle), y+thickness*math.sin(profile),
                             z+distance*math.sin(angle)))
            a, b = i, (i+1)%segments
            k = (j+1)%sides
            faces.append((a*sides+j, a*sides+k, b*sides+k, b*sides+j))
    mesh.part(vertices, faces, color)


def anchor(m):
    iron = '456a83'
    m.box(0,0,.13,.47,.29,.09,STONE)
    m.beam((0,0,.22),(0,0,.97),.075,iron,10)
    m.beam((-.30,0,.84),(.30,0,.84),.055,BRASS,10)
    ring(m,0,0,1.08,.12,.029,BRASS)
    for side in (-1,1):
        m.beam((0,0,.26),(.27*side,0,.33),.062,iron,10)
        m.beam((.25*side,0,.32),(.44*side,0,.52),.062,iron,10,.041)
        fluke = [(.29,.48),(.47,.39),(.49,.65)]
        if side < 0:
            fluke = [(-x,z) for x,z in reversed(fluke)]
        m.shape(fluke,0,.13,iron)


def crane(m):
    m.box(-.25,0,.13,.47,.44,.10,DARK)
    m.box(-.25,0,.23,.32,.32,.22,BRICK)
    m.box(-.25,-.17,.31,.16,.022,.09,GLASS)
    for y in (-.11,.11):
        for x in (-.36,-.14):
            m.beam((x,y,.45),(x,y,.99),.028,BRASS,6)
        for height in (.47,.64,.81):
            m.beam((-.35,y,height),(-.15,y,height+.16),.022,BRASS,6)
    for height in (.96,1.11):
        m.beam((-.49,0,height),(.56,0,height),.035,BRASS,8)
    for x in (-.43,-.23,-.03,.17,.37):
        m.beam((x,0,.96),(x+.18,0,1.11),.025,BRASS,6)
    m.box(-.45,0,.91,.20,.27,.12,STONE)
    m.beam((.52,0,.95),(.52,0,.49),.013,DARK,6)
    m.box(.49,0,.44,.12,.13,.09,DARK)
    m.box(.49,0,.25,.23,.25,.18,BRICK)
    m.box(.49,0,.27,.07,.26,.14,BRASS,.008)


def gull(m):
    feathers, wing, wingtip = 'f7eddc', '8c9cae', '435362'
    foot, bill = 'd88951', 'ecae45'
    for x,y in [(-.095,-.113),(.055,.107)]:
        web = [(x-.185,y-.064),(x+.035,y-.030),(x+.035,y+.030),(x-.164,y+.065)]
        m.layers([[(xx,yy,z) for xx,yy in web] for z in (.135,.174)],foot)
        m.beam((x,y,.16),(x+.035,y,.30),.024,foot,8)
        m.beam((x+.035,y,.30),(x+.024,y,.468),.023,foot,8)
    m.lathe(.047,0,.40,[(0,.10),(.065,.21),(.18,.30),(.28,.306),(.372,.24),(.428,.12)],
            feathers,16,ratio=.72)
    m.shape([(.18,.535),(.449,.50),(.51,.566),(.263,.66)],0,.17,wingtip)
    for side in (-1,1):
        y = side*.154
        m.shape([(-.214,.671),(-.099,.528),(.222,.501),(.451,.563),(.273,.718),(-.054,.765)],
                y,.092,wing)
        m.shape([(.182,.51),(.451,.563),(.299,.694)],side*.205,.024,wingtip)
        m.beam((.103,y,.643),(.281,side*.198,.575),.015,'b9c3cb',6)
    m.lathe(-.149,0,.63,[(0,.13),(.088,.169),(.23,.121)],feathers,12,ratio=.87)
    m.globe(-.212,0,.948,.168,feathers,.98,14)
    m.shape([(-.535,.909),(-.399,.877),(-.322,.908),(-.381,.963)],0,.125,bill)
    for side in (-1,1):
        m.beam((-.511,side*.064,.914),(-.394,side*.064,.912),.010,'ad6444',6)
        m.beam((-.264,side*.138,.983),(-.264,side*.158,.983),.028,BRASS,12)
        m.beam((-.266,side*.158,.983),(-.266,side*.165,.983),.018,DARK,10)
        m.beam((-.273,side*.165,.990),(-.273,side*.168,.990),.006,IVORY,6)


def bicycle(m):
    paint = '318d80'
    for x in (-.38,.38):
        ring(m,x,0,.37,.189,.032,DARK)
        ring(m,x,0,.37,.152,.013,BRASS)
        for i in range(4):
            angle = i*math.pi/4
            dx, dz = .15*math.cos(angle), .15*math.sin(angle)
            m.beam((x-dx,0,.37-dz),(x+dx,0,.37+dz),.009,STONE,6)
    crank, saddle, fork = (-.03,0,.39), (.14,0,.73), (-.28,0,.75)
    for a,b in [(crank,saddle),(saddle,fork),(fork,crank),
                (fork,(-.38,0,.37)),(crank,(.38,0,.37)),(saddle,(.38,0,.37))]:
        m.beam(a,b,.027,paint,8)
    m.beam((.14,0,.72),(.18,0,.83),.016,BRASS)
    m.box(.19,0,.81,.21,.117,.054,'805349')
    m.beam((-.28,0,.74),(-.33,0,.91),.018,BRASS)
    m.beam((-.33,-.16,.91),(-.33,.16,.91),.02,DARK)
    m.beam((-.03,-.08,.39),(-.03,.08,.39),.057,BRASS,14)


def mailbox(m):
    enamel = '992e54'
    m.lathe(0,0,.13,[(0,.30),(.10,.30),(.13,.25),(.79,.25)],enamel,18)
    m.lathe(0,0,.92,[(0,.28),(.07,.28),(.17,.18),(.20,.04)],RED,18)
    m.box(0,-.238,.68,.34,.09,.13,BRASS,.019)
    m.box(0,-.287,.725,.25,.024,.044,DARK,.006)
    m.box(0,-.252,.39,.27,.031,.18,IVORY,.017)
    for x in (-.08,.08):
        m.beam((x,-.274,.515),(0,-.274,.456),.010,enamel,6)
    m.lathe(0,0,.30,[(0,.254),(.022,.254)],BRASS,18)


def street_clock(m):
    m.lathe(0,0,.13,[(0,.25),(.09,.25),(.13,.095),(.57,.065)],ROOF,12)
    m.beam((0,.14,.87),(0,-.11,.87),.275,ROOF,22)
    for side in (-1,1):
        y = side*.15
        m.beam((0,side*.114,.87),(0,y,.87),.254,BRASS,22)
        m.beam((0,y,.87),(0,y*1.1,.87),.217,IVORY,22)
        for i in range(12):
            u, v = math.cos(i*math.tau/12), math.sin(i*math.tau/12)
            m.beam((.167*u,y*1.14,.87+.167*v),(.196*u,y*1.14,.87+.196*v),.009,DARK,6)
        for x,z in [(-.08,.94),(.061,1.01)]:
            m.beam((0,y*1.16,.87),(x,y*1.16,z),.015,DARK,6)
    m.globe(0,0,1.17,.059,BRASS)


def bell(m):
    for x in (-.36,.36):
        m.box(x,0,.13,.12,.32,.85,'966242')
        m.box(x,0,.13,.21,.39,.12,STONE)
    m.box(0,0,.93,.91,.19,.16,'b0774b')
    m.lathe(0,0,.38,[(0,.299),(.049,.305),(.083,.254),(.28,.183),(.41,.148),(.445,.076)],BRASS,20)
    m.lathe(0,0,.38,[(0,.188),(.018,.19)],'805c35',20)
    m.beam((0,0,.77),(0,0,.966),.042,DARK,10)
    m.beam((0,0,.42),(0,0,.34),.032,DARK)
    m.globe(0,0,.33,.06,BRASS)


def streetlight(m):
    m.lathe(0,0,.13,[(0,.26),(.07,.26),(.12,.17),(.17,.10),(.62,.046)],DARK,12)
    m.lathe(0,0,.68,[(0,.082),(.042,.093),(.063,.075)],BRASS,10)
    m.lathe(0,0,.74,[(0,.093),(.245,.159)],'ffc478',6,math.pi/6)
    for i in range(6):
        angle = math.pi/6+i*math.tau/6
        x,y = math.cos(angle),math.sin(angle)
        m.beam((.093*x,.093*y,.74),(.161*x,.161*y,.985),.014,DARK,6)
    m.lathe(0,0,.985,[(0,.189),(.04,.19),(.128,.065),(.14,.038)],ROOF,6,math.pi/6)
    m.globe(0,0,1.151,.048,BRASS,.88,8)


def suitcase(m):
    m.box(0,0,.14,.88,.36,.63,'a3684e',.085)
    m.box(0,-.183,.20,.77,.024,.51,'b77954',.011)
    for x in (-.283,.283):
        for y in (-.20,.188):
            m.box(x,y,.19,.078,.031,.54,DARK,.01)
        m.box(x,0,.741,.078,.32,.036,DARK,.008)
        m.box(x,-.218,.62,.107,.041,.086,BRASS,.009)
    for x in (-.15,.15):
        m.beam((x,0,.75),(x*.8,0,.923),.03,BRASS,10)
    m.beam((-.115,0,.92),(.115,0,.92),.041,DARK,10)
    m.box(0,-.204,.34,.22,.025,.13,CREAM,.015)
    m.box(0,-.219,.367,.157,.012,.026,ROOF,.004)


def fountain(m):
    m.lathe(0,0,.13,[(0,.48),(.075,.48),(.12,.44),(.20,.48),(.255,.49)],STONE,20)
    m.lathe(0,0,.381,[(0,.402),(.006,.402)],WATER,20)
    m.lathe(0,0,.387,[(0,.18),(.06,.172),(.13,.105),(.30,.08),(.39,.15)],CREAM,12)
    m.lathe(0,0,.774,[(0,.138),(.047,.23),(.081,.26)],STONE,16)
    m.lathe(0,0,.85,[(0,.218),(.009,.223)],GLASS,16)
    m.lathe(0,0,.859,[(0,.076),(.122,.04)],IVORY,12)
    for i in range(6):
        angle = i*math.tau/6
        x,y = math.cos(angle),math.sin(angle)
        m.beam((.025*x,.025*y,.98),(.105*x,.105*y,1.04),.016,GLASS,8)
        m.beam((.105*x,.105*y,1.04),(.188*x,.188*y,.91),.014,WATER,8,.009)
        m.beam((.21*x,.21*y,.827),(.32*x,.32*y,.425),.014,GLASS,8,.009)


def kiosk(m):
    m.lathe(0,0,.13,[(0,.456),(.073,.456),(.114,.40)],STONE,8,math.pi/8)
    m.lathe(0,0,.244,[(0,.37),(.20,.37)],GREEN,8,math.pi/8)
    for i in range(8):
        angle = math.pi/8+i*math.tau/8
        x,y = .348*math.cos(angle),.348*math.sin(angle)
        m.beam((x,y,.4),(x,y,.775),.036,IVORY)
    m.lathe(0,0,.748,[(0,.426),(.058,.426)],BRASS,8,math.pi/8)
    m.lathe(0,0,.806,[(0,.447),(.07,.41),(.233,.11),(.273,.043)],ROOF,8,math.pi/8)
    m.globe(0,0,1.109,.054,BRASS)


def windmill(m):
    m.lathe(0,.08,.13,[(0,.307),(.065,.31),(.09,.264),(.72,.191)],CREAM,12)
    m.lathe(0,.08,.849,[(0,.218),(.057,.215),(.28,.028)],BRICK,12)
    m.arch(0,-.18,.19,.14,.19,.035,DARK)
    m.beam((0,-.12,.747),(0,-.287,.747),.062,BRASS,12)
    for i in range(4):
        angle = math.pi/4+i*math.tau/4
        x,z = math.cos(angle),math.sin(angle)
        m.beam((0,-.278,.747),(.56*x,-.278,.747+.56*z),.022,'925f40',6)
        corners = [(length*x-width*z,.747+length*z+width*x)
                   for length,width in [(.20,0),(.54,0),(.54,.13),(.23,.10)]]
        m.shape(corners,-.28,.032,IVORY)
    m.beam((0,-.29,.747),(0,-.316,.747),.054,DARK,12)


URBAN_TOKENS = (anchor, crane, gull, bicycle, mailbox, street_clock, bell,
                streetlight, suitcase, fountain, kiosk, windmill)
