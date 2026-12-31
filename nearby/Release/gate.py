"""Fail closed before a signing job is queued. Read GitHub's public environment metadata only."""
import json
import subprocess


def gate(env, branches):
    rules = env.get('protection_rules', [])
    reviewers = [(item['type'], item['reviewer'].get('login'))
                 for rule in rules if rule['type'] == 'required_reviewers' and not rule.get('prevent_self_review')
                 for item in rule['reviewers']]
    return (reviewers == [('User', 'CoachCDubb')] and env.get('can_admins_bypass') is False
            and (env.get('deployment_branch_policy') or {}).get('custom_branch_policies') is True
            and branches.get('total_count') == 1
            and [(row['name'],row.get('type')) for row in branches['branch_policies']] == [('main','branch')])


if __name__ == '__main__':
    def metadata(suffix=''):
        path = 'repos/CoachCDubb/CoachIQIQ/environments/testflight' + suffix
        return json.loads(subprocess.check_output(['gh','api',path]))
    if not gate(metadata(),metadata('/deployment-branch-policies')):
        raise SystemExit('Check the testflight environment. Require CoachCDubb review, allow self-review, disable admin bypass and allow only the main branch.')
    print('Verified main-only TestFlight environment with owner review.')
