"""Hand specimens of the eleven ores for the start screen. The colours follow the real minerals; each picture is an illustration, not a photo.
Run: blender -b --python-exit-code 1 -P blender/ores.py -- <output folder> <width> <samples> <names or all>"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio

def rocky(name, host, minerals, scale=2.2, bands=0.0):
    """host and minerals: (colour, metallic, roughness). Each mineral fills the part of the rock where its own noise is above the limit."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links.new; out = N['Material Output']; b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord')
    def tex(s, seed, d=8):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed, seed * 1.7, seed * .6); L(tc.outputs['Object'], mp.inputs['Vector']); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; L(mp.outputs[0], n.inputs['Vector']); return n.outputs['Fac']
    def paint(p, spec, seed):
        col, metal, rough = spec; r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*[c * .55 for c in col], 1); r.color_ramp.elements[1].color = (*[min(1, c * 1.25) for c in col], 1)
        L(tex(6, seed), r.inputs['Fac']); L(r.outputs[0], p.inputs['Base Color']); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .55; bump.inputs['Distance'].default_value = .05; L(tex(9, 3), bump.inputs['Height'])
    paint(b, host, 1); L(bump.outputs[0], b.inputs['Normal']); last = b.outputs[0]
    for i, (spec, limit, *own) in enumerate(minerals):
        p = N.new('ShaderNodeBsdfPrincipled'); paint(p, spec, 11 + i * 5); L(bump.outputs[0], p.inputs['Normal'])
        if bands: mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, .35, bands); mp.inputs['Rotation'].default_value = (.12, .16, 0); L(tc.outputs['Object'], mp.inputs['Vector']); f = N.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 1; f.inputs['Detail'].default_value = 3; f.inputs['Distortion'].default_value = .25; L(mp.outputs[0], f.inputs['Vector']); f = f.outputs['Fac']
        else: f = tex(own[0] if own else scale, 20 + i * 9, 5)
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = limit; r.color_ramp.elements[1].position = min(1, limit + .035); L(f, r.inputs['Fac']); x = N.new('ShaderNodeMixShader'); L(r.outputs[0], x.inputs[0]); L(last, x.inputs[1]); L(p.outputs[0], x.inputs[2]); last = x.outputs[0]
    L(last, out.inputs['Surface']); return m

def chunk(c, r, mat, squash=(1, .85, .8), pts=26):
    """A broken lump: the hull of random points, roughened"""
    b = bmesh.new()
    for _ in range(pts):
        v = Vector([random.gauss(0, 1) for _ in range(3)]).normalized() * r * random.uniform(.82, 1.05); b.verts.new((v.x * squash[0], v.y * squash[1], v.z * squash[2]))
    h = bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); bmesh.ops.triangulate(b, faces=b.faces[:]); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=7, use_grid_fill=True); b.normal_update(); q = random.random() * 50
    for v in b.verts: s = Vector((q, 0, 0)) + v.co / r; v.co += v.normal * r * (.10 * noise.noise(s * 1.9) + .045 * noise.noise(s * 5) + .018 * noise.noise(s * 13))
    lo = min(v.co.z for v in b.verts); V = [(v.co.x + c[0], v.co.y + c[1], v.co.z - lo + c[2]) for v in b.verts]; b.verts.index_update(); F = [tuple(v.index for v in f.verts) for f in b.faces]; b.free(); return studio.new_mesh('lump', V, F, mat, angle=26)

def cube(c, a, rot, mat):
    from mathutils import Euler; R = Euler(rot).to_matrix(); V = [tuple(Vector(c) + R @ Vector((x * a, y * a, z * a))) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return studio.new_mesh('cube', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, bevel=a * .05)

GREY, QUARTZ, PALE = ((.20, .195, .185), 0, .85), ((.72, .69, .64), 0, .42), ((.62, .59, .53), 0, .7)
BRASS, PYRITE = ((.80, .47, .09), 1, .3), ((.74, .60, .30), 1, .28)
ORES = dict(
    copper=(GREY, [(BRASS, .53), (((.16, .07, .22), 1, .3), .67)]),                       # chalcopyrite with a little bornite
    gold=(QUARTZ, [(PYRITE, .60), (((1.0, .62, .12), 1, .2), .69, 5)]),                     # pyrite and gold in quartz
    silver=(QUARTZ, [(((.13, .135, .15), .9, .32), .54), (((.86, .86, .84), 1, .2), .69, 5)]),  # dark silver sulphides
    platinum=(((.085, .095, .065), 0, .6), [(PALE, .61, 6), (((.66, .42, .20), 1, .32), .665, 4)]),  # pyroxenite, feldspar and bronze sulphides
    nickel=(((.07, .08, .075), 0, .7), [(((.62, .43, .24), 1, .33), .46)]),                 # pentlandite and pyrrhotite in dark rock
    zinc=(PALE, [(((.20, .062, .015), .15, .2), .46), (PYRITE, .70)]),                       # brown sphalerite
    lead=(GREY, [(((.30, .32, .36), 1, .25), .52)]),
    coal=(((.012, .012, .014), 0, .62), [(((.02, .02, .024), .3, .12), .52)], 6),
    magnetite=(((.045, .047, .052), .85, .38), [(((.16, .165, .175), 1, .28), .58)]),
    hematite=(((.27, .055, .025), 0, .8), [(((.17, .165, .17), .95, .3), .52)], 5),         # banded iron ore
    chromite=(((.60, .575, .52), 0, .7), [(((.018, .018, .02), .5, .33), .51)], 3.4))          # black seams in pale rock

def build(k):
    host, mins, *band = ORES[k]; mat = rocky(k, host, mins, bands=band[0] if band else 0); sq = (1.15, .9, .72) if band else (1.05, .9, .85); O = [chunk((0, 0, 0), 1.5, mat, sq)]
    for c, r in (((-1.95, -.75, 0), .5), ((1.85, -.95, 0), .62), ((.45, -1.75, 0), .36), ((-1.0, -1.65, 0), .27), ((1.05, -1.8, 0), .2)): O.append(chunk(c, r, mat, sq, 18))
    if k == 'lead':
        g = studio.material('galena', (.36, .38, .42), 1, .2, .08, 12, .15)
        for i in range(34): a = random.uniform(-2.6, .6); t = random.uniform(.15, 1.25); O.append(cube((1.15 * math.cos(a) * t, .95 * math.sin(a) * t, 2.35 - t * .95 + random.uniform(-.15, .1)), random.uniform(.16, .36), [random.uniform(-.5, .5) for _ in range(3)], g))
    return O

if __name__ == '__main__':
    out, w, n, ids = sys.argv[sys.argv.index('--') + 1:]; w = int(w)
    for k in ORES if ids == 'all' else ids.split(','):
        studio.reset(); studio.setup(w, w * 3 // 4, int(n)); studio.world(.7); random.seed('ore ' + k); studio.shoot(build(k), (-1.35, .42), f'{out}/{k}.png', 4 / 3, 1.04); print('DONE', k, flush=True)
