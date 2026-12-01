#!/bin/sh
set -eu

mkdir -p secrets
umask 077
test -f secrets/db_password.txt || openssl rand -base64 36 > secrets/db_password.txt
test -f secrets/jwt_secret.txt || openssl rand -base64 48 > secrets/jwt_secret.txt
test -f secrets/refresh_secret.txt || openssl rand -base64 48 > secrets/refresh_secret.txt
test -f secrets/seed_parent_password.txt || openssl rand -base64 18 > secrets/seed_parent_password.txt

# The parent directory remains root-only on the server. Compose bind-mounted
# secret files must be readable by the non-root application user in-container.
chmod 700 secrets
chmod 644 secrets/*.txt
