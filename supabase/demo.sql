-- Resident Hub – example content for the STAGING project only.
-- Do not run this in production.

insert into public.board_members (name, role_title, flat_id, phone, email, consent, sort) values
  ('Erik Lindqvist', 'Ordförande (chair)', 701, '070-174 06 12', 'ordforande@residenthub.se', true, 1),
  ('Sara Ahmed', 'Kassör (treasurer)', 304, '070-555 21 87', 'kassor@residenthub.se', true, 2),
  ('Johan Berg', 'Sekreterare (secretary)', 202, null, null, false, 3),
  ('Lina Nyström', 'Ledamot (member)', 503, '073-901 44 20', null, true, 4);

insert into public.notices (category, title, body, important, pinned, expires_on, published_at) values
  ('laundry', 'Laundry room maintenance', 'The dryer gets its yearly service next Friday 08:00–12:00. The laundry room is closed during that time, and affected bookings have been told.', true, true, current_date + 10, now() - interval '1 day'),
  ('cleaning', 'Cleaning day in the courtyard', 'We clean the courtyard, bike room and storage rooms together on Saturday 10:00–13:00. Coffee afterwards in the community room.', false, true, current_date + 14, now() - interval '3 days'),
  ('maintenance', 'Stairwell cleaning every Tuesday morning', 'Please keep doormats and shoes inside your flat on Tuesdays so the cleaners can wash the floors.', false, false, null, now() - interval '10 days'),
  ('general', 'New recycling bins for food waste', 'Brown bins for food waste are now in the waste room. Paper bags are free at the entrance.', false, false, null, now() - interval '20 days');

insert into public.meetings (title, starts_at, location, agenda, documents_url) values
  ('Annual meeting (årsstämma)', (date_trunc('month', now()) + interval '2 months' + interval '20 days 18 hours 30 minutes') at time zone 'Europe/Stockholm',
   'Community room',
   E'1. Opening of the meeting\n2. Election of chair and secretary\n3. Annual report and auditor''s report\n4. Discharge of the board\n5. Fees for next year\n6. Election of board members\n7. Motions from members\n8. Closing', null),
  ('Information evening: new laundry machines', now() + interval '12 days', 'Community room',
   E'1. Why we are replacing the machines\n2. Offers and costs\n3. Questions', null);

insert into public.meeting_minutes (title, summary, held_on) values
  ('Board meeting, October', 'The board decided to service the dryer, approved the budget for new food waste bins and discussed the parking rules.', current_date - 40),
  ('Annual meeting (årsstämma)', 'The meeting approved the annual report, granted discharge to the board and elected Erik Lindqvist as chair.', current_date - 250);
