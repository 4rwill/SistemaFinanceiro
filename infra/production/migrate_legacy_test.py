import hashlib
import json
import unittest
from migrate_legacy import validate_manifest, plan_row, PROJECT, OWNER


class MigrationTest(unittest.TestCase):
    def setUp(self):
        self.user = {'uid': 'fictitious', 'email': 'fictitious@example.test'}

    def test_new_account_has_profile_license_and_audit(self):
        writes, status = plan_row(self.user, None, None, None, 'SERVER_TIMESTAMP')
        self.assertEqual(status, 'granted')
        self.assertEqual(len(writes), 3)
        self.assertTrue(all(not path.startswith('users/') for path, _ in writes))
        self.assertEqual(writes[1][1]['lastEventId'], writes[2][0].split('/')[1])

    def test_active_is_preserved_and_retry_is_idempotent(self):
        self.assertEqual(plan_row(self.user, {}, {'status': 'active'}, {}, None), ([], 'preserved_active'))

    def test_blocked_is_not_reactivated(self):
        writes, status = plan_row(self.user, None, {'status': 'blocked'}, None, None)
        self.assertEqual(status, 'preserved_blocked')
        self.assertEqual([p for p, _ in writes], ['accessProfiles/fictitious'])

    def test_orphan_event_aborts(self):
        with self.assertRaises(ValueError):
            plan_row(self.user, None, None, {}, None)

    def test_invalid_existing_license_aborts(self):
        with self.assertRaises(ValueError):
            plan_row(self.user, None, {'status': 'invalid'}, None, None)

    def test_manifest_is_bound_to_review(self):
        raw = json.dumps({'projectId': PROJECT, 'ownerUid': OWNER, 'users': [self.user]}).encode()
        digest = hashlib.sha256(raw).hexdigest()
        self.assertEqual(validate_manifest(raw, 1, digest), [self.user])
        with self.assertRaises(ValueError):
            validate_manifest(raw, 25, digest)
        with self.assertRaises(ValueError):
            validate_manifest(raw, 1, 'invalid')


if __name__ == '__main__':
    unittest.main()
