"""Cycles-Standbilder. python render.py scene.blend outdir breite samples ansicht[,ansicht]"""
import bpy, sys, math
from mathutils import Vector
B, OUT, WD, SP, V = sys.argv[-5:]
bpy.ops.wm.open_mainfile(filepath=B); S = bpy.context.scene
MOOD = {'tag': dict(sky=1.0, sun=1, work=.25, warm=.35, neon=.5), 'arbeit': dict(sky=.45, sun=.0, work=1.5, warm=.3, neon=.3), 'abend': dict(sky=.012, sun=0, work=0, warm=1, neon=.8), 'regen': dict(sky=.008, sun=0, work=.06, warm=.9, neon=1.1)}
# name: (kamera, ziel, brennweite, stimmung, belichtung, phase)
VIEW = {
 'totale': ((6.6,.5,1.75),(5.4,14,1.75),17,'tag',.6,3), 'abend': ((6.9,3.4,1.65),(4.6,14,1.9),20,'abend',1.7,3),
 'gym': ((6.0,1.2,1.6),(1.2,6.4,.8),19,'arbeit',.4,3), 'lounge': ((5.0,14.75,4.5),(2.3,19.6,3.75),17,'abend',2.0,3), 'whiteboard': ((5.2,10.2,1.65),(.1,11.6,1.75),19,'arbeit',.4,3),
 'film': ((10.3,14.75,4.6),(8.0,19,3.6),16,'abend',2.3,3), 'schlaf': ((7.7,16.9,4.6),(11.4,17.0,3.35),14.5,'abend',2.3,3),
 'werkstatt': ((6.6,4.4,1.7),(11.8,8.8,1.3),17,'tag',1.0,3), 'versand': ((7.6,4.6,1.7),(10.8,1.2,1.0),18,'arbeit',.4,3),
 'textil': ((6.75,14.3,1.65),(11.4,16.2,.9),17,'arbeit',.5,3), 'setups': ((4.7,14.6,1.6),(.9,16.9,.95),17,'arbeit',.5,3), 'hof': ((6.3,-1.6,1.9),(10.4,-6.4,.55),20,'tag',.5,3), 'uhr': ((8.6,7.6,1.7),(8.9,14,3.1),24,'arbeit',.5,3), 'auto': ((6.3,.9,1.35),(2.6,3.9,.6),21,'arbeit',.5,3),
 'regen': ((3.4,-7.5,1.5),(4.4,8,2.3),22,'regen',2.4,3),
 'oben': ((6,10,33),(6,10,0),40,'arbeit',.5,3)}
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = int(SP); C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.adaptive_threshold = .03
C.max_bounces = 8; C.diffuse_bounces = 5; C.transparent_max_bounces = 12; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 6
S.render.threads_mode = 'AUTO'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.resolution_x = int(WD); S.render.resolution_y = int(int(WD)*9/16); S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 90
base = {o.name: o.data.energy for o in bpy.data.objects if o.type == 'LIGHT'}
em = {'E_work': 'work', 'E_warm': 'warm', 'E_neon': 'neon', 'E_neon2': 'neon'}
eb = {m: bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for m in em}
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cd.sensor_width = 36
bpy.data.objects['GATE'].hide_render = True
if 'zz' in V: pass
for v in V.split(','):
    p, t, f, mo, ex, phs = VIEW[v]; k = MOOD[mo]
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.energy = base[o.name]*k[o['g']]
    for m, g in em.items(): bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = eb[m]*max(.02, min(1, k[g]))
    S.world.node_tree.nodes['Background'].inputs[1].default_value = k['sky']
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name in ('rolltuch', 'blendtuch'): o.hide_render = v not in ('schlaf', 'film')
        if o.parent and o.parent.name in ('I_roll1', 'I_roll2') and o.data.name.startswith(('tuch', 'box')) and o.data.materials[0].name == 'rollbar': o.hide_render = v not in ('schlaf', 'film')
    weg = {'buehne', 'auto'} if v == 'gym' else {'buehne', 'gymmatte'}
    for o in bpy.data.objects:
        if o.parent and o.parent.name[2:] in ('auto', 'buehne', 'gymmatte', 'hockerwand', 'schweissen', 'desk3', 'desk4', 'matten'): o.hide_render = o.parent.name[2:] in weg | {'hockerwand', 'schweissen', 'desk3', 'desk4', 'matten'}
    top = v == 'oben'
    for c in ('SHELL', 'HULL'): bpy.data.collections[c].hide_render = False
    if top:
        for o in bpy.data.objects: 
            if o.type == 'MESH' and (o.name.startswith(('roofface','gabletop')) or (o.location.z > 4.8) or o.data.name.startswith('box') and o.matrix_world.translation.z > 4.9): o.hide_render = True
        cd.type = 'ORTHO'; cd.ortho_scale = 24
    wet = bpy.data.materials['asphalt'].node_tree; pb = wet.nodes['Principled BSDF']
    if mo == 'regen':
        for l in list(pb.inputs['Roughness'].links): wet.links.remove(l)
        pb.inputs['Roughness'].default_value = .06; pb.inputs['Coat Weight'].default_value = 1
    cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cd.lens = f; S.view_settings.exposure = ex
    S.render.filepath = f'{OUT}/{v}.jpg'; bpy.ops.render.render(write_still=True); print('OK', v, flush=True)
