const SUC={cas:'Las Cascadas',tec:'Santa Tecla',ana:'Santa Ana',mig:'San Miguel',ahu:'Ahuachapán'};const SK=['cas','tec','ana','mig','ahu'];
const P=[
["IP15-128","iPhone 15 128 GB Negro","Celulares","IMEI",729,[7,0,1,2,0]],
["IP15-256","iPhone 15 256 GB Azul","Celulares","IMEI",829,[4,3,0,0,0]],
["IP15P-256","iPhone 15 Pro 256 GB Titanio natural","Celulares","IMEI",1049,[3,1,2,0,0]],
["IP14-128LN","iPhone 14 128 GB Like New (batería 92 %)","Celulares","IMEI",549,[2,2,3,1,0]],
["IP13-128LN","iPhone 13 128 GB Like New (batería 89 %)","Celulares","IMEI",449,[3,0,2,4,1]],
["IP12-64LN","iPhone 12 64 GB Like New (batería 86 %)","Celulares","IMEI",329,[1,1,0,2,0]],
["SGA55-128","Samsung Galaxy A55 128 GB","Celulares","IMEI",379,[2,5,0,6,1]],
["SGS24-256","Samsung Galaxy S24 256 GB","Celulares","IMEI",799,[2,1,1,0,0]],
["XRN13-128","Xiaomi Redmi Note 13 128 GB","Celulares","IMEI",229,[6,4,3,5,2]],
["MOTOG84-256","Motorola Moto G84 256 GB","Celulares","IMEI",249,[3,2,0,1,2]],
["MBA-M2-256","MacBook Air 13\" M2 256 GB","MacBook","Serie",999,[2,1,1,0,0]],
["MBP-M3-512","MacBook Pro 14\" M3 512 GB","MacBook","Serie",1799,[1,0,0,0,0]],
["IPAD10-64","iPad 10.ª gen. 64 GB","iPad","Serie",349,[3,2,2,1,0]],
["IPADA-M2-128","iPad Air M2 128 GB","iPad","Serie",599,[2,0,1,1,0]],
["AW9-41","Apple Watch Series 9 41 mm","Apple Watch","Serie",399,[3,1,2,0,0]],
["AWSE-40","Apple Watch SE 40 mm","Apple Watch","Serie",249,[4,2,0,2,1]],
["PS5-DISC","PlayStation 5 con lector","Consolas","Serie",499,[0,0,0,0,0]],
["NSW-OLED","Nintendo Switch OLED","Consolas","Serie",349,[2,1,0,3,0]],
["DJI-MINI3","DJI Mini 3 Fly More Combo","DJI","Serie",759,[1,1,0,0,0]],
["DJI-OSMO-M6","DJI Osmo Mobile 6","DJI","Serie",139,[3,0,2,1,0]],
["JBL-FLIP6","JBL Flip 6","JBL y audio","Cantidad",99,[8,5,6,4,2]],
["JBL-GO3","JBL Go 3","JBL y audio","Cantidad",39,[12,9,7,10,4]],
["JBL-T510","JBL Tune 510BT","JBL y audio","Cantidad",35,[6,3,0,5,2]],
["APP-PODS3","AirPods 3.ª gen.","JBL y audio","Cantidad",149,[5,3,4,2,0]],
["CAR-20W","Cargador USB-C 20 W","Accesorios","Cantidad",19,[40,3,25,0,12]],
["CAB-USBC-1M","Cable USB-C a USB-C 1 m","Accesorios","Cantidad",12.5,[32,18,22,15,9]],
["CAB-LIGHT-1M","Cable Lightning 1 m","Accesorios","Cantidad",14,[28,0,19,16,7]],
["FUN-MAGS-15PM-AZ","Funda MagSafe de silicón iPhone 15 Pro Max Azul Medianoche","Accesorios","Cantidad",45,[0,0,0,0,0]],
["MICA-IP15","Mica de vidrio templado iPhone 15","Accesorios","Cantidad",9.99,[60,0,18,22,0]],
["PB-10K","Batería externa 10 000 mAh","Accesorios","Cantidad",24,[14,8,0,9,3]]];
const C=[
["C01","Ana López Reyes","7000-0101"],["C02","Carlos Martínez","7000-0102"],["C03","Carlos Martínez Aguilar","7000-0103"],
["C04","María de los Ángeles Hernández de Villalta","7000-0104"],["C05","José Rivas","7000-0105"],["C06","Wendy Calderón","7000-0106"],
["C07","Luis Ernesto Peñate","7000-0107"],["C08","Karla Menjívar",""],["C09","Roberto Quintanilla","7000-0109"],
["C10","Gabriela Ayala","7000-0110"],["C11","Mauricio Flores","7000-0111"],["C12","Daniela Escobar","7000-0112"],
["C13","Óscar Alfaro","7000-0113"],["C14","Patricia Núñez","7000-0114"],["C15","Fernando Cruz","7000-0115"],
["C16","Rosa Elvira Chávez","7000-0116"],["C17","Jorge Alberto Mejía","7000-0117"],["C18","Sofía Barrientos","7000-0118"],
["C19","Ángel Muñoz","7000-0119"],["C20","Lourdes Portillo","7000-0120"],["C21","Hugo Alexander Rosales","7000-0121"],
["C22","Tatiana Guardado","7000-0122"],["C23","Raúl Henríquez",""],["C24","Elena Pineda","7000-0124"],
["C25","Diego Armando Castaneda","7000-0125"],["C26","Marlene Orellana","7000-0126"],["C27","Kevin Sandoval","7000-0127"],
["C28","Cecilia Aparicio","7000-0128"],["C29","Distribuidora Los Pinos, S.A. de C.V.","7000-0129"],["C30","J. Pérez","7000-0130"]];
const O=[
["PED-0101","C29","tec","cancelado",400,380,"El cliente cambió de modelo (cancela la dueña)",[["IP15-128",3],["CAR-20W",3]]],
["PED-0102","C02","tec","entregado",330,320,"",[["CAB-LIGHT-1M",3]]],
["PED-0103","C12","ana","entregado",300,290,"",[["NSW-OLED",1],["PB-10K",1]]],
["PED-0104","C01","cas","entregado",240,230,"",[["IP15-256",1],["FUN-MAGS-15PM-AZ",1]]],
["PED-0105","C10","cas","entregado",200,190,"",[["JBL-GO3",1]]],
["PED-0106","C22","mig","cancelado",180,170,"El cliente ya no lo quiere",[["XRN13-128",2]]],
["PED-0107","C26","tec","entregado",170,160,"",[["IP15-128",1],["FUN-MAGS-15PM-AZ",1],["MICA-IP15",1],["CAR-20W",1]]],
["PED-0108","C19","cas","entregado",150,140,"",[["MBP-M3-512",1],["CAB-USBC-1M",2]]],
["PED-0109","C15","ahu","entregado",130,120,"",[["SGA55-128",1],["MICA-IP15",1]]],
["PED-0110","C14","tec","cancelado",120,100,"El cliente ya no lo quiere",[["IPAD10-64",1]]],
["PED-0111","C11","mig","entregado",110,100,"",[["PS5-DISC",1]]],
["PED-0112","C09","cas","preparado",100,70,"",[["DJI-MINI3",1]]],
["PED-0113","C27","mig","cancelado",96,48,"Venció el plazo",[["SGS24-256",1],["JBL-T510",1]]],
["PED-0114","C20","tec","entregado",90,80,"",[["MOTOG84-256",1],["PB-10K",1]]],
["PED-0115","C08","tec","cancelado",75,27,"Venció el plazo",[["AW9-41",1]]],
["PED-0116","C04","ana","entregado",72,66,"",[["AWSE-40",1],["CAB-USBC-1M",1]]],
["PED-0117","C01","cas","pagado",60,52,"",[["MBA-M2-256",1]]],
["PED-0118","C23","ana","cancelado",60,12,"Venció el plazo",[["IP14-128LN",1]]],
["PED-0119","C30","cas","entregado",55,50,"",[["JBL-FLIP6",2]]],
["PED-0120","C21","tec","preparado",50,28,"",[["IPAD10-64",1],["CAB-USBC-1M",1]]],
["PED-0121","C07","ana","entregado",50,44,"",[["IP13-128LN",1],["MICA-IP15",1],["CAB-LIGHT-1M",1]]],
["PED-0122","C23","ana","reservado",47,47,"",[["IP15P-256",1],["AW9-41",1],["CAR-20W",1]]],
["PED-0123","C08","tec","reservado",45,45,"",[["IP15-128",1]]],
["PED-0124","C29","tec","reservado",43,43,"",[["XRN13-128",4],["CAR-20W",4],["CAB-USBC-1M",4],["JBL-GO3",2]]],
["PED-0125","C10","cas","pagado",40,30,"",[["IPADA-M2-128",1],["JBL-FLIP6",1]]],
["PED-0126","C06","ahu","reservado",39,39,"",[["XRN13-128",2]]],
["PED-0127","C17","ana","pagado",30,26,"",[["IP15-128",1]]],
["PED-0128","C28","ana","preparado",30,10,"",[["IP14-128LN",1]]],
["PED-0129","C05","mig","entregado",30,24,"",[["XRN13-128",1]]],
["PED-0130","C16","mig","reservado",28,28,"",[["IP13-128LN",1],["MICA-IP15",1]]],
["PED-0131","C18","cas","entregado",26,20,"",[["IP12-64LN",1],["CAR-20W",1]]],
["PED-0132","C22","mig","pagado",20,14,"",[["SGS24-256",1],["MICA-IP15",1],["PB-10K",1]]],
["PED-0133","C24","cas","reservado",17,17,"",[["IP15-256",1],["MICA-IP15",1],["CAR-20W",1]]],
["PED-0134","C25","ahu","preparado",12,4,"",[["XRN13-128",1],["CAR-20W",1]]],
["PED-0135","C13","cas","pagado",9,6,"",[["NSW-OLED",1],["JBL-T510",1]]],
["PED-0136","C12","ana","reservado",8,8,"",[["SGA55-128",1]]],
["PED-0137","C03","cas","preparado",6,2,"",[["IP15P-256",1],["APP-PODS3",1]]],
["PED-0138","C14","tec","pagado",5,3,"",[["AW9-41",1]]],
["PED-0139","C02","tec","reservado",2,2,"",[["CAR-20W",1],["CAB-USBC-1M",1]]],
["PED-0140","C27","mig","pagado",2,1,"",[["JBL-GO3",2],["CAB-LIGHT-1M",2]]]];

const Q=new URLSearchParams(location.search);
const ROL=Q.get('rol')==='ana'?'ana':'dueña';
const VACIO=Q.has('vacio');
const pm=Object.fromEntries(P.map(p=>[p[0],p]));
const cm=Object.fromEntries(C.map(c=>[c[0],c]));
const usd=n=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ped=o=>({cod:o[0],cli:cm[o[1]],suc:o[2],est:o[3]==='cancelado'&&o[6]==='Venció el plazo'?'vencido':o[3],h:o[4],c:o[5],motivo:o[6],lin:o[7],total:o[7].reduce((s,[k,q])=>s+pm[k][4]*q,0),n:o[7].reduce((s,l)=>s+l[1],0),vence:o[3]==='reservado'?48-o[4]:null});
const hace=h=>h<1?'hace menos de 1 h':h<48?'hace '+h+' h':'hace '+Math.round(h/24)+' d';
const dur=h=>h<48?h+' h':Math.round(h/24)+' d';
const alcance=()=>ROL==='ana'?['ana']:SK;
const PEDS=VACIO?[]:O.map(ped).filter(o=>alcance().includes(o.suc));
const UMBRAL={vence:6,pagado:24,listo:24,sobra:5};
const porVencer=PEDS.filter(o=>o.est==='reservado'&&o.vence<=UMBRAL.vence).sort((a,b)=>a.vence-b.vence);
const sinPreparar=PEDS.filter(o=>o.est==='pagado'&&o.c>=UMBRAL.pagado).sort((a,b)=>b.c-a.c);
const sinEntregar=PEDS.filter(o=>o.est==='preparado'&&o.c>=UMBRAL.listo).sort((a,b)=>b.c-a.c);
const prods=VACIO?[]:P;
const total5=p=>p[5].reduce((a,b)=>a+b,0);
const descuadres=prods.map(p=>{const falta=SK.filter((k,i)=>p[5][i]===0&&alcance().includes(k));const sobra=SK.filter((k,i)=>p[5][i]>=UMBRAL.sobra);return{p,falta,sobra}}).filter(d=>d.falta.length&&d.sobra.length&&total5(d.p)>0).sort((a,b)=>b.falta.length*Math.max(...b.p[5])-a.falta.length*Math.max(...a.p[5]));
const agotados=prods.filter(p=>total5(p)===0);
const reservadas=(sku,k)=>PEDS.filter(o=>['reservado','pagado','preparado'].includes(o.est)&&o.suc===k).reduce((s,o)=>s+o.lin.filter(l=>l[0]===sku).reduce((a,l)=>a+l[1],0),0);
const ETQ={reservado:'Por pagar',pagado:'Pagado',preparado:'Preparado',entregado:'Entregado',cancelado:'Cancelado',vencido:'Vencido'};
const wa=c=>c[2]?'https://wa.me/5037000'+c[2].slice(-4):null;
