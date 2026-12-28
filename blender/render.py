"""Cycles-Standbilder. python render.py scene.blend outdir breite samples ansicht[,ansicht]"""
import bpy, sys, math
from mathutils import Vector
B, OUT, WD, SP, V = sys.argv[-5:]
bpy.ops.wm.open_mainfile(filepath=B); S = bpy.context.scene
MOOD = {'tag': dict(sky=1.0, sun=1, work=.25, warm=.35, neon=.5), 'arbeit': dict(sky=.45, sun=.0, work=1.5, warm=.3, neon=.3), 'abend': dict(sky=.012, sun=0, work=0, warm=1, neon=.8), 'regen': dict(sky=.008, sun=0, work=.06, warm=.9, neon=1.1)}
# name: (kamera, ziel, brennweite, stimmung, belichtung, phase)
VIEW = {
 'totale': ((6.6,.5,1.75),(5.4,14,1.75),17,'tag',.6,3), 'abend': ((7.2,3.6,1.65),(4.2,14,1.9),20,'abend',1.7,3),
 'lounge': ((4.55,14.45,1.5),(2.2,19.2,.95),18,'abend',1.6,3), 'werkstatt': ((4.75,13.4,1.75),(.6,10.5,1.1),20,'tag',1.0,3),
 'textil': ((7.4,8.9,1.6),(11.8,11.8,1.05),21,'arbeit',.3,3), 'setups': ((6.75,14.35,1.68),(9.7,17.0,.75),18,'arbeit',.5,3), 'rollwand': ((9.3,14.9,4.6),(3.6,17.3,4.0),19,'abend',1.9,3),
 'versand': ((7.6,5.4,1.6),(11.6,2.0,1.05),21,'arbeit',.3,3), 'regen': ((3.4,-7.5,1.5),(4.4,8,2.3),22,'regen',2.4,3),
 'oben': ((6,10,33),(6,10,0),40,'arbeit',.5,3), 'schlaf': ((4.55,14.65,4.45),(1.7,19.2,3.25),17,'abend',2.1,3)}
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
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name in ('rolltuch', 'rollbar'): o.hide_render = v not in ('schlaf', 'rollwand')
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
