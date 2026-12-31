"""Build only the provider buttons this archive can use. No client secrets."""
import os
from pathlib import Path
import plistlib
import re
import sys


def configure(spec, client, apple):
    if client:
        if not re.fullmatch(r'[0-9]+-[a-zA-Z0-9-]+\.apps\.googleusercontent\.com', client):
            raise ValueError('Check GOOGLE_IOS_CLIENT_ID. Use the iOS OAuth client ID.')
        scheme = '.'.join(reversed(client.split('.')))
        spec += f'        CoachGoogleClient: "{client}"\n'
        spec += f'        CFBundleURLTypes: [{{CFBundleTypeRole: Editor, CFBundleURLSchemes: ["{scheme}"]}}]\n'
    if apple:
        spec += '''        CoachApple: true
    entitlements:
      path: Support/CoachSense.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
'''
    return spec


if __name__ == '__main__':
    if sys.argv[1] == 'signed':
        profile = plistlib.loads((Path(sys.argv[2])/'profile.plist').read_bytes())
        apple = 'Default' in profile['Entitlements'].get('com.apple.developer.applesignin', [])
        client = os.getenv('GOOGLE_IOS_CLIENT_ID', '').strip()
        print('Provider configuration • Apple', bool(apple), '• Google', bool(client))
    else:
        # Exercise both Info.plist and entitlement paths without a real identity.
        client, apple = '12345-rehearsal.apps.googleusercontent.com', True
    Path('project-release.yml').write_text(configure(Path('project.yml').read_text().rstrip()+'\n', client, apple))
