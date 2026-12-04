// MiuraOriLampLab parametric pleated LED tea-light diffuser.
// LED-only design. Never use with candles or open flame.
// Units: millimetres. Render with OpenSCAD 2021.01 or newer.

$fn = 96;

// User parameters
radius = 42;             // mean diffuser radius
height = 74;             // diffuser height
wall = 2.7;              // structural wall, constrained to >= 2.0 mm
clearance = 0.4;         // snap clearance, constrained to >= 0.35 mm
pleats = 12;             // pleat count around circumference
amplitude = 4.0;         // radial pleat amplitude
ring_height = 6;
ring_width = 6;
collar_height = 16;
part = "assembly";       // assembly | shade | top_ring | bottom_ring | collar

assert(wall >= 2.0, "structural wall must be at least 2.0 mm");
assert(clearance >= 0.35, "FDM snap clearance must be at least 0.35 mm");
assert(2 * (radius + amplitude + wall) <= 180, "part exceeds 180 mm bed width");

function star_points(rmid, amp, n) = [
  for (i = [0 : 2*n - 1])
    let(a = 360 * i / (2*n), r = rmid + (i % 2 == 0 ? amp : -amp))
    [r * cos(a), r * sin(a)]
];

module pleated_prism_shell() {
  // A linearly twisted star-prism approximation of the printable pleated diffuser.
  // The companion Node exporter produces the fully faceted binary STL shell.
  difference() {
    linear_extrude(height=height, twist=180/pleats, slices=pleats*2, convexity=8)
      polygon(star_points(radius, amplitude, pleats));
    translate([0,0,-0.1])
      linear_extrude(height=height+0.2, twist=180/pleats, slices=pleats*2, convexity=8)
        polygon(star_points(radius-wall, max(0.1, amplitude-wall*0.35), pleats));
  }
}

module retaining_ring(z=0) {
  inner = radius + amplitude + clearance;
  bead = min(0.8, ring_width * 0.18);
  // Rotated closed annular profile with a shallow inward snap bead.
  translate([0,0,z]) rotate_extrude(convexity=8)
    polygon([
      [inner, 0],
      [inner + ring_width, 0],
      [inner + ring_width, ring_height],
      [inner, ring_height],
      [inner, ring_height * 0.74],
      [inner - bead, ring_height * 0.64],
      [inner - bead, ring_height * 0.52],
      [inner, ring_height * 0.42]
    ]);
}

module top_retaining_ring(z=0) {
  translate([0,0,z+ring_height]) mirror([0,0,1]) retaining_ring(0);
}

module anti_glare_collar() {
  inner_bottom = 18;
  inner_top = 25;
  difference() {
    cylinder(h=collar_height, r1=inner_bottom+wall+2.5, r2=inner_top+wall);
    translate([0,0,-0.1]) cylinder(h=collar_height+0.2, r1=inner_bottom, r2=inner_top);
  }
}

module assembly() {
  color([0.95,0.78,0.38,0.72]) translate([0,0,ring_height]) pleated_prism_shell();
  color([0.18,0.32,0.52]) retaining_ring(0);
  color([0.18,0.32,0.52]) top_retaining_ring(height+ring_height);
  color([0.08,0.08,0.09]) translate([0,0,ring_height]) anti_glare_collar();
}

if (part == "shade") pleated_prism_shell();
else if (part == "top_ring") top_retaining_ring();
else if (part == "bottom_ring") retaining_ring();
else if (part == "collar") anti_glare_collar();
else assembly();
