"""Verify standalone APK contents without installing it on a phone."""
from pathlib import Path
import hashlib,sys,zipfile,struct
apk=Path(sys.argv[1])
assert apk.is_file(),f'Missing APK: {apk}'
with zipfile.ZipFile(apk) as z:
 assert z.testzip() is None,'APK ZIP integrity check failed'
 names=z.namelist()
 bundle=z.read('assets/index.android.bundle')
 assert len(bundle)>100000,'Embedded application bundle is missing or empty'
 assert b'dayzero-flashcode-2026' in bundle,'Production Firebase project is absent from the bundle'
 for abi in ['arm64-v8a','armeabi-v7a']:
  libs=[n for n in names if n.startswith(f'lib/{abi}/')]
  assert any(n.endswith('/libreactnative.so') for n in libs),f'Missing React Native library for {abi}'
  assert any('hermes' in n for n in libs),f'Missing Hermes library for {abi}'
  assert any('worklets' in n for n in libs),f'Missing Worklets library for {abi}'
 for name in names:
  if not (name.startswith('lib/arm64-v8a/') and name.endswith('.so')): continue
  with z.open(name) as lib: header=lib.read(65536)
  assert header[:4]==b'\x7fELF',f'Invalid ELF: {name}'
  endian='<' if header[5]==1 else '>'
  assert header[4]==2,f'Expected ELF64: {name}'
  phoff=struct.unpack_from(endian+'Q',header,32)[0]
  entsize,number=struct.unpack_from(endian+'HH',header,54)
  assert phoff+entsize*number<=len(header),f'ELF program headers exceed verification buffer: {name}'
  for i in range(number):
   pos=phoff+i*entsize
   if struct.unpack_from(endian+'I',header,pos)[0]!=1: continue
   offset,address=struct.unpack_from(endian+'QQ',header,pos+8)
   alignment=struct.unpack_from(endian+'Q',header,pos+48)[0]
   assert alignment>=16384 and (offset-address)%16384==0,f'ELF lacks 16 KiB page alignment: {name}'
 dex=b''.join(z.read(n) for n in names if n.endswith('.dex'))
 assert b'Lapp/dayzero/focus/DayZeroFocusModule;' in dex,'Custom focus module is absent'
 print(f'PASS: ZIP integrity, {len(bundle):,}-byte embedded app bundle, production Firebase configuration, ARM64/ARM32 native libraries, 16 KiB ARM64 ELF alignment and focus module.')
print(f'APK: {apk.resolve()}')
print(f'Bytes: {apk.stat().st_size}')
print(f'SHA256: {hashlib.file_digest(apk.open("rb"),"sha256").hexdigest()}')
