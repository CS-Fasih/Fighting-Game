import bpy, sys, os
z="/work/mh/"
bpy.ops.extensions.package_install_files(filepath=z+"mpfb.zip",repo="user_default",enable_on_install=True)
print("enabled",[a.module for a in bpy.context.preferences.addons if 'mpfb' in a.module])
bpy.ops.mpfb.load_pack(filepath=z+"sys.zip")
bpy.ops.wm.save_userpref()
from bl_ext.user_default.mpfb.services.locationservice import LocationService
print(LocationService.get_user_data()); d=LocationService.get_user_data(); print(os.listdir(d))
