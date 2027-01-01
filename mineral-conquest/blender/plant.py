"""One picture of a whole concentrator, built from the same machines at true size.
Run: blender -b --python-exit-code 1 -P blender/plant.py -- <json folder> <output.png> <width> <height> <samples>"""
import bpy, math, os, random, sys
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio, extras
src, out, w, h, n = sys.argv[sys.argv.index('--') + 1:]; w, h, n = int(w), int(h), int(n)
studio.reset(); studio.setup(w, h, n, False); M = studio.mats(); S = bpy.context.scene; random.seed(4); store = {}
def proto(i):
    if i not in store: store[i] = extras.build(i, M, studio.new_mesh) if i in extras.ALL else studio.load(f'{src}/{i}.json', M)[1]; [setattr(o, 'hide_render', True) for o in store[i]]
    return store[i]
def put(i, x, y, z=0, turn=0, k=1):      # a linked copy standing on height z
    P = proto(i); lo = min(v.co.z for o in P for v in o.data.vertices); m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -lo))
    for o in P: c = o.copy(); c.hide_render = False; S.collection.objects.link(c); c.matrix_world = m
K = extras.Kit(M, studio.new_mesh)
def pad(x0, x1, y0, y1, z=.4): K.box(((x0 + x1) / 2, (y0 + y1) / 2, z / 2), (x1 - x0, y1 - y0, z), 'concrete', .08)
def frame(x0, x1, y0, y1, z, levels=(1,), m='dark'):      # open steel tower with floors and rails
    for x in (x0, x1):
        for y in (y0, y1): K.box((x, y, z / 2), (.45, .45, z), m)
    for f in levels:
        q = z * f; K.box(((x0 + x1) / 2, (y0 + y1) / 2, q), (x1 - x0 + 1.4, y1 - y0 + 1.4, .22), m); K.rail([(x0 - .6, y0 - .6), (x1 + .6, y0 - .6), (x1 + .6, y1 + .6), (x0 - .6, y1 + .6), (x0 - .6, y0 - .6)], q + .1, 1.1)
    for a, b in (((x0, y0), (x1, y0)), ((x0, y1), (x1, y1)), ((x0, y0), (x0, y1))): K.bar((*a, 0), (*b, z * levels[0]), .09, m); K.bar((*b, 0), (*a, z * levels[0]), .09, m)
def pipe(P, r=.35, m='steel'):
    K.line(P, r, m)
    for p in P[1:-1]: K.rev([(0, -r * 1.02), (r * 1.02, 0), (0, r * 1.02)], m, p, n=16)

# Crushing, stockpile and the belt to the mill
pad(-77, -61, 1, 17, 7); put('gyratory', -69, 9, 7, 200, 1.25); K.conveyor((-62, 9, 3), (-45, 9, 19), 2.0); put('feed', -83, 5, 0, 20, 2.1); K.heap(15, 11.5, 'ore', (-44, 9, 0), .22, 160, 70); K.rocks(260, 15, 8, 'ore', (.25, .8), (-44, 9, 0)); K.conveyor((-30, 9, .9), (-12.5, 9, 10.5), 1.8)
# Grinding
pad(-16, 34, -4, 23); put('sag', -2, 9, .4, 0); put('ball', 23, 3.5, .4, 0, 1.15); put('ball', 23, 16.5, .4, 0, 1.15)
frame(5, 15, 24, 34, 17, (.55, .8)); K.tube(3.6, 1.3, 'paint', (10, 29, 13.8)); K.cyl(1.0, 2.2, 'blue', (10, 29, 14.2))
for i in range(10): a = 2 * math.pi * i / 10; put('cyclone', 10 + 3.1 * math.cos(a), 29 + 3.1 * math.sin(a), 10.0, math.degrees(a), 1.05)
pipe([(7, 3, 2), (11, -2.5, 2), (11, -2.5, 8), (10, 23, 8), (10, 29, 8), (10, 29, 14)], .45); put('pump', 8, -2, .4, 30, 1.3); put('pump', 12, -2, .4, 30, 1.3)
# Flotation: two rows of tank cells stepping down, then columns
pad(39, 84, 0, 25)
for r, y in enumerate((5, 17)):
    for i in range(7): z = 4.2 - i * .45; K.box((43 + i * 6.1, y, .4 + z / 2), (5.6, 5.6, z), 'concrete', .05); put('mech', 43 + i * 6.1, y, .4 + z, 90 if r else -90)
for i in range(3): put('column', 60 + i * 7.5, 33, 0, 0, 1.15)
pipe([(15, 29, 12.5), (36, 29, 12.5), (36, 11, 12.5), (40, 11, 12.5), (40, 11, 10)], .5); pipe([(40, 11, 12.9), (82, 11, 10.6)], .32, 'copper')
for x in range(42, 84, 8): K.bar((x, 11, 0), (x, 11, 12.7 - (x - 40) * .055), .16, 'dark')
# Thickeners, filter and concentrate store
put('thickener', 46, -24, 0, 15); put('thickener', 73, -26, 0, 40); put('thickener', 17, -27, 0, 70, .9); pipe([(84, 5, 3), (88, 5, 3), (88, -14, 7.5), (80, -20, 7.5)], .4)
pad(86, 106, -36, -18); frame(89, 103, -32, -22, 7, (1,)); put('press', 96, -27, 7.1, 0, 1.3); put('sold', 97, -8, 0, 0, 1.7); [put('cond', 92 + i * 6, 11, .2, 0, 1.15) for i in range(2)]; K.cyl(5.5, 10, 'paint', (96, 25, 0), n=96); K.cyl(5.5, 8.5, 'paint', (108, 22, 0), n=96)
[K.rail([(96 + 5.3 * math.cos(a), 25 + 5.3 * math.sin(a)) for a in [2 * math.pi * i / 24 for i in range(25)]], 10, 1.1)]
for x, y, k in ((46, -24, 1), (73, -26, 1), (17, -27, .9)): K.cyl(9.95 * k, .05, 'water', (x, y, 6.1 * k), n=96)
# Light posts
for x, y in ((-20, -8), (36, -8), (62, -10), (86, 0), (-55, -4)):
    K.bar((x, y, 0), (x, y, 15), .13, 'dark'); K.box((x, y, 15), (1.6, .5, .3), 'dark'); l = bpy.data.lights.new('lamp', 'SPOT'); l.energy = 9000; l.color = (1, .72, .42); l.spot_size = 2.1; l.shadow_soft_size = .4; o = bpy.data.objects.new('lamp', l); o.location = (x, y, 14.7); S.collection.objects.link(o)

# The ground, with the benches of an open pit cut into the hill behind
def ground(x, y):
    far = max(0, y - 58) / 190; d = math.hypot((x + 40) / 1.9, y - 210) + 9 * noise.noise(Vector((x / 50, y / 50, 1))); z = 62 * min(1, far) ** 1.2 * (1 + .45 * noise.noise(Vector((x / 95, y / 95, 4)))) + 3.5 * far * noise.noise(Vector((x / 14, y / 14, 8)))
    side = max(0, abs(x - 10) - 125) / 120; z += 26 * side ** 1.3 * (0 if x < 0 else 1) * max(0, min(1, (y - 10) / 60)) * (1 + .5 * noise.noise(Vector((x / 60, y / 60, 2))))
    t = max(0, min(1, (y - 78) / 45)); q = z / 7.5; s = q - math.floor(q); bench = 7.5 * (math.floor(q) + max(0, min(1, (s - .55) / .45))); z = z * (1 - t) + bench * t
    return z + .12 * noise.noise(Vector((x / 3, y / 3, 0))) - .05
nx, ny = 560, 420; V = [(-330 + 660 * i / nx, -110 + 480 * j / ny) for j in range(ny + 1) for i in range(nx + 1)]; V = [(x, y, ground(x, y)) for x, y in V]
g = studio.new_mesh('ground', V, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], studio.material('ground', (.205, .128, .082), 0, .97, .8, 1.6, .22), 60)
for _ in range(900):
    x, y = random.uniform(-150, 190), random.uniform(-75, 120)
    if not (-90 < x < 112 and -42 < y < 40) or random.random() < .12: K.rock((x, y, ground(x, y)), random.uniform(.12, .55) * (1 + max(0, y - 40) / 50), 'ore')

# Sunrise
wd = bpy.data.worlds.new('sky'); S.world = wd; wd.use_nodes = True; nt = wd.node_tree; sky = nt.nodes.new('ShaderNodeTexSky')
for t in ('MULTIPLE_SCATTERING', 'NISHITA'):
    try: sky.sky_type = t; break
    except TypeError: pass
sky.sun_elevation = math.radians(13); sky.sun_rotation = math.radians(250); sky.sun_intensity = .5; sky.sun_size = math.radians(1.2); nt.links.new(sky.outputs[0], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = .16
S.view_settings.exposure = 0.1; S.view_settings.look = 'AgX - Medium High Contrast'
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); S.collection.objects.link(co); S.camera = co; cam.lens = 29; cam.clip_end = 3000; co.location = (-22, -98, 30); co.rotation_euler = (Vector((15, 12, 10.5)) - co.location).to_track_quat('-Z', 'Y').to_euler()
S.render.filepath = out; bpy.ops.render.render(write_still=True); print('DONE plant')
