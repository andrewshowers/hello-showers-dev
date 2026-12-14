# Looking after the site

## Did the guestbook load?

I can open the home page, click around the rack, and read about my
projects without ever asking Supabase for anything. So if I want to know
whether the database is working, the home page is a pretty crappy test.

[Once a day](../.github/workflows/availability.yml), GitHub opens the
guestbook in Chromium, waits for the list of entries, and looks for the
sign-in button. An empty list is fine. The check doesn't sign in or leave
a message. To try it yourself, [install Chromium](../README.md#run-it-on-your-computer)
and run `node scripts/check-live.mjs`.

If the check fails, I'd open the guestbook myself and look at which step
failed in GitHub Actions. Did GitHub even get as far as opening the page?
If it did, I'd check the last deploy and see whether Supabase paused the
project. If I want an email when a run fails, that's in my GitHub
notification settings.

If things have been quiet for a while, I'd check the date of the last
run. [GitHub disables scheduled workflows in
public repos after 60 days of inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
I can turn it back on under **Actions → Guestbook availability → Enable workflow**.

## What Git can't bring back

I can rebuild the guestbook table from the migrations in this repo. It'll
even have the right rules about who can edit what. It'll also be empty.

I can recreate my website if I have to. I might be a little annoyed, but it
wouldn't be the end of the world. I can't recreate the messages people leave
me, so I'd prefer to have a backup of those (if there aren't any messages on
the site by the time you're reading this, that's super embarrassing ngl).

That's why I have a [script](../scripts/export-data.sh) to save the
guestbook entries, comments, and likes. The list of posts and projects is
already in Git.

### What's in the file?

To see what gets saved, try a local export from the project directory.
On Linux you'll need Node 24, Docker, Bash, and the project's dependencies.

```sh
npm run test:db
mkdir -p "$HOME/private-backups/hello"
npm run export:data -- local "$HOME/private-backups/hello"
```

Even if nobody's signed the guestbook, there's a line in the dated SQL
file that starts with `COPY "public"."guestbook"`. The script checks for
a `COPY` line for each of the three tables before it saves the file.
Whether I can get every message back is a different question.

For the real site, I'd first check which Supabase project I've linked.
Then I'd change one word in that last command.

```sh
npm run export:data -- hosted "$HOME/private-backups/hello"
```

`hosted` tells the script where to read from. The file still ends up on
my computer. It includes who liked what, so I keep it outside this public
repo, somewhere private and encrypted.

The script stops there. I'd have my backup system run it before copying
the directory and let me know if the export failed or today's file was
missing. I'd start with seven daily copies and four weekly ones, with a
copy off site.

### Can I get a message back?

Having a backup is great. Finding out that your backup doesn't work when you
actually need it is... less great.

The export includes the ID of the person who wrote each message, but it
leaves out their Supabase Auth account, the project settings, and the email
templates.

Normally Postgres checks that the account exists. The SQL file from the
Supabase CLI contains `SET session_replication_role = replica`, which
[turns off foreign key checks](https://www.postgresql.org/docs/current/runtime-config-client.html#GUC-SESSION-REPLICATION-ROLE)
during the import. That means I could get every message back and still
have messages that belong to nobody. A successful import alone wouldn't
tell me.

### My notes for a practice restore

I'd use made-up data and two disposable databases for this. These notes
assume I've already set both up and have `psql` installed.

1. In the first database, I'd give one test visitor a guestbook entry,
   a comment, and a like. I'd jot down the IDs and messages before running
   the local export above.
2. The second database needs the same migrations, item IDs, and test
   visitor ID. The guestbook, comments, and likes should all be empty.
3. Before importing anything, I'd check where `psql` is going to connect.
   In this example, `hello_restore` stands for a service I've configured
   in `psql` for the second database. The file is the local export from
   step 1.

   ```sh
   psql -X -v ON_ERROR_STOP=1 --single-transaction -d service=hello_restore -f /path/to/export.sql
   ```

4. I'd compare the messages and the like with my notes. Do the IDs match
   the visitor and the right post or project? Can that visitor edit the
   comment and add a second one? That's a much better test than counting
   the rows.

When I'm done with the local Supabase stack, I stop it with `npm run db:stop`.
