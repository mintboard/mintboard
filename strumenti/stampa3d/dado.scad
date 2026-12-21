// M73.2 ricetta: dado a sei facce con spigoli arrotondati e pallini incisi.
// RICETTA {"legno":true,"nome":["Dado","Die"],"parametri":{"lato":[16,8,40],"arrotonda":[0.6,0,1]},"pareti":[]}
lato = 16; arrotonda = 0.6;
p = lato * 0.09; o = lato * 0.25;
facce = [[[0,0]], [[-o,-o],[o,o]], [[-o,-o],[0,0],[o,o]], [[-o,-o],[-o,o],[o,-o],[o,o]], [[-o,-o],[-o,o],[0,0],[o,-o],[o,o]], [[-o,-o],[-o,0],[-o,o],[o,-o],[o,0],[o,o]]];
rot = [[0,0,0], [90,0,0], [0,90,0], [0,-90,0], [-90,0,0], [180,0,0]];
translate([0, 0, lato / 2]) difference() {
  intersection() { cube(lato, center = true); sphere(d = lato * (1.75 - arrotonda * 0.35), $fn = 96); }
  for (f = [0:5]) rotate(rot[f]) for (q = facce[f]) translate([q[0], q[1], lato / 2]) sphere(d = p * 1.6, $fn = 24);
}
