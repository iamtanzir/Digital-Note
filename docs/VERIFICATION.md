# Verification

## GPG key

- Public key in this repo: [`gpg-public-key.asc`](../gpg-public-key.asc)
- Also published by GitHub: https://github.com/iamtanzir.gpg
- Type: RSA-4096 (GPG also supports ECC/Ed25519 keys; this key is RSA)
- Fingerprint: `48890AB9 92F3 8DC1 1DB2 09EA 5EAB 260C 9CAF 0164`
- UID: `AKM Tanzir Ahmed <tanzir.iu@gmail.com>`

Import and inspect:

```bash
gpg --import gpg-public-key.asc
gpg --fingerprint 48890AB992F38DC11DB209EA5EAB260C9CAF0164
```

## Verify commits

```bash
git verify-commit HEAD
git log --show-signature -5
git log --format='%H %G? %GS'   # G = good, N = unsigned, B = bad
```

GitHub also shows a **Verified** badge on signed commits made with a key
registered on the account.

## Verify release downloads

Every release publishes `SHA256SUMS.txt` next to the binaries.

```bash
# Windows (PowerShell)
Get-FileHash DigitalNote-Windows-x64.exe -Algorithm SHA256

# Linux / macOS
sha256sum DigitalNote-* | sha256sum -c -
```

The release CI job compares every uploaded asset's server-side digest against
the locally generated checksum and fails the build on any mismatch.
