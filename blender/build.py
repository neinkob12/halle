"""Werk 3: baut die komplette Halle in Blender (bpy). Aufruf: python build.py <assets> <out.blend>
Koordinaten in Metern: x 0..12 Breite, y 0..20 Laenge (Tor bei y=0), z Hoehe."""
import pathlib, re
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix
from PIL import Image, ImageEnhance, ImageDraw, ImageFont
AS, OUT = sys.argv[-2], sys.argv[-1]
random.seed(3); WEB = bool(os.environ.get('WEB'))
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
W, L, EAVE, RIDGE, MZ, MY = 12, 20, 5.2, 6.2, 2.9, 14
os.makedirs(AS+'/gen', exist_ok=True)

# ---------- Material ----------
M = {}
def img(p, data=False):
    i = bpy.data.images.load(p, check_existing=True)
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def mat(n, col=(.5,.5,.5), rough=.5, metal=0, emit=None, es=0, alpha=1, coat=0):
    if n in M: return M[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*col, 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    if emit: I['Emission Color'].default_value = (*emit, 1); I['Emission Strength'].default_value = es
    if alpha < 1: I['Alpha'].default_value = alpha
    if coat: I['Coat Weight'].default_value = coat
    m['size'] = 1.0; m.use_backface_culling = False
    M[n] = m; return m
def tex(n, src, size, tint=(1,1,1), sat=1, bright=1, contrast=1, metal=0, nor=1, rough=None):
    m = mat(n, metal=metal); t = m.node_tree; b = t.nodes['Principled BSDF']; m['size'] = size
    p = f'{AS}/gen/{n}.jpg'
    im = Image.open(f'{AS}/tx/{src}_diff.jpg').convert('RGB')
    im = ImageEnhance.Contrast(ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(sat)).enhance(bright)).enhance(contrast)
    im = Image.merge('RGB', [c.point(lambda v, k=k: min(255, int(v*k))) for c, k in zip(im.split(), tint)]); im.save(p, quality=92)
    def node(path, data):
        x = t.nodes.new('ShaderNodeTexImage'); x.image = img(path, data); return x
    t.links.new(node(p, 0).outputs[0], b.inputs['Base Color'])
    if rough is None: t.links.new(node(f'{AS}/tx/{src}_rough.jpg', 1).outputs[0], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough
    nm = t.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = nor
    t.links.new(node(f'{AS}/tx/{src}_nor.jpg', 1).outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    return m
def pic(n, im, rough=.6, es=0):
    """Eigenes Bild als Material, uv 0..1"""
    p = f'{AS}/gen/{n}.png'; im.save(p); m = mat(n, rough=rough); t = m.node_tree; b = t.nodes['Principled BSDF']
    x = t.nodes.new('ShaderNodeTexImage'); x.image = img(p); t.links.new(x.outputs[0], b.inputs['Base Color'])
    if es: t.links.new(x.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = es
    m['size'] = 0; return m
FONT = next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(p)), None)
def font(s): return ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default(s)

brick = tex('brick', 'factory_brick', 2.0, sat=.85, bright=1.05)
whiteb = tex('brick_white', 'whitewashed_brick', 2.4, sat=.35, bright=1.35)
floor = tex('floor', 'concrete_floor_worn_001', 4, bright=1.15, sat=.6, tint=(1,.985,.96))
roofm = tex('roof', 'box_profile_metal_sheet', 2.2, sat=0, bright=3.2, contrast=.6)
hull = tex('hull', 'box_profile_metal_sheet', 2.2, sat=0, bright=1.3, tint=(.75,.8,.85))
ply = tex('plywood', 'plywood', 1.6, bright=1.15, tint=(1,.9,.75), rough=.55)
oak = tex('oak', 'oak_wood_planks', 1.8)
deck = tex('deck', 'wood_floor_deck', 2, sat=.38, bright=1.55, tint=(1,.97,.9))
leather = tex('leather', 'brown_leather', .8)
asph = tex('asphalt', 'asphalt_02', 5)
checker = tex('checker', 'metal_plate', 1, sat=.2, bright=1.2, metal=.8)
shutter = tex('shutter', 'painted_metal_shutter', 1.8, bright=.95)
rubber = tex('rubbermat', 'rubber_tiles', 1.5)
denim = tex('denim', 'denim_fabric', .6)
plaster = tex('plaster', 'grey_plaster_02', 2.5, sat=.2, bright=1.7, contrast=.5)
blk = mat('black_steel', (.018,.019,.021), .42, .6)
steel = mat('steel', (.55,.56,.58), .3, 1)
alu = mat('alu', (.75,.76,.78), .38, 1)
dark = mat('dark_plastic', (.025,.026,.028), .5)
grey = mat('grey_plastic', (.22,.23,.24), .5)
white = mat('white_plastic', (.82,.82,.8), .38)
wpaint = mat('white_paint', (.78,.77,.74), .5)
red = mat('red_paint', (.45,.03,.02), .32, 0, coat=.5)
blue = mat('blue_paint', (.02,.09,.24), .32, 0, coat=.5)
green = mat('green_paint', (.03,.13,.08), .4)
orange = mat('orange_plastic', (.8,.2,.02), .4)
yellow = mat('yellow_paint', (.75,.47,.02), .4)
rub = mat('rubber', (.02,.02,.02), .85)
glass = mat('glass', (.75,.85,.88), .05, 0, alpha=.13)
screen = mat('tvglass', (.01,.01,.012), .08)
cloth = mat('cloth_felt', (.01,.13,.085), .95)
linen = mat('linen', (.62,.56,.47), .95)
wool = mat('wool', (.09,.10,.10), .98)
card = mat('kraft', (.46,.31,.17), .85)
paper = mat('paper', (.86,.85,.82), .8)
chrome = mat('chrome', (.8,.8,.82), .12, 1)
weldc = mat('weld_curtain', (.5,.03,.01), .25, alpha=.72)
ledm = mat('E_work', (1,1,1), .5, emit=(1,.96,.9), es=14)
warmm = mat('E_warm', (1,.8,.5), .5, emit=(1,.55,.22), es=22)
neonm = mat('E_neon', (1,.3,.15), .5, emit=(1,.13,.045), es=16)
cyan = mat('E_neon2', (.2,.8,1), .5, emit=(.06,.5,1), es=7)

# ---------- Geometrie ----------
def boxuv(ob, size=None, off=(0,0,0)):
    me = ob.data; uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        m = me.materials[p.material_index] if me.materials else None
        s = size or (m['size'] if m and 'size' in m else 1)
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co + Vector(off)
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]
            if s: uv.data[li].uv = (u/s, v/s)
def link(ob, par=None, coll=None):
    (coll or CUR).objects.link(ob)
    if par: ob.parent = par
    return ob
def coll(n):
    c = bpy.data.collections.new(n); S.collection.children.link(c); return c
SHELL, STRUCT, FLOORC, HULL, OUTC, FIX, ITEMS, YARD, LIGHTS = [coll(n) for n in ('SHELL','STRUCT','FLOOR','HULL','OUT','FIX','ITEMS','YARD','LIGHTS')]
CUR = SHELL; PAR = None
def mesh(n, vs, fs, m, uvs=None, smooth=False):
    me = bpy.data.meshes.new(n); me.from_pydata(vs, [], fs); me.materials.append(m); me.update()
    ob = link(bpy.data.objects.new(n, me), PAR)
    if uvs:
        l = me.uv_layers.new(name='UVMap')
        for i, u in enumerate(uvs): l.data[i].uv = u
    else: boxuv(ob)
    if smooth: me.shade_smooth()
    return ob
def finish(ob, bev, seg=2, auto=True):
    if bev:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'ANGLE'; b.harden_normals = True
        ob.data.shade_smooth()
    return ob
def box(cx, cy, cz, sx, sy, sz, m, bev=.004, rot=(0,0,0), seg=2, off=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    ob = link(bpy.data.objects.new('box', me), PAR); boxuv(ob, off=off or (random.random()*3, random.random()*3, random.random()*3))
    ob.location = (cx, cy, cz); ob.rotation_euler = [math.radians(a) for a in rot]
    return finish(ob, min(bev, min(sx, sy, sz)*.3), seg)
def cyl(cx, cy, cz, r, h, m, rot=(0,0,0), n=24, r2=None, bev=.003):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    ob = link(bpy.data.objects.new('cyl', me), PAR); boxuv(ob)
    ob.location = (cx, cy, cz); ob.rotation_euler = [math.radians(a) for a in rot]; me.shade_smooth()
    return finish(ob, min(bev, r*.3, h*.3) if r2 is None else .002, 2)
def tube(pts, r, m, cyclic=False, res=4, sm=False):
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if sm else 'POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u = cyclic
    if sm: sp.use_endpoint_u = True; sp.order_u = 3; cu.resolution_u = 5
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('tube', cu); S.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(m); me.shade_smooth()
    ob = link(bpy.data.objects.new('tube', me), PAR); boxuv(ob); return ob
def lathe(pr, cx, cy, cz, m, n=32):
    vs, fs = [], []
    for r, z in pr:
        for i in range(n): a = 2*math.pi*i/n; vs.append((r*math.cos(a), r*math.sin(a), z))
    for j in range(len(pr)-1):
        for i in range(n): k = (i+1) % n; fs.append((j*n+i, j*n+k, (j+1)*n+k, (j+1)*n+i))
    o = mesh('lathe', vs, fs, m, smooth=True); o.location = (cx, cy, cz); return o
def quad(a, b, c, d, m, n='pic'): return mesh(n, [a, b, c, d], [(0,1,2,3)], m, [(0,0),(1,0),(1,1),(0,1)])
def text(s, x, y, z, size, m, rot=(90,0,0), depth=.004, bevel=0):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = 'CENTER'
    if bevel: cu.fill_mode = 'NONE'; cu.bevel_depth = bevel; cu.extrude = 0; cu.resolution_u = 6
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(m); ob = link(bpy.data.objects.new('text', me), PAR); boxuv(ob)
    ob.location = (x, y, z); ob.rotation_euler = [math.radians(a) for a in rot]; return ob
# ---------- Foto-Scans (Poly Haven, CC0) ----------
PH = {}
def load(n, pick=None):
    k = (n, pick)
    if k in PH: return PH[k]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{AS}/ph/{n}/{n}.gltf')
    new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update()
    ms = [o for o in new if o.type == 'MESH' and 'Icosphere' not in o.name and (pick is None or pick in o.name)]
    bm = bmesh.new(); mats = []
    uvname = 'UVMap'
    for o in ms:
        me = o.data.copy(); me.transform(o.matrix_world)
        if me.uv_layers: me.uv_layers[0].name = uvname
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        base = len(mats); mats += list(me.materials) or [grey]
        nf = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for f in bm.faces[nf:]: f.material_index += base
    lo = [min(v.co[i] for v in bm.verts) for i in range(3)]; hi = [max(v.co[i] for v in bm.verts) for i in range(3)]
    bmesh.ops.translate(bm, verts=bm.verts, vec=(-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))
    me = bpy.data.meshes.new('ph_'+n+(pick or '')); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    me.shade_smooth()
    for o in new: bpy.data.objects.remove(o)
    lim = dict(potted_plant_01=26000, potted_plant_02=16000, pachira_aquatica_01=22000, covered_car=13000, sofa_02=9000).get(n, 5000)
    if WEB and len(me.polygons) > lim:
        t = bpy.data.objects.new('t', me); S.collection.objects.link(t); mo = t.modifiers.new('d', 'DECIMATE'); mo.ratio = lim/len(me.polygons)
        m2 = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); m2.name = me.name; me = m2
    PH[k] = (me, [h-l for l, h in zip(lo, hi)]); return PH[k]
def ph(n, x, y, z=0, r=0, s=1, h=None, pick=None, rot=None, w=None):
    me, d = load(n, pick)
    if h: s = h/d[2]
    if w: s = w/d[0]
    ob = link(bpy.data.objects.new('ph_'+n, me), PAR); ob.location = (x, y, z); ob.scale = (s,)*3
    ob.rotation_euler = [math.radians(a) for a in (rot or (0, 0, r))]; return ob

# ---------- Huelle ----------
def grid(n, W_, H_, holes, f, m, flip=False, out=None, th=.2, mo=None, reveal=None):
    """Flaeche mit Loechern. f(u,v,t)->xyz; innen t=0, aussen t=th"""
    global CUR
    us = sorted({0, W_, *[h[i] for h in holes for i in (0, 1)]}); vs_ = sorted({0, H_, *[h[i] for h in holes for i in (2, 3)]})
    def part(t, mm, fl, nn):
        V, F, U = [], [], []; s = mm['size']; ix = {}
        def vi(u, v):
            if (u, v) not in ix: ix[u, v] = len(V); V.append(f(u, v, t))
            return ix[u, v]
        for a, b in zip(us, us[1:]):
            for c, d in zip(vs_, vs_[1:]):
                if any(h[0] <= a and b <= h[1] and h[2] <= c and d <= h[3] for h in holes): continue
                q = [(a,c),(b,c),(b,d),(a,d)]; q = q[::-1] if fl else q
                F.append([vi(*p) for p in q]); U += [(u/s, v/s) for u, v in q]
        return mesh(nn, V, F, mm, U)
    part(0, m, flip, n)
    c = CUR; CUR = HULL; part(th, mo or hull, not flip, n+'_out'); CUR = c
    for h in holes:
        a, b, c, d = h; r = reveal or wpaint
        for (p, q) in (((a,c),(b,c)), ((b,c),(b,d)), ((b,d),(a,d)), ((a,d),(a,c))):
            Q = [f(*p, 0), f(*q, 0), f(*q, th), f(*p, th)]; mesh('reveal', Q, [(0,1,2,3) if not flip else (3,2,1,0)], r)
GATE = (1, 5, 0, 4.0); DOOR = (6.9, 7.9, 0, 2.15)
FW = [(8.7, 11.4, 1.0, 3.2)]
def roofz(x): return EAVE + (RIDGE-EAVE)*(1-abs(x-6)/6)
CUR = SHELL
# Laengswaende: unten Backstein bis 3.0, darueber heller Putz mit Fensterband
LWIN = [(1, 4.2, 3.3, 4.6), (5.6, 9.4, 3.3, 4.6), (10.6, 13.4, 3.3, 4.6), (15.6, 19.4, 3.6, 4.7)]
RWIN = [(5.6, 9.4, 3.3, 4.6), (15.6, 19.4, 3.6, 4.7)]
def sidewall(x, sgn, wins):
    f = lambda u, v, t: (x-sgn*t if x == 0 else x+t, u, v)
    grid('wall_lo', L, 3.0, [], f, brick, flip=(x != 0) is False and False or (x == 12))
    g = lambda u, v, t: f(u, v+3.0, t)
    grid('wall_hi', L, EAVE-3.0, [(a, b, c-3.0, d-3.0) for a, b, c, d in wins], g, wpaint if False else plaster, flip=(x == 12))
sidewall(0, 1, LWIN); sidewall(12, -1, RWIN)
def gable(y, holes, flip, m):
    f = lambda u, v, t: (u, y-t if y == 0 else y+t, v)
    grid('gable', W, EAVE, holes, f, m, flip=flip)
    for t, mm, fl in ((0, plaster, flip), (.2, hull, not flip)):
        V = [f(0, EAVE, t), f(12, EAVE, t), f(6, RIDGE, t)]; global CUR; c = CUR; CUR = HULL if t else SHELL
        s = mm['size']; mesh('gabletop', V, [(0,1,2) if not fl else (2,1,0)], mm, [(p[0]/s, p[2]/s) for p in (V if not fl else V[::-1])]); CUR = c
BWIN = [(1.2, 3.6, 3.7, 4.95), (4.8, 7.2, 3.7, 4.95), (8.4, 10.8, 3.7, 4.95)]
gable(0, [GATE, DOOR, *FW], True, brick); gable(20, BWIN, False, brick)
SKY = [(3, 6.2, 2.2, 3.6), (8, 11.2, 2.2, 3.6)]; SL = math.hypot(6, RIDGE-EAVE)
for side in (0, 1):
    f = (lambda u, v, t: (v*6/SL, u, EAVE+v*(RIDGE-EAVE)/SL+t)) if side == 0 else (lambda u, v, t: (12-v*6/SL, u, EAVE+v*(RIDGE-EAVE)/SL+t))
    grid('roofface', L, SL, SKY, f, roofm, flip=side == 0)
CUR = FLOORC
mesh('floor', [(0,0,0),(12,0,0),(12,20,0),(0,20,0)], [(0,1,2,3)], floor, [(0,0),(3,0),(3,5),(0,5)])

# Fenster
CUR = STRUCT
def window(f, a, b, c, d, nx, ny):
    def bar(u0, v0, u1, v1, w=.045):
        p, q = Vector(f(u0, v0, .1)), Vector(f(u1, v1, .1)); m_ = (p+q)/2; dd = q-p; sz = [abs(x)+w for x in dd]
        box(*m_, *sz, blk, .006)
    for i in range(nx+1): u = a+(b-a)*i/nx; bar(u, c, u, d, .06 if i in (0, nx) else .03)
    for i in range(ny+1): v = c+(d-c)*i/ny; bar(a, v, b, v, .06 if i in (0, ny) else .03)
    global CUR; k = CUR; CUR = FIX
    mesh('pane', [f(a,c,.1), f(b,c,.1), f(b,d,.1), f(a,d,.1)], [(0,1,2,3)], glass); CUR = k
for w in LWIN: window(lambda u, v, t: (-t, u, v), *w, 5, 2)
for w in RWIN: window(lambda u, v, t: (12+t, u, v), *w, 5, 2)
for w in FW: window(lambda u, v, t: (u, -t, v), *w, 4, 3)
for w in BWIN: window(lambda u, v, t: (u, 20+t, v), *w, 4, 2)
CUR = FIX
for s in SKY:
    for sd in (0, 1):
        f = lambda u, v: ((v*6/SL) if sd == 0 else 12-v*6/SL, u, EAVE+v*(RIDGE-EAVE)/SL+.12)
        mesh('pane', [f(s[0],s[2]), f(s[1],s[2]), f(s[1],s[3]), f(s[0],s[3])], [(0,1,2,3)], glass)
# Stahlrahmen
CUR = STRUCT
def ibeam(p, q, h=.22, w=.12, up=(0,0,1)):
    p, q = Vector(p), Vector(q); d = (q-p); ln = d.length; z = d.normalized(); y = Vector(up); x = y.cross(z).normalized(); y = z.cross(x)
    R = Matrix((x, y, z)).transposed().to_4x4(); R.translation = (p+q)/2
    for a, b, sx, sy in ((0, h/2-.006, w, .012), (0, -h/2+.006, w, .012), (0, 0, .008, h-.024)):
        o = box(0, 0, 0, sx, sy, ln, blk, 0); o.matrix_world = R @ Matrix.Translation((a, b, 0))
for y in (.18, 5, 9.6, 14.6, 19.82):
    for x, s in ((.13, 1), (11.87, -1)):
        ibeam((x, y, 0), (x, y, roofz(x)-.05), up=(1,0,0)); box(x, y, .01, .32, .24, .02, blk, 0)
    ibeam((.1, y, EAVE-.12), (6, y, RIDGE-.13)); ibeam((11.9, y, EAVE-.12), (6, y, RIDGE-.13))
for x in (1.6, 3.2, 4.7, 7.3, 8.8, 10.4):
    box(x, 10, roofz(x)-.05, .06, 19.9, .08, blk, 0)
# Lueftungsrohr und Kabelrinne
for y in range(2, 14, 2): cyl(10.9, y, 4.62, .17, .04, alu, (90,0,0), 32)
cyl(10.9, 7.2, 4.62, .16, 13.2, alu, (90,0,0), 40)
for y in (3, 7, 11): cyl(10.9, y, 4.42, .1, .25, alu, (0,0,0), 24)
for x in (.42,): box(x, 7, 3.12, .16, 13.5, .02, alu, 0); box(x-.08, 7, 3.15, .004, 13.5, .06, alu, 0); box(x+.08, 7, 3.15, .004, 13.5, .06, alu, 0)
# Zwischenebene
box(6, 17, MZ-.02, 11.9, 6, .04, deck, 0, off=(0,0,0))
for y in (14.06, 17, 19.9): ibeam((.1, y, MZ-.15), (11.9, y, MZ-.15), .22, .13)
for i in range(1, 12): box(i, 17, MZ-.09, .06, 5.8, .1, blk, 0)
for x in (.35, 4.95, 6.95, 11.65):
    for y in (14.06, 17): box(x, y, 1.33, .1, .1, 2.66, blk, .006); box(x, y, .01, .22, .22, .02, blk, 0)
def rail(x0, x1, y=14.03):
    n = max(1, round((x1-x0)/1.4))
    for i in range(n+1): box(x0+(x1-x0)*i/n, y, MZ+.5, .045, .045, 1.02, blk, .004)
    box((x0+x1)/2, y, MZ+1.03, x1-x0+.05, .07, .04, oak, .008)
    for k in range(1, 7): cyl((x0+x1)/2, y, MZ+.14*k, .004, x1-x0, steel, (0,90,0), 8, bev=0)
rail(.1, 5.4); rail(6.5, 11.9)
# Treppe
N = 15; X0, Y0, RUN = 5.95, 10.1, 3.95
for i in range(N-1): 
    z = MZ*(i+1)/N; y = Y0+RUN*(i+.5)/(N-1); box(X0, y, z-.025, .92, .29, .05, oak, .006, off=(i*.3,0,0))
for s in (-1, 1):
    a = math.degrees(math.atan2(MZ, RUN+.2)); box(X0+s*.49, Y0+RUN/2, MZ/2-.08, .03, math.hypot(RUN, MZ), .22, blk, .003, (a,0,0))
    for t in (.03, .35, .67, .98): box(X0+s*.49, Y0+RUN*t, MZ*t+.5, .035, .035, 1, blk, .003)
    box(X0+s*.49, Y0+RUN/2, MZ/2+1.0, .05, math.hypot(RUN, MZ), .05, oak, .008, (a,0,0))
# Eingangstuer, Tor-Schienen
box(7.4, .1, 1.07, .98, .06, 2.12, blk, .005); cyl(7.8, .16, 1.05, .012, .25, steel, (0,0,0))
for x in (.93, 5.07): box(x, .08, 2.1, .1, .12, 4.2, blk, .004)
cyl(3, .3, 4.42, .27, 4.3, shutter, (0,90,0), 40); box(3, .3, 4.42, .03, .7, .7, blk, 0); 
# Bodenmarkierungen
CUR = FIX
for x in (1.2, 4.8): box(x, 3.6, .002, .08, 5.6, .003, wpaint, 0)
box(3, 6.4, .002, 3.68, .08, .003, wpaint, 0)
# feste Kleinteile
ph('power_box_01', 6.45, .2, 1.4, 180)
ph('exterior_aircon_unit', 12.45, 4, .1, 90)
for z in (.9,):
    for y in (4.2, 7.6, 9.2, 11.8): box(.05, y, 1.1, .05, .16, .09, white, .006)
    for y in (2.2, 4, 8.6, 10.6, 12.6): box(11.95, y, 1.1, .05, .16, .09, white, .006)
# ---------- Licht: vier Gruppen ----------
def area(g, x, y, z, sx, sy, p, col, rot=(0,0,0)):
    l = bpy.data.lights.new('L_'+g, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = p; l.color = col
    o = bpy.data.objects.new('L_'+g, l); LIGHTS.objects.link(o); o.location = (x, y, z); o.rotation_euler = [math.radians(a) for a in rot]; o['g'] = g
def point(g, x, y, z, p, col, r=.05):
    l = bpy.data.lights.new('L_'+g, 'POINT'); l.energy = p; l.color = col; l.shadow_soft_size = r
    o = bpy.data.objects.new('L_'+g, l); LIGHTS.objects.link(o); o.location = (x, y, z); o['g'] = g
WC, HC = (1, .95, .88), (1, .64, .36)
def led(x, y, z, ln=1.8, p=60, hang=0):
    box(x, y, z, .07, ln, .05, blk, .004); box(x, y, z-.028, .05, ln-.03, .008, ledm, 0); area('work', x, y, z-.05, .06, ln, p, WC)
    if hang:
        for d in (-ln*.4, ln*.4): cyl(x, y+d, z+hang/2, .003, hang, steel, n=6, bev=0)
for x in (3, 9.2):
    for y in (2, 4.4, 6.8, 9.2, 11.8): led(x, y, 4.35, hang=roofz(x)-4.45)
for x, y in ((3, 16.2), (9.3, 16.2), (9.3, 18.7)): led(x, y, 2.62, p=26)
for x, y in ((3, 17), (9, 17)): led(x, y, 4.9, p=36, hang=.75)
def pend(x, y, z, p=80, top=None):
    ph('hanging_industrial_lamp', x, y, z, random.random()*360, .85); cyl(x, y, (z+1.15+(top or roofz(x)))/2, .006, (top or roofz(x))-z-1.15, rub, n=6, bev=0)
    cyl(x, y, z+.06, .07, .05, warmm); point('warm', x, y, z-.03, p, HC, .07)
pend(1.3, 10.4, 2.75); pend(1.3, 12.4, 2.75); pend(10.6, 10.0, 2.75); pend(10.6, 12.4, 2.75); pend(10.6, 3, 2.75)
for y in (15.1, 18): 
    ph('industrial_wall_lamp', .09, y, 1.9, 90); point('warm', .3, y, 2.1, 9, HC, .05)
for y in (15.4, 18.6): ph('industrial_wall_lamp', 11.92, y, MZ+1.5, -90); point('warm', 11.65, y, MZ+1.7, 12, HC, .05)
box(3, 14.2, 2.63, 5, .02, .015, warmm, 0); area('warm', 3, 14.24, 2.6, 5, .02, 26, HC)
box(9.2, 14.2, 2.63, 4.4, .02, .015, warmm, 0); area('warm', 9.2, 14.24, 2.6, 4.4, .02, 20, HC)
for i in range(3, N-1, 2): box(X0, Y0+RUN*(i+.5)/(N-1)+.1, MZ*(i+1)/N-.056, .8, .012, .008, warmm, 0)
area('warm', X0, 12, 1.2, .8, 3, 8, HC, (36,0,0))
point('warm', 3.6, 17.9, MZ+1.2, 14, HC, .12)
for x in (.55, 5.5, 8.35): box(x, -.3, 3.0 if x < 6 else 2.6, .14, .16, .22, blk, .01); point('warm', x, -.42, (3.0 if x < 6 else 2.6)-.2, 60, HC, .05); box(x, -.3, (3.0 if x < 6 else 2.6)-.115, .1, .12, .01, warmm, 0)
text('3', 6.2, -.23, 2.2, 1.5, wpaint, depth=.01)
text('WERK 3', 3.0, 13.93, MZ+.32, .62, neonm, bevel=.014); area('neon', 3, 13.75, MZ+.6, 2.4, .5, 15, (1,.2,.09), (90,0,0)); box(3, 13.99, MZ+.55, 2.75, .01, .8, dark, .004)
area('neon', 9.2, 19.6, MZ+.95, 4.5, .03, 14, (.08,.5,1), (0,0,0)); box(9.2, 19.93, MZ+1.02, 4.6, .015, .015, cyan, 0)

# ---------- Einrichtung ----------
CUR = ITEMS
def item(i, phase, x, y, z=0, r=0):
    """Neuer verschiebbarer Gegenstand; danach liegen Teile in lokalen Koordinaten (Front zeigt nach -y)"""
    global PAR
    e = bpy.data.objects.new('I_'+i, None); ITEMS.objects.link(e); e.location = (x, y, z); e.rotation_euler = (0, 0, math.radians(r)); e['phase'] = phase; PAR = e
def table(w, d, h, top=oak, th=.04, leg=.05, shelf=None, m=blk):
    box(0, 0, h-th/2, w, d, th, top, .005)
    for sx in (-1, 1):
        for sy in (-1, 1): box(sx*(w/2-.06), sy*(d/2-.06), (h-th)/2, leg, leg, h-th, m, .004)
        box(sx*(w/2-.06), 0, h-th-.03, leg*.8, d-.14, .05, m, .003)
    for sy in (-1, 1): box(0, sy*(d/2-.06), h-th-.03, w-.14, leg*.8, .05, m, .003)
    if shelf: box(0, 0, shelf, w-.1, d-.1, .025, ply, .003)
def cartons(n, w, d, z, seed=0):
    rr = random.Random(seed)
    x = -w/2
    while x < w/2-.18:
        bw = rr.uniform(.2, .42); bh = rr.uniform(.14, .3); 
        if x+bw > w/2: bw = w/2-x
        box(x+bw/2, rr.uniform(-.02,.02), z+bh/2, bw-.015, d*.85, bh, card, .003); box(x+bw/2, -.01, z+bh+.0008, .05, d*.85, .001, mat('tape', (.62,.48,.3), .25), 0); 
        box(x+bw/2+.02, -d*.425-.0215, z+bh*.5, bw*.4, .001, bh*.35, paper, 0); x += bw
def shirtstack(x, y, z, cols, w=.26):
    for i, c in enumerate(cols): box(x+random.uniform(-.006,.006), y, z+.016+i*.03, w, .32, .028, mat('sh_%d'%(hash(c)%999), c, .95), .012, (0,0,random.uniform(-2,2)))
SC = [(.75,.73,.68),(.02,.02,.022),(.28,.05,.04),(.05,.1,.09),(.6,.42,.2),(.1,.13,.2)]

# --- Phase 1: Start ---
def supra():
    """'Toyota Supra 1997' von David_Holiday (sketchfab.com), CC BY 4.0; Farben geaendert"""
    vor = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(pathlib.Path(__file__).parent/'modelle/supra.glb')); neu = [o for o in bpy.data.objects if o not in vor]; bpy.context.view_layer.update()
    lack = mat('supralack', (.006,.021,.105), .25, .4, coat=1); scheibe = mat('autoglas', (.012,.015,.018), .04, 0, alpha=.62); lampe = mat('autolampe', (.75,.78,.8), .08, .2); rot = mat('ruecklicht', (.45,.012,.008), .12, coat=1); orange_ = mat('blinker', (.75,.2,.02), .2); innen = mat('innenraum', (.03,.031,.034), .75)
    Z = dict(Paint=lack, Bumper_Chassis=innen, Plastic=mat('dichtung', (.012,.012,.013), .45), Glass=scheibe, Rubber=rub, Aluminium=alu, Light_Chrome=chrome, Chrome=chrome, Brake_Disc=steel, Brake_Caliper=red, Exhaust=chrome, Bright_Red_Light=rot, Trunk_Stoplight=rot, Orange_Light=orange_, White_Light=lampe, Bright_White_Light=lampe, Headlight_Backface=mat('lampenring', (.3,.31,.33), .25, .8), Badge=chrome, Interior=innen, Interior_2=innen, Seat=innen)
    ms = [o for o in neu if o.type == 'MESH']; pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]; lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; k = 4.51/(hi[1]-lo[1])
    T = Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))
    for o in ms:
        me = o.data.copy(); me.transform(T @ o.matrix_world); vz = o.matrix_world.determinant() < 0
        if vz: me.flip_normals()
        for i, m_ in enumerate(me.materials): me.materials[i] = Z.get(re.sub(r'\.\d+$', '', m_.name) if m_ else '', dark)
        link(bpy.data.objects.new('supra', me), PAR)
    for o in neu: bpy.data.objects.remove(o)
item('auto', 1, 3, 3.5); supra()
item('presse', 1, 11.42, 10.3, 0, -90); table(1.5, .75, .86, ply, shelf=.3)
box(0, .05, .9, .42, .55, .07, grey, .015); box(0, -.02, .955, .5, .4, .03, rub, .006); box(0, .02, 1.12, .5, .4, .06, red, .015, (14,0,0)); box(0, .26, 1.13, .12, .14, .42, red, .02); box(0, .1, 1.3, .1, .4, .07, red, .02)
tube([(-.2,-.05,1.2),(-.22,-.38,1.42),(.22,-.38,1.42),(.2,-.05,1.2)], .014, chrome); cyl(0, -.38, 1.42, .022, .26, rub, (0,90,0)); box(0, .1, 1.38, .16, .1, .1, dark, .012, (-20,0,0)); box(0, .046, 1.4, .1, .004, .04, cyan, 0, (-20,0,0))
shirtstack(-.52, 0, .86, SC[:5]); shirtstack(.52, .05, .86, [SC[1]]*7); shirtstack(-.4, 0, .315, [SC[0]]*8); shirtstack(-.05, 0, .315, [SC[3]]*6); shirtstack(.35, 0, .315, [SC[2]]*7)
cyl(.5, -.27, .9, .035, .34, paper, (0,90,0))
item('naehen', 1, 11.42, 12.6, 0, -90); table(1.35, .7, .76)
box(0, 0, .785, .48, .2, .05, white, .02); box(.17, 0, .94, .1, .16, .3, white, .03); box(-.02, 0, 1.06, .46, .14, .12, white, .035); box(-.2, 0, .95, .07, .1, .16, white, .02); cyl(-.2, 0, .85, .004, .07, chrome); box(-.2, -.02, .812, .03, .06, .006, chrome, .002)
cyl(.27, 0, 1.03, .06, .025, grey, (0,90,0)); cyl(.1, .02, 1.17, .02, .06, red); cyl(.03, .02, 1.17, .02, .06, blue); box(.12, -.072, 1.04, .1, .004, .05, dark, .002)
box(-.45, .05, .79, .3, .4, .05, denim, .02, (0,0,8)); box(-.2, -.2, .772, .34, .2, .012, denim, .005, (0,0,-12)); cyl(.52, .2, .8, .04, .07, orange); cyl(.52, .08, .8, .04, .07, blue); cyl(.44, .16, .8, .04, .07, yellow)
ph('desk_lamp_arm_01', .5, .22, .76, 150, .8); ph('metal_stool_02', 0, -.62)
item('drucker1', 1, 11.5, 8.5, 0, -90)
def shelf(w, d, h, n, m=blk, top=ply):
    for sx in (-1, 1):
        for sy in (-1, 1): box(sx*(w/2-.02), sy*(d/2-.02), h/2, .04, .04, h, m, .003)
    zs = [.12+(h-.16)*i/(n-1) for i in range(n)]
    for z in zs: box(0, 0, z, w-.02, d-.02, .025, top, .002); box(0, -d/2+.02, z-.03, w-.04, .02, .05, m, .002); box(0, d/2-.02, z-.03, w-.04, .02, .05, m, .002)
    return [z+.013 for z in zs]
def printer(x, z, obj=orange, ams=True):
    b = .39
    box(x, 0, z+.03, b, b, .06, dark, .012); box(x, 0, z+.44, b, b, .04, dark, .012); box(x, b/2-.01, z+.23, b, .02, .42, dark, .004)
    for sx in (-1, 1): box(x+sx*(b/2-.012), 0, z+.24, .02, b, .4, grey, .004); box(x+sx*(b/2-.02), -b/2+.015, z+.24, .035, .03, .4, dark, .006)
    box(x, -b/2+.004, z+.24, b-.07, .005, .36, glass, 0); box(x, 0, z+.13, .27, .27, .012, alu, .002); box(x, .02, z+.34, .33, .02, .02, steel, .002); box(x+.03, -.01, z+.32, .06, .06, .08, dark, .01)
    box(x, .16, z+.41, .3, .01, .01, ledm, 0); lathe([(.05,0),(.065,.03),(.045,.07),(.06,.12),(.056,.12),(.04,.07),(0,.01)], x, -.01, z+.137, obj); box(x+.12, -b/2-.004, z+.44, .07, .01, .03, screen, .002)
    if ams:
        box(x, 0, z+.5, .36, .26, .08, dark, .02); box(x, 0, z+.58, .35, .25, .1, glass, .03)
        for i, c in enumerate((orange, white, blue, red)): cyl(x-.12+i*.08, 0, z+.56, .09, .055, c, (0,90,0), 32); cyl(x-.12+i*.08, 0, z+.56, .095, .004, dark, (0,90,0), 32)
zs = shelf(1.5, .55, 1.95, 4); printer(-.4, zs[1])
def spools(x0, z, n, d=.0):
    for i in range(n):
        c = [orange, white, blue, red, yellow, green, grey, dark][(i*3) % 8]; cyl(x0+i*.075, d, z+.1, .085, .055, c, (0,90,0), 32)
        for s in (-1, 1): cyl(x0+i*.075+s*.03, d, z+.1, .1, .004, mat('spool', (.1,.1,.1), .5), (0,90,0), 32)
spools(-.6, zs[3], 14); spools(.1, zs[0], 7); ph('plastic_crate_02', -.4, 0, zs[0], 0, .8); ph('plastic_crate_03', .4, 0, zs[3]+.0, 90, .01) if 0 else None
for i in range(5): lathe([(.05,0),(.08,.06+.02*i),(.04,.15),(.06,.2+.02*i),(.055,.2+.02*i),(.035,.15),(0,.02)], .05+i*.14, .05, zs[1], [orange, white, green, yellow, blue][i])
item('packen', 1, 11.35, 2.7, 0, -90); table(2.2, .85, .9, ply, shelf=.28)
for sx in (-1, 1): box(sx*1.02, .38, 1.35, .04, .04, .95, blk, .003)
box(0, .34, 1.45, 2.05, .24, .025, ply, .002); cyl(-.45, .3, 1.68, .13, .7, card, (0,90,0), 40); cyl(-.45, .3, 1.68, .02, .95, steel, (0,90,0)); cyl(.4, .3, 1.68, .15, .6, mat('bubble', (.75,.8,.82), .2, alpha=.6), (0,90,0), 40)
box(.75, -.05, .93, .34, .3, .05, steel, .01); box(.75, -.21, .95, .16, .02, .05, dark, .004); box(-.1, .05, 1.0, .42, .3, .2, card, .003); box(-.1, .05, 1.101, .05, .3, .001, mat('tape'), 0); box(-.05, -.02, 1.102, .14, .1, .001, paper, 0)
box(-.7, -.05, .96, .16, .2, .13, dark, .015); box(-.7, -.17, .93, .1, .05, .002, paper, 0); cyl(.35, -.2, .93, .05, .05, mat('tape'), (0,0,0)); ph('measuring_tape_01', .45, .1, .9, 40); ph('office_notepads', .15, -.25, .9, 20, pick=None) if 0 else None
for i in range(9): box(-.9+i*.05, 0, .52+.02*(i%3), .012, .7, .44+.05*(i%3), card, 0, (0,4,0))
cartons(4, 1.1, .55, .295, 5) if 0 else [box(.35, 0, .4, .5, .5, .22, card), box(.84, 0, .38, .34, .45, .18, card)]
item('lager1', 1, 11.55, 4.75, 0, -90); zs = shelf(1.7, .6, 2.2, 5)
for i, z in enumerate(zs[:-1]): cartons(4, 1.55, .5, z, i+1)
ph('cardboard_box_01', -.4, 0, zs[-1], 95, .8); ph('plastic_crate_02', .4, 0, zs[-1], 0, .9)
item('sackkarre', 1, 9.0, 1.0, 0, 25); ph('hand_truck', 0, 0); ph('cardboard_box_01', 0, -.12, .12, 90, .9) if 0 else None
item('kartons', 1, 10.0, 1.1, 0, 0); ph('cardboard_box_01', 0, 0, 0, 80, 1.1); ph('cardboard_box_01', .05, .02, .375, 100, .85); ph('cardboard_box_01', -.55, .05, 0, 10, .95)
# Lounge
item('teppich', 1, 3.0, 17.4); 
im = Image.new('RGB', (1024, 720), (96, 40, 30)); d = ImageDraw.Draw(im)
for k, c in ((30,(190,160,115)),(46,(40,36,40)),(90,(150,85,50)),(104,(190,160,115))): d.rectangle((k, k, 1024-k, 720-k), outline=c, width=12)
for i in range(7):
    for j in range(4):
        cx, cy = 190+i*108, 190+j*112; d.polygon([(cx,cy-42),(cx+42,cy),(cx,cy+42),(cx-42,cy)], fill=(190,160,115) if (i+j) % 2 else (40,36,40)); d.polygon([(cx,cy-20),(cx+20,cy),(cx,cy+20),(cx-20,cy)], fill=(150,60,40))
px = im.load(); rr = random.Random(1)
for yy in range(720):
    for xx in range(1024): k = rr.uniform(.72, 1.05)*(.93+.07*math.sin(yy*1.6)); px[xx, yy] = tuple(min(255, int(v*k)) for v in px[xx, yy])
rug = pic('rug', im, .98); o = quad((-1.6,-1.12,.012),(1.6,-1.12,.012),(1.6,1.12,.012),(-1.6,1.12,.012), rug); box(0, 0, .005, 3.2, 2.24, .01, wool, 0)
item('couch', 1, 3.0, 15.75, 0, 180); ph('sofa_02', 0, 0, s=1.28); ph('throw_pillows_01', .0, .05, .5, 0, .8)
item('sessel', 1, .95, 17.1, 0, 60); ph('mid_century_lounge_chair', 0, 0, s=.92)
item('sessel2', 1, 5.1, 17.0, 0, -65); ph('modern_arm_chair_01', 0, 0)
item('couchtisch', 1, 3.0, 17.35); ph('modern_coffee_table_01', 0, 0, 0, 90); ph('gamepad', .25, 0, .39, 30); ph('binder_notebook', -.3, 0, .39, 10)
item('beamer', 1, 3.0, 19.8)
im = Image.new('RGB', (1280, 720)); d = ImageDraw.Draw(im)
for y in range(720):
    t = y/430; c = (int(20+200*min(1,t)**2), int(14+80*min(1,t)**2), int(52+40*min(1,t))) if y < 430 else (18, 10, 30); d.line((0, y, 1280, y), fill=c)
d.ellipse((480, 190, 800, 510), fill=(255, 176, 88)); d.rectangle((0, 430, 1280, 720), fill=(16, 9, 28))
for i in range(-24, 25): d.line((640+i*26, 430, 640+i*190, 720), fill=(190, 50, 90), width=2)
for i in range(9): y = 430+int(290*(i/8)**2); d.line((0, y, 1280, y), fill=(190, 50, 90), width=2)
d.polygon([(560,640),(600,560),(680,560),(720,640)], fill=(8,8,12)); d.polygon([(0,430),(180,330),(330,400),(470,430)], fill=(30,14,44)); d.polygon([(820,430),(980,340),(1130,300),(1280,430)], fill=(30,14,44)); d.rectangle((575,610,612,622), fill=(255,40,30)); d.rectangle((668,610,705,622), fill=(255,40,30))
scr = pic('E_beamer', im, .9, 2.2); quad((-1.45,-.02,.75),(1.45,-.02,.75),(1.45,-.02,2.38),(-1.45,-.02,2.38), scr); box(0, 0, 1.565, 3.0, .025, 1.73, blk, .004)
box(0, -.2, .22, 2.6, .38, .4, oak, .006); 
for i in range(4): box(-.97+i*.647, -.395, .22, .62, .015, .36, blk if i % 2 else oak, .003)
ph('gaming_console', -.4, -.2, .42, 0, .9); ph('potted_plant_04', .95, -.2, .42); 
for sx in (-1, 1):
    x = sx*1.62; box(x, -.2, .52, .26, .3, 1.04, blk, .008)
    for z, r in ((.28,.1),(.55,.1),(.8,.045)): cyl(x, -.352, z, r, .012, rub, (90,0,0), 40); lathe([(r*.98,0),(r*.6,-.02),(r*.25,-.028),(0,-.012)], x, -.36, z, grey).rotation_euler = (math.radians(-90),0,0); tube([(x+r*math.cos(a*math.pi/12), -.36, z+r*math.sin(a*math.pi/12)) for a in range(24)], .005, chrome, True, 2)
item('projektor', 1, 3, 15.9); box(0, 0, 2.46, .34, .28, .12, white, .02); cyl(.09, .15, 2.46, .035, .04, screen, (90,0,0)); cyl(0, 0, 2.55, .015, .12, blk)
item('pflanze1', 1, 5.6, 19.4); ph('potted_plant_01', 0, 0, s=1.15)
# Arbeitsplaetze
def chair(x, y, r):
    e0 = PAR; 
    a = math.radians(r); f = lambda u, v: (x+u*math.cos(a)-v*math.sin(a), y+u*math.sin(a)+v*math.cos(a))
    for i in range(5):
        t = 2*math.pi*i/5; c, s_ = math.cos(t), math.sin(t); tube([(x, y, .1), (x+.3*c, y+.3*s_, .075)], .018, blk); cyl(x+.3*c, y+.3*s_, .035, .032, .04, rub, (90,0,math.degrees(t)))
    cyl(x, y, .27, .025, .34, chrome); px, py = f(0, 0); box(px, py, .47, .5, .48, .075, wool, .035, (0,0,r), 4)
    px, py = f(0, .25); box(px, py, .84, .45, .06, .58, dark, .028, (-9,0,r), 4); px, py = f(0, .24); box(px, py, .56, .06, .03, .2, blk, .005, (0,0,r))
    for s_ in (-1, 1): px, py = f(s_*.28, .02); box(px, py, .69, .07, .26, .03, rub, .012, (0,0,r)); box(px, py, .57, .025, .05, .22, blk, .004, (0,0,r))
def uiimg(k):
    im = Image.new('RGB', (960, 540), [(22,24,30),(238,236,230),(18,30,34)][k % 3]); d = ImageDraw.Draw(im); rr = random.Random(k)
    if k % 3 == 0:
        for i in range(26): x = 40+rr.choice((0,24,48)); w_ = rr.randint(60, 420); d.rectangle((x, 24+i*19, x+w_, 32+i*19), fill=rr.choice([(120,170,220),(220,150,90),(150,200,140),(170,170,180)]))
        d.rectangle((640,0,960,540), fill=(30,33,42))
    elif k % 3 == 1:
        d.rectangle((0,0,960,46), fill=(196,70,40)); d.text((20,8), 'WERK 3', font=font(26), fill='white')
        for i in range(8): x, y = 30+(i%4)*230, 80+(i//4)*225; d.rectangle((x,y,x+205,y+200), fill=(250,250,248)); d.polygon([(x+50,y+50),(x+80,y+34),(x+125,y+34),(x+155,y+50),(x+140,y+80),(x+130,y+74),(x+130,y+140),(x+75,y+140),(x+75,y+74),(x+65,y+80)], fill=rr.choice([(30,30,34),(160,50,34),(40,80,70),(205,190,160)]))
    else:
        for i in range(12): d.line((480,300,int(480+520*math.cos(i*.53)),int(300+300*math.sin(i*.53))), fill=(40,70,74))
        for i in range(7): r = 200-i*26; d.ellipse((480-r,300-r//2-i*24,480+r,300+r//2-i*24), outline=(255,140,60), width=4)
    return im
def monitor(x, y, z, w, k, r=0):
    h = w*.5625; m = pic('E_scr%d' % (k % 3), uiimg(k), .3, 1.1); a = math.radians(r); c, s_ = math.cos(a), math.sin(a)
    box(x, y, z+.16+h/2, w+.02, .03, h+.02, dark, .008, (0,0,r)); P = lambda u, v: (x+u*c+.0165*s_, y+u*s_-.0165*c, z+.16+v); quad(P(-w/2,0), P(w/2,0), P(w/2,h), P(-w/2,h), m)
    box(x-.03*s_, y+.03*c, z+.13, .05, .03, .26, dark, .005); box(x-.03*s_, y+.03*c, z+.008, .24, .18, .014, dark, .006)
def desk(i, ph_, x, y, r, k, dual=False):
    item(i, ph_, x, y, MZ, r); table(1.6, .75, .74, oak, .035, .045)
    if dual: monitor(-.36, .15, .74, .62, k, 10); monitor(.32, .15, .74, .62, k+1, -10)
    else: monitor(0, .16, .74, .8, k)
    box(0, -.17, .75, .42, .13, .018, dark, .006); 
    for a in range(4): box(0, -.215+a*.03, .762, .4, .022, .006, grey, .002)
    box(.32, -.17, .752, .06, .1, .025, dark, .01); box(0, -.17, .7415, .85, .32, .003, rub, 0); box(-.62, .05, .2, .2, .42, .42, dark, .01) if 0 else box(.62, .05, .27, .21, .44, .46, dark, .012)
    box(.62, -.172, .27, .19, .002, .42, glass, 0); cyl(-.62, -.1, .79, .04, .095, white); chair(0, -.62, 175+k*13)
desk('desk1', 1, 7.7, 19.45, 0, 0, True); desk('desk2', 1, 9.6, 19.45, 0, 1); 
item('pflanze2', 1, 11.4, 14.6, MZ); ph('potted_plant_02', 0, 0)
item('werkbank', 1, .6, 11.4, 0, 90); table(3, .75, .9, oak, .07, .09, .22); ph('bench_vice_01', -1.2, -.24, .9, 0, 1.0)
box(0, .345, 1.62, 3, .02, 1.1, ply, .002, off=(0,0,0))
ph('Drill_01', .2, .1, .9, 25, 1.0); ph('hand_plane_no4', -.45, .1, .9, 0)
for k in range(5): box(-1.12+k*.56, 0, .39, .5, .56, .28, [oak, dark][k%2], .012); box(-1.12+k*.56, -.285, .44, .14, .012, .03, steel, .004); box(-1.12+k*.56, -.284, .35, .2, .004, .06, paper, 0)
def hangt(n, x, z, s=1, rz=0, h=None):
    ob = ph(n, 0, 0, 0, 0, s); me, dd = load(n); # laengste Achse senkrecht
    ax = max(range(3), key=lambda i: dd[i]); th = min(range(3), key=lambda i: dd[i])
    R = Matrix.Identity(3)
    src = [Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))]; long_, thin = src[ax], src[th]; oth = thin.cross(long_)
    A = Matrix((oth, thin, long_)); ob.matrix_basis = Matrix.Translation((x, .31, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Y') @ A.to_4x4() @ Matrix.Scale(s, 4) @ Matrix.Translation((0, 0, -dd[2]/2))
for n, x, z, s, r in (('handsaw_wood',-1.3,1.6,1,0),('handsaw_wood',-1.1,1.6,.85,0),('cross_pein_hammer',-.88,1.62,1,0),('cross_pein_hammer',-.74,1.62,.8,0),('pliers',-.56,1.6,1.1,0),('pliers',-.42,1.6,1,0),('combination_wrench',-.26,1.64,1,0),('combination_wrench',-.17,1.62,.85,0),('combination_wrench',-.08,1.6,.72,0),('combination_wrench',.01,1.58,.6,0),('ratchet_wrench',.15,1.62,1.1,0),('screwdrivers_02',.32,1.6,.9,0)): hangt(n, x, z, s, r)
for z in (1.4, 1.75): box(.96, .27, z, .98, .15, .02, oak, .003)
for i in range(7): cyl(.56+i*.133, .27, 1.815, .045, .1, glass); cyl(.56+i*.133, .27, 1.872, .047, .016, dark); cyl(.56+i*.133, .27, 1.79, .038, .05, [steel, oak, steel, dark, oak, steel, dark][i])
for i in range(4): box(.6+i*.24, .265, 1.47, .21, .14, .115, dark, .008); box(.6+i*.24, .193, 1.475, .1, .003, .04, paper, 0)
item('holz', 1, .55, 13.4, 0, 90)
box(-.18, .06, .05, 1.2, .28, .1, blk, .006); box(-.18, .185, 1.15, 1.2, .02, 2.2, ply, .002)
for x_ in (-.77, -.3, .02, .41): box(x_, .06, 1.0, .03, .26, 1.9, blk, .004)
for z_ in (.95, 1.9): box(-.18, -.065, z_, 1.2, .02, .03, blk, .003)
for i in range(5): box(-.55, .15-i*.04, 1.06, .4, .025, 1.9, [ply, oak, card][i%3], .001)
for i in range(4): box(-.14, .15-i*.045, .93, .27, .03, 1.65, [oak, ply][i%2], .001)
for i in range(6): box(.075+i*.058, .11, 1.0+.02*(i%2), .04, .05, 1.8, oak, .002); box(.075+i*.058, .03, .8, .04, .05, 1.4, ply, .002)


# --- Phase 2: nach 6 Monaten ---
item('saege', 2, 3.2, 10.9, 0, 0); box(0, 0, .45, .62, .6, .78, blue, .02); box(0, 0, .87, 1.0, .72, .04, alu, .006); box(.75, 0, .86, .5, .68, .03, alu, .004); box(-.0, 0, .892, .008, .32, .004, dark, 0); cyl(0, 0, .88, .13, .003, chrome, (0,90,0), 48, bev=0); box(0, .06, 1.06, .02, .3, .1, mat('guard', (.9,.6,.1), .1, alpha=.5), .008); box(.3, 0, .93, .05, .8, .08, alu, .004)
tube([(-.55,-.4,.83),(1.05,-.4,.83)], .018, steel); box(0, -.32, .6, .16, .03, .1, dark, .006); cyl(-.03, -.34, .6, .02, .02, red, (90,0,0)); cyl(.04, -.34, .6, .016, .02, green, (90,0,0)); cyl(-.4, .0, .55, .08, .03, dark, (0,90,0)); cyl(0, .42, .35, .06, .25, grey, (90,0,0)); box(.35, -.1, .92, .12, .5, .035, oak, .002) if 0 else None
item('bohrer', 2, .55, 9.1, 0, 90); ph('drill_press_01', 0, 0, .45, 0); box(0, 0, .22, .5, .6, .44, blk, .01)
def pr(i, x, y): 
    item(i, 2, x, y, 0, -90); zs = shelf(1.5, .55, 1.95, 4); printer(-.36, zs[1], white); printer(.36, zs[1], green); printer(-.36, zs[2]+.0, red, False); spools(-.62, zs[3], 16); [cartons(3, 1.3, .4, zs[0], 9)]
pr('druckfarm', 11.5, 6.75) 
item('detailing', 2, .6, 2.1, 0, 90); [box(0, 0, z_, .84, .52, .03, oak, .005) for z_ in (.16, .5, .82)]; [box(sx*.4, sy*.24, .48, .035, .035, .76, blk, .004) for sx in (-1,1) for sy in (-1,1)]; [cyl(sx*.38, sy*.22, .055, .05, .035, rub, (0,90,0), 32) for sx in (-1,1) for sy in (-1,1)]; ph('spray_paint_bottles', -.2, 0, .83, 0, 1.0); ph('lubricant_spray', .1, 0, .83, 20, 1.2)
for i in range(4): box(.25, -.05, .84+i*.025, .22, .2, .022, [orange, mat('mf_blue',(.05,.2,.5),.98), yellow, mat('mf_blue')][i], .008)
item('shirtstange', 2, 8.2, 12.9, 0, 0)
for sx in (-1, 1): tube([(sx*.7,0,.05),(sx*.7,0,1.6)], .016, blk); tube([(sx*.7,-.25,.05),(sx*.7,.25,.05)], .016, blk)
tube([(-.7,0,1.6),(.7,0,1.6)], .016, blk)
for i in range(11):
    x = -.58+i*.115; c = mat('sh_%d'%(hash(SC[i%6])%999), SC[i%6], .95); th = .016
    P = [(-.24,1.28),(-.21,1.4),(-.07,1.47),(.07,1.47),(.21,1.4),(.24,1.28),(.17,1.24),(.19,.78),(-.19,.78),(-.17,1.24)]; n = len(P)
    V = [(x+s*th+math.sin(p[0]*22+i)*.012*(1.5-p[1]), p[0], p[1]) for s in (-1, 1) for p in P]; F = [tuple(range(n))[::-1], tuple(range(n, 2*n))]+[(k, (k+1)%n, n+(k+1)%n, n+k) for k in range(n)]
    finish(mesh('shirt', V, F, c), .01, 2); tube([(x,0,1.47),(x,0,1.56),(x,.02,1.62),(x,-.02,1.6)], .003, steel, sm=True)
for k in range(3):
    for j in range(2):
        z_ = .02+j*.33; box(-.47+k*.47, 0, z_+.15, .45, .4, .3, [oak, linen, card][(k+j)%3], .012); box(-.47+k*.47, -.205, z_+.2, .12, .012, .03, dark, .004); box(-.47+k*.47, 0, z_+.305, .46, .41, .02, ply, .003)
box(0, 0, 1.66, 1.5, .42, .03, oak, .004)
for k, m_ in enumerate((linen, card, oak)): box(-.48+k*.48, 0, 1.79, .44, .36, .22, m_, .012)
item('zuschnitt', 2, 8.6, 10.6, 0, 90); table(2, 1, .9, ply, .04, .07, .3); box(-.3, 0, .902, 1.1, .75, .004, green, 0); box(.6, .1, .93, .5, .4, .06, denim, .025, (0,0,12)); shirtstack(-.6, .15, .905, SC[:3]); ph('stationery_supplies', .1, -.3, .905, 0, 1.0); [cartons(3, 1.6, .7, .315, 21)]
ph('metal_stool_02', 0, -.8) ; ph('wooden_stool_01', .7, -.75)
desk('desk3', 2, 11.35, 17.3, -90, 2, True)
item('lager2', 2, .5, 4.6, 0, 90); zs = shelf(1.6, .6, 2.2, 4)
for k in range(3): ph('rusted_wheel_rim_01', -.52+k*.5, 0, zs[1]+.02, 0, 1.1); ph('old_tyre', -.5+k*.18, 0, zs[2], 0, .95) if k < 0 else None
for k in range(6): ph('old_tyre', -.62+k*.2, 0, zs[2]+.0, 90, .95)
ph('plastic_crate_02', -.5, 0, zs[0]); ph('plastic_crate_02', .1, 0, zs[0]); ph('metal_jerrycan', .6, 0, zs[0]); ph('plastic_crate_03', -.4, 0, zs[3]); ph('cardboard_box_01', .3, 0, zs[3], 90)
# --- Phase 3: Vollausbau ---
item('schweissen', 3, 1.0, 8.0-.05, 0, 180) if 0 else item('schweissen', 3, 1.45, 7.45, 0, 0)
table(1.2, .7, .86, steel, .02, .07, m=blk); ph('portable_welding_cart', 1.0, .1, 0, 0, .8); box(-.3, 0, .2, .3, .5, .38, red, .02); tube([(-.3,-.2,.4),(-.1,-.45,.6),(.1,-.3,.88),(.25,0,.89)], .014, rub, sm=True); box(-.3, .1, .95, .2, .25, .18, dark, .05); box(-.3, -.027, .96, .13, .004, .08, green, .002)
for i in range(3): box(.3, .1*i-.1, .88, .4, .03, .03, steel, .002, (0,0,i*17))
for i in range(7): box(-.95+i*.33, .75, 1.05, .34, .006, 1.75, weldc, 0, (0,0,(-1)**i*6))
tube([(-1.15,.75,0),(-1.15,.75,1.98),(1.25,.75,1.98),(1.25,.75,0)], .02, blk)
item('kueche', 3, 8.2, 19.55, 0, 0)
for i in range(4): box(-1.05+i*.7, .05, .47, .69, .56, .8, blk, .004); box(-1.05+i*.7, -.24, .47, .67, .02, .76, oak, .004, off=(i,0,0)); box(-1.05+i*.7, -.262, .82, .3, .012, .012, blk, .002)
box(0, .03, .9, 2.86, .62, .04, plaster, .004); box(.5, .0, .915, .5, .4, .015, steel, .004); tube([(.5,.2,.92),(.5,.2,1.25),(.5,.02,1.27),(.5,0,1.18)], .012, blk, sm=True); ph('vintage_electric_kettle', -.2, .1, .92, 20, .8); ph('vintage_microwave', -.95, .1, .92, 0, .55)
box(0, .28, 1.55, 2.6, .22, .035, oak, .004); 
for i in range(9): cyl(-1.1+i*.16, .27, 1.62, .038, .1, [white, orange, green, white, blue][i%5], bev=.008)
item('dusche', 3, 11.05, 19.1, 0, 0)
box(-.88, 0, 1.25, .08, 1.75, 2.5, ply, .003, off=(0,0,0)); box(.0, -.86, 1.25, .1, .06, 2.5, ply, .003); box(-.45, -.86, 1.05, .78, .04, 2.05, blk, .005); cyl(-.75, -.89, 1.05, .012, .14, steel); box(.45, -.86, 1.25, .8, .06, 2.5, ply, .003); box(0, 0, 2.52, 1.84, 1.78, .05, ply, .003); box(.45, .4, .05, .85, .85, .1, white, .02); box(-.4, .5, .2, .38, .55, .4, white, .06)
item('bett', 3, 2.2, 18.7, MZ, 0); box(0, 0, .09, 2.3, 2.3, .02, oak, .004); 
for i in range(3): box(-.9+i*.9, 0, .04, .1, 2.1, .08, oak, .004)
box(0, .1, .19, 1.6, 2.0, .16, linen, .05, seg=4); box(0, -.25, .285, 1.7, 1.3, .06, mat('blanket', (.2,.24,.2), .98), .028, (0,0,1), 4); box(-.4, .85, .32, .6, .38, .12, paper if 0 else mat('cotton', (.75,.72,.66), .95), .055, (8,0,3), 5); box(.4, .85, .32, .6, .38, .12, mat('cotton'), .055, (8,0,-4), 5); ph('industrial_pipe_lamp', 1.0, .85, .1, -30)
item('regal_oben', 2, 5.95, 19.6, MZ, 0)
for sx in (-1, 0, 1):
    for sy in (-1, 1): box(sx*.98, sy*.19, .95, .035, .035, 1.9, blk, .004)
for z_ in (.12, .62, 1.12, 1.62): box(0, 0, z_, 2.0, .42, .03, oak, .004)
for k in range(8):
    x_ = -.735+(k%4)*.49; z_ = .135+(k//4)*.5; box(x_, 0, z_+.15, .42, .36, .3, [linen, dark, oak, linen][(k+k//4)%4], .012); box(x_, -.186, z_+.18, .12, .008, .035, steel, .003)
rb = random.Random(4); x_ = -.92
while x_ < -.1: w_ = rb.uniform(.025, .05); h_ = rb.uniform(.22, .31); box(x_, .02, 1.135+h_/2, w_-.003, .2, h_, rb.choice([dark, red, blue, linen, green, card]), .002); x_ += w_
ph('potted_plant_04', .7, 0, 1.135, 0, 1.1); lathe([(.0,.0),(.07,.0),(.1,.09),(.05,.2),(.055,.24)], .3, 0, 1.135, linen)
item('leseecke', 2, .95, 15.3, MZ, 125); ph('mid_century_lounge_chair', 0, 0, s=.9); ph('industrial_coffee_table', .85, .1, 0, 0, .55)
item('pflanze3', 2, .6, 16.6, MZ); ph('potted_plant_01', 0, 0, s=1.1)
item('matten', 3, 4.4, 19.3, MZ, 0)
for i in range(3): cyl(0, 0, .11+i*.2, .1, .62, [green, mat('mat_sand', (.5,.4,.26), .95), wool][i], (0,90,0), 32)
desk('desk4', 3, 7.5, 15.0, 180, 1)
item('kaffee', 3, 6.7, 17.0, 0, 90) if 0 else None
# --- Aussen ---
PAR = None; CUR = YARD
mesh('yard', [(-14,-22,-.02),(26,-22,-.02),(26,-.2,-.02),(-14,-.2,-.02)], [(0,1,2,3)], asph)
grass = mat('grass', (.07,.10,.035), .95); mesh('land', [(-90,-110,-.05),(110,-110,-.05),(110,90,-.05),(-90,90,-.05)], [(0,1,2,3)], grass)
box(6, -27, 3, 34, 8, 6, hull, 0, off=(0,0,0)); box(-24, 0, 2.6, 12, 30, 5.2, hull, 0, off=(0,0,0))
for x in (-6, 0, 6, 12): box(x, -22.96, 1.9, 3.6, .1, 3.8, shutter, 0, off=(0,0,0))
CUR = OUTC
# Rollwaende: Gestell bleibt stehen, Tuch und Beschwerung fahren hoch
rolltuch = mat('rolltuch', (.5,.43,.34), .95); rollbar = mat('rollbar', (.03,.03,.035), .5, .6)
def rollwand(w, H=2.1):
    for x in (-w/2, 0, w/2): box(x, 0, H/2, .05, .05, H, blk, .004); box(x, 0, .008, .16, .14, .016, blk, .003)
    box(0, 0, H-.06, w, .13, .12, blk, .012)
    for s in (-1, 1):
        n = 48; ww = w/2-.07; x0 = s*w/4-ww/2; vs = []; fs = []
        for i in range(n+1):
            for z in (.045, H-.13): vs.append((x0+ww*i/n, .012*math.sin(i*.9)*math.cos(i*.23), z))
        for i in range(n): a = i*2; fs += [(a, a+2, a+3, a+1)]
        o = mesh('tuch', vs, fs, rolltuch); o.data.shade_smooth(); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .006
        box(s*w/4, 0, .03, ww, .035, .04, rollbar, .006)
item('roll1', 3, 4.95, 17, MZ, 90); rollwand(5.5)
item('roll2', 3, 2.52, 14.3, MZ, 0); rollwand(4.7)
# Hebekissen-Rahmen (Quick-Jack): unter dem Auto aufgestellt und an der Wand geparkt
jackrot = mat('jackrot', (.5,.05,.03), .35)
def jackrahmen(cx, cy, cz, H, wand=False):
    if wand:
        for z in (0, .3):
            box(cx, cy, cz+z, 1.78, .07, .24, blk, .008); box(cx, cy-.05, cz+z, 1.7, .05, .2, jackrot, .008)
            for u in (-.7, 0, .7): box(cx+u, cy-.08, cz+z, .16, .02, .14, rub, .004)
        for u in (-.6, .6): box(cx+u, cy+.04, cz+.12, .05, .06, .75, steel, .004); box(cx+u, cy-.06, cz-.14, .05, .2, .03, steel, .004)
        return
    for sx in (-1, 1):
        x = cx+sx*.62; box(x, cy, .035, .28, 1.78, .06, blk, .008); box(x, cy, H-.035, .26, 1.74, .06, jackrot, .008)
        for u in (-.55, .55): box(x, cy+u*.9, H-.0, .16, .2, .05, rub, .008)
        a = math.degrees(math.atan2(H-.08, .55)); ln = math.hypot(H-.08, .55)
        for u in (-.62, .12):
            for v in (-.1, .1): box(x+v, cy+u+.27, H/2, .035, ln, .06, steel, .004, (a,0,0))
        cyl(x, cy-.05, H*.45, .025, .7, chrome, (90-35,0,0))
item('buehne', 2, 3, 3.6); jackrahmen(0, 0, 0, .52); box(1.35, .4, .17, .3, .4, .3, dark, .02); box(1.35, .4, .36, .2, .2, .06, jackrot, .01); tube([(1.25,.3,.06),(1.0,.2,.02),(.76,.1,.05)], .012, rub, sm=True); tube([(1.25,.45,.06),(.6,.9,.02),(-.4,.8,.02),(-.6,.4,.05)], .012, rub, sm=True)
item('buehnewand', 2, .3, 2.5, 0, 90); jackrahmen(0, 0, .9, 0, True); box(0, .02, .45, .5, .28, .03, oak, .003); box(0, .0, .6, .4, .24, .26, dark, .02); box(0, 0, .75, .2, .16, .04, jackrot, .01); tube([(.1,-.05,.62),(.3,-.1,.5),(.42,-.03,.75),(.3,0,.86)], .012, rub, sm=True)
# Wand-Gym: Rack klappt an die Wand
item('gym', 2, .6, 7.2, 0, 90)
box(0, -.33, .01, 2.4, 1.55, .02, rubber, 0); mirr = mat('spiegel', (.8,.82,.84), .03, 1)
box(0, .43, 1.15, 1.0, .02, 1.9, blk, .004); box(0, .415, 1.15, .95, .008, 1.85, mirr, 0)
for sx in (-1, 1):
    box(sx*.62, .42, 1.15, .08, .04, 2.2, blk, .004); box(sx*.62, -.55, 1.1, .07, .07, 2.2, blk, .004)
    for z in (2.1, .3): box(sx*.62, -.07, z, .05, .92, .06, blk, .004)
    box(sx*.62, -.62, 1.02, .05, .12, .05, steel, .004)
    for z, rr, m_ in ((.62,.225,red),(1.18,.225,blue),(1.62,.16,rub)): cyl(sx*.97, .4, z, .02, .16, steel, (90,0,0)); cyl(sx*.97, .37, z, rr, .07, m_, (90,0,0), 48, bev=.012)
    for k, (rr, t) in enumerate(((.225,.05),(.16,.03))): cyl(sx*(.8+k*.05), -.64, 1.08, rr, t, [red, rub][k], (0,90,0), 48, bev=.01)
cyl(0, -.55, 2.17, .017, 1.24, chrome, (0,90,0)); cyl(0, -.64, 1.08, .014, 2.1, chrome, (0,90,0))
def bank(x, y, r=0):
    c, s_ = math.cos(math.radians(r)), math.sin(math.radians(r)); P_ = lambda a, b: (x+a*c-b*s_, y+a*s_+b*c)
    box(*P_(0,0), .42, .28, 1.2, .08, leather, .03, (0,0,r), 4); box(*P_(0,0), .34, .06, 1.1, .05, blk, .003, (0,0,r))
    for b in (-.45, .45): box(*P_(0,b), .17, .06, .06, .3, blk, .004, (0,0,r)); box(*P_(0,b), .03, .45, .06, .05, blk, .004, (0,0,r))
item('gymmatte', 2, 3, 3.6)
for i in range(3):
    for k in range(4): box(-1+i, -1.5+k, .012, .994, .994, .024, rubber, .003)
bank(-.2, .3, 0)
for i, (w_, m_) in enumerate(((.12, rub), (.105, red), (.09, blue))): lathe([(0,.03),(w_,.07),(w_*1.05,.13),(w_*.8,.2),(w_*.35,.235),(0,.235)], 1.15, -1.5+i*.4, .02, m_); tube([(1.15+math.cos(a*math.pi/8)*w_*.75, -1.5+i*.4, .24+math.sin(a*math.pi/8)*w_*.95) for a in range(9)], .013, chrome)
for sx in (-1, 1):
    for u in (-.09, .09): cyl(-.2+sx*.55+u, .3, .09, .07, .08, rub, (0,90,0), 8)
    cyl(-.2+sx*.55, .3, .09, .015, .14, chrome, (0,90,0))
cyl(1.15, 1.45, .1, .068, .45, rub, (90,0,0), 40)
for k in range(9): cyl(1.15, 1.45+(k-4)*.05, .1, .075, .036, dark, (90,0,0), 40, bev=.006)
cyl(1.15, 1.45, .1, .03, .454, blk, (90,0,0), 24); cyl(.75, 1.62, .067, .042, .1, rub, (90,0,20), 32, bev=.012)
for k, (m_, bx, by, ra, rb_) in enumerate(((red,-1.15,1.45,.2,.11),(blue,-1.08,1.05,.18,.1),(green,-1.2,.68,.17,.09),(dark,-.72,1.55,.15,.09))):
    n = 40; vs = []
    for q in range(n):
        a = q/n*2*math.pi; c_ = 1+.09*math.sin(3*a+k)
        for rr_, z_ in ((1,.026),(1,.066),(.965,.066),(.965,.026)): vs.append((bx+math.cos(a)*ra*c_*rr_, by+math.sin(a)*rb_*c_*rr_, z_))
    mesh('band', vs, [(q*4+e, ((q+1)%n)*4+e, ((q+1)%n)*4+(e+1)%4, q*4+(e+1)%4) for q in range(n) for e in range(4)], m_, smooth=True)
lathe([(max(.0001,.17*math.sin(a*math.pi/12)), .17-.17*math.cos(a*math.pi/12)) for a in range(13)], .9, .5, .024, leather)
# Absaugung: Zyklon mit Tonne statt Schlauchgewirr
verz = mat('verzinkt', (.62,.64,.66), .34, .85); schieb = mat('schieber', (.75,.14,.06), .4)
def spiro(a, b, r_=.075):
    a, b = Vector(a), Vector(b); d = b-a; n = max(1, int(d.length/.16)); tube([tuple(a), tuple(b)], r_, verz, res=6); q = d.to_track_quat('Z', 'Y').to_euler(); q = [math.degrees(v) for v in q]
    for i in range(n+1): c = a+d*(i/n); cyl(c.x, c.y, c.z, r_*1.06, .012, verz, q, 32, bev=.002)
def bogen(a, b, c, r_=.075): tube([a, b, c], r_*1.02, verz, sm=True, res=6)
item('absaugung', 2, 2, 8.75); box(0, 0, .05, .8, .62, .04, blk, .006)
for sx in (-1, 1):
    for sy in (-1, 1): box(sx*.37, sy*.28, .95, .035, .035, 1.8, blk, .003); cyl(sx*.37, sy*.28, .015, .025, .03, rub)
for z in (.75, 1.83):
    for sy in (-1, 1): box(0, sy*.28, z, .74, .03, .035, blk, .003)
cyl(0, 0, .36, .24, .56, blue, n=40); cyl(0, 0, .65, .25, .03, steel, n=40); cyl(0, 0, .2, .245, .015, steel, n=40); cyl(0, 0, .5, .245, .015, steel, n=40)
lathe([(.07,.66),(.08,.75),(.23,1.35),(.23,1.72),(0,1.72)], 0, 0, 0, verz, 40); cyl(0, 0, 1.9, .15, .34, dark, n=32); cyl(0, 0, 2.08, .16, .03, steel, n=32); cyl(-.27, .12, 1.25, .11, .9, linen, n=32); box(.3, -.29, 1.3, .16, .06, .22, dark, .01); cyl(.27, -.325, 1.34, .02, .02, green, (90,0,0)); cyl(.33, -.325, 1.34, .02, .02, red, (90,0,0)); spiro((.18,.12,1.6),(.18,.12,2.15))
item('rohre', 2, 11.7, 8, 0, -90)
Z_ = 2.78; spiro((.18,.1,2.1),(.18,.1,Z_-.12)); bogen((.18,.1,Z_-.14),(.18,.1,Z_),(.32,.1,Z_)); spiro((.3,.1,Z_),(2.75,.1,Z_)); spiro((.3,.1,Z_),(-1.0,.1,Z_))
for x_, z_ in ((2.75, 1.45), (-1.0, 1.6)):
    q = 1 if x_ > 0 else -1; bogen((x_,.1,Z_),(x_+q*.14,.1,Z_),(x_+q*.14,.1,Z_-.14)); spiro((x_+q*.14,.1,Z_-.12),(x_+q*.14,.1,z_), .055); box(x_+q*.14, .1, z_+.25, .15, .1, .05, schieb, .004); box(x_+q*.14, .02, z_-.04, .24, .2, .1, blk, .01)
spiro((.9,.1,Z_),(.9,-2.6,Z_)); bogen((.9,-2.58,Z_),(.9,-2.74,Z_),(.9,-2.74,Z_-.16)); spiro((.9,-2.74,Z_-.14),(.9,-2.74,1.75)); box(.9, -2.74, 1.95, .19, .13, .05, schieb, .004); lathe([(.075,1.75),(.08,1.7),(.16,1.42),(.165,1.42),(.085,1.71)], .9, -2.74, 0, blk, 32)
for y_ in (-.9, -2.3): cyl(.9, y_, 3.65, .005, 1.62, steel, bev=0); cyl(.9, y_, Z_, .083, .03, blk, (90,0,0), 32)
for x_ in (-.7, .5, 1.6, 2.6): box(x_, .19, Z_, .04, .16, .04, blk, .003); cyl(x_, .1, Z_, .083, .03, blk, (0,90,0), 32)
# Versandraum: guenstige Metallschraenke als Waende
def schrank(n, offen):
    for i in range(n):
        x_ = (i-(n-1)/2)*.8; m_ = [mat('spind1', (.16,.2,.19), .45, .3), mat('spind2', (.5,.5,.48), .45, .3)][i % 2]
        box(x_, .2, .98, .79, .02, 1.9, m_, .002)
        for sx in (-1, 1): box(x_+sx*.385, 0, .98, .02, .42, 1.9, m_, .002)
        for z in (.04, 1.92): box(x_, 0, z, .79, .42, .03, m_, .003)
        if i in offen:
            for z in (.45, .85, 1.25, 1.6): box(x_, 0, z, .76, .4, .02, m_, .001)
            PO = [cartons(2, .7, .32, z, i*7+k) for k, z in enumerate((.06, .46, .86, 1.26))]
        else:
            for sx in (-1, 1): box(x_+sx*.196, -.205, .98, .385, .018, 1.84, m_, .004); box(x_+sx*.03, -.222, 1.0, .015, .02, .14, chrome, .003); [box(x_+sx*.2, -.216, 1.7+k*.035, .2, .004, .01, dark, 0) for k in range(4)]
            box(x_-.2, -.216, 1.5, .16, .003, .07, paper, 0)
# Werktische: rollbar, zum Arbeiten und Handwerken
def werktisch(i, x, y, r, k):
    item(i, 1, x, y, 0, r); box(0, 0, .87, 1.8, .8, .05, oak, .006); box(0, 0, .25, 1.6, .62, .025, ply, .003)
    for sx in (-1, 1):
        for sy in (-1, 1): box(sx*.8, sy*.32, .47, .06, .06, .76, blk, .004); cyl(sx*.8, sy*.32, .045, .045, .035, rub, (0,90,0))
        box(sx*.8, 0, .8, .05, .6, .05, blk, .003)
    ph('metal_stool_02', -.4, -.62); ph('metal_stool_02', .42, -.6)
    ph('plastic_crate_01', -.5, 0, .265, 90); ph('metal_tool_chest', .4, 0, .265, 0, .9)
    if k: box(-.1, -.02, .898, .9, .6, .006, green, .001); ph('Drill_01', .6, .05, .895, 30, 1.0); box(-.2, .05, .91, .3, .22, .02, ply, .002, (0,0,12))
    else: ph('bench_vice_01', .72, -.2, .895, 0, .8); ph('hand_plane_no4', -.5, .05, .895, 20); box(0, .1, .905, .7, .12, .02, oak, .002, (0,0,-6)); ph('desk_lamp_arm_01', -.75, .25, .895, 30, .8)
werktisch('multi1', 9.4, 11.4, 0, 0); werktisch('multi2', 9.4, 12.2, 180, 1)
# Gruener Teppich
random.seed(5); im = Image.new('RGB', (600, 425)); d = ImageDraw.Draw(im)
for y_ in range(425):
    for x_ in range(0, 600, 2): v = random.uniform(.8, 1.15); d.line((x_, y_, x_+1, y_), fill=(int(38*v), int(74*v), int(52*v)))
for m_, c_ in ((22, (196,184,150)), (34, (24,48,34))): d.rectangle((m_, m_, 600-m_, 425-m_), outline=c_, width=5)
item('teppich2', 2, 1.9, 15.6, MZ); gr = pic('ruggruen', im, .98); quad((-1.2,-.85,.012),(1.2,-.85,.012),(1.2,.85,.012),(-1.2,.85,.012), gr); box(0, 0, .005, 2.4, 1.7, .01, wool, 0)
# Verdunkelung vor allen fuenf Fenstern der Ebene; absolute Lage
blend = mat('blendtuch', (.055,.055,.06), .95)
item('dunkel', 2, 0, 0, MZ)
for a_, b_ in ((1.05, 3.75), (4.65, 7.35), (8.25, 10.95)): box((a_+b_)/2, 19.86, 2.1, b_-a_+.04, .1, .1, blk, .01); box((a_+b_)/2, 19.9, 1.33, b_-a_, .008, 1.48, blend, 0)
for x_ in (.14, 11.86): box(x_, 17.5, 2.1, .1, 4.04, .1, blk, .01); box(.1 if x_ < 1 else 11.9, 17.5, 1.33, .008, 4.0, 1.48, blend, 0)
# Film-Setup
desk('film', 1, 8.15, 19.35, 0, 0); box(0, .4, 1.2, 1.5, .05, .95, mat('filz', (.12,.13,.14), .98), .01)
for i in range(-3, 4): box(i*.21, .37, 1.2, .17, .03, .88, mat('filz2', (.17,.2,.18), .98), .01)
cyl(-.68, .3, 1.15, .014, .85, blk); tube([(-.68,.3,1.55),(-.5,.1,1.62),(-.05,-.2,1.62)], .012, blk); box(-.05, -.22, 1.57, .13, .09, .09, dark, .01); cyl(-.05, -.22, 1.5, .034, .07, dark)
cyl(.72, .28, 1.2, .012, .95, blk); box(.72, .18, 1.66, .34, .04, .34, dark, .01, (-25,0,-20)); box(.713, .155, 1.65, .3, .01, .3, paper, 0, (-25,0,-20)); tube([(.5,.3,.76),(.5,.2,1.1),(.28,-.02,1.05)], .009, blk, sm=True); cyl(.26, -.04, 1.03, .026, .13, dark, (70,0,40))
# Whiteboard, vier Wandbilder, Greenscreen, Kleinteile an der Wand
HAND = os.environ.get('HAND', '')
def hf(n): return ImageFont.truetype(HAND, n) if HAND else ImageFont.load_default(n)
random.seed(9); im = Image.new('RGB', (2048, 1086), (244,245,244)); d = ImageDraw.Draw(im); T1, T2, T3 = (34,36,40), (178,50,34), (28,84,120)
for i in range(60): x_, y_ = random.randint(0, 2000), random.randint(0, 1050); d.line((x_, y_, x_+random.randint(60, 260), y_+random.randint(-30, 30)), fill=(238,240,240), width=random.randint(6, 22))
def tx(x_, y_, t, n, c=T1): d.text((x_, y_), t, font=hf(n), fill=c)
tx(60, 30, 'WERK 3: Diese Woche', 104, T2); d.line((60, 150, 900, 143), fill=T2, width=7)
for k, (t, NN) in enumerate((('Offen', ['20 Shirts drucken', 'Fotos Regal', 'Miete Februar']), ('In Arbeit', ['Tisch schleifen', 'Drucker 2 warten']), ('Fertig', ['12 Pakete raus', 'Filament bestellt', 'Hof gefegt']))):
    x_ = 60+k*420; tx(x_+20, 180, t, 74, T3); d.line((x_, 268, x_+370, 264), fill=T1, width=5)
    if k: d.line((x_-28, 190, x_-24, 1010), fill=T1, width=5)
    for j, n_ in enumerate(NN):
        a_ = random.randint(-8, 8); y_ = 300+j*235; d.polygon([(x_+20, y_+a_), (x_+340, y_-a_), (x_+345, y_+195-a_), (x_+15, y_+195+a_)], fill=[(247,190,170),(182,214,200),(186,208,228)][(k+j)%3]); d.ellipse((x_+168, y_-6, x_+192, y_+18), fill=T2)
        for q, w_ in enumerate(n_.split(' ', 1)): tx(x_+45, y_+28+q*70, w_, 62)
d.line((1330, 60, 1326, 1020), fill=T1, width=5); tx(1380, 50, 'Hallenplan', 80, T3)
d.rectangle((1390, 170, 1980, 500), outline=T1, width=6); d.line((1800, 170, 1800, 500), fill=T1, width=4); d.rounded_rectangle((1430, 200, 1580, 270), 22, outline=T2, width=6); tx(1450, 205, 'Auto', 50, T2); tx(1430, 420, 'Holz', 50); tx(1640, 320, 'Platz!', 58, T3); tx(1815, 210, 'Setups', 48); tx(1815, 420, 'Textil', 48)
tx(1380, 540, 'Hallenkasse', 80, T3)
for k, h_ in enumerate((70, 110, 95, 160, 210, 280)): d.rectangle((1400+k*92, 960-h_, 1460+k*92, 960), fill=(T2 if k == 5 else T3))
d.line((1385, 962, 1960, 958), fill=T1, width=6); d.line((1420, 850, 1890, 660), fill=T2, width=6); d.line((1890, 660, 1845, 655), fill=T2, width=6); d.line((1890, 660, 1862, 698), fill=T2, width=6)
import numpy as _np
_a = _np.asarray(im.convert('L')) < 215; _x = _np.where(_a.sum(0) > 2)[0]; _y = _np.where(_a.sum(1) > 2)[0]; _c = im.crop((_x[0]-4, _y[0]-4, _x[-1]+5, _y[-1]+5)); im = Image.new('RGB', im.size, (244,245,244)); _k = min((2048-190)/_c.width, (1086-130)/_c.height); _c = _c.resize((int(_c.width*_k), int(_c.height*_k)), Image.LANCZOS); im.paste(_c, ((2048-_c.width)//2, (1086-_c.height)//2))
item('tafel', 1, .1, 11.83, 0, 90); wb = pic('whiteboard', im, .16); quad((-1.65,-.022,0.880),(1.65,-.022,0.880),(1.65,-.022,2.630),(-1.65,-.022,2.630), wb); box(0, .005, 1.755, 3.32, .04, 1.77, dark, .003)
for z_ in (.87, 2.64): box(0, -.01, z_, 3.38, .06, .035, alu, .005)
for x_ in (-1.67, 1.67): box(x_, -.01, 1.755, .035, .06, 1.8, alu, .005)
box(0, -.07, .845, 2.2, .1, .012, alu, .003); box(-.7, -.075, .875, .15, .05, .045, dark, .008)
for k, m_ in enumerate((red, blue, green, dark)): cyl(-.3+k*.17, -.08, .863, .01, .13, m_, (0,90,0))
# Klappleiter, lehnt zugeklappt an der Wand
item('leiter', 1, .3, 8.95, 0, 90); A_ = 8
for sx in (-1, 1): box(sx*.2, .06, .93, .035, .07, 1.86, oak, .005, (-A_,0,0)); box(sx*.17, .125, .9, .03, .035, 1.78, oak, .004, (-A_,0,0))
for i in range(6): z_ = .26+i*.28; box(0, .06+(z_-.93)*math.tan(math.radians(A_))-.02, z_, .38, .1, .025, oak, .004)
box(0, .19, 1.84, .46, .13, .03, blk, .005, (-A_,0,0))
# Werkzeugwagen: sauber lackiert, Schubladen, Holzplatte
wl = mat('wagenlack', (.33,.035,.02), .28, .1, coat=.6)
item('werkwagen', 1, 8.9, 5.7, 0, 90); box(0, 0, .5, .8, .48, .68, dark, .012); box(0, 0, .865, .86, .54, .04, oak, .008)
for z_, h_ in ((.785,.085),(.69,.085),(.595,.085),(.46,.165),(.275,.185)): box(0, -.245, z_, .74, .02, h_-.01, wl, .006); box(0, -.262, z_+h_*.28, .62, .018, .014, chrome, .004)
for sx in (-1, 1):
    for sy in (-1, 1): cyl(sx*.33, sy*.18, .065, .06, .04, rub, (0,90,0), 32); box(sx*.33, sy*.18, .14, .06, .07, .03, steel, .004)
tube([(.4,-.18,.7),(.5,-.18,.76),(.5,.18,.76),(.4,.18,.7)], .013, chrome, sm=True); box(-.1, .06, .89, .5, .26, .01, rub, .003)
for k in range(5): cyl(-.26+k*.085, .06, .905, .011+k*.002, .17, chrome, (90,0,0))
ph('Drill_01', .27, .05, .888, 25, .9)
# Fotowand: Rolle zwischen zwei Klemmstangen, Stuhl klappbar
gt = mat('fototuch', (.86,.85,.83), .92)
item('fotoecke', 2, 8.25, 19.65, MZ)
for sx in (-1, 1): cyl(sx*.98, .05, 1.14, .016, 2.28, blk); cyl(sx*.98, .05, .012, .05, .024, rub)
box(0, .05, 2.2, 1.98, .12, .12, blk, .014); mesh('green', [(-.92,.03,.05),(.92,.03,.05),(.92,.03,2.15),(-.92,.03,2.15)], [(0,1,2,3)], gt); mesh('green', [(-.92,.045,.05),(-.92,.045,2.15),(.92,.045,2.15),(.92,.045,.05)], [(0,1,2,3)], gt); box(0, .035, .04, 1.86, .03, .035, rollbar, .005)
item('hocker', 2, 8.25, 18.4, MZ)
for sx in (-1, 1): tube([(sx*.2,-.2,.01),(sx*.2,.13,.55),(sx*.2,.24,.86)], .013, blk); tube([(sx*.17,.24,.01),(sx*.17,-.16,.46)], .013, blk)
box(0, -.01, .465, .4, .38, .025, oak, .01); box(0, .235, .78, .42, .022, .17, oak, .01, (-14,0,0)); cyl(0, .16, .16, .009, .34, blk, (0,90,0)); cyl(0, -.12, .15, .009, .4, blk, (0,90,0))
item('hockerwand', 2, 9.42, 19.8, MZ); box(0, .1, .66, .2, .03, .04, steel, .004); box(0, .05, .36, .4, .025, .36, oak, .01); box(0, .035, .62, .42, .022, .13, oak, .01)
for sx in (-1, 1): cyl(sx*.2, .06, .38, .012, .7, blk); cyl(sx*.17, .085, .36, .012, .62, blk)
# Feuerloescher und Dartscheibe haengen an der Wand
schild = Image.new('RGB', (256, 256), (178,22,18)); d = ImageDraw.Draw(schild); d.rounded_rectangle((92,86,150,226), 20, fill='white'); d.rectangle((108,60,134,90), fill='white'); d.line((112,58,176,44), fill='white', width=13); d.line((150,96,186,150), fill='white', width=11)
for i_, x_, y_, r_ in (('loescher1', 8.25, .22, 180), ('loescher2', 11.78, 10.15, -90)):
    item(i_, 1, x_, y_, 0, r_); ph('korean_fire_extinguisher_01', 0, 0, .75, 0); box(0, .13, 1.0, .1, .05, .34, blk, .004); box(0, .1, .74, .16, .16, .015, blk, .003); box(0, .135, 1.72, .24, .01, .24, white, .002); quad((-.115,.128,1.605),(.115,.128,1.605),(.115,.128,1.835),(-.115,.128,1.835), pic('loeschschild', schild, .4))
im = Image.new('RGB', (1024, 448), (14,14,15)); d = ImageDraw.Draw(im)
for x_, t in ((34, '2'), (268, '0'), (536, '4'), (770, '5')):
    d.rounded_rectangle((x_, 34, x_+220, 414), 26, fill=(30,30,32)); g_ = Image.new('L', (400, 400), 0); ImageDraw.Draw(g_).text((200, 200), t, font=font(340), fill=255, anchor='mm'); g_ = g_.crop(g_.getbbox()).resize((158, 286), Image.LANCZOS)
    im.paste((240,226,196), (x_+31, 81), g_); d.rectangle((x_, 221, x_+220, 227), fill=(8,8,9))
item('uhr', 1, 9.3, 13.92, MZ); hol = mat('nussbaum', (.16,.062,.024), .38, coat=.3); box(0, 0, .52, 1.62, .16, .76, hol, .05, seg=5); box(0, -.078, .52, 1.5, .012, .65, chrome, .03); box(0, -.083, .52, 1.47, .012, .62, dark, .025)
quad((-.7,-.0905,.214),(.7,-.0905,.214),(.7,-.0905,.826),(-.7,-.0905,.826), pic('flipuhr', im, .45, .25))
for sx in (-1, 1): box(sx*.55, .1, .98, .05, .06, .12, blk, .006); cyl(sx*.79, -.03, .52, .035, .06, chrome, (0,90,0))
# Drei Gemaelde, zwei eigene
def leinwand(n, w_, h_, bg, malen, seed):
    k = 2; im = Image.new('RGB', (w_*k, h_*k), bg); d = ImageDraw.Draw(im); malen(d, w_*k, h_*k); im = im.resize((w_, h_), Image.LANCZOS); rr = random.Random(seed); st_ = Image.new('L', (w_, h_), 128); ds = ImageDraw.Draw(st_)
    for i in range(w_*h_//160): x_, y_ = rr.randint(-30, w_), rr.randint(0, h_); ds.line((x_, y_, x_+rr.randint(20, 90), y_+rr.randint(-7, 7)), fill=128+rr.randint(-26, 26), width=rr.randint(1, 4))
    from PIL import ImageChops
    return pic(n, ImageChops.overlay(im, Image.merge('RGB', (st_,)*3)), .75)
def berge(d, w, h):
    d.ellipse((w*.56, h*.12, w*.8, h*.12+w*.24), fill=(196,72,42))
    for c_, b_, a_, f_ in (((190,150,120),.52,.07,3.1),((142,86,62),.64,.09,2.2),((62,82,72),.76,.06,4.0),((30,44,42),.88,.05,2.7)): d.polygon([(0,h)]+[(w*i/60, h*(b_+a_*math.sin(i/60*f_*2+b_*9)+a_*.4*math.sin(i/60*f_*5))) for i in range(61)]+[(w,h)], fill=c_)
def blatt(d, w, h):
    d.ellipse((w*.16, h*.2, w*.84, h*.2+w*.68), fill=(206,128,98)); d.line((w*.5, h*.95, w*.52, h*.18), fill=(28,46,38), width=int(w*.018))
    for i in range(6):
        y_ = h*(.8-i*.105); l_ = w*(.36-i*.036)
        for s in (-1, 1): d.polygon([(w*.51,y_)]+[(w*.51+s*l_*t/10, y_-h*.13*t/10+(-1 if u else 1)*h*.028*math.sin(math.pi*t/10)) for u in (0,1) for t in (range(11) if u == 0 else range(10,-1,-1))], fill=(34,66,52) if (i+s)%2 else (62,92,70))
def bild(i_, x_, y_, z_, r_, w_, h_, zc, m_):
    item(i_, 2, x_, y_, z_, r_); a, b, c = -w_/2, w_/2, zc-h_/2; quad((a,-.022,c),(b,-.022,c),(b,-.022,c+h_),(a,-.022,c+h_), m_); box(0, .01, zc, w_, .05, h_, linen, .002)
    for s in (-1, 1): box(s*(w_/2+.012), 0, zc, .022, .07, h_+.046, oak, .003); box(0, 0, zc+s*(h_/2+.012), w_, .07, .022, oak, .003)
bild('bild1', .09, 15.82, 0, 90, 1.3, .92, 1.79, leinwand('bildberge', 1130, 800, (226,206,178), berge, 1))
bild('bild2', 11.91, 12.15, 0, -90, 1.9, 1.264, 1.72, pic('bildwelle', Image.open(pathlib.Path(__file__).parent/'modelle/welle.jpg').convert('RGB'), .7))  # Hokusai, Die grosse Welle vor Kanagawa, gemeinfrei
bild('bild3', .09, 15.1, MZ, 90, .62, .9, 1.25, leinwand('bildblatt', 620, 900, (234,222,202), blatt, 3))
# Hof: Palettenmoebel mit Schnitzmuster, Gasgrill, Klimmzug-Dip-Station
from PIL import ImageFilter
import numpy as np
pal = tex('palette', 'wood_table_001', 1.4, sat=.8, bright=1.25) if os.path.exists(AS+'/tx/wood_table_001_diff.jpg') else mat('palette', (.46,.29,.15), .7)
def schnitz(w, h, seed=0, motiv=True):
    """Hoehenkarte 0..1: Wellenschuppen, Sonne mit Strahlen, Rahmen"""
    im = Image.new('L', (w, h), 255); d = ImageDraw.Draw(im); r_ = h//(7 if motiv else 3); g = max(3, r_//12)
    for row in range(-1, h//(r_//2)+3):
        for k in range(-1, w//(2*r_)+2):
            cx, cy = k*2*r_+(row%2)*r_, row*r_//2+r_
            d.ellipse((cx-r_, cy-r_, cx+r_, cy+r_), fill=255)
            for q in (1, .74, .48, .22): d.ellipse((cx-r_*q, cy-r_*q, cx+r_*q, cy+r_*q), outline=0, width=g)
    if motiv:
        cx, cy, R_ = w//2, h//2, int(h*.33); d.ellipse((cx-R_-g*3, cy-R_-g*3, cx+R_+g*3, cy+R_+g*3), fill=255, outline=0, width=g*2)
        for a in range(24): t = a/24*2*math.pi; d.line((cx+math.cos(t)*R_*.62, cy+math.sin(t)*R_*.62, cx+math.cos(t)*R_*.95, cy+math.sin(t)*R_*.95), fill=0, width=g*(2 if a%2 else 1))
        d.ellipse((cx-R_*.52, cy-R_*.52, cx+R_*.52, cy+R_*.52), fill=255, outline=0, width=g*2); d.text((cx, cy), '3', font=font(int(R_*.75)), fill=0, anchor='mm')
    b = h//16 if motiv else h//9; d.rectangle((0, 0, w, h), outline=255, width=b); d.rectangle((b, b, w-b, h-b), outline=0, width=g*2)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(g*.55))).astype(float)/255
def holzbild(n, H, seed):
    h, w = H.shape; rr = np.random.default_rng(seed); y = np.arange(h)[:,None]; x = np.arange(w)[None,:]
    ma = np.sin(y*.11+3*np.sin(x*.0035+seed)+1.3*np.sin(y*.013))*.5+.5; fa = np.repeat(rr.normal(0, 1, (h, max(2, w//90))), 90, 1)[:, :w]; fa = np.pad(fa, ((0,0),(0, w-fa.shape[1])), 'edge')
    f = np.array([138,80,40])[None,None]*(1-.2*ma-.035*fa)[...,None]; gy, gx = np.gradient(H); li = np.clip(1+(gx+gy)*3.2, .55, 1.4)[...,None]
    return pic(n, Image.fromarray((f*(.16+.84*H[...,None])*li).clip(0, 255).astype('uint8')), .68)
def palettenlage(x0, x1, y0, y1, z):
    n = max(1, round((x1-x0)/.17))
    for i in range(n): box(x0+(i+.5)*(x1-x0)/n, (y0+y1)/2, z+.133, (x1-x0)/n-.022, y1-y0, .022, pal, .003, off=(i*.31,0,0))
    for y_ in (y0+.05, (y0+y1)/2, y1-.05):
        box((x0+x1)/2, y_, z+.111, x1-x0, .1, .022, pal, .003); box((x0+x1)/2, y_, z+.011, x1-x0, .1, .022, pal, .003)
        m_ = max(2, round((x1-x0)/.55)+1)
        for i in range(m_): box(x0+.07+i*(x1-x0-.14)/(m_-1), y_, z+.061, .14, .1, .078, pal, .004)
polster = mat('hofpolster', (.60,.55,.46), .97); kissen = mat('hofkissen', (.03,.06,.15), .97); kissen2 = mat('hofkissen2', (.42,.10,.05), .97)
streif = holzbild('schnitzstreifen', schnitz(1600, 200, 1, False), 3)
item('hofcouch', 2, 10.7, -7.1, 0, 180)
for z_ in (0, .145): palettenlage(-1.8, 1.8, -.4, .4, z_); palettenlage(-1.8, -1.0, -1.6, -.42, z_)
box(0, .43, .5, 3.68, .05, 1.0, pal, .006); box(-1.83, -.58, .5, .05, 2.05, 1.0, pal, .006); box(1.83, .0, .36, .05, .82, .72, pal, .006); box(0, .43, 1.015, 3.76, .13, .035, oak, .008); box(-1.83, -.58, 1.015, .13, 2.13, .035, oak, .008); box(1.83, 0, .735, .13, .86, .035, oak, .008)
quad((-.98,-.424,.02),(1.8,-.424,.02),(1.8,-.424,.29),(-.98,-.424,.29), streif); quad((-.976,-1.6,.02),(-.976,-.42,.02),(-.976,-.42,.29),(-.976,-1.6,.29), streif); quad((1.86,-.41,.1),(1.86,.41,.1),(1.86,.41,.7),(1.86,-.41,.7), streif)
for k in range(3): x_ = -.6+k*.93+.04; box(x_, -.03, .37, .915, .78, .16, polster, .05, seg=4); box(x_, .29, .66, .9, .17, .46, polster, .06, (-9,0,0), 4)
box(-1.42, -.03, .37, .72, .78, .16, polster, .05, seg=4); box(-1.42, -1.02, .37, .72, 1.16, .16, polster, .05, seg=4); box(-1.42, .29, .66, .7, .17, .46, polster, .06, (-9,0,0), 4); box(-1.7, -.95, .66, .17, 1.15, .46, polster, .06, (0,-9,0), 4)
for x_, y_, r_, m_ in ((1.5,.13,12,kissen),(.55,.13,-8,kissen2),(-.95,.13,6,kissen),(-1.52,-1.3,80,kissen2)): box(x_, y_, .64, .42, .13, .4, m_, .06, (-18,0,r_), 5)
item('hoftisch', 2, 10.35, -5.75, 0, 0); H_ = schnitz(1200, 800); tm = holzbild('schnitztisch', H_, 7)
palettenlage(-.6, .6, -.4, .4, 0); palettenlage(-.6, .6, -.4, .4, .145)
for sx in (-1, 1):
    for sy in (-1, 1): cyl(sx*.48, sy*.3, -.0+.02, .05, .04, rub, (0,90,0))
nx, ny = 180, 120; vs = [(-.62+1.24*i/nx, -.42+.84*j/ny, .335-.012*(1-H_[min(799, int((1-j/ny)*799)), min(1199, int(i/nx*1199))])) for j in range(ny+1) for i in range(nx+1)]; uv = [(i/nx, j/ny) for j in range(ny+1) for i in range(nx+1)]
o_ = mesh('schnitz', vs, [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)], tm, uv); o_.data.shade_smooth(); box(0, 0, .305, 1.245, .845, .036, oak, .004)
cyl(.38, .2, .375, .035, .08, white); cyl(-.42, -.22, .39, .03, .11, glass); 
item('grill', 2, 7.35, -6.6, 0, 165); edel = mat('edelstahl', (.6,.61,.62), .28, 1); email = mat('email', (.018,.018,.02), .12, .1, coat=1)
box(0, 0, .5, .86, .52, .72, email, .01); box(-.21, -.265, .48, .4, .02, .62, edel, .008); box(.21, -.265, .48, .4, .02, .62, edel, .008)
for sx in (-1, 1): cyl(sx*.05, -.3, .55, .008, .34, chrome); box(sx*.72, 0, .885, .52, .48, .03, edel, .008); box(sx*.94, 0, .84, .02, .46, .06, email, .004); cyl(sx*.36, .18, .07, .07, .05, rub, (0,90,0), 32); cyl(sx*.36, -.18, .07, .07, .05, rub, (0,90,0), 32)
box(0, -.02, .89, .9, .56, .07, edel, .01); box(0, -.3, .87, .88, .05, .11, edel, .012, (12,0,0))
for k in range(5): cyl(-.34+k*.17, -.335, .87, .028, .035, email, (78,0,0), 32); cyl(-.34+k*.17, -.327, .87, .036, .012, chrome, (78,0,0), 32)
vs = []; n = 16
for sx in (-1, 1):
    for q in range(n+1): a = math.pi*q/n; vs.append((sx*.44, -math.cos(a)*.27, .93+math.sin(a)**.8*.3))
mesh('haube', vs, [(q, n+1+q, n+2+q, q+1) for q in range(n)]+[tuple(range(n+1)), tuple(range(2*n+1, n, -1))], email, smooth=True).modifiers.new('e', 'EDGE_SPLIT').split_angle = .6
cyl(0, -.335, 1.06, .014, .66, chrome, (0,90,0)); [box(sx*.31, -.3, 1.06, .02, .07, .03, edel, .004) for sx in (-1, 1)]; cyl(0, -.235, 1.16, .045, .02, chrome, (52,0,0), 32); cyl(0, -.247, 1.17, .037, .006, white, (52,0,0), 32)
box(.72, .04, .912, .34, .24, .02, oak, .006); cyl(-.72, -.05, .95, .035, .1, red); tube([(-.62,.15,.91),(-.85,.05,.93)], .008, chrome); tube([(-.6,.1,.91),(-.85,.0,.93)], .008, chrome)
item('klimmzug', 2, 11.5, -2.7, 0, 200); box(0, -.1, .012, 1.5, 1.6, .024, rubber, .003)
for sx in (-1, 1):
    box(sx*.5, 0, .055, .07, 1.25, .06, blk, .006); box(sx*.5, .28, 1.2, .07, .07, 2.3, blk, .006); box(sx*.5, .02, .4, .05, .05, .82, blk, .005, (-38,0,0)); box(sx*.5, .05, 2.28, .06, .5, .06, blk, .006)
    box(sx*.29, -.1, 1.18, .05, .72, .05, blk, .006); box(sx*.4, .26, 1.18, .24, .06, .06, blk, .005); cyl(sx*.29, -.33, 1.22, .022, .26, rub, (90,0,0)); box(sx*.29, .06, 1.24, .12, .3, .05, leather, .02)
    tube([(sx*.45,-.2,2.3),(sx*.62,-.2,2.27),(sx*.74,-.2,2.17)], .017, blk, sm=True); cyl(sx*.18, -.02, 2.3, .017, .36, rub, (90,0,0)); cyl(sx*.66, -.2, 2.24, .022, .14, rub, (0,-60*sx,0))
box(0, .28, .3, 1.0, .06, .06, blk, .006); box(0, .28, 2.3, 1.06, .06, .06, blk, .006); cyl(0, -.2, 2.3, .017, 1.0, chrome, (0,90,0)); box(0, .19, 1.45, .32, .08, .5, leather, .03, seg=4); box(0, .25, 1.45, .9, .04, .06, blk, .004)
item('kuehl', 1, 4.15, 19.45); kf = mat('kuehlblau', (.02,.045,.11), .22, .05, coat=1); box(0, .02, .47, .54, .5, .82, kf, .06, seg=5); box(0, -.245, .47, .53, .05, .8, kf, .024, seg=5); box(.17, -.29, .6, .022, .03, .24, chrome, .008); box(-.08, -.273, .76, .16, .008, .03, chrome, .003)
for sx in (-1, 1): cyl(sx*.2, -.15, .03, .02, .06, blk); cyl(sx*.2, .2, .03, .02, .06, blk)
cyl(-.12, .05, .945, .05, .13, glass); box(.1, .05, .91, .2, .15, .06, oak, .01)
for i, x in enumerate((8.6, 9.7, 10.8)): item('beet%d' % i, 2, x, -.7); ph('planter_box_01', 0, 0); ph('shrub_02', 0, 0, .25, i*80, .34, pick='_a')
for o in [o for o in ITEMS.objects if o.name.startswith(('I_grill','I_pick','I_beet'))]: pass
PAR = None
# Rolltor als eigenes Teil (offen aufgerollt; im Web animiert)
CUR = FIX; g = box(3, .06, 2.0, 4.0, .04, 4.0, shutter, 0, off=(0,0,0)); g.name = 'GATE'; 
# ---------- Welt / Sonne ----------
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; nt = wd.node_tree; e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = img(AS+'/hd/kloofendal_48d_partly_cloudy_puresky.hdr', True); e.image.colorspace_settings.name = 'Linear Rec.709'
nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0])
l = bpy.data.lights.new('SUN', 'SUN'); l.energy = 5; l.angle = .009; l.color = (1, .86, .68); o = bpy.data.objects.new('SUN', l); LIGHTS.objects.link(o)
o.rotation_euler = Vector((-.62, -.48, .62)).to_track_quat('Z', 'Y').to_euler(); o['g'] = 'sun'
bpy.context.view_layer.update()
print('objects', len(bpy.data.objects), 'tris', sum(len(o.data.loop_triangles) or len(o.data.polygons)*2 for o in bpy.data.objects if o.type == 'MESH'))
import json, pathlib, re
_t = (pathlib.Path(__file__).parent/'../site/js/plans.js').read_text(); _p = json.loads(_t[_t.index('=[')+1:_t.rindex(';')])[0]['L']
for _i, (_x, _y, _r, _e) in _p.items(): _o = bpy.data.objects['I_'+_i]; _o.location = (_x, _y, MZ if _e else 0); _o.rotation_euler = (0, 0, math.radians(_r))
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False)
