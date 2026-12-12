# Security

Lagan never holds keys and never signs for a user. Every transaction is built in the server, simulated, checked by a guard, and then signed in the user's own wallet.

- API keys live only in server environment variables and never in the repository.
- The guard refuses unknown programs, a worse minimum output than quoted, extra transfers, a SOL overspend, and a missing memo.
- Public scans are rate limited per visitor and the site has a daily call budget with a kill switch.

To report an issue, open a GitHub issue without secrets, or contact the author through the GitHub profile 0xkinno.
