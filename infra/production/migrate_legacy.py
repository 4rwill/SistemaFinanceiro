"""Migração administrativa revisável. Nunca lê/escreve a coleção financeira users."""
import argparse
import hashlib
import json
import os
from pathlib import Path

PROJECT = 'sip-finance'
OWNER = 'myHrieL7HJMwQmkfGwrU9xW4iBB2'
RUN_ID = 'legacy-20261024'


def validate_manifest(raw, expected_count, expected_digest):
    if hashlib.sha256(raw).hexdigest() != expected_digest:
        raise ValueError('O manifesto difere da lista revisada.')
    data = json.loads(raw)
    if data.get('projectId') != PROJECT or data.get('ownerUid') != OWNER:
        raise ValueError('Projeto ou proprietário incorreto.')
    users = data.get('users', [])
    if not users or len(users) != expected_count or len(users) > 100:
        raise ValueError('Quantidade de contas inesperada.')
    seen = set()
    for user in users:
        uid, email = user.get('uid', ''), user.get('email', '')
        if not uid or '/' in uid or len(uid) > 128 or uid in seen:
            raise ValueError('UID inválido ou duplicado.')
        if not isinstance(email, str) or '@' not in email or len(email) > 254:
            raise ValueError('E-mail inválido no manifesto.')
        seen.add(uid)
    return users


def plan_row(user, profile, license_data, event, timestamp):
    """Retorna apenas criações. Nunca sobrescreve um perfil ou licença existente."""
    uid = user['uid']
    writes = []
    if profile is None:
        writes.append((f'accessProfiles/{uid}', {
            'displayName': (user.get('displayName') or user['email'].split('@')[0])[:120],
            'email': user['email'], 'createdAt': timestamp, 'updatedAt': timestamp,
        }))
    if license_data is not None:
        if license_data.get('status') not in ('active', 'blocked'):
            raise ValueError(f'Licença existente inválida: {uid}')
        return writes, 'preserved_' + license_data['status']
    if event is not None:
        raise ValueError(f'Evento de migração órfão: {uid}. Revisão manual necessária.')
    event_id = f'{RUN_ID}-{uid}'
    writes.extend([
        (f'licenses/{uid}', {
            'status': 'active', 'createdAt': timestamp, 'createdBy': OWNER,
            'updatedAt': timestamp, 'updatedBy': OWNER, 'revision': 1,
            'lastEventId': event_id,
        }),
        (f'licenseEvents/{event_id}', {
            'targetUid': uid, 'action': 'grant', 'previousStatus': None,
            'newStatus': 'active', 'actorUid': OWNER, 'createdAt': timestamp, 'revision': 1,
        }),
    ])
    return writes, 'granted'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--expected-count', required=True, type=int)
    parser.add_argument('--expected-sha256', required=True)
    parser.add_argument('--apply', action='store_true', help='Sem esta opção, somente lê e mostra resumo.')
    args = parser.parse_args()
    users = validate_manifest(Path(args.manifest).read_bytes(), args.expected_count, args.expected_sha256)
    if os.environ.get('FIRESTORE_EMULATOR_HOST'):
        raise RuntimeError('Este comando administrativo exige ambiente real explícito, sem variável de emulador.')
    from google.cloud import firestore
    db = firestore.Client(project=PROJECT)
    owner_ref = db.document(f'admins/{OWNER}')
    refs = [owner_ref]
    for user in users:
        uid = user['uid']
        refs.extend([db.document(f'accessProfiles/{uid}'), db.document(f'licenses/{uid}'),
                     db.document(f'licenseEvents/{RUN_ID}-{uid}')])

    @firestore.transactional
    def migrate(transaction):
        snapshots = {s.reference.path: s for s in db.get_all(refs, transaction=transaction)}
        owner = snapshots[owner_ref.path]
        if not owner.exists or owner.to_dict().get('role') != 'owner':
            raise RuntimeError('Cadastro de proprietário não confere.')
        writes = []
        summary = {'accounts': len(users), 'profiles_created': 0, 'granted': 0,
                   'preserved_active': 0, 'preserved_blocked': 0}
        def data(path):
            snap = snapshots[path]
            return snap.to_dict() if snap.exists else None
        for user in users:
            uid = user['uid']
            profile = data(f'accessProfiles/{uid}')
            changes, status = plan_row(user, profile, data(f'licenses/{uid}'),
                                       data(f'licenseEvents/{RUN_ID}-{uid}'), firestore.SERVER_TIMESTAMP)
            summary['profiles_created'] += int(profile is None)
            summary[status] += 1
            writes.extend(changes)
        summary['documents_created'] = len(writes)
        summary['applied'] = args.apply
        if args.apply:
            for path, values in writes:
                transaction.create(db.document(path), values)
        return summary

    summary = migrate(db.transaction())
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if args.apply:
        verified = list(db.get_all([db.document(f'licenses/{u["uid"]}') for u in users]))
        print(json.dumps({'verified_licenses': len(verified),
                          'active': sum(s.exists and s.to_dict().get('status') == 'active' for s in verified),
                          'blocked': sum(s.exists and s.to_dict().get('status') == 'blocked' for s in verified)}))


if __name__ == '__main__':
    main()
