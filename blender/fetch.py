import json,os,sys,urllib.request,concurrent.futures as cf
A="""sofa_02 sofa_03 Sofa_01 modern_arm_chair_01 mid_century_lounge_chair ArmChair_01 industrial_coffee_table modern_coffee_table_01 boombox projector_screen dartboard gamepad gaming_console throw_pillows_01 standing_chalkboard_01 bar_chair_round_01 metal_stool_01 metal_stool_02 metal_stool_03
drill_press_01 bench_vice_01 metal_tool_chest tool_cart metal_toolbox hand_plane_no4 handsaw_wood cross_pein_hammer measuring_tape_01 Drill_01 pliers ratchet_wrench combination_wrench screwdrivers_02 worn_metal_rack steel_frame_shelves_01 steel_frame_shelves_02 steel_frame_shelves_03 industrial_storage_cart wooden_ladder portable_welding_cart korean_fire_extinguisher_01 old_tyre rusted_wheel_rim_01 metal_jerrycan spray_paint_bottles lubricant_spray wooden_stool_01 plastic_crate_01 plastic_crate_02 plastic_crate_03 cardboard_box_01 hand_truck metal_trash_can plastic_broom covered_car old_military_compressor
hanging_industrial_lamp caged_hanging_light industrial_wall_lamp mounted_fluorescent_lights power_box_01 modular_airduct_circular_01 exterior_aircon_unit industrial_pipe_lamp
metal_office_desk desk_lamp_arm_01 classic_laptop office_notepads stationery_supplies decorative_book_set_01 wall_clock
wooden_picnic_table planter_box_01 barrel_stove outdoor_table_chair_set_01 potted_plant_01 potted_plant_02 potted_plant_04 pachira_aquatica_01 shrub_02 CoffeeCart_01 vintage_electric_kettle vintage_microwave wooden_crate_01 modular_chainlink_fence binder_notebook WoodenTable_03 wooden_table_02 dining_chair_02""".split()
H={'User-Agent':'halle-modell/1.0'}
def get(u,p):
    if os.path.exists(p):return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    d=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read();open(p,'wb').write(d)
def one(a):
    try:
        f=json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{a}',headers=H),timeout=60).read())
        g=f['gltf']['1k']['gltf'];get(g['url'],f'ph/{a}/{a}.gltf')
        for k,v in g['include'].items():get(v['url'],f'ph/{a}/{k}')
        get(f'https://cdn.polyhaven.com/asset_img/thumbs/{a}.png?width=200&height=200',f'th/{a}.png')
        j=json.load(open(f'ph/{a}/{a}.gltf'));t=sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives'])
        lo=[1e9]*3;hi=[-1e9]*3
        for m in j['meshes']:
            for p in m['primitives']:
                ac=j['accessors'][p['attributes']['POSITION']]
                lo=[min(x,y) for x,y in zip(lo,ac['min'])];hi=[max(x,y) for x,y in zip(hi,ac['max'])]
        return f"{a} tris={t} nodes={len(j['nodes'])} size={[round(h-l,2) for l,h in zip(lo,hi)]}"
    except Exception as e:return f'{a} ERR {e}'
T="factory_brick red_brick_03 whitewashed_brick concrete_floor_worn_001 hangar_concrete_floor smooth_concrete_floor corrugated_iron_03 box_profile_metal_sheet plywood oak_wood_planks wood_table_001 brown_leather asphalt_02 metal_plate painted_metal_shutter grey_plaster_02 concrete_pavers rubber_tiles wood_floor_deck denim_fabric".split()
def tex(a):
    try:
        f=json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{a}',headers=H),timeout=60).read())
        for k,n in(('Diffuse','diff'),('nor_gl','nor'),('Rough','rough')):
            get(f[k]['2k']['jpg']['url'],f'tx/{a}_{n}.jpg')
        get(f'https://cdn.polyhaven.com/asset_img/thumbs/{a}.png?width=200&height=200',f'tth/{a}.png')
        return a+' ok'
    except Exception as e:return f'{a} ERR {e}'
with cf.ThreadPoolExecutor(8) as x:
    for r in x.map(one,A):print(r)
    print(list(x.map(tex,T)))
for h in ('kloofendal_48d_partly_cloudy_puresky',):get(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{h}_2k.hdr',f'hd/{h}.hdr')
