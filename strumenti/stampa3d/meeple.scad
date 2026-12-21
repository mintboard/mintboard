// M73.2 ricetta: meeple pieno, sagoma classica estrusa. Base piatta, nessuno sbalzo.
// RICETTA {"legno":true,"nome":["Meeple","Meeple"],"parametri":{"altezza":[25,5,120],"spessore":[8,2,30]},"pareti":["spessore"]}
altezza = 25; spessore = 8;
k = altezza / 25;
linear_extrude(height = spessore) scale([k, k]) union() {
  translate([0, 19.5]) circle(d = 9, $fn = 64);
  hull() { translate([-11, 12.5]) circle(d = 4.5, $fn = 32); translate([11, 12.5]) circle(d = 4.5, $fn = 32); translate([0, 14]) square([8, 4], center = true); }
  hull() { translate([-4.5, 13]) square([9, 1]); translate([-10, 0]) square([20, 0.01]); }
}
