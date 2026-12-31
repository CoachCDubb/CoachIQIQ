#!/bin/bash
set -euo pipefail
umask 077
work=${1:?Expected a private signing directory}
: "${P12_PASS:?Missing temporary keychain password}"
# -checkend writes a status message in place of certificate output on OpenSSL.
openssl x509 -inform der -in "$work/certificate.der" -checkend 0 -noout
openssl x509 -inform der -in "$work/certificate.der" -out "$work/cert.pem"
# Apple Security.framework expects legacy PKCS12 encodings on some runners.
openssl pkcs12 -export -inkey "$work/private.pem" -in "$work/cert.pem" -out "$work/sign.p12" \
  -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout env:P12_PASS
