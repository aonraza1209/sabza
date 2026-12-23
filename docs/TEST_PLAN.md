# Test plan

End-to-end, at phone and desktop width, each added with its screen:

1. Sign up, verify, create a household
2. Log in, reset a password
3. Add a plant with its care schedule
4. Mark watering done and see the next date
5. Choose "Still wet" and see the check return in two days
6. Log a repot and see fertiliser pause
7. Invite a member, who then logs care
8. Export data
9. Delete the account

**Reference test (open):** replay the tracker's log and get the same due dates. Needs 2-3 weeks of real entries: Log > Copy as CSV.

**Database tests:** `supabase/tests`. Every new table ships with its isolation test.

**Manual:** log care offline on one device, then sync with a second.
