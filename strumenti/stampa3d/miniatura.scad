// M73.2 ricetta: miniatura importata (STL/OBJ/3MF), portata all altezza scelta e messa su una base tonda.
// RICETTA {"nome":["Miniatura su base","Miniature on a base"],"parametri":{"altezza":[28,10,120],"base":[25,0,60],"spessore_base":[3,1.2,8]},"file":"modello","pareti":["spessore_base"]}
altezza = 28; base = 25; spessore_base = 3; modello = "";
union() {
  if (base > 0) cylinder(h = spessore_base, d = base, $fn = 96);
  translate([0, 0, base > 0 ? spessore_base - 0.2 : 0]) resize([0, 0, altezza - (base > 0 ? spessore_base - 0.2 : 0)], auto = true) import(modello);
}
