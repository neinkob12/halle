"""Fasst die Szene zusammen, legt Lightmap-UVs an, exportiert GLB. python web.py in.blend out.blend outdir"""
import bpy, sys, os
I, O, D = sys.argv[-3:]; bpy.ops.wm.open_mainfile(filepath=I); S = bpy.context.scene; os.makedirs(D, exist_ok=True)
VL = bpy.context.view_layer
def join(obs, name):
    obs = [o for o in obs if o.type == 'MESH' and o.data.polygons]; dg = bpy.context.evaluated_depsgraph_get(); new = []
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        n = bpy.data.objects.new('j', me); S.collection.objects.link(n); new.append(n)
        for l in list(me.uv_layers)[1:]: me.uv_layers.remove(l)
        if me.uv_layers: me.uv_layers[0].name = 'UVMap'
        else: me.uv_layers.new(name='UVMap')
        for a in list(me.color_attributes): me.color_attributes.remove(a)
    for o in obs: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for n in new: n.select_set(True)
    VL.objects.active = new[0]; bpy.ops.object.join(); r = VL.objects.active; r.name = name; r.data.name = name; return r
C = bpy.data.collections; R = {}
def lm(o, ang=1.15, m=.002):
    me = o.data; u = me.uv_layers.new(name='LM'); me.uv_layers.active = u
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); VL.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=ang, island_margin=m, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers[0].active_render = True
f = join(C['FLOOR'].objects[:], 'floor'); u = f.data.uv_layers.new(name='LM')
for p in f.data.polygons:
    for li in p.loop_indices: c = f.data.vertices[f.data.loops[li].vertex_index].co; u.data[li].uv = (.004+c.x/12*.992, .004+c.y/20*.992)
sh = join(C['SHELL'].objects[:], 'shell'); lm(sh); st = join(C['STRUCT'].objects[:], 'struct'); lm(st, m=.0012)
g = bpy.data.objects['GATE']; join([g], 'gate'); join(C['FIX'].objects[:], 'fix'); join(C['HULL'].objects[:], 'hull'); join(C['YARD'].objects[:], 'yard')
ems = [o for o in bpy.data.objects if o.name.startswith('I_')]
its = []
for e in ems:
    ch = [o for o in bpy.data.objects if o.parent == e]
    if not ch: bpy.data.objects.remove(e); continue
    M = e.matrix_world.copy(); nm = e.name; ph = e['phase']; j = join(ch, 'tmp'); j.data.transform(M.inverted()); j.matrix_world = M; bpy.data.objects.remove(e); j.name = nm; j.data.name = nm; j['phase'] = ph; its.append(j)
for o in bpy.data.objects:   # unbenutzte Material-Slots raus
    if o.type == 'MESH' and o.select_get() is not None:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); VL.objects.active = o; bpy.ops.object.material_slot_remove_unused()
print('ITEMS', len(its), 'tris', sum(len(o.data.loop_triangles) or sum(len(p.vertices)-2 for p in o.data.polygons) for o in its), {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('I_')})
bpy.ops.wm.save_as_mainfile(filepath=O)
def exp(names, fn):
    bpy.ops.object.select_all(action='DESELECT')
    for o in names: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{D}/{fn}.glb', use_selection=True, export_extras=True, export_apply=False, export_yup=True, export_image_format='AUTO', export_lights=False, export_cameras=False)
exp([bpy.data.objects[n] for n in ('floor','shell','struct','gate','fix','hull','yard')], 'halle'); exp(its, 'items')
