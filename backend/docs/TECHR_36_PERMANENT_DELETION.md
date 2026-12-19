# TECHR-36: Permanent account deletion

Approved scope: only a DELETED profile can be permanently removed. The existing ACTIVE-to-DELETED action retains history and reserves the name. DEAD remains read-only. The new action removes the selected profile and its Archive, Challenge weeks, study dates, tickets and Storage transactions atomically. Its name becomes available under the existing registration constraints; a new registration has a new ID and no previous history.

The confirmation identifies the profile and warns that the deletion cannot be undone in the app. Cancel makes no write. On success, reload the directory and ranking, end the selection session, and return to Login or First Launch when empty. Other profiles remain unchanged. On a rejected request, retain the dialogue and show the error; if the outcome cannot be confirmed, require a fresh server read before retrying.

Scope: live application data only, not existing backups. The local application does not authenticate profile identities; the UI targets the selected profile and the API independently enforces its status. Do not expose the local API to an untrusted network.
