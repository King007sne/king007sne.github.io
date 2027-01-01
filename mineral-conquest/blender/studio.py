"""Renders the machines of Mineral Conquest in Blender. The shapes come from the site's own 3D models (cad.js), exported by export.cjs.
Run: blender -b --python-exit-code 1 -P blender/studio.py -- <json folder> <output folder> <width> <samples> <ids or all>"""
import bpy, bmesh, json, math, os, re, sys, random
from mathutils import Vector, Matrix, noise

def material(name, col, metal=0.0, rough=0.5, bump=0.0, scale=8.0, mix=0.12, coat=0.0, alpha=1.0, emit=0.0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.35; r.color_ramp.elements[1].position = 0.68
    r.color_ramp.elements[0].color = (*[c * (1 - mix) for c in col], 1); r.color_ramp.elements[1].color = (*[min(1, c * (1 + mix)) for c in col], 1)
    nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.15
    b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = 0.05
        nt.links.new(n.outputs['Fac'], u.inputs['Height']); nt.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m

def mats():
    return dict(
        paint=material('paint', (.40, .47, .52), 0, .34, coat=.45, scale=2, mix=.07),
        dark=material('dark', (.075, .09, .105), .2, .45, coat=.2, scale=3),
        blue=material('blue', (.012, .07, .24), 0, .3, coat=.6, scale=3, mix=.1),
        steel=material('steel', (.66, .67, .68), 1, .27, scale=14, mix=.1),
        cast=material('cast', (.20, .185, .175), .85, .52, .25, 18, .25),
        copper=material('copper', (.72, .30, .13), 1, .3, scale=10, mix=.15),
        brass=material('brass', (.78, .52, .2), 1, .28, scale=12),
        yellow=material('yellow', (.83, .42, .02), 0, .38, coat=.4, scale=4, mix=.05),
        rubber=material('rubber', (.022, .023, .026), 0, .75, .15, 20),
        concrete=material('concrete', (.40, .39, .37), 0, .9, .35, 5, .15),
        ore=material('ore', (.30, .215, .15), .05, .85, .7, 7, .4),
        conc=material('conc', (.33, .17, .06), .35, .6, .5, 16, .35),
        waste=material('waste', (.33, .31, .28), 0, .95, .6, 6, .25),
        coal=material('coal', (.02, .02, .023), .1, .4, .6, 7, .3),
        pulp=material('pulp', (.17, .14, .12), 0, .12, .12, 5, .2, coat=.8),
        froth=material('froth', (.42, .36, .29), .15, .3, .8, 22, .3),
        water=material('water', (.02, .15, .2), 0, .06, .1, 3, .2, coat=1),
        earth=material('earth', (.26, .17, .10), 0, 1, .6, 3, .25))

BY_KIND = dict(frame='paint', move='steel', wear='cast', bear='brass', drive='blue', hyd='copper', ore='ore')
NAMES = [(r'foundation|concrete|pier|plinth', 'concrete'), (r'walkway|platform|handrail|railing|ladder|guard', 'yellow'), (r'belt|rubber|curtain|hose|screen panels|diaphragm', 'rubber'),
         (r'froth|foam|bubble', 'froth'), (r'pulp|slurry|bed of|sludge|mud', 'pulp'), (r'\bwater\b', 'water'), (r'bridge|support|legs|stand|beam|column|skid', 'dark'),
         (r'gear|shaft|pinion|ball charge|rod charge|balls|rods', 'steel')]

def part_material(p, M):
    n = p['n'].lower()
    for r, k in NAMES:
        if re.search(r, n) and not (k in ('pulp', 'water', 'froth') and p['k'] != 'ore') and not (k == 'steel' and p['k'] not in ('move', 'drive', 'ore')): return M[k]
    return M[BY_KIND[p['k']]]

def new_mesh(name, verts, faces, mat, angle=35, bevel=0.0, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.validate(); ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(angle)
    bm.to_mesh(me); bm.free(); me.materials.append(mat)
    if bevel and len(me.polygons) < 9000:
        b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); b.harden_normals = True
    return ob

def load(path, M, coll=None):
    d = json.load(open(path, encoding='utf8')); obs = []; pts = [v for p in d['parts'] for g in p['s'] for v in g['v']]
    size = max(max(c) - min(c) for c in zip(*pts))
    for p in d['parts']:
        V, F = [], []
        for g in p['s']:
            k = len(V); V += g['v']; F += [[i + k for i in f] for f in g['f'] if len(set(f)) > 2]
        if F: obs.append(new_mesh(p['n'], V, F, part_material(p, M), bevel=size * .0016, coll=coll))
    return d, obs

def halve(obs, axis, keep=('steel_part',)):
    """Cuts every part through the middle of the machine and closes the cut faces, as in an engineering section."""
    no = Vector((0, -1, 0)) if axis == 'y' else Vector((-1, 0, 0)); edge = material('section', (.80, .20, .05), 0, .55, mix=.03)
    for o in list(obs):
        for m in list(o.modifiers): o.modifiers.remove(m)
        bm = bmesh.new(); bm.from_mesh(o.data)
        if all((v.co.dot(no)) > 1e-3 for v in bm.verts): bm.free(); obs.remove(o); bpy.data.objects.remove(o); continue
        if all((v.co.dot(no)) <= 1e-3 for v in bm.verts) or any(w in o.name.lower() for w in ('ball charge', 'rod charge', 'rock', 'motor')) and len(bm.faces) > 200: bm.free(); continue
        was = set(bm.faces); q = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=no, clear_outer=True, dist=1e-5)
        cut = [e for e in q['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if cut:
            n = set(bm.faces); bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=cut, normal=no); o.data.materials.append(edge if o.data.materials[0].name in ('paint', 'cast', 'dark') else o.data.materials[0])
            for f in bm.faces:
                if f not in n: f.material_index = 1; f.smooth = False
            for e in cut:
                if e.is_valid: e.smooth = False
        bm.to_mesh(o.data); bm.free()
    return obs

def world(strength=.5):
    s = bpy.context.scene; w = bpy.data.worlds.new('studio'); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], r.inputs['Fac'])
    r.color_ramp.elements[0].color = (.12, .11, .11, 1); r.color_ramp.elements[1].color = (.75, .86, 1, 1); r.color_ramp.elements[1].position = .8
    nt.links.new(r.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength

def area(loc, target, power, size, col):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.size = size; l.color = col; o = bpy.data.objects.new('area', l); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def setup(w, h, samples, transparent=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_denoising = True
    pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: pr.compute_device_type = t
        except TypeError: continue
        pr.get_devices()
        if any(d.type == t for d in pr.devices):
            for d in pr.devices: d.use = d.type == t
            s.cycles.device = 'GPU'; break
    s.render.film_transparent = transparent; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .1

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def shoot(obs, view, out, aspect, margin=1.05, lens=70, ground=False):
    """Places lights, ground shadow and camera around the objects, then renders."""
    bpy.context.view_layer.update(); pts = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]; lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); c = (lo + hi) / 2; R = (hi - lo).length / 2
    y, p = view; f = Vector((math.cos(p) * math.cos(y), math.cos(p) * math.sin(y), math.sin(p))); right = Vector((-math.sin(y), math.cos(y), 0)); up = f.cross(right)
    area(c + (f * 1.6 - right * 2.1 + Vector((0, 0, 2.3))) * R, c, 165 * R * R, R * 1.3, (1, .95, .88)); area(c + (f * 1.3 + right * 2.6 + Vector((0, 0, .7))) * R, c, 38 * R * R, R * 2.2, (.75, .86, 1)); area(c + (-f * 2.3 + right * .9 + Vector((0, 0, 2.0))) * R, c, 190 * R * R, R * 1.1, (1, 1, 1))
    if ground: bpy.ops.mesh.primitive_plane_add(size=R * 30, location=(c.x, c.y, lo.z - .002)); bpy.context.object.is_shadow_catcher = True
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; cam.lens = lens; cam.sensor_width = 36; cam.clip_end = R * 200
    tx = 18 / lens; ty = tx / aspect; D = 0.0; cx = cy = 0.0
    for _ in range(6):      # centre the picture on what is really seen, then find the nearest distance that holds it
        D = max(max((abs((q - c).dot(right) - cx)) / tx, (abs((q - c).dot(up) - cy)) / ty) * margin + (q - c).dot(f) for q in pts)
        sx = [((q - c).dot(right) - cx) / (D - (q - c).dot(f)) for q in pts]; sy = [((q - c).dot(up) - cy) / (D - (q - c).dot(f)) for q in pts]; cx += (max(sx) + min(sx)) / 2 * D; cy += (max(sy) + min(sy)) / 2 * D
    co.location = c + right * cx + up * cy + f * D; co.rotation_euler = Matrix((right, up, f)).transposed().to_euler()
    bpy.context.scene.render.filepath = out; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    src, out, w, n, ids, *mode = sys.argv[sys.argv.index('--') + 1:]; w = int(w); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import extras
    todo = [f[:-5] for f in sorted(os.listdir(src))] + list(extras.ALL) if ids == 'all' else ids.split(',')
    if mode: todo = [i for i in todo if i not in extras.ALL]
    todo = [i for i in todo if not os.path.exists(f'{out}/{i}.png')]      # carry on after a stop
    for i in todo:
        reset(); setup(w, w * 3 // 4, int(n)); world(); M = mats(); random.seed(i)
        if i in extras.ALL: obs = extras.build(i, M, new_mesh); view = (-.95, .36)
        else: d, obs = load(f'{src}/{i}.json', M); view = (d['view'][0], max(.22, d['view'][1]))
        if mode: halve(obs, d['cut']); view = (-1.15 if d['cut'] == 'y' else -2.75, .2)
        shoot(obs, view, f'{out}/{i}.png', 4 / 3); print('DONE', i, flush=True)
