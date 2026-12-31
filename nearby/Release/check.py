"""Validate the release archive and the App Store distribution profile without logging identities."""
import datetime as dt
import os
from pathlib import Path
import plistlib
import re
import sys


def require(condition, message):
    if not condition:
        raise ValueError(message)


def identifier(value):
    require(re.fullmatch(r'[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+', value), 'Check BUNDLE_ID. Use the explicit App ID from Apple.')


def check_profile(profile, team, bundle, now):
    identifier(bundle)
    require(re.fullmatch('[A-Z0-9]{10}', team), 'Check APPLE_TEAM_ID.')
    require(profile.get('TeamIdentifier') == [team], 'Wrong team in distribution profile.')
    rights = profile.get('Entitlements', {})
    require(rights.get('application-identifier') == team + '.' + bundle, 'Wrong App ID in distribution profile.')
    require('iOS' in profile.get('Platform', []) and not profile.get('ProvisionsAllDevices')
            and 'ProvisionedDevices' not in profile and not rights.get('get-task-allow', True)
            and rights.get('beta-reports-active') is True, 'Choose App Store Connect distribution for iOS.')
    require(profile['ExpirationDate'] > now, 'Distribution profile expired. Renew it at Apple.')
    require(len(profile.get('DeveloperCertificates', [])) == 1, 'Choose one Apple Distribution certificate.')
    require(re.fullmatch('[A-Fa-f0-9-]{36}', profile['UUID']), 'Invalid provisioning profile identifier.')


def prepare(folder):
    team, bundle = os.environ['APPLE_TEAM_ID'], os.environ['BUNDLE_ID']
    profile = plistlib.loads((folder / 'profile.plist').read_bytes())
    check_profile(profile, team, bundle, dt.datetime.now(dt.timezone.utc).replace(tzinfo=None))
    (folder / 'certificate.der').write_bytes(profile['DeveloperCertificates'][0])
    (folder / 'uuid').write_text(profile['UUID'])
    options = dict(method='app-store-connect', destination='export', teamID=team, signingStyle='manual',
                   signingCertificate='Apple Distribution', provisioningProfiles={bundle: profile['UUID']},
                   manageAppVersionAndBuildNumber=False, uploadSymbols=True)
    (folder / 'ExportOptions.plist').write_bytes(plistlib.dumps(options))


def check_app(app, bundle, number, signed):
    identifier(bundle)
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    for key, value in [('CFBundleIdentifier', bundle), ('CFBundleVersion', number),
                       ('CFBundleDisplayName', 'CoachSense'), ('UIDeviceFamily', [2])]:
        require(info.get(key) == value, f'Check {key} in the app archive.')
    require(info.get('CFBundleShortVersionString') and info.get('NSLocalNetworkUsageDescription')
            and set(info.get('NSBonjourServices', [])) == {'_ciq-court._udp','_ciq-court._tcp','_ciq-field._tcp','_ciq-field._udp'}, 'Missing version or nearby permissions.')
    require(int(info['DTSDKName'].removeprefix('iphoneos').split('.')[0]) >= 26, 'Select Xcode 26 or newer.')
    require((app/'Court.html').read_bytes() == Path('App/Court.html').read_bytes(), 'Offline court missing or outdated.')
    require((app/'Football.html').read_bytes() == Path('App/Football.html').read_bytes(), 'Offline football missing or outdated.')
    require((app/'Assets.car').is_file(), 'Check the app icon catalog.')
    manifest = plistlib.loads((app/'PrivacyInfo.xcprivacy').read_bytes())
    require(any(item.get('NSPrivacyAccessedAPIType') == 'NSPrivacyAccessedAPICategoryUserDefaults' and
                'CA92.1' in item['NSPrivacyAccessedAPITypeReasons'] for item in manifest['NSPrivacyAccessedAPITypes']),
            'Check the privacy manifest.')
    if signed:
        require((app/'embedded.mobileprovision').is_file(), 'Missing distribution profile.')
    print('Verified CoachSense', info['CFBundleShortVersionString'], 'build', number, 'for iPad')


if __name__ == '__main__':
    if sys.argv[1] == 'profile':
        prepare(Path(sys.argv[2]))
    else:
        check_app(Path(sys.argv[1]), sys.argv[2], sys.argv[3], '--signed' in sys.argv)
