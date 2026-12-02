# Merkado staging workflow

These instructions record the project owner's working agreement for this
repository.

## Supervised product work

- Work incrementally and keep each product change visible in the Merkado
  staging app at `https://merkado.datalab.ar` before moving on to another
  product increment. Do not accumulate a long sequence of unreviewed changes.
- Before each increment, tell the owner what behavior is changing and where to
  inspect it. After deploying it, report the result and wait for product
  feedback when the next step could change the user experience or product
  direction.
- Staging is CT `merkado` (`192.168.0.108`). The working clone is
  `/root/merkado/limen`; Django's deployed source is `/srv/limen/app`; Apache's
  web root is `/srv/limen/www`; the staging SQLite database is
  `/srv/limen/data/db.sqlite3`.
- When this workspace is running on CT `merkado`, operate on its staging files
  locally; do not SSH back into the same CT. Inspect the active deployment,
  preserve a database backup before migrations, run applicable checks, and
  smoke-check the staging URL after a deployment.
- Never push to `origin` and never deploy to production. GitHub work belongs on
  the `merkado` fork and its review branch.

## Paused work

- Flutter feature work is paused at the owner's request. Do not add Flutter
  features or spend time on Flutter parity until the owner explicitly resumes
  it. Keep already committed Flutter changes intact unless asked otherwise.

