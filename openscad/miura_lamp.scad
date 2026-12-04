// MiuraOriLampLab parametric pleated LED tea-light diffuser.
// LED-only design. Never use with candles or open flame.
// Units: millimetres. Render with OpenSCAD 2021.01 or newer.

$fn = 96;

// User parameters
radius = 42;             // mean diffuser radius
height = 74;             // diffuser height
wall = 2.7;              // structural wall, constrained to >= 2.0 mm
clearance = 0.4;         // ring-mouth clearance, constrained to >= 0.35 mm
pleats = 12;             // pleat count around circumference
amplitude = 4.0;         // radial pleat amplitude
ring_height = 6;
ring_width = 6;
ring_interference = 0.15; // nominal radial friction-fit interference at pleat crests
ring_overlap = 4.0;      // axial ring/shell overlap at each end
collar_height = 16;
part = "assembly";       // assembly | shade | top_ring | bottom_ring | collar

assert(radius > 0, "radius must be positive");
assert(height > 0, "height must be positive");
assert(pleats >= 3, "at least three pleats are required");
assert(amplitude >= 0, "pleat amplitude must be nonnegative");
assert(wall >= 2.0, "structural wall must be at least 2.0 mm");
assert(clearance >= 0.35, "FDM ring-mouth clearance must be at least 0.35 mm");
assert(radius - amplitude - wall > 0, "radius, amplitude, and wall produce a nonpositive inner radius");
assert(ring_interference >= 0 && ring_interference < radius + amplitude, "ring interference must be nonnegative and smaller than the shell outer radius");
assert(ring_overlap > 0 && ring_overlap <= ring_height, "ring overlap must be positive and no greater than ring height");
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
  shell_outer = radius + amplitude;
  opening = shell_outer + clearance;
  grip = shell_outer - ring_interference;
  // Rotated closed annular friction-fit profile.
  translate([0,0,z]) rotate_extrude(convexity=8)
    polygon([
      [opening, 0],
      [opening + ring_width, 0],
      [opening + ring_width, ring_height],
      [opening, ring_height],
      [grip, ring_height * 0.78],
      [grip, ring_height * 0.22]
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
  shell_z = ring_height - ring_overlap;
  top_ring_z = shell_z + height - ring_overlap;
  color([0.95,0.78,0.38,0.72]) translate([0,0,shell_z]) pleated_prism_shell();
  color([0.18,0.32,0.52]) retaining_ring(0);
  color([0.18,0.32,0.52]) top_retaining_ring(top_ring_z);
  color([0.08,0.08,0.09]) anti_glare_collar();
}

if (part == "shade") pleated_prism_shell();
else if (part == "top_ring") top_retaining_ring();
else if (part == "bottom_ring") retaining_ring();
else if (part == "collar") anti_glare_collar();
else assembly();
