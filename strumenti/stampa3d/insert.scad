// M73.2 ricetta: insert a scomparti per la scatola. Le misure sono quelle interne della scatola: il gioco si toglie da solo.
// RICETTA {"nome":["Insert a scomparti","Compartment insert"],"parametri":{"larghezza":[100,20,300],"profondita":[70,20,300],"altezza":[25,5,100],"colonne":[3,1,10],"righe":[2,1,10],"parete":[1.6,0.4,5],"fondo":[1.2,0.4,5],"gioco":[0.3,0,2]},"pareti":["parete","fondo"]}
larghezza = 100; profondita = 70; altezza = 25; colonne = 3; righe = 2; parete = 1.6; fondo = 1.2; gioco = 0.3;
L = larghezza - 2 * gioco; P = profondita - 2 * gioco;
cw = (L - parete * (colonne + 1)) / colonne; cp = (P - parete * (righe + 1)) / righe;
difference() {
  cube([L, P, altezza]);
  for (i = [0:colonne - 1], j = [0:righe - 1]) translate([parete + i * (cw + parete), parete + j * (cp + parete), fondo]) cube([cw, cp, altezza]);
}
