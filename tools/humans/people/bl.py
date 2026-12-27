# Blender side: arrays to meshes, maps to materials (Blender 5.x, no operators, no interface).
import bpy, numpy as np, os
UP = lambda V: np.c_[V[:, 0], -V[:, 2], V[:, 1]]  # the people are built y up facing +z; Blender is z up, and they face -y
def mesh(name, V, Q, uv=None, mats=(), mi=None, scene=None):
    Q = np.asarray(Q); n = Q.shape[1]; me = bpy.data.meshes.new(name); tri = (Q[:, -1] == Q[:, -2]) if n == 4 else np.zeros(len(Q), bool)
    if tri.any(): me.from_pydata(np.asarray(V, float).tolist(), [], [list(q[:3]) if t else list(q) for q, t in zip(Q.tolist(), tri)])
    else:
        me.vertices.add(len(V)); me.vertices.foreach_set('co', np.asarray(V, np.float32).ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel().astype(np.int32)); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, Q.size, n, dtype=np.int32)); me.update(calc_edges=True)
    if uv is not None and not tri.any(): l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
    me.shade_smooth(); me.validate(); o = bpy.data.objects.new(name, me); (scene or bpy.context.scene).collection.objects.link(o); return o
def image(path, data=False, tiled=False):
    i = bpy.data.images.load(path, check_existing=True); i.colorspace_settings.name = 'Non-Color' if data else i.colorspace_settings.name
    if tiled: i.source = 'TILED'
    return i
class Nodes:
    """Short way to write a material: N('ShaderNodeBump', Strength=1, Height=x). Sockets by name; a value that is a socket gets linked."""
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; [s.t.nodes.remove(n) for n in list(s.t.nodes)]; s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def __call__(s, kind, _at=None, **k):
        n = s.t.nodes.new(kind)
        for a, v in (_at or {}).items(): setattr(n, a, v)
        for a, v in k.items():
            a = a.replace('_', ' '); i = n.inputs[int(a[1:])] if a[0] == 'i' and a[1:].isdigit() else n.inputs[a]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = v
        return n
    def math(s, op, a, b=0., clamp=False): return s('ShaderNodeMath', dict(operation=op, use_clamp=clamp), i0=a, i1=b).outputs[0]
    def tex(s, path, uv=None, data=False, **k): n = s('ShaderNodeTexImage', dict(image=image(path, data), **k)); uv is not None and s.t.links.new(uv, n.inputs[0]); return n
    def surface(s, sock): s.t.links.new(sock, s.out.inputs[0]); return s.m
def clay():
    N = Nodes('clay'); return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=(.42, .37, .33, 1), Roughness=.55).outputs[0])
SSS = dict(Subsurface_Weight=1., Subsurface_Radius=(1., .36, .19), Subsurface_Scale=.0038)
def skin(name, colour, height, orm, grain=1., fuzz=0.):
    """Real skin: pigment colour over a random walk, two shines (the skin's own and the oil on it), pores from the height map (mm) and finer cells between them."""
    N = Nodes(name); c = N.tex(colour); h = N.tex(height, data=True); o = N.tex(orm, data=True); s = N('ShaderNodeSeparateColor', Color=o.outputs[0]); pos = N('ShaderNodeNewGeometry').outputs['Position']
    v = N('ShaderNodeTexVoronoi', dict(feature='DISTANCE_TO_EDGE'), Vector=pos, Scale=1500.); v2 = N('ShaderNodeTexNoise', Vector=pos, Scale=5200., Detail=2.); cell = N.math('MULTIPLY', N.math('MINIMUM', v.outputs[0], .25), .055 * grain); fine = N.math('ADD', cell, N.math('MULTIPLY', v2.outputs[0], .010 * grain))
    mm = N.math('ADD', N.math('MULTIPLY', N.math('SUBTRACT', h.outputs[0], .5), 4.), fine); b = N('ShaderNodeBump', Strength=1., Distance=.001, Height=mm)
    ro = N.math('ADD', s.outputs[1], N.math('MULTIPLY', N.math('SUBTRACT', v2.outputs[0], .5), .12)); p = N('ShaderNodeBsdfPrincipled', dict(subsurface_method='RANDOM_WALK_SKIN'), Base_Color=c.outputs[0], Roughness=ro, IOR=1.4, Specular_IOR_Level=.5, Coat_Weight=.05, Coat_Roughness=.32, Coat_IOR=1.4, Normal=b.outputs[0], Coat_Normal=b.outputs[0], Subsurface_IOR=1.4, Subsurface_Anisotropy=.75, Sheen_Weight=fuzz, Sheen_Roughness=.4, **SSS)
    return N.surface(p.outputs[0])
def flesh(name, col, rough=.28, scale=.003, bump=.10, freq=900., coat=.5):
    N = Nodes(name); pos = N('ShaderNodeNewGeometry').outputs['Position']; n = N('ShaderNodeTexNoise', Vector=pos, Scale=freq, Detail=3.); b = N('ShaderNodeBump', Strength=1., Distance=.001, Height=N.math('MULTIPLY', n.outputs[0], bump)); n2 = N('ShaderNodeTexNoise', Vector=pos, Scale=freq * .2, Detail=3.); mx = N('ShaderNodeMix', dict(data_type='RGBA'), Factor=n2.outputs[0], A=(*[c * .72 for c in col], 1), B=(*[min(1, c * 1.22) for c in col], 1))
    return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=mx.outputs['Result'] if 'Result' in mx.outputs else mx.outputs[2], Roughness=rough, IOR=1.4, Normal=b.outputs[0], Coat_Weight=coat, Coat_Roughness=.08, Coat_IOR=1.35, Subsurface_Weight=1., Subsurface_Radius=(1., .35, .25), Subsurface_Scale=scale).outputs[0])
def cornea():
    """Clear and wet: light bends on its way in, and the film of tears mirrors the sun as a small soft glint (a perfect mirror's would be smaller than a pixel and get lost)."""
    N = Nodes('cornea'); g = N('ShaderNodeBsdfRefraction', Roughness=.0, IOR=1.336); r = N('ShaderNodeBsdfGlossy', Roughness=.055); fr = N('ShaderNodeFresnel', IOR=1.40); c = N('ShaderNodeMixShader', i0=N.math('MULTIPLY', fr.outputs[0], 1.7, True), i1=g.outputs[0], i2=r.outputs[0]); lp = N('ShaderNodeLightPath'); tr = N('ShaderNodeBsdfTransparent'); f = N.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray']); return N.surface(N('ShaderNodeMixShader', i0=f, i1=c.outputs[0], i2=tr.outputs[0]).outputs[0])
def tear():
    N = Nodes('tear'); g = N('ShaderNodeBsdfGlossy', Roughness=.03); t = N('ShaderNodeBsdfTransparent'); fr = N('ShaderNodeFresnel', IOR=1.336); lp = N('ShaderNodeLightPath'); f = N.math('MULTIPLY', N.math('ADD', fr.outputs[0], .03), N.math('SUBTRACT', 1., lp.outputs['Is Shadow Ray'])); return N.surface(N('ShaderNodeMixShader', i0=f, i1=t.outputs[0], i2=g.outputs[0]).outputs[0])
def eye(tex, height):
    N = Nodes('eye'); c = N.tex(tex); h = N.tex(height, data=True); b = N('ShaderNodeBump', Strength=1., Distance=.00022, Height=h.outputs[0]); uv = N('ShaderNodeSeparateXYZ', Vector=N('ShaderNodeTexCoord').outputs['UV']); ir = N.math('GREATER_THAN', uv.outputs[0], .5)
    return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=c.outputs[0], Roughness=.55, Specular_IOR_Level=.15, Normal=b.outputs[0], Subsurface_Weight=N.math('SUBTRACT', 1., N.math('MULTIPLY', ir, .9)), Subsurface_Radius=(1., .55, .4), Subsurface_Scale=.0022).outputs[0])
def hair(name, melanin, red=.4, rough=.28, tint=None):
    N = Nodes(name); i = N('ShaderNodeHairInfo') if hasattr(bpy.types, 'ShaderNodeHairInfo') else None; p = N('ShaderNodeBsdfHairPrincipled', dict(parametrization='MELANIN')); a = {x.name for x in p.inputs}
    for k, v in (('Melanin', melanin), ('Melanin Redness', red), ('Roughness', rough), ('Radial Roughness', .35), ('Coat', .0), ('Random Color', .25), ('Random Roughness', .2), ('Offset', .05)):
        if k in a: p.inputs[k].default_value = v
    if i and 'Intercept' in i.outputs and 'Melanin' in a and melanin < .96: N.t.links.new(N.math('MULTIPLY', N.math('SUBTRACT', 1.12, N.math('MULTIPLY', i.outputs['Intercept'], .24)), melanin), p.inputs['Melanin'])  # the sun has bleached the ends
    if i and 'Random' in i.outputs and 'Random' in a: N.t.links.new(i.outputs['Random'], p.inputs['Random'])
    return N.surface(p.outputs[0])
def curves(name, P, R, mat, taper=.35, scene=None):
    """Hair strands, [n, k, 3] and a root radius each, as Blender hair curves."""
    n, k = P.shape[:2]; h = bpy.data.hair_curves.new(name); h.add_curves([k] * n); h.points.foreach_set('position', np.asarray(P, np.float32).ravel()); r = np.asarray(R)[:, None] * (1 - (1 - taper) * np.linspace(0, 1, k) ** 1.5)[None]; h.points.foreach_set('radius', r.astype(np.float32).ravel()); h.materials.append(mat); o = bpy.data.objects.new(name, h); (scene or bpy.context.scene).collection.objects.link(o); return o
def subdivide(o, view=1, render=1): m = o.modifiers.new('sub', 'SUBSURF'); m.levels = view; m.render_levels = render; m.boundary_smooth = 'PRESERVE_CORNERS'; return m
def plain(name, col, rough=.85):
    N = Nodes(name); pos = N('ShaderNodeNewGeometry').outputs['Position']; n = N('ShaderNodeTexNoise', Vector=pos, Scale=900., Detail=2.); b = N('ShaderNodeBump', Strength=.6, Distance=.0004, Height=n.outputs[0]); return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=(*[float(c) for c in col], 1), Roughness=rough, Normal=b.outputs[0], Sheen_Weight=.25, Sheen_Roughness=.4).outputs[0])
def metal(name, col, rough=.34):
    """Old brass and pewter: polished where it is touched, dull and dark in the hollows."""
    N = Nodes(name); g = N('ShaderNodeNewGeometry'); n = N('ShaderNodeTexNoise', Vector=g.outputs['Position'], Scale=260., Detail=6.); f = N('ShaderNodeTexNoise', Vector=g.outputs['Position'], Scale=2600., Detail=2.); w = N('ShaderNodeMapRange', Value=g.outputs['Pointiness']); w.inputs[1].default_value = .47; w.inputs[2].default_value = .53; mx = N('ShaderNodeMix', dict(data_type='RGBA'), Factor=N.math('MULTIPLY', w.outputs[0], N.math('ADD', n.outputs[0], .35), True)); mx.inputs[6].default_value = (*[c * .28 for c in col], 1); mx.inputs[7].default_value = (*col, 1)
    b = N('ShaderNodeBump', Strength=.35, Distance=.0002, Height=N.math('ADD', n.outputs[0], N.math('MULTIPLY', f.outputs[0], .3))); return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=mx.outputs[2], Metallic=1., Roughness=N.math('ADD', rough - .12, N.math('MULTIPLY', n.outputs[0], .34)), Normal=b.outputs[0]).outputs[0])
def cloth(name, colour, height, orm, sheen=.2):
    """Woven or waxed cloth from its maps: colour, height (mm, 0.5 = flat, 4 mm across the range), roughness."""
    N = Nodes(name); c = N.tex(colour); h = N.tex(height, data=True); s = N('ShaderNodeSeparateColor', Color=N.tex(orm, data=True).outputs[0]); b = N('ShaderNodeBump', Strength=1., Distance=.001, Height=N.math('MULTIPLY', N.math('SUBTRACT', h.outputs[0], .5), 4.)); return N.surface(N('ShaderNodeBsdfPrincipled', Base_Color=c.outputs[0], Roughness=s.outputs[1], Metallic=s.outputs[2], Normal=b.outputs[0], Sheen_Weight=sheen, Sheen_Roughness=.45).outputs[0])
