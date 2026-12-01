// Cada unidad de la cuadrícula corresponde a una casilla en ambas vistas.
export const JAIL_FEE = 50;
export const GROUPS = [
  ['Alfarería', '#ae744e'], ['Canales', '#73cfe4'], ['Teatro', '#d478b4'],
  ['Mercado', '#ed9950'], ['Talleres', '#d94f52'], ['Jardines', '#edc849'],
  ['Miradores', '#4bb69a'], ['Observatorio', '#527aca'],
];
const names = [
  'Puerta del Alba', 'Calle del Torno', 'Caja del Barrio', 'Patio de Arcilla', 'Tributo municipal',
  'Estación del Sur', 'Muelle Azul', 'Noticias de la Ciudad', 'Paseo del Canal', 'Puente de Vidrio',
  'Casa de Guardia', 'Plaza del Telón', 'Central de Luz', 'Calle del Arpa', 'Teatro Aurora',
  'Estación del Oeste', 'Calle Azafrán', 'Caja del Barrio', 'Galería del Mercado', 'Lonja del Sol',
  'Parque de las Nubes', 'Pasaje del Cobre', 'Noticias de la Ciudad', 'Taller del Reloj', 'Fundición Real',
  'Estación del Norte', 'Rosal de Mayo', 'Jardín Dorado', 'Depósito de Agua', 'Invernadero Mayor',
  'Orden de Custodia', 'Cuesta del Olivo', 'Mirador del Viento', 'Caja del Barrio', 'Terraza Esmeralda',
  'Estación del Este', 'Noticias de la Ciudad', 'Avenida Celeste', 'Tasa de lujo', 'Cúpula Estelar',
];
// Grupo, precio y alquiler sin construir, con una a cuatro casas y con hotel.
const streets = {
  1:[0,60,2,10,30,90,160,250], 3:[0,60,4,20,60,180,320,450],
  6:[1,100,6,30,90,270,400,550], 8:[1,100,6,30,90,270,400,550], 9:[1,120,8,40,100,300,450,600],
  11:[2,140,10,50,150,450,625,750], 13:[2,140,10,50,150,450,625,750], 14:[2,160,12,60,180,500,700,900],
  16:[3,180,14,70,200,550,750,950], 18:[3,180,14,70,200,550,750,950], 19:[3,200,16,80,220,600,800,1000],
  21:[4,220,18,90,250,700,875,1050], 23:[4,220,18,90,250,700,875,1050], 24:[4,240,20,100,300,750,925,1100],
  26:[5,260,22,110,330,800,975,1150], 27:[5,260,22,110,330,800,975,1150], 29:[5,280,24,120,360,850,1025,1200],
  31:[6,300,26,130,390,900,1100,1275], 32:[6,300,26,130,390,900,1100,1275], 34:[6,320,28,150,450,1000,1200,1400],
  37:[7,350,35,175,500,1100,1300,1500], 39:[7,400,50,200,600,1400,1700,2000],
};
const special = {0:'start',2:'chest',4:'tax',7:'chance',10:'jail',17:'chest',20:'rest',22:'chance',30:'go-jail',33:'chest',36:'chance',38:'tax'};
export const BOARD = names.map((name,id) => {
  const x = id < 10 ? 5-id : id < 20 ? -5 : id < 30 ? id-25 : 5;
  const z = id < 10 ? 5 : id < 20 ? 15-id : id < 30 ? -5 : id-35;
  const [group,price,...rents] = streets[id] || [];
  const type = streets[id] ? 'street' : special[id] || (id % 10 === 5 ? 'station' : 'utility');
  const assetPrice = price ?? (type === 'station' ? 200 : type === 'utility' ? 150 : 0);
  return {id,name,type,x,z,group:group ?? null,color:GROUPS[group]?.[1] ?? '#607d86',price:assetPrice,
    rents:type === 'station' ? [25,50,100,200] : type === 'utility' ? [4,10] : rents,
    buildCost:price ? (1+Math.floor(group/2))*50 : 0, mortgage:assetPrice/2,interest:Math.ceil(assetPrice/20),
    tax:type === 'tax' ? (id === 4 ? 200 : 100) : 0};
});
export const DISTRICTS = GROUPS.map((_,group) => BOARD.filter(tile => tile.group === group));
export const TOKEN_COLORS = ['#ed785d','#4fb8d1','#eabb50','#a980d9','#48a98c','#da81ac','#7795df','#a5b95c'];
