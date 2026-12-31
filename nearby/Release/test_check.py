from datetime import datetime, timedelta
from pathlib import Path
import plistlib
import tempfile
import os
import subprocess
import unittest

from gate import gate
from providers import configure
from check import check_app, check_profile


class ProviderTest(unittest.TestCase):
    def test_legacy_and_configured(self):
        base = Path('project.yml').read_text()
        self.assertEqual(configure(base, '', False), base)
        spec = configure(base, '123-coach.apps.googleusercontent.com', True)
        self.assertIn('com.googleusercontent.apps.123-coach', spec)
        self.assertIn('com.apple.developer.applesignin', spec)
        self.assertNotIn('CoachApple', configure(base, '123-coach.apps.googleusercontent.com', False))
        with self.assertRaises(ValueError):
            configure(base, 'not-an-id', True)


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.team, self.bundle = 'TEAM123456', 'com.example.court'
        self.now = datetime(2026, 1, 1)
        self.profile = dict(TeamIdentifier=[self.team], Platform=['iOS'], UUID='12345678-1234-1234-1234-123456789ABC',
                            DeveloperCertificates=[b'test'], ExpirationDate=self.now + timedelta(days=10),
                            Entitlements={'application-identifier': self.team+'.'+self.bundle,
                                          'get-task-allow': False, 'beta-reports-active': True})

    def test_gate(self):
        env = dict(protection_rules=[dict(type='required_reviewers',prevent_self_review=False,
                         reviewers=[dict(type='User',reviewer={'login':'CoachCDubb'})])],
                   can_admins_bypass=False, deployment_branch_policy={'custom_branch_policies':True})
        branches = dict(total_count=1,branch_policies=[dict(name='main',type='branch')])
        self.assertTrue(gate(env,branches))
        for patch in [dict(protection_rules=[]),dict(can_admins_bypass=True),dict(deployment_branch_policy=None)]:
            self.assertFalse(gate({**env,**patch},branches))
        self.assertFalse(gate(env,{**branches,'total_count':2}))
        self.assertFalse(gate(env,{**branches,'branch_policies':[dict(name='main',type='tag')]}))

    def test_distribution(self):
        check_profile(self.profile, self.team, self.bundle, self.now)

    def test_invalid_profiles(self):
        for patch in [dict(TeamIdentifier=['OTHER']), dict(Platform=['tvOS']), dict(ProvisionedDevices=['ipad']),
                      dict(ExpirationDate=self.now), dict(ProvisionsAllDevices=True), dict(DeveloperCertificates=[]),
                      dict(UUID='../escape'), dict(Entitlements={})]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                check_profile({**self.profile, **patch}, self.team, self.bundle, self.now)

    def test_wrong_app_or_debugging(self):
        for patch in [{'application-identifier':'TEAM123456.*'}, {'get-task-allow':True}, {'beta-reports-active':False}]:
            with self.assertRaises(ValueError):
                check_profile({**self.profile, 'Entitlements': {**self.profile['Entitlements'], **patch}},
                              self.team, self.bundle, self.now)

    def test_temporary_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            env = dict(os.environ, P12_PASS='ephemeral-example-only')
            subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=Example',
                            '-keyout',root/'private.pem','-outform','DER','-out',root/'certificate.der',
                            '-days','1'], check=True,stderr=subprocess.DEVNULL)
            subprocess.run(['bash','Release/identity.sh',tmp],env=env,check=True)
            subprocess.run(['openssl','pkcs12','-in',root/'sign.p12','-passin','env:P12_PASS','-noout'],
                           check=True,env=env)

    def test_archive(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ['Court.html','Football.html','PrivacyInfo.xcprivacy']:
                (root/name).write_bytes((Path('App')/name).read_bytes())
            (root/'Assets.car').touch()
            info = dict(CFBundleIdentifier=self.bundle, CFBundleVersion='108', CFBundleShortVersionString='0.8',
                        CFBundleDisplayName='CoachSense', UIDeviceFamily=[2], DTSDKName='iphoneos26.1',
                        NSLocalNetworkUsageDescription='To pair.', NSBonjourServices=['_ciq-court._tcp','_ciq-court._udp','_ciq-field._tcp','_ciq-field._udp'])
            (root/'Info.plist').write_bytes(plistlib.dumps(info))
            check_app(root, self.bundle, '108', False)
            with self.assertRaises(ValueError):
                check_app(root, self.bundle, '108', True)
            for patch in [dict(UIDeviceFamily=[1]),dict(CFBundleVersion='1'),dict(DTSDKName='iphoneos18.0'),
                          dict(NSBonjourServices=[]),dict(CFBundleIdentifier='com.example.another')]:
                (root/'Info.plist').write_bytes(plistlib.dumps({**info, **patch}))
                with self.assertRaises(ValueError):
                    check_app(root, self.bundle, '108', False)


if __name__ == '__main__':
    unittest.main()
