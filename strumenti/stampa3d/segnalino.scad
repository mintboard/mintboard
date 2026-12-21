// M73.2 ricetta: segnalino tondo o esagonale, con un simbolo in rilievo sopra (facoltativo).
// RICETTA {"legno":true,"nome":["Segnalino","Token"],"parametri":{"diametro":[20,8,80],"spessore":[3,1.2,15],"lati":[64,3,64],"rilievo":[0.6,0,3]},"testo":"simbolo","pareti":["spessore"]}
diametro = 20; spessore = 3; lati = 64; rilievo = 0.6; simbolo = "";
cylinder(h = spessore, d = diametro, $fn = lati);
if (simbolo != "" && rilievo > 0) translate([0, 0, spessore]) linear_extrude(height = rilievo) text(simbolo, size = diametro * 0.45, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");
