#!/usr/bin/env python3
"""Upload the site to the OVH hosting over SFTP (run by GitHub Actions).

Credentials come from the environment (repository secrets), never from the repo.
The server key is pinned in .github/ovh_known_hosts: any other key is refused.
"""
import os
import stat
import sys

import paramiko

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
REMOTE = 'www'
SKIP = {'.git', '.github', '.gitignore', '.DS_Store', 'LEEME.md', 'apps-script'}


def upload(sftp, local, remote):
    count = 0
    for name in sorted(os.listdir(local)):
        if name in SKIP:
            continue
        src, dst = os.path.join(local, name), remote + '/' + name
        if os.path.isdir(src):
            try:
                sftp.mkdir(dst)
            except IOError:
                pass  # already there
            count += upload(sftp, src, dst)
        else:
            try:  # a symbolic link (OVH default page) must be removed, not written through
                if stat.S_ISLNK(sftp.lstat(dst).st_mode):
                    sftp.remove(dst)
            except IOError:
                pass
            sftp.put(src, dst)
            sftp.chmod(dst, 0o644)
            count += 1
    return count


def main():
    host = os.environ.get('OVH_HOST', '')
    user = os.environ.get('OVH_USER', '')
    password = os.environ.get('OVH_PASSWORD', '')
    if not (host and user and password):
        sys.exit('Missing OVH_HOST, OVH_USER or OVH_PASSWORD: add them as repository secrets.')
    client = paramiko.SSHClient()
    client.load_host_keys(os.path.join(HERE, 'ovh_known_hosts'))
    client.set_missing_host_key_policy(paramiko.RejectPolicy())
    client.connect(host, 22, user, password, look_for_keys=False, allow_agent=False, timeout=30)
    sftp = client.open_sftp()
    root = sftp.normalize('.') + '/' + REMOTE
    print(upload(sftp, SITE, root), 'files uploaded')
    client.close()


if __name__ == '__main__':
    main()
