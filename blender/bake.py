"""Backt je Lichtgruppe eine Lightmap. python bake.py web.blend outdir samples"""
import bpy, sys, numpy as np, cv2, json, time
B, D, SP = sys.argv[-3:]; bpy.ops.wm.open_mainfile(filepath=B); S = bpy.context.scene; O = bpy.data.objects
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = int(SP); C.use_adaptive_sampling = False; C.max_bounces = 6; C.diffuse_bounces = 5; C.sample_clamp_indirect = 4; C.caustics_reflective = C.caustics_refractive = False
S.render.bake.margin = 6; S.render.bake.use_pass_color = False
for o in O: o.hide_render = o.name.startswith('I_') or o.name == 'gate'
base = {o.name: o.data.energy for o in O if o.type == 'LIGHT'}; em = {'E_work':'work','E_warm':'warm','E_neon':'neon','E_neon2':'neon'}
eb = {m: bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for m in em}
def lights(g):
    for o in O:
        if o.type == 'LIGHT': o.data.energy = base[o.name] if o['g'] == g else 0; o.hide_render = o['g'] != g
    for m, k in em.items(): bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = eb[m] if k == g else 0
    S.world.node_tree.nodes['Background'].inputs[1].default_value = 1 if g == 'sky' else 0
def bake(o, w, h, ps):
    im = bpy.data.images.new('b', w, h, float_buffer=True, alpha=True); 
    for m in o.data.materials:
        t = m.node_tree; n = t.nodes.get('BK') or t.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; t.nodes.active = n
    o.data.uv_layers.active = o.data.uv_layers['LM']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    S.render.bake.use_pass_direct = 'D' in ps; S.render.bake.use_pass_indirect = 'I' in ps
    bpy.ops.object.bake(type='DIFFUSE', save_mode='INTERNAL'); a = np.empty(w*h*4, 'f'); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)
meta = {}
for name, w, h in (('floor', 512, 854), ('shell', 1536, 1536), ('struct', 1024, 1024)):
    for g in ('sky', 'work', 'warm', 'neon'):
        t = time.time(); lights(g); a = bake(O[name], w, h, 'DI')
        if g == 'sky': lights('sun'); a[..., :3] += bake(O[name], w, h, 'I')[..., :3]
        rgb = np.ascontiguousarray(a[..., :3]); k = np.log1p(np.maximum(rgb, 0)*8); s = float(k.std())*.5+.02
        k = cv2.bilateralFilter(cv2.bilateralFilter(k, 9, s, 4), 7, s, 2.5); rgb = np.expm1(k)/8
        mx = float(np.percentile(rgb[a[..., 3] > .5].max(-1), 99.7))*1.05; v = np.clip(rgb/mx, 0, 1); v = np.where(v <= .0031308, v*12.92, 1.055*np.power(np.maximum(v, 1e-9), 1/2.4)-.055)
        cv2.imwrite(f'{D}/lm_{name}_{g}.webp', (v[::-1, :, ::-1]*255+.5).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 88]); meta[f'{name}_{g}'] = round(mx, 4); print('BAKE', name, g, round(mx, 3), round(time.time()-t), 's', flush=True); json.dump(meta, open(f'{D}/lm.json', 'w'))
