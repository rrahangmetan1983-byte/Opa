"""Blender 4.5: decorative reliefs after NMM 056129 / 113408 and family drawings."""
import bpy, math, struct
from math import sin,cos,pi
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
out=root/'assets'/'insignia'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=18
scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=scene.render.resolution_y=640
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.5,.51,.55)
scene.view_settings.view_transform='AgX'
bpy.ops.object.camera_add(location=(0,0,9))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=4.4
for pos,power,size in [((-3,4,5),430,3),((4,1,2),260,2),((0,-4,4),140,4)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.shape='DISK'
    lamp.data.size=size
    lamp.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
mats=[]
for name,rgb in [('Goud',(.47,.245,.096)),('Licht',(.87,.56,.27)),('Patina',(.135,.062,.025)),('Schaduw',(.019,.007,.003)),('Rood',(.53,.023,.012)),('Ivoor',(.76,.67,.5)),('Blauw',(.017,.041,.14)),('Oud zilver',(.32,.276,.218)),('Grafiet',(.08,.069,.056)),('Zilver',(.67,.58,.45))]:
    m=bpy.data.materials.new(name);m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Metallic'].default_value=.1 if 4<=len(mats)<=6 else .76
    shader.inputs['Roughness'].default_value=.31
    mats.append(m)
def finish(mat,bevel=0):
    ob=bpy.context.object
    ob.data.materials.append(mats[mat])
    if bevel:
        mod=ob.modifiers.new('Rand','BEVEL');mod.width=bevel;mod.segments=2
    return ob
def poly(points,z,depth,mat=0,bevel=.02):
    n=len(points)
    mesh=bpy.data.meshes.new('Reliëf')
    mesh.from_pydata([(x,y,h) for h in (z-depth,z) for x,y in points],[],
                     [list(range(n)),list(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    ob=bpy.data.objects.new('Reliëf',mesh)
    bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob
    import bmesh
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
    finish(mat,bevel)
def line(points,z,r=.03,mat=1,closed=False):
    data=bpy.data.curves.new('Gravure','CURVE');data.dimensions='3D';data.bevel_depth=r;data.bevel_resolution=0;data.use_fill_caps=True
    path=data.splines.new('POLY');path.points.add(len(points)-1)
    for p,(x,y) in zip(path.points,points):p.co=(x,y,z,1)
    path.use_cyclic_u=closed
    ob=bpy.data.objects.new('Gravure',data);bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob
    finish(mat)
def ellipse(x,y,rx,ry,n=36):
    return [(x+rx*cos(i*2*pi/n),y+ry*sin(i*2*pi/n)) for i in range(n)]
def disc(x,y,rx,ry,z,mat):
    poly(ellipse(x,y,rx,ry,36 if rx>.1 else 10),z,.045,mat,min(.01,rx*.15) if rx>.1 else 0)
def export(name):
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'scripts'/(name+'.blend')))
    deps=bpy.context.evaluated_depsgraph_get()
    with (out/(name+'.bin')).open('wb') as stream:
        for obj in list(scene.objects):
            if obj.type not in ('MESH','CURVE','FONT'):continue
            ev=obj.evaluated_get(deps)
            mesh=ev.to_mesh();mesh.calc_loop_triangles()
            mat=mats.index(obj.data.materials[0])
            for tri in mesh.loop_triangles:
                normal=(obj.matrix_world.to_3x3()@tri.normal).normalized()
                for index in tri.vertices:
                    v=obj.matrix_world@mesh.vertices[index].co
                    stream.write(struct.pack('<hhhbbbB',*(round(c*10000) for c in v),*(round(c*127) for c in normal),mat))
            ev.to_mesh_clear()
    for obj in list(scene.objects):
        if obj.type in ('MESH','CURVE','FONT'):bpy.data.objects.remove(obj,do_unlink=True)
def relief(rows,mat):
    cols=len(rows[0])
    faces=[]
    for i in range(len(rows)-1):
        for j in range(cols-1):
            k=i*cols+j
            faces.append((k,k+1,k+1+cols,k+cols))
    mesh=bpy.data.meshes.new('Drijfwerk')
    mesh.from_pydata([pt for row in rows for pt in row],[],faces)
    ob=bpy.data.objects.new('Drijfwerk',mesh)
    bpy.context.collection.objects.link(ob)
    mesh.materials.append(mats[mat])
def bez(points):
    import mathutils.geometry as g
    return [tuple(v) for i in range(0,len(points)-1,3) for v in g.interpolate_bezier(*[Vector(p) for p in points[i:i+4]],10)[:-1]]+[points[-1]]
# Speld: contour en ingeslagen lijnen van de tekening op het certificaat.
def outline(points,z,mat=7):
    poly(points,z,.105,mat,.012)
    line(points,z+.01,.018,8,True)
outline([(-2.01,1.88),(-1.93,1.98),(-1.76,1.82),(-1.69,1.82),(-1.25,1.38),(-1.19,1.38),(-.41,.56),(.79,-.56),(.99,-.67),(1.04,-.73),(1.29,-.86),(2.02,-1.37),(1.62,-1.81),(.87,-.96),(.74,-.90),(.52,-.96),(.29,-.71),(.37,-.63),(-1.40,1.13),(-1.37,1.20),(-1.81,1.7),(-1.8,1.74)],.04)
line([(-1.95,1.9),(-1.3,1.24),(-.44,.42)],.076,.021,9)
line([(-1.36,1.16),(-1.21,1.32),(-.42,.51)],.07,.024,8)
line([(-1.74,1.67),(-1.62,1.8)],.07,.02,8)
line([(.77,-.73),(1.18,-.97),(1.91,-1.42)],.075,.022,9)
line([(.88,-.92),(1.62,-1.73),(1.94,-1.4)],.072,.022,8)
outline([(-1.53,-1.41),(-1.67,-1.27),(-1.15,-.72),(-1.08,-.78),(1.15,1.56),(1.71,1.85),(1.45,1.23),(-.94,-.96),(-.87,-1.02),(-1.26,-1.48)],.16)
line([(-1.53,-1.3),(1.29,1.39),(1.61,1.75)],.189,.028,8)
line([(-1.48,-1.4),(-.98,-.95),(1.29,1.29)],.19,.021,9)
for i in range(5):
    u=-1.52+.08*i
    line([(u-.06,u+.24),(u+.09,u+.08)],.19,.017,8)
loop=bez([(-1.15,-.67),(-1.26,-1.03),(-.65,-1.2),(-1.04,-1.67),(-1.36,-2.03),(-1.92,-1.86),(-1.76,-1.5),(-1.66,-1.18),(-1.28,-1.17),(-1.15,-.67)])
line(loop,.21,.066,8);line(loop,.258,.026,9)
line(bez([(-1.29,-1.08),(-.84,-1.56),(-1.6,-1.89),(-1.55,-1.49)]),.225,.033,7)
# Elliptical brim with turned edge, crown and recessed ventilation holes.
disc(.04,.04,1.18,.53,.31,8)
for i in range(4):
    line(ellipse(.04,.04,1.17-.045*i,.525-.031*i),.32+.009*i,.02,7 if i%2 else 8,True)
disc(.04,-.145,1.025,.325,.36,7)
line(ellipse(.04,-.145,1.03,.319),.38,.024,9,True)
line(ellipse(.04,.04,1.18,.54),.34,.024,9,True)
rows=[]
for y,rx,depth in [(.04,.622,.19),(.17,.61,.21),(.49,.57,.23),(.64,.53,.2),(.76,.42,.18),(.818,.31,.135),(.834,.17,.08),(.869,.006,.025)]:
    rows.append([(.04+rx*sin(a*pi/32),y+.081*min(1,rx/.4)*(1-cos(a*pi/32)),.41+depth*cos(a*pi/32)) for a in range(-16,17)])
relief(rows,7)
for y,mat,r in [(.02,8,.042),(.065,7,.046),(.134,8,.024),(.164,9,.014)]:
    line([(.04+.615*sin(a*pi/32),y+.1*(1-cos(a*pi/32))) for a in range(-16,17)],.65,r,mat)
for x,y in [(-.12,.554),(.21,.554),(.043,.312)]:
    disc(x,y,.069,.061,.655,9);disc(x,y,.047,.046,.669,3)
for sign in [-1,1]:
    for j in range(5):
        line([(.04+sign*.57,.23+j*.06),(.04+sign*.45,.195+j*.06)],.57,.009,8)
line(bez([(-.39,.76),(-.22,.865),(.19,.872),(.4,.78)]),.55,.016,9)
if '--medal-only' not in __import__('sys').argv: export('speld')
else:
    for ob in list(scene.objects):
        if ob.type in ('MESH','CURVE','FONT'): bpy.data.objects.remove(ob,do_unlink=True)

# Orde en Vrede. Profile, folded ribbon and hardware follow the supplied close-ups.
scene.render.resolution_x=scene.render.resolution_y=1000
scene.render.use_persistent_data=False
Y=-.96
R=1.115
def label(text,x,y,z,size,mat=1,angle=0):
    bpy.ops.object.text_add(location=(x,y,z))
    ob=finish(mat)
    ob.rotation_euler.z=angle
    ob.data.body=text
    ob.name='Reliëf '+text
    ob.data.size=size
    ob.data.align_x='CENTER'
    ob.data.align_y='CENTER'
    ob.data.extrude=.008
    ob.data.bevel_depth=.0025
    ob.data.bevel_resolution=0
    ob.data.resolution_u=4
    return ob

# Grosgrain cloth with 9 vertical stripes and actual transverse ridges.
stripes=[4,5,6,5,4,5,6,5,4]
for i,mat in enumerate(stripes):
    x=-1.24+2.48*i/9
    x2=-1.24+2.48*(i+1)/9
    rows=[]
    for j in range(261):
        y=-1.18+j*.0125
        z=-.076+(.005 if j%2 else -.005)
        rows.append([(x,y,z),(x2,y,z)])
    relief(rows,mat)
    poly([(x,-1.18),(x2,-1.18),(x2,2.07),(x,2.07)],-.084,.042,mat,.001)
for sign in [-1,1]:
    def side(points):return [(sign*x,y) for x,y in points]
    poly(side([(0,-.96),(1.24,-1.08),(1.24,-1.25),(.862,-1.795),(0,-2.047)]),-.047,.03,4,.016)
    poly(side([(0,-1.1),(1.06,-.99),(.91,-1.47),(0,-1.831)]),-.035,.013,5,.008)
    poly(side([(0,-1.14),(.67,-1.08),(.415,-1.51),(0,-1.65)]),-.022,.01,6,.005)
    for j in range(43):
        f=j/43
        line(side([(.86*f,-2.04+.25*f),(.77*f,-1.79+.225*f)]),-.04,.005,4)
        line(side([(1.235-.37*f,-1.24-.535*f),(1.02-.27*f,-1.14-.41*f)]),-.04,.005,4)
    for j in range(44):
        y=-1.1+.071*j
        line(side([(1.184,y),(1.184,y+.034)]),-.061,.004,5)
# Independent embossed clasps in photograph order, newest at the top.
for i,year in enumerate((1949,1948,1947,1946)):
    y=1.814-.361*i
    def bar(x,dy):return (x,y+dy)
    def rim(w,h):
        return [bar(w-.061,h),bar(w-.017,h*.72),bar(w,0),bar(w-.017,-h*.72),bar(w-.061,-h),
                bar(-w+.061,-h),bar(-w+.017,-h*.72),bar(-w,0),bar(-w+.017,h*.72),bar(-w+.061,h)]
    poly(rim(.955,.166),.055,.122,2,.02)
    poly(rim(.939,.155),.082,.054,0,.018)
    line(rim(.892,.12),.086,.008,2,True)
    line(rim(.905,.132),.088,.006,1,True)
    for sign in (-1,1):
        def motif(points):return [bar(sign*x,dy) for x,dy in points]
        line(motif([(.823,-.096),(.823,.096)]),.115,.019,1)
        for k in range(-4,5):
            line(motif([(.86,k*.019),(.916-.002*k*k,k*.022)]),.097,.005,0)
        for t in (1,-1):
            line(bez(motif([(.818,.099*t),(.675,.146*t),(.616,.045*t),(.698,.044*t)])),.109,.014,1)
            disc(sign*.817,y+.098*t,.022,.021,.129,1)
        poly(motif([(.686,0),(.62,.052),(.551,0),(.62,-.052)]),.111,.025,1,.007)
        line(motif([(.57,0),(.664,0)]),.126,.006,0)
    for z,mat,dx in [(.09,2,.007),(.111,1,0)]:
        ob=label(str(year),dx,y-.005,z,.247,mat)
        ob.data.space_character=1.12
        ob.data.offset=.003
        ob.scale.x=1.16

# Folded bronze star with alternating faces and sharp central ridges.
def surface(points,mat):
    mesh=bpy.data.meshes.new('Facet')
    mesh.from_pydata(points,[],[tuple(range(len(points)))])
    ob=bpy.data.objects.new('Sterpunt',mesh)
    bpy.context.collection.objects.link(ob)
    mesh.materials.append(mats[mat])
for i in range(8):
    a=pi*i/4
    def ray(x,y):return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)+Y)
    length=R if i!=2 else .72
    tip=ray(length,0)
    left=ray(.58,.241);right=ray(.58,-.241)
    poly([ray(.05,0),right,tip,left],.063,.095,2,.008)
    surface([(*ray(0,0),.145),(*right,.072),(*tip,.076)],0)
    surface([(*ray(0,0),.145),(*tip,.076),(*left,.072)],0)
    line([right,tip,left],.077,.007,0)
    line([ray(.425,0),tip],.108,.005,0)

# Crown, suspension, beadwork and scalloped band.
poly([(-.063,.26),(.063,.26),(.063,.625),(-.063,.625)],.071,.095,0,.018)
for y in (.294,.32,.49):line([(-.074,y),(.074,y)],.088,.014,1)
def band(x):return -.145-.052*(x/.39)**2
poly([(-.374,-.283),(-.505,.133),(-.448,.23),(-.28,.27),(0,.31),(.28,.27),(.448,.23),(.505,.133),(.374,-.283)],.122,.05,2,.012)
for i in range(-17,18):
    x=.024*i
    line([(x,-.062),(x,.192-.44*x*x)],.127,.004,0)
for i in range(-2,3):
    x=i*.19
    pts=bez([(x*.89,-.061),(x*1.35,.17),(x*1.29,.269-.42*x*x),(x*.4,.283-.26*x*x)])
    line(pts,.157,.034,0)
    line(pts,.184,.011,1)
    for j in (1,2,3,4,5,6,7):
        u,v=pts[j];disc(u,v,.013,.013,.207,1)
    for dx,dy in [(-.03,0),(.03,0),(0,.039)]:
        disc(x*.9+dx,-.054+dy,.022,.022,.19,1)
for x in [-.27,-.09,.09,.27]:
    line([(x,-.11),(x,-.034)],.193,.012,0)
    disc(x,-.027,.023,.032,.205,1)
for k in range(3):
    line([(j*.018,band(j*.018)+.028-.05*k) for j in range(-21,22)],.164,.036,0)
for dy in (.06,-.104):
    line([(j*.018,band(j*.018)+dy) for j in range(-21,22)],.2,.009,1)
for x in [-.30,-.15,0,.15,.30]:
    y=band(x)-.02
    poly([(x-.043,y),(x,y+.026),(x+.043,y),(x,y-.026)],.218,.026,1,.005)
    disc(x+.061,y,.011,.011,.215,1)
disc(0,-.285,.125,.043,.202,3)
for i in range(-3,4):line([(i*.011,-.32),(i*.011,-.25)],.215,.007,0)
# Crossed motifs on the face.
for sign in (-1,1):
    def mirror(points):return [(sign*x,y) for x,y in points]
    poly(mirror([(-.649,-.275),(-.465,-.306),(.16,-.482),(.127,-.551),(-.496,-.369)]),.231,.04,0,.009)
    line(mirror([(-.612,-.293),(.14,-.502)]),.243,.009,1)
    line(mirror([(.15,-.516),(.472,-.603)]),.256,.036,2)
    for j in range(11):
        x=.141+.027*j
        y=-.516-(x-.15)*.29
        line(mirror([(x,y-.04),(x+.022,y+.04)]),.283,.009,0)
    line(mirror([(.105,-.568),(.152,-.435)]),.298,.017,1)
    disc(sign*.477,-.612,.044,.035,.288,0)

# Raised lettering and interwoven script on a finely lined medallion.
disc(0,Y,.45,.45,.296,2)
disc(0,Y,.435,.435,.32,0)
for radius,mat in [(.44,1),(.304,2),(.29,1)]:
    line(ellipse(0,Y,radius,radius,72),.334,.01,mat,True)
disc(0,Y,.28,.28,.349,2)
for i in range(-16,17):
    y=i*.016
    x=math.sqrt(.277**2-y*y)
    line([(-x,Y+y),(x,Y+y)],.353,.004,0)
for i,ch in enumerate('ORDE·VREDE'):
    a=pi*.96-i*pi*.92/9
    label(ch,.37*cos(a),Y+.37*sin(a),.341,.124,1,a-pi/2)
for sign in (-1,1):
    swoop=bez([(-.111,.241),(-.131,.175),(-.019,-.16),(-.091,-.213),(-.232,-.277),(-.085,.06),(.016,.167),(.069,.256),(.008,.296),(-.015,.207)])
    line([(x*sign,Y+y) for x,y in swoop],.379,.014,1)
    curl=bez([(.182,.189),(.245,.039),(.184,.009),(.134,.058)])
    line([(x*sign,Y+y) for x,y in curl],.379,.013,1)
poly([(-.058,Y-.266),(.058,Y-.266),(.058,Y-.682),(0,Y-.72),(-.058,Y-.682)],.36,.06,0,.019)
line(ellipse(-.133,Y-.365,.053,.08,18),.379,.017,1,True)
line([(-.22,Y-.334),(-.141,Y-.368)],.385,.009,1)
export('ereteken')
