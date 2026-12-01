"""Plancha de rótulos de la maqueta, generada con Python y Pillow a partir del tablero."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SIZE=256
INK='#193b40'
PAPER='#f6e6bd'
ACCENT='#ab7f43'
SPECIAL={'station':('#52878c','ESTACIÓN'),'utility':('#74a2a8','SERVICIO'),'start':('#e8b458','SALIDA'),
    'jail':('#b98c77','VISITA'),'go-jail':('#b98c77','CUSTODIA'),'chest':('#73b39c','CAJA'),'chance':('#e69776','NOTICIAS'),
    'tax':('#ac9cab','TRIBUTO'),'rest':('#9cb576','DESCANSO')}


def font(size,bold=False):
    for family in (('DejaVuSans-Bold.ttf','arialbd.ttf') if bold else ('DejaVuSans.ttf','arial.ttf')):
        try: return ImageFont.truetype(family,size)
        except OSError: pass
    return ImageFont.load_default(size=size)


def wrapped(name,draw,fnt):
    lines=[]
    for word in name.split():
        if lines and draw.textlength(lines[-1]+' '+word,font=fnt)<226:
            lines[-1]+=' '+word
        else: lines.append(word)
    return lines


def symbol(draw,typ,cx,cy):
    """Pictogramas impresos mediante trazos, independientes de fuentes de símbolos."""
    def line(coords,w=5):
        draw.line([(cx+x,cy+y) for x,y in coords],fill=INK,width=w,joint='curve')
    def ellipse(x,y,r):
        draw.ellipse((cx+x-r,cy+y-r,cx+x+r,cy+y+r),outline=INK,width=4)
    if typ=='street':
        line([(-21,1),(0,-16),(21,1)]);line([(-15,-2),(-15,16),(14,16),(14,-2)]);line([(-1,16),(-1,5),(6,5),(6,16)],3)
    elif typ=='station':
        draw.rounded_rectangle((cx-18,cy-16,cx+18,cy+13),radius=6,outline=INK,width=4)
        line([(-12,-7),(12,-7)],3);line([(-15,17),(15,17)],3);line([(-11,12),(-20,21)],4);line([(11,12),(20,21)],4)
    elif typ=='utility': line([(6,-20),(-12,3),(0,3),(-5,20),(15,-5),(3,-5),(6,-20)])
    elif typ=='start': line([(-20,0),(19,0),(4,-15)],6);line([(19,0),(4,15)],6)
    elif typ in ['jail','go-jail']:
        for x in [-13,0,13]:line([(x,-15),(x,15)],4)
        line([(-20,-12),(20,-12)],4);line([(-20,12),(20,12)],4)
    elif typ=='chest':
        line([(-19,-8),(-19,14),(19,14),(19,-8),(-19,-8)]);line([(-19,-7),(-12,-16),(12,-16),(19,-7)]);line([(0,-3),(0,7)],5)
    elif typ=='chance':
        line([(-14,-14),(10,-14),(19,-4),(19,15),(-14,15),(-14,-14)]);line([(-8,-5),(6,-5)],3);line([(-8,3),(11,3)],3);line([(-8,9),(9,9)],3)
    elif typ=='tax': ellipse(0,0,16);ellipse(0,0,11);line([(-4,6),(4,-6)],4)
    else:
        line([(-15,8),(0,-17),(15,8),(-15,8)]);line([(0,8),(0,18)],4)


def make(board,destination):
    atlas=Image.new('RGB',(8*SIZE,5*SIZE),PAPER)
    for tile in board:
        panel=Image.new('RGB',(SIZE,SIZE),PAPER);d=ImageDraw.Draw(panel)
        group=tile['group']; typ=tile['type']
        color,caption=(tile['color'],tile['district'].upper()) if group is not None else SPECIAL[typ]
        d.rectangle((0,0,255,255),fill=INK)
        d.rectangle((5,5,250,250),fill=PAPER)
        d.rectangle((8,8,247,46),fill=color); d.line((8,48,247,48),fill=INK,width=3)
        d.text((21,27),f"{tile['id']:02d}",font=font(22,True),fill=INK,anchor='lm')
        d.text((238,27),caption,font=font(16,True),fill=INK,anchor='rm')
        symbol(d,typ,128,80)
        fnt=font(29,True);lines=wrapped(tile['name'].upper(),d,fnt)
        if len(lines)>3: fnt=font(25,True);lines=wrapped(tile['name'].upper(),d,fnt)
        center=150
        for i,line in enumerate(lines):
            d.text((128,center+(i-(len(lines)-1)/2)*34),line,font=fnt,fill=INK,anchor='mm')
        d.line((58,210,198,210),fill=ACCENT,width=2)
        value=tile['price'] or tile['tax']
        lower=f'{value} ¤' if value else {'start':'+200 ¤','rest':'PARQUE','jail':'GUARDIA','go-jail':'A PRISIÓN','chance':'NOTICIAS','chest':'CAJA'}.get(typ,'')
        d.text((128,227),lower,font=font(20,True),fill=INK,anchor='mm')
        atlas.paste(panel,((tile['id']%8)*SIZE,(tile['id']//8)*SIZE))
    atlas.save(destination,optimize=True)


if __name__=='__main__':
    make(json.load(sys.stdin),Path(sys.argv[1]))
