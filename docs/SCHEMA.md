# The database, version 5

Made by `npm run build` from `crm/shared/model.js`, which is the only place a field is defined. Every record also has a
permanent `id`, a `version`, an `archived` flag and `updated_at`.

Beside the records there are five more tables: `changes` (one row per save), `revisions` (the full record after each save, which
cannot be rewritten), `counters` (the last number used for each kind), `settings`, and `kept` (answers worked out once for each
change and day).

## firms

Firm. IDs start with F.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 120 | yes | 1 |
| kind | Kind | bulge (Bulge bracket), elite (Elite boutique), middle (Middle market), bank (Bank), boutique (Boutique), credit (Private credit), equity (Private equity), hedge (Hedge fund), asset (Asset manager), company (Company), program (From a program), school (School), public (Public sector), other (Other) |  | 1 |
| tier | Tier | whole number, 1 to 3 |  | 1 |
| parent | Part of | link to firms |  | 1 |
| cap | Applications allowed per cycle | whole number, 1 to 20 |  | 1 |
| aliases | Other names, separated by commas | text, up to 400 |  | 1 |
| notes | Notes | long text, up to 4000 |  | 1 |
| why | Why it is on the list | long text, up to 1200 |  | 3 |
| offices | Offices to focus on | text, up to 200 |  | 3 |
| groups | Groups that fit | text, up to 300 |  | 3 |
| target | People to know before it opens | whole number, 0 to 30 |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## cycles

Recruiting cycle. IDs start with Y.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 80 | yes | 1 |
| kind | Kind | summer (Summer), full_time (Full time), off_cycle (Off cycle), other (Other) | yes | 1 |
| active | Active | yes or no |  | 1 |

## people

Person. IDs start with C.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 120 | yes | 1 |
| firm | Firm | link to firms |  | 1 |
| title | Title | text, up to 160 |  | 1 |
| team | Group | text, up to 160 |  | 1 |
| office | Office | text, up to 80 |  | 1 |
| seniority | Seniority | student (Student), analyst (Analyst), associate (Associate), vp (VP), director (Director), md (MD), partner (Partner), recruiter (Recruiter), other (Other) |  | 1 |
| connection | What you share | text, up to 300 |  | 1 |
| origin | How you met | cold_email (Cold email), named_email (Email with a named connection), introduction (Introduction), linkedin (LinkedIn), in_person (In person), event (Event), mentor (Mentor), existing (Existing relationship), interview (Interview), program (From a program), peer (Peer), unclear (Not sure) | yes | 1 |
| strength | Relationship | prospect (Prospect), contacted (Contacted), responded (Responded), warm (Warm), strong (Strong) | yes | 1 |
| contact | Outreach | open (Open), paused (Paused), stop (No more email) | yes | 1 |
| remember | Worth remembering | long text, up to 2000 |  | 1 |
| next | Next step | text, up to 300 |  | 1 |
| next_day | Next step by | date |  | 1 |
| last_day | Last contact | date |  | 1 |
| notes | Notes | long text, up to 4000 |  | 1 |
| priority | Priority | high (High), normal (Normal), low (Low) |  | 3 |
| origin_note | How you met, in more detail | text, up to 400 |  | 3 |
| origin_sure | How sure is that | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) |  | 3 |
| verify | Still to verify | text, up to 400 |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## jobs

Past job. IDs start with J.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| firm | Firm | link to firms |  | 1 |
| firm_name | Firm name | text, up to 120 |  | 1 |
| title | Title | text, up to 160 |  | 1 |
| began | From | date |  | 1 |
| ended | To | date |  | 1 |

## contacts

Contact detail. IDs start with K. Only one may exist for each value, kind.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| kind | Kind | email (Email), linkedin (LinkedIn), phone (Phone), other (Other) | yes | 1 |
| value | Detail | text, up to 300 | yes | 1 |
| status | Status | unverified (Unverified), works (Works), bounced (Bounced), old (Old) | yes | 1 |

## ties

Shared background. IDs start with X.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| name | Name | text, up to 120 | yes | 1 |
| kind | Kind | school (School), club (Club), program (From a program), hometown (Hometown), employer (Employer), other (Other) | yes | 1 |
| note | Detail | text, up to 160 |  | 3 |

## roles

Role. IDs start with R. Only one may exist for each requisition, firm, office.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| firm | Firm | link to firms | yes | 1 |
| cycle | Cycle | link to cycles |  | 1 |
| name | Role | text, up to 160 | yes | 1 |
| kind | Kind | job (Job), program (Program), event (Event), competition (Competition), campus (Campus job) | yes | 1 |
| division | Division | text, up to 160 |  | 1 |
| team | Group | text, up to 160 |  | 1 |
| office | Office | text, up to 80 |  | 1 |
| requisition | Requisition number | text, up to 80 |  | 1 |
| url | Link | text, up to 500 |  | 1 |
| eligible | Eligible | yes (Yes), no (No), unclear (Not sure) | yes | 1 |
| why | Eligibility note | text, up to 300 |  | 1 |
| fit | Fit with credit and banking | whole number, 0 to 3 |  | 1 |
| value | Strategic value | whole number, 0 to 3 |  | 1 |
| prep | Preparation needed | whole number, 0 to 3 |  | 1 |
| notes | Notes | long text, up to 4000 |  | 1 |
| rolling | Reviewed on a rolling basis | yes (Yes), no (No), unclear (Not sure) |  | 3 |
| seen_day | Last checked | date |  | 3 |
| plan | Preparation | long text, up to 2000 |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## role_dates

Date. IDs start with D.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| role | Role | link to roles | yes | 1 |
| kind | Kind | opens (Opens), deadline (Deadline), target (Your target), event (Takes place) | yes | 1 |
| day | Date | date | yes | 1 |
| at | Time | time with zone |  | 1 |
| zone | Employer time zone | text, up to 60 |  | 1 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 1 |
| note | Note | text, up to 300 |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## applications

Application. IDs start with A. Only one may exist for each role.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| role | Role | link to roles | yes | 1 |
| status | Status | planned (Planned), submitted (Submitted), assessment (Assessment), interview (Interview), offer (Offer), rejected (Rejected), closed (Closed), joined (Joined) | yes (worked out) | 1 |
| route | Route | cold (Cold), warm (Warm), unknown (Unknown) | yes | 1 |
| sent_day | Submitted | date |  (worked out) | 1 |
| next | Next step | text, up to 300 |  | 1 |
| next_day | Next step by | date |  | 1 |
| notes | Notes | long text, up to 4000 |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## stages

Stage. IDs start with E. Only one may exist for each mail, application, stage, archived ones included.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| application | Application | link to applications | yes | 1 |
| stage | Stage | interest (Interested), registered (Registered), submitted (Submitted), receipt (Receipt confirmed), assessment (Assessment), case (Case study), interview (Interview), offer (Offer), accepted (Offer accepted), declined (Offer declined), rejected (Rejected), withdrawn (Withdrawn), expired (Closed without a result), selected (Selected), attended (Attended) | yes | 1 |
| round | Round | first (First round), second (Second round), final (Final round), other (Other) |  | 1 |
| day | Date | date | yes | 1 |
| at | Time | time with zone |  | 1 |
| state | State | invited (Invited, no date yet), scheduled (Scheduled), done (Done), canceled (Canceled) | yes | 1 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 1 |
| mail | Mail key | text, up to 80 |  | 1 |
| note | Note | text, up to 600 |  | 1 |
| dated | Date is | exact (Exact), by (On or before) |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## assessments

Assessment. IDs start with S.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 120 | yes | 1 |
| provider | Provider | text, up to 80 |  | 1 |
| state | State | open (Open), done (Done), expired (Closed without a result), waived (Waived), unclear (Not sure) | yes | 1 |
| due_day | Due | date |  | 1 |
| due_at | Time due | time with zone |  | 1 |
| done_day | Completed | date |  | 1 |
| good_until | Result good until | date |  | 1 |
| reuse | Can be reused | yes or no |  | 1 |
| note | Note | text, up to 600 |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## assessment_uses

Assessment link. IDs start with Z. Only one may exist for each assessment, application.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| assessment | Assessment | link to assessments | yes | 1 |
| application | Application | link to applications | yes | 1 |

## attempts

Outreach. IDs start with O. Only one may exist for each mail, person, archived ones included.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| cycle | Cycle | link to cycles |  | 1 |
| channel | Channel | email (Email), linkedin (LinkedIn), in_person (In person), phone (Phone), other (Other) | yes | 1 |
| step | Attempt | first (First email), fresh (Fresh resend), follow_up (Follow-up) | yes | 1 |
| route | Route | cold (Cold), named (Named connection), introduction (Introduction), event (Event), existing (Existing relationship), unclear (Not sure) | yes | 1 |
| hook | Connection used | text, up to 300 |  | 1 |
| day | Sent | date | yes | 1 |
| delivery | Delivery | sent (Sent), bounced (Bounced), unknown (Unknown) | yes | 1 |
| mail | Mail key | text, up to 80 |  | 1 |
| follows | Follows up on | link to attempts |  | 2 |
| subject | Subject | text, up to 200 |  | 3 |
| note | Note | text, up to 600 |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## replies

Reply. IDs start with L. Only one may exist for each mail, person, archived ones included.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| attempt | Message they answered | link to attempts |  | 1 |
| kind | Kind | personal (Personal), automatic (Automatic), bounce (Bounce) | yes | 1 |
| day | Received | date | yes | 1 |
| mail | Mail key | text, up to 80 |  | 1 |
| note | Note | text, up to 600 |  | 1 |
| settled | Answered, or needs no answer | yes or no |  | 3 |
| dated | Date is | exact (Exact), by (On or before) |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## meetings

Chat. IDs start with M.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Title | text, up to 160 |  | 1 |
| purpose | Purpose | networking (Networking), interview (Interview), mentoring (Mentoring), program (From a program), event (Event), peer (Peer) | yes | 1 |
| came_from | Came from | email (Email), introduction (Introduction), event (Event), linkedin (LinkedIn), in_person (In person), existing (Existing relationship), other (Other), unclear (Not sure) | yes | 1 |
| attempt | Message that led to it | link to attempts |  | 1 |
| application | Application | link to applications |  | 1 |
| day | Date | date | yes | 1 |
| at | Time | time with zone |  | 1 |
| minutes | Minutes | whole number, 5 to 600 |  | 1 |
| state | State | scheduled (Scheduled), done (Done), canceled (Canceled) | yes | 1 |
| dated | Date is | exact (Exact), by (On or before) |  | 3 |
| place | Where | text, up to 160 |  | 3 |
| thanked | Thank-you sent | yes or no |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## meeting_people

Attendee. IDs start with W. Only one may exist for each meeting, person.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| meeting | Chat | link to meetings | yes | 1 |
| person | Person | link to people | yes | 1 |

## notes

Note. IDs start with N.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| kind | Kind | conversation (Conversation), advice (Advice), personal (Personal), asked (Question you asked), next (Bring up next time), general (General) | yes | 1 |
| body | Note | long text, up to 6000 | yes | 1 |
| day | Date | date |  | 1 |
| person | Person | link to people |  | 1 |
| firm | Firm | link to firms |  | 1 |
| application | Application | link to applications |  | 1 |
| meeting | Chat | link to meetings |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## intros

Introduction. IDs start with I.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| giver | Who offered | link to people | yes | 1 |
| other | Introduced to | link to people |  | 1 |
| other_name | Name, if not a contact yet | text, up to 120 |  | 1 |
| state | State | asked (You asked for it), offered (Offered), named (Gave you the name), made (Introduced you), declined (Declined) | yes | 1 |
| day | Date | date | yes | 1 |
| made_day | Made | date |  | 1 |
| note | Note | text, up to 600 |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## support

Support. IDs start with H.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 1 |
| application | Application | link to applications |  | 1 |
| kind | Kind | offered (Offered to help), flagged (Flagged your profile), forwarded (Forwarded your résumé), submitted (Submitted a referral) | yes | 1 |
| day | Date | date |  | 1 |
| note | Note | text, up to 600 |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## promises

Promise. IDs start with P.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people |  | 1 |
| who | Whose promise | me (Yours), them (Theirs) | yes | 1 |
| what | What | text, up to 300 | yes | 1 |
| day | Made | date | yes | 1 |
| follow_day | Follow up | date |  | 1 |
| state | State | open (Open), kept (Kept), dropped (Dropped) | yes | 1 |
| source | Source | text, up to 500 |  | 3 |

## tasks

Task. IDs start with T.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Task | text, up to 200 | yes | 1 |
| detail | Detail | long text, up to 2000 |  | 1 |
| due_day | Due | date |  | 1 |
| due_at | Time due | time with zone |  | 1 |
| kind | Kind | deadline (Deadline), reminder (Reminder), follow_up (Follow-up), portal (Portal) | yes | 1 |
| state | State | open (Open), done (Done), dropped (Dropped) | yes | 1 |
| level | Priority | high (High), normal (Normal), low (Low) | yes | 1 |
| person | Person | link to people |  | 1 |
| application | Application | link to applications |  | 1 |
| role | Role | link to roles |  | 1 |
| firm | Firm | link to firms |  | 1 |
| source | Source | text, up to 500 |  | 3 |

## keeps

Keeping in touch. IDs start with GK. Only one may exist for each person.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people | yes | 5 |
| circle | What they are to you | mentor (Mentor), advocate (Speaks up for you), alum (Alum), peer (Peer), colleague (Worked together), recruiter (Recruiter), professor (Professor), campus (On campus), mentee (You mentor them), friend (Friend), contact (Professional contact) |  | 5 |
| every | How often | w4 (Every 4 weeks), w6 (Every 6 weeks), w8 (Every 8 weeks), w12 (Every 3 months), w26 (Twice a year), w52 (Once a year), news (Only with real news), never (Leave alone) |  | 5 |
| not_before | Not before | date |  | 5 |
| wait | Why wait | text, up to 200 |  | 5 |
| why | Why they matter to you | text, up to 400 |  | 5 |
| source | Source | text, up to 500 |  | 3 |

## moments

Their news. IDs start with GM.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| person | Person | link to people |  | 5 |
| firm | Firm | link to firms |  | 5 |
| kind | Kind | moved (New job), promoted (Promotion), firm (News at their firm), deal (Deal), personal (Personal), date (Day to remember) | yes | 5 |
| what | What | text, up to 300 | yes | 5 |
| day | Date | date | yes | 5 |
| yearly | Comes back every year | yes or no |  | 5 |
| url | Link | text, up to 500 |  | 5 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 5 |
| spent | Mentioned, or not needed | yes or no |  | 5 |
| source | Source | text, up to 500 |  | 3 |

## milestones

Your news. IDs start with GN.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Your news | text, up to 160 | yes | 5 |
| day | Date | date | yes | 5 |
| line | How you would say it | long text, up to 800 |  | 5 |
| application | Application | link to applications |  | 5 |
| state | State | open (Open), done (Done) | yes | 5 |
| source | Source | text, up to 500 |  | 3 |

## told

Who knows. IDs start with GT. Only one may exist for each milestone, person.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| milestone | Your news | link to milestones | yes | 5 |
| person | Person | link to people | yes | 5 |
| state | State | told (Told), skip (Not needed) | yes | 5 |
| day | Date | date |  | 5 |

## styles

Writing rule. IDs start with GR. Only one may exist for each name.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Rule | text, up to 120 | yes | 5 |
| rule | What to do | long text, up to 1000 | yes | 5 |
| how | How to apply it | long text, up to 1500 |  | 5 |
| place | Order | whole number, 1 to 200 |  | 5 |
| off | Not in use | yes or no |  | 5 |
| source | Source | text, up to 500 |  | 3 |

## questions

Question. IDs start with Q. Only one may exist for each about.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| kind | Kind | which_role (Which role?), same_person (Same person?), two_edits (Two edits), unread (Not yet read), offer (Offer), happened (Did it happen?), finished (Is it finished?), conflict (Two sources disagree), missing (Missing detail), origin (How did it start?) | yes | 1 |
| prompt | Question | text, up to 400 | yes | 1 |
| detail | Detail | long text, up to 2000 |  | 1 |
| choices | Choices | long text, up to 20000 |  (worked out) | 1 |
| state | State | open (Open), answered (Answered), dismissed (Dismissed) | yes | 1 |
| answer | Answer | text, up to 300 |  | 1 |
| about | Event | text, up to 200 |  (worked out) | 2 |
| evidence | What is known | long text, up to 2000 |  | 2 |
| level | Priority | high (High), normal (Normal), low (Low) |  | 2 |
| by_day | Answer by | date |  | 2 |
| person | Person | link to people |  | 2 |
| application | Application | link to applications |  | 2 |
| snooze_day | Ask again on | date |  | 3 |
| topic | About | text, up to 40 |  | 3 |
| resolution | How it was settled | long text, up to 1000 |  | 3 |
| source | Source | text, up to 500 |  | 3 |

## proofs

Evidence. IDs start with B. Sent only when it is opened. Only one may exist for each ref.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| ref | Reference | text, up to 80 | yes | 3 |
| kind | Kind | log (Log entry), row (Workbook row), message (Message), page (Page), review (Review) | yes | 3 |
| label | What it is | text, up to 200 | yes | 3 |
| day | Date | date |  | 3 |
| body | Text | long text, up to 14000 |  | 3 |
| url | Link | text, up to 500 |  | 3 |
| person | Person | link to people |  | 3 |
| firm | Firm | link to firms |  | 3 |
| role | Role | link to roles |  | 3 |

## topics

Topic. IDs start with VT. Only one may exist for each key.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| key | Short name | text, up to 40 | yes | 4 |
| name | Name | text, up to 80 | yes | 4 |
| kind | Kind | technical (Technical), behavioral (Behavioral), case (Case study), market (Market), firm (Firm) | yes | 4 |
| parent | Part of | link to topics |  | 4 |
| about | What it covers | text, up to 300 |  | 4 |

## processes

Interview plan. IDs start with VP. Only one may exist for each application.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| application | Application | link to applications | yes | 4 |
| track | Kind of interview | credit (Private credit), restructuring (Restructuring and capital structure), banking (Investment banking), research (Equity research), grants (Grants management), equity (Private equity), markets (Sales and trading), talent (Talent and operations), other (Other) | yes | 4 |
| format | What is known about the format | text, up to 600 |  | 4 |
| next | What is known about the next round | text, up to 400 |  | 4 |
| focus | Practice first | long text, up to 1500 |  | 4 |
| ask | Questions to ask them | long text, up to 1500 |  | 4 |
| avoid | Already discussed, so do not repeat | long text, up to 1500 |  | 4 |
| checked_day | Last checked | date |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## drills

Interview question. IDs start with VQ. Only one may exist for each key.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| text | Question | long text, up to 1200 | yes | 4 |
| key | Key | text, up to 160 |  (worked out) | 4 |
| kind | Kind | technical (Technical), behavioral (Behavioral), fit (Fit and motivation), case (Case), market (Market), math (Mental math), pitch (Pitch) | yes | 4 |
| topic | Topic | link to topics | yes | 4 |
| also | Second topic | link to topics |  | 4 |
| level | Difficulty, 1 to 4 | whole number, 1 to 4 |  | 4 |
| minutes | Minutes to answer | whole number, 1 to 60 |  | 4 |
| firm | Only for this firm | link to firms |  | 4 |
| tracks | Only for these kinds of interview, separated by commas | text, up to 120 |  | 4 |
| variant | Another version of | link to drills |  | 4 |
| origin | Where it comes from | interview (Asked in a real interview), prepared (Prepared for practice), program (From a program), mine (Written by you) | yes | 4 |
| points | What a good answer covers | long text, up to 2000 |  | 4 |
| model | Model answer | long text, up to 4000 |  | 4 |
| state | State | active (Active), paused (Paused), retired (Retired) | yes | 4 |
| due_day | Show it again on | date |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## sessions

Practice session. IDs start with VS. Only one may exist for each ref, archived ones included.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| kind | Kind | practice (Practice), mock (Mock) | yes | 4 |
| format | Format | technical (Technical), behavioral (Behavioral), mixed (Mixed), rapid (Rapid fire), resume (Résumé walkthrough), credit_case (Private credit case), equity_case (Equity research pitch), superday (Superday), firm (One firm), drill (Short drill) | yes | 4 |
| state | State | planned (Planned), done (Done), dropped (Dropped) | yes | 4 |
| day | Date | date | yes | 4 |
| minutes | Minutes planned | whole number, 1 to 240 |  | 4 |
| spent | Minutes it took, if measured | whole number, 1 to 240 |  | 4 |
| partner | With | alone (On your own), claude (Claude), chatgpt (ChatGPT), gemini (Gemini), coach (Coach) | yes | 4 |
| coach | Coach | link to people |  | 4 |
| meeting | Chat | link to meetings |  | 4 |
| application | Preparing for | link to applications |  | 4 |
| level | Difficulty, 1 to 4 | whole number, 1 to 4 |  | 4 |
| style | Interviewer style | text, up to 200 |  | 4 |
| plan | Questions planned | text, up to 1500 |  | 4 |
| rubric | Marking guide | text, up to 40 |  | 4 |
| note | How it went overall | long text, up to 2000 |  | 4 |
| ref | Reference | text, up to 80 |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## rounds

Interview debrief. IDs start with VR. Only one may exist for each stage.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| stage | Interview | link to stages | yes | 4 |
| application | Application | link to applications | yes | 4 |
| meeting | Chat with the interviewers | link to meetings |  | 4 |
| format | Format | video (Video call), phone (Phone), in_person (In person), recorded (One-way video), written (Written), case (Case study), superday (Superday), unclear (Not sure) | yes | 4 |
| minutes | Minutes | whole number, 1 to 600 |  | 4 |
| record | Best record of it | transcript (Transcript), notes (Notes), memory (What you remember), messages (Messages only), none (Nothing yet) | yes | 4 |
| felt | How it felt to you | strong (Strong), good (Good), mixed (Mixed), poor (Poor), unclear (Not sure) |  | 4 |
| felt_note | In your words | text, up to 600 |  | 4 |
| covered | What was covered | long text, up to 2000 |  | 4 |
| gaps | What is missing | long text, up to 1500 |  | 4 |
| learned | What to take from it | long text, up to 1500 |  | 4 |
| ref | Reference | text, up to 80 |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## stories

Story. IDs start with VB.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 120 | yes | 4 |
| place | Experience | text, up to 80 | yes | 4 |
| period | When | text, up to 80 |  | 4 |
| situation | Situation | long text, up to 1500 |  | 4 |
| task | Task | long text, up to 1000 |  | 4 |
| actions | What you did | long text, up to 2500 |  | 4 |
| result | Result | long text, up to 1500 |  | 4 |
| lessons | What you learned | long text, up to 1500 |  | 4 |
| numbers | Numbers with proof | long text, up to 800 |  | 4 |
| confirm | Still to confirm | long text, up to 1200 |  | 4 |
| brief | Short version | long text, up to 1500 |  | 4 |
| full_text | Full version | long text, up to 4000 |  | 4 |
| follow | Likely follow-up questions | long text, up to 1500 |  | 4 |
| fits | Roles and firms it suits | text, up to 300 |  | 4 |
| state | State | draft (Draft), ready (Ready), needs_facts (Needs facts), retired (Retired) | yes | 4 |
| evidence | Evidence | long text, up to 1200 |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## story_topics

What a story shows. IDs start with VC. Only one may exist for each story, topic.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| story | Story | link to stories | yes | 4 |
| topic | Shows | link to topics | yes | 4 |
| fit | How well, 1 to 3 | whole number, 1 to 3 |  | 4 |

## answers

Answer. IDs start with VA. Only one may exist for each round, drill.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| drill | Question | link to drills | yes | 4 |
| round | Real interview | link to rounds |  | 4 |
| session | Practice session | link to sessions |  | 4 |
| day | Date | date | yes | 4 |
| turn | Order | whole number, 1 to 99 |  | 4 |
| wording | The question is | exact (In the exact words), paraphrased (Paraphrased), subject (Only the subject is known) |  | 4 |
| words | As it was asked | text, up to 600 |  | 4 |
| said | What you answered | long text, up to 6000 |  | 4 |
| result | How it went, as far as you know | missed (Missed), partly (Partly right), good (Good), strong (Strong), unclear (Not sure) |  | 4 |
| help | Help used | alone (On your own), hint (With a hint), shown (After seeing the answer) | yes | 4 |
| hints | Hints | whole number, 0 to 20 |  | 4 |
| confidence | How sure you were, 1 to 5 | whole number, 1 to 5 |  | 4 |
| seconds | Seconds, if measured | whole number, 1 to 7200 |  | 4 |
| story | Story used | link to stories |  | 4 |
| fix | Corrected reasoning | long text, up to 2000 |  | 4 |
| better | Better answer | long text, up to 4000 |  | 4 |
| next | Next exercise | text, up to 300 |  | 4 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 4 |
| source | Source | text, up to 500 |  | 3 |

## reviews

Assessment of an answer. IDs start with VG.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| answer | Answer | link to answers |  | 4 |
| session | Practice session | link to sessions |  | 4 |
| round | Real interview | link to rounds |  | 4 |
| grader | Judged by | interviewer (Interviewer), me (You), claude (Claude), chatgpt (ChatGPT), gemini (Gemini), coach (Coach) | yes | 4 |
| rubric | Marking guide | text, up to 40 |  | 4 |
| technical | Technically correct | whole number, 0 to 4 |  | 4 |
| reasoning | Reasoning | whole number, 0 to 4 |  | 4 |
| structure | Structure | whole number, 0 to 4 |  | 4 |
| communication | Communication | whole number, 0 to 4 |  | 4 |
| judgment | Commercial judgment | whole number, 0 to 4 |  | 4 |
| score | Overall, 0 to 4 | whole number, 0 to 4 |  | 4 |
| day | Date | date | yes | 4 |
| note | In short | text, up to 400 |  | 4 |
| words | In full | long text, up to 4000 |  | 4 |
| stands | Does it stand? | yes (Yes), disputed (Disputed), replaced (Replaced) | yes | 4 |
| why | Why it no longer stands | text, up to 400 |  | 4 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 4 |
| source | Source | text, up to 500 |  | 3 |

## mistakes

Mistake. IDs start with VM.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| what | What went wrong | text, up to 300 | yes | 4 |
| kind | Main cause | knowledge (Did not know it), concept (Misunderstood the idea), calculation (Calculation error), formula (Could not recall the formula), assumption (Wrong assumption), downside (Did not consider the downside), communication (Poor communication), structure (No clear structure), length (Too long), speed (Too slow), application (Knew it, but could not apply it), incomplete (Left something out), behavioral (Behavioral answer) | yes | 4 |
| also | Other causes, separated by commas | text, up to 200 |  | 4 |
| topic | Topic | link to topics |  | 4 |
| drill | Question | link to drills |  | 4 |
| round | Real interview | link to rounds |  | 4 |
| severity | How much it matters, 1 to 3 | whole number, 1 to 3 | yes | 4 |
| basis | How it is known | confirmed (Confirmed), reported (You said so), ai (An assistant's view), possible (Possible, not shown yet) | yes | 4 |
| day | First seen | date | yes | 4 |
| fix | Corrected reasoning | long text, up to 2000 |  | 4 |
| next | Next exercise | text, up to 300 |  | 4 |
| state | State | open (Open), settled (Settled), dropped (Dropped) | yes | 4 |
| source | Source | text, up to 500 |  | 3 |

## slips

Time a mistake happened. IDs start with VL. Only one may exist for each mistake, answer.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| mistake | Mistake | link to mistakes | yes | 4 |
| answer | Answer | link to answers | yes | 4 |

## casework

Case study. IDs start with VK.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 160 | yes | 4 |
| kind | Kind | credit (Credit), equity (Equity research), merger (Merger), lbo (LBO), sourcing (Sourcing), other (Other) | yes | 4 |
| origin | Where it comes from | interview (Interview), internship (Internship), club (Club), program (From a program), practice (Practice) | yes | 4 |
| firm | Firm | link to firms |  | 4 |
| round | Real interview | link to rounds |  | 4 |
| session | Practice session | link to sessions |  | 4 |
| day | Date | date |  | 4 |
| task | The task | long text, up to 2000 |  | 4 |
| part | Your part | text, up to 400 |  | 4 |
| advice | What you recommended | long text, up to 2000 |  | 4 |
| risks | Risks and downside | long text, up to 1500 |  | 4 |
| numbers | Key numbers | long text, up to 1500 |  | 4 |
| lessons | What to take from it | long text, up to 1500 |  | 4 |
| outcome | Outcome | text, up to 300 |  | 4 |
| url | Link | text, up to 500 |  | 4 |
| source | Source | text, up to 500 |  | 3 |

## facts

Firm research. IDs start with VF.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| firm | Firm | link to firms | yes | 4 |
| role | Role | link to roles |  | 4 |
| kind | Kind | overview (Overview), division (Division), role (Role), format (Format), news (News), deal (Deal), culture (Culture) | yes | 4 |
| body | What it says | long text, up to 1200 | yes | 4 |
| url | Link | text, up to 500 |  | 4 |
| day | Published | date |  | 4 |
| checked_day | Last checked | date | yes | 4 |
| certainty | Certainty | confirmed (Confirmed), reported (Reported), estimated (Estimated), inferred (Inferred) | yes | 4 |
| source | Source | text, up to 500 |  | 3 |

## assignments

Study assignment. IDs start with VW. Only one may exist for each about.

| Field | Shown as | Holds | Needed | Since |
|---|---|---|---|---|
| name | Name | text, up to 200 | yes | 4 |
| kind | Kind | study (Study), practice (Practice), story (Story), case (Case study), research (Equity research), debrief (Debrief), clarify (Clarify) | yes | 4 |
| topic | Topic | link to topics |  | 4 |
| drill | Question | link to drills |  | 4 |
| mistake | Mistake | link to mistakes |  | 4 |
| story | Story | link to stories |  | 4 |
| application | Preparing for | link to applications |  | 4 |
| due_day | Due | date |  | 4 |
| minutes | Minutes | whole number, 1 to 600 |  | 4 |
| state | State | open (Open), done (Done), dropped (Dropped) | yes | 4 |
| done_day | Finished | date |  | 4 |
| snooze_day | Bring back on | date |  | 4 |
| why | Why | text, up to 400 |  | 4 |
| about | Reference | text, up to 120 |  | 4 |
| source | Source | text, up to 500 |  | 3 |
