# The fixed photo studio every person is judged in (runs inside Blender 5.x): the same sky, sun, cameras and exposure each time.
# shoot(scene, out, shots, light, size, samples, threads) writes one EXR a shot (picture, albedo, normal); tools/humans/people/develop.py denoises and tones them.
import bpy, math, os
from mathutils import Vector

def sky(scene, hdr, light):
    """light 'sun': the sky plus a real sun lamp, 34 degrees up from front left. 'shade': the same sky, sun hidden, a dark wall close on the right."""
    w = bpy.data.worlds.new('sky'); scene.world = w; w.use_nodes = True; t = w.node_tree; n = t.nodes; bg = n['Background']
    e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(hdr); m = n.new('ShaderNodeMapping'); c = n.new('ShaderNodeTexCoord')
    m.inputs['Rotation'].default_value = (0, 0, math.radians(150 if light == 'sun' else 60)); t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0])
    k = n.new('ShaderNodeVectorMath'); k.operation = 'MINIMUM'; k.inputs[1].default_value = (6, 6, 6); t.links.new(e.outputs[0], k.inputs[0])  # the photographed sun, clamped out
    t.links.new(k.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .55 if light == 'sun' else 1.15
    if light == 'sun':
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = 5.2; l.angle = math.radians(.53); l.color = (1, .86, .68)
        o = bpy.data.objects.new('sun', l); o.rotation_euler = (Vector((0, 0, 0)) - Vector((-.75, -1, .84))).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(o)
    g = bpy.data.meshes.new('ground'); s = 30; g.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('ground', g); scene.collection.objects.link(go); go.name = 'ground'
    mt = bpy.data.materials.new('ground'); mt.use_nodes = True; p = mt.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.23, .18, .13, 1); p.inputs['Roughness'].default_value = .9; g.materials.append(mt)
    if light == 'shade':
        v = bpy.data.meshes.new('wall'); v.from_pydata([(1.6, -3, 0), (1.6, 3, 0), (1.6, 3, 4), (1.6, -3, 4)], [], [(0, 1, 2, 3)]); vo = bpy.data.objects.new('wall', v); scene.collection.objects.link(vo); vo.visible_camera = False
        mw = bpy.data.materials.new('wall'); mw.use_nodes = True; mw.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .10, .08, 1); v.materials.append(mw)

# a shot: (yaw round the person in degrees, 0 = from the front, + = to their left; height offset; frame height in metres; lens mm; what it looks at)
SHOTS = {
    'front': (0, .0, .34, 85, 'face'), 'threeq': (38, .02, .34, 85, 'face'), 'profile': (90, .0, .34, 85, 'face'),
    'eye': (14, .0, .062, 100, 'eye'), 'mouth': (20, .0, .09, 100, 'mouth'), 'hands': (24, .25, .30, 85, 'hand'), 'full': (24, .1, 2.02, 60, 'body'), 'back': (205, .1, 2.02, 60, 'body'), 'feet': (34, .22, .46, 85, 'feet'), 'bust': (28, .03, .66, 70, 'chest'),
}
def camera(scene, shot, at, aspect):
    yaw, up, h, lens, what = SHOTS[shot]; c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if c.name not in scene.collection.objects: scene.collection.objects.link(c)
    cam = c.data; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; cam.lens = lens; cam.clip_start = .005; d = h * lens / 24; T = Vector(at[what]); a = math.radians(yaw)
    p = T + Vector((math.sin(a) * d, -math.cos(a) * d, up * d)); c.location = p; c.rotation_euler = (T - p).to_track_quat('-Z', 'Y').to_euler(); scene.camera = c
    cam.dof.use_dof = what in ('face', 'eye', 'mouth'); cam.dof.focus_distance = max(.05, d - {'face': .075, 'eye': .006, 'mouth': .0}.get(what, 0)); cam.dof.aperture_fstop = 11 if what == 'face' else 32

def shoot(scene, out, shots, at, size=(700, 860), samples=48, threads=6, tag=''):
    r = scene.render; r.engine = 'CYCLES'; y = scene.cycles; y.device = 'CPU'; y.samples = samples; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; y.use_denoising = False
    y.max_bounces = 6; y.diffuse_bounces = 3; y.glossy_bounces = 3; y.transmission_bounces = 6; y.transparent_max_bounces = 24; y.caustics_reflective = y.caustics_refractive = False; y.sample_clamp_indirect = 6
    r.threads_mode = 'FIXED'; r.threads = threads; r.use_persistent_data = True; r.film_transparent = False; r.hair_type = 'STRIP'
    vl = scene.view_layers[0]; vl.use_pass_normal = True; vl.cycles.denoising_store_passes = True
    im = r.image_settings
    if hasattr(im, 'media_type'): im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'; os.makedirs(out, exist_ok=True)
    for s in shots:
        w, h = size; w, h = (h * 9 // 16, h) if s in ('full', 'back') else (w, h) if s not in ('eye', 'mouth') else (w, w * 3 // 4)
        r.resolution_x, r.resolution_y = w, h; camera(scene, s, at, w / h); r.filepath = os.path.join(out, tag + s + '.exr'); bpy.ops.render.render(write_still=True); print('SHOT', s, w, h, flush=True)
